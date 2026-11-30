import type { ExecutiveActor, ExecutiveScope } from './executive.types.ts';

export class ExecutivePolicyError extends Error { statusCode: number; constructor(statusCode: number, message: string) { super(message); this.name = 'ExecutivePolicyError'; this.statusCode = statusCode; } }

export const EXECUTIVE_PERMISSION = {
  OVERVIEW_READ: 'executive.performance.read', REPORT_READ: 'executive.reports.read', REPORT_EXPORT: 'executive.reports.export', AUDIT_READ: 'executive.audit.read',
  DELEGATION_CREATE: 'executive.delegation.create', DELEGATION_REVOKE: 'executive.delegation.revoke', DELEGATION_APPROVE: 'executive.delegation.approve',
  DEPUTY_OVERSIGHT_READ: 'executive.deputy.oversight.read', DEPUTY_TASKS_MANAGE: 'executive.deputy.tasks.manage', DEPUTY_ESCALATIONS_REVIEW: 'executive.deputy.escalations.review',
  PRINCIPAL_APPROVALS_MANAGE: 'principal.approvals.manage',
  ACADEMIC_OVERVIEW_READ: 'academic.dean.overview.read', ACADEMIC_PROGRAMMES_READ: 'academic.programmes.read', ACADEMIC_PROGRAMMES_MANAGE: 'academic.programmes.manage',
  ACADEMIC_CURRICULUM_READ: 'academic.curriculum.read', ACADEMIC_CURRICULUM_REVIEW: 'academic.curriculum.review', ACADEMIC_MODERATION_READ: 'academic.moderation.read',
  ACADEMIC_MODERATION_ASSIGN: 'academic.moderation.assign', ACADEMIC_MODERATION_DECIDE: 'academic.moderation.decide', ACADEMIC_RESULTS_APPROVE: 'academic.results.approve',
} as const;

const ROLE_DELEGATION_MATRIX: Record<string, string[]> = { PRINCIPAL: ['DEPUTY_PRINCIPAL','ACADEMIC_DEAN'], DEPUTY_PRINCIPAL: ['ACADEMIC_DEAN'], ACADEMIC_DEAN: [], HOD: [] };

const FORBIDDEN_DELEGATED_PERMISSIONS = new Set(['users.create','users.update','finance.manage','hr.manage','teaching.evidence.view_restricted','admin.users.manage','admin.audit.read','platform.baseline.configure']);
const MAX_DELEGATION_DAYS = 90;

