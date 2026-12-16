import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { registerHooks } from 'node:module';
import test, { after, before } from 'node:test';
import express from 'express';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { and, eq, inArray } from 'drizzle-orm';

registerHooks({
  resolve(specifier, context, nextResolve) {
    const clean = specifier.split(/[?#]/)[0];
    if (/\.(css|jpg|jpeg|png|gif|webp|svg|woff|woff2|ttf|otf|mp4|webm|avif|ico)$/i.test(clean)) {
      return {
        url: 'data:text/javascript,' + encodeURIComponent('export default "/mock-asset.jpg";'),
        shortCircuit: true,
      };
    }
    return nextResolve(specifier, context);
  },
});

const { db, isPostgresConfigured } = await import('../src/db/index.ts');
const {
  academicTranscripts,
  celebrationAuditLogs,
  certificateAuditLogs,
  certificateNumberSequences,
  certificateRecords,
  collegeCountdowns,
  gradingSchemes,
  graduateEligibility,
  graduationClearances,
  graduationEvents,
  graduationProgrammeItems,
  graduationRegistrations,
  notifications,
  transcriptAuditLogs,
  userSessions,
  users,
} = await import('../src/db/schema.ts');
const {
  PORTAL_SESSION_COOKIE_NAME,
  SESSION_COOKIE_NAME,
  createSessionToken,
} = await import('../server/middleware/auth.ts');
const { hashTokenSha256 } = await import('../server/lib/crypto.ts');
const { collegeEventsRouter } = await import(
  '../server/modules/college-events/events.api.routes.ts'
);
const {
  certificatesRouter,
  publicCertificatesRouter,
} = await import('../server/modules/certificates/certificate.routes.ts');
const {
  transcriptsRouter,
  publicTranscriptsRouter,
} = await import('../server/modules/transcripts/transcript.routes.ts');
const { eventApiErrorHandler } = await import(
  '../server/modules/college-events/events.api.errors.ts'
);
const { ROLE_TO_STAFF_PERMISSIONS } = await import('../server/modules/staff/staff.permissions.ts');

const {
  calculateCountdown,
  getCountdownStatus,
  isQuietCelebrationPath,
  sortCountdowns,
} = await import('../src/modules/college-events/countdown/countdown.engine.ts');
const { evaluateGraduateEligibility } = await import(
  '../src/modules/college-events/graduation/graduation.eligibility.ts'
);
const { evaluateClearanceSummary, validateClearanceDecision } = await import(
  '../src/modules/college-events/graduation/graduation.clearance.ts'
);
const { calculateGrade, validateGradeBands } = await import(
  '../src/modules/academics/transcripts/grading.engine.ts'
);
const { calculateGpa, summarizeTranscriptSemesters } = await import(
  '../src/modules/academics/transcripts/gpa.engine.ts'
);
const { evaluateTranscriptEligibility } = await import(
  '../src/modules/academics/transcripts/transcript.eligibility.ts'
);
const { buildPermittedNavigationTree } = await import('../src/config/navigationTree.ts');

const { LiveCountdown } = await import('../src/modules/college-events/countdown/LiveCountdown.tsx');
const { FeaturedCountdownSection } = await import(
  '../src/modules/college-events/countdown/FeaturedCountdownSection.tsx'
);
const { GraduationCountdown } = await import(
  '../src/modules/college-events/graduation/GraduationCountdown.tsx'
);
const { GraduationAdminDashboard } = await import(
  '../src/modules/college-events/graduation/GraduationAdminDashboard.tsx'
);
const { StudentGraduationPortal } = await import(
  '../src/modules/college-events/graduation/StudentGraduationPortal.tsx'
);
const { CertificateManagementDesk } = await import(
  '../src/modules/certification/certificates/CertificateManagementDesk.tsx'
);
const { StudentCertificatesPortal } = await import(
  '../src/modules/certification/certificates/StudentCertificatesPortal.tsx'
);
const { PublicCredentialVerifyPage } = await import(
  '../src/modules/certification/certificates/PublicCredentialVerifyPage.tsx'
);
const { TranscriptManagementDesk } = await import(
  '../src/modules/academics/transcripts/TranscriptManagementDesk.tsx'
);
const { StudentTranscriptsPortal } = await import(
  '../src/modules/academics/transcripts/StudentTranscriptsPortal.tsx'
);
const { default: GraduationPage } = await import('../src/website/events/GraduationPage.tsx');

const RUN_TAG = `t${Date.now()}`;
const TEST_PROG_CODE = 'QATST';

let server: http.Server;
let baseUrl = '';

const createdCountdownIds: string[] = [];
const createdGradEventIds: string[] = [];
const createdRegistrationIds: string[] = [];
const createdCertificateIds: string[] = [];
const createdTranscriptIds: string[] = [];
const createdSchemeIds: string[] = [];
const createdUserIds: number[] = [];
const createdPdfPaths: string[] = [];

interface TestStudent {
  pgId: number;
  uid: string;
  email: string;
  fullName: string;
  cookie: string;
}

let studentA: TestStudent;
let studentB: TestStudent;

function staffCookie(
  userId: string,
  role: 'ADMIN' | 'REGISTRAR' | 'FINANCE_OFFICER' | 'LIBRARIAN' | 'HOD' | 'LECTURER'
): string {
  const token = createSessionToken({ userId, role, iat: Date.now() });
  return `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`;
}

async function createTempStudent(suffix: string, fullName: string): Promise<TestStudent> {
  const uid = `usr-test-stu-${RUN_TAG}-${suffix}`;
  const email = `gradtest.${RUN_TAG}.${suffix}@hitech.test`;
  const regNo = `TST/STU/2099/${RUN_TAG.slice(-5)}${suffix}`;
  const [inserted] = await db
    .insert(users)
    .values({
      uid,
      email,
      registrationNumber: regNo,
      fullName,
      primaryRole: 'STUDENT',
      accountStatus: 'ACTIVE',
      emailVerificationRequired: false,
    })
    .returning({ id: users.id });
  createdUserIds.push(inserted.id);

  const rawSession = crypto.randomBytes(24).toString('base64url');
  await db.insert(userSessions).values({
    id: `sess-${RUN_TAG}-${suffix}`,
    userId: inserted.id,
    tokenHash: hashTokenSha256(rawSession),
    expiresAt: new Date(Date.now() + 3_600_000),
  });

  return {
    pgId: inserted.id,
    uid,
    email,
    fullName,
    cookie: `${PORTAL_SESSION_COOKIE_NAME}=${encodeURIComponent(rawSession)}`,
  };
}

function assertCleanMarkup(label: string, html: string): void {
  assert.ok(html.length > 0, `${label}: rendered empty HTML`);
  assert.ok(!html.includes('animate-pulse'), `${label}: found animate-pulse`);
  assert.ok(!html.includes('border-l-4'), `${label}: found border-l-4`);
  assert.ok(!/style="/i.test(html), `${label}: found inline style="..."`);
}

function extractTokenFromUrl(url: string): string {
  const parts = url.split('/').filter(Boolean);
  return decodeURIComponent(parts[parts.length - 1] ?? '');
}

before(async () => {
  const app = express();
  app.use(express.json());
  app.use('/api/college-events', collegeEventsRouter);
  app.use('/api/public/certificates', publicCertificatesRouter);
  app.use('/api/public/transcripts', publicTranscriptsRouter);
  app.use('/api/certificates', certificatesRouter);
  app.use('/api/academics/transcripts', transcriptsRouter);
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

  if (isPostgresConfigured()) {
    studentA = await createTempStudent('a', 'Wanjiru Mwangi');
    studentB = await createTempStudent('b', 'Brian Otieno');
  }
});

after(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));

  if (isPostgresConfigured()) {
    if (createdCountdownIds.length > 0) {
      await db.delete(collegeCountdowns).where(inArray(collegeCountdowns.id, createdCountdownIds));
    }
    if (createdRegistrationIds.length > 0) {
      await db
        .delete(graduationClearances)
        .where(inArray(graduationClearances.registrationId, createdRegistrationIds));
      await db
        .delete(graduationRegistrations)
        .where(inArray(graduationRegistrations.id, createdRegistrationIds));
    }
    if (createdGradEventIds.length > 0) {
      await db
        .delete(celebrationAuditLogs)
        .where(inArray(celebrationAuditLogs.eventId, createdGradEventIds));
      await db
        .delete(graduateEligibility)
        .where(inArray(graduateEligibility.graduationEventId, createdGradEventIds));
      await db
        .delete(graduationProgrammeItems)
        .where(inArray(graduationProgrammeItems.graduationEventId, createdGradEventIds));
      await db.delete(graduationEvents).where(inArray(graduationEvents.id, createdGradEventIds));
    }
    if (createdCertificateIds.length > 0) {
      await db
        .delete(certificateAuditLogs)
        .where(inArray(certificateAuditLogs.certificateId, createdCertificateIds));
      await db
        .delete(certificateRecords)
        .where(inArray(certificateRecords.id, createdCertificateIds));
    }
    await db
      .delete(certificateNumberSequences)
      .where(eq(certificateNumberSequences.programmeCode, TEST_PROG_CODE));

    if (createdTranscriptIds.length > 0) {
      await db
        .delete(transcriptAuditLogs)
        .where(inArray(transcriptAuditLogs.transcriptId, createdTranscriptIds));
      await db
        .delete(academicTranscripts)
        .where(inArray(academicTranscripts.id, createdTranscriptIds));
    }
    if (createdSchemeIds.length > 0) {
      await db.delete(gradingSchemes).where(inArray(gradingSchemes.id, createdSchemeIds));
    }
    if (createdUserIds.length > 0) {
      await db.delete(notifications).where(inArray(notifications.recipientUserId, createdUserIds));
      await db.delete(userSessions).where(inArray(userSessions.userId, createdUserIds));
      await db.delete(users).where(inArray(users.id, createdUserIds));
    }
  }

  for (const filePath of createdPdfPaths) {
    await fs.unlink(filePath).catch(() => {});
  }
});

