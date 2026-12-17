import fs from 'node:fs';
import path from 'node:path';
import type { NextFunction, Request, Response } from 'express';
import { jsPDF } from 'jspdf';
import { DEFAULT_TRANSCRIPT_TEMPLATE } from '../../../src/modules/academics/transcripts/transcript.template.ts';
import type {
  AcademicTranscript,
  TranscriptSemesterRecord,
  TranscriptUnitSnapshot,
} from '../../../src/modules/academics/transcripts/transcript.types.ts';
import { buildCsvDocument } from '../../lib/csv.ts';
import {
  studentAcademicService,
  type AcademicServiceDependencies,
  type StudentAcademicIdentity,
  type StudentAttendanceUnitSummary,
  type StudentRegisteredUnitView,
  type StudentReleasedResultView,
  type StudentSemesterGpaPoint,
} from '../student/studentAcademic.service.ts';

export type AcademicExportFormat = 'pdf' | 'csv';
export type AcademicExportKind = 'report' | 'transcript';

export interface AcademicReportStudentMeta {
  email?: string | null;
  programmeName?: string | null;
  campusName?: string | null;
  departmentName?: string | null;
  intakeName?: string | null;
  yearOfStudy?: number | null;
  semesterLabel?: string | null;
  studentStatus?: string | null;
  admissionDate?: string | null;
}

export interface AcademicReportData {
  generatedAt: string;
  student: {
    studentId: string;
    fullName: string;
    registrationNumber: string;
    email: string | null;
    programmeName: string;
    campusName: string | null;
    departmentName: string | null;
    intakeName: string | null;
    yearOfStudy: number | null;
    semesterLabel: string | null;
    studentStatus: string;
  };
  summary: {
    gpa: number | null;
    gpaScale: number;
    averagePercentage: number | null;
    standing: string;
    releasedResultsCount: number;
    passedAssessmentsCount: number;
    registeredUnitsCount: number;
    totalRegisteredCredits: number;
    completedModulesCount: number;
    progressPercent: number;
    attendanceRatePct: number;
    minimumExamAttendancePct: number;
    meetsExamAttendanceThreshold: boolean;
    attendanceSessionsRecorded: number;
    certificationStage: string | null;
  };
  semesters: StudentSemesterGpaPoint[];
  results: StudentReleasedResultView[];
  units: StudentRegisteredUnitView[];
  attendanceByUnit: StudentAttendanceUnitSummary[];
}

// Fixed, repository-local path to the official HIGHTECH COLLEGE crest (no user input).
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

export function sanitizeExportFilename(base: string, ext: AcademicExportFormat): string {
  const cleaned = String(base ?? 'HIGHTECH-Document')
    .normalize('NFKD')
    .replace(/[\r\n]/g, '')
    .replace(/[^A-Za-z0-9_-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 96);
  const stem = cleaned.length > 0 ? cleaned : 'HIGHTECH-Document';
  return `${stem}.${ext}`;
}

export function parseExportFormat(
  raw: unknown,
  defaultFormat: AcademicExportFormat = 'pdf'
): AcademicExportFormat | null {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (value === undefined || value === null || String(value).trim() === '') {
    return defaultFormat;
  }
  const normalized = String(value).trim().toLowerCase();
  if (normalized === 'pdf' || normalized === 'csv') return normalized;
  return null;
}

export function parseReportKind(
  raw: unknown,
  defaultKind: AcademicExportKind = 'report'
): AcademicExportKind | null {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (value === undefined || value === null || String(value).trim() === '') {
    return defaultKind;
  }
  const normalized = String(value).trim().toLowerCase();
  if (normalized === 'report' || normalized === 'transcript') return normalized;
  return null;
}

export function createExportRateLimiter(maxRequests = 40, windowMs = 60_000) {
  const buckets = new Map<string, number[]>();
  return (req: Request, res: Response, next: NextFunction): void => {
    const actorKey =
      req.portalUser?.uid ||
      req.staffUser?.id ||
      (req as Request & { user?: { uid?: string } }).user?.uid ||
      req.ip ||
      'anonymous';
    const key = `${actorKey}:${req.baseUrl}`;
    const now = Date.now();
    const recent = (buckets.get(key) ?? []).filter((ts) => now - ts < windowMs);
    if (recent.length >= maxRequests) {
      res.status(429).json({
        success: false,
        error: 'Too many export requests. Please wait a moment before downloading again.',
      });
      return;
    }
    recent.push(now);
    buckets.set(key, recent);
    if (buckets.size > 2000) {
      for (const [k, list] of buckets.entries()) {
        if (list.every((ts) => now - ts >= windowMs)) buckets.delete(k);
      }
    }
    next();
  };
}

export function sendExportFile(
  res: Response,
  payload:
    | { format: 'pdf'; buffer: Buffer; filename: string }
    | { format: 'csv'; content: string; filename: string }
): void {
  const safeFilename = sanitizeExportFilename(
    payload.filename.replace(/\.(pdf|csv)$/i, ''),
    payload.format
  );
  res.setHeader(
    'Content-Type',
    payload.format === 'pdf' ? 'application/pdf' : 'text/csv; charset=utf-8'
  );
  res.setHeader('Content-Disposition', `attachment; filename="${safeFilename}"`);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'private, no-store');
  if (payload.format === 'pdf') {
    res.send(payload.buffer);
  } else {
    res.send(Buffer.from(payload.content, 'utf8'));
  }
}

function pdfSafeText(value: unknown, maxLen = 120): string {
  const raw = String(value ?? '')
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (raw.length <= maxLen) return raw;
  return `${raw.slice(0, Math.max(1, maxLen - 1)).trimEnd()}…`;
}

