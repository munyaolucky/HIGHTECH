/**
 * Go-live readiness checks for the integrations that cannot be proven by unit tests
 * (they need real credentials or infrastructure). Pure function: pass in an env map.
 */
export type CheckLevel = 'OK' | 'WARN' | 'BLOCKER';
export interface ReadinessCheck {
  area: string;
  level: CheckLevel;
  message: string;
}

const set = (env: NodeJS.ProcessEnv, k: string) => Boolean((env[k] ?? '').trim());

export function evaluateReadiness(env: NodeJS.ProcessEnv): ReadinessCheck[] {
  const out: ReadinessCheck[] = [];
  const add = (area: string, level: CheckLevel, message: string) => out.push({ area, level, message });
  const prod = env.NODE_ENV === 'production';

  // HTTPS
  const appUrl = (env.APP_URL ?? '').trim();
  if (!appUrl || appUrl === 'MY_APP_URL') add('HTTPS', prod ? 'BLOCKER' : 'WARN', 'APP_URL is not set.');
  else if (!appUrl.startsWith('https://')) add('HTTPS', prod ? 'BLOCKER' : 'WARN', 'APP_URL must use https:// (needed for secure cookies and Daraja callbacks).');
  else add('HTTPS', 'OK', 'APP_URL uses HTTPS.');

  // Email
  if (!set(env, 'SMTP_HOST')) add('Email', 'WARN', 'SMTP_HOST not set: emails stay queued in-app and are not delivered.');
  else if (!set(env, 'SMTP_FROM')) add('Email', 'WARN', 'SMTP_FROM not set: the default noreply@hitech.ac.ke sender is used.');
  else add('Email', 'OK', 'SMTP configured.');

  // SMS
  if (!set(env, 'AT_USERNAME') || !set(env, 'AT_API_KEY')) add('SMS', 'WARN', 'Africa\'s Talking credentials not set: SMS is not delivered.');
  else if (env.AT_USERNAME === 'sandbox' && prod) add('SMS', 'BLOCKER', 'AT_USERNAME=sandbox in production: no real SMS will be delivered.');
  else add('SMS', 'OK', 'SMS gateway configured.');

  // M-Pesa
  const mpesaKeys = ['MPESA_CONSUMER_KEY', 'MPESA_CONSUMER_SECRET', 'MPESA_SHORTCODE', 'MPESA_PASSKEY', 'MPESA_CALLBACK_URL'];
  const missing = mpesaKeys.filter((k) => !set(env, k));
  if (missing.length) add('M-Pesa', prod ? 'BLOCKER' : 'WARN', `Missing: ${missing.join(', ')}.`);
  else {
    add('M-Pesa', 'OK', 'Daraja credentials present.');
    if (!set(env, 'MPESA_CALLBACK_SECRET')) add('M-Pesa', 'BLOCKER', 'MPESA_CALLBACK_SECRET not set: callbacks cannot be authenticated.');
    if (!(env.MPESA_CALLBACK_URL ?? '').startsWith('https://')) add('M-Pesa', 'BLOCKER', 'MPESA_CALLBACK_URL must be a public https:// URL.');
    if (prod && (env.MPESA_ENVIRONMENT ?? 'sandbox') !== 'production') add('M-Pesa', 'BLOCKER', 'MPESA_ENVIRONMENT is not "production".');
    if (prod && env.ALLOW_MPESA_SIMULATOR === 'true') add('M-Pesa', 'BLOCKER', 'ALLOW_MPESA_SIMULATOR must be off in production.');
  }

  // Malware scanning
  if (!set(env, 'CLAMAV_HOST')) add('Malware scanning', prod ? 'WARN' : 'WARN', 'CLAMAV_HOST not set: only built-in static inspection runs.');
  else if (env.CLAMAV_REQUIRED !== 'true') add('Malware scanning', 'WARN', 'ClamAV is optional (fails open). Set CLAMAV_REQUIRED=true to fail closed.');
  else add('Malware scanning', 'OK', 'ClamAV required for uploads.');

  // Backups
  if (env.BACKUP_SCHEDULER_ENABLED !== 'true') add('Backups', prod ? 'BLOCKER' : 'WARN', 'BACKUP_SCHEDULER_ENABLED is not true: no scheduled backups.');
  else add('Backups', 'OK', 'Backup scheduler enabled.');
  if (env.BACKUP_ALLOW_RESTORE === 'true') add('Backups', 'WARN', 'BACKUP_ALLOW_RESTORE=true: disable it again after the planned restore.');
  if (!set(env, 'BACKUP_DIR')) add('Backups', 'WARN', 'BACKUP_DIR not set: backups go to .data/backups on the same disk. Use a separate volume or mount.');

  // Database & Auth
  if (!set(env, 'DATABASE_URL') && !set(env, 'DB_HOST') && !set(env, 'INSTANCE_CONNECTION_NAME')) add('Database', 'BLOCKER', 'No PostgreSQL configuration found.');
  else add('Database', 'OK', 'PostgreSQL configuration present.');

  return out;
}

export function summarise(checks: ReadinessCheck[]) {
  return {
    blockers: checks.filter((c) => c.level === 'BLOCKER').length,
    warnings: checks.filter((c) => c.level === 'WARN').length,
    ok: checks.filter((c) => c.level === 'OK').length,
  };
}
