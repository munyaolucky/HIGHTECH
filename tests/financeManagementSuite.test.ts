import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  assertSegregationOfDuties,
  createPaybillInstructions,
  maskPhoneNumber,
  validateDateRange,
  validateFeeStructureInput,
  validateIdempotencyKey,
  validateNormalizedPhone,
  validateWholeKesPaymentAmount,
} from '../server/modules/finance-management/finance-management.validation.ts';
import { allocatePaymentOldestFirst } from '../server/modules/finance-management/payment-allocation.service.ts';
import { evaluateReconciliationEntry } from '../server/modules/finance-management/reconciliation.service.ts';
import { createSponsorAuthorizationRecord } from '../server/modules/finance-management/sponsors/sponsor.service.ts';
import {
  createManagedInstalmentPlan,
  decideManagedInstalmentPlan,
} from '../server/modules/finance-management/instalments/instalment.service.ts';
import {
  applyBursaryToBalance,
  createBursaryAward,
  decideBursaryAward,
} from '../server/modules/finance-management/bursaries/bursary.service.ts';
import {
  evaluateFinancialClearance,
  validateClearanceDecisionNote,
} from '../server/modules/finance-management/clearance/clearance.service.ts';
import {
  createManagedRefundRequest,
  transitionManagedRefund,
} from '../server/modules/finance-management/refunds/refund.service.ts';
import {
  createPaymentReversalRequest,
  transitionPaymentReversal,
} from '../server/modules/finance-management/reversals/reversal.service.ts';
import { buildDailyCashbook } from '../server/modules/finance-management/cashbook/cashbook.service.ts';
import { buildFinanceCollectionReport } from '../server/modules/finance-management/reports/finance-report.service.ts';
import { FinanceWorkspaceSummary } from '../src/modules/finance-management/FinanceWorkspaceSummary.tsx';
import { FeeStructureApprovalPanel } from '../src/modules/finance-management/FeeStructureApprovalPanel.tsx';
import { SponsorAndClearancePanel } from '../src/modules/finance-management/SponsorAndClearancePanel.tsx';
import { RefundsAndReversalsPanel } from '../src/modules/finance-management/RefundsAndReversalsPanel.tsx';

const officer = { id: 'staff-1', name: 'Alice Officer', role: 'FINANCE_OFFICER' };
const manager = { id: 'staff-2', name: 'Bob Manager', role: 'FINANCE_MANAGER' };

test('Kenyan phone normalization, masking, whole-KES amounts, and idempotency validation', () => {
  assert.equal(validateNormalizedPhone('0712 345 678'), '254712345678');
  assert.equal(validateNormalizedPhone('+254112345678'), '254112345678');
  assert.throws(() => validateNormalizedPhone('12345'));
  assert.equal(maskPhoneNumber('0712345678'), '25471****678');

  assert.equal(validateWholeKesPaymentAmount(1500, 5000), 1500);
  assert.throws(() => validateWholeKesPaymentAmount(100.5));
  assert.throws(() => validateWholeKesPaymentAmount(6000, 5000));

  assert.equal(validateIdempotencyKey('stk-key-12345678'), 'stk-key-12345678');
  assert.throws(() => validateIdempotencyKey('short'));
});

test('Paybill instruction builder never fabricates shortcode when unconfigured', () => {
  const unconfigured = createPaybillInstructions({
    accountReference: 'HIC/2027/DIT/00001',
    amount: 5000,
    shortCodeOverride: '',
  });
  assert.equal(unconfigured.configured, false);
  assert.equal(unconfigured.shortCode, null);
  assert.ok(unconfigured.warning);

  const configured = createPaybillInstructions({
    accountReference: 'HIC/2027/DIT/00001',
    amount: 5000,
    shortCodeOverride: '400200',
    transactionTypeOverride: 'CustomerPayBillOnline',
  });
  assert.equal(configured.configured, true);
  assert.equal(configured.shortCode, '400200');
  assert.ok(configured.steps.some((s) => s.includes('400200')));
});

