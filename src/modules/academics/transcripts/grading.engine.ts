import type { GradingScheme, GradingSchemeBand } from './transcript.types';

export interface GradeBandValidationResult {
  valid: boolean;
  errors: string[];
}

export interface CalculatedGradeResult {
  score: number;
  grade: string;
  gradePoints: number | null;
  description: string | null;
  passing: boolean;
}

/**
 * Validates that grading scheme bands are well-ordered, have no overlapping ranges,
 * no duplicate grade codes, and remain inside [0, maximumScore].
 */
export function validateGradeBands(
  bands: readonly GradingSchemeBand[],
  maximumScore = 100
): GradeBandValidationResult {
  const errors: string[] = [];
  if (!Array.isArray(bands) || bands.length === 0) {
    return { valid: false, errors: ['At least one grade band is required.'] };
  }

  const maxAllowed = Number.isFinite(maximumScore) && maximumScore > 0 ? maximumScore : 100;
  const seenGrades = new Set<string>();

  const normalized = bands.map((b, idx) => {
    const grade = String(b.grade ?? '').trim().toUpperCase();
    const min = Number(b.minimumScore);
    const max = Number(b.maximumScore);
    if (!grade) errors.push(`Band #${idx + 1} is missing a grade label.`);
    if (seenGrades.has(grade)) errors.push(`Duplicate grade label "${grade}".`);
    if (grade) seenGrades.add(grade);
    if (!Number.isFinite(min) || !Number.isFinite(max)) {
      errors.push(`Grade "${grade || idx + 1}" must have numeric minimum and maximum scores.`);
    } else {
      if (min > max) errors.push(`Grade "${grade}" minimum score (${min}) exceeds maximum (${max}).`);
      if (min < 0) errors.push(`Grade "${grade}" minimum score cannot be negative.`);
      if (max > maxAllowed) errors.push(`Grade "${grade}" maximum score (${max}) exceeds scheme maximum (${maxAllowed}).`);
    }
    return { grade, min, max };
  });

  const sorted = [...normalized]
    .filter((b) => Number.isFinite(b.min) && Number.isFinite(b.max))
    .sort((a, b) => a.min - b.min);

  for (let i = 1; i < sorted.length; i += 1) {
    const prev = sorted[i - 1];
    const curr = sorted[i];
    if (curr.min <= prev.max) {
      errors.push(
        `Grade bands "${prev.grade}" (${prev.min}–${prev.max}) and "${curr.grade}" (${curr.min}–${curr.max}) overlap.`
      );
    }
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Computes weighted final score from coursework (CAT) and examination components.
 * Defaults to 30% coursework / 70% exam when both are provided on a 0–100 scale.
 */
export function calculateFinalScore(params: {
  courseworkScore?: number | null;
  examinationScore?: number | null;
  courseworkWeight?: number;
  examinationWeight?: number;
  mode?: 'WEIGHTED' | 'ADDITIVE';
  maximumScore?: number;
}): number | null {
  const cw = params.courseworkScore;
  const ex = params.examinationScore;
  const hasCw = typeof cw === 'number' && Number.isFinite(cw);
  const hasEx = typeof ex === 'number' && Number.isFinite(ex);
  if (!hasCw && !hasEx) return null;

  const maxScore = params.maximumScore ?? 100;
  let total: number;
  if (params.mode === 'ADDITIVE') {
    total = (hasCw ? cw : 0) + (hasEx ? ex : 0);
  } else {
    const wCw = params.courseworkWeight ?? 0.3;
    const wEx = params.examinationWeight ?? 0.7;
    if (hasCw && hasEx) {
      total = cw * wCw + ex * wEx;
    } else if (hasCw) {
      total = cw;
    } else {
      total = ex!;
    }
  }
  const clamped = Math.max(0, Math.min(maxScore, total));
  return Math.round(clamped * 100) / 100;
}

/**
 * Resolves a numeric score against an active grading scheme's bands.
 */
export function calculateGrade(
  score: number,
  scheme: Pick<GradingScheme, 'bands' | 'maximumScore' | 'passingScore'>
): CalculatedGradeResult | null {
  if (!Number.isFinite(score) || !scheme.bands.length) return null;
  const clamped = Math.max(0, Math.min(scheme.maximumScore || 100, score));
  const rounded = Math.round(clamped * 100) / 100;

  // Match inclusive bounds; if between integer gaps (e.g. 69.5 between 69 and 70), match nearest lower/rounded integer
  const exact = scheme.bands.find((b) => rounded >= b.minimumScore && rounded <= b.maximumScore);
  if (exact) {
    return {
      score: rounded,
      grade: exact.grade,
      gradePoints: exact.gradePoints ?? null,
      description: exact.description ?? null,
      passing: Boolean(exact.passing),
    };
  }

  const floorScore = Math.floor(rounded);
  const byFloor = scheme.bands.find(
    (b) => floorScore >= Math.floor(b.minimumScore) && floorScore <= Math.ceil(b.maximumScore)
  );
  if (byFloor) {
    return {
      score: rounded,
      grade: byFloor.grade,
      gradePoints: byFloor.gradePoints ?? null,
      description: byFloor.description ?? null,
      passing: Boolean(byFloor.passing),
    };
  }

  const sortedDesc = [...scheme.bands].sort((a, b) => b.minimumScore - a.minimumScore);
  const nearest = sortedDesc.find((b) => rounded >= b.minimumScore) ?? sortedDesc[sortedDesc.length - 1];
  return nearest
    ? {
        score: rounded,
        grade: nearest.grade,
        gradePoints: nearest.gradePoints ?? null,
        description: nearest.description ?? null,
        passing: Boolean(nearest.passing),
      }
    : null;
}
