import { randomUUID } from 'node:crypto';
import { getDb, saveDb, type CompetencyModuleStateRecord } from '../../data/store.ts';
import type { FrameworkRepository } from './frameworks/framework.service.ts';
import type { AssessmentRepository } from './assessments/assessment.service.ts';
import type { EvidenceRepository } from './evidence/evidence.service.ts';
import type { LogbookRepository } from './logbooks/logbook.service.ts';
import type { PlacementRepository } from './placements/placement.service.ts';

export function ensureCompetencyState(): CompetencyModuleStateRecord {
  const db = getDb();
  db.competencyModuleState ??= { frameworks: [], assessments: [], evidence: [], logbooks: [], placements: [] };
  return db.competencyModuleState;
}

function persist(): void {
  saveDb(getDb());
}

function insert(collection: Array<Record<string, unknown>>, record: Record<string, unknown>): { id: string } {
  collection.unshift(record);
  persist();
  return { id: String(record.id) };
}

export const frameworkRepository: FrameworkRepository = {
  async create(input: any) {
    return insert(ensureCompetencyState().frameworks as Array<Record<string, unknown>>, {
      id: `fw-${randomUUID()}`, ...input, createdAt: new Date().toISOString(),
    });
  },
  async findById(id: string) {
    return ensureCompetencyState().frameworks.find((f) => f.id === id) ?? null;
  },
  async list() {
    return [...ensureCompetencyState().frameworks];
  },
};

export const competencyAssessmentRepository: AssessmentRepository = {
  async create(input: any) {
    const { id } = insert(ensureCompetencyState().assessments as Array<Record<string, unknown>>, {
      id: `comp-${randomUUID()}`, ...input, status: 'DRAFT', createdAt: new Date().toISOString(),
    });
    return { id };
  },
  async findById(id: string) {
    return ensureCompetencyState().assessments.find((a) => a.id === id) ?? null;
  },
  async submit(id: string) {
    const assessment = ensureCompetencyState().assessments.find((a) => a.id === id);
    if (!assessment) throw new Error('Assessment not found');
    assessment.status = 'SUBMITTED';
    assessment.submittedAt = new Date().toISOString();
    persist();
  },
};

export const evidenceRepository: EvidenceRepository = {
  async create(input: any) {
    return insert(ensureCompetencyState().evidence as Array<Record<string, unknown>>, {
      id: `ev-${randomUUID()}`, ...input, status: 'SUBMITTED', createdAt: new Date().toISOString(),
    });
  },
};

export const logbookRepository: LogbookRepository = {
  async create(input: any) {
    return insert(ensureCompetencyState().logbooks as Array<Record<string, unknown>>, {
      id: `log-${randomUUID()}`, ...input, createdAt: new Date().toISOString(),
    });
  },
};

export const placementRepository: PlacementRepository = {
  async create(input: any) {
    return insert(ensureCompetencyState().placements as Array<Record<string, unknown>>, {
      id: `ipl-${randomUUID()}`, ...input, status: 'APPLIED', createdAt: new Date().toISOString(),
    });
  },
  async findById(id: string) {
    return ensureCompetencyState().placements.find((p) => p.id === id) ?? null;
  },
  async approve(id: string) {
    const placement = ensureCompetencyState().placements.find((p) => p.id === id);
    if (!placement) throw new Error('Placement not found');
    placement.status = 'APPROVED';
    placement.approvedAt = new Date().toISOString();
    persist();
  },
};
