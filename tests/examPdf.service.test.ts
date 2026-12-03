import test from 'node:test';
import assert from 'node:assert/strict';
import { answerMatches } from '../server/modules/exams/pdf/examPdf.service.ts';
import type { SecureExamAnswerRecord, SecureExamQuestionRecord } from '../server/modules/exams/secure/secureExam.types.ts';

const singleChoice: SecureExamQuestionRecord = {
  id: 'Q1', number: 1, type: 'SINGLE_CHOICE', text: 'Which option is correct?', marks: 2,
  options: [{ id: 'A', text: 'Alpha' }, { id: 'B', text: 'Beta' }], correctOptionIds: ['B'],
};

function answer(value: string | string[]): SecureExamAnswerRecord {
  return { questionId: 'Q1', value, updatedAt: new Date(0).toISOString(), savedAt: new Date(0).toISOString() };
}

test('single-choice marking recognises a correct option', () => {
  assert.equal(answerMatches(singleChoice, answer('B')), true);
});

test('single-choice marking recognises an incorrect option', () => {
  assert.equal(answerMatches(singleChoice, answer('A')), false);
});

test('missing objective answer is marked incorrect', () => {
  assert.equal(answerMatches(singleChoice, undefined), false);
});

test('manual question types are not auto-classified as correct or incorrect', () => {
  const essay: SecureExamQuestionRecord = {
    id: 'Q2', number: 2, type: 'LONG_ANSWER', text: 'Explain the topic.', marks: 10,
  };
  assert.equal(answerMatches(essay, answer('Candidate essay')), null);
});

test('multiple-choice comparison requires the complete expected set', () => {
  const multi: SecureExamQuestionRecord = {
    ...singleChoice, type: 'MULTIPLE_CHOICE', correctOptionIds: ['A', 'B'],
  };
  assert.equal(answerMatches(multi, answer(['A', 'B'])), true);
  assert.equal(answerMatches(multi, answer(['A'])), false);
  assert.equal(answerMatches(multi, answer(['A', 'B', 'C'])), false);
});
