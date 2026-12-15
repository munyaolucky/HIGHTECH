import 'dotenv/config';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test, { after } from 'node:test';
import type { Request, Response } from 'express';
import { eq, inArray } from 'drizzle-orm';

const dbFilePath = path.join(process.cwd(), '.data', 'hitech-portal-db.json');
const hadExistingDbFile = fs.existsSync(dbFilePath);
const originalDbFileContents = hadExistingDbFile ? fs.readFileSync(dbFilePath, 'utf8') : null;

const { db, initializeDatabase, isPostgresConfigured } = await import('../src/db/index.ts');
let pgUnavailable = false;
if (isPostgresConfigured()) {
  try {
    await initializeDatabase();
  } catch {
    // Configured but unreachable (e.g. wrong local credentials): skip instead of
    // crashing the whole file before any test registers.
    pgUnavailable = true;
  }
}
const {
  authSecurityAuditLogs,
  loginEvents,
  notificationDeliveries,
  notifications,
  studentProfiles,
  userSessions,
  users,
} = await import('../src/db/schema.ts');
const { getDb } = await import('../server/data/store.ts');
const { resolveSessionContextFromCookieHeader } = await import('../server/middleware/auth.ts');
const { authService, AuthHttpError } = await import('../server/modules/auth/auth.service.ts');
const { usersService } = await import('../server/modules/users/users.service.ts');
const { registrationInvitationService } = await import(
  '../server/modules/registration/registration.invitation.service.ts'
);

const createdEmails: string[] = [];

function createMockReq(cookieHeader = ''): Request {
  return {
    ip: '127.0.0.1',
    headers: {
      'user-agent': 'Node Test Client',
      ...(cookieHeader ? { cookie: cookieHeader } : {}),
    },
  } as unknown as Request;
}

function createMockRes() {
  const cookies: Record<string, string> = {};
  const res = {
    status() {
      return res;
    },
    json() {
      return res;
    },
    cookie(name: string, value: string) {
      cookies[name] = value;
      return res;
    },
    clearCookie(name: string) {
      delete cookies[name];
      return res;
    },
  } as unknown as Response;
  const toCookieHeader = () =>
    Object.entries(cookies)
      .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
      .join('; ');
  return { res, cookies, toCookieHeader };
}

after(async () => {
  if (isPostgresConfigured() && createdEmails.length > 0) {
    const rows = await db
      .select({ id: users.id })
      .from(users)
      .where(inArray(users.email, createdEmails));
    const userIds = rows.map((r) => r.id);
    if (userIds.length > 0) {
      const notifRows = await db
        .select({ id: notifications.id })
        .from(notifications)
        .where(inArray(notifications.recipientUserId, userIds))
        .catch(() => []);
      const notifIds = notifRows.map((n) => n.id);
      if (notifIds.length > 0) {
        await db
          .delete(notificationDeliveries)
          .where(inArray(notificationDeliveries.notificationId, notifIds))
          .catch(() => {});
      }
      await db
        .delete(notifications)
        .where(inArray(notifications.recipientUserId, userIds))
        .catch(() => {});
      await db.delete(studentProfiles).where(inArray(studentProfiles.userId, userIds)).catch(() => {});
      await db.delete(userSessions).where(inArray(userSessions.userId, userIds)).catch(() => {});
    }
    await db
      .delete(authSecurityAuditLogs)
      .where(inArray(authSecurityAuditLogs.email, createdEmails))
      .catch(() => {});
    await db
      .delete(loginEvents)
      .where(inArray(loginEvents.identifier, createdEmails))
      .catch(() => {});
    await db.delete(users).where(inArray(users.email, createdEmails)).catch(() => {});
  }

  if (hadExistingDbFile && originalDbFileContents !== null) {
    fs.writeFileSync(dbFilePath, originalDbFileContents, 'utf8');
  } else if (!hadExistingDbFile && fs.existsSync(dbFilePath)) {
    fs.unlinkSync(dbFilePath);
  }
});

