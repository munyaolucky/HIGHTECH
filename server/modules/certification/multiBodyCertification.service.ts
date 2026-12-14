import crypto from 'node:crypto';
import { getDb, saveDb } from '../../data/store.ts';
import { isCleanNoDemoRuntime } from '../../lib/productionDataPolicy.ts';
import { CertificationHttpError, type CertificationActor } from './certification.service.ts';
import { createMultiBodyCertificationSeed } from './multiBodyCertification.seed.ts';
import type {
  AwardingBodyCategory,
  AwardingBodyRecord,
  AwardingBodyStatus,
  CertificationAuditLog,
  CertificationBodyCode,
  CertificationModuleState,
  DigitalCertificateRecord,
  LearningBadge,
  LearningEnrollmentRecord,
  LearningExerciseAttemptRecord,
  LearningExerciseRecord,
  LearningExerciseType,
  LearningLessonProgressRecord,
  LearningLessonRecord,
  LearningModuleRecord,
  LearningPathwayRecord,
  LearningXpTransactionRecord,
  LessonType,
  MultiBodyEligibilityEvaluation,
  QualificationDefinitionRecord,
  QualificationEligibilityAuditRecord,
  QualificationRequirementRecord,
  QualificationStatus,
  RequirementEvaluationStatus,
  RequirementType,
  StudentQualificationEvidenceRecord,
  StudentQualificationRecord,
  StudentQualificationRequirementEvaluation,
} from './certification.types.ts';

function nowIso(): string {
  return new Date().toISOString();
}

function todayDateIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function nextId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
}

function ensureCollections(state: CertificationModuleState): CertificationModuleState {
  const seed = createMultiBodyCertificationSeed();
  if (!Array.isArray(state.awardingBodies) || state.awardingBodies.length === 0) {
    state.awardingBodies = seed.awardingBodies;
  }
  if (!Array.isArray(state.qualifications) || state.qualifications.length === 0) {
    state.qualifications = seed.qualifications;
  }
  if (!Array.isArray(state.qualificationRequirements) || state.qualificationRequirements.length === 0) {
    state.qualificationRequirements = seed.qualificationRequirements;
  }
  const cleanRuntime = isCleanNoDemoRuntime();
  if (!Array.isArray(state.studentQualifications)) {
    state.studentQualifications = cleanRuntime ? [] : seed.studentQualifications;
  }
  if (!Array.isArray(state.studentQualificationEvidence)) {
    state.studentQualificationEvidence = cleanRuntime ? [] : seed.studentQualificationEvidence;
  }
  if (!Array.isArray(state.qualificationEligibilityAudits)) {
    state.qualificationEligibilityAudits = cleanRuntime ? [] : seed.qualificationEligibilityAudits;
  }
  if (!Array.isArray(state.learningPathways) || state.learningPathways.length === 0) {
    state.learningPathways = seed.learningPathways;
  }
  if (!Array.isArray(state.learningModules) || state.learningModules.length === 0) {
    state.learningModules = seed.learningModules;
  }
  if (!Array.isArray(state.learningLessons) || state.learningLessons.length === 0) {
    state.learningLessons = seed.learningLessons;
  }
  if (!Array.isArray(state.learningExercises) || state.learningExercises.length === 0) {
    state.learningExercises = seed.learningExercises;
  }
  if (!Array.isArray(state.learningEnrollments)) {
    state.learningEnrollments = cleanRuntime ? [] : seed.learningEnrollments;
  }
  if (!Array.isArray(state.learningLessonProgress)) {
    state.learningLessonProgress = cleanRuntime ? [] : seed.learningLessonProgress;
  }
  if (!Array.isArray(state.learningExerciseAttempts)) {
    state.learningExerciseAttempts = cleanRuntime ? [] : seed.learningExerciseAttempts;
  }
  if (!Array.isArray(state.learningXpTransactions)) {
    state.learningXpTransactions = cleanRuntime ? [] : seed.learningXpTransactions;
  }
  return state;
}

function getState(): CertificationModuleState {
  return ensureCollections(getDb().certificationState);
}

function commit(
  domain: CertificationAuditLog['domain'],
  actor: CertificationActor,
  action: string,
  detail: string
): void {
  const db = getDb();
  db.certificationState.auditLogs.unshift({
    id: nextId('caud'),
    domain,
    actorId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action,
    detail,
    createdAt: nowIso(),
  });
  if (db.certificationState.auditLogs.length > 300) {
    db.certificationState.auditLogs = db.certificationState.auditLogs.slice(0, 300);
  }
  saveDb(db);
}

function validatePlatformEvidenceUrl(fileUrl: unknown): string | undefined {
  if (fileUrl === undefined || fileUrl === null || fileUrl === '') return undefined;
  const trimmed = String(fileUrl).trim();
  if (!trimmed) return undefined;
  if (
    !trimmed.startsWith('/api/documents/') &&
    !trimmed.startsWith('/platform/evidence/') &&
    !trimmed.startsWith('/uploads/evidence/')
  ) {
    throw new CertificationHttpError(
      400,
      'Evidence file references must use a protected platform document path (/api/documents/... or /platform/evidence/...).'
    );
  }
  return trimmed;
}

function stripExerciseAnswerKey(ex: LearningExerciseRecord) {
  return {
    id: ex.id,
    lessonId: ex.lessonId,
    exerciseType: ex.exerciseType,
    prompt: ex.prompt,
    options: ex.options,
    xpValue: ex.xpValue,
    sequence: ex.sequence,
  };
}

function mapBodyCodeToCertBodyCode(bodyCode: string): CertificationBodyCode {
  const upper = bodyCode.toUpperCase();
  if (upper === 'ICDL') return 'ICDL';
  if (upper === 'KASNEB') return 'KASNEB';
  if (upper === 'TVET' || upper === 'TVET_CDACC' || upper === 'CDACC') return 'TVET_CDACC';
  if (upper === 'NITA') return 'NITA';
  if (upper === 'KNEC') return 'KNEC';
  return 'HI_TECH_INTERNAL';
}

function awardXpIdempotent(
  state: CertificationModuleState,
  enrollment: LearningEnrollmentRecord,
  opts: {
    sourceType: LearningXpTransactionRecord['sourceType'];
    sourceId: string;
    idempotencyKey: string;
    xpDelta: number;
    description: string;
  }
): { awarded: number; deduplicated: boolean; transaction: LearningXpTransactionRecord } {
  const existing = state.learningXpTransactions.find(
    (tx) => tx.idempotencyKey === opts.idempotencyKey
  );
  if (existing) {
    return { awarded: 0, deduplicated: true, transaction: existing };
  }

  const delta = Math.max(0, Math.round(opts.xpDelta));
  enrollment.totalXp += delta;
  enrollment.currentLevel = Math.floor(enrollment.totalXp / 100) + 1;

  // Update daily streak safely
  const today = todayDateIso();
  if (enrollment.lastActivityDate !== today) {
    if (enrollment.lastActivityDate) {
      const prevTime = new Date(`${enrollment.lastActivityDate}T00:00:00Z`).getTime();
      const todayTime = new Date(`${today}T00:00:00Z`).getTime();
      const diffDays = Math.round((todayTime - prevTime) / (1000 * 60 * 60 * 24));
      enrollment.currentStreakDays = diffDays === 1 ? enrollment.currentStreakDays + 1 : 1;
    } else {
      enrollment.currentStreakDays = 1;
    }
    if (enrollment.currentStreakDays > enrollment.longestStreakDays) {
      enrollment.longestStreakDays = enrollment.currentStreakDays;
    }
    enrollment.lastActivityDate = today;
  }

  // Evaluate automatic motivational badges
  const hasBadge = (code: string) => enrollment.badges.some((b) => b.code === code);
  const addBadge = (badge: LearningBadge) => {
    if (!hasBadge(badge.code)) enrollment.badges.push(badge);
  };
  const ts = nowIso();
  if (enrollment.completedLessonsCount >= 1) {
    addBadge({
      code: 'FIRST_LESSON',
      title: 'First Milestone Completed',
      description: 'Completed your first interactive digital mastery lesson.',
      earnedAt: ts,
    });
  }
  if (enrollment.currentStreakDays >= 3) {
    addBadge({
      code: 'STREAK_3',
      title: '3-Day Learning Streak',
      description: 'Practiced consistently across 3 consecutive days.',
      earnedAt: ts,
    });
  }
  if (enrollment.totalXp >= 100) {
    addBadge({
      code: 'XP_100',
      title: 'Level 2 Learner (100 XP)',
      description: 'Earned 100 cumulative learning XP.',
      earnedAt: ts,
    });
  }
  if (enrollment.totalXp >= 250) {
    addBadge({
      code: 'XP_250',
      title: 'Dedicated Scholar (250 XP)',
      description: 'Earned 250 cumulative learning XP.',
      earnedAt: ts,
    });
  }

  enrollment.updatedAt = ts;

  const tx: LearningXpTransactionRecord = {
    id: nextId('lxp'),
    enrollmentId: enrollment.id,
    studentRegNo: enrollment.studentRegNo,
    pathwayId: enrollment.pathwayId,
    sourceType: opts.sourceType,
    sourceId: opts.sourceId,
    idempotencyKey: opts.idempotencyKey,
    xpDelta: delta,
    balanceAfter: enrollment.totalXp,
    description: opts.description,
    createdAt: ts,
  };
  state.learningXpTransactions.unshift(tx);
  return { awarded: delta, deduplicated: false, transaction: tx };
}

