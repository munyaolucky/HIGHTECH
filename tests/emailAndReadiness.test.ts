import test from 'node:test';
import assert from 'node:assert/strict';
import { isValidEmail, sendEmail, setEmailTransportForTests, isEmailConfigured } from '../server/lib/email.ts';
import { evaluateReadiness, summarise } from '../server/lib/readiness.ts';

test('email: validates recipients', () => {
  assert.equal(isValidEmail('a@hitech.ac.ke'), true);
  assert.equal(isValidEmail('bad address@x.com'), false);
  assert.equal(isValidEmail(null), false);
});
test('email: not configured returns a result, never throws', async () => {
  setEmailTransportForTests(null);
  assert.equal(isEmailConfigured({}), false);
  assert.deepEqual(await sendEmail({ to: 'a@b.co', subject: 's', text: 't' }, {}), { sent: false, reason: 'NOT_CONFIGURED' });
});
test('email: invalid recipient is rejected before sending', async () => {
  const r = await sendEmail({ to: 'nope', subject: 's', text: 't' }, {});
  assert.deepEqual(r, { sent: false, reason: 'INVALID_RECIPIENT' });
});
test('email: uses transport and reports failures without throwing', async () => {
  const seen: string[] = [];
  setEmailTransportForTests({ async send(m) { seen.push(m.from); return { messageId: 'm1' }; } });
  const ok = await sendEmail({ to: 'a@b.co', subject: 's', text: 't' }, { SMTP_FROM: 'X <x@y.co>' });
  assert.deepEqual(ok, { sent: true, messageId: 'm1' });
  assert.deepEqual(seen, ['X <x@y.co>']);
  setEmailTransportForTests({ async send() { throw new Error('boom'); } });
  const bad = await sendEmail({ to: 'a@b.co', subject: 's', text: 't' }, {});
  assert.equal(bad.sent, false);
  setEmailTransportForTests(null);
});
test('readiness: production with nothing configured has blockers', () => {
  const s = summarise(evaluateReadiness({ NODE_ENV: 'production' }));
  assert.ok(s.blockers >= 4);
});
test('readiness: flags http callback, sandbox SMS and simulator in production', () => {
  const checks = evaluateReadiness({
    NODE_ENV: 'production', APP_URL: 'https://portal.hitech.ac.ke', DATABASE_URL: 'x',
    MPESA_CONSUMER_KEY: 'k', MPESA_CONSUMER_SECRET: 's', MPESA_SHORTCODE: '1', MPESA_PASSKEY: 'p',
    MPESA_CALLBACK_URL: 'http://x', ALLOW_MPESA_SIMULATOR: 'true', AT_USERNAME: 'sandbox', AT_API_KEY: 'k',
    BACKUP_SCHEDULER_ENABLED: 'true',
  });
  const msgs = checks.filter((c) => c.level === 'BLOCKER').map((c) => c.message).join(' | ');
  assert.match(msgs, /CALLBACK_SECRET/);
  assert.match(msgs, /https:\/\//);
  assert.match(msgs, /SIMULATOR/);
  assert.match(msgs, /sandbox/);
});
test('readiness: fully configured production has no blockers', () => {
  const s = summarise(evaluateReadiness({
    NODE_ENV: 'production', APP_URL: 'https://portal.hitech.ac.ke', DATABASE_URL: 'x',
    SMTP_HOST: 'h', SMTP_FROM: 'f', AT_USERNAME: 'hitech', AT_API_KEY: 'k',
    MPESA_ENVIRONMENT: 'production', MPESA_CONSUMER_KEY: 'k', MPESA_CONSUMER_SECRET: 's', MPESA_SHORTCODE: '1',
    MPESA_PASSKEY: 'p', MPESA_CALLBACK_URL: 'https://portal.hitech.ac.ke/api/payments/mpesa/callback', MPESA_CALLBACK_SECRET: 'z',
    CLAMAV_HOST: 'c', CLAMAV_REQUIRED: 'true', BACKUP_SCHEDULER_ENABLED: 'true', BACKUP_DIR: '/mnt/backups',
  }));
  assert.equal(s.blockers, 0);
});
