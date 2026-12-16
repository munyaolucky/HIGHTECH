import {
  REQUIRED_CLEARANCE_DEPARTMENTS,
  type GraduationClearance,
  type GraduationClearanceDepartment,
  type GraduationClearanceStatus,
} from './graduation.types';

export interface ClearanceSummary {
  totalRequired: number;
  clearedCount: number;
  waivedCount: number;
  pendingCount: number;
  notClearedCount: number;
  missingDepartments: GraduationClearanceDepartment[];
  blockingDepartments: GraduationClearanceDepartment[];
  isFullyCleared: boolean;
  completionPercentage: number;
}

export function isClearanceSatisfied(status: GraduationClearanceStatus | undefined): boolean {
  return status === 'CLEARED' || status === 'WAIVED';
}

/**
 * Evaluates whether a graduand has cleared every required department.
 * A missing clearance record is NEVER treated as cleared.
 */
export function evaluateClearanceSummary(
  clearances: ReadonlyArray<Pick<GraduationClearance, 'department' | 'status'>>
): ClearanceSummary {
  const byDept = new Map<GraduationClearanceDepartment, GraduationClearanceStatus>();
  for (const row of clearances) {
    byDept.set(row.department, row.status);
  }

  let clearedCount = 0;
  let waivedCount = 0;
  let pendingCount = 0;
  let notClearedCount = 0;
  const missingDepartments: GraduationClearanceDepartment[] = [];
  const blockingDepartments: GraduationClearanceDepartment[] = [];

  for (const dept of REQUIRED_CLEARANCE_DEPARTMENTS) {
    const status = byDept.get(dept);
    if (!status) {
      missingDepartments.push(dept);
      blockingDepartments.push(dept);
      pendingCount += 1;
      continue;
    }
    if (status === 'CLEARED') {
      clearedCount += 1;
    } else if (status === 'WAIVED') {
      waivedCount += 1;
    } else if (status === 'NOT_CLEARED') {
      notClearedCount += 1;
      blockingDepartments.push(dept);
    } else {
      pendingCount += 1;
      blockingDepartments.push(dept);
    }
  }

  const totalRequired = REQUIRED_CLEARANCE_DEPARTMENTS.length;
  const satisfied = clearedCount + waivedCount;

  return {
    totalRequired,
    clearedCount,
    waivedCount,
    pendingCount,
    notClearedCount,
    missingDepartments,
    blockingDepartments,
    isFullyCleared: satisfied === totalRequired && missingDepartments.length === 0,
    completionPercentage: Math.round((satisfied / totalRequired) * 100),
  };
}

export function isStudentFullyCleared(
  clearances: ReadonlyArray<Pick<GraduationClearance, 'department' | 'status'>>
): boolean {
  return evaluateClearanceSummary(clearances).isFullyCleared;
}

export function validateClearanceDecision(input: {
  status: GraduationClearanceStatus;
  remarks?: string | null;
}): { valid: boolean; error?: string } {
  const validStatuses: GraduationClearanceStatus[] = [
    'PENDING',
    'CLEARED',
    'NOT_CLEARED',
    'WAIVED',
  ];
  if (!validStatuses.includes(input.status)) {
    return { valid: false, error: 'Invalid clearance status.' };
  }
  if (input.status === 'WAIVED' && (!input.remarks || input.remarks.trim().length < 6)) {
    return {
      valid: false,
      error: 'A waiver requires a written justification of at least 6 characters from an authorised officer.',
    };
  }
  if (input.status === 'NOT_CLEARED' && (!input.remarks || input.remarks.trim().length < 4)) {
    return {
      valid: false,
      error: 'Please explain the pending obligation when marking a clearance as not cleared.',
    };
  }
  return { valid: true };
}
