import { WORKFLOW_PERMISSIONS, WorkflowError, type WorkflowActor } from './workflow.types.ts';

export interface WorkflowScope {
  campusId: string | null;
  departmentId: string | null;
  initiatedBy: string;
  assignedUserIds: string[];
  watcherUserIds: string[];
  confidential?: boolean;
}

export function canViewWorkflow(actor: WorkflowActor, scope: WorkflowScope): boolean {
  const canViewAllCampuses = actor.permissions.includes(WORKFLOW_PERMISSIONS.INSTANCE_VIEW_ALL);
  if (!canViewAllCampuses && scope.campusId && scope.campusId !== actor.campusId) {
    return false;
  }
  if (actor.id === scope.initiatedBy) return true;
  if (scope.assignedUserIds.includes(actor.id)) return true;
  if (scope.watcherUserIds.includes(actor.id)) return true;
  if (canViewAllCampuses) return true;
  if (
    actor.permissions.includes(WORKFLOW_PERMISSIONS.INSTANCE_VIEW_DEPARTMENT) &&
    actor.departmentId && actor.departmentId === scope.departmentId &&
    (!actor.campusId || !scope.campusId || actor.campusId === scope.campusId)
  ) return true;
  return false;
}

export function assertCanViewWorkflow(actor: WorkflowActor, scope: WorkflowScope): void {
  if (!canViewWorkflow(actor, scope)) {
    throw new WorkflowError(404, 'Workflow item was not found.', 'NOT_FOUND');
  }
}

export function assertCanActOnTask(actor: WorkflowActor, assignedUserIds: string[], requiredPermission: string): void {
  if (!actor.permissions.includes(WORKFLOW_PERMISSIONS.TASK_ACT)) {
    throw new WorkflowError(403, `Missing permission: ${WORKFLOW_PERMISSIONS.TASK_ACT}`, 'FORBIDDEN');
  }
  if (!actor.permissions.includes(requiredPermission)) {
    throw new WorkflowError(403, `Missing permission: ${requiredPermission}`, 'FORBIDDEN');
  }
  if (!assignedUserIds.includes(actor.id)) {
    throw new WorkflowError(403, 'This task is not assigned to your account.', 'NOT_ASSIGNED');
  }
}

export function assertSameCampus(actor: WorkflowActor, campusId: string | null): void {
  if (actor.permissions.includes(WORKFLOW_PERMISSIONS.INSTANCE_VIEW_ALL)) return;
  if (campusId && campusId !== actor.campusId) {
    throw new WorkflowError(404, 'Workflow item was not found.', 'NOT_FOUND');
  }
}

export function assertNotSelfApproval(actor: WorkflowActor, initiatorId: string, policy: { preventSelfApproval?: boolean }): void {
  if (policy.preventSelfApproval !== false && actor.id === initiatorId) {
    throw new WorkflowError(409, 'The initiator cannot approve their own request.', 'SELF_APPROVAL_BLOCKED');
  }
}
