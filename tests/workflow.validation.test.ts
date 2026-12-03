import test from 'node:test';
import assert from 'node:assert/strict';
import { validateActionInput, validateCreateInput, validateDefinition } from '../server/modules/workflows/workflow.validation.ts';
import { WorkflowError } from '../server/modules/workflows/workflow.types.ts';

const validDefinition = {
  code: 'STUDENT_CHANGE_REQUEST', name: 'Student change request', description: 'A valid workflow', category: 'REGISTRY',
  stages: [{ key: 'REVIEW', title: 'Review', assigneeKind: 'ROLE' as const, assigneeValue: 'REGISTRAR', permission: 'registration.manage', approvalMode: 'ANY' as const, dueInHours: 24 }],
};

test('accepts a valid workflow definition', () => {
  assert.equal(validateDefinition(validDefinition).code, 'STUDENT_CHANGE_REQUEST');
});

test('rejects duplicate stage keys', () => {
  assert.throws(() => validateDefinition({ ...validDefinition, stages: [validDefinition.stages[0], validDefinition.stages[0]] }), WorkflowError);
});

test('rejects malformed request bodies with a client error', () => {
  assert.throws(() => validateDefinition(null as never), (error) => error instanceof WorkflowError && error.statusCode === 400);
  assert.throws(() => validateDefinition({ ...validDefinition, stages: [null as never] }), (error) => error instanceof WorkflowError && error.statusCode === 400);
  assert.throws(() => validateCreateInput(null as never), (error) => error instanceof WorkflowError && error.statusCode === 400);
  assert.throws(() => validateActionInput(null as never), (error) => error instanceof WorkflowError && error.statusCode === 400);
});

test('rejects invalid permission identifiers', () => {
  assert.throws(() => validateDefinition({ ...validDefinition, stages: [{ ...validDefinition.stages[0], permission: 'bad permission' }] }), WorkflowError);
});

test('requires quorum count for QUORUM approval', () => {
  assert.throws(() => validateDefinition({ ...validDefinition, stages: [{ ...validDefinition.stages[0], approvalMode: 'QUORUM' }] }), WorkflowError);
});

test('validates create payload identifiers and subject', () => {
  assert.equal(validateCreateInput({ definitionCode: 'STUDENT_CHANGE_REQUEST', subject: 'Change course', entityType: 'STUDENT', entityId: 'STU-1' }).subject, 'Change course');
  assert.throws(() => validateCreateInput({ definitionCode: 'bad', subject: '', entityType: '', entityId: '' }), WorkflowError);
});

test('requires meaningful reasons for rejection and changes requests', () => {
  assert.throws(() => validateActionInput({ action: 'REJECT' }), WorkflowError);
  assert.throws(() => validateActionInput({ action: 'REQUEST_CHANGES', comment: 'No' }), WorkflowError);
  assert.equal(validateActionInput({ action: 'REJECT', comment: 'Insufficient evidence' }).action, 'REJECT');
});
