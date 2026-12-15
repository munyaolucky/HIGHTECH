import { Router, type Request, type Response, type NextFunction } from 'express';
import { randomUUID } from 'node:crypto';
import { getDb, saveDb } from '../../data/store.ts';
import { requirePortalAuth } from '../../middleware/auth.ts';
import { resolveModuleActor, type ModuleActor } from '../../lib/moduleActor.ts';
import { isAiModelAvailable } from '../ai/ai-model.service.ts';
import { generateStructuredWithAi } from '../../lib/aiStructured.ts';
import { LecturerLessonGenerator } from './lesson/lesson.generator.ts';
import { LectureNotesGenerator } from './notes/notes.generator.ts';
import { PresentationGenerator } from './presentations/presentation.generator.ts';
import { LaboratoryManualGenerator } from './manuals/manual.generator.ts';
import { AssignmentGenerator } from './assignments/assignment.generator.ts';
import { findLearningCourse } from '../ai-learning/ai-learning.store.ts';

const STAFF_ROLES = new Set(['ADMIN', 'SUPER_ADMIN', 'PRINCIPAL', 'REGISTRAR', 'ACADEMIC_DEAN', 'HOD', 'LECTURER']);

function isStaff(actor: ModuleActor): boolean {
  return actor.isStaff || STAFF_ROLES.has(actor.role);
}

const structuredEngine = {
  async generateStructured<T>(input: { userId: string; taskType: string; module: string; prompt: string; schemaName: string }): Promise<T> {
    const result = await generateStructuredWithAi<T>(input);
    return result.data;
  },
};

const curriculum = {
  async getApprovedUnit(input: { programmeId: string; unitId: string; lecturerId: string }) {
    const db = getDb();
    const programme = db.programmes.find((p) => p.id === input.programmeId || p.code === input.programmeId);
    const course = findLearningCourse(input.unitId);
    if (!programme || !course) throw new Error('Programme or unit was not found.');
    return {
      unitName: String(course.courseName),
      unitCode: String(course.courseCode),
      curriculumVersion: String(course.academicYear ?? 'current'),
      learningOutcomes: [`Master ${String(course.courseName)} competencies`],
      prerequisites: [],
      recommendedHours: 60,
    };
  },
};

const lessonGenerator = new LecturerLessonGenerator(structuredEngine, curriculum);
const notesGenerator = new LectureNotesGenerator(structuredEngine, curriculum);
const presentationGenerator = new PresentationGenerator(structuredEngine);
const manualGenerator = new LaboratoryManualGenerator(structuredEngine);
const assignmentGenerator = new AssignmentGenerator(structuredEngine);

function persistDraft(actor: ModuleActor, kind: string, input: unknown, result: unknown) {
  const db = getDb();
  db.lecturerStudioState ??= { drafts: [] };
  const draft = {
    id: `draft-${randomUUID()}`,
    kind,
    input,
    result,
    createdBy: actor.id,
    createdAt: new Date().toISOString(),
  };
  (db.lecturerStudioState.drafts as Array<Record<string, unknown>>).unshift(draft as unknown as Record<string, unknown>);
  saveDb(db);
  return draft;
}

type Handler = (req: Request, res: Response) => Promise<unknown>;
function wrap(fn: Handler) {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res)).catch(next);
  };
}

const router = Router();
router.use(requirePortalAuth);

function guard(req: Request, res: Response): ModuleActor | null {
  const actor = resolveModuleActor(req);
  if (!isStaff(actor)) {
    res.status(403).json({ success: false, error: 'Only lecturers and academic staff can use the Lecturer Studio.' });
    return null;
  }
  if (!isAiModelAvailable()) {
    res.status(503).json({ success: false, error: 'AI provider is not configured (set GEMINI_API_KEY).' });
    return null;
  }
  return actor;
}

router.post('/lessons/generate', wrap(async (req, res) => {
  const actor = guard(req, res);
  if (!actor) return;
  try {
    const input = {
      programmeId: String(req.body?.programmeId ?? ''),
      unitId: String(req.body?.unitId ?? ''),
      topic: String(req.body?.topic ?? ''),
      lessonDuration: Number(req.body?.lessonDuration ?? 60),
      deliveryMode: (['online', 'physical', 'hybrid'].includes(req.body?.deliveryMode) ? req.body.deliveryMode : 'hybrid') as 'online' | 'physical' | 'hybrid',
      language: (['en', 'sw', 'en-sw'].includes(req.body?.language) ? req.body.language : 'en') as 'en' | 'sw' | 'en-sw',
      difficulty: (['introductory', 'intermediate', 'advanced'].includes(req.body?.difficulty) ? req.body.difficulty : 'intermediate') as 'introductory' | 'intermediate' | 'advanced',
    };
    const result = await lessonGenerator.generate(actor.id, input);
    return res.status(201).json({ success: true, data: persistDraft(actor, 'LESSON_PLAN', input, result) });
  } catch (err) {
    return res.status(400).json({ success: false, error: err instanceof Error ? err.message : 'Lesson generation failed.' });
  }
}));

