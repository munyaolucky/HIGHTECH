import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import { registerHooks } from 'node:module';
import path from 'node:path';
import test, { after, before } from 'node:test';
import express from 'express';
import { eq } from 'drizzle-orm';

registerHooks({
  resolve(specifier, context, nextResolve) {
    const clean = specifier.split(/[?#]/)[0];
    if (/\.(css|jpg|jpeg|png|gif|webp|svg|woff|woff2|ttf|otf|mp4|webm|avif|ico)$/i.test(clean)) {
      return { url: 'data:text/javascript,' + encodeURIComponent(`export default {};`), shortCircuit: true };
    }
    return nextResolve(specifier, context);
  },
});

const dbFilePath = path.join(process.cwd(), '.data', 'hitech-portal-db.json');
const hadExistingDbFile = fs.existsSync(dbFilePath);
const originalDbFileContents = hadExistingDbFile ? fs.readFileSync(dbFilePath, 'utf8') : null;

const { db, isPostgresConfigured } = await import('../src/db/index.ts');
const {
  admissionsApplications,
  studentGuardians,
  studentProfiles,
  studentStatusHistory,
  userSessions,
  users,
} = await import('../src/db/schema.ts');
const { getDb, saveDb } = await import('../server/data/store.ts');
const { hashTokenSha256 } = await import('../server/lib/crypto.ts');
const {
  PORTAL_SESSION_COOKIE_NAME,
  SESSION_COOKIE_NAME,
  createSessionToken,
} = await import('../server/middleware/auth.ts');
const { ROLE_TO_STAFF_PERMISSIONS, STAFF_PERMISSIONS } = await import(
  '../server/modules/staff/staff.permissions.ts'
);
const { ALL_STAFF_ROLES } = await import('../src/config/staff-navigation.ts');
const { ALL_CATALOG_ROLES } = await import('../src/config/roleDutyCatalog.ts');

const { default: admissionsRoutes } = await import('../server/modules/admissions/admissions.routes.ts');
const { default: sisRoutes } = await import('../server/modules/sis/sis.routes.ts');
const { default: stakeholderRoutes } = await import('../server/modules/portal/stakeholder.routes.ts');
const { examAdminRoutes } = await import('../server/modules/certification/certification.routes.ts');
const { staffFinanceRoutes, studentFeesRoutes } = await import('../server/modules/finance/finance.routes.ts');
const { default: hrRoutes } = await import('../server/modules/hr/hr.routes.ts');
const { default: libraryRoutes } = await import('../server/modules/library/library.routes.ts');
const { default: hostelsRoutes } = await import('../server/modules/hostels/hostels.routes.ts');
const { default: campusServicesRoutes } = await import('../server/modules/campus-services/campusServices.routes.ts');
const { default: communityRoutes } = await import('../server/modules/community/community.routes.ts');
const { default: qualityRoutes } = await import('../server/modules/quality/quality.routes.ts');
const { default: supportRoutes } = await import('../server/modules/support/support.routes.ts');
const { default: operationsRoutes } = await import('../server/modules/operations/operations.routes.ts');

let server: http.Server;
let baseUrl = '';

const createdPgSessionIds: string[] = [];
const createdPgUserIds: number[] = [];
const createdPgApplicationIds: string[] = [];
const createdPgStudentProfileIds: string[] = [];
const createdPgGuardianIds: string[] = [];
const createdPgEmails: string[] = [];

function staffCookie(userId: string, role: keyof typeof ROLE_TO_STAFF_PERMISSIONS): string {
  const token = createSessionToken({ userId, role, iat: Date.now() });
  return `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`;
}

async function createPortalSessionCookie(input: {
  pgUserId?: number;
  uid?: string;
  email: string;
  fullName: string;
  primaryRole: string;
  registrationNumber?: string | null;
}): Promise<string> {
  if (!isPostgresConfigured()) {
    throw new Error('PostgreSQL configuration is required for portal session tests.');
  }

  let pgUserId = input.pgUserId;
  if (!pgUserId) {
    const existing = await db
      .select()
      .from(users)
      .where(eq(users.email, input.email.toLowerCase()))
      .limit(1);

    if (existing[0]) {
      pgUserId = existing[0].id;
    } else {
      const [inserted] = await db
        .insert(users)
        .values({
          uid: input.uid ?? `test-uid-${crypto.randomBytes(3).toString('hex')}`,
          email: input.email.toLowerCase(),
          registrationNumber: input.registrationNumber ?? null,
          fullName: input.fullName,
          primaryRole: input.primaryRole,
          accountStatus: 'ACTIVE',
          passwordHash: 'test-hash-placeholder',
          mustChangePassword: false,
          passwordChangedAt: new Date(),
          emailVerifiedAt: new Date(),
          emailVerificationRequired: false,
          requiresProfileCompletion: false,
          mfaEnabled: false,
          campusId: 'cmp-nairobi',
          departmentId: 'dept-computing',
        })
        .returning();
      pgUserId = inserted.id;
      createdPgUserIds.push(pgUserId);
      createdPgEmails.push(input.email.toLowerCase());
    }
  }

  const rawToken = crypto.randomBytes(24).toString('hex');
  const sessionId = `test-sess-${crypto.randomUUID().slice(0, 12)}`;
  await db.insert(userSessions).values({
    id: sessionId,
    userId: pgUserId,
    tokenHash: hashTokenSha256(rawToken),
    deviceLabel: 'test-runner',
    expiresAt: new Date(Date.now() + 3600_000),
  });
  createdPgSessionIds.push(sessionId);
  return `${PORTAL_SESSION_COOKIE_NAME}=${encodeURIComponent(rawToken)}`;
}

async function apiReq<T = any>(
  pathname: string,
  options: {
    method?: string;
    cookie?: string;
    body?: unknown;
  } = {}
): Promise<{ status: number; json: { success?: boolean; data?: T; error?: string }; text: string }> {
  const headers: Record<string, string> = {};
  if (options.cookie) headers['Cookie'] = options.cookie;
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';

  const res = await fetch(`${baseUrl}${pathname}`, {
    method: options.method ?? 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  const text = await res.text();
  let json: { success?: boolean; data?: T; error?: string } = {};
  try {
    json = JSON.parse(text);
  } catch {
    // plain text / CSV response
  }
  return { status: res.status, json, text };
}

before(async () => {
  const app = express();
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true }));

  app.use('/api/admissions', admissionsRoutes);
  app.use('/api/sis', sisRoutes);
  app.use('/api/portal/stakeholder', stakeholderRoutes);
  app.use('/api/exam-admin', examAdminRoutes);
  app.use('/api/finance', staffFinanceRoutes);
  app.use('/api/student/fees', studentFeesRoutes);
  app.use('/api/hr', hrRoutes);
  app.use('/api/library', libraryRoutes);
  app.use('/api/hostels', hostelsRoutes);
  app.use('/api/campus-services', campusServicesRoutes);
  app.use('/api/community', communityRoutes);
  app.use('/api/quality', qualityRoutes);
  app.use('/api/support', supportRoutes);
  app.use('/api/operations', operationsRoutes);

  await new Promise<void>((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address() as { port: number };
      baseUrl = `http://127.0.0.1:${addr.port}`;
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
    for (const appId of createdPgApplicationIds) {
      await db.delete(admissionsApplications).where(eq(admissionsApplications.id, appId)).catch(() => {});
    }
    for (const gid of createdPgGuardianIds) {
      await db.delete(studentGuardians).where(eq(studentGuardians.id, gid)).catch(() => {});
    }
    for (const pid of createdPgStudentProfileIds) {
      await db.delete(studentStatusHistory).where(eq(studentStatusHistory.studentId, pid)).catch(() => {});
      await db.delete(studentProfiles).where(eq(studentProfiles.id, pid)).catch(() => {});
    }
    for (const email of createdPgEmails) {
      const [u] = await db.select().from(users).where(eq(users.email, email)).limit(1);
      if (u) {
        await db.delete(userSessions).where(eq(userSessions.userId, u.id)).catch(() => {});
        await db.delete(studentProfiles).where(eq(studentProfiles.userId, u.id)).catch(() => {});
        await db.delete(users).where(eq(users.id, u.id)).catch(() => {});
      }
    }
    for (const uid of createdPgUserIds) {
      await db.delete(users).where(eq(users.id, uid)).catch(() => {});
    }
    // Restore Amina's guardian consent flag in PG (when seeded demo row exists)
    if (!createdPgGuardianIds.includes('grd-acc-stu-amina')) {
      await db
        .update(studentGuardians)
        .set({ portalAccess: true, consentRecordedAt: new Date('2026-01-12T08:00:00.000Z') })
        .where(eq(studentGuardians.id, 'grd-acc-stu-amina'))
        .catch(() => {});
    }
  }

  if (hadExistingDbFile && originalDbFileContents !== null) {
    fs.writeFileSync(dbFilePath, originalDbFileContents, 'utf8');
  } else if (!hadExistingDbFile && fs.existsSync(dbFilePath)) {
    fs.unlinkSync(dbFilePath);
  }
});

test('1. RBAC & Role Catalog Invariants + Seeded 26 Staff Roles', () => {
  assert.equal(ALL_STAFF_ROLES.length, 21, 'ALL_STAFF_ROLES length must stay 21');
  assert.equal(ALL_CATALOG_ROLES.length, 27, 'ALL_CATALOG_ROLES length must stay 27');

  const store = getDb();
  const seededRoles = new Set(store.staffAccounts.map((s) => s.role));
  for (const r of [
    'DEPUTY_PRINCIPAL',
    'ACADEMIC_DEAN',
    'FINANCE_MANAGER',
    'ACCOUNTANT',
    'CASHIER',
  ] as const) {
    assert.ok(seededRoles.has(r), `Seeded staffAccounts must include ${r}`);
    assert.ok(ROLE_TO_STAFF_PERMISSIONS[r].length > 0, `${r} must have defined permissions`);
  }

  assert.ok(!ROLE_TO_STAFF_PERMISSIONS.ACADEMIC_DEAN.includes(STAFF_PERMISSIONS.RESULTS_APPROVE));
  assert.ok(!ROLE_TO_STAFF_PERMISSIONS.CASHIER.includes(STAFF_PERMISSIONS.PAYMENTS_RECONCILE));
  assert.ok(ROLE_TO_STAFF_PERMISSIONS.FINANCE_MANAGER.includes(STAFF_PERMISSIONS.PAYMENTS_RECONCILE));
});

test('2. Admissions Duplicate Detection, Transition Matrix, Offer Gating & Atomic Student Conversion', async () => {
  const regCookie = staffCookie('usr-reg-001', 'REGISTRAR');
  const uniqueEmail = `admissions.test.${Date.now()}@example.co.ke`;
  const nationalId = `NID-${Date.now()}`;

  const createRes = await apiReq<any>('/api/admissions/apply', {
    method: 'POST',
    body: {
      applicantName: 'Mercy Njeri Mwangi',
      email: uniqueEmail,
      phone: '+254712000111',
      nationalIdOrIndex: nationalId,
      programmeName: 'Diploma in Software Engineering (Level 6)',
    },
  });
  assert.equal(createRes.status, 201);
  const appId = createRes.json.data.id;
  createdPgApplicationIds.push(appId);

  // Duplicate rejection (409)
  const dupRes = await apiReq('/api/admissions/apply', {
    method: 'POST',
    body: {
      applicantName: 'Mercy Njeri Mwangi',
      email: uniqueEmail,
      phone: '+254712000111',
      nationalIdOrIndex: nationalId,
      programmeName: 'Diploma in Software Engineering (Level 6)',
    },
  });
  assert.equal(dupRes.status, 409);

  // Invalid jump SUBMITTED -> OFFER_SENT rejected (409)
  const badJump = await apiReq(`/api/admissions/${appId}/status`, {
    method: 'PATCH',
    cookie: regCookie,
    body: { status: 'OFFER_SENT' },
  });
  assert.equal(badJump.status, 409);

  // SUBMITTED -> UNDER_REVIEW -> APPROVED
  const toReview = await apiReq(`/api/admissions/${appId}/status`, {
    method: 'PATCH',
    cookie: regCookie,
    body: { status: 'UNDER_REVIEW' },
  });
  assert.equal(toReview.status, 200);

  const toApproved = await apiReq(`/api/admissions/${appId}/status`, {
    method: 'PATCH',
    cookie: regCookie,
    body: { status: 'APPROVED' },
  });
  assert.equal(toApproved.status, 200);

  // Offer without document verification or waiverReason blocked (400)
  const offerBlocked = await apiReq(`/api/admissions/${appId}/status`, {
    method: 'PATCH',
    cookie: regCookie,
    body: { status: 'OFFER_SENT' },
  });
  assert.equal(offerBlocked.status, 400);

  // Offer with explicit waiverReason succeeds
  const offerOk = await apiReq(`/api/admissions/${appId}/status`, {
    method: 'PATCH',
    cookie: regCookie,
    body: { status: 'OFFER_SENT', waiverReason: 'Verified physical KNEC slip sighted at desk' },
  });
  assert.equal(offerOk.status, 200);
  assert.ok(offerOk.json.data.offerLetterRef);

  // Accept offer -> convert atomically to student
  const acceptRes = await apiReq(`/api/admissions/${appId}/offer-response`, {
    method: 'POST',
    cookie: regCookie,
    body: { decision: 'ACCEPT' },
  });
  assert.equal(acceptRes.status, 200);
  assert.equal(acceptRes.json.data.status, 'OFFER_ACCEPTED');

  const convRes = await apiReq<any>(`/api/admissions/${appId}/convert`, {
    method: 'POST',
    cookie: regCookie,
    body: {},
  });
  assert.equal(convRes.status, 200);
  assert.equal(convRes.json.data.status, 'REGISTERED');
  assert.ok(convRes.json.data.generatedStudentRegNo.startsWith('HCA/STU/2026/'));
  if (convRes.json.data.linkedStudentId) {
    createdPgStudentProfileIds.push(convRes.json.data.linkedStudentId);
  }
  createdPgEmails.push(uniqueEmail.toLowerCase());
});

test('3. SIS /me, Empty Registered Units (No Mock Fallback), Guardian Consent Sync, Library Registration Hold & Dual-Control Transcripts', async (t) => {
  if (!isPostgresConfigured()) {
    t.skip('PostgreSQL is not configured in this environment.');
    return;
  }
  const parentEmail = `guardian.${Date.now()}@example.co.ke`;
  if (isPostgresConfigured()) {
    const [existingAmina] = await db
      .select()
      .from(studentProfiles)
      .where(eq(studentProfiles.id, 'sis-acc-stu-amina'))
      .limit(1);
    if (!existingAmina) {
      const [aminaUser] = await db
        .insert(users)
        .values({
          uid: 'uid-test-amina-fixture',
          email: 'awanjiku@student.hitech.ac.ke',
          fullName: 'Amina Wanjiku Kamau',
          primaryRole: 'STUDENT',
          registrationNumber: 'HCA/STU/2026/001',
          accountStatus: 'ACTIVE',
          mustChangePassword: false,
          passwordChangedAt: new Date(),
          emailVerifiedAt: new Date(),
          emailVerificationRequired: false,
          requiresProfileCompletion: false,
          mfaEnabled: false,
        })
        .returning();
      createdPgUserIds.push(aminaUser.id);
      await db.insert(studentProfiles).values({
        id: 'sis-acc-stu-amina',
        userId: aminaUser.id,
        registrationNumber: 'HCA/STU/2026/001',
        fullName: 'Amina Wanjiku Kamau',
        email: aminaUser.email,
      });
      createdPgStudentProfileIds.push('sis-acc-stu-amina');
    }

    const [existingGrd] = await db
      .select()
      .from(studentGuardians)
      .where(eq(studentGuardians.id, 'grd-acc-stu-amina'))
      .limit(1);
    if (!existingGrd) {
      await db.insert(studentGuardians).values({
        id: 'grd-acc-stu-amina',
        studentId: 'sis-acc-stu-amina',
        fullName: 'Grace Kamau',
        relationship: 'Mother',
        email: parentEmail,
        isPrimary: true,
        portalAccess: true,
        consentRecordedAt: new Date('2026-01-12T08:00:00.000Z'),
      });
      createdPgGuardianIds.push('grd-acc-stu-amina');
    }

    const [existingStu2] = await db
      .select()
      .from(studentProfiles)
      .where(eq(studentProfiles.id, 'sis-acc-stu-002'))
      .limit(1);
    if (!existingStu2) {
      const [stu2User] = await db
        .insert(users)
        .values({
          uid: `uid-test-stu2-${Date.now()}`,
          email: `stu2.fixture.${Date.now()}@example.co.ke`,
          fullName: 'Daniel Mwangi',
          primaryRole: 'STUDENT',
          registrationNumber: `HCA/STU/2026/002`,
          accountStatus: 'ACTIVE',
          mustChangePassword: false,
          passwordChangedAt: new Date(),
          emailVerifiedAt: new Date(),
          emailVerificationRequired: false,
          requiresProfileCompletion: false,
          mfaEnabled: false,
        })
        .returning();
      createdPgUserIds.push(stu2User.id);
      await db.insert(studentProfiles).values({
        id: 'sis-acc-stu-002',
        userId: stu2User.id,
        registrationNumber: 'HCA/STU/2026/002',
        fullName: 'Daniel Mwangi',
        email: stu2User.email,
      });
      createdPgStudentProfileIds.push('sis-acc-stu-002');
    }
  }

  const aminaCookie = await createPortalSessionCookie({
    email: 'awanjiku@student.hitech.ac.ke',
    fullName: 'Amina Wanjiku Kamau',
    primaryRole: 'STUDENT',
    registrationNumber: 'HCA/STU/2026/001',
  });

  // /students/me
  const meRes = await apiReq<any>('/api/sis/students/me', { cookie: aminaCookie });
  assert.equal(meRes.status, 200);
  assert.equal(meRes.json.data.profile.registrationNumber, 'HCA/STU/2026/001');
  assert.ok(Array.isArray(meRes.json.data.registeredUnits));

  // Verify sis-acc-stu-002 (ADMITTED, no PG registrations) returns [] rather than hardcoded mock courses
  const regCookie = staffCookie('usr-reg-001', 'REGISTRAR');
  const stu2Res = await apiReq<any>('/api/sis/students/sis-acc-stu-002', { cookie: regCookie });
  assert.equal(stu2Res.status, 200);
  assert.equal(stu2Res.json.data.registeredUnits.length, 0);

  // Revoke guardian consent for Amina and verify stakeholder PARENT workspace redacts attendance & feeBalanceKes
  const revokeConsent = await apiReq('/api/sis/students/sis-acc-stu-amina/guardians/grd-acc-stu-amina/consent', {
    method: 'PATCH',
    cookie: aminaCookie,
    body: { portalAccess: false },
  });
  assert.equal(revokeConsent.status, 200);

  const parentCookie = await createPortalSessionCookie({
    uid: 'default-parent',
    email: parentEmail,
    fullName: 'Grace Kamau',
    primaryRole: 'PARENT',
  });
  const parentWorkspace = await apiReq<any>('/api/portal/stakeholder/workspace?role=PARENT', {
    cookie: parentCookie,
  });
  assert.equal(parentWorkspace.status, 200);
  const aminaLink = parentWorkspace.json.data.links.find((l: any) => l.studentRegNo === 'HCA/STU/2026/001');
  assert.ok(aminaLink);
  assert.equal(aminaLink.consentStatus, 'REVOKED');
  assert.equal(aminaLink.attendanceSummaryPct, null);
  assert.equal(aminaLink.feeBalanceKes, null);

  // Registration eligibility check: add an overdue/fined loan for Amina and ensure registration-check blocks her
  const dbStore = getDb();
  dbStore.libraryState!.loans.push({
    id: 'ln-test-overdue-block',
    barcode: 'BC-LIB-10034',
    bookTitle: 'Introduction to Algorithms (CLRS)',
    borrowerName: 'Amina Wanjiku Kamau',
    borrowerRegNo: 'HCA/STU/2026/001',
    borrowDate: '2026-01-01',
    dueDate: '2026-01-15',
    status: 'OVERDUE',
    fineAmount: 500,
  });
  saveDb(dbStore);

  const regCheckBlocked = await apiReq<any>('/api/sis/students/sis-acc-stu-amina/registration-check', {
    method: 'POST',
    cookie: aminaCookie,
    body: { requestedCredits: 12 },
  });
  assert.equal(regCheckBlocked.status, 200);
  assert.equal(regCheckBlocked.json.data.eligible, false);
  assert.equal(regCheckBlocked.json.data.checks.libraryClear, false);

  // Dual-control transcript request: registrar requests -> registrar self-approval blocked (403) -> deputy principal approves (200)
  const reqTrx = await apiReq<any>('/api/sis/transcripts/requests', {
    method: 'POST',
    cookie: regCookie,
    body: { studentRegNo: 'HCA/STU/2026/001', purpose: 'Employment verification', copies: 2 },
  });
  assert.equal(reqTrx.status, 201);
  const trxId = reqTrx.json.data.id;

  const selfApproveTrx = await apiReq(`/api/sis/transcripts/requests/${trxId}/approve`, {
    method: 'POST',
    cookie: regCookie,
    body: { decision: 'APPROVE', issue: true },
  });
  assert.equal(selfApproveTrx.status, 403);

  const deputyCookie = staffCookie('usr-deputy-001', 'DEPUTY_PRINCIPAL');
  const otherApproveTrx = await apiReq<any>(`/api/sis/transcripts/requests/${trxId}/approve`, {
    method: 'POST',
    cookie: deputyCookie,
    body: { decision: 'APPROVE', issue: true, comment: 'Cleared by Deputy Principal' },
  });
  assert.equal(otherApproveTrx.status, 200);
  assert.equal(otherApproveTrx.json.data.status, 'ISSUED');
  assert.ok(otherApproveTrx.json.data.verificationCode.startsWith('TRV-'));
});

test('4. Finance Separation, Dual-Control Refunds, Waivers, Reconciliation & Exam Release Academic Dean Block', async () => {
  const cashierCookie = staffCookie('usr-cashier-001', 'CASHIER');
  const accountantCookie = staffCookie('usr-acct-001', 'ACCOUNTANT');
  const finMgrCookie = staffCookie('usr-finmgr-001', 'FINANCE_MANAGER');
  const finOffCookie = staffCookie('usr-fin-001', 'FINANCE_OFFICER');
  const deanCookie = staffCookie('usr-dean-001', 'ACADEMIC_DEAN');

  // Academic Dean blocked from exam release
  const deanReleaseRes = await apiReq('/api/exam-admin/marking/mrk-002/approve-release', {
    method: 'POST',
    cookie: deanCookie,
    body: { moderatorNote: 'Attempting unauthorized release' },
  });
  assert.equal(deanReleaseRes.status, 403);

  // Cashier blocked from statement reconciliation import & refund review & adjustment creation
  const cashierRecon = await apiReq('/api/finance/reconciliation/import', {
    method: 'POST',
    cookie: cashierCookie,
    body: { label: 'M-Pesa Oct', channel: 'MPESA', entries: [{ externalRef: 'QWE82KLM', amount: 10000 }] },
  });
  assert.equal(cashierRecon.status, 403);

  const cashierRefund = await apiReq('/api/finance/refund-requests/RFD-2026-001/review', {
    method: 'POST',
    cookie: cashierCookie,
    body: { decision: 'DISBURSE' },
  });
  assert.equal(cashierRefund.status, 403);

  const cashierAdj = await apiReq('/api/finance/adjustments', {
    method: 'POST',
    cookie: cashierCookie,
    body: { studentRegNo: 'HCA/STU/2026/001', type: 'WAIVER', amount: 1000, reason: 'Cashier test' },
  });
  assert.equal(cashierAdj.status, 403);

  // Accountant creates waiver (201) -> Accountant cannot approve waiver (403) -> Finance Manager approves (200) -> Ledger credited
  const acctAdjCreate = await apiReq<any>('/api/finance/adjustments', {
    method: 'POST',
    cookie: accountantCookie,
    body: { studentRegNo: 'HCA/STU/2026/001', type: 'BURSARY', amount: 3000, reason: 'County bursary verified' },
  });
  assert.equal(acctAdjCreate.status, 201);
  const adjId = acctAdjCreate.json.data.adjustment.id;

  const acctApproveBlocked = await apiReq(`/api/finance/adjustments/${adjId}/decide`, {
    method: 'POST',
    cookie: accountantCookie,
    body: { decision: 'APPROVE' },
  });
  assert.equal(acctApproveBlocked.status, 403);

  const mgrApproveOk = await apiReq<any>(`/api/finance/adjustments/${adjId}/decide`, {
    method: 'POST',
    cookie: finMgrCookie,
    body: { decision: 'APPROVE', decisionNote: 'Matched CDF cheque #991' },
  });
  assert.equal(mgrApproveOk.status, 200);
  assert.equal(mgrApproveOk.json.data.adjustment.status, 'APPROVED');

  const store = getDb();
  const creditCharge = store.financeLedgerCharges.find((c) => c.description.includes(adjId));
  assert.ok(creditCharge && creditCharge.amount === -3000, 'Approved waiver must post negative ADJUSTMENT charge');

  // Dual-control refund: Finance Officer approves PENDING refund -> Finance Officer cannot disburse -> Finance Manager disburses
  store.financeRefundRequests.unshift({
    id: 'RFD-TEST-DUAL',
    studentId: 'stu-sample-001',
    studentRegNo: 'HCA/STU/2026/001',
    studentName: 'Amina Wanjiku',
    amount: 2500,
    reason: 'Overpayment test',
    payoutChannel: 'MPESA',
    payoutAccount: '254712345678',
    status: 'PENDING',
    requestedById: 'stu-sample-001',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  });
  saveDb(store);

  const appRfd = await apiReq('/api/finance/refund-requests/RFD-TEST-DUAL/review', {
    method: 'POST',
    cookie: finOffCookie,
    body: { decision: 'APPROVE', notes: 'Approved by Officer' },
  });
  assert.equal(appRfd.status, 200);

  const selfDisburseBlocked = await apiReq('/api/finance/refund-requests/RFD-TEST-DUAL/review', {
    method: 'POST',
    cookie: finOffCookie,
    body: { decision: 'DISBURSE' },
  });
  assert.equal(selfDisburseBlocked.status, 403);

  const otherDisburseOk = await apiReq<any>('/api/finance/refund-requests/RFD-TEST-DUAL/review', {
    method: 'POST',
    cookie: finMgrCookie,
    body: { decision: 'DISBURSE', notes: 'Disbursed via M-Pesa B2C', payoutReference: 'B2C-TEST-001' },
  });
  assert.equal(otherDisburseOk.status, 200);
  assert.equal(otherDisburseOk.json.data.refund.status, 'DISBURSED');

  // Reconciliation & Debtors ageing
  const reconImport = await apiReq<any>('/api/finance/reconciliation/import', {
    method: 'POST',
    cookie: finMgrCookie,
    body: {
      label: 'Daily Safaricom Recon',
      channel: 'MPESA',
      entries: [
        { externalRef: 'QWE82KLM', amount: 10000 },
        { externalRef: 'UNMATCHED99', amount: 5500 },
      ],
    },
  });
  assert.equal(reconImport.status, 201);
  assert.equal(reconImport.json.data.batch.matchedCount, 1);
  assert.equal(reconImport.json.data.batch.mismatchCount, 1);

  const ageingRes = await apiReq<any>('/api/finance/reports/debtors-ageing', {
    cookie: accountantCookie,
  });
  assert.equal(ageingRes.status, 200);
  assert.ok(ageingRes.json.data.summary.totalOutstanding > 0);
});

test('5. HR, Library, Hostels & Campus Services Domains Enforce Scoping & Maker-Checker', async (t) => {
  if (!isPostgresConfigured()) {
    t.skip('PostgreSQL is not configured in this environment.');
    return;
  }
  const lecturerCookie = staffCookie('usr-lecturer-kamau', 'LECTURER');
  const hrCookie = staffCookie('usr-hr-primary', 'HR');
  const deputyCookie = staffCookie('usr-deputy-001', 'DEPUTY_PRINCIPAL');
  const libCookie = staffCookie('usr-lib-001', 'LIBRARIAN');
  const hostelCookie = staffCookie('actor-hostel-1', 'HOSTEL_OFFICER');
  const regCookie = staffCookie('usr-reg-001', 'REGISTRAR');

  // HR: Non-HR receives self-service only
  const lecHr = await apiReq<any>('/api/hr/state', { cookie: lecturerCookie });
  assert.equal(lecHr.status, 200);
  assert.equal(lecHr.json.data.staff.length, 1);
  assert.equal(lecHr.json.data.staff[0].userId, 'usr-lecturer-kamau');

  // HR: Maker-checker blocks HR creator from reviewing cnt-2, Deputy Principal approves
  const selfContractReview = await apiReq('/api/hr/contracts/cnt-2/review', {
    method: 'POST',
    cookie: hrCookie,
    body: { decision: 'APPROVE' },
  });
  assert.equal(selfContractReview.status, 403);

  const deputyContractReview = await apiReq<any>('/api/hr/contracts/cnt-2/review', {
    method: 'POST',
    cookie: deputyCookie,
    body: { decision: 'APPROVE', note: 'Verified by Deputy Principal' },
  });
  assert.equal(deputyContractReview.status, 200);
  assert.equal(deputyContractReview.json.data.status, 'APPROVED');

  // HR: Termination cascades to contracts
  const terminateRes = await apiReq('/api/hr/staff/stf-1/status', {
    method: 'PATCH',
    cookie: hrCookie,
    body: { status: 'TERMINATED' },
  });
  assert.equal(terminateRes.status, 200);
  assert.equal(getDb().hrState!.contracts.find((c) => c.id === 'cnt-1')?.status, 'TERMINATED');

  // Library: checkout decrements availableCopies; overdue return calculates KES 50/day fine
  const preBook = getDb().libraryState!.books.find((b) => b.barcode === 'BC-LIB-10034')!;
  const initialAvail = preBook.availableCopies;
  const loanRes = await apiReq<any>('/api/library/loans', {
    method: 'POST',
    cookie: libCookie,
    body: {
      barcode: 'BC-LIB-10034',
      borrowerRegNo: 'HCA/STU/2026/022',
      borrowerName: 'Samuel Mwangi',
      dueDate: '2026-10-01',
    },
  });
  assert.equal(loanRes.status, 201);
  assert.equal(getDb().libraryState!.books.find((b) => b.barcode === 'BC-LIB-10034')!.availableCopies, initialAvail - 1);

  const retRes = await apiReq<any>(`/api/library/loans/${loanRes.json.data.id}/return`, {
    method: 'POST',
    cookie: libCookie,
    body: { returnDate: '2026-10-06' }, // 5 days late -> KES 250
  });
  assert.equal(retRes.status, 200);
  assert.equal(retRes.json.data.fineAmount, 250);
  assert.equal(getDb().libraryState!.books.find((b) => b.barcode === 'BC-LIB-10034')!.availableCopies, initialAvail);

  // Hostels: student hidden STAFF_ONLY + restricted welfare masked + hostel officer blocked from approving charges + bed overlap 409
  const aminaCookie = await createPortalSessionCookie({
    email: 'awanjiku@student.hitech.ac.ke',
    fullName: 'Amina Wanjiku Kamau',
    primaryRole: 'STUDENT',
    registrationNumber: 'HCA/STU/2026/001',
  });
  const stuHostelState = await apiReq<any>('/api/hostels/state', { cookie: aminaCookie });
  assert.equal(stuHostelState.status, 200);
  assert.equal(stuHostelState.json.data.hostels.some((h: any) => h.occupancyPolicy === 'STAFF_ONLY'), false);

  const hostelOfficerState = await apiReq<any>('/api/hostels/state', { cookie: hostelCookie });
  const wsr1 = hostelOfficerState.json.data.supportRequests.find((s: any) => s.id === 'wsr-1');
  assert.equal(wsr1.subject, '[Restricted Welfare Case]');

  const hostelApproveChargeBlocked = await apiReq('/api/hostels/charges/hchg-1/approve', {
    method: 'POST',
    cookie: hostelCookie,
    body: { decision: 'APPROVE' },
  });
  assert.equal(hostelApproveChargeBlocked.status, 403);

  const bedConflict = await apiReq('/api/hostels/allocations', {
    method: 'POST',
    cookie: hostelCookie,
    body: { applicationId: 'happ-2', bedId: 'bed-101a' }, // bed-101a is OCCUPIED
  });
  assert.equal(bedConflict.status, 409);

  // Campus Services: public verify returns masked name without login; credential maker-checker
  const cred1Code = getDb().campusServicesState!.credentials[0].verificationCode;
  const pubVerify = await apiReq<any>(`/api/campus-services/public/verify/${cred1Code}`);
  assert.equal(pubVerify.status, 200);
  assert.equal(pubVerify.json.data.found, true);
  assert.equal(pubVerify.json.data.maskedHolderName, 'Amina K.');

  const reqCred = await apiReq<any>('/api/campus-services/credentials', {
    method: 'POST',
    cookie: regCookie,
    body: {
      studentRegNo: 'HCA/STU/2026/014',
      firstName: 'Faith',
      lastName: 'Korir',
      programme: 'Diploma in AI',
    },
  });
  assert.equal(reqCred.status, 201);
  const selfCredApprove = await apiReq(`/api/campus-services/credentials/${reqCred.json.data.id}/approve`, {
    method: 'POST',
    cookie: regCookie,
    body: { issueNow: true },
  });
  assert.equal(selfCredApprove.status, 403);
});

test('6. Community Secret Ballot, Quality Document Allowlist & Safe CSV Export, Support PII Redaction & Operations Separation', async (t) => {
  if (!isPostgresConfigured()) {
    t.skip('PostgreSQL is not configured in this environment.');
    return;
  }
  const aminaCookie = await createPortalSessionCookie({
    email: 'awanjiku@student.hitech.ac.ke',
    fullName: 'Amina Wanjiku Kamau',
    primaryRole: 'STUDENT',
    registrationNumber: 'HCA/STU/2026/001',
  });
  const welfareCookie = staffCookie('usr-welfare', 'STUDENT_AFFAIRS');
  const qaCookie = staffCookie('usr-qa-officer', 'QUALITY_ASSURANCE');
  const finMgrCookie = staffCookie('usr-finmgr-001', 'FINANCE_MANAGER');
  const itCookie = staffCookie('usr-it-001', 'IT_SUPPORT');
  const storesCookie = staffCookie('usr-store-001', 'STORES_OFFICER');

  // Community: tallies hidden during VOTING_OPEN, secret ballot stores zero voter RegNo
  const preVoteState = await apiReq<any>('/api/community/state', { cookie: aminaCookie });
  assert.equal(preVoteState.status, 200);
  assert.equal(preVoteState.json.data.tallies['elc-2026-src'], undefined);

  const voteRes = await apiReq('/api/community/elections/elc-2026-src/vote', {
    method: 'POST',
    cookie: aminaCookie,
    body: { selections: [{ positionId: 'pos-pres', candidateId: 'cand-1' }] },
  });
  assert.equal(voteRes.status, 201);

  // Verify raw ballots & votes in store contain zero voter RegNo
  const serializedBallots = JSON.stringify({
    ballots: getDb().communityState!.ballots,
    votes: getDb().communityState!.votes,
  });
  assert.equal(serializedBallots.includes('HCA/STU/2026/001'), false);

  // Quality: restricted category rejected on PUBLIC/STAFF_ONLY, OWNER_ONLY rejected as evidence, CSV injection escaped
  const badPublicDoc = await apiReq('/api/quality/documents', {
    method: 'POST',
    cookie: qaCookie,
    body: { title: 'Private Counselling Notes', category: 'hostel-welfare', accessPolicy: 'PUBLIC' },
  });
  assert.equal(badPublicDoc.status, 403);

  const ownerOnlyEvidence = await apiReq('/api/quality/evidence', {
    method: 'POST',
    cookie: qaCookie,
    body: { documentId: 'doc-2', standardCode: 'TVETA-S1', summary: 'Attempt link' },
  });
  assert.equal(ownerOnlyEvidence.status, 403);

  const dbStore = getDb();
  dbStore.financePayments.unshift({
    id: 'TX-CSV-INJ',
    studentId: 'stu-csv',
    studentRegNo: '=CMD|calc',
    studentName: '+SUM(1,1)',
    method: 'MPESA',
    channelLabel: 'M-Pesa',
    referenceNumber: 'CSV999',
    amount: 500,
    status: 'CONFIRMED',
    description: 'CSV formula neutralization test',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  });
  saveDb(dbStore);

  const csvRes = await apiReq('/api/quality/reports/export?currency=KES', { cookie: finMgrCookie });
  assert.equal(csvRes.status, 200);
  assert.ok(csvRes.text.includes("'=CMD|calc (+SUM(1,1))"), 'Formula-starting CSV cell must be neutralized with leading quote');

  // Support: PII redaction, server-computed priority ignores client priority, internal notes stripped for requester
  const aiMsg = await apiReq<any>('/api/support/assistant/message', {
    method: 'POST',
    cookie: aminaCookie,
    body: { message: 'My email is amina@gmail.com phone 0712345678 and ID 31456789' },
  });
  assert.equal(aiMsg.status, 201);
  const userMsg = aiMsg.json.data.messages[0].content;
  assert.ok(userMsg.includes('[REDACTED_EMAIL]'));
  assert.ok(userMsg.includes('[REDACTED_PHONE]'));
  assert.ok(userMsg.includes('[REDACTED_ID]'));

  const createTicket = await apiReq<any>('/api/support/tickets', {
    method: 'POST',
    cookie: aminaCookie,
    body: {
      category: 'GENERAL',
      priority: 'URGENT', // client override attempt must be ignored
      subject: 'Campus Wi-Fi guide',
      description: 'Need onboarding guide.',
    },
  });
  assert.equal(createTicket.status, 201);
  assert.equal(createTicket.json.data.priority, 'LOW');

  await apiReq(`/api/support/tickets/${createTicket.json.data.id}/reply`, {
    method: 'POST',
    cookie: itCookie,
    body: { body: 'Internal server debug log', isInternalNote: true },
  });
  const aminaSupport = await apiReq<any>('/api/support/state', { cookie: aminaCookie });
  const ticketView = aminaSupport.json.data.tickets.find((t: any) => t.id === createTicket.json.data.id);
  assert.equal(ticketView.messages.some((m: any) => m.isInternalNote), false);

  // Operations: strict category-to-role isolation
  const storesProcForbidden = await apiReq('/api/operations/entries?category=PROCUREMENT_ORDER', {
    cookie: storesCookie,
  });
  assert.equal(storesProcForbidden.status, 403);

  const storesStockCreate = await apiReq<any>('/api/operations/entries', {
    method: 'POST',
    cookie: storesCookie,
    body: { category: 'STORES_STOCK', title: 'HDMI Cables Restock', detail: '20 HDMI 2.1 cables received' },
  });
  assert.equal(storesStockCreate.status, 201);

  const opsCsv = await apiReq('/api/operations/export', { cookie: welfareCookie });
  assert.equal(opsCsv.status, 200);
  assert.ok(opsCsv.text.includes('"Reference","Category","Title"'));
});
