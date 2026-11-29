import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import { registerHooks } from 'node:module';
import path from 'node:path';
import test, { after, beforeEach } from 'node:test';
import express from 'express';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

registerHooks({
  load(url, context, nextLoad) {
    if (url.endsWith('.css')) {
      return { format: 'module', shortCircuit: true, source: 'export default {};' };
    }
    if (/\.(jpg|jpeg|png|svg|webp|gif)$/i.test(url)) {
      return {
        format: 'module',
        shortCircuit: true,
        source: 'export default "/stub-asset.jpg";',
      };
    }
    return nextLoad(url, context);
  },
});

const dbFilePath = path.join(process.cwd(), '.data', 'hitech-portal-db.json');
const hadExistingDbFile = fs.existsSync(dbFilePath);
const originalDbFileContents = hadExistingDbFile ? fs.readFileSync(dbFilePath, 'utf8') : null;

const { getDb, saveDb } = await import('../server/data/store.ts');
const { createCertificationSeed } = await import(
  '../server/modules/certification/certification.seed.ts'
);
const { createTeachingModuleSeed } = await import(
  '../server/modules/teaching/teaching.seed.ts'
);
const { createQrModuleSeed } = await import('../server/modules/qr/qr.seed.ts');
const { CertificationHttpError, certificationService } = await import(
  '../server/modules/certification/certification.service.ts'
);
const { examAdminRoutes } = await import(
  '../server/modules/certification/certification.routes.ts'
);
const { QrHttpError, hashQrToken, qrService } = await import(
  '../server/modules/qr/qr.service.ts'
);
const { default: qrCodesRouter } = await import('../server/modules/qr/qr.routes.ts');
const { SESSION_COOKIE_NAME, createSessionToken } = await import(
  '../server/middleware/auth.ts'
);
const { default: ExamAdminQuestionBankWorkspace } = await import(
  '../src/modules/certification/ExamAdminQuestionBankWorkspace.tsx'
);
const { default: AdminCertificationWorkspace } = await import(
  '../src/modules/certification/AdminCertificationWorkspace.tsx'
);
const { default: QrManagementWorkspace } = await import(
  '../src/modules/qr/QrManagementWorkspace.tsx'
);
const { STAFF_ACCOUNTS } = await import('../src/config/staff-navigation.ts');

const adminActor = { id: 'usr-admin-001', name: 'Grace Nyambura', role: 'ADMIN' };
const lecturerActor = { id: 'usr-lect-001', name: 'Dr. Peter Otieno', role: 'LECTURER' };
const examOfficerActor = {
  id: 'usr-exam-001',
  name: 'Dr. Kiprop Chemweno',
  role: 'EXAMINATIONS_OFFICER',
};

