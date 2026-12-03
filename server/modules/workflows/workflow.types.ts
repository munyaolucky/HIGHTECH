import { STAFF_PERMISSIONS } from '../staff/staff.permissions.ts';

export type WorkflowStatus = 'DRAFT' | 'ACTIVE' | 'PAUSED' | 'ARCHIVED';
export type WorkflowInstanceStatus = 'PENDING' | 'IN_PROGRESS' | 'APPROVED' | 'REJECTED' | 'CANCELLED' | 'RETURNED' | 'EXPIRED';
export type WorkflowTaskStatus = 'OPEN' | 'IN_PROGRESS' | 'COMPLETED' | 'REJECTED' | 'CANCELLED' | 'OVERDUE';
export type WorkflowActionType = 'APPROVE' | 'REJECT' | 'REQUEST_CHANGES' | 'COMPLETE' | 'REASSIGN' | 'COMMENT' | 'CANCEL' | 'ESCALATE';
export type WorkflowAssigneeKind = 'USER' | 'ROLE' | 'DEPARTMENT' | 'MANAGER' | 'INITIATOR';

export interface WorkflowStageDefinition {
  key: string;
  title: string;
  description?: string;
  assigneeKind: WorkflowAssigneeKind;
  assigneeValue?: string;
  permission: string;
  approvalMode: 'ANY' | 'ALL' | 'QUORUM';
  quorum?: number;
  allowReassign?: boolean;
  allowReturn?: boolean;
  allowReject?: boolean;
  dueInHours?: number;
  escalationRole?: string;
  requireCommentOnReject?: boolean;
  requireCommentOnReturn?: boolean;
  sequential?: boolean;
}

export interface WorkflowDefinitionInput {
  code: string;
  name: string;
  description: string;
  category: string;
  campusId?: string | null;
  departmentId?: string | null;
  version?: number;
  stages: WorkflowStageDefinition[];
  metadata?: Record<string, unknown>;
}

export interface WorkflowCreateInput {
  definitionCode: string;
  subject: string;
  description?: string;
  entityType: string;
  entityId: string;
  campusId?: string | null;
  departmentId?: string | null;
  data?: Record<string, unknown>;
  dueAt?: string | null;
  watchers?: string[];
}

export interface WorkflowActionInput {
  action: WorkflowActionType;
  comment?: string;
  targetUserId?: string;
  dueAt?: string;
  metadata?: Record<string, unknown>;
}

export interface WorkflowActor {
  id: string;
  fullName: string;
  role: string;
  email?: string;
  departmentId?: string | null;
  campusId?: string | null;
  permissions: string[];
}

export interface WorkflowListFilters {
  status?: WorkflowInstanceStatus;
  category?: string;
  assignedToMe?: boolean;
  initiatedByMe?: boolean;
  overdueOnly?: boolean;
  campusId?: string;
  departmentId?: string;
  limit?: number;
  offset?: number;
}

export class WorkflowError extends Error {
  statusCode: number;
  code: string;

  constructor(statusCode: number, message: string, code = 'WORKFLOW_ERROR') {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.name = 'WorkflowError';
  }
}

export const WORKFLOW_PERMISSIONS = {
  DEFINITION_VIEW: STAFF_PERMISSIONS.WORKFLOW_DEFINITIONS_VIEW,
  DEFINITION_MANAGE: STAFF_PERMISSIONS.WORKFLOW_DEFINITIONS_MANAGE,
  INSTANCE_CREATE: STAFF_PERMISSIONS.WORKFLOW_INSTANCES_CREATE,
  INSTANCE_VIEW_ASSIGNED: STAFF_PERMISSIONS.WORKFLOW_INSTANCES_VIEW_ASSIGNED,
  INSTANCE_VIEW_DEPARTMENT: STAFF_PERMISSIONS.WORKFLOW_INSTANCES_VIEW_DEPARTMENT,
  INSTANCE_VIEW_ALL: STAFF_PERMISSIONS.WORKFLOW_INSTANCES_VIEW_ALL,
  INSTANCE_CANCEL: STAFF_PERMISSIONS.WORKFLOW_INSTANCES_CANCEL,
  TASK_VIEW: STAFF_PERMISSIONS.WORKFLOW_TASKS_VIEW,
  TASK_ACT: STAFF_PERMISSIONS.WORKFLOW_TASKS_ACT,
  TASK_ASSIGN: STAFF_PERMISSIONS.WORKFLOW_TASKS_ASSIGN,
  TASK_ESCALATE: STAFF_PERMISSIONS.WORKFLOW_TASKS_ESCALATE,
  DELEGATION_MANAGE: STAFF_PERMISSIONS.WORKFLOW_DELEGATIONS_MANAGE,
  REPORTS_VIEW: STAFF_PERMISSIONS.WORKFLOW_REPORTS_VIEW,
  AUDIT_VIEW: STAFF_PERMISSIONS.WORKFLOW_AUDIT_VIEW,
} as const;

export function hasWorkflowPermission(actor: WorkflowActor, permission: string): boolean {
  return actor.permissions.includes(permission);
}

export function assertWorkflowPermission(actor: WorkflowActor, permission: string): void {
  if (!hasWorkflowPermission(actor, permission)) {
    throw new WorkflowError(403, `Missing permission: ${permission}`, 'FORBIDDEN');
  }
}

export function cleanText(value: unknown, max = 2000): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

export function parseDate(value: unknown): Date | null {
  if (typeof value !== 'string' || !value.trim()) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}
