import {
  Router,
  type NextFunction,
  type Request,
  type Response,
} from 'express';
import { and, eq, isNotNull, isNull } from 'drizzle-orm';
import { db, isPostgresConfigured } from '../../../src/db/index.ts';
import { studentGuardians, studentProfiles } from '../../../src/db/schema.ts';
import { requirePortalAuth } from '../../middleware/auth.ts';
import { STAFF_PERMISSIONS } from '../staff/staff.permissions.ts';
import {
  TaskCentreError,
  isTaskStatus,
  taskCentreService,
  type TaskActor,
  type TaskCreateInput,
} from './taskCentre.service.ts';
import { taskBackgroundJobsService } from './taskBackgroundJobs.service.ts';

export const taskCentreRoutes = Router();

function actorFrom(req: Request): TaskActor {
  if (req.staffUser) {
    return {
      id: req.staffUser.id,
      fullName: req.staffUser.fullName,
      role: req.staffUser.role,
      permissions: req.staffUser.permissions,
      departmentId: req.staffUser.departmentId,
      campusId: req.staffUser.campusId,
    };
  }

  if (req.portalUser) {
    return {
      id: req.portalUser.uid,
      fullName: req.portalUser.fullName,
      role:
        req.portalUser.primaryRole === 'PARENT'
          ? 'PARENT'
          : 'STUDENT',
      permissions: [],
      registrationNumber: req.portalUser.registrationNumber,
      departmentId: req.portalUser.departmentId,
      campusId: req.portalUser.campusId,
    };
  }

  throw new TaskCentreError(401, 'Authentication required.');
}

function taskAuth(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  return requirePortalAuth(req, res, next);
}

function handle(res: Response, error: unknown) {
  if (error instanceof TaskCentreError) {
    res.status(error.statusCode).json({
      success: false,
      error: error.message,
    });
    return;
  }

  res.status(500).json({
    success: false,
    error:
      error instanceof Error
        ? error.message
        : 'Task operation failed.',
  });
}

function bodyObject(value: unknown): Record<string, unknown> {
  if (
    !value ||
    typeof value !== 'object' ||
    Array.isArray(value)
  ) {
    throw new TaskCentreError(
      400,
      'A valid request body is required.',
    );
  }

  return value as Record<string, unknown>;
}

function createInput(value: unknown): TaskCreateInput {
  const body = bodyObject(value);

  const priority = String(
    body.priority || 'NORMAL',
  ).toUpperCase() as TaskCreateInput['priority'];

  const visibility = String(
    body.visibility || 'ASSIGNEE',
  ).toUpperCase() as TaskCreateInput['visibility'];

  return {
    title: String(body.title || ''),
    description: String(body.description || ''),

    assignedToId: body.assignedToId
      ? String(body.assignedToId)
      : undefined,

    assignedToName: body.assignedToName
      ? String(body.assignedToName)
      : undefined,

    assignedToRole: body.assignedToRole
      ? String(body.assignedToRole)
      : undefined,

    assignedToRegistrationNumber:
      body.assignedToRegistrationNumber
        ? String(body.assignedToRegistrationNumber)
        : undefined,

    departmentId: body.departmentId
      ? String(body.departmentId)
      : undefined,

    campusId: body.campusId
      ? String(body.campusId)
      : undefined,

    dueAt: body.dueAt
      ? String(body.dueAt)
      : undefined,

    priority,
    visibility,

    sourceReferralId: body.sourceReferralId
      ? String(body.sourceReferralId)
      : undefined,

    sourceModule: body.sourceModule
      ? String(body.sourceModule)
      : undefined,

    sourceRecordId: body.sourceRecordId
      ? String(body.sourceRecordId)
      : undefined,

    parentTaskId: body.parentTaskId
      ? String(body.parentTaskId)
      : undefined,

    recurrence: body.recurrence
      ? (String(body.recurrence).toUpperCase() as TaskCreateInput['recurrence'])
      : 'NONE',

    watcherIds: Array.isArray(body.watcherIds)
      ? body.watcherIds.map(String)
      : undefined,
  };
}

// All endpoints require an authenticated portal identity.
taskCentreRoutes.use(taskAuth);

// GET /api/task-centre/dashboard
taskCentreRoutes.get('/dashboard', (req, res) => {
  try {
    const data = taskCentreService.dashboard(actorFrom(req));
    res.json({ success: true, data });
  } catch (error) {
    handle(res, error);
  }
});

