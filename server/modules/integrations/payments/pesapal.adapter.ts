import crypto from 'node:crypto';
import type { PaymentAdapter, PaymentRequest, PaymentResponse } from '../integration.types.ts';

function getPesapalBaseUrl(env: NodeJS.ProcessEnv): string {
  return env.PESAPAL_ENVIRONMENT === 'production'
    ? 'https://pay.pesapal.com/v3'
    : 'https://cybqa.pesapal.com/pesapalv3';
}

export class PesapalPaymentAdapter implements PaymentAdapter {
  readonly name = 'PESAPAL' as const;

  isConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
    return Boolean(
      (env.PESAPAL_CONSUMER_KEY ?? '').trim() && (env.PESAPAL_CONSUMER_SECRET ?? '').trim()
    );
  }

  private async getToken(): Promise<string> {
    const consumerKey = (process.env.PESAPAL_CONSUMER_KEY ?? '').trim();
    const consumerSecret = (process.env.PESAPAL_CONSUMER_SECRET ?? '').trim();
    if (!consumerKey || !consumerSecret) {
      throw new Error('Pesapal credentials are not configured on the server.');
    }

    const res = await fetch(`${getPesapalBaseUrl(process.env)}/api/Auth/RequestToken`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ consumer_key: consumerKey, consumer_secret: consumerSecret }),
      signal: AbortSignal.timeout(15_000),
    });

    const data = (await res.json().catch(() => ({}))) as { token?: string; error?: { message?: string } };
    if (!res.ok || !data.token) {
      throw new Error(data.error?.message || `Pesapal OAuth failed (${res.status}).`);
    }
    return data.token;
  }

  async initiate(request: PaymentRequest): Promise<PaymentResponse> {
    const token = await this.getToken();
    const callbackUrl = (request.callbackUrl ?? process.env.PESAPAL_CALLBACK_URL ?? '').trim();
    const ipnId = (process.env.PESAPAL_IPN_ID ?? '').trim();
    if (!callbackUrl || !ipnId) {
      throw new Error('PESAPAL_CALLBACK_URL and PESAPAL_IPN_ID are required to submit orders.');
    }

    const res = await fetch(`${getPesapalBaseUrl(process.env)}/api/Transactions/SubmitOrderRequest`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        id: request.reference,
        currency: 'KES',
        amount: Number(request.amount.toFixed(2)),
        description: request.description ?? `HI-TECH Invoice ${request.invoiceId}`,
        callback_url: callbackUrl,
        notification_id: ipnId,
        billing_address: {
          email_address: request.email ?? '',
          phone_number: request.phoneNumber,
          country_code: 'KE',
        },
      }),
      signal: AbortSignal.timeout(20_000),
    });

    const data = (await res.json().catch(() => ({}))) as {
      order_tracking_id?: string;
      redirect_url?: string;
      error?: { message?: string };
    };

    if (!res.ok || !data.order_tracking_id) {
      throw new Error(data.error?.message || `Pesapal order request failed (${res.status}).`);
    }

    return {
      provider: this.name,
      providerReference: data.order_tracking_id,
      checkoutUrl: data.redirect_url,
      status: 'PENDING',
      message: 'Pesapal checkout order created.',
    };
  }

  async checkStatus(reference: string): Promise<PaymentResponse> {
    const token = await this.getToken();
    const res = await fetch(
      `${getPesapalBaseUrl(process.env)}/api/Transactions/GetTransactionStatus?orderTrackingId=${encodeURIComponent(reference)}`,
      {
        headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
        signal: AbortSignal.timeout(20_000),
      }
    );

    const data = (await res.json().catch(() => ({}))) as {
      payment_status_description?: string;
      status_code?: number;
    };

    if (!res.ok) {
      throw new Error(`Pesapal status query failed (${res.status}).`);
    }

    const desc = String(data.payment_status_description ?? '').toUpperCase();
    return {
      provider: this.name,
      providerReference: reference,
      status: desc === 'COMPLETED' ? 'SUCCESS' : desc === 'FAILED' ? 'FAILED' : 'PENDING',
      message: data.payment_status_description ?? 'Pending confirmation.',
    };
  }

  async verifyWebhook(_payload: unknown, headers: Record<string, string>): Promise<boolean> {
    const secret = (process.env.INTEGRATION_WEBHOOK_SECRET ?? '').trim();
    if (!secret) return false;
    const supplied = (headers['x-integration-secret'] ?? '').trim();
    if (!supplied) return false;
    const bufA = Buffer.from(secret, 'utf8');
    const bufB = Buffer.from(supplied, 'utf8');
    if (bufA.length !== bufB.length) return false;
    return crypto.timingSafeEqual(bufA, bufB);
  }
}
