import { buildSmsTransport, isSmsConfigured } from '../../../lib/sms.ts';
import type { MultiSmsMessage, MultiSmsResponse, SmsAdapter } from '../integration.types.ts';

export class AfricasTalkingSmsAdapter implements SmsAdapter {
  readonly name = 'AFRICASTALKING' as const;

  isConfigured(): boolean {
    return isSmsConfigured();
  }

  async send(message: MultiSmsMessage): Promise<MultiSmsResponse> {
    const transport = buildSmsTransport();
    if (!transport) {
      return {
        provider: this.name,
        status: 'FAILED',
        definitiveFailure: true,
        error: "Africa's Talking credentials are not configured.",
      };
    }
    try {
      const result = await transport.send(message.to, message.message);
      return { provider: this.name, status: 'SENT', messageId: result.messageId };
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Africa's Talking SMS failed.";
      return {
        provider: this.name,
        status: 'FAILED',
        definitiveFailure: /rejected/i.test(msg),
        error: msg,
      };
    }
  }
}
