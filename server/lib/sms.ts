export interface SendSmsInput {
  to: string;
  message: string;
  senderId?: string;
}

export interface SendSmsResult {
  sent: boolean;
  skipped: boolean;
  provider?: string;
  error?: string;
}

export interface SmsTransport {
  send(to: string, message: string): Promise<{ messageId?: string }>;
}

let customTransport: SmsTransport | null = null;
export function setSmsTransportForTests(t: SmsTransport | null) {
  customTransport = t;
}

export function getSmsProvider(): string {
  return (process.env.SMS_PROVIDER || '').trim().toLowerCase();
}

/** Normalises Kenyan numbers to +2547XXXXXXXX / +2541XXXXXXXX. Returns null when invalid. */
export function toE164Kenya(raw: string | null | undefined): string | null {
  const cleaned = String(raw ?? '').replace(/[\s()-]+/g, '');
  const m = cleaned.match(/^(?:\+254|254|0)([17]\d{8})$/);
  return m ? `+254${m[1]}` : null;
}

export function isSmsConfigured(): boolean {
  if (customTransport) return true;
  if (process.env.AT_USERNAME?.trim() && process.env.AT_API_KEY?.trim()) return true;
  const provider = getSmsProvider();
  if (provider === 'africastalking') {
    return Boolean(process.env.SMS_USERNAME?.trim() && process.env.SMS_API_KEY?.trim());
  }
  if (provider === 'http') {
    return Boolean(process.env.SMS_WEBHOOK_URL?.trim());
  }
  return false;
}

async function postJson(url: string, headers: Record<string, string>, body: unknown): Promise<boolean> {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  });
  return response.ok;
}

/**
 * Sends an SMS through the configured provider (Africa's Talking REST API or a
 * generic HTTP webhook). When no provider is configured the message is
 * skipped (never throws) so notification flows degrade to in-app delivery.
 */
export async function sendSms(input: SendSmsInput): Promise<SendSmsResult> {
  const provider = getSmsProvider();
  if (!provider || !isSmsConfigured()) return { sent: false, skipped: true };
  try {
    if (provider === 'africastalking') {
      const from = input.senderId || process.env.SMS_SENDER_ID?.trim() || undefined;
      const ok = await postJson(
        'https://api.africastalking.com/version1/messaging',
        {
          apiKey: process.env.SMS_API_KEY!.trim(),
          Accept: 'application/json',
        },
        {
          username: process.env.SMS_USERNAME!.trim(),
          to: input.to,
          message: input.message,
          ...(from ? { from } : {}),
        }
      );
      return ok
        ? { sent: true, skipped: false, provider }
        : { sent: false, skipped: false, provider, error: 'Africa\'s Talking SMS request failed.' };
    }
    if (provider === 'http') {
      const apiKey = process.env.SMS_API_KEY?.trim();
      const ok = await postJson(
        process.env.SMS_WEBHOOK_URL!.trim(),
        apiKey ? { 'x-api-key': apiKey } : {},
        { to: input.to, message: input.message, senderId: input.senderId || process.env.SMS_SENDER_ID?.trim() || null }
      );
      return ok
        ? { sent: true, skipped: false, provider }
        : { sent: false, skipped: false, provider, error: 'SMS webhook request failed.' };
    }
    return { sent: false, skipped: true, error: `Unsupported SMS_PROVIDER: ${provider}` };
  } catch (err) {
    return {
      sent: false,
      skipped: false,
      provider,
      error: err instanceof Error ? err.message : 'SMS send failed.',
    };
  }
}

/**
 * SMS delivery through Africa's Talking (the common Kenyan bulk-SMS gateway).
 * Configure: AT_USERNAME, AT_API_KEY, optional AT_SENDER_ID. Use AT_USERNAME=sandbox for testing.
 * Without credentials the channel stays queued in the portal and nothing is sent.
 */
export function buildSmsTransport(): SmsTransport | null {
  if (customTransport) return customTransport;
  const username = (process.env.AT_USERNAME ?? '').trim();
  const apiKey = (process.env.AT_API_KEY ?? '').trim();
  if (!username || !apiKey) return null;
  const host = username === 'sandbox' ? 'api.sandbox.africastalking.com' : 'api.africastalking.com';
  return {
    async send(to, message) {
      const form = new URLSearchParams({ username, to, message: message.slice(0, 459) });
      if (process.env.AT_SENDER_ID) form.set('from', process.env.AT_SENDER_ID);
      const res = await fetch(`https://${host}/version1/messaging`, {
        method: 'POST',
        headers: { apiKey, Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded' },
        body: form,
        signal: AbortSignal.timeout(15000),
      });
      const data = (await res.json().catch(() => ({}))) as {
        SMSMessageData?: { Recipients?: Array<{ status?: string; messageId?: string }> };
      };
      const r = data.SMSMessageData?.Recipients?.[0];
      if (!res.ok || !r || (r.status && r.status !== 'Success')) {
        throw new Error(`SMS gateway rejected the message${r?.status ? `: ${r.status}` : ` (${res.status})`}.`);
      }
      return { messageId: r.messageId };
    },
  };
}