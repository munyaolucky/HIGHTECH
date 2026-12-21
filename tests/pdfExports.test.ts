import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { parseContentDispositionFilename } from '../src/lib/download.ts';
import {
  buildAcademicTranscriptFilename,
  exportAcademicTranscriptPdfBytes,
  exportTranscriptRegisterPdfBytes,
} from '../src/modules/student/services/transcriptPdf.ts';
import {
  buildFinancialSummaryFilename,
  exportFinancialSummaryPdfBytes,
} from '../src/modules/finance/financeSummaryPdf.ts';
import FinancePortal from '../src/modules/finance/FinancePortal.tsx';
import ResultsPage from '../src/modules/student/pages/exams/ResultsPage.tsx';
import StudentQuickActionToolbar from '../src/modules/student/components/StudentQuickActionToolbar.tsx';

function pdfText(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString('latin1');
}

test('exportAcademicTranscriptPdfBytes builds valid verified official transcript PDF', () => {
  const bytes = exportAcademicTranscriptPdfBytes({
    student: {
      registrationNumber: 'HCA/STU/2026/042',
      fullName: 'Brian\r\nOtieno',
      programmeName: 'Diploma in Computer Science',
    },
    gpa: 3.67,
    gpaScale: 4.0,
    averagePercentage: 76.5,
    totalRegisteredCredits: 12,
    results: [
      {
        moduleCode: 'CS-201',
        examTitle: 'Data Structures & Algorithms',
        examBody: 'KNEC',
        totalScore: 81,
        totalMarks: 100,
        percentage: 81,
        grade: 'A',
        passed: true,
        releasedAt: '2026-11-12T10:00:00.000Z',
      },
      {
        moduleCode: 'CS-204',
        examTitle: 'Database Systems Administration',
        examBody: 'INTERNAL',
        totalScore: 72,
        totalMarks: 100,
        percentage: 72,
        grade: 'A',
        passed: true,
        releasedAt: '2026-11-14T10:00:00.000Z',
      },
    ],
    semesterGpaTrend: [
      {
        semesterLabel: 'Semester 1 (2026)',
        termGpa: 3.67,
        cumulativeGpa: 3.67,
        creditsCompleted: 12,
        averagePercentage: 76.5,
        standing: 'Distinction',
      },
    ],
    verification: {
      verificationCode: 'HCA-TRX-2026-9911',
      approvedByName: 'Dr. Grace Mwangi',
      status: 'ISSUED',
      issuedAt: '2026-11-15T09:00:00.000Z',
    },
    generatedAt: '2026-11-15T09:00:00.000Z',
  });

  assert.equal(Buffer.from(bytes.slice(0, 5)).toString('ascii'), '%PDF-');
  const raw = pdfText(bytes);
  assert.ok(raw.includes('HCA/STU/2026/042'));
  assert.ok(raw.includes('CS-201'));
  assert.ok(raw.includes('HCA-TRX-2026-9911'));
  assert.ok(raw.includes('3.67 / 4.00'));
  assert.ok(!raw.includes('Brian\r\nOtieno'));
});

test('exportAcademicTranscriptPdfBytes handles empty results with registered units gracefully', () => {
  const bytes = exportAcademicTranscriptPdfBytes({
    student: {
      registrationNumber: 'HCA/NEW/2026/001',
      fullName: 'Faith Kamau',
      programmeName: 'Certificate in ICT',
    },
    gpa: null,
    results: [],
    units: [
      {
        code: 'ICT-101',
        title: 'Introduction to Computing',
        credits: 3,
        academicYear: '2026',
        semesterName: 'Semester 1',
      },
    ],
  });

  assert.equal(Buffer.from(bytes.slice(0, 5)).toString('ascii'), '%PDF-');
  const raw = pdfText(bytes);
  assert.ok(raw.includes('HCA/NEW/2026/001'));
  assert.ok(raw.includes('ICT-101'));
  assert.ok(raw.includes('Pending'));
});

test('exportTranscriptRegisterPdfBytes produces valid landscape register PDF', () => {
  const populated = exportTranscriptRegisterPdfBytes({
    officeName: 'Office of the Academic Registrar',
    requests: [
      {
        id: 'TRX-1001',
        studentRegNo: 'HCA/STU/2026/042',
        studentName: 'Brian Otieno',
        programme: 'Diploma in Computer Science',
        purpose: 'Graduate Employment Verification',
        status: 'ISSUED',
        verificationCode: 'HCA-TRX-2026-9911',
        createdAt: '2026-11-15T09:00:00.000Z',
      },
    ],
    generatedAt: '2026-11-15T09:00:00.000Z',
  });
  assert.equal(Buffer.from(populated.slice(0, 5)).toString('ascii'), '%PDF-');
  assert.ok(pdfText(populated).includes('TRX-1001'));

  const empty = exportTranscriptRegisterPdfBytes({ requests: [] });
  assert.equal(Buffer.from(empty.slice(0, 5)).toString('ascii'), '%PDF-');
});

