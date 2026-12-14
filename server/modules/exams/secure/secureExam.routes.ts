import crypto from 'node:crypto';
import {
  Router,
  type NextFunction,
  type Request,
  type Response,
} from 'express';
import {
  requireAuth,
  requirePermission,
  requirePortalAuth,
} from '../../../middleware/auth.ts';
import { STAFF_PERMISSIONS } from '../../staff/staff.permissions.ts';
import { getDb, saveDb } from '../../../data/store.ts';
import { DEFAULT_SECURITY_POLICY } from './secureExam.seed.ts';
import { SecureExamHttpError, secureExamService } from './secureExam.service.ts';
import { parseExamDocumentUpload, STUDIO_QUESTION_TYPES } from './examPdfParser.service.ts';
import { examMessagingHub } from './examMessagingWs.ts';
import { examEventsStream } from './examEventsStream.ts';
import { studentAcademicService } from '../../student/studentAcademic.service.ts';
import type {
  ExamIncidentStatus,
  ExamMessageKind,
  ExamMessagePriority,
  ExamSecurityEventType,
  ExamSecurityPolicy,
  SecureExamDefinitionRecord,
  SecureExamQuestionRecord,
  SecureExamQuestionType,
} from './secureExam.types.ts';

function handleSecureExamError(res: Response, err: unknown): void {
  if (err instanceof SecureExamHttpError) {
    res.status(err.statusCode).json({ success: false, error: err.message });
    return;
  }
  const message = err instanceof Error ? err.message : 'Unexpected secure examination error.';
  res.status(500).json({ success: false, error: message });
}

export function resolveStudentIdentity(req: Request): {
  studentId: string;
  studentRegNo: string;
  studentName: string;
} {
  const portal = req.portalUser;

  if (!portal) {
    if (req.staffUser) {
      throw new SecureExamHttpError(
        403,
        'Staff accounts cannot access student candidate sessions.'
      );
    }

    throw new SecureExamHttpError(
      401,
      'Student portal authentication required.'
    );
  }

  if (portal.primaryRole.toUpperCase() !== 'STUDENT') {
    throw new SecureExamHttpError(
      403,
      'Only registered student accounts can access candidate examination sessions.'
    );
  }

  if (!portal.registrationNumber?.trim()) {
    throw new SecureExamHttpError(
      403,
      'Your student account is not linked to an official registration number.'
    );
  }

  if (!portal.uid?.trim()) {
    throw new SecureExamHttpError(
      403,
      'Your student account has no valid institutional identity.'
    );
  }

  return {
    studentId: portal.uid,
    studentRegNo: portal.registrationNumber.trim(),
    studentName: portal.fullName,
  };
}

async function eligibleExamUnits(req: Request, identity: ReturnType<typeof resolveStudentIdentity>): Promise<string[]> {
  const academic = await studentAcademicService.getUnits({
    studentId: identity.studentId,
    pgUserId: req.portalUser?.pgUserId,
    studentRegNo: identity.studentRegNo,
    studentName: identity.studentName,
    departmentId: req.portalUser?.departmentId,
  });
  return academic.units.filter((unit) => unit.examEligible).map((unit) => unit.code);
}

function requireStudentCandidate(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  try {
    resolveStudentIdentity(req);
    next();
  } catch (error) {
    if (error instanceof SecureExamHttpError) {
      res.status(error.statusCode).json({
        success: false,
        error: error.message,
      });
      return;
    }

    res.status(500).json({
      success: false,
      error: 'Unable to verify examination candidate identity.',
    });
  }
}

function studioText(value: unknown, label: string, maxLength: number): string {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > maxLength) {
    throw new SecureExamHttpError(400, `${label} is required and must be at most ${maxLength} characters.`);
  }
  return value.trim();
}

function studioAnswer(value: unknown, label: string): string | string[] | number | undefined {
  if (typeof value === 'string' || typeof value === 'number') return value;
  if (Array.isArray(value) && value.every((item) => typeof item === 'string')) return value;
  if (value === undefined || value === null) return undefined;
  throw new SecureExamHttpError(400, `${label} must be text, a number, or a list of text values.`);
}

