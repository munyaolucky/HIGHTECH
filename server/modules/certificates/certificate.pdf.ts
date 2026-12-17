import fs from 'node:fs';
import path from 'node:path';
import { jsPDF } from 'jspdf';
import QRCode from 'qrcode';
import { computeDocumentSha256 } from '../../../src/modules/certification/certificates/certificate.security.ts';
import { resolveCertificateTemplate } from '../../../src/modules/certification/certificates/certificate.template.ts';
import type { CertificateType } from '../../../src/modules/certification/certificates/certificate.types.ts';

const LOGO_FILE_PATH = path.resolve(
  process.cwd(),
  'public/assets/aistudio/Copy_of_Hightech_Graduation_Party_Invitation__Edited__e2aeb36c.png'
);
let cachedLogoDataUri: string | null | undefined;

function getCollegeLogoDataUri(): string | null {
  if (cachedLogoDataUri !== undefined) return cachedLogoDataUri;
  try {
    const raw = fs.readFileSync(LOGO_FILE_PATH);
    cachedLogoDataUri = `data:image/png;base64,${raw.toString('base64')}`;
  } catch {
    cachedLogoDataUri = null;
  }
  return cachedLogoDataUri;
}

export interface CertificatePdfInput {
  certificateNumber: string;
  certificateType: CertificateType;
  templateId?: string | null;
  studentName: string;
  qualificationName: string;
  awardingBodyName?: string | null;
  awardClassification?: string | null;
  completionDate?: Date | string | null;
  issueDate?: Date | string | null;
  verificationUrl: string;
  isDraftPreview?: boolean;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) || 16;
  const g = parseInt(clean.slice(2, 4), 16) || 45;
  const b = parseInt(clean.slice(4, 6), 16) || 80;
  return [r, g, b];
}