test('Super Admin bootstrap claims platform once, authenticates via Argon2id, and creates all user categories & roles', async (t) => {
  if (pgUnavailable) {
    t.skip('PostgreSQL is configured but unavailable in this environment.');
    return;
  }
  const suffix = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;
  const adminEmail = `superadmin-${suffix}@hitech.ac.ke`;
  const deputyEmail = `deputy-${suffix}@hitech.ac.ke`;
  const lecturerEmail = `lecturer-${suffix}@hitech.ac.ke`;
  const studentEmail = `student-${suffix}@student.hitech.ac.ke`;
  const parentEmail = `parent-${suffix}@example.co.ke`;
  createdEmails.push(adminEmail, deputyEmail, lecturerEmail, studentEmail, parentEmail);

  // If clean runtime DB has no active admin yet, verify initial bootstrap status
  const initialStatus = await authService.getBootstrapStatus();
  assert.equal(initialStatus.needsSuperAdminSetup, true);

  // 1. Claim Super Admin account
  const bootstrapRes = createMockRes();
  const bootstrapResult = await authService.bootstrapSuperAdmin(
    createMockReq(),
    bootstrapRes.res,
    {
      fullName: 'Dr. Grace Nyambura',
      email: adminEmail,
      phone: '+254700000001',
      password: 'SuperAdmin!2026Strong',
    }
  );
  assert.equal(bootstrapResult.user.primaryRole, 'ADMIN');
  assert.equal(bootstrapResult.user.email, adminEmail);

  // Confirm Argon2id password hash persisted
  const store = getDb();
  const adminStaff = store.staffAccounts.find((s) => s.email === adminEmail);
  assert.ok(adminStaff?.passwordHash?.startsWith('$argon2id$'));
  if (isPostgresConfigured()) {
    const [pgAdmin] = await db
      .select()
      .from(users)
      .where(eq(users.email, adminEmail))
      .limit(1);
    assert.ok(pgAdmin?.passwordHash?.startsWith('$argon2id$'));
  }

  // 2. Second claim must be rejected with 409
  const postClaimStatus = await authService.getBootstrapStatus();
  assert.equal(postClaimStatus.needsSuperAdminSetup, false);
  await assert.rejects(
    () =>
      authService.bootstrapSuperAdmin(createMockReq(), createMockRes().res, {
        fullName: 'Duplicate Admin',
        email: `dup-${suffix}@hitech.ac.ke`,
        password: 'AnotherStrong!Password123',
      }),
    (err: unknown) => err instanceof AuthHttpError && err.statusCode === 409
  );

  // 3. Resolve authenticated Super Admin session from issued cookies
  const sessionCtx = await resolveSessionContextFromCookieHeader(bootstrapRes.toCookieHeader());
  assert.ok(sessionCtx.portalUser);
  assert.ok(sessionCtx.staffUser);
  assert.equal(sessionCtx.staffUser.role, 'ADMIN');
  assert.ok(sessionCtx.staffUser.permissions.includes('users.create'));

  const superAdmin = sessionCtx.staffUser;

  // 4. Create DEPUTY_PRINCIPAL with temporary password & verify login
  const deputy = await usersService.createAccount(superAdmin, {
    fullName: 'Prof. Samuel Mwangi',
    email: deputyEmail,
    category: 'STAFF',
    role: 'DEPUTY_PRINCIPAL',
    campusId: 'cmp-nairobi',
    departmentId: 'dept-governance',
    temporaryPassword: 'TempDeputy!2026Strong',
  });
  assert.equal(deputy.status, 'ACTIVE');
  assert.equal(deputy.mustChangePassword, true);

  const deputyLoginRes = createMockRes();
  const deputyLogin = await authService.loginWithCredentials(createMockReq(), deputyLoginRes.res, {
    identifier: deputyEmail,
    password: 'TempDeputy!2026Strong',
  });
  assert.ok(deputyLogin.user);
  assert.equal(deputyLogin.user.primaryRole, 'DEPUTY_PRINCIPAL');
  assert.equal(deputyLogin.user.mustChangePassword, true);

  // 5. Create LECTURER and STUDENT with activation links (no temp password)
  const lecturer = await usersService.createAccount(superAdmin, {
    fullName: 'Dr. Miriam Njeri',
    email: lecturerEmail,
    category: 'STAFF',
    role: 'LECTURER',
    campusId: 'cmp-nairobi',
    departmentId: 'dept-computing',
  });
  assert.equal(lecturer.status, 'PENDING_ACTIVATION');
  assert.ok(lecturer.oneTimeActivationToken?.startsWith('HCA-ACT-'));
  assert.ok(lecturer.activationUrl?.includes('/activate-account?token='));

  const student = await usersService.createAccount(superAdmin, {
    fullName: 'Kelvin Otieno',
    email: studentEmail,
    category: 'STUDENT',
    role: 'STUDENT',
    campusId: 'cmp-nairobi',
    departmentId: 'dept-computing',
  });
  assert.equal(student.status, 'PENDING_ACTIVATION');
  assert.ok(student.oneTimeActivationToken?.startsWith('HCA-ACT-'));

  // 6. Create PARENT account with temporary password & verify login
  const parent = await usersService.createAccount(superAdmin, {
    fullName: 'Jane Otieno',
    email: parentEmail,
    category: 'PARENT',
    role: 'PARENT',
    campusId: 'cmp-nairobi',
    departmentId: 'dept-computing',
    temporaryPassword: 'TempParent!2026Strong',
  });
  assert.equal(parent.status, 'ACTIVE');
  const parentLogin = await authService.loginWithCredentials(
    createMockReq(),
    createMockRes().res,
    {
      identifier: parentEmail,
      password: 'TempParent!2026Strong',
    }
  );
  assert.ok(parentLogin.user);
  assert.equal(parentLogin.user.primaryRole, 'PARENT');

  // 7. Complete public single-use activation for Lecturer & Student, then log in with chosen passwords
  const lecActivation = await registrationInvitationService.completePublicActivation(
    lecturer.oneTimeActivationToken!,
    'LecturerReal!2026Pass'
  );
  assert.equal(lecActivation.activated, true);

  const stuActivation = await registrationInvitationService.completePublicActivation(
    student.oneTimeActivationToken!,
    'StudentReal!2026Pass'
  );
  assert.equal(stuActivation.activated, true);

  const lecLogin = await authService.loginWithCredentials(
    createMockReq(),
    createMockRes().res,
    {
      identifier: lecturerEmail,
      password: 'LecturerReal!2026Pass',
    }
  );
  assert.ok(lecLogin.user);
  assert.equal(lecLogin.user.primaryRole, 'LECTURER');

  const stuLogin = await authService.loginWithCredentials(
    createMockReq(),
    createMockRes().res,
    {
      identifier: studentEmail,
      password: 'StudentReal!2026Pass',
    }
  );
  assert.ok(stuLogin.user);
  assert.equal(stuLogin.user.primaryRole, 'STUDENT');
});
