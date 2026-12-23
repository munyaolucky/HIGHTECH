import type { MultiSmsMessage, MultiSmsResponse, SmsAdapter } from '../integration.types.ts';

export class TwilioSmsAdapter implements SmsAdapter {
  readonly name = 'TWILIO' as const;

  isConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
    return Boolean(
      (env.TWILIO_ACCOUNT_SID ?? '').trim() &&
        (env.TWILIO_AUTH_TOKEN ?? '').trim() &&
        (env.TWILIO_PHONE_NUMBER ?? '').trim()
    );
  }

  async send(message: MultiSmsMessage): Promise<MultiSmsResponse> {
    const sid = (process.env.TWILIO_ACCOUNT_SID ?? '').trim();
    const token = (process.env.TWILIO_AUTH_TOKEN ?? '').trim();
    const from = (message.senderId ?? process.env.TWILIO_PHONE_NUMBER ?? '').trim();

    if (!sid || !token || !from) {
      return {
        provider: this.name,
        status: 'FAILED',
        definitiveFailure: true,
        error: 'Twilio credentials or sender number are not configured.',
      };
    }

    const authHeader = Buffer.from(`${sid}:${token}`, 'utf8').toString('base64');
    const body = new URLSearchParams({
      To: message.to,
      From: from,
      Body: message.message.slice(0, 459),
    });

    try {
      const res = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`,
        {
          method: 'POST',
          headers: {
            Authorization: `Basic ${authHeader}`,
            'Content-Type': 'application/x-www-form-urlencoded',
            Accept: 'application/json',
          },
          body,
          signal: AbortSignal.timeout(15_000),
        }
      );

      const data = (await res.json().catch(() => ({}))) as { sid?: string; message?: string };
      if (!res.ok) {
        return {
          provider: this.name,
          status: 'FAILED',
          definitiveFailure: res.status >= 400 && res.status < 500,
          error: data.message || `Twilio rejected request (${res.status}).`,
        };
      }

      return { provider: this.name, status: 'SENT', messageId: data.sid };
    } catch (err) {
      return {
        provider: this.name,
        status: 'FAILED',
        definitiveFailure: false,
        error: err instanceof Error ? err.message : 'Twilio network error.',
      };
    }
  }
}
