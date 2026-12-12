import crypto from 'node:crypto';
import { and, eq, sql } from 'drizzle-orm';
import { readSheet } from 'read-excel-file/node';
import { db, isPostgresConfigured } from '../../../src/db/index.ts';
import {
  admissionsApplications,
  campuses,
  departments,
  programmes as pgProgrammes,
  registrationNumberSequences,
  studentGuardians,
  studentProfiles,
  studentStatusHistory,
  users,
} from '../../../src/db/schema.ts';
import { getDb, saveDb } from '../../data/store.ts';
import { appendStaffAuditLog } from '../../lib/auditContract.ts';
import { hashPasswordArgon2id } from '../../lib/crypto.ts';

export interface BulkSpreadsheetInput {
  csvText?: string;
  fileBase64?: string;
  fileName?: string;
  matrix?: unknown[][];
}

export interface BulkValidationOptions {
  allowedCampusCheck?: (campusId: string, campusName: string) => boolean;
}

export interface BulkCommitOptions extends BulkValidationOptions {
  createAdmissionEntries?: boolean;
  sourceLabel?: string;
}

export interface BulkStudentRowPreview {
  rowNumber: number;
  valid: boolean;
  status: 'VALID' | 'WARNING' | 'ERROR';
  errors: string[];
  warnings: string[];
  previewRegistrationNumber: string | null;
  data: {
    fullName: string;
    email: string;
    phoneNumber: string;
    nationalId: string;
    gender: string;
    campusId: string;
    campusName: string;
    departmentId: string;
    departmentName: string;
    programmeId: string;
    programmeName: string;
    intakeName: string;
    studyMode: string;
    meanGrade: string;
    guardianName: string;
    guardianPhone: string;
    guardianEmail: string;
  };
}

export interface BulkValidationResult {
  summary: {
    totalRows: number;
    validCount: number;
    errorCount: number;
    warningCount: number;
    year: number;
    fileType: 'XLSX' | 'XML_EXCEL' | 'TSV' | 'CSV' | 'GRID';
    fileName?: string;
  };
  rows: BulkStudentRowPreview[];
  allowedCampuses: Array<{ id: string; code: string; name: string }>;
  allowedProgrammes: Array<{ id: string; code: string; title: string }>;
}

export interface BulkImportCommitResult {
  importedCount: number;
  skippedCount: number;
  year: number;
  createdStudents: Array<{
    id: string;
    registrationNumber: string;
    applicationNumber?: string;
    fullName: string;
    email: string;
    programmeName: string;
    campusName: string;
    intakeName: string;
    meanGrade?: string;
    status: string;
    issuedAt: string;
  }>;
  errors: Array<{ rowNumber: number; fullName: string; email: string; errors: string[] }>;
}

const VALID_GENDERS = new Set(['MALE', 'FEMALE', 'OTHER', 'NOT_SPECIFIED']);
const VALID_STUDY_MODES = new Set(['FULL_TIME', 'PART_TIME', 'EVENING', 'ONLINE']);
const VALID_KCSE_GRADES = new Set([
  'A',
  'A-',
  'B+',
  'B',
  'B-',
  'C+',
  'C',
  'C-',
  'D+',
  'D',
  'D-',
  'E',
]);

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const MAX_TEXT_CHARS = 2 * 1024 * 1024;
const MAX_BATCH_ROWS = 500;

function normalizeHeaderKey(raw: string): string {
  return raw.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
}

function formatCellValue(val: unknown): string {
  if (val === null || val === undefined) return '';
  if (val instanceof Date) {
    if (Number.isNaN(val.getTime())) return '';
    return val.toISOString().slice(0, 10);
  }
  return String(val).trim();
}

function detectDelimiter(text: string): ',' | '\t' {
  const firstNonEmpty = text
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .find((line) => line.trim().length > 0);
  if (!firstNonEmpty) return ',';
  const tabs = (firstNonEmpty.match(/\t/g) ?? []).length;
  const commas = (firstNonEmpty.match(/,/g) ?? []).length;
  return tabs > 0 && tabs >= commas ? '\t' : ',';
}

function parseDelimitedMatrix(text: string, delimiter: ',' | '\t'): string[][] {
  const cleaned = text.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    const next = cleaned[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(cell.trim());
      if (row.some((c) => c.length > 0)) rows.push(row);
      row = [];
      cell = '';
      i += 1;
    } else if (ch === '\n' || ch === '\r') {
      row.push(cell.trim());
      if (row.some((c) => c.length > 0)) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }

  row.push(cell.trim());
  if (row.some((c) => c.length > 0)) rows.push(row);

  return rows;
}

function unescapeXmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'");
}

