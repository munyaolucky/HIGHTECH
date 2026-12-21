import { jsPDF } from 'jspdf';

export interface FinancialSummaryMetrics {
  totalCollections: number;
  totalOutstanding: number;
  confirmedReceipts: number;
  pendingBankVerifications: number;
  pendingMpesaCallbacks: number;
  pendingPlans: number;
  pendingRefunds: number;
  pendingAdjustments?: number;
}

export interface FinancialSummaryPaymentRow {
  method: string;
  amount: number;
  status: string;
}

export interface FinancialSummaryTrendPoint {
  periodLabel: string;
  collections: number;
  outstandingBalance: number;
  paymentCount?: number;
}

export interface FinancialSummaryAgeingBucketData {
  totalOutstanding: number;
  debtorCount: number;
  bucket0To30: number;
  bucket31To60: number;
  bucket61To90: number;
  bucket90Plus: number;
}

export interface FinancialSummaryDebtorRow {
  studentRegNo: string;
  studentName: string;
  programme?: string | null;
  totalFees: number;
  totalPaid: number;
  outstandingBalance: number;
  daysOverdue: number;
  ageingBucket: string;
}

export interface FinancialSummaryFeeStructureRow {
  programmeName?: string | null;
  programmeCode?: string | null;
  programme?: string | null;
  termLabel?: string | null;
  academicYear?: string | null;
  totalFee: number;
  isActive?: boolean;
}

export interface FinancialSummaryPdfInput {
  metrics: FinancialSummaryMetrics;
  payments?: FinancialSummaryPaymentRow[];
  monthlyTrends?: FinancialSummaryTrendPoint[];
  ageingSummary?: FinancialSummaryAgeingBucketData | null;
  topDebtors?: FinancialSummaryDebtorRow[];
  feeStructures?: FinancialSummaryFeeStructureRow[];
  generatedBy?: string;
  generatedAt?: string;
  title?: string;
}