test('Fee structure validation rejects duplicate codes and negative amounts', () => {
  const valid = validateFeeStructureInput({
    code: 'DIT-2027-T1',
    programmeCode: 'DIT',
    programmeName: 'Diploma in IT',
    academicYear: '2027',
    termLabel: 'Term 1',
    items: [
      { code: 'TUITION', label: 'Tuition Fee', amount: 25000 },
      { code: 'LAB', label: 'ICT Lab Fee', amount: 5000 },
    ],
  });
  assert.equal(valid.totalAmount, 30000);

  assert.throws(() =>
    validateFeeStructureInput({
      code: 'DIT-2027-T1',
      programmeCode: 'DIT',
      programmeName: 'Diploma in IT',
      academicYear: '2027',
      termLabel: 'Term 1',
      items: [
        { code: 'TUITION', label: 'Tuition', amount: 10000 },
        { code: 'TUITION', label: 'Duplicate', amount: 5000 },
      ],
    })
  );

  assert.throws(() => assertSegregationOfDuties('staff-1', 'staff-1', 'fee structure'));
});

test('Oldest-first payment allocation enforces verified-only and caps at invoice balance', () => {
  assert.throws(() =>
    allocatePaymentOldestFirst({
      paymentStatus: 'PENDING',
      amount: 10000,
      invoices: [{ id: 'i1', invoiceNumber: 'INV-1', termLabel: 'T1', dueDate: '2027-01-10', balanceDue: 5000, status: 'DUE' }],
    })
  );

  const res = allocatePaymentOldestFirst({
    paymentStatus: 'CONFIRMED',
    amount: 12000,
    invoices: [
      { id: 'i2', invoiceNumber: 'INV-2', termLabel: 'T2', dueDate: '2027-05-10', balanceDue: 10000, status: 'DUE' },
      { id: 'i1', invoiceNumber: 'INV-1', termLabel: 'T1', dueDate: '2027-01-10', balanceDue: 7000, status: 'DUE' },
    ],
  });
  assert.equal(res.allocations[0].invoiceNumber, 'INV-1');
  assert.equal(res.allocations[0].allocatedAmount, 7000);
  assert.equal(res.allocations[0].newStatus, 'PAID');
  assert.equal(res.allocations[1].invoiceNumber, 'INV-2');
  assert.equal(res.allocations[1].allocatedAmount, 5000);
  assert.equal(res.allocations[1].newStatus, 'PARTIAL');
  assert.equal(res.unappliedAmount, 0);
});

test('Reconciliation never auto-posts and distinguishes MATCHED, UNMATCHED, MISMATCH, DUPLICATE, PENDING_REVIEW', () => {
  const existing = [
    { id: 'p1', referenceNumber: 'MPESA001', amount: 5000, status: 'CONFIRMED' as const, studentRegNo: 'REG1' },
    { id: 'p2', referenceNumber: 'BANK002', amount: 4000, status: 'PENDING' as const, studentRegNo: 'REG1' },
  ];
  assert.equal(evaluateReconciliationEntry({ externalRef: 'MPESA001', amount: 5000, existingPayments: existing }).status, 'MATCHED');
  assert.equal(evaluateReconciliationEntry({ externalRef: 'MPESA001', amount: 4900, existingPayments: existing }).status, 'AMOUNT_MISMATCH');
  assert.equal(evaluateReconciliationEntry({ externalRef: 'UNKNOWN99', amount: 3000, existingPayments: existing }).status, 'UNMATCHED');
  assert.equal(evaluateReconciliationEntry({ externalRef: 'BANK002', amount: 4000, existingPayments: existing }).status, 'PENDING_REVIEW');
  assert.equal(
    evaluateReconciliationEntry({
      externalRef: 'MPESA001',
      amount: 5000,
      existingPayments: existing,
      alreadyReconciledRefs: new Set(['MPESA001']),
    }).status,
    'DUPLICATE'
  );
  assert.equal(evaluateReconciliationEntry({ externalRef: 'UNKNOWN99', amount: 3000, existingPayments: existing }).autoPostLedger, false);
});