function parseSpreadsheetXmlMatrix(xmlText: string): string[][] {
  if (/<!DOCTYPE|<!ENTITY/i.test(xmlText)) {
    throw new Error('Unsafe XML declarations are not permitted in uploaded spreadsheets.');
  }

  const rows: string[][] = [];
  const rowRegex = /<(?:[a-zA-Z0-9_]+:)?Row\b[^>]*>([\s\S]*?)<\/(?:[a-zA-Z0-9_]+:)?Row>/gi;
  const cellRegex = /<(?:[a-zA-Z0-9_]+:)?Cell\b([^>]*)>([\s\S]*?)<\/(?:[a-zA-Z0-9_]+:)?Cell>/gi;
  const dataRegex = /<(?:[a-zA-Z0-9_]+:)?Data\b[^>]*>([\s\S]*?)<\/(?:[a-zA-Z0-9_]+:)?Data>/i;

  let rowMatch: RegExpExecArray | null;
  while ((rowMatch = rowRegex.exec(xmlText)) !== null) {
    const rowBody = rowMatch[1];
    const rowCells: string[] = [];
    let colIdx = 0;

    cellRegex.lastIndex = 0;
    let cellMatch: RegExpExecArray | null;
    while ((cellMatch = cellRegex.exec(rowBody)) !== null) {
      const attrs = cellMatch[1] ?? '';
      const indexMatch = attrs.match(/(?:ss:)?Index="(\d+)"/i);
      if (indexMatch) {
        const targetIdx = Math.max(0, Number.parseInt(indexMatch[1], 10) - 1);
        while (colIdx < targetIdx) {
          rowCells.push('');
          colIdx += 1;
        }
      }
      const dataMatch = cellMatch[2].match(dataRegex);
      const val = dataMatch ? unescapeXmlEntities(dataMatch[1]).trim() : '';
      rowCells.push(val);
      colIdx += 1;
    }

    if (rowCells.some((c) => c.length > 0)) {
      rows.push(rowCells);
    }
  }

  return rows;
}

export async function parseSpreadsheetInput(input: BulkSpreadsheetInput): Promise<{
  matrix: string[][];
  fileType: 'XLSX' | 'XML_EXCEL' | 'TSV' | 'CSV' | 'GRID';
  fileName?: string;
}> {
  if (Array.isArray(input.matrix) && input.matrix.length > 0) {
    const cleaned = input.matrix
      .map((row) => (Array.isArray(row) ? row.map((cell) => formatCellValue(cell)) : []))
      .filter((row) => row.some((cell) => cell.length > 0));
    return { matrix: cleaned, fileType: 'GRID', fileName: input.fileName };
  }

  if (typeof input.fileBase64 === 'string' && input.fileBase64.trim().length > 0) {
    const raw = input.fileBase64.trim();
    const commaIdx = raw.indexOf(',');
    const b64 = raw.startsWith('data:') && commaIdx >= 0 ? raw.slice(commaIdx + 1) : raw;
    const buffer = Buffer.from(b64, 'base64');

    if (buffer.length === 0) {
      throw new Error('Uploaded spreadsheet file appears to be empty.');
    }
    if (buffer.length > MAX_UPLOAD_BYTES) {
      throw new Error('Uploaded file exceeds maximum allowed size of 5 MB.');
    }

    // Check legacy binary BIFF8 .xls magic bytes (D0 CF 11 E0)
    if (
      buffer.length >= 4 &&
      buffer[0] === 0xd0 &&
      buffer[1] === 0xcf &&
      buffer[2] === 0x11 &&
      buffer[3] === 0xe0
    ) {
      throw new Error(
        'Legacy binary Excel (.xls) files are not supported directly. Please save the workbook as .xlsx or CSV (UTF-8) in Excel and upload again.'
      );
    }

    // ZIP signature (PK\x03\x04) => OOXML .xlsx workbook
    const isZip =
      buffer.length >= 4 &&
      buffer[0] === 0x50 &&
      buffer[1] === 0x4b &&
      buffer[2] === 0x03 &&
      buffer[3] === 0x04;
    const lowerName = (input.fileName ?? '').toLowerCase();

    if (isZip || lowerName.endsWith('.xlsx')) {
      if (!isZip) {
        throw new Error('The uploaded .xlsx file is not a valid OpenXML workbook.');
      }
      let sheetRows: unknown[][];
      try {
        sheetRows = await readSheet(buffer);
      } catch (err) {
        throw new Error(
          err instanceof Error
            ? `Unable to read Excel (.xlsx) worksheet: ${err.message}`
            : 'Unable to parse Excel (.xlsx) workbook.'
        );
      }
      const matrix = sheetRows
        .map((row) => row.map((cell) => formatCellValue(cell)))
        .filter((row) => row.some((cell) => cell.length > 0));
      return { matrix, fileType: 'XLSX', fileName: input.fileName };
    }

    const decodedText = buffer.toString('utf8');
    if (
      decodedText.includes('<Workbook') &&
      (decodedText.includes('<Worksheet') || decodedText.includes('<ss:Worksheet'))
    ) {
      const matrix = parseSpreadsheetXmlMatrix(decodedText);
      return { matrix, fileType: 'XML_EXCEL', fileName: input.fileName };
    }

    const delimiter = detectDelimiter(decodedText);
    const matrix = parseDelimitedMatrix(decodedText, delimiter);
    return {
      matrix,
      fileType: delimiter === '\t' ? 'TSV' : 'CSV',
      fileName: input.fileName,
    };
  }

  const text = typeof input.csvText === 'string' ? input.csvText : '';
  if (!text.trim()) {
    throw new Error('Please upload a CSV/Excel (.xlsx) file or paste student records before validating.');
  }
  if (text.length > MAX_TEXT_CHARS) {
    throw new Error('Pasted spreadsheet data exceeds maximum 2 MB text limit.');
  }

  const delimiter = detectDelimiter(text);
  const matrix = parseDelimitedMatrix(text, delimiter);
  return {
    matrix,
    fileType: delimiter === '\t' ? 'TSV' : 'CSV',
    fileName: input.fileName,
  };
}

