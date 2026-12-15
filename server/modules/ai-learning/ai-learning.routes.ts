import { Router, type Request, type Response, type NextFunction } from 'express';
import { getDb } from '../../data/store.ts';
import { requirePortalAuth } from '../../middleware/auth.ts';
import { resolveModuleActor, type ModuleActor } from '../../lib/moduleActor.ts';
import { generateWithAiModel, isAiModelAvailable } from '../ai/ai-model.service.ts';
import { generateStructuredWithAi } from '../../lib/aiStructured.ts';
import { PersonalTutorService } from './tutor/tutor.service.ts';
import { TutorContextService } from './tutor/tutor.context.ts';
import { PathwayGenerator } from './pathways/pathway.generator.ts';
import { PathwayProgressService } from './pathways/pathway.progress.ts';
import { PracticeQuizGenerator } from './assessments/quiz.generator.ts';
import { PracticeFeedbackService } from './assessments/feedback.service.ts';
import { AILessonGenerator } from './lessons/lesson.generator.ts';
import { PracticalLearningService } from './practical/practical.service.ts';
import { LearningAnalyticsService, type LearningAnalyticsRepository } from './analytics/learning.analytics.ts';
import { LearningInterventionService } from './analytics/intervention.service.ts';
import {
  ensureAiLearningState, studentAcademicRepository, tutorSessionRepository, tutorMessageRepository,
  tutorKnowledgeService, pathwayRepository, interventionRepository, savePracticeSet,
  resolveAiLearningStudent, findStudentProgramme, findLearningCourse,
} from './ai-learning.store.ts';
import type { LearningMode, LearningLanguage, TutorRequest } from './ai-learning.types.ts';

const STAFF_ROLES = new Set(['ADMIN', 'SUPER_ADMIN', 'PRINCIPAL', 'REGISTRAR', 'ACADEMIC_DEAN', 'HOD', 'LECTURER']);

function isStaff(actor: ModuleActor): boolean {
  return actor.isStaff || STAFF_ROLES.has(actor.role);
}

const tutorAiEngine = {
  async generate(input: { userId: string; taskType: 'tutoring'; module: string; systemInstruction: string; prompt: string }) {
    const result = await generateWithAiModel({ prompt: input.prompt, systemInstruction: input.systemInstruction, maxOutputTokens: 2048 });
    return { answer: result.text, provider: 'gemini', model: result.model, inputTokens: 0, outputTokens: 0 };
  },
};

const structuredEngine = {
  async generateStructured<T>(input: { userId: string; taskType: string; module: string; prompt: string; schemaName: string }): Promise<T> {
    const result = await generateStructuredWithAi<T>(input);
    return result.data;
  },
};

const tutorContext = new TutorContextService(studentAcademicRepository);
const tutor = new PersonalTutorService(tutorSessionRepository, tutorMessageRepository, tutorKnowledgeService, tutorAiEngine, tutorContext);
const pathways = new PathwayGenerator(structuredEngine, {
  async validateLearningSequence(input) {
    const errors: string[] = [];
    if (!input.steps.length) errors.push('Pathway must contain at least one step.');
    if (input.steps.length > 30) errors.push('Learning pathway exceeds the step limit');
    for (const step of input.steps) {
      if (!step.title?.trim() || !step.objective?.trim()) errors.push('Every pathway step requires a title and objective.');
      if (!(step.estimatedMinutes > 0)) errors.push('Every pathway step requires positive estimated minutes.');
    }
    return { valid: errors.length === 0, errors };
  },
}, pathwayRepository);
const pathwayProgress = new PathwayProgressService(pathwayRepository);
const practiceGenerator = new PracticeQuizGenerator(structuredEngine, async (input) => savePracticeSet(input));
const practiceFeedback = new PracticeFeedbackService();
const lessonGenerator = new AILessonGenerator(structuredEngine, async (programmeId: string, unitId: string) => {
  const db = getDb();
  const programme = db.programmes.find((p) => p.id === programmeId || p.code === programmeId);
  const course = findLearningCourse(unitId);
  if (!programme || !course) throw new Error('Programme or unit was not found.');
  return { name: String(course.courseName), outcomes: [`Master ${String(course.courseName)} competencies`] };
});
const practicalService = new PracticalLearningService(structuredEngine);

