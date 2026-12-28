import type { FinancePaymentRecord } from '../finance/finance.types.ts';
import type { ReconciliationEvaluationResult } from './finance-management.types.ts';
import { toMinorUnits } from './finance-management.validation.ts';

/**
 * Evaluates a single provider statement line (M-Pesa / Bank) against existing ledger payments.
 * Always sets autoPostLedger: false so unmatched, duplicate, or mismatched rows enter manual review.
 */
export function evaluateReconciliationEntry(input: {
  externalRef: string;
  amount: number;
  existingPayments: Pick<FinancePaymentRecord, 'id' | 'referenceNumber' | 'amount' | 'status' | 'studentRegNo'>[];
  alreadyReconciledRefs?: Set<string>;
}): ReconciliationEvaluationResult {
  const ref = String(input.externalRef ?? '').trim().toUpperCase();
  const receivedMinor = toMinorUnits(input.amount);

  if (!ref) {
    return {
      externalRef: '',
      status: 'PENDING_REVIEW',
      receivedAmount: input.amount,
      autoPostLedger: false,
      reason: 'Missing external provider reference.',
    };
  }

  if (input.alreadyReconciledRefs?.has(ref)) {
    return {
      externalRef: ref,
      status: 'DUPLICATE',
      receivedAmount: input.amount,
      autoPostLedger: false,
      reason: 'External reference has already been processed in a previous reconciliation batch.',
    };
  }

  const matches = input.existingPayments.filter(
    (p) =>
      p.referenceNumber.trim().toUpperCase() === ref &&
      p.status !== 'FAILED' &&
      p.status !== 'CANCELLED'
  );

  if (matches.length === 0) {
    return {
      externalRef: ref,
      status: 'UNMATCHED',
      receivedAmount: input.amount,
      autoPostLedger: false,
      reason: 'No matching internal payment found; queued for Finance Officer review without posting to ledger.',
    };
  }

  if (matches.length > 1) {
    return {
      externalRef: ref,
      status: 'DUPLICATE',
      matchedPaymentId: matches[0].id,
      matchedStudentRegNo: matches[0].studentRegNo,
      receivedAmount: input.amount,
      autoPostLedger: false,
      reason: 'Multiple internal payment records share this reference; manual resolution required.',
    };
  }

  const match = matches[0];
  const expectedMinor = toMinorUnits(match.amount);

  if (expectedMinor !== receivedMinor) {
    return {
      externalRef: ref,
      status: 'AMOUNT_MISMATCH',
      matchedPaymentId: match.id,
      matchedStudentRegNo: match.studentRegNo,
      expectedAmount: match.amount,
      receivedAmount: input.amount,
      autoPostLedger: false,
      reason: `Expected KES ${match.amount.toLocaleString()} but provider statement reported KES ${input.amount.toLocaleString()}.`,
    };
  }

  return {
    externalRef: ref,
    status: match.status === 'CONFIRMED' ? 'MATCHED' : 'PENDING_REVIEW',
    matchedPaymentId: match.id,
    matchedStudentRegNo: match.studentRegNo,
    expectedAmount: match.amount,
    receivedAmount: input.amount,
    autoPostLedger: false,
    reason:
      match.status === 'CONFIRMED'
        ? 'Verified reference and amount match confirmed ledger payment.'
        : `Reference and amount match payment in ${match.status} state; requires verification before posting.`,
  };
}