test('exportFinancialSummaryPdfBytes produces valid executive summary PDF with KPIs, channels, ageing, and queues', () => {
  const bytes = exportFinancialSummaryPdfBytes({
    metrics: {
      totalCollections: 185000,
      totalOutstanding: 65000,
      confirmedReceipts: 9,
      pendingBankVerifications: 2,
      pendingMpesaCallbacks: 1,
      pendingPlans: 1,
      pendingRefunds: 0,
      pendingAdjustments: 1,
    },
    payments: [
      { method: 'MPESA', amount: 120000, status: 'CONFIRMED' },
      { method: 'BANK', amount: 65000, status: 'CONFIRMED' },
      { method: 'BANK', amount: 15000, status: 'PENDING' },
    ],
    monthlyTrends: [
      { periodLabel: 'Oct 2026', collections: 85000, outstandingBalance: 90000, paymentCount: 4 },
      { periodLabel: 'Nov 2026', collections: 100000, outstandingBalance: 65000, paymentCount: 5 },
    ],
    ageingSummary: {
      totalOutstanding: 65000,
      debtorCount: 2,
      bucket0To30: 25000,
      bucket31To60: 20000,
      bucket61To90: 10000,
      bucket90Plus: 10000,
    },
    topDebtors: [
      {
        studentRegNo: 'HCA/STU/2026/009',
        studentName: 'Kevin Mutua',
        programme: 'Diploma in Networking',
        totalFees: 50000,
        totalPaid: 10000,
        outstandingBalance: 40000,
        daysOverdue: 95,
        ageingBucket: '90+',
      },
    ],
    feeStructures: [
      {
        programmeName: 'Diploma in Computer Science',
        termLabel: 'Semester 1',
        totalFee: 45000,
        isActive: true,
      },
    ],
    generatedBy: 'Chief Accountant',
    generatedAt: '2026-11-20T08:00:00.000Z',
  });

  assert.equal(Buffer.from(bytes.slice(0, 5)).toString('ascii'), '%PDF-');
  const raw = pdfText(bytes);
  assert.ok(raw.includes('KES 185,000.00'));
  assert.ok(raw.includes('KES 65,000.00'));
  assert.ok(raw.includes('MPESA'));
  assert.ok(raw.includes('HCA/STU/2026/009'));
  assert.ok(raw.includes('Chief Accountant'));
});

test('exportFinancialSummaryPdfBytes handles empty financial datasets gracefully', () => {
  const bytes = exportFinancialSummaryPdfBytes({
    metrics: {
      totalCollections: 0,
      totalOutstanding: 0,
      confirmedReceipts: 0,
      pendingBankVerifications: 0,
      pendingMpesaCallbacks: 0,
      pendingPlans: 0,
      pendingRefunds: 0,
    },
  });
  assert.equal(Buffer.from(bytes.slice(0, 5)).toString('ascii'), '%PDF-');
  assert.ok(pdfText(bytes).includes('KES 0.00'));
});

test('filename sanitization and Content-Disposition parsing prevent header/path injection', () => {
  const trxFile = buildAcademicTranscriptFilename('../../etc/passwd\r\n');
  assert.ok(!trxFile.includes('/'));
  assert.ok(!trxFile.includes('\r'));
  assert.ok(trxFile.endsWith('.pdf'));

  const finFile = buildFinancialSummaryFilename('2026-11-20\r\nSet-Cookie:evil');
  assert.ok(!finFile.includes('\r'));
  assert.ok(finFile.endsWith('.pdf'));

  assert.equal(
    parseContentDispositionFilename('attachment; filename="Academic-Transcript-HCA.pdf"', 'fallback.pdf'),
    'Academic-Transcript-HCA.pdf'
  );
  assert.equal(
    parseContentDispositionFilename('attachment; filename="../evil.exe"', 'fallback.pdf'),
    'fallback.pdf'
  );
  assert.equal(parseContentDispositionFilename(null, 'fallback.pdf'), 'fallback.pdf');
});

test('backend PDF export routes enforce authentication, authorization, and safe headers', () => {
  const studentRoutes = fs.readFileSync(
    path.resolve('server/modules/student/studentAcademic.routes.ts'),
    'utf8'
  );
  assert.match(studentRoutes, /studentAcademicRoutes\.use\(requirePortalAuth,\s*requireStudentAcademicAccess\)/);
  assert.match(studentRoutes, /studentAcademicRoutes\.get\('\/transcript\/pdf'/);
  assert.match(studentRoutes, /Cache-Control', 'no-store'/);
  assert.match(studentRoutes, /X-Content-Type-Options', 'nosniff'/);
  assert.match(studentRoutes, /Content-Disposition', `attachment; filename="\$\{filename\}"`/);

  const financeRoutes = fs.readFileSync(
    path.resolve('server/modules/finance/finance.routes.ts'),
    'utf8'
  );
  assert.match(financeRoutes, /staffFinanceRoutes\.use\(requireAuth\)/);
  assert.match(
    financeRoutes,
    /'\/reports\/financial-summary\/pdf',\s*requirePermission\(STAFF_PERMISSIONS\.FINANCE_VIEW\)/
  );
  assert.match(financeRoutes, /Cache-Control', 'no-store'/);
  assert.match(financeRoutes, /X-Content-Type-Options', 'nosniff'/);
});

test('UI components render one-click PDF export buttons cleanly', () => {
  const resultsHtml = renderToStaticMarkup(
    React.createElement(ResultsPage, {
      onNavigate: () => {},
      onNotify: () => {},
      onRefresh: () => {},
    })
  );
  assert.match(resultsHtml, /Download Transcript PDF/);

  const toolbarHtml = renderToStaticMarkup(
    React.createElement(StudentQuickActionToolbar, {
      studentId: 'stu-01',
      registrationNumber: 'HCA/STU/2026/001',
      feeBalance: 10000,
      onNavigate: () => {},
      onNotify: () => {},
    })
  );
  assert.match(toolbarHtml, /Transcript PDF/);

  const financeHtml = renderToStaticMarkup(React.createElement(FinancePortal, {}));
  assert.match(financeHtml, /Export Summary PDF/);
  assert.match(financeHtml, /HI-TECH College Finance/);
});
