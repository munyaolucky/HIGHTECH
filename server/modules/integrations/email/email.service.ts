import type {
  EmailAdapter,
  EmailProvider,
  IntegrationDomainConfig,
  MultiEmailMessage,
  MultiEmailResponse,
} from '../integration.types.ts';
import { BrevoEmailAdapter } from './brevo.adapter.ts';
import { ResendEmailAdapter } from './resend.adapter.ts';
import { SmtpEmailAdapter } from './smtp.adapter.ts';

export class MultiProviderEmailService {
  constructor(
    private readonly adapters: EmailAdapter[] = [
      new ResendEmailAdapter(),
      new BrevoEmailAdapter(),
      new SmtpEmailAdapter(),
    ]
  ) {}

  async send(
    message: MultiEmailMessage,
    config: IntegrationDomainConfig<EmailProvider>
  ): Promise<MultiEmailResponse & { failoverUsed?: boolean }> {
    const enabledSet = new Set(config.enabled);
    const candidates = [
      ...this.adapters.filter((a) => a.name === config.primary && enabledSet.has(a.name)),
      ...(config.automaticFailover
        ? this.adapters.filter((a) => a.name !== config.primary && enabledSet.has(a.name))
        : []),
    ].filter((a) => a.isConfigured());

    if (candidates.length === 0) {
      return {
        provider: config.primary,
        status: 'FAILED',
        definitiveFailure: true,
        error: 'No enabled email provider is configured.',
      };
    }

    let lastResult: MultiEmailResponse = {
      provider: config.primary,
      status: 'FAILED',
      error: 'Email delivery failed.',
    };

    for (let i = 0; i < candidates.length; i += 1) {
      const adapter = candidates[i];
      const result = await adapter.send(message);
      if (result.status === 'SENT') {
        return { ...result, failoverUsed: i > 0 };
      }
      lastResult = result;
      // Only fail over when the failure was a definite rejection (avoids duplicate sends on ambiguous timeouts).
      if (!result.definitiveFailure) {
        break;
      }
    }

    return lastResult;
  }
}

export const multiProviderEmailService = new MultiProviderEmailService();
