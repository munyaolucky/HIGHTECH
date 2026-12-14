import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calculateResult } from '../results.types.js';

test('calculateResult passes when obtained >= passMark', () => {
  const r = calculateResult({ totalMarks: 100, obtainedMarks: 75, passMark: 50 });
  assert.equal(r.passed, true);
  assert.equal(r.grade, 'B');
});

test('calculateResult fails when below passMark', () => {
  const r = calculateResult({ totalMarks: 100, obtainedMarks: 40, passMark: 50 });
  assert.equal(r.passed, false);
});
