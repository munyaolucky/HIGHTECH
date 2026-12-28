import { getDarajaConfig, normalizeKenyanPhoneNumber } from '../finance/mpesa/mpesa.utils.ts';
import { FinanceHttpError } from '../finance/mpesa/mpesa.validation.ts';
import type { PaybillInstructions } from './finance-management.types.ts';

export const FINANCE_TIMEZONE = 'Africa/Nairobi' as const;
export const MAX_REPORT_RANGE_DAYS = 366;
export const MIN_PAYMENT_KES = 1;
export const MAX_PAYMENT_KES = 2_000_000;

export function toMinorUnits(amount: number): number {
  if (!Number.isFinite(amount)) {
    throw new FinanceHttpError(400, 'Amount must be a finite number.');
  }
  return Math.round(amount * 100);
}

export function fromMinorUnits(minor: number): number {
  return Math.round(minor) / 100;
}

export function validateWholeKesPaymentAmount(raw: unknown, maxAllowed?: number): number {
  const num = Number(raw);
  if (!Number.isFinite(num) || !Number.isInteger(num)) {
    throw new FinanceHttpError(400, 'Payment amount must be a whole number in KES.');
  }
  if (num < MIN_PAYMENT_KES || num > MAX_PAYMENT_KES) {
    throw new FinanceHttpError(
      400,
      `Payment amount must be between KES ${MIN_PAYMENT_KES} and KES ${MAX_PAYMENT_KES.toLocaleString()}.`
    );
  }
  if (maxAllowed !== undefined && Number.isFinite(maxAllowed) && num > Math.ceil(maxAllowed)) {
    throw new FinanceHttpError(
      400,
      `Payment amount (KES ${num.toLocaleString()}) exceeds the allowable balance (KES ${Math.ceil(maxAllowed).toLocaleString()}).`
    );
  }
  return num;
}

export function validatePositiveAmount(raw: unknown, label = 'Amount', maxAllowed?: number): number {
  const num = Number(raw);
  if (!Number.isFinite(num) || num <= 0) {
    throw new FinanceHttpError(400, `${label} must be greater than zero.`);
  }
  const rounded = fromMinorUnits(toMinorUnits(num));
  if (maxAllowed !== undefined && toMinorUnits(rounded) > toMinorUnits(maxAllowed)) {
    throw new FinanceHttpError(
      400,
      `${label} (KES ${rounded.toLocaleString()}) exceeds the maximum allowable amount (KES ${maxAllowed.toLocaleString()}).`
    );
  }
  return rounded;
}

export function validateNormalizedPhone(raw: unknown): string {
  const normalized = normalizeKenyanPhoneNumber(String(raw ?? ''));
  if (!normalized) {
    throw new FinanceHttpError(
      400,
      'Enter a valid Kenyan mobile number (e.g. 0712345678, 0112345678, or 254712345678).'
    );
  }
  return normalized;
}

export function maskPhoneNumber(raw: string): string {
  const normalized = normalizeKenyanPhoneNumber(raw);
  const digits = normalized ?? String(raw ?? '').replace(/\D/g, '');
  if (digits.length < 7) return '***';
  return `${digits.slice(0, 5)}****${digits.slice(-3)}`;
}

export function validateIdempotencyKey(raw: unknown): string {
  const key = String(raw ?? '').trim();
  if (key.length < 8 || key.length > 120 || !/^[A-Za-z0-9._:-]+$/.test(key)) {
    throw new FinanceHttpError(
      400,
      'A valid Idempotency-Key (8-120 alphanumeric, dot, dash, underscore, or colon characters) is required.'
    );
  }
  return key;
}

export function validateInvoiceIds(raw: unknown): string[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    throw new FinanceHttpError(400, 'At least one invoice ID is required.');
  }
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    const id = String(item ?? '').trim();
    if (!id) {
      throw new FinanceHttpError(400, 'Invoice IDs must be non-empty strings.');
    }
    if (!seen.has(id)) {
      seen.add(id);
      out.push(id);
    }
  }
  return out;
}

export function createPaybillInstructions(input: {
  accountReference: string;
  amount: number;
  shortCodeOverride?: string;
  transactionTypeOverride?: 'CustomerPayBillOnline' | 'CustomerBuyGoodsOnline';
}): PaybillInstructions {
  const cfg = getDarajaConfig();
  const shortCode = (input.shortCodeOverride ?? cfg.shortCode ?? '').trim();
  const transactionType = input.transactionTypeOverride ?? cfg.transactionType;
  const amount = validateWholeKesPaymentAmount(input.amount);
  const accountReference = String(input.accountReference ?? '').trim().slice(0, 24);

  if (!accountReference) {
    throw new FinanceHttpError(400, 'A student registration number or invoice reference is required.');
  }

  if (!shortCode) {
    return {
      configured: false,
      provider: transactionType === 'CustomerBuyGoodsOnline' ? 'MPESA_TILL' : 'MPESA_PAYBILL',
      shortCode: null,
      accountReference,
      amount,
      steps: [],
      warning:
        'Institutional M-Pesa Paybill/Till shortcode is not yet configured on this server. Contact the Finance Office before transferring funds.',
    };
  }

  if (transactionType === 'CustomerBuyGoodsOnline') {
    return {
      configured: true,
      provider: 'MPESA_TILL',
      shortCode,
      accountReference,
      amount,
      steps: [
        'Open the M-Pesa menu or app on your phone.',
        'Select Lipa na M-Pesa, then Buy Goods and Services.',
        `Enter Till Number: ${shortCode}.`,
        `Enter Amount: KES ${amount.toLocaleString()}.`,
        'Enter your M-Pesa PIN and confirm the recipient name.',
        `Keep the SMS confirmation code and quote ${accountReference} when submitting proof.`,
      ],
      warning: null,
    };
  }

  return {
    configured: true,
    provider: 'MPESA_PAYBILL',
    shortCode,
    accountReference,
    amount,
    steps: [
      'Open the M-Pesa menu or app on your phone.',
      'Select Lipa na M-Pesa, then Pay Bill.',
      `Enter Business Number (Paybill): ${shortCode}.`,
      `Enter Account Number: ${accountReference}.`,
      `Enter Amount: KES ${amount.toLocaleString()}.`,
      'Enter your M-Pesa PIN and confirm the institutional recipient name.',
    ],
    warning: null,
  };
}