function hashNationalId(nationalId: string): string {
  return crypto.createHash('sha256').update(nationalId.trim().toUpperCase()).digest('hex');
}

function extractMaxSeqForYear(regNumbers: Array<string | null>, year: number): number {
  const prefix = `HCA/STU/${year}/`;
  let maxSeq = 0;
  for (const reg of regNumbers) {
    if (!reg) continue;
    const upper = reg.toUpperCase();
    if (!upper.startsWith(prefix)) continue;
    const tail = upper.slice(prefix.length);
    const num = Number.parseInt(tail, 10);
    if (Number.isFinite(num) && num > maxSeq) {
      maxSeq = num;
    }
  }
  return maxSeq;
}

function extractMaxAppSeqForYear(appNumbers: Array<string | null>, year: number): number {
  const prefix = `APP-${year}-`;
  let maxSeq = 108;
  for (const appNo of appNumbers) {
    if (!appNo) continue;
    const upper = appNo.toUpperCase();
    if (!upper.startsWith(prefix)) continue;
    const num = Number.parseInt(upper.slice(prefix.length), 10);
    if (Number.isFinite(num) && num > maxSeq) {
      maxSeq = num;
    }
  }
  return maxSeq;
}

export async function validateBulkStudents(
  input: BulkSpreadsheetInput,
  academicYear: number = 2026,
  options: BulkValidationOptions = {}
): Promise<BulkValidationResult> {
  const safeYear =
    Number.isInteger(academicYear) && academicYear >= 2020 && academicYear <= 2035
      ? academicYear
      : 2026;

  const { matrix, fileType, fileName } = await parseSpreadsheetInput(input);
  if (matrix.length < 2) {
    throw new Error('Spreadsheet must contain a header row and at least one student data row.');
  }
  if (matrix.length - 1 > MAX_BATCH_ROWS) {
    throw new Error(`Maximum ${MAX_BATCH_ROWS} student rows allowed per bulk import batch.`);
  }

  const headers = matrix[0].map(normalizeHeaderKey);
  const findCol = (aliases: string[]) => headers.findIndex((h) => aliases.includes(h));

  const idxName = findCol(['fullname', 'name', 'studentname', 'applicantname', 'recipientname']);
  const idxEmail = findCol(['email', 'emailaddress', 'studentemail', 'applicantemail']);
  const idxPhone = findCol(['phonenumber', 'phone', 'mobile', 'tel', 'contactphone']);
  const idxNationalId = findCol([
    'nationalid',
    'idnumber',
    'nationalidorindex',
    'identifierref',
    'identifierreference',
    'kcseindex',
    'passport',
  ]);
  const idxProgramme = findCol([
    'programme',
    'programmename',
    'programmecode',
    'programmeid',
    'targetprogramme',
    'course',
  ]);
  const idxCampus = findCol(['campus', 'campusname', 'campuscode', 'campusid', 'targetcampus']);
  const idxIntake = findCol(['intake', 'intakename']);
  const idxGender = findCol(['gender', 'sex']);
  const idxMode = findCol(['studymode', 'mode']);
  const idxGrade = findCol(['meangrade', 'kcsegrade', 'kcsemeangrade', 'grade']);
  const idxGuardianName = findCol(['guardianname', 'parentname', 'guardian', 'nextofkin']);
  const idxGuardianPhone = findCol(['guardianphone', 'parentphone', 'guardianmobile', 'nextofkinphone']);
  const idxGuardianEmail = findCol(['guardianemail', 'parentemail']);

  if (idxName === -1 || idxEmail === -1) {
    throw new Error(
      'Header row must include at least "fullName" and "email" columns (e.g. fullName,email,phoneNumber,nationalId,programme,campus,intake,meanGrade,gender,studyMode).'
    );
  }

  const store = getDb();
  const pgEnabled = isPostgresConfigured();

  let pgCampusRows: Array<{ id: string; code: string; name: string }> = [];
  let pgDeptRows: Array<{ id: string; code: string; name: string }> = [];
  let pgProgRows: Array<{ id: string; code: string; title: string; departmentId: string }> = [];
  let existingUsers: Array<{ email: string; regNo: string | null }> = [];
  let existingStudents: Array<{ email: string; regNo: string; nationalIdHash: string | null }> = [];
  let existingApps: Array<{ email: string; nationalIdOrIndex: string; status: string; generatedStudentRegNo: string | null }> = [];
  let pgLastSeq = 0;

  if (pgEnabled) {
    const [cRows, dRows, pRows, uRows, sRows, aRows, seqRows] = await Promise.all([
      db.select({ id: campuses.id, code: campuses.code, name: campuses.name }).from(campuses),
      db.select({ id: departments.id, code: departments.code, name: departments.name }).from(departments),
      db
        .select({
          id: pgProgrammes.id,
          code: pgProgrammes.code,
          title: pgProgrammes.title,
          departmentId: pgProgrammes.departmentId,
        })
        .from(pgProgrammes),
      db.select({ email: users.email, regNo: users.registrationNumber }).from(users),
      db
        .select({
          email: studentProfiles.email,
          regNo: studentProfiles.registrationNumber,
          nationalIdHash: studentProfiles.nationalIdHash,
        })
        .from(studentProfiles),
      db
        .select({
          email: admissionsApplications.email,
          nationalIdOrIndex: admissionsApplications.nationalIdOrIndex,
          status: admissionsApplications.status,
          generatedStudentRegNo: admissionsApplications.generatedStudentRegNo,
        })
        .from(admissionsApplications),
      db
        .select()
        .from(registrationNumberSequences)
        .where(
          and(
            eq(registrationNumberSequences.category, 'STU'),
            eq(registrationNumberSequences.academicYear, safeYear)
          )
        )
        .limit(1),
    ]);
    pgCampusRows = cRows;
    pgDeptRows = dRows;
    pgProgRows = pRows;
    existingUsers = uRows;
    existingStudents = sRows;
    existingApps = aRows;
    pgLastSeq = seqRows[0]?.lastSequence ?? 0;
  }

  const campusList =
    pgCampusRows.length > 0
      ? pgCampusRows
      : store.campuses.map((c) => ({ id: c.id, code: c.code || c.id.toUpperCase(), name: c.name }));

  const deptList =
    pgDeptRows.length > 0
      ? pgDeptRows
      : store.departments.map((d) => ({ id: d.id, code: d.code || d.id.toUpperCase(), name: d.name }));

  const programmeList =
    pgProgRows.length > 0
      ? pgProgRows
      : store.programmes.map((p) => ({
          id: p.id,
          code: p.code || p.id.toUpperCase(),
          title: p.name,
          departmentId: p.departmentId,
        }));

  const defaultCampus = campusList[0] ?? {
    id: 'cmp-nairobi',
    code: 'NBI',
    name: 'Nairobi Main Campus',
  };
  const defaultProgramme = programmeList[0] ?? {
    id: 'prog-dict-l6',
    code: 'DICT-L6',
    title: 'Diploma in Information Communication Technology (Level 6)',
    departmentId: deptList[0]?.id ?? 'dept-computing',
  };

  const existingEmails = new Set<string>();
  const existingRegNos = new Set<string>();
  const existingIdHashes = new Set<string>();
  const existingActiveAppEmails = new Set<string>();
  const existingActiveAppIds = new Set<string>();

  for (const u of existingUsers) {
    existingEmails.add(u.email.toLowerCase());
    if (u.regNo) existingRegNos.add(u.regNo.toUpperCase());
  }
  for (const s of existingStudents) {
    existingEmails.add(s.email.toLowerCase());
    existingRegNos.add(s.regNo.toUpperCase());
    if (s.nationalIdHash) existingIdHashes.add(s.nationalIdHash);
  }
  for (const s of store.studentAccounts) {
    existingEmails.add(s.email.toLowerCase());
    if (s.admissionNumber) existingRegNos.add(s.admissionNumber.toUpperCase());
  }
  for (const r of store.registrations) {
    if (r.category === 'STUDENT' && r.status !== 'REJECTED') {
      existingEmails.add(r.email.toLowerCase());
      if (r.registrationNumber) existingRegNos.add(r.registrationNumber.toUpperCase());
    }
  }

  const allApplications = [...existingApps, ...store.admissionApplications];
  for (const app of allApplications) {
    if (app.generatedStudentRegNo) {
      existingRegNos.add(app.generatedStudentRegNo.toUpperCase());
    }
    if (app.status !== 'REJECTED' && app.status !== 'WITHDRAWN') {
      existingActiveAppEmails.add(app.email.toLowerCase());
      const normAppId = (app.nationalIdOrIndex ?? '').trim().toUpperCase();
      if (normAppId && normAppId !== 'KCSE-PENDING') {
        existingActiveAppIds.add(normAppId);
        existingIdHashes.add(hashNationalId(normAppId));
      }
    }
  }

  const maxExistingSeq = extractMaxSeqForYear(Array.from(existingRegNos), safeYear);
  let seqCursor = Math.max(pgLastSeq, store.sequences.studentSeq ?? 0, maxExistingSeq, 10);

  const seenEmailsInBatch = new Map<string, number>();
  const seenIdsInBatch = new Map<string, number>();
  const rows: BulkStudentRowPreview[] = [];

  for (let i = 1; i < matrix.length; i++) {
    const cells = matrix[i];
    const rowNumber = i + 1;
    const errors: string[] = [];
    const warnings: string[] = [];

    const fullName = (cells[idxName] ?? '').trim();
    const emailRaw = (cells[idxEmail] ?? '').trim();
    const email = emailRaw.toLowerCase();
    const phoneNumber = idxPhone >= 0 ? (cells[idxPhone] ?? '').trim() : '';
    const nationalId = idxNationalId >= 0 ? (cells[idxNationalId] ?? '').trim() : '';
    const programmeRaw = idxProgramme >= 0 ? (cells[idxProgramme] ?? '').trim() : '';
    const campusRaw = idxCampus >= 0 ? (cells[idxCampus] ?? '').trim() : '';
    const intakeRaw = idxIntake >= 0 ? (cells[idxIntake] ?? '').trim() : '';
    const genderRaw = idxGender >= 0 ? (cells[idxGender] ?? '').trim().toUpperCase() : '';
    const modeRaw = idxMode >= 0 ? (cells[idxMode] ?? '').trim().toUpperCase() : '';
    const gradeRaw = idxGrade >= 0 ? (cells[idxGrade] ?? '').trim().toUpperCase() : '';
    const guardianName = idxGuardianName >= 0 ? (cells[idxGuardianName] ?? '').trim() : '';
    const guardianPhone = idxGuardianPhone >= 0 ? (cells[idxGuardianPhone] ?? '').trim() : '';
    const guardianEmail = idxGuardianEmail >= 0 ? (cells[idxGuardianEmail] ?? '').trim().toLowerCase() : '';

    if (fullName.length < 2) {
      errors.push('Full name is required (minimum 2 characters).');
    }

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      errors.push('Valid email address is required.');
    } else {
      const batchFirstRow = seenEmailsInBatch.get(email);
      if (batchFirstRow !== undefined) {
        errors.push(`Duplicate email within batch (matches row #${batchFirstRow}).`);
      } else {
        seenEmailsInBatch.set(email, rowNumber);
      }
      if (existingEmails.has(email)) {
        errors.push('Account with this email already exists in the student registry.');
      } else if (existingActiveAppEmails.has(email)) {
        errors.push('An active or registered admission application already exists for this email.');
      }
    }

    if (phoneNumber && phoneNumber.replace(/[^0-9]/g, '').length < 7) {
      errors.push('Phone number must contain at least 7 digits when provided.');
    }

    if (guardianEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(guardianEmail)) {
      errors.push('Guardian email address is invalid.');
    }

    if (nationalId) {
      const normId = nationalId.toUpperCase();
      const firstIdRow = seenIdsInBatch.get(normId);
      if (firstIdRow !== undefined) {
        errors.push(`Duplicate National ID / Index within batch (matches row #${firstIdRow}).`);
      } else {
        seenIdsInBatch.set(normId, rowNumber);
      }
      const idHash = hashNationalId(nationalId);
      if (existingIdHashes.has(idHash) || existingActiveAppIds.has(normId)) {
        errors.push('National ID / Index already belongs to an existing student or active application.');
      }
    }

    // Campus matching
    let matchedCampus = defaultCampus;
    if (campusRaw) {
      const cLower = campusRaw.toLowerCase();
      const foundCampus = campusList.find(
        (c) =>
          c.id.toLowerCase() === cLower ||
          c.code.toLowerCase() === cLower ||
          c.name.toLowerCase() === cLower ||
          c.name.toLowerCase().includes(cLower)
      );
      if (foundCampus) {
        matchedCampus = foundCampus;
      } else {
        errors.push(
          `Unknown campus "${campusRaw}". Allowed: ${campusList.map((c) => c.name).join(', ')}.`
        );
      }
    } else {
      warnings.push(`Campus blank — defaulted to ${defaultCampus.name}.`);
    }

    if (options.allowedCampusCheck && !options.allowedCampusCheck(matchedCampus.id, matchedCampus.name)) {
      errors.push(`Not authorized to register students for campus "${matchedCampus.name}".`);
    }

    // Programme matching
    let matchedProgramme = defaultProgramme;
    if (programmeRaw) {
      const pLower = programmeRaw.toLowerCase();
      const foundProg = programmeList.find(
        (p) =>
          p.id.toLowerCase() === pLower ||
          p.code.toLowerCase() === pLower ||
          p.title.toLowerCase() === pLower ||
          p.title.toLowerCase().includes(pLower)
      );
      if (foundProg) {
        matchedProgramme = foundProg;
      } else {
        errors.push(
          `Unknown programme "${programmeRaw}". Use code/title e.g. ${programmeList
            .slice(0, 4)
            .map((p) => p.code)
            .join(', ')}.`
        );
      }
    } else {
      warnings.push(`Programme blank — defaulted to ${defaultProgramme.title}.`);
    }

    const matchedDept =
      deptList.find((d) => d.id === matchedProgramme.departmentId) ??
      deptList[0] ?? {
        id: 'dept-computing',
        name: 'School of Computing & Informatics',
      };

    let gender = 'NOT_SPECIFIED';
    if (genderRaw) {
      const normalizedGender =
        genderRaw === 'M' ? 'MALE' : genderRaw === 'F' ? 'FEMALE' : genderRaw;
      if (VALID_GENDERS.has(normalizedGender)) {
        gender = normalizedGender;
      } else {
        warnings.push(`Unrecognized gender "${genderRaw}" — normalized to NOT_SPECIFIED.`);
      }
    }

    let studyMode = 'FULL_TIME';
    if (modeRaw) {
      const normalizedMode = modeRaw.replace(/[\s-]+/g, '_');
      if (VALID_STUDY_MODES.has(normalizedMode)) {
        studyMode = normalizedMode;
      } else {
        warnings.push(`Unrecognized studyMode "${modeRaw}" — defaulted to FULL_TIME.`);
      }
    }

    let meanGrade = 'C+';
    if (gradeRaw) {
      if (VALID_KCSE_GRADES.has(gradeRaw)) {
        meanGrade = gradeRaw;
      } else {
        warnings.push(`Unrecognized meanGrade "${gradeRaw}" — defaulted to C+.`);
      }
    }

    const intakeName = intakeRaw || `September ${safeYear} Intake`;
    const isValid = errors.length === 0;

    let previewRegNo: string | null = null;
    if (isValid) {
      let candidate = '';
      do {
        seqCursor += 1;
        candidate = `HCA/STU/${safeYear}/${String(seqCursor).padStart(4, '0')}`;
      } while (existingRegNos.has(candidate));
      existingRegNos.add(candidate);
      previewRegNo = candidate;
    }

    rows.push({
      rowNumber,
      valid: isValid,
      status: !isValid ? 'ERROR' : warnings.length > 0 ? 'WARNING' : 'VALID',
      errors,
      warnings,
      previewRegistrationNumber: previewRegNo,
      data: {
        fullName,
        email,
        phoneNumber,
        nationalId,
        gender,
        campusId: matchedCampus.id,
        campusName: matchedCampus.name,
        departmentId: matchedDept.id,
        departmentName: matchedDept.name,
        programmeId: matchedProgramme.id,
        programmeName: matchedProgramme.title,
        intakeName,
        studyMode,
        meanGrade,
        guardianName,
        guardianPhone,
        guardianEmail,
      },
    });
  }

  return {
    summary: {
      totalRows: rows.length,
      validCount: rows.filter((r) => r.valid).length,
      errorCount: rows.filter((r) => !r.valid).length,
      warningCount: rows.filter((r) => r.valid && r.warnings.length > 0).length,
      year: safeYear,
      fileType,
      fileName,
    },
    rows,
    allowedCampuses: campusList,
    allowedProgrammes: programmeList.map((p) => ({ id: p.id, code: p.code, title: p.title })),
  };
}

