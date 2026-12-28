import crypto from 'node:crypto';
import { sql } from 'drizzle-orm';
import { db, isPostgresConfigured } from '../../../src/db/index.ts';
import { registrationNumberSequences } from '../../../src/db/schema.ts';
import { getDb, saveDb } from '../../data/store.ts';
import { ensurePostgresSeeded } from '../../lib/pg-sync.ts';
import type {
  AllocateRegistrationInput,
  RegistrationLifecycleAuditEntry,
  RegistrationLifecycleRecord,
  RegistrationLifecycleStatus,
} from './admissions.types.ts';
import {
  assertValidRegistrationTransition,
  normalizeCampusCode,
  validateEmailAddress,
  validateRegistrationYear,
} from './admissions.validation.ts';
import {
  formatCampusRegistrationNumber,
  parseRegistrationNumber,
} from './registration-number.service.ts';

interface LifecycleStoreExt {
  admissionRegistrationRecords?: RegistrationLifecycleRecord[];
  admissionRegistrationAudit?: RegistrationLifecycleAuditEntry[];
  campusRegNoSequences?: Record<string, number>;
}

function getLifecycleStore() {
  const store = getDb() as ReturnType<typeof getDb> & LifecycleStoreExt;
  if (!Array.isArray(store.admissionRegistrationRecords)) {
    store.admissionRegistrationRecords = [];
  }
  if (!Array.isArray(store.admissionRegistrationAudit)) {
    store.admissionRegistrationAudit = [];
  }
  if (!store.campusRegNoSequences || typeof store.campusRegNoSequences !== 'object') {
    store.campusRegNoSequences = {};
  }
  return store as ReturnType<typeof getDb> & {
    admissionRegistrationRecords: RegistrationLifecycleRecord[];
    admissionRegistrationAudit: RegistrationLifecycleAuditEntry[];
    campusRegNoSequences: Record<string, number>;
  };
}

function appendAudit(
  registrationId: string,
  action: string,
  fromStatus: RegistrationLifecycleStatus | null,
  toStatus: RegistrationLifecycleStatus | null,
  actor: { id: string; name: string; role: string },
  reason: string | null = null
): RegistrationLifecycleAuditEntry {
  const store = getLifecycleStore();
  const entry: RegistrationLifecycleAuditEntry = {
    id: `regaud-${crypto.randomUUID().slice(0, 12)}`,
    registrationId,
    action,
    fromStatus,
    toStatus,
    actorUserId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    reason,
    createdAt: new Date().toISOString(),
  };
  store.admissionRegistrationAudit.unshift(entry);
  if (store.admissionRegistrationAudit.length > 5000) {
    store.admissionRegistrationAudit.length = 5000;
  }
  return entry;
}

/**
 * Atomically allocates the next campus-scoped registration number using the
 * existing PostgreSQL `registration_number_sequences` table when available,
 * with a safe local sequence fallback for offline development and unit tests.
 */
export async function allocateNextCampusSequence(
  campusCodeRaw: string,
  registrationYearRaw: number
): Promise<{ campusCode: string; year: number; sequence: number; registrationNumber: string }> {
  const campusCode = normalizeCampusCode(campusCodeRaw);
  const year = validateRegistrationYear(registrationYearRaw);
  const category = `CAMPUS_${campusCode}`;

  if (isPostgresConfigured()) {
    await ensurePostgresSeeded();
    const sequence = await db.transaction(async (tx) => {
      const rows = await tx
        .insert(registrationNumberSequences)
        .values({
          category,
          academicYear: year,
          lastSequence: 1,
        })
        .onConflictDoUpdate({
          target: [
            registrationNumberSequences.category,
            registrationNumberSequences.academicYear,
          ],
          set: {
            lastSequence: sql`${registrationNumberSequences.lastSequence} + 1`,
            updatedAt: new Date(),
          },
        })
        .returning({ sequence: registrationNumberSequences.lastSequence });
      const seq = rows[0]?.sequence;
      if (!seq) {
        throw new Error('Could not allocate campus registration sequence.');
      }
      return seq;
    });
    return {
      campusCode,
      year,
      sequence,
      registrationNumber: formatCampusRegistrationNumber({
        campusCode,
        year,
        sequence,
        sequenceLength: 5,
      }),
    };
  }

  const store = getLifecycleStore();
  const key = `${category}_${year}`;
  const next = (store.campusRegNoSequences[key] ?? 0) + 1;
  store.campusRegNoSequences[key] = next;
  saveDb(store);
  return {
    campusCode,
    year,
    sequence: next,
    registrationNumber: formatCampusRegistrationNumber({
      campusCode,
      year,
      sequence: next,
      sequenceLength: 5,
    }),
  };
}

