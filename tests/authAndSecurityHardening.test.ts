import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import test, { after } from 'node:test';
import type { Request, Response } from 'express';
import { eq } from 'drizzle-orm';
import { WebSocket } from 'ws';
import type { AuthenticatedSessionUser } from '../server/middleware/auth.ts';

const dbFilePath = path.join(process.cwd(), '.data', 'hitech-portal-db.json');
const hadExistingDbFile = fs.existsSync(dbFilePath);
const originalDbFileContents = hadExistingDbFile ? fs.readFileSync(dbFilePath, 'utf8') : null;

const { db, isPostgresConfigured } = await import('../src/db/index.ts');
const { authSecurityAuditLogs, loginEvents, users } = await import('../src/db/schema.ts');
const { getDb, saveDb } = await import('../server/data/store.ts');
const {
  createSessionToken,
  requirePermission,
  requirePermissions,
  SESSION_COOKIE_NAME,
} = await import('../server/middleware/auth.ts');
const { STAFF_PERMISSIONS } = await import('../server/modules/staff/staff.permissions.ts');
const { ROLE_REGISTRATION_PERMISSIONS } = await import(
  '../server/modules/registration/registration.permissions.ts'
);
const { usersService } = await import('../server/modules/users/users.service.ts');
const { registrationIssuancesService } = await import(
  '../server/modules/registration/registration-issuances.service.ts'
);
const { authService, AuthHttpError } = await import('../server/modules/auth/auth.service.ts');
const { attachExamMessagingWebSocket } = await import(
  '../server/modules/exams/secure/examMessagingWs.ts'
);
const { secureExamService } = await import('../server/modules/exams/secure/secureExam.service.ts');

const createdTestEmails: string[] = [];

function makeStaffActor(overrides: Partial<AuthenticatedSessionUser> = {}): AuthenticatedSessionUser {
  return {
    id: 'usr-admin-001',
    employeeNumber: 'HCA/STAFF/2026/001',
    fullName: 'Grace Njeri',
    email: 'admin@hitech.ac.ke',
    phone: '+254700000001',
    officeLocation: 'Admin Block',
    bio: 'System Administrator',
    role: 'ADMIN',
    roleTitle: 'System Administrator',
    departmentId: null,
    department: 'Administration',
    campusId: 'cmp-nairobi',
    campus: 'Nairobi Main Campus',
    allowedCampuses: ['Nairobi Main Campus'],
    permissions: [
      STAFF_PERMISSIONS.USERS_VIEW,
      STAFF_PERMISSIONS.USERS_CREATE,
      STAFF_PERMISSIONS.USERS_UPDATE,
      STAFF_PERMISSIONS.REPORTS_VIEW,
    ],
    documentPermissions: [],
    registrationPermissions: [...ROLE_REGISTRATION_PERMISSIONS.ADMIN],
    restrictedFrom: [],
    ...overrides,
  };
}

function makeMockRes() {
  const state: { statusCode: number; body: unknown; nextCalled: boolean } = {
    statusCode: 200,
    body: null,
    nextCalled: false,
  };
  const res = {
    status(code: number) {
      state.statusCode = code;
      return res;
    },
    json(payload: unknown) {
      state.body = payload;
      return res;
    },
  } as unknown as Response;
  return { res, state };
}

after(async () => {
  if (isPostgresConfigured() && createdTestEmails.length > 0) {
    for (const email of createdTestEmails) {
      await db.delete(authSecurityAuditLogs).where(eq(authSecurityAuditLogs.email, email)).catch(() => {});
      await db.delete(loginEvents).where(eq(loginEvents.identifier, email)).catch(() => {});
      await db.delete(users).where(eq(users.email, email)).catch(() => {});
    }
  }
  if (hadExistingDbFile && originalDbFileContents !== null) {
    fs.writeFileSync(dbFilePath, originalDbFileContents, 'utf8');
  } else if (!hadExistingDbFile && fs.existsSync(dbFilePath)) {
    fs.unlinkSync(dbFilePath);
  }
});

