import { ExecutivePolicyError, assertNotSelfApproval, assertRecordScope, requireExecutivePermission } from './executive.policy.ts';
import { EXECUTIVE_PERMISSION } from './executive.policy.ts';
import type { ExecutiveActor, AcademicModerationRecord, AcademicModerationStatus, AcademicResultBatch } from './executive.types.ts';

export interface ModerationDecisionInput { decision: 'PASS' | 'FAIL' | 'RETURN'; comment: string; rubricScores: Record<string, number>; }
export interface ModerationTransition { from: AcademicModerationStatus; to: AcademicModerationStatus; }

const ALLOWED: Record<AcademicModerationStatus, AcademicModerationStatus[]> = {
  NOT_SUBMITTED: ['SUBMITTED'], SUBMITTED: ['ASSIGNED','RETURNED'], ASSIGNED: ['UNDER_REVIEW','RETURNED'],
  UNDER_REVIEW: ['RETURNED','MODERATION_PASSED','MODERATION_FAILED'], RETURNED: ['SUBMITTED'],
  MODERATION_PASSED: ['APPROVED'], MODERATION_FAILED: ['RETURNED'], APPROVED: [],
};

export function assertModerationTransition(from: AcademicModerationStatus, to: AcademicModerationStatus): ModerationTransition {
  const allowed = ALLOWED[from] ?? [];
  if (!allowed.includes(to)) throw new ExecutivePolicyError(409, `Invalid moderation transition: ${from} to ${to}.`);
  return { from, to };
}

export function validateModerationDecision(input: ModerationDecisionInput): ModerationDecisionInput {
  if (!input || !['PASS','FAIL','RETURN'].includes(input.decision)) throw new ExecutivePolicyError(400, 'Moderation decision must be PASS, FAIL or RETURN.');
  const comment = String(input.comment ?? '').trim();
  if (comment.length < 10) throw new ExecutivePolicyError(400, 'A moderation comment of at least 10 characters is required.');
  if (comment.length > 2000) throw new ExecutivePolicyError(400, 'Moderation comment cannot exceed 2,000 characters.');
  if (!input.rubricScores || typeof input.rubricScores !== 'object' || Array.isArray(input.rubricScores)) throw new ExecutivePolicyError(400, 'Rubric scores must be an object.');
  const entries = Object.entries(input.rubricScores);
  if (entries.length > 100) throw new ExecutivePolicyError(400, 'A moderation decision cannot contain more than 100 rubric criteria.');
  for (const [criterion, score] of entries) {
    if (!criterion.trim() || criterion.length > 120) throw new ExecutivePolicyError(400, 'A rubric criterion name is invalid.');
    if (typeof score !== 'number' || !Number.isFinite(score) || score < 0 || score > 100) throw new ExecutivePolicyError(400, `Rubric score for ${criterion} must be between 0 and 100.`);
  }
  return { decision: input.decision, comment, rubricScores: input.rubricScores };
}

export function authorizeModerationAssignment(actor: ExecutiveActor, record: AcademicModerationRecord, moderatorId: string): void {
  requireExecutivePermission(actor, EXECUTIVE_PERMISSION.ACADEMIC_MODERATION_ASSIGN);
  assertRecordScope(actor, { campusId: record.campusId, departmentId: record.departmentId });
  if (!moderatorId.trim()) throw new ExecutivePolicyError(400, 'A moderator must be selected.');
  if (moderatorId === record.submittedById) throw new ExecutivePolicyError(409, 'The assessment author cannot be assigned as its moderator.');
  if (record.status === 'APPROVED') throw new ExecutivePolicyError(409, 'An approved moderation record cannot be reassigned.');
}

export function authorizeModerationDecision(actor: ExecutiveActor, record: AcademicModerationRecord, input: ModerationDecisionInput): { nextStatus: AcademicModerationStatus; comment: string } {
  requireExecutivePermission(actor, EXECUTIVE_PERMISSION.ACADEMIC_MODERATION_DECIDE);
  assertRecordScope(actor, { campusId: record.campusId, departmentId: record.departmentId });
  assertNotSelfApproval(actor.id, record.submittedById);
  if (record.assignedModeratorId !== actor.id) throw new ExecutivePolicyError(403, 'Only the assigned moderator can submit this moderation decision.');
  if (record.status !== 'UNDER_REVIEW') throw new ExecutivePolicyError(409, 'This assessment is not currently under moderation.');
  const decision = validateModerationDecision(input);
  const nextStatus: AcademicModerationStatus = decision.decision === 'PASS' ? 'MODERATION_PASSED' : decision.decision === 'FAIL' ? 'MODERATION_FAILED' : 'RETURNED';
  assertModerationTransition(record.status, nextStatus);
  return { nextStatus, comment: decision.comment };
}

export function authorizeResultsApproval(actor: ExecutiveActor, batch: AcademicResultBatch): void {
  requireExecutivePermission(actor, EXECUTIVE_PERMISSION.ACADEMIC_RESULTS_APPROVE);
  assertRecordScope(actor, { campusId: batch.campusId, departmentId: batch.departmentId });
  assertNotSelfApproval(actor.id, batch.submittedById);
  if (batch.status !== 'AWAITING_APPROVAL') throw new ExecutivePolicyError(409, 'Only result batches awaiting approval can be approved.');
  if (batch.studentCount <= 0) throw new ExecutivePolicyError(409, 'A result batch with no students cannot be approved.');
  if (batch.markedCount !== batch.studentCount) throw new ExecutivePolicyError(409, 'All student scripts must be marked before results approval.');
  if (batch.moderatedCount !== batch.studentCount) throw new ExecutivePolicyError(409, 'All student scripts must complete moderation before results approval.');
}

export function assertResultsCannotBeReleasedByDean(actor: ExecutiveActor): void {
  if (actor.role === 'ACADEMIC_DEAN') throw new ExecutivePolicyError(403, 'The Academic Dean cannot release results. Results release must follow the authorized Registrar workflow.');
}