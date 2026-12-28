import crypto from 'node:crypto';
import { FinanceHttpError } from '../../finance/mpesa/mpesa.validation.ts';
import type {
  FinanceManagementActor,
  ManagedRefundRecord,
} from '../finance-management.types.ts';
import {
  assertSegregationOfDuties,
  fromMinorUnits,
  toMinorUnits,
  validateIdempotencyKey,
  validateRefundEligibilityInput,
} from '../finance-management.validation.ts';

function id(prefix: string): string {
  return `${prefix}-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
}

export function createManagedRefundRequest(input: {
  existingRefunds: ManagedRefundRecord[];
  payment: {
    id: string;
    studentId: string;
    studentRegNo: string;
    studentName: string;
    amount: number;
    status: string;
  };
  body: unknown;
  idempotencyKey: string;
  actor: FinanceManagementActor;
}): { refund: ManagedRefundRecord; reusedIdempotencyKey: boolean } {
  const key = validateIdempotencyKey(input.idempotencyKey);
  const existingByKey = input.existingRefunds.find((r) => r.idempotencyKey === key);
  if (existingByKey) {
    return { refund: existingByKey, reusedIdempotencyKey: true };
  }

  if (input.payment.status !== 'CONFIRMED' && input.payment.status !== 'PARTIALLY_REFUNDED') {
    throw new FinanceHttpError(
      400,
      `Refunds are only eligible for verified/confirmed payments (current status: ${input.payment.status}).`
    );
  }

  const parsed = validateRefundEligibilityInput(input.body);
  const alreadyReservedMinor = input.existingRefunds
    .filter((r) => r.paymentId === input.payment.id && r.status !== 'REJECTED')
    .reduce((sum, r) => sum + toMinorUnits(r.amount), 0);

  const refundableMinor = Math.max(0, toMinorUnits(input.payment.amount) - alreadyReservedMinor);
  if (toMinorUnits(parsed.amount) > refundableMinor) {
    throw new FinanceHttpError(
      400,
      `Requested refund (KES ${parsed.amount.toLocaleString()}) exceeds refundable verified balance (KES ${fromMinorUnits(refundableMinor).toLocaleString()}).`
    );
  }

  const now = new Date().toISOString();
  const refund: ManagedRefundRecord = {
    id: id('RFD'),
    idempotencyKey: key,
    paymentId: input.payment.id,
    studentId: input.payment.studentId,
    studentRegNo: input.payment.studentRegNo,
    studentName: input.payment.studentName,
    amount: parsed.amount,
    reason: parsed.reason,
    payoutChannel: parsed.payoutChannel,
    payoutAccount: parsed.payoutAccount,
    status: 'PENDING_REVIEW',
    requestedById: input.actor.id,
    requestedByName: input.actor.name,
    createdAt: now,
    updatedAt: now,
  };

  return { refund, reusedIdempotencyKey: false };
}

export function transitionManagedRefund(input: {
  refund: ManagedRefundRecord;
  action: 'APPROVE' | 'REJECT' | 'MARK_PROCESSING' | 'CONFIRM_SETTLED';
  notes?: string;
  providerReference?: string;
  settlementReference?: string;
  actor: FinanceManagementActor;
}): ManagedRefundRecord {
  const now = new Date().toISOString();
  const r = input.refund;

  if (input.action === 'APPROVE') {
    if (r.status !== 'PENDING_REVIEW') {
      throw new FinanceHttpError(409, `Cannot approve refund in ${r.status} state.`);
    }
    assertSegregationOfDuties(r.requestedById, input.actor.id, 'refund request');
    return {
      ...r,
      status: 'APPROVED',
      approvedById: input.actor.id,
      approvedByName: input.actor.name,
      decisionNotes: input.notes?.trim() || r.decisionNotes,
      updatedAt: now,
    };
  }

  if (input.action === 'REJECT') {
    if (r.status !== 'PENDING_REVIEW' && r.status !== 'APPROVED') {
      throw new FinanceHttpError(409, `Cannot reject refund in ${r.status} state.`);
    }
    if (String(input.notes ?? '').trim().length < 5) {
      throw new FinanceHttpError(400, 'A reason is required when rejecting a refund request.');
    }
    return {
      ...r,
      status: 'REJECTED',
      reviewedById: input.actor.id,
      reviewedByName: input.actor.name,
      decisionNotes: input.notes!.trim(),
      updatedAt: now,
    };
  }

  if (input.action === 'MARK_PROCESSING') {
    if (r.status !== 'APPROVED') {
      throw new FinanceHttpError(409, 'Only approved refunds can move to PROCESSING.');
    }
    const providerRef = String(input.providerReference ?? '').trim();
    if (!providerRef) {
      throw new FinanceHttpError(400, 'A provider submission reference is required to mark refund PROCESSING.');
    }
    // Provider submission stays PROCESSING and is NOT treated as settled.
    return {
      ...r,
      status: 'PROCESSING',
      processedById: input.actor.id,
      processedByName: input.actor.name,
      providerReference: providerRef,
      decisionNotes: input.notes?.trim() || r.decisionNotes,
      updatedAt: now,
    };
  }

  // CONFIRM_SETTLED (idempotent if already settled with same reference)
  const settleRef = String(input.settlementReference ?? '').trim();
  if (!settleRef) {
    throw new FinanceHttpError(400, 'A verified settlement reference is required before marking a refund SETTLED.');
  }
  if (r.status === 'SETTLED') {
    if (r.settlementReference === settleRef) {
      return r;
    }
    throw new FinanceHttpError(409, 'Refund is already settled under a different settlement reference.');
  }
  if (r.status !== 'PROCESSING' && r.status !== 'APPROVED') {
    throw new FinanceHttpError(409, `Cannot settle refund in ${r.status} state.`);
  }
  return {
    ...r,
    status: 'SETTLED',
    processedById: r.processedById || input.actor.id,
    processedByName: r.processedByName || input.actor.name,
    settlementReference: settleRef,
    decisionNotes: input.notes?.trim() || r.decisionNotes,
    updatedAt: now,
  };
}