function cleanPdfText(value: unknown): string {
  return String(value ?? '')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function safeFinanceFilenameToken(value: string): string {
  return (
    cleanPdfText(value)
      .replace(/[^a-zA-Z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 32) || 'SUMMARY'
  );
}

export function buildFinancialSummaryFilename(asOfDate?: string): string {
  const token = safeFinanceFilenameToken(
    asOfDate || new Date().toISOString().slice(0, 10)
  );
  return `Administrative-Financial-Summary-${token}.pdf`;
}

function formatKes(amount: number): string {
  const rounded = Math.round(Number(amount) || 0);
  return `KES ${rounded.toLocaleString()}.00`;
}

function formatDateOnly(iso?: string | null): string {
  if (!iso) return new Date().toISOString().slice(0, 10);
  const cleaned = cleanPdfText(iso);
  if (/^\d{4}-\d{2}-\d{2}/.test(cleaned)) {
    return cleaned.slice(0, 10);
  }
  const parsed = Date.parse(cleaned);
  return Number.isFinite(parsed)
    ? new Date(parsed).toISOString().slice(0, 10)
    : new Date().toISOString().slice(0, 10);
}

function computeChannelBreakdown(payments: FinancialSummaryPaymentRow[]) {
  const map = new Map<string, { method: string; count: number; total: number }>();
  for (const p of payments) {
    if (String(p.status).toUpperCase() !== 'CONFIRMED') continue;
    const key = cleanPdfText(p.method || 'OTHER').toUpperCase() || 'OTHER';
    const existing = map.get(key) ?? { method: key, count: 0, total: 0 };
    existing.count += 1;
    existing.total += Math.max(0, Number(p.amount) || 0);
    map.set(key, existing);
  }
  return Array.from(map.values()).sort((a, b) => b.total - a.total);
}

export function buildFinancialSummaryPdfDocument(
  input: FinancialSummaryPdfInput
): jsPDF {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 36;
  const contentWidth = pageWidth - margin * 2;
  const reportDate = formatDateOnly(input.generatedAt);
  const metrics = input.metrics;
  const totalCollections = Math.max(0, Number(metrics.totalCollections) || 0);
  const totalOutstanding = Math.max(0, Number(metrics.totalOutstanding) || 0);
  const totalBilled = totalCollections + totalOutstanding;
  const collectionRate =
    totalBilled > 0 ? Math.round((totalCollections / totalBilled) * 1000) / 10 : 0;

  const payments = Array.isArray(input.payments) ? input.payments : [];
  const channelRows = computeChannelBreakdown(payments);
  const monthlyTrends = Array.isArray(input.monthlyTrends) ? input.monthlyTrends : [];
  const ageingSummary = input.ageingSummary ?? null;
  const topDebtors = Array.isArray(input.topDebtors) ? input.topDebtors.slice(0, 25) : [];
  const feeStructures = Array.isArray(input.feeStructures)
    ? input.feeStructures.slice(0, 18)
    : [];

  // Executive Header Banner
  doc.setFillColor(9, 44, 96); // #092C60
  doc.rect(0, 0, pageWidth, 86, 'F');
  doc.setFillColor(232, 180, 74); // #E8B44A
  doc.rect(0, 86, pageWidth, 4, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text(
    cleanPdfText(input.title || 'HI-TECH COLLEGE · ADMINISTRATIVE FINANCIAL SUMMARY'),
    margin,
    34
  );

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(
    'Executive Revenue Collections, Debtors Ageing Analysis & Pending Finance Queues',
    margin,
    53
  );

  doc.setFontSize(8);
  const headerMeta = [
    `Report Date: ${reportDate}`,
    `Confirmed Receipts: ${metrics.confirmedReceipts ?? 0}`,
    input.generatedBy ? `Prepared By: ${cleanPdfText(input.generatedBy)}` : 'Prepared By: Finance Office',
  ];
  doc.text(headerMeta.join('   |   '), margin, 70);

  let y = 108;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - 48) {
      doc.addPage();
      y = 42;
    }
  };

  // Executive KPI Strip (4 cards)
  const kpis = [
    {
      label: 'VERIFIED COLLECTIONS',
      value: formatKes(totalCollections),
      sub: `${metrics.confirmedReceipts ?? 0} official receipt(s)`,
      color: [5, 122, 85] as const,
    },
    {
      label: 'OUTSTANDING BALANCE',
      value: formatKes(totalOutstanding),
      sub: `${ageingSummary?.debtorCount ?? topDebtors.length} debtor account(s)`,
      color: [180, 83, 9] as const,
    },
    {
      label: 'COLLECTION RATE',
      value: `${collectionRate.toFixed(1)}%`,
      sub: `Of ${formatKes(totalBilled)} billed`,
      color: [9, 44, 96] as const,
    },
    {
      label: 'OPEN ACTION QUEUES',
      value: String(
        (metrics.pendingBankVerifications ?? 0) +
          (metrics.pendingMpesaCallbacks ?? 0) +
          (metrics.pendingPlans ?? 0) +
          (metrics.pendingRefunds ?? 0) +
          (metrics.pendingAdjustments ?? 0)
      ),
      sub: 'Pending staff review',
      color: [30, 41, 59] as const,
    },
  ];

  const gap = 8;
  const cardWidth = (contentWidth - gap * 3) / 4;
  kpis.forEach((kpi, idx) => {
    const x = margin + idx * (cardWidth + gap);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(203, 213, 225);
    doc.roundedRect(x, y, cardWidth, 62, 5, 5, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(100, 116, 139);
    doc.text(kpi.label, x + 9, y + 17);

    doc.setFontSize(9.5);
    doc.setTextColor(kpi.color[0], kpi.color[1], kpi.color[2]);
    doc.text(kpi.value, x + 9, y + 36);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(100, 116, 139);
    doc.text(kpi.sub, x + 9, y + 51);
  });

  y += 80;

  // Section 1: Payment Channel Breakdown
  ensureSpace(72);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(9, 44, 96);
  doc.text('1. CONFIRMED COLLECTIONS BY PAYMENT CHANNEL', margin, y);
  y += 9;

  if (channelRows.length === 0) {
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(margin, y, contentWidth, 32, 4, 4, 'FD');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text('No confirmed payment channel transactions recorded in this dataset.', margin + 10, y + 20);
    y += 46;
  } else {
    const channelSum = channelRows.reduce((s, r) => s + r.total, 0) || totalCollections || 1;
    doc.setFillColor(16, 45, 80);
    doc.rect(margin, y, contentWidth, 20, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.text('PAYMENT CHANNEL', margin + 8, y + 13);
    doc.text('TXN COUNT', margin + 230, y + 13, { align: 'right' });
    doc.text('TOTAL COLLECTED', margin + 390, y + 13, { align: 'right' });
    doc.text('SHARE %', pageWidth - margin - 8, y + 13, { align: 'right' });
    y += 20;

    channelRows.forEach((row, idx) => {
      ensureSpace(22);
      if (idx % 2 === 1) {
        doc.setFillColor(248, 250, 252);
        doc.rect(margin, y, contentWidth, 20, 'F');
      }
      doc.setDrawColor(226, 232, 240);
      doc.rect(margin, y, contentWidth, 20, 'D');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(15, 23, 42);
      doc.text(row.method.replace(/_/g, ' '), margin + 8, y + 13);
      doc.setFont('helvetica', 'normal');
      doc.text(String(row.count), margin + 230, y + 13, { align: 'right' });
      doc.text(formatKes(row.total), margin + 390, y + 13, { align: 'right' });
      doc.text(`${((row.total / channelSum) * 100).toFixed(1)}%`, pageWidth - margin - 8, y + 13, {
        align: 'right',
      });
      y += 20;
    });
    y += 16;
  }

  // Section 2: Operational Pending Queues
  ensureSpace(92);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(9, 44, 96);
  doc.text('2. OPERATIONAL APPROVAL & RECONCILIATION QUEUES', margin, y);
  y += 9;

  const queueItems = [
    ['Bank & Non-M-Pesa Verifications', metrics.pendingBankVerifications ?? 0],
    ['M-Pesa Callbacks Awaiting Confirmation', metrics.pendingMpesaCallbacks ?? 0],
    ['Payment Plans Pending Approval', metrics.pendingPlans ?? 0],
    ['Student Refund Requests Pending Review', metrics.pendingRefunds ?? 0],
    ['Fee Adjustments / Waivers Pending Approval', metrics.pendingAdjustments ?? 0],
  ] as const;

  doc.setFillColor(241, 245, 249);
  doc.setDrawColor(203, 213, 225);
  doc.rect(margin, y, contentWidth, 19, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(30, 41, 59);
  doc.text('QUEUE CATEGORY', margin + 8, y + 13);
  doc.text('PENDING ITEMS', pageWidth - margin - 8, y + 13, { align: 'right' });
  y += 19;

  queueItems.forEach(([label, count], idx) => {
    ensureSpace(20);
    if (idx % 2 === 1) {
      doc.setFillColor(248, 250, 252);
      doc.rect(margin, y, contentWidth, 19, 'F');
    }
    doc.setDrawColor(226, 232, 240);
    doc.rect(margin, y, contentWidth, 19, 'D');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(15, 23, 42);
    doc.text(label, margin + 8, y + 13);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(count > 0 ? 180 : 5, count > 0 ? 83 : 122, count > 0 ? 9 : 85);
    doc.text(String(count), pageWidth - margin - 8, y + 13, { align: 'right' });
    y += 19;
  });

  y += 16;

  // Section 3: Monthly Collection Trends
  if (monthlyTrends.length > 0) {
    ensureSpace(64);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(9, 44, 96);
    doc.text('3. MONTHLY COLLECTION TRENDS', margin, y);
    y += 9;

    doc.setFillColor(16, 45, 80);
    doc.rect(margin, y, contentWidth, 20, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.text('PERIOD', margin + 8, y + 13);
    doc.text('RECEIPTS', margin + 220, y + 13, { align: 'right' });
    doc.text('COLLECTIONS', margin + 375, y + 13, { align: 'right' });
    doc.text('OUTSTANDING BALANCE', pageWidth - margin - 8, y + 13, { align: 'right' });
    y += 20;

    monthlyTrends.forEach((pt, idx) => {
      ensureSpace(20);
      if (idx % 2 === 1) {
        doc.setFillColor(248, 250, 252);
        doc.rect(margin, y, contentWidth, 19, 'F');
      }
      doc.setDrawColor(226, 232, 240);
      doc.rect(margin, y, contentWidth, 19, 'D');
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(15, 23, 42);
      doc.text(cleanPdfText(pt.periodLabel), margin + 8, y + 13);
      doc.text(String(pt.paymentCount ?? '—'), margin + 220, y + 13, { align: 'right' });
      doc.setTextColor(5, 122, 85);
      doc.text(formatKes(pt.collections), margin + 375, y + 13, { align: 'right' });
      doc.setTextColor(180, 83, 9);
      doc.text(formatKes(pt.outstandingBalance), pageWidth - margin - 8, y + 13, {
        align: 'right',
      });
      y += 19;
    });
    y += 16;
  }

  // Section 4: Debtors Ageing Analysis
  if (ageingSummary) {
    ensureSpace(88);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(9, 44, 96);
    doc.text('4. DEBTORS AGEING SUMMARY', margin, y);
    y += 9;

    const bucketBase = Math.max(1, Number(ageingSummary.totalOutstanding) || totalOutstanding || 1);
    const buckets = [
      ['0 – 30 Days Overdue', ageingSummary.bucket0To30],
      ['31 – 60 Days Overdue', ageingSummary.bucket31To60],
      ['61 – 90 Days Overdue', ageingSummary.bucket61To90],
      ['90+ Days Overdue', ageingSummary.bucket90Plus],
    ] as const;

    const bw = (contentWidth - gap * 3) / 4;
    buckets.forEach(([label, amount], idx) => {
      const x = margin + idx * (bw + gap);
      doc.setFillColor(idx === 3 ? 254 : 248, idx === 3 ? 242 : 250, idx === 3 ? 242 : 252);
      doc.setDrawColor(idx === 3 ? 254 : 203, idx === 3 ? 202 : 213, idx === 3 ? 202 : 225);
      doc.roundedRect(x, y, bw, 50, 4, 4, 'FD');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.2);
      doc.setTextColor(71, 85, 105);
      doc.text(label, x + 8, y + 16);

      doc.setFontSize(8.5);
      doc.setTextColor(idx === 3 ? 185 : 15, idx === 3 ? 28 : 23, idx === 3 ? 28 : 42);
      doc.text(formatKes(amount), x + 8, y + 32);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7);
      doc.setTextColor(100, 116, 139);
      const share = ageingSummary.totalOutstanding > 0 ? (amount / bucketBase) * 100 : 0;
      doc.text(`${share.toFixed(1)}% of arrears`, x + 8, y + 43);
    });
    y += 66;
  }

  // Top Outstanding Debtor Accounts
  if (topDebtors.length > 0) {
    ensureSpace(58);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text(
      `TOP OUTSTANDING DEBTOR ACCOUNTS (${topDebtors.length}${
        ageingSummary && ageingSummary.debtorCount > topDebtors.length
          ? ` of ${ageingSummary.debtorCount}`
          : ''
      })`,
      margin,
      y
    );
    y += 8;

    const drawDebtorHeader = () => {
      doc.setFillColor(16, 45, 80);
      doc.rect(margin, y, contentWidth, 20, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.text('REG NO', margin + 6, y + 13);
      doc.text('STUDENT NAME', margin + 96, y + 13);
      doc.text('BILLED', margin + 275, y + 13, { align: 'right' });
      doc.text('PAID', margin + 355, y + 13, { align: 'right' });
      doc.text('BALANCE', margin + 440, y + 13, { align: 'right' });
      doc.text('AGEING', pageWidth - margin - 6, y + 13, { align: 'right' });
      y += 20;
    };

    drawDebtorHeader();
    topDebtors.forEach((d, idx) => {
      if (y + 20 > pageHeight - 48) {
        doc.addPage();
        y = 42;
        drawDebtorHeader();
      }
      if (idx % 2 === 1) {
        doc.setFillColor(248, 250, 252);
        doc.rect(margin, y, contentWidth, 19, 'F');
      }
      doc.setDrawColor(226, 232, 240);
      doc.rect(margin, y, contentWidth, 19, 'D');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(16, 45, 80);
      doc.text(cleanPdfText(d.studentRegNo).slice(0, 18), margin + 6, y + 13);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(15, 23, 42);
      doc.text(cleanPdfText(d.studentName).slice(0, 26), margin + 96, y + 13);
      doc.text(formatKes(d.totalFees), margin + 275, y + 13, { align: 'right' });
      doc.text(formatKes(d.totalPaid), margin + 355, y + 13, { align: 'right' });
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(180, 83, 9);
      doc.text(formatKes(d.outstandingBalance), margin + 440, y + 13, { align: 'right' });
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(71, 85, 105);
      doc.text(`${cleanPdfText(d.ageingBucket)}d (${d.daysOverdue}d)`, pageWidth - margin - 6, y + 13, {
        align: 'right',
      });
      y += 19;
    });
    y += 16;
  }

  // Section 5: Fee Structures Snapshot
  if (feeStructures.length > 0) {
    ensureSpace(58);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(9, 44, 96);
    doc.text('5. ACTIVE FEE STRUCTURES SNAPSHOT', margin, y);
    y += 9;

    doc.setFillColor(241, 245, 249);
    doc.setDrawColor(203, 213, 225);
    doc.rect(margin, y, contentWidth, 19, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(30, 41, 59);
    doc.text('PROGRAMME', margin + 8, y + 13);
    doc.text('TERM / YEAR', margin + 300, y + 13);
    doc.text('STATUS', margin + 410, y + 13);
    doc.text('TOTAL FEE', pageWidth - margin - 8, y + 13, { align: 'right' });
    y += 19;

    feeStructures.forEach((fs, idx) => {
      ensureSpace(20);
      if (idx % 2 === 1) {
        doc.setFillColor(248, 250, 252);
        doc.rect(margin, y, contentWidth, 19, 'F');
      }
      doc.setDrawColor(226, 232, 240);
      doc.rect(margin, y, contentWidth, 19, 'D');
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(15, 23, 42);
      const progLabel =
        cleanPdfText(fs.programmeName || fs.programme || fs.programmeCode) || 'Programme';
      doc.text(progLabel.slice(0, 44), margin + 8, y + 13);
      doc.text(
        cleanPdfText(fs.termLabel || fs.academicYear || 'Current Term').slice(0, 20),
        margin + 300,
        y + 13
      );
      doc.text(fs.isActive === false ? 'INACTIVE' : 'ACTIVE', margin + 410, y + 13);
      doc.setFont('helvetica', 'bold');
      doc.text(formatKes(fs.totalFee), pageWidth - margin - 8, y + 13, { align: 'right' });
      y += 19;
    });
  }

  // Page Footers
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p += 1) {
    doc.setPage(p);
    doc.setDrawColor(226, 232, 240);
    doc.line(margin, pageHeight - 36, pageWidth - margin, pageHeight - 36);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `HI-TECH College Finance Office · Confidential Administrative Summary (${reportDate})`,
      margin,
      pageHeight - 22
    );
    doc.text(`Page ${p} of ${totalPages}`, pageWidth - margin, pageHeight - 22, {
      align: 'right',
    });
  }

  return doc;
}

export function exportFinancialSummaryPdfBytes(
  input: FinancialSummaryPdfInput
): Uint8Array {
  return new Uint8Array(buildFinancialSummaryPdfDocument(input).output('arraybuffer'));
}

export function downloadFinancialSummaryPdf(
  input: FinancialSummaryPdfInput
): string {
  const doc = buildFinancialSummaryPdfDocument(input);
  const filename = buildFinancialSummaryFilename(input.generatedAt?.slice(0, 10));
  doc.save(filename);
  return filename;
}
