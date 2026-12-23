import type { EmailAdapter, MultiEmailMessage, MultiEmailResponse } from '../integration.types.ts';

export class ResendEmailAdapter implements EmailAdapter {
  readonly name = 'RESEND' as const;

  isConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
    return Boolean((env.RESEND_API_KEY ?? '').trim());
  }

  async send(message: MultiEmailMessage): Promise<MultiEmailResponse> {
    const apiKey = (process.env.RESEND_API_KEY ?? '').trim();
    if (!apiKey) {
      return {
        provider: this.name,
        status: 'FAILED',
        definitiveFailure: true,
        error: 'RESEND_API_KEY is not configured.',
      };
    }

    const from =
      (message.from ?? process.env.SMTP_FROM ?? '').trim() ||
      'HI-TECH College Portal <noreply@hitech.ac.ke>';

    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          from,
          to: [message.to],
          subject: message.subject,
          text: message.text,
          ...(message.html ? { html: message.html } : {}),
        }),
        signal: AbortSignal.timeout(15_000),
      });

      const data = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
      if (!res.ok) {
        return {
          provider: this.name,
          status: 'FAILED',
          // 4xx rejections are safe to fail over; 5xx responses may have already accepted the message.
          definitiveFailure: res.status >= 400 && res.status < 500,
          error: data.message || `Resend rejected request (${res.status}).`,
        };
      }

      return { provider: this.name, status: 'SENT', messageId: data.id };
    } catch (err) {
      return {
        provider: this.name,
        status: 'FAILED',
        definitiveFailure: false,
        error: err instanceof Error ? err.message : 'Resend network error.',
      };
    }
  }
}
