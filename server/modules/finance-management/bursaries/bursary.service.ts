import crypto from 'node:crypto';
import { FinanceHttpError } from '../../finance/mpesa/mpesa.validation.ts';
import type {
  BursaryAwardRecord,
  FinanceManagementActor,
} from '../finance-management.types.ts';
import {
  assertSegregationOfDuties,
  fromMinorUnits,
  toMinorUnits,
  validatePositiveAmount,
} from '../finance-management.validation.ts';

function id(prefix: string): string {
  return `${prefix}-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
}

export function createBursaryAward(input: {
  existingAwards: BursaryAwardRecord[];
  referenceNumber: string;
  studentId: string;
  studentRegNo: string;
  studentName: string;
  type: BursaryAwardRecord['type'];
  sponsorName: string;
  awardedAmount: number;
  reason: string;
  actor: FinanceManagementActor;
}): BursaryAwardRecord {
  const ref = input.referenceNumber.trim().toUpperCase();
  if (ref.length < 3 || ref.length > 60) {
    throw new FinanceHttpError(400, 'A valid bursary/scholarship reference number is required.');
  }
  const dup = input.existingAwards.find((a) => a.referenceNumber.toUpperCase() === ref);
  if (dup) {
    throw new FinanceHttpError(409, `Duplicate award reference: ${ref} already exists.`);
  }
  const amount = validatePositiveAmount(input.awardedAmount, 'Award amount');
  const reason = input.reason.trim();
  if (reason.length < 5) {
    throw new FinanceHttpError(400, 'Provide a concise justification for the award.');
  }
  const now = new Date().toISOString();
  return {
    id: id('BRS'),
    referenceNumber: ref,
    studentId: input.studentId,
    studentRegNo: input.studentRegNo.toUpperCase(),
    studentName: input.studentName,
    type: input.type,
    sponsorName: input.sponsorName.trim() || 'Institutional Bursary Fund',
    awardedAmount: amount,
    appliedAmount: 0,
    remainingAwardAmount: amount,
    reason,
    status: 'PENDING_APPROVAL',
    createdById: input.actor.id,
    createdByName: input.actor.name,
    createdAt: now,
    updatedAt: now,
  };
}

export function decideBursaryAward(input: {
  award: BursaryAwardRecord;
  decision: 'APPROVE' | 'REJECT';
  notes?: string;
  actor: FinanceManagementActor;
}): BursaryAwardRecord {
  if (input.award.status !== 'PENDING_APPROVAL') {
    throw new FinanceHttpError(409, `Award is already ${input.award.status}.`);
  }
  assertSegregationOfDuties(input.award.createdById, input.actor.id, 'bursary or scholarship award');
  if (input.decision === 'REJECT' && String(input.notes ?? '').trim().length < 5) {
    throw new FinanceHttpError(400, 'Provide a reason when rejecting a bursary/scholarship award.');
  }
  return {
    ...input.award,
    status: input.decision === 'APPROVE' ? 'APPROVED' : 'REJECTED',
    approvedById: input.actor.id,
    approvedByName: input.actor.name,
    decisionNotes: input.notes?.trim() || undefined,
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Applies an approved award to the student's outstanding balance.
 * Caps the applied credit at the outstanding balance and preserves any remaining award balance.
 */
export function applyBursaryToBalance(input: {
  award: BursaryAwardRecord;
  outstandingBalance: number;
}): {
  updatedAward: BursaryAwardRecord;
  appliedCredit: number;
  remainingAwardAmount: number;
  remainingStudentBalance: number;
} {
  if (input.award.status !== 'APPROVED' && input.award.status !== 'PARTIALLY_APPLIED') {
    throw new FinanceHttpError(400, 'Only approved awards with remaining credit can be applied.');
  }

  const remainingAwardMinor = toMinorUnits(input.award.remainingAwardAmount);
  const outstandingMinor = Math.max(0, toMinorUnits(input.outstandingBalance));

  if (remainingAwardMinor <= 0) {
    throw new FinanceHttpError(400, 'This award has already been fully applied.');
  }
  if (outstandingMinor <= 0) {
    throw new FinanceHttpError(400, 'Student has no outstanding balance to offset.');
  }

  const applyMinor = Math.min(remainingAwardMinor, outstandingMinor);
  const newAppliedMinor = toMinorUnits(input.award.appliedAmount) + applyMinor;
  const newRemainingAwardMinor = remainingAwardMinor - applyMinor;
  const newStudentBalanceMinor = outstandingMinor - applyMinor;

  const updatedAward: BursaryAwardRecord = {
    ...input.award,
    appliedAmount: fromMinorUnits(newAppliedMinor),
    remainingAwardAmount: fromMinorUnits(newRemainingAwardMinor),
    status: newRemainingAwardMinor === 0 ? 'APPLIED' : 'PARTIALLY_APPLIED',
    updatedAt: new Date().toISOString(),
  };

  return {
    updatedAward,
    appliedCredit: fromMinorUnits(applyMinor),
    remainingAwardAmount: updatedAward.remainingAwardAmount,
    remainingStudentBalance: fromMinorUnits(newStudentBalanceMinor),
  };
}
