import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { StudentReceiptService } from '../server/modules/student-finance/receipts/student-receipt.service.ts';
import { StudentInstalmentService } from '../server/modules/student-finance/instalments/instalment.service.ts';
import { StudentSponsorService } from '../server/modules/student-finance/sponsors/student-sponsor.service.ts';
import { FinancialClearanceService } from '../server/modules/student-finance/clearance/financial-clearance.service.ts';
import { StudentRefundService } from '../server/modules/student-finance/refunds/student-refund.service.ts';
import StudentAccountStatement from '../src/modules/student-finance/StudentAccountStatement.tsx';
import StudentFinanceHub from '../src/modules/student-finance/StudentFinanceHub.tsx';

test('StudentReceiptService hides voided receipts and blocks cross-user/voided lookup', async () => {
  const service = new StudentReceiptService({
    async listReceipts(userId) {
      return userId === 'stu-1'
        ? [
            { id: 'r1', receiptNumber: 'RCT-1', studentRegistrationNumber: 'REG-1', studentName: 'Jane', amount: 5000, currency: 'KES', paymentMethod: 'MPESA', issuedAt: '2027-01-05', status: 'ISSUED' },
            { id: 'r2', receiptNumber: 'RCT-2', studentRegistrationNumber: 'REG-1', studentName: 'Jane', amount: 2000, currency: 'KES', paymentMethod: 'MPESA', issuedAt: '2027-01-06', status: 'VOIDED' },
          ]
        : [];
    },
    async getReceipt(userId, receiptId) {
      if (userId !== 'stu-1') return null;
      if (receiptId === 'r2') {
        return { id: 'r2', receiptNumber: 'RCT-2', studentRegistrationNumber: 'REG-1', studentName: 'Jane', amount: 2000, currency: 'KES', paymentMethod: 'MPESA', issuedAt: '2027-01-06', status: 'VOIDED' };
      }
      if (receiptId === 'r1') {
        return { id: 'r1', receiptNumber: 'RCT-1', studentRegistrationNumber: 'REG-1', studentName: 'Jane', amount: 5000, currency: 'KES', paymentMethod: 'MPESA', issuedAt: '2027-01-05', status: 'ISSUED' };
      }
      return null;
    },
    async createReceiptForVerifiedPayment() {
      throw new Error('Should never be called by student service.');
    },
  });

  const list = await service.list('stu-1');
  assert.equal(list.length, 1);
  assert.equal(list[0].receiptNumber, 'RCT-1');
  await assert.rejects(() => service.get('stu-1', 'r2'), /Receipt not found/);
  await assert.rejects(() => service.get('stu-2', 'r1'), /Receipt not found/);
});

test('StudentInstalmentService hides unapproved schedules and calculates remaining balances', async () => {
  const service = new StudentInstalmentService({
    async getStudentPlans() {
      return [
        {
          id: 'p-pending',
          academicPeriod: '2027 S1',
          totalAmount: 30000,
          totalPaid: 0,
          remainingAmount: 30000,
          approvalStatus: 'PENDING',
          instalments: [
            { id: 'i1', planId: 'p-pending', instalmentNumber: 1, description: 'First', dueDate: '2027-01-05', amountDue: 15000, amountPaid: 0, outstandingAmount: 15000, status: 'UPCOMING' },
          ],
        },
        {
          id: 'p-ok',
          academicPeriod: '2027 S2',
          totalAmount: 45000,
          totalPaid: 18000,
          remainingAmount: 27000,
          approvalStatus: 'APPROVED',
          instalments: [
            { id: 'i2', planId: 'p-ok', instalmentNumber: 1, description: 'First', dueDate: '2027-05-05', amountDue: 15000, amountPaid: 18000, outstandingAmount: 0, status: 'PAID' },
            { id: 'i3', planId: 'p-ok', instalmentNumber: 2, description: 'Second', dueDate: '2027-06-05', amountDue: 15000, amountPaid: 5000, outstandingAmount: 0, status: 'PARTIALLY_PAID' },
          ],
        },
      ];
    },
  });

  const plans = await service.getPlans('stu-1');
  assert.equal(plans[0].instalments.length, 0);
  assert.equal(plans[1].instalments[0].outstandingAmount, 0);
  assert.equal(plans[1].instalments[1].outstandingAmount, 10000);
});

test('StudentSponsorService computes non-negative remainingContribution', async () => {
  const service = new StudentSponsorService({
    async getAuthorizedContributions() {
      return [
        { id: 's1', displayName: 'Parent', relationship: 'PARENT', amountAwarded: 15000, amountReceived: 10000, status: 'PARTIALLY_RECEIVED' },
        { id: 's2', displayName: 'Bursary', relationship: 'BURSARY', amountAwarded: 5000, amountReceived: 6000, status: 'COMPLETED' },
      ];
    },
  });
  const rows = await service.contributions('stu-1');
  assert.equal(rows[0].remainingContribution, 5000);
  assert.equal(rows[1].remainingContribution, 0);
});

test('FinancialClearanceService returns student clearance records unchanged', async () => {
  const service = new FinancialClearanceService({
    async getStudentClearances() {
      return [
        { id: 'c1', clearanceType: 'EXAMINATION', academicPeriod: '2027 S1', status: 'CLEARED', outstandingAmount: 0 },
      ];
    },
  });
  const records = await service.getMyClearances('stu-1');
  assert.equal(records[0].status, 'CLEARED');
});

test('StudentRefundService validates reason length and positive whole-KES amounts', async () => {
  let captured = false;
  const service = new StudentRefundService({
    async createRequest(input) {
      captured = true;
      return {
        id: 'rf1',
        reason: input.reason,
        requestedAmount: input.requestedAmount,
        status: 'SUBMITTED',
        submittedAt: '2027-01-10T00:00:00Z',
      };
    },
    async getMyRequests() {
      return [];
    },
  });

  await assert.rejects(() => service.submit('stu-1', { reason: 'short', requestedAmount: 1000 }), /between 10 and 1000/);
  await assert.rejects(() => service.submit('stu-1', { reason: 'Valid overpayment refund request', requestedAmount: 0 }), /valid whole-KES/);
  await assert.rejects(() => service.submit('stu-1', { reason: 'Valid overpayment refund request', requestedAmount: 100.5 }), /valid whole-KES/);
  const ok = await service.submit('stu-1', { reason: 'Valid overpayment refund request', requestedAmount: 2500 });
  assert.equal(captured, true);
  assert.equal(ok.status, 'SUBMITTED');
});

test('Part 13 student finance components render cleanly via SSR', () => {
  assert.match(renderToStaticMarkup(React.createElement(StudentAccountStatement)), /Loading account statement/i);
  assert.match(renderToStaticMarkup(React.createElement(StudentFinanceHub)), /Statement/i);
  assert.match(renderToStaticMarkup(React.createElement(StudentFinanceHub)), /Clearance/i);
});