function formatNairobiDate(value: Date | string | null | undefined, includeTime = false): string {
  if (!value) return '—';
  const d = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(d.getTime())) return '—';
  return new Intl.DateTimeFormat('en-KE', {
    timeZone: 'Africa/Nairobi',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    ...(includeTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  }).format(d);
}

function formatIsoDate(value: string | null | undefined): string {
  if (!value) return '';
  const d = new Date(value);
  if (!Number.isFinite(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
}

function resolveAcademicStanding(gpa: number | null, releasedCount: number): string {
  if (releasedCount === 0 || gpa === null) return 'In Progress (No Released Results)';
  if (gpa >= 3.5) return 'Distinction';
  if (gpa >= 3.0) return 'Credit (Upper)';
  if (gpa >= 2.0) return 'Pass';
  return 'Academic Review';
}

function normalizeCode(code: string | null | undefined): string {
  return String(code ?? '')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase();
}

function resolveResultTerm(
  result: StudentReleasedResultView,
  unitByCode: Map<string, StudentRegisteredUnitView>
): { academicYear: string; semester: string } {
  const matched = unitByCode.get(normalizeCode(result.moduleCode));
  if (matched?.academicYear || matched?.semesterName) {
    return {
      academicYear: matched.academicYear ?? '—',
      semester: matched.semesterName ?? 'Current Term',
    };
  }
  const iso = result.releasedAt ?? result.submittedAt;
  if (iso && iso.length >= 7) {
    const year = iso.slice(0, 4);
    const month = Number(iso.slice(5, 7)) || 1;
    const semNo = month <= 4 ? 1 : month <= 8 ? 2 : 3;
    return { academicYear: year, semester: `Semester ${semNo}` };
  }
  return { academicYear: '—', semester: '—' };
}

export async function buildAcademicReportData(
  identity: StudentAcademicIdentity,
  extraMeta?: AcademicReportStudentMeta,
  deps?: AcademicServiceDependencies
): Promise<AcademicReportData> {
  const [unitsData, resultsData, progressData, attendanceData] = await Promise.all([
    studentAcademicService.getUnits(identity, deps),
    studentAcademicService.getResults(identity, deps),
    studentAcademicService.getProgress(identity, deps),
    studentAcademicService.getAttendance(identity, deps),
  ]);

  const programmeName =
    extraMeta?.programmeName?.trim() ||
    progressData.programmeName ||
    unitsData.programmeName ||
    'Enrolled Programme';

  return {
    generatedAt: new Date().toISOString(),
    student: {
      studentId: identity.studentId,
      fullName: progressData.studentName || identity.studentName || 'Student',
      registrationNumber: identity.studentRegNo,
      email: extraMeta?.email ?? null,
      programmeName,
      campusName: extraMeta?.campusName ?? null,
      departmentName: extraMeta?.departmentName ?? null,
      intakeName: extraMeta?.intakeName ?? null,
      yearOfStudy: extraMeta?.yearOfStudy ?? null,
      semesterLabel: extraMeta?.semesterLabel ?? null,
      studentStatus: extraMeta?.studentStatus ?? 'ACTIVE',
    },
    summary: {
      gpa: progressData.gpa,
      gpaScale: progressData.gpaScale || 4.0,
      averagePercentage: progressData.averagePercentage,
      standing: resolveAcademicStanding(progressData.gpa, progressData.releasedResultsCount),
      releasedResultsCount: progressData.releasedResultsCount,
      passedAssessmentsCount: progressData.passedAssessmentsCount,
      registeredUnitsCount: progressData.registeredUnitsCount,
      totalRegisteredCredits: progressData.totalRegisteredCredits,
      completedModulesCount: progressData.completedModulesCount,
      progressPercent: progressData.progressPercent,
      attendanceRatePct: attendanceData.overallAttendanceRatePct,
      minimumExamAttendancePct: attendanceData.minimumExamAttendancePct,
      meetsExamAttendanceThreshold: attendanceData.meetsExamThreshold,
      attendanceSessionsRecorded: attendanceData.totals.sessionsRecorded,
      certificationStage: progressData.certificationStage,
    },
    semesters: progressData.semesterGpaTrend,
    results: resultsData.results,
    units: unitsData.units,
    attendanceByUnit: attendanceData.unitSummaries,
  };
}

export function generateAcademicReportPdf(
  data: AcademicReportData,
  kind: AcademicExportKind = 'report'
): { buffer: Buffer; filename: string } {
  const tpl = DEFAULT_TRANSCRIPT_TEMPLATE;
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageW = doc.internal.pageSize.getWidth(); // 210
  const pageH = doc.internal.pageSize.getHeight(); // 297
  const marginX = 14;
  const contentW = pageW - marginX * 2;
  const isTranscript = kind === 'transcript';
  const generatedLabel = formatNairobiDate(data.generatedAt, true);
  const dateStamp = data.generatedAt.slice(0, 10);
  const unitByCode = new Map(data.units.map((u) => [normalizeCode(u.code), u]));

  // Institutional palette matching HIGHTECH COLLEGE portal design
  const NAVY: [number, number, number] = [12, 35, 64]; // #0c2340
  const COBALT: [number, number, number] = [20, 99, 166]; // #1463a6
  const BRASS: [number, number, number] = [217, 164, 65]; // #d9a441
  const INK: [number, number, number] = [15, 23, 42];
  const MUTED: [number, number, number] = [71, 85, 105];
  const SUBTLE_BG: [number, number, number] = [245, 247, 250];
  const BORDER: [number, number, number] = [203, 213, 225];
  const ROW_RULE: [number, number, number] = [226, 232, 240];

  const drawHeader = () => {
    doc.setFillColor(...NAVY);
    doc.rect(0, 0, pageW, 27, 'F');
    doc.setFillColor(...BRASS);
    doc.rect(0, 27, pageW, 1.3, 'F');

    const logoDataUri = getCollegeLogoDataUri();
    let textX = marginX;
    if (logoDataUri) {
      const boxW = 24.5;
      const boxH = 17.5;
      const boxY = 4.6;
      const logoH = 14.2;
      const logoW = logoH * (139 / 95);
      doc.setFillColor(255, 255, 255);
      doc.roundedRect(marginX, boxY, boxW, boxH, 1.6, 1.6, 'F');
      doc.addImage(
        logoDataUri,
        'PNG',
        marginX + (boxW - logoW) / 2,
        boxY + (boxH - logoH) / 2,
        logoW,
        logoH
      );
      textX = marginX + boxW + 4;
    }

    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(15);
    doc.text(tpl.institutionName, textX, 12.2);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(219, 234, 254);
    doc.text(tpl.institutionSubtitle, textX, 17.6);
    doc.setFontSize(7.1);
    doc.text(tpl.addressLine, textX, 22.4);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.4);
    doc.setTextColor(...BRASS);
    doc.text(
      isTranscript ? 'UNOFFICIAL TRANSCRIPT' : 'STUDENT ACADEMIC REPORT',
      pageW - marginX,
      12.2,
      { align: 'right' }
    );
    doc.setFont('courier', 'bold');
    doc.setFontSize(7.8);
    doc.setTextColor(255, 255, 255);
    doc.text(pdfSafeText(data.student.registrationNumber, 36), pageW - marginX, 17.6, {
      align: 'right',
    });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.1);
    doc.setTextColor(219, 234, 254);
    doc.text(`Generated: ${generatedLabel} EAT`, pageW - marginX, 22.4, { align: 'right' });

    if (isTranscript) {
      doc.setFillColor(254, 243, 199);
      doc.setDrawColor(217, 119, 6);
      doc.setLineWidth(0.25);
      doc.rect(marginX, 32, contentW, 6.4, 'FD');
      doc.setTextColor(146, 64, 14);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.2);
      doc.text(
        'UNOFFICIAL TRANSCRIPT STATEMENT — GENERATED FROM RELEASED RESULTS FOR REFERENCE ONLY',
        pageW / 2,
        36.2,
        { align: 'center' }
      );
    }
  };

  drawHeader();
  let y = isTranscript ? 43 : 34;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageH - 20) {
      doc.addPage();
      drawHeader();
      y = isTranscript ? 43 : 34;
    }
  };

  const drawSectionBar = (title: string, rightMeta?: string) => {
    ensureSpace(16);
    doc.setFillColor(238, 243, 249);
    doc.setDrawColor(...BORDER);
    doc.setLineWidth(0.2);
    doc.rect(marginX, y, contentW, 6.6, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.2);
    doc.setTextColor(...NAVY);
    doc.text(title, marginX + 3, y + 4.5);
    if (rightMeta) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.2);
      doc.setTextColor(...MUTED);
      doc.text(pdfSafeText(rightMeta, 80), pageW - marginX - 3, y + 4.5, { align: 'right' });
    }
    y += 7.8;
  };

  // Student particulars panel
  const hasExtendedMeta = Boolean(
    data.student.campusName ||
      data.student.departmentName ||
      data.student.yearOfStudy ||
      data.student.semesterLabel ||
      data.student.intakeName
  );
  const metaBoxH = hasExtendedMeta ? 31 : 22;
  doc.setFillColor(...SUBTLE_BG);
  doc.setDrawColor(...BORDER);
  doc.setLineWidth(0.3);
  doc.rect(marginX, y, contentW, metaBoxH, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.7);
  doc.setTextColor(...MUTED);
  doc.text('STUDENT FULL NAME', marginX + 4, y + 5.2);
  doc.text('REGISTRATION NUMBER', marginX + 102, y + 5.2);
  doc.text('STATUS', marginX + 156, y + 5.2);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.4);
  doc.setTextColor(...NAVY);
  doc.text(pdfSafeText(data.student.fullName, 50), marginX + 4, y + 9.8);
  doc.setFont('courier', 'bold');
  doc.setFontSize(8.8);
  doc.text(pdfSafeText(data.student.registrationNumber, 28), marginX + 102, y + 9.8);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(...COBALT);
  doc.text(pdfSafeText(data.student.studentStatus, 18), marginX + 156, y + 9.8);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.7);
  doc.setTextColor(...MUTED);
  doc.text('PROGRAMME', marginX + 4, y + 14.8);
  doc.text('ACADEMIC STANDING', marginX + 102, y + 14.8);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.4);
  doc.setTextColor(...INK);
  doc.text(pdfSafeText(data.student.programmeName, 58), marginX + 4, y + 19.2);
  doc.text(pdfSafeText(data.summary.standing, 42), marginX + 102, y + 19.2);

  if (hasExtendedMeta) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.7);
    doc.setTextColor(...MUTED);
    doc.text('CAMPUS / DEPARTMENT', marginX + 4, y + 24.2);
    doc.text('LEVEL / TERM', marginX + 102, y + 24.2);
    doc.text('INTAKE', marginX + 156, y + 24.2);

    const campusDept = [data.student.campusName, data.student.departmentName]
      .filter(Boolean)
      .join(' · ') || '—';
    const levelTerm = [
      data.student.yearOfStudy ? `Year ${data.student.yearOfStudy}` : null,
      data.student.semesterLabel,
    ]
      .filter(Boolean)
      .join(' · ') || '—';
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...INK);
    doc.text(pdfSafeText(campusDept, 56), marginX + 4, y + 28.4);
    doc.text(pdfSafeText(levelTerm, 30), marginX + 102, y + 28.4);
    doc.text(pdfSafeText(data.student.intakeName ?? '—', 18), marginX + 156, y + 28.4);
  }
  y += metaBoxH + 5;

  // 4-column summary strip
  const kpis = [
    {
      label: 'CUMULATIVE GPA',
      value:
        data.summary.gpa !== null
          ? `${data.summary.gpa.toFixed(2)} / ${data.summary.gpaScale.toFixed(2)}`
          : 'Pending',
      sub: `${data.summary.releasedResultsCount} released paper(s)`,
    },
    {
      label: 'MEAN PERCENTAGE',
      value:
        data.summary.averagePercentage !== null
          ? `${data.summary.averagePercentage.toFixed(1)}%`
          : '—',
      sub: `${data.summary.passedAssessmentsCount} passed`,
    },
    {
      label: 'REGISTERED CREDITS',
      value: `${data.summary.totalRegisteredCredits} Cr`,
      sub: `${data.summary.registeredUnitsCount} unit(s) · ${data.summary.progressPercent}%`,
    },
    {
      label: 'ATTENDANCE RATE',
      value:
        data.summary.attendanceSessionsRecorded > 0
          ? `${data.summary.attendanceRatePct}%`
          : '—',
      sub:
        data.summary.attendanceSessionsRecorded > 0
          ? data.summary.meetsExamAttendanceThreshold
            ? `Meets ${data.summary.minimumExamAttendancePct}% policy`
            : `Below ${data.summary.minimumExamAttendancePct}% policy`
          : 'No sessions logged',
    },
  ];
  const kpiW = contentW / 4;
  doc.setDrawColor(...BORDER);
  doc.setFillColor(255, 255, 255);
  doc.rect(marginX, y, contentW, 17, 'FD');
  kpis.forEach((kpi, idx) => {
    const x = marginX + idx * kpiW;
    if (idx > 0) {
      doc.setDrawColor(...ROW_RULE);
      doc.line(x, y, x, y + 17);
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.4);
    doc.setTextColor(...MUTED);
    doc.text(kpi.label, x + 3.2, y + 4.8);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.8);
    doc.setTextColor(...NAVY);
    doc.text(kpi.value, x + 3.2, y + 10.6);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.6);
    doc.setTextColor(...MUTED);
    doc.text(kpi.sub, x + 3.2, y + 14.8);
  });
  y += 22;

  // Released Examination Results Table
  drawSectionBar(
    'OFFICIALLY RELEASED EXAMINATION RESULTS',
    `${data.results.length} record(s) · Moderated & released only`
  );

  const drawResultsTableHeader = () => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.9);
    doc.setTextColor(...MUTED);
    doc.text('TERM', marginX + 2, y + 3.5);
    doc.text('CODE', marginX + 26, y + 3.5);
    doc.text('UNIT / PAPER TITLE', marginX + 46, y + 3.5);
    doc.text('BODY', marginX + 114, y + 3.5);
    doc.text('SCORE', marginX + 140, y + 3.5, { align: 'right' });
    doc.text('%', marginX + 152, y + 3.5, { align: 'right' });
    doc.text('GRADE', marginX + 163, y + 3.5, { align: 'center' });
    doc.text('PTS', marginX + 174, y + 3.5, { align: 'right' });
    doc.text('REMARK', marginX + 180, y + 3.5, { align: 'right' });
    doc.setDrawColor(...BORDER);
    doc.setLineWidth(0.25);
    doc.line(marginX, y + 4.9, pageW - marginX, y + 4.9);
    y += 5.8;
  };

  if (data.results.length === 0) {
    ensureSpace(10);
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8);
    doc.setTextColor(...MUTED);
    doc.text(
      'No officially released examination results are recorded on this student profile yet.',
      marginX + 3,
      y + 4.2
    );
    y += 9;
  } else {
    drawResultsTableHeader();
    for (const r of data.results) {
      if (y + 6.5 > pageH - 20) {
        doc.addPage();
        drawHeader();
        y = isTranscript ? 43 : 34;
        drawSectionBar('OFFICIALLY RELEASED EXAMINATION RESULTS (CONT.)');
        drawResultsTableHeader();
      }
      const term = resolveResultTerm(r, unitByCode);
      const termShort = `${term.academicYear} ${term.semester.replace(/Semester/i, 'S').replace(/Trimester/i, 'T')}`.trim();
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.1);
      doc.setTextColor(...MUTED);
      doc.text(pdfSafeText(termShort, 16), marginX + 2, y + 3.5);
      doc.setFont('courier', 'bold');
      doc.setFontSize(7.2);
      doc.setTextColor(...NAVY);
      doc.text(pdfSafeText(r.moduleCode, 12), marginX + 26, y + 3.5);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.4);
      doc.setTextColor(...INK);
      doc.text(pdfSafeText(r.examTitle, 38), marginX + 46, y + 3.5);
      doc.setFontSize(6.8);
      doc.setTextColor(...MUTED);
      doc.text(pdfSafeText(r.examBody, 11), marginX + 114, y + 3.5);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.4);
      doc.setTextColor(...INK);
      doc.text(`${r.totalScore}/${r.totalMarks}`, marginX + 140, y + 3.5, { align: 'right' });
      doc.text(`${r.percentage.toFixed(1)}%`, marginX + 152, y + 3.5, { align: 'right' });
      doc.setFont('helvetica', 'bold');
      doc.text(pdfSafeText(r.grade, 6), marginX + 163, y + 3.5, { align: 'center' });
      doc.setFont('helvetica', 'normal');
      doc.text(r.gradePoints.toFixed(2), marginX + 174, y + 3.5, { align: 'right' });
      doc.setFontSize(6.7);
      doc.setTextColor(r.passed ? 21 : 185, r.passed ? 128 : 28, r.passed ? 61 : 28);
      doc.text(r.passed ? 'PASS' : 'FAIL', marginX + 180, y + 3.5, { align: 'right' });
      doc.setDrawColor(...ROW_RULE);
      doc.setLineWidth(0.15);
      doc.line(marginX, y + 5, pageW - marginX, y + 5);
      y += 5.7;
    }
    y += 4;
  }

  // Semester GPA Progression (when available)
  if (data.semesters.length > 0) {
    drawSectionBar('SEMESTER GPA SUMMARY', `${data.semesters.length} term(s)`);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.9);
    doc.setTextColor(...MUTED);
    doc.text('ACADEMIC TERM', marginX + 2, y + 3.5);
    doc.text('PAPERS', marginX + 86, y + 3.5, { align: 'right' });
    doc.text('CREDITS', marginX + 108, y + 3.5, { align: 'right' });
    doc.text('MEAN %', marginX + 130, y + 3.5, { align: 'right' });
    doc.text('TERM GPA', marginX + 152, y + 3.5, { align: 'right' });
    doc.text('CUM. GPA', marginX + 174, y + 3.5, { align: 'right' });
    doc.setDrawColor(...BORDER);
    doc.setLineWidth(0.25);
    doc.line(marginX, y + 4.9, pageW - marginX, y + 4.9);
    y += 5.8;

    for (const sem of data.semesters) {
      ensureSpace(6.2);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(...INK);
      doc.text(pdfSafeText(sem.semesterLabel, 44), marginX + 2, y + 3.5);
      doc.text(String(sem.coursesCount), marginX + 86, y + 3.5, { align: 'right' });
      doc.text(String(sem.creditsCompleted), marginX + 108, y + 3.5, { align: 'right' });
      doc.text(`${sem.averagePercentage.toFixed(1)}%`, marginX + 130, y + 3.5, { align: 'right' });
      doc.setFont('helvetica', 'bold');
      doc.text(sem.termGpa.toFixed(2), marginX + 152, y + 3.5, { align: 'right' });
      doc.text(sem.cumulativeGpa.toFixed(2), marginX + 174, y + 3.5, { align: 'right' });
      doc.setDrawColor(...ROW_RULE);
      doc.setLineWidth(0.15);
      doc.line(marginX, y + 5, pageW - marginX, y + 5);
      y += 5.7;
    }
    y += 4;
  }

  // Registered Units Table
  if (!isTranscript || data.units.length > 0) {
    drawSectionBar(
      'REGISTERED ACADEMIC UNITS',
      `${data.units.length} unit(s) · ${data.summary.totalRegisteredCredits} credits`
    );
    if (data.units.length === 0) {
      ensureSpace(9);
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(8);
      doc.setTextColor(...MUTED);
      doc.text('No registered academic units recorded yet.', marginX + 3, y + 4.2);
      y += 8.5;
    } else {
      const drawUnitsHeader = () => {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(6.9);
        doc.setTextColor(...MUTED);
        doc.text('CODE', marginX + 2, y + 3.5);
        doc.text('UNIT TITLE', marginX + 24, y + 3.5);
        doc.text('TERM', marginX + 104, y + 3.5);
        doc.text('LECTURER', marginX + 132, y + 3.5);
        doc.text('CR', marginX + 162, y + 3.5, { align: 'right' });
        doc.text('STATUS', marginX + 180, y + 3.5, { align: 'right' });
        doc.setDrawColor(...BORDER);
        doc.setLineWidth(0.25);
        doc.line(marginX, y + 4.9, pageW - marginX, y + 4.9);
        y += 5.8;
      };
      drawUnitsHeader();
      for (const u of data.units) {
        if (y + 6.2 > pageH - 20) {
          doc.addPage();
          drawHeader();
          y = isTranscript ? 43 : 34;
          drawSectionBar('REGISTERED ACADEMIC UNITS (CONT.)');
          drawUnitsHeader();
        }
        const termTxt = [u.academicYear, u.semesterName].filter(Boolean).join(' ') || 'Current';
        doc.setFont('courier', 'bold');
        doc.setFontSize(7.2);
        doc.setTextColor(...NAVY);
        doc.text(pdfSafeText(u.code, 12), marginX + 2, y + 3.5);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.4);
        doc.setTextColor(...INK);
        doc.text(pdfSafeText(u.title, 44), marginX + 24, y + 3.5);
        doc.setFontSize(6.9);
        doc.setTextColor(...MUTED);
        doc.text(pdfSafeText(termTxt, 18), marginX + 104, y + 3.5);
        doc.text(pdfSafeText(u.lecturerName ?? '—', 18), marginX + 132, y + 3.5);
        doc.setTextColor(...INK);
        doc.text(String(u.credits), marginX + 162, y + 3.5, { align: 'right' });
        doc.setFontSize(6.7);
        doc.setTextColor(...MUTED);
        doc.text(pdfSafeText(u.moduleStatus.replace(/_/g, ' '), 13), marginX + 180, y + 3.5, {
          align: 'right',
        });
        doc.setDrawColor(...ROW_RULE);
        doc.setLineWidth(0.15);
        doc.line(marginX, y + 5, pageW - marginX, y + 5);
        y += 5.6;
      }
      y += 4;
    }
  }

  // Attendance Summary by Unit (for Academic Report when attendance sessions exist)
  if (!isTranscript && data.attendanceByUnit.length > 0) {
    drawSectionBar(
      'ATTENDANCE SUMMARY BY UNIT',
      `Overall ${data.summary.attendanceRatePct}% · ${data.summary.attendanceSessionsRecorded} session(s)`
    );
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.9);
    doc.setTextColor(...MUTED);
    doc.text('CODE', marginX + 2, y + 3.5);
    doc.text('UNIT TITLE', marginX + 24, y + 3.5);
    doc.text('PRESENT', marginX + 120, y + 3.5, { align: 'right' });
    doc.text('LATE', marginX + 134, y + 3.5, { align: 'right' });
    doc.text('ABSENT', marginX + 150, y + 3.5, { align: 'right' });
    doc.text('RATE', marginX + 166, y + 3.5, { align: 'right' });
    doc.text('ELIGIBLE', marginX + 180, y + 3.5, { align: 'right' });
    doc.setDrawColor(...BORDER);
    doc.setLineWidth(0.25);
    doc.line(marginX, y + 4.9, pageW - marginX, y + 4.9);
    y += 5.8;

    for (const a of data.attendanceByUnit) {
      ensureSpace(6);
      doc.setFont('courier', 'bold');
      doc.setFontSize(7.2);
      doc.setTextColor(...NAVY);
      doc.text(pdfSafeText(a.unitCode, 12), marginX + 2, y + 3.5);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.4);
      doc.setTextColor(...INK);
      doc.text(pdfSafeText(a.unitTitle, 48), marginX + 24, y + 3.5);
      doc.text(String(a.presentCount + a.excusedCount), marginX + 120, y + 3.5, { align: 'right' });
      doc.text(String(a.lateCount), marginX + 134, y + 3.5, { align: 'right' });
      doc.text(String(a.absentCount), marginX + 150, y + 3.5, { align: 'right' });
      doc.setFont('helvetica', 'bold');
      doc.text(`${a.attendanceRatePct}%`, marginX + 166, y + 3.5, { align: 'right' });
      doc.setFontSize(6.8);
      doc.setTextColor(a.examEligible ? 21 : 185, a.examEligible ? 128 : 28, a.examEligible ? 61 : 28);
      doc.text(a.examEligible ? 'YES' : 'HOLD', marginX + 180, y + 3.5, { align: 'right' });
      doc.setDrawColor(...ROW_RULE);
      doc.setLineWidth(0.15);
      doc.line(marginX, y + 5, pageW - marginX, y + 5);
      y += 5.6;
    }
    y += 4;
  }

  // Grading scale legend
  ensureSpace(14);
  doc.setFillColor(...SUBTLE_BG);
  doc.setDrawColor(...BORDER);
  doc.setLineWidth(0.2);
  doc.rect(marginX, y, contentW, 8.5, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.7);
  doc.setTextColor(...NAVY);
  doc.text('GRADING SCALE (4.00):', marginX + 3, y + 5.2);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.8);
  doc.setTextColor(...MUTED);
  doc.text(
    'A: 70–100% (4.00)  ·  B: 60–69% (3.00)  ·  C: 50–59% (2.00)  ·  D: 40–49% (1.00)  ·  E: 0–39% (0.00)',
    marginX + 37,
    y + 5.2
  );

  // Page footers with page count
  const totalPages = doc.getNumberOfPages();
  const disclaimer = isTranscript
    ? 'Unofficial statement generated from officially released results. Official transcripts carrying a Registrar QR verification code must be requested via My Academic Transcripts.'
    : 'HIGHTECH COLLEGE Academic Registry summary generated from live student records and officially released examination results.';
  for (let p = 1; p <= totalPages; p += 1) {
    doc.setPage(p);
    doc.setDrawColor(...ROW_RULE);
    doc.setLineWidth(0.2);
    doc.line(marginX, pageH - 13.5, pageW - marginX, pageH - 13.5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.3);
    doc.setTextColor(...MUTED);
    const lines = doc.splitTextToSize(disclaimer, contentW - 22);
    doc.text(lines, marginX, pageH - 10);
    doc.text(`Page ${p} of ${totalPages}`, pageW - marginX, pageH - 10, { align: 'right' });
  }

  const prefix = isTranscript ? 'HIGHTECH-Unofficial-Transcript' : 'HIGHTECH-Academic-Report';
  const filename = sanitizeExportFilename(`${prefix}-${data.student.registrationNumber}-${dateStamp}`, 'pdf');
  const buffer = Buffer.from(doc.output('arraybuffer'));
  return { buffer, filename };
}

