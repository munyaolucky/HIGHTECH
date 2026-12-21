import crypto from 'node:crypto';
import { eq, sql } from 'drizzle-orm';
import { db, isPostgresConfigured } from '../../../src/db/index.ts';
import { registrationNumberSequences, studentProfiles } from '../../../src/db/schema.ts';
import { ensurePostgresSeeded } from '../../lib/pg-sync.ts';
import {
  getDb,
  saveDb,
  type RegistrationIssuanceRecord,
} from '../../data/store.ts';
import type { AuthenticatedSessionUser } from '../../middleware/auth.ts';
import type { RegistrationRecordType } from '../../../src/types/index.ts';
import { STAFF_PERMISSIONS } from '../staff/staff.permissions.ts';
import { REGISTRATION_PERMISSIONS } from './registration.permissions.ts';
import { RegistrationHttpError } from './registration.types.ts';

const VALID_RECORD_TYPES = new Set<RegistrationRecordType>([
  'STAFF',
  'STU',
  'LECT',
  'ADMIN',
  'PARENT',
  'APP',
  'DEPT',
  'CAMP',
  'EXAM',
  'CERT',
  'LIB',
]);

const RECORD_TYPE_LABELS: Record<RegistrationRecordType, string> = {
  STAFF: 'Staff',
  STU: 'Students',
  LECT: 'Lecturers & Trainers',
  ADMIN: 'Administrators',
  PARENT: 'Parents / Guardians',
  APP: 'Applicants',
  DEPT: 'Departments',
  CAMP: 'Campuses',
  EXAM: 'Examination Candidates',
  CERT: 'Certificates',
  LIB: 'Library Items',
};

export interface RegistrationIssuanceInput {
  recordType: RegistrationRecordType;
  year: number;
  institutionCode: string;
  recipientName: string;
  identifierReference: string;
  department?: string;
  programmeOrRole?: string;
  campus?: string;
}

function requireSuperAdmin(actor: AuthenticatedSessionUser): void {
  if (
    actor.role !== 'ADMIN' ||
    !actor.permissions.includes(STAFF_PERMISSIONS.USERS_CREATE)
  ) {
    throw new RegistrationHttpError(
      403,
      'Only an authorized Super Administrator can manage the central issuance register.'
    );
  }
}

function canManageFullLedger(actor: AuthenticatedSessionUser): boolean {
  return (
    actor.role === 'ADMIN' &&
    actor.permissions.includes(STAFF_PERMISSIONS.USERS_CREATE)
  );
}

function canViewStudentLedger(actor: AuthenticatedSessionUser): boolean {
  return actor.registrationPermissions.includes(REGISTRATION_PERMISSIONS.VIEW);
}

function canIssueCertificate(actor: AuthenticatedSessionUser): boolean {
  return actor.permissions.includes(STAFF_PERMISSIONS.CERTIFICATES_ISSUE);
}

function isTestRunnerEnvironment(): boolean {
  return (
    process.env.NODE_ENV === 'test' ||
    Boolean(process.env.NODE_TEST_CONTEXT) ||
    process.execArgv.some((arg) => arg.includes('test')) ||
    process.argv.some((arg) => arg.includes('--test') || /\.test\.[cm]?[jt]sx?$/i.test(arg))
  );
}

function validateInput(input: RegistrationIssuanceInput): {
  recordType: RegistrationRecordType;
  year: number;
  institutionCode: string;
  recipientName: string;
  identifierReference: string;
} {
  const recordType = String(input.recordType ?? '').toUpperCase() as RegistrationRecordType;
  const institutionCode = String(input.institutionCode ?? '').trim().toUpperCase();
  const recipientName = String(input.recipientName ?? '').trim();
  const identifierReference = String(input.identifierReference ?? '').trim();
  const year = Number(input.year);

  if (!VALID_RECORD_TYPES.has(recordType)) {
    throw new RegistrationHttpError(400, 'Unsupported registration record type.');
  }
  if (!Number.isInteger(year) || year < 2000 || year > 2100) {
    throw new RegistrationHttpError(400, 'Registration year must be between 2000 and 2100.');
  }
  if (!/^[A-Z]{3,5}$/.test(institutionCode)) {
    throw new RegistrationHttpError(400, 'Institution code must contain 3 to 5 letters.');
  }
  if (recipientName.length < 3 || recipientName.length > 150) {
    throw new RegistrationHttpError(400, 'Recipient name must contain 3 to 150 characters.');
  }
  if (identifierReference.length < 1 || identifierReference.length > 120) {
    throw new RegistrationHttpError(400, 'A valid identifier reference is required.');
  }

  return { recordType, year, institutionCode, recipientName, identifierReference };
}

