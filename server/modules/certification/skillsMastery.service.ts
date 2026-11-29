import { getDb, saveDb, type PortalDatabase } from '../../data/store.ts';
import type {
  SkillCategoryRecord,
  SkillEvidenceAuditLogRecord,
  SkillEvidenceRecord,
  SkillEvidenceStatus,
  SkillEvidenceType,
  SkillLevel,
  SkillRecord,
  StudentSkillRecord,
} from './certification.types.ts';

export class SkillsServiceError extends Error {
  statusCode: number;
  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
  }
}

export interface SkillsActor {
  id: string;
  fullName: string;
  role: string;
  registrationNumber?: string;
  permissions?: string[];
}

const VALID_EVIDENCE_TYPES: ReadonlySet<SkillEvidenceType> = new Set([
  'LESSON_EXERCISE',
  'PRACTICAL_ASSESSMENT',
  'PROJECT',
  'EXAM',
  'PORTFOLIO',
  'LECTURER_REVIEW',
  'EXTERNAL_CREDENTIAL',
  'OTHER',
]);

const SEED_CATEGORIES: SkillCategoryRecord[] = [
  {
    id: 'skcat-comp',
    code: 'COMP_FUND',
    name: 'Computer Fundamentals',
    description: 'Core operating systems, file governance, hardware diagnostics, and digital readiness.',
    sortOrder: 1,
    isActive: true,
    createdAt: '2026-01-10T08:00:00.000Z',
    updatedAt: '2026-01-10T08:00:00.000Z',
  },
  {
    id: 'skcat-prod',
    code: 'PRODUCTIVITY',
    name: 'Productivity',
    description: 'Office spreadsheets, document automation, data presentation, and reporting workflows.',
    sortOrder: 2,
    isActive: true,
    createdAt: '2026-01-10T08:00:00.000Z',
    updatedAt: '2026-01-10T08:00:00.000Z',
  },
  {
    id: 'skcat-net',
    code: 'NETWORKING',
    name: 'Networking',
    description: 'IPv4/IPv6 addressing, routing & switching, structured cabling, and diagnostics.',
    sortOrder: 3,
    isActive: true,
    createdAt: '2026-01-10T08:00:00.000Z',
    updatedAt: '2026-01-10T08:00:00.000Z',
  },
  {
    id: 'skcat-prog',
    code: 'PROGRAMMING',
    name: 'Programming',
    description: 'Algorithmic design, TypeScript/Python logic, database queries, and API engineering.',
    sortOrder: 4,
    isActive: true,
    createdAt: '2026-01-10T08:00:00.000Z',
    updatedAt: '2026-01-10T08:00:00.000Z',
  },
  {
    id: 'skcat-sec',
    code: 'CYBERSECURITY',
    name: 'Cybersecurity',
    description: 'Identity hardening, access controls, threat hygiene, and incident containment.',
    sortOrder: 5,
    isActive: true,
    createdAt: '2026-01-10T08:00:00.000Z',
    updatedAt: '2026-01-10T08:00:00.000Z',
  },
  {
    id: 'skcat-comm',
    code: 'DIGITAL_COMM',
    name: 'Digital Communication',
    description: 'Professional collaboration, online ethics, digital citizenship, and stakeholder briefs.',
    sortOrder: 6,
    isActive: true,
    createdAt: '2026-01-10T08:00:00.000Z',
    updatedAt: '2026-01-10T08:00:00.000Z',
  },
];

