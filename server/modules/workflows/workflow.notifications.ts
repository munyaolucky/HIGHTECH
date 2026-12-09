/**
 * Workflow notification layer.
 *
 * `buildWorkflowNotifications` is a pure function (easy to unit test) that turns a
 * workflow event into per-recipient messages. `notifyWorkflow` hands them to a
 * sender. The default sender reuses the Task Centre notification pipeline so that
 * in-app, e-mail and preference handling stay in one place.
 */

export type WorkflowNotificationEvent =
  | { type: 'TASK_ASSIGNED'; instanceId: string; subject: string; stageTitle: string; assigneeIds: string[]; initiatorName: string; dueAt?: Date | null }
  | { type: 'TASK_OVERDUE'; instanceId: string; subject: string; stageTitle: string; assigneeIds: string[]; initiatorId: string }
  | { type: 'INSTANCE_APPROVED'; instanceId: string; subject: string; initiatorId: string; watcherIds?: string[] }
  | { type: 'INSTANCE_REJECTED'; instanceId: string; subject: string; initiatorId: string; reason?: string; watcherIds?: string[] }
  | { type: 'CHANGES_REQUESTED'; instanceId: string; subject: string; initiatorId: string; reason?: string };

export interface WorkflowNotificationMessage {
  recipientId: string;
  title: string;
  message: string;
  kind: 'ASSIGNED' | 'OVERDUE' | 'STATUS';
  instanceId: string;
}

export type WorkflowNotificationSender = (msg: WorkflowNotificationMessage) => void | Promise<void>;

const trim = (v: string, max = 240) => (v.length > max ? `${v.slice(0, max - 1)}…` : v);
const unique = (ids: Array<string | undefined | null>) =>
  [...new Set(ids.filter((id): id is string => Boolean(id)))];

export function buildWorkflowNotifications(event: WorkflowNotificationEvent): WorkflowNotificationMessage[] {
  const subject = trim(event.subject, 120);
  const base = { instanceId: event.instanceId };
  switch (event.type) {
    case 'TASK_ASSIGNED':
      return unique(event.assigneeIds).map((recipientId) => ({
        ...base, recipientId, kind: 'ASSIGNED' as const,
        title: `Action required: ${event.stageTitle}`,
        message: `${event.initiatorName} submitted "${subject}" (${event.instanceId}). It is waiting for your ${event.stageTitle} step.${event.dueAt ? ` Due ${event.dueAt.toISOString().slice(0, 10)}.` : ''}`,
      }));
    case 'TASK_OVERDUE':
      return unique([...event.assigneeIds, event.initiatorId]).map((recipientId) => ({
        ...base, recipientId, kind: 'OVERDUE' as const,
        title: `Overdue: ${event.stageTitle}`,
        message: recipientId === event.initiatorId && !event.assigneeIds.includes(recipientId)
          ? `Your request "${subject}" (${event.instanceId}) is overdue at the ${event.stageTitle} step.`
          : `The ${event.stageTitle} task for "${subject}" (${event.instanceId}) is overdue. Please act on it.`,
      }));
    case 'INSTANCE_APPROVED':
      return unique([event.initiatorId, ...(event.watcherIds ?? [])]).map((recipientId) => ({
        ...base, recipientId, kind: 'STATUS' as const,
        title: 'Request approved',
        message: `"${subject}" (${event.instanceId}) has been fully approved.`,
      }));
    case 'INSTANCE_REJECTED':
      return unique([event.initiatorId, ...(event.watcherIds ?? [])]).map((recipientId) => ({
        ...base, recipientId, kind: 'STATUS' as const,
        title: 'Request rejected',
        message: `"${subject}" (${event.instanceId}) was rejected.${event.reason ? ` Reason: ${trim(event.reason)}` : ''}`,
      }));
    case 'CHANGES_REQUESTED':
      return [{
        ...base, recipientId: event.initiatorId, kind: 'STATUS' as const,
        title: 'Changes requested',
        message: `Changes were requested on "${subject}" (${event.instanceId}).${event.reason ? ` Comment: ${trim(event.reason)}` : ''} Update and resubmit it.`,
      }];
  }
}

/** Default sender: reuses the Task Centre notification dispatcher (in-app + e-mail by preference). */
export const taskCentreSender: WorkflowNotificationSender = async (msg) => {
  // Lazy imports keep the pure builder above loadable without the DB/e-mail stack.
  const [{ getDb, saveDb }, { dispatchTaskNotification }] = await Promise.all([
    import('../../data/store.ts'),
    import('../tasks/taskNotification.service.ts'),
  ]);
  const db = getDb();
  dispatchTaskNotification(db, {
    taskId: msg.instanceId,
    task: null,
    recipientId: msg.recipientId,
    eventType: msg.kind === 'OVERDUE' ? 'TASK_OVERDUE_ESCALATED' : msg.kind === 'ASSIGNED' ? 'TASK_ASSIGNED' : 'TASK_STATUS_CHANGED',
    eventKey: `wf:${msg.kind}:${msg.instanceId}:${msg.recipientId}`,
    title: msg.title,
    message: msg.message,
    // Avoid duplicate pings for the same workflow event within 12 hours (matters for overdue sweeps).
    dedupWindowMs: msg.kind === 'OVERDUE' ? 12 * 3600_000 : 0,
  });
  saveDb(db);
};

let sender: WorkflowNotificationSender = taskCentreSender;
export function setWorkflowNotificationSender(next: WorkflowNotificationSender) { sender = next; }

/**
 * Best-effort delivery: a notification failure must never roll back or fail a workflow action.
 * Returns the number of messages handed to the sender successfully.
 */
export async function notifyWorkflow(event: WorkflowNotificationEvent, override?: WorkflowNotificationSender): Promise<number> {
  const send = override ?? sender;
  let delivered = 0;
  for (const msg of buildWorkflowNotifications(event)) {
    try { await send(msg); delivered += 1; } catch (err) {
      console.warn('[workflow] notification failed', msg.recipientId, err instanceof Error ? err.message : err);
    }
  }
  return delivered;
}
