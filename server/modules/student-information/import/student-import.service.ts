import crypto from 'node:crypto';
import type { PortalDatabase } from '../../../data/store.ts';
import { resolveStudentDirectory } from '../student-information.search.ts';
import {
  ensureSisSlice,
  type SisImportBatchRecord,
} from '../student-information.types.ts';
import { MAX_BULK_IMPORT_ROWS } from '../student-information.validation.ts';

export interface ParsedStudentImportRow {
  rowNumber: number;
  registrationNumber: string;
  fullName: string;
  email: string;
  phoneNumber: string;
  campusId: string;
  programmeId: string;
  programmeName: string;
  intake: string;
}

export interface ImportRowValidation {
  rowNumber: number;
  registrationNumber: string;
  fullName: string;
  status: 'VALID' | 'DUPLICATE' | 'ERROR';
  message: string;
}

export interface ImportPreviewResult {
  totalRows: number;
  validCount: number;
  duplicateCount: number;
  errorCount: number;
  rows: ImportRowValidation[];
}

export class SisImportError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
  }
}

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

export function parseStudentImportCsv(csvText: string): ParsedStudentImportRow[] {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) {
    throw new SisImportError('CSV must include a header row and at least one student row.');
  }
  const dataLines = lines.slice(1);
  if (dataLines.length > MAX_BULK_IMPORT_ROWS) {
    throw new SisImportError(
      `Bulk import exceeds maximum limit of ${MAX_BULK_IMPORT_ROWS} rows per batch.`
    );
  }

  const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, ''));
  const colIndex = (candidates: string[]) =>
    headers.findIndex((h) => candidates.includes(h));

  const regIdx = colIndex(['registrationnumber', 'regno', 'studentno', 'studentid']);
  const nameIdx = colIndex(['fullname', 'name', 'studentname']);
  const emailIdx = colIndex(['email', 'emailaddress']);
  const phoneIdx = colIndex(['phone', 'phonenumber', 'mobile']);
  const campusIdx = colIndex(['campusid', 'campus']);
  const progIdIdx = colIndex(['programmeid', 'courseid', 'programid']);
  const progNameIdx = colIndex(['programmename', 'programme', 'coursename', 'course']);
  const intakeIdx = colIndex(['intake', 'cohort']);

  if (regIdx < 0 || nameIdx < 0) {
    throw new SisImportError(
      'CSV header must include registrationNumber (or regNo) and fullName (or name) columns.'
    );
  }

  return dataLines.map((line, idx) => {
    const cols = parseCsvLine(line);
    return {
      rowNumber: idx + 2,
      registrationNumber: (cols[regIdx] ?? '').trim().toUpperCase(),
      fullName: (cols[nameIdx] ?? '').trim(),
      email: emailIdx >= 0 ? (cols[emailIdx] ?? '').trim().toLowerCase() : '',
      phoneNumber: phoneIdx >= 0 ? (cols[phoneIdx] ?? '').trim() : '',
      campusId: campusIdx >= 0 ? (cols[campusIdx] ?? '').trim() || 'cmp-nairobi' : 'cmp-nairobi',
      programmeId: progIdIdx >= 0 ? (cols[progIdIdx] ?? '').trim() || 'prog-general' : 'prog-general',
      programmeName: progNameIdx >= 0 ? (cols[progNameIdx] ?? '').trim() : '',
      intake: intakeIdx >= 0 ? (cols[intakeIdx] ?? '').trim() || 'September 2026' : 'September 2026',
    };
  });
}

