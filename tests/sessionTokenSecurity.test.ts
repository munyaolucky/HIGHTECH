import assert from 'node:assert/strict';
import test from 'node:test';

import {
  createSessionToken,
  parseCookies,
  verifySessionToken,
} from '../server/middleware/auth.ts';

test('session tokens reject expired, future-dated, and malformed claims', () => {
  const expiredToken = createSessionToken({
    userId: 'staff-1',
    role: 'UNCONFIGURED',
    iat: Date.now() - 12 * 60 * 60 * 1000 - 1,
  });
  const futureToken = createSessionToken({
    userId: 'staff-1',
    role: 'UNCONFIGURED',
    iat: Date.now() + 120_001,
  });
  const emptyUserToken = createSessionToken({
    userId: ' ',
    role: 'UNCONFIGURED',
    iat: Date.now(),
  });

  assert.equal(verifySessionToken(expiredToken), null);
  assert.equal(verifySessionToken(futureToken), null);
  assert.equal(verifySessionToken(emptyUserToken), null);
});

test('session tokens accept valid claims within the session lifetime', () => {
  const issuedAt = Date.now();
  const token = createSessionToken({
    userId: 'staff-1',
    role: 'UNCONFIGURED',
    iat: issuedAt,
  });

  assert.deepEqual(verifySessionToken(token), {
    userId: 'staff-1',
    role: 'UNCONFIGURED',
    iat: issuedAt,
  });
});

test('malformed cookie encoding does not prevent other cookies from parsing', () => {
  assert.deepEqual(
    parseCookies('broken=%E0%A4%A; valid=hello%20world'),
    { valid: 'hello world' }
  );
});