function studioQuestions(value: unknown): SecureExamQuestionRecord[] {
  if (!Array.isArray(value) || value.length === 0 || value.length > 200) {
    throw new SecureExamHttpError(400, 'Add between 1 and 200 examination questions.');
  }
  const allowedTypes = new Set<string>(STUDIO_QUESTION_TYPES);
  const ids = new Set<string>();
  return value.map((item, index) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      throw new SecureExamHttpError(400, `Question ${index + 1} is invalid.`);
    }
    const raw = item as Record<string, unknown>;
    const id = typeof raw.id === 'string' && raw.id.trim()
      ? raw.id.trim().slice(0, 100)
      : crypto.randomUUID();
    if (ids.has(id)) throw new SecureExamHttpError(400, 'Question IDs must be unique.');
    ids.add(id);
    if (typeof raw.type !== 'string' || !allowedTypes.has(raw.type)) {
      throw new SecureExamHttpError(400, `Question ${index + 1} has an unsupported question type.`);
    }
    const type = raw.type as SecureExamQuestionType;
    const marks = Number(raw.marks);
    if (!Number.isInteger(marks) || marks < 1 || marks > 1000) {
      throw new SecureExamHttpError(400, `Question ${index + 1} must have a positive whole-number mark value.`);
    }
    const options = raw.options === undefined
      ? undefined
      : Array.isArray(raw.options)
        ? raw.options.map((option, optionIndex) => {
            if (!option || typeof option !== 'object' || Array.isArray(option)) {
              throw new SecureExamHttpError(400, `Question ${index + 1}, option ${optionIndex + 1} is invalid.`);
            }
            const rawOption = option as Record<string, unknown>;
            return {
              id: studioText(rawOption.id, `Question ${index + 1} option ID`, 100),
              text: studioText(rawOption.text, `Question ${index + 1} option text`, 2000),
            };
          })
        : (() => { throw new SecureExamHttpError(400, `Question ${index + 1} options must be a list.`); })();
    if (
      ['SINGLE_CHOICE', 'MULTIPLE_CHOICE', 'TRUE_FALSE'].includes(type) &&
      (!options || options.length < 2)
    ) {
      throw new SecureExamHttpError(400, `Question ${index + 1} must have at least two answer options.`);
    }
    const correctOptionIds = Array.isArray(raw.correctOptionIds)
      ? raw.correctOptionIds.filter((id): id is string => typeof id === 'string')
      : undefined;
    const correctAnswer = studioAnswer(raw.correctAnswer, `Question ${index + 1} answer`);
    const expectedAnswer = studioAnswer(raw.expectedAnswer, `Question ${index + 1} expected answer`);
    const acceptedAnswers = Array.isArray(raw.acceptedAnswers)
      ? raw.acceptedAnswers.filter((answer): answer is string => typeof answer === 'string')
      : undefined;
    const hasAnswerKey = Boolean(correctOptionIds?.length || correctAnswer !== undefined || expectedAnswer !== undefined || acceptedAnswers?.length);
    return {
      id,
      number: index + 1,
      type,
      text: studioText(raw.text, `Question ${index + 1} text`, 10000),
      marks,
      ...(typeof raw.instruction === 'string' ? { instruction: raw.instruction.slice(0, 2000) } : {}),
      ...(options ? { options } : {}),
      ...(correctOptionIds ? { correctOptionIds } : {}),
      ...(correctAnswer !== undefined ? { correctAnswer } : {}),
      ...(expectedAnswer !== undefined ? { expectedAnswer } : {}),
      ...(acceptedAnswers ? { acceptedAnswers } : {}),
      needsAnswerReview: raw.needsAnswerReview === true || (!raw.needsAnswerReview && !hasAnswerKey),
    };
  });
}

function draftExamFields(
  body: Record<string, unknown>,
  existing?: SecureExamDefinitionRecord
): Pick<
  SecureExamDefinitionRecord,
  'code' | 'title' | 'subject' | 'unitCode' | 'durationMinutes' | 'totalMarks' |
  'passMarks' | 'startsAt' | 'endsAt' | 'maxAttempts' | 'randomizeQuestions' | 'instructions' | 'questions' |
  'deliveryMode' | 'sourceDocumentName'
