import test from 'node:test';
import assert from 'node:assert/strict';
import { toE164Kenya, buildSmsTransport, setSmsTransportForTests } from '../server/lib/sms.ts';

test('normalises Kenyan numbers', () => {
  assert.equal(toE164Kenya('0712 345 678'), '+254712345678');
  assert.equal(toE164Kenya('+254 700 100 201'), '+254700100201');
  assert.equal(toE164Kenya('254110123456'), '+254110123456');
});
test('rejects invalid numbers', () => {
  assert.equal(toE164Kenya('12345'), null);
  assert.equal(toE164Kenya(''), null);
  assert.equal(toE164Kenya(undefined), null);
});
test('no transport without credentials', () => {
  delete process.env.AT_USERNAME;
  delete process.env.AT_API_KEY;
  setSmsTransportForTests(null);
  assert.equal(buildSmsTransport(), null);
});
test('custom transport is used when set', async () => {
  const sent: string[] = [];
  setSmsTransportForTests({ async send(to) { sent.push(to); return { messageId: 'x' }; } });
  await buildSmsTransport()!.send('+254712345678', 'hi');
  assert.deepEqual(sent, ['+254712345678']);
  setSmsTransportForTests(null);
});
