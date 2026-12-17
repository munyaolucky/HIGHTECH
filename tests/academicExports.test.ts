import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import { registerHooks } from 'node:module';
import test, { after, before } from 'node:test';
import express from 'express';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { eq, inArray } from 'drizzle-orm';
import type { AcademicReportData } from '../server/modules/academics/academicExport.service.ts';
import type { AcademicTranscript } from '../src/modules/academics/transcripts/transcript.types.ts';

registerHooks({
  resolve(specifier, context, nextResolve) {
    const clean = specifier.split(/[?#]/)[0];
    if (/\.(css|jpg|jpeg|png|gif|webp|svg|woff|woff2|ttf|otf|mp4|webm|avif|ico)$/i.test(clean)) {
      return {
        url: 'data:text/javascript,' + encodeURIComponent('export default "/mock-asset.png";'),
        shortCircuit: true,
      };
    }
    return nextResolve(specifier, context);
  },
});

const { db, isPostgresConfigured } = await import('../src/db/index.ts');
const {
  academicTranscripts,
  studentProfiles,
  transcriptAuditLogs,
  userSessions,
  users,
} = await import('../src/db/schema.ts');
const { getDb, saveDb } = await import('../server/data/store.ts');
const { hashTokenSha256 } = await import('../server/lib/crypto.ts');
const { PORTAL_SESSION_COOKIE_NAME } = await import('../server/middleware/auth.ts');
const {
  buildAcademicReportData,
  generateAcademicReportCsv,
  generateAcademicReportPdf,
  generateOfficialTranscriptCsv,
  generateTranscriptQueueCsv,
  parseExportFormat,
  parseReportKind,
  sanitizeExportFilename,
} = await import('../server/modules/academics/academicExport.service.ts');
const { studentAcademicRoutes } = await import(
  '../server/modules/student/studentAcademic.routes.ts'
);
const { transcriptsRouter } = await import('../server/modules/transcripts/transcript.routes.ts');
const { default: sisRoutes } = await import('../server/modules/sis/sis.routes.ts');
const { eventApiErrorHandler } = await import(
  '../server/modules/college-events/events.api.errors.ts'
);
const { parseContentDispositionFilename } = await import('../src/lib/download.ts');
const { AcademicExportActions } = await import('../src/components/ui/AcademicExportActions.tsx');
const { default: ResultsPage } = await import('../src/modules/student/pages/exams/ResultsPage.tsx');
const { default: AcademicProgressPage } = await import(
  '../src/modules/student/pages/exams/AcademicProgressPage.tsx'
);
const { StudentExamDashboard } = await import(
  '../src/modules/student/pages/exams/StudentExamDashboard.tsx'
);
const { StudentTranscriptsPortal } = await import(
  '../src/modules/academics/transcripts/StudentTranscriptsPortal.tsx'
);
const { TranscriptManagementDesk } = await import(
  '../src/modules/academics/transcripts/TranscriptManagementDesk.tsx'
);

function parseCsvRows(input: string): string[][] {
  const text = input.startsWith('\uFEFF') ? input.slice(1) : input;
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }
    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\r') {
      if (text[i + 1] === '\n') i += 1;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else if (ch === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

function assertUniformCsv(label: string, csv: string): string[][] {
  assert.ok(csv.startsWith('\uFEFF'), `${label}: CSV must start with UTF-8 BOM`);
  const rows = parseCsvRows(csv);
  assert.ok(rows.length >= 2, `${label}: CSV must include header and at least one row`);
  const expectedCols = rows[0].length;
  assert.ok(expectedCols > 0, `${label}: header must have columns`);
  rows.forEach((r, idx) => {
    assert.equal(r.length, expectedCols, `${label}: row ${idx} column mismatch`);
  });
  return rows;
}

async function readCsvResponseWithBom(label: string, res: Response): Promise<string> {
  const buf = Buffer.from(await res.arrayBuffer());
  assert.ok(
    buf.length >= 3 && buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf,
    `${label}: HTTP CSV response must begin with UTF-8 BOM bytes (EF BB BF)`
  );
  return `\uFEFF${buf.subarray(3).toString('utf8')}`;
}

function createSampleReportData(overrides?: Partial<AcademicReportData>): AcademicReportData {
  return {
    generatedAt: '2026-10-12T08:30:00.000Z',
    student: {
      studentId: 'uid-exp-001',
      fullName: 'Wanjiku Njoroge',
      registrationNumber: 'HCA/STU/2026/0042',
      email: 'wanjiku@hitech.test',
      programmeName: 'Diploma in ICT (Level 6)',
      campusName: 'Nairobi Main Campus',
      departmentName: 'School of Computing',
      intakeName: 'January 2026',
      yearOfStudy: 1,
      semesterLabel: 'Semester 2',
      studentStatus: 'ACTIVE',
    },
    summary: {
      gpa: 3.5,
      gpaScale: 4.0,
      averagePercentage: 76.0,
      standing: 'Distinction',
      releasedResultsCount: 1,
      passedAssessmentsCount: 1,
      registeredUnitsCount: 1,
      totalRegisteredCredits: 4,
      completedModulesCount: 1,
      progressPercent: 100,
      attendanceRatePct: 92,
      minimumExamAttendancePct: 75,
      meetsExamAttendanceThreshold: true,
      attendanceSessionsRecorded: 12,
      certificationStage: 'IN_PROGRESS',
    },
    semesters: [
      {
        semesterKey: '2026-S1',
        academicYear: '2026',
        semesterLabel: '2026 Semester 1',
        coursesCount: 1,
        creditsCompleted: 4,
        averagePercentage: 76.0,
        termGpa: 3.5,
        cumulativeGpa: 3.5,
        standing: 'Distinction',
        completed: true,
      },
    ],
    results: [
      {
        id: 'res-1',
        attemptRef: 'ATT-001',
        examId: 'ex-1',
        examTitle: 'Computer Essentials Theory',
        examBody: 'ICDL',
        moduleCode: 'ICDL-101',
        objectiveScore: 42,
        manualScore: 34,
        totalScore: 76,
        totalMarks: 100,
        percentage: 76,
        passMark: 50,
        passed: true,
        grade: 'A',
        gradePoints: 4.0,
        lecturerFeedback: 'Strong lab accuracy.',
        practicalFeedback: null,
        moderationStatus: 'RELEASED',
        approvedByName: 'Academic Registrar',
        moderatedByName: 'HOD Computing',
        releasedAt: '2026-09-15T10:00:00.000Z',
        submittedAt: '2026-09-10T10:00:00.000Z',
      },
    ],
    units: [
      {
        id: 'unit-1',
        code: 'ICDL-101',
        title: 'Computer Essentials',
        credits: 4,
        source: 'ACADEMIC_REGISTRATION',
        academicYear: '2026',
        semesterName: 'Semester 1',
        intakeCode: 'JAN26',
        approvalStatus: 'APPROVED',
        programmeName: 'Diploma in ICT (Level 6)',
        classGroup: 'DICT-1A',
        lecturerName: 'Grace Mwangi',
        progressPercent: 100,
        moduleStatus: 'COMPLETED',
        examEligible: true,
      },
    ],
    attendanceByUnit: [
      {
        unitCode: 'ICDL-101',
        unitTitle: 'Computer Essentials',
        totalSessions: 12,
        presentCount: 11,
        lateCount: 0,
        absentCount: 1,
        excusedCount: 0,
        attendanceRatePct: 92,
        examEligible: true,
      },
    ],
    ...overrides,
  };
}

test('filename and query parameter helpers reject invalid values and strip unsafe chars', () => {
  assert.equal(sanitizeExportFilename('HCA/STU/2026/001\r\n"evil', 'pdf'), 'HCA-STU-2026-001-evil.pdf');
  assert.equal(sanitizeExportFilename('///...', 'csv'), 'HIGHTECH-Document.csv');
  assert.ok(sanitizeExportFilename('A'.repeat(200), 'pdf').length <= 100);

  assert.equal(parseExportFormat(undefined), 'pdf');
  assert.equal(parseExportFormat('', 'csv'), 'csv');
  assert.equal(parseExportFormat(' PDF '), 'pdf');
  assert.equal(parseExportFormat('CSV'), 'csv');
  assert.equal(parseExportFormat('xlsx'), null);
  assert.equal(parseExportFormat('text/html'), null);

  assert.equal(parseReportKind(undefined), 'report');
  assert.equal(parseReportKind('transcript'), 'transcript');
  assert.equal(parseReportKind('REPORT'), 'report');
  assert.equal(parseReportKind('official'), null);

  assert.equal(
    parseContentDispositionFilename('attachment; filename="HIGHTECH-Report-2026.pdf"', 'fallback.pdf'),
    'HIGHTECH-Report-2026.pdf'
  );
  assert.equal(
    parseContentDispositionFilename("attachment; filename*=UTF-8''..%2F..%2Fsecret%20file.csv", 'fallback.csv'),
    'secret-file.csv'
  );
  assert.equal(parseContentDispositionFilename(null, 'fallback.pdf'), 'fallback.pdf');
});

test('buildAcademicReportData excludes unreleased examination submissions', async () => {
  const store = structuredClone(getDb());
  store.certificationState.markingSubmissions = [
    {
      id: 'sub-rel',
      attemptRef: 'ATT-REL',
      examId: 'ex-rel',
      examTitle: 'Computer Essentials Theory',
      examBody: 'ICDL',
      moduleCode: 'ICDL-101',
      studentRegNo: 'HCA/STU/2099/0001',
      studentName: 'QA Student',
      objectiveScore: 40,
      manualScore: 35,
      totalMarks: 100,
      passMark: 50,
      lecturerFeedback: 'Released feedback',
      internalNotes: 'INTERNAL MODERATOR NOTE',
      moderationStatus: 'RELEASED',
      releasedAt: '2026-09-01T08:00:00.000Z',
      submittedAt: '2026-08-29T08:00:00.000Z',
    },
    {
      id: 'sub-draft',
      attemptRef: 'ATT-DRAFT',
      examId: 'ex-draft',
      examTitle: 'UNRELEASED AI DRAFT',
      examBody: 'ICDL',
      moduleCode: 'ICDL-103',
      studentRegNo: 'HCA/STU/2099/0001',
      studentName: 'QA Student',
      objectiveScore: 10,
      manualScore: 5,
      totalMarks: 100,
      passMark: 50,
      lecturerFeedback: 'INTERNAL MODERATOR NOTE',
      moderationStatus: 'AI_DRAFT_PENDING_HUMAN_REVIEW',
      submittedAt: '2026-09-02T08:00:00.000Z',
    },
  ] as unknown as typeof store.certificationState.markingSubmissions;

  const data = await buildAcademicReportData(
    {
      studentId: 'uid-qa-1',
      pgUserId: null,
      studentRegNo: 'HCA/STU/2099/0001',
      studentName: 'QA Student',
      departmentId: 'dept-computing',
    },
    { programmeName: 'Diploma in ICT' },
    { store, pgEnabled: false }
  );

  assert.equal(data.results.length, 1);
  assert.equal(data.results[0].moduleCode, 'ICDL-101');

  const pdf = generateAcademicReportPdf(data, 'report');
  const pdfText = pdf.buffer.toString('latin1');
  assert.ok(pdfText.startsWith('%PDF-'));
  assert.ok(pdfText.includes('ICDL-101'));
  assert.ok(!pdfText.includes('ICDL-103'));
  assert.ok(!pdfText.includes('UNRELEASED AI DRAFT'));
  assert.ok(!pdfText.includes('INTERNAL MODERATOR NOTE'));

  const csv = generateAcademicReportCsv(data, 'report');
  assert.ok(csv.content.includes('ICDL-101'));
  assert.ok(!csv.content.includes('ICDL-103'));
  assert.ok(!csv.content.includes('UNRELEASED AI DRAFT'));
  assert.ok(!csv.content.includes('INTERNAL MODERATOR NOTE'));
});

test('PDF generators label report vs unofficial transcript and handle empty records', () => {
  const sample = createSampleReportData();
  const reportPdf = generateAcademicReportPdf(sample, 'report');
  const reportText = reportPdf.buffer.toString('latin1');
  assert.ok(reportText.startsWith('%PDF-'));
  assert.ok(reportText.includes('STUDENT ACADEMIC REPORT'));
  assert.ok(reportText.includes('Wanjiku Njoroge'));
  assert.ok(reportText.includes('HCA/STU/2026/0042'));
  assert.ok(reportPdf.filename.endsWith('.pdf'));

  const trxPdf = generateAcademicReportPdf(sample, 'transcript');
  const trxText = trxPdf.buffer.toString('latin1');
  assert.ok(trxText.startsWith('%PDF-'));
  assert.ok(trxText.includes('UNOFFICIAL TRANSCRIPT STATEMENT'));
  assert.ok(trxPdf.filename.includes('Unofficial-Transcript'));

  const empty = createSampleReportData({
    summary: {
      ...sample.summary,
      gpa: null,
      averagePercentage: null,
      releasedResultsCount: 0,
      passedAssessmentsCount: 0,
      registeredUnitsCount: 0,
      totalRegisteredCredits: 0,
      attendanceSessionsRecorded: 0,
      standing: 'In Progress (No Released Results)',
    },
    semesters: [],
    results: [],
    units: [],
    attendanceByUnit: [],
  });
  const emptyPdf = generateAcademicReportPdf(empty, 'report');
  const emptyText = emptyPdf.buffer.toString('latin1');
  assert.ok(emptyText.startsWith('%PDF-'));
  assert.ok(emptyText.includes('No officially released examination results'));
});

test('CSV generators enforce uniform columns and neutralize spreadsheet formulas', () => {
  const base = createSampleReportData();
  const malicious = createSampleReportData({
    student: {
      ...base.student,
      fullName: `=CMD|' /C calc'!A0`,
      programmeName: '+SUM(1,2)',
    },
    results: [
      {
        ...base.results[0],
        examTitle: '-2+3',
        examBody: '@HYPERLINK("https://evil.example","click")',
      },
    ],
  });

  const reportCsv = generateAcademicReportCsv(malicious, 'report');
  const reportRows = assertUniformCsv('reportCsv', reportCsv.content);
  const studentRow = reportRows.find((r) => r[0] === 'STUDENT');
  assert.ok(studentRow);
  assert.equal(studentRow[3], `'=CMD|' /C calc'!A0`);
  assert.equal(studentRow[5], `'+SUM(1,2)`);
  const resultRow = reportRows.find((r) => r[0] === 'RESULT');
  assert.ok(resultRow);
  assert.equal(resultRow[3], `'-2+3`);
  assert.equal(resultRow[5], `'@HYPERLINK("https://evil.example","click")`);

  const trxCsv = generateAcademicReportCsv(malicious, 'transcript');
  assertUniformCsv('unofficialTranscriptCsv', trxCsv.content);

  const officialTranscript: AcademicTranscript = {
    id: '00000000-0000-4000-8000-000000000001',
    transcriptNumber: 'TRX-2026-0001',
    studentId: 'uid-exp-001',
    studentName: '=1+1',
    admissionNumber: 'HCA/STU/2026/0042',
    programmeId: 'prog-dict',
    programmeName: 'Diploma in ICT',
    qualificationName: 'Diploma in ICT',
    transcriptType: 'FINAL',
    version: 1,
    status: 'ISSUED',
    gradingSchemeId: null,
    cumulativeGpa: 3.75,
    cumulativeAverage: 78.5,
    classification: 'Distinction',
    purpose: '+Employment',
    documentHash: 'abc123',
    correctionRequestNote: null,
    preparedBy: null,
    approvedBy: null,
    issuedBy: 'reg-1',
    issuedAt: '2026-10-01T08:00:00.000Z',
    createdAt: '2026-09-25T08:00:00.000Z',
    updatedAt: '2026-10-01T08:00:00.000Z',
  };
  const officialCsv = generateOfficialTranscriptCsv(
    officialTranscript,
    [
      {
        id: 'sem-1',
        transcriptId: officialTranscript.id,
        academicYear: '2026',
        semester: 'Semester 1',
        creditsAttempted: 4,
        creditsEarned: 4,
        semesterGpa: 3.75,
        averageScore: 78.5,
        approved: true,
      },
    ],
    [
      {
        id: 'u-1',
        transcriptId: officialTranscript.id,
        sourceResultId: null,
        unitId: 'unit-ict-101',
        academicYear: '2026',
        semester: 'Semester 1',
        unitCode: 'ICT-101',
        unitName: '=BAD()',
        creditUnits: 4,
        courseworkScore: 28,
        examinationScore: 50.5,
        finalScore: 78.5,
        grade: 'A',
        gradePoints: 4.0,
        attemptType: 'REGULAR',
        resultStatus: 'PASS',
      },
    ]
  );
  const officialRows = assertUniformCsv('officialTranscriptCsv', officialCsv.content);
  assert.ok(officialRows.some((r) => r[0] === 'UNIT_RESULT' && r[5] === `'=1+1` && r[12] === `'=BAD()`));
  assert.ok(officialRows.some((r) => r[0] === 'SEMESTER_SUMMARY'));
  assert.ok(officialRows.some((r) => r[0] === 'CUMULATIVE_SUMMARY' && r[20] === 'ISSUED'));

  const queueCsv = generateTranscriptQueueCsv([officialTranscript]);
  const queueRows = assertUniformCsv('queueCsv', queueCsv.content);
  assert.equal(queueRows[1][4], `'=1+1`);
  assert.equal(queueRows[1][11], `'+Employment`);
});

test('SSR markup of export controls and integrated pages contains no forbidden patterns', () => {
  const noop = () => {};
  const pages: Array<[string, React.ReactElement]> = [
    [
      'AcademicExportActions',
      React.createElement(AcademicExportActions, {
        items: [
          { id: 'pdf', label: 'Report PDF', format: 'pdf', variant: 'primary', onExport: async () => 'r.pdf' },
          { id: 'csv', label: 'Report CSV', format: 'csv', variant: 'secondary', onExport: async () => 'r.csv' },
        ],
      }),
    ],
    ['ResultsPage', React.createElement(ResultsPage, { onNavigate: noop, onNotify: noop, onRefresh: noop })],
    ['AcademicProgressPage', React.createElement(AcademicProgressPage, { onNavigate: noop, onNotify: noop, onRefresh: noop })],
    ['StudentExamDashboard', React.createElement(StudentExamDashboard, { onNavigate: noop, onNotify: noop, onRefresh: noop })],
    ['StudentTranscriptsPortal', React.createElement(StudentTranscriptsPortal)],
    ['TranscriptManagementDesk', React.createElement(TranscriptManagementDesk)],
  ];

  for (const [label, element] of pages) {
    const html = renderToStaticMarkup(element);
    assert.ok(html.length > 0, `${label}: empty HTML`);
    assert.ok(!/style="/i.test(html), `${label}: inline style found`);
    assert.ok(!html.includes('animate-pulse'), `${label}: animate-pulse found`);
    assert.ok(!html.includes('border-l-4'), `${label}: border-l-4 found`);
    assert.ok(!html.includes('border-l-2'), `${label}: border-l-2 found`);
    assert.ok(!/<button[^>]*>(?:(?!<\/button>).)*<button/is.test(html), `${label}: nested button found`);
    if (label === 'AcademicExportActions') {
      assert.ok(!html.includes('rounded-full'), 'AcademicExportActions: rounded-full found');
    }
  }
});

describeOrHttp();

function describeOrHttp() {
  const RUN_TAG = `exp${Date.now()}${crypto.randomBytes(2).toString('hex')}`;
  let server: http.Server;
  let baseUrl = '';
  const createdUserIds: number[] = [];
  const createdProfileIds: string[] = [];
  const createdTranscriptIds: string[] = [];
  let initialAuditCount = 0;

  interface TempAccount {
    pgId: number;
    uid: string;
    regNo: string | null;
    cookie: string;
  }

  async function createTempAccount(params: {
    suffix: string;
    role: string;
    fullName: string;
    regNo?: string;
    departmentId?: string;
  }): Promise<TempAccount> {
    const uid = `usr-${RUN_TAG}-${params.suffix}`;
    const email = `${RUN_TAG}.${params.suffix}@hitech.test`;
    const [inserted] = await db
      .insert(users)
      .values({
        uid,
        email,
        registrationNumber: params.regNo ?? null,
        fullName: params.fullName,
        primaryRole: params.role,
        accountStatus: 'ACTIVE',
        emailVerificationRequired: false,
        mustChangePassword: false,
        departmentId: params.departmentId ?? null,
      })
      .returning({ id: users.id });
    createdUserIds.push(inserted.id);

    const rawSession = crypto.randomBytes(24).toString('base64url');
    await db.insert(userSessions).values({
      id: `sess-${RUN_TAG}-${params.suffix}`,
      userId: inserted.id,
      tokenHash: hashTokenSha256(rawSession),
      expiresAt: new Date(Date.now() + 3_600_000),
    });

    return {
      pgId: inserted.id,
      uid,
      regNo: params.regNo ?? null,
      cookie: `${PORTAL_SESSION_COOKIE_NAME}=${encodeURIComponent(rawSession)}`,
    };
  }

  before(async () => {
    initialAuditCount = getDb().staffAuditLogs.length;
    const app = express();
    app.use(express.json());
    app.use('/api/student/academic', studentAcademicRoutes);
    app.use('/api/academics/transcripts', transcriptsRouter);
    app.use('/api/sis', sisRoutes);
    app.use('/api', eventApiErrorHandler);

    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const addr = server.address();
        if (addr && typeof addr === 'object') {
          baseUrl = `http://127.0.0.1:${addr.port}`;
        }
        resolve();
      });
    });
  });

  after(async () => {
    if (server) {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
    if (isPostgresConfigured()) {
      if (createdTranscriptIds.length > 0) {
        await db
          .delete(transcriptAuditLogs)
          .where(inArray(transcriptAuditLogs.transcriptId, createdTranscriptIds));
        await db
          .delete(academicTranscripts)
          .where(inArray(academicTranscripts.id, createdTranscriptIds));
      }
      if (createdProfileIds.length > 0) {
        await db
          .delete(studentProfiles)
          .where(inArray(studentProfiles.id, createdProfileIds));
      }
      if (createdUserIds.length > 0) {
        await db.delete(userSessions).where(inArray(userSessions.userId, createdUserIds));
        await db.delete(users).where(inArray(users.id, createdUserIds));
      }
    }
    const store = getDb();
    if (store.staffAuditLogs.length > initialAuditCount) {
      store.staffAuditLogs.length = initialAuditCount;
      saveDb(store);
    }
  });

  test('export endpoints reject unauthenticated callers with 401', async () => {
    const endpoints = [
      '/api/student/academic/export',
      '/api/academics/transcripts/export',
      '/api/academics/transcripts/00000000-0000-4000-8000-000000000000/download',
      '/api/sis/students/nonexistent/academic-export',
    ];
    for (const ep of endpoints) {
      const res = await fetch(`${baseUrl}${ep}`);
      assert.equal(res.status, 401, `${ep}: expected 401, got ${res.status}`);
    }
  });

  test('student, transcript, and SIS export endpoints enforce RBAC, scoping, validation, and headers', { skip: !isPostgresConfigured() }, async () => {
    const studentA = await createTempAccount({
      suffix: 'stua',
      role: 'STUDENT',
      fullName: 'Alice Export Student',
      regNo: `EXP/2099/${RUN_TAG.slice(-6)}A`,
      departmentId: 'dept-computing',
    });
    const studentB = await createTempAccount({
      suffix: 'stub',
      role: 'STUDENT',
      fullName: 'Bob Export Student',
      regNo: `EXP/2099/${RUN_TAG.slice(-6)}B`,
      departmentId: 'dept-computing',
    });
    const registrar = await createTempAccount({
      suffix: 'reg',
      role: 'REGISTRAR',
      fullName: 'Registrar QA',
    });
    const cashier = await createTempAccount({
      suffix: 'cash',
      role: 'CASHIER',
      fullName: 'Cashier QA',
    });
    const hodOther = await createTempAccount({
      suffix: 'hod',
      role: 'HOD',
      fullName: 'HOD Business QA',
      departmentId: 'dept-business-other',
    });

    const profileIdA = `sis-${RUN_TAG}-a`;
    await db.insert(studentProfiles).values({
      id: profileIdA,
      userId: studentA.pgId,
      registrationNumber: studentA.regNo!,
      fullName: 'Alice Export Student',
      email: `${RUN_TAG}.stua@hitech.test`,
      campusId: 'cmp-nairobi',
      campusName: 'Nairobi Main Campus',
      departmentId: 'dept-computing',
      departmentName: 'School of Computing',
      programmeId: 'prog-dict',
      programmeName: 'Diploma in ICT',
      intakeName: 'January 2026',
      status: 'ACTIVE',
      profileCompleted: true,
    });
    createdProfileIds.push(profileIdA);

    // 1. Student self-service export checks
    assert.equal(
      (await fetch(`${baseUrl}/api/student/academic/export?format=xlsx`, { headers: { cookie: studentA.cookie } })).status,
      400
    );
    assert.equal(
      (await fetch(`${baseUrl}/api/student/academic/export?type=official`, { headers: { cookie: studentA.cookie } })).status,
      400
    );
    assert.equal(
      (await fetch(`${baseUrl}/api/student/academic/export?studentRegNo=${encodeURIComponent(studentB.regNo!)}`, { headers: { cookie: studentA.cookie } })).status,
      403
    );
    assert.equal(
      (await fetch(`${baseUrl}/api/student/academic/export`, { headers: { cookie: registrar.cookie } })).status,
      403
    );

    const stuPdfRes = await fetch(`${baseUrl}/api/student/academic/export?type=report&format=pdf`, {
      headers: { cookie: studentA.cookie },
    });
    assert.equal(stuPdfRes.status, 200);
    assert.ok(stuPdfRes.headers.get('content-type')?.includes('application/pdf'));
    assert.match(stuPdfRes.headers.get('content-disposition') ?? '', /^attachment; filename=".*\.pdf"$/);
    assert.equal(stuPdfRes.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(stuPdfRes.headers.get('cache-control'), 'private, no-store');
    const stuPdfBuf = Buffer.from(await stuPdfRes.arrayBuffer());
    assert.ok(stuPdfBuf.subarray(0, 5).toString('ascii') === '%PDF-');

    const stuCsvRes = await fetch(`${baseUrl}/api/student/academic/export?type=transcript&format=csv`, {
      headers: { cookie: studentA.cookie },
    });
    assert.equal(stuCsvRes.status, 200);
    assert.ok(stuCsvRes.headers.get('content-type')?.toLowerCase().includes('text/csv'));
    assert.match(stuCsvRes.headers.get('content-disposition') ?? '', /^attachment; filename=".*\.csv"$/);
    assert.equal(stuCsvRes.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(stuCsvRes.headers.get('cache-control'), 'private, no-store');
    assertUniformCsv('studentTranscriptCsv', await readCsvResponseWithBom('studentTranscriptCsv', stuCsvRes));

    // 2. Official transcripts export & queue CSV
    assert.equal(
      (await fetch(`${baseUrl}/api/academics/transcripts/export`, { headers: { cookie: studentA.cookie } })).status,
      403
    );
    assert.equal(
      (await fetch(`${baseUrl}/api/academics/transcripts/export?format=pdf`, { headers: { cookie: registrar.cookie } })).status,
      400
    );
    const queueRes = await fetch(`${baseUrl}/api/academics/transcripts/export`, {
      headers: { cookie: registrar.cookie },
    });
    assert.equal(queueRes.status, 200);
    assert.ok(queueRes.headers.get('content-type')?.toLowerCase().includes('text/csv'));
    await readCsvResponseWithBom('queueCsv', queueRes);

    assert.equal(
      (await fetch(`${baseUrl}/api/academics/transcripts/00000000-0000-4000-8000-000000000000/download?format=xlsx`, { headers: { cookie: studentA.cookie } })).status,
      400
    );
    assert.equal(
      (await fetch(`${baseUrl}/api/academics/transcripts/not-a-uuid/download?format=csv`, { headers: { cookie: studentA.cookie } })).status,
      400
    );

    const createReqRes = await fetch(`${baseUrl}/api/academics/transcripts/request`, {
      method: 'POST',
      headers: { cookie: studentA.cookie, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        transcriptType: 'INTERIM',
        programmeName: 'Diploma in ICT',
        qualificationName: 'Diploma in ICT',
        purpose: 'Export Verification',
      }),
    });
    assert.equal(createReqRes.status, 201);
    const createdTrx = ((await createReqRes.json()) as { data: { id: string } }).data;
    createdTranscriptIds.push(createdTrx.id);

    // Draft cannot be exported yet
    assert.equal(
      (await fetch(`${baseUrl}/api/academics/transcripts/${createdTrx.id}/download?format=csv`, { headers: { cookie: studentA.cookie } })).status,
      403
    );

    // Promote to ISSUED for owner/staff/other-student CSV verification
    await db
      .update(academicTranscripts)
      .set({ status: 'ISSUED', issuedAt: new Date() })
      .where(eq(academicTranscripts.id, createdTrx.id));

    assert.equal(
      (await fetch(`${baseUrl}/api/academics/transcripts/${createdTrx.id}/download?format=csv`, { headers: { cookie: studentB.cookie } })).status,
      403
    );
    const ownerCsvRes = await fetch(
      `${baseUrl}/api/academics/transcripts/${createdTrx.id}/export?format=csv`,
      { headers: { cookie: studentA.cookie } }
    );
    assert.equal(ownerCsvRes.status, 200);
    assertUniformCsv('officialOwnerCsv', await readCsvResponseWithBom('officialOwnerCsv', ownerCsvRes));

    // 3. SIS staff academic export checks
    assert.equal(
      (await fetch(`${baseUrl}/api/sis/students/${profileIdA}/academic-export?format=xlsx`, { headers: { cookie: registrar.cookie } })).status,
      400
    );
    assert.equal(
      (await fetch(`${baseUrl}/api/sis/students/${profileIdA}/academic-export`, { headers: { cookie: cashier.cookie } })).status,
      403
    );
    assert.equal(
      (await fetch(`${baseUrl}/api/sis/students/${profileIdA}/academic-export`, { headers: { cookie: studentB.cookie } })).status,
      403
    );
    assert.equal(
      (await fetch(`${baseUrl}/api/sis/students/${profileIdA}/academic-export`, { headers: { cookie: hodOther.cookie } })).status,
      403
    );

    const regSisPdf = await fetch(
      `${baseUrl}/api/sis/students/${profileIdA}/academic-export?type=report&format=pdf`,
      { headers: { cookie: registrar.cookie } }
    );
    assert.equal(regSisPdf.status, 200);
    assert.equal(Buffer.from(await regSisPdf.arrayBuffer()).subarray(0, 5).toString('ascii'), '%PDF-');

    const ownSisCsv = await fetch(
      `${baseUrl}/api/sis/students/${profileIdA}/academic-export?type=transcript&format=csv`,
      { headers: { cookie: studentA.cookie } }
    );
    assert.equal(ownSisCsv.status, 200);
    assertUniformCsv('ownSisCsv', await readCsvResponseWithBom('ownSisCsv', ownSisCsv));

    const regDetail = (await (
      await fetch(`${baseUrl}/api/sis/students/${profileIdA}`, { headers: { cookie: registrar.cookie } })
    ).json()) as { data: { permissions: { canExportAcademicRecords: boolean } } };
    assert.equal(regDetail.data.permissions.canExportAcademicRecords, true);

    const cashDetail = (await (
      await fetch(`${baseUrl}/api/sis/students/${profileIdA}`, { headers: { cookie: cashier.cookie } })
    ).json()) as { data: { permissions: { canExportAcademicRecords: boolean } } };
    assert.equal(cashDetail.data.permissions.canExportAcademicRecords, false);
  });
}
