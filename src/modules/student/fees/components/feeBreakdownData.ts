import type { StudentFeeStatementDto } from '../fees.types';

export interface FeeCategoryDatum {
  category: string;
  billed: number;
  paid: number;
  color: string;
}

export interface FeeBalanceDatum {
  name: string;
  value: number;
  percent: number;
  color: string;
}

export interface FeePaymentChannelDatum {
  channel: string;
  amount: number;
  count: number;
  color: string;
}

export interface FeeBreakdownSummary {
  categories: FeeCategoryDatum[];
  paidVsBalance: FeeBalanceDatum[];
  paymentChannels: FeePaymentChannelDatum[];
  totalBilled: number;
  totalPaid: number;
  outstandingBalance: number;
  settlementPercent: number;
  hasData: boolean;
}

const CATEGORY_COLORS: Record<string, string> = {
  Tuition: '#102D50',
  Examination: '#1769AA',
  Registration: '#047857',
  Library: '#D97706',
  'Lab & ICT': '#2563EB',
  Activity: '#7C3AED',
  Payments: '#047857',
  Credits: '#0D9488',
  Other: '#64748B',
};

const CHANNEL_COLORS = ['#047857', '#1769AA', '#102D50', '#D97706', '#B83232'];

function classifyChargeCategory(rawCategory?: string, description = ''): string {
  const haystack = `${rawCategory ?? ''} ${description}`.toLowerCase();
  if (haystack.includes('tuition') || haystack.includes('course fee')) return 'Tuition';
  if (haystack.includes('exam') || haystack.includes('cdacc') || haystack.includes('knec') || haystack.includes('assessment')) {
    return 'Examination';
  }
  if (haystack.includes('registration') || haystack.includes('admission') || haystack.includes('student id')) {
    return 'Registration';
  }
  if (haystack.includes('library')) return 'Library';
  if (haystack.includes('lab') || haystack.includes('ict') || haystack.includes('computer') || haystack.includes('practical')) {
    return 'Lab & ICT';
  }
  if (haystack.includes('activity') || haystack.includes('sport') || haystack.includes('union') || haystack.includes('welfare')) {
    return 'Activity';
  }
  if (rawCategory && rawCategory.trim()) {
    return rawCategory.trim().replace(/\b\w/g, (ch) => ch.toUpperCase());
  }
  return 'Other';
}

function classifyPaymentChannel(channelLabel?: string, paymentMethod?: string, description = ''): string {
  const haystack = `${channelLabel ?? ''} ${paymentMethod ?? ''} ${description}`.toLowerCase();
  if (haystack.includes('mpesa') || haystack.includes('m-pesa') || haystack.includes('daraja')) return 'M-Pesa';
  if (haystack.includes('airtel')) return 'Airtel Money';
  if (haystack.includes('bank') || haystack.includes('rtgs') || haystack.includes('eft')) return 'Bank Transfer';
  if (haystack.includes('card') || haystack.includes('visa') || haystack.includes('mastercard')) return 'Card';
  if (haystack.includes('helb') || haystack.includes('bursary') || haystack.includes('sponsor') || haystack.includes('scholarship')) {
    return 'Sponsorship / HELB';
  }
  if (haystack.includes('cash')) return 'Cash';
  if (haystack.includes('cheque')) return 'Cheque';
  return channelLabel?.trim() || 'Other Payment';
}

/**
 * Pure aggregator that derives all chart series directly from real student
 * fee statement records (term invoice vote heads + ledger entries).
 */
