import type {
  IntegrationDomainConfig,
  MultiSmsMessage,
  MultiSmsResponse,
  SmsAdapter,
  SmsProvider,
} from '../integration.types.ts';
import { AfricasTalkingSmsAdapter } from './africastalking.adapter.ts';
import { InfobipSmsAdapter } from './infobip.adapter.ts';
import { TwilioSmsAdapter } from './twilio.adapter.ts';

export class MultiProviderSmsService {
  constructor(
    private readonly adapters: SmsAdapter[] = [
      new InfobipSmsAdapter(),
      new TwilioSmsAdapter(),
      new AfricasTalkingSmsAdapter(),
    ]
  ) {}

  async send(
    message: MultiSmsMessage,
    config: IntegrationDomainConfig<SmsProvider>
  ): Promise<MultiSmsResponse & { failoverUsed?: boolean }> {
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
        error: 'No enabled SMS provider is configured.',
      };
    }

    let lastResult: MultiSmsResponse = {
      provider: config.primary,
      status: 'FAILED',
      error: 'SMS delivery failed.',
    };

    for (let i = 0; i < candidates.length; i += 1) {
      const adapter = candidates[i];
      const result = await adapter.send(message);
      if (result.status === 'SENT' || result.status === 'QUEUED') {
        return { ...result, failoverUsed: i > 0 };
      }
      lastResult = result;
      if (!result.definitiveFailure) {
        break;
      }
    }

    return lastResult;
  }
}

export const multiProviderSmsService = new MultiProviderSmsService();
