import test from 'node:test';
import assert from 'node:assert/strict';
import { canViewWorkflow, assertCanViewWorkflow, assertNotSelfApproval, assertSameCampus, assertCanActOnTask } from '../server/modules/workflows/workflow.policy.ts';
import { WorkflowError, WORKFLOW_PERMISSIONS, type WorkflowActor } from '../server/modules/workflows/workflow.types.ts';

const actor: WorkflowActor = { id: 'u-1', fullName: 'Test User', role: 'LECTURER', campusId: 'KITENGELA', departmentId: 'ICT', permissions: [] };
const scope = { campusId: 'KITENGELA', departmentId: 'ICT', initiatedBy: 'u-2', assignedUserIds: ['u-1'], watcherUserIds: [] };

test('assigned user can view workflow', () => assert.equal(canViewWorkflow(actor, scope), true));
test('unassigned user cannot view workflow', () => assert.equal(canViewWorkflow({ ...actor, id: 'u-9' }, scope), false));
test('assigned users cannot view workflows from another campus without all-scope permission', () => {
  assert.equal(canViewWorkflow(actor, { ...scope, campusId: 'OTHER_CAMPUS' }), false);
  assert.equal(
    canViewWorkflow(
      { ...actor, permissions: [WORKFLOW_PERMISSIONS.INSTANCE_VIEW_ALL] },
      { ...scope, campusId: 'OTHER_CAMPUS' }
    ),
    true
  );
});
test('department scope can view department workflow', () => assert.equal(canViewWorkflow({ ...actor, id: 'u-9', permissions: [WORKFLOW_PERMISSIONS.INSTANCE_VIEW_DEPARTMENT] }, { ...scope, assignedUserIds: [] }), true));
test('assertion hides inaccessible records as not found', () => assert.throws(() => assertCanViewWorkflow({ ...actor, id: 'u-9' }, scope), (error) => error instanceof WorkflowError && error.statusCode === 404));
test('self approval is blocked', () => assert.throws(() => assertNotSelfApproval(actor, actor.id, {}), WorkflowError));
test('self approval can be explicitly allowed by policy', () => assert.doesNotThrow(() => assertNotSelfApproval(actor, actor.id, { preventSelfApproval: false })));

test('campus-less staff cannot inspect campus-scoped workflow records', () => assert.throws(() => assertSameCampus({ ...actor, campusId: null }, 'KITENGELA'), WorkflowError));
test('all-scope permission can inspect other campuses', () => assert.doesNotThrow(() => assertSameCampus({ ...actor, campusId: null, permissions: [WORKFLOW_PERMISSIONS.INSTANCE_VIEW_ALL] }, 'KITENGELA')));
test('task action requires assignment, task action grant and stage permission', () => {
  const permitted = { ...actor, permissions: [WORKFLOW_PERMISSIONS.TASK_ACT, 'registration.manage'] };
  assert.doesNotThrow(() => assertCanActOnTask(permitted, ['u-1'], 'registration.manage'));
  assert.throws(() => assertCanActOnTask(actor, ['u-1'], 'registration.manage'), WorkflowError);
  assert.throws(() => assertCanActOnTask(permitted, ['u-2'], 'registration.manage'), WorkflowError);
});
