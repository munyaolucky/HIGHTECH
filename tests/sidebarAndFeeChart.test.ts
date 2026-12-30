import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  addRecentPage,
  filterItemsByPermissions,
  isNavPathActive,
  MAX_RECENT_PAGES,
  searchNavItems,
} from '../src/components/navigation/portal-navigation.utils';
import { buildFeeBreakdownData } from '../src/modules/student/fees/components/feeBreakdownData';
import FeeBreakdownChart from '../src/modules/student/fees/components/FeeBreakdownChart';
import StaffSidebar from '../src/modules/staff/StaffSidebar';
import type { StudentFeeStatementDto } from '../src/modules/student/fees/fees.types';

function makeSampleStatement(overrides?: Partial<StudentFeeStatementDto>): StudentFeeStatementDto {
  return {
    account: {
      studentId: 'stu-1',
      studentRegNo: 'HT/ICT/2026/001',
      studentName: 'Amina Wanjiku',
      programme: 'Diploma in ICT',
      academicYear: '2026/2027',
      termLabel: 'Term 1 2027',
      totalFees: 45000,
      nextInstalmentAmount: 15000,
      nextInstalmentDueDate: '2027-02-15',
      sponsorshipStatus: 'Self-Sponsored',
      updatedAt: '2026-12-30T00:00:00.000Z',
    },
    totalFees: 45000,
    totalPaid: 30000,
    outstandingBalance: 15000,
    entries: [
      {
        id: 'chg-1',
        date: '2026-12-01T08:00:00.000Z',
        termLabel: 'Term 1 2027',
        reference: 'INV-2027-001',
        description: 'Tuition & Lab Charges',
        entryType: 'CHARGE',
        debit: 45000,
        credit: 0,
        runningBalance: 45000,
      },
      {
        id: 'pay-1',
        date: '2026-12-10T10:00:00.000Z',
        termLabel: 'Term 1 2027',
        reference: 'RCP-001',
        description: 'M-Pesa STK Push payment',
        entryType: 'PAYMENT',
        paymentMethod: 'MPESA',
        channelLabel: 'M-Pesa Daraja',
        mpesaReceiptNumber: 'UAK12345XY',
        debit: 0,
        credit: 20000,
        runningBalance: 25000,
      },
      {
        id: 'pay-2',
        date: '2026-12-15T12:00:00.000Z',
        termLabel: 'Term 1 2027',
        reference: 'RCP-002',
        description: 'Equity bank deposit',
        entryType: 'PAYMENT',
        paymentMethod: 'BANK',
        channelLabel: 'Bank Transfer',
        debit: 0,
        credit: 10000,
        runningBalance: 15000,
      },
    ],
    termInvoices: [
      {
        invoiceNumber: 'INV-2027-001',
        termLabel: 'Term 1 2027',
        academicYear: '2026/2027',
        dueDate: '2027-01-31',
        totalBilled: 45000,
        totalCredited: 30000,
        balanceDue: 15000,
        status: 'PARTIAL',
        items: [
          { id: 'V1', category: 'tuition', description: 'Tuition Fee', amount: 30000, postedAt: '2026-12-01' },
          { id: 'V2', category: 'examination', description: 'CDACC Assessment', amount: 8000, postedAt: '2026-12-01' },
          { id: 'V3', category: 'lab', description: 'ICT Lab Fee', amount: 7000, postedAt: '2026-12-01' },
        ],
      },
    ],
    source: 'server',
    ...overrides,
  };
}

test('portal-navigation.utils enforces RBAC filtering and wildcard access', () => {
  const items = [
    { path: '/staff/dashboard', label: 'Dashboard' },
    { path: '/staff/finance', label: 'Finance', permissions: ['finance.view'] },
    { path: '/staff/security', label: 'Security', permissions: ['security.manage'] },
  ];

  assert.deepEqual(
    filterItemsByPermissions(items, []).map((i) => i.path),
    ['/staff/dashboard']
  );
  assert.deepEqual(
    filterItemsByPermissions(items, ['finance.view']).map((i) => i.path),
    ['/staff/dashboard', '/staff/finance']
  );
  assert.deepEqual(
    filterItemsByPermissions(items, ['*']).map((i) => i.path),
    ['/staff/dashboard', '/staff/finance', '/staff/security']
  );
});

test('portal-navigation.utils matches nested active routes safely', () => {
  assert.equal(isNavPathActive('/staff/dashboard', '/staff/dashboard'), true);
  assert.equal(isNavPathActive('/staff/dashboard', '/staff/dashboard/settings'), false);
  assert.equal(isNavPathActive('/staff/website-cms', '/staff/website-cms/programmes'), true);
  assert.equal(
    isNavPathActive('/portal/student/fees', '/portal/student/fees/statement', ['/finance']),
    true
  );
  assert.equal(isNavPathActive('/portal/student/fees', '/finance', ['/finance']), true);
});

