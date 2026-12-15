import { randomUUID } from 'node:crypto';
import { getDb, saveDb, type AiLearningStateRecord } from '../../data/store.ts';
import type { TutorSessionRepository, TutorMessageRepository, TutorKnowledgeService } from './tutor/tutor.service.ts';
import type { PathwayRepository } from './pathways/pathway.generator.ts';
import type { PathwayProgressRepository } from './pathways/pathway.progress.ts';
import type { StudentAcademicRepository } from './tutor/tutor.context.ts';
import type { InterventionRepository } from './analytics/intervention.service.ts';
import { resolveLearningStudent } from '../learning/learning.store.ts';

export function ensureAiLearningState(): AiLearningStateRecord {
  const db = getDb();
  db.aiLearningState ??= { tutorSessions: [], tutorMessages: [], pathways: [], pathwaySteps: [], practiceSets: [], interventions: [] };
  return db.aiLearningState;
}

function persist(): void {
  saveDb(getDb());
}

export function findStudentProgramme(studentId: string) {
  const db = getDb();
  const student = db.studentAccounts.find((s) => s.id === studentId || s.admissionNumber === studentId || s.email === studentId);
  if (!student) return null;
  const programme = db.programmes.find((p) => p.id === student.programme || p.name === student.programme || p.code === student.programme);
  if (!programme) return null;
  return { student, programme };
}

export function findLearningCourse(unitId: string) {
  const db = getDb();
  const courses = db.learningModuleState?.courses ?? [];
  return courses.find((c) => c.id === unitId || c.courseCode === unitId) ?? null;
}

export const studentAcademicRepository: StudentAcademicRepository = {
  async getActiveStudentProgramme(studentId: string) {
    const found = findStudentProgramme(studentId);
    if (!found) return null;
    return { programmeId: found.programme.id, programmeName: found.programme.name };
  },
  async getRegisteredUnit(studentId: string, _programmeId: string, unitId: string) {
    const course = findLearningCourse(unitId);
    if (!course) return null;
    const enrolled = await tutorSessionRepository._isEnrolled(studentId, String(course.id));
    if (!enrolled) return null;
    return {
      unitId: String(course.id),
      unitName: String(course.courseName),
      learningObjectives: [`Master the competencies of ${String(course.courseName)} (${String(course.courseCode)})`],
    };
  },
  async getPermittedResourceIds(input: { studentId: string; unitId?: string }) {
    const db = getDb();
    const lessons = db.learningModuleState?.lessons ?? [];
    return lessons
      .filter((l) => !input.unitId || l.courseId === input.unitId)
      .map((l) => String(l.id));
  },
};