const analyticsRepository: LearningAnalyticsRepository = {
  async getStudentMetrics(studentId: string, programmeId: string) {
    const db = getDb();
    const state = ensureAiLearningState();
    const completions = (db.learningModuleState?.lessonCompletions ?? []).filter((c) => c.studentId === studentId).length;
    const enrolled = (db.learningModuleState?.courses ?? []).filter((c) => String((c as { programmeId?: unknown }).programmeId ?? '') === programmeId);
    const totalActivities = (db.learningModuleState?.lessons ?? []).filter((l) => l.status === 'PUBLISHED' && enrolled.some((c) => c.id === l.courseId)).length;
    const practiceSets = (state.practiceSets as Array<Record<string, unknown>>).filter((p) => p.studentId === studentId);
    const unresolved = (state.tutorSessions as Array<Record<string, unknown>>).filter((s) => s.studentId === studentId).length;
    return {
      studentId,
      completedActivities: completions,
      totalActivities,
      practiceAttempts: practiceSets.length,
      averagePracticeScore: null,
      totalStudyMinutes: (state.pathwaySteps as Array<Record<string, unknown>>)
        .filter((s) => s.studentId === studentId && s.status === 'completed')
        .reduce((sum, s) => sum + Number(s.estimatedMinutes ?? 0), 0),
      unresolvedTutorQuestions: unresolved,
      lastActivityAt: null,
    };
  },
  async getUnitMetrics() {
    return [];
  },
};
const analytics = new LearningAnalyticsService(analyticsRepository);
const interventions = new LearningInterventionService(interventionRepository);

function requireAi(res: Response): boolean {
  if (isAiModelAvailable()) return true;
  res.status(503).json({ success: false, error: 'AI provider is not configured (set GEMINI_API_KEY).' });
  return false;
}

function studentIdFor(actor: ModuleActor): string | null {
  const student = resolveAiLearningStudent(actor.id, actor.regNo, actor.email);
  return student?.id ?? null;
}

type Handler = (req: Request, res: Response) => Promise<unknown>;
function wrap(fn: Handler) {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res)).catch(next);
  };
}

const router = Router();
router.use(requirePortalAuth);

router.post('/tutor/ask', wrap(async (req, res) => {
  if (!requireAi(res)) return;
  const actor = resolveModuleActor(req);
  const studentId = studentIdFor(actor);
  if (!studentId) return res.status(404).json({ success: false, error: 'Student record not found for this account.' });
  const modes: LearningMode[] = ['teach', 'explain', 'practice', 'revise', 'quiz', 'practical', 'summarise'];
  const mode = modes.includes(req.body?.mode) ? req.body.mode : 'explain';
  const languages: LearningLanguage[] = ['en', 'sw', 'en-sw'];
  const language = languages.includes(req.body?.language) ? req.body.language : 'en';
  const input: TutorRequest = {
    sessionId: req.body?.sessionId ? String(req.body.sessionId) : undefined,
    programmeId: String(req.body?.programmeId ?? ''),
    unitId: req.body?.unitId ? String(req.body.unitId) : undefined,
    mode,
    language,
    message: String(req.body?.message ?? '').trim(),
  };
  if (!input.programmeId || !input.message) {
    return res.status(400).json({ success: false, error: 'programmeId and message are required.' });
  }
  try {
    const answer = await tutor.ask(studentId, input);
    return res.json({ success: true, data: answer });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Tutor request failed.';
    return res.status(message.includes('not registered') || message.includes('no active') ? 403 : 400).json({ success: false, error: message });
  }
}));

router.get('/tutor/sessions', wrap(async (req, res) => {
  const actor = resolveModuleActor(req);
  const studentId = studentIdFor(actor);
  const sessions = ensureAiLearningState().tutorSessions;
  const visible = isStaff(actor) ? sessions : sessions.filter((s) => s.studentId === studentId);
  return res.json({ success: true, data: visible });
}));