> {
  const code = studioText(body.code ?? existing?.code, 'Exam code', 80);
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(code)) {
    throw new SecureExamHttpError(400, 'Exam code may contain letters, numbers, dots, underscores, and hyphens.');
  }
  const title = studioText(body.title ?? existing?.title, 'Exam title', 160);
  const unitCode = studioText(body.unitCode ?? existing?.unitCode, 'Course or unit code', 80);
  const subject = typeof body.subject === 'string' && body.subject.trim()
    ? body.subject.trim().slice(0, 160)
    : existing?.subject ?? unitCode;
  const durationMinutes = Number(body.durationMinutes ?? existing?.durationMinutes ?? 90);
  if (!Number.isInteger(durationMinutes) || durationMinutes < 1 || durationMinutes > 600) {
    throw new SecureExamHttpError(400, 'Examination duration must be between 1 and 600 minutes.');
  }
  const questions = studioQuestions(body.questions ?? existing?.questions);
  const totalMarks = questions.reduce((total, question) => total + question.marks, 0);
  const passMarks = Number(body.passMarks ?? existing?.passMarks ?? Math.ceil(totalMarks / 2));
  if (!Number.isInteger(passMarks) || passMarks < 0 || passMarks > totalMarks) {
    throw new SecureExamHttpError(400, 'Pass marks must be between zero and the total examination marks.');
  }
  const parseDate = (input: unknown, fallback: string | undefined, field: string) => {
    if (input === undefined && fallback) return fallback;
    if (typeof input !== 'string' || Number.isNaN(Date.parse(input))) {
      throw new SecureExamHttpError(400, `${field} must be a valid date and time.`);
    }
    return new Date(input).toISOString();
  };
  const defaultStart = new Date().toISOString();
  const startsAt = parseDate(body.startsAt, existing?.startsAt ?? defaultStart, 'Start time');
  const endsAt = parseDate(
    body.endsAt,
    existing?.endsAt ?? new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
    'End time'
  );
  if (Date.parse(endsAt) <= Date.parse(startsAt)) {
    throw new SecureExamHttpError(400, 'End time must be after the examination start time.');
  }
  const maxAttempts = Number(body.maxAttempts ?? existing?.maxAttempts ?? 1);
  if (!Number.isInteger(maxAttempts) || maxAttempts < 1 || maxAttempts > 10) {
    throw new SecureExamHttpError(400, 'Maximum attempts must be between 1 and 10.');
  }
  const randomizeQuestions = Boolean(body.randomizeQuestions ?? existing?.randomizeQuestions ?? false);
  const deliveryMode = body.deliveryMode ?? existing?.deliveryMode ?? 'ONLINE';
  if (!['ONLINE', 'PAPER', 'HYBRID'].includes(String(deliveryMode))) {
    throw new SecureExamHttpError(400, 'Choose ONLINE, PAPER, or HYBRID delivery.');
  }
  const instructionValue = body.instructions ?? existing?.instructions ?? [];
  if (!Array.isArray(instructionValue) || instructionValue.some((line) => typeof line !== 'string')) {
    throw new SecureExamHttpError(400, 'Examination instructions must be a list of text lines.');
  }
  const sourceDocumentName = body.sourceDocumentName === undefined
    ? existing?.sourceDocumentName ?? null
    : typeof body.sourceDocumentName === 'string'
      ? body.sourceDocumentName.trim().slice(0, 200)
      : null;
  return {
    code,
    title,
    subject,
    unitCode,
    durationMinutes,
    totalMarks,
    passMarks,
    startsAt,
    endsAt,
    maxAttempts,
    randomizeQuestions,
    instructions: instructionValue.map((line) => line.trim()).filter(Boolean).slice(0, 50),
    questions,
    deliveryMode: String(deliveryMode) as SecureExamDefinitionRecord['deliveryMode'],
    sourceDocumentName,
  };
}

function studioExamSummary(exam: SecureExamDefinitionRecord) {
  return {
    id: exam.id,
    code: exam.code,
    title: exam.title,
    subject: exam.subject,
    unitCode: exam.unitCode,
    durationMinutes: exam.durationMinutes,
    totalMarks: exam.totalMarks,
    passMarks: exam.passMarks ?? Math.ceil(exam.totalMarks / 2),
    isPublished: exam.isPublished,
    deliveryMode: exam.deliveryMode ?? 'ONLINE',
    randomizeQuestions: exam.randomizeQuestions ?? false,
    sourceDocumentName: exam.sourceDocumentName ?? null,
    createdByName: exam.createdByName ?? null,
    questionCount: exam.questions.length,
    needsAnswerReviewCount: exam.questions.filter((question) => question.needsAnswerReview).length,
    updatedAt: exam.updatedAt,
  };
}

