import type { FeePaymentMethod } from '../finance.types.ts';

export interface ProviderPaymentRequest {
  paymentId: string;
  amount: number;
  phoneNumber?: string;
  email?: string;
  reference: string;
  description: string;
  callbackUrl: string;
  returnUrl?: string;
}

export interface ProviderPaymentResult {
  provider: FeePaymentMethod;
  providerReference: string;
  status: 'PENDING' | 'PROCESSING';
  checkoutUrl?: string;
  customerMessage: string;
}

export interface ProviderVerificationResult {
  verified: boolean;
  providerReference: string;
  providerReceipt?: string;
  amount?: number;
  currency?: string;
  status: 'PENDING' | 'SUCCESS' | 'FAILED';
}

export interface PaymentProvider {
  readonly method: FeePaymentMethod;

  initiate(input: ProviderPaymentRequest): Promise<ProviderPaymentResult>;

  verify(providerReference: string): Promise<ProviderVerificationResult>;
}
