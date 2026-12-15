import { Router, type Request, type Response, type NextFunction } from 'express';
import { randomUUID } from 'node:crypto';
import { getDb, saveDb } from '../../data/store.ts';
import { requirePortalAuth } from '../../middleware/auth.ts';
import { resolveModuleActor, type ModuleActor } from '../../lib/moduleActor.ts';
import { validateBlueprint, type AssessmentBlueprint } from './assessment-blueprint.service.ts';
import { calculateWeightedScore, type AssessmentComponentScore } from './assessment-weighting.service.ts';
import { markObjectiveQuestion, type ObjectiveQuestion, type ObjectiveAnswer } from './auto-marking.service.ts';
import { AssessmentAttemptService, type AssessmentAttemptRepository } from './assessment-attempt.service.ts';

const STAFF_ROLES = new Set(['ADMIN', 'SUPER_ADMIN', 'PRINCIPAL', 'REGISTRAR', 'ACADEMIC_DEAN', 'HOD', 'LECTURER', 'EXAMINATIONS_OFFICER']);

function isStaff(actor: ModuleActor): boolean {
  return actor.isStaff || STAFF_ROLES.has(actor.role);
}

function state() {
  const db = getDb();
  db.assessmentModuleState ??= { definitions: [], questions: [], attempts: [], answers: [] };
  return db.assessmentModuleState;
}

function persist(): void {
  saveDb(getDb());
}

const attemptRepository: AssessmentAttemptRepository = {
  async findPublishedAssessment(id: string) {
    const definition = state().definitions.find((d) => d.id === id);
    if (!definition) return null;
    return {
      id: String(definition.id),
      status: String(definition.status),
      availableFrom: definition.availableFrom ? new Date(String(definition.availableFrom)) : null,
      dueAt: definition.dueAt ? new Date(String(definition.dueAt)) : null,
      durationMinutes: definition.durationMinutes ? Number(definition.durationMinutes) : null,
      attemptsAllowed: Number(definition.attemptsAllowed ?? 1),
    };
  },
  async isEligible(assessmentId: string, studentId: string): Promise<boolean> {
    const db = getDb();
    const definition = state().definitions.find((d) => d.id === assessmentId);
    if (!definition) return false;
    const student = db.studentAccounts.find((s) => s.id === studentId || s.admissionNumber === studentId || s.email === studentId);
    if (!student) return false;
    const courseOfferingId = String(definition.courseOfferingId);
    const courses = db.learningModuleState?.courses ?? [];
    const course = courses.find((c) => c.id === courseOfferingId || c.courseCode === courseOfferingId);
    if (!course) return false;
    const programmeId = String((course as { programmeId?: unknown }).programmeId ?? '');
    const programme = programmeId ? db.programmes.find((p) => p.id === programmeId) : undefined;
    return student.programme === programmeId || Boolean(programme && (student.programme === programme.name || student.programme === programme.code));
  },
  async countAttempts(assessmentId: string, studentId: string): Promise<number> {
    return state().attempts.filter((a) => a.assessmentId === assessmentId && a.studentId === studentId).length;
  },
  async createAttempt(input) {
    const attempt = {
      id: `attp-${randomUUID()}`,
      assessmentId: input.assessmentId,
      studentId: input.studentId,
      attemptNumber: input.attemptNumber,
      status: 'IN_PROGRESS',
      startedAt: input.startedAt.toISOString(),
      deadlineAt: input.deadlineAt.toISOString(),
      submittedAt: null,
      awardedMarks: null,
    };
    (state().attempts as Array<Record<string, unknown>>).unshift(attempt as unknown as Record<string, unknown>);
    persist();
    return { id: attempt.id };
  },
};

const attemptService = new AssessmentAttemptService(attemptRepository);

type Handler = (req: Request, res: Response) => Promise<unknown>;
function wrap(fn: Handler) {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res)).catch(next);
  };
}

const router = Router();
router.use(requirePortalAuth);

router.post('/blueprints/validate', (req: Request, res: Response) => {
  try {
    const result = validateBlueprint((req.body?.blueprint ?? req.body) as AssessmentBlueprint);
    res.json({ success: true, data: result });
  } catch (err) {
    res.status(400).json({ success: false, error: err instanceof Error ? err.message : 'Invalid blueprint.' });
  }
});

router.post('/weighting/calculate', (req: Request, res: Response) => {
  try {
    const components = (req.body?.components ?? []) as AssessmentComponentScore[];
    const result = calculateWeightedScore(components);
    res.json({ success: true, data: result });
  } catch (err) {
    res.status(400).json({ success: false, error: err instanceof Error ? err.message : 'Invalid components.' });
  }
});

