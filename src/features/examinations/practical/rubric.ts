export interface RubricCriterionInput {
  id: string;
  name: string;
  awardedMarks: number;
  maximumMarks: number;
  weight?: number;
}

export interface RubricCalculationResult {
  totalAwarded: number;
  totalMaximum: number;
  weightedPercentage: number;
  rawPercentage: number;
  isValid: boolean;
  errors: string[];
}

/**
 * Calculates raw and weighted competency rubric totals.
 * Always rejects negative scores or scores exceeding a criterion's maximum.
 */
export function calculateRubricScore(criteria: RubricCriterionInput[]): RubricCalculationResult {
  const errors: string[] = [];
  let totalAwarded = 0;
  let totalMaximum = 0;
  let weightedSum = 0;
  let totalWeight = 0;

  for (const item of criteria) {
    if (!Number.isFinite(item.maximumMarks) || item.maximumMarks <= 0) {
      errors.push(`${item.name}: maximum marks must be greater than zero.`);
      continue;
    }
    if (!Number.isFinite(item.awardedMarks) || item.awardedMarks < 0) {
      errors.push(`${item.name}: awarded marks cannot be negative.`);
      continue;
    }
    if (item.awardedMarks > item.maximumMarks) {
      errors.push(`${item.name}: awarded marks (${item.awardedMarks}) exceed maximum (${item.maximumMarks}).`);
      continue;
    }
    const weight = item.weight === undefined ? 1 : item.weight;
    if (!Number.isFinite(weight) || weight <= 0) {
      errors.push(`${item.name}: weight must be greater than zero.`);
      continue;
    }
    totalAwarded += item.awardedMarks;
    totalMaximum += item.maximumMarks;
    weightedSum += (item.awardedMarks / item.maximumMarks) * weight;
    totalWeight += weight;
  }

  const rawPercentage =
    totalMaximum > 0 ? Math.round((totalAwarded / totalMaximum) * 10000) / 100 : 0;
  const weightedPercentage =
    totalWeight > 0 ? Math.round((weightedSum / totalWeight) * 10000) / 100 : 0;

  return {
    totalAwarded: Math.round(totalAwarded * 100) / 100,
    totalMaximum: Math.round(totalMaximum * 100) / 100,
    weightedPercentage,
    rawPercentage,
    isValid: errors.length === 0,
    errors,
  };
}