export function validateFeeStructureInput(body: unknown) {
  const obj = (body ?? {}) as Record<string, unknown>;
  const code = String(obj.code ?? '').trim().toUpperCase();
  const programmeCode = String(obj.programmeCode ?? '').trim().toUpperCase();
  const programmeName = String(obj.programmeName ?? '').trim();
  const academicYear = String(obj.academicYear ?? '').trim();
  const termLabel = String(obj.termLabel ?? '').trim();
  const campusId = typeof obj.campusId === 'string' && obj.campusId.trim() ? obj.campusId.trim() : undefined;

  if (!/^[A-Z0-9-]{3,40}$/.test(code)) {
    throw new FinanceHttpError(400, 'Fee structure code must be 3-40 uppercase alphanumeric or hyphen characters.');
  }
  if (programmeCode.length < 2 || programmeName.length < 3) {
    throw new FinanceHttpError(400, 'Programme code and programme name are required.');
  }
  if (!academicYear || !termLabel) {
    throw new FinanceHttpError(400, 'Academic year and term label are required.');
  }
  if (!Array.isArray(obj.items) || obj.items.length === 0) {
    throw new FinanceHttpError(400, 'At least one fee line item is required.');
  }

  const seenCodes = new Set<string>();
  const items: { code: string; label: string; amount: number }[] = [];
  let totalMinor = 0;

  for (const rawItem of obj.items) {
    const it = (rawItem ?? {}) as Record<string, unknown>;
    const itemCode = String(it.code ?? '').trim().toUpperCase();
    const label = String(it.label ?? '').trim();
    const amount = validatePositiveAmount(it.amount, label || 'Fee item amount');
    if (!itemCode || seenCodes.has(itemCode)) {
      throw new FinanceHttpError(400, `Duplicate or missing fee item code: ${itemCode || '(blank)'}.`);
    }
    if (label.length < 2) {
      throw new FinanceHttpError(400, `Fee item ${itemCode} requires a descriptive label.`);
    }
    seenCodes.add(itemCode);
    items.push({ code: itemCode, label, amount });
    totalMinor += toMinorUnits(amount);
  }

  return {
    code,
    programmeCode,
    programmeName,
    academicYear,
    termLabel,
    campusId,
    currency: 'KES' as const,
    items,
    totalAmount: fromMinorUnits(totalMinor),
  };
}

export function isValidIsoCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function validateDateRange(fromDateRaw: unknown, toDateRaw: unknown): {
  fromDate: string;
  toDate: string;
  days: number;
} {
  const fromDate = String(fromDateRaw ?? '').trim();
  const toDate = String(toDateRaw ?? '').trim();

  if (!isValidIsoCalendarDate(fromDate) || !isValidIsoCalendarDate(toDate)) {
    throw new FinanceHttpError(400, 'Dates must be valid calendar dates in YYYY-MM-DD format.');
  }

  const fromMs = Date.parse(`${fromDate}T00:00:00Z`);
  const toMs = Date.parse(`${toDate}T00:00:00Z`);
  if (fromMs > toMs) {
    throw new FinanceHttpError(400, 'The start date cannot be after the end date.');
  }

  const days = Math.floor((toMs - fromMs) / 86_400_000) + 1;
  if (days > MAX_REPORT_RANGE_DAYS) {
    throw new FinanceHttpError(
      400,
      `Date range cannot exceed ${MAX_REPORT_RANGE_DAYS} days (requested ${days} days).`
    );
  }

  return { fromDate, toDate, days };
}

export function assertSegregationOfDuties(
  creatorId: string | undefined,
  approverId: string,
  actionLabel: string
): void {
  if (creatorId && creatorId.trim() === approverId.trim()) {
    throw new FinanceHttpError(
      403,
      `Segregation of duties violation: the user who created or requested this ${actionLabel} cannot approve it.`
    );
  }
}

export function validateRefundEligibilityInput(body: unknown) {
  const obj = (body ?? {}) as Record<string, unknown>;
  const paymentId = String(obj.paymentId ?? '').trim();
  const reason = String(obj.reason ?? '').trim();
  const payoutChannel = obj.payoutChannel === 'BANK' ? ('BANK' as const) : ('MPESA' as const);
  const payoutAccountRaw = String(obj.payoutAccount ?? '').trim();
  const amount = validatePositiveAmount(obj.amount, 'Refund amount');

  if (!paymentId) {
    throw new FinanceHttpError(400, 'A verified payment ID is required for refund eligibility checks.');
  }
  if (reason.length < 10) {
    throw new FinanceHttpError(400, 'Provide a clear refund reason (minimum 10 characters).');
  }

  const payoutAccount =
    payoutChannel === 'MPESA' ? validateNormalizedPhone(payoutAccountRaw) : payoutAccountRaw;
  if (payoutChannel === 'BANK' && payoutAccount.length < 6) {
    throw new FinanceHttpError(400, 'Provide a valid bank account number for refund disbursement.');
  }

  return {
    paymentId,
    amount,
    reason: reason.slice(0, 500),
    payoutChannel,
    payoutAccount,
  };
}