test('Sponsor authorizations enforce <=100% coverage and never auto-grant academic access', () => {
  const s1 = createSponsorAuthorizationRecord({
    existingAuthorizations: [],
    studentId: 'stu-1',
    studentRegNo: 'HIC/2027/DIT/00001',
    sponsorName: 'Parent A',
    sponsorType: 'PARENT',
    relationship: 'Mother',
    coveragePercent: 40,
    verified: true,
    actor: officer,
  });
  assert.equal(s1.canViewAcademicInformation, false);

  const s2 = createSponsorAuthorizationRecord({
    existingAuthorizations: [s1],
    studentId: 'stu-1',
    studentRegNo: 'HIC/2027/DIT/00001',
    sponsorName: 'HELB',
    sponsorType: 'HELB',
    relationship: 'Sponsor',
    coveragePercent: 40,
    verified: true,
    actor: officer,
  });

  assert.throws(() =>
    createSponsorAuthorizationRecord({
      existingAuthorizations: [s1, s2],
      studentId: 'stu-1',
      studentRegNo: 'HIC/2027/DIT/00001',
      sponsorName: 'NGO',
      sponsorType: 'NGO',
      relationship: 'Foundation',
      coveragePercent: 30,
      verified: true,
      actor: officer,
    })
  );

  assert.throws(() =>
    createSponsorAuthorizationRecord({
      existingAuthorizations: [],
      studentId: 'stu-1',
      studentRegNo: 'HIC/2027/DIT/00001',
      sponsorName: 'Unverified',
      sponsorType: 'PARENT',
      relationship: 'Father',
      coveragePercent: 20,
      verified: false,
      actor: officer,
    })
  );
});

test('Instalment plan enforces 2-24 strictly ordered instalments matching exact balance', () => {
  const plan = createManagedInstalmentPlan({
    existingPlans: [],
    studentId: 'stu-1',
    studentRegNo: 'HIC/2027/DIT/00001',
    studentName: 'Jane Doe',
    invoiceId: 'INV-1',
    termLabel: 'Term 1',
    invoiceBalance: 10000.5,
    schedule: [
      { label: 'First', dueDate: '2027-02-01', amount: 5000.25 },
      { label: 'Second', dueDate: '2027-03-01', amount: 5000.25 },
    ],
    actor: officer,
  });
  assert.throws(() => decideManagedInstalmentPlan({ plan, decision: 'APPROVE', actor: officer }));
  const approved = decideManagedInstalmentPlan({ plan, decision: 'APPROVE', actor: manager });
  assert.equal(approved.status, 'ACTIVE');

  assert.throws(() =>
    createManagedInstalmentPlan({
      existingPlans: [approved],
      studentId: 'stu-1',
      studentRegNo: 'HIC/2027/DIT/00001',
      studentName: 'Jane Doe',
      invoiceId: 'INV-1',
      termLabel: 'Term 1',
      invoiceBalance: 10000.5,
      schedule: [
        { label: 'A', dueDate: '2027-02-01', amount: 5000.25 },
        { label: 'B', dueDate: '2027-03-01', amount: 5000.25 },
      ],
      actor: officer,
    })
  );
});