test('Account security lifecycle restores INVITED vs ACTIVATED accurately and blocks unactivated/suspended logins', async () => {
  const adminActor = makeStaffActor();
  const suffix = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;

  // 1. Invited account (no temp password): INVITED -> suspend -> SUSPENDED -> reactivate -> INVITED / PENDING_ACTIVATION
  const invitedEmail = `invited-sec-${suffix}@hitech.ac.ke`;
  createdTestEmails.push(invitedEmail);
  const invited = await usersService.createAccount(adminActor, {
    fullName: 'Invited Lecturer',
    email: invitedEmail,
    category: 'STAFF',
    role: 'LECTURER',
    campusId: 'cmp-nairobi',
    departmentId: 'dept-computing',
  });
  assert.equal(invited.status, 'PENDING_ACTIVATION');

  await usersService.suspendAccount(adminActor, invited.id);
  const suspendedInvitedList = await usersService.listAccounts(adminActor, {
    search: invitedEmail,
    status: 'SUSPENDED',
  });
  assert.equal(suspendedInvitedList.items.length, 1);
  assert.equal(suspendedInvitedList.items[0]?.status, 'SUSPENDED');

  await usersService.reactivateAccount(adminActor, invited.id);
  const reactivatedInvitedList = await usersService.listAccounts(adminActor, {
    search: invitedEmail,
    status: 'PENDING_ACTIVATION',
  });
  assert.equal(reactivatedInvitedList.items.length, 1);
  assert.equal(reactivatedInvitedList.items[0]?.status, 'PENDING_ACTIVATION');

  const store = getDb();
  const invitedReg = store.registrations.find((r) => r.email.toLowerCase() === invitedEmail);
  assert.equal(invitedReg?.status, 'INVITED');
  assert.equal(invitedReg?.portalAccessStatus, 'INVITED');

  // 2. Activated account (temp password): ACTIVE -> suspend -> SUSPENDED -> reactivate -> ACTIVE
  const activeEmail = `active-sec-${suffix}@hitech.ac.ke`;
  const tempPassword = 'TempSecure#2026!';
  createdTestEmails.push(activeEmail);
  const activated = await usersService.createAccount(adminActor, {
    fullName: 'Activated Lecturer',
    email: activeEmail,
    category: 'STAFF',
    role: 'LECTURER',
    campusId: 'cmp-nairobi',
    departmentId: 'dept-computing',
    temporaryPassword: tempPassword,
  });
  assert.equal(activated.status, 'ACTIVE');

  await usersService.suspendAccount(adminActor, activated.id);
  if (isPostgresConfigured()) {
    const mockReq = { ip: '127.0.0.1', headers: {} } as unknown as Request;
    const { res: loginRes } = makeMockRes();
    await assert.rejects(
      () => authService.loginWithCredentials(mockReq, loginRes, { identifier: invitedEmail, password: tempPassword }),
      (err: unknown) => err instanceof AuthHttpError && err.statusCode === 403
    );
    await assert.rejects(
      () => authService.loginWithCredentials(mockReq, loginRes, { identifier: activeEmail, password: tempPassword }),
      (err: unknown) => err instanceof AuthHttpError && err.statusCode === 403
    );
  }

  await usersService.reactivateAccount(adminActor, activated.id);
  const reactivatedActiveList = await usersService.listAccounts(adminActor, {
    search: activeEmail,
    status: 'ACTIVE',
  });
  assert.equal(reactivatedActiveList.items.length, 1);
  assert.equal(reactivatedActiveList.items[0]?.status, 'ACTIVE');

  const activeReg = store.registrations.find((r) => r.email.toLowerCase() === activeEmail);
  assert.equal(activeReg?.status, 'ACTIVATED');
  assert.equal(activeReg?.portalAccessStatus, 'ACTIVATED');
});

test('Super Admin registration is isolated from ordinary provisioning and stored in the server ledger', async () => {
  const adminActor = makeStaffActor();
  const lecturerActor = makeStaffActor({
    id: 'usr-lecturer-001',
    role: 'LECTURER',
    permissions: [],
  });
  const suffix = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;
  const email = `super-admin-${suffix}@hitech.ac.ke`;
  createdTestEmails.push(email);

  await assert.rejects(
    () =>
      usersService.createAccount(adminActor, {
        fullName: 'Blocked Super Admin',
        email: `blocked-${email}`,
        category: 'STAFF',
        role: 'ADMIN',
        temporaryPassword: 'StrongTempAdmin#2026!',
      }),
    (err: unknown) => err instanceof Error && /Super Administrator accounts/.test(err.message)
  );
  await assert.rejects(
    () =>
      usersService.createAccount(
        lecturerActor,
        {
          fullName: 'Unauthorized Super Admin',
          email: `unauthorized-${email}`,
          category: 'STAFF',
          role: 'ADMIN',
          temporaryPassword: 'StrongTempAdmin#2026!',
        },
        { superAdminWorkflow: true }
      ),
    (err: unknown) => err instanceof Error && 'statusCode' in err && err.statusCode === 403
  );

  const created = await usersService.createAccount(
    adminActor,
    {
      fullName: 'Verified Super Admin Test',
      email,
      category: 'STAFF',
      role: 'ADMIN',
      campusId: 'cmp-nairobi',
      departmentId: 'dept-governance',
      temporaryPassword: 'StrongTempAdmin#2026!',
    },
    { superAdminWorkflow: true }
  );
  assert.equal(created.roleNames[0], 'Super Administrator');
  assert.equal(created.emailVerificationRequired, true);

  const staffRecord = getDb().staffAccounts.find((staff) => staff.email === email);
  assert.equal(staffRecord?.role, 'ADMIN');
  assert.equal(staffRecord?.status, 'ACTIVE');
  assert.ok(staffRecord?.permissions.includes(STAFF_PERMISSIONS.USERS_CREATE));
});