const SEED_SKILLS: SkillRecord[] = [
  {
    id: 'skill-comp-001',
    categoryId: 'skcat-comp',
    code: 'COMP-001',
    name: 'System Navigation & File Security',
    description: 'Managing hierarchical directories, permissions, backups, and OS troubleshooting.',
    moduleCode: 'ICDL-M01',
    targetLevel: 'COMPETENT',
    isActive: true,
    createdAt: '2026-01-10T08:00:00.000Z',
    updatedAt: '2026-01-10T08:00:00.000Z',
  },
  {
    id: 'skill-comp-002',
    categoryId: 'skcat-comp',
    code: 'COMP-002',
    name: 'Hardware Diagnostics & Lab Readiness',
    description: 'Hardware inventory inspection, BIOS/UEFI checks, and peripheral troubleshooting.',
    moduleCode: 'ICDL-M01',
    targetLevel: 'COMPETENT',
    isActive: true,
    createdAt: '2026-01-10T08:00:00.000Z',
    updatedAt: '2026-01-10T08:00:00.000Z',
  },
  {
    id: 'skill-prod-001',
    categoryId: 'skcat-prod',
    code: 'PROD-001',
    name: 'Spreadsheet Modelling & Pivot Analysis',
    description: 'Formulas (IF, VLOOKUP/XLOOKUP, SUMIFS), pivot tables, and chart verification.',
    moduleCode: 'ICDL-M03',
    targetLevel: 'PROFICIENT',
    isActive: true,
    createdAt: '2026-01-10T08:00:00.000Z',
    updatedAt: '2026-01-10T08:00:00.000Z',
  },
  {
    id: 'skill-prod-002',
    categoryId: 'skcat-prod',
    code: 'PROD-002',
    name: 'Structured Document Formatting & Mail Merge',
    description: 'Institutional templates, styles, automated citations, and batch mail merges.',
    moduleCode: 'ICDL-M02',
    targetLevel: 'COMPETENT',
    isActive: true,
    createdAt: '2026-01-10T08:00:00.000Z',
    updatedAt: '2026-01-10T08:00:00.000Z',
  },
  {
    id: 'skill-net-001',
    categoryId: 'skcat-net',
    code: 'NET-001',
    name: 'IPv4 Subnetting & VLAN Design',
    description: 'CIDR calculation, gateway routing, and segmented campus VLAN planning.',
    moduleCode: 'ICT-2104',
    targetLevel: 'COMPETENT',
    isActive: true,
    createdAt: '2026-01-10T08:00:00.000Z',
    updatedAt: '2026-01-10T08:00:00.000Z',
  },
  {
    id: 'skill-net-002',
    categoryId: 'skcat-net',
    code: 'NET-002',
    name: 'DNS, DHCP & Packet Diagnostics',
    description: 'Tracing latency, inspecting DNS records, and diagnosing lease exhaustion.',
    moduleCode: 'ICT-2104',
    targetLevel: 'DEVELOPING',
    isActive: true,
    createdAt: '2026-01-10T08:00:00.000Z',
    updatedAt: '2026-01-10T08:00:00.000Z',
  },
  {
    id: 'skill-prog-001',
    categoryId: 'skcat-prog',
    code: 'PROG-001',
    name: 'Algorithmic Problem Solving & Data Structures',
    description: 'Designing efficient arrays, trees, and hash maps with complexity analysis.',
    moduleCode: 'CSC-301',
    targetLevel: 'PROFICIENT',
    isActive: true,
    createdAt: '2026-01-10T08:00:00.000Z',
    updatedAt: '2026-01-10T08:00:00.000Z',
  },
  {
    id: 'skill-prog-002',
    categoryId: 'skcat-prog',
    code: 'PROG-002',
    name: 'Relational SQL & Parameterized Queries',
    description: 'Normalized PostgreSQL schema modelling, joins, transactions, and injection defense.',
    moduleCode: 'ICT-1104',
    targetLevel: 'COMPETENT',
    isActive: true,
    createdAt: '2026-01-10T08:00:00.000Z',
    updatedAt: '2026-01-10T08:00:00.000Z',
  },
  {
    id: 'skill-sec-001',
    categoryId: 'skcat-sec',
    code: 'SEC-001',
    name: 'Authentication Hardening & Access Control',
    description: 'MFA enforcement, RBAC separation of duties, and phishing mitigation.',
    moduleCode: 'ICDL-M04',
    targetLevel: 'PROFICIENT',
    isActive: true,
    createdAt: '2026-01-10T08:00:00.000Z',
    updatedAt: '2026-01-10T08:00:00.000Z',
  },
  {
    id: 'skill-sec-002',
    categoryId: 'skcat-sec',
    code: 'SEC-002',
    name: 'Network Threat Triage & Audit Logging',
    description: 'Analyzing intrusion logs, quarantining malware artifacts, and incident escalation.',
    moduleCode: 'NET-303',
    targetLevel: 'COMPETENT',
    isActive: true,
    createdAt: '2026-01-10T08:00:00.000Z',
    updatedAt: '2026-01-10T08:00:00.000Z',
  },
  {
    id: 'skill-comm-001',
    categoryId: 'skcat-comm',
    code: 'COMM-001',
    name: 'Cloud Collaboration & Version Governance',
    description: 'Shared repository hygiene, access permissions, and formal digital correspondence.',
    moduleCode: 'ICDL-M02',
    targetLevel: 'COMPETENT',
    isActive: true,
    createdAt: '2026-01-10T08:00:00.000Z',
    updatedAt: '2026-01-10T08:00:00.000Z',
  },
  {
    id: 'skill-comm-002',
    categoryId: 'skcat-comm',
    code: 'COMM-002',
    name: 'Technical Documentation & Executive Reporting',
    description: 'Translating quantitative metrics into clear institutional summaries.',
    moduleCode: 'ICT-2101',
    targetLevel: 'COMPETENT',
    isActive: true,
    createdAt: '2026-01-10T08:00:00.000Z',
    updatedAt: '2026-01-10T08:00:00.000Z',
  },
];