test('Pure countdown, graduation, grading, GPA, and transcript eligibility engines enforce business rules', () => {
  const now = new Date('2026-10-01T09:00:00+03:00');
  const future = '2026-10-03T11:30:45+03:00';
  const rem = calculateCountdown(future, now);
  assert.equal(rem.completed, false);
  assert.equal(rem.days, 2);
  assert.equal(rem.hours, 2);
  assert.equal(rem.minutes, 30);
  assert.equal(rem.seconds, 45);
  assert.equal(getCountdownStatus(future, now), 'UPCOMING');
  assert.equal(getCountdownStatus('2026-10-01T08:00:00+03:00', now, '2026-10-01T12:00:00+03:00'), 'LIVE');
  assert.equal(getCountdownStatus('2026-09-30T08:00:00+03:00', now, '2026-09-30T12:00:00+03:00'), 'COMPLETED');
  assert.equal(isQuietCelebrationPath('/portal/student/exams/online'), true);
  assert.equal(isQuietCelebrationPath('/portal/student/fees/pay'), true);
  assert.equal(isQuietCelebrationPath('/graduation'), false);

  const sorted = sortCountdowns(
    [
      {
        id: 'low',
        title: 'Low',
        category: 'CUSTOM',
        targetDate: '2026-12-01T00:00:00Z',
        timezone: 'Africa/Nairobi',
        isPublished: true,
        showOnWebsite: true,
        showOnPortal: true,
        showOnMobile: true,
        showOnDashboard: true,
        priority: 10,
        createdAt: '2026-01-01T00:00:00Z',
      },
      {
        id: 'high',
        title: 'High',
        category: 'GRADUATION',
        targetDate: '2026-12-10T00:00:00Z',
        timezone: 'Africa/Nairobi',
        isPublished: true,
        showOnWebsite: true,
        showOnPortal: true,
        showOnMobile: true,
        showOnDashboard: true,
        priority: 95,
        createdAt: '2026-01-01T00:00:00Z',
      },
    ],
    now
  );
  assert.equal(sorted[0].id, 'high');

  // Eligibility never auto-sets APPROVED
  const elig = evaluateGraduateEligibility({
    completedUnits: 12,
    requiredUnits: 12,
    outstandingAssessments: 0,
    outstandingExaminations: 0,
    finalResultsApproved: true,
    programmeCompletionConfirmed: true,
  });
  assert.equal(elig.status, 'ELIGIBLE');
  assert.notEqual(elig.status, 'APPROVED');

  const blocked = evaluateGraduateEligibility({
    completedUnits: 8,
    requiredUnits: 12,
    outstandingAssessments: 1,
    outstandingExaminations: 0,
    finalResultsApproved: false,
    programmeCompletionConfirmed: false,
    disciplinaryHold: true,
  });
  assert.equal(blocked.status, 'NOT_ELIGIBLE');

  // Missing clearance departments are never treated as cleared
  const partialClearance = evaluateClearanceSummary([
    { department: 'ACADEMIC', status: 'CLEARED' },
    { department: 'FINANCE', status: 'WAIVED' },
  ]);
  assert.equal(partialClearance.isFullyCleared, false);
  assert.deepEqual(partialClearance.missingDepartments, ['LIBRARY', 'ADMINISTRATION']);
  assert.equal(validateClearanceDecision({ status: 'WAIVED', remarks: '' }).valid, false);
  assert.equal(
    validateClearanceDecision({ status: 'WAIVED', remarks: 'Senate approved fee waiver' }).valid,
    true
  );

  // Grading bands & GPA
  assert.equal(
    validateGradeBands([
      { grade: 'A', minimumScore: 70, maximumScore: 100, gradePoints: 4, passing: true },
      { grade: 'B', minimumScore: 60, maximumScore: 75, gradePoints: 3, passing: true },
    ]).valid,
    false
  );
  const scheme = {
    maximumScore: 100,
    passingScore: 40,
    bands: [
      { grade: 'A', minimumScore: 70, maximumScore: 100, gradePoints: 4.0, passing: true },
      { grade: 'B', minimumScore: 60, maximumScore: 69.99, gradePoints: 3.0, passing: true },
      { grade: 'F', minimumScore: 0, maximumScore: 39.99, gradePoints: 0.0, passing: false },
    ],
  };
  assert.equal(calculateGrade(82, scheme)?.grade, 'A');
  assert.equal(calculateGpa([{ creditUnits: 3, gradePoints: 4 }, { creditUnits: 3, gradePoints: 3 }]), 3.5);
  assert.equal(
    calculateGpa([
      { creditUnits: 3, gradePoints: 4 },
      { creditUnits: 3, gradePoints: 0, attemptType: 'EXEMPT' },
    ]),
    4
  );

  const sems = summarizeTranscriptSemesters([
    {
      unitId: 'u1',
      unitCode: 'ICT101',
      unitName: 'Networking',
      academicYear: '2026',
      semester: 'Sem 1',
      creditUnits: 3,
      finalScore: 78,
      grade: 'A',
      gradePoints: 4,
      resultStatus: 'APPROVED',
      attemptType: 'REGULAR',
    },
    {
      unitId: 'u2',
      unitCode: 'ICT102',
      unitName: 'Databases',
      academicYear: '2026',
      semester: 'Sem 1',
      creditUnits: 3,
      finalScore: 64,
      grade: 'B',
      gradePoints: 3,
      resultStatus: 'PUBLISHED',
      attemptType: 'REGULAR',
    },
  ]);
  assert.equal(sems.length, 1);
  assert.equal(sems[0].creditsEarned, 6);
  assert.equal(sems[0].semesterGpa, 3.5);

  assert.equal(
    evaluateTranscriptEligibility({
      transcriptType: 'INTERIM',
      units: [{ unitCode: 'ICT101', resultStatus: 'DRAFT' }],
      programmeCompletionApproved: false,
    }).eligible,
    false
  );
  assert.equal(
    evaluateTranscriptEligibility({
      transcriptType: 'FINAL',
      units: [{ unitCode: 'ICT101', resultStatus: 'APPROVED' }],
      programmeCompletionApproved: false,
    }).eligible,
    false
  );
  assert.equal(
    evaluateTranscriptEligibility({
      transcriptType: 'FINAL',
      units: [{ unitCode: 'ICT101', resultStatus: 'APPROVED' }],
      programmeCompletionApproved: true,
    }).eligible,
    true
  );
});