test('registration issuance uses persistent server data and refuses non-admin issuance', async () => {
  const adminActor = makeStaffActor();
  const lecturerActor = makeStaffActor({
    role: 'LECTURER',
    permissions: [],
  });
  const year = 2099;
  const sequenceBefore = (await registrationIssuancesService
    .getSequenceSummary(adminActor, year, 'HCA'))
    .find((entry) => entry.type === 'ADMIN')!.nextSequence;
  let issuedId: string | null = null;
  try {
    const issued = await registrationIssuancesService.issue(adminActor, {
      recordType: 'ADMIN',
      year,
      institutionCode: 'HCA',
      recipientName: 'Test Super Administrator',
      identifierReference: `TEST-${Date.now()}`,
      department: 'Platform Identity',
      programmeOrRole: 'Super Administrator',
      campus: 'Nairobi Main Campus',
    });
    issuedId = issued.id;

    assert.equal(issued.registrationNumber, `HCA/ADMIN/${year}/${String(sequenceBefore).padStart(3, '0')}`);
    assert.equal(
      (await registrationIssuancesService.verify(adminActor, issued.registrationNumber)).foundInLedger,
      true
    );
    assert.equal(
      (await registrationIssuancesService.getSequenceSummary(adminActor, year, 'HCA'))
        .find((entry) => entry.type === 'ADMIN')?.nextSequence,
      sequenceBefore + 1
    );
    await assert.rejects(
      () =>
        registrationIssuancesService.issue(lecturerActor, {
          recordType: 'ADMIN',
          year,
          institutionCode: 'HCA',
          recipientName: 'Unauthorized Entry',
          identifierReference: 'TEST-UNAUTHORIZED',
        }),
      (err: unknown) => err instanceof Error && 'statusCode' in err && err.statusCode === 403
    );
  } finally {
    if (issuedId) {
      const store = getDb();
      store.registrationIssuances = (store.registrationIssuances ?? []).filter(
        (record) => record.id !== issuedId
      );
      saveDb(store);
    }
  }
});

test('Registrar certificate issuance uses the shared ledger with scope-limited visibility', async () => {
  const registrarActor = makeStaffActor({
    id: 'usr-registrar-certificate-test',
    role: 'REGISTRAR',
    permissions: [STAFF_PERMISSIONS.CERTIFICATES_ISSUE],
    registrationPermissions: [],
  });
  const suffix = Date.now();
  let issuedId: string | null = null;
  try {
    const issued = await registrationIssuancesService.issue(registrarActor, {
      recordType: 'CERT',
      year: 2098,
      institutionCode: 'HCA',
      recipientName: 'Test Graduand',
      identifierReference: `HCA/STU/2098/${suffix}`,
      programmeOrRole: 'Diploma Test Award',
    });
    issuedId = issued.id;

    const visibleCertificates = await registrationIssuancesService.list(registrarActor, 'CERT');
    const listed = visibleCertificates.find((record) => record.id === issued.id);
    assert.ok(listed);
    assert.equal(listed.identifierReference, 'REDACTED');
    assert.equal(
      (await registrationIssuancesService.verify(registrarActor, issued.registrationNumber))
        .foundInLedger,
      true
    );
    await assert.rejects(
      () =>
        registrationIssuancesService.issue(registrarActor, {
          recordType: 'STAFF',
          year: 2098,
          institutionCode: 'HCA',
          recipientName: 'Unauthorized Staff Record',
          identifierReference: 'TEST-STAFF',
        }),
      (err: unknown) => err instanceof Error && 'statusCode' in err && err.statusCode === 403
    );
  } finally {
    if (issuedId) {
      const store = getDb();
      store.registrationIssuances = (store.registrationIssuances ?? []).filter(
        (record) => record.id !== issuedId
      );
      saveDb(store);
    }
  }
});

