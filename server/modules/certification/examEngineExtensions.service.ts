import crypto from 'node:crypto';
import { getDb, saveDb, type PortalDatabase } from '../../data/store.ts';
import type {
  ExamMarkingRecord,
  ExamMarkingRound,
  ExamMarkingRubricRecord,
  ExamModerationRecord,
  ExamResultDecisionRecord,
  PracticalTaskSubmissionRecord,
  QuestionBankEntry,
} from './certification.types.ts';

export class ExamEngineError extends Error {
  statusCode: number;
  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
  }
}

export interface ExamActor {
  id: string;
  fullName: string;
  role: string;
  registrationNumber?: string;
  permissions?: string[];
}

export interface CandidatePaperSnapshot {
  attemptKey: string;
  paperId: string;
  studentRegNo: string;
  seed: string;
  frozenAt: string;
  paperTitle: string;
  examBody: string;
  moduleCode: string;
  durationMinutes: number;
  totalMarks: number;
  passMark: number;
  questions: Array<{
    position: number;
    id: string;
    code: string;
    title: string;
    questionType: QuestionBankEntry['questionType'];
    difficulty: QuestionBankEntry['difficulty'];
    marks: number;
    prompt: string;
    options?: string[];
    matchingPrompts?: string[];
    matchingChoices?: string[];
    orderingItems?: string[];
    programmingLanguage?: string;
    starterCode?: string;
    audioReferencePhrase?: string;
    practicalChecklistPrompt?: string[];
    version: number;
  }>;
}

type ExtendedCertState = ReturnType<typeof getDb>['certificationState'] & {
  candidatePaperSnapshots?: CandidatePaperSnapshot[];
};

const SEED_RUBRICS: ExamMarkingRubricRecord[] = [
  {
    id: 'rub-icdl-m03-prac',
    examId: 'exam-icdl-m03',
    questionId: null,
    title: 'ICDL Spreadsheets Practical Marking Rubric',
    description: 'Standard rubric for formula accuracy, pivot summaries, and formatting.',
    maxMarks: 40,
    createdById: 'usr-exam-001',
    createdAt: '2026-02-01T08:00:00.000Z',
    updatedAt: '2026-02-01T08:00:00.000Z',
    criteria: [
      {
        id: 'crit-001',
        rubricId: 'rub-icdl-m03-prac',
        label: 'Lookup & Conditional Formulas',
        description: 'Correct use of XLOOKUP/VLOOKUP, IF, and SUMIFS without hardcoded totals.',
        maxMarks: 15,
        sortOrder: 1,
      },
      {
        id: 'crit-002',
        rubricId: 'rub-icdl-m03-prac',
        label: 'Pivot Table & Chart Construction',
        description: 'Accurate grouping, labels, and axis readability.',
        maxMarks: 15,
        sortOrder: 2,
      },
      {
        id: 'crit-003',
        rubricId: 'rub-icdl-m03-prac',
        label: 'Workbook Formatting & Validation',
        description: 'Currency formatting, cell protection, and print area readiness.',
        maxMarks: 10,
        sortOrder: 3,
      },
    ],
  },
];

export function ensureExamEngineExtensionsState(db: PortalDatabase): ExtendedCertState {
  const cs = db.certificationState as ExtendedCertState;
  if (!Array.isArray(cs.practicalTaskSubmissions)) cs.practicalTaskSubmissions = [];
  if (!Array.isArray(cs.examMarkingRubrics) || cs.examMarkingRubrics.length === 0) {
    cs.examMarkingRubrics = SEED_RUBRICS.map((r) => ({
      ...r,
      criteria: r.criteria.map((c) => ({ ...c })),
    }));
  }
  if (!Array.isArray(cs.examMarkingRecords)) cs.examMarkingRecords = [];
  if (!Array.isArray(cs.examModerationRecords)) cs.examModerationRecords = [];
  if (!Array.isArray(cs.examResultDecisions)) cs.examResultDecisions = [];
  if (!Array.isArray(cs.candidatePaperSnapshots)) cs.candidatePaperSnapshots = [];
  return cs;
}

function deterministicHash(seed: string): number {
  const digest = crypto.createHash('sha256').update(seed).digest();
  return digest.readUInt32BE(0);
}