const SEED_EVIDENCE: SkillEvidenceRecord[] = [
  {
    id: 'skev-seed-001',
    studentRegNo: 'HCA/STU/2026/001',
    skillId: 'skill-prod-001',
    evidenceType: 'PRACTICAL_ASSESSMENT',
    sourceType: 'EXAM_PRACTICAL',
    sourceId: 'prac-seed-001',
    title: 'ICDL Spreadsheets Pivot & Formula Practical',
    description: 'Completed dynamic lookup and revenue summary workbook under timed supervision.',
    score: 88,
    maxScore: 100,
    weight: 4,
    status: 'ACCEPTED',
    documentId: null,
    submittedById: 'stu-001',
    submittedAt: '2026-03-10T10:15:00.000Z',
    assessorId: 'usr-lecturer-kamau',
    assessorName: 'Eng. Peter Kamau Njoroge',
    reviewedAt: '2026-03-11T14:20:00.000Z',
    reviewNote: 'Accurate XLOOKUP formulas and clean summary formatting.',
    updatedAt: '2026-03-11T14:20:00.000Z',
  },
  {
    id: 'skev-seed-002',
    studentRegNo: 'HCA/STU/2026/001',
    skillId: 'skill-sec-001',
    evidenceType: 'EXAM',
    sourceType: 'CBT_EXAM',
    sourceId: 'cbt-seed-001',
    title: 'ICDL Cyber Security & Access Control Assessment',
    description: 'Verified score in Cyber Security & MFA compliance module.',
    score: 76,
    maxScore: 100,
    weight: 3,
    status: 'ACCEPTED',
    documentId: null,
    submittedById: 'usr-exam-001',
    submittedAt: '2026-03-14T09:00:00.000Z',
    assessorId: 'usr-exam-001',
    assessorName: 'F. Kipkemoi',
    reviewedAt: '2026-03-14T11:30:00.000Z',
    reviewNote: 'Verified official sitting score.',
    updatedAt: '2026-03-14T11:30:00.000Z',
  },
  {
    id: 'skev-seed-003',
    studentRegNo: 'HCA/STU/2026/001',
    skillId: 'skill-prog-001',
    evidenceType: 'PROJECT',
    sourceType: 'PORTFOLIO_UPLOAD',
    sourceId: 'proj-seed-001',
    title: 'Algorithm Complexity Lab Submission',
    description: 'Submitted solution for sorting and tree traversal benchmark.',
    score: 82,
    maxScore: 100,
    weight: 2,
    status: 'SUBMITTED',
    documentId: null,
    submittedById: 'stu-001',
    submittedAt: '2026-03-20T12:00:00.000Z',
    assessorId: null,
    assessorName: null,
    reviewedAt: null,
    reviewNote: null,
    updatedAt: '2026-03-20T12:00:00.000Z',
  },
];