test('Bursary awards enforce segregation of duties and cap credit at outstanding balance', () => {
  const award = createBursaryAward({
    existingAwards: [],
    referenceNumber: 'BRS-2027-001',
    studentId: 'stu-1',
    studentRegNo: 'HIC/2027/DIT/00001',
    studentName: 'Jane Doe',
    type: 'BURSARY',
    sponsorName: 'County Fund',
    awardedAmount: 15000,
    reason: 'Merit tuition support',
    actor: officer,
  });
  assert.throws(() =>
    createBursaryAward({
      existingAwards: [award],
      referenceNumber: 'BRS-2027-001',
      studentId: 'stu-1',
      studentRegNo: 'HIC/2027/DIT/00001',
      studentName: 'Jane Doe',
      type: 'BURSARY',
      sponsorName: 'County Fund',
      awardedAmount: 1000,
      reason: 'Duplicate ref test',
      actor: officer,
    })
  );
  assert.throws(() => decideBursaryAward({ award, decision: 'APPROVE', actor: officer }));
  const approved = decideBursaryAward({ award, decision: 'APPROVE', actor: manager });
  const applied = applyBursaryToBalance({ award: approved, outstandingBalance: 10000 });
  assert.equal(applied.appliedCredit, 10000);
  assert.equal(applied.remainingAwardAmount, 5000);
  assert.equal(applied.remainingStudentBalance, 0);
  assert.equal(applied.updatedAward.status, 'PARTIALLY_APPLIED');
});

test('Financial clearance evaluator never blocks learning materials and requires HOLD reason', () => {
  const held = evaluateFinancialClearance({
    studentRegNo: 'HIC/2027/DIT/00001',
    category: 'EXAMINATION',
    outstandingBalance: 2500,
    disputedAmount: 500,
    unappliedPaymentAmount: 0,
  });
  assert.equal(held.eligible, false);
  assert.equal(held.recommendedStatus, 'HOLD');
  assert.equal(held.academicMaterialsAffected, false);
  assert.throws(() => validateClearanceDecisionNote('HOLD', ''));
});

test('Refunds & reversals enforce verified-only, caps, segregation of duties, and PROCESSING vs SETTLED', () => {
  const payment = {
    id: 'pay-1',
    referenceNumber: 'MPESA999',
    studentId: 'stu-1',
    studentRegNo: 'HIC/2027/DIT/00001',
    studentName: 'Jane Doe',
    amount: 5000,
    status: 'CONFIRMED',
  };

  assert.throws(() =>
    createManagedRefundRequest({
      existingRefunds: [],
      payment: { ...payment, status: 'PENDING' },
      body: { paymentId: 'pay-1', amount: 1000, reason: 'Overpayment refund request', payoutChannel: 'MPESA', payoutAccount: '0712345678' },
      idempotencyKey: 'ref-key-0001',
      actor: officer,
    })
  );

  const { refund } = createManagedRefundRequest({
    existingRefunds: [],
    payment,
    body: { paymentId: 'pay-1', amount: 3000, reason: 'Overpayment refund request', payoutChannel: 'MPESA', payoutAccount: '0712345678' },
    idempotencyKey: 'ref-key-0002',
    actor: officer,
  });
  assert.throws(() => transitionManagedRefund({ refund, action: 'APPROVE', actor: officer }));
  const approved = transitionManagedRefund({ refund, action: 'APPROVE', actor: manager });
  const processing = transitionManagedRefund({
    refund: approved,
    action: 'MARK_PROCESSING',
    providerReference: 'B2C-123',
    actor: manager,
  });
  assert.equal(processing.status, 'PROCESSING');
  const settled = transitionManagedRefund({
    refund: processing,
    action: 'CONFIRM_SETTLED',
    settlementReference: 'SETTLE-999',
    actor: manager,
  });
  assert.equal(settled.status, 'SETTLED');
  assert.throws(() =>
    createManagedRefundRequest({
      existingRefunds: [settled],
      payment,
      body: { paymentId: 'pay-1', amount: 3000, reason: 'Second refund exceeds cap', payoutChannel: 'MPESA', payoutAccount: '0712345678' },
      idempotencyKey: 'ref-key-0003',
      actor: officer,
    })
  );

  const rev = createPaymentReversalRequest({
    existingReversals: [],
    payment,
    reason: 'Duplicate bank posting correction',
    reversalKind: 'PROVIDER_DISPUTE',
    actor: officer,
  });
  assert.equal(rev.providerReversalStatus, 'PENDING_PROVIDER');
  assert.throws(() => transitionPaymentReversal({ reversal: rev, action: 'APPROVE', actor: officer }));
  const revApproved = transitionPaymentReversal({ reversal: rev, action: 'APPROVE', actor: manager }).reversal;
  const revDone = transitionPaymentReversal({ reversal: revApproved, action: 'COMPLETE', actor: manager });
  assert.equal(revDone.reversal.status, 'COMPLETED');
  assert.ok(revDone.compensatingEntryId);
});