export const tutorSessionRepository: TutorSessionRepository & { _isEnrolled(studentId: string, courseId: string): Promise<boolean> } = {
  async _isEnrolled(studentId: string, courseId: string): Promise<boolean> {
    const found = findStudentProgramme(studentId);
    const course = findLearningCourse(courseId);
    if (!found || !course) return false;
    return String((course as { programmeId?: unknown }).programmeId ?? '') === found.programme.id;
  },
  async create(input) {
    const record = {
      id: `tutor-${randomUUID()}`,
      studentId: input.studentId,
      programmeId: input.programmeId,
      unitId: input.unitId ?? null,
      title: input.title,
      learningMode: input.learningMode,
      language: input.language,
      status: 'active',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    (ensureAiLearningState().tutorSessions as Array<Record<string, unknown>>).unshift(record as unknown as Record<string, unknown>);
    persist();
    return { id: record.id };
  },
  async findOwned(input) {
    const session = ensureAiLearningState().tutorSessions.find(
      (s) => s.id === input.sessionId && s.studentId === input.studentId
    );
    return session
      ? { id: String(session.id), programmeId: String(session.programmeId), unitId: session.unitId ? String(session.unitId) : null, status: String(session.status) }
      : null;
  },
  async updateActivity(sessionId: string) {
    const session = ensureAiLearningState().tutorSessions.find((s) => s.id === sessionId);
    if (session) {
      session.updatedAt = new Date().toISOString();
      persist();
    }
  },
};

export const tutorMessageRepository: TutorMessageRepository = {
  async create(input) {
    const record = {
      id: `tmsg-${randomUUID()}`,
      sessionId: input.sessionId,
      sender: input.sender,
      message: input.message,
      interactionType: input.interactionType,
      provider: input.provider ?? null,
      model: input.model ?? null,
      tokenCount: input.tokenCount ?? null,
      sourceReferences: input.sourceReferences ?? [],
      createdAt: new Date().toISOString(),
    };
    (ensureAiLearningState().tutorMessages as Array<Record<string, unknown>>).unshift(record as unknown as Record<string, unknown>);
    persist();
    return { id: record.id };
  },
};

export const tutorKnowledgeService: TutorKnowledgeService = {
  async search(input) {
    const db = getDb();
    const lessons = (db.learningModuleState?.lessons ?? []).filter((l) => l.status === 'PUBLISHED');
    const materials = db.learningModuleState?.materials ?? [];
    const terms = input.query.toLowerCase().split(/\W+/).filter((t) => t.length > 3);
    const scored = lessons
      .map((lesson) => {
        const haystack = `${lesson.title} ${lesson.description ?? ''} ${lesson.content ?? ''}`.toLowerCase();
        const score = terms.reduce((sum, term) => sum + (haystack.includes(term) ? 1 : 0), 0);
        return { lesson, score };
      })
      .filter((r) => r.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, input.limit);
    const results = scored.map(({ lesson }) => ({
      documentId: String(lesson.id),
      title: String(lesson.title),
      content: String(lesson.content ?? lesson.description ?? '').slice(0, 2000),
      chunkId: String(lesson.id),
    }));
    if (results.length < input.limit) {
      for (const material of materials) {
        if (results.length >= input.limit) break;
        const haystack = `${material.title} ${material.description ?? ''}`.toLowerCase();
        if (terms.some((t) => haystack.includes(t))) {
          results.push({
            documentId: String(material.id),
            title: String(material.title),
            content: String(material.description ?? material.title).slice(0, 2000),
            chunkId: String(material.id),
          });
        }
      }
    }
    return results;
  },
};

export const pathwayRepository: PathwayRepository & PathwayProgressRepository = {
  async createPathway(input) {
    const record = {
      id: `path-${randomUUID()}`,
      studentId: input.studentId,
      programmeId: input.programmeId,
      unitId: input.unitId ?? null,
      title: input.title,
      description: input.description,
      objectives: input.objectives,
      createdAt: new Date().toISOString(),
    };
    (ensureAiLearningState().pathways as Array<Record<string, unknown>>).unshift(record as unknown as Record<string, unknown>);
    persist();
    return { id: record.id };
  },
  async createSteps(pathwayId: string, steps) {
    const state = ensureAiLearningState();
    const pathway = (state.pathways as Array<Record<string, unknown>>).find((p) => p.id === pathwayId);
    for (const step of steps) {
      (state.pathwaySteps as Array<Record<string, unknown>>).unshift({
        id: `step-${randomUUID()}`,
        pathwayId,
        studentId: pathway?.studentId ?? '',
        title: step.title,
        description: step.description,
        objective: step.objective,
        estimatedMinutes: step.estimatedMinutes,
        resourceIds: step.resourceIds ?? [],
        status: 'pending',
        completedAt: null,
      });
    }
    persist();
  },
  async findOwnedStep(input) {
    const step = ensureAiLearningState().pathwaySteps.find((s) => s.id === input.stepId && s.studentId === input.studentId);
    return step ? { id: String(step.id), pathwayId: String(step.pathwayId), status: String(step.status), estimatedMinutes: Number(step.estimatedMinutes ?? 0) } : null;
  },
  async updateStep(input) {
    const step = ensureAiLearningState().pathwaySteps.find((s) => s.id === input.stepId);
    if (!step) throw new Error('Learning step not found');
    step.status = input.status;
    if (input.completedAt) step.completedAt = input.completedAt.toISOString();
    persist();
  },
  async getPathwaySteps(pathwayId: string) {
    return ensureAiLearningState().pathwaySteps
      .filter((s) => s.pathwayId === pathwayId)
      .map((s) => ({ status: String(s.status) }));
  },
};

export const interventionRepository: InterventionRepository = {
  async create(input) {
    const record = { id: `intv-${randomUUID()}`, ...input, createdAt: new Date().toISOString() };
    (ensureAiLearningState().interventions as Array<Record<string, unknown>>).unshift(record as unknown as Record<string, unknown>);
    persist();
    return { id: record.id };
  },
};

export function savePracticeSet(input: { studentId: string; programmeId: string; unitId: string; title: string; difficulty: string; questions: unknown[] }) {
  const record = { id: `pset-${randomUUID()}`, ...input, createdAt: new Date().toISOString() };
  (ensureAiLearningState().practiceSets as Array<Record<string, unknown>>).unshift(record as unknown as Record<string, unknown>);
  persist();
  return { id: record.id };
}

export function resolveAiLearningStudent(actorId: string, regNo?: string | null, email?: string | null) {
  return resolveLearningStudent(actorId, regNo, email);
}
