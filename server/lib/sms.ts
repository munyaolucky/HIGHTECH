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

export function getSmsProvider(): string {
  return (process.env.SMS_PROVIDER || '').trim().toLowerCase();
}

export function isSmsConfigured(): boolean {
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
