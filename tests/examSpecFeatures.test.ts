import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import test, { after, before } from 'node:test';
import express from 'express';

const dbFilePath = path.join(process.cwd(), '.data', 'hitech-portal-db.json');
const hadExistingDbFile = fs.existsSync(dbFilePath);
const originalDbFileContents = hadExistingDbFile ? fs.readFileSync(dbFilePath, 'utf8') : null;

const { getDb, saveDb } = await import('../server/data/store.ts');
const {
  PORTAL_SESSION_COOKIE_NAME,
  createSessionToken,
  SESSION_COOKIE_NAME,
} = await import('../server/middleware/auth.ts');
const { hashTokenSha256 } = await import('../server/lib/crypto.ts');
const { db, isPostgresConfigured } = await import('../src/db/index.ts');
const { userSessions, users } = await import('../src/db/schema.ts');
const { eq } = await import('drizzle-orm');
const { secureExamService } = await import('../server/modules/exams/secure/secureExam.service.ts');
const { default: examTimetableRoutes } = await import('../server/modules/exams/timetable/examTimetable.routes.ts');
const { default: examRemarkRoutes } = await import('../server/modules/exams/remarks/examRemark.routes.ts');
const createdPgSessionIds: string[] = [];
const createdPgUserIds: number[] = [];

let server: http.Server;
let baseUrl = '';

function staffCookie(role: string, predicate?: (a: any) => boolean): string {
  const account = getDb().staffAccounts.find((s) => s.role === role && (!predicate || predicate(s)));
  assert.ok(account, `seeded ${role} staff account is required`);
  const token = createSessionToken({ userId: account.id, role: account.role as never, iat: Date.now() });
  return `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`;
}