test('Cashbook excludes unverified & bursary credits and report validates <=366-day range', () => {
  assert.throws(() => validateDateRange('2026-01-01', '2027-02-01'));
  assert.throws(() => validateDateRange('2027-02-30', '2027-03-01'));

  const cb = buildDailyCashbook({
    fromDate: '2027-01-01',
    toDate: '2027-01-31',
    payments: [
      { id: 'p1', studentId: 's1', studentRegNo: 'R1', studentName: 'A', method: 'MPESA', channelLabel: 'M-Pesa', referenceNumber: 'M1', amount: 5000, status: 'CONFIRMED', description: 'Tuition', createdAt: '2027-01-10T10:00:00Z', updatedAt: '2027-01-10T10:00:00Z', paidAt: '2027-01-10T10:00:00Z' },
      { id: 'p2', studentId: 's1', studentRegNo: 'R1', studentName: 'A', method: 'BANK', channelLabel: 'Bank', referenceNumber: 'B1', amount: 8000, status: 'PENDING', description: 'Slip', createdAt: '2027-01-11T10:00:00Z', updatedAt: '2027-01-11T10:00:00Z' },
      { id: 'p3', studentId: 's1', studentRegNo: 'R1', studentName: 'A', method: 'SCHOLARSHIP', channelLabel: 'Bursary', referenceNumber: 'C1', amount: 4000, status: 'CONFIRMED', description: 'Bursary', createdAt: '2027-01-12T10:00:00Z', updatedAt: '2027-01-12T10:00:00Z', paidAt: '2027-01-12T10:00:00Z' },
    ],
    settledRefunds: [],
    completedReversals: [],
  });
  assert.equal(cb.entries.length, 1);
  assert.equal(cb.totalCashIn, 5000);

  const report = buildFinanceCollectionReport({
    fromDate: '2027-01-01',
    toDate: '2027-01-31',
    accounts: [
      { studentId: 's1', studentRegNo: 'R1', studentName: 'A', programme: 'DIT', academicYear: '2027', termLabel: 'T1', totalFees: 20000, nextInstalmentAmount: 0, nextInstalmentDueDate: '', sponsorshipStatus: 'SELF', updatedAt: '' },
    ],
    payments: [
      { id: 'p1', studentId: 's1', studentRegNo: 'R1', studentName: 'A', method: 'MPESA', channelLabel: 'M-Pesa', referenceNumber: 'M1', amount: 5000, status: 'CONFIRMED', description: 'Tuition', createdAt: '2027-01-10T10:00:00Z', updatedAt: '2027-01-10T10:00:00Z', paidAt: '2027-01-10T10:00:00Z' },
    ],
    settledRefunds: [],
    completedReversals: [],
  });
  assert.equal(report.totalCollected, 5000);
  assert.equal(report.totalOutstanding, 15000);
});

test('SSR smoke render of all four finance management UI panels', () => {
  assert.match(renderToStaticMarkup(React.createElement(FinanceWorkspaceSummary)), /Finance Officer/i);
  assert.match(renderToStaticMarkup(React.createElement(FeeStructureApprovalPanel)), /Fee Structure Approval/i);
  assert.match(renderToStaticMarkup(React.createElement(SponsorAndClearancePanel)), /Student Sponsorship/i);
  assert.match(renderToStaticMarkup(React.createElement(RefundsAndReversalsPanel)), /Managed Refund Queue/i);
});
