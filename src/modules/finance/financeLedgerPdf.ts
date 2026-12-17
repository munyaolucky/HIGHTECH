import { jsPDF } from 'jspdf';
import type { StaffStudentFeeLedger } from '../student/fees/fees.types';

function cleanPdfText(value: unknown): string {
  return String(value ?? '')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function formatCurrency(amount: number): string {
  return `KES ${Math.round(Number(amount) || 0).toLocaleString()}.00`;
}

function safeFilenameToken(value: string): string {
  return (
    cleanPdfText(value)
      .replace(/[^a-zA-Z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'LEDGER'
  );
}

export interface ItemizedLedgersPdfOptions {
  ledgers: StaffStudentFeeLedger[];
  title?: string;
  subtitle?: string;
  generatedBy?: string;
}

export function buildItemizedLedgersPdfDocument(options: ItemizedLedgersPdfOptions): jsPDF {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 36;
  const contentWidth = pageWidth - margin * 2;
  const ledgers = options.ledgers ?? [];

  const totalBilledAll = ledgers.reduce((sum, l) => sum + (Number(l.totalBilled) || 0), 0);
  const totalPaidAll = ledgers.reduce((sum, l) => sum + (Number(l.totalPaid) || 0), 0);
  const totalOutstandingAll = ledgers.reduce(
    (sum, l) => sum + (Number(l.outstandingBalance) || 0),
    0
  );

  // Header Banner
  doc.setFillColor(9, 44, 96);
  doc.rect(0, 0, pageWidth, 86, 'F');
  doc.setFillColor(232, 180, 74);
  doc.rect(0, 86, pageWidth, 4, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15.5);
  doc.text(
    cleanPdfText(options.title || 'HIGHTECH COLLEGE · ITEMIZED STUDENT FEE LEDGERS STATEMENT'),
    margin,
    34
  );

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(
    cleanPdfText(
      options.subtitle ||
        'Audited Tuition Charges, Confirmed Fee Collections & Running Student Balances'
    ),
    margin,
    53
  );

  doc.setFontSize(8.5);
  doc.text(
    `Accounts Included: ${ledgers.length} · Printed: ${new Date().toISOString().slice(0, 10)}${
      options.generatedBy ? ` · Officer: ${cleanPdfText(options.generatedBy)}` : ''
    }`,
    margin,
    70
  );

  let y = 108;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - 48) {
      doc.addPage();
      y = 42;
    }
  };

  // Institutional Summary Strip
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(margin, y, contentWidth, 58, 6, 6, 'FD');

  const boxColWidth = contentWidth / 4;
  const labels = [
    ['LEDGER ACCOUNTS', `${ledgers.length} Student(s)`],
    ['TOTAL BILLED FEES', formatCurrency(totalBilledAll)],
    ['VERIFIED COLLECTIONS', formatCurrency(totalPaidAll)],
    ['NET OUTSTANDING', formatCurrency(totalOutstandingAll)],
  ] as const;

  labels.forEach(([label, value], idx) => {
    const x = margin + 12 + boxColWidth * idx;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(label, x, y + 20);

    doc.setFontSize(10);
    if (idx === 2) {
      doc.setTextColor(5, 150, 105);
    } else if (idx === 3) {
      doc.setTextColor(180, 83, 9);
    } else {
      doc.setTextColor(9, 44, 96);
    }
    doc.text(value, x, y + 40);
  });

  y += 74;

  if (ledgers.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(100, 116, 139);
    doc.text(
      'No student fee ledger records were available in the finance database at the time of export.',
      margin,
      y + 18
    );
    return doc;
  }

  const drawLedgerTableHeader = () => {
    doc.setFillColor(241, 245, 249);
    doc.setDrawColor(203, 213, 225);
    doc.rect(margin, y, contentWidth, 20, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(30, 41, 59);
    doc.text('DATE', margin + 6, y + 13);
    doc.text('REF / RECEIPT', margin + 62, y + 13);
    doc.text('ITEMIZED DESCRIPTION', margin + 144, y + 13);
    doc.text('DEBIT', margin + 372, y + 13, { align: 'right' });
    doc.text('CREDIT', margin + 440, y + 13, { align: 'right' });
    doc.text('BALANCE', pageWidth - margin - 6, y + 13, { align: 'right' });
    y += 20;
  };

  for (const ledger of ledgers) {
    ensureSpace(88);

    // Student Account Header Card
    doc.setFillColor(239, 246, 255);
    doc.setDrawColor(191, 219, 254);
    doc.roundedRect(margin, y, contentWidth, 42, 4, 4, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(9, 44, 96);
    doc.text(
      `${cleanPdfText(ledger.studentName)} (${cleanPdfText(ledger.studentRegNo)})`,
      margin + 10,
      y + 16
    );

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(51, 65, 85);
    doc.text(
      `${cleanPdfText(ledger.programme)} · ${cleanPdfText(ledger.termLabel)} · ${cleanPdfText(
        ledger.sponsorshipStatus
      )}`,
      margin + 10,
      y + 32
    );

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(9, 44, 96);
    doc.text(
      `Billed: ${formatCurrency(ledger.totalBilled)}   Paid: ${formatCurrency(
        ledger.totalPaid
      )}   Due: ${formatCurrency(ledger.outstandingBalance)}`,
      pageWidth - margin - 10,
      y + 16,
      { align: 'right' }
    );

    y += 46;
    drawLedgerTableHeader();

    if (ledger.entries.length === 0) {
      ensureSpace(22);
      doc.setDrawColor(226, 232, 240);
      doc.rect(margin, y, contentWidth, 20, 'D');
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text('No posted charges or payment entries on this account.', margin + 8, y + 13);
      y += 28;
      continue;
    }

    for (const row of ledger.entries) {
      const descText = row.channelLabel
        ? `${row.description} [${row.channelLabel}]`
        : `${row.description} [${row.category}]`;
      const descLines = doc.splitTextToSize(cleanPdfText(descText), 174) as string[];
      const rowHeight = Math.max(20, descLines.length * 10 + 8);

      if (y + rowHeight > pageHeight - 48) {
        doc.addPage();
        y = 42;
        drawLedgerTableHeader();
      }

      doc.setDrawColor(226, 232, 240);
      doc.rect(margin, y, contentWidth, rowHeight, 'D');

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(51, 65, 85);
      doc.text(cleanPdfText(String(row.date).slice(0, 10)), margin + 6, y + 13);

      doc.setFont('helvetica', 'bold');
      doc.setTextColor(9, 44, 96);
      doc.text(cleanPdfText(row.reference).slice(0, 16), margin + 62, y + 13);

      doc.setFont('helvetica', 'normal');
      doc.setTextColor(15, 23, 42);
      doc.text(descLines, margin + 144, y + 13);

      doc.text(
        row.debit > 0 ? Math.round(row.debit).toLocaleString() : '—',
        margin + 372,
        y + 13,
        { align: 'right' }
      );
      doc.setTextColor(5, 150, 105);
      doc.text(
        row.credit > 0 ? Math.round(row.credit).toLocaleString() : '—',
        margin + 440,
        y + 13,
        { align: 'right' }
      );
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(15, 23, 42);
      doc.text(
        Math.round(row.runningBalance).toLocaleString(),
        pageWidth - margin - 6,
        y + 13,
        { align: 'right' }
      );

      y += rowHeight;
    }

    y += 16;
  }

  // Footer across all pages
  const totalPages = doc.getNumberOfPages();
  for (let pageIdx = 1; pageIdx <= totalPages; pageIdx += 1) {
    doc.setPage(pageIdx);
    doc.setDrawColor(226, 232, 240);
    doc.line(margin, pageHeight - 32, pageWidth - margin, pageHeight - 32);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      'HIGHTECH COLLEGE Finance Office · Official Itemized Fee Ledger Statement',
      margin,
      pageHeight - 18
    );
    doc.text(`Page ${pageIdx} of ${totalPages}`, pageWidth - margin, pageHeight - 18, {
      align: 'right',
    });
  }

  return doc;
}

export function exportItemizedLedgersPdfBytes(options: ItemizedLedgersPdfOptions): Uint8Array {
  const doc = buildItemizedLedgersPdfDocument(options);
  return new Uint8Array(doc.output('arraybuffer'));
}

export function downloadItemizedLedgersPdf(
  options: ItemizedLedgersPdfOptions & { filenamePrefix?: string }
): string {
  const doc = buildItemizedLedgersPdfDocument(options);
  const singleToken =
    options.ledgers.length === 1
      ? safeFilenameToken(options.ledgers[0].studentRegNo)
      : `${options.ledgers.length}-ACCOUNTS`;
  const prefix = safeFilenameToken(options.filenamePrefix || 'HITECH-ITEMIZED-FEE-LEDGER');
  const filename = `${prefix}-${singleToken}-${new Date().toISOString().slice(0, 10)}.pdf`;
  doc.save(filename);
  return filename;
}