// ============================================================================
// STUDENT SECURE EXAM SESSION ROUTES (/api/student/exam-sessions)
// ============================================================================
export const studentSecureExamRoutes = Router();

studentSecureExamRoutes.use(requirePortalAuth, requireStudentCandidate);

studentSecureExamRoutes.get('/exams', async (req, res) => {
  try {
    const identity = resolveStudentIdentity(req);
    const eligibleUnits = await eligibleExamUnits(req, identity);
    const data = secureExamService.listAvailableExamsForStudent(identity.studentId, eligibleUnits);
    res.json({ success: true, data });
  } catch (err) {
    handleSecureExamError(res, err);
  }
});

studentSecureExamRoutes.post('/start', async (req, res) => {
  try {
    const identity = resolveStudentIdentity(req);
    const eligibleUnits = await eligibleExamUnits(req, identity);
    const data = secureExamService.startExamSession({
      examId: String(req.body?.examId ?? ''),
      ...identity,
      eligibleUnitCodes: eligibleUnits,
    });
    res.status(201).json({ success: true, data });
  } catch (err) {
    handleSecureExamError(res, err);
  }
});

studentSecureExamRoutes.post('/:examId/start', async (req, res) => {
  try {
    const identity = resolveStudentIdentity(req);
    const eligibleUnits = await eligibleExamUnits(req, identity);
    const data = secureExamService.startExamSession({
      examId: String(req.params.examId),
      ...identity,
      eligibleUnitCodes: eligibleUnits,
    });
    res.status(201).json({ success: true, data });
  } catch (err) {
    handleSecureExamError(res, err);
  }
});

studentSecureExamRoutes.get('/:sessionId', (req, res) => {
  try {
    const identity = resolveStudentIdentity(req);
    const data = secureExamService.getStudentSession(
      String(req.params.sessionId),
      identity.studentId
    );
    res.json({ success: true, data });
  } catch (err) {
    handleSecureExamError(res, err);
  }
});

studentSecureExamRoutes.get('/:sessionId/status', (req, res) => {
  try {
    const identity = resolveStudentIdentity(req);
    const data = secureExamService.getSessionStatus(
      String(req.params.sessionId),
      identity.studentId
    );
    res.json({ success: true, data });
  } catch (err) {
    handleSecureExamError(res, err);
  }
});

studentSecureExamRoutes.put('/:sessionId/answers', (req, res) => {
  try {
    const identity = resolveStudentIdentity(req);
    const answers = Array.isArray(req.body?.answers) ? req.body.answers : [];
    const data = secureExamService.saveSessionAnswers(
      String(req.params.sessionId),
      identity.studentId,
      answers
    );
    res.json({ success: true, data });
  } catch (err) {
    handleSecureExamError(res, err);
  }
});

studentSecureExamRoutes.post('/:sessionId/security-events', (req, res) => {
  try {
    const identity = resolveStudentIdentity(req);
    const data = secureExamService.recordSecurityEvent(
      String(req.params.sessionId),
      identity.studentId,
      {
        type: String(req.body?.type ?? '') as ExamSecurityEventType,
        occurredAt:
          typeof req.body?.occurredAt === 'string' && req.body.occurredAt
            ? req.body.occurredAt
            : new Date().toISOString(),
        details: typeof req.body?.details === 'string' ? req.body.details : undefined,
      }
    );
    res.status(201).json({ success: true, data });
  } catch (err) {
    handleSecureExamError(res, err);
  }
});

studentSecureExamRoutes.post('/:sessionId/submit', (req, res) => {
  try {
    const identity = resolveStudentIdentity(req);
    const data = secureExamService.submitSession(
      String(req.params.sessionId),
      identity.studentId
    );
    res.json({ success: true, data });
  } catch (err) {
    handleSecureExamError(res, err);
  }
});