export function scoreToSkillLevel(masteryScore: number, acceptedCount: number): SkillLevel {
  if (acceptedCount <= 0) return 'NOT_ASSESSED';
  if (masteryScore >= 85) return 'EXPERT';
  if (masteryScore >= 70) return 'PROFICIENT';
  if (masteryScore >= 55) return 'COMPETENT';
  if (masteryScore >= 40) return 'DEVELOPING';
  return 'BEGINNER';
}

export function ensureSkillsState(db: PortalDatabase) {
  const cs = db.certificationState;
  let mutated = false;

  if (!Array.isArray(cs.skillCategories) || cs.skillCategories.length === 0) {
    cs.skillCategories = SEED_CATEGORIES.map((c) => ({ ...c }));
    mutated = true;
  }
  if (!Array.isArray(cs.skills) || cs.skills.length === 0) {
    cs.skills = SEED_SKILLS.map((s) => ({ ...s }));
    mutated = true;
  }
  if (!Array.isArray(cs.skillEvidence)) {
    cs.skillEvidence = SEED_EVIDENCE.map((e) => ({ ...e }));
    mutated = true;
  }
  if (!Array.isArray(cs.studentSkills)) {
    cs.studentSkills = [];
    mutated = true;
  }
  if (!Array.isArray(cs.skillEvidenceAuditLogs)) {
    cs.skillEvidenceAuditLogs = [];
    mutated = true;
  }

  if (mutated && cs.studentSkills.length === 0 && cs.skillEvidence.length > 0) {
    const pairs = new Set(cs.skillEvidence.map((e) => `${e.studentRegNo}::${e.skillId}`));
    for (const pair of pairs) {
      const [regNo, skillId] = pair.split('::');
      recomputeStudentSkillInMemory(db, regNo, skillId);
    }
  }

  return cs;
}

function resolveStudentName(db: PortalDatabase, studentRegNo: string): string {
  const stu = db.studentAccounts.find(
    (s) => s.registrationNumber.toLowerCase() === studentRegNo.trim().toLowerCase()
  );
  if (stu) return stu.fullName;
  const prog = db.certificationState.progressions.find(
    (p) => p.studentRegNo.toLowerCase() === studentRegNo.trim().toLowerCase()
  );
  return prog?.studentName || studentRegNo;
}

export function recomputeStudentSkillInMemory(
  db: PortalDatabase,
  studentRegNo: string,
  skillId: string
): StudentSkillRecord {
  const cs = ensureSkillsState(db);
  const normalizedReg = studentRegNo.trim().toUpperCase();

  // Only ACCEPTED evidence contributes to mastery calculation
  const accepted = (cs.skillEvidence || []).filter(
    (ev) =>
      ev.studentRegNo.toUpperCase() === normalizedReg &&
      ev.skillId === skillId &&
      ev.status === 'ACCEPTED'
  );

  let weightedTotal = 0;
  let totalWeight = 0;
  let latestAssessed: string | null = null;

  for (const ev of accepted) {
    if (ev.maxScore <= 0 || ev.weight <= 0) continue;
    const pct = (ev.score / ev.maxScore) * 100;
    weightedTotal += pct * ev.weight;
    totalWeight += ev.weight;
    const stamp = ev.reviewedAt || ev.submittedAt;
    if (!latestAssessed || stamp > latestAssessed) {
      latestAssessed = stamp;
    }
  }

  const masteryScore =
    totalWeight > 0 ? Math.round((weightedTotal / totalWeight) * 100) / 100 : 0;
  const level = scoreToSkillLevel(masteryScore, accepted.length);
  const now = new Date().toISOString();

  let record = cs.studentSkills!.find(
    (ss) => ss.studentRegNo.toUpperCase() === normalizedReg && ss.skillId === skillId
  );

  if (!record) {
    record = {
      id: `sskill-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      studentRegNo: normalizedReg,
      studentName: resolveStudentName(db, normalizedReg),
      skillId,
      masteryScore,
      level,
      acceptedEvidenceCount: accepted.length,
      lastAssessedAt: latestAssessed,
      updatedAt: now,
    };
    cs.studentSkills!.push(record);
  } else {
    record.masteryScore = masteryScore;
    record.level = level;
    record.acceptedEvidenceCount = accepted.length;
    record.lastAssessedAt = latestAssessed;
    record.updatedAt = now;
  }

  return record;
}

function appendEvidenceAudit(
  db: PortalDatabase,
  evidenceId: string,
  actor: SkillsActor,
  action: SkillEvidenceAuditLogRecord['action'],
  previousStatus: SkillEvidenceStatus | null,
  newStatus: SkillEvidenceStatus,
  note: string
) {
  const cs = ensureSkillsState(db);
  cs.skillEvidenceAuditLogs!.unshift({
    id: `skeva-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    evidenceId,
    action,
    actorId: actor.id,
    actorName: actor.fullName,
    actorRole: actor.role,
    previousStatus,
    newStatus,
    note,
    createdAt: new Date().toISOString(),
  });
}