router.post('/pathways/generate', wrap(async (req, res) => {
  if (!requireAi(res)) return;
  const actor = resolveModuleActor(req);
  const studentId = studentIdFor(actor);
  if (!studentId) return res.status(404).json({ success: false, error: 'Student record not found for this account.' });
  const programmeId = String(req.body?.programmeId ?? '');
  const unitId = req.body?.unitId ? String(req.body.unitId) : undefined;
  if (!programmeId || !String(req.body?.goal ?? '').trim()) {
    return res.status(400).json({ success: false, error: 'programmeId and goal are required.' });
  }
  try {
    const context = await tutorContext.build(studentId, programmeId, unitId);
    const result = await pathways.generate(studentId, context, {
      programmeId,
      unitId,
      goal: String(req.body.goal),
      availableMinutesPerDay: Number(req.body?.availableMinutesPerDay ?? 30),
      targetDate: req.body?.targetDate ? String(req.body.targetDate) : undefined,
    });
    return res.status(201).json({ success: true, data: result });
  } catch (err) {
    return res.status(400).json({ success: false, error: err instanceof Error ? err.message : 'Pathway generation failed.' });
  }
}));

router.post('/pathways/steps/:stepId/start', wrap(async (req, res) => {
  const actor = resolveModuleActor(req);
  const studentId = studentIdFor(actor);
  if (!studentId) return res.status(404).json({ success: false, error: 'Student record not found for this account.' });
  try {
    return res.json({ success: true, data: await pathwayProgress.start(studentId, req.params.stepId) });
  } catch (err) {
    return res.status(400).json({ success: false, error: err instanceof Error ? err.message : 'Could not start step.' });
  }
}));

router.post('/pathways/steps/:stepId/complete', wrap(async (req, res) => {
  const actor = resolveModuleActor(req);
  const studentId = studentIdFor(actor);
  if (!studentId) return res.status(404).json({ success: false, error: 'Student record not found for this account.' });
  try {
    return res.json({ success: true, data: await pathwayProgress.complete(studentId, req.params.stepId) });
  } catch (err) {
    return res.status(400).json({ success: false, error: err instanceof Error ? err.message : 'Could not complete step.' });
  }
}));

router.post('/practice/generate', wrap(async (req, res) => {
  if (!requireAi(res)) return;
  const actor = resolveModuleActor(req);
  const studentId = studentIdFor(actor);
  if (!studentId) return res.status(404).json({ success: false, error: 'Student record not found for this account.' });
  const programmeId = String(req.body?.programmeId ?? '');
  const unitId = String(req.body?.unitId ?? '');
  const topic = String(req.body?.topic ?? '').trim();
  if (!programmeId || !unitId || !topic) {
    return res.status(400).json({ success: false, error: 'programmeId, unitId and topic are required.' });
  }
  try {
    const context = await tutorContext.build(studentId, programmeId, unitId);
    const saved = await practiceGenerator.generate({
      studentId,
      programmeId,
      unitId,
      topic,
      difficulty: (['beginner', 'intermediate', 'advanced'].includes(req.body?.difficulty) ? req.body.difficulty : 'intermediate') as 'beginner' | 'intermediate' | 'advanced',
      count: Number(req.body?.count ?? 5),
      learningObjectives: context.learningObjectives.length ? context.learningObjectives : [topic],
    });
    const set = ensureAiLearningState().practiceSets.find((p) => p.id === saved.id);
    return res.status(201).json({ success: true, data: set ?? saved });
  } catch (err) {
    return res.status(400).json({ success: false, error: err instanceof Error ? err.message : 'Practice generation failed.' });
  }
}));

router.post('/practice/evaluate', wrap(async (req, res) => {
  const actor = resolveModuleActor(req);
  const studentId = studentIdFor(actor);
  const set = ensureAiLearningState().practiceSets.find((p) => p.id === String(req.body?.setId ?? ''));
  if (!set) return res.status(404).json({ success: false, error: 'Practice set not found.' });
  if (!isStaff(actor) && set.studentId !== studentId) {
    return res.status(403).json({ success: false, error: 'This practice set belongs to another student.' });
  }
  const questions = (set.questions as Array<Record<string, unknown>>) ?? [];
  const question = questions.find((q) => String(q.id ?? q.question) === String(req.body?.questionId ?? ''));
  if (!question) return res.status(404).json({ success: false, error: 'Question not found in practice set.' });
  try {
    const evaluation = practiceFeedback.evaluateObjective(
      {
        id: String(question.id ?? question.question),
        type: String(question.type ?? 'multiple_choice'),
        expectedAnswer: question.expectedAnswer ? String(question.expectedAnswer) : null,
        explanation: question.explanation ? String(question.explanation) : null,
        marks: Number(question.marks ?? 1),
      },
      String(req.body?.answer ?? '')
    );
    return res.json({ success: true, data: evaluation });
  } catch (err) {
    return res.status(400).json({ success: false, error: err instanceof Error ? err.message : 'This question requires lecturer marking.' });
  }
}));