router.post('/notes/generate', wrap(async (req, res) => {
  const actor = guard(req, res);
  if (!actor) return;
  try {
    const input = {
      programmeId: String(req.body?.programmeId ?? ''),
      unitId: String(req.body?.unitId ?? ''),
      topic: String(req.body?.topic ?? ''),
      detailLevel: (['standard', 'detailed', 'advanced'].includes(req.body?.detailLevel) ? req.body.detailLevel : 'detailed') as 'standard' | 'detailed' | 'advanced',
    };
    const result = await notesGenerator.generate(actor.id, input);
    return res.status(201).json({ success: true, data: persistDraft(actor, 'LECTURE_NOTES', input, result) });
  } catch (err) {
    return res.status(400).json({ success: false, error: err instanceof Error ? err.message : 'Notes generation failed.' });
  }
}));

router.post('/presentations/generate', wrap(async (req, res) => {
  const actor = guard(req, res);
  if (!actor) return;
  try {
    const input = {
      lecturerId: actor.id,
      programmeName: String(req.body?.programmeName ?? ''),
      unitName: String(req.body?.unitName ?? ''),
      topic: String(req.body?.topic ?? ''),
      slideCount: Number(req.body?.slideCount ?? 10),
      learningOutcomes: Array.isArray(req.body?.learningOutcomes) ? req.body.learningOutcomes.map(String) : [],
    };
    const result = await presentationGenerator.generate(input);
    return res.status(201).json({ success: true, data: persistDraft(actor, 'PRESENTATION', input, result) });
  } catch (err) {
    return res.status(400).json({ success: false, error: err instanceof Error ? err.message : 'Presentation generation failed.' });
  }
}));

router.post('/manuals/generate', wrap(async (req, res) => {
  const actor = guard(req, res);
  if (!actor) return;
  try {
    const input = {
      lecturerId: actor.id,
      subject: String(req.body?.subject ?? ''),
      topic: String(req.body?.topic ?? ''),
      equipment: Array.isArray(req.body?.equipment) ? req.body.equipment.map(String) : [],
      department: String(req.body?.department ?? ''),
    };
    const result = await manualGenerator.generate(input);
    return res.status(201).json({ success: true, data: persistDraft(actor, 'LABORATORY_MANUAL', input, result) });
  } catch (err) {
    return res.status(400).json({ success: false, error: err instanceof Error ? err.message : 'Manual generation failed.' });
  }
}));

router.post('/assignments/generate', wrap(async (req, res) => {
  const actor = guard(req, res);
  if (!actor) return;
  try {
    const input = {
      lecturerId: actor.id,
      unitName: String(req.body?.unitName ?? ''),
      topic: String(req.body?.topic ?? ''),
      outcomes: Array.isArray(req.body?.outcomes) ? req.body.outcomes.map(String) : [],
      difficulty: (['basic', 'intermediate', 'advanced'].includes(req.body?.difficulty) ? req.body.difficulty : 'intermediate') as 'basic' | 'intermediate' | 'advanced',
      questionCount: Number(req.body?.questionCount ?? 5),
      totalMarks: Number(req.body?.totalMarks ?? 20),
      type: (['individual', 'group', 'project', 'practical'].includes(req.body?.type) ? req.body.type : 'individual') as 'individual' | 'group' | 'project' | 'practical',
    };
    const result = await assignmentGenerator.generate(input);
    return res.status(201).json({ success: true, data: persistDraft(actor, 'ASSIGNMENT', input, result) });
  } catch (err) {
    return res.status(400).json({ success: false, error: err instanceof Error ? err.message : 'Assignment generation failed.' });
  }
}));

router.get('/drafts', wrap(async (req, res) => {
  const actor = resolveModuleActor(req);
  if (!isStaff(actor)) return res.status(403).json({ success: false, error: 'Only lecturers and academic staff can view drafts.' });
  const db = getDb();
  const drafts = (db.lecturerStudioState?.drafts ?? []).filter((d) => d.createdBy === actor.id || ['ADMIN', 'SUPER_ADMIN'].includes(actor.role));
  return res.json({ success: true, data: drafts });
}));

router.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
  const message = error instanceof Error ? error.message : 'Lecturer studio request failed.';
  return res.status(400).json({ success: false, error: message });
});

export default router;