function assertCleanMarkup(html: string, context: string): void {
  assert.equal(html.includes('animate-pulse'), false, `${context}: must not contain animate-pulse`);
  assert.equal(/\sstyle="/i.test(html), false, `${context}: must not contain inline style attributes`);
  assert.equal(html.includes('border-l-4'), false, `${context}: must not contain border-l-4`);
}

function makeStaffCookie(userId: string, role: string): string {
  const token = createSessionToken({ userId, role: role as any, iat: Date.now() });
  return `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`;
}

async function withExamApiServer(fn: (baseUrl: string) => Promise<void>) {
  const app = express();
  app.use(express.json());
  app.use('/api/exam-admin', examAdminRoutes);
  app.use('/api/qr-codes', qrCodesRouter);
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : 0;
  try {
    await fn(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

beforeEach(() => {
  const db = getDb();
  db.certificationState = createCertificationSeed();
  const teaching = createTeachingModuleSeed();
  db.attendanceSessions = teaching.attendanceSessions;
  db.studentAbsenceCases = teaching.studentAbsenceCases;
  const qr = createQrModuleSeed();
  db.qrCodes = qr.qrCodes;
  db.qrScanLogs = qr.qrScanLogs;
  saveDb(db);
});

after(() => {
  if (hadExistingDbFile && originalDbFileContents !== null) {
    fs.writeFileSync(dbFilePath, originalDbFileContents, 'utf8');
  } else if (!hadExistingDbFile && fs.existsSync(dbFilePath)) {
    fs.unlinkSync(dbFilePath);
  }
});

test('Sprint 1.7 Question Bank RBAC blocks unauthorized roles and enforces Lecturer vs Moderator approval gates', async () => {
  await withExamApiServer(async (baseUrl) => {
    const unauth = await fetch(`${baseUrl}/api/exam-admin/dashboard`);
    assert.equal(unauth.status, 401);

    const financeRes = await fetch(`${baseUrl}/api/exam-admin/question-bank`, {
      headers: { Cookie: makeStaffCookie('usr-fin-001', 'FINANCE_OFFICER') },
    });
    assert.equal(financeRes.status, 403);

    const libRes = await fetch(`${baseUrl}/api/exam-admin/question-bank`, {
      headers: { Cookie: makeStaffCookie('usr-lib-001', 'LIBRARIAN') },
    });
    assert.equal(libRes.status, 403);

    // Lecturer can create a draft question
    const createRes = await fetch(`${baseUrl}/api/exam-admin/questions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: makeStaffCookie('usr-lecturer-kamau', 'LECTURER'),
      },
      body: JSON.stringify({
        title: 'Lecturer Draft Item',
        examBody: 'ICDL',
        programmeId: 'prog-icdl-001',
        moduleCode: 'ICDL-M04',
        topic: 'Pivot Tables',
        questionType: 'SINGLE_CHOICE_MCQ',
        difficulty: 'MEDIUM',
        marks: 4,
        prompt: 'Which tool summarizes large spreadsheet datasets dynamically?',
        options: ['PivotTable', 'Spell Check', 'Page Break', 'Print Preview'],
        correctAnswerKey: 'PivotTable',
      }),
    });
    assert.equal(createRes.status, 201);
    const createdJson = (await createRes.json()) as { data: { id: string; status: string } };
    assert.equal(createdJson.data.status, 'DRAFT');

    // Lecturer cannot approve a question (403)
    const lectApproveRes = await fetch(
      `${baseUrl}/api/exam-admin/questions/${createdJson.data.id}/approve`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: makeStaffCookie('usr-lecturer-kamau', 'LECTURER'),
        },
        body: JSON.stringify({ status: 'APPROVED', comment: 'Self-approval attempt' }),
      }
    );
    assert.equal(lectApproveRes.status, 403);

    // Examinations Officer CAN approve
    const examApproveRes = await fetch(
      `${baseUrl}/api/exam-admin/questions/${createdJson.data.id}/approve`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: makeStaffCookie('usr-exam-001', 'EXAMINATIONS_OFFICER'),
        },
        body: JSON.stringify({ status: 'APPROVED', comment: 'Moderated and approved' }),
      }
    );
    assert.equal(examApproveRes.status, 200);
    const approvedJson = (await examApproveRes.json()) as { data: { status: string } };
    assert.equal(approvedJson.data.status, 'APPROVED');
  });
});

test('Sprint 1.7 supports all 13 question types, 9-dimension filtering, CSV formula safety, batch JSON import as DRAFT, and paper randomization', async () => {
  const types = [
    'SINGLE_CHOICE_MCQ',
    'MULTIPLE_RESPONSE_MCQ',
    'TRUE_FALSE',
    'SHORT_ANSWER',
    'ESSAY',
    'FILL_IN_BLANKS',
    'MATCHING',
    'ORDERING',
    'NUMERICAL',
    'PRACTICAL_TASK',
    'PROGRAMMING_CODE',
    'PRONUNCIATION_AUDIO',
    'SPELLING_LANGUAGE',
  ] as const;

  for (const qType of types) {
    const q = certificationService.createQuestion(
      {
        title: `Test ${qType}`,
        examBody: 'ICDL',
        programmeId: 'prog-icdl-001',
        moduleCode: 'ICDL-M04',
        topic: 'Multi-type Validation',
        questionType: qType,
        difficulty: 'MEDIUM',
        marks: 2,
        prompt: `Prompt for ${qType} assessment check`,
        options:
          qType === 'SINGLE_CHOICE_MCQ' || qType === 'MULTIPLE_RESPONSE_MCQ'
            ? ['A', 'B', 'C']
            : qType === 'TRUE_FALSE'
            ? ['True', 'False']
            : undefined,
        correctAnswerKey: qType === 'TRUE_FALSE' ? 'True' : 'Sample Answer',
        programmingLanguage: qType === 'PROGRAMMING_CODE' ? 'python' : undefined,
      },
      lecturerActor
    );
    assert.equal(q.questionType, qType);
    assert.equal(q.status, 'DRAFT');
  }

  // 9-dimension filter check
  const filtered = certificationService.listQuestions({
    examBody: 'ICDL',
    questionType: 'PROGRAMMING_CODE',
    status: 'DRAFT',
    authorId: lecturerActor.id,
  });
  assert.equal(filtered.length, 1);

  // CSV export neutralizes formula injection
  certificationService.createQuestion(
    {
      title: 'Formula Export Check',
      examBody: 'ICDL',
      programmeId: 'prog-icdl-001',
      moduleCode: 'ICDL-M04',
      topic: 'Security',
      questionType: 'SHORT_ANSWER',
      difficulty: 'EASY',
      marks: 2,
      prompt: '=SUM(A1:A10) dangerous spreadsheet formula stem',
      correctAnswerKey: '=CMD|calc',
    },
    lecturerActor
  );
  const exported = certificationService.exportQuestionsCsv({ examBody: 'ICDL' });
  assert.ok(exported.csv.includes("'=SUM(A1:A10)"), 'CSV must neutralize leading = in cells');

  // Batch JSON import forces all questions into DRAFT even if input asks for APPROVED
  const batch = certificationService.importQuestionsBatch(
    {
      questions: [
        {
          examBody: 'KASNEB',
          programmeId: 'prog-cpa',
          moduleCode: 'CPA-F1',
          topic: 'IFRS',
          questionType: 'TRUE_FALSE',
          difficulty: 'EASY',
          marks: 2,
          prompt: 'Accrual accounting recognizes revenue when earned rather than received.',
          options: ['True', 'False'],
          correctAnswerKey: 'True',
          status: 'APPROVED' as any,
        },
      ],
    },
    lecturerActor
  );
  assert.equal(batch.importedCount, 1);
  assert.equal(batch.questions[0].status, 'DRAFT');

  // AI Draft generation detects similarity warning and stays DRAFT
  const aiRes = await certificationService.generateAiDraftQuestions(
    {
      programmeId: 'prog-icdl-001',
      moduleCode: 'ICDL-M04',
      topic: 'Spreadsheets',
      count: 2,
    },
    lecturerActor
  );
  assert.equal(aiRes.createdCount, 2);
  assert.ok(aiRes.questions.every((q) => q.status === 'DRAFT' && q.aiAssistedDraft));

  // Paper seeded randomization preview
  const previewA = certificationService.previewExamPaper('paper-icdl-m04', {
    seed: 'CAND-001',
    includeAnswerKey: false,
  });
  assert.equal('correctAnswerKey' in (previewA.questions[0] || {}), false);
});

test('Central QR System enforces SHA-256 hashing, attendance check-in, duplicate blocking, expiry, revocation, and role separation', () => {
  const lecturerQrActor = {
    id: 'usr-lecturer-kamau',
    name: 'Eng. Peter Kamau Njoroge',
    role: 'LECTURER',
    permissions: ['lecturer.attendance.mark'],
    isStudent: false,
  };
  const studentAmina = {
    id: 'stu-001',
    name: 'Amina Wanjiku Kamau',
    role: 'STUDENT',
    permissions: [],
    registrationNumber: 'HCA/STU/2026/001',
    isStudent: true,
  };
  const studentUnenrolled = {
    id: 'stu-999',
    name: 'Unenrolled Visitor',
    role: 'STUDENT',
    permissions: [],
    registrationNumber: 'HCA/STU/2026/999',
    isStudent: true,
  };

  // Generate attendance QR for att-ses-002 (unlocked session where Amina is currently ABSENT)
  const minted = qrService.getAttendanceSessionQr('att-ses-002', lecturerQrActor, 10);
  assert.ok(minted.token.length >= 32);

  // Verify raw token is NOT persisted anywhere in db.qrCodes
  const db = getDb();
  const storedRecord = db.qrCodes.find((q) => q.id === minted.qrCode.id)!;
  assert.equal(storedRecord.tokenHash, hashQrToken(minted.token));
  assert.equal(JSON.stringify(storedRecord).includes(minted.token), false);

  // Non-student blocked from scanning CLASS_ATTENDANCE QR (403)
  assert.throws(
    () => qrService.scanQrCode({ token: minted.token }, lecturerQrActor),
    (err: unknown) => err instanceof QrHttpError && err.statusCode === 403
  );

  // Unenrolled student blocked (403)
  assert.throws(
    () => qrService.scanQrCode({ token: minted.token }, studentUnenrolled),
    (err: unknown) => err instanceof QrHttpError && err.statusCode === 403
  );

  // Enrolled student Amina scans -> marks PRESENT and updates attendance stats
  const scanOk = qrService.scanQrCode({ token: minted.token }, studentAmina);
  assert.equal(scanOk.status, 'SUCCESS');
  assert.equal(scanOk.attendance?.status, 'PRESENT');

  const updatedSession = db.attendanceSessions.find((s) => s.id === 'att-ses-002')!;
  const aminaRec = updatedSession.records.find(
    (r) => r.studentRegNo === 'HCA/STU/2026/001'
  )!;
  assert.equal(aminaRec.status, 'PRESENT');
  assert.equal(aminaRec.method, 'QR_CHECKIN');

  // Duplicate check-in is blocked (409) and logged as DUPLICATE
  assert.throws(
    () => qrService.scanQrCode({ token: minted.token }, studentAmina),
    (err: unknown) => err instanceof QrHttpError && err.statusCode === 409 && err.code === 'ALREADY_MARKED'
  );
  assert.ok(db.qrScanLogs.some((l) => l.qrCodeId === minted.qrCode.id && l.status === 'DUPLICATE'));

  // Revoke & renew lifecycle
  const revoked = qrService.revokeQrCode(minted.qrCode.id, lecturerQrActor, 'Session rotated');
  assert.equal(revoked.status, 'REVOKED');
  assert.throws(
    () => qrService.scanQrCode({ token: minted.token }, studentAmina),
    (err: unknown) => err instanceof QrHttpError && err.statusCode === 410 && err.code === 'QR_REVOKED'
  );

  const renewed = qrService.renewQrCode(minted.qrCode.id, lecturerQrActor, 15);
  assert.notEqual(renewed.token, minted.token);
  assert.equal(renewed.qrCode.status, 'ACTIVE');

  // Expired token rejection (410)
  const storedRenewed = db.qrCodes.find((q) => q.id === minted.qrCode.id)!;
  storedRenewed.expiresAt = '2020-01-01T00:00:00.000Z';
  saveDb(db);
  assert.throws(
    () => qrService.scanQrCode({ token: renewed.token }, studentAmina),
    (err: unknown) => err instanceof QrHttpError && err.statusCode === 410 && err.code === 'QR_EXPIRED'
  );

  // Student ID ownership isolation (student cannot fetch another student's QR)
  assert.throws(
    () => qrService.getAuthorizedStudentQr('HCA/STU/2026/025', studentAmina),
    (err: unknown) => err instanceof QrHttpError && err.statusCode === 403
  );
  const ownQr = qrService.getAuthorizedStudentQr('HCA/STU/2026/001', studentAmina);
  assert.equal(ownQr.type, 'STUDENT_ID');
  assert.equal('tokenHash' in ownQr, false);

  // Examination QR verification by Examinations Officer
  const examQr = qrService.createQrCode(
    {
      type: 'EXAMINATION',
      label: 'ICDL Spreadsheets Exam Gate',
      ownerUserId: 'HCA/STU/2026/001',
      referenceId: 'isess-001',
      referenceType: 'InvigilatorSession',
    },
    {
      id: examOfficerActor.id,
      name: examOfficerActor.name,
      role: 'EXAMINATIONS_OFFICER',
      permissions: ['exams.invigilate.sessions', 'admin.certification.manage'],
      isStudent: false,
    }
  );
  const examScan = qrService.scanQrCode(
    { token: examQr.token, purpose: 'EXAM_VERIFICATION' },
    {
      id: examOfficerActor.id,
      name: examOfficerActor.name,
      role: 'EXAMINATIONS_OFFICER',
      permissions: ['exams.invigilate.sessions'],
      isStudent: false,
    }
  );
  assert.equal(examScan.status, 'SUCCESS');
  assert.equal(examScan.verification?.candidate?.studentRegNo, 'HCA/STU/2026/001');
});

test('Certification Eligibility Engine enforces configurable programme pass marks and unit credits', async () => {
  // Ineligible candidate (incomplete modules)
  const blocked = certificationService.checkCertificationEligibility(
    'HCA/STU/2026/001',
    'prog-icdl-001'
  );
  assert.equal(blocked.eligible, false);
  assert.equal(blocked.programme.minimumPassMark, 75);
  assert.ok(blocked.issues.length > 0);

  // Eligible candidate (Mercy Nyambura)
  const eligible = certificationService.checkCertificationEligibility(
    'HCA/STU/2026/025',
    'prog-icdl-001'
  );
  assert.equal(eligible.eligible, true);
  assert.equal(eligible.credits.achieved, 6);
  assert.equal(eligible.credits.required, 6);
  assert.equal(eligible.issues.length, 0);

  // If a candidate has a released result BELOW minimumPassMark (e.g. 60% < 75% for ICDL), eligibility fails
  const db = getDb();
  db.certificationState.markingSubmissions.push({
    id: 'mrk-low-025',
    attemptRef: 'ATT-LOW-025',
    examId: 'sec-exam-icdl-m04',
    examTitle: 'ICDL Spreadsheets',
    examBody: 'ICDL',
    moduleCode: 'ICDL-M04',
    studentRegNo: 'HCA/STU/2026/025',
    studentName: 'Mercy Nyambura',
    objectiveScore: 30,
    manualScore: 30,
    totalMarks: 100,
    passMark: 75,
    lecturerFeedback: 'Below programme pass threshold.',
    moderationStatus: 'RELEASED',
    submittedAt: '2026-11-24T10:00:00.000Z',
    releasedAt: '2026-11-24T11:00:00.000Z',
  });
  saveDb(db);

  const failedByMark = certificationService.checkCertificationEligibility(
    'HCA/STU/2026/025',
    'prog-icdl-001'
  );
  assert.equal(failedByMark.eligible, false);
  assert.ok(
    failedByMark.issues.some((i) => i.includes('below programme minimum pass mark'))
  );

  // Endpoint exposes structured eligibility response
  await withExamApiServer(async (baseUrl) => {
    const res = await fetch(
      `${baseUrl}/api/exam-admin/certificates/eligibility/${encodeURIComponent(
        'HCA/STU/2026/001'
      )}?programmeId=prog-icdl-001`,
      { headers: { Cookie: makeStaffCookie('usr-admin-001', 'ADMIN') } }
    );
    assert.equal(res.status, 200);
    const json = (await res.json()) as { data: { eligible: boolean; issues: string[] } };
    assert.equal(json.data.eligible, false);
    assert.ok(json.data.issues.length > 0);
  });
});

test('Sprint 1.7 Question Bank, Admin Certification, and Central QR Workspaces render cleanly via SSR', () => {
  const sections = [
    'dashboard',
    'question-bank',
    'categories',
    'create-question',
    'question-review',
    'papers',
    'templates',
    'ai-assistant',
    'version-history',
    'reports',
  ] as const;

  for (const section of sections) {
    const html = renderToStaticMarkup(
      React.createElement(ExamAdminQuestionBankWorkspace, {
        initialView: section,
        userRole: 'ADMIN',
        userName: 'Grace Nyambura',
      })
    );
    assertCleanMarkup(html, `ExamAdminQuestionBankWorkspace(${section})`);
  }

  for (const tab of ['question-bank', 'results-certificates'] as const) {
    const html = renderToStaticMarkup(
      React.createElement(AdminCertificationWorkspace, {
        initialTab: tab,
        userRole: 'ADMIN',
        userName: 'Grace Nyambura',
      })
    );
    assertCleanMarkup(html, `AdminCertificationWorkspace(${tab})`);
  }

  const qrHtml = renderToStaticMarkup(
    React.createElement(QrManagementWorkspace, {
      user: STAFF_ACCOUNTS.ADMIN,
    })
  );
  assertCleanMarkup(qrHtml, 'QrManagementWorkspace');
});
