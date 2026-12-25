/**
 * Configuration helpers for the HI-TECH College Refer & Grow programme.
 */

export function isStudentReferralsEnabled(): boolean {
  const raw = (process.env.STUDENT_REFERRALS_ENABLED ?? 'true').trim().toLowerCase();
  return raw !== 'false' && raw !== '0' && raw !== 'off';
}

export function isReferralAnalyticsEnabled(): boolean {
  const raw = (process.env.STUDENT_REFERRAL_ANALYTICS_ENABLED ?? 'true').trim().toLowerCase();
  return raw !== 'false' && raw !== '0' && raw !== 'off';
}

export function getPublicCollegeUrl(): string {
  const rawAppUrl = (process.env.APP_URL ?? '').trim();
  const appUrl = rawAppUrl && rawAppUrl !== 'MY_APP_URL' ? rawAppUrl : '';
  const configured = (
    process.env.PUBLIC_APP_URL ||
    process.env.PUBLIC_BASE_URL ||
    appUrl ||
    ''
  )
    .trim()
    .replace(/\/+$/, '');
  if (configured) {
    if (process.env.NODE_ENV === 'production' && !configured.startsWith('https://')) {
      throw new Error('PUBLIC_APP_URL must use HTTPS in production.');
    }
    return configured;
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('PUBLIC_APP_URL (or APP_URL) is required in production.');
  }
  return 'http://localhost:3000';
}

export function getReferralHmacSecret(): string {
  const secret = (
    process.env.REFERRAL_HMAC_SECRET ||
    process.env.REFERRAL_FINGERPRINT_SECRET ||
    process.env.SESSION_SECRET ||
    ''
  ).trim();
  if (secret.length >= 16) return secret;
  if (process.env.NODE_ENV === 'production') {
    throw new Error('REFERRAL_HMAC_SECRET (or SESSION_SECRET) must be configured in production.');
  }
  return 'hitech-local-dev-referral-hmac-key-2026';
}
