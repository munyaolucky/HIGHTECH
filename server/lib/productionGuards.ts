import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

type Env = Record<string, string | undefined>;

/** True when running as a production deployment. */
export const isProduction = (env: Env = process.env) => env.NODE_ENV === 'production';

/**
 * The M-Pesa sandbox simulator lets a student "complete" a payment without paying.
 * It is never allowed in production unless explicitly opted in (ALLOW_MPESA_SIMULATOR=true).
 */
export function isMpesaSimulatorAllowed(env: Env = process.env): boolean {
  return !isProduction(env) || env.ALLOW_MPESA_SIMULATOR === 'true';
}

/** Constant-time comparison of the shared secret placed on the Daraja callback URL (?token=...). */
export function isMpesaCallbackAuthorised(
  providedToken: unknown,
  env: Env = process.env,
): boolean {
  const expected = env.MPESA_CALLBACK_SECRET?.trim();
  if (!expected) return true; // not configured: callback stays open (documented risk)
  if (typeof providedToken !== 'string') return false;
  const a = Buffer.from(providedToken);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export interface ConfigIssue { level: 'error' | 'warning'; message: string }

/** Pure check of the environment for a production start. Errors should stop the boot. */
export function checkProductionConfig(env: Env = process.env): ConfigIssue[] {
  if (!isProduction(env)) return [];
  const issues: ConfigIssue[] = [];
  const err = (message: string) => issues.push({ level: 'error', message });
  const warn = (message: string) => issues.push({ level: 'warning', message });

  if (env.ALLOW_DEMO_DATA !== 'true' && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(env.BOOTSTRAP_ADMIN_EMAIL?.trim() ?? '')) {
    err('BOOTSTRAP_ADMIN_EMAIL must be a valid email: it creates the first administrator (production starts with no demo accounts).');
  }
  if (env.ALLOW_DEMO_DATA === 'true') warn('ALLOW_DEMO_DATA=true: demo staff, students, events and payments are loaded. Do not use with real students.');
  const secret = env.SESSION_SECRET?.trim() ?? '';
  if (secret.length < 32) err('SESSION_SECRET must be set to a random value of at least 32 characters.');
  if (env.ALLOW_DEMO_DATA === 'true' && !env.SEED_DEFAULT_PASSWORD?.trim()) {
    warn('SEED_DEFAULT_PASSWORD is not set; demo account seeding will be skipped.');
  }

  const hasPostgres = Boolean(
    (env.CLOUD_SQL_CONNECTION_NAME && env.SQL_USER && env.SQL_DB_NAME) ||
      (env.SQL_HOST && env.SQL_USER && env.SQL_DB_NAME),
  );
  if (!hasPostgres) {
    const msg = 'PostgreSQL is not configured: data is stored in a local JSON file that is lost on redeploy/restart on most hosts.';
    if (env.REQUIRE_POSTGRES === 'true') err(msg); else warn(msg);
  }
  if (!env.APP_URL || env.APP_URL === 'MY_APP_URL') warn('APP_URL is not set; links in emails and callbacks may be wrong.');
  if (!env.SMTP_HOST) warn('SMTP_HOST is not set; verification, invitation and password-reset emails cannot be delivered.');

  const mpesaKeys = ['MPESA_CONSUMER_KEY', 'MPESA_CONSUMER_SECRET', 'MPESA_SHORTCODE', 'MPESA_PASSKEY', 'MPESA_CALLBACK_URL'];
  const missingMpesa = mpesaKeys.filter((k) => !env[k]?.trim());
  if (missingMpesa.length) warn(`M-Pesa is not fully configured (${missingMpesa.join(', ')}); online fee payment will be refused in production.`);
  else {
    if (env.MPESA_ENVIRONMENT !== 'production') warn('MPESA_ENVIRONMENT is not "production"; payments will hit the Safaricom sandbox.');
    if (!env.MPESA_CALLBACK_SECRET?.trim()) warn('MPESA_CALLBACK_SECRET is not set; the M-Pesa callback URL is not protected by a shared token.');
  }
  if (env.ALLOW_MPESA_SIMULATOR === 'true') warn('ALLOW_MPESA_SIMULATOR=true: students can mark M-Pesa payments as paid without paying. Do not use with real fees.');
  if (!env.GEMINI_API_KEY || env.GEMINI_API_KEY === 'MY_GEMINI_API_KEY') warn('GEMINI_API_KEY is not set; the AI chatbot and AI marking features will not work.');
  return issues;
}

/** Baseline security headers (no external dependency). CSP is left to the host/CDN because the app loads Google Fonts and Firebase. */
export function securityHeaders(env: Env = process.env) {
  const prod = isProduction(env);
  return (_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups'); // keeps Firebase popup sign-in working
    res.removeHeader('X-Powered-By');
    if (prod) res.setHeader('Strict-Transport-Security', 'max-age=15552000; includeSubDomains');
    next();
  };
}

/** Never leak internal error text to clients in production. */
export function publicErrorMessage(err: unknown, env: Env = process.env): string {
  if (!isProduction(env)) return err instanceof Error ? err.message : 'Internal server error.';
  return 'An unexpected error occurred. Please try again or contact support.';
}

/** Parses TRUST_PROXY: "true" -> 1 hop, a number -> that many hops, otherwise a string/list passed to Express. */
export function resolveTrustProxy(raw: string | undefined): boolean | number | string {
  if (!raw) return false;
  if (raw === 'true') return 1;
  if (raw === 'false') return false;
  const n = Number(raw);
  return Number.isInteger(n) && n >= 0 ? n : raw;
}
