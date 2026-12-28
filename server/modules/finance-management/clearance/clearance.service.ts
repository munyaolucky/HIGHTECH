import { FinanceHttpError } from '../../finance/mpesa/mpesa.validation.ts';
import type {
  ClearanceEvaluationInput,
  ClearanceEvaluationResult,
} from '../finance-management.types.ts';

/**
 * Evaluates financial clearance independently from academic/graduation clearance.
 * Never blocks access to learning materials.
 */
export function evaluateFinancialClearance(
  input: ClearanceEvaluationInput
): ClearanceEvaluationResult {
  const blockers: string[] = [];
  const threshold = Number.isFinite(input.thresholdAmount) ? Math.max(0, input.thresholdAmount!) : 0.01;

  if (input.disputedAmount > 0.01) {
    blockers.push(
      `Disputed payment or charge of KES ${input.disputedAmount.toLocaleString()} is under review.`
    );
  }
  if (input.unappliedPaymentAmount > 0.01) {
    blockers.push(
      `Unapplied or pending payment of KES ${input.unappliedPaymentAmount.toLocaleString()} requires allocation.`
    );
  }
  if (input.outstandingBalance > threshold) {
    blockers.push(
      `Outstanding balance of KES ${input.outstandingBalance.toLocaleString()} exceeds clearance threshold (KES ${threshold.toLocaleString()}).`
    );
  }

  const eligible = blockers.length === 0;
  return {
    eligible,
    recommendedStatus: eligible
      ? 'CLEARED'
      : input.outstandingBalance > threshold && input.disputedAmount <= 0.01 && input.unappliedPaymentAmount <= 0.01
      ? 'PROVISIONAL'
      : 'HOLD',
    blockers,
    note: eligible
      ? `Eligible for ${input.category.toLowerCase()} financial clearance. Academic and graduation clearances remain evaluated separately.`
      : `Not yet cleared: ${blockers.join(' ')} Learning materials remain unaffected.`,
    academicMaterialsAffected: false,
  };
}

export function validateClearanceDecisionNote(decision: 'CLEARED' | 'PROVISIONAL' | 'HOLD', note?: string): string {
  const trimmed = String(note ?? '').trim();
  if (decision === 'HOLD' && trimmed.length < 5) {
    throw new FinanceHttpError(
      400,
      'A clear explanation is required when declining or placing a hold on financial clearance.'
    );
  }
  return trimmed || `Financial clearance set to ${decision}.`;
}
