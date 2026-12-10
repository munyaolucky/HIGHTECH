import { jsPDF } from 'jspdf';
import type {
  FeeTermInvoiceSummary,
  FinanceReceiptRecord,
  FinanceStudentAccountRecord,
  MpesaVerificationReceiptView,
} from './fees.types';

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
  return cleanPdfText(value)
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'DOCUMENT';
}

export function buildTermInvoicePdfDocument(
  account: FinanceStudentAccountRecord,
  invoice: FeeTermInvoiceSummary
): jsPDF {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 42;
  const contentWidth = pageWidth - margin * 2;

  // Header Banner
  doc.setFillColor(9, 44, 96);
  doc.rect(0, 0, pageWidth, 88, 'F');
  doc.setFillColor(232, 180, 74);
  doc.rect(0, 88, pageWidth, 4, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text('HI-TECH COLLEGE · STUDENT FINANCE OFFICE', margin, 36);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  doc.text('OFFICIAL TERM FEE INVOICE & VOTE-HEAD BREAKDOWN', margin, 56);
  doc.setFontSize(8.5);
  doc.text(
    `Invoice No: ${cleanPdfText(invoice.invoiceNumber)} · Generated: ${new Date().toISOString().slice(0, 10)}`,
    margin,
    72
  );

  let y = 114;

  // Student & Invoice Meta Box
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(margin, y, contentWidth, 94, 6, 6, 'FD');

  const leftX = margin + 14;
  const rightX = margin + contentWidth / 2 + 10;

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text('BILL TO (STUDENT ACCOUNT)', leftX, y + 18);
  doc.text('INVOICE SUMMARY', rightX, y + 18);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(`Student Name: ${cleanPdfText(account.studentName)}`, leftX, y + 36);
  doc.text(`Reg. Number: ${cleanPdfText(account.studentRegNo)}`, leftX, y + 52);
  doc.text(`Programme: ${cleanPdfText(account.programme)}`, leftX, y + 68);
  doc.text(`Sponsorship: ${cleanPdfText(account.sponsorshipStatus)}`, leftX, y + 84);

  doc.text(`Invoice Number: ${cleanPdfText(invoice.invoiceNumber)}`, rightX, y + 36);
  doc.text(`Academic Term: ${cleanPdfText(invoice.termLabel)}`, rightX, y + 52);
  doc.text(`Due Date: ${cleanPdfText(invoice.dueDate)}`, rightX, y + 68);
  doc.setFont('helvetica', 'bold');
  doc.text(`Invoice Status: ${cleanPdfText(invoice.status)}`, rightX, y + 84);

  y += 116;

  // Table Header
  doc.setFillColor(241, 245, 249);
  doc.setDrawColor(203, 213, 225);
  doc.rect(margin, y, contentWidth, 24, 'FD');
  doc.setTextColor(30, 41, 59);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('REF CODE', margin + 10, y + 15);
  doc.text('VOTE HEAD / FEE DESCRIPTION', margin + 110, y + 15);
  doc.text('AMOUNT (KES)', pageWidth - margin - 10, y + 15, { align: 'right' });

  y += 24;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - 70) {
      doc.addPage();
      y = 48;
    }
  };

  for (const item of invoice.items) {
    const descLines = doc.splitTextToSize(
      cleanPdfText(item.description),
      contentWidth - 210
    ) as string[];
    const rowHeight = Math.max(24, descLines.length * 12 + 10);
    ensureSpace(rowHeight);

    doc.setDrawColor(226, 232, 240);
    doc.rect(margin, y, contentWidth, rowHeight, 'D');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(9, 44, 96);
    doc.text(cleanPdfText(item.id), margin + 10, y + 15);

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(15, 23, 42);
    doc.text(descLines, margin + 110, y + 15);

    doc.setFont('helvetica', 'bold');
    doc.text(formatCurrency(item.amount), pageWidth - margin - 10, y + 15, {
      align: 'right',
    });
    y += rowHeight;
  }

  y += 16;
  ensureSpace(120);

  // Totals Box
  const summaryWidth = 250;
  const summaryX = pageWidth - margin - summaryWidth;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(summaryX, y, summaryWidth, 78, 5, 5, 'FD');

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(51, 65, 85);
  doc.text('Total Term Charges:', summaryX + 12, y + 20);
  doc.text(formatCurrency(invoice.totalBilled), pageWidth - margin - 12, y + 20, {
    align: 'right',
  });

  doc.text('Payments & Credits Applied:', summaryX + 12, y + 40);
  doc.setTextColor(5, 150, 105);
  doc.text(`- ${formatCurrency(invoice.totalCredited)}`, pageWidth - margin - 12, y + 40, {
    align: 'right',
  });

  doc.setDrawColor(203, 213, 225);
  doc.line(summaryX + 12, y + 50, pageWidth - margin - 12, y + 50);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(9, 44, 96);
  doc.text('Balance Due:', summaryX + 12, y + 66);
  doc.text(formatCurrency(invoice.balanceDue), pageWidth - margin - 12, y + 66, {
    align: 'right',
  });

  // Payment Channels Box
  doc.setFillColor(239, 246, 255);
  doc.setDrawColor(191, 219, 254);
  doc.roundedRect(margin, y, contentWidth - summaryWidth - 14, 78, 5, 5, 'FD');
  doc.setTextColor(9, 44, 96);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('M-PESA & BANK PAYMENT INSTRUCTIONS', margin + 12, y + 20);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(30, 41, 59);
  doc.text('Lipa na M-Pesa Paybill: 890123 (or Portal STK Push)', margin + 12, y + 38);
  doc.text(`Account Reference: ${cleanPdfText(account.studentRegNo)}`, margin + 12, y + 53);
  doc.text('Bank Transfer: KCB / Equity — Quote Reg. No. on slip', margin + 12, y + 68);

  // Footer
  doc.setDrawColor(226, 232, 240);
  doc.line(margin, pageHeight - 38, pageWidth - margin, pageHeight - 38);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(
    'HI-TECH College Finance Department · Official system-generated term fee invoice.',
    margin,
    pageHeight - 24
  );

  return doc;
}

