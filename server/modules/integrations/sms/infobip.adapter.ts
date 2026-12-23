import {
  isSafeExternalHttpsUrl,
  type MultiSmsMessage,
  type MultiSmsResponse,
  type SmsAdapter,
} from '../integration.types.ts';

export class InfobipSmsAdapter implements SmsAdapter {
  readonly name = 'INFOBIP' as const;

  isConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
    const base = (env.INFOBIP_BASE_URL ?? '').trim();
    const key = (env.INFOBIP_API_KEY ?? '').trim();
    return Boolean(base && key && isSafeExternalHttpsUrl(base));
  }

  async send(message: MultiSmsMessage): Promise<MultiSmsResponse> {
    const baseUrl = (process.env.INFOBIP_BASE_URL ?? '').trim().replace(/\/+$/, '');
    const apiKey = (process.env.INFOBIP_API_KEY ?? '').trim();
    const from = (message.senderId ?? process.env.INFOBIP_SENDER_ID ?? '').trim();

    if (!baseUrl || !apiKey) {
      return {
        provider: this.name,
        status: 'FAILED',
        definitiveFailure: true,
        error: 'INFOBIP_BASE_URL or INFOBIP_API_KEY is not configured.',
      };
    }
    if (!isSafeExternalHttpsUrl(baseUrl)) {
      return {
        provider: this.name,
        status: 'FAILED',
        definitiveFailure: true,
        error: 'INFOBIP_BASE_URL must be a public https:// URL.',
      };
    }

    try {
      const res = await fetch(`${baseUrl}/sms/2/text/advanced`, {
        method: 'POST',
        headers: {
          Authorization: `App ${apiKey}`,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          messages: [
            {
              ...(from ? { from } : {}),
              destinations: [{ to: message.to }],
              text: message.message.slice(0, 459),
            },
          ],
        }),
        signal: AbortSignal.timeout(15_000),
      });

      const data = (await res.json().catch(() => ({}))) as {
        messages?: Array<{ messageId?: string }>;
        requestError?: { serviceException?: { text?: string } };
      };

      if (!res.ok) {
        return {
          provider: this.name,
          status: 'FAILED',
          definitiveFailure: res.status >= 400 && res.status < 500,
          error: data.requestError?.serviceException?.text || `Infobip rejected request (${res.status}).`,
        };
      }

      return {
        provider: this.name,
        status: 'SENT',
        messageId: data.messages?.[0]?.messageId,
      };
    } catch (err) {
      return {
        provider: this.name,
        status: 'FAILED',
        definitiveFailure: false,
        error: err instanceof Error ? err.message : 'Infobip network error.',
      };
    }
  }
}