function getNextSequence(
  records: RegistrationIssuanceRecord[],
  recordType: RegistrationRecordType,
  year: number,
  institutionCode: string
): number {
  return (
    records
      .filter(
        (record) =>
          record.recordType === recordType &&
          record.year === year &&
          record.institutionCode === institutionCode
      )
      .reduce((max, record) => Math.max(max, record.sequenceNumber), 0) + 1
  );
}

let issuanceQueue: Promise<void> = Promise.resolve();

async function serializeIssuance<T>(operation: () => Promise<T>): Promise<T> {
  const previous = issuanceQueue;
  let release!: () => void;
  issuanceQueue = new Promise<void>((resolve) => {
    release = resolve;
  });
  await previous;
  try {
    return await operation();
  } finally {
    release();
  }
}

function buildRegistrationNumber(
  institutionCode: string,
  recordType: RegistrationRecordType,
  year: number,
  sequenceNumber: number
): string {
  return `${institutionCode}/${recordType}/${year}/${String(sequenceNumber).padStart(3, '0')}`;
}

function parseRegistrationNumber(registrationNumber: string) {
  const match = /^([A-Z]{3,5})\/([A-Z]+)\/(\d{4})\/(\d+)$/.exec(
    registrationNumber.trim().toUpperCase()
  );
  if (!match) return null;

  const [, institutionCode, type, yearText, sequenceText] = match;
  const recordType = type as RegistrationRecordType;
  const year = Number(yearText);
  const sequenceNumber = Number(sequenceText);
  if (
    !VALID_RECORD_TYPES.has(recordType) ||
    year < 2000 ||
    year > 2100 ||
    sequenceNumber < 1
  ) {
    return null;
  }
  return { institutionCode, recordType, year, sequenceNumber };
}

async function hydrateIssuancesFromAccounts(): Promise<RegistrationIssuanceRecord[]> {
  const store = getDb();
  const records = (store.registrationIssuances ??= []);
  const knownNumbers = new Set(
    records.map((record) => record.registrationNumber.toUpperCase())
  );
  const candidates = [
    ...store.staffAccounts.map((account) => ({
      id: account.id,
      registrationNumber: account.employeeNumber,
      recipientName: account.fullName,
      identifierReference: account.email,
      department: account.department,
      programmeOrRole: account.roleTitle,
      campus: account.campus,
      issuedBy: account.roleTitle,
      issuedAt: account.updatedAt,
    })),
    ...store.studentAccounts.map((account) => ({
      id: account.id,
      registrationNumber: account.admissionNumber,
      recipientName: account.fullName,
      identifierReference: account.email,
      department: '',
      programmeOrRole: account.programme,
      campus: account.campusName,
      issuedBy: account.createdById,
      issuedAt: account.createdAt,
    })),
    ...store.registrations
      .filter((record) => record.status === 'ACTIVATED' || record.status === 'APPROVED')
      .map((record) => ({
        id: record.id,
        registrationNumber: record.registrationNumber ?? '',
        recipientName: record.fullName,
        identifierReference: record.email,
        department: record.departmentName ?? '',
        programmeOrRole: record.studentDetails?.programme ?? record.assignedRole ?? record.proposedRole,
        campus: record.campusName,
        issuedBy: record.approvedByName ?? record.createdByName,
        issuedAt: record.approvedAt ?? record.createdAt,
      })),
    ...store.admissionApplications
      .filter((record) => record.status === 'REGISTERED' && record.generatedStudentRegNo)
      .map((record) => ({
        id: record.id,
        registrationNumber: record.generatedStudentRegNo ?? '',
        recipientName: record.applicantName,
        identifierReference: record.email,
        department: record.departmentName ?? '',
        programmeOrRole: record.programmeName,
        campus: record.campusName,
        issuedBy: record.approvedByName ?? record.reviewedByName ?? 'Admissions',
        issuedAt: record.updatedAt,
      })),
  ];

  if (isPostgresConfigured()) {
    await ensurePostgresSeeded();
    const profiles = await db.select().from(studentProfiles);
    candidates.push(
      ...profiles.map((profile) => ({
        id: profile.id,
        registrationNumber: profile.registrationNumber,
        recipientName: profile.fullName,
        identifierReference: profile.email,
        department: profile.departmentName ?? '',
        programmeOrRole: profile.programmeName ?? '',
        campus: profile.campusName ?? '',
        issuedBy: 'Student Information System',
        issuedAt: profile.createdAt.toISOString(),
      }))
    );
  }

  let changed = false;
  for (const candidate of candidates) {
    const parsed = parseRegistrationNumber(candidate.registrationNumber);
    if (!parsed || knownNumbers.has(candidate.registrationNumber.toUpperCase())) continue;
    records.push({
      id: `account-${candidate.id}`,
      ...parsed,
      registrationNumber: candidate.registrationNumber,
      recipientName: candidate.recipientName,
      identifierReference: candidate.identifierReference,
      department: candidate.department,
      programmeOrRole: candidate.programmeOrRole,
      campus: candidate.campus,
      issuedBy: candidate.issuedBy,
      issuedAt: candidate.issuedAt,
      status: 'ACTIVE',
    });
    knownNumbers.add(candidate.registrationNumber.toUpperCase());
    changed = true;
  }
  if (changed) saveDb(store);
  return records;
}