function gradeExerciseServerSide(
  exercise: LearningExerciseRecord,
  submittedAnswer: unknown
): { isCorrect: boolean; scorePct: number; feedback: string } {
  const type = exercise.exerciseType;
  const key = exercise.answerKey;

  if (type === 'MULTIPLE_CHOICE' || type === 'TRUE_FALSE') {
    const expected = String(key ?? '').trim().toLowerCase();
    const actual = String(submittedAnswer ?? '').trim().toLowerCase();
    const ok = Boolean(expected) && actual === expected;
    return {
      isCorrect: ok,
      scorePct: ok ? 100 : 0,
      feedback: ok
        ? `Correct! ${exercise.explanation}`
        : `Not quite. Review the concept note and try again.`,
    };
  }

  if (type === 'FILL_BLANK' || type === 'SHORT_ANSWER') {
    const accepted = Array.isArray(key) ? key.map((v) => String(v).trim().toLowerCase()) : [String(key ?? '').trim().toLowerCase()];
    const actual = String(submittedAnswer ?? '').trim().toLowerCase();
    const ok = Boolean(actual) && accepted.some((ans) => actual === ans || (type === 'SHORT_ANSWER' && actual.includes(ans)));
    return {
      isCorrect: ok,
      scorePct: ok ? 100 : 0,
      feedback: ok ? `Correct! ${exercise.explanation}` : 'Answer does not match expected response.',
    };
  }

  if (type === 'MULTIPLE_SELECT') {
    const expectedSet = new Set(
      (Array.isArray(key) ? key : [key]).map((v) => String(v).trim().toLowerCase())
    );
    const actualArr = Array.isArray(submittedAnswer)
      ? submittedAnswer.map((v) => String(v).trim().toLowerCase())
      : [];
    const actualSet = new Set(actualArr);
    const ok =
      expectedSet.size > 0 &&
      actualSet.size === expectedSet.size &&
      [...expectedSet].every((item) => actualSet.has(item));
    return {
      isCorrect: ok,
      scorePct: ok ? 100 : 0,
      feedback: ok
        ? `All required selections matched! ${exercise.explanation}`
        : 'Review all choices carefully — ensure every correct option is selected and no distractors are included.',
    };
  }

  if (type === 'ORDERING') {
    const expectedArr = (Array.isArray(key) ? key : []).map((v) => String(v).trim().toLowerCase());
    const actualArr = (Array.isArray(submittedAnswer) ? submittedAnswer : []).map((v) =>
      String(v).trim().toLowerCase()
    );
    const ok =
      expectedArr.length > 0 &&
      actualArr.length === expectedArr.length &&
      expectedArr.every((val, idx) => actualArr[idx] === val);
    return {
      isCorrect: ok,
      scorePct: ok ? 100 : 0,
      feedback: ok
        ? `Exact operational sequence! ${exercise.explanation}`
        : 'Sequence order is incorrect. Re-check step dependencies.',
    };
  }

  if (type === 'MATCHING') {
    const expectedMap =
      key && typeof key === 'object' && !Array.isArray(key)
        ? (key as Record<string, string>)
        : {};
    const actualMap =
      submittedAnswer && typeof submittedAnswer === 'object' && !Array.isArray(submittedAnswer)
        ? (submittedAnswer as Record<string, string>)
        : {};
    const keys = Object.keys(expectedMap);
    const ok =
      keys.length > 0 &&
      keys.every(
        (k) =>
          String(actualMap[k] ?? '').trim().toLowerCase() ===
          String(expectedMap[k] ?? '').trim().toLowerCase()
      );
    return {
      isCorrect: ok,
      scorePct: ok ? 100 : 0,
      feedback: ok ? `All pairs matched! ${exercise.explanation}` : 'One or more matched pairs are incorrect.',
    };
  }

  // PRACTICAL_TASK
  const nonEmpty = String(submittedAnswer ?? '').trim().length >= 8;
  return {
    isCorrect: nonEmpty,
    scorePct: nonEmpty ? 100 : 0,
    feedback: nonEmpty
      ? `Practice submission recorded. ${exercise.explanation}`
      : 'Provide a practical response before submitting.',
  };
}

