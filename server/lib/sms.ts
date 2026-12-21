/**
 * SMS delivery through Africa's Talking (the common Kenyan bulk-SMS gateway).
 * Configure: AT_USERNAME, AT_API_KEY, optional AT_SENDER_ID. Use AT_USERNAME=sandbox for testing.
 * Without credentials the channel stays queued in the portal and nothing is sent.
 */
export interface SmsTransport {
  send(to: string, message: string): Promise<{ messageId?: string }>;
}

let customTransport: SmsTransport | null = null;
export function setSmsTransportForTests(t: SmsTransport | null) {
  customTransport = t;
}

/** Normalises Kenyan numbers to +2547XXXXXXXX / +2541XXXXXXXX. Returns null when invalid. */
export function toE164Kenya(raw: string | null | undefined): string | null {
  const cleaned = String(raw ?? '').replace(/[\s()-]+/g, '');
  const m = cleaned.match(/^(?:\+254|254|0)([17]\d{8})$/);
  return m ? `+254${m[1]}` : null;
}

export function isSmsConfigured(): boolean {
  return Boolean(customTransport || (process.env.AT_USERNAME && process.env.AT_API_KEY));
}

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
        signal: AbortSignal.timeout(15_000),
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
