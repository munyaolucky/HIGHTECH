import type {
  FinancePaymentRecord,
  FinanceStudentAccountRecord,
} from '../../finance/finance.types.ts';
import type {
  FinanceCollectionReportResult,
  ManagedRefundRecord,
  PaymentReversalRecord,
} from '../finance-management.types.ts';
import {
  FINANCE_TIMEZONE,
  fromMinorUnits,
  toMinorUnits,
  validateDateRange,
} from '../finance-management.validation.ts';

function toNairobiDate(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso.slice(0, 10);
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: FINANCE_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(dt);
}

export function buildFinanceCollectionReport(input: {
  fromDate: string;
  toDate: string;
  accounts: FinanceStudentAccountRecord[];
  payments: FinancePaymentRecord[];
  settledRefunds: ManagedRefundRecord[];
  completedReversals: PaymentReversalRecord[];
}): FinanceCollectionReportResult {
  const range = validateDateRange(input.fromDate, input.toDate);
  const confirmedStatuses = new Set(['CONFIRMED', 'PARTIALLY_REFUNDED', 'REFUNDED', 'REVERSED']);

  const byMethodMap = new Map<string, { count: number; totalMinor: number }>();
  const paidByRegNoMinor = new Map<string, number>();
  let collectedMinor = 0;

  for (const p of input.payments) {
    if (!confirmedStatuses.has(p.status)) continue;
    const regKey = p.studentRegNo.toUpperCase();
    if (p.status !== 'REVERSED') {
      paidByRegNoMinor.set(regKey, (paidByRegNoMinor.get(regKey) ?? 0) + toMinorUnits(p.amount));
    }
    const date = toNairobiDate(p.paidAt || p.updatedAt || p.createdAt);
    if (date < range.fromDate || date > range.toDate) continue;

    const amtMinor = toMinorUnits(p.amount);
    collectedMinor += amtMinor;
    const prev = byMethodMap.get(p.method) ?? { count: 0, totalMinor: 0 };
    byMethodMap.set(p.method, { count: prev.count + 1, totalMinor: prev.totalMinor + amtMinor });
  }

  let refundedMinor = 0;
  for (const r of input.settledRefunds) {
    if (r.status !== 'SETTLED') continue;
    const date = toNairobiDate(r.updatedAt);
    if (date < range.fromDate || date > range.toDate) continue;
    refundedMinor += toMinorUnits(r.amount);
  }

  let reversedMinor = 0;
  for (const rev of input.completedReversals) {
    if (rev.status !== 'COMPLETED') continue;
    const date = toNairobiDate(rev.updatedAt);
    if (date < range.fromDate || date > range.toDate) continue;
    reversedMinor += toMinorUnits(rev.amount);
  }

  const progMap = new Map<string, { billedMinor: number; collectedMinor: number; outstandingMinor: number }>();
  const outstandingRows: {
    studentRegNo: string;
    studentName: string;
    programme: string;
    outstandingBalance: number;
  }[] = [];
  let totalOutstandingMinor = 0;

  for (const acc of input.accounts) {
    const billedMinor = Math.max(0, toMinorUnits(acc.totalFees));
    const paidMinor = Math.max(0, paidByRegNoMinor.get(acc.studentRegNo.toUpperCase()) ?? 0);
    const outMinor = Math.max(0, billedMinor - paidMinor);
    totalOutstandingMinor += outMinor;

    const prog = acc.programme || 'Unspecified Programme';
    const prev = progMap.get(prog) ?? { billedMinor: 0, collectedMinor: 0, outstandingMinor: 0 };
    progMap.set(prog, {
      billedMinor: prev.billedMinor + billedMinor,
      collectedMinor: prev.collectedMinor + paidMinor,
      outstandingMinor: prev.outstandingMinor + outMinor,
    });

    if (outMinor > 0) {
      outstandingRows.push({
        studentRegNo: acc.studentRegNo,
        studentName: acc.studentName,
        programme: prog,
        outstandingBalance: fromMinorUnits(outMinor),
      });
    }
  }

  outstandingRows.sort((a, b) => b.outstandingBalance - a.outstandingBalance);

  return {
    fromDate: range.fromDate,
    toDate: range.toDate,
    timezone: FINANCE_TIMEZONE,
    totalCollected: fromMinorUnits(collectedMinor),
    totalRefunded: fromMinorUnits(refundedMinor),
    totalReversed: fromMinorUnits(reversedMinor),
    netCollections: fromMinorUnits(collectedMinor - refundedMinor - reversedMinor),
    totalOutstanding: fromMinorUnits(totalOutstandingMinor),
    byMethod: Array.from(byMethodMap.entries()).map(([method, v]) => ({
      method,
      count: v.count,
      total: fromMinorUnits(v.totalMinor),
    })),
    byProgramme: Array.from(progMap.entries()).map(([programme, v]) => ({
      programme,
      billed: fromMinorUnits(v.billedMinor),
      collected: fromMinorUnits(v.collectedMinor),
      outstanding: fromMinorUnits(v.outstandingMinor),
    })),
    topOutstanding: outstandingRows.slice(0, 25),
    generatedAt: new Date().toISOString(),
  };
}
