import type {
  PaymentProvider,
  ProviderPaymentRequest,
  ProviderPaymentResult,
  ProviderVerificationResult,
} from './payment-provider.types.ts';

export class AirtelMoneyProvider implements PaymentProvider {
  readonly method = 'AIRTEL_MONEY' as const;

  isConfigured(): boolean {
    return Boolean(
      process.env.AIRTEL_CLIENT_ID?.trim() &&
        process.env.AIRTEL_CLIENT_SECRET?.trim() &&
        process.env.AIRTEL_BASE_URL?.trim()
    );
  }

  async initiate(input: ProviderPaymentRequest): Promise<ProviderPaymentResult> {
    const clientId = process.env.AIRTEL_CLIENT_ID?.trim();
    const clientSecret = process.env.AIRTEL_CLIENT_SECRET?.trim();
    const baseUrl = process.env.AIRTEL_BASE_URL?.trim().replace(/\/+$/, '');
    const country = process.env.AIRTEL_COUNTRY?.trim() || 'KE';
    const currency = process.env.AIRTEL_CURRENCY?.trim() || 'KES';

    if (!clientId || !clientSecret || !baseUrl) {
      throw new Error('Airtel Money credentials are not configured.');
    }

    if (!input.phoneNumber) {
      throw new Error('Airtel Money requires a customer phone number.');
    }

    const tokenResponse = await fetch(`${baseUrl}/auth/oauth2/token`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        client_id: clientId,
        client_secret: clientSecret,
        grant_type: 'client_credentials',
      }),
      signal: AbortSignal.timeout(15000),
    });

    if (!tokenResponse.ok) {
      throw new Error(`Airtel authentication failed: ${tokenResponse.status}`);
    }

    const tokenData = (await tokenResponse.json()) as {
      access_token?: string;
    };

    if (!tokenData.access_token) {
      throw new Error('Airtel authentication response did not contain a token.');
    }

    const response = await fetch(`${baseUrl}/merchant/v1/payments/`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${tokenData.access_token}`,
        'Content-Type': 'application/json',
        'X-Country': country,
        'X-Currency': currency,
      },
      body: JSON.stringify({
        reference: input.reference,
        subscriber: {
          country,
          currency,
          msisdn: input.phoneNumber.replace(/\D/g, ''),
        },
        transaction: {
          amount: input.amount,
          country,
          currency,
          id: input.paymentId,
        },
      }),
      signal: AbortSignal.timeout(20000),
    });

    const data = (await response.json().catch(() => ({}))) as {
      data?: { transaction?: { id?: string } };
      status?: string;
      message?: string;
    };

    if (!response.ok) {
      throw new Error(data.message || 'Airtel payment initiation failed.');
    }

    const providerReference = data.data?.transaction?.id;
    if (!providerReference) {
      throw new Error('Airtel response did not contain a transaction reference.');
    }

    return {
      provider: this.method,
      providerReference,
      status: 'PENDING',
      customerMessage: 'Airtel Money payment request submitted.',
    };
  }

  async verify(providerReference: string): Promise<ProviderVerificationResult> {
    if (!providerReference.trim()) {
      throw new Error('Airtel transaction reference is required.');
    }

    throw new Error(
      'Airtel transaction verification endpoint must be configured against the merchant API contract.'
    );
  }
}

export const airtelMoneyProvider = new AirtelMoneyProvider();