// GET /api/task-centre/directory
taskCentreRoutes.get('/directory', (req, res) => {
  try {
    const actor = actorFrom(req);
    const kindRaw = String(req.query.kind || 'ALL').toUpperCase();
    const kind =
      kindRaw === 'STAFF' || kindRaw === 'STUDENT' ? kindRaw : 'ALL';
    const data = taskCentreService.lookupDirectory(actor, {
      search: req.query.search ? String(req.query.search) : undefined,
      kind,
    });
    res.json({ success: true, data });
  } catch (error) {
    handle(res, error);
  }
});

// GET /api/task-centre/preferences
taskCentreRoutes.get('/preferences', (req, res) => {
  try {
    const data = taskCentreService.getNotificationPreferences(actorFrom(req));
    res.json({ success: true, data });
  } catch (error) {
    handle(res, error);
  }
});

// PUT /api/task-centre/preferences
taskCentreRoutes.put('/preferences', (req, res) => {
  try {
    const body = bodyObject(req.body);
    const data = taskCentreService.updateNotificationPreferences(actorFrom(req), {
      inAppEnabled: body.inAppEnabled as boolean | undefined,
      emailEnabled: body.emailEnabled as boolean | undefined,
      smsEnabled: body.smsEnabled as boolean | undefined,
      pushEnabled: body.pushEnabled as boolean | undefined,
      dueReminderHours: body.dueReminderHours as number | undefined,
      overdueAlertEnabled: body.overdueAlertEnabled as boolean | undefined,
    });
    res.json({ success: true, data });
  } catch (error) {
    handle(res, error);
  }
});

// GET /api/task-centre/notifications
taskCentreRoutes.get('/notifications', (req, res) => {
  try {
    const data = taskCentreService.listNotifications(actorFrom(req));
    res.json({ success: true, data });
  } catch (error) {
    handle(res, error);
  }
});

// POST /api/task-centre/notifications/:notificationId/read
taskCentreRoutes.post('/notifications/:notificationId/read', (req, res) => {
  try {
    const data = taskCentreService.markNotificationRead(
      actorFrom(req),
      String(req.params.notificationId),
    );
    res.json({ success: true, data });
  } catch (error) {
    handle(res, error);
  }
});

// GET /api/task-centre/email-deliveries
taskCentreRoutes.get('/email-deliveries', (req, res) => {
  try {
    const actor = actorFrom(req);
    const data = taskCentreService.listEmailDeliveries(actor, {
      taskId: req.query.taskId ? String(req.query.taskId) : undefined,
      limit: req.query.limit ? Number(req.query.limit) : undefined,
    });
    res.json({ success: true, data });
  } catch (error) {
    handle(res, error);
  }
});

// POST /api/task-centre/reminders/run
taskCentreRoutes.post('/reminders/run', (req, res) => {
  try {
    const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const data = taskCentreService.dispatchDueReminders(actorFrom(req), {
      windowHours: body.windowHours ? Number(body.windowHours) : undefined,
      includeOverdue:
        body.includeOverdue === undefined ? true : Boolean(body.includeOverdue),
    });
    res.json({ success: true, data });
  } catch (error) {
    handle(res, error);
  }
});

const JOB_MANAGER_ROLES = new Set([
  'ADMIN',
  'PRINCIPAL',
  'DEPUTY_PRINCIPAL',
  'ACADEMIC_DEAN',
  'HOD',
  'REGISTRAR',
  'HR',
  'FINANCE_OFFICER',
  'EXAMINATIONS_OFFICER',
  'STUDENT_AFFAIRS',
  'LIBRARIAN',
  'IT_SUPPORT',
]);

// GET /api/task-centre/jobs/status
taskCentreRoutes.get('/jobs/status', (req, res) => {
  try {
    const actor = actorFrom(req);
    if (
      !JOB_MANAGER_ROLES.has(actor.role) ||
      !actor.permissions.includes(STAFF_PERMISSIONS.TASK_UPDATE)
    ) {
      res.status(403).json({
        success: false,
        error: 'Task automation management permission required.',
      });
      return;
    }
    res.json({
      success: true,
      data: taskBackgroundJobsService.getBackgroundJobStatus(),
    });
  } catch (error) {
    handle(res, error);
  }
});