test('Navigation tree exposes graduation, certificates, and transcripts strictly to permitted roles', () => {
  const regPaths = new Set(
    buildPermittedNavigationTree({
      role: 'REGISTRAR',
      actualRole: 'REGISTRAR',
      permissions: [...ROLE_TO_STAFF_PERMISSIONS.REGISTRAR],
    }).items.map((i) => i.path)
  );
  assert.ok(regPaths.has('/staff/graduation'));
  assert.ok(regPaths.has('/staff/certificates'));
  assert.ok(regPaths.has('/staff/transcripts'));

  const finPaths = new Set(
    buildPermittedNavigationTree({
      role: 'FINANCE_OFFICER',
      actualRole: 'FINANCE_OFFICER',
      permissions: [...ROLE_TO_STAFF_PERMISSIONS.FINANCE_OFFICER],
    }).items.map((i) => i.path)
  );
  assert.ok(finPaths.has('/staff/graduation'));
  assert.equal(finPaths.has('/staff/certificates'), false);

  const superPaths = new Set(
    buildPermittedNavigationTree({
      role: 'ADMIN',
      actualRole: 'SUPER_ADMIN',
      permissions: [...ROLE_TO_STAFF_PERMISSIONS.ADMIN],
    }).items.map((i) => i.path)
  );
  assert.equal(superPaths.has('/staff/graduation'), false);
  assert.equal(superPaths.has('/staff/certificates'), false);
  assert.equal(superPaths.has('/staff/transcripts'), false);

  const cashierPaths = new Set(
    buildPermittedNavigationTree({
      role: 'FINANCE_OFFICER',
      actualRole: 'CASHIER',
      permissions: [...ROLE_TO_STAFF_PERMISSIONS.FINANCE_OFFICER],
    }).items.map((i) => i.path)
  );
  assert.equal(cashierPaths.has('/staff/graduation'), false);
});

