import crypto from 'node:crypto';
import { and, desc, eq, gte, inArray, isNull, lte, or } from 'drizzle-orm';
import { db } from '../../../src/db/index.ts';
import { users, workflowActions, workflowAuditLogs, workflowDefinitions, workflowDelegations, workflowInstances, workflowTasks } from '../../../src/db/schema.ts';
import { assertCanActOnTask, assertCanViewWorkflow, assertNotSelfApproval, assertSameCampus } from './workflow.policy.ts';
import { assertWorkflowPermission, WORKFLOW_PERMISSIONS, WorkflowError, type WorkflowActor, type WorkflowCreateInput, type WorkflowDefinitionInput, type WorkflowActionInput, type WorkflowListFilters, type WorkflowStageDefinition } from './workflow.types.ts';
import { validateActionInput, validateCreateInput, validateDefinition } from './workflow.validation.ts';
import { BUILT_IN_WORKFLOW_TEMPLATES } from './workflow.catalogue.ts';
import { notifyWorkflow } from './workflow.notifications.ts';

const now = () => new Date();
const publicId = (prefix: string) => `${prefix}-${crypto.randomUUID()}`;
const toDate = (value?: string | null) => value ? new Date(value) : null;
const asStrings = (value: unknown): string[] => Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [];
const stageFrom = (stages: unknown, index: number): WorkflowStageDefinition | null => Array.isArray(stages) ? (stages[index] as WorkflowStageDefinition | undefined) ?? null : null;

async function audit(instanceId: number | null, taskId: number | null, actor: WorkflowActor, eventType: string, detail: string, ip = '', ua = '') {
  await db.insert(workflowAuditLogs).values({ instanceId, taskId, actorId: actor.id, eventType, detail: detail.slice(0, 5000), ipAddress: ip.slice(0, 100), userAgent: ua.slice(0, 500) });
}

async function resolveAssignees(stage: WorkflowStageDefinition, actor: WorkflowActor, campusId: string | null, departmentId: string | null): Promise<string[]> {
  if (stage.assigneeKind === 'INITIATOR') return [actor.id];
  if (stage.assigneeKind === 'USER') return stage.assigneeValue ? [stage.assigneeValue] : [];
  const conditions = [];
  if (stage.assigneeKind === 'MANAGER') {
    conditions.push(eq(users.primaryRole, 'HOD'));
    conditions.push(eq(users.departmentId, departmentId || actor.departmentId || ''));
  }
  if (stage.assigneeKind === 'ROLE' && stage.assigneeValue) conditions.push(eq(users.primaryRole, stage.assigneeValue));
  if (stage.assigneeKind === 'DEPARTMENT') {
    conditions.push(eq(users.departmentId, stage.assigneeValue || departmentId || ''));
  }
  if (campusId) conditions.push(eq(users.campusId, campusId));
  const rows = await db.select({ uid: users.uid }).from(users).where(and(...conditions, eq(users.accountStatus, 'ACTIVE'))).limit(200);
  return rows.map((r) => r.uid);
}

async function createTask(instanceId: number, stage: WorkflowStageDefinition, actor: WorkflowActor, campusId: string | null, departmentId: string | null) {
  const assignedUserIds = await resolveAssignees(stage, actor, campusId, departmentId);
  if (!assignedUserIds.length) throw new WorkflowError(409, `No active assignee found for workflow stage "${stage.title}".`, 'NO_ASSIGNEE');
  const dueAt = stage.dueInHours ? new Date(Date.now() + stage.dueInHours * 3600000) : null;
  const [task] = await db.insert(workflowTasks).values({ publicId: publicId('WT'), instanceId, stageKey: stage.key, stageTitle: stage.title, requiredPermission: stage.permission, assignedUserIds, assignedRole: stage.assigneeKind === 'ROLE' ? stage.assigneeValue ?? null : null, status: 'OPEN', approvalMode: stage.approvalMode, quorum: stage.quorum ?? null, dueAt }).returning();
  return task;
}

