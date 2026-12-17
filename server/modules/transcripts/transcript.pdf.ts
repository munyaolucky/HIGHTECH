import fs from 'node:fs';
import path from 'node:path';
import { jsPDF } from 'jspdf';
import QRCode from 'qrcode';
import { DEFAULT_TRANSCRIPT_TEMPLATE } from '../../../src/modules/academics/transcripts/transcript.template.ts';
import type {
  TranscriptSemesterRecord,
  TranscriptType,
  TranscriptUnitSnapshot,
} from '../../../src/modules/academics/transcripts/transcript.types.ts';
import { computeDocumentSha256 } from '../../../src/modules/certification/certificates/certificate.security.ts';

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

export interface TranscriptPdfInput {
  transcriptNumber: string;
  transcriptType: TranscriptType;
  version: number;
  studentName: string;
  admissionNumber: string;
  programmeName: string;
  qualificationName: string;
  cumulativeGpa: number | null;
  cumulativeAverage: number | null;
  classification: string | null;
  issuedAt?: Date | string | null;
  semesters: TranscriptSemesterRecord[];
  units: TranscriptUnitSnapshot[];
  verificationUrl: string;
}

function fmtDate(val: Date | string | null | undefined): string {
  if (!val) return 'Pending Issue';
  const d = val instanceof Date ? val : new Date(val);
  if (!Number.isFinite(d.getTime())) return 'Pending Issue';
  return new Intl.DateTimeFormat('en-KE', {
    timeZone: 'Africa/Nairobi',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(d);
}

/**
 * Generates an official A4 portrait academic transcript PDF from frozen approved unit snapshots,
 * labeling INTERIM vs FINAL clearly and embedding a QR verification code.
 */
export async function generateTranscriptPdf(
  input: TranscriptPdfInput
): Promise<{ buffer: Buffer; documentHash: string }> {
  const tpl = DEFAULT_TRANSCRIPT_TEMPLATE;
  const doc = new jsPDF({
    orientation: tpl.orientation,
    unit: 'mm',
    format: tpl.pageSize,
  });

  const pageW = doc.internal.pageSize.getWidth(); // 210
  const pageH = doc.internal.pageSize.getHeight(); // 297
  const marginX = 14;
  const contentW = pageW - marginX * 2;

  const drawHeader = () => {
    doc.setFillColor(16, 45, 80);
    doc.rect(0, 0, pageW, 28, 'F');
    doc.setFillColor(232, 180, 74);
    doc.rect(0, 28, pageW, 1.4, 'F');

    const logoDataUri = getCollegeLogoDataUri();
    let textX = marginX;
    if (logoDataUri) {
      const boxW = 26;
      const boxH = 18.5;
      const boxY = 4.5;
      const logoH = 15;
      const logoW = logoH * (139 / 95);
      doc.setFillColor(255, 255, 255);
      doc.roundedRect(marginX, boxY, boxW, boxH, 1.8, 1.8, 'F');
      doc.addImage(
        logoDataUri,
        'PNG',
        marginX + (boxW - logoW) / 2,
        boxY + (boxH - logoH) / 2,
        logoW,
        logoH
      );
      textX = marginX + boxW + 4.5;
    }

    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.text(tpl.institutionName, textX, 12.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.2);
    doc.setTextColor(219, 234, 254);
    doc.text(tpl.institutionSubtitle, textX, 18.2);
    doc.setFontSize(7.3);
    doc.text(tpl.addressLine, textX, 23.2);

    doc.setFont('courier', 'bold');
    doc.setFontSize(8.2);
    doc.setTextColor(232, 180, 74);
    doc.text(`${input.transcriptNumber}`, pageW - marginX, 12.5, { align: 'right' });
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.8);
    doc.setTextColor(255, 255, 255);
    doc.text(
      `${input.transcriptType === 'FINAL' ? 'FINAL TRANSCRIPT' : 'INTERIM TRANSCRIPT'} · v${input.version}`,
      pageW - marginX,
      18.2,
      { align: 'right' }
    );
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.4);
    doc.text(`Issued: ${fmtDate(input.issuedAt)}`, pageW - marginX, 23.2, { align: 'right' });

    if (input.transcriptType === 'INTERIM') {
      doc.setFillColor(254, 243, 199);
      doc.rect(marginX, 33, contentW, 6.8, 'F');
      doc.setDrawColor(217, 119, 6);
      doc.setLineWidth(0.3);
      doc.rect(marginX, 33, contentW, 6.8, 'S');
      doc.setTextColor(146, 64, 14);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.8);
      doc.text(tpl.interimWatermark, pageW / 2, 37.6, { align: 'center' });
    }
  };

  drawHeader();

  let y = input.transcriptType === 'INTERIM' ? 45 : 36;

  // Student & programme metadata box
  doc.setFillColor(244, 247, 251);
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.3);
  doc.rect(marginX, y, contentW, 24, 'FD');

  doc.setTextColor(100, 116, 139);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.text('STUDENT NAME', marginX + 4, y + 5.5);
  doc.text('ADMISSION / REG NO.', marginX + 106, y + 5.5);
  doc.text('PROGRAMME', marginX + 4, y + 15);
  doc.text('QUALIFICATION', marginX + 106, y + 15);

  doc.setTextColor(16, 45, 80);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text(input.studentName.slice(0, 48), marginX + 4, y + 10.5);
  doc.text(input.admissionNumber || 'Not Assigned', marginX + 106, y + 10.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.8);
  doc.text(input.programmeName.slice(0, 50), marginX + 4, y + 19.8);
  doc.text(input.qualificationName.slice(0, 44), marginX + 106, y + 19.8);

  y += 30;

  // Group units by semester
  const unitsByTerm = new Map<string, TranscriptUnitSnapshot[]>();
  for (const u of input.units) {
    const key = `${u.academicYear}::${u.semester}`;
    const arr = unitsByTerm.get(key) ?? [];
    arr.push(u);
    unitsByTerm.set(key, arr);
  }

  const ensureSpace = (needed: number) => {
    if (y + needed > pageH - 22) {
      doc.addPage();
      drawHeader();
      y = input.transcriptType === 'INTERIM' ? 45 : 36;
    }
  };

  const orderedSemesters =
    input.semesters.length > 0
      ? input.semesters
      : Array.from(unitsByTerm.keys()).map((k) => {
          const [academicYear, semester] = k.split('::');
          return {
            academicYear,
            semester,
            creditsAttempted: 0,
            creditsEarned: 0,
            semesterGpa: null,
            averageScore: null,
            approved: true,
          };
        });

  for (const sem of orderedSemesters) {
    ensureSpace(22);
    const termUnits = unitsByTerm.get(`${sem.academicYear}::${sem.semester}`) ?? [];

    // Term sub-header bar
    doc.setFillColor(238, 243, 249);
    doc.rect(marginX, y, contentW, 6.8, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.2);
    doc.setTextColor(16, 45, 80);
    doc.text(`${sem.academicYear} — ${sem.semester}`, marginX + 3, y + 4.7);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.4);
    doc.setTextColor(71, 85, 105);
    const gpaTxt = sem.semesterGpa !== null ? `Sem GPA: ${sem.semesterGpa.toFixed(2)}` : '';
    const avgTxt = sem.averageScore !== null ? `Avg: ${sem.averageScore.toFixed(1)}%` : '';
    const crTxt = `Credits: ${sem.creditsEarned}/${sem.creditsAttempted}`;
    doc.text([crTxt, avgTxt, gpaTxt].filter(Boolean).join('  ·  '), pageW - marginX - 3, y + 4.7, {
      align: 'right',
    });
    y += 7.5;

    // Table column headers
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.1);
    doc.setTextColor(71, 85, 105);
    doc.text('CODE', marginX + 2, y + 3.8);
    doc.text('UNIT TITLE', marginX + 24, y + 3.8);
    doc.text('CR', marginX + 112, y + 3.8, { align: 'right' });
    doc.text('SCORE', marginX + 129, y + 3.8, { align: 'right' });
    doc.text('GRADE', marginX + 146, y + 3.8, { align: 'center' });
    doc.text('PTS', marginX + 160, y + 3.8, { align: 'right' });
    doc.text('ATTEMPT', marginX + 180, y + 3.8, { align: 'right' });
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.25);
    doc.line(marginX, y + 5.2, pageW - marginX, y + 5.2);
    y += 6.2;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    doc.setTextColor(15, 23, 42);

    for (const u of termUnits) {
      ensureSpace(6.5);
      doc.setFont('courier', 'bold');
      doc.setFontSize(7.5);
      doc.text(u.unitCode.slice(0, 12), marginX + 2, y + 3.6);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.8);
      doc.text(u.unitName.slice(0, 50), marginX + 24, y + 3.6);
      doc.text(String(u.creditUnits), marginX + 112, y + 3.6, { align: 'right' });
      doc.text(
        typeof u.finalScore === 'number' ? u.finalScore.toFixed(1) : '—',
        marginX + 129,
        y + 3.6,
        { align: 'right' }
      );
      doc.setFont('helvetica', 'bold');
      doc.text(u.grade ?? '—', marginX + 146, y + 3.6, { align: 'center' });
      doc.setFont('helvetica', 'normal');
      doc.text(
        typeof u.gradePoints === 'number' ? u.gradePoints.toFixed(2) : '—',
        marginX + 160,
        y + 3.6,
        { align: 'right' }
      );
      doc.setFontSize(6.8);
      doc.setTextColor(71, 85, 105);
      doc.text(u.attemptType.slice(0, 10), marginX + 180, y + 3.6, { align: 'right' });
      doc.setTextColor(15, 23, 42);
      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(0.15);
      doc.line(marginX, y + 5.1, pageW - marginX, y + 5.1);
      y += 5.8;
    }

    y += 4;
  }

  // Cumulative summary + QR block
  ensureSpace(46);
  y += 2;
  doc.setFillColor(244, 247, 251);
  doc.setDrawColor(16, 45, 80);
  doc.setLineWidth(0.45);
  doc.rect(marginX, y, contentW - 36, 24, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.6);
  doc.setTextColor(16, 45, 80);
  doc.text('CUMULATIVE ACADEMIC SUMMARY', marginX + 4, y + 6);

  const totalEarned = input.semesters.reduce((acc, s) => acc + (s.creditsEarned || 0), 0);
  const totalAttempted = input.semesters.reduce((acc, s) => acc + (s.creditsAttempted || 0), 0);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.4);
  doc.setTextColor(30, 41, 59);
  doc.text(`Total Credits Earned: ${totalEarned} / ${totalAttempted}`, marginX + 4, y + 12.5);
  doc.text(
    `Cumulative Average: ${input.cumulativeAverage !== null ? `${input.cumulativeAverage.toFixed(2)}%` : 'N/A'}`,
    marginX + 76,
    y + 12.5
  );
  doc.text(
    `Cumulative GPA: ${input.cumulativeGpa !== null ? input.cumulativeGpa.toFixed(3) : 'N/A'}`,
    marginX + 4,
    y + 18.8
  );
  doc.text(
    `Classification: ${input.classification ?? 'Not Classified'}`,
    marginX + 76,
    y + 18.8
  );

  // Embedded QR code
  const qrDataUrl = await QRCode.toDataURL(input.verificationUrl, {
    errorCorrectionLevel: 'M',
    margin: 1,
    width: 220,
    color: { dark: '#102D50', light: '#FFFFFF' },
  });
  const qrX = pageW - marginX - 30;
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(203, 213, 225);
  doc.rect(qrX - 1.5, y - 1, 29, 29, 'FD');
  doc.addImage(qrDataUrl, 'PNG', qrX, y + 0.5, 26, 26);

  // Signatures
  const sigY = y + 38;
  ensureSpace(22);
  tpl.signatories.forEach((sig, idx) => {
    const cx = marginX + 38 + idx * 72;
    doc.setDrawColor(16, 45, 80);
    doc.setLineWidth(0.4);
    doc.line(cx - 28, sigY, cx + 28, sigY);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(16, 45, 80);
    doc.text(sig.title, cx, sigY + 4.4, { align: 'center' });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.9);
    doc.setTextColor(100, 116, 139);
    doc.text(sig.label, cx, sigY + 8, { align: 'center' });
  });

  // Footer
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.6);
  doc.setTextColor(100, 116, 139);
  const footLines = doc.splitTextToSize(tpl.footerNotice, contentW);
  doc.text(footLines, marginX, pageH - 10);

  const buffer = Buffer.from(doc.output('arraybuffer'));
  const documentHash = computeDocumentSha256(buffer);
  return { buffer, documentHash };
}