function recordVisibleToActor(
  actor: AuthenticatedSessionUser,
  record: RegistrationIssuanceRecord
): boolean {
  if (canManageFullLedger(actor)) return true;
  if (canViewStudentLedger(actor)) {
    return record.recordType === 'STU' || record.recordType === 'CERT';
  }
  return canIssueCertificate(actor) && record.recordType === 'CERT';
}

function redactIdentifier(
  actor: AuthenticatedSessionUser,
  record: RegistrationIssuanceRecord
): RegistrationIssuanceRecord {
  return canManageFullLedger(actor)
    ? record
    : { ...record, identifierReference: 'REDACTED' };
}

export const registrationIssuancesService = {
  async list(
    actor: AuthenticatedSessionUser,
    recordType?: RegistrationRecordType
  ): Promise<RegistrationIssuanceRecord[]> {
    const records = await hydrateIssuancesFromAccounts();
    const filtered = records.filter(
      (record) =>
        (!recordType || record.recordType === recordType) &&
        recordVisibleToActor(actor, record)
    );
    if (
      filtered.length === 0 &&
      !canManageFullLedger(actor) &&
      !canViewStudentLedger(actor) &&
      !canIssueCertificate(actor)
    ) {
      throw new RegistrationHttpError(403, 'Access denied to the central issuance register.');
    }
    return filtered
      .map((record) => redactIdentifier(actor, record))
      .sort((a, b) => b.issuedAt.localeCompare(a.issuedAt));
  },

  async getSequenceSummary(
    actor: AuthenticatedSessionUser,
    year: number,
    institutionCode: string
  ) {
    const fullAdmin = canManageFullLedger(actor);
    const studentView = canViewStudentLedger(actor);
    const certIssue = canIssueCertificate(actor);
    if (!fullAdmin && !studentView && !certIssue) {
      throw new RegistrationHttpError(
        403,
        'Access denied to the central issuance register sequence summary.'
      );
    }
    const allowedTypes = Array.from(VALID_RECORD_TYPES).filter((type) => {
      if (fullAdmin) return true;
      if (studentView && (type === 'STU' || type === 'CERT' || type === 'EXAM')) return true;
      return certIssue && type === 'CERT';
    });
    const records = await hydrateIssuancesFromAccounts();
    return allowedTypes.map((type) => {
      const currentSequence = records
        .filter(
          (record) =>
            record.recordType === type &&
            record.year === year &&
            record.institutionCode === institutionCode
        )
        .reduce((max, record) => Math.max(max, record.sequenceNumber), 0);
      return {
        type,
        year,
        currentSequence,
        nextSequence: currentSequence + 1,
        nextRegistrationNumber: buildRegistrationNumber(
          institutionCode,
          type,
          year,
          currentSequence + 1
        ),
        totalIssued: records.filter(
          (record) =>
            record.recordType === type &&
            record.year === year &&
            record.institutionCode === institutionCode
        ).length,
      };
    });
  },

  async issue(actor: AuthenticatedSessionUser, rawInput: RegistrationIssuanceInput) {
    const input = validateInput(rawInput);
    if (
      input.recordType === 'CERT'
        ? !canIssueCertificate(actor)
        : !canManageFullLedger(actor)
    ) {
      throw new RegistrationHttpError(
        403,
        input.recordType === 'CERT'
          ? 'Certificate issuance permission is required.'
          : 'Only an authorized Super Administrator can issue this registration number.'
      );
    }
    return serializeIssuance(async () => {
      const store = getDb();
      const records = (store.registrationIssuances ??= []);
      const sequenceFloor = getNextSequence(
        await hydrateIssuancesFromAccounts(),
        input.recordType,
        input.year,
        input.institutionCode
      ) - 1;
      let sequenceNumber: number;
      if (isPostgresConfigured() && !isTestRunnerEnvironment()) {
        await ensurePostgresSeeded();
        const sequenceKey = `ISSUANCE:${input.institutionCode}:${input.recordType}`;
        const [sequence] = await db.transaction(async (tx) =>
          tx
            .insert(registrationNumberSequences)
            .values({
              category: sequenceKey,
              academicYear: input.year,
              lastSequence: sequenceFloor + 1,
            })
            .onConflictDoUpdate({
              target: [
                registrationNumberSequences.category,
                registrationNumberSequences.academicYear,
              ],
              set: {
                lastSequence: sql`greatest(${registrationNumberSequences.lastSequence}, ${sequenceFloor}) + 1`,
                updatedAt: new Date(),
              },
            })
            .returning({ lastSequence: registrationNumberSequences.lastSequence })
        );
        sequenceNumber = sequence.lastSequence;
      } else {
        sequenceNumber = sequenceFloor + 1;
      }
      const now = new Date().toISOString();
      const issued: RegistrationIssuanceRecord = {
        id: `iss-${crypto.randomUUID()}`,
        registrationNumber: buildRegistrationNumber(
          input.institutionCode,
          input.recordType,
          input.year,
          sequenceNumber
        ),
        institutionCode: input.institutionCode,
        recordType: input.recordType,
        year: input.year,
        sequenceNumber,
        recipientName: input.recipientName,
        identifierReference: input.identifierReference,
        department: String(rawInput.department ?? '').trim(),
        programmeOrRole: String(rawInput.programmeOrRole ?? '').trim(),
        campus: String(rawInput.campus ?? '').trim(),
        issuedBy: actor.fullName,
        issuedAt: now,
        status: 'ACTIVE',
      };
      records.unshift(issued);
      saveDb(store);
      return issued;
    });
  },

  async verify(actor: AuthenticatedSessionUser, registrationNumber: string) {
    const parsed = parseRegistrationNumber(registrationNumber);
    const records = await hydrateIssuancesFromAccounts();
    const record = records.find(
      (item) =>
        item.registrationNumber.toUpperCase() === registrationNumber.trim().toUpperCase() &&
        recordVisibleToActor(actor, item)
    );
    return {
      isValid: Boolean(parsed),
      foundInLedger: Boolean(record),
      parsed,
      record: record ? redactIdentifier(actor, record) : null,
      error: parsed ? undefined : 'Registration number does not match the official format.',
    };
  },

  recordCommittedStudents(
    actor: AuthenticatedSessionUser,
    committed: Array<{
      id: string;
      registrationNumber: string;
      fullName: string;
      email: string;
      programmeName: string;
      campusName: string;
      intakeName: string;
      issuedAt: string;
    }>
  ) {
    if (
      actor.role !== 'ADMIN' &&
      !actor.registrationPermissions.includes(REGISTRATION_PERMISSIONS.IMPORT) &&
      !actor.permissions.includes(STAFF_PERMISSIONS.REGISTRATION_MANAGE)
    ) {
      throw new RegistrationHttpError(
        403,
        'Registration import permission is required to record committed student numbers.'
      );
    }
    const db = getDb();
    const records = (db.registrationIssuances ??= []);
    const added: RegistrationIssuanceRecord[] = [];

    for (const student of committed) {
      const parsed = parseRegistrationNumber(student.registrationNumber);
      if (!parsed || parsed.recordType !== 'STU') {
        throw new RegistrationHttpError(
          400,
          `Invalid student registration number: ${student.registrationNumber}.`
        );
      }
      if (
        records.some(
          (record) =>
            record.registrationNumber.toUpperCase() ===
            student.registrationNumber.toUpperCase()
        )
      ) {
        continue;
      }
      const record: RegistrationIssuanceRecord = {
        id: `iss-bulk-${student.id}`,
        registrationNumber: student.registrationNumber,
        institutionCode: parsed.institutionCode,
        recordType: parsed.recordType,
        year: parsed.year,
        sequenceNumber: parsed.sequenceNumber,
        recipientName: student.fullName,
        identifierReference: student.email,
        department: 'Academic Registry & Student Records',
        programmeOrRole: student.programmeName,
        campus: student.campusName,
        issuedBy: actor.fullName,
        issuedAt: student.issuedAt || new Date().toISOString(),
        status: 'ACTIVE',
      };
      records.unshift(record);
      added.push(record);
    }

    if (added.length > 0) saveDb(db);
    return added;
  },
};