studentSecureExamRoutes.get('/:sessionId/messages', (req, res) => {
  try {
    const identity = resolveStudentIdentity(req);
    const messages = secureExamService.listSessionMessages(
      String(req.params.sessionId),
      identity.studentId
    );
    res.json({ success: true, data: { messages } });
  } catch (err) {
    handleSecureExamError(res, err);
  }
});

studentSecureExamRoutes.post('/:sessionId/messages', (req, res) => {
  try {
    const identity = resolveStudentIdentity(req);
    const message = secureExamService.sendStudentHelpMessage({
      sessionId: String(req.params.sessionId),
      studentId: identity.studentId,
      kind: req.body?.kind as ExamMessageKind | undefined,
      priority: req.body?.priority as ExamMessagePriority | undefined,
      body: String(req.body?.body ?? ''),
    });
    examMessagingHub.broadcastMessage(message);
    res.status(201).json({ success: true, data: { message } });
  } catch (err) {
    handleSecureExamError(res, err);
  }
});

studentSecureExamRoutes.post('/:sessionId/messages/read', (req, res) => {
  try {
    const identity = resolveStudentIdentity(req);
    const sessionId = String(req.params.sessionId);
    const result = secureExamService.markSessionMessagesRead({
      sessionId,
      readerRole: 'STUDENT',
      studentId: identity.studentId,
    });
    examMessagingHub.broadcastReadReceipt(sessionId, 'STUDENT');
    res.json({ success: true, data: result });
  } catch (err) {
    handleSecureExamError(res, err);
  }
});

// ============================================================================
// EXAMINATION SUPERVISOR & SECURITY CONFIG ROUTES (/api/exams/supervisor)
// ============================================================================
export const supervisorSecureExamRoutes = Router();

supervisorSecureExamRoutes.use(requireAuth);

supervisorSecureExamRoutes.get(
  '/studio/exams',
  requirePermission(STAFF_PERMISSIONS.EXAM_AI_REVIEW),
  (_req, res) => {
    const db = getDb();
    res.json({
      success: true,
      data: { exams: db.secureExamDefinitions.map(studioExamSummary) },
    });
  }
);

supervisorSecureExamRoutes.get(
  '/studio/exams/:examId',
  requirePermission(STAFF_PERMISSIONS.EXAM_AI_REVIEW),
  (req, res) => {
    const exam = getDb().secureExamDefinitions.find((item) => item.id === String(req.params.examId));
    if (!exam) {
      res.status(404).json({ success: false, error: 'Examination not found.' });
      return;
    }
    res.json({ success: true, data: { exam } });
  }
);

supervisorSecureExamRoutes.post(
  '/studio/extract',
  requirePermission(STAFF_PERMISSIONS.EXAM_AI_REVIEW),
  async (req, res) => {
    try {
      const data = await parseExamDocumentUpload({
        fileName: String(req.body?.fileName ?? ''),
        mimeType: typeof req.body?.mimeType === 'string' ? req.body.mimeType : undefined,
        base64Content: String(req.body?.base64Content ?? ''),
        useAi: req.body?.useAi === true,
      });
      res.json({ success: true, data });
    } catch (error) {
      handleSecureExamError(res, error);
    }
  }
);

supervisorSecureExamRoutes.post(
  '/studio/exams',
  requirePermission(STAFF_PERMISSIONS.EXAM_AI_REVIEW),
  (req, res) => {
    try {
      const db = getDb();
      const body = req.body && typeof req.body === 'object'
        ? req.body as Record<string, unknown>
        : {};
      const fields = draftExamFields(body);
      if (db.secureExamDefinitions.some((exam) => exam.code.toLowerCase() === fields.code.toLowerCase())) {
        throw new SecureExamHttpError(409, 'An examination with this code already exists.');
      }
      const actor = req.staffUser!;
      const exam: SecureExamDefinitionRecord = {
        id: crypto.randomUUID(),
        ...fields,
        isPublished: false,
        securityPolicy: { ...DEFAULT_SECURITY_POLICY },
        createdById: actor.id,
        createdByName: actor.fullName,
        updatedAt: new Date().toISOString(),
      };
      db.secureExamDefinitions.unshift(exam);
      saveDb(db);
      res.status(201).json({ success: true, data: { exam } });
    } catch (error) {
      handleSecureExamError(res, error);
    }
  }
);

