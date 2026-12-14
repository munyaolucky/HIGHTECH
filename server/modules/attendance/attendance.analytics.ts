import type { AttendanceCounts, AttendancePolicy } from './attendance.types';

export function calculateAttendance(counts: AttendanceCounts, policy: AttendancePolicy) {
  const eligible = counts.present + counts.late + counts.absent + counts.leftEarly + (policy.excludeExcusedFromDenominator ? 0 : counts.excused);
  const attended = counts.present + (policy.lateCountsAsPresent ? counts.late : 0) + (policy.leftEarlyCountsAsPresent ? counts.leftEarly : 0);
  const percentage = eligible === 0 ? null : Math.round((attended / eligible) * 10000) / 100;
  let alert: 'NONE' | 'WARNING' | 'CRITICAL' = 'NONE';
  if (percentage !== null) {
    if (percentage < policy.criticalThreshold) alert = 'CRITICAL';
    else if (percentage < policy.warningThreshold) alert = 'WARNING';
  }
  return { eligibleSessions: eligible, attendedSessions: attended, pendingSessions: counts.pending, attendancePercentage: percentage, alert };
}
