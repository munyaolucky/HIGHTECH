import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import type { AttendanceQrPayload } from './attendance.types';

function encode(value: object): string { return Buffer.from(JSON.stringify(value)).toString('base64url'); }
function sign(value: string, secret: string): string { return createHmac('sha256', secret).update(value).digest('base64url'); }

export function createAttendanceQrToken(input: { registerId: string; sessionId: string; secret: string; now?: number; lifetimeSeconds?: number }): string {
  if (input.secret.length < 32) throw new Error('Attendance QR signing secret must be at least 32 characters.');
  const now = input.now ?? Math.floor(Date.now() / 1000);
  const lifetime = input.lifetimeSeconds ?? 60;
  if (lifetime < 15 || lifetime > 300) throw new Error('QR lifetime must be between 15 and 300 seconds.');
  const payload: AttendanceQrPayload = { tokenId: randomUUID(), registerId: input.registerId, sessionId: input.sessionId, issuedAt: now, expiresAt: now + lifetime };
  const encoded = encode(payload);
  return `${encoded}.${sign(encoded, input.secret)}`;
}

export function verifyAttendanceQrToken(input: { token: string; secret: string; now?: number }): AttendanceQrPayload {
  const [encoded, suppliedSignature, extra] = input.token.split('.');
  if (!encoded || !suppliedSignature || extra) throw new Error('Invalid attendance QR token.');
  const expectedSignature = sign(encoded, input.secret);
  const supplied = Buffer.from(suppliedSignature);
  const expected = Buffer.from(expectedSignature);
  if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) throw new Error('QR token signature is invalid.');
  let payload: AttendanceQrPayload;
  try { payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')); } catch { throw new Error('QR token payload is invalid.'); }
  const now = input.now ?? Math.floor(Date.now() / 1000);
  if (!payload.tokenId || !payload.registerId || !payload.sessionId || !Number.isInteger(payload.issuedAt) || !Number.isInteger(payload.expiresAt) || payload.expiresAt <= payload.issuedAt || payload.expiresAt <= now || payload.issuedAt > now + 30) throw new Error('QR token has expired or is invalid.');
  return payload;
}
