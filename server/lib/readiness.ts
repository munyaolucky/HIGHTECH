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

  // Email (Resend, Brevo, or SMTP)
  const hasResend = set(env, 'RESEND_API_KEY');
  const hasBrevo = set(env, 'BREVO_API_KEY');
  const hasSmtp = set(env, 'SMTP_HOST');
  if (!hasSmtp && !hasResend && !hasBrevo) {
    add('Email', 'WARN', 'SMTP_HOST not set: emails stay queued in-app and are not delivered.');
  } else if (hasResend || hasBrevo) {
    const active = [hasResend && 'Resend', hasBrevo && 'Brevo', hasSmtp && 'SMTP'].filter(Boolean).join(', ');
    add('Email', 'OK', `Email configured (${active}).`);
  } else if (!set(env, 'SMTP_FROM')) {
    add('Email', 'WARN', 'SMTP_FROM not set: the default noreply@hitech.ac.ke sender is used.');
  } else {
    add('Email', 'OK', 'SMTP configured.');
  }

  // SMS (Infobip, Twilio, or Africa's Talking)
  const hasInfobip = set(env, 'INFOBIP_BASE_URL') && set(env, 'INFOBIP_API_KEY');
  const hasTwilio =
    set(env, 'TWILIO_ACCOUNT_SID') && set(env, 'TWILIO_AUTH_TOKEN') && set(env, 'TWILIO_PHONE_NUMBER');
  const hasAt = set(env, 'AT_USERNAME') && set(env, 'AT_API_KEY');
  if (!hasAt && !hasInfobip && !hasTwilio) {
    add('SMS', 'WARN', "Africa's Talking credentials not set: SMS is not delivered.");
  } else if (!hasInfobip && !hasTwilio && env.AT_USERNAME === 'sandbox' && prod) {
    add('SMS', 'BLOCKER', 'AT_USERNAME=sandbox in production: no real SMS will be delivered.');
  } else {
    const active = [hasInfobip && 'Infobip', hasTwilio && 'Twilio', hasAt && "Africa's Talking"]
      .filter(Boolean)
      .join(', ');
    add('SMS', 'OK', `SMS gateway configured (${active}).`);
  }

  // Payments (Daraja, IntaSend, or Pesapal)
  const mpesaKeys = ['MPESA_CONSUMER_KEY', 'MPESA_CONSUMER_SECRET', 'MPESA_SHORTCODE', 'MPESA_PASSKEY', 'MPESA_CALLBACK_URL'];
  const missing = mpesaKeys.filter((k) => !set(env, k));
  const hasIntaSend = set(env, 'INTASEND_SECRET_KEY');
  const hasPesapal = set(env, 'PESAPAL_CONSUMER_KEY') && set(env, 'PESAPAL_CONSUMER_SECRET');
  if (missing.length && !hasIntaSend && !hasPesapal) {
    add('M-Pesa', prod ? 'BLOCKER' : 'WARN', `Missing: ${missing.join(', ')}.`);
  } else {
    if (!missing.length) {
      add('M-Pesa', 'OK', 'Daraja credentials present.');
      if (!set(env, 'MPESA_CALLBACK_SECRET')) add('M-Pesa', 'BLOCKER', 'MPESA_CALLBACK_SECRET not set: callbacks cannot be authenticated.');
      if (!(env.MPESA_CALLBACK_URL ?? '').startsWith('https://')) add('M-Pesa', 'BLOCKER', 'MPESA_CALLBACK_URL must be a public https:// URL.');
      if (prod && (env.MPESA_ENVIRONMENT ?? 'sandbox') !== 'production') add('M-Pesa', 'BLOCKER', 'MPESA_ENVIRONMENT is not "production".');
      if (prod && env.ALLOW_MPESA_SIMULATOR === 'true') add('M-Pesa', 'BLOCKER', 'ALLOW_MPESA_SIMULATOR must be off in production.');
    }
    if (hasIntaSend || hasPesapal) {
      const alt = [hasIntaSend && 'IntaSend', hasPesapal && 'Pesapal'].filter(Boolean).join(', ');
      add('Payments', 'OK', `Alternative payment gateway configured (${alt}).`);
    }
  }

  // Malware scanning (ClamAV or OPSWAT)
  const hasClam = set(env, 'CLAMAV_HOST');
  const hasOpswat = set(env, 'OPSWAT_API_KEY');
  if (!hasClam && !hasOpswat) add('Malware scanning', 'WARN', 'CLAMAV_HOST not set: only built-in static inspection runs.');
  else if (hasClam && !hasOpswat && env.CLAMAV_REQUIRED !== 'true') add('Malware scanning', 'WARN', 'ClamAV is optional (fails open). Set CLAMAV_REQUIRED=true to fail closed.');
  else {
    const engines = [hasClam && 'ClamAV', hasOpswat && 'OPSWAT'].filter(Boolean).join(', ');
    add('Malware scanning', 'OK', `Antivirus scanning configured (${engines}).`);
  }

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
