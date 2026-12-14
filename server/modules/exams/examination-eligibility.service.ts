export interface EligibilityResult {
  eligible: boolean;
  reasons: string[];
}

export function checkExamEligibility(
  attendancePercent: number,
  courseworkComplete: boolean,
  feesCleared: boolean,
  minAttendance = 75,
): EligibilityResult {
  const reasons: string[] = [];
  if (attendancePercent < minAttendance) reasons.push('Insufficient attendance');
  if (!courseworkComplete) reasons.push('Coursework incomplete');
  if (!feesCleared) reasons.push('Fees not cleared');
  return { eligible: reasons.length === 0, reasons };
}
