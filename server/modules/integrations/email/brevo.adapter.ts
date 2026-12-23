import type { EmailAdapter, MultiEmailMessage, MultiEmailResponse } from '../integration.types.ts';

function parseSender(raw: string): { name?: string; email: string } {
  const m = raw.match(/^(.*)<([^>]+)>$/);
  if (m) {
    return { name: m[1].trim().replace(/^"|"$/g, '') || undefined, email: m[2].trim() };
  }
  return { email: raw.trim() };
}

export class BrevoEmailAdapter implements EmailAdapter {
  readonly name = 'BREVO' as const;

  isConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
    return Boolean((env.BREVO_API_KEY ?? '').trim());
  }

  async send(message: MultiEmailMessage): Promise<MultiEmailResponse> {
    const apiKey = (process.env.BREVO_API_KEY ?? '').trim();
    if (!apiKey) {
      return {
        provider: this.name,
        status: 'FAILED',
        definitiveFailure: true,
        error: 'BREVO_API_KEY is not configured.',
      };
    }

    const fromRaw =
      (message.from ?? process.env.SMTP_FROM ?? '').trim() ||
      'HI-TECH College Portal <noreply@hitech.ac.ke>';

    try {
      const res = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          'api-key': apiKey,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          sender: parseSender(fromRaw),
          to: [{ email: message.to }],
          subject: message.subject,
          textContent: message.text,
          ...(message.html ? { htmlContent: message.html } : {}),
        }),
        signal: AbortSignal.timeout(15_000),
      });

      const data = (await res.json().catch(() => ({}))) as { messageId?: string; message?: string };
      if (!res.ok) {
        return {
          provider: this.name,
          status: 'FAILED',
          definitiveFailure: res.status >= 400 && res.status < 500,
          error: data.message || `Brevo rejected request (${res.status}).`,
        };
      }

      return { provider: this.name, status: 'SENT', messageId: data.messageId };
    } catch (err) {
      return {
        provider: this.name,
        status: 'FAILED',
        definitiveFailure: false,
        error: err instanceof Error ? err.message : 'Brevo network error.',
      };
    }
  }
}