async function apiReq(pathname: string, options: { method?: string; cookie?: string; body?: unknown } = {}) {
  const headers: Record<string, string> = {};
  if (options.cookie) headers.Cookie = options.cookie;
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${baseUrl}${pathname}`, {
    method: options.method ?? 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  const text = await res.text();
  let json: any = {};
  try { json = JSON.parse(text); } catch { /* non-json */ }
  return { status: res.status, json, text };
}

before(async () => {
  const app = express();
  app.use(express.json({ limit: '10mb' }));
  app.use('/api/exams/timetable', examTimetableRoutes);
  app.use('/api/exams/remarks', examRemarkRoutes);
  await new Promise<void>((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      if (addr && typeof addr === 'object') baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

after(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
  if (isPostgresConfigured()) {
    for (const sid of createdPgSessionIds) {
      await db.delete(userSessions).where(eq(userSessions.id, sid)).catch(() => {});
    }
    for (const uid of createdPgUserIds) {
      await db.delete(users).where(eq(users.id, uid)).catch(() => {});
    }
  }
  if (hadExistingDbFile && originalDbFileContents !== null) {
    fs.writeFileSync(dbFilePath, originalDbFileContents, 'utf8');
  } else if (fs.existsSync(dbFilePath)) {
    fs.unlinkSync(dbFilePath);
  }
});

test('Secure exam randomization serves a stable per-session permutation with positional numbering', () => {
  const store = getDb();
  const now = new Date();
  const questions = Array.from({ length: 6 }, (_, i) => ({
    id: `rand-q-${i + 1}`,
    number: i + 1,
    type: 'SINGLE_CHOICE' as const,
    text: `Randomized question ${i + 1}`,
    marks: 2,
    options: [
      { id: 'A', text: 'Alpha' },
      { id: 'B', text: 'Beta' },
      { id: 'C', text: 'Gamma' },
      { id: 'D', text: 'Delta' },
    ],
    correctOptionIds: ['A'],
  }));
  const examId = `exam-rand-${Date.now()}`;
  store.secureExamDefinitions.unshift({
    id: examId,
    code: `RAND-${Date.now()}`,
    title: 'Randomization Test Paper',
    subject: 'Testing',
    unitCode: 'TEST301',
    durationMinutes: 30,
    totalMarks: 12,
    passMarks: 6,
    isPublished: true,
    startsAt: new Date(now.getTime() - 60_000).toISOString(),
    endsAt: new Date(now.getTime() + 3600_000).toISOString(),
    maxAttempts: 3,
    randomizeQuestions: true,
    instructions: ['Answer all questions.'],
    securityPolicy: store.secureExamDefinitions[0]?.securityPolicy ?? ({} as never),
    questions,
    createdById: 'test',
    createdByName: 'Test Harness',
    updatedAt: now.toISOString(),
  } as never);
  saveDb(store);

  const dto1 = secureExamService.startExamSession({
    examId,
    studentId: 'rand-student-1',
    studentRegNo: 'HCA/STU/RAND/001',
    studentName: 'Random One',
  });
  const servedIds = dto1.exam.questions.map((q: any) => q.id);
  assert.deepEqual([...servedIds].sort(), questions.map((q) => q.id).sort(), 'served questions are a permutation of the paper');
  assert.deepEqual(
    dto1.exam.questions.map((q: any) => q.number),
    [1, 2, 3, 4, 5, 6],
    'served questions are renumbered positionally'
  );

  const resumed = secureExamService.getStudentSession(dto1.id, 'rand-student-1');
  assert.deepEqual(
    resumed.exam.questions.map((q: any) => q.id),
    servedIds,
    'resuming the same session keeps the same served order'
  );
  const optionOrder1 = dto1.exam.questions.map((q: any) => (q.options ?? []).map((o: any) => o.id).join(''));
  const optionOrder2 = resumed.exam.questions.map((q: any) => (q.options ?? []).map((o: any) => o.id).join(''));
  assert.deepEqual(optionOrder2, optionOrder1, 'option order is stable across resume');

  const dto2 = secureExamService.startExamSession({
    examId,
    studentId: 'rand-student-2',
    studentRegNo: 'HCA/STU/RAND/002',
    studentName: 'Random Two',
  });
  const allSame =
    JSON.stringify(dto2.exam.questions.map((q: any) => q.id)) === JSON.stringify(servedIds) &&
    JSON.stringify(dto2.exam.questions.map((q: any) => (q.options ?? []).map((o: any) => o.id))) ===
      JSON.stringify(dto1.exam.questions.map((q: any) => (q.options ?? []).map((o: any) => o.id)));
  assert.equal(allSame, false, 'different candidates receive independently shuffled papers');
});

test('Physical exam venue attendance register enforces invigilator operation, ID verification, and script collection', async () => {
  const store = getDb();
  const lecturer = store.staffAccounts.find((s) => s.role === 'LECTURER');
  assert.ok(lecturer);
  const runId = `run-att-${Date.now()}`;
  const sessionId = `paper-att-${Date.now()}`;
  store.examTimetableState = {
    ...(store.examTimetableState ?? { venues: [], manualRegistrations: [], runs: [], auditLogs: [] }),
    runs: [
      {
        id: runId,
        reference: 'ETT-ATT-TEST',
        title: 'Attendance Register Test Run',
        status: 'PUBLISHED',
        config: {} as never,
        unscheduledIssues: [],
        audit: {} as never,
        generatedById: lecturer.id,
        generatedByName: lecturer.fullName,
        generatedAt: new Date().toISOString(),
        sessions: [
          {
            id: sessionId,
            unitKey: 'test301',
            unitCode: 'TEST301',
            unitTitle: 'Attendance Register Test',
            departmentName: 'Testing',
            examBody: 'HI_TECH_INTERNAL',
            deliveryMode: 'WRITTEN_HALL',
            campusId: 'cmp-nairobi',
            campusName: 'Nairobi Main Campus',
            examDate: '2026-12-20',
            slotId: 'slot-am',
            slotLabel: '08:00-11:00',
            startTime: '08:00',
            endTime: '11:00',
            durationMinutes: 180,
            venueId: 'venue-test',
            venueName: 'Main Hall A',
            venueCapacity: 100,
            invigilatorId: lecturer.id,
            invigilatorName: lecturer.fullName,
            invigilatorRole: lecturer.role,
            registeredCount: 2,
            studentRegNos: ['HCA/STU/TEST/001', 'HCA/STU/TEST/002'],
            occupancyPct: 2,
            softCapRelaxed: false,
          },
        ],
      },
    ],
  } as never;
  saveDb(store);

  const invigilatorCookie = staffCookie('LECTURER', (a) => a.id === lecturer.id);
  const intruderCookie = staffCookie('FINANCE_OFFICER');
  const attUrl = `/api/exams/timetable/runs/${runId}/sessions/${sessionId}/attendance`;

  const register = await apiReq(attUrl, { cookie: invigilatorCookie });
  assert.equal(register.status, 200);
  assert.equal(register.json.data.counts.registered, 2);
  assert.equal(register.json.data.counts.expected, 2);

  const intruder = await apiReq(attUrl, { cookie: intruderCookie });
  assert.equal(intruder.status, 403, 'non-invigilator staff cannot operate the register');

  const unverified = await apiReq(attUrl, {
    method: 'POST',
    cookie: invigilatorCookie,
    body: { studentRegNo: 'HCA/STU/TEST/001', action: 'CHECK_IN', idVerified: false },
  });
  assert.equal(unverified.status, 400, 'check-in requires verified identity');

  const checkedIn = await apiReq(attUrl, {
    method: 'POST',
    cookie: invigilatorCookie,
    body: { studentRegNo: 'HCA/STU/TEST/001', action: 'CHECK_IN', idVerified: true },
  });
  assert.equal(checkedIn.status, 200);
  assert.equal(checkedIn.json.data.counts.checkedIn, 1);

  const earlyScript = await apiReq(attUrl, {
    method: 'POST',
    cookie: invigilatorCookie,
    body: { studentRegNo: 'HCA/STU/TEST/002', action: 'COLLECT_SCRIPT' },
  });
  assert.equal(earlyScript.status, 409, 'script collection requires prior check-in');

  const collected = await apiReq(attUrl, {
    method: 'POST',
    cookie: invigilatorCookie,
    body: { studentRegNo: 'HCA/STU/TEST/001', action: 'COLLECT_SCRIPT' },
  });
  assert.equal(collected.status, 200);
  assert.equal(collected.json.data.counts.scriptsCollected, 1);
  assert.ok(collected.json.data.scriptsCollectedAt, 'session stamps when all present scripts are collected');

  const absent = await apiReq(attUrl, {
    method: 'POST',
    cookie: invigilatorCookie,
    body: { studentRegNo: 'HCA/STU/TEST/002', action: 'MARK_ABSENT', note: 'No-show' },
  });
  assert.equal(absent.status, 200);
  assert.equal(absent.json.data.counts.absent, 1);
});

test('Exam remark requests flow from student submission to staff amendment of released marks', async () => {
  const store = getDb();
  const studentRegNo = 'HCA/STU/2026/REMARK1';
  const studentUid = `test-remark-student-${Date.now()}`;
  const baseRegistration = store.registrations[0];
  assert.ok(baseRegistration, 'seeded registration exists to clone');
  store.registrations.unshift({
    ...baseRegistration,
    id: `reg-remark-${Date.now()}`,
    userAccountId: studentUid,
    email: `remark.student.${Date.now()}@example.co.ke`,
    fullName: 'Remark Test Student',
    registrationNumber: studentRegNo,
    assignedRole: 'STUDENT',
    status: 'ACTIVATED',
    portalAccessStatus: 'ACTIVATED',
  } as never);

  const submissionId = `sub-remark-${Date.now()}`;
  store.certificationState.markingSubmissions.unshift({
    id: submissionId,
    attemptRef: `ATT-REMARK-${Date.now()}`,
    examId: 'exam-remark-test',
    examTitle: 'Remark Workflow Paper',
    examBody: 'HI_TECH_INTERNAL',
    moduleCode: 'TEST301',
    studentRegNo,
    studentName: 'Remark Test Student',
    objectiveScore: 20,
    manualScore: 5,
    totalMarks: 50,
    passMark: 25,
    lecturerFeedback: 'Initial marking feedback.',
    moderationStatus: 'RELEASED',
    submittedAt: new Date().toISOString(),
    releasedAt: new Date().toISOString(),
  } as never);
  saveDb(store);

  let studentCookie = '';
  if (isPostgresConfigured()) {
    const email = `remark.student.${Date.now()}@example.co.ke`;
    const [insertedUser] = await db
      .insert(users)
      .values({
        uid: studentUid,
        email,
        fullName: 'Remark Test Student',
        primaryRole: 'STUDENT',
        registrationNumber: studentRegNo,
        accountStatus: 'ACTIVE',
        mustChangePassword: false,
        emailVerifiedAt: new Date(),
        emailVerificationRequired: false,
        requiresProfileCompletion: false,
      })
      .returning();
    createdPgUserIds.push(insertedUser.id);
    const sessionId = `sess-remark-${Date.now()}`;
    const rawToken = `tok-remark-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    await db.insert(userSessions).values({
      id: sessionId,
      userId: insertedUser.id,
      tokenHash: hashTokenSha256(rawToken),
      deviceLabel: 'Test Runner',
      expiresAt: new Date(Date.now() + 3600_000),
    });
    createdPgSessionIds.push(sessionId);
    studentCookie = `${PORTAL_SESSION_COOKIE_NAME}=${encodeURIComponent(rawToken)}`;
  } else {
    const studentToken = createSessionToken({ userId: studentUid, role: 'STUDENT' as never, iat: Date.now() });
    studentCookie = `${SESSION_COOKIE_NAME}=${encodeURIComponent(studentToken)}`;
  }

  const tooShort = await apiReq('/api/exams/remarks', {
    method: 'POST',
    cookie: studentCookie,
    body: { resultId: submissionId, reason: 'short' },
  });
  assert.equal(tooShort.status, 400);

  const created = await apiReq('/api/exams/remarks', {
    method: 'POST',
    cookie: studentCookie,
    body: {
      resultId: submissionId,
      reason: 'Questions 4 and 5 in Section B were marked against the wrong guide; please recheck.',
      grounds: 'Marking guide mismatch',
    },
  });
  assert.equal(created.status, 201, `expected 201 got ${created.status}: ${created.text}`);
  assert.equal(created.json.data.status, 'PENDING');
  assert.equal(created.json.data.publishedScoreAtRequest, 25);
  const remarkId = created.json.data.id;

  const duplicate = await apiReq('/api/exams/remarks', {
    method: 'POST',
    cookie: studentCookie,
    body: { resultId: submissionId, reason: 'Second request with enough detail to pass validation checks.' },
  });
  assert.equal(duplicate.status, 409);

  const myList = await apiReq('/api/exams/remarks', { cookie: studentCookie });
  assert.equal(myList.status, 200);
  assert.ok(myList.json.data.some((r: any) => r.id === remarkId));

  const lecturerCookieSingle = staffCookie('LECTURER');
  const decided = await apiReq(`/api/exams/remarks/${remarkId}/decide`, {
    method: 'POST',
    cookie: lecturerCookieSingle,
    body: { decision: 'AMEND', amendedManualScore: 9, comment: 'Section B rechecked against the correct guide; 4 extra marks awarded.' },
  });
  assert.equal(decided.status, 200, `expected 200 got ${decided.status}: ${decided.text}`);
  assert.equal(decided.json.data.status, 'AMENDED');
  assert.equal(decided.json.data.amendedManualScore, 9);

  const updated = getDb().certificationState.markingSubmissions.find((s) => s.id === submissionId);
  assert.equal(updated?.manualScore, 9, 'released submission manual score amended');
  assert.match(updated?.lecturerFeedback ?? '', /Remark review/);

  const reDecide = await apiReq(`/api/exams/remarks/${remarkId}/decide`, {
    method: 'POST',
    cookie: lecturerCookieSingle,
    body: { decision: 'UPHOLD', comment: 'Second decision attempt.' },
  });
  assert.equal(reDecide.status, 409);
});
