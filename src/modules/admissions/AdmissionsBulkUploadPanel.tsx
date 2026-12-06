import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Copy,
  Download,
  FileSpreadsheet,
  Filter,
  Loader2,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Table2,
  UploadCloud,
  Users,
  XCircle,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { readSheet } from 'read-excel-file/browser';
import writeXlsxFile from 'write-excel-file/browser';

export interface AdmissionsBulkCommittedStudent {
  id: string;
  registrationNumber: string;
  applicationNumber?: string;
  fullName: string;
  email: string;
  programmeName: string;
  campusName: string;
  intakeName: string;
  meanGrade?: string;
  status: string;
  issuedAt: string;
}

interface ValidationRow {
  rowNumber: number;
  valid: boolean;
  status: 'VALID' | 'WARNING' | 'ERROR';
  errors: string[];
  warnings: string[];
  previewRegistrationNumber: string | null;
  data: {
    fullName: string;
    email: string;
    phoneNumber: string;
    nationalId: string;
    gender: string;
    campusId: string;
    campusName: string;
    departmentId: string;
    departmentName: string;
    programmeId: string;
    programmeName: string;
    intakeName: string;
    studyMode: string;
    meanGrade: string;
    guardianName: string;
    guardianPhone: string;
    guardianEmail: string;
  };
}

interface ValidationResponseData {
  summary: {
    totalRows: number;
    validCount: number;
    errorCount: number;
    warningCount: number;
    year: number;
    fileType?: string;
    fileName?: string;
  };
  rows: ValidationRow[];
  allowedCampuses: Array<{ id: string; code: string; name: string }>;
  allowedProgrammes: Array<{ id: string; code: string; title: string }>;
}

interface BulkCommitResponseData {
  importedCount: number;
  skippedCount: number;
  year: number;
  createdStudents: AdmissionsBulkCommittedStudent[];
  errors: Array<{ rowNumber: number; fullName: string; email: string; errors: string[] }>;
}

const TEMPLATE_HEADERS = [
  'fullName',
  'email',
  'phoneNumber',
  'nationalId',
  'programme',
  'campus',
  'intake',
  'meanGrade',
  'gender',
  'studyMode',
] as const;

const SAMPLE_ROWS_DATA: string[][] = [
  [
    'Mercy Chelangat Korir',
    'mkorir2026@student.hitech.ac.ke',
    '+254712340001',
    'ID-39201411',
    'DICT-L6',
    'Nairobi Main Campus',
    'September 2026 Intake',
    'B+',
    'FEMALE',
    'FULL_TIME',
  ],
  [
    'Daniel Mwangi Njoroge',
    'dnjoroge2026@student.hitech.ac.ke',
    '+254723450002',
    'ID-38492018',
    'DSE-L6',
    'Westlands Technology Park Campus',
    'September 2026 Intake',
    'B',
    'MALE',
    'FULL_TIME',
  ],
  [
    'Fatuma Hassan Ali',
    'fali2026@student.hitech.ac.ke',
    '+254734560003',
    'ID-40192837',
    'CICT-L5',
    'Mombasa Coastal Campus',
    'September 2026 Intake',
    'C+',
    'FEMALE',
    'PART_TIME',
  ],
];

function sanitizeCsvCell(value: unknown): string {
  const raw = String(value ?? '');
  const trimmed = raw.trimStart();
  const safe =
    trimmed.startsWith('=') ||
    trimmed.startsWith('+') ||
    trimmed.startsWith('-') ||
    trimmed.startsWith('@') ||
    trimmed.startsWith('\t') ||
    trimmed.startsWith('\r')
      ? `'${raw}`
      : raw;
  return `"${safe.replaceAll('"', '""')}"`;
}

function serializeCsvCell(value: string): string {
  if (value.includes(',') || value.includes('"') || value.includes('\n')) {
    return `"${value.replaceAll('"', '""')}"`;
  }
  return value;
}

function matrixToCsv(matrix: string[][]): string {
  return matrix.map((row) => row.map((cell) => serializeCsvCell(cell)).join(',')).join('\n');
}

function parseClientDelimited(text: string): string[][] {
  const cleaned = text.replace(/^\uFEFF/, '');
  const firstLine = cleaned.split(/\r?\n/).find((l) => l.trim().length > 0) ?? '';
  const tabCount = (firstLine.match(/\t/g) ?? []).length;
  const commaCount = (firstLine.match(/,/g) ?? []).length;
  const delimiter = tabCount > 0 && tabCount >= commaCount ? '\t' : ',';

  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    const next = cleaned[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(cell.trim());
      if (row.some((c) => c.length > 0)) rows.push(row);
      row = [];
      cell = '';
      i += 1;
    } else if (ch === '\n' || ch === '\r') {
      row.push(cell.trim());
      if (row.some((c) => c.length > 0)) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }

  row.push(cell.trim());
  if (row.some((c) => c.length > 0)) rows.push(row);
  return rows;
}

