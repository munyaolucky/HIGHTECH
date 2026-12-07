import crypto from 'node:crypto';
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

export const registrationIssuancesService = {
  list(actor: AuthenticatedSessionUser): RegistrationIssuanceRecord[] {
    requireSuperAdmin(actor);
    return [...(getDb().registrationIssuances ?? [])].sort((a, b) =>
      b.issuedAt.localeCompare(a.issuedAt)
    );
  },

  getSequenceSummary(
    actor: AuthenticatedSessionUser,
    year: number,
    institutionCode: string
  ) {
    requireSuperAdmin(actor);
    const records = getDb().registrationIssuances ?? [];
    return Array.from(VALID_RECORD_TYPES, (type) => {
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

  issue(actor: AuthenticatedSessionUser, rawInput: RegistrationIssuanceInput) {
    requireSuperAdmin(actor);
    const input = validateInput(rawInput);
    const db = getDb();
    const records = (db.registrationIssuances ??= []);
    const sequenceNumber = getNextSequence(
      records,
      input.recordType,
      input.year,
      input.institutionCode
    );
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
    saveDb(db);
    return issued;
  },

  verify(actor: AuthenticatedSessionUser, registrationNumber: string) {
    requireSuperAdmin(actor);
    const parsed = parseRegistrationNumber(registrationNumber);
    const record = (getDb().registrationIssuances ?? []).find(
      (item) =>
        item.registrationNumber.toUpperCase() === registrationNumber.trim().toUpperCase()
    );
    return {
      isValid: Boolean(parsed),
      foundInLedger: Boolean(record),
      parsed,
      record: record ?? null,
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
      !actor.registrationPermissions.includes(REGISTRATION_PERMISSIONS.IMPORT)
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