export function previewStudentImport(
  store: PortalDatabase,
  csvText: string
): ImportPreviewResult {
  const parsed = parseStudentImportCsv(csvText);
  const existingRegs = new Set(
    resolveStudentDirectory(store).map((s) => s.registrationNumber.toUpperCase())
  );
  const seenInBatch = new Set<string>();

  const rows: ImportRowValidation[] = parsed.map((row) => {
    if (!row.registrationNumber || !row.fullName) {
      return {
        rowNumber: row.rowNumber,
        registrationNumber: row.registrationNumber,
        fullName: row.fullName,
        status: 'ERROR',
        message: 'Registration number and full name are required.',
      };
    }
    if (row.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(row.email)) {
      return {
        rowNumber: row.rowNumber,
        registrationNumber: row.registrationNumber,
        fullName: row.fullName,
        status: 'ERROR',
        message: 'Invalid email address format.',
      };
    }
    if (existingRegs.has(row.registrationNumber)) {
      return {
        rowNumber: row.rowNumber,
        registrationNumber: row.registrationNumber,
        fullName: row.fullName,
        status: 'DUPLICATE',
        message: 'Existing student registration number — will be skipped (no overwrite).',
      };
    }
    if (seenInBatch.has(row.registrationNumber)) {
      return {
        rowNumber: row.rowNumber,
        registrationNumber: row.registrationNumber,
        fullName: row.fullName,
        status: 'DUPLICATE',
        message: 'Duplicate registration number within this CSV batch.',
      };
    }
    seenInBatch.add(row.registrationNumber);
    return {
      rowNumber: row.rowNumber,
      registrationNumber: row.registrationNumber,
      fullName: row.fullName,
      status: 'VALID',
      message: 'Ready to import.',
    };
  });

  return {
    totalRows: rows.length,
    validCount: rows.filter((r) => r.status === 'VALID').length,
    duplicateCount: rows.filter((r) => r.status === 'DUPLICATE').length,
    errorCount: rows.filter((r) => r.status === 'ERROR').length,
    rows,
  };
}

export function confirmStudentImport(
  store: PortalDatabase,
  input: {
    batchId: string;
    csvText: string;
    actorId: string;
    actorName: string;
  }
): { batch: SisImportBatchRecord; idempotentReplay: boolean } {
  const batchId = input.batchId.trim();
  if (!batchId) throw new SisImportError('importBatchId is required for idempotent confirmation.');

  const slice = ensureSisSlice(store);
  const previousBatch = slice.importBatches.find((b) => b.batchId === batchId);
  if (previousBatch) {
    return { batch: previousBatch, idempotentReplay: true };
  }

  const parsed = parseStudentImportCsv(input.csvText);
  const existingRegs = new Set(
    resolveStudentDirectory(store).map((s) => s.registrationNumber.toUpperCase())
  );
  const seenInBatch = new Set<string>();
  const now = new Date().toISOString();

  let createdCount = 0;
  let skippedCount = 0;
  let errorCount = 0;

  for (const row of parsed) {
    if (!row.registrationNumber || !row.fullName) {
      errorCount++;
      continue;
    }
    if (row.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(row.email)) {
      errorCount++;
      continue;
    }
    if (existingRegs.has(row.registrationNumber) || seenInBatch.has(row.registrationNumber)) {
      skippedCount++;
      continue;
    }
    seenInBatch.add(row.registrationNumber);

    const key = `sis-imp-${crypto.randomBytes(6).toString('hex')}`;
    const prog = store.programmes.find((p) => p.id === row.programmeId);
    slice.studentOverrides[key] = {
      studentKey: key,
      registrationNumber: row.registrationNumber,
      fullName: row.fullName,
      status: 'ACTIVE',
      phoneNumber: row.phoneNumber || undefined,
      email: row.email || undefined,
      campusId: row.campusId,
      programmeId: row.programmeId,
      programmeName: row.programmeName || prog?.name || row.programmeId,
      intake: row.intake,
      updatedAt: now,
    };
    slice.statusHistory.unshift({
      id: `sthist-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      studentKey: key,
      registrationNumber: row.registrationNumber,
      previousStatus: null,
      newStatus: 'ACTIVE',
      action: 'INITIAL',
      reason: `Imported via batch ${batchId}`,
      actorId: input.actorId,
      actorName: input.actorName,
      effectiveAt: now,
    });
    createdCount++;
  }

  const batch: SisImportBatchRecord = {
    batchId,
    importedById: input.actorId,
    importedByName: input.actorName,
    totalRows: parsed.length,
    createdCount,
    skippedCount,
    errorCount,
    createdAt: now,
  };
  slice.importBatches.unshift(batch);
  slice.auditLogs.unshift({
    id: `sisaud-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
    action: 'BULK_IMPORT_CONFIRMED',
    detail: `Batch ${batchId}: ${createdCount} created, ${skippedCount} skipped, ${errorCount} invalid.`,
    actorId: input.actorId,
    actorName: input.actorName,
    createdAt: now,
  });

  return { batch, idempotentReplay: false };
}