function formatExcelCell(val: unknown): string {
  if (val === null || val === undefined) return '';
  if (val instanceof Date) {
    return Number.isNaN(val.getTime()) ? '' : val.toISOString().slice(0, 10);
  }
  return String(val).trim();
}

async function fileToBase64(file: File): Promise<string> {
  const buf = await file.arrayBuffer();
  const bytes = new Uint8Array(buf);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

const DEFAULT_CSV_TEXT = matrixToCsv([[...TEMPLATE_HEADERS], ...SAMPLE_ROWS_DATA]);

export default function AdmissionsBulkUploadPanel({
  onStudentsCommitted,
  onViewQueue,
}: {
  onStudentsCommitted?: (students: AdmissionsBulkCommittedStudent[]) => void | Promise<void>;
  onViewQueue?: () => void;
}) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [academicYear, setAcademicYear] = useState<number>(2026);
  const [csvText, setCsvText] = useState<string>(DEFAULT_CSV_TEXT);
  const [fileName, setFileName] = useState<string>('admissions-intake-sample.csv');
  const [binaryFilePayload, setBinaryFilePayload] = useState<{
    fileBase64: string;
    fileName: string;
  } | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [editorMode, setEditorMode] = useState<'grid' | 'raw'>('raw');

  const [validating, setValidating] = useState(false);
  const [committing, setCommitting] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const [validationResult, setValidationResult] = useState<ValidationResponseData | null>(null);
  const [validatedFingerprint, setValidatedFingerprint] = useState<string | null>(null);
  const [rowFilter, setRowFilter] = useState<'ALL' | 'VALID' | 'WARNING' | 'ERROR'>('ALL');
  const [commitValidOnly, setCommitValidOnly] = useState(false);

  const [commitResult, setCommitResult] = useState<BulkCommitResponseData | null>(null);
  const [copiedReg, setCopiedReg] = useState<string | null>(null);

  const parsedMatrix = useMemo(() => parseClientDelimited(csvText), [csvText]);
  const detectedDataRows = Math.max(0, parsedMatrix.length - 1);

  const currentFingerprint = `${academicYear}::${binaryFilePayload ? binaryFilePayload.fileName + ':' + binaryFilePayload.fileBase64.slice(0, 64) : ''}::${csvText}`;
  const isStaleValidation =
    validationResult !== null && validatedFingerprint !== currentFingerprint;

  const handleDownloadCsvTemplate = () => {
    const csvContent = matrixToCsv([
      [...TEMPLATE_HEADERS],
      [
        'Mercy Chelangat Korir',
        'mkorir2026@student.hitech.ac.ke',
        '+254712340001',
        'ID-39201411',
        'DICT-L6',
        'Nairobi Main Campus',
        `September ${academicYear} Intake`,
        'B+',
        'FEMALE',
        'FULL_TIME',
      ],
      [
        'Daniel Mwangi Njoroge',
        'dnjoroge2026@student.hitech.ac.ke',
        '+254723450002',
        'ID-38492018',
        'DSE-L6',
        'Westlands Technology Park Campus',
        `September ${academicYear} Intake`,
        'B',
        'MALE',
        'FULL_TIME',
      ],
    ]);
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `hitech-admissions-bulk-template-${academicYear}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleDownloadXlsxTemplate = async () => {
    const sheetData = [
      TEMPLATE_HEADERS.map((header) => ({
        value: header,
        fontWeight: 'bold' as const,
        backgroundColor: '#E2E8F0',
      })),
      ...SAMPLE_ROWS_DATA.map((row) =>
        row.map((cell, idx) => ({
          type: String,
          value: idx === 6 ? `September ${academicYear} Intake` : cell,
        }))
      ),
    ];
    await writeXlsxFile(sheetData, {
      sheet: 'Student Intake',
    }).toFile(`hitech-admissions-bulk-template-${academicYear}.xlsx`);
  };

  const handleLoadFreshSample = () => {
    const suffix = String(Date.now()).slice(-4);
    const sampleRows = [
      [...TEMPLATE_HEADERS],
      [
        'Mercy Chelangat Korir',
        `mercy.korir.${suffix}@student.hitech.ac.ke`,
        `+25471234${suffix}`,
        `ID-41${suffix}01`,
        'DICT-L6',
        'Nairobi Main Campus',
        `September ${academicYear} Intake`,
        'B+',
        'FEMALE',
        'FULL_TIME',
      ],
      [
        'Daniel Mwangi Njoroge',
        `daniel.njoroge.${suffix}@student.hitech.ac.ke`,
        `+25472345${suffix}`,
        `ID-41${suffix}02`,
        'DSE-L6',
        'Westlands Technology Park Campus',
        `September ${academicYear} Intake`,
        'B',
        'MALE',
        'FULL_TIME',
      ],
      [
        'Fatuma Hassan Ali',
        `fatuma.ali.${suffix}@student.hitech.ac.ke`,
        `+25473456${suffix}`,
        `ID-41${suffix}03`,
        'CICT-L5',
        'Mombasa Coastal Campus',
        `September ${academicYear} Intake`,
        'C+',
        'FEMALE',
        'PART_TIME',
      ],
      [
        'Kevin Ochieng Otieno',
        `kevin.otieno.${suffix}@student.hitech.ac.ke`,
        `+25471988${suffix}`,
        `ID-41${suffix}04`,
        'DBM-L6',
        'Nairobi Main Campus',
        `September ${academicYear} Intake`,
        'B-',
        'MALE',
        'EVENING',
      ],
    ];
    setBinaryFilePayload(null);
    setFileName(`admissions-sample-${suffix}.csv`);
    setCsvText(matrixToCsv(sampleRows));
    setValidationResult(null);
    setCommitResult(null);
    setErrorBanner(null);
  };

  const processSelectedFile = async (file: File) => {
    setErrorBanner(null);
    setCommitResult(null);
    setValidationResult(null);

    if (file.size > 5 * 1024 * 1024) {
      setErrorBanner('Selected file exceeds the 5 MB upload limit.');
      return;
    }

    const lowerName = file.name.toLowerCase();
    if (lowerName.endsWith('.xls') && !lowerName.endsWith('.xlsx')) {
      // Legacy .xls can occasionally be SpreadsheetML XML or binary BIFF8
      const b64 = await fileToBase64(file);
      const textPreview = await file.text().catch(() => '');
      if (textPreview.includes('<Workbook')) {
        setBinaryFilePayload({ fileBase64: b64, fileName: file.name });
        setFileName(file.name);
        setCsvText('<!-- XML Spreadsheet loaded — click Validate to parse -->');
        return;
      }
      setErrorBanner(
        'Legacy Excel (.xls) binary workbooks are not supported directly. Save as .xlsx or CSV UTF-8 in Excel and upload again.'
      );
      return;
    }

    if (lowerName.endsWith('.xlsx')) {
      try {
        const [sheetRows, base64] = await Promise.all([readSheet(file), fileToBase64(file)]);
        const stringMatrix = sheetRows
          .map((row) => row.map((cell) => formatExcelCell(cell)))
          .filter((row) => row.some((c) => c.length > 0));
        if (stringMatrix.length < 2) {
          setErrorBanner('The uploaded .xlsx workbook must have a header row and at least one student row.');
          return;
        }
        setFileName(file.name);
        setBinaryFilePayload({ fileBase64: base64, fileName: file.name });
        setCsvText(matrixToCsv(stringMatrix));
        setEditorMode('grid');
      } catch (err) {
        setErrorBanner(
          err instanceof Error
            ? `Could not read .xlsx workbook: ${err.message}`
            : 'Unable to parse uploaded .xlsx file.'
        );
      }
      return;
    }

    if (
      !lowerName.endsWith('.csv') &&
      !lowerName.endsWith('.tsv') &&
      !lowerName.endsWith('.txt') &&
      file.type &&
      !file.type.includes('csv') &&
      !file.type.includes('text') &&
      !file.type.includes('tab-separated')
    ) {
      setErrorBanner('Unsupported file type. Upload a .xlsx, .csv, or .tsv spreadsheet.');
      return;
    }

    const text = await file.text();
    setBinaryFilePayload(null);
    setFileName(file.name);
    setCsvText(text);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      await processSelectedFile(file);
    }
    e.target.value = '';
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      await processSelectedFile(file);
    }
  };

  const handleCellEdit = (rowIndex: number, colIndex: number, nextValue: string) => {
    const nextMatrix = parsedMatrix.map((row, rIdx) => {
      if (rIdx !== rowIndex) return row;
      const padded = [...row];
      while (padded.length <= colIndex) padded.push('');
      padded[colIndex] = nextValue;
      return padded;
    });
    setBinaryFilePayload(null);
    setCsvText(matrixToCsv(nextMatrix));
  };

  const buildRequestPayload = () => {
    if (binaryFilePayload) {
      return {
        fileBase64: binaryFilePayload.fileBase64,
        fileName: binaryFilePayload.fileName,
        year: academicYear,
      };
    }
    return {
      csvText,
      fileName,
      year: academicYear,
    };
  };

  const handleValidate = async () => {
    setErrorBanner(null);
    setCommitResult(null);
    setValidating(true);

    try {
      const res = await fetch('/api/admissions/bulk-registration/validate', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(buildRequestPayload()),
      });

      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        setErrorBanner(json?.error || 'Failed to validate student registration spreadsheet.');
        setValidationResult(null);
        return;
      }

      setValidationResult(json.data as ValidationResponseData);
      setValidatedFingerprint(currentFingerprint);
      setRowFilter('ALL');
      setCommitValidOnly(false);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Network error while validating spreadsheet.');
    } finally {
      setValidating(false);
    }
  };

  const handleCommit = async () => {
    if (!validationResult || isStaleValidation) return;
    setErrorBanner(null);
    setCommitting(true);

    try {
      const res = await fetch('/api/admissions/bulk-registration/commit', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...buildRequestPayload(),
          commitValidOnly,
        }),
      });

      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        setErrorBanner(json?.error || 'Failed to commit bulk student registrations.');
        return;
      }

      const data = json.data as BulkCommitResponseData;
      setCommitResult(data);
      await onStudentsCommitted?.(data.createdStudents);

      try {
        confetti({
          particleCount: 80,
          spread: 65,
          origin: { y: 0.6 },
        });
      } catch {
        // Ignore in headless environments
      }
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Network error committing records.');
    } finally {
      setCommitting(false);
    }
  };

  const handleExportCommittedCsv = () => {
    if (!commitResult || commitResult.createdStudents.length === 0) return;
    const headers = [
      'RegistrationNumber',
      'ApplicationNumber',
      'FullName',
      'Email',
      'Programme',
      'Campus',
      'Intake',
      'MeanGrade',
      'Status',
      'IssuedAt',
    ];
    const lines = [
      headers.map((h) => sanitizeCsvCell(h)).join(','),
      ...commitResult.createdStudents.map((s) =>
        [
          s.registrationNumber,
          s.applicationNumber ?? '',
          s.fullName,
          s.email,
          s.programmeName,
          s.campusName,
          s.intakeName,
          s.meanGrade ?? '',
          s.status,
          s.issuedAt,
        ]
          .map((cell) => sanitizeCsvCell(cell))
          .join(',')
      ),
    ];
    const blob = new Blob([`\uFEFF${lines.join('\r\n')}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `hitech-admissions-registered-students-${commitResult.year}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleExportCommittedXlsx = async () => {
    if (!commitResult || commitResult.createdStudents.length === 0) return;
    const headers = [
      'Registration Number',
      'Application Ref',
      'Full Name',
      'Email',
      'Programme',
      'Campus',
      'Intake',
      'KCSE Grade',
      'Status',
      'Issued At',
    ];
    const sheetData = [
      headers.map((h) => ({ value: h, fontWeight: 'bold' as const, backgroundColor: '#E2E8F0' })),
      ...commitResult.createdStudents.map((s) => [
        { type: String, value: s.registrationNumber },
        { type: String, value: s.applicationNumber ?? '' },
        { type: String, value: s.fullName },
        { type: String, value: s.email },
        { type: String, value: s.programmeName },
        { type: String, value: s.campusName },
        { type: String, value: s.intakeName },
        { type: String, value: s.meanGrade ?? '' },
        { type: String, value: s.status },
        { type: String, value: s.issuedAt },
      ]),
    ];
    await writeXlsxFile(sheetData, {
      sheet: 'Registered Students',
    }).toFile(`hitech-admissions-registered-students-${commitResult.year}.xlsx`);
  };

  const handleCopy = (regNo: string) => {
    navigator.clipboard.writeText(regNo);
    setCopiedReg(regNo);
    setTimeout(() => setCopiedReg(null), 1800);
  };

  const filteredRows = (validationResult?.rows ?? []).filter((r) => {
    if (rowFilter === 'VALID') return r.status === 'VALID';
    if (rowFilter === 'WARNING') return r.status === 'WARNING';
    if (rowFilter === 'ERROR') return r.status === 'ERROR';
    return true;
  });

  const canCommit =
    Boolean(validationResult) &&
    !isStaleValidation &&
    (validationResult?.summary.validCount ?? 0) > 0 &&
    ((validationResult?.summary.errorCount ?? 0) === 0 || commitValidOnly);

  return (
    <div className="space-y-6">
      {/* UPLOAD & TEMPLATE WORKSPACE */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <div className="max-w-2xl">
            <h2 className="text-base font-bold text-[#102D50] flex items-center gap-2">
              <FileSpreadsheet className="text-[#1769AA] shrink-0" size={18} />
              <span>Bulk CSV &amp; Excel Student Registration Upload</span>
            </h2>
            <p className="text-xs text-slate-600 mt-1 leading-relaxed">
              Upload <span className="font-mono font-semibold">.xlsx</span>,{' '}
              <span className="font-mono font-semibold">.csv</span>, or{' '}
              <span className="font-mono font-semibold">.tsv</span> intake rosters, preview and fix
              validation checks row-by-row, and commit approved student records with sequential{' '}
              <span className="font-mono font-semibold text-[#102D50]">
                HCA/STU/{academicYear}/XXXX
              </span>{' '}
              registration numbers.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Intake Academic Year"
              value={academicYear}
              onChange={(e) => setAcademicYear(Number(e.target.value))}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-[#102D50] tabular-nums"
            >
              <option value={2026}>2026 Intake Year</option>
              <option value={2025}>2025 Prior Year</option>
              <option value={2027}>2027 Future Year</option>
            </select>

            <button
              type="button"
              onClick={handleDownloadXlsxTemplate}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-3 py-2 text-xs font-semibold text-[#102D50] whitespace-nowrap shrink-0 transition"
            >
              <Download size={14} />
              <span>Excel Template (.xlsx)</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadCsvTemplate}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-3 py-2 text-xs font-semibold text-[#102D50] whitespace-nowrap shrink-0 transition"
            >
              <Download size={14} />
              <span>CSV Template</span>
            </button>

            <button
              type="button"
              onClick={handleLoadFreshSample}
              className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 px-3 py-2 text-xs font-semibold text-[#1769AA] whitespace-nowrap shrink-0 transition"
            >
              <Sparkles size={14} />
              <span>Load Fresh Sample</span>
            </button>
          </div>
        </div>

        {errorBanner && (
          <div
            role="alert"
            className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-900 flex items-start justify-between gap-3"
          >
            <div className="flex items-start gap-2 font-semibold">
              <ShieldAlert className="w-4 h-4 text-[#B83232] shrink-0 mt-0.5" />
              <span>{errorBanner}</span>
            </div>
            <button
              type="button"
              onClick={() => setErrorBanner(null)}
              className="underline font-semibold shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Dropzone & Schema Reference */}
          <div className="lg:col-span-4 space-y-3">
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,.csv,.tsv,.txt,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
              onChange={handleFileChange}
              className="hidden"
            />
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              role="button"
              tabIndex={0}
              className={`w-full rounded-xl border-2 border-dashed p-6 text-center transition cursor-pointer flex flex-col items-center gap-2 ${
                dragActive
                  ? 'border-[#1769AA] bg-blue-50/70'
                  : 'border-slate-300 bg-[#F4F7FB] hover:border-[#1769AA] hover:bg-blue-50/40'
              }`}
            >
              <div className="w-10 h-10 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-[#1769AA]">
                <UploadCloud size={18} />
              </div>
              <div className="text-xs font-bold text-[#102D50]">
                Drop Excel (.xlsx) or CSV file here, or browse
              </div>
              <p className="text-[11px] text-slate-600">
                Active file:{' '}
                <span className="font-mono font-semibold text-slate-800">{fileName}</span>
              </p>
              <span className="text-[11px] text-slate-500 tabular-nums">
                Up to 500 student rows · Max 5 MB
              </span>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-[11px] text-slate-700 space-y-1.5">
              <div className="font-bold uppercase tracking-wide text-[10px] text-[#102D50]">
                Spreadsheet Column Mapping
              </div>
              <p className="leading-relaxed">
                <strong className="text-slate-900">Required:</strong>{' '}
                <code className="font-mono">fullName</code>,{' '}
                <code className="font-mono">email</code>
                <br />
                <strong className="text-slate-900">Optional:</strong>{' '}
                <code className="font-mono">phoneNumber</code>,{' '}
                <code className="font-mono">nationalId</code>,{' '}
                <code className="font-mono">programme</code>,{' '}
                <code className="font-mono">campus</code>,{' '}
                <code className="font-mono">intake</code>,{' '}
                <code className="font-mono">meanGrade</code>,{' '}
                <code className="font-mono">gender</code>,{' '}
                <code className="font-mono">studyMode</code>,{' '}
                <code className="font-mono">guardianName</code>,{' '}
                <code className="font-mono">guardianPhone</code>
              </p>
            </div>
          </div>

          {/* Data Preview / Inline Editor */}
          <div className="lg:col-span-8 flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-[#102D50]">
                  Batch Staging Input &amp; Inline Editor
                </span>
                <span className="text-[11px] text-slate-500 tabular-nums">
                  {detectedDataRows} data row(s)
                </span>
              </div>

              <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => setEditorMode('raw')}
                  className={`rounded-md px-2.5 py-1 transition ${
                    editorMode === 'raw'
                      ? 'bg-white text-[#102D50] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  CSV / Excel Paste
                </button>
                <button
                  type="button"
                  onClick={() => setEditorMode('grid')}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 transition ${
                    editorMode === 'grid'
                      ? 'bg-white text-[#102D50] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Table2 size={12} />
                  <span>Editable Grid</span>
                </button>
              </div>
            </div>

            {editorMode === 'raw' ? (
              <textarea
                aria-label="Bulk student CSV or Excel tab-separated data editor"
                value={csvText}
                onChange={(e) => {
                  setBinaryFilePayload(null);
                  setCsvText(e.target.value);
                }}
                rows={8}
                spellCheck={false}
                className="w-full rounded-lg border border-slate-300 bg-slate-50 focus:bg-white p-3 font-mono text-[11px] text-slate-800 leading-relaxed focus:ring-2 focus:ring-[#1769AA] outline-none"
                placeholder="Paste CSV or Excel rows here, or drop an .xlsx / .csv file on the left..."
              />
            ) : (
              <div className="max-h-56 overflow-auto rounded-lg border border-slate-200 bg-white">
                {parsedMatrix.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-500">
                    No rows available to display in grid mode.
                  </div>
                ) : (
                  <table className="w-full text-left text-[11px] border-collapse">
                    <thead className="sticky top-0 bg-slate-100 text-slate-700 font-semibold border-b border-slate-200">
                      <tr>
                        <th className="px-2 py-2 border-r border-slate-200 w-10 text-center">#</th>
                        {parsedMatrix[0].map((header, cIdx) => (
                          <th
                            key={cIdx}
                            className="px-2.5 py-2 border-r border-slate-200 whitespace-nowrap font-mono"
                          >
                            {header || `Col ${cIdx + 1}`}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {parsedMatrix.slice(1).map((row, rOffset) => {
                        const actualRowIdx = rOffset + 1;
                        return (
                          <tr key={actualRowIdx} className="hover:bg-slate-50/70">
                            <td className="px-2 py-1.5 border-r border-slate-100 text-center font-mono text-slate-400 tabular-nums">
                              {actualRowIdx + 1}
                            </td>
                            {parsedMatrix[0].map((_, cIdx) => (
                              <td key={cIdx} className="p-0 border-r border-slate-100 min-w-[120px]">
                                <input
                                  type="text"
                                  value={row[cIdx] ?? ''}
                                  onChange={(e) => handleCellEdit(actualRowIdx, cIdx, e.target.value)}
                                  className="w-full px-2.5 py-1.5 bg-transparent focus:bg-blue-50/40 outline-none text-slate-800"
                                />
                              </td>
                            ))}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              {isStaleValidation ? (
                <span className="text-xs font-semibold text-amber-800 flex items-center gap-1.5">
                  <AlertTriangle size={14} className="shrink-0" />
                  Input or year changed — re-validate before committing records.
                </span>
              ) : (
                <span className="text-[11px] text-slate-500">
                  1. Upload or paste roster → 2. Validate &amp; preview rows → 3. Commit to database
                </span>
              )}

              <button
                type="button"
                disabled={validating || (!csvText.trim() && !binaryFilePayload)}
                onClick={handleValidate}
                className="inline-flex items-center gap-2 rounded-lg bg-[#102D50] hover:bg-[#1769AA] text-white px-4 py-2.5 text-xs font-bold whitespace-nowrap shrink-0 transition disabled:opacity-50"
              >
                {validating ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : isStaleValidation ? (
                  <RefreshCw size={14} />
                ) : (
                  <CheckCircle2 size={14} />
                )}
                <span>
                  {validating
                    ? 'Validating Records...'
                    : isStaleValidation
                    ? 'Re-Validate Batch'
                    : 'Validate & Preview Batch'}
                </span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* PRE-COMMIT VALIDATION PREVIEW */}
      {validationResult && (
        <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
            <div>
              <h3 className="text-sm font-bold text-[#102D50]">
                Pre-Commit Validation Preview ({validationResult.summary.year})
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Dry-run verification complete — zero records have been written to the database yet.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold">
              <Filter size={14} className="text-slate-400 mr-1" />
              {(['ALL', 'VALID', 'WARNING', 'ERROR'] as const).map((tab) => {
                const count =
                  tab === 'ALL'
                    ? validationResult.summary.totalRows
                    : tab === 'VALID'
                    ? validationResult.summary.validCount - validationResult.summary.warningCount
                    : tab === 'WARNING'
                    ? validationResult.summary.warningCount
                    : validationResult.summary.errorCount;
                return (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setRowFilter(tab)}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold tabular-nums whitespace-nowrap shrink-0 transition ${
                      rowFilter === tab
                        ? 'bg-[#102D50] text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {tab === 'ALL'
                      ? `All (${count})`
                      : tab === 'VALID'
                      ? `Clean (${count})`
                      : tab === 'WARNING'
                      ? `Warnings (${count})`
                      : `Errors (${count})`}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 4 Metric Tiles */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="rounded-lg border border-slate-200 bg-[#F4F7FB] p-3.5">
              <div className="text-[11px] font-semibold text-slate-500">Total Parsed Rows</div>
              <div className="text-2xl font-extrabold text-[#102D50] mt-1 tabular-nums">
                {validationResult.summary.totalRows}
              </div>
            </div>
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3.5">
              <div className="text-[11px] font-semibold text-emerald-800">Ready to Commit</div>
              <div className="text-2xl font-extrabold text-emerald-800 mt-1 tabular-nums">
                {validationResult.summary.validCount}
              </div>
            </div>
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3.5">
              <div className="text-[11px] font-semibold text-amber-800">Auto-Default Warnings</div>
              <div className="text-2xl font-extrabold text-amber-800 mt-1 tabular-nums">
                {validationResult.summary.warningCount}
              </div>
            </div>
            <div className="rounded-lg border border-rose-200 bg-rose-50 p-3.5">
              <div className="text-[11px] font-semibold text-rose-800">Errors / Duplicates</div>
              <div className="text-2xl font-extrabold text-[#B83232] mt-1 tabular-nums">
                {validationResult.summary.errorCount}
              </div>
            </div>
          </div>

          {/* Row Validation Table */}
          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-[11px] font-semibold uppercase text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="p-3 whitespace-nowrap">Row</th>
                  <th className="p-3 whitespace-nowrap">Status</th>
                  <th className="p-3 whitespace-nowrap">Preview Reg No</th>
                  <th className="p-3">Student &amp; Contact</th>
                  <th className="p-3">Programme, Campus &amp; Grade</th>
                  <th className="p-3">Validation Feedback</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredRows.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-6 text-center text-xs text-slate-500">
                      No rows match the selected validation filter.
                    </td>
                  </tr>
                ) : (
                  filteredRows.map((row) => (
                    <tr
                      key={row.rowNumber}
                      className={
                        row.status === 'ERROR'
                          ? 'bg-rose-50/50'
                          : row.status === 'WARNING'
                          ? 'bg-amber-50/30'
                          : 'hover:bg-slate-50/70'
                      }
                    >
                      <td className="p-3 font-mono font-semibold text-slate-500 tabular-nums whitespace-nowrap">
                        #{row.rowNumber}
                      </td>
                      <td className="p-3 whitespace-nowrap">
                        {row.status === 'VALID' ? (
                          <span className="inline-flex items-center gap-1 rounded-md bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-900">
                            <CheckCircle2 size={12} /> VALID
                          </span>
                        ) : row.status === 'WARNING' ? (
                          <span className="inline-flex items-center gap-1 rounded-md bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                            <AlertTriangle size={12} /> WARNING
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-md bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-[#B83232]">
                            <XCircle size={12} /> ERROR
                          </span>
                        )}
                      </td>
                      <td className="p-3 font-mono font-semibold whitespace-nowrap tabular-nums">
                        {row.previewRegistrationNumber ? (
                          <span className="rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 text-[#102D50]">
                            {row.previewRegistrationNumber}
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="p-3">
                        <div className="font-bold text-slate-900">{row.data.fullName || '—'}</div>
                        <div className="text-[11px] text-slate-600 font-mono">
                          {row.data.email || 'Missing email'}
                        </div>
                        <div className="text-[10px] text-slate-500 font-mono tabular-nums">
                          {[row.data.phoneNumber, row.data.nationalId].filter(Boolean).join(' · ')}
                        </div>
                      </td>
                      <td className="p-3">
                        <div className="font-semibold text-slate-800">{row.data.programmeName}</div>
                        <div className="text-[11px] text-slate-600">
                          {row.data.campusName} · {row.data.intakeName}
                        </div>
                        <div className="text-[10px] text-slate-500">
                          Grade {row.data.meanGrade} · {row.data.studyMode.replaceAll('_', ' ')}
                        </div>
                      </td>
                      <td className="p-3 space-y-1 max-w-xs">
                        {row.errors.length === 0 && row.warnings.length === 0 && (
                          <span className="text-emerald-800 font-semibold">
                            Passed uniqueness, campus, and programme checks.
                          </span>
                        )}
                        {row.errors.map((err, idx) => (
                          <div key={idx} className="text-[#B83232] font-semibold leading-snug">
                            • {err}
                          </div>
                        ))}
                        {row.warnings.map((warn, idx) => (
                          <div key={idx} className="text-amber-800 leading-snug">
                            • {warn}
                          </div>
                        ))}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Commit Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-slate-200 bg-[#F4F7FB] p-4">
            <div className="space-y-1 text-xs">
              {validationResult.summary.errorCount > 0 && validationResult.summary.validCount > 0 ? (
                <label className="inline-flex items-center gap-2 font-semibold text-[#102D50] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={commitValidOnly}
                    onChange={(e) => setCommitValidOnly(e.target.checked)}
                    className="accent-[#1769AA]"
                  />
                  <span>
                    Skip {validationResult.summary.errorCount} invalid row(s) and commit only the{' '}
                    {validationResult.summary.validCount} valid student record(s)
                  </span>
                </label>
              ) : validationResult.summary.validCount === 0 ? (
                <span className="font-semibold text-[#B83232]">
                  Resolve validation errors in the staging input above and re-validate before committing.
                </span>
              ) : (
                <span className="font-semibold text-emerald-900 flex items-center gap-1.5">
                  <CheckCircle2 size={15} className="text-emerald-700 shrink-0" />
                  All {validationResult.summary.validCount} student record(s) passed validation and are ready to commit.
                </span>
              )}
            </div>

            <button
              type="button"
              disabled={!canCommit || committing}
              onClick={handleCommit}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white px-5 py-2.5 text-xs font-bold whitespace-nowrap shrink-0 transition disabled:opacity-45"
            >
              {committing ? <Loader2 size={15} className="animate-spin" /> : <Users size={15} />}
              <span>
                {committing
                  ? 'Committing Batch...'
                  : `Commit ${validationResult.summary.validCount} Student(s) to Database`}
              </span>
            </button>
          </div>
        </section>
      )}

      {/* POST-COMMIT LEDGER */}
      {commitResult && (
        <section className="rounded-xl border border-emerald-300 bg-emerald-50 p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-emerald-950 flex items-center gap-2">
                <CheckCircle2 size={18} className="text-emerald-700 shrink-0" />
                <span className="tabular-nums">
                  Committed {commitResult.importedCount} Student Registration(s) to Database
                </span>
              </h3>
              <p className="text-xs text-emerald-900 mt-0.5 tabular-nums">
                Admission records, student profiles, and sequential{' '}
                <span className="font-mono font-semibold">HCA/STU</span> registration numbers have
                been recorded ({commitResult.skippedCount} skipped).
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleExportCommittedXlsx}
                className="inline-flex items-center gap-1.5 rounded-lg bg-white border border-emerald-300 hover:bg-emerald-100 px-3 py-2 text-xs font-bold text-emerald-900 whitespace-nowrap shrink-0 transition"
              >
                <Download size={14} />
                <span>Export Excel (.xlsx)</span>
              </button>
              <button
                type="button"
                onClick={handleExportCommittedCsv}
                className="inline-flex items-center gap-1.5 rounded-lg bg-white border border-emerald-300 hover:bg-emerald-100 px-3 py-2 text-xs font-bold text-emerald-900 whitespace-nowrap shrink-0 transition"
              >
                <Download size={14} />
                <span>Export CSV</span>
              </button>
              {onViewQueue && (
                <button
                  type="button"
                  onClick={onViewQueue}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#102D50] hover:bg-[#1769AA] px-3 py-2 text-xs font-bold text-white whitespace-nowrap shrink-0 transition"
                >
                  <span>View Application Queue</span>
                  <ArrowRight size={14} />
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {commitResult.createdStudents.map((stu) => (
              <div
                key={stu.id}
                className="flex items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-white px-4 py-3 text-xs"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-bold text-[#102D50] text-sm tabular-nums">
                      {stu.registrationNumber}
                    </span>
                    {stu.applicationNumber && (
                      <span className="font-mono text-[11px] text-slate-500">
                        {stu.applicationNumber}
                      </span>
                    )}
                  </div>
                  <div className="font-bold text-slate-900 truncate">{stu.fullName}</div>
                  <div className="text-[11px] text-slate-500 truncate">
                    {stu.email} · {stu.programmeName}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy(stu.registrationNumber)}
                  className="inline-flex items-center gap-1 rounded-md bg-blue-50 hover:bg-blue-100 px-2.5 py-1.5 text-[11px] font-semibold text-[#1769AA] whitespace-nowrap shrink-0"
                >
                  <Copy size={12} />
                  <span>{copiedReg === stu.registrationNumber ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
