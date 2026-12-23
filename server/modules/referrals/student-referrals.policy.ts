import crypto from 'node:crypto';

/**
 * Safe uppercase alphabet (no 0/O/1/I ambiguity).
 */
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CODE_LENGTH = 7;

export const STUDENT_REFERRAL_CODE_REGEX = /^HTC[A-HJ-NP-Z2-9]{7}$/;

export const STUDENT_REFERRAL_ADMITTED_STATUSES = [
  'APPROVED',
  'OFFER_SENT',
  'OFFER_ACCEPTED',
  'REGISTERED',
] as const;

export function createStudentReferralCode(): string {
  const bytes = crypto.randomBytes(CODE_LENGTH);
  let suffix = '';
  for (let i = 0; i < CODE_LENGTH; i += 1) {
    suffix += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return `HTC${suffix}`;
}

export function normalizeStudentReferralCode(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().toUpperCase();
}

export function isStudentReferralCodeFormatValid(code: string): boolean {
  return STUDENT_REFERRAL_CODE_REGEX.test(code);
}

export function createReferralVisitorHash(
  ip: string,
  userAgent: string,
  dayIso: string,
  code: string,
  secret: string
): string {
  return crypto
    .createHmac('sha256', secret)
    .update(`${dayIso}|${code}|${ip.trim()}|${userAgent.trim().slice(0, 200)}`)
    .digest('hex');
}

export function isAdmittedReferralStatus(status: string): boolean {
  return (STUDENT_REFERRAL_ADMITTED_STATUSES as readonly string[]).includes(status);
}

export function sanitizeLandingPath(raw: unknown): string {
  if (typeof raw !== 'string') return '/refer';
  const trimmed = raw.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.includes('\\')) {
    return '/refer';
  }
  const lower = trimmed.toLowerCase();
  if (lower.includes('://') || lower.startsWith('/javascript:')) return '/refer';
  const pathOnly = trimmed.split('?')[0].slice(0, 80);
  if (pathOnly === '/refer' || pathOnly === '/join' || pathOnly === '/enquire' || pathOnly === '/apply') {
    return pathOnly;
  }
  return '/refer';
}

export function isSelfReferralCandidate(
  referrer: { email?: string | null; registrationNumber?: string | null },
  applicant: { email?: string | null; nationalIdOrIndex?: string | null }
): boolean {
  const refEmail = (referrer.email ?? '').trim().toLowerCase();
  const appEmail = (applicant.email ?? '').trim().toLowerCase();
  if (refEmail && appEmail && refEmail === appEmail) return true;

  const refReg = (referrer.registrationNumber ?? '').trim().toUpperCase();
  const appId = (applicant.nationalIdOrIndex ?? '').trim().toUpperCase();
  if (refReg && appId && appId !== 'KCSE-PENDING' && refReg === appId) return true;

  return false;
}
