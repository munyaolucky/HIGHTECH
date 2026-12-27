import test from 'node:test';
import assert from 'node:assert/strict';

import {
  ALLOWED_PROJECT_EXTENSIONS,
  validateCreateTask,
  validateSubmission,
} from '../../server/modules/examinations/practical/practical-project.validation.ts';
import {
  applyProjectSubmission,
  buildProjectReview,
  buildProjectTask,
} from '../../server/modules/examinations/practical/practical-project.service.ts';
import {
  applyHumanReviewToSuggestion,
  canPublishFromAiSuggestionOnly,
  createPendingAiSuggestion,
} from '../../server/modules/examinations/practical/practical-ai.service.ts';

const validTask = {
  assessmentId: '550e8400-e29b-41d4-a716-446655440000',
  title: 'Networking practical project',
  instructions: 'Configure a simulated network and submit PDF documentation.',
  submissionType: 'FILE' as const,
  maximumFileSizeMb: 20,
  allowedExtensions: ['pdf', 'zip', 'drawio'],
  maximumMarks: 100,
  dueAt: '2027-01-15T10:00:00.000Z',
  sequenceNumber: 1,
};

test('accepts valid task with allowlisted extensions', () => {
  const errors = validateCreateTask(validTask);
  assert.equal(errors.length, 0);
  assert.equal(ALLOWED_PROJECT_EXTENSIONS.has('pdf'), true);
});

test('rejects invalid assessment ID', () => {
  const errors = validateCreateTask({ ...validTask, assessmentId: 'invalid' });
  assert.ok(errors.length > 0);
});

test('rejects zero maximum marks', () => {
  const errors = validateCreateTask({ ...validTask, maximumMarks: 0 });
  assert.ok(errors.some((error) => error.includes('Maximum marks')));
});

test('rejects unsupported executable and unapproved pkt extensions', () => {
  const exeErrors = validateCreateTask({ ...validTask, allowedExtensions: ['exe'] });
  assert.ok(exeErrors.some((error) => error.includes('extension')));

  // .pkt is intentionally excluded until server-side file signature scanning is enabled
  const pktErrors = validateCreateTask({ ...validTask, allowedExtensions: ['pkt', 'pdf'] });
  assert.ok(pktErrors.some((error) => error.includes('pkt')));
});

test('accepts valid text submission and HTTPS URL', () => {
  assert.equal(
    validateSubmission({
      taskId: '550e8400-e29b-41d4-a716-446655440000',
      content: 'My completed practical project.',
    }).length,
    0
  );
  assert.equal(
    validateSubmission({
      taskId: '550e8400-e29b-41d4-a716-446655440000',
      url: 'https://github.com/hitech-student/network-lab',
    }).length,
    0
  );
});

test('rejects submission without content or URL', () => {
  const errors = validateSubmission({ taskId: '550e8400-e29b-41d4-a716-446655440000' });
  assert.ok(errors.length > 0);
});

test('rejects insecure HTTP project URLs', () => {
  const errors = validateSubmission({
    taskId: '550e8400-e29b-41d4-a716-446655440000',
    url: 'http://example.com/project',
  });
  assert.ok(errors.length > 0);
});

test('enforces ownership on resubmission and blocks self-review', () => {
  const taskResult = buildProjectTask(validTask, { id: 'lecturer-1', role: 'LECTURER' });
  assert.equal(taskResult.ok, true);
  if (!taskResult.ok) return;

  const first = applyProjectSubmission(
    taskResult.value,
    undefined,
    { taskId: taskResult.value.id, content: 'Initial draft' },
    { id: 'student-1', fullName: 'Amina', role: 'STUDENT' }
  );
  assert.equal(first.ok, true);
  if (!first.ok) return;

  const hijacked = applyProjectSubmission(
    taskResult.value,
    first.value.submission,
    { taskId: taskResult.value.id, content: 'Overwritten draft' },
    { id: 'student-2', role: 'STUDENT' }
  );
  assert.equal(hijacked.ok, false);
  if (!hijacked.ok) assert.equal(hijacked.status, 403);

  const selfReview = buildProjectReview(
    first.value.submission,
    first.value.version,
    taskResult.value,
    { reviewStatus: 'COMPLETED', marksAwarded: 100, feedback: 'Perfect!' },
    { id: 'student-1', role: 'STUDENT' }
  );
  assert.equal(selfReview.ok, false);
  if (!selfReview.ok) assert.equal(selfReview.status, 403);
});

test('AI suggestions always start PENDING and require human approval', () => {
  assert.equal(canPublishFromAiSuggestionOnly(), false);

  const suggestion = createPendingAiSuggestion({
    submissionId: 'sub-1',
    versionId: 'ver-1',
    suggestionType: 'RUBRIC_ALIGNMENT',
    modelName: 'rubric-assistant',
    summary: 'Matches topology requirements.',
    suggestedFeedback: 'Verify VLAN trunking documentation.',
  });
  assert.equal(suggestion.humanReviewStatus, 'PENDING');

  const missingRevised = applyHumanReviewToSuggestion(suggestion, 'MODIFIED', 'assessor-1', '');
  assert.equal(missingRevised.ok, false);

  const accepted = applyHumanReviewToSuggestion(suggestion, 'ACCEPTED', 'assessor-1');
  assert.equal(accepted.ok, true);
  if (accepted.ok) {
    assert.equal(accepted.suggestion.humanReviewStatus, 'ACCEPTED');
    assert.equal(accepted.suggestion.reviewedBy, 'assessor-1');
  }
});
