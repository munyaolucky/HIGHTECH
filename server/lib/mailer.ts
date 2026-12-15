import nodemailer, { type Transporter } from 'nodemailer';

export interface SendEmailInput {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

export interface SendEmailResult {
  sent: boolean;
  skipped: boolean;
  error?: string;
}

let cachedTransporter: Transporter | null | undefined;

export function isEmailConfigured(): boolean {
  return Boolean(process.env.SMTP_HOST?.trim());
}

function getTransporter(): Transporter | null {
  if (cachedTransporter !== undefined) return cachedTransporter;
  if (!isEmailConfigured()) {
    cachedTransporter = null;
    return null;
  }
  cachedTransporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST?.trim(),
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE?.trim().toLowerCase() === 'true',
    auth: process.env.SMTP_USER?.trim()
      ? { user: process.env.SMTP_USER.trim(), pass: process.env.SMTP_PASS || '' }
      : undefined,
  });
  return cachedTransporter;
}

/** Test hook: forget the cached transporter (e.g. after SMTP env changes). */
export function resetMailerCache(): void {
  cachedTransporter = undefined;
}

export async function sendEmail(input: SendEmailInput): Promise<SendEmailResult> {
  const transporter = getTransporter();
  if (!transporter) return { sent: false, skipped: true };
  try {
    await transporter.sendMail({
      from: process.env.SMTP_FROM?.trim() || 'HI-TECH College Portal <noreply@hitech.ac.ke>',
      to: input.to,
      subject: input.subject,
      text: input.text,
      html: input.html,
    });
    return { sent: true, skipped: false };
  } catch (err) {
    return { sent: false, skipped: false, error: err instanceof Error ? err.message : 'SMTP send failed.' };
  }
}