export function generateAcademicReportCsv(
  data: AcademicReportData,
  kind: AcademicExportKind = 'report'
): { content: string; filename: string } {
  const dateStamp = data.generatedAt.slice(0, 10);
  const unitByCode = new Map(data.units.map((u) => [normalizeCode(u.code), u]));

  if (kind === 'transcript') {
    const headers = [
      'RecordType',
      'TranscriptRef',
      'StudentName',
      'RegistrationNumber',
      'Programme',
      'AcademicYear',
      'Semester',
      'UnitCode',
      'UnitTitle',
      'CreditUnits',
      'CourseworkScore',
      'ExamScore',
      'FinalScore',
      'Grade',
      'GradePoints',
      'AttemptType',
      'ResultStatus',
    ];
    const ref = `UNOFFICIAL-${dateStamp}`;
    const rows: unknown[][] = [];

    for (const r of data.results) {
      const term = resolveResultTerm(r, unitByCode);
      const unit = unitByCode.get(normalizeCode(r.moduleCode));
      rows.push([
        'UNIT_RESULT',
        ref,
        data.student.fullName,
        data.student.registrationNumber,
        data.student.programmeName,
        term.academicYear,
        term.semester,
        r.moduleCode,
        r.examTitle,
        unit?.credits ?? 3,
        r.objectiveScore,
        r.manualScore,
        r.percentage.toFixed(1),
        r.grade,
        r.gradePoints.toFixed(2),
        'REGULAR',
        r.passed ? 'RELEASED_PASS' : 'RELEASED_FAIL',
      ]);
    }

    for (const sem of data.semesters) {
      rows.push([
        'SEMESTER_SUMMARY',
        ref,
        data.student.fullName,
        data.student.registrationNumber,
        data.student.programmeName,
        sem.academicYear,
        sem.semesterLabel,
        '',
        `${sem.coursesCount} paper(s)`,
        sem.creditsCompleted,
        '',
        '',
        sem.averagePercentage.toFixed(1),
        sem.standing,
        sem.termGpa.toFixed(2),
        '',
        sem.completed ? 'COMPLETED' : 'IN_PROGRESS',
      ]);
    }

    rows.push([
      'CUMULATIVE_SUMMARY',
      ref,
      data.student.fullName,
      data.student.registrationNumber,
      data.student.programmeName,
      '',
      'ALL_TERMS',
      '',
      data.summary.standing,
      data.summary.totalRegisteredCredits,
      '',
      '',
      data.summary.averagePercentage !== null ? data.summary.averagePercentage.toFixed(1) : '',
      '',
      data.summary.gpa !== null ? data.summary.gpa.toFixed(2) : '',
      '',
      'UNOFFICIAL_STATEMENT',
    ]);

    return {
      content: buildCsvDocument(headers, rows),
      filename: sanitizeExportFilename(
        `HIGHTECH-Unofficial-Transcript-${data.student.registrationNumber}-${dateStamp}`,
        'csv'
      ),
    };
  }

  const headers = [
    'Section',
    'Term',
    'Code',
    'Title',
    'Credits',
    'BodyOrLecturer',
    'Score',
    'MaxMarks',
    'Percentage',
    'Grade',
    'GradePoints',
    'Status',
    'DateOrNotes',
  ];
  const rows: unknown[][] = [
    [
      'STUDENT',
      [data.student.yearOfStudy ? `Year ${data.student.yearOfStudy}` : null, data.student.semesterLabel]
        .filter(Boolean)
        .join(' '),
      data.student.registrationNumber,
      data.student.fullName,
      data.summary.totalRegisteredCredits,
      data.student.programmeName,
      '',
      '',
      '',
      '',
      '',
      data.student.studentStatus,
      [data.student.campusName, data.student.departmentName].filter(Boolean).join(' | '),
    ],
    [
      'SUMMARY',
      'CUMULATIVE',
      'GPA',
      data.summary.standing,
      data.summary.totalRegisteredCredits,
      `${data.summary.releasedResultsCount} released / ${data.summary.passedAssessmentsCount} passed`,
      '',
      '',
      data.summary.averagePercentage !== null ? data.summary.averagePercentage.toFixed(1) : '',
      '',
      data.summary.gpa !== null ? data.summary.gpa.toFixed(2) : '',
      `Attendance ${data.summary.attendanceRatePct}%`,
      `Generated ${dateStamp}`,
    ],
  ];

  for (const sem of data.semesters) {
    rows.push([
      'SEMESTER_GPA',
      sem.semesterLabel,
      sem.academicYear,
      `${sem.coursesCount} paper(s)`,
      sem.creditsCompleted,
      sem.standing,
      '',
      '',
      sem.averagePercentage.toFixed(1),
      '',
      sem.termGpa.toFixed(2),
      `Cumulative GPA ${sem.cumulativeGpa.toFixed(2)}`,
      sem.completed ? 'Completed' : 'In Progress',
    ]);
  }

  for (const r of data.results) {
    const term = resolveResultTerm(r, unitByCode);
    const unit = unitByCode.get(normalizeCode(r.moduleCode));
    rows.push([
      'RESULT',
      `${term.academicYear} ${term.semester}`.trim(),
      r.moduleCode,
      r.examTitle,
      unit?.credits ?? 3,
      r.examBody,
      r.totalScore,
      r.totalMarks,
      r.percentage.toFixed(1),
      r.grade,
      r.gradePoints.toFixed(2),
      r.passed ? 'PASS' : 'FAIL',
      formatIsoDate(r.releasedAt ?? r.submittedAt),
    ]);
  }

  for (const u of data.units) {
    rows.push([
      'UNIT',
      [u.academicYear, u.semesterName].filter(Boolean).join(' '),
      u.code,
      u.title,
      u.credits,
      u.lecturerName ?? '',
      '',
      '',
      u.progressPercent !== null ? String(u.progressPercent) : '',
      '',
      '',
      u.moduleStatus,
      u.examEligible ? 'Exam eligible' : 'Pending clearance',
    ]);
  }

  for (const a of data.attendanceByUnit) {
    rows.push([
      'ATTENDANCE',
      '',
      a.unitCode,
      a.unitTitle,
      '',
      `${a.totalSessions} session(s)`,
      a.presentCount + a.lateCount + a.excusedCount,
      a.totalSessions,
      String(a.attendanceRatePct),
      '',
      '',
      a.examEligible ? 'ELIGIBLE' : 'HOLD',
      `Present ${a.presentCount}, Late ${a.lateCount}, Absent ${a.absentCount}, Excused ${a.excusedCount}`,
    ]);
  }

  return {
    content: buildCsvDocument(headers, rows),
    filename: sanitizeExportFilename(
      `HIGHTECH-Academic-Report-${data.student.registrationNumber}-${dateStamp}`,
      'csv'
    ),
  };
}

