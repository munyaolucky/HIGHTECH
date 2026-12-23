import crypto from 'node:crypto';
import { mpesaService } from '../../finance/mpesa/mpesa.service.ts';
import { isDarajaConfigured } from '../../finance/mpesa/mpesa.utils.ts';
import type { PaymentAdapter, PaymentRequest, PaymentResponse } from '../integration.types.ts';

function timingSafeEqualString(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export class DarajaPaymentAdapter implements PaymentAdapter {
  readonly name = 'DARAJA' as const;

  isConfigured(): boolean {
    return isDarajaConfigured();
  }

  async initiate(request: PaymentRequest): Promise<PaymentResponse> {
    const result = await mpesaService.initiateStkPush({
      phoneNumber: request.phoneNumber,
      amount: request.amount,
      accountReference: request.reference,
      transactionDesc: request.description ?? 'College Fee Payment',
    });
    return {
      provider: this.name,
      providerReference: result.checkoutRequestId,
      status: 'PENDING',
      message: result.customerMessage,
    };
  }

  async checkStatus(reference: string): Promise<PaymentResponse> {
    const result = await mpesaService.queryStkStatus(reference);
    return {
      provider: this.name,
      providerReference: reference,
      status: result.resultCode === 0 ? 'SUCCESS' : result.resultCode === 1032 ? 'FAILED' : 'PENDING',
      message: result.resultDesc,
    };
  }

  async verifyWebhook(_payload: unknown, headers: Record<string, string>): Promise<boolean> {
    const secret = (process.env.MPESA_CALLBACK_SECRET ?? '').trim();
    if (!secret) return false;
    const supplied = (headers['x-mpesa-callback-secret'] ?? headers['x-callback-token'] ?? '').trim();
    if (!supplied) return false;
    return timingSafeEqualString(secret, supplied);
  }
}
