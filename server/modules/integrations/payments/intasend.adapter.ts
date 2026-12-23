import crypto from 'node:crypto';
import type { PaymentAdapter, PaymentRequest, PaymentResponse } from '../integration.types.ts';

function getIntaSendBaseUrl(env: NodeJS.ProcessEnv): string {
  return env.INTASEND_ENVIRONMENT === 'production'
    ? 'https://payment.intasend.com/api/v1'
    : 'https://sandbox.intasend.com/api/v1';
}

export class IntaSendPaymentAdapter implements PaymentAdapter {
  readonly name = 'INTASEND' as const;

  isConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
    return Boolean((env.INTASEND_SECRET_KEY ?? '').trim());
  }

  async initiate(request: PaymentRequest): Promise<PaymentResponse> {
    const secretKey = (process.env.INTASEND_SECRET_KEY ?? '').trim();
    if (!secretKey) {
      throw new Error('IntaSend credentials are not configured on the server.');
    }

    const res = await fetch(`${getIntaSendBaseUrl(process.env)}/payment/mpesa-stk-push/`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${secretKey}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'Idempotency-Key': request.idempotencyKey,
      },
      body: JSON.stringify({
        amount: Math.round(request.amount),
        phone_number: request.phoneNumber,
        api_ref: request.reference,
        narrative: request.description ?? `HI-TECH Invoice ${request.invoiceId}`,
      }),
      signal: AbortSignal.timeout(20_000),
    });

    const data = (await res.json().catch(() => ({}))) as {
      invoice?: { invoice_id?: string; state?: string };
      id?: string;
      detail?: string;
    };

    if (!res.ok) {
      throw new Error(data.detail || `IntaSend STK request failed (${res.status}).`);
    }

    return {
      provider: this.name,
      providerReference: String(data.invoice?.invoice_id ?? data.id ?? request.reference),
      status: data.invoice?.state === 'COMPLETE' ? 'SUCCESS' : 'PENDING',
      message: 'IntaSend M-Pesa STK prompt initiated.',
    };
  }

  async checkStatus(reference: string): Promise<PaymentResponse> {
    const secretKey = (process.env.INTASEND_SECRET_KEY ?? '').trim();
    if (!secretKey) {
      throw new Error('IntaSend credentials are not configured on the server.');
    }

    const res = await fetch(`${getIntaSendBaseUrl(process.env)}/payment/status/`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${secretKey}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ invoice_id: reference }),
      signal: AbortSignal.timeout(20_000),
    });

    const data = (await res.json().catch(() => ({}))) as {
      invoice?: { state?: string; failed_reason?: string };
    };

    if (!res.ok) {
      throw new Error(`IntaSend status check failed (${res.status}).`);
    }

    const state = String(data.invoice?.state ?? '').toUpperCase();
    return {
      provider: this.name,
      providerReference: reference,
      status: state === 'COMPLETE' ? 'SUCCESS' : state === 'FAILED' ? 'FAILED' : 'PENDING',
      message: data.invoice?.failed_reason || state || 'Pending confirmation.',
    };
  }

  async verifyWebhook(payload: unknown): Promise<boolean> {
    const expected = (process.env.INTASEND_WEBHOOK_CHALLENGE ?? '').trim();
    if (!expected) return false;
    const supplied = String((payload as { challenge?: unknown } | null)?.challenge ?? '').trim();
    if (!supplied) return false;
    const bufA = Buffer.from(expected, 'utf8');
    const bufB = Buffer.from(supplied, 'utf8');
    if (bufA.length !== bufB.length) return false;
    return crypto.timingSafeEqual(bufA, bufB);
  }
}