export const multiBodyCertificationService = {
  // ============================================================================
  // 1. AWARDING BODIES MANAGEMENT
  // ============================================================================
  listAwardingBodies(filters: { category?: string; status?: string; search?: string } = {}) {
    const state = getState();
    const q = (filters.search || '').trim().toLowerCase();
    return state.awardingBodies.filter((b) => {
      if (filters.category && b.category !== filters.category) return false;
      if (filters.status && b.status !== filters.status) return false;
      if (
        q &&
        !b.name.toLowerCase().includes(q) &&
        !b.code.toLowerCase().includes(q) &&
        !b.shortName.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  },

  getAwardingBody(id: string) {
    const state = getState();
    const body = state.awardingBodies.find((b) => b.id === id);
    if (!body) throw new CertificationHttpError(404, 'Awarding body not found.');
    const qualifications = state.qualifications.filter((q) => q.awardingBodyId === body.id);
    const pathways = state.learningPathways.filter((p) => p.awardingBodyId === body.id);
    return { ...body, qualifications, pathways };
  },

  createAwardingBody(
    input: {
      code: string;
      name: string;
      shortName?: string;
      category?: AwardingBodyCategory;
      country?: string;
      website?: string;
      accreditationRef?: string;
      description?: string;
      isInternal?: boolean;
      verificationUrlTemplate?: string;
      metadata?: Record<string, unknown>;
    },
    actor: CertificationActor
  ): AwardingBodyRecord {
    const state = getState();
    const code = String(input.code || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '_');
    const name = String(input.name || '').trim();
    if (!code || !name) {
      throw new CertificationHttpError(400, 'Awarding body code and name are required.');
    }
    if (state.awardingBodies.some((b) => b.code.toUpperCase() === code)) {
      throw new CertificationHttpError(409, `Awarding body code ${code} already exists.`);
    }

    const now = nowIso();
    const record: AwardingBodyRecord = {
      id: nextId('ab'),
      code,
      name,
      shortName: String(input.shortName || name).trim(),
      category: input.category || (input.isInternal ? 'INTERNAL' : 'OTHER'),
      country: String(input.country || 'Kenya').trim(),
      website: String(input.website || '').trim(),
      accreditationRef: String(input.accreditationRef || '').trim(),
      description: String(input.description || `${name} certification framework`).trim(),
      isInternal: Boolean(input.isInternal),
      status: 'ACTIVE',
      verificationUrlTemplate: String(
        input.verificationUrlTemplate || 'https://portal.hitech.ac.ke/verify/{serialNumber}'
      ).trim(),
      metadata: input.metadata ?? {},
      createdAt: now,
      updatedAt: now,
    };

    state.awardingBodies.unshift(record);
    commit('AWARDING_BODIES', actor, 'AWARDING_BODY_CREATED', `Created awarding body ${record.code} (${record.name})`);
    return record;
  },

  updateAwardingBody(
    id: string,
    updates: Partial<Omit<AwardingBodyRecord, 'id' | 'createdAt'>>,
    actor: CertificationActor
  ): AwardingBodyRecord {
    const state = getState();
    const body = state.awardingBodies.find((b) => b.id === id);
    if (!body) throw new CertificationHttpError(404, 'Awarding body not found.');

    if (updates.name !== undefined) body.name = String(updates.name).trim();
    if (updates.shortName !== undefined) body.shortName = String(updates.shortName).trim();
    if (updates.category !== undefined) body.category = updates.category;
    if (updates.country !== undefined) body.country = String(updates.country).trim();
    if (updates.website !== undefined) body.website = String(updates.website).trim();
    if (updates.accreditationRef !== undefined) body.accreditationRef = String(updates.accreditationRef).trim();
    if (updates.description !== undefined) body.description = String(updates.description).trim();
    if (updates.verificationUrlTemplate !== undefined) {
      body.verificationUrlTemplate = String(updates.verificationUrlTemplate).trim();
    }
    if (updates.metadata !== undefined) body.metadata = updates.metadata;
    if (updates.status !== undefined) body.status = updates.status;
    body.updatedAt = nowIso();

    commit('AWARDING_BODIES', actor, 'AWARDING_BODY_UPDATED', `Updated awarding body ${body.code}`);
    return body;
  },

  setAwardingBodyStatus(
    id: string,
    status: AwardingBodyStatus,
    actor: CertificationActor
  ): AwardingBodyRecord {
    const state = getState();
    const body = state.awardingBodies.find((b) => b.id === id);
    if (!body) throw new CertificationHttpError(404, 'Awarding body not found.');
    body.status = status;
    body.updatedAt = nowIso();
    commit('AWARDING_BODIES', actor, 'AWARDING_BODY_STATUS_CHANGED', `${body.code} status -> ${status}`);
    return body;
  },

  deleteAwardingBody(id: string, actor: CertificationActor) {
    const state = getState();
    const idx = state.awardingBodies.findIndex((b) => b.id === id);
    if (idx === -1) throw new CertificationHttpError(404, 'Awarding body not found.');
    const body = state.awardingBodies[idx];

    const hasQualification = state.qualifications.some((q) => q.awardingBodyId === id);
    const hasPathway = state.learningPathways.some((p) => p.awardingBodyId === id);
    if (hasQualification || hasPathway) {
      throw new CertificationHttpError(
        409,
        `Cannot delete awarding body ${body.code} because active qualifications or learning pathways reference it. Archive it instead.`
      );
    }
    state.awardingBodies.splice(idx, 1);
    commit('AWARDING_BODIES', actor, 'AWARDING_BODY_DELETED', `Deleted awarding body ${body.code}`);
    return { deleted: true, id };
  },

  // ============================================================================
  // 2. QUALIFICATIONS & REQUIREMENT CATALOGUE
  // ============================================================================
  listQualifications(filters: { awardingBodyId?: string; status?: string; search?: string } = {}) {
    const state = getState();
    const q = (filters.search || '').trim().toLowerCase();
    return state.qualifications
      .filter((qual) => {
        if (filters.awardingBodyId && qual.awardingBodyId !== filters.awardingBodyId) return false;
        if (filters.status && qual.status !== filters.status) return false;
        if (
          q &&
          !qual.title.toLowerCase().includes(q) &&
          !qual.code.toLowerCase().includes(q) &&
          !qual.category.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .map((qual) => ({
        ...qual,
        awardingBody: state.awardingBodies.find((b) => b.id === qual.awardingBodyId) || null,
        requirements: state.qualificationRequirements
          .filter((r) => r.qualificationId === qual.id)
          .sort((a, b) => a.sequence - b.sequence),
      }));
  },

  getQualificationDetail(id: string) {
    const state = getState();
    const qual = state.qualifications.find((q) => q.id === id);
    if (!qual) throw new CertificationHttpError(404, 'Qualification not found.');
    const awardingBody = state.awardingBodies.find((b) => b.id === qual.awardingBodyId) || null;
    const requirements = state.qualificationRequirements
      .filter((r) => r.qualificationId === qual.id)
      .sort((a, b) => a.sequence - b.sequence);
    const linkedPathways = state.learningPathways.filter((p) => p.qualificationId === qual.id);
    return { ...qual, awardingBody, requirements, linkedPathways };
  },

  createQualification(
    input: {
      awardingBodyId: string;
      code: string;
      title: string;
      level?: string;
      category?: string;
      programId?: string | null;
      totalCredits?: number;
      minimumPassMark?: number;
      validityMonths?: number | null;
      description?: string;
      certificateTitle?: string;
      requiresHumanApproval?: boolean;
      status?: QualificationStatus;
    },
    actor: CertificationActor
  ): QualificationDefinitionRecord {
    const state = getState();
    const body = state.awardingBodies.find((b) => b.id === input.awardingBodyId);
    if (!body) throw new CertificationHttpError(404, 'Awarding body not found.');
    if (body.status !== 'ACTIVE') {
      throw new CertificationHttpError(400, `Awarding body ${body.code} is ${body.status}; activate it first.`);
    }
    const code = String(input.code || '').trim().toUpperCase();
    const title = String(input.title || '').trim();
    if (!code || !title) {
      throw new CertificationHttpError(400, 'Qualification code and title are required.');
    }
    if (state.qualifications.some((q) => q.code.toUpperCase() === code)) {
      throw new CertificationHttpError(409, `Qualification code ${code} already exists.`);
    }

    const passMark = Math.min(100, Math.max(1, Number(input.minimumPassMark ?? 60)));
    const now = nowIso();
    const qual: QualificationDefinitionRecord = {
      id: nextId('qual'),
      awardingBodyId: body.id,
      code,
      title,
      level: String(input.level || 'Certificate').trim(),
      category: String(input.category || 'Applied Technology').trim(),
      version: 1,
      programId: input.programId || null,
      totalCredits: Math.max(0, Number(input.totalCredits ?? 0)),
      minimumPassMark: passMark,
      validityMonths: input.validityMonths ?? null,
      description: String(input.description || title).trim(),
      status: input.status || 'DRAFT',
      certificateTitle: String(input.certificateTitle || title).trim(),
      requiresHumanApproval: input.requiresHumanApproval ?? true,
      createdAt: now,
      updatedAt: now,
    };

    state.qualifications.unshift(qual);
    commit('QUALIFICATIONS', actor, 'QUALIFICATION_CREATED', `Created qualification ${qual.code} under ${body.code}`);
    return qual;
  },

  updateQualification(
    id: string,
    updates: Partial<Omit<QualificationDefinitionRecord, 'id' | 'createdAt'>>,
    actor: CertificationActor
  ): QualificationDefinitionRecord {
    const state = getState();
    const qual = state.qualifications.find((q) => q.id === id);
    if (!qual) throw new CertificationHttpError(404, 'Qualification not found.');

    if (updates.title !== undefined) qual.title = String(updates.title).trim();
    if (updates.level !== undefined) qual.level = String(updates.level).trim();
    if (updates.category !== undefined) qual.category = String(updates.category).trim();
    if (updates.programId !== undefined) qual.programId = updates.programId;
    if (updates.totalCredits !== undefined) qual.totalCredits = Math.max(0, Number(updates.totalCredits));
    if (updates.minimumPassMark !== undefined) {
      qual.minimumPassMark = Math.min(100, Math.max(1, Number(updates.minimumPassMark)));
    }
    if (updates.validityMonths !== undefined) qual.validityMonths = updates.validityMonths;
    if (updates.description !== undefined) qual.description = String(updates.description).trim();
    if (updates.certificateTitle !== undefined) qual.certificateTitle = String(updates.certificateTitle).trim();
    if (updates.requiresHumanApproval !== undefined) {
      qual.requiresHumanApproval = Boolean(updates.requiresHumanApproval);
    }
    if (updates.status !== undefined) qual.status = updates.status;
    qual.updatedAt = nowIso();

    commit('QUALIFICATIONS', actor, 'QUALIFICATION_UPDATED', `Updated qualification ${qual.code}`);
    return qual;
  },

  publishQualification(id: string, actor: CertificationActor): QualificationDefinitionRecord {
    const state = getState();
    const qual = state.qualifications.find((q) => q.id === id);
    if (!qual) throw new CertificationHttpError(404, 'Qualification not found.');
    const reqs = state.qualificationRequirements.filter((r) => r.qualificationId === id);
    if (reqs.length === 0) {
      throw new CertificationHttpError(
        400,
        'Add at least one qualification requirement before publishing this qualification.'
      );
    }
    qual.status = 'ACTIVE';
    qual.updatedAt = nowIso();
    commit('QUALIFICATIONS', actor, 'QUALIFICATION_PUBLISHED', `Published qualification ${qual.code}`);
    return qual;
  },

  addQualificationRequirement(
    qualificationId: string,
    input: {
      code?: string;
      title: string;
      description?: string;
      requirementType: RequirementType;
      isMandatory?: boolean;
      weight?: number;
      minimumScore?: number | null;
      requiredValue?: string | null;
      credits?: number;
      sequence?: number;
      configuration?: Record<string, unknown>;
    },
    actor: CertificationActor
  ): QualificationRequirementRecord {
    const state = getState();
    const qual = state.qualifications.find((q) => q.id === qualificationId);
    if (!qual) throw new CertificationHttpError(404, 'Qualification not found.');
    const title = String(input.title || '').trim();
    if (!title) throw new CertificationHttpError(400, 'Requirement title is required.');

    if (input.configuration !== undefined && (typeof input.configuration !== 'object' || Array.isArray(input.configuration))) {
      throw new CertificationHttpError(400, 'Requirement configuration must be a valid JSON object.');
    }

    const existingReqs = state.qualificationRequirements.filter((r) => r.qualificationId === qualificationId);
    const seq = Number(input.sequence ?? existingReqs.length + 1);
    const now = nowIso();
    const req: QualificationRequirementRecord = {
      id: nextId('qreq'),
      qualificationId,
      code: String(input.code || `REQ-${existingReqs.length + 1}`).trim().toUpperCase(),
      title,
      description: String(input.description || title).trim(),
      requirementType: input.requirementType || 'COURSE_UNIT',
      isMandatory: input.isMandatory ?? true,
      weight: Math.max(1, Number(input.weight ?? 1)),
      minimumScore: input.minimumScore !== undefined && input.minimumScore !== null ? Number(input.minimumScore) : null,
      requiredValue: input.requiredValue !== undefined ? input.requiredValue : null,
      credits: Math.max(0, Number(input.credits ?? 0)),
      sequence: seq,
      configuration: input.configuration ?? {},
      createdAt: now,
      updatedAt: now,
    };

    state.qualificationRequirements.push(req);
    commit('QUALIFICATIONS', actor, 'REQUIREMENT_ADDED', `Added requirement ${req.code} to ${qual.code}`);
    return req;
  },

  updateQualificationRequirement(
    qualificationId: string,
    reqId: string,
    updates: Partial<Omit<QualificationRequirementRecord, 'id' | 'qualificationId' | 'createdAt'>>,
    actor: CertificationActor
  ): QualificationRequirementRecord {
    const state = getState();
    const req = state.qualificationRequirements.find(
      (r) => r.id === reqId && r.qualificationId === qualificationId
    );
    if (!req) throw new CertificationHttpError(404, 'Qualification requirement not found.');

    if (updates.title !== undefined) req.title = String(updates.title).trim();
    if (updates.description !== undefined) req.description = String(updates.description).trim();
    if (updates.requirementType !== undefined) req.requirementType = updates.requirementType;
    if (updates.isMandatory !== undefined) req.isMandatory = Boolean(updates.isMandatory);
    if (updates.weight !== undefined) req.weight = Math.max(1, Number(updates.weight));
    if (updates.minimumScore !== undefined) req.minimumScore = updates.minimumScore;
    if (updates.requiredValue !== undefined) req.requiredValue = updates.requiredValue;
    if (updates.credits !== undefined) req.credits = Math.max(0, Number(updates.credits));
    if (updates.sequence !== undefined) req.sequence = Number(updates.sequence);
    if (updates.configuration !== undefined) {
      if (typeof updates.configuration !== 'object' || Array.isArray(updates.configuration)) {
        throw new CertificationHttpError(400, 'Requirement configuration must be a valid JSON object.');
      }
      req.configuration = updates.configuration;
    }
    req.updatedAt = nowIso();

    commit('QUALIFICATIONS', actor, 'REQUIREMENT_UPDATED', `Updated requirement ${req.code}`);
    return req;
  },

  deleteQualificationRequirement(qualificationId: string, reqId: string, actor: CertificationActor) {
    const state = getState();
    const idx = state.qualificationRequirements.findIndex(
      (r) => r.id === reqId && r.qualificationId === qualificationId
    );
    if (idx === -1) throw new CertificationHttpError(404, 'Qualification requirement not found.');
    const req = state.qualificationRequirements[idx];
    const inUse = state.studentQualificationEvidence.some((ev) => ev.requirementId === reqId);
    if (inUse) {
      throw new CertificationHttpError(
        409,
        `Cannot delete requirement ${req.code} because student evidence records already reference it.`
      );
    }
    state.qualificationRequirements.splice(idx, 1);
    commit('QUALIFICATIONS', actor, 'REQUIREMENT_DELETED', `Deleted requirement ${req.code}`);
    return { deleted: true, id: reqId };
  },

  // ============================================================================
  // 3. STUDENT QUALIFICATIONS, EVIDENCE, REVIEW & MULTI-BODY ELIGIBILITY ENGINE
  // ============================================================================
  enrollStudentQualification(
    input: { studentRegNo: string; studentName?: string; qualificationId: string; targetCompletionDate?: string },
    actor: CertificationActor
  ): StudentQualificationRecord {
    const state = getState();
    const db = getDb();
    const regNo = String(input.studentRegNo || '').trim().toUpperCase();
    const qual = state.qualifications.find((q) => q.id === input.qualificationId);
    if (!regNo || !qual) {
      throw new CertificationHttpError(400, 'Valid studentRegNo and qualificationId are required.');
    }
    if (qual.status !== 'ACTIVE') {
      throw new CertificationHttpError(400, `Qualification ${qual.code} is ${qual.status} and cannot accept new enrollments.`);
    }
    const existing = state.studentQualifications.find(
      (sq) => sq.studentRegNo.toUpperCase() === regNo && sq.qualificationId === qual.id && sq.status !== 'WITHDRAWN'
    );
    if (existing) return existing;

    const regMatch = db.registrations.find((r) => (r.registrationNumber || '').toUpperCase() === regNo);
    const studentName = String(input.studentName || regMatch?.fullName || regNo).trim();
    const now = nowIso();
    const record: StudentQualificationRecord = {
      id: nextId('sq'),
      studentRegNo: regNo,
      studentName,
      qualificationId: qual.id,
      status: 'REGISTERED',
      enrolledAt: now,
      targetCompletionDate: input.targetCompletionDate || null,
      createdAt: now,
      updatedAt: now,
    };
    state.studentQualifications.unshift(record);
    commit('QUALIFICATIONS', actor, 'STUDENT_QUALIFICATION_ENROLLED', `Enrolled ${regNo} in ${qual.code}`);
    return record;
  },

  listStudentQualifications(filters: { studentRegNo?: string; qualificationId?: string; status?: string } = {}) {
    const state = getState();
    const targetReg = filters.studentRegNo ? filters.studentRegNo.trim().toUpperCase() : undefined;
    return state.studentQualifications
      .filter((sq) => {
        if (targetReg && sq.studentRegNo.toUpperCase() !== targetReg) return false;
        if (filters.qualificationId && sq.qualificationId !== filters.qualificationId) return false;
        if (filters.status && sq.status !== filters.status) return false;
        return true;
      })
      .map((sq) => {
        const qualification = state.qualifications.find((q) => q.id === sq.qualificationId) || null;
        const awardingBody = qualification
          ? state.awardingBodies.find((b) => b.id === qualification.awardingBodyId) || null
          : null;
        const requirements = state.qualificationRequirements
          .filter((r) => r.qualificationId === sq.qualificationId)
          .sort((a, b) => a.sequence - b.sequence);
        const evidence = state.studentQualificationEvidence.filter(
          (e) => e.studentQualificationId === sq.id
        );
        const certificates = state.certificates.filter(
          (c) =>
            c.studentRegNo.toUpperCase() === sq.studentRegNo.toUpperCase() &&
            ((sq.digitalCertificateId && c.id === sq.digitalCertificateId) ||
              (qualification?.programId && c.programmeId === qualification.programId) ||
              c.qualificationTitle === qualification?.certificateTitle)
        );
        return {
          ...sq,
          qualification,
          awardingBody,
          requirements,
          evidence,
          certificates,
        };
      });
  },

  getStudentQualificationDetail(id: string) {
    const state = getState();
    const sq = state.studentQualifications.find((s) => s.id === id);
    if (!sq) throw new CertificationHttpError(404, 'Student qualification record not found.');
    const qualification = state.qualifications.find((q) => q.id === sq.qualificationId) || null;
    const awardingBody = qualification
      ? state.awardingBodies.find((b) => b.id === qualification.awardingBodyId) || null
      : null;
    const requirements = state.qualificationRequirements
      .filter((r) => r.qualificationId === sq.qualificationId)
      .sort((a, b) => a.sequence - b.sequence);
    const evidence = state.studentQualificationEvidence.filter((e) => e.studentQualificationId === sq.id);
    return { ...sq, qualification, awardingBody, requirements, evidence };
  },

  listEvidenceForStudentQualification(studentQualificationId: string) {
    const state = getState();
    const sq = state.studentQualifications.find((s) => s.id === studentQualificationId);
    if (!sq) throw new CertificationHttpError(404, 'Student qualification record not found.');
    return state.studentQualificationEvidence.filter(
      (ev) => ev.studentQualificationId === studentQualificationId
    );
  },

  submitQualificationEvidence(
    studentQualificationId: string,
    input: {
      requirementId: string;
      textValue?: string;
      numericValue?: number;
      score?: number;
      fileUrl?: string;
      externalExamRef?: string;
    },
    actor: CertificationActor & { isStudentOwnerRegNo?: string }
  ): StudentQualificationEvidenceRecord {
    const state = getState();
    const sq = state.studentQualifications.find((s) => s.id === studentQualificationId);
    if (!sq) throw new CertificationHttpError(404, 'Student qualification record not found.');

    if (
      actor.isStudentOwnerRegNo &&
      sq.studentRegNo.toUpperCase() !== actor.isStudentOwnerRegNo.toUpperCase()
    ) {
      throw new CertificationHttpError(403, 'Students can only submit evidence for their own qualification records.');
    }

    const req = state.qualificationRequirements.find(
      (r) => r.id === input.requirementId && r.qualificationId === sq.qualificationId
    );
    if (!req) {
      throw new CertificationHttpError(404, 'Requirement does not belong to this qualification.');
    }

    const safeFileUrl = validatePlatformEvidenceUrl(input.fileUrl);
    if (
      !input.textValue?.trim() &&
      input.numericValue === undefined &&
      input.score === undefined &&
      !safeFileUrl &&
      !input.externalExamRef?.trim()
    ) {
      throw new CertificationHttpError(400, 'Provide evidence text, score, external exam reference, or platform document link.');
    }

    const now = nowIso();
    let ev = state.studentQualificationEvidence.find(
      (e) => e.studentQualificationId === sq.id && e.requirementId === req.id
    );

    if (!ev) {
      ev = {
        id: nextId('sqe'),
        studentQualificationId: sq.id,
        requirementId: req.id,
        studentRegNo: sq.studentRegNo,
        status: 'SUBMITTED',
        auditTrail: [],
        createdAt: now,
        updatedAt: now,
      };
      state.studentQualificationEvidence.unshift(ev);
    }

    // Security check: student submission NEVER auto-accepts; resets to SUBMITTED
    ev.status = 'SUBMITTED';
    ev.textValue = input.textValue?.trim() || ev.textValue || null;
    ev.numericValue = input.numericValue !== undefined ? Number(input.numericValue) : ev.numericValue ?? null;
    ev.score = input.score !== undefined ? Number(input.score) : ev.score ?? null;
    ev.fileUrl = safeFileUrl ?? ev.fileUrl ?? null;
    ev.externalExamRef = input.externalExamRef?.trim() || ev.externalExamRef || null;
    ev.submittedById = actor.id;
    ev.submittedByName = actor.name;
    ev.submittedAt = now;
    ev.updatedAt = now;
    ev.auditTrail.push({
      action: 'SUBMITTED',
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      note: `Submitted evidence for ${req.code}`,
      timestamp: now,
    });

    if (sq.status === 'REGISTERED') {
      sq.status = 'IN_PROGRESS';
      sq.updatedAt = now;
    }

    commit(
      'QUALIFICATIONS',
      actor,
      'EVIDENCE_SUBMITTED',
      `${sq.studentRegNo} submitted evidence for ${req.code}`
    );
    return ev;
  },

  reviewQualificationEvidence(
    evidenceId: string,
    input: { decision: 'ACCEPTED' | 'REJECTED' | 'UNDER_REVIEW'; score?: number; reviewNotes?: string },
    actor: CertificationActor & { actorRegNo?: string | null }
  ): StudentQualificationEvidenceRecord {
    const state = getState();
    const ev = state.studentQualificationEvidence.find((e) => e.id === evidenceId);
    if (!ev) throw new CertificationHttpError(404, 'Evidence record not found.');

    if (
      (actor.actorRegNo && actor.actorRegNo.toUpperCase() === ev.studentRegNo.toUpperCase()) ||
      (ev.submittedById && ev.submittedById === actor.id && actor.role === 'STUDENT')
    ) {
      throw new CertificationHttpError(403, 'Candidates cannot review or approve their own qualification evidence.');
    }

    const now = nowIso();
    ev.status = input.decision;
    if (input.score !== undefined) ev.score = Number(input.score);
    ev.reviewNotes = input.reviewNotes?.trim() || ev.reviewNotes || null;
    ev.reviewedById = actor.id;
    ev.reviewedByName = actor.name;
    ev.reviewedAt = now;
    ev.updatedAt = now;
    ev.auditTrail.push({
      action: input.decision === 'ACCEPTED' ? 'ACCEPTED' : input.decision === 'REJECTED' ? 'REJECTED' : 'REVIEWED',
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      note: input.reviewNotes?.trim() || `Marked ${input.decision}`,
      timestamp: now,
    });

    commit(
      'QUALIFICATIONS',
      actor,
      'EVIDENCE_REVIEWED',
      `${actor.name} marked evidence ${ev.id} (${ev.studentRegNo}) as ${input.decision}`
    );
    return ev;
  },

  waiveQualificationEvidence(
    evidenceId: string,
    input: { reason: string },
    actor: CertificationActor & { actorRegNo?: string | null }
  ): StudentQualificationEvidenceRecord {
    const state = getState();
    const reason = String(input.reason || '').trim();
    if (reason.length < 5) {
      throw new CertificationHttpError(400, 'An explicit waiver reason (min 5 characters) is required.');
    }
    const ev = state.studentQualificationEvidence.find((e) => e.id === evidenceId);
    if (!ev) throw new CertificationHttpError(404, 'Evidence record not found.');
    if (actor.actorRegNo && actor.actorRegNo.toUpperCase() === ev.studentRegNo.toUpperCase()) {
      throw new CertificationHttpError(403, 'Candidates cannot waive their own requirements.');
    }

    const now = nowIso();
    ev.status = 'WAIVED';
    ev.waiverReason = reason;
    ev.reviewedById = actor.id;
    ev.reviewedByName = actor.name;
    ev.reviewedAt = now;
    ev.updatedAt = now;
    ev.auditTrail.push({
      action: 'WAIVED',
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      note: `Requirement waived: ${reason}`,
      timestamp: now,
    });

    commit(
      'QUALIFICATIONS',
      actor,
      'EVIDENCE_WAIVED',
      `${actor.name} waived evidence ${ev.id} (${ev.studentRegNo}): ${reason}`
    );
    return ev;
  },

  evaluateStudentQualificationEligibility(
    studentQualificationId: string,
    actor: CertificationActor = { id: 'system', name: 'Eligibility Engine', role: 'SYSTEM' }
  ): MultiBodyEligibilityEvaluation {
    const state = getState();
    const sq = state.studentQualifications.find((s) => s.id === studentQualificationId);
    if (!sq) throw new CertificationHttpError(404, 'Student qualification record not found.');
    const qual = state.qualifications.find((q) => q.id === sq.qualificationId);
    if (!qual) throw new CertificationHttpError(404, 'Qualification definition not found.');
    const body = state.awardingBodies.find((b) => b.id === qual.awardingBodyId);
    if (!body) throw new CertificationHttpError(404, 'Awarding body not found.');

    const requirements = state.qualificationRequirements
      .filter((r) => r.qualificationId === qual.id)
      .sort((a, b) => a.sequence - b.sequence);
    const evidenceList = state.studentQualificationEvidence.filter(
      (e) => e.studentQualificationId === sq.id
    );
    const releasedSubmissions = state.markingSubmissions.filter(
      (m) =>
        m.studentRegNo.toUpperCase() === sq.studentRegNo.toUpperCase() &&
        m.moderationStatus === 'RELEASED'
    );

    const results: StudentQualificationRequirementEvaluation[] = [];
    const blockers: string[] = [];
    let passedCount = 0;
    let failedCount = 0;
    let pendingCount = 0;
    let waivedCount = 0;

    for (const req of requirements) {
      const ev = evidenceList.find((e) => e.requirementId === req.id);
      const minScore = req.minimumScore ?? null;
      let status: RequirementEvaluationStatus = 'NOT_STARTED';
      let evStatus = ev?.status ?? 'NOT_SUBMITTED';
      let achievedScore: number | null = ev?.score ?? null;
      let message = 'No verified evidence submitted yet.';

      if (ev?.status === 'WAIVED') {
        status = 'WAIVED';
        waivedCount += 1;
        message = `Waived: ${ev.waiverReason || 'Authorised exemption'}`;
      } else if (ev?.status === 'ACCEPTED') {
        if (minScore !== null && (achievedScore === null || achievedScore < minScore)) {
          status = 'FAILED';
          failedCount += 1;
          message = `Score ${achievedScore ?? 0}% is below required ${minScore}%.`;
        } else {
          status = 'PASSED';
          passedCount += 1;
          message =
            achievedScore !== null
              ? `Passed with verified score ${achievedScore}%.`
              : 'Evidence verified and accepted.';
        }
      } else if (ev?.status === 'SUBMITTED' || ev?.status === 'UNDER_REVIEW') {
        status = 'EVIDENCE_PENDING';
        pendingCount += 1;
        message = 'Submitted evidence is awaiting authorised staff verification.';
      } else if (ev?.status === 'REJECTED') {
        status = 'FAILED';
        failedCount += 1;
        message = ev.reviewNotes ? `Rejected: ${ev.reviewNotes}` : 'Evidence was rejected; resubmission required.';
      } else if (req.requirementType === 'APPROVAL') {
        if (sq.status === 'APPROVED' || sq.status === 'CERTIFIED') {
          status = 'PASSED';
          evStatus = 'ACCEPTED';
          passedCount += 1;
          message = `Approved by ${sq.approvedByName || 'Registrar / Exam Board'}.`;
        } else {
          status = 'EVIDENCE_PENDING';
          pendingCount += 1;
          message = 'Pending final human board approval.';
        }
      } else if (
        (req.requirementType === 'COURSE_UNIT' || req.requirementType === 'PRACTICAL_ASSESSMENT') &&
        typeof req.configuration?.moduleCode === 'string'
      ) {
        // Cross-check official released exam marks in certificationState.markingSubmissions
        const targetMod = String(req.configuration.moduleCode).toUpperCase();
        const modSubs = releasedSubmissions.filter(
          (m) => m.moduleCode.toUpperCase() === targetMod
        );
        if (modSubs.length > 0) {
          const bestPct = Math.max(
            ...modSubs.map(
              (m) =>
                Math.round(((m.objectiveScore + m.manualScore) / Math.max(1, m.totalMarks)) * 1000) /
                10
            )
          );
          achievedScore = bestPct;
          const threshold = minScore ?? qual.minimumPassMark;
          if (bestPct >= threshold) {
            status = 'PASSED';
            evStatus = 'ACCEPTED';
            passedCount += 1;
            message = `Verified released exam mark ${bestPct}% (>= ${threshold}%).`;
          } else {
            status = 'FAILED';
            failedCount += 1;
            message = `Released exam mark ${bestPct}% is below minimum ${threshold}%.`;
          }
        } else {
          status = 'NOT_STARTED';
          failedCount += 1;
          message = `Required unit ${targetMod} has no released passing assessment yet.`;
        }
      } else {
        status = 'NOT_STARTED';
        if (req.isMandatory) failedCount += 1;
      }

      if (req.isMandatory && status !== 'PASSED' && status !== 'WAIVED') {
        blockers.push(`${req.code} (${req.title}): ${message}`);
      }

      results.push({
        requirementId: req.id,
        code: req.code,
        title: req.title,
        requirementType: req.requirementType,
        isMandatory: req.isMandatory,
        status,
        evidenceStatus: evStatus,
        achievedScore,
        minimumScore: minScore,
        requiredValue: req.requiredValue ?? null,
        message,
      });
    }

    const mandatoryResults = results.filter((r) => r.isMandatory);
    const hasMandatoryFailure = mandatoryResults.some(
      (r) => r.status === 'FAILED' || r.status === 'NOT_STARTED' || r.status === 'BLOCKED'
    );
    const hasMandatoryPending = mandatoryResults.some(
      (r) => r.status === 'EVIDENCE_PENDING' || r.status === 'IN_PROGRESS'
    );
    const allMandatorySatisfied =
      mandatoryResults.length > 0 &&
      mandatoryResults.every((r) => r.status === 'PASSED' || r.status === 'WAIVED');

    let evalStatus: MultiBodyEligibilityEvaluation['status'] = 'NOT_ELIGIBLE';
    if (allMandatorySatisfied) {
      evalStatus = 'ELIGIBLE';
    } else if (!hasMandatoryFailure && hasMandatoryPending) {
      evalStatus = 'PENDING_REVIEW';
    } else {
      evalStatus = 'NOT_ELIGIBLE';
    }

    if (qual.status !== 'ACTIVE') {
      evalStatus = 'NOT_ELIGIBLE';
      blockers.unshift(`Qualification ${qual.code} is ${qual.status}.`);
    }

    const eligible = evalStatus === 'ELIGIBLE';
    const humanApprovalGranted = sq.status === 'APPROVED' || sq.status === 'CERTIFIED';
    const checkedAt = nowIso();
    const auditId = nextId('qeaud');

    const evaluation: MultiBodyEligibilityEvaluation = {
      studentQualificationId: sq.id,
      studentRegNo: sq.studentRegNo,
      studentName: sq.studentName,
      qualificationId: qual.id,
      qualificationCode: qual.code,
      qualificationTitle: qual.title,
      awardingBodyId: body.id,
      awardingBodyName: body.name,
      status: evalStatus,
      eligible,
      requiresHumanApproval: qual.requiresHumanApproval,
      humanApprovalGranted,
      requirementsPassed: passedCount,
      requirementsFailed: failedCount,
      requirementsPending: pendingCount,
      requirementsWaived: waivedCount,
      mandatoryTotal: mandatoryResults.length,
      optionalTotal: results.length - mandatoryResults.length,
      blockers,
      results,
      checkedAt,
      auditId,
    };

    const auditRec: QualificationEligibilityAuditRecord = {
      id: auditId,
      studentQualificationId: sq.id,
      studentRegNo: sq.studentRegNo,
      qualificationId: qual.id,
      status: evalStatus,
      eligible,
      blockers,
      results,
      checkedById: actor.id,
      checkedByName: actor.name,
      checkedAt,
    };
    state.qualificationEligibilityAudits.unshift(auditRec);
    if (state.qualificationEligibilityAudits.length > 250) {
      state.qualificationEligibilityAudits = state.qualificationEligibilityAudits.slice(0, 250);
    }

    sq.eligibilitySnapshot = evaluation;
    if (sq.status !== 'APPROVED' && sq.status !== 'CERTIFIED' && sq.status !== 'SUSPENDED' && sq.status !== 'WITHDRAWN') {
      sq.status = eligible ? 'ELIGIBLE' : hasMandatoryPending ? 'REQUIREMENTS_PENDING' : 'IN_PROGRESS';
    }
    sq.updatedAt = checkedAt;
    saveDb(getDb());
    return evaluation;
  },

  approveAndOptionallyIssueCertificate(
    studentQualificationId: string,
    opts: { issueCertificate?: boolean } = {},
    actor: CertificationActor
  ): {
    studentQualification: StudentQualificationRecord;
    eligibility: MultiBodyEligibilityEvaluation;
    certificate?: DigitalCertificateRecord;
  } {
    const state = getState();
    const sq = state.studentQualifications.find((s) => s.id === studentQualificationId);
    if (!sq) throw new CertificationHttpError(404, 'Student qualification record not found.');
    if (actor.id === sq.studentRegNo) {
      throw new CertificationHttpError(403, 'Candidates cannot approve their own certification.');
    }

    const qual = state.qualifications.find((q) => q.id === sq.qualificationId);
    if (!qual) throw new CertificationHttpError(404, 'Qualification not found.');
    const body = state.awardingBodies.find((b) => b.id === qual.awardingBodyId);
    if (!body) throw new CertificationHttpError(404, 'Awarding body not found.');

    const eligibility = this.evaluateStudentQualificationEligibility(sq.id, actor);
    if (!eligibility.eligible) {
      throw new CertificationHttpError(
        400,
        eligibility.blockers.join(' ') || 'Mandatory qualification requirements are not yet satisfied.'
      );
    }

    const now = nowIso();
    sq.status = 'APPROVED';
    sq.approvedById = actor.id;
    sq.approvedByName = actor.name;
    sq.approvedAt = now;
    sq.updatedAt = now;

    let cert: DigitalCertificateRecord | undefined;
    if (opts.issueCertificate !== false) {
      const existing = state.certificates.find(
        (c) =>
          c.studentRegNo.toUpperCase() === sq.studentRegNo.toUpperCase() &&
          c.status === 'ISSUED' &&
          (c.id === sq.digitalCertificateId ||
            (qual.programId && c.programmeId === qual.programId && c.qualificationTitle === qual.certificateTitle) ||
            c.qualificationTitle === qual.certificateTitle)
      );
      if (existing) {
        cert = existing;
      } else {
        state.sequences.certSeq += 1;
        const serialNumber = `HCA-CERT-2026-${String(state.sequences.certSeq).padStart(4, '0')}`;
        const examBodyCode = mapBodyCodeToCertBodyCode(body.code);
        const verificationCode = `VRF-${examBodyCode.slice(0, 4)}-${crypto
          .randomBytes(3)
          .toString('hex')
          .toUpperCase()}`;
        cert = {
          id: nextId('cert'),
          serialNumber,
          verificationCode,
          studentRegNo: sq.studentRegNo,
          studentName: sq.studentName,
          programmeId: qual.programId || qual.id,
          programmeName: qual.title,
          examBody: examBodyCode,
          qualificationTitle: qual.certificateTitle,
          issuedByName: actor.name,
          issuedAt: now,
          status: 'ISSUED',
          qrPayload: (body.verificationUrlTemplate || 'https://portal.hitech.ac.ke/verify/{serialNumber}')
            .replace('{serialNumber}', serialNumber) + `?code=${verificationCode}`,
        };
        state.certificates.unshift(cert);
      }

      sq.status = 'CERTIFIED';
      sq.completedAt = now;
      sq.digitalCertificateId = cert.id;
    }

    commit(
      'CERTIFICATES',
      actor,
      cert ? 'MULTI_BODY_CERTIFICATE_ISSUED' : 'QUALIFICATION_APPROVED',
      `${actor.name} ${cert ? `issued ${cert.serialNumber}` : 'approved'} for ${sq.studentRegNo} (${qual.code})`
    );
    return { studentQualification: sq, eligibility, certificate: cert };
  },

  // ============================================================================
  // 4. DUOLINGO-STYLE ADAPTIVE LEARNING PATHWAYS, EXERCISES & IDEMPOTENT XP
  // ============================================================================
  listLearningPathways(opts: { includeDrafts?: boolean; awardingBodyId?: string } = {}) {
    const state = getState();
    return state.learningPathways
      .filter((p) => {
        if (!opts.includeDrafts && p.status !== 'PUBLISHED') return false;
        if (opts.awardingBodyId && p.awardingBodyId !== opts.awardingBodyId) return false;
        return true;
      })
      .map((pathway) => {
        const awardingBody = state.awardingBodies.find((b) => b.id === pathway.awardingBodyId) || null;
        const modules = state.learningModules
          .filter((m) => m.pathwayId === pathway.id)
          .sort((a, b) => a.sequence - b.sequence);
        const lessonCount = state.learningLessons.filter(
          (l) => modules.some((m) => m.id === l.moduleId) && (opts.includeDrafts || l.isPublished)
        ).length;
        return {
          ...pathway,
          awardingBody,
          moduleCount: modules.length,
          lessonCount,
        };
      });
  },

  getLearningPathwayDetail(id: string, opts: { includeAnswerKey?: boolean; includeDrafts?: boolean } = {}) {
    const state = getState();
    const pathway = state.learningPathways.find((p) => p.id === id);
    if (!pathway) throw new CertificationHttpError(404, 'Learning pathway not found.');
    if (!opts.includeDrafts && pathway.status !== 'PUBLISHED') {
      throw new CertificationHttpError(404, 'Learning pathway is not published.');
    }

    const awardingBody = state.awardingBodies.find((b) => b.id === pathway.awardingBodyId) || null;
    const modules = state.learningModules
      .filter((m) => m.pathwayId === pathway.id)
      .sort((a, b) => a.sequence - b.sequence)
      .map((mod) => {
        const lessons = state.learningLessons
          .filter((l) => l.moduleId === mod.id && (opts.includeDrafts || l.isPublished))
          .sort((a, b) => a.sequence - b.sequence)
          .map((les) => {
            const exercises = state.learningExercises
              .filter((ex) => ex.lessonId === les.id)
              .sort((a, b) => a.sequence - b.sequence)
              .map((ex) => (opts.includeAnswerKey ? ex : stripExerciseAnswerKey(ex)));
            return { ...les, exercises };
          });
        return { ...mod, lessons };
      });

    return { ...pathway, awardingBody, modules };
  },

  createLearningPathway(
    input: {
      awardingBodyId: string;
      qualificationId?: string | null;
      code: string;
      title: string;
      description?: string;
      level?: string;
      isSequential?: boolean;
      estimatedHours?: number;
      status?: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
    },
    actor: CertificationActor
  ): LearningPathwayRecord {
    const state = getState();
    const body = state.awardingBodies.find((b) => b.id === input.awardingBodyId);
    if (!body) throw new CertificationHttpError(404, 'Awarding body not found.');
    const code = String(input.code || '').trim().toUpperCase();
    const title = String(input.title || '').trim();
    if (!code || !title) {
      throw new CertificationHttpError(400, 'Learning pathway code and title are required.');
    }
    if (state.learningPathways.some((p) => p.code.toUpperCase() === code)) {
      throw new CertificationHttpError(409, `Pathway code ${code} already exists.`);
    }
    const now = nowIso();
    const rec: LearningPathwayRecord = {
      id: nextId('lp'),
      awardingBodyId: body.id,
      qualificationId: input.qualificationId || null,
      code,
      title,
      description: String(input.description || title).trim(),
      level: String(input.level || 'Beginner').trim(),
      status: input.status || 'DRAFT',
      isSequential: input.isSequential ?? true,
      estimatedHours: Math.max(1, Number(input.estimatedHours ?? 8)),
      createdAt: now,
      updatedAt: now,
    };
    state.learningPathways.unshift(rec);
    commit('LEARNING', actor, 'PATHWAY_CREATED', `Created learning pathway ${rec.code}`);
    return rec;
  },

  createLearningModule(
    input: {
      pathwayId: string;
      code?: string;
      title: string;
      description?: string;
      sequence?: number;
      unlockXpRequired?: number;
      estimatedMinutes?: number;
    },
    actor: CertificationActor
  ): LearningModuleRecord {
    const state = getState();
    const pathway = state.learningPathways.find((p) => p.id === input.pathwayId);
    if (!pathway) throw new CertificationHttpError(404, 'Learning pathway not found.');
    const title = String(input.title || '').trim();
    if (!title) throw new CertificationHttpError(400, 'Module title is required.');

    const existing = state.learningModules.filter((m) => m.pathwayId === pathway.id);
    const now = nowIso();
    const mod: LearningModuleRecord = {
      id: nextId('lmod'),
      pathwayId: pathway.id,
      code: String(input.code || `UNIT-${String(existing.length + 1).padStart(2, '0')}`).toUpperCase(),
      title,
      description: String(input.description || title).trim(),
      sequence: Number(input.sequence ?? existing.length + 1),
      unlockXpRequired: Math.max(0, Number(input.unlockXpRequired ?? 0)),
      estimatedMinutes: Math.max(5, Number(input.estimatedMinutes ?? 30)),
      createdAt: now,
      updatedAt: now,
    };
    state.learningModules.push(mod);
    commit('LEARNING', actor, 'LEARNING_MODULE_CREATED', `Added module ${mod.code} to ${pathway.code}`);
    return mod;
  },

  createLearningLesson(
    input: {
      moduleId: string;
      code?: string;
      title: string;
      lessonType?: LessonType;
      content?: { summary: string; keyConcepts: string[]; readingMinutes?: number };
      sequence?: number;
      xpReward?: number;
      estimatedMinutes?: number;
      isPublished?: boolean;
      exercises?: Array<{
        exerciseType: LearningExerciseType;
        prompt: string;
        options?: Array<string | { left: string; right: string }>;
        answerKey: unknown;
        explanation?: string;
        xpValue?: number;
      }>;
    },
    actor: CertificationActor
  ) {
    const state = getState();
    const mod = state.learningModules.find((m) => m.id === input.moduleId);
    if (!mod) throw new CertificationHttpError(404, 'Learning module not found.');
    const title = String(input.title || '').trim();
    if (!title) throw new CertificationHttpError(400, 'Lesson title is required.');

    const existing = state.learningLessons.filter((l) => l.moduleId === mod.id);
    const now = nowIso();
    const lesson: LearningLessonRecord = {
      id: nextId('lles'),
      moduleId: mod.id,
      code: String(input.code || `LES-${existing.length + 1}`).toUpperCase(),
      title,
      lessonType: input.lessonType || 'INTERACTIVE',
      content: input.content || { summary: title, keyConcepts: [] },
      sequence: Number(input.sequence ?? existing.length + 1),
      xpReward: Math.max(5, Number(input.xpReward ?? 25)),
      estimatedMinutes: Math.max(3, Number(input.estimatedMinutes ?? 12)),
      isPublished: Boolean(input.isPublished),
      createdAt: now,
      updatedAt: now,
    };
    state.learningLessons.push(lesson);

    const createdExercises: LearningExerciseRecord[] = [];
    if (Array.isArray(input.exercises)) {
      input.exercises.forEach((ex, idx) => {
        const rec: LearningExerciseRecord = {
          id: nextId('lex'),
          lessonId: lesson.id,
          exerciseType: ex.exerciseType,
          prompt: ex.prompt,
          options: ex.options ?? [],
          answerKey: ex.answerKey,
          explanation: ex.explanation || '',
          xpValue: Math.max(5, Number(ex.xpValue ?? 15)),
          sequence: idx + 1,
          createdAt: now,
          updatedAt: now,
        };
        state.learningExercises.push(rec);
        createdExercises.push(rec);
      });
    }

    commit('LEARNING', actor, 'LEARNING_LESSON_CREATED', `Created lesson ${lesson.code} (${createdExercises.length} exercises)`);
    return { ...lesson, exercises: createdExercises };
  },

  publishLearningLesson(lessonId: string, isPublished: boolean, actor: CertificationActor): LearningLessonRecord {
    const state = getState();
    const lesson = state.learningLessons.find((l) => l.id === lessonId);
    if (!lesson) throw new CertificationHttpError(404, 'Lesson not found.');
    lesson.isPublished = isPublished;
    lesson.updatedAt = nowIso();
    commit('LEARNING', actor, 'LEARNING_LESSON_PUBLISHED', `${lesson.code} published=${isPublished}`);
    return lesson;
  },

  enrollInLearningPathway(
    pathwayId: string,
    studentRegNo: string,
    studentName: string
  ): LearningEnrollmentRecord {
    const state = getState();
    const pathway = state.learningPathways.find((p) => p.id === pathwayId);
    if (!pathway || pathway.status !== 'PUBLISHED') {
      throw new CertificationHttpError(404, 'Published learning pathway not found.');
    }
    const normReg = studentRegNo.trim().toUpperCase();
    const existing = state.learningEnrollments.find(
      (e) => e.pathwayId === pathwayId && e.studentRegNo.toUpperCase() === normReg
    );
    if (existing) return existing;

    const now = nowIso();
    const enrollment: LearningEnrollmentRecord = {
      id: nextId('lenr'),
      studentRegNo: normReg,
      studentName: studentName.trim() || normReg,
      pathwayId,
      status: 'ACTIVE',
      totalXp: 0,
      currentLevel: 1,
      currentStreakDays: 0,
      longestStreakDays: 0,
      lastActivityDate: null,
      completedLessonsCount: 0,
      badges: [],
      enrolledAt: now,
      updatedAt: now,
    };
    state.learningEnrollments.unshift(enrollment);
    saveDb(getDb());
    return enrollment;
  },

  getStudentLearningHub(studentRegNo: string, studentName: string) {
    const state = getState();
    const normReg = studentRegNo.trim().toUpperCase();
    const enrollments = state.learningEnrollments.filter(
      (e) => e.studentRegNo.toUpperCase() === normReg
    );
    const pathways = this.listLearningPathways({ includeDrafts: false });
    const progress = state.learningLessonProgress.filter(
      (p) => p.studentRegNo.toUpperCase() === normReg
    );
    const totalXp = enrollments.reduce((sum, e) => sum + e.totalXp, 0);
    const currentStreakDays = Math.max(0, ...enrollments.map((e) => e.currentStreakDays));
    const currentLevel = Math.floor(totalXp / 100) + 1;
    const badges = enrollments.flatMap((e) => e.badges);

    return {
      student: { studentRegNo: normReg, studentName },
      summary: {
        totalXp,
        currentLevel,
        xpToNextLevel: 100 - (totalXp % 100),
        currentStreakDays,
        completedLessonsCount: progress.filter((p) => p.status === 'COMPLETED').length,
        badgesCount: badges.length,
      },
      enrollments: enrollments.map((enr) => ({
        ...enr,
        pathway: state.learningPathways.find((p) => p.id === enr.pathwayId) || null,
      })),
      availablePathways: pathways,
      lessonProgress: progress,
      badges,
      recentXpTransactions: state.learningXpTransactions
        .filter((tx) => tx.studentRegNo.toUpperCase() === normReg)
        .slice(0, 20),
    };
  },

  getStudentLessonDetail(lessonId: string, studentRegNo: string) {
    const state = getState();
    const lesson = state.learningLessons.find((l) => l.id === lessonId && l.isPublished);
    if (!lesson) throw new CertificationHttpError(404, 'Published learning lesson not found.');
    const mod = state.learningModules.find((m) => m.id === lesson.moduleId);
    const pathway = mod ? state.learningPathways.find((p) => p.id === mod.pathwayId) : null;
    if (!pathway || pathway.status !== 'PUBLISHED') {
      throw new CertificationHttpError(404, 'Learning pathway is not published.');
    }

    const normReg = studentRegNo.trim().toUpperCase();
    const enrollment = state.learningEnrollments.find(
      (e) => e.pathwayId === pathway.id && e.studentRegNo.toUpperCase() === normReg
    );

    if (pathway.isSequential && mod && enrollment) {
      if (enrollment.totalXp < mod.unlockXpRequired) {
        throw new CertificationHttpError(
          403,
          `This module requires ${mod.unlockXpRequired} XP to unlock (you currently have ${enrollment.totalXp} XP).`
        );
      }
    }

    const exercises = state.learningExercises
      .filter((ex) => ex.lessonId === lesson.id)
      .sort((a, b) => a.sequence - b.sequence)
      .map(stripExerciseAnswerKey);
    const lessonProgress = state.learningLessonProgress.find(
      (p) => p.lessonId === lesson.id && p.studentRegNo.toUpperCase() === normReg
    );

    return {
      pathway,
      module: mod,
      lesson,
      exercises,
      progress: lessonProgress || null,
    };
  },

  submitExerciseAttempt(
    exerciseId: string,
    studentRegNo: string,
    studentName: string,
    input: { submittedAnswer: unknown; idempotencyKey?: string }
  ) {
    const state = getState();
    const ex = state.learningExercises.find((e) => e.id === exerciseId);
    if (!ex) throw new CertificationHttpError(404, 'Learning exercise not found.');
    const lesson = state.learningLessons.find((l) => l.id === ex.lessonId && l.isPublished);
    if (!lesson) throw new CertificationHttpError(404, 'Published lesson not found.');
    const mod = state.learningModules.find((m) => m.id === lesson.moduleId);
    if (!mod) throw new CertificationHttpError(404, 'Learning module not found.');
    const pathway = state.learningPathways.find((p) => p.id === mod.pathwayId && p.status === 'PUBLISHED');
    if (!pathway) throw new CertificationHttpError(404, 'Published learning pathway not found.');

    const normReg = studentRegNo.trim().toUpperCase();
    const enrollment = this.enrollInLearningPathway(pathway.id, normReg, studentName);

    const graded = gradeExerciseServerSide(ex, input.submittedAnswer);
    const xpKey = `ex-xp:${normReg}:${ex.id}`;
    let xpEarned = 0;
    let xpDeduplicated = false;
    if (graded.isCorrect) {
      const xpRes = awardXpIdempotent(state, enrollment, {
        sourceType: 'EXERCISE',
        sourceId: ex.id,
        idempotencyKey: xpKey,
        xpDelta: ex.xpValue,
        description: `Solved exercise ${ex.id} in ${lesson.title}`,
      });
      xpEarned = xpRes.awarded;
      xpDeduplicated = xpRes.deduplicated;
    }

    let lp = state.learningLessonProgress.find(
      (p) => p.enrollmentId === enrollment.id && p.lessonId === lesson.id
    );
    const now = nowIso();
    if (!lp) {
      lp = {
        id: nextId('llp'),
        enrollmentId: enrollment.id,
        lessonId: lesson.id,
        studentRegNo: normReg,
        status: 'IN_PROGRESS',
        bestScorePct: graded.scorePct,
        xpAwarded: xpEarned,
        attemptsCount: 1,
        updatedAt: now,
      };
      state.learningLessonProgress.push(lp);
    } else {
      lp.attemptsCount += 1;
      lp.bestScorePct = Math.max(lp.bestScorePct, graded.scorePct);
      lp.xpAwarded += xpEarned;
      lp.updatedAt = now;
    }

    const attempt: LearningExerciseAttemptRecord = {
      id: nextId('lea'),
      exerciseId: ex.id,
      lessonId: lesson.id,
      studentRegNo: normReg,
      submittedAnswer: input.submittedAnswer,
      isCorrect: graded.isCorrect,
      scorePct: graded.scorePct,
      feedback: graded.feedback,
      xpEarned,
      idempotencyKey: input.idempotencyKey || `${normReg}:${ex.id}:${now}`,
      attemptedAt: now,
    };
    state.learningExerciseAttempts.unshift(attempt);
    saveDb(getDb());

    return {
      attempt,
      isCorrect: graded.isCorrect,
      scorePct: graded.scorePct,
      feedback: graded.feedback,
      xpEarned,
      xpDeduplicated,
      enrollmentSummary: {
        totalXp: enrollment.totalXp,
        currentLevel: enrollment.currentLevel,
        currentStreakDays: enrollment.currentStreakDays,
      },
    };
  },

  completeLearningLesson(
    lessonId: string,
    studentRegNo: string,
    studentName: string,
    input: { idempotencyKey?: string } = {}
  ) {
    const state = getState();
    const lesson = state.learningLessons.find((l) => l.id === lessonId && l.isPublished);
    if (!lesson) throw new CertificationHttpError(404, 'Published lesson not found.');
    const mod = state.learningModules.find((m) => m.id === lesson.moduleId);
    if (!mod) throw new CertificationHttpError(404, 'Module not found.');
    const pathway = state.learningPathways.find((p) => p.id === mod.pathwayId && p.status === 'PUBLISHED');
    if (!pathway) throw new CertificationHttpError(404, 'Published pathway not found.');

    const normReg = studentRegNo.trim().toUpperCase();
    const enrollment = this.enrollInLearningPathway(pathway.id, normReg, studentName);

    const lessonExercises = state.learningExercises.filter((ex) => ex.lessonId === lesson.id);
    if (lessonExercises.length > 0) {
      const passedExercisesCount = lessonExercises.filter((ex) =>
        state.learningExerciseAttempts.some(
          (att) =>
            att.exerciseId === ex.id &&
            att.studentRegNo.toUpperCase() === normReg &&
            att.isCorrect
        )
      ).length;
      if (passedExercisesCount === 0) {
        throw new CertificationHttpError(
          400,
          'Solve at least one interactive exercise in this lesson before completing it.'
        );
      }
    }

    const now = nowIso();
    let lp = state.learningLessonProgress.find(
      (p) => p.enrollmentId === enrollment.id && p.lessonId === lesson.id
    );
    const alreadyCompleted = lp?.status === 'COMPLETED';
    if (!lp) {
      lp = {
        id: nextId('llp'),
        enrollmentId: enrollment.id,
        lessonId: lesson.id,
        studentRegNo: normReg,
        status: 'COMPLETED',
        bestScorePct: 100,
        xpAwarded: 0,
        attemptsCount: 1,
        completedAt: now,
        updatedAt: now,
      };
      state.learningLessonProgress.push(lp);
    } else {
      lp.status = 'COMPLETED';
      lp.completedAt = lp.completedAt || now;
      lp.updatedAt = now;
    }

    if (!alreadyCompleted) {
      enrollment.completedLessonsCount += 1;
    }

    const xpKey = `lesson-xp:${normReg}:${lesson.id}`;
    const xpRes = awardXpIdempotent(state, enrollment, {
      sourceType: 'LESSON_COMPLETION',
      sourceId: lesson.id,
      idempotencyKey: xpKey,
      xpDelta: lesson.xpReward,
      description: `Completed lesson ${lesson.code}: ${lesson.title}`,
    });
    if (xpRes.awarded > 0) {
      lp.xpAwarded += xpRes.awarded;
    }

    // Check pathway finisher badge
    const allPublishedInPathway = state.learningLessons.filter(
      (l) =>
        l.isPublished &&
        state.learningModules.some((m) => m.pathwayId === pathway.id && m.id === l.moduleId)
    );
    const completedIds = new Set(
      state.learningLessonProgress
        .filter((p) => p.enrollmentId === enrollment.id && p.status === 'COMPLETED')
        .map((p) => p.lessonId)
    );
    if (
      allPublishedInPathway.length > 0 &&
      allPublishedInPathway.every((l) => completedIds.has(l.id))
    ) {
      enrollment.status = 'COMPLETED';
      if (!enrollment.badges.some((b) => b.code === 'PATHWAY_FINISHER')) {
        enrollment.badges.push({
          code: 'PATHWAY_FINISHER',
          title: `${pathway.title} Finisher`,
          description: `Completed every published lesson in ${pathway.title}.`,
          earnedAt: now,
        });
      }
    }

    saveDb(getDb());
    return {
      lessonProgress: lp,
      xpAwarded: xpRes.awarded,
      deduplicated: xpRes.deduplicated || Boolean(input.idempotencyKey && xpRes.deduplicated),
      enrollment: {
        ...enrollment,
      },
    };
  },

  // ============================================================================
  // 5. STUDENT DIGITAL SKILLS PASSPORT
  // ============================================================================
  getStudentSkillsPassport(studentRegNo: string, studentName: string) {
    const state = getState();
    const normReg = studentRegNo.trim().toUpperCase();
    const learningHub = this.getStudentLearningHub(normReg, studentName);
    const studentQuals = this.listStudentQualifications({ studentRegNo: normReg }).map((sq) => {
      const evaluation = this.evaluateStudentQualificationEligibility(sq.id, {
        id: 'passport',
        name: studentName,
        role: 'STUDENT',
      });
      return {
        ...sq,
        eligibility: evaluation,
      };
    });
    const certificates = state.certificates.filter(
      (c) => c.studentRegNo.toUpperCase() === normReg
    );

    return {
      student: { studentRegNo: normReg, studentName },
      qualifications: studentQuals,
      learningSummary: learningHub.summary,
      badges: learningHub.badges,
      certificates,
      generatedAt: nowIso(),
    };
  },
};
