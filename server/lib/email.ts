import nodemailer from 'nodemailer';

/**
 * Shared transactional email (SMTP). Configure SMTP_HOST, SMTP_PORT, SMTP_SECURE,
 * SMTP_USER, SMTP_PASS and SMTP_FROM. Without SMTP_HOST nothing is sent and callers
 * receive { sent: false } so the portal can keep the message queued in-app.
 */
export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  html?: string;
}
export interface EmailTransport {
  send(msg: EmailMessage & { from: string }): Promise<{ messageId?: string }>;
}

let customTransport: EmailTransport | null = null;
export function setEmailTransportForTests(t: EmailTransport | null) {
  customTransport = t;
}

export function isEmailConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
  return Boolean(customTransport || (env.SMTP_HOST ?? '').trim());
}

const EMAIL_RE = /^[^\s@<>()]+@[^\s@<>()]+\.[^\s@<>()]+$/;
export function isValidEmail(value: string | null | undefined): value is string {
  return typeof value === 'string' && value.length <= 254 && EMAIL_RE.test(value.trim());
}

function buildTransport(env: NodeJS.ProcessEnv): EmailTransport | null {
  if (customTransport) return customTransport;
  const host = (env.SMTP_HOST ?? '').trim();
  if (!host) return null;
  const port = Number(env.SMTP_PORT || 587);
  const user = (env.SMTP_USER ?? '').trim();
  const pass = (env.SMTP_PASS ?? '').trim();
  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: env.SMTP_SECURE === 'true' || port === 465,
    ...(user && pass ? { auth: { user, pass } } : {}),
    connectionTimeout: 10_000,
    socketTimeout: 20_000,
  });
  return {
    async send(m) {
      const info = await transporter.sendMail(m);
      return { messageId: info?.messageId };
    },
  };
}

export type SendEmailResult =
  | { sent: true; messageId?: string }
  | { sent: false; reason: 'NOT_CONFIGURED' | 'INVALID_RECIPIENT' | 'FAILED'; error?: string };

/** Never throws: delivery problems must not break the business operation that triggered the email. */
export async function sendEmail(msg: EmailMessage, env: NodeJS.ProcessEnv = process.env): Promise<SendEmailResult> {
  if (!isValidEmail(msg.to)) return { sent: false, reason: 'INVALID_RECIPIENT' };
  const transport = buildTransport(env);
  if (!transport) return { sent: false, reason: 'NOT_CONFIGURED' };
  const from = (env.SMTP_FROM ?? '').trim() || 'HI-TECH College Portal <noreply@hitech.ac.ke>';
  try {
    const r = await transport.send({ ...msg, to: msg.to.trim(), from });
    return { sent: true, messageId: r.messageId };
  } catch (err) {
    return { sent: false, reason: 'FAILED', error: err instanceof Error ? err.message : 'Email delivery failed.' };
  }
}
