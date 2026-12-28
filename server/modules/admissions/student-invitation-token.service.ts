import crypto from 'node:crypto';

export const DEFAULT_INVITATION_EXPIRY_HOURS = 48;
export const MIN_INVITATION_EXPIRY_HOURS = 1;
export const MAX_INVITATION_EXPIRY_HOURS = 168; // 7 days

const SHA256_HEX_RE = /^[a-f0-9]{64}$/i;
const RAW_TOKEN_RE = /^[A-Za-z0-9_-]{32,128}$/;

export function validateInvitationExpiryHours(hours?: number): number {
  const value = hours ?? DEFAULT_INVITATION_EXPIRY_HOURS;
  if (
    !Number.isFinite(value) ||
    !Number.isInteger(value) ||
    value < MIN_INVITATION_EXPIRY_HOURS ||
    value > MAX_INVITATION_EXPIRY_HOURS
  ) {
    throw new Error(
      `Invitation expiry must be a whole number between ${MIN_INVITATION_EXPIRY_HOURS} and ${MAX_INVITATION_EXPIRY_HOURS} hours.`
    );
  }
  return value;
}

export interface GeneratedInvitationToken {
  rawToken: string;
  tokenHash: string;
  expiresAt: string;
}

/**
 * Generates a cryptographically secure 256-bit invitation token.
 * Persist ONLY `tokenHash` in storage; send `rawToken` exclusively to the
 * student's verified email address and never log it.
 */
export function generateStudentInvitationToken(
  expiryHours?: number,
  nowMs = Date.now()
): GeneratedInvitationToken {
  const hours = validateInvitationExpiryHours(expiryHours);
  const rawToken = crypto.randomBytes(32).toString('base64url');
  const tokenHash = hashStudentInvitationToken(rawToken);
  const expiresAt = new Date(nowMs + hours * 60 * 60 * 1000).toISOString();
  return { rawToken, tokenHash, expiresAt };
}

export function isWellFormedInvitationToken(rawToken: unknown): rawToken is string {
  return typeof rawToken === 'string' && RAW_TOKEN_RE.test(rawToken.trim());
}

export function hashStudentInvitationToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken.trim(), 'utf8').digest('hex');
}

export function safeCompareTokenHashes(expectedHash: string, candidateHash: string): boolean {
  if (!SHA256_HEX_RE.test(expectedHash) || !SHA256_HEX_RE.test(candidateHash)) {
    return false;
  }
  const a = Buffer.from(expectedHash.toLowerCase(), 'hex');
  const b = Buffer.from(candidateHash.toLowerCase(), 'hex');
  if (a.length !== b.length || a.length === 0) return false;
  return crypto.timingSafeEqual(a, b);
}

export function isInvitationExpired(expiresAtIso: string, nowMs = Date.now()): boolean {
  const expiresMs = Date.parse(expiresAtIso);
  if (!Number.isFinite(expiresMs)) return true;
  return expiresMs <= nowMs;
}
