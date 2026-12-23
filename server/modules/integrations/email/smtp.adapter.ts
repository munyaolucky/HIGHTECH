import { isEmailConfigured, sendEmail } from '../../../lib/email.ts';
import type { EmailAdapter, MultiEmailMessage, MultiEmailResponse } from '../integration.types.ts';

export class SmtpEmailAdapter implements EmailAdapter {
  readonly name = 'SMTP' as const;

  isConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
    return isEmailConfigured(env);
  }

  async send(message: MultiEmailMessage): Promise<MultiEmailResponse> {
    const result = await sendEmail({
      to: message.to,
      subject: message.subject,
      text: message.text,
      html: message.html,
    });
    if (result.sent) {
      return { provider: this.name, status: 'SENT', messageId: result.messageId };
    }
    return {
      provider: this.name,
      status: 'FAILED',
      definitiveFailure: result.reason === 'NOT_CONFIGURED' || result.reason === 'INVALID_RECIPIENT',
      error: result.error ?? result.reason,
    };
  }
}
