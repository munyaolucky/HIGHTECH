import test from 'node:test';
import assert from 'node:assert/strict';
import { toE164Kenya } from '../server/lib/sms.ts';
import { resolveDestinationForRole } from '../server/middleware/auth.ts';

test('parents are sent to their own workspace', () => {
  assert.equal(resolveDestinationForRole('PARENT'), '/portal/parent');
  assert.equal(resolveDestinationForRole('student'), '/portal/student');
});

test('guardian phone comparison is format-insensitive', () => {
  assert.equal(toE164Kenya('0712 345 678'), toE164Kenya('+254712345678'));
  assert.notEqual(toE164Kenya('0712345678'), toE164Kenya('0712345679'));
});