router.post('/auto-mark', (req: Request, res: Response) => {
  try {
    const questions = (req.body?.questions ?? []) as ObjectiveQuestion[];
    const answers = (req.body?.answers ?? []) as ObjectiveAnswer[];
    const results = answers.map((answer) => {
      const question = questions.find((q) => q.id === answer.questionId);
      if (!question) throw new Error(`QUESTION_ANSWER_MISMATCH`);
      return markObjectiveQuestion(question, answer);
    });
    const totalAwarded = results.reduce((sum, r) => sum + r.awardedMarks, 0);
    const totalMarks = results.reduce((sum, r) => {
      const q = questions.find((x) => x.id === r.questionId);
      return sum + (q?.marks ?? 0);
    }, 0);
    res.json({ success: true, data: { results, totalAwarded, totalMarks } });
  } catch (err) {
    res.status(400).json({ success: false, error: err instanceof Error ? err.message : 'Auto-marking failed.' });
  }
});

router.get('/definitions', wrap(async (req, res) => {
  const actor = resolveModuleActor(req);
  let rows = state().definitions;
  if (req.query.courseOfferingId) rows = rows.filter((d) => d.courseOfferingId === String(req.query.courseOfferingId));
  if (!isStaff(actor)) rows = rows.filter((d) => ['PUBLISHED', 'OPEN'].includes(String(d.status)));
  return res.json({ success: true, data: rows });
}));

router.post('/definitions', wrap(async (req, res) => {
  const actor = resolveModuleActor(req);
  if (!isStaff(actor)) return res.status(403).json({ success: false, error: 'Only staff can create assessments.' });
  const body = (req.body ?? {}) as Record<string, unknown>;
  if (!String(body.title ?? '').trim() || !String(body.courseOfferingId ?? '').trim()) {
    return res.status(400).json({ success: false, error: 'title and courseOfferingId are required.' });
  }
  const definition = {
    id: `asmt-${randomUUID()}`,
    courseOfferingId: String(body.courseOfferingId),
    title: String(body.title),
    instructions: String(body.instructions ?? ''),
    type: String(body.type ?? 'CAT'),
    mode: String(body.mode ?? 'ONLINE'),
    totalMarks: Number(body.totalMarks ?? 100),
    durationMinutes: body.durationMinutes ? Number(body.durationMinutes) : null,
    availableFrom: body.availableFrom ? String(body.availableFrom) : null,
    dueAt: body.dueAt ? String(body.dueAt) : null,
    attemptsAllowed: Number(body.attemptsAllowed ?? 1),
    shuffleQuestions: Boolean(body.shuffleQuestions),
    shuffleOptions: Boolean(body.shuffleOptions),
    negativeMarking: Boolean(body.negativeMarking),
    negativeMarkValue: body.negativeMarkValue ? Number(body.negativeMarkValue) : null,
    status: String(body.status ?? 'DRAFT'),
    createdBy: actor.id,
    createdAt: new Date().toISOString(),
  };
  (state().definitions as Array<Record<string, unknown>>).unshift(definition as unknown as Record<string, unknown>);
  persist();
  return res.status(201).json({ success: true, data: definition });
}));

router.post('/definitions/:definitionId/questions', wrap(async (req, res) => {
  const actor = resolveModuleActor(req);
  if (!isStaff(actor)) return res.status(403).json({ success: false, error: 'Only staff can add questions.' });
  const definition = state().definitions.find((d) => d.id === req.params.definitionId);
  if (!definition) return res.status(404).json({ success: false, error: 'Assessment not found.' });
  const body = (req.body ?? {}) as Record<string, unknown>;
  const question = {
    id: `q-${randomUUID()}`,
    assessmentId: req.params.definitionId,
    type: String(body.type ?? 'SINGLE_CHOICE'),
    questionText: String(body.questionText ?? ''),
    marks: Number(body.marks ?? 1),
    sequence: Number(body.sequence ?? 1),
    options: Array.isArray(body.options) ? body.options : undefined,
    explanation: body.explanation ? String(body.explanation) : undefined,
    required: body.required === undefined ? true : Boolean(body.required),
    answerKey: body.answerKey && typeof body.answerKey === 'object' ? body.answerKey : {
      acceptedOptionIds: Array.isArray(body.acceptedOptionIds) ? body.acceptedOptionIds : undefined,
      acceptedTextAnswers: Array.isArray(body.acceptedTextAnswers) ? body.acceptedTextAnswers : undefined,
      numericalAnswer: body.numericalAnswer !== undefined ? Number(body.numericalAnswer) : undefined,
      tolerance: body.tolerance !== undefined ? Number(body.tolerance) : undefined,
    },
  };
  (state().questions as Array<Record<string, unknown>>).unshift(question as unknown as Record<string, unknown>);
  persist();
  return res.status(201).json({ success: true, data: question });
}));