export function generateOfficialTranscriptCsv(
  transcript: AcademicTranscript,
  semesters: TranscriptSemesterRecord[],
  units: TranscriptUnitSnapshot[]
): { content: string; filename: string } {
  const headers = [
    'RecordType',
    'TranscriptNumber',
    'Edition',
    'Version',
    'Status',
    'StudentName',
    'AdmissionNumber',
    'Programme',
    'Qualification',
    'AcademicYear',
    'Semester',
    'UnitCode',
    'UnitTitle',
    'CreditUnits',
    'CourseworkScore',
    'ExamScore',
    'FinalScore',
    'Grade',
    'GradePoints',
    'AttemptType',
    'ResultStatus',
    'IssuedDate',
  ];
  const issuedDate = formatIsoDate(transcript.issuedAt ?? null);
  const rows: unknown[][] = [];

  for (const u of units) {
    rows.push([
      'UNIT_RESULT',
      transcript.transcriptNumber,
      transcript.transcriptType,
      transcript.version,
      transcript.status,
      transcript.studentName,
      transcript.admissionNumber,
      transcript.programmeName,
      transcript.qualificationName,
      u.academicYear,
      u.semester,
      u.unitCode,
      u.unitName,
      u.creditUnits,
      u.courseworkScore ?? '',
      u.examinationScore ?? '',
      u.finalScore ?? '',
      u.grade ?? '',
      u.gradePoints ?? '',
      u.attemptType,
      u.resultStatus,
      issuedDate,
    ]);
  }

  for (const s of semesters) {
    rows.push([
      'SEMESTER_SUMMARY',
      transcript.transcriptNumber,
      transcript.transcriptType,
      transcript.version,
      transcript.status,
      transcript.studentName,
      transcript.admissionNumber,
      transcript.programmeName,
      transcript.qualificationName,
      s.academicYear,
      s.semester,
      '',
      `Credits earned ${s.creditsEarned} of ${s.creditsAttempted}`,
      s.creditsEarned,
      '',
      '',
      s.averageScore !== null ? s.averageScore.toFixed(2) : '',
      '',
      s.semesterGpa !== null ? s.semesterGpa.toFixed(3) : '',
      '',
      s.approved ? 'APPROVED' : 'PENDING',
      issuedDate,
    ]);
  }

  const totalEarned = semesters.reduce((sum, s) => sum + (s.creditsEarned || 0), 0);
  const totalAttempted = semesters.reduce((sum, s) => sum + (s.creditsAttempted || 0), 0);
  rows.push([
    'CUMULATIVE_SUMMARY',
    transcript.transcriptNumber,
    transcript.transcriptType,
    transcript.version,
    transcript.status,
    transcript.studentName,
    transcript.admissionNumber,
    transcript.programmeName,
    transcript.qualificationName,
    '',
    'ALL_TERMS',
    '',
    transcript.classification ?? 'Not Classified',
    totalEarned || totalAttempted,
    '',
    '',
    transcript.cumulativeAverage !== null && transcript.cumulativeAverage !== undefined
      ? transcript.cumulativeAverage.toFixed(2)
      : '',
    transcript.classification ?? '',
    transcript.cumulativeGpa !== null && transcript.cumulativeGpa !== undefined
      ? transcript.cumulativeGpa.toFixed(3)
      : '',
    '',
    transcript.status,
    issuedDate,
  ]);

  return {
    content: buildCsvDocument(headers, rows),
    filename: sanitizeExportFilename(`HIGHTECH-Transcript-${transcript.transcriptNumber}`, 'csv'),
  };
}