export const workflowService = {
  async installBuiltInTemplates(actor: WorkflowActor) {
    assertWorkflowPermission(actor, WORKFLOW_PERMISSIONS.DEFINITION_MANAGE);
    const installed: string[] = [];
    const skipped: string[] = [];
    for (const template of BUILT_IN_WORKFLOW_TEMPLATES) {
      const [existing] = await db.select({ id: workflowDefinitions.id }).from(workflowDefinitions).where(eq(workflowDefinitions.code, template.code)).limit(1);
      if (existing) { skipped.push(template.code); continue; }
      await this.createDefinition(actor, template);
      installed.push(template.code);
    }
    return { installedCount: installed.length, skippedCount: skipped.length, installed, skipped };
  },

  async createDefinition(actor: WorkflowActor, input: WorkflowDefinitionInput) {
    assertWorkflowPermission(actor, WORKFLOW_PERMISSIONS.DEFINITION_MANAGE);
    const valid = validateDefinition(input);
    assertSameCampus(actor, valid.campusId ?? actor.campusId ?? null);
    if (valid.departmentId && valid.departmentId !== actor.departmentId && !actor.permissions.includes(WORKFLOW_PERMISSIONS.INSTANCE_VIEW_ALL)) throw new WorkflowError(404, 'Workflow scope is not available to this account.');
    const existing = await db.select({ id: workflowDefinitions.id }).from(workflowDefinitions).where(eq(workflowDefinitions.code, valid.code)).limit(1);
    if (existing.length) throw new WorkflowError(409, 'A workflow definition with this code already exists.');
    const [row] = await db.insert(workflowDefinitions).values({ code: valid.code, name: valid.name.trim(), description: valid.description ?? '', category: valid.category, status: 'DRAFT', version: valid.version ?? 1, campusId: valid.campusId ?? actor.campusId ?? null, departmentId: valid.departmentId ?? actor.departmentId ?? null, stages: valid.stages, metadata: valid.metadata ?? {}, createdBy: actor.id, updatedBy: actor.id }).returning();
    await audit(null, null, actor, 'DEFINITION_CREATED', `Created workflow definition ${valid.code}.`);
    return row;
  },

  async listDefinitions(actor: WorkflowActor) {
    if (!actor.permissions.includes(WORKFLOW_PERMISSIONS.DEFINITION_VIEW) && !actor.permissions.includes(WORKFLOW_PERMISSIONS.DEFINITION_MANAGE)) throw new WorkflowError(403, 'Missing workflow definition view permission.');
    const canManage = actor.permissions.includes(WORKFLOW_PERMISSIONS.DEFINITION_MANAGE);
    if (canManage) return db.select().from(workflowDefinitions).orderBy(desc(workflowDefinitions.updatedAt)).limit(500);
    return db.select().from(workflowDefinitions).where(and(
      eq(workflowDefinitions.status, 'ACTIVE'),
      or(isNull(workflowDefinitions.campusId), eq(workflowDefinitions.campusId, actor.campusId ?? ''))!,
      or(isNull(workflowDefinitions.departmentId), eq(workflowDefinitions.departmentId, actor.departmentId ?? ''))!,
    )).orderBy(desc(workflowDefinitions.updatedAt)).limit(500);
  },

  async activateDefinition(actor: WorkflowActor, id: number) {
    assertWorkflowPermission(actor, WORKFLOW_PERMISSIONS.DEFINITION_MANAGE);
    const [row] = await db.select().from(workflowDefinitions).where(eq(workflowDefinitions.id, id)).limit(1);
    if (!row) throw new WorkflowError(404, 'Workflow definition not found.');
    const stages = Array.isArray(row.stages) ? row.stages : [];
    if (!stages.length) throw new WorkflowError(409, 'A workflow without stages cannot be activated.');
    const [updated] = await db.update(workflowDefinitions).set({ status: 'ACTIVE', updatedBy: actor.id, updatedAt: now() }).where(eq(workflowDefinitions.id, id)).returning();
    await audit(null, null, actor, 'DEFINITION_ACTIVATED', `Activated workflow definition ${row.code}.`);
    return updated;
  },

  async createInstance(actor: WorkflowActor, input: WorkflowCreateInput, requestMeta?: { ip?: string; userAgent?: string }) {
    assertWorkflowPermission(actor, WORKFLOW_PERMISSIONS.INSTANCE_CREATE);
    const valid = validateCreateInput(input);
    const [definition] = await db.select().from(workflowDefinitions).where(and(eq(workflowDefinitions.code, valid.definitionCode), eq(workflowDefinitions.status, 'ACTIVE'))).limit(1);
    if (!definition) throw new WorkflowError(404, 'Active workflow definition not found.');
    assertSameCampus(actor, definition.campusId ?? null);
    if (definition.departmentId && definition.departmentId !== actor.departmentId && !actor.permissions.includes(WORKFLOW_PERMISSIONS.INSTANCE_VIEW_ALL)) {
      throw new WorkflowError(404, 'Workflow definition not found.');
    }
    const campusId = valid.campusId ?? definition.campusId ?? actor.campusId ?? null;
    const departmentId = valid.departmentId ?? definition.departmentId ?? actor.departmentId ?? null;
    assertSameCampus(actor, campusId);
    if (departmentId && actor.departmentId && departmentId !== actor.departmentId && !actor.permissions.includes(WORKFLOW_PERMISSIONS.INSTANCE_VIEW_ALL)) {
      throw new WorkflowError(404, 'Workflow scope is not available to this account.');
    }
    const firstStage = stageFrom(definition.stages, 0);
    if (!firstStage) throw new WorkflowError(409, 'Workflow has no first stage.');
    let assignedForNotice: string[] = []; let dueForNotice: Date | null = null;
    const result = await db.transaction(async (tx) => {
      const [instance] = await tx.insert(workflowInstances).values({ publicId: publicId('WF'), definitionId: definition.id, definitionVersion: definition.version, subject: valid.subject.trim(), description: valid.description?.trim() ?? '', category: definition.category, entityType: valid.entityType, entityId: valid.entityId, status: 'IN_PROGRESS', currentStageIndex: 0, initiatedBy: actor.id, initiatedByName: actor.fullName, campusId, departmentId, data: valid.data ?? {}, watcherUserIds: valid.watchers ?? [], dueAt: toDate(valid.dueAt) }).returning();
      const assignedUserIds = await resolveAssignees(firstStage, actor, campusId, departmentId);
      if (!assignedUserIds.length) throw new WorkflowError(409, `No active assignee found for stage ${firstStage.title}.`, 'NO_ASSIGNEE');
      const dueAt = firstStage.dueInHours ? new Date(Date.now() + firstStage.dueInHours * 3600000) : null;
      await tx.insert(workflowTasks).values({ publicId: publicId('WT'), instanceId: instance.id, stageKey: firstStage.key, stageTitle: firstStage.title, requiredPermission: firstStage.permission, assignedUserIds, assignedRole: firstStage.assigneeKind === 'ROLE' ? firstStage.assigneeValue ?? null : null, status: 'OPEN', approvalMode: firstStage.approvalMode, quorum: firstStage.quorum ?? null, dueAt });
      assignedForNotice = assignedUserIds; dueForNotice = dueAt;
      await tx.insert(workflowActions).values({ instanceId: instance.id, actorId: actor.id, actorName: actor.fullName, actorRole: actor.role, action: 'CREATE', comment: 'Workflow submitted.', fromStatus: null, toStatus: 'IN_PROGRESS', metadata: {} });
      await tx.insert(workflowAuditLogs).values({ instanceId: instance.id, taskId: null, actorId: actor.id, eventType: 'INSTANCE_CREATED', detail: `Created ${definition.code}: ${valid.subject}`, ipAddress: requestMeta?.ip ?? '', userAgent: requestMeta?.userAgent ?? '' });
      return instance;
    });
    void notifyWorkflow({ type: 'TASK_ASSIGNED', instanceId: result.publicId, subject: result.subject, stageTitle: firstStage.title, assigneeIds: assignedForNotice, initiatorName: actor.fullName, dueAt: dueForNotice });
    return result;
  },

  async listInstances(actor: WorkflowActor, filters: WorkflowListFilters = {}) {
    const limit = Math.min(Math.max(filters.limit ?? 30, 1), 100);
    const offset = Math.max(filters.offset ?? 0, 0);
    const rows = await db.select({ instance: workflowInstances, definition: workflowDefinitions }).from(workflowInstances).innerJoin(workflowDefinitions, eq(workflowInstances.definitionId, workflowDefinitions.id)).orderBy(desc(workflowInstances.createdAt)).limit(500);
    const tasks = await db.select().from(workflowTasks).where(inArray(workflowTasks.instanceId, rows.map((r) => r.instance.id).length ? rows.map((r) => r.instance.id) : [-1]));
    const delegations = await db.select().from(workflowDelegations).where(and(eq(workflowDelegations.delegateUserId, actor.id), isNull(workflowDelegations.revokedAt), lte(workflowDelegations.startsAt, now()), gte(workflowDelegations.endsAt, now())));
    const delegatedFrom = delegations.filter((d) => asStrings(d.permissions).includes(WORKFLOW_PERMISSIONS.TASK_ACT)).map((d) => d.delegatorUserId);
    const visible = rows.filter(({ instance }) => {
      const assigned = tasks.filter((t) => t.instanceId === instance.id).some((t) => asStrings(t.assignedUserIds).some((id) => id === actor.id || delegatedFrom.includes(id)));
      const initiated = instance.initiatedBy === actor.id;
      const watching = asStrings(instance.watcherUserIds).includes(actor.id);
      const allScope = actor.permissions.includes(WORKFLOW_PERMISSIONS.INSTANCE_VIEW_ALL);
      const departmentScope = actor.permissions.includes(WORKFLOW_PERMISSIONS.INSTANCE_VIEW_DEPARTMENT)
        && Boolean(actor.departmentId) && instance.departmentId === actor.departmentId
        && (!actor.campusId || !instance.campusId || actor.campusId === instance.campusId);
      if (!allScope && !departmentScope && !initiated && !assigned && !watching) return false;
      if (!allScope && instance.campusId && instance.campusId !== actor.campusId) return false;
      if (filters.status && instance.status !== filters.status) return false;
      if (filters.category && instance.category !== filters.category) return false;
      if (filters.initiatedByMe && instance.initiatedBy !== actor.id) return false;
      if (filters.assignedToMe && !assigned) return false;
      if (filters.campusId && instance.campusId !== filters.campusId) return false;
      if (filters.departmentId && instance.departmentId !== filters.departmentId) return false;
      if (filters.overdueOnly && !tasks.some((t) => t.instanceId === instance.id && t.dueAt && t.dueAt < now() && ['OPEN', 'IN_PROGRESS'].includes(t.status))) return false;
      return true;
    });
    return visible.slice(offset, offset + limit).map(({ instance, definition }) => ({ ...instance, definition: { code: definition.code, name: definition.name }, tasks: tasks.filter((t) => t.instanceId === instance.id).map((t) => ({ ...t, assignedUserIds: asStrings(t.assignedUserIds), isDelegated: !asStrings(t.assignedUserIds).includes(actor.id) && asStrings(t.assignedUserIds).some((id) => delegatedFrom.includes(id)) })) }));
  },

  async getInstance(actor: WorkflowActor, publicIdValue: string) {
    const [row] = await db.select({ instance: workflowInstances, definition: workflowDefinitions }).from(workflowInstances).innerJoin(workflowDefinitions, eq(workflowInstances.definitionId, workflowDefinitions.id)).where(eq(workflowInstances.publicId, publicIdValue)).limit(1);
    if (!row) throw new WorkflowError(404, 'Workflow item not found.');
    const taskRows = await db.select().from(workflowTasks).where(eq(workflowTasks.instanceId, row.instance.id)).orderBy(workflowTasks.createdAt);
    assertCanViewWorkflow(actor, { campusId: row.instance.campusId, departmentId: row.instance.departmentId, initiatedBy: row.instance.initiatedBy, assignedUserIds: taskRows.flatMap((t) => asStrings(t.assignedUserIds)), watcherUserIds: asStrings(row.instance.watcherUserIds) });
    assertSameCampus(actor, row.instance.campusId);
    const actions = await db.select().from(workflowActions).where(eq(workflowActions.instanceId, row.instance.id)).orderBy(desc(workflowActions.createdAt)).limit(200);
    return { ...row.instance, definition: row.definition, tasks: taskRows, actions };
  },

  async actOnTask(actor: WorkflowActor, taskPublicId: string, input: WorkflowActionInput, requestMeta?: { ip?: string; userAgent?: string }) {
    const valid = validateActionInput(input);
    const [task] = await db.select().from(workflowTasks).where(eq(workflowTasks.publicId, taskPublicId)).limit(1);
    if (!task) throw new WorkflowError(404, 'Task not found.');
    const [instance] = await db.select().from(workflowInstances).where(eq(workflowInstances.id, task.instanceId)).limit(1);
    if (!instance) throw new WorkflowError(404, 'Workflow item not found.');
    if (!['OPEN', 'IN_PROGRESS', 'OVERDUE'].includes(task.status)) throw new WorkflowError(409, 'This task is already closed.');
    assertSameCampus(actor, instance.campusId);
    const assignedUserIds = asStrings(task.assignedUserIds);
    let taskActor = actor;
    if (!assignedUserIds.includes(actor.id)) {
      const activeDelegations = await db.select().from(workflowDelegations).where(and(
        eq(workflowDelegations.delegateUserId, actor.id), isNull(workflowDelegations.revokedAt),
        lte(workflowDelegations.startsAt, now()), gte(workflowDelegations.endsAt, now()),
      ));
      const delegation = activeDelegations.find((row) => assignedUserIds.includes(row.delegatorUserId)
        && asStrings(row.permissions).includes(task.requiredPermission)
        && asStrings(row.permissions).includes(WORKFLOW_PERMISSIONS.TASK_ACT));
      if (!delegation) throw new WorkflowError(403, 'This task is not assigned to your account and no valid delegation exists.', 'NOT_ASSIGNED');
      taskActor = { ...actor, id: delegation.delegatorUserId, permissions: [...new Set([...actor.permissions, ...asStrings(delegation.permissions)])] };
    }
    if (valid.action === 'REASSIGN') {
      if (!actor.permissions.includes(WORKFLOW_PERMISSIONS.TASK_ASSIGN)) throw new WorkflowError(403, 'Missing task reassignment permission.');
      const assignedToActor = assignedUserIds.includes(actor.id);
      const departmentManager = actor.permissions.includes(WORKFLOW_PERMISSIONS.INSTANCE_VIEW_DEPARTMENT) && Boolean(actor.departmentId) && actor.departmentId === instance.departmentId;
      if (!assignedToActor && !departmentManager && !actor.permissions.includes(WORKFLOW_PERMISSIONS.INSTANCE_VIEW_ALL)) throw new WorkflowError(403, 'You cannot reassign a task outside your assigned or management scope.');
      const target = await db.select({ uid: users.uid, campusId: users.campusId, departmentId: users.departmentId }).from(users).where(and(eq(users.uid, valid.targetUserId!), eq(users.accountStatus, 'ACTIVE'))).limit(1);
      if (!target.length) throw new WorkflowError(404, 'Active target user not found.');
      if (instance.campusId && target[0].campusId !== instance.campusId) throw new WorkflowError(409, 'The target user must belong to the workflow campus.');
      if (instance.departmentId && target[0].departmentId !== instance.departmentId && !actor.permissions.includes(WORKFLOW_PERMISSIONS.INSTANCE_VIEW_ALL)) throw new WorkflowError(409, 'The target user must belong to the workflow department.');
      await db.update(workflowTasks).set({ assignedUserIds: [valid.targetUserId!], updatedAt: now() }).where(eq(workflowTasks.id, task.id));
      await this.recordAction(actor, instance.id, task.id, valid.action, valid.comment ?? '', task.status, task.status, valid.metadata ?? {}, requestMeta);
      return { success: true, reassignedTo: valid.targetUserId };
    }
    assertCanActOnTask(taskActor, assignedUserIds, task.requiredPermission);
    if (['APPROVE', 'REJECT', 'REQUEST_CHANGES'].includes(valid.action)) assertNotSelfApproval(actor, instance.initiatedBy, { preventSelfApproval: true });
    if (valid.action === 'COMMENT') {
      await this.recordAction(actor, instance.id, task.id, valid.action, valid.comment ?? '', task.status, task.status, valid.metadata ?? {}, requestMeta);
      return { success: true, commented: true };
    }
    if (valid.action === 'ESCALATE') {
      if (!actor.permissions.includes(WORKFLOW_PERMISSIONS.TASK_ESCALATE)) throw new WorkflowError(403, 'Missing escalation permission.');
      await this.recordAction(actor, instance.id, task.id, valid.action, valid.comment ?? 'Escalated for attention.', task.status, task.status, valid.metadata ?? {}, requestMeta);
      return { success: true, escalated: true };
    }
    const [definition] = await db.select().from(workflowDefinitions).where(eq(workflowDefinitions.id, instance.definitionId)).limit(1);
    const stage = definition ? stageFrom(definition.stages, instance.currentStageIndex) : null;
    if (!stage) throw new WorkflowError(409, 'Current workflow stage is invalid.');
    if (valid.action === 'REJECT') {
      await db.transaction(async (tx) => {
        await tx.update(workflowTasks).set({ status: 'REJECTED', completedAt: now(), updatedAt: now() }).where(eq(workflowTasks.id, task.id));
        await tx.update(workflowInstances).set({ status: 'REJECTED', completedAt: now(), updatedAt: now() }).where(eq(workflowInstances.id, instance.id));
        await tx.insert(workflowActions).values({ instanceId: instance.id, taskId: task.id, actorId: actor.id, actorName: actor.fullName, actorRole: actor.role, action: valid.action, comment: valid.comment ?? '', fromStatus: instance.status, toStatus: 'REJECTED', metadata: valid.metadata ?? {} });
        await tx.insert(workflowAuditLogs).values({ instanceId: instance.id, taskId: task.id, actorId: actor.id, eventType: 'INSTANCE_REJECTED', detail: valid.comment ?? 'Rejected.', ipAddress: requestMeta?.ip ?? '', userAgent: requestMeta?.userAgent ?? '' });
      });
      void notifyWorkflow({ type: 'INSTANCE_REJECTED', instanceId: instance.publicId, subject: instance.subject, initiatorId: instance.initiatedBy, reason: valid.comment, watcherIds: asStrings(instance.watcherUserIds) });
      return { success: true, status: 'REJECTED' };
    }
    if (valid.action === 'REQUEST_CHANGES') {
      await db.transaction(async (tx) => {
        await tx.update(workflowTasks).set({ status: 'COMPLETED', completedAt: now(), updatedAt: now() }).where(eq(workflowTasks.id, task.id));
        await tx.update(workflowInstances).set({ status: 'RETURNED', updatedAt: now() }).where(eq(workflowInstances.id, instance.id));
        await tx.insert(workflowActions).values({ instanceId: instance.id, taskId: task.id, actorId: actor.id, actorName: actor.fullName, actorRole: actor.role, action: valid.action, comment: valid.comment ?? '', fromStatus: instance.status, toStatus: 'RETURNED', metadata: valid.metadata ?? {} });
        await tx.insert(workflowAuditLogs).values({ instanceId: instance.id, taskId: task.id, actorId: actor.id, eventType: 'CHANGES_REQUESTED', detail: valid.comment ?? '', ipAddress: requestMeta?.ip ?? '', userAgent: requestMeta?.userAgent ?? '' });
      });
      void notifyWorkflow({ type: 'CHANGES_REQUESTED', instanceId: instance.publicId, subject: instance.subject, initiatorId: instance.initiatedBy, reason: valid.comment });
      return { success: true, status: 'RETURNED' };
    }
    if (!['APPROVE', 'COMPLETE'].includes(valid.action)) throw new WorkflowError(400, 'Action is not supported at this stage.');
    const approvalRows = await db.select().from(workflowActions).where(and(eq(workflowActions.taskId, task.id), inArray(workflowActions.action, ['APPROVE', 'COMPLETE'])));
    const alreadyActed = approvalRows.some((a) => a.actorId === actor.id);
    if (alreadyActed) throw new WorkflowError(409, 'You have already approved this task.');
    const approvalsAfter = approvalRows.length + 1;
    const taskComplete = task.approvalMode === 'ANY' || (task.approvalMode === 'ALL' && approvalsAfter >= asStrings(task.assignedUserIds).length) || (task.approvalMode === 'QUORUM' && approvalsAfter >= (task.quorum ?? 1));
    await db.transaction(async (tx) => {
      await tx.insert(workflowActions).values({ instanceId: instance.id, taskId: task.id, actorId: actor.id, actorName: actor.fullName, actorRole: actor.role, action: valid.action, comment: valid.comment ?? '', fromStatus: task.status, toStatus: taskComplete ? 'COMPLETED' : 'IN_PROGRESS', metadata: valid.metadata ?? {} });
      if (taskComplete) await tx.update(workflowTasks).set({ status: 'COMPLETED', completedAt: now(), updatedAt: now() }).where(eq(workflowTasks.id, task.id));
      else await tx.update(workflowTasks).set({ status: 'IN_PROGRESS', updatedAt: now() }).where(eq(workflowTasks.id, task.id));
    });
    if (!taskComplete) return { success: true, status: 'IN_PROGRESS', approvals: approvalsAfter };
    const stages = Array.isArray(definition?.stages) ? definition!.stages as WorkflowStageDefinition[] : [];
    const nextIndex = instance.currentStageIndex + 1;
    const nextStage = stages[nextIndex];
    if (nextStage) {
      const assignees = await resolveAssignees(nextStage, actor, instance.campusId, instance.departmentId);
      if (!assignees.length) throw new WorkflowError(409, `No active assignee found for next stage ${nextStage.title}.`);
      const dueAt = nextStage.dueInHours ? new Date(Date.now() + nextStage.dueInHours * 3600000) : null;
      await db.transaction(async (tx) => {
        await tx.update(workflowInstances).set({ currentStageIndex: nextIndex, status: 'IN_PROGRESS', updatedAt: now() }).where(eq(workflowInstances.id, instance.id));
        await tx.insert(workflowTasks).values({ publicId: publicId('WT'), instanceId: instance.id, stageKey: nextStage.key, stageTitle: nextStage.title, requiredPermission: nextStage.permission, assignedUserIds: assignees, assignedRole: nextStage.assigneeKind === 'ROLE' ? nextStage.assigneeValue ?? null : null, status: 'OPEN', approvalMode: nextStage.approvalMode, quorum: nextStage.quorum ?? null, dueAt });
        await tx.insert(workflowAuditLogs).values({ instanceId: instance.id, taskId: task.id, actorId: actor.id, eventType: 'STAGE_ADVANCED', detail: `Advanced to ${nextStage.title}.`, ipAddress: requestMeta?.ip ?? '', userAgent: requestMeta?.userAgent ?? '' });
      });
      void notifyWorkflow({ type: 'TASK_ASSIGNED', instanceId: instance.publicId, subject: instance.subject, stageTitle: nextStage.title, assigneeIds: assignees, initiatorName: instance.initiatedByName, dueAt });
      return { success: true, status: 'IN_PROGRESS', nextStage: nextStage.title };
    }
    await db.update(workflowInstances).set({ status: 'APPROVED', completedAt: now(), updatedAt: now() }).where(eq(workflowInstances.id, instance.id));
    await audit(instance.id, task.id, actor, 'INSTANCE_APPROVED', `Workflow ${instance.publicId} approved.`, requestMeta?.ip, requestMeta?.userAgent);
    void notifyWorkflow({ type: 'INSTANCE_APPROVED', instanceId: instance.publicId, subject: instance.subject, initiatorId: instance.initiatedBy, watcherIds: asStrings(instance.watcherUserIds) });
    return { success: true, status: 'APPROVED' };
  },

  async recordAction(actor: WorkflowActor, instanceId: number, taskId: number | null, action: string, comment: string, fromStatus: string, toStatus: string, metadata: Record<string, unknown> = {}, requestMeta?: { ip?: string; userAgent?: string }) {
    await db.insert(workflowActions).values({ instanceId, taskId, actorId: actor.id, actorName: actor.fullName, actorRole: actor.role, action, comment, fromStatus, toStatus, metadata });
    await audit(instanceId, taskId, actor, action, comment || action, requestMeta?.ip, requestMeta?.userAgent);
  },

  async cancel(actor: WorkflowActor, publicIdValue: string, comment: string) {
    const [instance] = await db.select().from(workflowInstances).where(eq(workflowInstances.publicId, publicIdValue)).limit(1);
    if (!instance) throw new WorkflowError(404, 'Workflow item not found.');
    assertSameCampus(actor, instance.campusId);
    if (instance.initiatedBy !== actor.id) assertWorkflowPermission(actor, WORKFLOW_PERMISSIONS.INSTANCE_CANCEL);
    if (!['PENDING', 'IN_PROGRESS', 'RETURNED'].includes(instance.status)) throw new WorkflowError(409, 'This workflow cannot be cancelled.');
    await db.transaction(async (tx) => {
      await tx.update(workflowInstances).set({ status: 'CANCELLED', completedAt: now(), updatedAt: now() }).where(eq(workflowInstances.id, instance.id));
      await tx.update(workflowTasks).set({ status: 'CANCELLED', completedAt: now(), updatedAt: now() }).where(eq(workflowTasks.instanceId, instance.id));
      await tx.insert(workflowActions).values({ instanceId: instance.id, actorId: actor.id, actorName: actor.fullName, actorRole: actor.role, action: 'CANCEL', comment: comment.slice(0, 5000), fromStatus: instance.status, toStatus: 'CANCELLED', metadata: {} });
    });
    await audit(instance.id, null, actor, 'INSTANCE_CANCELLED', comment);
    return { success: true };
  },

  async resubmit(actor: WorkflowActor, publicIdValue: string, data: Record<string, unknown> = {}) {
    const [instance] = await db.select().from(workflowInstances).where(eq(workflowInstances.publicId, publicIdValue)).limit(1);
    if (!instance) throw new WorkflowError(404, 'Workflow item not found.');
    assertSameCampus(actor, instance.campusId);
    if (instance.initiatedBy !== actor.id) throw new WorkflowError(403, 'Only the initiator can resubmit returned work.');
    if (instance.status !== 'RETURNED') throw new WorkflowError(409, 'Only returned workflows can be resubmitted.');
    const [definition] = await db.select().from(workflowDefinitions).where(eq(workflowDefinitions.id, instance.definitionId)).limit(1);
    const stage = definition ? stageFrom(definition.stages, instance.currentStageIndex) : null;
    if (!stage) throw new WorkflowError(409, 'The workflow stage could not be restored.');
    const task = await createTask(instance.id, stage, actor, instance.campusId, instance.departmentId);
    await db.update(workflowInstances).set({ status: 'IN_PROGRESS', data: { ...(instance.data as Record<string, unknown>), ...data }, updatedAt: now() }).where(eq(workflowInstances.id, instance.id));
    await audit(instance.id, task.id, actor, 'INSTANCE_RESUBMITTED', `Resubmitted ${instance.publicId} after requested changes.`);
    return { success: true, task };
  },

  async getAuditLogs(actor: WorkflowActor, publicIdValue?: string) {
    assertWorkflowPermission(actor, WORKFLOW_PERMISSIONS.AUDIT_VIEW);
    if (publicIdValue) {
      const [instance] = await db.select().from(workflowInstances).where(eq(workflowInstances.publicId, publicIdValue)).limit(1);
      if (!instance) throw new WorkflowError(404, 'Workflow item not found.');
      assertSameCampus(actor, instance.campusId);
      if (!actor.permissions.includes(WORKFLOW_PERMISSIONS.INSTANCE_VIEW_ALL)
        && !(actor.permissions.includes(WORKFLOW_PERMISSIONS.INSTANCE_VIEW_DEPARTMENT) && instance.departmentId === actor.departmentId)
        && instance.initiatedBy !== actor.id) throw new WorkflowError(403, 'You cannot inspect this workflow audit trail.');
      return db.select().from(workflowAuditLogs).where(eq(workflowAuditLogs.instanceId, instance.id)).orderBy(desc(workflowAuditLogs.createdAt)).limit(500);
    }
    if (!actor.permissions.includes(WORKFLOW_PERMISSIONS.INSTANCE_VIEW_ALL)) throw new WorkflowError(403, 'Global workflow audit access is restricted.');
    return db.select().from(workflowAuditLogs).orderBy(desc(workflowAuditLogs.createdAt)).limit(500);
  },

  async createDelegation(actor: WorkflowActor, input: { delegateUserId: string; permissions: string[]; startsAt: string; endsAt: string; reason: string }) {
    assertWorkflowPermission(actor, WORKFLOW_PERMISSIONS.DELEGATION_MANAGE);
    const startsAt = new Date(input.startsAt); const endsAt = new Date(input.endsAt);
    if (Number.isNaN(startsAt.getTime()) || Number.isNaN(endsAt.getTime()) || endsAt <= startsAt) throw new WorkflowError(400, 'Delegation dates are invalid.');
    if (!input.reason?.trim() || input.reason.length > 1000) throw new WorkflowError(400, 'A delegation reason is required.');
    const safePermissions = input.permissions.filter((p) => actor.permissions.includes(p));
    if (!safePermissions.length) throw new WorkflowError(403, 'You cannot delegate permissions you do not hold.');
    const target = await db.select({ uid: users.uid, campusId: users.campusId, departmentId: users.departmentId }).from(users).where(and(eq(users.uid, input.delegateUserId), eq(users.accountStatus, 'ACTIVE'))).limit(1);
    if (!target.length) throw new WorkflowError(404, 'Delegate account not found.');
    if (actor.campusId && target[0].campusId !== actor.campusId && !actor.permissions.includes(WORKFLOW_PERMISSIONS.INSTANCE_VIEW_ALL)) throw new WorkflowError(403, 'Delegation must remain within your campus.');
    if (actor.departmentId && target[0].departmentId !== actor.departmentId && !actor.permissions.includes(WORKFLOW_PERMISSIONS.INSTANCE_VIEW_ALL)) throw new WorkflowError(403, 'Delegation must remain within your department.');
    const [row] = await db.insert(workflowDelegations).values({ delegatorUserId: actor.id, delegateUserId: input.delegateUserId, permissions: safePermissions, startsAt, endsAt, reason: input.reason.trim() }).returning();
    await audit(null, null, actor, 'DELEGATION_CREATED', `Delegated ${safePermissions.join(', ')} to ${input.delegateUserId}.`);
    return row;
  },

  async revokeDelegation(actor: WorkflowActor, id: number) {
    assertWorkflowPermission(actor, WORKFLOW_PERMISSIONS.DELEGATION_MANAGE);
    const [row] = await db.update(workflowDelegations).set({ revokedAt: now() }).where(and(eq(workflowDelegations.id, id), eq(workflowDelegations.delegatorUserId, actor.id), isNull(workflowDelegations.revokedAt))).returning();
    if (!row) throw new WorkflowError(404, 'Active delegation not found.');
    await audit(null, null, actor, 'DELEGATION_REVOKED', `Revoked delegation ${id}.`);
    return row;
  },

  async processOverdueTasks(systemActor: WorkflowActor) {
    assertWorkflowPermission(systemActor, WORKFLOW_PERMISSIONS.TASK_ESCALATE);
    const overdue = await db.select().from(workflowTasks).where(and(lte(workflowTasks.dueAt, now()), inArray(workflowTasks.status, ['OPEN', 'IN_PROGRESS']))).limit(500);
    let changed = 0;
    for (const task of overdue) {
      await db.update(workflowTasks).set({ status: 'OVERDUE', updatedAt: now() }).where(eq(workflowTasks.id, task.id));
      await db.insert(workflowActions).values({ instanceId: task.instanceId, taskId: task.id, actorId: systemActor.id, actorName: systemActor.fullName, actorRole: systemActor.role, action: 'ESCALATE', comment: 'Automatically marked overdue by scheduled workflow processor.', fromStatus: task.status, toStatus: 'OVERDUE', metadata: { automated: true } });
      await audit(task.instanceId, task.id, systemActor, 'TASK_OVERDUE', `Task ${task.publicId} is overdue.`);
      changed += 1;
      const [inst] = await db.select().from(workflowInstances).where(eq(workflowInstances.id, task.instanceId)).limit(1);
      if (inst) void notifyWorkflow({ type: 'TASK_OVERDUE', instanceId: inst.publicId, subject: inst.subject, stageTitle: task.stageTitle, assigneeIds: asStrings(task.assignedUserIds), initiatorId: inst.initiatedBy });
    }
    return { processed: overdue.length, changed };
  },

  async listMyTasks(actor: WorkflowActor, status?: string) {
    assertWorkflowPermission(actor, WORKFLOW_PERMISSIONS.TASK_VIEW);
    const rows = await db.select().from(workflowTasks).orderBy(desc(workflowTasks.createdAt)).limit(1000);
    const delegations = await db.select().from(workflowDelegations).where(and(eq(workflowDelegations.delegateUserId, actor.id), isNull(workflowDelegations.revokedAt), lte(workflowDelegations.startsAt, now()), gte(workflowDelegations.endsAt, now())));
    const delegatedFrom = delegations.filter((d) => asStrings(d.permissions).includes(WORKFLOW_PERMISSIONS.TASK_ACT)).map((d) => d.delegatorUserId);
    return rows.filter((row) => (asStrings(row.assignedUserIds).includes(actor.id) || asStrings(row.assignedUserIds).some((id) => delegatedFrom.includes(id))) && (!status || row.status === status)).map((row) => ({ ...row, assignedUserIds: asStrings(row.assignedUserIds), isDelegated: !asStrings(row.assignedUserIds).includes(actor.id) && asStrings(row.assignedUserIds).some((id) => delegatedFrom.includes(id)) }));
  },

  async getReports(actor: WorkflowActor, filters: { from?: string; to?: string; category?: string } = {}) {
    assertWorkflowPermission(actor, WORKFLOW_PERMISSIONS.REPORTS_VIEW);
    const rows = await db.select().from(workflowInstances).orderBy(desc(workflowInstances.createdAt)).limit(5000);
    const taskRows = await db.select().from(workflowTasks).limit(10000);
    const scoped = rows.filter((row) => {
      const allScope = actor.permissions.includes(WORKFLOW_PERMISSIONS.INSTANCE_VIEW_ALL);
      const departmentScope = actor.permissions.includes(WORKFLOW_PERMISSIONS.INSTANCE_VIEW_DEPARTMENT)
        && Boolean(actor.departmentId) && row.departmentId === actor.departmentId
        && (!actor.campusId || !row.campusId || actor.campusId === row.campusId);
      const assigned = taskRows.some((task) => task.instanceId === row.id && asStrings(task.assignedUserIds).includes(actor.id));
      const visible = allScope || departmentScope || row.initiatedBy === actor.id || assigned || asStrings(row.watcherUserIds).includes(actor.id);
      if (!visible) return false;
      if (!allScope && row.campusId && row.campusId !== actor.campusId) return false;
      if (filters.category && row.category !== filters.category) return false;
      if (filters.from && row.createdAt < new Date(filters.from)) return false;
      if (filters.to && row.createdAt > new Date(filters.to)) return false;
      return true;
    });
    const counts = scoped.reduce<Record<string, number>>((acc, row) => { acc[row.status] = (acc[row.status] ?? 0) + 1; return acc; }, {});
    return { total: scoped.length, byStatus: counts, completed: scoped.filter((r) => r.status === 'APPROVED').length, rejected: scoped.filter((r) => r.status === 'REJECTED').length, open: scoped.filter((r) => ['PENDING', 'IN_PROGRESS', 'RETURNED'].includes(r.status)).length };
  },
};
