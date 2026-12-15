export type CriterionOutcome = 'COMPETENT' | 'NOT_YET_COMPETENT' | 'PENDING';

export interface CriterionResult { elementId: string; outcome: CriterionOutcome; mandatory: boolean; critical: boolean; }

export function evaluateCompetency(results: CriterionResult[]): 'COMPETENT' | 'NOT_YET_COMPETENT' | 'PENDING' {
  if (results.length === 0) return 'PENDING';
  const required = results.filter((r) => r.mandatory || r.critical);
  if (required.some((r) => r.outcome === 'PENDING')) return 'PENDING';
  if (required.some((r) => r.outcome === 'NOT_YET_COMPETENT')) return 'NOT_YET_COMPETENT';
  if (results.some((r) => r.outcome === 'PENDING')) return 'PENDING';
  return results.every((r) => r.outcome === 'COMPETENT') ? 'COMPETENT' : 'NOT_YET_COMPETENT';
}