// POST /api/task-centre/jobs/run
taskCentreRoutes.post('/jobs/run', (req, res) => {
  try {
    const actor = actorFrom(req);
    if (
      !JOB_MANAGER_ROLES.has(actor.role) ||
      !actor.permissions.includes(STAFF_PERMISSIONS.TASK_UPDATE)
    ) {
      res.status(403).json({
        success: false,
        error: 'Task automation execution permission required.',
      });
      return;
    }
    const body =
      req.body && typeof req.body === 'object'
        ? (req.body as Record<string, unknown>)
        : {};
    const job = String(body.job || 'FULL_SWEEP').toUpperCase();
    const windowHours = body.windowHours ? Number(body.windowHours) : undefined;

    if (job === 'REMINDER_SWEEP') {
      const data = taskBackgroundJobsService.runAutomatedReminderJob({
        trigger: 'MANUAL',
        windowHours,
      });
      res.json({ success: true, data });
      return;
    }
    if (job === 'CRITICAL_OVERDUE_ESCALATION') {
      const data = taskBackgroundJobsService.runOverdueEscalationJob({
        trigger: 'MANUAL',
      });
      res.json({ success: true, data });
      return;
    }
    if (job === 'FULL_SWEEP') {
      const data = taskBackgroundJobsService.runFullSweep({
        trigger: 'MANUAL',
        windowHours,
      });
      res.json({ success: true, data });
      return;
    }

    throw new TaskCentreError(400, 'Unsupported background job type.');
  } catch (error) {
    handle(res, error);
  }
});

// GET /api/task-centre/reports/summary
taskCentreRoutes.get('/reports/summary', (req, res) => {
  try {
    const actor = actorFrom(req);
    if (
      actor.role !== 'STUDENT' &&
      actor.role !== 'PARENT' &&
      !actor.permissions.includes(STAFF_PERMISSIONS.TASK_VIEW)
    ) {
      res.status(403).json({ success: false, error: 'Task viewing permission required.' });
      return;
    }
    const data = taskCentreService.getWorkloadReport(actor);
    res.json({ success: true, data });
  } catch (error) {
    handle(res, error);
  }
});

