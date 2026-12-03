import { parseDate, WorkflowError, type WorkflowDefinitionInput, type WorkflowCreateInput, type WorkflowActionInput } from './workflow.types.ts';
import { ALL_STAFF_PERMISSION_LIST } from '../staff/staff.permissions.ts';
const KNOWN_PERMISSIONS = new Set<string>(ALL_STAFF_PERMISSION_LIST);

const CODE_PATTERN = /^[A-Z][A-Z0-9_]{2,79}$/;
const PERMISSION_PATTERN = /^[a-z][a-z0-9_.]{2,119}$/;
const VALID_ASSIGNEES = new Set(['USER', 'ROLE', 'DEPARTMENT', 'MANAGER', 'INITIATOR']);
const VALID_MODES = new Set(['ANY', 'ALL', 'QUORUM']);
const VALID_ACTIONS = new Set(['APPROVE', 'REJECT', 'REQUEST_CHANGES', 'COMPLETE', 'REASSIGN', 'COMMENT', 'CANCEL', 'ESCALATE']);

export function validateDefinition(input: WorkflowDefinitionInput): WorkflowDefinitionInput {
  if (!input || typeof input !== 'object') {
    throw new WorkflowError(400, 'A workflow definition is required.');
  }
  if (typeof input.code !== 'string' || !CODE_PATTERN.test(input.code)) throw new WorkflowError(400, 'Workflow code must be uppercase and use letters, numbers or underscores.');
  if (typeof input.name !== 'string' || !input.name.trim() || input.name.length > 160) throw new WorkflowError(400, 'Workflow name is required and must be at most 160 characters.');
  if (typeof input.category !== 'string' || !input.category.trim() || input.category.length > 80) throw new WorkflowError(400, 'Workflow category is required.');
  if (!Array.isArray(input.stages) || input.stages.length < 1 || input.stages.length > 30) throw new WorkflowError(400, 'A workflow must contain between 1 and 30 stages.');
  const keys = new Set<string>();
  for (const [index, stage] of input.stages.entries()) {
    if (!stage || typeof stage !== 'object' || typeof stage.key !== 'string' || !stage.key || stage.key.length > 80 || keys.has(stage.key)) throw new WorkflowError(400, `Stage ${index + 1} has an invalid or duplicate key.`);
    keys.add(stage.key);
    if (typeof stage.title !== 'string' || !stage.title.trim() || stage.title.length > 160) throw new WorkflowError(400, `Stage ${index + 1} requires a title.`);
    if (!VALID_ASSIGNEES.has(stage.assigneeKind)) throw new WorkflowError(400, `Stage ${index + 1} has an invalid assignee type.`);
    if (['USER', 'ROLE'].includes(stage.assigneeKind) && (typeof stage.assigneeValue !== 'string' || !stage.assigneeValue.trim())) throw new WorkflowError(400, `Stage ${index + 1} requires an assignee value.`);
    if (typeof stage.permission !== 'string' || !PERMISSION_PATTERN.test(stage.permission) || !KNOWN_PERMISSIONS.has(stage.permission)) throw new WorkflowError(400, `Stage ${index + 1} uses an unknown permission identifier: ${String(stage.permission)}. Add the permission to the canonical staff permission catalogue first.`);
    if (!VALID_MODES.has(stage.approvalMode)) throw new WorkflowError(400, `Stage ${index + 1} has an invalid approval mode.`);
    if (stage.approvalMode === 'QUORUM' && (!Number.isInteger(stage.quorum) || !stage.quorum || stage.quorum < 1 || stage.quorum > 50)) throw new WorkflowError(400, `Stage ${index + 1} requires a valid quorum.`);
    if (stage.dueInHours !== undefined && (!Number.isInteger(stage.dueInHours) || stage.dueInHours < 1 || stage.dueInHours > 8760)) throw new WorkflowError(400, `Stage ${index + 1} due time must be between 1 and 8760 hours.`);
  }
  if (input.description !== undefined && (typeof input.description !== 'string' || input.description.length > 5000)) {
    throw new WorkflowError(400, 'Workflow description must be at most 5000 characters.');
  }
  return input;
}

export function validateCreateInput(input: WorkflowCreateInput): WorkflowCreateInput {
  if (!input || typeof input !== 'object') {
    throw new WorkflowError(400, 'A workflow request is required.');
  }
  if (typeof input.definitionCode !== 'string' || !CODE_PATTERN.test(input.definitionCode)) throw new WorkflowError(400, 'A valid workflow definition code is required.');
  if (typeof input.subject !== 'string' || !input.subject.trim() || input.subject.length > 240) throw new WorkflowError(400, 'Subject is required and must be at most 240 characters.');
  if (typeof input.entityType !== 'string' || !input.entityType.trim() || input.entityType.length > 80 || typeof input.entityId !== 'string' || !input.entityId.trim() || input.entityId.length > 160) throw new WorkflowError(400, 'A valid entity type and entity identifier are required.');
  if (input.description !== undefined && (typeof input.description !== 'string' || input.description.length > 5000)) throw new WorkflowError(400, 'Description is too long.');
  if (input.watchers !== undefined && (!Array.isArray(input.watchers) || input.watchers.length > 100 || input.watchers.some((id) => typeof id !== 'string' || !id || id.length > 120))) throw new WorkflowError(400, 'Invalid watcher list.');
  if (input.dueAt !== undefined && input.dueAt !== null && parseDate(input.dueAt) === null) throw new WorkflowError(400, 'Due date is invalid.');
  return input;
}

export function validateActionInput(input: WorkflowActionInput): WorkflowActionInput {
  if (!input || typeof input !== 'object') {
    throw new WorkflowError(400, 'A workflow action is required.');
  }
  if (!VALID_ACTIONS.has(input.action)) throw new WorkflowError(400, 'Invalid workflow action.');
  if (input.comment !== undefined && (typeof input.comment !== 'string' || input.comment.length > 5000)) throw new WorkflowError(400, 'Comment must be at most 5000 characters.');
  if (['REJECT', 'REQUEST_CHANGES'].includes(input.action) && (!input.comment || input.comment.trim().length < 5)) throw new WorkflowError(400, 'A reason of at least five characters is required.');
  if (input.action === 'REASSIGN' && (typeof input.targetUserId !== 'string' || !input.targetUserId.trim())) throw new WorkflowError(400, 'A target user is required for reassignment.');
  if (input.dueAt !== undefined && parseDate(input.dueAt) === null) throw new WorkflowError(400, 'Due date is invalid.');
  return input;
}
