import crypto from 'node:crypto';

/**
 * SERVER-ONLY cryptographic helpers for certificates.
 * Never import this file from React client components or browser bundles.
 */
export const VERIFICATION_TOKEN_REGEX = /^[A-Za-z0-9_-]{40,60}$/;

export function generateVerificationToken(): { rawToken: string; tokenHash: string } {
  const rawToken = crypto.randomBytes(32).toString('base64url');
  return {
    rawToken,
    tokenHash: hashVerificationToken(rawToken),
  };
}

export function hashVerificationToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken, 'utf8').digest('hex');
}

export function isValidVerificationTokenSyntax(token: string | undefined | null): token is string {
  return typeof token === 'string' && VERIFICATION_TOKEN_REGEX.test(token.trim());
}

export function timingSafeTokenHashEqual(candidateHash: string, storedHash: string | null | undefined): boolean {
  if (!storedHash || !candidateHash) return false;
  const a = Buffer.from(candidateHash, 'utf8');
  const b = Buffer.from(storedHash, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function computeDocumentSha256(buffer: Buffer | Uint8Array): string {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

export function computeHolderInitials(fullName: string | undefined | null): string {
  const parts = String(fullName ?? '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return '—';
  return parts.map((p) => `${p[0].toUpperCase()}.`).join(' ');
}