// GET /api/task-centre/reports/export.csv
taskCentreRoutes.get('/reports/export.csv', (req, res) => {
  try {
    const actor = actorFrom(req);
    if (
      actor.role !== 'STUDENT' &&
      actor.role !== 'PARENT' &&
      !actor.permissions.includes(STAFF_PERMISSIONS.TASK_VIEW)
    ) {
      res.status(403).json({ success: false, error: 'Task viewing permission required.' });
      return;
    }
    const exported = taskCentreService.exportTasksCsv(actor, {
      status: req.query.status ? String(req.query.status) : undefined,
      priority: req.query.priority ? String(req.query.priority) : undefined,
      search: req.query.search ? String(req.query.search) : undefined,
    });
    res.setHeader('Content-Type', exported.contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${exported.filename}"`);
    res.send(exported.body);
  } catch (error) {
    handle(res, error);
  }
});

// GET /api/task-centre/parent/:studentRegNo (guardian consent-gated task summary)
taskCentreRoutes.get('/parent/:studentRegNo', async (req, res) => {
  try {
    const actor = actorFrom(req);
    if (actor.role !== 'PARENT') {
      res.status(403).json({ success: false, error: 'Parent/Guardian role required.' });
      return;
    }

    if (req.portalUser?.pgUserId && isPostgresConfigured()) {
      const links = await db
        .select({
          registrationNumber: studentProfiles.registrationNumber,
        })
        .from(studentGuardians)
        .innerJoin(studentProfiles, eq(studentGuardians.studentId, studentProfiles.id))
        .where(
          and(
            eq(studentGuardians.guardianUserId, req.portalUser.pgUserId),
            eq(studentGuardians.portalAccess, true),
            isNotNull(studentGuardians.consentRecordedAt),
            isNull(studentGuardians.revokedAt),
          ),
        );

      actor.guardianStudentRegNos = links
        .map((l) => l.registrationNumber)
        .filter((reg): reg is string => Boolean(reg));
      actor.guardianConsentVerified = actor.guardianStudentRegNos.length > 0;
    }

    const data = taskCentreService.listParentTasks(
      actor,
      decodeURIComponent(req.params.studentRegNo),
    );
    res.json({ success: true, data });
  } catch (error) {
    handle(res, error);
  }
});

// GET /api/task-centre
taskCentreRoutes.get('/', (req, res) => {
  try {
    const actor = actorFrom(req);

    if (
      actor.role !== 'STUDENT' &&
      actor.role !== 'PARENT' &&
      !actor.permissions.includes(STAFF_PERMISSIONS.TASK_VIEW)
    ) {
      res.status(403).json({
        success: false,
        error: 'Task viewing permission required.',
      });
      return;
    }

    if (actor.role === 'PARENT') {
      res.status(403).json({
        success: false,
        error: 'Use the consented guardian task summary endpoint.',
      });
      return;
    }

    const data = taskCentreService.list(actor, {
      status: req.query.status ? String(req.query.status) : undefined,
      priority: req.query.priority ? String(req.query.priority) : undefined,
      search: req.query.search ? String(req.query.search) : undefined,
      assignedToMe: req.query.assignedToMe === 'true',
      createdByMe: req.query.createdByMe === 'true',
      sourceReferralId: req.query.sourceReferralId
        ? String(req.query.sourceReferralId)
        : undefined,
    });

    res.json({ success: true, data });
  } catch (error) {
    handle(res, error);
  }
});

// POST /api/task-centre/escalate-overdue
taskCentreRoutes.post('/escalate-overdue', (req, res) => {
  try {
    const data = taskCentreService.escalateOverdue(actorFrom(req));
    res.json({ success: true, data });
  } catch (error) {
    handle(res, error);
  }
});

// POST /api/task-centre/:taskId/subtasks
taskCentreRoutes.post('/:taskId/subtasks', (req, res) => {
  try {
    const data = taskCentreService.createSubtask(
      actorFrom(req),
      req.params.taskId,
      createInput(req.body),
    );
    res.status(201).json({ success: true, data });
  } catch (error) {
    handle(res, error);
  }
});

// GET /api/task-centre/:taskId
taskCentreRoutes.get('/:taskId', (req, res) => {
  try {
    const data = taskCentreService.get(actorFrom(req), req.params.taskId);
    res.json({ success: true, data });
  } catch (error) {
    handle(res, error);
  }
});

// POST /api/task-centre
taskCentreRoutes.post('/', (req, res) => {
  try {
    const actor = actorFrom(req);

    if (
      actor.role !== 'STUDENT' &&
      !actor.permissions.includes(STAFF_PERMISSIONS.TASK_UPDATE)
    ) {
      res.status(403).json({
        success: false,
        error: 'Task creation permission required.',
      });
      return;
    }

    const data = taskCentreService.create(actor, createInput(req.body));
    res.status(201).json({ success: true, data });
  } catch (error) {
    handle(res, error);
  }
});

// PATCH /api/task-centre/:taskId
taskCentreRoutes.patch('/:taskId', (req, res) => {
  try {
    const actor = actorFrom(req);
    const body = bodyObject(req.body);

    const data = taskCentreService.update(actor, req.params.taskId, {
      title: body.title === undefined ? undefined : String(body.title),
      description:
        body.description === undefined ? undefined : String(body.description),
      dueAt: body.dueAt === undefined ? undefined : String(body.dueAt),
      priority:
        body.priority === undefined
          ? undefined
          : (String(body.priority).toUpperCase() as TaskCreateInput['priority']),
      visibility:
        body.visibility === undefined
          ? undefined
          : (String(body.visibility).toUpperCase() as TaskCreateInput['visibility']),
    });

    res.json({ success: true, data });
  } catch (error) {
    handle(res, error);
  }
});

// POST /api/task-centre/:taskId/status
taskCentreRoutes.post('/:taskId/status', (req, res) => {
  try {
    const body = bodyObject(req.body);

    if (!isTaskStatus(body.status)) {
      throw new TaskCentreError(400, 'Unsupported task status.');
    }

    const data = taskCentreService.changeStatus(
      actorFrom(req),
      req.params.taskId,
      body.status,
      String(body.note || ''),
    );

    res.json({ success: true, data });
  } catch (error) {
    handle(res, error);
  }
});

// POST /api/task-centre/:taskId/comments
taskCentreRoutes.post('/:taskId/comments', (req, res) => {
  try {
    const body = bodyObject(req.body);
    const data = taskCentreService.addComment(
      actorFrom(req),
      req.params.taskId,
      String(body.body || ''),
    );
    res.status(201).json({ success: true, data });
  } catch (error) {
    handle(res, error);
  }
});

// POST /api/task-centre/:taskId/evidence
taskCentreRoutes.post('/:taskId/evidence', (req, res) => {
  try {
    const body = bodyObject(req.body);

    if (!body.documentId) {
      throw new TaskCentreError(400, 'DMS documentId is required.');
    }

    const data = taskCentreService.addEvidence(
      actorFrom(req),
      req.params.taskId,
      String(body.documentId),
    );

    res.status(201).json({ success: true, data });
  } catch (error) {
    handle(res, error);
  }
});

// DELETE /api/task-centre/:taskId
taskCentreRoutes.delete('/:taskId', (req, res) => {
  try {
    const data = taskCentreService.delete(actorFrom(req), req.params.taskId);
    res.json({ success: true, data });
  } catch (error) {
    handle(res, error);
  }
});
