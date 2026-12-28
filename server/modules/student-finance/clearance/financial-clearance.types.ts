export type ClearanceType =
  | 'EXAMINATION'
  | 'SEMESTER_REGISTRATION'
  | 'GRADUATION'
  | 'TRANSCRIPT'
  | 'CERTIFICATE';

export type ClearanceStatus =
  | 'CLEARED'
  | 'NOT_CLEARED'
  | 'UNDER_REVIEW'
  | 'WAIVER_APPROVED';

export interface StudentClearanceRecord {
  id: string;
  clearanceType: ClearanceType;
  academicPeriod: string;
  status: ClearanceStatus;
  outstandingAmount: number;
  reason?: string;
  reviewedAt?: string;
}

export interface FinancialClearanceRepository {
  getStudentClearances(authenticatedUserId: string): Promise<StudentClearanceRecord[]>;
}
