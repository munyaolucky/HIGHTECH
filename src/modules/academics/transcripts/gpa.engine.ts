import type {
  TranscriptSemesterRecord,
  TranscriptUnitSnapshot,
} from './transcript.types';

export interface GpaCalculationInput {
  creditUnits: number;
  gradePoints?: number | null;
  attemptType?: string;
}

export interface AverageCalculationInput {
  creditUnits: number;
  finalScore?: number | null;
}

/**
 * Computes credit-weighted GPA rounded to 3 decimal places.
 * Skips EXEMPT / TRANSFER units without grade points so GPA is never distorted.
 */
export function calculateGpa(items: readonly GpaCalculationInput[]): number | null {
  let weightedSum = 0;
  let totalCredits = 0;

  for (const item of items) {
    if (item.attemptType === 'EXEMPT' || item.attemptType === 'TRANSFER') {
      continue;
    }
    const credits = Number(item.creditUnits);
    const gp = item.gradePoints === null || item.gradePoints === undefined ? NaN : Number(item.gradePoints);
    if (!Number.isFinite(credits) || credits <= 0 || !Number.isFinite(gp)) {
      continue;
    }
    weightedSum += credits * gp;
    totalCredits += credits;
  }

  if (totalCredits <= 0) return null;
  return Math.round((weightedSum / totalCredits) * 1000) / 1000;
}

/**
 * Computes credit-weighted arithmetic average score rounded to 2 decimal places.
 */
export function calculateWeightedAverage(items: readonly AverageCalculationInput[]): number | null {
  let weightedSum = 0;
  let totalCredits = 0;

  for (const item of items) {
    const credits = Number(item.creditUnits);
    const score = item.finalScore === null || item.finalScore === undefined ? NaN : Number(item.finalScore);
    if (!Number.isFinite(credits) || credits <= 0 || !Number.isFinite(score)) {
      continue;
    }
    weightedSum += credits * score;
    totalCredits += credits;
  }

  if (totalCredits <= 0) return null;
  return Math.round((weightedSum / totalCredits) * 100) / 100;
}

export function classifyCumulativePerformance(
  cumulativeGpa: number | null,
  cumulativeAverage: number | null
): string | null {
  if (cumulativeGpa !== null && Number.isFinite(cumulativeGpa)) {
    if (cumulativeGpa >= 3.5) return 'Distinction';
    if (cumulativeGpa >= 2.75) return 'Upper Credit';
    if (cumulativeGpa >= 2.0) return 'Lower Credit';
    if (cumulativeGpa >= 1.0) return 'Pass';
    return 'Refer / Incomplete';
  }
  if (cumulativeAverage !== null && Number.isFinite(cumulativeAverage)) {
    if (cumulativeAverage >= 70) return 'Distinction';
    if (cumulativeAverage >= 60) return 'Upper Credit';
    if (cumulativeAverage >= 50) return 'Lower Credit';
    if (cumulativeAverage >= 40) return 'Pass';
    return 'Refer / Incomplete';
  }
  return null;
}

function isUnitPassing(unit: TranscriptUnitSnapshot, passingScore = 40): boolean {
  const grade = String(unit.grade ?? '').toUpperCase();
  if (grade === 'F' || grade === 'E' || grade === 'NYC' || grade === 'FAIL') return false;
  if (unit.attemptType === 'EXEMPT' || unit.attemptType === 'TRANSFER') return true;
  if (typeof unit.gradePoints === 'number' && Number.isFinite(unit.gradePoints)) {
    return unit.gradePoints > 0;
  }
  if (typeof unit.finalScore === 'number' && Number.isFinite(unit.finalScore)) {
    return unit.finalScore >= passingScore;
  }
  return Boolean(grade);
}

/**
 * Groups approved transcript unit snapshots into ordered semester summary rows.
 */
export function summarizeTranscriptSemesters(
  units: readonly TranscriptUnitSnapshot[],
  passingScore = 40
): TranscriptSemesterRecord[] {
  const groups = new Map<string, TranscriptUnitSnapshot[]>();
  for (const unit of units) {
    const key = `${unit.academicYear}::${unit.semester}`;
    const list = groups.get(key) ?? [];
    list.push(unit);
    groups.set(key, list);
  }

  return Array.from(groups.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([, list]) => {
      let creditsAttempted = 0;
      let creditsEarned = 0;
      for (const u of list) {
        const cr = Math.max(0, Number(u.creditUnits) || 0);
        creditsAttempted += cr;
        if (isUnitPassing(u, passingScore)) {
          creditsEarned += cr;
        }
      }
      return {
        academicYear: list[0].academicYear,
        semester: list[0].semester,
        creditsAttempted: Math.round(creditsAttempted * 100) / 100,
        creditsEarned: Math.round(creditsEarned * 100) / 100,
        semesterGpa: calculateGpa(list),
        averageScore: calculateWeightedAverage(list),
        approved: list.every((u) => u.resultStatus === 'APPROVED' || u.resultStatus === 'PUBLISHED'),
      };
    });
}