supervisorSecureExamRoutes.put(
  '/studio/exams/:examId',
  requirePermission(STAFF_PERMISSIONS.EXAM_AI_REVIEW),
  (req, res) => {
    try {
      const db = getDb();
      const exam = db.secureExamDefinitions.find((item) => item.id === String(req.params.examId));
      if (!exam) throw new SecureExamHttpError(404, 'Examination not found.');
      if (exam.isPublished) throw new SecureExamHttpError(409, 'Published examinations cannot be edited in the draft studio.');
      const body = req.body && typeof req.body === 'object'
        ? req.body as Record<string, unknown>
        : {};
      const fields = draftExamFields(body, exam);
      if (db.secureExamDefinitions.some((item) =>
        item.id !== exam.id && item.code.toLowerCase() === fields.code.toLowerCase()
      )) {
        throw new SecureExamHttpError(409, 'An examination with this code already exists.');
      }
      Object.assign(exam, fields, { updatedAt: new Date().toISOString() });
      saveDb(db);
      res.json({ success: true, data: { exam } });
    } catch (error) {
      handleSecureExamError(res, error);
    }
  }
);

supervisorSecureExamRoutes.delete(
  '/studio/exams/:examId',
  requirePermission(STAFF_PERMISSIONS.EXAM_AI_REVIEW),
  (req, res) => {
    try {
      const db = getDb();
      const index = db.secureExamDefinitions.findIndex((item) => item.id === String(req.params.examId));
      if (index < 0) throw new SecureExamHttpError(404, 'Examination not found.');
      const exam = db.secureExamDefinitions[index];
      if (exam.isPublished) throw new SecureExamHttpError(409, 'Published examinations cannot be deleted.');
      if (db.secureExamSessions.some((session) => session.examId === exam.id)) {
        throw new SecureExamHttpError(409, 'An examination with candidate attempts cannot be deleted.');
      }
      db.secureExamDefinitions.splice(index, 1);
      saveDb(db);
      res.json({ success: true, data: { deleted: true } });
    } catch (error) {
      handleSecureExamError(res, error);
    }
  }
);

supervisorSecureExamRoutes.post(
  '/studio/exams/:examId/publish',
  requirePermission(STAFF_PERMISSIONS.EXAMINATIONS_MANAGE),
  (req, res) => {
    try {
      const db = getDb();
      const exam = db.secureExamDefinitions.find((item) => item.id === String(req.params.examId));
      if (!exam) throw new SecureExamHttpError(404, 'Examination not found.');
      if (exam.questions.some((question) => question.needsAnswerReview)) {
        throw new SecureExamHttpError(409, 'Resolve all question answer reviews before publishing this examination.');
      }
      exam.isPublished = true;
      exam.updatedAt = new Date().toISOString();
      saveDb(db);
      res.json({ success: true, data: { exam } });
    } catch (error) {
      handleSecureExamError(res, error);
    }
  }
);

supervisorSecureExamRoutes.get(
  '/sessions',
  requirePermission(STAFF_PERMISSIONS.ACADEMICS_VIEW),
  (_req, res) => {
    try {
      const data = secureExamService.getSupervisorOverview();
      res.json({ success: true, data });
    } catch (err) {
      handleSecureExamError(res, err);
    }
  }
);

supervisorSecureExamRoutes.get(
  '/sessions/:sessionId',
  requirePermission(STAFF_PERMISSIONS.ACADEMICS_VIEW),
  (req, res) => {
    try {
      const data = secureExamService.inspectSupervisorSession(String(req.params.sessionId));
      res.json({ success: true, data });
    } catch (err) {
      handleSecureExamError(res, err);
    }
  }
);

supervisorSecureExamRoutes.post(
  '/sessions/:sessionId/intervene',
  requirePermission(STAFF_PERMISSIONS.EXAMINATIONS_MANAGE),
  (req, res) => {
    try {
      const actor = req.staffUser!;
      const action = req.body?.action === 'FORCE_SUBMIT' ? 'FORCE_SUBMIT' : 'TERMINATE';
      const data = secureExamService.supervisorInterveneSession({
        sessionId: String(req.params.sessionId),
        action,
        reason: String(req.body?.reason ?? ''),
        actorId: actor.id,
        actorName: actor.fullName,
      });
      res.json({ success: true, data });
    } catch (err) {
      handleSecureExamError(res, err);
    }
  }
);

