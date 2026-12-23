import type {
  EmailProvider,
  PaymentProvider,
  ScannerProvider,
  SmsProvider,
} from '../../../shared/integrations.ts';

export * from '../../../shared/integrations.ts';

export interface PaymentRequest {
  studentId: string;
  invoiceId: string;
  amount: number;
  phoneNumber: string;
  reference: string;
  idempotencyKey: string;
  description?: string;
  email?: string;
  callbackUrl?: string;
}

export interface PaymentResponse {
  provider: PaymentProvider;
  providerReference: string;
  status: 'PENDING' | 'SUCCESS' | 'FAILED';
  checkoutUrl?: string;
  message?: string;
}

export interface PaymentAdapter {
  readonly name: PaymentProvider;
  isConfigured(env?: NodeJS.ProcessEnv): boolean;
  initiate(request: PaymentRequest): Promise<PaymentResponse>;
  checkStatus(reference: string): Promise<PaymentResponse>;
  verifyWebhook(payload: unknown, headers: Record<string, string>): Promise<boolean>;
}

export interface MultiEmailMessage {
  to: string;
  subject: string;
  html?: string;
  text: string;
  from?: string;
}

export interface MultiEmailResponse {
  provider: EmailProvider;
  messageId?: string;
  status: 'SENT' | 'FAILED';
  /** True only when the provider definitively rejected the request (safe to fail over without risking duplicates). */
  definitiveFailure?: boolean;
  error?: string;
}

export interface EmailAdapter {
  readonly name: EmailProvider;
  isConfigured(env?: NodeJS.ProcessEnv): boolean;
  send(message: MultiEmailMessage): Promise<MultiEmailResponse>;
}

export interface MultiSmsMessage {
  to: string;
  message: string;
  senderId?: string;
}

export interface MultiSmsResponse {
  provider: SmsProvider;
  messageId?: string;
  status: 'QUEUED' | 'SENT' | 'FAILED';
  /** True only when the provider definitively rejected the request (safe to fail over without risking duplicates). */
  definitiveFailure?: boolean;
  error?: string;
}

export interface SmsAdapter {
  readonly name: SmsProvider;
  isConfigured(env?: NodeJS.ProcessEnv): boolean;
  send(message: MultiSmsMessage): Promise<MultiSmsResponse>;
}

export interface ScanRequest {
  fileName: string;
  buffer: Buffer;
  mimeType?: string;
}

export interface ScanResponse {
  provider: ScannerProvider;
  status: 'CLEAN' | 'INFECTED' | 'SUSPICIOUS' | 'ERROR';
  threats: string[];
  scanReference?: string;
}

export interface MalwareScannerAdapter {
  readonly name: ScannerProvider;
  isConfigured(env?: NodeJS.ProcessEnv): boolean;
  scan(request: ScanRequest): Promise<ScanResponse>;
}

export function isSafeExternalHttpsUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '::1' ||
      host === '169.254.169.254' ||
      /^10\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}
