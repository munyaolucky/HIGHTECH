import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  buildFormattedReportPdf,
  exportFormattedReportPdfBytes,
  sanitizePdfFilename,
} from '../src/shared/utils/formattedPdfReport.ts';
import ReportExportActions from '../src/shared/components/ReportExportActions.tsx';
import StudentAccountStatement from '../src/modules/student-finance/StudentAccountStatement.tsx';
import TeachingReportsPage from '../src/modules/lecturer/components/TeachingReportsPage.tsx';
import { FinanceWorkspaceSummary } from '../src/modules/finance-management/FinanceWorkspaceSummary.tsx';
import QualityReportsPortal from '../src/modules/quality/QualityReportsPortal.tsx';

test('buildFormattedReportPdf produces valid %PDF-1.4 binary bytes with header, KPIs, and tables', () => {
  const bytes = exportFormattedReportPdfBytes({
    title: 'Official Student Account Statement',
    subtitle: 'Jane Mwangi · Semester 1 2027',
    reference: 'STMT-2027-001',
    meta: [
      { label: 'Student Name', value: 'Jane Mwangi' },
      { label: 'Registration No.', value: 'HCA/ICT/2027/001' },
      { label: 'Period', value: 'Jan 2027 - Apr 2027' },
    ],
    kpis: [
      { label: 'Opening Balance', value: 'KES 0' },
      { label: 'Closing Balance', value: 'KES 12,000' },
    ],
    sections: [
      {
        title: 'Verified Ledger Transactions',
        columns: [
          { header: 'Date', width: 1 },
          { header: 'Reference', width: 1.2 },
          { header: 'Description', width: 2.5 },
          { header: 'Amount', width: 1, align: 'right' },
        ],
        rows: [
          ['2027-01-05', 'INV-1001', 'Tuition Term 1 Fee', 'KES 32,000'],
          ['2027-01-08', 'MPESA-ABC123', 'Verified M-Pesa Payment', 'KES 20,000'],
        ],
      },
    ],
  });

  const text = Buffer.from(bytes).toString('utf8');
  assert.ok(text.startsWith('%PDF-'), 'Must emit valid PDF header');
  assert.ok(text.includes('%%EOF'), 'Must emit EOF trailer');
  assert.ok(bytes.byteLength > 1000, 'PDF must contain formatted content');
});

test('buildFormattedReportPdf paginates long tables and supports landscape orientation', () => {
  const rows = Array.from({ length: 75 }, (_, i) => [
    `2027-01-${String((i % 28) + 1).padStart(2, '0')}`,
    `REF-${1000 + i}`,
    `Verified ledger entry #${i + 1} for semester billing`,
    `KES ${(i + 1) * 500}`,
  ]);

  const portraitDoc = buildFormattedReportPdf({
    title: 'Long Financial Ledger Report',
    sections: [
      {
        title: 'All Transactions',
        columns: [
          { header: 'Date', width: 1 },
          { header: 'Reference', width: 1.2 },
          { header: 'Description', width: 2.5 },
          { header: 'Amount', width: 1, align: 'right' },
        ],
        rows,
      },
    ],
  });
  assert.ok(portraitDoc.getNumberOfPages() >= 2, 'Long table should automatically paginate across pages');

  const landscapeDoc = buildFormattedReportPdf({
    title: 'Wide Teaching Report',
    orientation: 'landscape',
    sections: [
      {
        title: 'Attendance Summary',
        columns: Array.from({ length: 8 }, (_, idx) => ({ header: `Col ${idx + 1}` })),
        rows: [['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']],
      },
    ],
  });
  assert.ok(
    landscapeDoc.internal.pageSize.getWidth() > landscapeDoc.internal.pageSize.getHeight(),
    'Landscape PDF must have width > height',
  );
});

test('sanitizePdfFilename removes unsafe path characters', () => {
  assert.equal(sanitizePdfFilename('../../../etc/passwd'), 'etc-passwd');
  assert.equal(sanitizePdfFilename('Fee Statement: Term 1 / 2027'), 'Fee-Statement-Term-1-2027');
});

test('SSR smoke render of ReportExportActions and all 4 wired report/statement screens', () => {
  const actionsHtml = renderToStaticMarkup(
    React.createElement(ReportExportActions, {
      getPdfOptions: () => ({ title: 'Sample Report', sections: [] }),
    }),
  );
  assert.ok(actionsHtml.includes('Export PDF'));
  assert.ok(actionsHtml.includes('Print'));

  assert.ok(renderToStaticMarkup(React.createElement(StudentAccountStatement)).length > 0);
  assert.ok(renderToStaticMarkup(React.createElement(TeachingReportsPage)).length > 0);
  assert.ok(renderToStaticMarkup(React.createElement(FinanceWorkspaceSummary)).length > 0);
  assert.ok(renderToStaticMarkup(React.createElement(QualityReportsPortal)).length > 0);
});