function seededShuffle<T>(items: T[], seed: string): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = deterministicHash(`${seed}:${i}`) % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function normalizeText(value: unknown): string {
  return String(value ?? '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

export interface ObjectiveMarkingOptions {
  partialMarking?: boolean;
  negativePenaltyPerWrong?: number;
}

export interface ObjectiveMarkingResult {
  questionId: string;
  questionType: QuestionBankEntry['questionType'];
  autoGraded: boolean;
  requiresHumanMarking: boolean;
  isCorrect: boolean | null;
  score: number | null;
  maxScore: number;
  feedback: string;
}

const SUBJECTIVE_TYPES = new Set<QuestionBankEntry['questionType']>([
  'ESSAY',
  'PRACTICAL_TASK',
  'PROGRAMMING_CODE',
  'PRONUNCIATION_AUDIO',
]);

/**
 * Pure objective scoring engine across all objective QuestionBankEntry types.
 * Never auto-scores subjective types (ESSAY, PRACTICAL_TASK, PROGRAMMING_CODE, PRONUNCIATION_AUDIO).
 */
export function markObjectiveAnswer(
  question: Pick<
    QuestionBankEntry,
    | 'id'
    | 'questionType'
    | 'marks'
    | 'correctAnswerKey'
    | 'correctAnswers'
    | 'acceptedSpellings'
    | 'numericalTolerance'
    | 'matchingPairs'
    | 'orderingItems'
  >,
  submittedAnswer: unknown,
  options: ObjectiveMarkingOptions = {}
): ObjectiveMarkingResult {
  const maxScore = Number(question.marks || 0);

  if (SUBJECTIVE_TYPES.has(question.questionType)) {
    return {
      questionId: question.id,
      questionType: question.questionType,
      autoGraded: false,
      requiresHumanMarking: true,
      isCorrect: null,
      score: null,
      maxScore,
      feedback: `${question.questionType} requires human or rubric-assisted marking.`,
    };
  }

  if (submittedAnswer === undefined || submittedAnswer === null || submittedAnswer === '') {
    return {
      questionId: question.id,
      questionType: question.questionType,
      autoGraded: true,
      requiresHumanMarking: false,
      isCorrect: false,
      score: 0,
      maxScore,
      feedback: 'No answer submitted.',
    };
  }

  switch (question.questionType) {
    case 'SINGLE_CHOICE_MCQ':
    case 'TRUE_FALSE': {
      const expected = normalizeText(question.correctAnswerKey);
      const actual = normalizeText(submittedAnswer);
      const ok = Boolean(expected) && actual === expected;
      return {
        questionId: question.id,
        questionType: question.questionType,
        autoGraded: true,
        requiresHumanMarking: false,
        isCorrect: ok,
        score: ok ? maxScore : 0,
        maxScore,
        feedback: ok ? 'Correct choice.' : 'Incorrect choice.',
      };
    }

    case 'MULTIPLE_RESPONSE_MCQ': {
      const expectedList = (
        question.correctAnswers && question.correctAnswers.length > 0
          ? question.correctAnswers
          : String(question.correctAnswerKey || '')
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean)
      ).map(normalizeText);
      const expectedSet = new Set(expectedList);
      const selectedArr = Array.isArray(submittedAnswer)
        ? submittedAnswer.map(normalizeText).filter(Boolean)
        : String(submittedAnswer)
            .split(',')
            .map(normalizeText)
            .filter(Boolean);
      const selectedSet = new Set(selectedArr);

      let correctPicked = 0;
      let wrongPicked = 0;
      for (const item of selectedSet) {
        if (expectedSet.has(item)) correctPicked += 1;
        else wrongPicked += 1;
      }

      const exact =
        expectedSet.size > 0 &&
        correctPicked === expectedSet.size &&
        wrongPicked === 0;

      if (options.partialMarking && expectedSet.size > 0) {
        const perCorrect = maxScore / expectedSet.size;
        const penalty = Number(options.negativePenaltyPerWrong ?? perCorrect * 0.5);
        const raw = correctPicked * perCorrect - wrongPicked * penalty;
        const bounded = Math.max(0, Math.min(maxScore, Math.round(raw * 100) / 100));
        return {
          questionId: question.id,
          questionType: question.questionType,
          autoGraded: true,
          requiresHumanMarking: false,
          isCorrect: exact,
          score: bounded,
          maxScore,
          feedback: exact
            ? 'All correct options selected.'
            : `Partial marking applied (${correctPicked}/${expectedSet.size} correct, ${wrongPicked} incorrect).`,
        };
      }

      return {
        questionId: question.id,
        questionType: question.questionType,
        autoGraded: true,
        requiresHumanMarking: false,
        isCorrect: exact,
        score: exact ? maxScore : 0,
        maxScore,
        feedback: exact ? 'All correct options selected.' : 'Incorrect combination.',
      };
    }

    case 'SPELLING_LANGUAGE': {
      const accepted = new Set(
        [
          question.correctAnswerKey,
          ...(question.acceptedSpellings || []),
          ...(question.correctAnswers || []),
        ]
          .filter(Boolean)
          .map(normalizeText)
      );
      const ok = accepted.has(normalizeText(submittedAnswer));
      return {
        questionId: question.id,
        questionType: question.questionType,
        autoGraded: true,
        requiresHumanMarking: false,
        isCorrect: ok,
        score: ok ? maxScore : 0,
        maxScore,
        feedback: ok ? 'Accepted spelling/language response.' : 'Did not match accepted spellings.',
      };
    }

    case 'SHORT_ANSWER':
    case 'FILL_IN_BLANKS': {
      const accepted = new Set(
        [question.correctAnswerKey, ...(question.correctAnswers || [])]
          .filter(Boolean)
          .map(normalizeText)
      );
      if (accepted.size === 0) {
        return {
          questionId: question.id,
          questionType: question.questionType,
          autoGraded: false,
          requiresHumanMarking: true,
          isCorrect: null,
          score: null,
          maxScore,
          feedback: 'No objective key configured; queued for lecturer review.',
        };
      }
      const ok = accepted.has(normalizeText(submittedAnswer));
      return {
        questionId: question.id,
        questionType: question.questionType,
        autoGraded: true,
        requiresHumanMarking: false,
        isCorrect: ok,
        score: ok ? maxScore : 0,
        maxScore,
        feedback: ok ? 'Matched expected answer.' : 'Did not match expected answer.',
      };
    }

    case 'NUMERICAL': {
      const expectedNum = Number(question.correctAnswerKey);
      const actualNum = Number(submittedAnswer);
      const tolerance = Math.abs(Number(question.numericalTolerance ?? 0));
      if (!Number.isFinite(expectedNum) || !Number.isFinite(actualNum)) {
        return {
          questionId: question.id,
          questionType: question.questionType,
          autoGraded: true,
          requiresHumanMarking: false,
          isCorrect: false,
          score: 0,
          maxScore,
          feedback: 'Invalid numerical response.',
        };
      }
      const ok = Math.abs(actualNum - expectedNum) <= tolerance;
      return {
        questionId: question.id,
        questionType: question.questionType,
        autoGraded: true,
        requiresHumanMarking: false,
        isCorrect: ok,
        score: ok ? maxScore : 0,
        maxScore,
        feedback: ok
          ? `Within numerical tolerance (±${tolerance}).`
          : `Expected ${expectedNum} (±${tolerance}).`,
      };
    }

    case 'MATCHING': {
      const pairs = question.matchingPairs || [];
      const submittedMap =
        submittedAnswer && typeof submittedAnswer === 'object' && !Array.isArray(submittedAnswer)
          ? (submittedAnswer as Record<string, unknown>)
          : {};
      if (pairs.length === 0) {
        return {
          questionId: question.id,
          questionType: question.questionType,
          autoGraded: false,
          requiresHumanMarking: true,
          isCorrect: null,
          score: null,
          maxScore,
          feedback: 'Matching key missing.',
        };
      }
      let matched = 0;
      for (const pair of pairs) {
        if (normalizeText(submittedMap[pair.left]) === normalizeText(pair.right)) {
          matched += 1;
        }
      }
      const exact = matched === pairs.length;
      const score = options.partialMarking
        ? Math.round((matched / pairs.length) * maxScore * 100) / 100
        : exact
        ? maxScore
        : 0;
      return {
        questionId: question.id,
        questionType: question.questionType,
        autoGraded: true,
        requiresHumanMarking: false,
        isCorrect: exact,
        score,
        maxScore,
        feedback: `${matched}/${pairs.length} pairs matched.`,
      };
    }

    case 'ORDERING': {
      const expected = (question.orderingItems || []).map(normalizeText);
      const actual = Array.isArray(submittedAnswer)
        ? submittedAnswer.map(normalizeText)
        : [];
      const ok =
        expected.length > 0 &&
        actual.length === expected.length &&
        expected.every((val, idx) => actual[idx] === val);
      return {
        questionId: question.id,
        questionType: question.questionType,
        autoGraded: true,
        requiresHumanMarking: false,
        isCorrect: ok,
        score: ok ? maxScore : 0,
        maxScore,
        feedback: ok ? 'Exact sequence matched.' : 'Sequence order incorrect.',
      };
    }

    default:
      return {
        questionId: question.id,
        questionType: question.questionType,
        autoGraded: false,
        requiresHumanMarking: true,
        isCorrect: null,
        score: null,
        maxScore,
        feedback: 'Requires manual review.',
      };
  }
}

export const examEngineExtensionsService = {
  /**
   * Builds and freezes a candidate paper snapshot for an attempt without leaking any answer keys.
   * Deterministic order persists across reconnects and edits to source questions.
   */
  buildCandidatePaper(
    actor: ExamActor,
    input: { paperId: string; attemptKey: string; studentRegNo?: string }
  ): CandidatePaperSnapshot {
    const db = getDb();
    const cs = ensureExamEngineExtensionsState(db);
    const isStudent = actor.role === 'STUDENT' || Boolean(actor.registrationNumber);
    const studentRegNo = isStudent
      ? actor.registrationNumber!.trim().toUpperCase()
      : (input.studentRegNo || '').trim().toUpperCase();

    if (!studentRegNo || !input.attemptKey || !input.paperId) {
      throw new ExamEngineError(400, 'paperId, attemptKey, and studentRegNo are required.');
    }

    const existing = cs.candidatePaperSnapshots!.find(
      (s) =>
        s.attemptKey === input.attemptKey &&
        s.paperId === input.paperId &&
        s.studentRegNo === studentRegNo
    );
    if (existing) {
      return existing;
    }

    const paper = cs.examPapers.find((p) => p.id === input.paperId);
    if (!paper) {
      throw new ExamEngineError(404, 'Examination paper blueprint not found.');
    }

    const rawQuestions = paper.questionIds
      .map((id) => cs.questionBank.find((q) => q.id === id))
      .filter((q): q is QuestionBankEntry => Boolean(q));

    const seed = `${input.attemptKey}:${paper.id}:${studentRegNo}`;
    const ordered = paper.randomizeQuestions ? seededShuffle(rawQuestions, seed) : rawQuestions;

    const frozenQuestions: CandidatePaperSnapshot['questions'] = ordered.map((q, idx) => {
      const options =
        q.options && paper.randomizeOptions
          ? seededShuffle([...q.options], `${seed}:opt:${q.id}`)
          : q.options
          ? [...q.options]
          : undefined;
      const matchingPrompts = q.matchingPairs?.map((p) => p.left);
      const matchingChoices = q.matchingPairs
        ? seededShuffle(
            q.matchingPairs.map((p) => p.right),
            `${seed}:match:${q.id}`
          )
        : undefined;
      const orderingItems = q.orderingItems
        ? seededShuffle([...q.orderingItems], `${seed}:ord:${q.id}`)
        : undefined;

      // Strip all answer keys & secret grading thresholds
      return {
        position: idx + 1,
        id: q.id,
        code: q.code,
        title: q.title,
        questionType: q.questionType,
        difficulty: q.difficulty,
        marks: q.marks,
        prompt: q.prompt,
        options,
        matchingPrompts,
        matchingChoices,
        orderingItems,
        programmingLanguage: q.programmingLanguage,
        starterCode: q.starterCode,
        audioReferencePhrase: q.audioReferencePhrase,
        practicalChecklistPrompt: q.practicalChecklist ? [...q.practicalChecklist] : undefined,
        version: q.version,
      };
    });

    const snapshot: CandidatePaperSnapshot = {
      attemptKey: input.attemptKey,
      paperId: paper.id,
      studentRegNo,
      seed,
      frozenAt: new Date().toISOString(),
      paperTitle: paper.title,
      examBody: paper.examBody,
      moduleCode: paper.moduleCode,
      durationMinutes: paper.durationMinutes,
      totalMarks: paper.totalMarks,
      passMark: paper.passMark,
      questions: frozenQuestions,
    };

    cs.candidatePaperSnapshots!.push(snapshot);
    saveDb(db);
    return snapshot;
  },

  // ============================================================================
  // PRACTICAL EXAMINATION WORKFLOW (LINKED TO CENTRAL DMS)
  // ============================================================================

  startPracticalTask(
    actor: ExamActor,
    input: { examSessionId: string; questionId: string; maxScore?: number }
  ) {
    const db = getDb();
    const cs = ensureExamEngineExtensionsState(db);
    const studentRegNo = actor.registrationNumber?.trim().toUpperCase();
    if (!studentRegNo) {
      throw new ExamEngineError(403, 'Candidate session required to start a practical task.');
    }
    const existing = cs.practicalTaskSubmissions!.find(
      (s) =>
        s.examSessionId === input.examSessionId &&
        s.questionId === input.questionId &&
        s.studentRegNo === studentRegNo
    );
    return {
      examSessionId: input.examSessionId,
      questionId: input.questionId,
      studentRegNo,
      startedAt: existing?.startedAt || new Date().toISOString(),
      previousSubmissions: cs.practicalTaskSubmissions!.filter(
        (s) =>
          s.examSessionId === input.examSessionId &&
          s.questionId === input.questionId &&
          s.studentRegNo === studentRegNo
      ).length,
      maxScore: input.maxScore ?? 40,
    };
  },

  submitPracticalTask(
    actor: ExamActor,
    input: {
      examSessionId: string;
      questionId: string;
      documentId: string;
      maxScore?: number;
      allowedExtensions?: string[];
      maxFileSizeBytes?: number;
      allowMultipleSubmissions?: boolean;
      maxSubmissions?: number;
    }
  ): PracticalTaskSubmissionRecord {
    const db = getDb();
    const cs = ensureExamEngineExtensionsState(db);
    const studentRegNo = actor.registrationNumber?.trim().toUpperCase();
    if (!studentRegNo) {
      throw new ExamEngineError(403, 'Candidate session required to submit practical artifacts.');
    }
    if (!input.examSessionId || !input.questionId || !input.documentId) {
      throw new ExamEngineError(400, 'examSessionId, questionId, and documentId are required.');
    }

    const doc = db.documents.find((d) => d.id === input.documentId);
    if (!doc) {
      throw new ExamEngineError(404, 'Referenced DMS document was not found.');
    }

    // Strict DMS ownership validation
    const ownsDoc =
      doc.ownerId === actor.id ||
      doc.createdById === actor.id ||
      (doc.relatedStudentOrStaffId &&
        doc.relatedStudentOrStaffId.toUpperCase() === studentRegNo);
    if (!ownsDoc) {
      throw new ExamEngineError(403, 'You may only submit DMS documents owned by your candidate account.');
    }

    // Clean virus/security scan check
    if (doc.scanStatus !== 'VERIFIED_CLEAN') {
      throw new ExamEngineError(
        400,
        `DMS document ${doc.referenceNumber} has scan status ${doc.scanStatus} and cannot be submitted.`
      );
    }

    // File extension & size validation
    const fileName = doc.originalFileName || 'document';
    const ext = fileName.includes('.')
      ? `.${fileName.split('.').pop()!.toLowerCase()}`
      : '';
    const allowedExts = (
      input.allowedExtensions && input.allowedExtensions.length > 0
        ? input.allowedExtensions
        : ['.xlsx', '.xls', '.csv', '.docx', '.pdf', '.zip', '.py', '.sql', '.pptx']
    ).map((e) => (e.startsWith('.') ? e.toLowerCase() : `.${e.toLowerCase()}`));

    if (!allowedExts.includes(ext)) {
      throw new ExamEngineError(
        400,
        `File type ${ext || 'unknown'} is not allowed. Accepted: ${allowedExts.join(', ')}`
      );
    }

    const fileBytes = doc.fileSizeBytes || 0;
    const maxBytes = input.maxFileSizeBytes ?? 25 * 1024 * 1024;
    if (fileBytes > maxBytes) {
      throw new ExamEngineError(400, `File exceeds maximum allowed size (${maxBytes} bytes).`);
    }

    const prior = cs.practicalTaskSubmissions!.filter(
      (s) =>
        s.examSessionId === input.examSessionId &&
        s.questionId === input.questionId &&
        s.studentRegNo === studentRegNo
    );

    const allowMultiple = input.allowMultipleSubmissions ?? false;
    const cap = allowMultiple ? Math.max(1, input.maxSubmissions ?? 3) : 1;
    if (prior.length >= cap) {
      throw new ExamEngineError(
        409,
        `Maximum practical submission limit (${cap}) reached for this task.`
      );
    }

    const now = new Date().toISOString();
    const record: PracticalTaskSubmissionRecord = {
      id: `prac-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      examSessionId: input.examSessionId,
      questionId: input.questionId,
      studentRegNo,
      documentId: doc.id,
      fileName,
      fileExtension: ext,
      fileSizeBytes: fileBytes,
      scanStatus: doc.scanStatus,
      attemptNumber: prior.length + 1,
      status: 'SUBMITTED',
      score: null,
      maxScore: input.maxScore ?? 40,
      reviewerId: null,
      reviewerName: null,
      reviewNotes: null,
      startedAt: now,
      submittedAt: now,
      reviewedAt: null,
    };

    cs.practicalTaskSubmissions!.unshift(record);
    saveDb(db);
    return record;
  },

  listPracticalSubmissions(filters?: { studentRegNo?: string; examSessionId?: string }) {
    const db = getDb();
    const cs = ensureExamEngineExtensionsState(db);
    return cs.practicalTaskSubmissions!.filter((s) => {
      if (
        filters?.studentRegNo &&
        s.studentRegNo.toUpperCase() !== filters.studentRegNo.trim().toUpperCase()
      ) {
        return false;
      }
      if (filters?.examSessionId && s.examSessionId !== filters.examSessionId) {
        return false;
      }
      return true;
    });
  },

  reviewPracticalTask(
    actor: ExamActor,
    submissionId: string,
    input: { score: number; reviewNotes: string; status: 'GRADED' | 'REJECTED' }
  ): PracticalTaskSubmissionRecord {
    const db = getDb();
    const cs = ensureExamEngineExtensionsState(db);
    if (actor.role === 'STUDENT' || actor.registrationNumber) {
      throw new ExamEngineError(403, 'Students cannot grade practical exam submissions.');
    }
    const sub = cs.practicalTaskSubmissions!.find((s) => s.id === submissionId);
    if (!sub) {
      throw new ExamEngineError(404, 'Practical submission not found.');
    }
    const score = Number(input.score);
    if (!Number.isFinite(score) || score < 0 || score > sub.maxScore) {
      throw new ExamEngineError(400, `Score must be between 0 and ${sub.maxScore}.`);
    }
    const notes = (input.reviewNotes || '').trim();
    if (notes.length < 5) {
      throw new ExamEngineError(400, 'Review notes must be at least 5 characters.');
    }

    sub.score = score;
    sub.status = input.status;
    sub.reviewerId = actor.id;
    sub.reviewerName = actor.fullName;
    sub.reviewNotes = notes;
    sub.reviewedAt = new Date().toISOString();
    saveDb(db);
    return sub;
  },

  // ============================================================================
  // SUPERVISOR MONITORING COUNTS & CONTROLLED TERMINATION
  // ============================================================================

  getSupervisorSessionMonitor(sessionId: string) {
    const db = getDb();
    const cs = ensureExamEngineExtensionsState(db);
    const sess = cs.invigilatorSessions.find(
      (s) => s.id === sessionId || s.sessionRef === sessionId
    );
    if (!sess) {
      throw new ExamEngineError(404, 'Invigilator session not found.');
    }

    const counts = {
      REGISTERED: sess.candidates.length,
      CHECKED_IN: 0,
      ACTIVE: 0,
      DISCONNECTED: 0,
      SUBMITTED: 0,
      EXPIRED: 0,
      TERMINATED: 0,
      ABSENT: 0,
    };

    for (const c of sess.candidates) {
      if (c.attendanceStatus === 'PRESENT' || c.attendanceStatus === 'LATE') {
        counts.CHECKED_IN += 1;
      }
      if (c.attendanceStatus === 'ABSENT') {
        counts.ABSENT += 1;
      }
      const state = String(c.examConnectionState || 'NOT_STARTED');
      if (state === 'ACTIVE') counts.ACTIVE += 1;
      else if (state === 'DISCONNECTED') counts.DISCONNECTED += 1;
      else if (state === 'SUBMITTED') counts.SUBMITTED += 1;
      else if (state === 'EXPIRED') counts.EXPIRED += 1;
      else if (state === 'TERMINATED') counts.TERMINATED += 1;
    }

    return {
      sessionId: sess.id,
      sessionRef: sess.sessionRef,
      examTitle: sess.examTitle,
      status: sess.status,
      counts,
      candidates: sess.candidates,
    };
  },

  terminateCandidateSessionControlled(
    actor: ExamActor,
    sessionId: string,
    studentRegNo: string,
    reason: string
  ) {
    const db = getDb();
    const cs = ensureExamEngineExtensionsState(db);
    const cleanReason = (reason || '').trim();
    if (cleanReason.length < 10) {
      throw new ExamEngineError(
        400,
        'Controlled termination requires an explicit reason of at least 10 characters.'
      );
    }

    const sess = cs.invigilatorSessions.find(
      (s) => s.id === sessionId || s.sessionRef === sessionId
    );
    if (!sess) {
      throw new ExamEngineError(404, 'Invigilator session not found.');
    }

    const targetReg = studentRegNo.trim().toUpperCase();
    const candidate = sess.candidates.find(
      (c) => c.studentRegNo.toUpperCase() === targetReg
    );
    if (!candidate) {
      throw new ExamEngineError(404, `Candidate ${targetReg} is not rostered in this session.`);
    }

    (candidate as { examConnectionState: string }).examConnectionState = 'TERMINATED';

    const secSession = db.secureExamSessions.find(
      (s) =>
        s.studentRegNo.toUpperCase() === targetReg &&
        (s.examId === sess.examId || s.id === sessionId) &&
        s.status === 'ACTIVE'
    );
    const now = new Date().toISOString();
    if (secSession) {
      secSession.status = 'TERMINATED';
      secSession.terminationReason = cleanReason;
      secSession.submittedAt = now;
    }

    const incidentId = `INC-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    db.secureExamIncidents.unshift({
      id: incidentId,
      sessionId: secSession?.id || sess.id,
      examId: sess.examId,
      examTitle: sess.examCode || sess.examId,
      studentId: secSession?.studentId || targetReg,
      studentRegNo: targetReg,
      studentName: candidate.studentName,
      severity: 'HIGH',
      status: 'CONFIRMED',
      summary: `Controlled session termination by ${actor.fullName}: ${cleanReason}`,
      eventCount: 1,
      reviewedByName: actor.fullName,
      reviewerNotes: cleanReason,
      reviewedAt: now,
      createdAt: now,
      updatedAt: now,
    });

    cs.auditLogs.unshift({
      id: `caud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      domain: 'INVIGILATOR',
      actorId: actor.id,
      actorName: actor.fullName,
      actorRole: actor.role,
      action: 'CONTROLLED_SESSION_TERMINATION',
      detail: `Terminated ${targetReg} in ${sess.sessionRef}: ${cleanReason}`,
      createdAt: now,
    });

    saveDb(db);
    return {
      sessionId: sess.id,
      studentRegNo: targetReg,
      status: 'TERMINATED',
      incidentId,
      reason: cleanReason,
    };
  },

  // ============================================================================
  // RUBRICS, MULTI-ROUND MARKING, MODERATION & SEPARATION-OF-DUTIES RELEASE
  // ============================================================================

  listMarkingRubrics(examId?: string) {
    const db = getDb();
    const cs = ensureExamEngineExtensionsState(db);
    return cs.examMarkingRubrics!.filter((r) => !examId || r.examId === examId);
  },

  createMarkingRubric(
    actor: ExamActor,
    input: {
      examId: string;
      questionId?: string;
      title: string;
      description?: string;
      criteria: Array<{ label: string; description?: string; maxMarks: number }>;
    }
  ): ExamMarkingRubricRecord {
    const db = getDb();
    const cs = ensureExamEngineExtensionsState(db);
    const title = (input.title || '').trim();
    if (!input.examId || !title || !Array.isArray(input.criteria) || input.criteria.length === 0) {
      throw new ExamEngineError(400, 'examId, title, and at least one rubric criterion are required.');
    }

    const rubricId = `rub-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    let maxMarks = 0;
    const criteria = input.criteria.map((c, idx) => {
      const m = Number(c.maxMarks);
      if (!c.label?.trim() || !Number.isFinite(m) || m <= 0) {
        throw new ExamEngineError(400, 'Each rubric criterion must have a label and positive maxMarks.');
      }
      maxMarks += m;
      return {
        id: `crit-${Date.now()}-${idx + 1}`,
        rubricId,
        label: c.label.trim(),
        description: (c.description || '').trim(),
        maxMarks: m,
        sortOrder: idx + 1,
      };
    });

    const now = new Date().toISOString();
    const rubric: ExamMarkingRubricRecord = {
      id: rubricId,
      examId: input.examId,
      questionId: input.questionId || null,
      title,
      description: (input.description || '').trim(),
      maxMarks,
      criteria,
      createdById: actor.id,
      createdAt: now,
      updatedAt: now,
    };
    cs.examMarkingRubrics!.unshift(rubric);
    saveDb(db);
    return rubric;
  },

  saveExamMark(
    actor: ExamActor,
    input: {
      markingSubmissionId: string;
      round?: ExamMarkingRound;
      manualScore: number;
      criterionScores?: Array<{
        criterionId: string;
        label: string;
        score: number;
        maxMarks: number;
        comment?: string;
      }>;
      feedback: string;
      submitForApproval?: boolean;
    }
  ): ExamMarkingRecord {
    const db = getDb();
    const cs = ensureExamEngineExtensionsState(db);
    const sub = cs.markingSubmissions.find((m) => m.id === input.markingSubmissionId);
    if (!sub) {
      throw new ExamEngineError(404, 'Marking submission not found.');
    }

    const maxManual = Math.max(0, sub.totalMarks - sub.objectiveScore);
    const manualScore = Number(input.manualScore);
    if (!Number.isFinite(manualScore) || manualScore < 0 || manualScore > maxManual) {
      throw new ExamEngineError(
        400,
        `Manual score must be between 0 and ${maxManual} (total ${sub.totalMarks}, objective ${sub.objectiveScore}).`
      );
    }

    const round: ExamMarkingRound = input.round || 'FIRST';
    const now = new Date().toISOString();
    const totalScore = sub.objectiveScore + manualScore;

    let record = cs.examMarkingRecords!.find(
      (r) =>
        r.markingSubmissionId === sub.id &&
        r.round === round &&
        r.markerId === actor.id
    );

    if (!record) {
      record = {
        id: `emrk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        markingSubmissionId: sub.id,
        examId: sub.moduleCode,
        studentRegNo: sub.studentRegNo,
        round,
        markerId: actor.id,
        markerName: actor.fullName,
        objectiveScore: sub.objectiveScore,
        manualScore,
        totalScore,
        maxScore: sub.totalMarks,
        criterionScores: Array.isArray(input.criterionScores) ? input.criterionScores : [],
        feedback: (input.feedback || '').trim() || 'Marked against rubric.',
        status: input.submitForApproval === false ? 'DRAFT' : 'SUBMITTED',
        approverId: null,
        approverName: null,
        approvedAt: null,
        createdAt: now,
        updatedAt: now,
      };
      cs.examMarkingRecords!.unshift(record);
    } else {
      record.manualScore = manualScore;
      record.totalScore = totalScore;
      record.criterionScores = Array.isArray(input.criterionScores)
        ? input.criterionScores
        : record.criterionScores;
      record.feedback = (input.feedback || '').trim() || record.feedback;
      record.status = input.submitForApproval === false ? 'DRAFT' : 'SUBMITTED';
      record.updatedAt = now;
    }

    // Update submission working manualScore & lecturerFeedback, keeping status non-released
    sub.manualScore = manualScore;
    sub.lecturerFeedback = record.feedback;
    sub.markedByName = actor.fullName;
    if (sub.moderationStatus === 'PENDING_MARKING' || sub.moderationStatus === 'AI_DRAFT_PENDING_HUMAN_REVIEW') {
      sub.moderationStatus = 'MODERATED';
    }

    saveDb(db);
    return record;
  },

  listMarkingRecords(markingSubmissionId?: string) {
    const db = getDb();
    const cs = ensureExamEngineExtensionsState(db);
    return {
      records: cs.examMarkingRecords!.filter(
        (r) => !markingSubmissionId || r.markingSubmissionId === markingSubmissionId
      ),
      moderations: cs.examModerationRecords!.filter(
        (m) => !markingSubmissionId || m.markingSubmissionId === markingSubmissionId
      ),
      decisions: cs.examResultDecisions!.filter(
        (d) => !markingSubmissionId || d.markingSubmissionId === markingSubmissionId
      ),
    };
  },

  compareMarkingRounds(markingSubmissionId: string) {
    const db = getDb();
    const cs = ensureExamEngineExtensionsState(db);
    const records = cs.examMarkingRecords!.filter(
      (r) => r.markingSubmissionId === markingSubmissionId
    );
    const first = records.find((r) => r.round === 'FIRST') || null;
    const second = records.find((r) => r.round === 'SECOND') || null;
    const finalRec = records.find((r) => r.round === 'FINAL') || null;
    const variance =
      first && second ? Math.abs(first.totalScore - second.totalScore) : 0;

    return {
      markingSubmissionId,
      first,
      second,
      final: finalRec,
      variance,
      requiresModeration: Boolean(first && second && variance > 5),
    };
  },

  moderateExamMark(
    actor: ExamActor,
    input: {
      markingRecordId: string;
      adjustedTotalScore?: number;
      outcome: 'CONFIRMED' | 'ADJUSTED' | 'REFERRED_BACK';
      reason: string;
    }
  ): { record: ExamMarkingRecord; moderation: ExamModerationRecord } {
    const db = getDb();
    const cs = ensureExamEngineExtensionsState(db);
    const reason = (input.reason || '').trim();
    if (reason.length < 10) {
      throw new ExamEngineError(
        400,
        'Moderation requires a written reason of at least 10 characters.'
      );
    }

    const record = cs.examMarkingRecords!.find((r) => r.id === input.markingRecordId);
    if (!record) {
      throw new ExamEngineError(404, 'Marking record not found.');
    }

    const previousTotalScore = record.totalScore;
    let adjustedTotal = previousTotalScore;
    if (input.outcome === 'ADJUSTED') {
      const next = Number(input.adjustedTotalScore);
      if (!Number.isFinite(next) || next < record.objectiveScore || next > record.maxScore) {
        throw new ExamEngineError(
          400,
          `Adjusted score must be between ${record.objectiveScore} and ${record.maxScore}.`
        );
      }
      adjustedTotal = next;
      record.totalScore = next;
      record.manualScore = next - record.objectiveScore;
    }

    record.status = input.outcome === 'REFERRED_BACK' ? 'DRAFT' : 'MODERATED';
    record.updatedAt = new Date().toISOString();

    const sub = cs.markingSubmissions.find((m) => m.id === record.markingSubmissionId);
    if (sub) {
      sub.manualScore = record.manualScore;
      sub.moderatedByName = actor.fullName;
      sub.moderatorNote = reason;
    }

    const moderation: ExamModerationRecord = {
      id: `emod-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      markingSubmissionId: record.markingSubmissionId,
      markingRecordId: record.id,
      moderatorId: actor.id,
      moderatorName: actor.fullName,
      previousTotalScore,
      adjustedTotalScore: adjustedTotal,
      reason,
      outcome: input.outcome,
      createdAt: new Date().toISOString(),
    };
    cs.examModerationRecords!.unshift(moderation);
    saveDb(db);
    return { record, moderation };
  },

  /**
   * Separation of duties: marker CANNOT approve their own marking record.
   */
  approveExamMark(actor: ExamActor, markingRecordId: string): ExamMarkingRecord {
    const db = getDb();
    const cs = ensureExamEngineExtensionsState(db);
    const record = cs.examMarkingRecords!.find((r) => r.id === markingRecordId);
    if (!record) {
      throw new ExamEngineError(404, 'Marking record not found.');
    }
    if (record.markerId === actor.id) {
      throw new ExamEngineError(
        403,
        'Separation of duties violation: the marker cannot approve their own marking record.'
      );
    }

    const now = new Date().toISOString();
    record.status = 'APPROVED';
    record.approverId = actor.id;
    record.approverName = actor.fullName;
    record.approvedAt = now;
    record.updatedAt = now;
    saveDb(db);
    return record;
  },

  approveExamResult(actor: ExamActor, markingSubmissionId: string): ExamResultDecisionRecord {
    const db = getDb();
    const cs = ensureExamEngineExtensionsState(db);
    const sub = cs.markingSubmissions.find((m) => m.id === markingSubmissionId);
    if (!sub) {
      throw new ExamEngineError(404, 'Marking submission not found.');
    }

    const approvedMark = cs.examMarkingRecords!.find(
      (r) => r.markingSubmissionId === sub.id && r.status === 'APPROVED'
    );
    const hasRecordsForSub = cs.examMarkingRecords!.some(
      (r) => r.markingSubmissionId === sub.id
    );
    if (hasRecordsForSub && !approvedMark) {
      throw new ExamEngineError(
        409,
        'An independently approved marking record is required before approving the result decision.'
      );
    }
    if (
      sub.moderationStatus === 'PENDING_MARKING' ||
      sub.moderationStatus === 'AI_DRAFT_PENDING_HUMAN_REVIEW'
    ) {
      throw new ExamEngineError(
        409,
        'Unmarked or unverified AI draft submissions cannot be approved.'
      );
    }

    const anyMarkerMatch = cs.examMarkingRecords!.some(
      (r) => r.markingSubmissionId === sub.id && r.markerId === actor.id
    );
    if (anyMarkerMatch) {
      throw new ExamEngineError(
        403,
        'Separation of duties violation: marker cannot approve their own marked submission result.'
      );
    }

    const finalScore = approvedMark
      ? approvedMark.totalScore
      : sub.objectiveScore + sub.manualScore;
    const passed = finalScore >= sub.passMark;
    const now = new Date().toISOString();

    let decision = cs.examResultDecisions!.find(
      (d) => d.markingSubmissionId === sub.id
    );
    if (!decision) {
      decision = {
        id: `edec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        markingSubmissionId: sub.id,
        examId: sub.moduleCode,
        studentRegNo: sub.studentRegNo,
        finalScore,
        maxScore: sub.totalMarks,
        passed,
        status: 'APPROVED',
        approvedById: actor.id,
        approvedByName: actor.fullName,
        approvedAt: now,
        releasedById: null,
        releasedByName: null,
        releasedAt: null,
        updatedAt: now,
      };
      cs.examResultDecisions!.unshift(decision);
    } else {
      decision.finalScore = finalScore;
      decision.passed = passed;
      decision.status = 'APPROVED';
      decision.approvedById = actor.id;
      decision.approvedByName = actor.fullName;
      decision.approvedAt = now;
      decision.updatedAt = now;
    }

    sub.approvedByName = actor.fullName;
    saveDb(db);
    return decision;
  },

  /**
   * Release requires an APPROVED ExamResultDecision; markers cannot release their own marks.
   */
  releaseExamResult(actor: ExamActor, markingSubmissionId: string): ExamResultDecisionRecord {
    const db = getDb();
    const cs = ensureExamEngineExtensionsState(db);
    const sub = cs.markingSubmissions.find((m) => m.id === markingSubmissionId);
    if (!sub) {
      throw new ExamEngineError(404, 'Marking submission not found.');
    }

    const decision = cs.examResultDecisions!.find(
      (d) => d.markingSubmissionId === sub.id
    );
    if (!decision || (decision.status !== 'APPROVED' && decision.status !== 'RELEASED')) {
      throw new ExamEngineError(
        409,
        'Result cannot be released until an authorized result approval decision is recorded.'
      );
    }

    const anyMarkerMatch = cs.examMarkingRecords!.some(
      (r) => r.markingSubmissionId === sub.id && r.markerId === actor.id
    );
    if (anyMarkerMatch) {
      throw new ExamEngineError(
        403,
        'Separation of duties violation: marker cannot release their own marked result.'
      );
    }

    const now = new Date().toISOString();
    decision.status = 'RELEASED';
    decision.releasedById = actor.id;
    decision.releasedByName = actor.fullName;
    decision.releasedAt = now;
    decision.updatedAt = now;

    sub.moderationStatus = 'RELEASED';
    sub.releasedAt = now;
    saveDb(db);
    return decision;
  },
};
