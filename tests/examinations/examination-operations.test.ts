import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  EXAMINATION_PERMISSIONS,
  hasExaminationPermission,
  normalizeExaminationRole,
} from '../../server/modules/examinations/examination.permissions.ts';
import {
  isUuid,
  validateCreateExamination,
  validateMarkEntry,
  validateQuestion,
} from '../../server/modules/examinations/examination.validation.ts';
import {
  approveResultBatch,
  moderateResultBatch,
  publishResultBatch,
  recallResultBatch,
  submitBatchForModeration,
  type ResultBatchRecord,
} from '../../server/modules/examinations/examination.results.service.ts';
import { calculateRubricScore } from '../../src/features/examinations/practical/rubric.ts';
import {
  KITENGELA_CAMPUS,
  buildCampusWhatsAppShareUrl,
  buildGoogleMapsDirectionsUrl,
} from '../../src/config/campus.ts';

test('role normalization and examination permission matrix enforce least privilege', () => {
  assert.equal(normalizeExaminationRole('HOD'), 'HEAD_OF_DEPARTMENT');
  assert.equal(normalizeExaminationRole('SUPER_ADMIN'), 'SUPER_ADMIN');
  assert.equal(hasExaminationPermission('STUDENT', EXAMINATION_PERMISSIONS.RESULTS_VIEW), true);
  assert.equal(hasExaminationPermission('STUDENT', EXAMINATION_PERMISSIONS.RESULTS_PUBLISH), false);
  assert.equal(hasExaminationPermission('LECTURER', EXAMINATION_PERMISSIONS.MARKING_SUBMIT), true);
  assert.equal(hasExaminationPermission('LECTURER', EXAMINATION_PERMISSIONS.RESULTS_PUBLISH), false);
  assert.equal(hasExaminationPermission('PRINCIPAL', EXAMINATION_PERMISSIONS.RESULTS_PUBLISH), true);
});

test('examination, mark entry, and question validators reject invalid inputs', () => {
  const validId = '550e8400-e29b-41d4-a716-446655440000';
  assert.equal(isUuid(validId), true);
  assert.equal(isUuid('not-a-uuid'), false);

  const validExam = validateCreateExamination({
    title: 'Database Systems Final',
    unitId: validId,
    academicYearId: validId,
    semesterId: validId,
    mode: 'ONLINE',
    startAt: '2027-02-01T09:00:00.000Z',
    endAt: '2027-02-01T11:00:00.000Z',
    durationMinutes: 120,
    totalMarks: 100,
    passMarks: 40,
  });
  assert.equal(validExam.valid, true);

  assert.equal(validateMarkEntry({ awardedMarks: 101 }, 100).valid, false);
  assert.equal(validateMarkEntry({ awardedMarks: 72.5, feedback: 'Good work.' }, 100).valid, true);

  const badSingleChoice = validateQuestion({
    type: 'SINGLE_CHOICE',
    question: 'Which port does HTTPS use?',
    marks: 2,
    difficulty: 'EASY',
    options: [
      { label: 'A', text: '80', isCorrect: true },
      { label: 'B', text: '443', isCorrect: true },
    ],
  });
  assert.equal(badSingleChoice.valid, false);
});

test('results workflow enforces moderation, separation of duties, zero outstanding marks, and remarks', () => {
  const baseBatch: ResultBatchRecord = {
    id: 'batch-1',
    examinationId: 'exam-1',
    batchNumber: 1,
    status: 'DRAFT',
    candidateCount: 25,
    outstandingMarksCount: 2,
    createdBy: 'lecturer-1',
    history: [],
    updatedAt: new Date().toISOString(),
  };

  // Blocks submission while marks remain outstanding
  assert.equal(submitBatchForModeration(baseBatch, 'lecturer-1', 'Ready').ok, false);

  const cleared: ResultBatchRecord = { ...baseBatch, outstandingMarksCount: 0 };
  const submitted = submitBatchForModeration(cleared, 'lecturer-1', 'All scripts marked.');
  assert.equal(submitted.ok, true);
  if (!submitted.ok) return;

  const moderated = moderateResultBatch(submitted.batch, 'hod-1', 'Sampled 20% scripts.');
  assert.equal(moderated.ok, true);
  if (!moderated.ok) return;

  // Separation of duties: moderator cannot also approve
  const selfApprove = approveResultBatch(moderated.batch, 'hod-1', 'Self approved');
  assert.equal(selfApprove.ok, false);

  const approved = approveResultBatch(moderated.batch, 'registrar-1', 'Board approved.');
  assert.equal(approved.ok, true);
  if (!approved.ok) return;

  const published = publishResultBatch(
    approved.batch,
    'principal-1',
    'PUB-2027-001',
    'Released to candidates.'
  );
  assert.equal(published.ok, true);
  if (!published.ok) return;
  assert.equal(published.batch.status, 'PUBLISHED');

  const recalled = recallResultBatch(published.batch, 'principal-1', 'Errata review.');
  assert.equal(recalled.ok, true);
  if (recalled.ok) assert.equal(recalled.batch.status, 'RECALLED');
});

test('rubric calculator computes raw and weighted totals and rejects overflow', () => {
  const ok = calculateRubricScore([
    { id: 'c1', name: 'Safety', awardedMarks: 20, maximumMarks: 20, weight: 1 },
    { id: 'c2', name: 'Execution', awardedMarks: 30, maximumMarks: 40, weight: 2 },
  ]);
  assert.equal(ok.isValid, true);
  assert.equal(ok.totalAwarded, 50);
  assert.equal(ok.totalMaximum, 60);
  assert.equal(ok.weightedPercentage, 83.33);

  const bad = calculateRubricScore([
    { id: 'c1', name: 'Safety', awardedMarks: 25, maximumMarks: 20 },
  ]);
  assert.equal(bad.isValid, false);
  assert.ok(bad.errors.length > 0);
});

test('campus config generates valid Google Maps and WhatsApp share URLs', () => {
  const dirUrl = buildGoogleMapsDirectionsUrl('walking', { lat: -1.48, lng: 36.95 });
  assert.ok(dirUrl.startsWith('https://www.google.com/maps/dir/?'));
  assert.ok(dirUrl.includes('travelmode=walking'));
  assert.ok(dirUrl.includes('origin=-1.48%2C36.95'));

  const waUrl = buildCampusWhatsAppShareUrl('Lab 2');
  assert.ok(waUrl.startsWith('https://wa.me/?text='));
  assert.ok(decodeURIComponent(waUrl).includes(KITENGELA_CAMPUS.institutionName));
});

test('new UI components avoid inline styles, native popups, and banned Tailwind classes', () => {
  const files = [
    'src/components/campus/CampusDirections.tsx',
    'src/components/campus/ExamVenueDirections.tsx',
    'src/features/examinations/practical/PracticalWorkspacePanel.tsx',
  ];
  for (const relPath of files) {
    const content = fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf8');
    assert.equal(content.includes('style={{'), false, `${relPath} must not use inline style={{`);
    assert.equal(/\bwindow\.(open|alert|confirm)\b/.test(content), false, `${relPath} must not use window.open/alert/confirm`);
    assert.equal(content.includes('animate-pulse'), false, `${relPath} must not use animate-pulse`);
    assert.equal(content.includes('border-l-4'), false, `${relPath} must not use border-l-4`);
  }
});