test('Protected endpoints fail closed with 401 and public verification endpoints return 200 NOT_FOUND', async () => {
  for (const url of [
    '/api/college-events/graduation/me',
    '/api/college-events/graduation/events',
    '/api/college-events/countdowns/admin',
    '/api/certificates/me',
    '/api/certificates',
    '/api/academics/transcripts/me',
    '/api/academics/transcripts',
    '/api/academics/transcripts/grading-schemes',
  ]) {
    const res = await fetch(`${baseUrl}${url}`);
    assert.equal(res.status, 401, `${url} should return 401 when unauthenticated`);
  }

  for (const url of [
    '/api/college-events/countdowns',
    '/api/college-events/countdowns/featured',
    '/api/college-events/graduation',
    '/api/college-events/graduation/countdown',
  ]) {
    const res = await fetch(`${baseUrl}${url}`);
    assert.equal(res.status, 200, `${url} should return 200 publicly`);
  }

  const badCert = await (await fetch(`${baseUrl}/api/public/certificates/verify/invalid`)).json() as {
    data: { valid: boolean; status: string };
  };
  assert.equal(badCert.data.valid, false);
  assert.equal(badCert.data.status, 'NOT_FOUND');

  const badTrn = await (await fetch(`${baseUrl}/api/public/transcripts/verify/invalid`)).json() as {
    data: { valid: boolean; status: string };
  };
  assert.equal(badTrn.data.valid, false);
  assert.equal(badTrn.data.status, 'NOT_FOUND');
});