test('concurrent registration number requests receive distinct sequence numbers', async () => {
  const adminActor = makeStaffActor();
  const year = 2097;
  const sequenceBefore = (await registrationIssuancesService
    .getSequenceSummary(adminActor, year, 'HCA'))
    .find((entry) => entry.type === 'ADMIN')!.nextSequence;
  const issuedIds: string[] = [];

  try {
    const records = await Promise.all(
      ['Concurrent First', 'Concurrent Second'].map((recipientName) =>
        registrationIssuancesService.issue(adminActor, {
          recordType: 'ADMIN',
          year,
          institutionCode: 'HCA',
          recipientName,
          identifierReference: `TEST-${recipientName.replaceAll(' ', '-')}`,
        })
      )
    );
    issuedIds.push(...records.map((record) => record.id));

    assert.deepEqual(
      records.map((record) => record.sequenceNumber).sort((a, b) => a - b),
      [sequenceBefore, sequenceBefore + 1]
    );
    assert.equal(new Set(records.map((record) => record.registrationNumber)).size, 2);
  } finally {
    const store = getDb();
    store.registrationIssuances = (store.registrationIssuances ?? []).filter(
      (record) => !issuedIds.includes(record.id)
    );
    saveDb(store);
  }
});

test('Permission middleware enforces unauthenticated 401, empty-list 403, ANY mode, and ALL mode', () => {
  const actor = makeStaffActor({
    permissions: [STAFF_PERMISSIONS.USERS_VIEW, STAFF_PERMISSIONS.REPORTS_VIEW],
  });

  // Unauthenticated -> 401
  {
    const { res, state } = makeMockRes();
    requirePermission(STAFF_PERMISSIONS.USERS_VIEW)({} as Request, res, () => {
      state.nextCalled = true;
    });
    assert.equal(state.nextCalled, false);
    assert.equal(state.statusCode, 401);
  }

  // Empty permissions -> 403
  {
    const { res, state } = makeMockRes();
    requirePermission()({ staffUser: actor } as Request, res, () => {
      state.nextCalled = true;
    });
    assert.equal(state.nextCalled, false);
    assert.equal(state.statusCode, 403);
  }

  // ANY mode allows if one matches
  {
    const { res, state } = makeMockRes();
    requirePermissions({
      permissions: [STAFF_PERMISSIONS.EXAMINATIONS_MANAGE, STAFF_PERMISSIONS.USERS_VIEW],
      mode: 'ANY',
    })({ staffUser: actor } as Request, res, () => {
      state.nextCalled = true;
    });
    assert.equal(state.nextCalled, true);
  }

  // ANY mode denies when none match
  {
    const { res, state } = makeMockRes();
    requirePermissions({
      permissions: [STAFF_PERMISSIONS.EXAMINATIONS_MANAGE, STAFF_PERMISSIONS.FINANCE_MANAGE],
      mode: 'ANY',
    })({ staffUser: actor } as Request, res, () => {
      state.nextCalled = true;
    });
    assert.equal(state.nextCalled, false);
    assert.equal(state.statusCode, 403);
  }

  // ALL mode denies subset and allows complete set
  {
    const { res, state } = makeMockRes();
    requirePermissions({
      permissions: [STAFF_PERMISSIONS.USERS_VIEW, STAFF_PERMISSIONS.FINANCE_MANAGE],
      mode: 'ALL',
    })({ staffUser: actor } as Request, res, () => {
      state.nextCalled = true;
    });
    assert.equal(state.nextCalled, false);
    assert.equal(state.statusCode, 403);
  }
  {
    const { res, state } = makeMockRes();
    requirePermissions({
      permissions: [STAFF_PERMISSIONS.USERS_VIEW, STAFF_PERMISSIONS.REPORTS_VIEW],
      mode: 'ALL',
    })({ staffUser: actor } as Request, res, () => {
      state.nextCalled = true;
    });
    assert.equal(state.nextCalled, true);
  }
});

