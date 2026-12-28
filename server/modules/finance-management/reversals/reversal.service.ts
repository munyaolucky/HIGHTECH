import crypto from 'node:crypto';
import { FinanceHttpError } from '../../finance/mpesa/mpesa.validation.ts';
import type {
  FinanceManagementActor,
  PaymentReversalRecord,
} from '../finance-management.types.ts';
import { assertSegregationOfDuties } from '../finance-management.validation.ts';

function id(prefix: string): string {
  return `${prefix}-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
}

export function createPaymentReversalRequest(input: {
  existingReversals: PaymentReversalRecord[];
  payment: {
    id: string;
    referenceNumber: string;
    studentId: string;
    studentRegNo: string;
    studentName: string;
    amount: number;
    status: string;
  };
  reason: string;
  reversalKind: 'INTERNAL_LEDGER' | 'PROVIDER_DISPUTE';
  actor: FinanceManagementActor;
}): PaymentReversalRecord {
  if (input.payment.status !== 'CONFIRMED') {
    throw new FinanceHttpError(
      400,
      'Only confirmed/verified payments can be reversed with a compensating ledger entry.'
    );
  }
  const existing = input.existingReversals.find(
    (rev) => rev.paymentId === input.payment.id && rev.status !== 'REJECTED'
  );
  if (existing) {
    throw new FinanceHttpError(
      409,
      `A reversal request (${existing.id}) already exists for this payment.`
    );
  }
  const reason = input.reason.trim();
  if (reason.length < 10) {
    throw new FinanceHttpError(400, 'Provide a clear audit reason (minimum 10 characters) for reversing a payment.');
  }

  const now = new Date().toISOString();
  return {
    id: id('REV'),
    paymentId: input.payment.id,
    originalReference: input.payment.referenceNumber,
    studentId: input.payment.studentId,
    studentRegNo: input.payment.studentRegNo,
    studentName: input.payment.studentName,
    amount: input.payment.amount,
    reason: reason.slice(0, 500),
    reversalKind: input.reversalKind,
    providerReversalStatus:
      input.reversalKind === 'PROVIDER_DISPUTE' ? 'PENDING_PROVIDER' : 'NOT_APPLICABLE',
    status: 'PENDING_APPROVAL',
    requestedById: input.actor.id,
    requestedByName: input.actor.name,
    createdAt: now,
    updatedAt: now,
  };
}

export function transitionPaymentReversal(input: {
  reversal: PaymentReversalRecord;
  action: 'APPROVE' | 'REJECT' | 'COMPLETE';
  notes?: string;
  actor: FinanceManagementActor;
}): { reversal: PaymentReversalRecord; compensatingEntryId?: string } {
  const now = new Date().toISOString();
  const rev = input.reversal;

  if (input.action === 'APPROVE') {
    if (rev.status !== 'PENDING_APPROVAL') {
      throw new FinanceHttpError(409, `Reversal is already ${rev.status}.`);
    }
    assertSegregationOfDuties(rev.requestedById, input.actor.id, 'payment reversal');
    return {
      reversal: {
        ...rev,
        status: 'APPROVED',
        approvedById: input.actor.id,
        approvedByName: input.actor.name,
        decisionNotes: input.notes?.trim() || rev.decisionNotes,
        updatedAt: now,
      },
    };
  }

  if (input.action === 'REJECT') {
    if (rev.status !== 'PENDING_APPROVAL' && rev.status !== 'APPROVED') {
      throw new FinanceHttpError(409, `Reversal cannot be rejected from ${rev.status}.`);
    }
    if (String(input.notes ?? '').trim().length < 5) {
      throw new FinanceHttpError(400, 'A reason is required when rejecting a payment reversal.');
    }
    return {
      reversal: {
        ...rev,
        status: 'REJECTED',
        approvedById: input.actor.id,
        approvedByName: input.actor.name,
        decisionNotes: input.notes!.trim(),
        updatedAt: now,
      },
    };
  }

  // COMPLETE -> generates compensating ledger entry reference, never deletes history
  if (rev.status !== 'APPROVED') {
    throw new FinanceHttpError(409, 'Only approved reversals can be completed.');
  }
  const compensatingEntryId = id('COMP');
  return {
    compensatingEntryId,
    reversal: {
      ...rev,
      status: 'COMPLETED',
      completedById: input.actor.id,
      completedByName: input.actor.name,
      compensatingEntryId,
      decisionNotes: input.notes?.trim() || rev.decisionNotes,
      updatedAt: now,
    },
  };
}
