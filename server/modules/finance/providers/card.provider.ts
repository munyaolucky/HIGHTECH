import type {
  PaymentProvider,
  ProviderPaymentRequest,
  ProviderPaymentResult,
  ProviderVerificationResult,
} from './payment-provider.types.ts';

export class CardPaymentProvider implements PaymentProvider {
  readonly method = 'CARD' as const;

  isConfigured(): boolean {
    return Boolean(
      process.env.CARD_GATEWAY_SECRET?.trim() &&
        process.env.CARD_GATEWAY_BASE_URL?.trim()
    );
  }

  async initiate(input: ProviderPaymentRequest): Promise<ProviderPaymentResult> {
    const secretKey = process.env.CARD_GATEWAY_SECRET?.trim();
    const baseUrl = process.env.CARD_GATEWAY_BASE_URL?.trim().replace(/\/+$/, '');

    if (!secretKey || !baseUrl) {
      throw new Error('Card payment gateway is not configured.');
    }

    const response = await fetch(`${baseUrl}/checkout/sessions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${secretKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: input.amount,
        currency: process.env.FINANCE_CURRENCY?.trim() || 'KES',
        reference: input.reference,
        description: input.description,
        customer: {
          email: input.email,
        },
        callback_url: input.callbackUrl,
        return_url: input.returnUrl,
      }),
      signal: AbortSignal.timeout(20000),
    });

    const data = (await response.json().catch(() => ({}))) as {
      id?: string;
      checkout_url?: string;
      message?: string;
    };

    if (!response.ok || !data.id || !data.checkout_url) {
      throw new Error(data.message || 'Card checkout could not be created.');
    }

    return {
      provider: this.method,
      providerReference: data.id,
      status: 'PENDING',
      checkoutUrl: data.checkout_url,
      customerMessage: 'Continue to the secure card payment page.',
    };
  }

  async verify(providerReference: string): Promise<ProviderVerificationResult> {
    const secretKey = process.env.CARD_GATEWAY_SECRET?.trim();
    const baseUrl = process.env.CARD_GATEWAY_BASE_URL?.trim().replace(/\/+$/, '');

    if (!secretKey || !baseUrl) {
      throw new Error('Card gateway credentials are not configured.');
    }

    const response = await fetch(
      `${baseUrl}/checkout/sessions/${encodeURIComponent(providerReference)}`,
      {
        headers: {
          Authorization: `Bearer ${secretKey}`,
        },
        signal: AbortSignal.timeout(15000),
      }
    );

    if (!response.ok) {
      throw new Error(`Card verification failed: ${response.status}`);
    }

    const data = (await response.json()) as {
      id?: string;
      status?: string;
      amount?: number;
      currency?: string;
      receipt?: string;
    };

    const status =
      data.status === 'paid'
        ? 'SUCCESS'
        : data.status === 'failed'
        ? 'FAILED'
        : 'PENDING';

    return {
      verified: status === 'SUCCESS',
      providerReference: data.id || providerReference,
      providerReceipt: data.receipt,
      amount: data.amount,
      currency: data.currency,
      status,
    };
  }
}

export const cardPaymentProvider = new CardPaymentProvider();