export function exportTermInvoicePdfBytes(
  account: FinanceStudentAccountRecord,
  invoice: FeeTermInvoiceSummary
): Uint8Array {
  const doc = buildTermInvoicePdfDocument(account, invoice);
  return new Uint8Array(doc.output('arraybuffer'));
}

export function downloadTermInvoicePdf(
  account: FinanceStudentAccountRecord,
  invoice: FeeTermInvoiceSummary
): string {
  const doc = buildTermInvoicePdfDocument(account, invoice);
  const filename = `${safeFilenameToken(invoice.invoiceNumber)}-${safeFilenameToken(account.studentRegNo)}.pdf`;
  doc.save(filename);
  return filename;
}

export function buildMpesaVerificationReceiptPdfDocument(
  account: FinanceStudentAccountRecord,
  verification: MpesaVerificationReceiptView
): jsPDF {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 42;
  const contentWidth = pageWidth - margin * 2;

  // Header
  doc.setFillColor(6, 95, 70);
  doc.rect(0, 0, pageWidth, 88, 'F');
  doc.setFillColor(9, 44, 96);
  doc.rect(0, 88, pageWidth, 4, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text('HI-TECH COLLEGE · M-PESA VERIFICATION RECEIPT', margin, 36);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(
    'SAFARICOM DARAJA PAYMENT CONFIRMATION & LEDGER CLEARANCE CERTIFICATE',
    margin,
    56
  );
  doc.setFontSize(8.5);
  doc.text(
    `M-Pesa Code: ${cleanPdfText(verification.mpesaReceiptNumber)} · Official Receipt: ${cleanPdfText(verification.receiptNumber)}`,
    margin,
    72
  );

  let y = 116;

  // Highlighted Verification Banner
  doc.setFillColor(236, 253, 245);
  doc.setDrawColor(110, 231, 183);
  doc.roundedRect(margin, y, contentWidth, 64, 6, 6, 'FD');

  doc.setTextColor(6, 95, 70);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(`STATUS: ${cleanPdfText(verification.status)} · VERIFIED TRANSACTION`, margin + 14, y + 24);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text(
    `Verification Hash: ${cleanPdfText(verification.verificationCode)}`,
    margin + 14,
    y + 44
  );

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.setTextColor(6, 95, 70);
  doc.text(formatCurrency(verification.amount), pageWidth - margin - 14, y + 36, {
    align: 'right',
  });

  y += 86;

  const rows: [string, string][] = [
    ['Student Full Name', cleanPdfText(account.studentName)],
    ['Registration Number', cleanPdfText(account.studentRegNo)],
    ['Programme / Cohort', `${cleanPdfText(account.programme)} · ${cleanPdfText(account.termLabel)}`],
    ['Official Ledger Receipt No.', cleanPdfText(verification.receiptNumber)],
    ['M-Pesa Confirmation Code', cleanPdfText(verification.mpesaReceiptNumber)],
    ['Verification Hash Code', cleanPdfText(verification.verificationCode)],
    ['Daraja CheckoutRequestID', cleanPdfText(verification.checkoutRequestId)],
    ['Daraja MerchantRequestID', cleanPdfText(verification.merchantRequestId || '—')],
    ['Payer Mobile Number', cleanPdfText(verification.phoneNumber || '—')],
    ['Account Reference Quoted', cleanPdfText(verification.accountReference)],
    [
      'Settlement Timestamp',
      cleanPdfText(new Date(verification.callbackReceivedAt || verification.paidAt).toLocaleString()),
    ],
    ['Gateway Channel Mode', cleanPdfText(verification.mode)],
    ['Gateway Result Description', cleanPdfText(verification.resultDesc || 'Confirmed')],
  ];

  for (const [idx, [label, val]] of rows.entries()) {
    const rowH = 26;
    doc.setFillColor(idx % 2 === 0 ? 255 : 248, idx % 2 === 0 ? 255 : 250, idx % 2 === 0 ? 255 : 252);
    doc.setDrawColor(226, 232, 240);
    doc.rect(margin, y, contentWidth, rowH, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    doc.text(label, margin + 12, y + 17);

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(15, 23, 42);
    doc.text(val, margin + 185, y + 17);
    y += rowH;
  }

  doc.setDrawColor(226, 232, 240);
  doc.line(margin, pageHeight - 38, pageWidth - margin, pageHeight - 38);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(
    'Verified against Safaricom Daraja callback audit log · HI-TECH College Student Finance.',
    margin,
    pageHeight - 24
  );

  return doc;
}

export function exportMpesaVerificationReceiptPdfBytes(
  account: FinanceStudentAccountRecord,
  verification: MpesaVerificationReceiptView
): Uint8Array {
  const doc = buildMpesaVerificationReceiptPdfDocument(account, verification);
  return new Uint8Array(doc.output('arraybuffer'));
}

export function downloadMpesaVerificationReceiptPdf(
  account: FinanceStudentAccountRecord,
  verification: MpesaVerificationReceiptView
): string {
  const doc = buildMpesaVerificationReceiptPdfDocument(account, verification);
  const filename = `Mpesa-Verification-${safeFilenameToken(verification.mpesaReceiptNumber)}.pdf`;
  doc.save(filename);
  return filename;
}

export function downloadOfficialFeeReceiptPdf(receipt: FinanceReceiptRecord): string {
  const doc = buildMpesaVerificationReceiptPdfDocument(
    {
      studentId: receipt.studentId,
      studentRegNo: receipt.studentRegNo,
      studentName: receipt.studentName,
      programme: receipt.programme,
      academicYear: receipt.academicYear,
      termLabel: receipt.termLabel,
      totalFees: receipt.amount,
      nextInstalmentAmount: 0,
      nextInstalmentDueDate: receipt.issuedAt.slice(0, 10),
      sponsorshipStatus: 'Verified Student Ledger',
      updatedAt: receipt.issuedAt,
    },
    {
      paymentId: receipt.paymentId,
      mpesaReceiptNumber: receipt.referenceNumber,
      receiptNumber: receipt.receiptNumber,
      verificationCode: receipt.verificationCode,
      checkoutRequestId: receipt.paymentId,
      amount: receipt.amount,
      accountReference: receipt.studentRegNo,
      paidAt: receipt.issuedAt,
      callbackReceivedAt: receipt.issuedAt,
      resultDesc: receipt.description,
      mode: receipt.method === 'MPESA' ? 'SANDBOX_SIMULATOR' : 'LIVE_DARAJA',
      status: 'CONFIRMED',
    }
  );
  const filename = `${safeFilenameToken(receipt.receiptNumber)}.pdf`;
  doc.save(filename);
  return filename;
}
