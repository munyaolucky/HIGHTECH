import type {
  PaymentAdapter,
  PaymentProvider,
  PaymentRequest,
  PaymentResponse,
} from '../integration.types.ts';
import { DarajaPaymentAdapter } from './daraja.adapter.ts';
import { IntaSendPaymentAdapter } from './intasend.adapter.ts';
import { PesapalPaymentAdapter } from './pesapal.adapter.ts';

export class MultiProviderPaymentService {
  constructor(
    private readonly adapters: PaymentAdapter[] = [
      new DarajaPaymentAdapter(),
      new IntaSendPaymentAdapter(),
      new PesapalPaymentAdapter(),
    ]
  ) {}

  getAdapter(provider: PaymentProvider): PaymentAdapter | undefined {
    return this.adapters.find((a) => a.name === provider);
  }

  /**
   * Initiates a payment strictly once on the selected primary provider.
   * Never automatically re-initiates a second charge on another gateway.
   */
  async initiate(provider: PaymentProvider, request: PaymentRequest): Promise<PaymentResponse> {
    const adapter = this.getAdapter(provider);
    if (!adapter) {
      throw new Error(`Payment provider ${provider} is not supported.`);
    }
    if (!adapter.isConfigured()) {
      throw new Error(`Primary payment provider ${provider} is not configured.`);
    }
    return adapter.initiate(request);
  }

  async checkStatus(provider: PaymentProvider, reference: string): Promise<PaymentResponse> {
    const adapter = this.getAdapter(provider);
    if (!adapter) {
      throw new Error(`Payment provider ${provider} is not supported.`);
    }
    return adapter.checkStatus(reference);
  }
}

export const multiProviderPaymentService = new MultiProviderPaymentService();