function formatShortDate(value: Date | string | null | undefined): string {
  if (!value) return 'Pending Issue Date';
  const d = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(d.getTime())) return 'Pending Issue Date';
  return new Intl.DateTimeFormat('en-KE', {
    timeZone: 'Africa/Nairobi',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(d);
}

/**
 * Generates an official A4 landscape HIGHTECH COLLEGE certificate PDF with an embedded QR code
 * pointing to the public verification endpoint and returns the PDF bytes + SHA-256 hash.
 */
export async function generateCertificatePdf(
  input: CertificatePdfInput
): Promise<{ buffer: Buffer; documentHash: string }> {
  const template = resolveCertificateTemplate(input.templateId, input.certificateType);
  const doc = new jsPDF({
    orientation: template.orientation,
    unit: 'mm',
    format: template.pageSize,
  });

  const pageW = doc.internal.pageSize.getWidth(); // 297
  const pageH = doc.internal.pageSize.getHeight(); // 210
  const [pr, pg, pb] = hexToRgb(template.primaryHex);
  const [ar, ag, ab] = hexToRgb(template.accentHex);

  // Subtle parchment background
  doc.setFillColor(250, 248, 243);
  doc.rect(0, 0, pageW, pageH, 'F');

  // Double ceremonial border
  doc.setDrawColor(pr, pg, pb);
  doc.setLineWidth(2.6);
  doc.rect(10, 10, pageW - 20, pageH - 20);

  doc.setDrawColor(ar, ag, ab);
  doc.setLineWidth(0.9);
  doc.rect(14.5, 14.5, pageW - 29, pageH - 29);

  // Corner accent squares
  doc.setFillColor(ar, ag, ab);
  const corner = 4;
  doc.rect(10, 10, corner, corner, 'F');
  doc.rect(pageW - 10 - corner, 10, corner, corner, 'F');
  doc.rect(10, pageH - 10 - corner, corner, corner, 'F');
  doc.rect(pageW - 10 - corner, pageH - 10 - corner, corner, corner, 'F');

  // Draft watermark if generated prior to issuance
  if (input.isDraftPreview) {
    doc.setTextColor(215, 220, 228);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(46);
    doc.text('NOT YET ISSUED', pageW / 2, pageH / 2 + 6, {
      align: 'center',
      angle: 22,
    });
  }

  // Header institutional logo (falls back to emblem circle if asset unavailable)
  const logoDataUri = getCollegeLogoDataUri();
  if (logoDataUri) {
    const logoH = 16.5;
    const logoW = logoH * (139 / 95);
    const logoX = pageW / 2 - logoW / 2;
    const logoY = 18.5;
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(logoX - 2.5, logoY - 1.5, logoW + 5, logoH + 3, 2, 2, 'F');
    doc.setDrawColor(ar, ag, ab);
    doc.setLineWidth(0.35);
    doc.roundedRect(logoX - 2.5, logoY - 1.5, logoW + 5, logoH + 3, 2, 2, 'S');
    doc.addImage(logoDataUri, 'PNG', logoX, logoY, logoW, logoH);
  } else {
    doc.setFillColor(pr, pg, pb);
    doc.circle(pageW / 2, 32, 9.5, 'F');
    doc.setDrawColor(ar, ag, ab);
    doc.setLineWidth(0.7);
    doc.circle(pageW / 2, 32, 8, 'S');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.text('HCA', pageW / 2, 33.4, { align: 'center' });
  }

  // Institution title
  doc.setTextColor(pr, pg, pb);
  doc.setFont('times', 'bold');
  doc.setFontSize(26);
  doc.text(template.headerTitle, pageW / 2, 51, { align: 'center' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  doc.text(template.subtitle.toUpperCase(), pageW / 2, 58, { align: 'center' });

  // Gold horizontal rule
  doc.setDrawColor(ar, ag, ab);
  doc.setLineWidth(0.8);
  doc.line(pageW / 2 - 48, 63, pageW / 2 + 48, 63);

  // Conferral preamble
  doc.setFont('times', 'italic');
  doc.setFontSize(12);
  doc.setTextColor(51, 65, 85);
  doc.text('This is to certify that', pageW / 2, 75, { align: 'center' });

  // Graduate full name
  doc.setFont('times', 'bold');
  doc.setFontSize(28);
  doc.setTextColor(pr, pg, pb);
  const nameLines = doc.splitTextToSize(input.studentName.trim() || 'Graduate Name', 220);
  doc.text(nameLines, pageW / 2, 89, { align: 'center' });

  const afterNameY = 89 + (nameLines.length - 1) * 10 + 10;

  // Statement
  doc.setFont('times', 'normal');
  doc.setFontSize(11.5);
  doc.setTextColor(51, 65, 85);
  const stmtLines = doc.splitTextToSize(template.conferralStatement, 210);
  doc.text(stmtLines, pageW / 2, afterNameY, { align: 'center' });

  const qualY = afterNameY + stmtLines.length * 6 + 9;

  // Qualification name
  doc.setFont('times', 'bold');
  doc.setFontSize(21);
  doc.setTextColor(184, 50, 50);
  const qualLines = doc.splitTextToSize(input.qualificationName.trim(), 230);
  doc.text(qualLines, pageW / 2, qualY, { align: 'center' });

  let detailY = qualY + qualLines.length * 8 + 4;
  if (input.awardClassification) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.5);
    doc.setTextColor(pr, pg, pb);
    doc.text(`with ${input.awardClassification}`, pageW / 2, detailY, { align: 'center' });
    detailY += 7;
  }

  if (input.awardingBodyName) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(71, 85, 105);
    doc.text(`Awarding Body: ${input.awardingBodyName}`, pageW / 2, detailY, { align: 'center' });
    detailY += 6;
  }

  // Dates row
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  const dateText = input.completionDate
    ? `Completed: ${formatShortDate(input.completionDate)}   |   Issued: ${formatShortDate(input.issueDate)}`
    : `Given under the seal of HIGHTECH COLLEGE on ${formatShortDate(input.issueDate)}`;
  doc.text(dateText, pageW / 2, Math.min(detailY + 5, 148), { align: 'center' });

  // Signature blocks (left and center-right; QR sits far right)
  const sigY = 171;
  const sigPositions = [62, 162];
  template.signatories.slice(0, 2).forEach((sig, idx) => {
    const cx = sigPositions[idx];
    doc.setDrawColor(pr, pg, pb);
    doc.setLineWidth(0.5);
    doc.line(cx - 32, sigY, cx + 32, sigY);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(pr, pg, pb);
    doc.text(sig.title, cx, sigY + 5, { align: 'center' });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    doc.setTextColor(100, 116, 139);
    doc.text(sig.label, cx, sigY + 9.2, { align: 'center' });
  });

  // QR Code verification panel
  const qrDataUrl = await QRCode.toDataURL(input.verificationUrl, {
    errorCorrectionLevel: 'M',
    margin: 1,
    width: 240,
    color: { dark: '#102D50', light: '#FFFFFF' },
  });
  const qrSize = 27;
  const qrX = pageW - 22 - qrSize;
  const qrY = 152;
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.4);
  doc.rect(qrX - 2, qrY - 2, qrSize + 4, qrSize + 4, 'FD');
  doc.addImage(qrDataUrl, 'PNG', qrX, qrY, qrSize, qrSize);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.6);
  doc.setTextColor(pr, pg, pb);
  doc.text('SCAN TO VERIFY', qrX + qrSize / 2, qrY + qrSize + 5.8, { align: 'center' });

  // Footer serial number & registry line
  doc.setFont('courier', 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(51, 65, 85);
  doc.text(`Serial No: ${input.certificateNumber}`, 22, 189);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.4);
  doc.setTextColor(100, 116, 139);
  doc.text(
    'HIGHTECH COLLEGE Official Credential Registry · Nairobi, Kenya',
    pageW / 2 - 12,
    189,
    { align: 'center' }
  );

  const arrayBuf = doc.output('arraybuffer');
  const buffer = Buffer.from(arrayBuf);
  const documentHash = computeDocumentSha256(buffer);
  return { buffer, documentHash };
}
