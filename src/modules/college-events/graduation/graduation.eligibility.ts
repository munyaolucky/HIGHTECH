import type { GraduateEligibilityStatus } from './graduation.types';

export interface EligibilityEvaluationInput {
  completedUnits: number;
  requiredUnits: number;
  outstandingUnits?: number;
  outstandingAssessments: number;
  outstandingExaminations: number;
  finalResultsApproved: boolean;
  programmeCompletionConfirmed: boolean;
  disciplinaryHold?: boolean;
}

export interface EligibilityEvaluationResult {
  status: GraduateEligibilityStatus;
  eligibleForRegistration: boolean;
  reasons: string[];
  outstandingUnits: number;
}

/**
 * Evaluates academic graduation eligibility from verified unit and examination counts.
 * Never auto-sets `APPROVED`; final approval requires an authorised Academic Registrar / Senate officer.
 */
export function evaluateGraduateEligibility(
  input: EligibilityEvaluationInput
): EligibilityEvaluationResult {
  const reasons: string[] = [];
  const requiredUnits = Math.max(0, Math.floor(input.requiredUnits || 0));
  const completedUnits = Math.max(0, Math.floor(input.completedUnits || 0));
  const outstandingUnits =
    typeof input.outstandingUnits === 'number' && Number.isFinite(input.outstandingUnits)
      ? Math.max(0, Math.floor(input.outstandingUnits))
      : Math.max(0, requiredUnits - completedUnits);
  const outstandingAssessments = Math.max(0, Math.floor(input.outstandingAssessments || 0));
  const outstandingExaminations = Math.max(0, Math.floor(input.outstandingExaminations || 0));

  if (requiredUnits === 0) {
    reasons.push('Programme required unit count has not been configured.');
  }
  if (outstandingUnits > 0) {
    reasons.push(`${outstandingUnits} required unit${outstandingUnits === 1 ? '' : 's'} remain incomplete.`);
  }
  if (outstandingAssessments > 0) {
    reasons.push(`${outstandingAssessments} assessment${outstandingAssessments === 1 ? '' : 's'} remain outstanding.`);
  }
  if (outstandingExaminations > 0) {
    reasons.push(`${outstandingExaminations} examination${outstandingExaminations === 1 ? '' : 's'} remain outstanding.`);
  }
  if (!input.finalResultsApproved) {
    reasons.push('Final examination results are awaiting Academic Board approval.');
  }
  if (!input.programmeCompletionConfirmed) {
    reasons.push('Programme completion has not yet been confirmed by the department.');
  }
  if (input.disciplinaryHold) {
    reasons.push('An active disciplinary or administrative hold must be resolved.');
  }

  let status: GraduateEligibilityStatus;
  if (requiredUnits === 0) {
    status = 'PENDING_REVIEW';
  } else if (input.disciplinaryHold || outstandingUnits > 2 || outstandingExaminations > 1) {
    status = 'NOT_ELIGIBLE';
  } else if (outstandingUnits > 0 || outstandingAssessments > 0 || outstandingExaminations > 0) {
    status = 'CONDITIONALLY_ELIGIBLE';
  } else if (!input.finalResultsApproved || !input.programmeCompletionConfirmed) {
    status = 'PENDING_REVIEW';
  } else {
    status = 'ELIGIBLE';
  }

  return {
    status,
    eligibleForRegistration: status === 'ELIGIBLE',
    reasons,
    outstandingUnits,
  };
}

export function canStudentRegisterWithEligibility(
  status: GraduateEligibilityStatus | undefined | null
): boolean {
  return status === 'ELIGIBLE' || status === 'APPROVED' || status === 'CONDITIONALLY_ELIGIBLE';
}
