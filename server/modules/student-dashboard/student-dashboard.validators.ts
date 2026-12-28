export interface DashboardFeeSummary {
  totalBilled: number;
  totalPaid: number;
  balance: number;
  currency: string;
}

export interface DashboardAttendanceSummary {
  totalSessions: number;
  attendedSessions: number;
  percentage: number;
}

export function validateDashboardFeeSummary(summary: DashboardFeeSummary): {
  valid: boolean;
  error?: string;
} {
  if (
    !Number.isFinite(summary.totalBilled) ||
    !Number.isFinite(summary.totalPaid) ||
    !Number.isFinite(summary.balance)
  ) {
    return { valid: false, error: 'Fee summary values must be finite numbers.' };
  }
  if (summary.totalBilled < 0 || summary.totalPaid < 0) {
    return { valid: false, error: 'Billed and paid amounts cannot be negative.' };
  }
  const expectedBalance = Math.round((summary.totalBilled - summary.totalPaid) * 100) / 100;
  const actualBalance = Math.round(summary.balance * 100) / 100;
  if (Math.abs(expectedBalance - actualBalance) > 0.01) {
    return {
      valid: false,
      error: `Fee balance mismatch: expected ${expectedBalance.toFixed(2)} but received ${actualBalance.toFixed(2)}.`,
    };
  }
  return { valid: true };
}

export function validateAttendanceSummary(summary: DashboardAttendanceSummary): {
  valid: boolean;
  error?: string;
} {
  if (
    !Number.isFinite(summary.totalSessions) ||
    !Number.isFinite(summary.attendedSessions) ||
    !Number.isFinite(summary.percentage)
  ) {
    return { valid: false, error: 'Attendance values must be finite numbers.' };
  }
  if (summary.totalSessions < 0 || summary.attendedSessions < 0) {
    return { valid: false, error: 'Session counts cannot be negative.' };
  }
  if (summary.attendedSessions > summary.totalSessions) {
    return { valid: false, error: 'Attended sessions cannot exceed total sessions.' };
  }
  const expectedPct =
    summary.totalSessions === 0
      ? 0
      : Math.round((summary.attendedSessions / summary.totalSessions) * 1000) / 10;
  if (Math.abs(expectedPct - summary.percentage) > 0.2) {
    return {
      valid: false,
      error: `Attendance percentage mismatch: expected ${expectedPct}% but received ${summary.percentage}%.`,
    };
  }
  return { valid: true };
}
