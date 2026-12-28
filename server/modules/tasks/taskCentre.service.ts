import {
  getDb,
  saveDb,
  type PortalDatabase,
  type ServerStaffTask,
  type StaffTaskStatus,
  type TaskNotificationLogRecord,
  type TaskNotificationPreferenceRecord,
} from '../../data/store.ts';
import { ensureInterventionsState } from '../interventions/academicInterventions.service.ts';
import {
  dispatchTaskNotification,
  taskNotificationService,
} from './taskNotification.service.ts';
import {
  resolveDepartmentHeadsForTask,
  taskBackgroundJobsService,
} from './taskBackgroundJobs.service.ts';

export type TaskPriority = 'LOW' | 'NORMAL' | 'HIGH' | 'CRITICAL';
export type TaskVisibility = 'PRIVATE' | 'ASSIGNEE' | 'DEPARTMENT' | 'CAMPUS';

export type TaskActor = {
  id: string;
  fullName: string;
  role: string;
  permissions: string[];
  departmentId?: string | null;
  campusId?: string | null;
  registrationNumber?: string | null;
  guardianStudentRegNos?: string[];
  guardianConsentVerified?: boolean;
};

export type TaskCreateInput = {
  title: string;
  description: string;
  assignedToId?: string;
  assignedToName?: string;
  assignedToRole?: string;
  assignedToRegistrationNumber?: string;
  departmentId?: string;
  campusId?: string;
  dueAt?: string;
  priority?: TaskPriority;
  visibility?: TaskVisibility;
  sourceReferralId?: string;
  sourceModule?: string;
  sourceRecordId?: string;
  parentTaskId?: string;
  recurrence?: 'NONE' | 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'TERMLY';
  watcherIds?: string[];
};

export class TaskCentreError extends Error {
  statusCode: number;

  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
    this.name = 'TaskCentreError';
  }
}