export const skillsMasteryService = {
  getCatalogue(includeInactive = false) {
    const db = getDb();
    const cs = ensureSkillsState(db);
    const categories = (cs.skillCategories || [])
      .filter((c) => includeInactive || c.isActive)
      .sort((a, b) => a.sortOrder - b.sortOrder);
    const skills = (cs.skills || []).filter((s) => includeInactive || s.isActive);
    return { categories, skills };
  },

  createCategory(
    actor: SkillsActor,
    input: { code: string; name: string; description?: string; sortOrder?: number }
  ): SkillCategoryRecord {
    const db = getDb();
    const cs = ensureSkillsState(db);
    const code = (input.code || '').trim().toUpperCase();
    const name = (input.name || '').trim();
    if (!code || !name) {
      throw new SkillsServiceError(400, 'Category code and name are required.');
    }
    if (cs.skillCategories!.some((c) => c.code.toUpperCase() === code)) {
      throw new SkillsServiceError(409, `Skill category code ${code} already exists.`);
    }
    const now = new Date().toISOString();
    const record: SkillCategoryRecord = {
      id: `skcat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      code,
      name,
      description: (input.description || '').trim(),
      sortOrder: Number.isFinite(input.sortOrder) ? Number(input.sortOrder) : cs.skillCategories!.length + 1,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    };
    cs.skillCategories!.push(record);
    saveDb(db);
    return record;
  },

  createSkill(
    actor: SkillsActor,
    input: {
      categoryId: string;
      code: string;
      name: string;
      description?: string;
      moduleCode?: string;
      targetLevel?: SkillLevel;
      isActive?: boolean;
    }
  ): SkillRecord {
    const db = getDb();
    const cs = ensureSkillsState(db);
    const code = (input.code || '').trim().toUpperCase();
    const name = (input.name || '').trim();
    if (!code || !name || !input.categoryId) {
      throw new SkillsServiceError(400, 'Category, skill code, and skill name are required.');
    }
    if (!cs.skillCategories!.some((c) => c.id === input.categoryId)) {
      throw new SkillsServiceError(404, 'Skill category not found.');
    }
    if (cs.skills!.some((s) => s.code.toUpperCase() === code)) {
      throw new SkillsServiceError(409, `Skill code ${code} already exists.`);
    }
    const now = new Date().toISOString();
    const record: SkillRecord = {
      id: `skill-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      categoryId: input.categoryId,
      code,
      name,
      description: (input.description || '').trim(),
      moduleCode: input.moduleCode?.trim() || null,
      targetLevel: input.targetLevel || 'COMPETENT',
      isActive: input.isActive !== false,
      createdAt: now,
      updatedAt: now,
    };
    cs.skills!.push(record);
    saveDb(db);
    return record;
  },

  toggleSkillActive(skillId: string, isActive: boolean): SkillRecord {
    const db = getDb();
    const cs = ensureSkillsState(db);
    const skill = cs.skills!.find((s) => s.id === skillId);
    if (!skill) {
      throw new SkillsServiceError(404, 'Skill not found.');
    }
    skill.isActive = Boolean(isActive);
    skill.updatedAt = new Date().toISOString();
    saveDb(db);
    return skill;
  },

  recordSkillEvidence(
    actor: SkillsActor,
    input: {
      studentRegNo: string;
      skillId: string;
      evidenceType: SkillEvidenceType;
      sourceType: string;
      sourceId: string;
      title: string;
      description?: string;
      score: number;
      maxScore: number;
      weight?: number;
      documentId?: string | null;
      autoAccept?: boolean;
    }
  ): { evidence: SkillEvidenceRecord; studentSkill: StudentSkillRecord | null; deduplicated: boolean } {
    const db = getDb();
    const cs = ensureSkillsState(db);

    const isStudentActor = actor.role === 'STUDENT' || Boolean(actor.registrationNumber);
    const targetRegNo = isStudentActor
      ? actor.registrationNumber!.trim().toUpperCase()
      : (input.studentRegNo || '').trim().toUpperCase();

    if (!targetRegNo) {
      throw new SkillsServiceError(400, 'Student registration number is required.');
    }
    if (
      isStudentActor &&
      input.studentRegNo &&
      input.studentRegNo.trim().toUpperCase() !== targetRegNo
    ) {
      throw new SkillsServiceError(403, 'Students can only submit skill evidence for their own profile.');
    }

    const skill = cs.skills!.find((s) => s.id === input.skillId || s.code === input.skillId);
    if (!skill) {
      throw new SkillsServiceError(404, 'Skill not found.');
    }
    if (!skill.isActive) {
      throw new SkillsServiceError(400, `Skill ${skill.code} is inactive and cannot receive new evidence.`);
    }

    if (!VALID_EVIDENCE_TYPES.has(input.evidenceType)) {
      throw new SkillsServiceError(400, 'Invalid skill evidence type.');
    }

    const score = Number(input.score);
    const maxScore = Number(input.maxScore);
    const weight = input.weight === undefined ? 1 : Number(input.weight);

    if (!Number.isFinite(maxScore) || maxScore <= 0) {
      throw new SkillsServiceError(400, 'maxScore must be greater than zero.');
    }
    if (!Number.isFinite(score) || score < 0 || score > maxScore) {
      throw new SkillsServiceError(400, `score must be between 0 and ${maxScore}.`);
    }
    if (!Number.isFinite(weight) || weight <= 0 || weight > 10) {
      throw new SkillsServiceError(400, 'weight must be greater than 0 and at most 10.');
    }

    const sourceType = (input.sourceType || '').trim().toUpperCase();
    const sourceId = (input.sourceId || '').trim();
    const title = (input.title || '').trim();
    if (!sourceType || !sourceId || !title) {
      throw new SkillsServiceError(400, 'sourceType, sourceId, and title are required.');
    }

    // Validate DMS document ownership if referenced
    if (input.documentId) {
      const doc = db.documents.find((d) => d.id === input.documentId);
      if (!doc) {
        throw new SkillsServiceError(404, 'Referenced DMS document was not found.');
      }
      if (isStudentActor) {
        const ownsDoc =
          doc.ownerId === actor.id ||
          doc.createdById === actor.id ||
          (doc.relatedStudentOrStaffId &&
            doc.relatedStudentOrStaffId.toUpperCase() === targetRegNo);
        if (!ownsDoc) {
          throw new SkillsServiceError(403, 'You can only attach DMS documents belonging to your own record.');
        }
      }
    }

    // Source-based idempotency
    const existing = cs.skillEvidence!.find(
      (ev) =>
        ev.studentRegNo.toUpperCase() === targetRegNo &&
        ev.skillId === skill.id &&
        ev.sourceType === sourceType &&
        ev.sourceId === sourceId
    );
    if (existing) {
      const studentSkill =
        cs.studentSkills!.find(
          (ss) => ss.studentRegNo.toUpperCase() === targetRegNo && ss.skillId === skill.id
        ) || null;
      return { evidence: existing, studentSkill, deduplicated: true };
    }

    const now = new Date().toISOString();
    // Students CANNOT auto-accept their own evidence; only staff assessors can auto-accept when creating staff-recorded evidence
    const initialStatus: SkillEvidenceStatus =
      !isStudentActor && input.autoAccept ? 'ACCEPTED' : 'SUBMITTED';

    const evidence: SkillEvidenceRecord = {
      id: `skev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      studentRegNo: targetRegNo,
      skillId: skill.id,
      evidenceType: input.evidenceType,
      sourceType,
      sourceId,
      title,
      description: (input.description || '').trim(),
      score,
      maxScore,
      weight,
      status: initialStatus,
      documentId: input.documentId || null,
      submittedById: actor.id,
      submittedAt: now,
      assessorId: initialStatus === 'ACCEPTED' ? actor.id : null,
      assessorName: initialStatus === 'ACCEPTED' ? actor.fullName : null,
      reviewedAt: initialStatus === 'ACCEPTED' ? now : null,
      reviewNote: initialStatus === 'ACCEPTED' ? 'Recorded and verified by assessor.' : null,
      updatedAt: now,
    };

    cs.skillEvidence!.unshift(evidence);
    appendEvidenceAudit(
      db,
      evidence.id,
      actor,
      initialStatus === 'ACCEPTED' ? 'ACCEPTED' : 'SUBMITTED',
      null,
      initialStatus,
      title
    );

    const studentSkill = recomputeStudentSkillInMemory(db, targetRegNo, skill.id);
    saveDb(db);

    return { evidence, studentSkill, deduplicated: false };
  },

  reviewSkillEvidence(
    actor: SkillsActor,
    evidenceId: string,
    input: { decision: 'ACCEPTED' | 'REJECTED' | 'UNDER_REVIEW'; reviewNote?: string }
  ): { evidence: SkillEvidenceRecord; studentSkill: StudentSkillRecord } {
    const db = getDb();
    const cs = ensureSkillsState(db);

    const isStudentActor = actor.role === 'STUDENT' || Boolean(actor.registrationNumber);
    if (isStudentActor) {
      throw new SkillsServiceError(403, 'Students cannot review or approve skill evidence.');
    }

    const evidence = cs.skillEvidence!.find((e) => e.id === evidenceId);
    if (!evidence) {
      throw new SkillsServiceError(404, 'Skill evidence record not found.');
    }
    if (evidence.submittedById === actor.id) {
      throw new SkillsServiceError(403, 'Assessors cannot review evidence they submitted themselves.');
    }

    const decision = input.decision;
    if (decision !== 'ACCEPTED' && decision !== 'REJECTED' && decision !== 'UNDER_REVIEW') {
      throw new SkillsServiceError(400, 'Invalid review decision.');
    }
    const reviewNote = (input.reviewNote || '').trim();
    if (decision === 'REJECTED' && reviewNote.length < 5) {
      throw new SkillsServiceError(400, 'A review note of at least 5 characters is required when rejecting evidence.');
    }

    const prevStatus = evidence.status;
    const now = new Date().toISOString();
    evidence.status = decision;
    evidence.assessorId = actor.id;
    evidence.assessorName = actor.fullName;
    evidence.reviewedAt = now;
    evidence.reviewNote = reviewNote || evidence.reviewNote;
    evidence.updatedAt = now;

    appendEvidenceAudit(
      db,
      evidence.id,
      actor,
      decision === 'ACCEPTED' ? 'ACCEPTED' : decision === 'REJECTED' ? 'REJECTED' : 'REVIEWED',
      prevStatus,
      decision,
      reviewNote || `Marked ${decision}`
    );

    const studentSkill = recomputeStudentSkillInMemory(db, evidence.studentRegNo, evidence.skillId);
    saveDb(db);

    return { evidence, studentSkill };
  },

  listPendingEvidence(filters?: { status?: string; studentRegNo?: string }) {
    const db = getDb();
    const cs = ensureSkillsState(db);
    const skillMap = new Map((cs.skills || []).map((s) => [s.id, s]));
    const catMap = new Map((cs.skillCategories || []).map((c) => [c.id, c]));

    return (cs.skillEvidence || [])
      .filter((ev) => {
        if (filters?.status && filters.status !== 'ALL' && ev.status !== filters.status) return false;
        if (
          filters?.studentRegNo &&
          ev.studentRegNo.toUpperCase() !== filters.studentRegNo.trim().toUpperCase()
        ) {
          return false;
        }
        return true;
      })
      .map((ev) => {
        const skill = skillMap.get(ev.skillId);
        const category = skill ? catMap.get(skill.categoryId) : undefined;
        return {
          ...ev,
          studentName: resolveStudentName(db, ev.studentRegNo),
          skillCode: skill?.code || ev.skillId,
          skillName: skill?.name || 'Skill',
          categoryName: category?.name || 'General',
        };
      });
  },

  getStudentSkillsPassport(actor: SkillsActor, requestedStudentId: string) {
    const db = getDb();
    const cs = ensureSkillsState(db);
    const targetRegNo = requestedStudentId.trim().toUpperCase();

    const isStudentActor = actor.role === 'STUDENT' || Boolean(actor.registrationNumber);
    if (isStudentActor && actor.registrationNumber!.trim().toUpperCase() !== targetRegNo) {
      throw new SkillsServiceError(403, 'You can only view your own Skills Passport.');
    }

    const categories = [...(cs.skillCategories || [])]
      .filter((c) => c.isActive)
      .sort((a, b) => a.sortOrder - b.sortOrder);
    const skills = (cs.skills || []).filter((s) => s.isActive);
    const evidenceList = (cs.skillEvidence || []).filter(
      (ev) => ev.studentRegNo.toUpperCase() === targetRegNo
    );

    const skillStates = skills.map((skill) => {
      const existing = cs.studentSkills!.find(
        (ss) => ss.studentRegNo.toUpperCase() === targetRegNo && ss.skillId === skill.id
      );
      const category = categories.find((c) => c.id === skill.categoryId);
      const skillEvidences = evidenceList.filter((ev) => ev.skillId === skill.id);
      const acceptedCount = skillEvidences.filter((ev) => ev.status === 'ACCEPTED').length;
      return {
        skillId: skill.id,
        skillCode: skill.code,
        skillName: skill.name,
        description: skill.description,
        moduleCode: skill.moduleCode,
        categoryId: skill.categoryId,
        categoryName: category?.name || 'General',
        targetLevel: skill.targetLevel,
        masteryScore: existing?.masteryScore ?? 0,
        level: existing?.level ?? ('NOT_ASSESSED' as SkillLevel),
        acceptedEvidenceCount: existing?.acceptedEvidenceCount ?? acceptedCount,
        pendingEvidenceCount: skillEvidences.filter(
          (ev) => ev.status === 'SUBMITTED' || ev.status === 'UNDER_REVIEW'
        ).length,
        lastAssessedAt: existing?.lastAssessedAt ?? null,
      };
    });

    const assessedSkills = skillStates.filter((s) => s.level !== 'NOT_ASSESSED');
    const overallMasteryScore =
      assessedSkills.length > 0
        ? Math.round(
            (assessedSkills.reduce((acc, s) => acc + s.masteryScore, 0) / assessedSkills.length) *
              100
          ) / 100
        : 0;

    return {
      studentRegNo: targetRegNo,
      studentName: resolveStudentName(db, targetRegNo),
      summary: {
        totalSkills: skillStates.length,
        assessedSkillsCount: assessedSkills.length,
        competentOrAboveCount: skillStates.filter((s) =>
          ['COMPETENT', 'PROFICIENT', 'EXPERT'].includes(s.level)
        ).length,
        overallMasteryScore,
        acceptedEvidenceCount: evidenceList.filter((e) => e.status === 'ACCEPTED').length,
        pendingEvidenceCount: evidenceList.filter(
          (e) => e.status === 'SUBMITTED' || e.status === 'UNDER_REVIEW'
        ).length,
      },
      categories,
      skills: skillStates,
      evidence: evidenceList.map((ev) => {
        const sk = cs.skills!.find((s) => s.id === ev.skillId);
        return {
          ...ev,
          skillCode: sk?.code || ev.skillId,
          skillName: sk?.name || 'Skill',
        };
      }),
      auditLogs: (cs.skillEvidenceAuditLogs || []).filter((log) =>
        evidenceList.some((ev) => ev.id === log.evidenceId)
      ),
    };
  },
};
