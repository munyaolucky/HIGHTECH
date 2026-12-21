import { jsPDF } from 'jspdf';

export interface TranscriptResultRow {
  moduleCode: string;
  examTitle: string;
  examBody?: string | null;
  totalScore: number;
  totalMarks: number;
  percentage: number;
  grade: string;
  passed: boolean;
  releasedAt?: string | null;
  approvedByName?: string | null;
}

export interface TranscriptRegisteredUnitRow {
  code: string;
  title: string;
  credits: number;
  academicYear?: string | null;
  semesterName?: string | null;
}

export interface TranscriptSemesterGpaRow {
  semesterLabel: string;
  termGpa: number;
  cumulativeGpa: number;
  creditsCompleted?: number;
  averagePercentage?: number;
  standing?: string;
}

export interface TranscriptVerificationMeta {
  verificationCode?: string | null;
  approvedByName?: string | null;
  status?: string | null;
  issuedAt?: string | null;
}

export interface AcademicTranscriptPdfInput {
  student: {
    registrationNumber: string;
    fullName: string;
    programmeName?: string | null;
  };
  gpa: number | null;
  gpaScale?: number;
  averagePercentage?: number | null;
  totalRegisteredCredits?: number;
  results: TranscriptResultRow[];
  units?: TranscriptRegisteredUnitRow[];
  semesterGpaTrend?: TranscriptSemesterGpaRow[];
  verification?: TranscriptVerificationMeta | null;
  generatedAt?: string;
}

export interface TranscriptRegisterRow {
  id: string;
  studentRegNo: string;
  studentName: string;
  programme?: string | null;
  purpose: string;
  status: string;
  verificationCode?: string | null;
  approvedByName?: string | null;
  createdAt: string;
}

export interface TranscriptRegisterPdfInput {
  officeName?: string;
  generatedBy?: string;
  requests: TranscriptRegisterRow[];
  generatedAt?: string;
}