/**
 * Idempotently allocates a registration record for an approved application.
 * Always initializes status as ALLOCATED (never ENROLLED).
 */
export async function allocateRegistrationRecord(
  input: AllocateRegistrationInput
): Promise<{ record: RegistrationLifecycleRecord; created: boolean }> {
  const store = getLifecycleStore();
  const existing = store.admissionRegistrationRecords.find(
    (r) => r.applicationId === input.applicationId
  );
  if (existing) {
    return { record: existing, created: false };
  }

  const studentEmail = validateEmailAddress(input.studentEmail);
  const year = validateRegistrationYear(input.registrationYear ?? new Date().getFullYear());
  const campusCode = normalizeCampusCode(input.campusCode);

  let registrationNumber: string;
  let sequenceNumber: number;

  if (input.existingRegistrationNumber?.trim()) {
    const parsed = parseRegistrationNumber(input.existingRegistrationNumber);
    registrationNumber = input.existingRegistrationNumber.trim().toUpperCase();
    sequenceNumber = parsed?.sequence ?? 1;
  } else {
    const allocated = await allocateNextCampusSequence(campusCode, year);
    registrationNumber = allocated.registrationNumber;
    sequenceNumber = allocated.sequence;
  }

  // Ensure uniqueness against in-store records
  const duplicateReg = store.admissionRegistrationRecords.find(
    (r) => r.registrationNumber === registrationNumber
  );
  if (duplicateReg) {
    return { record: duplicateReg, created: false };
  }

  const now = new Date().toISOString();
  const record: RegistrationLifecycleRecord = {
    id: `regrec-${crypto.randomUUID().slice(0, 12)}`,
    applicationId: input.applicationId,
    applicationNumber: input.applicationNumber ?? input.applicationId,
    studentName: input.studentName.trim(),
    studentEmail,
    studentUserId: input.studentUserId ?? null,
    campusId: input.campusId,
    campusCode,
    campusName: input.campusName?.trim() || campusCode,
    programmeId: input.programmeId,
    programmeName: input.programmeName?.trim() || input.programmeId,
    intakeId: input.intakeId,
    intakeName: input.intakeName?.trim() || input.intakeId,
    registrationYear: year,
    sequenceNumber,
    registrationNumber,
    status: 'ALLOCATED',
    allocatedBy: input.actorUserId,
    allocatedByName: input.actorName,
    allocatedAt: now,
    portalInvitedAt: null,
    portalActivatedAt: null,
    profileSubmittedAt: null,
    admissionsVerifiedAt: null,
    admissionsVerifiedBy: null,
    admissionsVerifiedByName: null,
    enrolledAt: null,
    enrolledBy: null,
    enrolledByName: null,
    returnReason: null,
    cancellationReason: null,
    updatedAt: now,
  };

  store.admissionRegistrationRecords.unshift(record);
  appendAudit(
    record.id,
    'REGISTRATION_ALLOCATED',
    null,
    'ALLOCATED',
    { id: input.actorUserId, name: input.actorName, role: input.actorRole },
    `Allocated ${registrationNumber} (awaiting portal activation and registrar enrolment).`
  );
  saveDb(store);
  return { record, created: true };
}

export function getRegistrationRecordById(id: string): RegistrationLifecycleRecord | null {
  const store = getLifecycleStore();
  return store.admissionRegistrationRecords.find((r) => r.id === id) ?? null;
}

export function getRegistrationRecordByApplicationId(
  applicationId: string
): RegistrationLifecycleRecord | null {
  const store = getLifecycleStore();
  return store.admissionRegistrationRecords.find((r) => r.applicationId === applicationId) ?? null;
}

export function getRegistrationRecordByNumber(
  registrationNumber: string
): RegistrationLifecycleRecord | null {
  const target = registrationNumber.trim().toUpperCase();
  const store = getLifecycleStore();
  return (
    store.admissionRegistrationRecords.find((r) => r.registrationNumber.toUpperCase() === target) ??
    null
  );
}