export function generateTranscriptQueueCsv(
  transcripts: AcademicTranscript[]
): { content: string; filename: string } {
  const dateStamp = new Date().toISOString().slice(0, 10);
  const headers = [
    'TranscriptNumber',
    'Edition',
    'Version',
    'Status',
    'StudentName',
    'AdmissionNumber',
    'Programme',
    'Qualification',
    'CumulativeGPA',
    'CumulativeAverage',
    'Classification',
    'Purpose',
    'IssuedDate',
    'UpdatedDate',
  ];
  const rows = transcripts.map((t) => [
    t.transcriptNumber,
    t.transcriptType,
    t.version,
    t.status,
    t.studentName,
    t.admissionNumber,
    t.programmeName,
    t.qualificationName,
    t.cumulativeGpa !== null && t.cumulativeGpa !== undefined ? t.cumulativeGpa.toFixed(3) : '',
    t.cumulativeAverage !== null && t.cumulativeAverage !== undefined
      ? t.cumulativeAverage.toFixed(2)
      : '',
    t.classification ?? '',
    t.purpose ?? '',
    formatIsoDate(t.issuedAt ?? null),
    formatIsoDate(t.updatedAt ?? null),
  ]);

  return {
    content: buildCsvDocument(headers, rows),
    filename: sanitizeExportFilename(`HIGHTECH-Transcript-Register-${dateStamp}`, 'csv'),
  };
}