function cleanPdfText(value: unknown): string {
  return String(value ?? '')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function safeTranscriptFilenameToken(value: string): string {
  return (
    cleanPdfText(value)
      .replace(/[^a-zA-Z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'STUDENT'
  );
}

export function buildAcademicTranscriptFilename(regNo: string): string {
  return `Academic-Transcript-${safeTranscriptFilenameToken(regNo)}.pdf`;
}

export function buildTranscriptRegisterFilename(asOfDate?: string): string {
  const token = safeTranscriptFilenameToken(
    asOfDate || new Date().toISOString().slice(0, 10)
  );
  return `Transcript-Issuance-Register-${token}.pdf`;
}

function formatDateOnly(iso?: string | null): string {
  if (!iso) return '—';
  const cleaned = cleanPdfText(iso);
  if (/^\d{4}-\d{2}-\d{2}/.test(cleaned)) {
    return cleaned.slice(0, 10);
  }
  const parsed = Date.parse(cleaned);
  return Number.isFinite(parsed) ? new Date(parsed).toISOString().slice(0, 10) : cleaned;
}

export function buildAcademicTranscriptPdfDocument(
  input: AcademicTranscriptPdfInput
): jsPDF {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 38;
  const contentWidth = pageWidth - margin * 2;
  const issueDate = formatDateOnly(input.generatedAt || new Date().toISOString());
  const gpaScale = input.gpaScale ?? 4.0;
  const results = Array.isArray(input.results) ? input.results : [];
  const units = Array.isArray(input.units) ? input.units : [];
  const gpaTrend = Array.isArray(input.semesterGpaTrend) ? input.semesterGpaTrend : [];
  const verificationCode = cleanPdfText(input.verification?.verificationCode);
  const verificationStatus = cleanPdfText(input.verification?.status).toUpperCase();
  const isOfficialIssued =
    Boolean(verificationCode) &&
    (verificationStatus === 'ISSUED' || verificationStatus === 'APPROVED');

  // Header Banner
  doc.setFillColor(9, 44, 96); // #092C60
  doc.rect(0, 0, pageWidth, 88, 'F');
  doc.setFillColor(184, 50, 50); // #B83232
  doc.rect(0, 88, pageWidth, 4, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text('HI-TECH COLLEGE · ACADEMIC REGISTRY', margin, 35);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(
    isOfficialIssued
      ? 'OFFICIAL ACADEMIC TRANSCRIPT OF RELEASED EXAMINATION RESULTS'
      : 'ACADEMIC TRANSCRIPT SUMMARY — RELEASED EXAMINATION RESULTS',
    margin,
    54
  );

  doc.setFontSize(8.5);
  const headerMeta = [
    `Issued: ${issueDate}`,
    `Reg. No: ${cleanPdfText(input.student.registrationNumber) || 'STUDENT'}`,
    isOfficialIssued ? `Verification: ${verificationCode}` : 'Copy Type: Student Portal Copy',
  ];
  doc.text(headerMeta.join('   |   '), margin, 72);

  let y = 112;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - 54) {
      doc.addPage();
      y = 44;
    }
  };

  // Student Identity & Standing Card
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(margin, y, contentWidth, 92, 6, 6, 'FD');

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text('CANDIDATE PROFILE & CUMULATIVE ACADEMIC STANDING', margin + 12, y + 19);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  const leftX = margin + 12;
  const rightX = margin + contentWidth * 0.53;

  const gpaText =
    typeof input.gpa === 'number' && Number.isFinite(input.gpa)
      ? `${input.gpa.toFixed(2)} / ${gpaScale.toFixed(2)}`
      : 'Pending';
  const avgPctText =
    typeof input.averagePercentage === 'number' && Number.isFinite(input.averagePercentage)
      ? `${input.averagePercentage.toFixed(1)}%`
      : results.length > 0
      ? `${(
          results.reduce((sum, r) => sum + (Number(r.percentage) || 0), 0) / results.length
        ).toFixed(1)}%`
      : '—';
  const passedCount = results.filter((r) => r.passed).length;

  doc.text(
    `Full Name: ${cleanPdfText(input.student.fullName) || 'Authenticated Student'}`,
    leftX,
    y + 38
  );
  doc.text(
    `Registration No.: ${cleanPdfText(input.student.registrationNumber) || '—'}`,
    rightX,
    y + 38
  );
  doc.text(
    `Programme: ${cleanPdfText(input.student.programmeName) || 'Enrolled Programme'}`,
    leftX,
    y + 56
  );
  doc.text(`Cumulative GPA: ${gpaText}   (Avg: ${avgPctText})`, rightX, y + 56);
  doc.text(
    `Released Papers: ${results.length} (${passedCount} Passed)${
      typeof input.totalRegisteredCredits === 'number'
        ? ` · ${input.totalRegisteredCredits} Credits`
        : ''
    }`,
    leftX,
    y + 74
  );
  doc.text(
    `Authenticity: ${
      isOfficialIssued
        ? `Verified (${verificationCode})`
        : 'Unofficial unless stamped by Registrar'
    }`,
    rightX,
    y + 74
  );

  y += 110;

  // Released Examination Results Table
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(9, 44, 96);
  doc.text('OFFICIALLY RELEASED EXAMINATION RESULTS', margin, y);
  y += 10;

  if (results.length === 0) {
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(margin, y, contentWidth, 44, 5, 5, 'FD');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    doc.text(
      'No moderated and Registrar-released examination results are recorded on this transcript yet.',
      margin + 12,
      y + 26
    );
    y += 60;
  } else {
    const drawResultsHeader = () => {
      ensureSpace(28);
      doc.setFillColor(16, 45, 80);
      doc.rect(margin, y, contentWidth, 22, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.text('MODULE', margin + 8, y + 14);
      doc.text('EXAMINATION / PAPER TITLE', margin + 74, y + 14);
      doc.text('BODY', margin + 275, y + 14);
      doc.text('SCORE', margin + 345, y + 14, { align: 'right' });
      doc.text('PCT', margin + 390, y + 14, { align: 'right' });
      doc.text('GRADE', margin + 432, y + 14, { align: 'right' });
      doc.text('STATUS', margin + 476, y + 14, { align: 'right' });
      doc.text('RELEASED', pageWidth - margin - 6, y + 14, { align: 'right' });
      y += 22;
    };

    drawResultsHeader();

    results.forEach((row, index) => {
      const wrappedTitle = doc.splitTextToSize(
        cleanPdfText(row.examTitle) || 'Examination Paper',
        192
      ) as string[];
      const rowHeight = Math.max(22, wrappedTitle.length * 11 + 10);

      if (y + rowHeight > pageHeight - 54) {
        doc.addPage();
        y = 44;
        drawResultsHeader();
      }

      if (index % 2 === 1) {
        doc.setFillColor(248, 250, 252);
        doc.rect(margin, y, contentWidth, rowHeight, 'F');
      }
      doc.setDrawColor(226, 232, 240);
      doc.rect(margin, y, contentWidth, rowHeight, 'D');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(16, 45, 80);
      doc.text(cleanPdfText(row.moduleCode).slice(0, 12), margin + 8, y + 14);

      doc.setFont('helvetica', 'normal');
      doc.setTextColor(15, 23, 42);
      doc.text(wrappedTitle, margin + 74, y + 14);

      doc.setFontSize(7.5);
      doc.setTextColor(71, 85, 105);
      doc.text(cleanPdfText(row.examBody || 'INTERNAL').slice(0, 11), margin + 275, y + 14);

      doc.setFontSize(8);
      doc.setTextColor(15, 23, 42);
      doc.text(
        `${Number(row.totalScore) || 0}/${Number(row.totalMarks) || 0}`,
        margin + 345,
        y + 14,
        { align: 'right' }
      );
      doc.text(`${Number(row.percentage || 0).toFixed(1)}%`, margin + 390, y + 14, {
        align: 'right',
      });

      doc.setFont('helvetica', 'bold');
      doc.setTextColor(row.passed ? 5 : 185, row.passed ? 122 : 28, row.passed ? 85 : 28);
      doc.text(cleanPdfText(row.grade || '—'), margin + 432, y + 14, { align: 'right' });
      doc.text(row.passed ? 'PASS' : 'FAIL', margin + 476, y + 14, { align: 'right' });

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(100, 116, 139);
      doc.text(formatDateOnly(row.releasedAt), pageWidth - margin - 6, y + 14, {
        align: 'right',
      });

      y += rowHeight;
    });

    y += 18;
  }

  // Semester GPA Trajectory Summary (when present)
  if (gpaTrend.length > 0) {
    ensureSpace(64);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(9, 44, 96);
    doc.text('SEMESTER GPA PROGRESSION SUMMARY', margin, y);
    y += 10;

    doc.setFillColor(241, 245, 249);
    doc.setDrawColor(203, 213, 225);
    doc.rect(margin, y, contentWidth, 20, 'FD');
    doc.setFontSize(8);
    doc.setTextColor(30, 41, 59);
    doc.text('ACADEMIC PERIOD', margin + 8, y + 13);
    doc.text('CREDITS', margin + 230, y + 13, { align: 'right' });
    doc.text('AVG SCORE', margin + 305, y + 13, { align: 'right' });
    doc.text('TERM GPA', margin + 375, y + 13, { align: 'right' });
    doc.text('CUM. GPA', margin + 445, y + 13, { align: 'right' });
    doc.text('STANDING', pageWidth - margin - 8, y + 13, { align: 'right' });
    y += 20;

    gpaTrend.forEach((pt, idx) => {
      ensureSpace(22);
      if (idx % 2 === 1) {
        doc.setFillColor(248, 250, 252);
        doc.rect(margin, y, contentWidth, 20, 'F');
      }
      doc.setDrawColor(226, 232, 240);
      doc.rect(margin, y, contentWidth, 20, 'D');
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(15, 23, 42);
      doc.text(cleanPdfText(pt.semesterLabel).slice(0, 34), margin + 8, y + 13);
      doc.text(String(pt.creditsCompleted ?? 0), margin + 230, y + 13, { align: 'right' });
      doc.text(`${Number(pt.averagePercentage || 0).toFixed(1)}%`, margin + 305, y + 13, {
        align: 'right',
      });
      doc.text(Number(pt.termGpa || 0).toFixed(2), margin + 375, y + 13, { align: 'right' });
      doc.setFont('helvetica', 'bold');
      doc.text(Number(pt.cumulativeGpa || 0).toFixed(2), margin + 445, y + 13, {
        align: 'right',
      });
      doc.setFont('helvetica', 'normal');
      doc.text(cleanPdfText(pt.standing), pageWidth - margin - 8, y + 13, {
        align: 'right',
      });
      y += 20;
    });

    y += 18;
  }

  // Registered Units Snapshot (helpful when results are pending or supplementary)
  if (units.length > 0 && results.length === 0) {
    ensureSpace(64);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(9, 44, 96);
    doc.text('CURRENTLY REGISTERED ACADEMIC UNITS (PENDING RELEASE)', margin, y);
    y += 10;

    doc.setFillColor(241, 245, 249);
    doc.setDrawColor(203, 213, 225);
    doc.rect(margin, y, contentWidth, 20, 'FD');
    doc.setFontSize(8);
    doc.setTextColor(30, 41, 59);
    doc.text('UNIT CODE', margin + 8, y + 13);
    doc.text('UNIT TITLE', margin + 86, y + 13);
    doc.text('PERIOD', margin + 365, y + 13);
    doc.text('CREDITS', pageWidth - margin - 8, y + 13, { align: 'right' });
    y += 20;

    units.slice(0, 40).forEach((unit, idx) => {
      ensureSpace(22);
      if (idx % 2 === 1) {
        doc.setFillColor(248, 250, 252);
        doc.rect(margin, y, contentWidth, 20, 'F');
      }
      doc.setDrawColor(226, 232, 240);
      doc.rect(margin, y, contentWidth, 20, 'D');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(16, 45, 80);
      doc.text(cleanPdfText(unit.code).slice(0, 12), margin + 8, y + 13);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(15, 23, 42);
      doc.text(cleanPdfText(unit.title).slice(0, 48), margin + 86, y + 13);
      doc.setTextColor(71, 85, 105);
      const periodText = unit.academicYear
        ? `${cleanPdfText(unit.academicYear)} ${cleanPdfText(unit.semesterName)}`
        : 'Current Term';
      doc.text(periodText.slice(0, 22), margin + 365, y + 13);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(15, 23, 42);
      doc.text(String(unit.credits ?? 0), pageWidth - margin - 8, y + 13, { align: 'right' });
      y += 20;
    });

    y += 18;
  }

  // Certification / Approval Block
  ensureSpace(68);
  doc.setFillColor(isOfficialIssued ? 236 : 248, isOfficialIssued ? 253 : 250, isOfficialIssued ? 245 : 252);
  doc.setDrawColor(isOfficialIssued ? 167 : 203, isOfficialIssued ? 243 : 213, isOfficialIssued ? 208 : 225);
  doc.roundedRect(margin, y, contentWidth, 54, 5, 5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(isOfficialIssued ? 6 : 51, isOfficialIssued ? 95 : 65, isOfficialIssued ? 70 : 85);
  doc.text(
    isOfficialIssued
      ? `VERIFIED BY OFFICE OF THE ACADEMIC REGISTRAR · CODE: ${verificationCode}`
      : 'ACADEMIC REGISTRY NOTICE · STUDENT PORTAL COPY',
    margin + 12,
    y + 18
  );

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  const certBody = isOfficialIssued
    ? `Approved by ${cleanPdfText(input.verification?.approvedByName) || 'Academic Registrar'}${
        input.verification?.issuedAt ? ` on ${formatDateOnly(input.verification.issuedAt)}` : ''
      }. Only moderated and released grades are displayed. Grading scale: A (70–100%, 4.0), B (60–69%, 3.0), C (50–59%, 2.0), D (40–49%, 1.0), E (<40%, 0.0).`
    : 'Generated from live Registry records showing released examination grades only. Submit a transcript request for an official Registrar verification code and seal. Grading scale: A (70–100%, 4.0), B (60–69%, 3.0), C (50–59%, 2.0), D (40–49%, 1.0), E (<40%, 0.0).';
  const wrappedCert = doc.splitTextToSize(certBody, contentWidth - 24) as string[];
  doc.text(wrappedCert, margin + 12, y + 32);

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
      `HI-TECH College Academic Registry · Transcript exported ${issueDate}`,
      margin,
      pageHeight - 22
    );
    doc.text(`Page ${p} of ${totalPages}`, pageWidth - margin, pageHeight - 22, {
      align: 'right',
    });
  }

  return doc;
}

export function exportAcademicTranscriptPdfBytes(
  input: AcademicTranscriptPdfInput
): Uint8Array {
  const doc = buildAcademicTranscriptPdfDocument(input);
  return new Uint8Array(doc.output('arraybuffer'));
}

export function downloadAcademicTranscriptPdf(
  input: AcademicTranscriptPdfInput
): string {
  const doc = buildAcademicTranscriptPdfDocument(input);
  const filename = buildAcademicTranscriptFilename(input.student.registrationNumber);
  doc.save(filename);
  return filename;
}

export function buildTranscriptRegisterPdfDocument(
  input: TranscriptRegisterPdfInput
): jsPDF {
  const doc = new jsPDF({ unit: 'pt', format: 'a4', orientation: 'landscape' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 36;
  const contentWidth = pageWidth - margin * 2;
  const issueDate = formatDateOnly(input.generatedAt || new Date().toISOString());
  const requests = Array.isArray(input.requests) ? input.requests : [];

  doc.setFillColor(9, 44, 96);
  doc.rect(0, 0, pageWidth, 72, 'F');
  doc.setFillColor(232, 180, 74);
  doc.rect(0, 72, pageWidth, 4, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text('HI-TECH COLLEGE · OFFICIAL TRANSCRIPT ISSUANCE REGISTER', margin, 32);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(
    `${cleanPdfText(input.officeName) || 'Office of the Academic Registrar'}   |   Issued: ${issueDate}   |   Records: ${requests.length}${
      input.generatedBy ? `   |   Officer: ${cleanPdfText(input.generatedBy)}` : ''
    }`,
    margin,
    52
  );

  let y = 96;

  const drawHeader = () => {
    doc.setFillColor(16, 45, 80);
    doc.rect(margin, y, contentWidth, 22, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.text('REQUEST ID', margin + 8, y + 14);
    doc.text('STUDENT REG NO', margin + 100, y + 14);
    doc.text('STUDENT NAME', margin + 210, y + 14);
    doc.text('PROGRAMME & PURPOSE', margin + 335, y + 14);
    doc.text('VERIFICATION CODE', margin + 555, y + 14);
    doc.text('STATUS', margin + 675, y + 14);
    doc.text('DATE', pageWidth - margin - 8, y + 14, { align: 'right' });
    y += 22;
  };

  if (requests.length === 0) {
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(margin, y, contentWidth, 48, 5, 5, 'FD');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(71, 85, 105);
    doc.text('No official transcript requests have been recorded in this register yet.', margin + 14, y + 28);
  } else {
    drawHeader();
    requests.forEach((req, idx) => {
      const descText = `${cleanPdfText(req.programme) || 'Programme'} — ${cleanPdfText(req.purpose)}`;
      const wrappedDesc = doc.splitTextToSize(descText, 210) as string[];
      const rowHeight = Math.max(22, wrappedDesc.length * 11 + 10);
      if (y + rowHeight > pageHeight - 48) {
        doc.addPage();
        y = 40;
        drawHeader();
      }
      if (idx % 2 === 1) {
        doc.setFillColor(248, 250, 252);
        doc.rect(margin, y, contentWidth, rowHeight, 'F');
      }
      doc.setDrawColor(226, 232, 240);
      doc.rect(margin, y, contentWidth, rowHeight, 'D');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(16, 45, 80);
      doc.text(cleanPdfText(req.id).slice(0, 16), margin + 8, y + 14);
      doc.text(cleanPdfText(req.studentRegNo).slice(0, 20), margin + 100, y + 14);

      doc.setFont('helvetica', 'normal');
      doc.setTextColor(15, 23, 42);
      doc.text(cleanPdfText(req.studentName).slice(0, 24), margin + 210, y + 14);
      doc.text(wrappedDesc, margin + 335, y + 14);
      doc.text(cleanPdfText(req.verificationCode) || 'Pending', margin + 555, y + 14);
      doc.setFont('helvetica', 'bold');
      doc.text(cleanPdfText(req.status), margin + 675, y + 14);
      doc.setFont('helvetica', 'normal');
      doc.text(formatDateOnly(req.createdAt), pageWidth - margin - 8, y + 14, { align: 'right' });
      y += rowHeight;
    });
  }

  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p += 1) {
    doc.setPage(p);
    doc.setDrawColor(226, 232, 240);
    doc.line(margin, pageHeight - 32, pageWidth - margin, pageHeight - 32);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `HI-TECH College Academic Registry · Confidential Official Register`,
      margin,
      pageHeight - 18
    );
    doc.text(`Page ${p} of ${totalPages}`, pageWidth - margin, pageHeight - 18, {
      align: 'right',
    });
  }

  return doc;
}

export function exportTranscriptRegisterPdfBytes(
  input: TranscriptRegisterPdfInput
): Uint8Array {
  return new Uint8Array(buildTranscriptRegisterPdfDocument(input).output('arraybuffer'));
}

export function downloadTranscriptRegisterPdf(
  input: TranscriptRegisterPdfInput
): string {
  const doc = buildTranscriptRegisterPdfDocument(input);
  const filename = buildTranscriptRegisterFilename(input.generatedAt?.slice(0, 10));
  doc.save(filename);
  return filename;
}