test('Countdown CRUD, featured endpoint, and graduation lifecycle enforce RBAC and atomic clearances', async (t) => {
  if (!isPostgresConfigured()) {
    t.skip('PostgreSQL not configured');
    return;
  }

  const registrarCookie = staffCookie('usr-reg-001', 'REGISTRAR');
  const financeCookie = staffCookie('usr-fin-001', 'FINANCE_OFFICER');
  const librarianCookie = staffCookie('usr-lib-001', 'LIBRARIAN');
  const hodCookie = staffCookie('usr-hod-001', 'HOD');
  const lecturerCookie = staffCookie('usr-lecturer-kamau', 'LECTURER');

  // Countdown CRUD
  const futureIso = new Date(Date.now() + 30 * 86_400_000).toISOString();
  const cdCreate = await fetch(`${baseUrl}/api/college-events/countdowns`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: registrarCookie },
    body: JSON.stringify({
      title: `QA Countdown ${RUN_TAG}`,
      category: 'ADMISSION',
      targetDate: futureIso,
      isPublished: true,
      isFeatured: false,
      priority: 88,
      showOnWebsite: true,
    }),
  });
  assert.equal(cdCreate.status, 201);
  const cd = ((await cdCreate.json()) as { data: { id: string; title: string } }).data;
  createdCountdownIds.push(cd.id);

  const cdPatch = await fetch(`${baseUrl}/api/college-events/countdowns/${cd.id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: registrarCookie },
    body: JSON.stringify({ title: `QA Countdown Updated ${RUN_TAG}` }),
  });
  assert.equal(cdPatch.status, 200);

  const cdList = (await (
    await fetch(`${baseUrl}/api/college-events/countdowns?surface=website&limit=24`)
  ).json()) as { data: Array<{ id: string; title: string; targetDate: string }> };
  assert.ok(cdList.data.some((row) => row.id === cd.id && row.title.includes('Updated')));

  const cdDel = await fetch(`${baseUrl}/api/college-events/countdowns/${cd.id}`, {
    method: 'DELETE',
    headers: { Cookie: registrarCookie },
  });
  assert.equal(cdDel.status, 200);
  createdCountdownIds.pop();

  // Lecturer blocked from creating graduation event
  const lecDenied = await fetch(`${baseUrl}/api/college-events/graduation/events`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: lecturerCookie },
    body: JSON.stringify({
      title: `Blocked Ceremony ${RUN_TAG}`,
      academicYear: '2026',
      ceremonyDate: futureIso,
      venue: 'Main Hall',
    }),
  });
  assert.equal(lecDenied.status, 403);

  // Create -> publish -> open registration
  const evCreate = await fetch(`${baseUrl}/api/college-events/graduation/events`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: registrarCookie },
    body: JSON.stringify({
      title: `QA Congregation ${RUN_TAG}`,
      academicYear: '2026',
      ceremonyDate: new Date(Date.now() + 45 * 86_400_000).toISOString(),
      registrationOpeningDate: new Date(Date.now() - 86_400_000).toISOString(),
      registrationClosingDate: new Date(Date.now() + 20 * 86_400_000).toISOString(),
      venue: 'Convocation Pavilion',
      maximumGuests: 2,
      status: 'DRAFT',
    }),
  });
  assert.equal(evCreate.status, 201);
  const gradEv = ((await evCreate.json()) as { data: { id: string; status: string } }).data;
  createdGradEventIds.push(gradEv.id);
  assert.equal(gradEv.status, 'DRAFT');

  const pubRes = await fetch(`${baseUrl}/api/college-events/graduation/events/${gradEv.id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: registrarCookie },
    body: JSON.stringify({ status: 'PUBLISHED' }),
  });
  assert.equal(pubRes.status, 200);

  const openRes = await fetch(`${baseUrl}/api/college-events/graduation/events/${gradEv.id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: registrarCookie },
    body: JSON.stringify({ status: 'REGISTRATION_OPEN', registrationEnabled: true }),
  });
  assert.equal(openRes.status, 200);

  // Add programme item
  const progRes = await fetch(
    `${baseUrl}/api/college-events/graduation/events/${gradEv.id}/programme`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: registrarCookie },
      body: JSON.stringify({
        sortOrder: 1,
        timeLabel: '09:00 AM',
        title: 'Academic Procession',
        itemType: 'CEREMONY',
      }),
    }
  );
  assert.equal(progRes.status, 201);

  // Evaluate eligibility (must NOT auto-set APPROVED)
  const eligRes = await fetch(
    `${baseUrl}/api/college-events/graduation/events/${gradEv.id}/eligibility`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: registrarCookie },
      body: JSON.stringify({
        studentId: studentA.uid,
        studentName: studentA.fullName,
        programmeId: 'prog-dit',
        programmeName: 'Diploma in ICT',
        completedUnits: 12,
        requiredUnits: 12,
        outstandingAssessments: 0,
        outstandingExaminations: 0,
        finalResultsApproved: true,
        programmeCompletionConfirmed: true,
      }),
    }
  );
  assert.equal(eligRes.status, 201);
  const elig = ((await eligRes.json()) as { data: { id: string; status: string } }).data;
  assert.equal(elig.status, 'ELIGIBLE');

  // Lecturer blocked from approving eligibility
  const lecApproveDenied = await fetch(
    `${baseUrl}/api/college-events/graduation/events/${gradEv.id}/eligibility/${elig.id}/approve`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: lecturerCookie },
      body: JSON.stringify({}),
    }
  );
  assert.equal(lecApproveDenied.status, 403);

  // Registrar approves eligibility
  const approveElig = await fetch(
    `${baseUrl}/api/college-events/graduation/events/${gradEv.id}/eligibility/${elig.id}/approve`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: registrarCookie },
      body: JSON.stringify({ awardClassification: 'Distinction' }),
    }
  );
  assert.equal(approveElig.status, 200);

  // Student A registers (attempting spoofed studentId in body — must use session uid)
  const regRes = await fetch(
    `${baseUrl}/api/college-events/graduation/events/${gradEv.id}/register`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: studentA.cookie },
      body: JSON.stringify({
        studentId: studentB.uid,
        attendanceConfirmed: true,
        guestCount: 2,
        gownSize: 'M',
      }),
    }
  );
  assert.equal(regRes.status, 201);
  const reg = ((await regRes.json()) as {
    data: {
      id: string;
      studentId: string;
      clearances: Array<{ department: string; status: string }>;
    };
  }).data;
  createdRegistrationIds.push(reg.id);
  assert.equal(reg.studentId, studentA.uid);
  assert.equal(reg.clearances.length, 4);
  assert.ok(reg.clearances.every((c) => c.status === 'PENDING'));

  // Duplicate registration rejected 409
  const dupReg = await fetch(
    `${baseUrl}/api/college-events/graduation/events/${gradEv.id}/register`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: studentA.cookie },
      body: JSON.stringify({ attendanceConfirmed: true, guestCount: 1, gownSize: 'M' }),
    }
  );
  assert.equal(dupReg.status, 409);

  // Cross-department RBAC denial: FINANCE_OFFICER cannot clear LIBRARY
  const crossDept = await fetch(
    `${baseUrl}/api/college-events/graduation/registrations/${reg.id}/clearances/LIBRARY`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: financeCookie },
      body: JSON.stringify({ status: 'CLEARED', remarks: 'Cleared' }),
    }
  );
  assert.equal(crossDept.status, 403);

  // Waiver without reason rejected 400
  const badWaiver = await fetch(
    `${baseUrl}/api/college-events/graduation/registrations/${reg.id}/clearances/FINANCE`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: registrarCookie },
      body: JSON.stringify({ status: 'WAIVED', remarks: '' }),
    }
  );
  assert.equal(badWaiver.status, 400);

  // Approving registration before all 4 clearances are satisfied fails 409 CLEARANCE_INCOMPLETE
  const earlyApprove = await fetch(
    `${baseUrl}/api/college-events/graduation/registrations/${reg.id}/review`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: registrarCookie },
      body: JSON.stringify({ status: 'APPROVED' }),
    }
  );
  assert.equal(earlyApprove.status, 409);

  // Clear all 4 departments with appropriate roles
  assert.equal(
    (
      await fetch(
        `${baseUrl}/api/college-events/graduation/registrations/${reg.id}/clearances/ACADEMIC`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', Cookie: hodCookie },
          body: JSON.stringify({ status: 'CLEARED', remarks: 'Units verified' }),
        }
      )
    ).status,
    200
  );
  assert.equal(
    (
      await fetch(
        `${baseUrl}/api/college-events/graduation/registrations/${reg.id}/clearances/FINANCE`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', Cookie: financeCookie },
          body: JSON.stringify({ status: 'CLEARED', remarks: 'Zero balance' }),
        }
      )
    ).status,
    200
  );
  assert.equal(
    (
      await fetch(
        `${baseUrl}/api/college-events/graduation/registrations/${reg.id}/clearances/LIBRARY`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', Cookie: librarianCookie },
          body: JSON.stringify({ status: 'CLEARED', remarks: 'No overdue books' }),
        }
      )
    ).status,
    200
  );
  assert.equal(
    (
      await fetch(
        `${baseUrl}/api/college-events/graduation/registrations/${reg.id}/clearances/ADMINISTRATION`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', Cookie: registrarCookie },
          body: JSON.stringify({ status: 'WAIVED', remarks: 'Approved by Senate administration desk' }),
        }
      )
    ).status,
    200
  );

  // Approve registration now that all 4 clearances are satisfied
  const finalApprove = await fetch(
    `${baseUrl}/api/college-events/graduation/registrations/${reg.id}/review`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: registrarCookie },
      body: JSON.stringify({ status: 'APPROVED', seatNumber: 'A-01' }),
    }
  );
  assert.equal(finalApprove.status, 200);

  // Dashboard metrics match real DB rows
  const dash = (await (
    await fetch(`${baseUrl}/api/college-events/graduation/events/${gradEv.id}/dashboard`, {
      headers: { Cookie: registrarCookie },
    })
  ).json()) as {
    data: {
      approvedEligibilityCount: number;
      registeredStudentsCount: number;
      fullyClearedCount: number;
      approvedRegistrationsCount: number;
    };
  };
  assert.equal(dash.data.approvedEligibilityCount, 1);
  assert.equal(dash.data.registeredStudentsCount, 1);
  assert.equal(dash.data.fullyClearedCount, 1);
  assert.equal(dash.data.approvedRegistrationsCount, 1);
});

test('Certificate lifecycle enforces serial numbering, hashed tokens, download gating, public privacy, revocation, and replacement', async (t) => {
  if (!isPostgresConfigured()) {
    t.skip('PostgreSQL not configured');
    return;
  }

  const registrarCookie = staffCookie('usr-reg-001', 'REGISTRAR');

  const createRes = await fetch(`${baseUrl}/api/certificates`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: registrarCookie },
    body: JSON.stringify({
      studentId: studentA.uid,
      studentName: studentA.fullName,
      qualificationId: 'qual-dit',
      qualificationName: 'Diploma in Information Communication Technology',
      certificateType: 'DIPLOMA',
      programmeCode: TEST_PROG_CODE,
      awardClassification: 'Distinction',
    }),
  });
  assert.equal(createRes.status, 201);
  const cert = ((await createRes.json()) as {
    data: { id: string; certificateNumber: string; status: string };
  }).data;
  createdCertificateIds.push(cert.id);
  assert.equal(cert.status, 'DRAFT');
  assert.match(cert.certificateNumber, new RegExp(`^HTC/\\d{4}/${TEST_PROG_CODE}/\\d{6}$`));

  // Download while DRAFT denied 403
  assert.equal(
    (
      await fetch(`${baseUrl}/api/certificates/${cert.id}/download`, {
        headers: { Cookie: registrarCookie },
      })
    ).status,
    403
  );

  // submit -> approve -> generate
  assert.equal(
    (
      await fetch(`${baseUrl}/api/certificates/${cert.id}/submit`, {
        method: 'POST',
        headers: { Cookie: registrarCookie },
      })
    ).status,
    200
  );
  assert.equal(
    (
      await fetch(`${baseUrl}/api/certificates/${cert.id}/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: registrarCookie },
        body: JSON.stringify({ reason: 'Senate approved' }),
      })
    ).status,
    200
  );
  const genRes = await fetch(`${baseUrl}/api/certificates/${cert.id}/generate`, {
    method: 'POST',
    headers: { Cookie: registrarCookie },
  });
  assert.equal(genRes.status, 200);
  const genData = ((await genRes.json()) as { data: { documentStorageKey?: string | null } }).data;
  if (genData.documentStorageKey) {
    createdPdfPaths.push(
      path.resolve(process.cwd(), '.data', 'secure-credentials', 'certificates', genData.documentStorageKey)
    );
  }

  // Download while GENERATED still denied 403
  assert.equal(
    (
      await fetch(`${baseUrl}/api/certificates/${cert.id}/download`, {
        headers: { Cookie: studentA.cookie },
      })
    ).status,
    403
  );

  // Issue
  const issueRes = await fetch(`${baseUrl}/api/certificates/${cert.id}/issue`, {
    method: 'POST',
    headers: { Cookie: registrarCookie },
  });
  assert.equal(issueRes.status, 200);
  const issued = ((await issueRes.json()) as {
    data: { status: string; verificationUrl: string; documentStorageKey?: string | null };
  }).data;
  assert.equal(issued.status, 'ISSUED');
  assert.ok(issued.verificationUrl.includes('/verify-certificate/'));
  if (issued.documentStorageKey) {
    createdPdfPaths.push(
      path.resolve(process.cwd(), '.data', 'secure-credentials', 'certificates', issued.documentStorageKey)
    );
  }

  const rawToken = extractTokenFromUrl(issued.verificationUrl);
  assert.ok(rawToken.length >= 20);

  // Verify DB stores ONLY SHA-256 hash and raw token never appears in audit logs
  const [dbRow] = await db
    .select({ hash: certificateRecords.verificationTokenHash })
    .from(certificateRecords)
    .where(eq(certificateRecords.id, cert.id));
  assert.ok(dbRow?.hash);
  assert.notEqual(dbRow.hash, rawToken);
  assert.equal(dbRow.hash, hashTokenSha256(rawToken));

  const audits = await db
    .select()
    .from(certificateAuditLogs)
    .where(eq(certificateAuditLogs.certificateId, cert.id));
  assert.equal(JSON.stringify(audits).includes(rawToken), false);

  // Download while ISSUED: owner & registrar get %PDF-, unrelated student B gets 403
  const ownerPdf = await fetch(`${baseUrl}/api/certificates/${cert.id}/download`, {
    headers: { Cookie: studentA.cookie },
  });
  assert.equal(ownerPdf.status, 200);
  const ownerBuf = Buffer.from(await ownerPdf.arrayBuffer());
  assert.equal(ownerBuf.subarray(0, 5).toString('utf8'), '%PDF-');

  const otherPdf = await fetch(`${baseUrl}/api/certificates/${cert.id}/download`, {
    headers: { Cookie: studentB.cookie },
  });
  assert.equal(otherPdf.status, 403);

  // Public verification returns VALID with holderInitials and NO PII/download link
  const verifyPayload = (await (
    await fetch(`${baseUrl}/api/public/certificates/verify/${encodeURIComponent(rawToken)}`)
  ).json()) as { data: Record<string, unknown> };
  assert.equal(verifyPayload.data.valid, true);
  assert.equal(verifyPayload.data.status, 'VALID');
  assert.equal(verifyPayload.data.holderInitials, 'W. M.');
  const serializedVerify = JSON.stringify(verifyPayload.data);
  assert.equal(serializedVerify.includes(studentA.email), false);
  assert.equal(serializedVerify.includes('Wanjiru Mwangi'), false);
  assert.equal(serializedVerify.includes('download'), false);
  assert.equal(serializedVerify.includes('documentStorageKey'), false);

  // Revoke -> public verify returns REVOKED
  const revRes = await fetch(`${baseUrl}/api/certificates/${cert.id}/revoke`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: registrarCookie },
    body: JSON.stringify({ reason: 'Name spelling amendment requested' }),
  });
  assert.equal(revRes.status, 200);

  const verifyRevoked = (await (
    await fetch(`${baseUrl}/api/public/certificates/verify/${encodeURIComponent(rawToken)}`)
  ).json()) as { data: { valid: boolean; status: string } };
  assert.equal(verifyRevoked.data.valid, false);
  assert.equal(verifyRevoked.data.status, 'REVOKED');

  // Replace -> creates new DRAFT with replacedFromId and marks original REPLACED
  const repRes = await fetch(`${baseUrl}/api/certificates/${cert.id}/replace`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: registrarCookie },
    body: JSON.stringify({ reason: 'Issued corrected spelling replacement' }),
  });
  assert.equal(repRes.status, 201);
  const repData = ((await repRes.json()) as {
    data: {
      original: { status: string };
      replacement: { id: string; status: string; replacedFromId: string };
    };
  }).data;
  createdCertificateIds.push(repData.replacement.id);
  assert.equal(repData.original.status, 'REPLACED');
  assert.equal(repData.replacement.status, 'DRAFT');
  assert.equal(repData.replacement.replacedFromId, cert.id);
});