test('Examination WebSocket rejects unauthenticated, unauthorized supervisor, and cross-student room access, and audits ADMIN supervisor connections', async () => {
  const server = http.createServer((_req, res) => {
    res.statusCode = 404;
    res.end();
  });
  attachExamMessagingWebSocket(server);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));

  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const port = address.port;

  const dbStore = getDb();
  const adminStaff = dbStore.staffAccounts.find((s) => s.role === 'ADMIN')!;
  const financeStaff = dbStore.staffAccounts.find((s) => s.role === 'FINANCE_OFFICER')!;
  const lecturerStaff = dbStore.staffAccounts.find((s) => s.role === 'LECTURER')!;
  assert.ok(adminStaff && financeStaff && lecturerStaff);

  const adminCookie = `${SESSION_COOKIE_NAME}=${encodeURIComponent(
    createSessionToken({ userId: adminStaff.id, role: adminStaff.role, iat: Date.now() })
  )}`;
  const financeCookie = `${SESSION_COOKIE_NAME}=${encodeURIComponent(
    createSessionToken({ userId: financeStaff.id, role: financeStaff.role, iat: Date.now() })
  )}`;
  const lecturerCookie = `${SESSION_COOKIE_NAME}=${encodeURIComponent(
    createSessionToken({ userId: lecturerStaff.id, role: lecturerStaff.role, iat: Date.now() })
  )}`;

  const ownerSession = secureExamService.startExamSession({
    examId: 'sec-exam-net-cat',
    studentId: financeStaff.id,
    studentRegNo: financeStaff.employeeNumber,
    studentName: financeStaff.fullName,
  });

  try {
    // 1. Rejects unauthenticated connection
    await assert.rejects(
      () =>
        new Promise<void>((resolve, reject) => {
          const ws = new WebSocket(`ws://127.0.0.1:${port}/ws/exam-messages`);
          ws.on('open', () => {
            ws.close();
            resolve();
          });
          ws.on('error', reject);
        })
    );

    // 2. Rejects unauthorized supervisor (FINANCE_OFFICER lacks EXAMINATIONS_MANAGE / ACADEMICS_VIEW)
    await assert.rejects(
      () =>
        new Promise<void>((resolve, reject) => {
          const ws = new WebSocket(`ws://127.0.0.1:${port}/ws/exam-messages?role=supervisor`, {
            headers: { Cookie: financeCookie },
          });
          ws.on('open', () => {
            ws.close();
            resolve();
          });
          ws.on('error', reject);
        })
    );

    // 3. Rejects student/other user connecting to another student's exam session room on upgrade
    await assert.rejects(
      () =>
        new Promise<void>((resolve, reject) => {
          const ws = new WebSocket(
            `ws://127.0.0.1:${port}/ws/exam-messages?role=student&sessionId=${encodeURIComponent(
              ownerSession.id
            )}`,
            { headers: { Cookie: lecturerCookie } }
          );
          ws.on('open', () => {
            ws.close();
            resolve();
          });
          ws.on('error', reject);
        })
    );

    // 4. Rejects runtime subscribe to another student's exam session
    const intruderWs = new WebSocket(`ws://127.0.0.1:${port}/ws/exam-messages?role=student`, {
      headers: { Cookie: lecturerCookie },
    });
    const intruderErr = await new Promise<{ type: string; error?: string }>((resolve, reject) => {
      intruderWs.on('open', () => {
        intruderWs.send(JSON.stringify({ type: 'subscribe', sessionId: ownerSession.id }));
      });
      intruderWs.on('message', (raw) => {
        resolve(JSON.parse(raw.toString('utf8')) as { type: string; error?: string });
      });
      intruderWs.on('error', reject);
    });
    assert.equal(intruderErr.type, 'exam:messages:error');
    intruderWs.terminate();

    // 5. ADMIN (EXAMINATIONS_MANAGE without ACADEMICS_VIEW) connects as supervisor and logs audit trail
    const adminWs = new WebSocket(`ws://127.0.0.1:${port}/ws/exam-messages?role=supervisor`, {
      headers: { Cookie: adminCookie },
    });
    const adminInit = await new Promise<{ type: string }>((resolve, reject) => {
      adminWs.on('message', (raw) => {
        resolve(JSON.parse(raw.toString('utf8')) as { type: string });
      });
      adminWs.on('error', reject);
    });
    assert.equal(adminInit.type, 'exam:messages:init');
    adminWs.terminate();

    const auditEntry = getDb().secureExamAuditLogs.find(
      (a) => a.action === 'SUPERVISOR_WS_CONNECTED' && a.actorId === adminStaff.id
    );
    assert.ok(auditEntry, 'Expected supervisor WebSocket connection to be audited');
  } finally {
    server.closeAllConnections?.();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
