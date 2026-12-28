export type InstalmentStatus =
  | 'UPCOMING'
  | 'DUE'
  | 'PARTIALLY_PAID'
  | 'PAID'
  | 'OVERDUE'
  | 'WAIVED';

export interface StudentInstalment {
  id: string;
  planId: string;
  instalmentNumber: number;
  description: string;
  dueDate: string;
  amountDue: number;
  amountPaid: number;
  outstandingAmount: number;
  status: InstalmentStatus;
}

export interface StudentInstalmentPlan {
  id: string;
  academicPeriod: string;
  totalAmount: number;
  totalPaid: number;
  remainingAmount: number;
  approvalStatus: 'PENDING' | 'APPROVED' | 'REJECTED';
  instalments: StudentInstalment[];
}

export interface StudentInstalmentRepository {
  getStudentPlans(authenticatedUserId: string): Promise<StudentInstalmentPlan[]>;
}