router.get('/definitions/:definitionId/questions', wrap(async (req, res) => {
  const actor = resolveModuleActor(req);
  const questions = state().questions.filter((q) => q.assessmentId === req.params.definitionId);
  const visible = isStaff(actor)
    ? questions
    : questions.map(({ answerKey: _omit, ...rest }) => rest);
  return res.json({ success: true, data: visible });
}));

router.post('/attempts/start', wrap(async (req, res) => {
  const actor = resolveModuleActor(req);
  if (actor.role !== 'STUDENT') return res.status(403).json({ success: false, error: 'Only students can start assessment attempts.' });
  const db = getDb();
  const student = db.studentAccounts.find((s) => s.id === actor.id || s.admissionNumber === (actor.regNo ?? '') || s.email === (actor.email ?? ''));
  if (!student) return res.status(404).json({ success: false, error: 'Student record not found for this account.' });
  try {
    const started = await attemptService.start({ assessmentId: String(req.body?.assessmentId ?? ''), studentId: student.id });
    return res.status(201).json({
      success: true,
      data: { attemptId: started.attemptId, startedAt: started.startedAt.toISOString(), deadlineAt: started.deadlineAt.toISOString() },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Could not start attempt.';
    const status = message === 'ASSESSMENT_NOT_AVAILABLE' ? 404 : message === 'STUDENT_NOT_ELIGIBLE' ? 403 : 409;
    return res.status(status).json({ success: false, error: message });
  }
}));

router.post('/attempts/:attemptId/submit', wrap(async (req, res) => {
  const actor = resolveModuleActor(req);
  const db = getDb();
  const student = db.studentAccounts.find((s) => s.id === actor.id || s.admissionNumber === (actor.regNo ?? '') || s.email === (actor.email ?? ''));
  if (!student) return res.status(404).json({ success: false, error: 'Student record not found for this account.' });
  const st = state();
  const attempt = (st.attempts as Array<Record<string, unknown>>).find((a) => a.id === req.params.attemptId);
  if (!attempt) return res.status(404).json({ success: false, error: 'Attempt not found.' });
  if (attempt.studentId !== student.id) return res.status(403).json({ success: false, error: 'This attempt belongs to another student.' });
  if (attempt.status !== 'IN_PROGRESS') return res.status(409).json({ success: false, error: 'This attempt has already been submitted.' });
  const answers = Array.isArray(req.body?.answers) ? (req.body.answers as Array<Record<string, unknown>>) : [];
  const questions = st.questions.filter((q) => q.assessmentId === attempt.assessmentId);
  const results: Array<Record<string, unknown>> = [];
  let awarded = 0;
  for (const answer of answers) {
    const question = questions.find((q) => q.id === answer.questionId);
    const stored: Record<string, unknown> = {
      id: `ans-${randomUUID()}`,
      attemptId: attempt.id,
      questionId: String(answer.questionId ?? ''),
      selectedOptionIds: Array.isArray(answer.selectedOptionIds) ? answer.selectedOptionIds : undefined,
      textResponse: answer.textResponse ? String(answer.textResponse) : undefined,
      numericalResponse: answer.numericalResponse !== undefined ? Number(answer.numericalResponse) : undefined,
      fileReference: answer.fileReference ? String(answer.fileReference) : undefined,
      codeResponse: answer.codeResponse ? String(answer.codeResponse) : undefined,
    };
    if (question && ['SINGLE_CHOICE', 'MULTIPLE_CHOICE', 'TRUE_FALSE', 'NUMERICAL'].includes(String(question.type))) {
      const answerKey = (question.answerKey ?? {}) as { acceptedOptionIds?: string[]; numericalAnswer?: number; tolerance?: number };
      const marked = markObjectiveQuestion(
        {
          id: String(question.id),
          type: String(question.type) as ObjectiveQuestion['type'],
          marks: Number(question.marks),
          acceptedOptionIds: answerKey.acceptedOptionIds,
          numericalAnswer: answerKey.numericalAnswer,
          tolerance: answerKey.tolerance,
        },
        stored as unknown as ObjectiveAnswer
      );
      stored.awardedMarks = marked.awardedMarks;
      awarded += marked.awardedMarks;
      results.push(marked);
    } else {
      stored.awardedMarks = null;
    }
    (st.answers as Array<Record<string, unknown>>).unshift(stored);
  }
  attempt.status = 'SUBMITTED';
  attempt.submittedAt = new Date().toISOString();
  attempt.awardedMarks = awarded;
  persist();
  return res.json({ success: true, data: { attempt, results, awardedMarks: awarded } });
}));

router.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
  const message = error instanceof Error ? error.message : 'Assessment request failed.';
  return res.status(400).json({ success: false, error: message });
});

const _unusedActor = (actor: ModuleActor) => actor;
void _unusedActor;

export default router;
