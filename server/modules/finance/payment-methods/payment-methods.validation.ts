import { normalizeKenyanPhoneNumber } from '../mpesa/mpesa.utils.ts';
import { FinanceHttpError } from '../mpesa/mpesa.validation.ts';

export type ManualPaymentMethod =
  | 'AIRTEL_MONEY'
  | 'BANK'
  | 'CARD'
  | 'CASH'
  | 'CHEQUE'
  | 'SCHOLARSHIP'
  | 'HELB'
  | 'SPONSOR';

export interface ManualPaymentInput {
  studentRegNo: string;
  method: ManualPaymentMethod;
  amount: number;
  referenceNumber: string;
  description?: string;
  bankName?: string;
  chequeNumber?: string;
  sponsorName?: string;
  phoneNumber?: string;
  depositedAt?: string;
}

const MIN_AMOUNT = 50;
const MAX_AMOUNT = 5_000_000;

export function validateManualPayment(body: unknown): ManualPaymentInput {
  const input = (body ?? {}) as Record<string, unknown>;

  const studentRegNo = String(input.studentRegNo ?? '')
    .trim()
    .toUpperCase();

  const method = String(input.method ?? '')
    .trim()
    .toUpperCase() as ManualPaymentMethod;

  const amount = Math.round(Number(input.amount));

  const referenceNumber = String(input.referenceNumber ?? '')
    .trim()
    .toUpperCase();

  const description =
    typeof input.description === 'string'
      ? input.description.trim().slice(0, 500)
      : undefined;

  if (!studentRegNo) {
    throw new FinanceHttpError(400, 'Student registration number is required.');
  }

  const allowedMethods: ManualPaymentMethod[] = [
    'AIRTEL_MONEY',
    'BANK',
    'CARD',
    'CASH',
    'CHEQUE',
    'SCHOLARSHIP',
    'HELB',
    'SPONSOR',
  ];

  if (!allowedMethods.includes(method)) {
    throw new FinanceHttpError(400, 'Unsupported manual payment method.');
  }

  if (!Number.isSafeInteger(amount) || amount < MIN_AMOUNT || amount > MAX_AMOUNT) {
    throw new FinanceHttpError(
      400,
      `Amount must be between KES ${MIN_AMOUNT} and KES ${MAX_AMOUNT}.`
    );
  }

  if (referenceNumber.length < 3 || referenceNumber.length > 64) {
    throw new FinanceHttpError(
      400,
      'A valid payment reference (3-64 characters) is required.'
    );
  }

  const result: ManualPaymentInput = {
    studentRegNo,
    method,
    amount,
    referenceNumber,
    description,
  };

  if (method === 'BANK') {
    const bankName = String(input.bankName ?? '').trim();
    if (bankName.length < 3) {
      throw new FinanceHttpError(400, 'Bank name is required.');
    }
    result.bankName = bankName;
  }

  if (method === 'CHEQUE') {
    const chequeNumber = String(input.chequeNumber ?? referenceNumber).trim();
    if (chequeNumber.length < 3) {
      throw new FinanceHttpError(400, 'Cheque number is required.');
    }
    result.chequeNumber = chequeNumber;
  }

  if (method === 'SCHOLARSHIP' || method === 'HELB' || method === 'SPONSOR') {
    const sponsorName = String(input.sponsorName ?? (method === 'HELB' ? 'HELB Kenya' : '')).trim();
    if (sponsorName.length < 2) {
      throw new FinanceHttpError(400, 'Funding organisation name is required.');
    }
    result.sponsorName = sponsorName;
  }

  if (method === 'BANK' && input.depositedAt) {
    const depositedAt = String(input.depositedAt);
    if (Number.isNaN(Date.parse(depositedAt))) {
      throw new FinanceHttpError(400, 'Invalid bank deposit date.');
    }
    result.depositedAt = depositedAt;
  }

  if (method === 'AIRTEL_MONEY') {
    const rawPhone = String(input.phoneNumber ?? '').trim();
    const phone = normalizeKenyanPhoneNumber(rawPhone);
    if (!phone) {
      throw new FinanceHttpError(
        400,
        'Enter a valid Kenyan Airtel Money mobile number (e.g. 0733XXXXXX or 254733XXXXXX).'
      );
    }
    result.phoneNumber = phone;
  } else if (input.phoneNumber) {
    const phone = normalizeKenyanPhoneNumber(String(input.phoneNumber));
    if (!phone) {
      throw new FinanceHttpError(400, 'Invalid Kenyan phone number.');
    }
    result.phoneNumber = phone;
  }

  return result;
}