export function buildFeeBreakdownData(statement: StudentFeeStatementDto): FeeBreakdownSummary {
  const categoryMap = new Map<string, { billed: number; paid: number }>();

  const termInvoiceItems = (statement.termInvoices ?? []).flatMap((inv) => inv.items ?? []);

  if (termInvoiceItems.length > 0) {
    for (const item of termInvoiceItems) {
      if (item.amount <= 0) continue;
      const key = classifyChargeCategory(item.category, item.description);
      const curr = categoryMap.get(key) ?? { billed: 0, paid: 0 };
      curr.billed += item.amount;
      categoryMap.set(key, curr);
    }
  } else {
    for (const row of statement.entries) {
      if (row.debit > 0) {
        const key = classifyChargeCategory(undefined, row.description);
        const curr = categoryMap.get(key) ?? { billed: 0, paid: 0 };
        curr.billed += row.debit;
        categoryMap.set(key, curr);
      }
    }
  }

  let totalCreditsFromLedger = 0;
  const channelMap = new Map<string, { amount: number; count: number }>();

  for (const row of statement.entries) {
    if (row.credit > 0) {
      totalCreditsFromLedger += row.credit;
      if (row.entryType === 'CREDIT') {
        const curr = categoryMap.get('Credits') ?? { billed: 0, paid: 0 };
        curr.paid += row.credit;
        categoryMap.set('Credits', curr);
      } else {
        const curr = categoryMap.get('Payments') ?? { billed: 0, paid: 0 };
        curr.paid += row.credit;
        categoryMap.set('Payments', curr);

        const channel = classifyPaymentChannel(row.channelLabel, row.paymentMethod, row.description);
        const chCurr = channelMap.get(channel) ?? { amount: 0, count: 0 };
        chCurr.amount += row.credit;
        chCurr.count += 1;
        channelMap.set(channel, chCurr);
      }
    }
  }

  const totalBilled = Math.max(
    0,
    Number.isFinite(statement.totalFees) && statement.totalFees > 0
      ? statement.totalFees
      : Array.from(categoryMap.values()).reduce((sum, v) => sum + v.billed, 0)
  );
  const totalPaid = Math.max(
    0,
    Number.isFinite(statement.totalPaid) && statement.totalPaid >= 0
      ? statement.totalPaid
      : totalCreditsFromLedger
  );
  const outstandingBalance = Math.max(
    0,
    Number.isFinite(statement.outstandingBalance)
      ? statement.outstandingBalance
      : Math.max(0, totalBilled - totalPaid)
  );

  const denominator = totalPaid + outstandingBalance;
  const settlementPercent =
    totalBilled > 0
      ? Math.min(100, Math.round((totalPaid / totalBilled) * 100))
      : denominator > 0
      ? Math.min(100, Math.round((totalPaid / denominator) * 100))
      : 0;

  const categories: FeeCategoryDatum[] = Array.from(categoryMap.entries())
    .map(([category, totals]) => ({
      category,
      billed: Math.round(totals.billed),
      paid: Math.round(totals.paid),
      color: CATEGORY_COLORS[category] ?? '#1769AA',
    }))
    .sort((a, b) => Math.max(b.billed, b.paid) - Math.max(a.billed, a.paid));

  const paidVsBalance: FeeBalanceDatum[] = [];
  if (totalPaid > 0) {
    paidVsBalance.push({
      name: 'Paid & Credits',
      value: Math.round(totalPaid),
      percent: denominator > 0 ? Math.round((totalPaid / denominator) * 100) : 0,
      color: '#047857',
    });
  }
  if (outstandingBalance > 0) {
    paidVsBalance.push({
      name: 'Balance Due',
      value: Math.round(outstandingBalance),
      percent: denominator > 0 ? Math.round((outstandingBalance / denominator) * 100) : 0,
      color: '#B83232',
    });
  }

  const paymentChannels: FeePaymentChannelDatum[] = Array.from(channelMap.entries())
    .map(([channel, stats], idx) => ({
      channel,
      amount: Math.round(stats.amount),
      count: stats.count,
      color: CHANNEL_COLORS[idx % CHANNEL_COLORS.length],
    }))
    .sort((a, b) => b.amount - a.amount);

  return {
    categories,
    paidVsBalance,
    paymentChannels,
    totalBilled: Math.round(totalBilled),
    totalPaid: Math.round(totalPaid),
    outstandingBalance: Math.round(outstandingBalance),
    settlementPercent,
    hasData: totalBilled > 0 || totalPaid > 0 || statement.entries.length > 0,
  };
}
