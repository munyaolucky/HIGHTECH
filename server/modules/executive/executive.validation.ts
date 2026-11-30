import { ExecutivePolicyError } from './executive.policy.ts';
import type { ExecutiveFilter } from './executive.types.ts';

const MAX_PAGE_SIZE = 100;
const MAX_TITLE_LENGTH = 180;
const MAX_DESCRIPTION_LENGTH = 4000;
const MAX_COMMENT_LENGTH = 2000;
const MAX_SEARCH_LENGTH = 120;
const VALID_PRIORITIES = new Set(['LOW','NORMAL','HIGH','CRITICAL']);

function requiredString(value: unknown, label: string, maxLength = 255): string {
  if (typeof value !== 'string') throw new ExecutivePolicyError(400, `${label} is required.`);
  const result = value.trim();
  if (!result) throw new ExecutivePolicyError(400, `${label} is required.`);
  if (result.length > maxLength) throw new ExecutivePolicyError(400, `${label} must not exceed ${maxLength} characters.`);
  return result;
}

function optionalString(value: unknown, label: string, maxLength = 255): string | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  return requiredString(value, label, maxLength);
}

function stringArray(value: unknown, label: string, maxItems = 100): string[] {
  if (!Array.isArray(value)) throw new ExecutivePolicyError(400, `${label} must be an array.`);
  if (value.length > maxItems) throw new ExecutivePolicyError(400, `${label} cannot contain more than ${maxItems} items.`);
  return Array.from(new Set(value.map((item) => requiredString(item, label, 128))));
}

export function validateExecutiveFilter(input: Record<string, unknown>): ExecutiveFilter {
  const page = Math.max(1, Number.parseInt(String(input.page ?? '1'), 10) || 1);
  const requestedPageSize = Number.parseInt(String(input.pageSize ?? '20'), 10) || 20;
  const pageSize = Math.min(MAX_PAGE_SIZE, Math.max(1, requestedPageSize));
  const from = optionalString(input.from, 'Start date');
  const to = optionalString(input.to, 'End date');
  if (from && !Number.isFinite(new Date(from).getTime())) throw new ExecutivePolicyError(400, 'Start date is invalid.');
  if (to && !Number.isFinite(new Date(to).getTime())) throw new ExecutivePolicyError(400, 'End date is invalid.');
  if (from && to && new Date(from) > new Date(to)) throw new ExecutivePolicyError(400, 'Start date must not be later than end date.');
  return {
    campusId: optionalString(input.campusId, 'Campus ID'),
    departmentId: optionalString(input.departmentId, 'Department ID'),
    programmeId: optionalString(input.programmeId, 'Programme ID'),
    from, to,
    status: optionalString(input.status, 'Status', 60),
    search: optionalString(input.search, 'Search', MAX_SEARCH_LENGTH),
    page, pageSize,
  };
}

export function validateCreateDelegationInput(actor: any, input: unknown) {
  if (!input || typeof input !== 'object') throw new ExecutivePolicyError(400, 'A valid delegation request is required.');
  const data = input as Record<string, unknown>;
  const delegateId = requiredString(data.delegateId, 'Delegate account');
  const delegateRole = requiredString(data.delegateRole, 'Delegate role').toUpperCase();
  const reason = requiredString(data.reason, 'Delegation reason', MAX_DESCRIPTION_LENGTH);
  const permissionKeys = stringArray(data.permissionKeys, 'Delegated permissions', 30);
  const startsAt = requiredString(data.startsAt, 'Delegation start date');
  const expiresAt = requiredString(data.expiresAt, 'Delegation expiry date');
  const rawScope = data.scope;
  if (!rawScope || typeof rawScope !== 'object') throw new ExecutivePolicyError(400, 'Delegation scope is required.');
  const scopeData = rawScope as Record<string, unknown>;
  const scope = {
    scopeType: requiredString(scopeData.scopeType, 'Scope type') as any,
    campusIds: stringArray(scopeData.campusIds ?? [], 'Campus IDs'),
    departmentIds: stringArray(scopeData.departmentIds ?? [], 'Department IDs'),
    programmeIds: stringArray(scopeData.programmeIds ?? [], 'Programme IDs'),
    workflowKeys: stringArray(scopeData.workflowKeys ?? [], 'Workflow keys'),
  };
  return { delegateId, delegateRole, reason, permissionKeys, scope, startsAt, expiresAt };
}

export function validateExecutiveTaskInput(input: unknown) {
  if (!input || typeof input !== 'object') throw new ExecutivePolicyError(400, 'A task request is required.');
  const data = input as Record<string, unknown>;
  const title = requiredString(data.title, 'Task title', MAX_TITLE_LENGTH);
  const description = requiredString(data.description, 'Task description', MAX_DESCRIPTION_LENGTH);
  const category = requiredString(data.category, 'Task category', 80);
  const priority = String(data.priority ?? 'NORMAL').toUpperCase() as any;
  if (!VALID_PRIORITIES.has(priority)) throw new ExecutivePolicyError(400, 'Task priority is invalid.');
  const assignedToId = requiredString(data.assignedToId, 'Assigned user');
  const campusId = optionalString(data.campusId, 'Campus ID') ?? null;
  const departmentId = optionalString(data.departmentId, 'Department ID') ?? null;
  let dueAt: string | null = null;
  if (data.dueAt) {
    const date = new Date(String(data.dueAt));
    if (!Number.isFinite(date.getTime())) throw new ExecutivePolicyError(400, 'Task due date is invalid.');
    dueAt = date.toISOString();
  }
  return { title, description, category, priority, assignedToId, campusId, departmentId, dueAt };
}

export function validateDecisionInput(input: unknown): { decision: 'APPROVE' | 'REJECT' | 'RETURN'; comment: string } {
  if (!input || typeof input !== 'object') throw new ExecutivePolicyError(400, 'A decision request is required.');
  const data = input as Record<string, unknown>;
  const decision = String(data.decision ?? '').toUpperCase();
  if (!['APPROVE','REJECT','RETURN'].includes(decision)) throw new ExecutivePolicyError(400, 'Decision must be APPROVE, REJECT or RETURN.');
  const comment = requiredString(data.comment, 'Decision comment', MAX_COMMENT_LENGTH);
  return { decision: decision as 'APPROVE' | 'REJECT' | 'RETURN', comment };
}