export function actorHasPermission(actor: ExecutiveActor, permission: string): boolean { return Array.isArray(actor.permissions) && actor.permissions.includes(permission); }
export function requireExecutivePermission(actor: ExecutiveActor, permission: string): void { if (!actorHasPermission(actor, permission)) throw new ExecutivePolicyError(403, `Access denied. Missing permission: ${permission}`); }
export function assertExecutiveRole(actor: ExecutiveActor, allowedRoles: string[]): void { if (!allowedRoles.includes(actor.role)) throw new ExecutivePolicyError(403, 'This operation is not available to your institutional role.'); }
export function assertNotSelfApproval(actorId: string, submittedById: string): void { if (actorId === submittedById) throw new ExecutivePolicyError(403, 'A user cannot approve their own submission.'); }
export function assertAllowedCampus(actor: ExecutiveActor, campusId: string | null): void {
  if (!campusId) { if (actor.role === 'HOD' || actor.role === 'ACADEMIC_DEAN') throw new ExecutivePolicyError(403, 'The record has no campus scope. Access cannot be confirmed.'); return; }
  if (actor.allowedCampuses.length > 0 && !actor.allowedCampuses.includes(campusId)) throw new ExecutivePolicyError(403, 'You do not have access to this campus.');
  if (actor.role === 'HOD' && actor.campusId && actor.campusId !== campusId) throw new ExecutivePolicyError(403, 'HOD access is restricted to the assigned campus.');
}
export function assertAllowedDepartment(actor: ExecutiveActor, departmentId: string | null): void {
  if (actor.role !== 'HOD') return;
  if (!actor.departmentId) throw new ExecutivePolicyError(403, 'Your HOD account has no department assignment.');
  if (!departmentId || actor.departmentId !== departmentId) throw new ExecutivePolicyError(403, 'HOD access is restricted to the assigned department.');
}
export function assertRecordScope(actor: ExecutiveActor, record: { campusId?: string | null; departmentId?: string | null }): void { assertAllowedCampus(actor, record.campusId ?? null); assertAllowedDepartment(actor, record.departmentId ?? null); }
export function canDelegateTo(delegatorRole: string, delegateRole: string): boolean { return ROLE_DELEGATION_MATRIX[delegatorRole]?.includes(delegateRole) ?? false; }
export function assertCanDelegate(actor: ExecutiveActor, delegateRole: string, permissionKeys: string[]): void {
  requireExecutivePermission(actor, EXECUTIVE_PERMISSION.DELEGATION_CREATE);
  const actorRole = actor.role;
  if (!canDelegateTo(actorRole, delegateRole)) throw new ExecutivePolicyError(403, `${actorRole} cannot delegate authority to ${delegateRole}.`);
  if (permissionKeys.length === 0) throw new ExecutivePolicyError(400, 'At least one delegated permission is required.');
  const forbidden = permissionKeys.filter((p) => FORBIDDEN_DELEGATED_PERMISSIONS.has(p));
  if (forbidden.length > 0) throw new ExecutivePolicyError(403, `The requested delegation contains restricted permissions: ${forbidden.join(', ')}`);
  if (permissionKeys.includes(EXECUTIVE_PERMISSION.DELEGATION_CREATE)) throw new ExecutivePolicyError(403, 'Delegation authority cannot be re-delegated.');
}
export function validateDelegationDates(startsAt: string, expiresAt: string): { starts: Date; expires: Date } {
  const starts = new Date(startsAt); const expires = new Date(expiresAt);
  if (!Number.isFinite(starts.getTime())) throw new ExecutivePolicyError(400, 'Delegation start date is invalid.');
  if (!Number.isFinite(expires.getTime())) throw new ExecutivePolicyError(400, 'Delegation expiry date is invalid.');
  if (expires <= starts) throw new ExecutivePolicyError(400, 'Delegation expiry must be later than its start date.');
  const days = (expires.getTime() - starts.getTime()) / (1000 * 60 * 60 * 24);
  if (days > MAX_DELEGATION_DAYS) throw new ExecutivePolicyError(400, `Delegations cannot exceed ${MAX_DELEGATION_DAYS} days.`);
  return { starts, expires };
}
export function validateDelegationScope(actor: ExecutiveActor, scope: ExecutiveScope): void {
  if (!scope || !scope.scopeType) throw new ExecutivePolicyError(400, 'Delegation scope is required.');
  if (!Array.isArray(scope.campusIds)) throw new ExecutivePolicyError(400, 'Campus scope must be an array.');
  if (!Array.isArray(scope.departmentIds)) throw new ExecutivePolicyError(400, 'Department scope must be an array.');
  if (!Array.isArray(scope.programmeIds)) throw new ExecutivePolicyError(400, 'Programme scope must be an array.');
  if (!Array.isArray(scope.workflowKeys)) throw new ExecutivePolicyError(400, 'Workflow scope must be an array.');
  if (actor.allowedCampuses.length > 0 && scope.campusIds.some((c) => !actor.allowedCampuses.includes(c))) throw new ExecutivePolicyError(403, 'A delegation cannot include campuses outside the delegator’s authorized scope.');
  if (actor.role === 'HOD' && scope.departmentIds.some((d) => d !== actor.departmentId)) throw new ExecutivePolicyError(403, 'An HOD cannot delegate authority outside their department.');
}
export function delegationIsActive(status: string, startsAt: string, expiresAt: string, now = new Date()): boolean {
  if (status !== 'ACTIVE') return false;
  const starts = new Date(startsAt); const expires = new Date(expiresAt);
  if (!Number.isFinite(starts.getTime()) || !Number.isFinite(expires.getTime())) return false;
  return starts <= now && now < expires;
}
export function delegationCoversScope(scope: ExecutiveScope, requested: { campusId?: string | null; departmentId?: string | null; programmeId?: string | null; workflowKey?: string | null }): boolean {
  switch (scope.scopeType) {
    case 'INSTITUTION': return true;
    case 'CAMPUS': return Boolean(requested.campusId && scope.campusIds.includes(requested.campusId));
    case 'DEPARTMENT': return Boolean(requested.departmentId && scope.departmentIds.includes(requested.departmentId));
    case 'PROGRAMME': return Boolean(requested.programmeId && scope.programmeIds.includes(requested.programmeId));
    case 'WORKFLOW': return Boolean(requested.workflowKey && scope.workflowKeys.includes(requested.workflowKey));
    default: return false;
  }
}