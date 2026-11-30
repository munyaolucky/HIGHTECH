import test, { after, afterEach, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import express from 'express';
import {
  getDb,
  hydrateDbFromSnapshot,
  saveDb,
} from '../server/data/store.ts';
import {
  taskCentreService,
  type TaskActor,
} from '../server/modules/tasks/taskCentre.service.ts';
import {
  dispatchTaskNotification,
  setTaskEmailTransportForTests,
  taskNotificationService,
} from '../server/modules/tasks/taskNotification.service.ts';
import {
  resolveDepartmentHeadsForTask,
  taskBackgroundJobsService,
} from '../server/modules/tasks/taskBackgroundJobs.service.ts';
import { academicInterventionsService } from '../server/modules/interventions/academicInterventions.service.ts';
import { createCertificationSeed } from '../server/modules/certification/certification.seed.ts';
import { taskCentreRoutes } from '../server/modules/tasks/taskCentre.routes.ts';
import {
  createSessionToken,
  SESSION_COOKIE_NAME,
} from '../server/middleware/auth.ts';

const DB_PATH = path.resolve(process.cwd(), '.data/hitech-portal-db.json');
const originalDbBackup = fs.existsSync(DB_PATH)
  ? fs.readFileSync(DB_PATH, 'utf8')
  : null;

const adminActor: TaskActor = {
  id: 'usr-admin-001',
  fullName: 'Grace Nyambura',
  role: 'ADMIN',
  permissions: [
    'staff.tasks.view',
    'staff.tasks.update',
    'tasks.view.all',
    'tasks.view.department',
    'tasks.assign.cross_department',
    'tasks.assign.cross_campus',
  ],
  departmentId: 'dept-governance',
  campusId: 'cmp-nairobi',
};

const hodComputingActor: TaskActor = {
  id: 'usr-hod-001',
  fullName: 'Dr. Margaret Wambui',
  role: 'HOD',
  permissions: [
    'staff.tasks.view',
    'staff.tasks.update',
    'tasks.view.department',
  ],
  departmentId: 'dept-computing',
  campusId: 'cmp-nairobi',
};

const lecturerActor: TaskActor = {
  id: 'usr-lecturer-kamau',
  fullName: 'Eng. Peter Kamau Njoroge',
  role: 'LECTURER',
  permissions: ['staff.tasks.view', 'staff.tasks.update'],
  departmentId: 'dept-computing',
  campusId: 'cmp-nairobi',
};

const studentActor: TaskActor = {
  id: 'stu-001',
  fullName: 'Brian Kiprop Mutai',
  role: 'STUDENT',
  permissions: [],
  registrationNumber: 'HCA/STU/2026/001',
  departmentId: 'dept-computing',
  campusId: 'cmp-nairobi',
};

beforeEach(() => {
  const db = hydrateDbFromSnapshot({});
  db.certificationState = createCertificationSeed();
  db.tasks = [];
  db.taskNotificationLogs = [];
  db.taskEmailDeliveries = [];
  db.taskJobRuns = [];
  saveDb(db);
  setTaskEmailTransportForTests(null);
  taskBackgroundJobsService.stopTaskBackgroundJobs();
});

afterEach(() => {
  setTaskEmailTransportForTests(null);
  taskBackgroundJobsService.stopTaskBackgroundJobs();
});

after(() => {
  setTaskEmailTransportForTests(null);
  taskBackgroundJobsService.stopTaskBackgroundJobs();
  if (originalDbBackup !== null) {
    fs.writeFileSync(DB_PATH, originalDbBackup, 'utf8');
  } else if (fs.existsSync(DB_PATH)) {
    fs.unlinkSync(DB_PATH);
  }
});

test('1. Automated notification service sends email and in-app reminders for upcoming and overdue tasks with HTML escaping and dedup', () => {
  const sentEmails: Array<{ to: string; subject: string; text: string; html: string }> = [];
  setTaskEmailTransportForTests({
    async send(payload) {
      sentEmails.push({
        to: payload.to,
        subject: payload.subject,
        text: payload.text,
        html: payload.html,
      });
      return { messageId: `mock-msg-${sentEmails.length}` };
    },
  });

  const nowMs = Date.now();
  const upcomingDue = new Date(nowMs + 8 * 60 * 60 * 1000).toISOString();
  const overdueDue = new Date(nowMs - 10 * 60 * 60 * 1000).toISOString();
  const farFutureDue = new Date(nowMs + 96 * 60 * 60 * 1000).toISOString();

  // Configure lecturer preference to 12 hours window
  taskNotificationService.updatePreferences(lecturerActor.id, {
    inAppEnabled: true,
    emailEnabled: true,
    dueReminderHours: 12,
    overdueAlertEnabled: true,
  });

  const upcomingTask = taskCentreService.create(hodComputingActor, {
    title: 'Submit <script>alert(1)</script> ICT Lab Marks',
    description: 'Finalize practical assessment marks before evening cut-off.',
    assignedToId: lecturerActor.id,
    dueAt: upcomingDue,
    priority: 'HIGH',
  });

  const overdueTask = taskCentreService.create(hodComputingActor, {
    title: 'Overdue Attendance Register Audit',
    description: 'Reconcile missed morning lab sessions.',
    assignedToId: lecturerActor.id,
    dueAt: overdueDue,
    priority: 'NORMAL',
  });

  const farTask = taskCentreService.create(hodComputingActor, {
    title: 'Next Week Moderation Check',
    description: 'Outside 12h window.',
    assignedToId: lecturerActor.id,
    dueAt: farFutureDue,
    priority: 'LOW',
  });

  const sweep = taskBackgroundJobsService.runAutomatedReminderJob({
    referenceMs: nowMs,
    trigger: 'MANUAL',
  });

  assert.equal(sweep.status, 'SUCCESS');
  assert.equal(sweep.upcomingCount, 1);
  assert.equal(sweep.overdueCount, 1);
  assert.equal(sweep.dispatchedCount, 2);
  assert.equal(sweep.inAppDispatches, 2);
  assert.equal(sweep.emailDispatches, 2);

  // Verify email transport received both upcoming and overdue reminders (plus 3 assignment emails)
  const reminderEmails = sentEmails.filter(
    (m) =>
      m.subject.includes('Upcoming task due') ||
      m.subject.includes('Overdue task reminder'),
  );
  assert.equal(reminderEmails.length, 2);
  assert.ok(sentEmails.every((m) => m.to === 'pkamau@hitech.ac.ke'));
  const upcomingMail = reminderEmails.find((m) => m.subject.includes('Upcoming task due'));
  assert.ok(upcomingMail);
  assert.equal(upcomingMail.html.includes('<script>'), false);
  assert.ok(upcomingMail.html.includes('&lt;script&gt;'));

  const overdueMail = reminderEmails.find((m) => m.subject.includes('Overdue task reminder'));
  assert.ok(overdueMail);

  // Verify far-future task was NOT notified
  const lecturerNotifs = taskNotificationService.listNotifications(lecturerActor);
  assert.ok(lecturerNotifs.some((n) => n.taskId === upcomingTask.id && n.eventType === 'TASK_DUE_REMINDER'));
  assert.ok(lecturerNotifs.some((n) => n.taskId === overdueTask.id && n.eventType === 'TASK_OVERDUE_REMINDER'));
  assert.equal(
    lecturerNotifs.some(
      (n) => n.taskId === farTask.id && n.eventType === 'TASK_DUE_REMINDER',
    ),
    false,
  );

  // Verify deduplication blocks duplicate reminders on immediate second sweep
  const totalEmailsBeforeSecond = sentEmails.length;
  const secondSweep = taskBackgroundJobsService.runAutomatedReminderJob({
    referenceMs: nowMs + 60_000,
    trigger: 'SCHEDULED',
  });
  assert.equal(secondSweep.dispatchedCount, 0);
  assert.equal(sentEmails.length, totalEmailsBeforeSecond);
});

test('2. Background escalation job identifies overdue CRITICAL tasks and notifies relevant department heads', () => {
  const sentEmails: Array<{ to: string; subject: string }> = [];
  setTaskEmailTransportForTests({
    async send(payload) {
      sentEmails.push({ to: payload.to, subject: payload.subject });
      return { messageId: `esc-msg-${sentEmails.length}` };
    },
  });

  // Add a second active HOD in an unrelated department (dept-finance) to prove scoping
  const db = getDb();
  db.staffAccounts.push({
    ...db.staffAccounts.find((s) => s.id === 'usr-hod-001')!,
    id: 'usr-hod-finance',
    employeeNumber: 'HCA/STAFF/2026/099',
    fullName: 'Dr. Josephat Ngeno',
    email: 'hod.finance@hitech.ac.ke',
    role: 'HOD',
    roleTitle: 'Head of Department (Finance & Accounts)',
    departmentId: 'dept-finance',
    department: 'Finance & Accounts',
  });
  saveDb(db);

  const nowMs = Date.now();
  const pastDue = new Date(nowMs - 4 * 60 * 60 * 1000).toISOString();

  // Task A: Already marked CRITICAL and overdue (even in URGENT or IN_PROGRESS state)
  const criticalTask = taskCentreService.create(adminActor, {
    title: 'Critical Server Backup Verification',
    description: 'Mandatory disaster recovery verification for Computing labs.',
    assignedToId: lecturerActor.id,
    departmentId: 'dept-computing',
    campusId: 'cmp-nairobi',
    dueAt: pastDue,
    priority: 'CRITICAL',
  });

  // Task B: Normal task that passed its deadline -> escalated to URGENT / CRITICAL + HOD notified
  const overdueNormalTask = taskCentreService.create(adminActor, {
    title: 'Missed Computing Practical Audit',
    description: 'Needs immediate follow-up.',
    assignedToId: lecturerActor.id,
    departmentId: 'dept-computing',
    campusId: 'cmp-nairobi',
    dueAt: pastDue,
    priority: 'NORMAL',
  });

  // Verify department head resolver picks Computing HOD, not Finance HOD
  const heads = resolveDepartmentHeadsForTask(getDb(), criticalTask);
  assert.equal(heads.length, 1);
  assert.equal(heads[0].id, 'usr-hod-001');

  const escalationResult = taskBackgroundJobsService.runOverdueEscalationJob({
    referenceMs: nowMs,
    trigger: 'SCHEDULED',
  });

  assert.equal(escalationResult.status, 'SUCCESS');
  assert.equal(escalationResult.escalatedCount, 2);
  assert.equal(escalationResult.criticalOverdueCount, 2);
  assert.equal(escalationResult.hodNotificationsSent, 2);

  const freshCritical = getDb().tasks.find((t) => t.id === criticalTask.id)!;
  const freshNormal = getDb().tasks.find((t) => t.id === overdueNormalTask.id)!;
  assert.equal(freshCritical.status, 'URGENT');
  assert.equal(freshNormal.status, 'URGENT');
  assert.equal(freshNormal.priority, 'CRITICAL');
  assert.ok(freshCritical.history?.some((h) => h.action === 'CRITICAL_HOD_NOTIFIED'));

  // Computing HOD received both CRITICAL escalation notifications (in-app + email)
  const computingHodNotifs = taskNotificationService.listNotifications(hodComputingActor);
  assert.equal(
    computingHodNotifs.filter((n) => n.eventType === 'TASK_CRITICAL_ESCALATED').length,
    2,
  );
  assert.ok(
    sentEmails.some(
      (e) =>
        e.to === 'hod.computing@hitech.ac.ke' &&
        e.subject.includes('Critical overdue task alert'),
    ),
  );

  // Unrelated Finance HOD received ZERO notifications
  const financeHodNotifs = taskNotificationService.listNotifications({
    id: 'usr-hod-finance',
    fullName: 'Dr. Josephat Ngeno',
    role: 'HOD',
    permissions: ['staff.tasks.view', 'staff.tasks.update'],
    departmentId: 'dept-finance',
    campusId: 'cmp-nairobi',
  });
  assert.equal(financeHodNotifs.length, 0);
  assert.equal(
    sentEmails.some((e) => e.to === 'hod.finance@hitech.ac.ke'),
    false,
  );

  // Job run telemetry recorded cleanly
  const status = taskBackgroundJobsService.getBackgroundJobStatus();
  assert.ok(status.recentRuns.length >= 1);
  assert.equal(status.recentRuns[0].jobName, 'CRITICAL_OVERDUE_ESCALATION');
  assert.equal(status.recentRuns[0].criticalOverdueCount, 2);
});

test('3. Background scheduler starts/stops cleanly and HTTP routes enforce auth & ownership for notifications and jobs', async () => {
  const statusBefore = taskBackgroundJobsService.startTaskBackgroundJobs({
    escalationIntervalMs: 60_000,
    reminderIntervalMs: 60_000,
    runInitialDelayMs: 60_000,
  });
  assert.equal(statusBefore.schedulerActive, true);
  taskBackgroundJobsService.stopTaskBackgroundJobs();
  assert.equal(taskBackgroundJobsService.getBackgroundJobStatus().schedulerActive, false);

  const pastDue = new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString();
  taskCentreService.create(adminActor, {
    title: 'Critical Student Audit Task',
    description: 'Overdue critical follow-up.',
    assignedToRegistrationNumber: studentActor.registrationNumber!,
    assignedToRole: 'STUDENT',
    dueAt: pastDue,
    priority: 'CRITICAL',
  });

  const app = express();
  app.use(express.json());
  app.use('/api/task-centre', taskCentreRoutes);

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  const baseUrl = typeof addr === 'object' && addr ? `http://127.0.0.1:${addr.port}` : '';

  const hodCookie = `${SESSION_COOKIE_NAME}=${createSessionToken({
    userId: 'usr-hod-001',
    role: 'HOD',
    iat: Date.now(),
  })}`;
  const lecturerCookie = `${SESSION_COOKIE_NAME}=${createSessionToken({
    userId: 'usr-lecturer-kamau',
    role: 'LECTURER',
    iat: Date.now(),
  })}`;

  try {
    // Non-manager lecturer cannot trigger institution-wide background jobs (403)
    const lecJobRes = await fetch(`${baseUrl}/api/task-centre/jobs/run`, {
      method: 'POST',
      headers: { Cookie: lecturerCookie, 'Content-Type': 'application/json' },
      body: JSON.stringify({ job: 'FULL_SWEEP' }),
    });
    assert.equal(lecJobRes.status, 403);

    const jobRunRes = await fetch(`${baseUrl}/api/task-centre/jobs/run`, {
      method: 'POST',
      headers: { Cookie: hodCookie, 'Content-Type': 'application/json' },
      body: JSON.stringify({ job: 'FULL_SWEEP' }),
    });
    assert.equal(jobRunRes.status, 200);
    const jobRunJson = await jobRunRes.json();
    assert.equal(jobRunJson.data.escalation.criticalOverdueCount, 1);
    assert.ok(jobRunJson.data.escalation.hodNotificationsSent >= 1);

    // HOD checks their notifications & email deliveries
    const notifsRes = await fetch(`${baseUrl}/api/task-centre/notifications`, {
      headers: { Cookie: hodCookie },
    });
    assert.equal(notifsRes.status, 200);
    const notifsJson = await notifsRes.json();
    const hodAlert = notifsJson.data.find(
      (n: { eventType: string }) => n.eventType === 'TASK_CRITICAL_ESCALATED',
    );
    assert.ok(hodAlert);

    // Lecturer cannot mark HOD's notification read (403)
    const crossReadRes = await fetch(
      `${baseUrl}/api/task-centre/notifications/${hodAlert.id}/read`,
      {
        method: 'POST',
        headers: { Cookie: lecturerCookie },
      },
    );
    assert.equal(crossReadRes.status, 403);

    // HOD marks own notification read (200)
    const ownReadRes = await fetch(
      `${baseUrl}/api/task-centre/notifications/${hodAlert.id}/read`,
      {
        method: 'POST',
        headers: { Cookie: hodCookie },
      },
    );
    assert.equal(ownReadRes.status, 200);
    const ownReadJson = await ownReadRes.json();
    assert.ok(ownReadJson.data.readAt);

    // Email deliveries & job status endpoints return audit trail
    const emailRes = await fetch(`${baseUrl}/api/task-centre/email-deliveries`, {
      headers: { Cookie: hodCookie },
    });
    assert.equal(emailRes.status, 200);
    const emailJson = await emailRes.json();
    assert.ok(
      emailJson.data.some(
        (e: { recipientEmail: string; eventType: string }) =>
          e.recipientEmail === 'hod.computing@hitech.ac.ke' &&
          e.eventType === 'TASK_CRITICAL_ESCALATED',
      ),
    );

    const statusRes = await fetch(`${baseUrl}/api/task-centre/jobs/status`, {
      headers: { Cookie: hodCookie },
    });
    assert.equal(statusRes.status, 200);
    const statusJson = await statusRes.json();
    assert.ok(Array.isArray(statusJson.data.recentRuns) && statusJson.data.recentRuns.length >= 2);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test('4. Triggers email alerts for impending deadlines and in-app notifications for every task status change', () => {
  const sentEmails: Array<{ to: string; subject: string; text: string }> = [];
  setTaskEmailTransportForTests({
    async send(payload) {
      sentEmails.push({
        to: payload.to,
        subject: payload.subject,
        text: payload.text,
      });
      return { messageId: `imp-msg-${sentEmails.length}` };
    },
  });

  const nowMs = Date.now();
  const impendingDue = new Date(nowMs + 4 * 60 * 60 * 1000).toISOString();

  const task = taskCentreService.create(hodComputingActor, {
    title: 'Prepare KNEC Practical Lab Checklist',
    description: 'Complete apparatus readiness check before assessment.',
    assignedToId: lecturerActor.id,
    dueAt: impendingDue,
    priority: 'HIGH',
  });

  // Reset sentEmails count after initial creation so we isolate status changes vs impending deadline alerts
  const emailsAfterCreate = sentEmails.length;

  // Lecturer starts task (PENDING -> IN_PROGRESS) -> triggers IN-APP notification for HOD (creator), zero status email
  taskCentreService.changeStatus(lecturerActor, task.id, 'IN_PROGRESS');
  assert.equal(sentEmails.length, emailsAfterCreate);
  let hodNotifs = taskNotificationService.listNotifications(hodComputingActor);
  assert.ok(
    hodNotifs.some(
      (n) =>
        n.taskId === task.id &&
        n.eventType === 'TASK_STATUS_CHANGED' &&
        n.inAppDelivered === true &&
        n.channels.length === 1 &&
        n.channels[0] === 'IN_APP' &&
        n.message.includes('IN PROGRESS'),
    ),
  );

  // Lecturer submits task (IN_PROGRESS -> SUBMITTED) -> triggers IN-APP TASK_SUBMITTED for HOD
  taskCentreService.changeStatus(lecturerActor, task.id, 'SUBMITTED');
  hodNotifs = taskNotificationService.listNotifications(hodComputingActor);
  assert.ok(
    hodNotifs.some(
      (n) =>
        n.taskId === task.id &&
        n.eventType === 'TASK_SUBMITTED' &&
        n.inAppDelivered === true,
    ),
  );

  // HOD moves to UNDER_REVIEW -> triggers IN-APP TASK_STATUS_CHANGED for Lecturer (assignee)
  taskCentreService.changeStatus(hodComputingActor, task.id, 'UNDER_REVIEW');
  let lecNotifs = taskNotificationService.listNotifications(lecturerActor);
  assert.ok(
    lecNotifs.some(
      (n) =>
        n.taskId === task.id &&
        n.eventType === 'TASK_STATUS_CHANGED' &&
        n.inAppDelivered === true &&
        n.message.includes('UNDER REVIEW'),
    ),
  );

  // Admin returns task (UNDER_REVIEW -> REJECTED) -> triggers IN-APP TASK_REJECTED for both Lecturer & HOD
  taskCentreService.changeStatus(
    adminActor,
    task.id,
    'REJECTED',
    'Include workstation serial numbers.',
  );
  lecNotifs = taskNotificationService.listNotifications(lecturerActor);
  hodNotifs = taskNotificationService.listNotifications(hodComputingActor);
  assert.ok(lecNotifs.some((n) => n.taskId === task.id && n.eventType === 'TASK_REJECTED'));
  assert.ok(hodNotifs.some((n) => n.taskId === task.id && n.eventType === 'TASK_REJECTED'));

  // Routine status transitions did not fire routine emails
  assert.equal(sentEmails.length, emailsAfterCreate);

  // Move back to IN_PROGRESS and test impending deadline email alerts
  taskCentreService.changeStatus(lecturerActor, task.id, 'IN_PROGRESS');
  const alertResult = taskNotificationService.sendImpendingDeadlineAlerts({
    referenceMs: nowMs,
    windowHours: 12,
  });
  assert.equal(alertResult.upcomingCount, 1);
  assert.equal(alertResult.overdueCount, 0);
  assert.equal(alertResult.emailDispatches, 1);
  assert.ok(
    sentEmails.some(
      (m) =>
        m.to === 'pkamau@hitech.ac.ke' &&
        m.subject.includes('Upcoming task due: Prepare KNEC Practical Lab Checklist'),
    ),
  );
});

test('5. Blocks notifications to suspended accounts and allows second-submission notifications after rejection via eventKey', () => {
  const sentEmails: Array<{ to: string; subject: string }> = [];
  setTaskEmailTransportForTests({
    async send(payload) {
      sentEmails.push({ to: payload.to, subject: payload.subject });
      return { messageId: `sus-${sentEmails.length}` };
    },
  });

  const task = taskCentreService.create(hodComputingActor, {
    title: 'Re-submittable Lab Assessment Audit',
    description: 'Supports rejection and second submission.',
    assignedToId: lecturerActor.id,
  });

  taskCentreService.changeStatus(lecturerActor, task.id, 'IN_PROGRESS');
  const firstSubmit = taskCentreService.changeStatus(lecturerActor, task.id, 'SUBMITTED');

  // Exact duplicate retry with same eventKey must NOT duplicate notification
  const dbBeforeRetry = getDb();
  const duplicateTry = dispatchTaskNotification(dbBeforeRetry, {
    taskId: task.id,
    task: firstSubmit,
    recipientId: hodComputingActor.id,
    eventType: 'TASK_SUBMITTED',
    eventKey: `TASK_SUBMITTED:${firstSubmit.updatedAt}`,
    title: 'Duplicate retry',
    message: 'Should be ignored.',
    channelsOverride: ['IN_APP'],
  });
  assert.equal(duplicateTry, null);

  taskCentreService.changeStatus(hodComputingActor, task.id, 'UNDER_REVIEW');
  taskCentreService.changeStatus(
    adminActor,
    task.id,
    'REJECTED',
    'Please attach calibration certificate.',
  );

  // Wait 2ms so second submission gets a distinct updatedAt timestamp
  const waitUntil = Date.now() + 2;
  while (Date.now() < waitUntil) {
    // busy wait 2ms
  }

  taskCentreService.changeStatus(lecturerActor, task.id, 'IN_PROGRESS');
  taskCentreService.changeStatus(lecturerActor, task.id, 'SUBMITTED');

  const hodSubmittedNotifs = taskNotificationService
    .listNotifications(hodComputingActor)
    .filter((n) => n.taskId === task.id && n.eventType === 'TASK_SUBMITTED');
  assert.equal(hodSubmittedNotifs.length, 2, 'Second submission after rejection must notify HOD again');

  // Suspend lecturer and verify zero new reminders or status notifications reach them
  const db = getDb();
  const lecRecord = db.staffAccounts.find((s) => s.id === lecturerActor.id)!;
  lecRecord.status = 'SUSPENDED';
  saveDb(db);

  const lecCountBefore = taskNotificationService.listNotifications(lecturerActor).length;
  const emailCountBefore = sentEmails.length;

  const suspendedDispatch = dispatchTaskNotification(getDb(), {
    taskId: task.id,
    task,
    recipientId: lecturerActor.id,
    eventType: 'TASK_DUE_REMINDER',
    title: 'Should be blocked',
    message: 'Suspended account must receive nothing.',
  });
  assert.equal(suspendedDispatch, null);
  assert.equal(taskNotificationService.listNotifications(lecturerActor).length, lecCountBefore);
  assert.equal(sentEmails.length, emailCountBefore);
});

test('6. Auto-routes new referrals to active department HOD and emits student-safe referral notifications without leaking staff notes', () => {
  const referral = academicInterventionsService.createReferral(
    {
      ...lecturerActor,
      registrationNumber: lecturerActor.registrationNumber ?? undefined,
      permissions: [...lecturerActor.permissions, 'interventions.referral.create'],
    },
    {
      studentRegNo: studentActor.registrationNumber!,
      unitCode: 'ICDL-M03',
      reasonCategory: 'ATTENDANCE',
      summary: 'CONFIDENTIAL_STAFF_OBSERVATION_INTERNAL_ONLY missed 3 spreadsheet labs.',
    },
  );

  // Auto-routed to Computing HOD
  assert.equal(referral.assignedHodId, 'usr-hod-001');

  // HOD receives creation notification
  const hodNotifs = taskNotificationService.listNotifications(hodComputingActor);
  assert.ok(
    hodNotifs.some(
      (n) => n.taskId === referral.id && n.title.includes(referral.referralRef),
    ),
  );

  // Student receives minimal status update that NEVER leaks summary
  const studentNotifs = taskNotificationService.listNotifications(studentActor);
  const stuCreated = studentNotifs.find((n) => n.taskId === referral.id);
  assert.ok(stuCreated);
  assert.equal(stuCreated.message.includes('CONFIDENTIAL_STAFF_OBSERVATION_INTERNAL_ONLY'), false);

  // HOD assigns advisor; note must NEVER leak to student notification
  academicInterventionsService.reviewReferral(
    {
      ...hodComputingActor,
      registrationNumber: hodComputingActor.registrationNumber ?? undefined,
      permissions: [...hodComputingActor.permissions, 'interventions.referral.review'],
    },
    referral.id,
    {
      status: 'ASSIGNED',
      assignedAdvisorId: lecturerActor.id,
      decisionNote: 'INTERNAL_STAFF_REVIEW_SECRET_DO_NOT_EXPOSE',
    },
  );

  const studentNotifsAfterAssign = taskNotificationService
    .listNotifications(studentActor)
    .filter((n) => n.taskId === referral.id);
  assert.ok(studentNotifsAfterAssign.length >= 2);
  for (const n of studentNotifsAfterAssign) {
    assert.equal(n.message.includes('INTERNAL_STAFF_REVIEW_SECRET_DO_NOT_EXPOSE'), false);
    assert.equal(n.message.includes('CONFIDENTIAL_STAFF_OBSERVATION_INTERNAL_ONLY'), false);
  }
});


