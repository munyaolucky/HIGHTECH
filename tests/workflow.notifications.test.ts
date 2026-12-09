import test from 'node:test';
import assert from 'node:assert/strict';
import { buildWorkflowNotifications, notifyWorkflow } from '../server/modules/workflows/workflow.notifications.ts';
import { resolveIntervalMs, runWorkflowOverdueSweep, SYSTEM_WORKFLOW_ACTOR } from '../server/modules/workflows/workflow.scheduler.ts';
import { WORKFLOW_PERMISSIONS } from '../server/modules/workflows/workflow.types.ts';

test('assignment notifies every unique assignee once', () => {
  const msgs = buildWorkflowNotifications({ type: 'TASK_ASSIGNED', instanceId: 'WF-1', subject: 'Leave', stageTitle: 'HOD review', assigneeIds: ['a', 'b', 'a'], initiatorName: 'Jane' });
  assert.deepEqual(msgs.map((m) => m.recipientId), ['a', 'b']);
  assert.ok(msgs[0].message.includes('Jane'));
});

test('overdue notifies assignees and the initiator, with distinct wording', () => {
  const msgs = buildWorkflowNotifications({ type: 'TASK_OVERDUE', instanceId: 'WF-2', subject: 'PO', stageTitle: 'Finance', assigneeIds: ['a'], initiatorId: 'i' });
  assert.equal(msgs.length, 2);
  assert.ok(msgs.find((m) => m.recipientId === 'i')!.message.startsWith('Your request'));
});

test('rejection includes reason and is truncated when very long', () => {
  const [m] = buildWorkflowNotifications({ type: 'INSTANCE_REJECTED', instanceId: 'WF-3', subject: 'X', initiatorId: 'i', reason: 'r'.repeat(1000) });
  assert.ok(m.message.length < 500);
});

test('watchers are included on approval without duplicating the initiator', () => {
  const msgs = buildWorkflowNotifications({ type: 'INSTANCE_APPROVED', instanceId: 'WF-4', subject: 'X', initiatorId: 'i', watcherIds: ['i', 'w'] });
  assert.deepEqual(msgs.map((m) => m.recipientId), ['i', 'w']);
});

test('a failing sender never throws and delivered count reflects successes', async () => {
  const sent: string[] = [];
  const delivered = await notifyWorkflow(
    { type: 'TASK_ASSIGNED', instanceId: 'WF-5', subject: 'S', stageTitle: 'T', assigneeIds: ['ok', 'bad', 'ok2'], initiatorName: 'N' },
    (m) => { if (m.recipientId === 'bad') throw new Error('smtp down'); sent.push(m.recipientId); },
  );
  assert.equal(delivered, 2);
  assert.deepEqual(sent, ['ok', 'ok2']);
});

test('scheduler interval is clamped to a 60s minimum and falls back on bad input', () => {
  assert.equal(resolveIntervalMs('1000'), 60_000);
  assert.equal(resolveIntervalMs('abc'), 15 * 60_000);
  assert.equal(resolveIntervalMs('120000'), 120_000);
});

test('system scheduler actor holds only the escalation permission', () => {
  assert.deepEqual(SYSTEM_WORKFLOW_ACTOR.permissions, [WORKFLOW_PERMISSIONS.TASK_ESCALATE]);
});

test('overdue sweep records the run, survives errors and does not overlap', async () => {
  const ok = await runWorkflowOverdueSweep(async () => ({ processed: 3, changed: 2 }));
  assert.equal(ok?.changed, 2);
  const failed = await runWorkflowOverdueSweep(async () => { throw new Error('db down'); });
  assert.equal(failed?.error, 'db down');
  let release!: () => void;
  const gate = new Promise<void>((r) => { release = r; });
  let calls = 0;
  const first = runWorkflowOverdueSweep(async () => { calls += 1; await gate; return { processed: 0, changed: 0 }; });
  await runWorkflowOverdueSweep(async () => { calls += 1; return { processed: 0, changed: 0 }; });
  release();
  await first;
  assert.equal(calls, 1);
});
