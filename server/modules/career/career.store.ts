import { randomUUID } from 'node:crypto';
import { getDb, saveDb, type CareerModuleStateRecord } from '../../data/store.ts';
import type { CareerRepository } from './career.service.ts';

export function ensureCareerState(): CareerModuleStateRecord {
  const db = getDb();
  db.careerModuleState ??= { pathways: [], mentorships: [], portfolios: [], jobs: [], applications: [], alumni: [] };
  return db.careerModuleState;
}

function persist(): void {
  saveDb(getDb());
}

export class StoreCareerRepository implements CareerRepository {
  private state() {
    return ensureCareerState();
  }

  async createPathway(input: any) {
    const record = {
      id: `pathway-${randomUUID()}`,
      name: input.name,
      description: input.description,
      targetRoles: input.targetRoles ?? [],
      requiredCompetencies: input.requiredCompetencies ?? [],
      recommendedCourses: input.recommendedCourses ?? [],
      status: input.status ?? 'active',
      createdAt: new Date().toISOString(),
    };
    (this.state().pathways as Array<Record<string, unknown>>).unshift(record as unknown as Record<string, unknown>);
    persist();
    return { id: record.id };
  }

  async listPathways() {
    return [...this.state().pathways];
  }

  async createMentorship(input: any) {
    const record = {
      id: `mentor-${randomUUID()}`,
      menteeId: input.menteeId,
      mentorId: input.mentorId ?? null,
      goals: input.goals ?? [],
      status: 'requested',
      requestedAt: new Date().toISOString(),
    };
    (this.state().mentorships as Array<Record<string, unknown>>).unshift(record as unknown as Record<string, unknown>);
    persist();
    return { id: record.id };
  }

  async listMentorships() {
    return [...this.state().mentorships];
  }

  async createPortfolio(input: any) {
    const state = this.state();
    const existing = (state.portfolios as Array<Record<string, unknown>>).find((p) => p.userId === input.userId);
    const record = {
      id: existing ? String(existing.id) : `portfolio-${randomUUID()}`,
      userId: input.userId,
      title: input.title,
      bio: input.bio ?? '',
      skills: input.skills ?? [],
      projects: input.projects ?? [],
      isPublic: Boolean(input.isPublic),
      updatedAt: new Date().toISOString(),
    };
    if (existing) Object.assign(existing, record);
    else (state.portfolios as Array<Record<string, unknown>>).unshift(record as unknown as Record<string, unknown>);
    persist();
    return { id: record.id };
  }

  async getPortfolio(userId: string) {
    return (this.state().portfolios as Array<Record<string, unknown>>).find((p) => p.userId === userId) ?? null;
  }

  async createJob(input: any) {
    const record = {
      id: `job-${randomUUID()}`,
      title: input.title,
      employer: input.employer,
      description: input.description ?? '',
      requirements: input.requirements ?? [],
      location: input.location ?? '',
      type: input.type ?? 'full-time',
      status: 'open',
      postedAt: new Date().toISOString(),
      closesAt: input.closesAt ?? null,
    };
    (this.state().jobs as Array<Record<string, unknown>>).unshift(record as unknown as Record<string, unknown>);
    persist();
    return { id: record.id };
  }

  async listJobs() {
    return [...this.state().jobs];
  }

  async applyJob(input: any) {
    const state = this.state();
    const duplicate = (state.applications as Array<Record<string, unknown>>)
      .some((a) => a.jobId === input.jobId && a.applicantId === input.applicantId);
    if (duplicate) throw new Error('DUPLICATE_APPLICATION');
    const record = {
      id: `jobapp-${randomUUID()}`,
      jobId: input.jobId,
      applicantId: input.applicantId,
      status: 'submitted',
      appliedAt: new Date().toISOString(),
      notes: input.notes ?? null,
    };
    (state.applications as Array<Record<string, unknown>>).unshift(record as unknown as Record<string, unknown>);
    persist();
    return { id: record.id };
  }
}

export function createAlumniRecord(input: Record<string, unknown>) {
  const state = ensureCareerState();
  const record = {
    id: `alumni-${randomUUID()}`,
    userId: String(input.userId ?? ''),
    graduationYear: Number(input.graduationYear ?? new Date().getFullYear()),
    programme: String(input.programme ?? ''),
    currentPosition: input.currentPosition ? String(input.currentPosition) : null,
    company: input.company ? String(input.company) : null,
    contactEmail: input.contactEmail ? String(input.contactEmail) : null,
    isMentor: Boolean(input.isMentor),
  };
  (state.alumni as Array<Record<string, unknown>>).unshift(record as unknown as Record<string, unknown>);
  persist();
  return record;
}
