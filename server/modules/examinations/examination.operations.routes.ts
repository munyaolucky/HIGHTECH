import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Router, type Request, type Response } from 'express';
import { requireAuth, requirePortalAuth } from '../../middleware/auth.ts';
import {
  EXAMINATION_PERMISSIONS,
  hasExaminationPermission,
  requireExaminationPermission,
  resolveExamActor,
} from './examination.permissions.ts';
import {
  isUuid,
  validateCreateExamination,
  validateMarkEntry,
  validateQuestion,
} from './examination.validation.ts';
import {
  approveResultBatch,
  moderateResultBatch,
  publishResultBatch,
  recallResultBatch,
  returnResultBatch,
  submitBatchForModeration,
  type ResultBatchRecord,
} from './examination.results.service.ts';
import {
  applyProjectSubmission,
  buildProjectReview,
  buildProjectTask,
  type ProjectReview,
  type ProjectSubmission,
  type ProjectSubmissionVersion,
  type ProjectTask,
} from './practical/practical-project.service.ts';
import type { ProjectSubmissionType } from './practical/practical-project.validation.ts';

interface ExamRoomRecord {
  id: string;
  building: string;
  roomName: string;
  roomCode: string;
  capacity: number;
  accessible: boolean;
  active: boolean;
  notes?: string;
  createdAt: string;
}

interface QuestionBankRecord {
  id: string;
  name: string;
  code: string;
  unitId: string;
  description?: string;
  createdBy: string;
  createdAt: string;
}

interface QuestionOptionRecord {
  id: string;
  label: string;
  text: string;
  isCorrect: boolean;
}

interface QuestionRecord {
  id: string;
  questionBankId: string;
  type: string;
  question: string;
  marks: number;
  difficulty: string;
  options: QuestionOptionRecord[];
  createdBy: string;
  createdAt: string;
}