test('Grading schemes and academic transcript lifecycle enforce approved-only snapshots, immutability, versioning, and public privacy', async (t) => {
  if (!isPostgresConfigured()) {
    t.skip('PostgreSQL not configured');
    return;
  }

  const registrarCookie = staffCookie('usr-reg-001', 'REGISTRAR');

  // Default grading schemes loaded
  const schemesRes = await fetch(`${baseUrl}/api/academics/transcripts/grading-schemes`, {
    headers: { Cookie: registrarCookie },
  });
  assert.equal(schemesRes.status, 200);
  const schemes = ((await schemesRes.json()) as { data: Array<{ id: string; code: string }> }).data;
  assert.ok(schemes.length >= 2);
  const gpaScheme = schemes.find((s) => s.code === 'HTC-GPA-4') ?? schemes[0];

  // Reject overlapping bands 400
  const badScheme = await fetch(`${baseUrl}/api/academics/transcripts/grading-schemes`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: registrarCookie },
    body: JSON.stringify({
      name: 'Invalid Overlap',
      code: `BAD-${RUN_TAG}`,
      method: 'GPA',
      maximumScore: 100,
      passingScore: 40,
      bands: [
        { grade: 'A', minimumScore: 70, maximumScore: 100, gradePoints: 4, passing: true },
        { grade: 'B', minimumScore: 60, maximumScore: 72, gradePoints: 3, passing: true },
      ],
    }),
  });
  assert.equal(badScheme.status, 400);

  // Student A requests INTERIM transcript
  const reqRes = await fetch(`${baseUrl}/api/academics/transcripts/request`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: studentA.cookie },
    body: JSON.stringify({
      programmeId: 'prog-dit',
      programmeName: 'Diploma in ICT',
      qualificationName: 'Diploma in ICT',
      transcriptType: 'INTERIM',
      purpose: 'Employer verification',
    }),
  });
  assert.equal(reqRes.status, 201);
  const v1 = ((await reqRes.json()) as { data: { id: string; version: number; status: string } }).data;
  createdTranscriptIds.push(v1.id);
  assert.equal(v1.version, 1);

  // Reject DRAFT unit result 400
  const draftUnitRes = await fetch(`${baseUrl}/api/academics/transcripts/${v1.id}/prepare`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: registrarCookie },
    body: JSON.stringify({
      gradingSchemeId: gpaScheme.id,
      transcriptType: 'INTERIM',
      units: [
        {
          unitCode: 'ICT101',
          unitName: 'Networking',
          academicYear: '2026',
          semester: 'Semester 1',
          creditUnits: 3,
          finalScore: 80,
          resultStatus: 'DRAFT',
        },
      ],
    }),
  });
  assert.equal(draftUnitRes.status, 400);

  // Reject FINAL without programmeCompletionApproved 400
  const finalUnapproved = await fetch(`${baseUrl}/api/academics/transcripts/${v1.id}/prepare`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: registrarCookie },
    body: JSON.stringify({
      gradingSchemeId: gpaScheme.id,
      transcriptType: 'FINAL',
      programmeCompletionApproved: false,
      units: [
        {
          unitCode: 'ICT101',
          unitName: 'Networking',
          academicYear: '2026',
          semester: 'Semester 1',
          creditUnits: 3,
          finalScore: 80,
          resultStatus: 'APPROVED',
        },
      ],
    }),
  });
  assert.equal(finalUnapproved.status, 400);

  // Prepare with APPROVED units
  const prepRes = await fetch(`${baseUrl}/api/academics/transcripts/${v1.id}/prepare`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: registrarCookie },
    body: JSON.stringify({
      gradingSchemeId: gpaScheme.id,
      transcriptType: 'INTERIM',
      units: [
        {
          unitCode: 'ICT101',
          unitName: 'Networking',
          academicYear: '2026',
          semester: 'Semester 1',
          creditUnits: 3,
          finalScore: 80,
          resultStatus: 'APPROVED',
        },
        {
          unitCode: 'ICT102',
          unitName: 'Databases',
          academicYear: '2026',
          semester: 'Semester 1',
          creditUnits: 3,
          finalScore: 65,
          resultStatus: 'PUBLISHED',
        },
      ],
    }),
  });
  assert.equal(prepRes.status, 200);
  const prepped = ((await prepRes.json()) as {
    data: { status: string; cumulativeGpa: number | null; semesters: unknown[]; units: unknown[] };
  }).data;
  assert.equal(prepped.status, 'PENDING_APPROVAL');
  assert.ok(prepped.cumulativeGpa !== null && prepped.cumulativeGpa > 0);
  assert.equal(prepped.semesters.length, 1);
  assert.equal(prepped.units.length, 2);

  // Approve & issue v1
  assert.equal(
    (
      await fetch(`${baseUrl}/api/academics/transcripts/${v1.id}/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: registrarCookie },
        body: JSON.stringify({}),
      })
    ).status,
    200
  );
  const issueV1Res = await fetch(`${baseUrl}/api/academics/transcripts/${v1.id}/issue`, {
    method: 'POST',
    headers: { Cookie: registrarCookie },
  });
  assert.equal(issueV1Res.status, 200);
  const issuedV1 = ((await issueV1Res.json()) as {
    data: { verificationUrl: string; documentStorageKey?: string | null };
  }).data;
  if (issuedV1.documentStorageKey) {
    createdPdfPaths.push(
      path.resolve(process.cwd(), '.data', 'secure-credentials', 'transcripts', issuedV1.documentStorageKey)
    );
  }
  const tokenV1 = extractTokenFromUrl(issuedV1.verificationUrl);

  // Download returns %PDF- for owner; 403 for student B
  const pdfRes = await fetch(`${baseUrl}/api/academics/transcripts/${v1.id}/download`, {
    headers: { Cookie: studentA.cookie },
  });
  assert.equal(pdfRes.status, 200);
  assert.equal(Buffer.from(await pdfRes.arrayBuffer()).subarray(0, 5).toString('utf8'), '%PDF-');
  assert.equal(
    (
      await fetch(`${baseUrl}/api/academics/transcripts/${v1.id}/download`, {
        headers: { Cookie: studentB.cookie },
      })
    ).status,
    403
  );

  // Public verify v1 returns VALID with NO marks/GPA/units/PII
  const verifyV1 = (await (
    await fetch(`${baseUrl}/api/public/transcripts/verify/${encodeURIComponent(tokenV1)}`)
  ).json()) as { data: Record<string, unknown> };
  assert.equal(verifyV1.data.valid, true);
  assert.equal(verifyV1.data.status, 'VALID');
  const v1Text = JSON.stringify(verifyV1.data);
  assert.equal(v1Text.includes('ICT101'), false);
  assert.equal(v1Text.includes('cumulativeGpa'), false);
  assert.equal(v1Text.includes('Wanjiru Mwangi'), false);
  assert.equal(v1Text.includes(studentA.email), false);

  // Re-preparing an ISSUED transcript creates version 2 without mutating v1
  const prepV2Res = await fetch(`${baseUrl}/api/academics/transcripts/${v1.id}/prepare`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: registrarCookie },
    body: JSON.stringify({
      gradingSchemeId: gpaScheme.id,
      transcriptType: 'FINAL',
      programmeCompletionApproved: true,
      units: [
        {
          unitCode: 'ICT101',
          unitName: 'Networking',
          academicYear: '2026',
          semester: 'Semester 1',
          creditUnits: 3,
          finalScore: 84,
          resultStatus: 'APPROVED',
        },
      ],
    }),
  });
  assert.equal(prepV2Res.status, 200);
  const v2 = ((await prepV2Res.json()) as { data: { id: string; version: number } }).data;
  createdTranscriptIds.push(v2.id);
  assert.notEqual(v2.id, v1.id);
  assert.equal(v2.version, 2);

  // Approve & issue v2 -> v1 becomes SUPERSEDED
  assert.equal(
    (
      await fetch(`${baseUrl}/api/academics/transcripts/${v2.id}/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: registrarCookie },
        body: JSON.stringify({}),
      })
    ).status,
    200
  );
  const issueV2Res = await fetch(`${baseUrl}/api/academics/transcripts/${v2.id}/issue`, {
    method: 'POST',
    headers: { Cookie: registrarCookie },
  });
  assert.equal(issueV2Res.status, 200);
  const issuedV2 = ((await issueV2Res.json()) as {
    data: { documentStorageKey?: string | null };
  }).data;
  if (issuedV2.documentStorageKey) {
    createdPdfPaths.push(
      path.resolve(process.cwd(), '.data', 'secure-credentials', 'transcripts', issuedV2.documentStorageKey)
    );
  }

  const verifyV1After = (await (
    await fetch(`${baseUrl}/api/public/transcripts/verify/${encodeURIComponent(tokenV1)}`)
  ).json()) as { data: { valid: boolean; status: string } };
  assert.equal(verifyV1After.data.valid, false);
  assert.equal(verifyV1After.data.status, 'SUPERSEDED');
});