supervisorSecureExamRoutes.post(
  '/sessions/:sessionId/extend-time',
  requirePermission(STAFF_PERMISSIONS.EXAMINATIONS_MANAGE),
  (req, res) => {
    try {
      const actor = req.staffUser!;
      const data = secureExamService.extendSessionTime({
        sessionId: String(req.params.sessionId),
        additionalSeconds: Number(req.body?.additionalSeconds),
        reason: String(req.body?.reason ?? ''),
        actorId: actor.id,
        actorName: actor.fullName,
      });
      res.json({ success: true, data });
    } catch (err) {
      handleSecureExamError(res, err);
    }
  }
);

supervisorSecureExamRoutes.post(
  '/sessions/:sessionId/restore',
  requirePermission(STAFF_PERMISSIONS.EXAMINATIONS_MANAGE),
  (req, res) => {
    try {
      const actor = req.staffUser!;
      const data = secureExamService.restoreSession({
        sessionId: String(req.params.sessionId),
        reason: String(req.body?.reason ?? ''),
        graceSeconds:
          req.body?.graceSeconds !== undefined ? Number(req.body.graceSeconds) : undefined,
        actorId: actor.id,
        actorName: actor.fullName,
      });
      res.json({ success: true, data });
    } catch (err) {
      handleSecureExamError(res, err);
    }
  }
);

supervisorSecureExamRoutes.get(
  '/events',
  requirePermission(STAFF_PERMISSIONS.ACADEMICS_VIEW),
  (req, res) => {
    const unsubscribe = examEventsStream.subscribe(res);
    req.on('close', unsubscribe);
  }
);

supervisorSecureExamRoutes.get(
  '/:examId/events',
  requirePermission(STAFF_PERMISSIONS.ACADEMICS_VIEW),
  (req, res) => {
    const unsubscribe = examEventsStream.subscribe(res, String(req.params.examId));
    req.on('close', unsubscribe);
  }
);

supervisorSecureExamRoutes.get(
  '/reports',
  requirePermission(STAFF_PERMISSIONS.ACADEMICS_VIEW),
  (req, res) => {
    try {
      const examId =
        typeof req.query.examId === 'string' && req.query.examId.trim()
          ? req.query.examId.trim()
          : undefined;
      const data = secureExamService.getExamReports(examId);
      res.json({ success: true, data });
    } catch (err) {
      handleSecureExamError(res, err);
    }
  }
);

supervisorSecureExamRoutes.get(
  '/:examId/reports/attendance',
  requirePermission(STAFF_PERMISSIONS.ACADEMICS_VIEW),
  (req, res) => {
    try {
      const data = secureExamService.getExamReports(String(req.params.examId));
      res.json({ success: true, data: { attendance: data.attendance } });
    } catch (err) {
      handleSecureExamError(res, err);
    }
  }
);

supervisorSecureExamRoutes.get(
  '/:examId/reports/security',
  requirePermission(STAFF_PERMISSIONS.ACADEMICS_VIEW),
  (req, res) => {
    try {
      const data = secureExamService.getExamReports(String(req.params.examId));
      res.json({ success: true, data: { incidents: data.incidents } });
    } catch (err) {
      handleSecureExamError(res, err);
    }
  }
);

supervisorSecureExamRoutes.get(
  '/audit',
  requirePermission(STAFF_PERMISSIONS.ACADEMICS_VIEW),
  (req, res) => {
    try {
      const examId =
        typeof req.query.examId === 'string' && req.query.examId.trim()
          ? req.query.examId.trim()
          : undefined;
      const data = secureExamService.getExamReports(examId);
      res.json({ success: true, data: { auditLogs: data.auditLogs } });
    } catch (err) {
      handleSecureExamError(res, err);
    }
  }
);