interface ExaminationRecord {
  id: string;
  title: string;
  unitId: string;
  academicYearId: string;
  semesterId: string;
  mode: string;
  status: 'DRAFT' | 'SCHEDULED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
  startAt: string;
  endAt: string;
  durationMinutes: number;
  totalMarks: number;
  passMarks: number;
  venue?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

interface MarkingRecord {
  id: string;
  examinationId: string;
  studentId: string;
  studentName?: string;
  totalMarks: number;
  awardedMarks: number | null;
  markingStatus: 'NOT_STARTED' | 'IN_PROGRESS' | 'SUBMITTED' | 'MODERATED' | 'APPROVED' | 'RETURNED';
  feedback?: string;
  markedBy?: string;
  markedAt?: string;
  updatedAt: string;
}

export type PracticalAssessmentType =
  | 'LABORATORY'
  | 'WORKSHOP'
  | 'FIELDWORK'
  | 'PROJECT'
  | 'DEMONSTRATION'
  | 'SIMULATION'
  | 'ORAL_PRACTICAL';

export type PracticalAssessmentStatus =
  | 'DRAFT'
  | 'SCHEDULED'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'MARKING'
  | 'MODERATED'
  | 'APPROVED'
  | 'CANCELLED';

interface PracticalCompetencyRecord {
  id: string;
  assessmentId: string;
  competencyCode?: string;
  competencyName: string;
  description?: string;
  maximumMarks: number;
  weight: number;
  sequenceNumber: number;
}

interface PracticalCandidateRecord {
  id: string;
  assessmentId: string;
  studentId: string;
  studentName: string;
  stationCode?: string;
  allocationStatus: 'ALLOCATED' | 'CONFIRMED' | 'WITHDRAWN' | 'COMPLETED';
  allocatedBy: string;
  allocatedAt: string;
}

interface PracticalAttendanceRecord {
  assessmentId: string;
  studentId: string;
  attendanceStatus: 'PRESENT' | 'ABSENT' | 'LATE' | 'EXCUSED';
  remarks?: string;
  recordedBy: string;
  updatedAt: string;
}

interface PracticalResultRecord {
  id: string;
  assessmentId: string;
  studentId: string;
  totalMarks: number;
  awardedMarks: number;
  percentage: number;
  resultStatus: 'DRAFT' | 'SUBMITTED' | 'MODERATED' | 'APPROVED';
  competencyScores: Array<{
    competencyId: string;
    awardedMarks: number;
    maximumMarks: number;
    comment?: string;
  }>;
  feedback?: string;
  assessedBy: string;
  assessedAt: string;
}

interface PracticalAssessmentRecord {
  id: string;
  title: string;
  description?: string;
  unitId: string;
  venue?: string;
  assessmentType: PracticalAssessmentType;
  status: PracticalAssessmentStatus;
  startAt: string;
  endAt: string;
  durationMinutes: number;
  totalMarks: number;
  passMarks: number;
  instructions?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

interface ExaminationOperationsState {
  rooms: ExamRoomRecord[];
  questionBanks: QuestionBankRecord[];
  questions: QuestionRecord[];
  examinations: ExaminationRecord[];
  markingRecords: MarkingRecord[];
  resultBatches: ResultBatchRecord[];
  practicalAssessments: PracticalAssessmentRecord[];
  practicalCompetencies: PracticalCompetencyRecord[];
  practicalCandidates: PracticalCandidateRecord[];
  practicalAttendance: PracticalAttendanceRecord[];
  practicalResults: PracticalResultRecord[];
  projectTasks: ProjectTask[];
  projectSubmissions: ProjectSubmission[];
  projectVersions: ProjectSubmissionVersion[];
  projectReviews: ProjectReview[];
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const STATE_FILE = path.join(DATA_DIR, 'hitech-examinations-ops.json');

function isTestEnv(): boolean {
  return (
    process.env.NODE_ENV === 'test' ||
    process.argv.some((arg) => arg.includes('--test')) ||
    Boolean(process.env.NODE_TEST_CONTEXT)
  );
}

function emptyState(): ExaminationOperationsState {
  return {
    rooms: [],
    questionBanks: [],
    questions: [],
    examinations: [],
    markingRecords: [],
    resultBatches: [],
    practicalAssessments: [],
    practicalCompetencies: [],
    practicalCandidates: [],
    practicalAttendance: [],
    practicalResults: [],
    projectTasks: [],
    projectSubmissions: [],
    projectVersions: [],
    projectReviews: [],
  };
}

let memoryState: ExaminationOperationsState | null = null;

function readOpsState(): ExaminationOperationsState {
  if (memoryState) return memoryState;
  if (isTestEnv()) {
    memoryState = emptyState();
    return memoryState;
  }
  try {
    if (fs.existsSync(STATE_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')) as Partial<ExaminationOperationsState>;
      memoryState = { ...emptyState(), ...parsed };
      return memoryState;
    }
  } catch {
    // Fall back to empty state when file is unreadable
  }
  memoryState = emptyState();
  return memoryState;
}

function writeOpsState(state: ExaminationOperationsState): void {
  memoryState = state;
  if (isTestEnv()) return;
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmpPath = `${STATE_FILE}.tmp.${process.pid}`;
  fs.writeFileSync(tmpPath, JSON.stringify(state, null, 2), 'utf8');
  fs.renameSync(tmpPath, STATE_FILE);
}

function sanitizeQuestionForStudent(q: QuestionRecord) {
  return {
    id: q.id,
    questionBankId: q.questionBankId,
    type: q.type,
    question: q.question,
    marks: q.marks,
    difficulty: q.difficulty,
    options: q.options.map((opt) => ({ id: opt.id, label: opt.label, text: opt.text })),
  };
}

function parsePositiveNumber(value: unknown, fallback = 0): number {
  const num = Number(value);
  return Number.isFinite(num) && num >= 0 ? num : fallback;
}

const VALID_PRACTICAL_TYPES: readonly PracticalAssessmentType[] = [
  'LABORATORY',
  'WORKSHOP',
  'FIELDWORK',
  'PROJECT',
  'DEMONSTRATION',
  'SIMULATION',
  'ORAL_PRACTICAL',
];

const VALID_PRACTICAL_STATUSES: readonly PracticalAssessmentStatus[] = [
  'DRAFT',
  'SCHEDULED',
  'IN_PROGRESS',
  'COMPLETED',
  'MARKING',
  'MODERATED',
  'APPROVED',
  'CANCELLED',
];

const router = Router();

// ---------------------------------------------------------------------------
// Staff Examination Operations
// ---------------------------------------------------------------------------

router.get(
  '/staff/dashboard',
  requireAuth,
  requireExaminationPermission(EXAMINATION_PERMISSIONS.VIEW),
  (_req: Request, res: Response) => {
    const state = readOpsState();
    res.json({
      success: true,
      data: {
        examinationsCount: state.examinations.length,
        roomsCount: state.rooms.length,
        questionBanksCount: state.questionBanks.length,
        questionsCount: state.questions.length,
        pendingMarkingCount: state.markingRecords.filter(
          (m) => m.markingStatus === 'NOT_STARTED' || m.markingStatus === 'IN_PROGRESS'
        ).length,
        resultBatchesCount: state.resultBatches.length,
        practicalAssessmentsCount: state.practicalAssessments.length,
      },
    });
  }
);

router.get(
  '/staff',
  requireAuth,
  requireExaminationPermission(EXAMINATION_PERMISSIONS.VIEW),
  (_req: Request, res: Response) => {
    const state = readOpsState();
    res.json({ success: true, data: state.examinations });
  }
);

router.post(
  '/staff',
  requireAuth,
  requireExaminationPermission(EXAMINATION_PERMISSIONS.CREATE),
  (req: Request, res: Response) => {
    const actor = resolveExamActor(req);
    const validation = validateCreateExamination(req.body);
    if (!validation.valid) {
      res.status(400).json({ success: false, error: validation.message });
      return;
    }
    const state = readOpsState();
    const now = new Date().toISOString();
    const record: ExaminationRecord = {
      id: crypto.randomUUID(),
      ...validation.value,
      status: 'DRAFT',
      createdBy: actor?.id ?? 'system',
      createdAt: now,
      updatedAt: now,
    };
    state.examinations.unshift(record);
    writeOpsState(state);
    res.status(201).json({ success: true, data: record });
  }
);

router.get(
  '/staff/rooms',
  requireAuth,
  requireExaminationPermission(EXAMINATION_PERMISSIONS.VIEW),
  (_req: Request, res: Response) => {
    const state = readOpsState();
    res.json({ success: true, data: state.rooms });
  }
);

router.post(
  '/staff/rooms',
  requireAuth,
  requireExaminationPermission(EXAMINATION_PERMISSIONS.ROOM_MANAGE),
  (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const building = typeof body.building === 'string' ? body.building.trim() : '';
    const roomName = typeof body.roomName === 'string' ? body.roomName.trim() : '';
    const roomCode = typeof body.roomCode === 'string' ? body.roomCode.trim().toUpperCase() : '';
    const capacity = Number(body.capacity);

    if (!building || !roomName || !roomCode || !Number.isInteger(capacity) || capacity <= 0) {
      res.status(400).json({
        success: false,
        error: 'Provide valid building, room name, unique room code, and positive capacity.',
      });
      return;
    }

    const state = readOpsState();
    if (state.rooms.some((r) => r.roomCode === roomCode)) {
      res.status(409).json({ success: false, error: 'A room with this code already exists.' });
      return;
    }
    const room: ExamRoomRecord = {
      id: crypto.randomUUID(),
      building: building.slice(0, 150),
      roomName: roomName.slice(0, 100),
      roomCode: roomCode.slice(0, 50),
      capacity,
      accessible: Boolean(body.accessible),
      active: body.active !== false,
      notes: typeof body.notes === 'string' ? body.notes.trim().slice(0, 500) : undefined,
      createdAt: new Date().toISOString(),
    };
    state.rooms.unshift(room);
    writeOpsState(state);
    res.status(201).json({ success: true, data: room });
  }
);

router.get(
  '/staff/question-banks',
  requireAuth,
  requireExaminationPermission(EXAMINATION_PERMISSIONS.QUESTION_VIEW),
  (_req: Request, res: Response) => {
    const state = readOpsState();
    res.json({ success: true, data: state.questionBanks });
  }
);

router.post(
  '/staff/question-banks',
  requireAuth,
  requireExaminationPermission(EXAMINATION_PERMISSIONS.QUESTION_CREATE),
  (req: Request, res: Response) => {
    const actor = resolveExamActor(req);
    const body = (req.body ?? {}) as Record<string, unknown>;
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const code = typeof body.code === 'string' ? body.code.trim().toUpperCase() : '';
    const unitId = typeof body.unitId === 'string' ? body.unitId.trim() : '';
    if (!name || !code || !unitId) {
      res.status(400).json({ success: false, error: 'Name, code, and unitId are required.' });
      return;
    }
    const state = readOpsState();
    const bank: QuestionBankRecord = {
      id: crypto.randomUUID(),
      name: name.slice(0, 180),
      code: code.slice(0, 60),
      unitId: unitId.slice(0, 80),
      description: typeof body.description === 'string' ? body.description.trim().slice(0, 500) : undefined,
      createdBy: actor?.id ?? 'system',
      createdAt: new Date().toISOString(),
    };
    state.questionBanks.unshift(bank);
    writeOpsState(state);
    res.status(201).json({ success: true, data: bank });
  }
);

router.get(
  '/staff/question-banks/:bankId/questions',
  requireAuth,
  requireExaminationPermission(EXAMINATION_PERMISSIONS.QUESTION_VIEW),
  (req: Request, res: Response) => {
    const { bankId } = req.params;
    const state = readOpsState();
    const questions = state.questions.filter((q) => q.questionBankId === bankId);
    res.json({ success: true, data: questions });
  }
);

router.post(
  '/staff/question-banks/:bankId/questions',
  requireAuth,
  requireExaminationPermission(EXAMINATION_PERMISSIONS.QUESTION_CREATE),
  (req: Request, res: Response) => {
    const actor = resolveExamActor(req);
    const { bankId } = req.params;
    const state = readOpsState();
    if (!state.questionBanks.some((b) => b.id === bankId)) {
      res.status(404).json({ success: false, error: 'Question bank not found.' });
      return;
    }
    const validation = validateQuestion(req.body);
    if (!validation.valid) {
      res.status(400).json({ success: false, error: validation.message });
      return;
    }
    const question: QuestionRecord = {
      id: crypto.randomUUID(),
      questionBankId: bankId,
      type: validation.value.type,
      question: validation.value.question,
      marks: validation.value.marks,
      difficulty: validation.value.difficulty,
      options: (validation.value.options ?? []).map((opt) => ({
        id: crypto.randomUUID(),
        label: opt.label,
        text: opt.text,
        isCorrect: opt.isCorrect,
      })),
      createdBy: actor?.id ?? 'system',
      createdAt: new Date().toISOString(),
    };
    state.questions.unshift(question);
    writeOpsState(state);
    res.status(201).json({ success: true, data: question });
  }
);

router.get(
  '/staff/marking',
  requireAuth,
  requireExaminationPermission(EXAMINATION_PERMISSIONS.MARKING_VIEW),
  (_req: Request, res: Response) => {
    const state = readOpsState();
    res.json({ success: true, data: state.markingRecords });
  }
);

router.put(
  '/staff/marking/:recordId',
  requireAuth,
  requireExaminationPermission(EXAMINATION_PERMISSIONS.MARKING_SUBMIT),
  (req: Request, res: Response) => {
    const actor = resolveExamActor(req);
    const state = readOpsState();
    const record = state.markingRecords.find((m) => m.id === req.params.recordId);
    if (!record) {
      res.status(404).json({ success: false, error: 'Marking record not found.' });
      return;
    }
    const validation = validateMarkEntry(req.body, record.totalMarks);
    if (!validation.valid) {
      res.status(400).json({ success: false, error: validation.message });
      return;
    }
    record.awardedMarks = validation.value.awardedMarks;
    record.feedback = validation.value.feedback;
    record.markingStatus = 'IN_PROGRESS';
    record.markedBy = actor?.id;
    record.updatedAt = new Date().toISOString();
    writeOpsState(state);
    res.json({ success: true, data: record });
  }
);

router.post(
  '/staff/marking/:recordId/submit',
  requireAuth,
  requireExaminationPermission(EXAMINATION_PERMISSIONS.MARKING_SUBMIT),
  (req: Request, res: Response) => {
    const actor = resolveExamActor(req);
    const state = readOpsState();
    const record = state.markingRecords.find((m) => m.id === req.params.recordId);
    if (!record) {
      res.status(404).json({ success: false, error: 'Marking record not found.' });
      return;
    }
    if (record.awardedMarks === null) {
      res.status(409).json({
        success: false,
        error: 'Enter awarded marks before submitting the script.',
      });
      return;
    }
    record.markingStatus = 'SUBMITTED';
    record.markedBy = actor?.id;
    record.markedAt = new Date().toISOString();
    record.updatedAt = record.markedAt;
    writeOpsState(state);
    res.json({ success: true, data: record });
  }
);

router.get(
  '/staff/result-batches',
  requireAuth,
  requireExaminationPermission(EXAMINATION_PERMISSIONS.RESULTS_VIEW),
  (_req: Request, res: Response) => {
    const state = readOpsState();
    res.json({ success: true, data: state.resultBatches });
  }
);

router.post(
  '/staff/result-batches/:batchId/:action',
  requireAuth,
  (req: Request, res: Response) => {
    const actor = resolveExamActor(req);
    if (!actor || !actor.role) {
      res.status(401).json({ success: false, error: 'Authentication required.' });
      return;
    }
    const { batchId, action } = req.params;
    const body = (req.body ?? {}) as Record<string, unknown>;
    const remarks = typeof body.remarks === 'string' ? body.remarks : '';

    const requiredPermission =
      action === 'submit'
        ? EXAMINATION_PERMISSIONS.MARKING_SUBMIT
        : action === 'moderate' || action === 'return'
        ? EXAMINATION_PERMISSIONS.MARKING_MODERATE
        : action === 'approve'
        ? EXAMINATION_PERMISSIONS.RESULTS_APPROVE
        : action === 'publish' || action === 'recall'
        ? EXAMINATION_PERMISSIONS.RESULTS_PUBLISH
        : null;

    if (!requiredPermission) {
      res.status(400).json({ success: false, error: 'Unsupported batch action.' });
      return;
    }
    if (!hasExaminationPermission(actor.role, requiredPermission)) {
      res.status(403).json({
        success: false,
        error: `Access denied: requires ${requiredPermission} permission.`,
      });
      return;
    }

    const state = readOpsState();
    const idx = state.resultBatches.findIndex((b) => b.id === batchId);
    if (idx === -1) {
      res.status(404).json({ success: false, error: 'Result batch not found.' });
      return;
    }
    const batch = state.resultBatches[idx];

    const outcome =
      action === 'submit'
        ? submitBatchForModeration(batch, actor.id, remarks)
        : action === 'moderate'
        ? moderateResultBatch(batch, actor.id, remarks)
        : action === 'return'
        ? returnResultBatch(batch, actor.id, remarks)
        : action === 'approve'
        ? approveResultBatch(batch, actor.id, remarks)
        : action === 'publish'
        ? publishResultBatch(
            batch,
            actor.id,
            typeof body.publicationReference === 'string' ? body.publicationReference : '',
            remarks
          )
        : recallResultBatch(batch, actor.id, remarks);

    if (!outcome.ok) {
      res.status(outcome.status).json({ success: false, error: outcome.message });
      return;
    }
    state.resultBatches[idx] = outcome.batch;
    writeOpsState(state);
    res.json({ success: true, data: outcome.batch });
  }
);

// ---------------------------------------------------------------------------
// Practical Assessments & Project Workspace
// ---------------------------------------------------------------------------

router.get(
  '/practical',
  requirePortalAuth,
  requireExaminationPermission(EXAMINATION_PERMISSIONS.PRACTICAL_VIEW),
  (_req: Request, res: Response) => {
    const state = readOpsState();
    res.json({ success: true, data: state.practicalAssessments });
  }
);

router.post(
  '/practical',
  requireAuth,
  requireExaminationPermission(EXAMINATION_PERMISSIONS.PRACTICAL_CREATE),
  (req: Request, res: Response) => {
    const actor = resolveExamActor(req);
    const body = (req.body ?? {}) as Record<string, unknown>;
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    const unitId = typeof body.unitId === 'string' ? body.unitId.trim() : '';
    const assessmentType = typeof body.assessmentType === 'string' ? body.assessmentType : '';
    const totalMarks = Number(body.totalMarks);
    const passMarks = Number(body.passMarks ?? 0);
    const durationMinutes = Number(body.durationMinutes ?? 60);
    const startAt = body.startAt ? new Date(String(body.startAt)) : new Date();
    const endAt = body.endAt
      ? new Date(String(body.endAt))
      : new Date(startAt.getTime() + durationMinutes * 60_000);

    if (
      title.length < 3 ||
      !unitId ||
      !VALID_PRACTICAL_TYPES.includes(assessmentType as PracticalAssessmentType) ||
      !Number.isFinite(totalMarks) ||
      totalMarks <= 0 ||
      !Number.isFinite(passMarks) ||
      passMarks < 0 ||
      passMarks > totalMarks ||
      !Number.isFinite(startAt.getTime()) ||
      !Number.isFinite(endAt.getTime()) ||
      endAt.getTime() <= startAt.getTime()
    ) {
      res.status(400).json({
        success: false,
        error: 'Provide valid title, unit ID, assessment type, schedule, and marks range.',
      });
      return;
    }

    const state = readOpsState();
    const now = new Date().toISOString();
    const record: PracticalAssessmentRecord = {
      id: crypto.randomUUID(),
      title: title.slice(0, 200),
      description: typeof body.description === 'string' ? body.description.trim().slice(0, 2000) : undefined,
      unitId: unitId.slice(0, 80),
      venue: typeof body.venue === 'string' ? body.venue.trim().slice(0, 200) : undefined,
      assessmentType: assessmentType as PracticalAssessmentType,
      status: 'DRAFT',
      startAt: startAt.toISOString(),
      endAt: endAt.toISOString(),
      durationMinutes: Number.isInteger(durationMinutes) && durationMinutes > 0 ? durationMinutes : 60,
      totalMarks,
      passMarks,
      instructions:
        typeof body.instructions === 'string' ? body.instructions.trim().slice(0, 5000) : undefined,
      createdBy: actor?.id ?? 'system',
      createdAt: now,
      updatedAt: now,
    };
    state.practicalAssessments.unshift(record);
    writeOpsState(state);
    res.status(201).json({ success: true, data: record });
  }
);

router.get(
  '/practical/:id',
  requirePortalAuth,
  requireExaminationPermission(EXAMINATION_PERMISSIONS.PRACTICAL_VIEW),
  (req: Request, res: Response) => {
    const state = readOpsState();
    const item = state.practicalAssessments.find((a) => a.id === req.params.id);
    if (!item) {
      res.status(404).json({ success: false, error: 'Practical assessment not found.' });
      return;
    }
    res.json({ success: true, data: item });
  }
);

router.patch(
  '/practical/:id',
  requireAuth,
  requireExaminationPermission(EXAMINATION_PERMISSIONS.PRACTICAL_MANAGE),
  (req: Request, res: Response) => {
    const state = readOpsState();
    const item = state.practicalAssessments.find((a) => a.id === req.params.id);
    if (!item) {
      res.status(404).json({ success: false, error: 'Practical assessment not found.' });
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    if (typeof body.status === 'string') {
      if (!VALID_PRACTICAL_STATUSES.includes(body.status as PracticalAssessmentStatus)) {
        res.status(400).json({ success: false, error: 'Invalid practical assessment status.' });
        return;
      }
      item.status = body.status as PracticalAssessmentStatus;
    }
    if (typeof body.venue === 'string') {
      item.venue = body.venue.trim().slice(0, 200);
    }
    if (typeof body.instructions === 'string') {
      item.instructions = body.instructions.trim().slice(0, 5000);
    }
    item.updatedAt = new Date().toISOString();
    writeOpsState(state);
    res.json({ success: true, data: item });
  }
);

router.get(
  '/practical/:id/candidates',
  requireAuth,
  requireExaminationPermission(EXAMINATION_PERMISSIONS.PRACTICAL_VIEW),
  (req: Request, res: Response) => {
    const state = readOpsState();
    const candidates = state.practicalCandidates.filter((c) => c.assessmentId === req.params.id);
    const attendanceMap = new Map(
      state.practicalAttendance
        .filter((a) => a.assessmentId === req.params.id)
        .map((a) => [a.studentId, a])
    );
    res.json({
      success: true,
      data: candidates.map((c) => ({
        ...c,
        attendance: attendanceMap.get(c.studentId) ?? null,
      })),
    });
  }
);

router.post(
  '/practical/:id/candidates',
  requireAuth,
  requireExaminationPermission(EXAMINATION_PERMISSIONS.PRACTICAL_MANAGE),
  (req: Request, res: Response) => {
    const actor = resolveExamActor(req);
    const state = readOpsState();
    if (!state.practicalAssessments.some((a) => a.id === req.params.id)) {
      res.status(404).json({ success: false, error: 'Practical assessment not found.' });
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const studentId = typeof body.studentId === 'string' ? body.studentId.trim() : '';
    const studentName = typeof body.studentName === 'string' ? body.studentName.trim() : '';
    if (!studentId || !studentName) {
      res.status(400).json({ success: false, error: 'studentId and studentName are required.' });
      return;
    }
    if (
      state.practicalCandidates.some(
        (c) => c.assessmentId === req.params.id && c.studentId === studentId
      )
    ) {
      res.status(409).json({ success: false, error: 'Candidate is already allocated.' });
      return;
    }
    const record: PracticalCandidateRecord = {
      id: crypto.randomUUID(),
      assessmentId: req.params.id,
      studentId: studentId.slice(0, 80),
      studentName: studentName.slice(0, 150),
      stationCode: typeof body.stationCode === 'string' ? body.stationCode.trim().slice(0, 50) : undefined,
      allocationStatus: 'ALLOCATED',
      allocatedBy: actor?.id ?? 'system',
      allocatedAt: new Date().toISOString(),
    };
    state.practicalCandidates.push(record);
    writeOpsState(state);
    res.status(201).json({ success: true, data: record });
  }
);

router.put(
  '/practical/:id/attendance',
  requireAuth,
  requireExaminationPermission(EXAMINATION_PERMISSIONS.PRACTICAL_ATTENDANCE),
  (req: Request, res: Response) => {
    const actor = resolveExamActor(req);
    const state = readOpsState();
    if (!state.practicalAssessments.some((a) => a.id === req.params.id)) {
      res.status(404).json({ success: false, error: 'Practical assessment not found.' });
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const entries = Array.isArray(body.entries) ? body.entries : [body];
    const allowedStatuses = new Set(['PRESENT', 'ABSENT', 'LATE', 'EXCUSED']);
    const updated: PracticalAttendanceRecord[] = [];

    for (const raw of entries) {
      const entry = (raw ?? {}) as Record<string, unknown>;
      const studentId = typeof entry.studentId === 'string' ? entry.studentId.trim() : '';
      const attendanceStatus =
        typeof entry.attendanceStatus === 'string' ? entry.attendanceStatus.toUpperCase() : '';
      if (!studentId || !allowedStatuses.has(attendanceStatus)) {
        res.status(400).json({
          success: false,
          error: 'Each attendance entry requires studentId and a valid status.',
        });
        return;
      }
      const next: PracticalAttendanceRecord = {
        assessmentId: req.params.id,
        studentId,
        attendanceStatus: attendanceStatus as PracticalAttendanceRecord['attendanceStatus'],
        remarks: typeof entry.remarks === 'string' ? entry.remarks.trim().slice(0, 500) : undefined,
        recordedBy: actor?.id ?? 'system',
        updatedAt: new Date().toISOString(),
      };
      const existingIdx = state.practicalAttendance.findIndex(
        (a) => a.assessmentId === req.params.id && a.studentId === studentId
      );
      if (existingIdx >= 0) state.practicalAttendance[existingIdx] = next;
      else state.practicalAttendance.push(next);
      updated.push(next);
    }

    writeOpsState(state);
    res.json({ success: true, data: updated });
  }
);

router.get(
  '/practical/:id/competencies',
  requirePortalAuth,
  requireExaminationPermission(EXAMINATION_PERMISSIONS.PRACTICAL_VIEW),
  (req: Request, res: Response) => {
    const state = readOpsState();
    const list = state.practicalCompetencies
      .filter((c) => c.assessmentId === req.params.id)
      .sort((a, b) => a.sequenceNumber - b.sequenceNumber);
    res.json({ success: true, data: list });
  }
);

router.post(
  '/practical/:id/competencies',
  requireAuth,
  requireExaminationPermission(EXAMINATION_PERMISSIONS.PRACTICAL_MANAGE),
  (req: Request, res: Response) => {
    const state = readOpsState();
    if (!state.practicalAssessments.some((a) => a.id === req.params.id)) {
      res.status(404).json({ success: false, error: 'Practical assessment not found.' });
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const competencyName =
      typeof body.competencyName === 'string' ? body.competencyName.trim() : '';
    const maximumMarks = Number(body.maximumMarks);
    const weight = body.weight === undefined ? 1 : Number(body.weight);
    if (!competencyName || !Number.isFinite(maximumMarks) || maximumMarks <= 0 || weight <= 0) {
      res.status(400).json({
        success: false,
        error: 'Provide competencyName, positive maximumMarks, and positive weight.',
      });
      return;
    }
    const existingCount = state.practicalCompetencies.filter(
      (c) => c.assessmentId === req.params.id
    ).length;
    const rec: PracticalCompetencyRecord = {
      id: crypto.randomUUID(),
      assessmentId: req.params.id,
      competencyCode:
        typeof body.competencyCode === 'string' ? body.competencyCode.trim().slice(0, 50) : undefined,
      competencyName: competencyName.slice(0, 200),
      description:
        typeof body.description === 'string' ? body.description.trim().slice(0, 1000) : undefined,
      maximumMarks,
      weight,
      sequenceNumber:
        Number.isInteger(Number(body.sequenceNumber)) && Number(body.sequenceNumber) > 0
          ? Number(body.sequenceNumber)
          : existingCount + 1,
    };
    state.practicalCompetencies.push(rec);
    writeOpsState(state);
    res.status(201).json({ success: true, data: rec });
  }
);

router.get(
  '/practical/:id/results',
  requirePortalAuth,
  requireExaminationPermission(EXAMINATION_PERMISSIONS.PRACTICAL_VIEW),
  (req: Request, res: Response) => {
    const actor = resolveExamActor(req);
    const state = readOpsState();
    const results = state.practicalResults.filter((r) => {
      if (r.assessmentId !== req.params.id) return false;
      if (actor && !actor.isStaff) return r.studentId === actor.id;
      return true;
    });
    res.json({ success: true, data: results });
  }
);

router.post(
  '/practical/:id/results',
  requireAuth,
  requireExaminationPermission(EXAMINATION_PERMISSIONS.PRACTICAL_MARK),
  (req: Request, res: Response) => {
    const actor = resolveExamActor(req);
    const state = readOpsState();
    const assessment = state.practicalAssessments.find((a) => a.id === req.params.id);
    if (!assessment) {
      res.status(404).json({ success: false, error: 'Practical assessment not found.' });
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const studentId = typeof body.studentId === 'string' ? body.studentId.trim() : '';
    const scores = Array.isArray(body.competencyScores) ? body.competencyScores : [];
    if (!studentId || scores.length === 0) {
      res.status(400).json({
        success: false,
        error: 'Provide studentId and at least one competency score.',
      });
      return;
    }

    let awardedTotal = 0;
    let maxTotal = 0;
    const normalizedScores: PracticalResultRecord['competencyScores'] = [];
    for (const raw of scores) {
      const s = (raw ?? {}) as Record<string, unknown>;
      const competencyId = typeof s.competencyId === 'string' ? s.competencyId : '';
      const awarded = Number(s.awardedMarks);
      const max = Number(s.maximumMarks);
      if (!competencyId || !Number.isFinite(awarded) || !Number.isFinite(max) || max <= 0 || awarded < 0 || awarded > max) {
        res.status(400).json({
          success: false,
          error: 'Each competency score must be between 0 and its maximum marks.',
        });
        return;
      }
      awardedTotal += awarded;
      maxTotal += max;
      normalizedScores.push({
        competencyId,
        awardedMarks: awarded,
        maximumMarks: max,
        comment: typeof s.comment === 'string' ? s.comment.trim().slice(0, 1000) : undefined,
      });
    }

    const totalMarks = maxTotal > 0 ? maxTotal : assessment.totalMarks;
    const percentage = totalMarks > 0 ? Math.round((awardedTotal / totalMarks) * 10000) / 100 : 0;
    const existingIdx = state.practicalResults.findIndex(
      (r) => r.assessmentId === req.params.id && r.studentId === studentId
    );
    const result: PracticalResultRecord = {
      id: existingIdx >= 0 ? state.practicalResults[existingIdx].id : crypto.randomUUID(),
      assessmentId: req.params.id,
      studentId,
      totalMarks,
      awardedMarks: awardedTotal,
      percentage,
      resultStatus: 'SUBMITTED',
      competencyScores: normalizedScores,
      feedback: typeof body.feedback === 'string' ? body.feedback.trim().slice(0, 3000) : undefined,
      assessedBy: actor?.id ?? 'system',
      assessedAt: new Date().toISOString(),
    };
    if (existingIdx >= 0) state.practicalResults[existingIdx] = result;
    else state.practicalResults.push(result);
    writeOpsState(state);
    res.status(201).json({ success: true, data: result });
  }
);

router.get(
  '/practical/:id/tasks',
  requirePortalAuth,
  requireExaminationPermission(EXAMINATION_PERMISSIONS.PRACTICAL_VIEW),
  (req: Request, res: Response) => {
    const state = readOpsState();
    const tasks = state.projectTasks
      .filter((t) => t.assessmentId === req.params.id)
      .sort((a, b) => a.sequenceNumber - b.sequenceNumber);
    res.json({ success: true, data: tasks });
  }
);

router.post(
  '/practical/:id/tasks',
  requireAuth,
  requireExaminationPermission(EXAMINATION_PERMISSIONS.PRACTICAL_MANAGE),
  (req: Request, res: Response) => {
    const actor = resolveExamActor(req);
    const state = readOpsState();
    if (!state.practicalAssessments.some((a) => a.id === req.params.id)) {
      res.status(404).json({ success: false, error: 'Practical assessment not found.' });
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const existingCount = state.projectTasks.filter((t) => t.assessmentId === req.params.id).length;
    const outcome = buildProjectTask(
      {
        assessmentId: req.params.id,
        title: typeof body.title === 'string' ? body.title : '',
        instructions: typeof body.instructions === 'string' ? body.instructions : '',
        submissionType: (typeof body.submissionType === 'string'
          ? body.submissionType
          : 'FILE') as ProjectSubmissionType,
        maximumFileSizeMb: Number.isInteger(Number(body.maximumFileSizeMb))
          ? Number(body.maximumFileSizeMb)
          : 20,
        allowedExtensions: Array.isArray(body.allowedExtensions)
          ? body.allowedExtensions.map(String)
          : [],
        maximumMarks: parsePositiveNumber(body.maximumMarks, 0),
        dueAt: typeof body.dueAt === 'string' && body.dueAt ? body.dueAt : undefined,
        sequenceNumber:
          Number.isInteger(Number(body.sequenceNumber)) && Number(body.sequenceNumber) > 0
            ? Number(body.sequenceNumber)
            : existingCount + 1,
      },
      { id: actor?.id ?? 'system', fullName: actor?.fullName, role: actor?.rawRole ?? 'STAFF' }
    );
    if (!outcome.ok) {
      res.status(outcome.status).json({ success: false, error: outcome.errors.join(' ') });
      return;
    }
    state.projectTasks.push(outcome.value);
    writeOpsState(state);
    res.status(201).json({ success: true, data: outcome.value });
  }
);

router.post(
  '/practical/tasks/:taskId/submissions',
  requirePortalAuth,
  requireExaminationPermission(EXAMINATION_PERMISSIONS.PRACTICAL_SUBMIT),
  (req: Request, res: Response) => {
    const actor = resolveExamActor(req);
    if (!actor) {
      res.status(401).json({ success: false, error: 'Authentication required.' });
      return;
    }
    const state = readOpsState();
    const task = state.projectTasks.find((t) => t.id === req.params.taskId);
    if (!task) {
      res.status(404).json({ success: false, error: 'Project task not found.' });
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const existingIdx = state.projectSubmissions.findIndex(
      (s) => s.taskId === task.id && s.studentId === actor.id
    );
    const existing = existingIdx >= 0 ? state.projectSubmissions[existingIdx] : undefined;
    const outcome = applyProjectSubmission(
      task,
      existing,
      {
        taskId: task.id,
        content: typeof body.content === 'string' ? body.content : undefined,
        url: typeof body.url === 'string' ? body.url : undefined,
        changeDescription:
          typeof body.changeDescription === 'string' ? body.changeDescription : undefined,
      },
      { id: actor.id, fullName: actor.fullName, role: actor.rawRole }
    );
    if (!outcome.ok) {
      res.status(outcome.status).json({ success: false, error: outcome.errors.join(' ') });
      return;
    }
    if (existingIdx >= 0) state.projectSubmissions[existingIdx] = outcome.value.submission;
    else state.projectSubmissions.push(outcome.value.submission);
    state.projectVersions.push(outcome.value.version);
    writeOpsState(state);
    res.status(201).json({ success: true, data: outcome.value });
  }
);

router.get(
  '/practical/submissions/:id/versions',
  requirePortalAuth,
  requireExaminationPermission(EXAMINATION_PERMISSIONS.PRACTICAL_VIEW),
  (req: Request, res: Response) => {
    const actor = resolveExamActor(req);
    const state = readOpsState();
    const submission = state.projectSubmissions.find((s) => s.id === req.params.id);
    if (!submission) {
      res.status(404).json({ success: false, error: 'Submission not found.' });
      return;
    }
    if (actor && !actor.isStaff && submission.studentId !== actor.id) {
      res.status(403).json({
        success: false,
        error: 'You may only view version history for your own submission.',
      });
      return;
    }
    const versions = state.projectVersions
      .filter((v) => v.submissionId === submission.id)
      .sort((a, b) => b.versionNumber - a.versionNumber);
    res.json({ success: true, data: versions });
  }
);

router.post(
  '/practical/submissions/:id/reviews',
  requireAuth,
  requireExaminationPermission(EXAMINATION_PERMISSIONS.PRACTICAL_REVIEW),
  (req: Request, res: Response) => {
    const actor = resolveExamActor(req);
    if (!actor) {
      res.status(401).json({ success: false, error: 'Authentication required.' });
      return;
    }
    const state = readOpsState();
    const submission = state.projectSubmissions.find((s) => s.id === req.params.id);
    if (!submission) {
      res.status(404).json({ success: false, error: 'Submission not found.' });
      return;
    }
    const task = state.projectTasks.find((t) => t.id === submission.taskId);
    const version = state.projectVersions
      .filter((v) => v.submissionId === submission.id)
      .sort((a, b) => b.versionNumber - a.versionNumber)[0];
    if (!task || !version) {
      res.status(404).json({ success: false, error: 'Submission task or version not found.' });
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const reviewStatus =
      typeof body.reviewStatus === 'string' &&
      ['PENDING', 'IN_PROGRESS', 'COMPLETED', 'RETURNED'].includes(body.reviewStatus)
        ? (body.reviewStatus as ProjectReview['reviewStatus'])
        : 'COMPLETED';
    const marksAwarded =
      body.marksAwarded === null || body.marksAwarded === undefined
        ? null
        : Number(body.marksAwarded);

    const outcome = buildProjectReview(
      submission,
      version,
      task,
      {
        reviewStatus,
        marksAwarded,
        feedback: typeof body.feedback === 'string' ? body.feedback : '',
      },
      { id: actor.id, fullName: actor.fullName, role: actor.rawRole }
    );
    if (!outcome.ok) {
      res.status(outcome.status).json({ success: false, error: outcome.errors.join(' ') });
      return;
    }
    submission.submissionStatus = outcome.value.nextSubmissionStatus;
    submission.updatedAt = new Date().toISOString();
    state.projectReviews.push(outcome.value.review);
    writeOpsState(state);
    res.status(201).json({ success: true, data: outcome.value.review });
  }
);

router.get(
  '/practical/:id/project-progress',
  requirePortalAuth,
  requireExaminationPermission(EXAMINATION_PERMISSIONS.PRACTICAL_VIEW),
  (req: Request, res: Response) => {
    const actor = resolveExamActor(req);
    const state = readOpsState();
    const tasks = state.projectTasks.filter((t) => t.assessmentId === req.params.id);
    const taskIds = new Set(tasks.map((t) => t.id));
    const submissions = state.projectSubmissions.filter(
      (s) => taskIds.has(s.taskId) && (!actor || actor.isStaff || s.studentId === actor.id)
    );
    const reviews = state.projectReviews.filter((r) =>
      submissions.some((s) => s.id === r.submissionId)
    );
    res.json({
      success: true,
      data: {
        totalTasks: tasks.length,
        submissionsCount: submissions.length,
        assessedCount: submissions.filter((s) => s.submissionStatus === 'ASSESSED').length,
        returnedCount: submissions.filter((s) => s.submissionStatus === 'RETURNED').length,
        tasks,
        submissions,
        reviews,
      },
    });
  }
);

// ---------------------------------------------------------------------------
// Student Safe View (no answer keys, no other students' records)
// ---------------------------------------------------------------------------

router.get(
  '/student',
  requirePortalAuth,
  requireExaminationPermission(EXAMINATION_PERMISSIONS.RESULTS_VIEW),
  (req: Request, res: Response) => {
    const actor = resolveExamActor(req);
    const state = readOpsState();
    const studentId = actor?.id ?? '';

    const examinations = state.examinations
      .filter((e) => e.status === 'SCHEDULED' || e.status === 'IN_PROGRESS' || e.status === 'COMPLETED')
      .map((e) => ({
        id: e.id,
        title: e.title,
        unitId: e.unitId,
        mode: e.mode,
        status: e.status,
        startAt: e.startAt,
        endAt: e.endAt,
        durationMinutes: e.durationMinutes,
        totalMarks: e.totalMarks,
        venue: e.venue,
      }));

    const publishedBatches = new Set(
      state.resultBatches.filter((b) => b.status === 'PUBLISHED').map((b) => b.examinationId)
    );

    const ownResults = state.markingRecords
      .filter((m) => m.studentId === studentId && publishedBatches.has(m.examinationId))
      .map((m) => ({
        id: m.id,
        examinationId: m.examinationId,
        totalMarks: m.totalMarks,
        awardedMarks: m.awardedMarks,
        feedback: m.feedback,
      }));

    const ownPracticalResults = state.practicalResults
      .filter((r) => r.studentId === studentId)
      .map((r) => ({
        id: r.id,
        assessmentId: r.assessmentId,
        totalMarks: r.totalMarks,
        awardedMarks: r.awardedMarks,
        percentage: r.percentage,
        resultStatus: r.resultStatus,
        feedback: r.feedback,
      }));

    // Strictly sanitize any question previews (never expose isCorrect)
    const sampleQuestions = state.questions.slice(0, 0).map(sanitizeQuestionForStudent);

    res.json({
      success: true,
      data: {
        examinations,
        practicalAssessments: state.practicalAssessments,
        results: ownResults,
        practicalResults: ownPracticalResults,
        sampleQuestions,
      },
    });
  }
);

export { isUuid };
export default router;