export function findRegistrationRecordForStudent(identity: {
  userId?: string | null;
  email?: string | null;
  registrationNumber?: string | null;
}): RegistrationLifecycleRecord | null {
  const store = getLifecycleStore();
  const normReg = identity.registrationNumber?.trim().toUpperCase();
  const normEmail = identity.email?.trim().toLowerCase();

  return (
    store.admissionRegistrationRecords.find(
      (r) =>
        (identity.userId && r.studentUserId === identity.userId) ||
        (normReg && r.registrationNumber.toUpperCase() === normReg) ||
        (normEmail && r.studentEmail.toLowerCase() === normEmail)
    ) ?? null
  );
}

export function listRegistrationRecords(filter?: {
  status?: RegistrationLifecycleStatus | RegistrationLifecycleStatus[];
}): RegistrationLifecycleRecord[] {
  const store = getLifecycleStore();
  if (!filter?.status) return [...store.admissionRegistrationRecords];
  const allowed = Array.isArray(filter.status) ? new Set(filter.status) : new Set([filter.status]);
  return store.admissionRegistrationRecords.filter((r) => allowed.has(r.status));
}

export function listRegistrationAudit(registrationId: string): RegistrationLifecycleAuditEntry[] {
  const store = getLifecycleStore();
  return store.admissionRegistrationAudit.filter((a) => a.registrationId === registrationId);
}

export function transitionRegistrationStatus(
  registrationId: string,
  toStatus: RegistrationLifecycleStatus,
  actor: { id: string; name: string; role: string },
  options?: {
    action?: string;
    reason?: string | null;
    studentUserId?: string | null;
    markProfileSubmitted?: boolean;
    markAdmissionsVerified?: boolean;
  }
): RegistrationLifecycleRecord {
  const store = getLifecycleStore();
  const record = store.admissionRegistrationRecords.find((r) => r.id === registrationId);
  if (!record) {
    throw new Error('Registration record not found.');
  }

  assertValidRegistrationTransition(record.status, toStatus);
  const fromStatus = record.status;
  const now = new Date().toISOString();

  record.status = toStatus;
  record.updatedAt = now;
  if (options?.studentUserId) {
    record.studentUserId = options.studentUserId;
  }
  if (toStatus === 'PORTAL_PENDING') {
    record.portalInvitedAt = now;
    if (options?.reason) record.returnReason = options.reason;
  }
  if (toStatus === 'PORTAL_ACTIVE') {
    record.portalActivatedAt = record.portalActivatedAt ?? now;
    record.returnReason = null;
  }
  if (options?.markProfileSubmitted) {
    record.profileSubmittedAt = now;
  }
  if (options?.markAdmissionsVerified) {
    record.admissionsVerifiedAt = now;
    record.admissionsVerifiedBy = actor.id;
    record.admissionsVerifiedByName = actor.name;
  }
  if (toStatus === 'ENROLLED') {
    record.enrolledAt = now;
    record.enrolledBy = actor.id;
    record.enrolledByName = actor.name;
    record.returnReason = null;
  }
  if (toStatus === 'CANCELLED') {
    record.cancellationReason = options?.reason ?? null;
  }

  appendAudit(
    record.id,
    options?.action ?? `STATUS_${toStatus}`,
    fromStatus,
    toStatus,
    actor,
    options?.reason ?? null
  );
  saveDb(store);
  return record;
}

export function updateRegistrationMetadata(
  registrationId: string,
  patch: Partial<
    Pick<
      RegistrationLifecycleRecord,
      | 'studentUserId'
      | 'profileSubmittedAt'
      | 'admissionsVerifiedAt'
      | 'admissionsVerifiedBy'
      | 'admissionsVerifiedByName'
      | 'returnReason'
    >
  >,
  audit?: {
    action: string;
    actor: { id: string; name: string; role: string };
    reason?: string | null;
  }
): RegistrationLifecycleRecord {
  const store = getLifecycleStore();
  const record = store.admissionRegistrationRecords.find((r) => r.id === registrationId);
  if (!record) {
    throw new Error('Registration record not found.');
  }
  Object.assign(record, patch, { updatedAt: new Date().toISOString() });
  if (audit) {
    appendAudit(record.id, audit.action, record.status, record.status, audit.actor, audit.reason ?? null);
  }
  saveDb(store);
  return record;
}
