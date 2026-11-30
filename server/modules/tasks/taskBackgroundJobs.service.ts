import {
  getDb,
  saveDb,
  type PortalDatabase,
  type ServerStaffTask,
  type StaffAccountRecord,
  type StaffTaskStatus,
  type TaskBackgroundJobRunRecord,
} from '../../data/store.ts';
import {
  areTaskDepartmentsEquivalent,
  dispatchTaskNotification,
  ensureTaskNotificationStores,
  taskNotificationService,
} from './taskNotification.service.ts';

const TERMINAL_STATUSES = new Set<StaffTaskStatus>(['COMPLETED', 'CANCELLED']);
const DEFAULT_ESCALATION_INTERVAL_MS = 5 * 60 * 1000;
const DEFAULT_REMINDER_INTERVAL_MS = 15 * 60 * 1000;

let escalationTimer: ReturnType<typeof setInterval> | null = null;
let reminderTimer: ReturnType<typeof setInterval> | null = null;
let warmupTimer: ReturnType<typeof setTimeout> | null = null;
let escalationInFlight = false;
let reminderInFlight = false;
let schedulerStartedAt: string | null = null;

function makeId(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function resolveTaskDepartmentId(
  db: PortalDatabase,
  task: ServerStaffTask,
): string | null {
  if (task.departmentId) return task.departmentId;

  if (task.assignedToRegistrationNumber || task.assignedToRole === 'STUDENT') {
    const regUpper = task.assignedToRegistrationNumber?.trim().toUpperCase();
    const student = db.studentAccounts.find(
      (st) =>
        (regUpper && st.admissionNumber.toUpperCase() === regUpper) ||
        (task.assignedToId && st.id === task.assignedToId),
    );
    if (student) {
      const progQuery = student.programme.trim().toLowerCase();
      const prog =
        db.programmes.find(
          (p) =>
            p.name.toLowerCase() === progQuery ||
            p.code.toLowerCase() === progQuery,
        ) ??
        db.programmes.find(
          (p) =>
            p.name.toLowerCase().includes(progQuery) ||
            progQuery.includes(p.name.toLowerCase()),
        );
      if (prog?.departmentId) return prog.departmentId;
    }
  }

  const staffAssignee = db.staffAccounts.find(
    (s) => s.id === (task.assignedToId || task.staffId),
  );
  if (staffAssignee?.departmentId) return staffAssignee.departmentId;

  const creator = db.staffAccounts.find((s) => s.id === task.createdById);
  return creator?.departmentId || null;
}

export function resolveDepartmentHeadsForTask(
  db: PortalDatabase,
  task: ServerStaffTask,
): StaffAccountRecord[] {
  const deptId = resolveTaskDepartmentId(db, task);
  const activeStaff = db.staffAccounts.filter((s) => s.status === 'ACTIVE');
  const heads = new Map<string, StaffAccountRecord>();

  if (deptId) {
    // 1. Explicit headStaffId registered on the Department record
    const deptRecord = db.departments.find((d) =>
      areTaskDepartmentsEquivalent(d.id, deptId),
    );
    if (deptRecord?.headStaffId) {
      const explicitHead = activeStaff.find((s) => s.id === deptRecord.headStaffId);
      if (explicitHead) {
        heads.set(explicitHead.id, explicitHead);
      }
    }

    // 2. Active HOD role accounts in the matching department
    const deptHods = activeStaff.filter(
      (s) =>
        s.role === 'HOD' &&
        areTaskDepartmentsEquivalent(s.departmentId, deptId),
    );

    const campusScopedHods = task.campusId
      ? deptHods.filter((h) => h.campusId === task.campusId)
      : deptHods;
    const selectedHods = campusScopedHods.length > 0 ? campusScopedHods : deptHods;

    for (const hod of selectedHods) {
      heads.set(hod.id, hod);
    }
  }

  // 3. Institutional oversight fallback only if no department head exists for this department
  if (heads.size === 0) {
    const fallback = activeStaff.find((s) =>
      ['ACADEMIC_DEAN', 'DEPUTY_PRINCIPAL', 'ADMIN'].includes(s.role),
    );
    if (fallback) {
      heads.set(fallback.id, fallback);
    }
  }

  return Array.from(heads.values());
}

function recordJobRun(db: PortalDatabase, run: TaskBackgroundJobRunRecord) {
  const { jobRuns } = ensureTaskNotificationStores(db);
  jobRuns.unshift(run);
  if (jobRuns.length > 100) {
    jobRuns.length = 100;
  }
}

export const taskBackgroundJobsService = {
  /**
   * Background escalation job for overdue tasks:
   * 1. Escalates non-submitted/non-terminal overdue items to URGENT / CRITICAL and notifies assignees.
   * 2. Identifies all 'CRITICAL' tasks that have passed their deadline and notifies relevant department heads
   *    via both email and in-app notifications.
   */
  runOverdueEscalationJob(opts: {
    referenceMs?: number;
    trigger?: 'SCHEDULED' | 'MANUAL';
    recordRunHistory?: boolean;
  } = {}) {
    const startedMs = Date.now();
    const startedAt = new Date(startedMs).toISOString();
    const trigger = opts.trigger ?? 'SCHEDULED';
    const refMs = opts.referenceMs ?? startedMs;

    if (escalationInFlight) {
      return {
        status: 'SKIPPED_LOCKED' as const,
        escalatedCount: 0,
        criticalOverdueCount: 0,
        hodNotificationsSent: 0,
        emailDispatches: 0,
        inAppDispatches: 0,
        taskIds: [] as string[],
        criticalTaskIds: [] as string[],
      };
    }

    escalationInFlight = true;
    try {
      const db = getDb();
      const escalatedTaskIds: string[] = [];
      const criticalTaskIds: string[] = [];
      let hodNotificationsSent = 0;
      let emailDispatches = 0;
      let inAppDispatches = 0;
      let mutated = false;

      for (const task of db.tasks) {
        if (!task.dueAt) continue;
        const dueMs = new Date(task.dueAt).getTime();
        if (Number.isNaN(dueMs) || dueMs >= refMs) continue;
        if (TERMINAL_STATUSES.has(task.status)) continue;

        // 1. Escalate open overdue items not awaiting review/submission
        if (
          task.status !== 'UNDER_REVIEW' &&
          task.status !== 'SUBMITTED' &&
          task.status !== 'URGENT'
        ) {
          const previous = task.status;
          const stamp = new Date(refMs).toISOString();
          task.status = 'URGENT';
          task.priority = 'CRITICAL';
          task.escalatedAt = stamp;
          task.updatedAt = stamp;
          task.history ??= [];
          task.history.unshift({
            id: makeId('th'),
            actorId: 'system-scheduler',
            actorName: 'Task Centre Escalation Job',
            action: 'OVERDUE_ESCALATED',
            fromStatus: previous,
            toStatus: 'URGENT',
            note: 'Background job escalated overdue task to URGENT / CRITICAL.',
            createdAt: stamp,
          });

          const assigneeLog = dispatchTaskNotification(db, {
            taskId: task.id,
            task,
            recipientId: task.assignedToId || task.staffId,
            recipientName: task.assignedToName,
            recipientRegNo: task.assignedToRegistrationNumber,
            eventType: 'TASK_OVERDUE_ESCALATED',
            title: `Overdue task escalated: ${task.title}`,
            message: `"${task.title}" passed its deadline and was escalated to URGENT (CRITICAL priority).`,
            dedupWindowMs: 12 * 60 * 60 * 1000,
            referenceMs: refMs,
          });

          if (assigneeLog) {
            if (assigneeLog.inAppDelivered) inAppDispatches += 1;
            if (assigneeLog.channels.includes('EMAIL') && assigneeLog.recipientEmail) {
              emailDispatches += 1;
            }
          }

          escalatedTaskIds.push(task.id);
          mutated = true;
        }

        // 2. Identify all CRITICAL tasks past deadline and notify relevant department heads
        if (task.priority === 'CRITICAL') {
          criticalTaskIds.push(task.id);
          const deptHeads = resolveDepartmentHeadsForTask(db, task);
          let notifiedForThisTask = 0;

          for (const hod of deptHeads) {
            const deptId = resolveTaskDepartmentId(db, task);
            const deptName =
              db.departments.find((d) =>
                areTaskDepartmentsEquivalent(d.id, deptId),
              )?.name || hod.department;

            const hodLog = dispatchTaskNotification(db, {
              taskId: task.id,
              task,
              recipientId: hod.id,
              recipientName: hod.fullName,
              eventType: 'TASK_CRITICAL_ESCALATED',
              title: `Critical overdue task alert (${deptName}): ${task.title}`,
              message: `CRITICAL task "${task.title}" assigned to ${task.assignedToName || 'staff/student'} passed its deadline (${new Date(task.dueAt).toLocaleDateString()}) and requires department head oversight.`,
              dedupWindowMs: 12 * 60 * 60 * 1000,
              referenceMs: refMs,
              forceEmailAndInApp: true,
            });

            if (hodLog) {
              hodNotificationsSent += 1;
              notifiedForThisTask += 1;
              if (hodLog.inAppDelivered) inAppDispatches += 1;
              if (hodLog.channels.includes('EMAIL') && hodLog.recipientEmail) {
                emailDispatches += 1;
              }
              mutated = true;
            }
          }

          if (notifiedForThisTask > 0) {
            task.history ??= [];
            task.history.unshift({
              id: makeId('th'),
              actorId: 'system-scheduler',
              actorName: 'Task Centre Escalation Job',
              action: 'CRITICAL_HOD_NOTIFIED',
              note: `Notified ${notifiedForThisTask} department head(s) regarding overdue CRITICAL task.`,
              createdAt: new Date(refMs).toISOString(),
            });
          }
        }
      }

      const finishedMs = Date.now();
      if (opts.recordRunHistory !== false || mutated) {
        recordJobRun(db, {
          id: makeId('tjob'),
          jobName: 'CRITICAL_OVERDUE_ESCALATION',
          trigger,
          startedAt,
          finishedAt: new Date(finishedMs).toISOString(),
          durationMs: Math.max(0, finishedMs - startedMs),
          status: 'SUCCESS',
          upcomingRemindersSent: 0,
          overdueRemindersSent: 0,
          emailDispatches,
          inAppDispatches,
          escalatedTaskCount: escalatedTaskIds.length,
          criticalOverdueCount: criticalTaskIds.length,
          hodNotificationsSent,
          errorMessage: null,
        });
        saveDb(db);
      }

      return {
        status: 'SUCCESS' as const,
        escalatedCount: escalatedTaskIds.length,
        criticalOverdueCount: criticalTaskIds.length,
        hodNotificationsSent,
        emailDispatches,
        inAppDispatches,
        taskIds: escalatedTaskIds,
        criticalTaskIds,
      };
    } catch (err) {
      const db = getDb();
      const finishedMs = Date.now();
      recordJobRun(db, {
        id: makeId('tjob'),
        jobName: 'CRITICAL_OVERDUE_ESCALATION',
        trigger,
        startedAt,
        finishedAt: new Date(finishedMs).toISOString(),
        durationMs: Math.max(0, finishedMs - startedMs),
        status: 'FAILED',
        upcomingRemindersSent: 0,
        overdueRemindersSent: 0,
        emailDispatches: 0,
        inAppDispatches: 0,
        escalatedTaskCount: 0,
        criticalOverdueCount: 0,
        hodNotificationsSent: 0,
        errorMessage: err instanceof Error ? err.message : 'Escalation job failed.',
      });
      saveDb(db);
      throw err;
    } finally {
      escalationInFlight = false;
    }
  },

  /**
   * Background reminder job for upcoming & overdue tasks (in-app + email).
   */
  runAutomatedReminderJob(opts: {
    referenceMs?: number;
    windowHours?: number;
    trigger?: 'SCHEDULED' | 'MANUAL';
    recordRunHistory?: boolean;
  } = {}) {
    const startedMs = Date.now();
    const startedAt = new Date(startedMs).toISOString();
    const trigger = opts.trigger ?? 'SCHEDULED';

    if (reminderInFlight) {
      return {
        status: 'SKIPPED_LOCKED' as const,
        dispatchedCount: 0,
        upcomingCount: 0,
        overdueCount: 0,
        emailDispatches: 0,
        inAppDispatches: 0,
        notifications: [],
      };
    }

    reminderInFlight = true;
    try {
      const sweep = taskNotificationService.runAutomatedReminderSweep({
        referenceMs: opts.referenceMs ?? startedMs,
        windowHours: opts.windowHours,
        includeOverdue: true,
      });

      const finishedMs = Date.now();
      if (opts.recordRunHistory !== false || sweep.dispatchedCount > 0) {
        const db = getDb();
        recordJobRun(db, {
          id: makeId('tjob'),
          jobName: 'REMINDER_SWEEP',
          trigger,
          startedAt,
          finishedAt: new Date(finishedMs).toISOString(),
          durationMs: Math.max(0, finishedMs - startedMs),
          status: 'SUCCESS',
          upcomingRemindersSent: sweep.upcomingCount,
          overdueRemindersSent: sweep.overdueCount,
          emailDispatches: sweep.emailDispatches,
          inAppDispatches: sweep.inAppDispatches,
          escalatedTaskCount: 0,
          criticalOverdueCount: 0,
          hodNotificationsSent: 0,
          errorMessage: null,
        });
        saveDb(db);
      }

      return {
        status: 'SUCCESS' as const,
        ...sweep,
      };
    } finally {
      reminderInFlight = false;
    }
  },

  runFullSweep(opts: {
    referenceMs?: number;
    windowHours?: number;
    trigger?: 'SCHEDULED' | 'MANUAL';
  } = {}) {
    const reminders = this.runAutomatedReminderJob(opts);
    const escalation = this.runOverdueEscalationJob(opts);
    return {
      reminders,
      escalation,
    };
  },

  startTaskBackgroundJobs(opts: {
    escalationIntervalMs?: number;
    reminderIntervalMs?: number;
    runInitialDelayMs?: number;
  } = {}) {
    if (escalationTimer || reminderTimer) {
      return this.getBackgroundJobStatus();
    }

    const escalationMs = Math.max(
      10_000,
      Number(
        opts.escalationIntervalMs ??
          process.env.TASK_ESCALATION_INTERVAL_MS ??
          DEFAULT_ESCALATION_INTERVAL_MS,
      ),
    );
    const reminderMs = Math.max(
      10_000,
      Number(
        opts.reminderIntervalMs ??
          process.env.TASK_REMINDER_INTERVAL_MS ??
          DEFAULT_REMINDER_INTERVAL_MS,
      ),
    );
    const initialDelayMs = opts.runInitialDelayMs ?? 5_000;

    schedulerStartedAt = new Date().toISOString();

    warmupTimer = setTimeout(() => {
      try {
        this.runFullSweep({ trigger: 'SCHEDULED' });
      } catch {
        // Never crash server on background warmup
      }
    }, initialDelayMs);
    warmupTimer.unref();

    escalationTimer = setInterval(() => {
      try {
        this.runOverdueEscalationJob({ trigger: 'SCHEDULED' });
      } catch {
        // Ignore transient interval errors
      }
    }, escalationMs);
    escalationTimer.unref();

    reminderTimer = setInterval(() => {
      try {
        this.runAutomatedReminderJob({ trigger: 'SCHEDULED' });
      } catch {
        // Ignore transient interval errors
      }
    }, reminderMs);
    reminderTimer.unref();

    return this.getBackgroundJobStatus();
  },

  stopTaskBackgroundJobs() {
    if (warmupTimer) {
      clearTimeout(warmupTimer);
      warmupTimer = null;
    }
    if (escalationTimer) {
      clearInterval(escalationTimer);
      escalationTimer = null;
    }
    if (reminderTimer) {
      clearInterval(reminderTimer);
      reminderTimer = null;
    }
    schedulerStartedAt = null;
  },

  getBackgroundJobStatus() {
    const db = getDb();
    const { jobRuns, emails } = ensureTaskNotificationStores(db);
    return {
      schedulerActive: Boolean(escalationTimer && reminderTimer),
      schedulerStartedAt,
      escalationInFlight,
      reminderInFlight,
      smtpConfigured: Boolean((process.env.SMTP_HOST || '').trim()),
      recentRuns: jobRuns.slice(0, 20),
      totalEmailDeliveries: emails.length,
    };
  },
};