test('portal-navigation.utils searches labels/keywords and caps recent pages at 4', () => {
  const items = [
    { path: '/a', label: 'Fee Statement', description: 'View ledger', keywords: ['mpesa', 'kes'] },
    { path: '/b', label: 'Timetable', description: 'Class schedule', keywords: ['calendar'] },
  ];
  assert.equal(searchNavItems(items, 'mpesa').length, 1);
  assert.equal(searchNavItems(items, 'schedule')[0]?.path, '/b');

  let recents = addRecentPage([], { path: '/1', label: 'One' });
  for (let i = 2; i <= 6; i++) {
    recents = addRecentPage(recents, { path: `/${i}`, label: `Page ${i}` });
  }
  assert.equal(recents.length, MAX_RECENT_PAGES);
  assert.equal(recents[0]?.path, '/6');

  // Re-visiting /3 moves it to top without duplicating
  recents = addRecentPage(recents, { path: '/3', label: 'Page 3' });
  assert.equal(recents.length, MAX_RECENT_PAGES);
  assert.equal(recents[0]?.path, '/3');
});

test('buildFeeBreakdownData aggregates real vote heads, paid vs balance, and payment channels', () => {
  const summary = buildFeeBreakdownData(makeSampleStatement());
  assert.equal(summary.hasData, true);
  assert.equal(summary.totalBilled, 45000);
  assert.equal(summary.totalPaid, 30000);
  assert.equal(summary.outstandingBalance, 15000);
  assert.equal(summary.settlementPercent, 67);

  const tuition = summary.categories.find((c) => c.category === 'Tuition');
  const exam = summary.categories.find((c) => c.category === 'Examination');
  const lab = summary.categories.find((c) => c.category === 'Lab & ICT');
  const payments = summary.categories.find((c) => c.category === 'Payments');
  assert.equal(tuition?.billed, 30000);
  assert.equal(exam?.billed, 8000);
  assert.equal(lab?.billed, 7000);
  assert.equal(payments?.paid, 30000);

  assert.equal(summary.paidVsBalance.length, 2);
  assert.equal(summary.paymentChannels[0]?.channel, 'M-Pesa');
  assert.equal(summary.paymentChannels[0]?.amount, 20000);
  assert.equal(summary.paymentChannels[1]?.channel, 'Bank Transfer');
  assert.equal(summary.paymentChannels[1]?.amount, 10000);
});

test('buildFeeBreakdownData handles empty statements without fabricating data', () => {
  const empty = makeSampleStatement({
    totalFees: 0,
    totalPaid: 0,
    outstandingBalance: 0,
    entries: [],
    termInvoices: [],
  });
  const summary = buildFeeBreakdownData(empty);
  assert.equal(summary.hasData, false);
  assert.equal(summary.categories.length, 0);
  assert.equal(summary.paidVsBalance.length, 0);
  assert.equal(summary.paymentChannels.length, 0);
  assert.equal(summary.settlementPercent, 0);
});

test('FeeBreakdownChart and compact StaffSidebar render cleanly via SSR', () => {
  const chartHtml = renderToStaticMarkup(
    React.createElement(FeeBreakdownChart, { statement: makeSampleStatement() })
  );
  assert.match(chartHtml, /Interactive Fee Breakdown/);
  assert.match(chartHtml, /By Category/);
  assert.match(chartHtml, /Paid vs Balance/);
  assert.match(chartHtml, /67%/);

  const sidebarExpandedHtml = renderToStaticMarkup(
    React.createElement(StaffSidebar, {
      role: 'ADMIN',
      actualRole: 'ADMIN',
      activePath: '/staff/dashboard',
      onNavigate: () => {},
      mobileOpen: false,
      onCloseMobile: () => {},
      permissions: ['*'],
      collapsed: false,
      recentPages: [{ path: '/staff/website-cms', label: 'Website CMS', visitedAt: '2026-12-30' }],
    })
  );
  assert.match(sidebarExpandedHtml, /w-\[240px\]/);
  assert.match(sidebarExpandedHtml, /bg-\[#047857\]/);
  assert.match(sidebarExpandedHtml, /Search menu\.\.\./);

  const sidebarCollapsedHtml = renderToStaticMarkup(
    React.createElement(StaffSidebar, {
      role: 'ADMIN',
      actualRole: 'ADMIN',
      activePath: '/staff/dashboard',
      onNavigate: () => {},
      mobileOpen: false,
      onCloseMobile: () => {},
      permissions: ['*'],
      collapsed: true,
    })
  );
  assert.match(sidebarCollapsedHtml, /w-\[68px\]/);
});
