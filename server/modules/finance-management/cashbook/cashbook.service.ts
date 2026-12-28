import type { FinancePaymentRecord } from '../../finance/finance.types.ts';
import type {
  CashbookEntryView,
  ManagedRefundRecord,
  PaymentReversalRecord,
} from '../finance-management.types.ts';
import {
  FINANCE_TIMEZONE,
  fromMinorUnits,
  toMinorUnits,
  validateDateRange,
} from '../finance-management.validation.ts';

const NON_CASH_METHODS = new Set(['SCHOLARSHIP', 'BURSARY', 'WAIVER', 'CREDIT_NOTE']);

function toNairobiDateString(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso.slice(0, 10);
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: FINANCE_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(dt);
}

/**
 * Builds a daily cashbook strictly from VERIFIED cash movements.
 * Excludes unverified/pending payments and non-cash bursary/scholarship credits.
 */
export function buildDailyCashbook(input: {
  fromDate: string;
  toDate: string;
  payments: FinancePaymentRecord[];
  settledRefunds: ManagedRefundRecord[];
  completedReversals: PaymentReversalRecord[];
}): {
  fromDate: string;
  toDate: string;
  timezone: typeof FINANCE_TIMEZONE;
  totalCashIn: number;
  totalCashOut: number;
  netCashMovement: number;
  entries: CashbookEntryView[];
} {
  const range = validateDateRange(input.fromDate, input.toDate);
  const rawEntries: Omit<CashbookEntryView, 'runningBalance'>[] = [];

  for (const p of input.payments) {
    if (p.status !== 'CONFIRMED' && p.status !== 'PARTIALLY_REFUNDED' && p.status !== 'REFUNDED' && p.status !== 'REVERSED') {
      continue;
    }
    if (NON_CASH_METHODS.has(p.method.toUpperCase())) {
      continue;
    }
    const postedAt = p.paidAt || p.updatedAt || p.createdAt;
    const date = toNairobiDateString(postedAt);
    if (date < range.fromDate || date > range.toDate) continue;
    rawEntries.push({
      id: p.id,
      date,
      postedAt,
      reference: p.receiptNumber || p.referenceNumber,
      studentRegNo: p.studentRegNo,
      method: p.method,
      entryType: 'RECEIPT',
      cashIn: p.amount,
      cashOut: 0,
      description: p.description || `${p.channelLabel} fee receipt`,
    });
  }

  for (const r of input.settledRefunds) {
    if (r.status !== 'SETTLED') continue;
    const date = toNairobiDateString(r.updatedAt);
    if (date < range.fromDate || date > range.toDate) continue;
    rawEntries.push({
      id: r.id,
      date,
      postedAt: r.updatedAt,
      reference: r.settlementReference || r.id,
      studentRegNo: r.studentRegNo,
      method: r.payoutChannel,
      entryType: 'REFUND_SETTLED',
      cashIn: 0,
      cashOut: r.amount,
      description: `Settled refund: ${r.reason}`,
    });
  }

  for (const rev of input.completedReversals) {
    if (rev.status !== 'COMPLETED') continue;
    const date = toNairobiDateString(rev.updatedAt);
    if (date < range.fromDate || date > range.toDate) continue;
    rawEntries.push({
      id: rev.compensatingEntryId || rev.id,
      date,
      postedAt: rev.updatedAt,
      reference: rev.originalReference,
      studentRegNo: rev.studentRegNo,
      method: rev.reversalKind,
      entryType: 'REVERSAL',
      cashIn: 0,
      cashOut: rev.amount,
      description: `Compensating reversal: ${rev.reason}`,
    });
  }

  rawEntries.sort((a, b) => Date.parse(a.postedAt) - Date.parse(b.postedAt));

  let runningMinor = 0;
  let inMinor = 0;
  let outMinor = 0;

  const entries: CashbookEntryView[] = rawEntries.map((entry) => {
    const ci = toMinorUnits(entry.cashIn);
    const co = toMinorUnits(entry.cashOut);
    inMinor += ci;
    outMinor += co;
    runningMinor += ci - co;
    return { ...entry, runningBalance: fromMinorUnits(runningMinor) };
  });

  return {
    fromDate: range.fromDate,
    toDate: range.toDate,
    timezone: FINANCE_TIMEZONE,
    totalCashIn: fromMinorUnits(inMinor),
    totalCashOut: fromMinorUnits(outMinor),
    netCashMovement: fromMinorUnits(inMinor - outMinor),
    entries,
  };
}