const MANAGER_ROLES = new Set([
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

const TERMINAL = new Set<StaffTaskStatus>(['COMPLETED', 'CANCELLED']);

const STATUS_TRANSITIONS: Record<StaffTaskStatus, StaffTaskStatus[]> = {
  PENDING: ['IN_PROGRESS', 'URGENT', 'CANCELLED'],
  URGENT: ['IN_PROGRESS', 'CANCELLED'],
  IN_PROGRESS: ['SUBMITTED', 'URGENT', 'CANCELLED'],
  SUBMITTED: ['UNDER_REVIEW', 'IN_PROGRESS'],
  UNDER_REVIEW: ['COMPLETED', 'REJECTED'],
  REJECTED: ['IN_PROGRESS', 'CANCELLED'],
  COMPLETED: [],
  CANCELLED: [],
};

const COMPUTING_DEPARTMENT_ALIASES = new Set(['dept-computing', 'cdept-ict']);

export function areDepartmentsEquivalent(
  left?: string | null,
  right?: string | null,
): boolean {
  if (!left || !right) return false;
  if (left === right) return true;
  return COMPUTING_DEPARTMENT_ALIASES.has(left) && COMPUTING_DEPARTMENT_ALIASES.has(right);
}

export function csvFormulaSafeTaskCell(raw: unknown): string {
  const s = String(raw ?? '');
  const trimmedLeading = s.replace(/^[\s\u00A0]+/, '');
  const safe =
    /^[=+\-@\t\r]/.test(trimmedLeading) || /^[=+\-@\t\r]/.test(s)
      ? `'${s}`
      : s;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function canTransitionTask(
  current: StaffTaskStatus,
  next: StaffTaskStatus,
): boolean {
  return (STATUS_TRANSITIONS[current] || []).includes(next);
}

export function calculateNextRecurringDueAt(
  dueAt: string | undefined,
  recurrence: NonNullable<ServerStaffTask['recurrence']>,
  referenceTime = new Date(),
): string | undefined {
  if (recurrence === 'NONE') return undefined;

  const nextDue = dueAt ? new Date(dueAt) : new Date(referenceTime);

  if (Number.isNaN(nextDue.getTime())) {
    throw new TaskCentreError(400, 'Recurring task due date is invalid.');
  }

  if (recurrence === 'DAILY') nextDue.setDate(nextDue.getDate() + 1);
  if (recurrence === 'WEEKLY') nextDue.setDate(nextDue.getDate() + 7);
  if (recurrence === 'MONTHLY') nextDue.setMonth(nextDue.getMonth() + 1);
  if (recurrence === 'TERMLY') nextDue.setMonth(nextDue.getMonth() + 4);

  return nextDue.toISOString();
}

function now() {
  return new Date().toISOString();
}

function id(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function has(actor: TaskActor, permission: string) {
  return actor.permissions.includes(permission);
}

function isManager(actor: TaskActor) {
  return MANAGER_ROLES.has(actor.role);
}

function ensureTaskArrays(task: ServerStaffTask) {
  task.comments ??= [];
  task.history ??= [];
  task.completionEvidence ??= [];
  return task;
}

function recordTaskNotification(
  db: PortalDatabase,
  params: {
    taskId: string;
    task?: ServerStaffTask | null;
    recipientId?: string | null;
    recipientName?: string | null;
    recipientRegNo?: string | null;
    eventType: TaskNotificationLogRecord['eventType'];
    title: string;
    message: string;
    dedupWindowMs?: number;
    forceEmailAndInApp?: boolean;
  },
): TaskNotificationLogRecord | null {
  return dispatchTaskNotification(db, params);
}

function record(
  task: ServerStaffTask,
  actor: TaskActor,
  action: string,
  extra: Partial<NonNullable<ServerStaffTask['history']>[number]> = {},
) {
  ensureTaskArrays(task).history!.unshift({
    id: id('th'),
    actorId: actor.id,
    actorName: actor.fullName,
    action,
    createdAt: now(),
    ...extra,
  });
}

export function canViewTask(task: ServerStaffTask, actor: TaskActor): boolean {
  // Record participants always retain access to their own task.
  if (
    task.createdById === actor.id ||
    task.staffId === actor.id ||
    task.assignedToId === actor.id
  ) {
    return true;
  }

  if (task.visibility === 'PRIVATE') return false;

  if (task.watcherIds?.includes(actor.id)) return true;

  if (
    actor.role === 'STUDENT' &&
    task.assignedToRole === 'STUDENT' &&
    task.assignedToRegistrationNumber &&
    actor.registrationNumber
  ) {
    return (
      task.assignedToRegistrationNumber.toUpperCase() ===
      actor.registrationNumber.toUpperCase()
    );
  }

  if (
    task.departmentId &&
    areDepartmentsEquivalent(task.departmentId, actor.departmentId) &&
    isManager(actor) &&
    has(actor, 'staff.tasks.update')
  ) {
    return true;
  }

  if (
    task.visibility === 'DEPARTMENT' &&
    task.departmentId &&
    areDepartmentsEquivalent(task.departmentId, actor.departmentId)
  ) {
    return (
      has(actor, 'staff.tasks.view') ||
      has(actor, 'tasks.view.department')
    );
  }

  if (
    task.visibility === 'CAMPUS' &&
    task.campusId &&
    task.campusId === actor.campusId
  ) {
    return (
      has(actor, 'staff.tasks.view') ||
      has(actor, 'tasks.view.all')
    );
  }

  return (
    has(actor, 'tasks.view.all') &&
    actor.role !== 'STUDENT' &&
    actor.role !== 'PARENT'
  );
}

export function canManageTask(task: ServerStaffTask, actor: TaskActor): boolean {
  if (task.createdById === actor.id) return true;

  if (task.assignedToId === actor.id || task.staffId === actor.id) {
    return false;
  }

  const institutionWide =
    ['ADMIN', 'PRINCIPAL', 'DEPUTY_PRINCIPAL', 'ACADEMIC_DEAN'].includes(actor.role) ||
    has(actor, 'tasks.view.all');

  return (
    isManager(actor) &&
    has(actor, 'staff.tasks.update') &&
    (institutionWide ||
      !task.departmentId ||
      !actor.departmentId ||
      areDepartmentsEquivalent(task.departmentId, actor.departmentId)) &&
    (institutionWide ||
      !task.campusId ||
      !actor.campusId ||
      task.campusId === actor.campusId)
  );
}

function cleanText(value: unknown, max: number): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

export function validateTaskCreateInput(input: TaskCreateInput): void {
  if (cleanText(input.title, 160).length < 3) {
    throw new TaskCentreError(400, 'Task title must contain at least 3 characters.');
  }

  if (cleanText(input.description, 5000).length < 3) {
    throw new TaskCentreError(400, 'Task description must contain at least 3 characters.');
  }

  if (input.dueAt && Number.isNaN(Date.parse(input.dueAt))) {
    throw new TaskCentreError(400, 'Task due date is invalid.');
  }

  if (
    input.priority &&
    !['LOW', 'NORMAL', 'HIGH', 'CRITICAL'].includes(input.priority)
  ) {
    throw new TaskCentreError(400, 'Invalid task priority.');
  }

  if (
    input.visibility &&
    !['PRIVATE', 'ASSIGNEE', 'DEPARTMENT', 'CAMPUS'].includes(input.visibility)
  ) {
    throw new TaskCentreError(400, 'Invalid task visibility.');
  }
}

export const taskCentreService = {
  list(
    actor: TaskActor,
    filters: {
      status?: string;
      priority?: string;
      search?: string;
      assignedToMe?: boolean;
      createdByMe?: boolean;
      sourceReferralId?: string;
    } = {},
  ) {
    const db = getDb();

    let rows = db.tasks.filter((task) => canViewTask(task, actor));

    if (filters.status && filters.status !== 'ALL') {
      rows = rows.filter((task) => task.status === filters.status);
    }

    if (filters.priority && filters.priority !== 'ALL') {
      rows = rows.filter(
        (task) => (task.priority || 'NORMAL') === filters.priority,
      );
    }

    if (filters.sourceReferralId) {
      rows = rows.filter((task) => task.sourceReferralId === filters.sourceReferralId);
    }

    if (filters.assignedToMe) {
      rows = rows.filter(
        (task) =>
          task.assignedToId === actor.id ||
          task.staffId === actor.id ||
          (actor.role === 'STUDENT' &&
            task.assignedToRole === 'STUDENT' &&
            Boolean(
              actor.registrationNumber &&
                task.assignedToRegistrationNumber?.toUpperCase() ===
                  actor.registrationNumber.toUpperCase(),
            )),
      );
    }

    if (filters.createdByMe) {
      rows = rows.filter((task) => task.createdById === actor.id);
    }

    if (filters.search) {
      const query = filters.search.toLowerCase();

      rows = rows.filter((task) =>
        `${task.title} ${task.description} ${task.assignedToName || ''} ${task.assignedToRegistrationNumber || ''}`
          .toLowerCase()
          .includes(query),
      );
    }

    return rows
      .map((task) => ({ ...ensureTaskArrays(task) }))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  get(actor: TaskActor, taskId: string) {
    const task = getDb().tasks.find((item) => item.id === taskId);

    if (!task || !canViewTask(task, actor)) {
      throw new TaskCentreError(404, 'Task not found in your permitted scope.');
    }

    return { ...ensureTaskArrays(task) };
  },

  create(actor: TaskActor, input: TaskCreateInput) {
    validateTaskCreateInput(input);

    const db = getDb();
    const targetRegUpper = cleanText(input.assignedToRegistrationNumber, 80).toUpperCase();
    const actorRegUpper = (actor.registrationNumber || '').trim().toUpperCase();
    const assigningOther = Boolean(
      (input.assignedToId && input.assignedToId !== actor.id) ||
        (targetRegUpper && targetRegUpper !== actorRegUpper),
    );

    if (
      input.visibility === 'DEPARTMENT' &&
      (!isManager(actor) ||
        !has(actor, 'staff.tasks.update') ||
        !actor.departmentId)
    ) {
      throw new TaskCentreError(
        403,
        'Department-visible tasks require a manager with departmental scope.',
      );
    }

    if (
      input.visibility === 'CAMPUS' &&
      (!isManager(actor) ||
        !has(actor, 'tasks.view.all') ||
        !actor.campusId)
    ) {
      throw new TaskCentreError(
        403,
        'Campus-visible tasks require explicit campus-wide task permission.',
      );
    }

    if (input.watcherIds?.length) {
      if (
        actor.role === 'STUDENT' ||
        actor.role === 'PARENT' ||
        input.watcherIds.length > 20
      ) {
        throw new TaskCentreError(403, 'Invalid task watcher list.');
      }

      for (const watcherId of input.watcherIds) {
        const watcher = db.staffAccounts.find(
          (staff) => staff.id === watcherId && staff.status === 'ACTIVE',
        );

        if (!watcher) {
          throw new TaskCentreError(
            404,
            'A selected task watcher is not an active staff account.',
          );
        }

        if (
          actor.departmentId &&
          !areDepartmentsEquivalent(watcher.departmentId, actor.departmentId)
        ) {
          throw new TaskCentreError(
            403,
            'Task watchers must belong to your department.',
          );
        }

        if (actor.campusId && watcher.campusId !== actor.campusId) {
          throw new TaskCentreError(
            403,
            'Task watchers must belong to your campus.',
          );
        }
      }
    }

    if (
      assigningOther &&
      (!isManager(actor) || !has(actor, 'staff.tasks.update'))
    ) {
      throw new TaskCentreError(
        403,
        'You are not authorised to assign tasks to other users.',
      );
    }

    if (
      actor.role === 'STUDENT' &&
      (assigningOther || input.sourceReferralId)
    ) {
      throw new TaskCentreError(
        403,
        'Students may only create personal tasks.',
      );
    }

    const dueAt = input.dueAt
      ? new Date(input.dueAt).toISOString()
      : undefined;

    let assignedToId = input.assignedToId || actor.id;

    let assignedRole =
      !assigningOther
        ? actor.role
        : String(input.assignedToRole || (targetRegUpper ? 'STUDENT' : ''));

    let resolvedAssigneeName = cleanText(input.assignedToName, 160);
    let resolvedDepartmentId = input.departmentId || actor.departmentId || null;
    let resolvedCampusId = input.campusId || actor.campusId || null;

    if (assigningOther && assignedRole !== 'STUDENT') {
      const staff = db.staffAccounts.find(
        (candidate) =>
          candidate.id === assignedToId &&
          candidate.status === 'ACTIVE',
      );

      if (!staff) {
        throw new TaskCentreError(
          404,
          'The selected staff assignee is not an active staff account.',
        );
      }

      if (
        actor.departmentId &&
        !areDepartmentsEquivalent(staff.departmentId, actor.departmentId) &&
        !has(actor, 'tasks.assign.cross_department')
      ) {
        throw new TaskCentreError(
          403,
          'You cannot assign tasks outside your department.',
        );
      }

      if (
        actor.campusId &&
        staff.campusId !== actor.campusId &&
        !actor.permissions.includes('tasks.assign.cross_campus')
      ) {
        throw new TaskCentreError(
          403,
          'You cannot assign tasks outside your campus.',
        );
      }

      assignedRole = staff.role;
      resolvedAssigneeName = staff.fullName;
      resolvedDepartmentId = staff.departmentId || resolvedDepartmentId;
      resolvedCampusId = staff.campusId || resolvedCampusId;
    }

    if (assigningOther && assignedRole === 'STUDENT') {
      const registrationNumber = targetRegUpper;

      if (!registrationNumber) {
        throw new TaskCentreError(
          400,
          'A student registration number is required for student tasks.',
        );
      }

      const studentAccount = db.studentAccounts.find(
        (item) =>
          item.admissionNumber.toUpperCase() === registrationNumber &&
          item.status === 'ACTIVE',
      );

      if (!studentAccount) {
        throw new TaskCentreError(
          404,
          'Active student registration number was not found.',
        );
      }

      if (input.assignedToId && studentAccount.id !== input.assignedToId) {
        throw new TaskCentreError(
          403,
          'Student account ID and registration number do not identify the same student.',
        );
      }

      assignedToId = studentAccount.id;

      const progQuery = studentAccount.programme.trim().toLowerCase();
      const programme =
        db.programmes.find(
          (item) =>
            item.name.toLowerCase() === progQuery ||
            item.code.toLowerCase() === progQuery,
        ) ??
        db.programmes.find(
          (item) =>
            item.name.toLowerCase().includes(progQuery) ||
            progQuery.includes(item.name.toLowerCase()),
        );

      const institutionWide = [
        'ADMIN',
        'PRINCIPAL',
        'DEPUTY_PRINCIPAL',
        'ACADEMIC_DEAN',
      ].includes(actor.role);

      if (
        actor.campusId &&
        studentAccount.campusId !== actor.campusId &&
        !institutionWide &&
        !has(actor, 'tasks.assign.cross_campus')
      ) {
        throw new TaskCentreError(
          403,
          'You cannot assign a task to a student outside your campus.',
        );
      }

      if (
        actor.departmentId &&
        programme &&
        !areDepartmentsEquivalent(programme.departmentId, actor.departmentId) &&
        !institutionWide &&
        !has(actor, 'tasks.assign.cross_department')
      ) {
        throw new TaskCentreError(
          403,
          'You cannot assign a task to a student outside your department.',
        );
      }

      resolvedAssigneeName = studentAccount.fullName;
      resolvedDepartmentId = programme?.departmentId || resolvedDepartmentId;
      resolvedCampusId = studentAccount.campusId || resolvedCampusId;
    }

    if (input.parentTaskId) {
      const parent = db.tasks.find(
        (candidate) => candidate.id === input.parentTaskId,
      );

      if (!parent || !canViewTask(parent, actor)) {
        throw new TaskCentreError(
          404,
          'Parent task was not found in your scope.',
        );
      }
    }

    if (input.sourceReferralId) {
      ensureInterventionsState(db);
      const referral = db.certificationState.academicReferrals?.find(
        (item) => item.id === input.sourceReferralId,
      );

      if (!referral) {
        throw new TaskCentreError(
          404,
          'Linked academic referral was not found.',
        );
      }

      if (actor.role === 'STUDENT' || actor.role === 'PARENT') {
        throw new TaskCentreError(
          403,
          'Students and parents cannot create referral-linked tasks.',
        );
      }

      const canAccessReferral =
        referral.referredById === actor.id ||
        referral.assignedHodId === actor.id ||
        referral.assignedAdvisorId === actor.id ||
        (areDepartmentsEquivalent(actor.departmentId, referral.departmentId) &&
          (actor.permissions.includes('interventions.referral.review') ||
            ['ADMIN', 'PRINCIPAL', 'ACADEMIC_DEAN'].includes(actor.role)));

      if (!canAccessReferral) {
        throw new TaskCentreError(
          403,
          'You cannot create a task from a referral outside your authorised scope.',
        );
      }
    }

    const createdAt = now();

    const task: ServerStaffTask = {
      id: id('tsk'),
      staffId: assignedToId,
      role: assignedRole as ServerStaffTask['role'],
      title: cleanText(input.title, 160),
      description: cleanText(input.description, 5000),
      dueAt,
      status: 'PENDING',
      createdAt,
      updatedAt: createdAt,

      createdById: actor.id,
      createdByName: actor.fullName,
      createdByRole: actor.role,

      assignedToId,
      assignedToName:
        resolvedAssigneeName ||
        (assignedToId === actor.id ? actor.fullName : 'Assigned user'),
      assignedToRole: assignedRole,
      assignedToRegistrationNumber:
        targetRegUpper || null,

      departmentId: resolvedDepartmentId,
      campusId: resolvedCampusId,

      priority: input.priority || 'NORMAL',
      visibility: input.visibility || 'ASSIGNEE',

      sourceReferralId: input.sourceReferralId || null,
      sourceModule: input.sourceModule || null,
      sourceRecordId: input.sourceRecordId || null,
      parentTaskId: input.parentTaskId || null,

      recurrence: input.recurrence || 'NONE',
      watcherIds: input.watcherIds || [],

      escalatedAt: null,
      startedAt: null,
      completedAt: null,
      submittedAt: null,
      reviewedAt: null,
      reviewComment: null,

      completionEvidence: [],
      comments: [],
      history: [],
    };

    record(task, actor, 'CREATED');

    if (assigningOther) {
      record(task, actor, 'ASSIGNED', {
        note: `Assigned to ${task.assignedToName}.`,
      });
      recordTaskNotification(db, {
        taskId: task.id,
        task,
        recipientId: task.assignedToId,
        recipientName: task.assignedToName,
        recipientRegNo: task.assignedToRegistrationNumber,
        eventType: 'TASK_ASSIGNED',
        title: `New task assigned: ${task.title}`,
        message: `${actor.fullName} assigned you "${task.title}"${task.dueAt ? ` (due ${new Date(task.dueAt).toLocaleDateString()})` : ''}.`,
      });
    }

    db.tasks.unshift(task);

    if (input.sourceReferralId) {
      const referral = db.certificationState.academicReferrals?.find(
        (item) => item.id === input.sourceReferralId,
      );

      if (referral) {
        referral.linkedTaskIds = [
          ...(referral.linkedTaskIds || []),
          task.id,
        ];
        referral.updatedAt = createdAt;
      }
    }

    saveDb(db);
    return task;
  },

  update(
    actor: TaskActor,
    taskId: string,
    input: Partial<TaskCreateInput>,
  ) {
    const db = getDb();
    const task = db.tasks.find((item) => item.id === taskId);

    if (!task || !canViewTask(task, actor)) {
      throw new TaskCentreError(
        404,
        'Task not found in your permitted scope.',
      );
    }

    if (!canManageTask(task, actor)) {
      throw new TaskCentreError(
        403,
        'Only the task creator or an authorised manager can edit task details.',
      );
    }

    if (input.title !== undefined) {
      const title = cleanText(input.title, 160);

      if (title.length < 3) {
        throw new TaskCentreError(
          400,
          'Task title must contain at least 3 characters.',
        );
      }

      task.title = title;
    }

    if (input.description !== undefined) {
      const description = cleanText(input.description, 5000);

      if (description.length < 3) {
        throw new TaskCentreError(
          400,
          'Task description must contain at least 3 characters.',
        );
      }

      task.description = description;
    }

    if (input.dueAt !== undefined) {
      if (input.dueAt && Number.isNaN(Date.parse(input.dueAt))) {
        throw new TaskCentreError(400, 'Task due date is invalid.');
      }

      task.dueAt = input.dueAt
        ? new Date(input.dueAt).toISOString()
        : undefined;
    }

    if (input.priority) task.priority = input.priority;
    if (input.visibility) task.visibility = input.visibility;

    task.updatedAt = now();
    record(task, actor, 'UPDATED');

    saveDb(db);
    return task;
  },

  changeStatus(
    actor: TaskActor,
    taskId: string,
    nextStatus: StaffTaskStatus,
    note = '',
  ) {
    const db = getDb();
    const task = db.tasks.find((item) => item.id === taskId);

    if (!task || !canViewTask(task, actor)) {
      throw new TaskCentreError(
        404,
        'Task not found in your permitted scope.',
      );
    }

    const isAssignee =
      task.assignedToId === actor.id ||
      task.staffId === actor.id ||
      (actor.role === 'STUDENT' &&
        Boolean(
          task.assignedToRegistrationNumber &&
            actor.registrationNumber &&
            task.assignedToRegistrationNumber.toUpperCase() ===
              actor.registrationNumber.toUpperCase(),
        ));

    const isCreator = task.createdById === actor.id;

    const reviewAction =
      nextStatus === 'COMPLETED' || nextStatus === 'REJECTED';

    if (
      reviewAction &&
      task.status === 'UNDER_REVIEW' &&
      (!isManager(actor) || !has(actor, 'staff.tasks.update'))
    ) {
      throw new TaskCentreError(
        403,
        'Only an authorised reviewer can approve or reject submitted work.',
      );
    }

    if (
      reviewAction &&
      task.status === 'UNDER_REVIEW' &&
      task.createdById === actor.id
    ) {
      throw new TaskCentreError(
        403,
        'The task creator cannot independently approve their own task.',
      );
    }

    if (
      !isAssignee &&
      !isCreator &&
      !canManageTask(task, actor)
    ) {
      throw new TaskCentreError(
        403,
        'You cannot change this task status.',
      );
    }

    if (nextStatus === 'UNDER_REVIEW' && !isManager(actor)) {
      throw new TaskCentreError(
        403,
        'Only a supervisor can place a task under review.',
      );
    }

    if (
      nextStatus === 'REJECTED' &&
      cleanText(note, 2000).length < 5
    ) {
      throw new TaskCentreError(
        400,
        'A rejection reason of at least 5 characters is required.',
      );
    }

    if (!canTransitionTask(task.status, nextStatus)) {
      throw new TaskCentreError(
        409,
        `Invalid task transition: ${task.status} to ${nextStatus}.`,
      );
    }

    const previous = task.status;

    task.status = nextStatus;
    task.updatedAt = now();

    if (nextStatus === 'IN_PROGRESS') {
      task.startedAt ||= task.updatedAt;
    }

    if (nextStatus === 'SUBMITTED') {
      task.submittedAt = task.updatedAt;
    }

    if (nextStatus === 'COMPLETED') {
      task.completedAt = task.updatedAt;

      if (task.recurrence && task.recurrence !== 'NONE') {
        const nextDueAt = calculateNextRecurringDueAt(
          task.dueAt,
          task.recurrence,
          new Date(task.updatedAt),
        );

        const nextTask: ServerStaffTask = {
          ...task,
          id: id('tsk'),
          status: 'PENDING',
          dueAt: nextDueAt,
          createdAt: task.updatedAt,
          updatedAt: task.updatedAt,
          startedAt: null,
          completedAt: null,
          submittedAt: null,
          reviewedAt: null,
          reviewComment: null,
          completionEvidence: [],
          comments: [],
          history: [],
          escalatedAt: null,
        };

        record(nextTask, actor, 'RECURRING_INSTANCE_CREATED', {
          note: `Generated from ${task.id}.`,
        });

        db.tasks.unshift(nextTask);
      }
    }

    if (
      nextStatus === 'COMPLETED' ||
      nextStatus === 'REJECTED'
    ) {
      task.reviewedAt = task.updatedAt;
      task.reviewComment = cleanText(note, 2000) || null;
    }

    taskNotificationService.notifyTaskStatusChanged(db, {
      task,
      actor: { id: actor.id, fullName: actor.fullName },
      fromStatus: previous,
      toStatus: nextStatus,
      note: cleanText(note, 2000) || undefined,
    });

    record(task, actor, 'STATUS_CHANGED', {
      fromStatus: previous,
      toStatus: nextStatus,
      note: cleanText(note, 2000) || undefined,
    });

    saveDb(db);
    return task;
  },

  addComment(actor: TaskActor, taskId: string, body: string) {
    const db = getDb();
    const task = db.tasks.find((item) => item.id === taskId);

    if (!task || !canViewTask(task, actor)) {
      throw new TaskCentreError(
        404,
        'Task not found in your permitted scope.',
      );
    }

    const text = cleanText(body, 2000);

    if (text.length < 2) {
      throw new TaskCentreError(
        400,
        'Comment must contain at least 2 characters.',
      );
    }

    const comment = {
      id: id('tcm'),
      authorId: actor.id,
      authorName: actor.fullName,
      body: text,
      createdAt: now(),
    };

    ensureTaskArrays(task).comments!.unshift(comment);

    task.updatedAt = comment.createdAt;

    record(task, actor, 'COMMENT_ADDED');

    saveDb(db);
    return comment;
  },

  addEvidence(
    actor: TaskActor,
    taskId: string,
    documentId: string,
  ) {
    const db = getDb();
    const task = db.tasks.find((item) => item.id === taskId);

    if (!task || !canViewTask(task, actor)) {
      throw new TaskCentreError(
        404,
        'Task not found in your permitted scope.',
      );
    }

    const participant =
      task.assignedToId === actor.id ||
      task.staffId === actor.id ||
      task.createdById === actor.id ||
      (actor.role === 'STUDENT' &&
        Boolean(
          actor.registrationNumber &&
            task.assignedToRegistrationNumber?.toUpperCase() ===
              actor.registrationNumber.toUpperCase(),
        ));

    if (!participant) {
      throw new TaskCentreError(
        403,
        'Only the task assignee or creator may attach evidence.',
      );
    }

    const document = db.documents.find(
      (item) => item.id === documentId,
    );

    if (!document) {
      throw new TaskCentreError(
        404,
        'Document not found in the Document Management System.',
      );
    }

    const ownsDocument =
      document.ownerId === actor.id ||
      document.createdById === actor.id ||
      (actor.registrationNumber &&
        document.relatedStudentOrStaffId?.toUpperCase() ===
          actor.registrationNumber.toUpperCase());

    const canReviewDocuments =
      actor.role !== 'STUDENT' &&
      actor.role !== 'PARENT' &&
      (has(actor, 'documents.review') || has(actor, 'documents.approve'));

    if (!ownsDocument && !canReviewDocuments) {
      throw new TaskCentreError(
        403,
        'You do not have permission to attach this document.',
      );
    }

    ensureTaskArrays(task);

    if (!task.completionEvidence!.includes(documentId)) {
      task.completionEvidence!.push(documentId);
    }

    task.updatedAt = now();

    record(task, actor, 'EVIDENCE_ATTACHED', {
      note: `DMS document ${documentId}`,
    });

    saveDb(db);
    return task;
  },

  delete(actor: TaskActor, taskId: string) {
    const db = getDb();

    const index = db.tasks.findIndex(
      (item) => item.id === taskId,
    );

    if (index < 0) {
      throw new TaskCentreError(404, 'Task not found.');
    }

    const task = db.tasks[index];

    if (
      task.createdById !== actor.id &&
      !(isManager(actor) && has(actor, 'staff.tasks.update'))
    ) {
      throw new TaskCentreError(
        403,
        'Only the creator or an authorised manager can delete this task.',
      );
    }

    if (
      task.status !== 'PENDING' &&
      task.status !== 'CANCELLED'
    ) {
      throw new TaskCentreError(
        409,
        'Only pending or cancelled tasks can be deleted.',
      );
    }

    db.tasks.splice(index, 1);

    saveDb(db);

    return {
      deleted: true,
      id: taskId,
    };
  },

  createSubtask(
    actor: TaskActor,
    parentTaskId: string,
    input: TaskCreateInput,
  ) {
    const parent = this.get(actor, parentTaskId);

    return this.create(actor, {
      ...input,
      parentTaskId: parent.id,
      sourceReferralId:
        input.sourceReferralId ||
        parent.sourceReferralId ||
        undefined,
    });
  },

  escalateOverdue(actor: TaskActor) {
    if (
      !isManager(actor) ||
      !has(actor, 'staff.tasks.update')
    ) {
      throw new TaskCentreError(
        403,
        'Task escalation permission required.',
      );
    }

    const db = getDb();
    const threshold = Date.now();
    const escalated: string[] = [];
    let hodNotificationsSent = 0;

    for (const task of db.tasks) {
      if (
        !canViewTask(task, actor) ||
        !task.dueAt ||
        new Date(task.dueAt).getTime() >= threshold
      ) {
        continue;
      }

      if (TERMINAL.has(task.status)) {
        continue;
      }

      if (
        task.status !== 'UNDER_REVIEW' &&
        task.status !== 'SUBMITTED' &&
        task.status !== 'URGENT'
      ) {
        const previous = task.status;

        task.status = 'URGENT';
        task.priority = 'CRITICAL';
        task.escalatedAt = now();
        task.updatedAt = task.escalatedAt;

        record(task, actor, 'OVERDUE_ESCALATED', {
          fromStatus: previous,
          toStatus: 'URGENT',
          note: 'Deadline passed without completion.',
        });

        recordTaskNotification(db, {
          taskId: task.id,
          task,
          recipientId: task.assignedToId || task.staffId,
          recipientName: task.assignedToName,
          recipientRegNo: task.assignedToRegistrationNumber,
          eventType: 'TASK_OVERDUE_ESCALATED',
          title: `Overdue task escalated: ${task.title}`,
          message: `"${task.title}" passed its due date and was escalated to URGENT / CRITICAL.`,
          dedupWindowMs: 12 * 60 * 60 * 1000,
        });

        escalated.push(task.id);
      }

      if (task.priority === 'CRITICAL') {
        const heads = resolveDepartmentHeadsForTask(db, task);
        for (const hod of heads) {
          const log = recordTaskNotification(db, {
            taskId: task.id,
            task,
            recipientId: hod.id,
            recipientName: hod.fullName,
            eventType: 'TASK_CRITICAL_ESCALATED',
            title: `Critical overdue task alert: ${task.title}`,
            message: `CRITICAL task "${task.title}" passed its deadline and requires department head oversight.`,
            dedupWindowMs: 12 * 60 * 60 * 1000,
            forceEmailAndInApp: true,
          });
          if (log) hodNotificationsSent += 1;
        }
      }
    }

    if (escalated.length || hodNotificationsSent > 0) {
      saveDb(db);
    }

    return {
      escalatedCount: escalated.length,
      hodNotificationsSent,
      taskIds: escalated,
    };
  },

  /**
   * Background scheduled overdue escalation sweep (called by background job service, never inside GET routes).
   */
  escalateOverdueSystemSweep(referenceMs = Date.now()) {
    return taskBackgroundJobsService.runOverdueEscalationJob({
      referenceMs,
      trigger: 'SCHEDULED',
    });
  },

  dashboard(actor: TaskActor) {
    const tasks = this.list(actor);
    const today = new Date();

    const overdue = tasks.filter(
      (task) =>
        task.dueAt &&
        new Date(task.dueAt) < today &&
        !TERMINAL.has(task.status),
    );

    const submittedOnly = tasks.filter((task) => task.status === 'SUBMITTED').length;
    const underReviewOnly = tasks.filter((task) => task.status === 'UNDER_REVIEW').length;
    const pendingCount = tasks.filter(
      (task) => task.status === 'PENDING' || task.status === 'URGENT',
    ).length;
    const inProgressCount = tasks.filter((task) => task.status === 'IN_PROGRESS').length;
    const assignedToMeCount = tasks.filter((task) => task.assignedToId === actor.id).length;
    const createdByMeCount = tasks.filter((task) => task.createdById === actor.id).length;
    const openCount = tasks.filter((task) => !TERMINAL.has(task.status)).length;

    return {
      total: tasks.length,
      totalVisible: tasks.length,
      assignedToMe: assignedToMeCount,
      createdByMe: createdByMeCount,
      open: openCount,
      pending: pendingCount,
      inProgress: inProgressCount,
      submitted: submittedOnly + underReviewOnly,
      underReview: underReviewOnly,
      completed: tasks.filter((task) => task.status === 'COMPLETED').length,
      overdue: overdue.length,
      critical: tasks.filter(
        (task) => task.priority === 'CRITICAL' && !TERMINAL.has(task.status),
      ).length,
    };
  },

  // ---------------- Directory Lookup ----------------

  lookupDirectory(
    actor: TaskActor,
    opts: { search?: string; kind?: 'ALL' | 'STAFF' | 'STUDENT' } = {},
  ) {
    if (actor.role === 'STUDENT' || actor.role === 'PARENT') {
      throw new TaskCentreError(403, 'Directory lookup is restricted to staff accounts.');
    }
    const db = getDb();
    const query = (opts.search || '').trim().toLowerCase();
    const kind = opts.kind || 'ALL';
    const institutionWide =
      ['ADMIN', 'PRINCIPAL', 'DEPUTY_PRINCIPAL', 'ACADEMIC_DEAN'].includes(actor.role) ||
      has(actor, 'tasks.assign.cross_department');
    const crossCampus =
      institutionWide || has(actor, 'tasks.assign.cross_campus');

    const suspendedEmails = new Set<string>();
    for (const reg of db.registrations) {
      if (reg.portalAccessStatus === 'SUSPENDED' && reg.email) {
        suspendedEmails.add(reg.email.toLowerCase());
      }
    }

    const resolveProgramme = (programmeName: string) => {
      const progQuery = programmeName.trim().toLowerCase();
      return (
        db.programmes.find(
          (p) => p.name.toLowerCase() === progQuery || p.code.toLowerCase() === progQuery,
        ) ??
        db.programmes.find(
          (p) =>
            p.name.toLowerCase().includes(progQuery) ||
            progQuery.includes(p.name.toLowerCase()),
        )
      );
    };

    const staffItems =
      kind === 'STUDENT'
        ? []
        : db.staffAccounts
            .filter((s) => s.status === 'ACTIVE')
            .filter((s) => !(s.email && suspendedEmails.has(s.email.toLowerCase())))
            .filter((s) => {
              if (!crossCampus && actor.campusId && s.campusId !== actor.campusId) {
                return false;
              }
              if (
                !institutionWide &&
                actor.departmentId &&
                !areDepartmentsEquivalent(s.departmentId, actor.departmentId)
              ) {
                return false;
              }
              if (!query) return true;
              return `${s.fullName} ${s.employeeNumber} ${s.roleTitle} ${s.department}`
                .toLowerCase()
                .includes(query);
            })
            .slice(0, 20)
            .map((s) => ({
              kind: 'STAFF' as const,
              id: s.id,
              fullName: s.fullName,
              role: s.role,
              roleTitle: s.roleTitle,
              employeeNumber: s.employeeNumber,
              registrationNumber: null as string | null,
              departmentId: s.departmentId,
              departmentName: s.department,
              campusId: s.campusId,
              campusName: s.campus,
            }));

    const studentItems =
      kind === 'STAFF'
        ? []
        : db.studentAccounts
            .filter((st) => st.status === 'ACTIVE')
            .filter((st) => !(st.email && suspendedEmails.has(st.email.toLowerCase())))
            .filter((st) => {
              if (!crossCampus && actor.campusId && st.campusId !== actor.campusId) {
                return false;
              }
              const prog = resolveProgramme(st.programme);
              if (
                !institutionWide &&
                actor.departmentId &&
                prog &&
                !areDepartmentsEquivalent(prog.departmentId, actor.departmentId)
              ) {
                return false;
              }
              if (!query) return true;
              return `${st.fullName} ${st.admissionNumber} ${st.programme}`
                .toLowerCase()
                .includes(query);
            })
            .slice(0, 20)
            .map((st) => {
              const prog = resolveProgramme(st.programme);
              return {
                kind: 'STUDENT' as const,
                id: st.id,
                fullName: st.fullName,
                role: 'STUDENT',
                roleTitle: st.programme,
                employeeNumber: null as string | null,
                registrationNumber: st.admissionNumber,
                departmentId: prog?.departmentId || null,
                departmentName: st.programme,
                campusId: st.campusId,
                campusName: st.campusName,
              };
            });

    return [...staffItems, ...studentItems];
  },

  // ---------------- Notification Preferences & Reminders ----------------

  getNotificationPreferences(actor: TaskActor): TaskNotificationPreferenceRecord {
    return taskNotificationService.getPreferences(actor.id);
  },

  updateNotificationPreferences(
    actor: TaskActor,
    patch: Partial<Omit<TaskNotificationPreferenceRecord, 'actorId' | 'updatedAt'>>,
  ): TaskNotificationPreferenceRecord {
    return taskNotificationService.updatePreferences(actor.id, patch);
  },

  listNotifications(actor: TaskActor): TaskNotificationLogRecord[] {
    return taskNotificationService.listNotifications(actor);
  },

  markNotificationRead(actor: TaskActor, notificationId: string): TaskNotificationLogRecord {
    try {
      return taskNotificationService.markNotificationRead(actor, notificationId);
    } catch (err) {
      const status = (err as { statusCode?: number }).statusCode ?? 400;
      throw new TaskCentreError(
        status,
        err instanceof Error ? err.message : 'Unable to mark notification read.',
      );
    }
  },

  listEmailDeliveries(actor: TaskActor, opts: { taskId?: string; limit?: number } = {}) {
    return taskNotificationService.listEmailDeliveries(actor, opts);
  },

  dispatchDueReminders(
    actor: TaskActor,
    opts: { windowHours?: number; referenceMs?: number; includeOverdue?: boolean } = {},
  ) {
    if (
      !isManager(actor) ||
      !has(actor, 'staff.tasks.update')
    ) {
      throw new TaskCentreError(403, 'Task reminder dispatch permission required.');
    }

    return taskNotificationService.runAutomatedReminderSweep({
      windowHours: opts.windowHours,
      referenceMs: opts.referenceMs,
      includeOverdue: opts.includeOverdue ?? true,
      taskFilter: (task) => canViewTask(task, actor),
    });
  },

  // ---------------- Guardian Consent-Scoped Task Summary ----------------

  listParentTasks(guardianActor: TaskActor, studentRegNo: string) {
    if (guardianActor.role !== 'PARENT') {
      throw new TaskCentreError(403, 'Only authenticated parent/guardian accounts can view this summary.');
    }

    const targetReg = studentRegNo.trim().toUpperCase();
    const linkedList = (guardianActor.guardianStudentRegNos || []).map((r) =>
      r.trim().toUpperCase(),
    );

    if (!linkedList.includes(targetReg) || !guardianActor.guardianConsentVerified) {
      throw new TaskCentreError(
        403,
        'Guardian access requires a verified parent/guardian link and active student/institutional consent.',
      );
    }

    const db = getDb();
    const student = db.studentAccounts.find(
      (s) => s.admissionNumber.toUpperCase() === targetReg,
    );

    const tasks = db.tasks
      .filter(
        (task) =>
          task.visibility !== 'PRIVATE' &&
          task.sourceModule !== 'WELFARE_COUNSELLING' &&
          (task.assignedToRegistrationNumber?.toUpperCase() === targetReg ||
            (student && (task.assignedToId === student.id || task.staffId === student.id))),
      )
      .map((task) => ({
        id: task.id,
        title: task.title,
        status: task.status,
        priority: task.priority || 'NORMAL',
        dueAt: task.dueAt || null,
        sourceModule: task.sourceModule || null,
        updatedAt: task.updatedAt,
      }))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

    return {
      studentRegNo: targetReg,
      studentName: student?.fullName || targetReg,
      openCount: tasks.filter((t) => !TERMINAL.has(t.status)).length,
      completedCount: tasks.filter((t) => t.status === 'COMPLETED').length,
      tasks,
    };
  },

  // ---------------- Workload Reporting & Formula-Safe CSV Export ----------------

  getWorkloadReport(actor: TaskActor) {
    if (actor.role === 'STUDENT' || actor.role === 'PARENT') {
      throw new TaskCentreError(403, 'Task workload reports require staff permissions.');
    }

    const db = getDb();
    const tasks = this.list(actor);
    const nowMs = Date.now();
    const byStatus: Record<string, number> = {};
    const byPriority: Record<string, number> = {};
    const assigneeMap = new Map<
      string,
      { assigneeId: string; assigneeName: string; total: number; open: number; overdue: number; completed: number }
    >();
    const deptMap = new Map<
      string,
      {
        departmentId: string;
        departmentName: string;
        total: number;
        open: number;
        completed: number;
        overdue: number;
        turnaroundHoursSum: number;
        turnaroundCount: number;
      }
    >();
    const priorityStatsMap = new Map<
      'CRITICAL' | 'HIGH' | 'NORMAL' | 'LOW',
      { total: number; completed: number; overdue: number; turnaroundHoursSum: number; turnaroundCount: number }
    >([
      ['CRITICAL', { total: 0, completed: 0, overdue: 0, turnaroundHoursSum: 0, turnaroundCount: 0 }],
      ['HIGH', { total: 0, completed: 0, overdue: 0, turnaroundHoursSum: 0, turnaroundCount: 0 }],
      ['NORMAL', { total: 0, completed: 0, overdue: 0, turnaroundHoursSum: 0, turnaroundCount: 0 }],
      ['LOW', { total: 0, completed: 0, overdue: 0, turnaroundHoursSum: 0, turnaroundCount: 0 }],
    ]);

    const normalizeDeptKey = (rawDept?: string | null): { id: string; name: string } => {
      if (rawDept && COMPUTING_DEPARTMENT_ALIASES.has(rawDept)) {
        const dept = db.departments.find((d) => d.id === 'dept-computing');
        return {
          id: 'dept-computing',
          name: dept?.name || 'School of Computing & Informatics',
        };
      }
      if (rawDept) {
        const dept = db.departments.find((d) => d.id === rawDept);
        return {
          id: rawDept,
          name: dept?.name || rawDept,
        };
      }
      return { id: 'unassigned', name: 'General Institutional Queue' };
    };

    const resolveTaskDept = (task: ServerStaffTask): { id: string; name: string } => {
      if (task.departmentId) return normalizeDeptKey(task.departmentId);
      if (task.assignedToRegistrationNumber || task.assignedToRole === 'STUDENT') {
        const regUpper = task.assignedToRegistrationNumber?.trim().toUpperCase();
        const st = db.studentAccounts.find(
          (item) =>
            (regUpper && item.admissionNumber.toUpperCase() === regUpper) ||
            (task.assignedToId && item.id === task.assignedToId),
        );
        if (st) {
          const pq = st.programme.trim().toLowerCase();
          const prog =
            db.programmes.find((p) => p.name.toLowerCase() === pq || p.code.toLowerCase() === pq) ??
            db.programmes.find(
              (p) => p.name.toLowerCase().includes(pq) || pq.includes(p.name.toLowerCase()),
            );
          if (prog?.departmentId) return normalizeDeptKey(prog.departmentId);
        }
      }
      const staffAssignee = db.staffAccounts.find(
        (s) => s.id === (task.assignedToId || task.staffId),
      );
      if (staffAssignee?.departmentId) return normalizeDeptKey(staffAssignee.departmentId);
      const creator = db.staffAccounts.find((s) => s.id === task.createdById);
      return normalizeDeptKey(creator?.departmentId);
    };

    let completedHoursSum = 0;
    let completedDurationCount = 0;
    let completedCount = 0;
    let openCount = 0;
    let overdueCount = 0;
    let referralLinkedCount = 0;
    let completedWithDue = 0;
    let completedOnTime = 0;

    for (const task of tasks) {
      byStatus[task.status] = (byStatus[task.status] || 0) + 1;
      const pri = (task.priority || 'NORMAL') as 'CRITICAL' | 'HIGH' | 'NORMAL' | 'LOW';
      byPriority[pri] = (byPriority[pri] || 0) + 1;

      if (task.sourceReferralId) referralLinkedCount += 1;

      const isOverdue =
        Boolean(task.dueAt && new Date(task.dueAt).getTime() < nowMs) &&
        !TERMINAL.has(task.status);
      if (isOverdue) overdueCount += 1;
      if (!TERMINAL.has(task.status)) openCount += 1;
      if (task.status === 'COMPLETED') completedCount += 1;

      let taskTurnaroundHrs: number | null = null;
      if (task.status === 'COMPLETED' && task.completedAt && task.createdAt) {
        const hrs =
          (new Date(task.completedAt).getTime() - new Date(task.createdAt).getTime()) /
          (1000 * 60 * 60);
        if (Number.isFinite(hrs) && hrs >= 0) {
          taskTurnaroundHrs = hrs;
          completedHoursSum += hrs;
          completedDurationCount += 1;
        }
        if (task.dueAt) {
          completedWithDue += 1;
          if (new Date(task.completedAt).getTime() <= new Date(task.dueAt).getTime()) {
            completedOnTime += 1;
          }
        }
      }

      const key = task.assignedToId || task.staffId || 'unassigned';
      const bucket = assigneeMap.get(key) || {
        assigneeId: key,
        assigneeName: task.assignedToName || 'Assigned User',
        total: 0,
        open: 0,
        overdue: 0,
        completed: 0,
      };
      bucket.total += 1;
      if (!TERMINAL.has(task.status)) bucket.open += 1;
      if (isOverdue) bucket.overdue += 1;
      if (task.status === 'COMPLETED') bucket.completed += 1;
      assigneeMap.set(key, bucket);

      const deptInfo = resolveTaskDept(task);
      const deptBucket = deptMap.get(deptInfo.id) || {
        departmentId: deptInfo.id,
        departmentName: deptInfo.name,
        total: 0,
        open: 0,
        completed: 0,
        overdue: 0,
        turnaroundHoursSum: 0,
        turnaroundCount: 0,
      };
      deptBucket.total += 1;
      if (!TERMINAL.has(task.status)) deptBucket.open += 1;
      if (task.status === 'COMPLETED') deptBucket.completed += 1;
      if (isOverdue) deptBucket.overdue += 1;
      if (taskTurnaroundHrs !== null) {
        deptBucket.turnaroundHoursSum += taskTurnaroundHrs;
        deptBucket.turnaroundCount += 1;
      }
      deptMap.set(deptInfo.id, deptBucket);

      const priBucket = priorityStatsMap.get(pri);
      if (priBucket) {
        priBucket.total += 1;
        if (task.status === 'COMPLETED') priBucket.completed += 1;
        if (isOverdue) priBucket.overdue += 1;
        if (taskTurnaroundHrs !== null) {
          priBucket.turnaroundHoursSum += taskTurnaroundHrs;
          priBucket.turnaroundCount += 1;
        }
      }
    }

    const statusOrder: StaffTaskStatus[] = [
      'COMPLETED',
      'IN_PROGRESS',
      'SUBMITTED',
      'UNDER_REVIEW',
      'PENDING',
      'URGENT',
      'REJECTED',
      'CANCELLED',
    ];
    const statusLabels: Record<StaffTaskStatus, string> = {
      COMPLETED: 'Completed',
      IN_PROGRESS: 'In Progress',
      SUBMITTED: 'Submitted',
      UNDER_REVIEW: 'Under Review',
      PENDING: 'Pending',
      URGENT: 'Urgent',
      REJECTED: 'Returned',
      CANCELLED: 'Cancelled',
    };

    const byDepartment = Array.from(deptMap.values())
      .map((d) => ({
        departmentId: d.departmentId,
        departmentName: d.departmentName,
        total: d.total,
        open: d.open,
        completed: d.completed,
        overdue: d.overdue,
        completionRatePct:
          d.total > 0 ? Number(((d.completed / d.total) * 100).toFixed(1)) : 0,
        averageTurnaroundHours:
          d.turnaroundCount > 0
            ? Number((d.turnaroundHoursSum / d.turnaroundCount).toFixed(1))
            : 0,
      }))
      .sort((a, b) => b.total - a.total);

    const statusBreakdown = statusOrder
      .map((status) => ({
        status,
        label: statusLabels[status],
        count: byStatus[status] || 0,
      }))
      .filter((item) => item.count > 0);

    const turnaroundByPriority = (
      ['CRITICAL', 'HIGH', 'NORMAL', 'LOW'] as const
    ).map((priority) => {
      const p = priorityStatsMap.get(priority)!;
      return {
        priority,
        total: p.total,
        completed: p.completed,
        overdue: p.overdue,
        averageTurnaroundHours:
          p.turnaroundCount > 0
            ? Number((p.turnaroundHoursSum / p.turnaroundCount).toFixed(1))
            : 0,
      };
    });

    return {
      total: tasks.length,
      openCount,
      completedCount,
      overdueCount,
      referralLinkedCount,
      completionRatePct:
        tasks.length > 0
          ? Number(((completedCount / tasks.length) * 100).toFixed(1))
          : 0,
      onTimeRatePct:
        completedWithDue > 0
          ? Number(((completedOnTime / completedWithDue) * 100).toFixed(1))
          : completedCount > 0
            ? 100
            : 0,
      averageCompletionHours:
        completedDurationCount > 0
          ? Number((completedHoursSum / completedDurationCount).toFixed(1))
          : 0,
      byStatus,
      byPriority,
      statusBreakdown,
      byDepartment,
      turnaroundByPriority,
      byAssignee: Array.from(assigneeMap.values()).sort((a, b) => b.open - a.open),
    };
  },

  exportTasksCsv(
    actor: TaskActor,
    filters: { status?: string; priority?: string; search?: string } = {},
  ) {
    if (actor.role === 'STUDENT' || actor.role === 'PARENT') {
      throw new TaskCentreError(403, 'Task CSV export is restricted to staff accounts.');
    }
    const tasks = this.list(actor, filters);
    const header = [
      'Task ID',
      'Title',
      'Status',
      'Priority',
      'Assigned To',
      'Registration No',
      'Created By',
      'Due Date',
      'Source Referral',
      'Created At',
      'Completed At',
    ]
      .map(csvFormulaSafeTaskCell)
      .join(',');

    const lines = tasks.map((task) =>
      [
        task.id,
        task.title,
        task.status,
        task.priority || 'NORMAL',
        task.assignedToName || '',
        task.assignedToRegistrationNumber || '',
        task.createdByName || '',
        task.dueAt || '',
        task.sourceReferralId || '',
        task.createdAt,
        task.completedAt || '',
      ]
        .map(csvFormulaSafeTaskCell)
        .join(','),
    );

    return {
      contentType: 'text/csv; charset=utf-8',
      filename: `hitech-task-centre-report-${new Date().toISOString().slice(0, 10)}.csv`,
      body: [header, ...lines].join('\n'),
    };
  },
};

export function isTaskStatus(
  value: unknown,
): value is StaffTaskStatus {
  return (
    typeof value === 'string' &&
    [
      'PENDING',
      'IN_PROGRESS',
      'COMPLETED',
      'URGENT',
      'SUBMITTED',
      'UNDER_REVIEW',
      'REJECTED',
      'CANCELLED',
    ].includes(value)
  );
}