test('All graduation, countdown, certificate, and transcript components render clean SSR markup', () => {
  const future = new Date(Date.now() + 10 * 86_400_000).toISOString();
  assertCleanMarkup(
    'LiveCountdown',
    renderToStaticMarkup(React.createElement(LiveCountdown, { targetDate: future }))
  );
  // FeaturedCountdownSection intentionally returns null during SSR before hydration fetch
  assert.equal(
    renderToStaticMarkup(React.createElement(FeaturedCountdownSection, { surface: 'website' })),
    ''
  );
  assertCleanMarkup(
    'GraduationCountdown',
    renderToStaticMarkup(
      React.createElement(GraduationCountdown, {
        title: 'Annual Congregation',
        academicYear: '2026',
        ceremonyDate: future,
        venue: 'Convocation Pavilion',
      })
    )
  );
  assertCleanMarkup(
    'GraduationAdminDashboard',
    renderToStaticMarkup(React.createElement(GraduationAdminDashboard))
  );
  assertCleanMarkup(
    'StudentGraduationPortal',
    renderToStaticMarkup(React.createElement(StudentGraduationPortal))
  );
  assertCleanMarkup(
    'CertificateManagementDesk',
    renderToStaticMarkup(React.createElement(CertificateManagementDesk))
  );
  assertCleanMarkup(
    'StudentCertificatesPortal',
    renderToStaticMarkup(React.createElement(StudentCertificatesPortal))
  );
  assertCleanMarkup(
    'PublicCredentialVerifyPage',
    renderToStaticMarkup(
      React.createElement(PublicCredentialVerifyPage, { kind: 'certificate' })
    )
  );
  assertCleanMarkup(
    'TranscriptManagementDesk',
    renderToStaticMarkup(React.createElement(TranscriptManagementDesk))
  );
  assertCleanMarkup(
    'StudentTranscriptsPortal',
    renderToStaticMarkup(React.createElement(StudentTranscriptsPortal))
  );
  assertCleanMarkup(
    'GraduationPage',
    renderToStaticMarkup(
      React.createElement(GraduationPage, {
        onBackToEvents: () => {},
        onRegisterEvent: () => {},
        onOpenCalendar: () => {},
        onOpenVerifyTicket: () => {},
        onOpenNews: () => {},
      })
    )
  );
});