supervisorSecureExamRoutes.post(
  '/incidents/:incidentId/review',
  requirePermission(STAFF_PERMISSIONS.EXAMINATIONS_MANAGE),
  (req, res) => {
    try {
      const actor = req.staffUser!;
      const data = secureExamService.reviewIncident({
        incidentId: String(req.params.incidentId),
        status: String(req.body?.status ?? '') as ExamIncidentStatus,
        reviewerNotes: typeof req.body?.reviewerNotes === 'string' ? req.body.reviewerNotes : undefined,
        actorId: actor.id,
        actorName: actor.fullName,
      });
      res.json({ success: true, data });
    } catch (err) {
      handleSecureExamError(res, err);
    }
  }
);

supervisorSecureExamRoutes.put(
  '/exams/:examId/security-config',
  requirePermission(STAFF_PERMISSIONS.EXAMINATIONS_MANAGE),
  (req, res) => {
    try {
      const actor = req.staffUser!;
      const patch = (req.body?.securityPolicy ?? req.body ?? {}) as Partial<ExamSecurityPolicy>;
      const data = secureExamService.updateExamSecurityPolicy({
        examId: String(req.params.examId),
        policyPatch: patch,
        actorId: actor.id,
        actorName: actor.fullName,
      });
      res.json({ success: true, data });
    } catch (err) {
      handleSecureExamError(res, err);
    }
  }
);

supervisorSecureExamRoutes.post(
  '/expire-overdue',
  requirePermission(STAFF_PERMISSIONS.EXAMINATIONS_MANAGE),
  (_req, res) => {
    try {
      const data = secureExamService.expireActiveSessions();
      res.json({ success: true, data });
    } catch (err) {
      handleSecureExamError(res, err);
    }
  }
);

supervisorSecureExamRoutes.get(
  '/messages',
  requirePermission(STAFF_PERMISSIONS.ACADEMICS_VIEW),
  (req, res) => {
    try {
      const sessionId =
        typeof req.query.sessionId === 'string' && req.query.sessionId.trim()
          ? req.query.sessionId.trim()
          : undefined;
      const data = secureExamService.listAllSupervisorMessages(sessionId);
      res.json({ success: true, data });
    } catch (err) {
      handleSecureExamError(res, err);
    }
  }
);

supervisorSecureExamRoutes.post(
  '/sessions/:sessionId/messages',
  requirePermission(STAFF_PERMISSIONS.EXAMINATIONS_MANAGE),
  (req, res) => {
    try {
      const actor = req.staffUser!;
      const message = secureExamService.sendSupervisorMessage({
        sessionId: String(req.params.sessionId),
        actorId: actor.id,
        actorName: actor.fullName,
        kind: req.body?.kind as ExamMessageKind | undefined,
        priority: req.body?.priority as ExamMessagePriority | undefined,
        body: String(req.body?.body ?? ''),
      });
      examMessagingHub.broadcastMessage(message);
      res.status(201).json({ success: true, data: { message } });
    } catch (err) {
      handleSecureExamError(res, err);
    }
  }
);

supervisorSecureExamRoutes.post(
  '/sessions/:sessionId/messages/read',
  requirePermission(STAFF_PERMISSIONS.ACADEMICS_VIEW),
  (req, res) => {
    try {
      const sessionId = String(req.params.sessionId);
      const result = secureExamService.markSessionMessagesRead({
        sessionId,
        readerRole: 'SUPERVISOR',
      });
      examMessagingHub.broadcastReadReceipt(sessionId, 'SUPERVISOR');
      res.json({ success: true, data: result });
    } catch (err) {
      handleSecureExamError(res, err);
    }
  }
);

supervisorSecureExamRoutes.post(
  '/exams/:examId/broadcast-instruction',
  requirePermission(STAFF_PERMISSIONS.EXAMINATIONS_MANAGE),
  (req, res) => {
    try {
      const actor = req.staffUser!;
      const messages = secureExamService.broadcastSupervisorInstruction({
        examId: String(req.params.examId),
        actorId: actor.id,
        actorName: actor.fullName,
        priority: req.body?.priority as ExamMessagePriority | undefined,
        body: String(req.body?.body ?? ''),
      });
      examMessagingHub.broadcastMessages(messages);
      res.status(201).json({ success: true, data: { messages, count: messages.length } });
    } catch (err) {
      handleSecureExamError(res, err);
    }
  }
);