export async function commitBulkStudents(
  actor: { id: string; fullName: string; role?: string; campusId?: string | null },
  input: BulkSpreadsheetInput,
  academicYear: number = 2026,
  commitValidOnly: boolean = false,
  options: BulkCommitOptions = {}
): Promise<BulkImportCommitResult> {
  const validation = await validateBulkStudents(input, academicYear, {
    allowedCampusCheck: options.allowedCampusCheck,
  });

  if (validation.summary.totalRows === 0 || validation.summary.validCount === 0) {
    throw new Error('No valid student rows available to commit.');
  }

  if (validation.summary.errorCount > 0 && !commitValidOnly) {
    throw new Error(
      `Validation found ${validation.summary.errorCount} error row(s). Fix them or enable "Commit valid rows only".`
    );
  }

  const validRows = validation.rows.filter((r) => r.valid);
  const errorRows = validation.rows
    .filter((r) => !r.valid)
    .map((r) => ({
      rowNumber: r.rowNumber,
      fullName: r.data.fullName,
      email: r.data.email,
      errors: r.errors,
    }));

  const initialSecret =
    process.env.SEED_DEFAULT_PASSWORD && process.env.SEED_DEFAULT_PASSWORD.length >= 12
      ? process.env.SEED_DEFAULT_PASSWORD
      : crypto.randomBytes(24).toString('base64url');
  const defaultPass = await hashPasswordArgon2id(initialSecret);
  const year = validation.summary.year;
  const now = new Date();
  const nowIso = now.toISOString();
  const store = getDb();
  const createAdmissionEntries = Boolean(options.createAdmissionEntries);
  const sourceLabel = options.sourceLabel ?? (createAdmissionEntries ? 'Admissions Bulk Registration Upload' : 'Registrar Bulk CSV Import');

  if (isPostgresConfigured()) {
    const { insertedList, insertedApps, finalSeq } = await db.transaction(async (tx) => {
      const existingSeqRows = await tx
        .select()
        .from(registrationNumberSequences)
        .where(
          and(
            eq(registrationNumberSequences.category, 'STU'),
            eq(registrationNumberSequences.academicYear, year)
          )
        )
        .limit(1);
      const existingUsers = await tx.select({ regNo: users.registrationNumber }).from(users);
      const existingProfiles = await tx
        .select({ regNo: studentProfiles.registrationNumber })
        .from(studentProfiles);
      const existingPgApps = createAdmissionEntries
        ? await tx
            .select({ applicationNumber: admissionsApplications.applicationNumber })
            .from(admissionsApplications)
        : [];

      const takenRegs = new Set<string>();
      for (const u of existingUsers) {
        if (u.regNo) takenRegs.add(u.regNo.toUpperCase());
      }
      for (const s of existingProfiles) {
        takenRegs.add(s.regNo.toUpperCase());
      }
      for (const s of store.studentAccounts) {
        if (s.admissionNumber) takenRegs.add(s.admissionNumber.toUpperCase());
      }

      let currentSeq = Math.max(
        existingSeqRows[0]?.lastSequence ?? 0,
        store.sequences.studentSeq ?? 0,
        extractMaxSeqForYear(Array.from(takenRegs), year),
        10
      );

      let appSeq = extractMaxAppSeqForYear(
        [
          ...existingPgApps.map((a) => a.applicationNumber),
          ...store.admissionApplications.map((a) => a.applicationNumber),
        ],
        year
      );

      const createdList: BulkImportCommitResult['createdStudents'] = [];
      const createdApps: typeof store.admissionApplications = [];

      for (const row of validRows) {
        let regNo = '';
        do {
          currentSeq += 1;
          regNo = `HCA/STU/${year}/${String(currentSeq).padStart(4, '0')}`;
        } while (takenRegs.has(regNo));
        takenRegs.add(regNo);

        const uid = `acc-stu-bulk-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
        const [createdUser] = await tx
          .insert(users)
          .values({
            uid,
            email: row.data.email,
            registrationNumber: regNo,
            fullName: row.data.fullName,
            primaryRole: 'STUDENT',
            accountStatus: 'ACTIVE',
            passwordHash: defaultPass,
            mustChangePassword: true,
            emailVerifiedAt: null,
            emailVerificationRequired: true,
            requiresProfileCompletion: true,
            campusId: row.data.campusId,
            departmentId: row.data.departmentId,
          })
          .returning();

        const profileId = `sis-bulk-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
        let applicationNumber: string | undefined;

        const [profile] = await tx
          .insert(studentProfiles)
          .values({
            id: profileId,
            userId: createdUser.id,
            registrationNumber: regNo,
            fullName: row.data.fullName,
            email: row.data.email,
            gender: row.data.gender,
            nationalIdHash: row.data.nationalId ? hashNationalId(row.data.nationalId) : null,
            phoneNumber: row.data.phoneNumber || null,
            campusId: row.data.campusId,
            campusName: row.data.campusName,
            departmentId: row.data.departmentId,
            departmentName: row.data.departmentName,
            programmeId: row.data.programmeId,
            programmeName: row.data.programmeName,
            intakeName: row.data.intakeName,
            studyMode: row.data.studyMode,
            meanGradeLabel: row.data.meanGrade,
            admissionDate: now,
            status: 'ADMITTED',
            profileCompleted: false,
          })
          .returning();

        await tx.insert(studentStatusHistory).values({
          id: `sth-bulk-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
          studentId: profileId,
          previousStatus: null,
          newStatus: 'ADMITTED',
          reason: `Created via ${sourceLabel} (row #${row.rowNumber}).`,
          changedById: actor.id,
          changedByName: actor.fullName,
          effectiveAt: now,
        });

        if (row.data.guardianName) {
          await tx.insert(studentGuardians).values({
            id: `grd-bulk-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
            studentId: profileId,
            fullName: row.data.guardianName,
            relationship: 'Guardian',
            phoneNumber: row.data.guardianPhone || null,
            email: row.data.guardianEmail || null,
            isPrimary: true,
            portalAccess: false,
          });
        }

        if (createAdmissionEntries) {
          appSeq += 1;
          applicationNumber = `APP-${year}-${String(appSeq).padStart(4, '0')}`;
          const appId = `adm-bulk-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
          const nameParts = row.data.fullName.split(/\s+/);
          const firstName = nameParts[0] || row.data.fullName;
          const lastName = nameParts.slice(1).join(' ') || firstName;
          const docs: Array<{ name: string; status: 'VERIFIED' | 'PENDING' | 'MISSING' }> = [
            { name: 'Bulk Admission Register Import', status: 'VERIFIED' },
          ];

          await tx.insert(admissionsApplications).values({
            id: appId,
            applicationNumber,
            applicantName: row.data.fullName,
            firstName,
            lastName,
            email: row.data.email,
            phone: row.data.phoneNumber || '',
            nationalIdOrIndex: row.data.nationalId || 'KCSE-PENDING',
            programmeName: row.data.programmeName,
            departmentName: row.data.departmentName,
            campusName: row.data.campusName,
            intakeName: row.data.intakeName,
            studyMode: row.data.studyMode,
            meanGrade: row.data.meanGrade,
            status: 'REGISTERED',
            documents: docs,
            reviewedByName: actor.fullName,
            approvedByName: actor.fullName,
            generatedStudentRegNo: regNo,
            linkedStudentId: profileId,
            submittedAt: now,
            updatedAt: now,
          });

          createdApps.push({
            id: appId,
            applicationNumber,
            applicantName: row.data.fullName,
            firstName,
            lastName,
            email: row.data.email,
            phone: row.data.phoneNumber || '',
            nationalIdOrIndex: row.data.nationalId || 'KCSE-PENDING',
            programmeName: row.data.programmeName,
            departmentName: row.data.departmentName,
            campusName: row.data.campusName,
            intakeName: row.data.intakeName,
            studyMode: row.data.studyMode,
            meanGrade: row.data.meanGrade,
            status: 'REGISTERED',
            missingDocumentsNote: null,
            documents: docs,
            offerLetterRef: null,
            offerIssuedAt: null,
            reviewedByName: actor.fullName,
            approvedByName: actor.fullName,
            generatedStudentRegNo: regNo,
            linkedStudentId: profileId,
            submittedAt: nowIso,
            updatedAt: nowIso,
          });
        }

        createdList.push({
          id: profile.id,
          registrationNumber: profile.registrationNumber,
          applicationNumber,
          fullName: profile.fullName,
          email: profile.email,
          programmeName: profile.programmeName ?? row.data.programmeName,
          campusName: profile.campusName ?? row.data.campusName,
          intakeName: profile.intakeName ?? row.data.intakeName,
          meanGrade: row.data.meanGrade,
          status: profile.status,
          issuedAt: nowIso,
        });
      }

      if (existingSeqRows[0]) {
        await tx
          .update(registrationNumberSequences)
          .set({
            lastSequence: sql`GREATEST(${registrationNumberSequences.lastSequence}, ${currentSeq})`,
            updatedAt: now,
          })
          .where(eq(registrationNumberSequences.id, existingSeqRows[0].id));
      } else {
        await tx.insert(registrationNumberSequences).values({
          category: 'STU',
          academicYear: year,
          lastSequence: currentSeq,
          updatedAt: now,
        });
      }

      return { insertedList: createdList, insertedApps: createdApps, finalSeq: currentSeq };
    });

    // Synchronize local JSON store mirror
    for (const s of insertedList) {
      const srcRow = validRows.find((r) => r.data.email === s.email);
      store.studentAccounts.push({
        id: s.id,
        admissionNumber: s.registrationNumber,
        fullName: s.fullName,
        email: s.email,
        programme: s.programmeName,
        campusId: srcRow?.data.campusId ?? 'cmp-nairobi',
        campusName: s.campusName,
        status: 'ACTIVE',
        createdAt: nowIso,
        createdById: actor.id,
      });
    }
    if (insertedApps.length > 0) {
      store.admissionApplications.unshift(...insertedApps);
    }
    store.sequences.studentSeq = Math.max(store.sequences.studentSeq ?? 0, finalSeq);
    appendStaffAuditLog(store, {
      actorId: actor.id,
      actorName: actor.fullName,
      actorRole: actor.role ?? 'STAFF',
      action: createAdmissionEntries ? 'ADMISSIONS_BULK_REGISTRATION_COMMIT' : 'SIS_BULK_IMPORT_COMMIT',
      description: `Committed ${insertedList.length} student record(s) via ${sourceLabel} (${errorRows.length} skipped).`,
      campusId: actor.campusId ?? null,
    });
    saveDb(store);

    return {
      importedCount: insertedList.length,
      skippedCount: errorRows.length,
      year,
      createdStudents: insertedList,
      errors: errorRows,
    };
  }

  // Fallback JSON store mode (non-PostgreSQL environments)
  const takenRegs = new Set<string>(
    store.studentAccounts.map((s) => s.admissionNumber.toUpperCase())
  );
  let currentSeq = Math.max(
    store.sequences.studentSeq ?? 0,
    extractMaxSeqForYear(Array.from(takenRegs), year),
    10
  );
  let appSeq = extractMaxAppSeqForYear(
    store.admissionApplications.map((a) => a.applicationNumber),
    year
  );

  const createdStudents: BulkImportCommitResult['createdStudents'] = [];

  for (const row of validRows) {
    let regNo = '';
    do {
      currentSeq += 1;
      regNo = `HCA/STU/${year}/${String(currentSeq).padStart(4, '0')}`;
    } while (takenRegs.has(regNo));
    takenRegs.add(regNo);

    const stuId = `stu-bulk-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
    store.studentAccounts.push({
      id: stuId,
      admissionNumber: regNo,
      fullName: row.data.fullName,
      email: row.data.email,
      programme: row.data.programmeName,
      campusId: row.data.campusId,
      campusName: row.data.campusName,
      status: 'ACTIVE',
      createdAt: nowIso,
      createdById: actor.id,
    });

    let applicationNumber: string | undefined;
    if (createAdmissionEntries) {
      appSeq += 1;
      applicationNumber = `APP-${year}-${String(appSeq).padStart(4, '0')}`;
      const appId = `adm-bulk-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
      const nameParts = row.data.fullName.split(/\s+/);
      const firstName = nameParts[0] || row.data.fullName;
      const lastName = nameParts.slice(1).join(' ') || firstName;
      store.admissionApplications.unshift({
        id: appId,
        applicationNumber,
        applicantName: row.data.fullName,
        firstName,
        lastName,
        email: row.data.email,
        phone: row.data.phoneNumber || '',
        nationalIdOrIndex: row.data.nationalId || 'KCSE-PENDING',
        programmeName: row.data.programmeName,
        departmentName: row.data.departmentName,
        campusName: row.data.campusName,
        intakeName: row.data.intakeName,
        studyMode: row.data.studyMode,
        meanGrade: row.data.meanGrade,
        status: 'REGISTERED',
        missingDocumentsNote: null,
        documents: [{ name: 'Bulk Admission Register Import', status: 'VERIFIED' }],
        offerLetterRef: null,
        offerIssuedAt: null,
        reviewedByName: actor.fullName,
        approvedByName: actor.fullName,
        generatedStudentRegNo: regNo,
        linkedStudentId: stuId,
        submittedAt: nowIso,
        updatedAt: nowIso,
      });
    }

    createdStudents.push({
      id: stuId,
      registrationNumber: regNo,
      applicationNumber,
      fullName: row.data.fullName,
      email: row.data.email,
      programmeName: row.data.programmeName,
      campusName: row.data.campusName,
      intakeName: row.data.intakeName,
      meanGrade: row.data.meanGrade,
      status: 'ADMITTED',
      issuedAt: nowIso,
    });
  }

  store.sequences.studentSeq = currentSeq;
  appendStaffAuditLog(store, {
    actorId: actor.id,
    actorName: actor.fullName,
    actorRole: actor.role ?? 'STAFF',
    action: createAdmissionEntries ? 'ADMISSIONS_BULK_REGISTRATION_COMMIT' : 'SIS_BULK_IMPORT_COMMIT',
    description: `Committed ${createdStudents.length} student record(s) via ${sourceLabel} (${errorRows.length} skipped).`,
    campusId: actor.campusId ?? null,
  });
  saveDb(store);

  return {
    importedCount: createdStudents.length,
    skippedCount: errorRows.length,
    year,
    createdStudents,
    errors: errorRows,
  };
}

export async function validateBulkStudentsForPostgres(
  csvText: string,
  academicYear: number = 2026
): Promise<BulkValidationResult> {
  return validateBulkStudents({ csvText }, academicYear);
}

export async function commitBulkStudentsToPostgres(
  actor: { id: string; fullName: string },
  csvText: string,
  academicYear: number = 2026,
  commitValidOnly: boolean = false
): Promise<BulkImportCommitResult> {
  return commitBulkStudents(actor, { csvText }, academicYear, commitValidOnly);
}
