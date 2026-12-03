import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import test, { after, beforeEach } from 'node:test';
import express, { type Request, type Response, type Router } from 'express';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

function installMemoryStorage(): void {
  const store = new Map<string, string>();
  (globalThis as unknown as { localStorage: Storage }).localStorage = {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

installMemoryStorage();

const dbFilePath = path.join(process.cwd(), '.data', 'hitech-portal-db.json');
const hadExistingDbFile = fs.existsSync(dbFilePath);
const originalDbFileContents = hadExistingDbFile ? fs.readFileSync(dbFilePath, 'utf8') : null;

const { getDb, saveDb } = await import('../server/data/store.ts');
const { createCertificationSeed } = await import(
  '../server/modules/certification/certification.seed.ts'
);
const { createSessionToken, SESSION_COOKIE_NAME } = await import(
  '../server/middleware/auth.ts'
);
const {
  taskCentreService,
  TaskCentreError,
  canTransitionTask,
  calculateNextRecurringDueAt,
  canViewTask,
  canManageTask,
  validateTaskCreateInput,
  isTaskStatus,
  csvFormulaSafeTaskCell,
} = await import('../server/modules/tasks/taskCentre.service.ts');
const { taskCentreRoutes } = await import('../server/modules/tasks/taskCentre.routes.ts');
const {
  academicInterventionsService,
  InterventionError,
  isReferralTransitionAllowed,
} = await import('../server/modules/interventions/academicInterventions.service.ts');
const { interventionsRoutes } = await import(
  '../server/modules/interventions/academicInterventions.routes.ts'
);
const { default: usersRoutes } = await import('../server/modules/users/users.routes.ts');
const { STAFF_ACCOUNTS } = await import('../src/config/staff-navigation.ts');
const { StaffTasksPage } = await import('../src/modules/staff/StaffSharedPages.tsx');
const { default: TaskPerformanceDashboard } = await import(
  '../src/modules/staff/components/TaskPerformanceDashboard.tsx'
);
const { default: TaskAssigneeAutocomplete } = await import(
  '../src/modules/staff/components/TaskAssigneeAutocomplete.tsx'
);
const { default: AcademicInterventionWorkspace } = await import(
  '../src/modules/interventions/AcademicInterventionWorkspace.tsx'
);

const hodActor = {
  id: 'usr-hod-001',
  fullName: 'Dr. Margaret Wambui',
  role: 'HOD',
  permissions: [
    'staff.tasks.view',
    'staff.tasks.update',
    'tasks.view.department',
    'interventions.referral.create',
    'interventions.referral.review',
    'interventions.plan.manage',
    'documents.view',
    'documents.review',
  ],
  departmentId: 'dept-computing',
  campusId: 'cmp-nairobi',
};

const lecturerActor = {
  id: 'usr-lecturer-kamau',
  fullName: 'Eng. Peter Kamau Njoroge',
  role: 'LECTURER',
  permissions: [
    'staff.tasks.view',
    'staff.tasks.update',
    'interventions.referral.create',
    'interventions.plan.manage',
    'documents.view',
  ],
  departmentId: 'dept-computing',
  campusId: 'cmp-nairobi',
};

const adminActor = {
  id: 'usr-admin-001',
  fullName: 'Grace Nyambura',
  role: 'ADMIN',
  permissions: [
    'staff.tasks.view',
    'staff.tasks.update',
    'tasks.view.all',
    'tasks.assign.cross_department',
    'tasks.assign.cross_campus',
    'interventions.referral.create',
    'interventions.referral.review',
    'interventions.plan.manage',
    'documents.view',
    'documents.approve',
  ],
  departmentId: 'dept-admin',
  campusId: 'cmp-nairobi',
};

const studentAmina = {
  id: 'acc-stu-amina',
  fullName: 'Amina Wanjiku Kamau',
  role: 'STUDENT',
  permissions: [],
  registrationNumber: 'HCA/STU/2026/001',
  departmentId: 'dept-computing',
  campusId: 'cmp-nairobi',
};

const studentBrian = {
  id: 'acc-stu-brian',
  fullName: 'Brian Kipkorir',
  role: 'STUDENT',
  permissions: [],
  registrationNumber: 'HCA/STU/2026/014',
  departmentId: 'dept-computing',
  campusId: 'cmp-nairobi',
};

function getRouteHandler(
  router: Router,
  method: 'get' | 'post' | 'patch' | 'delete',
  routePath: string,
) {
  const stack = (router as unknown as { stack: any[] }).stack;
  const layer = stack.find(
    (entry) => entry.route?.path === routePath && entry.route.methods?.[method],
  );
  assert.ok(layer, `Expected route ${method.toUpperCase()} ${routePath}`);
  const handlers = layer.route.stack;
  return handlers[handlers.length - 1].handle as (req: Request, res: Response) => Promise<void> | void;
}

function createMockRes() {
  const state: { statusCode: number; body: unknown } = { statusCode: 200, body: null };
  const res = {
    status(code: number) {
      state.statusCode = code;
      return res;
    },
    json(payload: unknown) {
      state.body = payload;
      return res;
    },
    setHeader() {
      return res;
    },
    send(payload: unknown) {
      state.body = payload;
      return res;
    },
  } as unknown as Response;
  return { res, state };
}

function assertCleanUiMarkup(html: string, context: string): void {
  assert.equal(html.includes('animate-pulse'), false, `${context}: must not contain animate-pulse`);
  assert.equal(/\sstyle="/i.test(html), false, `${context}: must not contain inline style attributes`);
  assert.equal(html.includes('border-l-4'), false, `${context}: must not contain border-l-4`);
  assert.equal(html.includes('rounded-full'), false, `${context}: must not render rounded-full pills`);
}

function resetStore(): void {
  const db = getDb();
  db.certificationState = createCertificationSeed();
  db.tasks = db.tasks.filter((t) => t.id.startsWith('tsk-seed-'));
  db.taskNotificationPreferences = [];
  db.taskNotificationLogs = [];
  db.documents = db.documents.filter((d) => !d.id.startsWith('doc-test-'));
  db.staffAccounts = db.staffAccounts.filter((account) => account.id !== 'task-test-staff-kamau');
  db.staffAccounts.push({
    id: 'task-test-staff-kamau',
    employeeNumber: 'HCA/TEST/STAFF/001',
    fullName: 'Task Test Staff Kamau',
    email: 'task-test-staff-kamau@example.invalid',
    phone: '',
    officeLocation: '',
    bio: '',
    role: 'LECTURER',
    roleTitle: 'Test Lecturer',
    departmentId: 'dept-computing',
    department: 'School of Computing & Informatics',
    campusId: 'cmp-nairobi',
    campus: 'Nairobi Main Campus',
    allowedCampuses: ['Nairobi Main Campus'],
    permissions: [],
    documentPermissions: [],
    restrictedFrom: [],
    status: 'ACTIVE',
    updatedAt: '2026-01-01T00:00:00.000Z',
  });
  db.studentAccounts = db.studentAccounts.filter((account) => account.id !== 'task-test-student-kamau');
  db.studentAccounts.push({
    id: 'task-test-student-kamau',
    admissionNumber: 'HCA/TEST/STUDENT/001',
    fullName: 'Task Test Student Kamau',
    email: 'task-test-student-kamau@example.invalid',
    programme:
      db.programmes.find((programme) => programme.departmentId === 'dept-computing')?.code ??
      'Task Centre Test Programme',
    campusId: 'cmp-nairobi',
    campusName: 'Nairobi Main Campus',
    status: 'ACTIVE',
    createdAt: '2026-01-01T00:00:00.000Z',
    createdById: 'usr-hod-001',
  });
  saveDb(db);
}

beforeEach(() => {
  resetStore();
});

after(() => {
  if (hadExistingDbFile && originalDbFileContents !== null) {
    fs.writeFileSync(dbFilePath, originalDbFileContents, 'utf8');
  } else if (!hadExistingDbFile && fs.existsSync(dbFilePath)) {
    fs.unlinkSync(dbFilePath);
  }
});

test('1. Recognises valid task statuses and rejects invalid statuses', () => {
  for (const s of [
    'PENDING',
    'IN_PROGRESS',
    'COMPLETED',
    'URGENT',
    'SUBMITTED',
    'UNDER_REVIEW',
    'REJECTED',
    'CANCELLED',
  ]) {
    assert.equal(isTaskStatus(s), true, `Expected ${s} to be valid`);
  }
  assert.equal(isTaskStatus('ARCHIVED'), false);
  assert.equal(isTaskStatus(''), false);
  assert.equal(isTaskStatus(null), false);
});

test('2. Enforces student task visibility isolation', () => {
  const created = taskCentreService.create(hodActor, {
    title: 'Submit signed ICT lab logbook',
    description: 'Upload practical logbook scan to DMS and submit task.',
    assignedToRegistrationNumber: studentAmina.registrationNumber,
    assignedToRole: 'STUDENT',
    priority: 'HIGH',
    visibility: 'ASSIGNEE',
  });

  assert.equal(canViewTask(created, studentAmina), true);
  assert.equal(canViewTask(created, studentBrian), false);
  assert.equal(canViewTask(created, hodActor), true);
});

test('3. Enforces department scope for managers across unrelated departments', () => {
  const financeHod = {
    id: 'usr-fin-hod',
    fullName: 'Finance HOD',
    role: 'HOD',
    permissions: ['staff.tasks.view', 'staff.tasks.update', 'tasks.view.department'],
    departmentId: 'dept-finance',
    campusId: 'cmp-nairobi',
  };

  const computingTask = taskCentreService.create(hodActor, {
    title: 'Review ICT practical timetable',
    description: 'Check lab allocation conflicts before Monday.',
    assignedToId: lecturerActor.id,
    visibility: 'DEPARTMENT',
    departmentId: 'dept-computing',
  });

  assert.equal(canViewTask(computingTask, hodActor), true);
  assert.equal(canViewTask(computingTask, financeHod), false);
  assert.equal(canViewTask(computingTask, adminActor), true);
});

test('4. Enforces edit permissions for creators vs unrelated staff', () => {
  // Non-manager lecturer cannot create DEPARTMENT-visible task
  assert.throws(
    () =>
      taskCentreService.create(lecturerActor, {
        title: 'Unauthorized dept broadcast',
        description: 'Should be blocked for non-manager.',
        visibility: 'DEPARTMENT',
      }),
    (err: unknown) => err instanceof TaskCentreError && err.statusCode === 403,
  );

  const task = taskCentreService.create(lecturerActor, {
    title: 'Prepare CAT 2 marking scheme',
    description: 'Finalize rubric for ICDL-M03.',
    visibility: 'ASSIGNEE',
  });

  assert.equal(canManageTask(task, lecturerActor), true);
  assert.equal(canManageTask(task, hodActor), true);
  assert.equal(
    canManageTask(task, {
      id: 'usr-other-lec',
      fullName: 'Other Lecturer',
      role: 'LECTURER',
      permissions: ['staff.tasks.view', 'staff.tasks.update'],
      departmentId: 'dept-computing',
      campusId: 'cmp-nairobi',
    }),
    false,
  );
  assert.equal(canManageTask(task, studentAmina), false);
});

test('5. Enforces valid task status transitions and blocks creator self-approval', () => {
  assert.equal(canTransitionTask('PENDING', 'IN_PROGRESS'), true);
  assert.equal(canTransitionTask('IN_PROGRESS', 'SUBMITTED'), true);
  assert.equal(canTransitionTask('SUBMITTED', 'UNDER_REVIEW'), true);
  assert.equal(canTransitionTask('UNDER_REVIEW', 'COMPLETED'), true);
  assert.equal(canTransitionTask('UNDER_REVIEW', 'REJECTED'), true);
  assert.equal(canTransitionTask('COMPLETED', 'IN_PROGRESS'), false);
  assert.equal(canTransitionTask('CANCELLED', 'SUBMITTED'), false);

  const task = taskCentreService.create(hodActor, {
    title: 'Verify practical worksheet submission',
    description: 'Complete and submit worksheet evidence.',
    assignedToId: lecturerActor.id,
    priority: 'HIGH',
  });

  taskCentreService.changeStatus(lecturerActor, task.id, 'IN_PROGRESS');
  taskCentreService.changeStatus(lecturerActor, task.id, 'SUBMITTED');
  taskCentreService.changeStatus(hodActor, task.id, 'UNDER_REVIEW');

  // Creator (HOD) cannot independently approve their own task under review
  assert.throws(
    () =>
      taskCentreService.changeStatus(hodActor, task.id, 'COMPLETED', 'Self-approval attempt'),
    (err: unknown) => err instanceof TaskCentreError && err.statusCode === 403,
  );

  // Independent reviewer (Admin) can approve
  const completed = taskCentreService.changeStatus(
    adminActor,
    task.id,
    'COMPLETED',
    'Verified independently by Admin.',
  );
  assert.equal(completed.status, 'COMPLETED');
  assert.ok(completed.completedAt);
});

test('6. Calculates recurring task next due dates accurately and spawns next instance', () => {
  const base = '2026-06-01T09:00:00.000Z';
  assert.equal(
    calculateNextRecurringDueAt(base, 'DAILY'),
    '2026-06-02T09:00:00.000Z',
  );
  assert.equal(
    calculateNextRecurringDueAt(base, 'WEEKLY'),
    '2026-06-08T09:00:00.000Z',
  );
  assert.equal(
    calculateNextRecurringDueAt(base, 'MONTHLY'),
    '2026-07-01T09:00:00.000Z',
  );
  assert.equal(
    calculateNextRecurringDueAt(base, 'TERMLY'),
    '2026-10-01T09:00:00.000Z',
  );
  assert.equal(calculateNextRecurringDueAt(base, 'NONE'), undefined);

  const recurringTask = taskCentreService.create(hodActor, {
    title: 'Weekly lab safety checklist',
    description: 'Inspect workstation power & attendance scanner.',
    assignedToId: lecturerActor.id,
    dueAt: base,
    recurrence: 'WEEKLY',
  });
  taskCentreService.changeStatus(lecturerActor, recurringTask.id, 'IN_PROGRESS');
  taskCentreService.changeStatus(lecturerActor, recurringTask.id, 'SUBMITTED');
  taskCentreService.changeStatus(hodActor, recurringTask.id, 'UNDER_REVIEW');
  taskCentreService.changeStatus(adminActor, recurringTask.id, 'COMPLETED', 'Verified checklist.');

  const spawned = getDb().tasks.find(
    (t) =>
      t.id !== recurringTask.id &&
      t.title === recurringTask.title &&
      t.status === 'PENDING',
  );
  assert.ok(spawned, 'Completing a recurring task should generate the next PENDING instance');
  assert.equal(spawned!.dueAt, '2026-06-08T09:00:00.000Z');
});

test('7. Validates task creation inputs and referral transition rules', () => {
  assert.throws(
    () =>
      validateTaskCreateInput({
        title: 'ab',
        description: 'Valid description',
      }),
    (err: unknown) => err instanceof TaskCentreError && err.statusCode === 400,
  );
  assert.throws(
    () =>
      validateTaskCreateInput({
        title: 'Valid title',
        description: 'no',
      }),
    (err: unknown) => err instanceof TaskCentreError && err.statusCode === 400,
  );
  assert.throws(
    () =>
      validateTaskCreateInput({
        title: 'Valid title',
        description: 'Valid description',
        dueAt: 'not-a-date',
      }),
    (err: unknown) => err instanceof TaskCentreError && err.statusCode === 400,
  );

  // Referral transitions
  assert.equal(isReferralTransitionAllowed('SUBMITTED', 'UNDER_HOD_REVIEW'), true);
  assert.equal(isReferralTransitionAllowed('SUBMITTED', 'ASSIGNED'), true);
  assert.equal(isReferralTransitionAllowed('ASSIGNED', 'IN_PROGRESS'), true);
  assert.equal(isReferralTransitionAllowed('IN_PROGRESS', 'COMPLETED'), true);
  assert.equal(isReferralTransitionAllowed('COMPLETED', 'CLOSED'), true);
  assert.equal(isReferralTransitionAllowed('CLOSED', 'IN_PROGRESS'), false);
  assert.equal(isReferralTransitionAllowed('REJECTED', 'COMPLETED'), false);
});

test('8. Completing a referral-linked task NEVER auto-approves or auto-closes the referral', () => {
  const referral = academicInterventionsService.createReferral(lecturerActor, {
    studentRegNo: 'HCA/STU/2026/001',
    unitCode: 'ICDL-M03',
    reasonCategory: 'ATTENDANCE',
    summary: 'Missed 3 consecutive practical spreadsheet sessions.',
  });

  academicInterventionsService.reviewReferral(hodActor, referral.id, {
    status: 'ASSIGNED',
    assignedAdvisorId: lecturerActor.id,
    assignedAdvisorName: lecturerActor.fullName,
    decisionNote: 'HOD assigned advisor for attendance follow-up.',
  });

  const linkedTask = taskCentreService.create(hodActor, {
    title: 'Student catch-up lab exercise',
    description: 'Submit practical workbook for referral review.',
    assignedToRegistrationNumber: 'HCA/STU/2026/001',
    assignedToRole: 'STUDENT',
    sourceReferralId: referral.id,
    sourceModule: 'ACADEMIC_INTERVENTIONS',
  });

  taskCentreService.changeStatus(studentAmina, linkedTask.id, 'IN_PROGRESS');
  taskCentreService.changeStatus(studentAmina, linkedTask.id, 'SUBMITTED');
  taskCentreService.changeStatus(hodActor, linkedTask.id, 'UNDER_REVIEW');
  const completedTask = taskCentreService.changeStatus(
    adminActor,
    linkedTask.id,
    'COMPLETED',
    'Student worksheet verified.',
  );
  assert.equal(completedTask.status, 'COMPLETED');

  // Linked referral must still be ASSIGNED (never auto-COMPLETED or auto-CLOSED)
  const freshReferral = getDb().certificationState?.academicReferrals?.find(
    (r) => r.id === referral.id,
  );
  assert.ok(freshReferral);
  assert.equal(freshReferral.status, 'ASSIGNED');
  assert.ok(freshReferral.linkedTaskIds?.includes(linkedTask.id));

  // HOD advances referral through valid lifecycle (ASSIGNED -> IN_PROGRESS -> COMPLETED)
  academicInterventionsService.reviewReferral(hodActor, referral.id, {
    status: 'IN_PROGRESS',
    decisionNote: 'Advisor follow-up session underway.',
  });
  academicInterventionsService.reviewReferral(hodActor, referral.id, {
    status: 'COMPLETED',
    decisionNote: 'Remedial coursework verified complete.',
  });

  // Lecturer (creator) cannot approve/close own referral
  assert.throws(
    () =>
      academicInterventionsService.reviewReferral(lecturerActor, referral.id, {
        status: 'CLOSED',
        decisionNote: 'Creator trying to close own referral.',
      }),
    (err: unknown) => err instanceof InterventionError && err.statusCode === 403,
  );

  // Independent admin can close the completed referral
  const closedReferral = academicInterventionsService.reviewReferral(adminActor, referral.id, {
    status: 'CLOSED',
    decisionNote: 'Independent closure verified.',
  });
  assert.equal(closedReferral.status, 'CLOSED');
});

test('9. Overdue escalation sweep, reminders, guardian consent boundary, and formula-safe CSV export', () => {
  const pastDue = new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString();
  const soonDue = new Date(Date.now() + 6 * 60 * 60 * 1000).toISOString();

  const overdueTask = taskCentreService.create(hodActor, {
    title: '=SUM(A1:A2) Overdue checklist',
    description: 'Needs immediate escalation.',
    assignedToRegistrationNumber: 'HCA/STU/2026/001',
    assignedToRole: 'STUDENT',
    dueAt: pastDue,
    priority: 'NORMAL',
    visibility: 'ASSIGNEE',
  });

  const dueSoonTask = taskCentreService.create(hodActor, {
    title: 'Upcoming lab audit',
    description: 'Due within 24 hours.',
    assignedToId: lecturerActor.id,
    dueAt: soonDue,
    priority: 'HIGH',
  });

  // System sweep (no HTTP GET side effects) escalates overdue task
  const sweepResult = taskCentreService.escalateOverdueSystemSweep();
  assert.ok(sweepResult.escalatedCount >= 1);
  const escalated = getDb().tasks.find((t) => t.id === overdueTask.id)!;
  assert.equal(escalated.status, 'URGENT');
  assert.equal(escalated.priority, 'CRITICAL');
  assert.ok(escalated.escalatedAt);

  // Dispatch due reminders
  const reminders = taskCentreService.dispatchDueReminders(hodActor, { windowHours: 24 });
  assert.ok(
    reminders.notifications.some((n) => n.taskId === dueSoonTask.id),
    'Due reminder should be dispatched for upcoming task',
  );

  // Guardian consent check
  assert.throws(
    () =>
      taskCentreService.listParentTasks(
        {
          id: 'par-1',
          fullName: 'Parent One',
          role: 'PARENT',
          permissions: [],
          guardianStudentRegNos: ['HCA/STU/2026/001'],
          guardianConsentVerified: false,
        },
        'HCA/STU/2026/001',
      ),
    (err: unknown) => err instanceof TaskCentreError && err.statusCode === 403,
  );

  const parentSummary = taskCentreService.listParentTasks(
    {
      id: 'par-1',
      fullName: 'Parent One',
      role: 'PARENT',
      permissions: [],
      guardianStudentRegNos: ['HCA/STU/2026/001'],
      guardianConsentVerified: true,
    },
    'HCA/STU/2026/001',
  );
  assert.equal(parentSummary.studentRegNo, 'HCA/STU/2026/001');
  assert.ok(parentSummary.openCount >= 1);

  // Formula injection neutralization in CSV export
  assert.equal(csvFormulaSafeTaskCell('=cmd|calc'), '"\'=cmd|calc"');
  const csv = taskCentreService.exportTasksCsv(hodActor);
  assert.ok(csv.body.includes("'=SUM(A1:A2) Overdue checklist"));
});

test('10. HTTP routes enforce auth, role scopes, referral-linked tasks, DMS evidence, and clean UI SSR', async () => {
  const db = getDb();
  db.documents.push({
    ...db.documents[0],
    id: 'doc-test-student-evidence',
    title: 'Amina Lab Evidence PDF',
    ownerId: 'acc-stu-amina',
    createdById: 'acc-stu-amina',
    relatedStudentOrStaffId: 'HCA/STU/2026/001',
  });
  saveDb(db);

  const app = express();
  app.use(express.json());
  app.use('/api/task-centre', taskCentreRoutes);
  app.use('/api/interventions', interventionsRoutes);
  app.use('/api/users', usersRoutes);

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  const baseUrl = typeof addr === 'object' && addr ? `http://127.0.0.1:${addr.port}` : '';

  const hodCookie = `${SESSION_COOKIE_NAME}=${createSessionToken({
    userId: 'usr-hod-001',
    role: 'HOD',
    iat: Date.now(),
  })}`;
  const adminCookie = `${SESSION_COOKIE_NAME}=${createSessionToken({
    userId: 'usr-admin-001',
    role: 'ADMIN',
    iat: Date.now(),
  })}`;
  const librarianCookie = `${SESSION_COOKIE_NAME}=${createSessionToken({
    userId: 'usr-lib-001',
    role: 'LIBRARIAN',
    iat: Date.now(),
  })}`;

  let workloadSummaryData: Record<string, unknown> | null = null;

  try {
    // Unauthenticated blocked
    assert.equal((await fetch(`${baseUrl}/api/task-centre`)).status, 401);
    assert.equal((await fetch(`${baseUrl}/api/users/assignable?search=Kamau`)).status, 401);

    // Searchable user autocomplete from /api/users/assignable returns active staff and students
    const assignableAllRes = await fetch(`${baseUrl}/api/users/assignable?search=Kamau`, {
      headers: { Cookie: hodCookie },
    });
    assert.equal(assignableAllRes.status, 200);
    const assignableAllJson = await assignableAllRes.json();
    assert.ok(Array.isArray(assignableAllJson.data) && assignableAllJson.data.length >= 2);
    assert.ok(assignableAllJson.data.some((u: { kind: string }) => u.kind === 'STAFF'));
    assert.ok(assignableAllJson.data.some((u: { kind: string }) => u.kind === 'STUDENT'));

    // Librarian cannot query referral-linked task creation (403)
    const libRefRes = await fetch(`${baseUrl}/api/interventions/referrals/aref-seed-001/tasks`, {
      method: 'POST',
      headers: { Cookie: librarianCookie, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'Unauthorized follow-up',
        description: 'Should fail permission check.',
      }),
    });
    assert.equal(libRefRes.status, 403);

    // HOD creates referral-linked follow-up task for student HCA/STU/2026/001
    const createLinkedRes = await fetch(
      `${baseUrl}/api/interventions/referrals/aref-seed-001/tasks`,
      {
        method: 'POST',
        headers: { Cookie: hodCookie, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: 'Upload ICT attendance apology & remedial worksheet',
          description: 'Attach completed worksheet in DMS and submit for review.',
          assignedToRegistrationNumber: 'HCA/STU/2026/001',
          assignedToRole: 'STUDENT',
          priority: 'HIGH',
        }),
      },
    );
    assert.equal(createLinkedRes.status, 201);
    const createdTaskJson = await createLinkedRes.json();
    const taskId = createdTaskJson.data.id as string;
    assert.equal(createdTaskJson.data.sourceReferralId, 'aref-seed-001');

    // Authenticated Student route handler tests (via portalUser context)
    const statusHandler = getRouteHandler(taskCentreRoutes, 'post', '/:taskId/status');
    const evidenceHandler = getRouteHandler(taskCentreRoutes, 'post', '/:taskId/evidence');
    const studentPortalContext = {
      pgUserId: 9001,
      uid: 'pg-stu-amina-uid',
      email: 'amina@students.hitech.ac.ke',
      registrationNumber: 'HCA/STU/2026/001',
      fullName: 'Amina Wanjiku Kamau',
      primaryRole: 'STUDENT',
      accountStatus: 'ACTIVE',
      mustChangePassword: false,
      passwordChangedAt: null,
      emailVerified: true,
      emailVerifiedAt: new Date().toISOString(),
      emailVerificationRequired: false,
      requiresProfileCompletion: false,
      mfaEnabled: false,
      campusId: 'cmp-nairobi',
      departmentId: 'dept-computing',
      sessionId: 'test-sess-stu',
      destination: '/portal/student',
    };

    const startMock = createMockRes();
    await statusHandler(
      {
        portalUser: studentPortalContext,
        params: { taskId },
        body: { status: 'IN_PROGRESS' },
      } as unknown as Request,
      startMock.res,
    );
    assert.equal(startMock.state.statusCode, 200);

    const evMock = createMockRes();
    await evidenceHandler(
      {
        portalUser: studentPortalContext,
        params: { taskId },
        body: { documentId: 'doc-test-student-evidence' },
      } as unknown as Request,
      evMock.res,
    );
    assert.equal(evMock.state.statusCode, 201);

    const submitMock = createMockRes();
    await statusHandler(
      {
        portalUser: studentPortalContext,
        params: { taskId },
        body: { status: 'SUBMITTED' },
      } as unknown as Request,
      submitMock.res,
    );
    assert.equal(submitMock.state.statusCode, 200);

    // HOD places under review, Admin approves via HTTP
    assert.equal(
      (
        await fetch(`${baseUrl}/api/task-centre/${taskId}/status`, {
          method: 'POST',
          headers: { Cookie: hodCookie, 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: 'UNDER_REVIEW' }),
        })
      ).status,
      200,
    );

    assert.equal(
      (
        await fetch(`${baseUrl}/api/task-centre/${taskId}/status`, {
          method: 'POST',
          headers: { Cookie: adminCookie, 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: 'COMPLETED', note: 'Approved via Admin' }),
        })
      ).status,
      200,
    );

    // Directory lookup, extended Task Performance workload report, and CSV export endpoints succeed
    const dirRes = await fetch(`${baseUrl}/api/task-centre/directory?search=Kamau`, {
      headers: { Cookie: hodCookie },
    });
    assert.equal(dirRes.status, 200);
    const dirJson = await dirRes.json();
    assert.ok(Array.isArray(dirJson.data) && dirJson.data.length >= 1);

    const reportRes = await fetch(`${baseUrl}/api/task-centre/reports/summary`, {
      headers: { Cookie: hodCookie },
    });
    assert.equal(reportRes.status, 200);
    const reportJson = await reportRes.json();
    workloadSummaryData = reportJson.data;
    assert.equal(typeof reportJson.data.completionRatePct, 'number');
    assert.equal(typeof reportJson.data.onTimeRatePct, 'number');
    assert.ok(Array.isArray(reportJson.data.byDepartment) && reportJson.data.byDepartment.length >= 1);
    assert.ok(Array.isArray(reportJson.data.statusBreakdown));

    const csvRes = await fetch(`${baseUrl}/api/task-centre/reports/export.csv`, {
      headers: { Cookie: hodCookie },
    });
    assert.equal(csvRes.status, 200);
    assert.ok((await csvRes.text()).includes('Task ID'));
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }

  // SSR UI checks for StaffTasksPage, TaskPerformanceDashboard, TaskAssigneeAutocomplete, and AcademicInterventionWorkspace
  const staffTasksHtml = renderToStaticMarkup(
    React.createElement(StaffTasksPage, { user: STAFF_ACCOUNTS.HOD }),
  );
  assertCleanUiMarkup(staffTasksHtml, 'StaffTasksPage');
  assert.ok(staffTasksHtml.includes('Task Performance'));
  assert.ok(staffTasksHtml.includes('role="combobox"'));

  const perfHtml = renderToStaticMarkup(
    React.createElement(TaskPerformanceDashboard, {
      data: workloadSummaryData as unknown as Parameters<typeof TaskPerformanceDashboard>[0]['data'],
    }),
  );
  assertCleanUiMarkup(perfHtml, 'TaskPerformanceDashboard');
  assert.ok(perfHtml.includes('Task Completion Rates'));
  assert.ok(perfHtml.includes('Departmental Workload'));
  assert.ok(perfHtml.includes('Average Turnaround Times'));

  const autoHtml = renderToStaticMarkup(
    React.createElement(TaskAssigneeAutocomplete, {
      selectedAssignee: null,
      onSelect: () => {},
    }),
  );
  assertCleanUiMarkup(autoHtml, 'TaskAssigneeAutocomplete');

  const interventionsHtml = renderToStaticMarkup(
    React.createElement(AcademicInterventionWorkspace, {}),
  );
  assertCleanUiMarkup(interventionsHtml, 'AcademicInterventionWorkspace');

  // Verify zero window.prompt calls in modified Task Centre UI modules
  const sharedPagesSource = fs.readFileSync(
    path.join(process.cwd(), 'src/modules/staff/StaffSharedPages.tsx'),
    'utf8',
  );
  assert.equal(sharedPagesSource.includes('window.prompt'), false);
  const workspaceSource = fs.readFileSync(
    path.join(process.cwd(), 'src/modules/interventions/AcademicInterventionWorkspace.tsx'),
    'utf8',
  );
  assert.equal(workspaceSource.includes('window.prompt'), false);
});
