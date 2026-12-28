import crypto from 'node:crypto';
import { sql } from 'drizzle-orm';
import { db, isPostgresConfigured } from '../../../src/db/index.ts';
import { registrationNumberSequences } from '../../../src/db/schema.ts';
import { getDb, saveDb } from '../../data/store.ts';
import { ensurePostgresSeeded } from '../../lib/pg-sync.ts';

export const PROGRAMME_CODES = new Set([
  'ICT',
  'CSC',
  'BUS',
  'ACC',
  'HRM',
  'AI',
  'DS',
  'CYB',
  'NET',
  'CPA',
  'ATD',
  'GEN',
]);

export interface RegistrationNumberInput {
  programmeCode?: string;
  programmeName?: string;
  admissionYear?: number;
}

const PROGRAMME_NAME_PATTERNS: Array<[RegExp, string]> = [
  [/\bcyber|security|infosec\b/i, 'CYB'],
  [/\bnetwork|cisco|ccna|routing\b/i, 'NET'],
  [/\bdata\s*science|analytics|big\s*data\b/i, 'DS'],
  [/\bartificial\s*intelligence|\bmachine\s*learning|\bAI\b/i, 'AI'],
  [/\bcomputer\s*science|\bCSC\b|\bsoftware\s*eng/i, 'CSC'],
  [/\bICT\b|\bDICT\b|\binformation\s*(communication\s*)?technology|\bcomputing\b/i, 'ICT'],
  [/\bCPA\b|\bcertified\s*public\s*account/i, 'CPA'],
  [/\bATD\b|\baccounting\s*technician/i, 'ATD'],
  [/\baccount/i, 'ACC'],
  [/\bhuman\s*resource|\bHRM\b/i, 'HRM'],
  [/\bbusiness|\bmanagement|\bcommerce|\bmarketing|\bsupply\s*chain|\bBUS\b/i, 'BUS'],
];

export function inferProgrammeCode(programmeName?: string | null): string {
  const raw = String(programmeName ?? '').trim();
  if (!raw) return 'GEN';
  const upper = raw.toUpperCase();
  if (PROGRAMME_CODES.has(upper)) return upper;

  for (const [pattern, code] of PROGRAMME_NAME_PATTERNS) {
    if (pattern.test(raw)) return code;
  }
  return 'GEN';
}

export function normalizeProgrammeCode(code: string): string {
  const normalized = code.trim().toUpperCase();
  if (!PROGRAMME_CODES.has(normalized)) {
    throw new Error(`Invalid programme registration code "${code}".`);
  }
  return normalized;
}

export async function generateRegistrationNumber(
  input: RegistrationNumberInput = {}
): Promise<string> {
  const year = input.admissionYear ?? new Date().getFullYear();
  if (!Number.isInteger(year) || year < 2020 || year > 2100) {
    throw new Error('Invalid admission year.');
  }

  const code = input.programmeCode
    ? normalizeProgrammeCode(input.programmeCode)
    : inferProgrammeCode(input.programmeName);

  if (isPostgresConfigured()) {
    await ensurePostgresSeeded();

    return db.transaction(async (tx) => {
      const rows = await tx
        .insert(registrationNumberSequences)
        .values({
          category: `STU_${code}`,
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
        .returning({
          sequence: registrationNumberSequences.lastSequence,
        });

      const sequence = rows[0]?.sequence;
      if (!sequence) {
        throw new Error('Could not allocate registration sequence.');
      }

      return `HIC/${year}/${code}/${String(sequence).padStart(4, '0')}`;
    });
  }

  // Local store fallback for offline dev and isolated unit tests
  const store = getDb() as ReturnType<typeof getDb> & {
    regNoByCategory?: Record<string, number>;
  };
  if (!store.regNoByCategory) {
    store.regNoByCategory = {};
  }
  const key = `STU_${code}_${year}`;
  const next = (store.regNoByCategory[key] ?? 0) + 1;
  store.regNoByCategory[key] = next;
  store.sequences.studentSeq = Math.max(store.sequences.studentSeq + 1, next);
  saveDb(store);

  return `HIC/${year}/${code}/${String(next).padStart(4, '0')}`;
}

export function createApplicationNumber(year = new Date().getFullYear()): string {
  return `APP/${year}/${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
}

export interface CampusRegistrationNumberInput {
  institutionCode?: string;
  campusCode: string;
  year: number;
  sequence: number;
  sequenceLength?: number;
}

export interface ParsedRegistrationNumber {
  institutionCode: string;
  campusCode: string | null;
  programmeCode: string | null;
  year: number;
  sequence: number;
  raw: string;
}

/**
 * Formats a campus-scoped registration number, e.g. HIC/NRB/2027/00001.
 * Keeps existing HIC/{YEAR}/{PROG}/{SEQ} format intact for backwards compatibility.
 */
export function formatCampusRegistrationNumber(input: CampusRegistrationNumberInput): string {
  const inst = (input.institutionCode ?? 'HIC').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  const campus = input.campusCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!inst || inst.length < 2 || inst.length > 8) {
    throw new Error('Institution code must be 2 to 8 alphanumeric characters.');
  }
  if (!campus || campus.length < 2 || campus.length > 8) {
    throw new Error('Campus code must be 2 to 8 alphanumeric characters.');
  }
  if (!Number.isInteger(input.year) || input.year < 2000 || input.year > 2200) {
    throw new Error('Registration year must be between 2000 and 2200.');
  }
  if (!Number.isInteger(input.sequence) || input.sequence < 1) {
    throw new Error('Registration sequence must be a positive integer.');
  }
  const width = Math.min(Math.max(input.sequenceLength ?? 5, 4), 10);
  return `${inst}/${campus}/${input.year}/${String(input.sequence).padStart(width, '0')}`;
}

/**
 * Parses either campus-scoped (`HIC/NRB/2027/00001`), programme-scoped
 * (`HIC/2026/ICT/0001`), or legacy (`HCA/STU/2026/0001`) registration numbers.
 */
export function parseRegistrationNumber(value: string): ParsedRegistrationNumber | null {
  const raw = String(value ?? '').trim().toUpperCase();
  if (!raw) return null;

  // Format A: HIC/{CAMPUS}/{YEAR}/{SEQ}
  const campusMatch = /^([A-Z0-9]{2,8})\/([A-Z0-9]{2,8})\/(\d{4})\/(\d{3,10})$/.exec(raw);
  if (campusMatch) {
    const year = Number(campusMatch[3]);
    const sequence = Number(campusMatch[4]);
    if (year >= 2000 && year <= 2200 && sequence >= 1) {
      return {
        institutionCode: campusMatch[1],
        campusCode: campusMatch[2],
        programmeCode: null,
        year,
        sequence,
        raw,
      };
    }
  }

  // Format B: HIC/{YEAR}/{PROGRAMME}/{SEQ}
  const progMatch = /^([A-Z0-9]{2,8})\/(\d{4})\/([A-Z0-9]{2,8})\/(\d{3,10})$/.exec(raw);
  if (progMatch) {
    const year = Number(progMatch[2]);
    const sequence = Number(progMatch[4]);
    if (year >= 2000 && year <= 2200 && sequence >= 1) {
      return {
        institutionCode: progMatch[1],
        campusCode: null,
        programmeCode: progMatch[3],
        year,
        sequence,
        raw,
      };
    }
  }

  return null;
}