router.post('/lessons/generate', wrap(async (req, res) => {
  if (!requireAi(res)) return;
  const actor = resolveModuleActor(req);
  if (!isStaff(actor)) return res.status(403).json({ success: false, error: 'Only lecturers and academic staff can generate lessons.' });
  try {
    const draft = await lessonGenerator.generate(actor.id, {
      programmeId: String(req.body?.programmeId ?? ''),
      unitId: String(req.body?.unitId ?? ''),
      topic: String(req.body?.topic ?? ''),
      durationMinutes: Number(req.body?.durationMinutes ?? 60),
      teachingMode: (['online', 'physical', 'hybrid'].includes(req.body?.teachingMode) ? req.body.teachingMode : 'hybrid') as 'online' | 'physical' | 'hybrid',
      language: (['en', 'sw', 'en-sw'].includes(req.body?.language) ? req.body.language : 'en') as 'en' | 'sw' | 'en-sw',
    });
    return res.status(201).json({ success: true, data: draft });
  } catch (err) {
    return res.status(400).json({ success: false, error: err instanceof Error ? err.message : 'Lesson generation failed.' });
  }
}));

router.post('/practical/generate', wrap(async (req, res) => {
  if (!requireAi(res)) return;
  const actor = resolveModuleActor(req);
  if (!isStaff(actor)) return res.status(403).json({ success: false, error: 'Only lecturers and academic staff can generate practical activities.' });
  try {
    const draft = await practicalService.generate(actor.id, {
      programmeId: String(req.body?.programmeId ?? ''),
      unitId: String(req.body?.unitId ?? ''),
      topic: String(req.body?.topic ?? ''),
      availableEquipment: Array.isArray(req.body?.availableEquipment) ? req.body.availableEquipment.map(String) : [],
      deliveryMode: (['laboratory', 'workshop', 'classroom', 'simulation'].includes(req.body?.deliveryMode) ? req.body.deliveryMode : 'laboratory') as 'laboratory' | 'workshop' | 'classroom' | 'simulation',
    });
    return res.status(201).json({ success: true, data: draft });
  } catch (err) {
    return res.status(400).json({ success: false, error: err instanceof Error ? err.message : 'Practical generation failed.' });
  }
}));

router.get('/analytics/me', wrap(async (req, res) => {
  const actor = resolveModuleActor(req);
  const studentId = studentIdFor(actor);
  if (!studentId) return res.status(404).json({ success: false, error: 'Student record not found for this account.' });
  const found = findStudentProgramme(studentId);
  const programmeId = String(req.query.programmeId ?? found?.programme.id ?? '');
  if (!programmeId) return res.status(400).json({ success: false, error: 'No active programme found for this student.' });
  const progress = await analytics.getStudentProgress(studentId, programmeId);
  return res.json({ success: true, data: progress });
}));

router.post('/interventions/suggest', wrap(async (req, res) => {
  const actor = resolveModuleActor(req);
  if (!isStaff(actor)) return res.status(403).json({ success: false, error: 'Only staff can create learning interventions.' });
  const created = await interventions.suggest({
    studentId: String(req.body?.studentId ?? ''),
    programmeId: String(req.body?.programmeId ?? ''),
    unitId: req.body?.unitId ? String(req.body.unitId) : undefined,
    completionPercentage: Number(req.body?.completionPercentage ?? 0),
    unresolvedQuestions: Number(req.body?.unresolvedQuestions ?? 0),
    inactiveDays: Number(req.body?.inactiveDays ?? 0),
  });
  return res.status(created ? 201 : 200).json({ success: true, data: created });
}));

router.post('/voice/transcribe', (_req: Request, res: Response) => {
  res.status(503).json({ success: false, error: 'Voice transcription provider is not configured. Set a speech-to-text provider to enable this feature.' });
});

router.post('/voice/speak', (_req: Request, res: Response) => {
  res.status(503).json({ success: false, error: 'Text-to-speech provider is not configured. Set a speech provider to enable this feature.' });
});

router.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
  const message = error instanceof Error ? error.message : 'AI learning request failed.';
  return res.status(400).json({ success: false, error: message });
});

export default router;
