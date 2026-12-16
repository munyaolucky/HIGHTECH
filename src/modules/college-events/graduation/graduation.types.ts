export type GraduationStatus =
  | 'DRAFT'
  | 'PUBLISHED'
  | 'REGISTRATION_OPEN'
  | 'REGISTRATION_CLOSED'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'CANCELLED';

export type GraduateEligibilityStatus =
  | 'PENDING_REVIEW'
  | 'ELIGIBLE'
  | 'NOT_ELIGIBLE'
  | 'CONDITIONALLY_ELIGIBLE'
  | 'APPROVED';

export type GraduationRegistrationStatus =
  | 'NOT_REGISTERED'
  | 'SUBMITTED'
  | 'UNDER_REVIEW'
  | 'APPROVED'
  | 'REJECTED'
  | 'WITHDRAWN';

export type GraduationClearanceStatus =
  | 'PENDING'
  | 'CLEARED'
  | 'NOT_CLEARED'
  | 'WAIVED';

export type GraduationClearanceDepartment =
  | 'ACADEMIC'
  | 'FINANCE'
  | 'LIBRARY'
  | 'ADMINISTRATION';

export const REQUIRED_CLEARANCE_DEPARTMENTS: readonly GraduationClearanceDepartment[] = [
  'ACADEMIC',
  'FINANCE',
  'LIBRARY',
  'ADMINISTRATION',
];

export type GownSize = 'XS' | 'S' | 'M' | 'L' | 'XL' | 'XXL';

export const VALID_GOWN_SIZES: readonly GownSize[] = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];

export interface GraduationProgrammeItem {
  id: string;
  graduationEventId: string;
  sortOrder: number;
  timeLabel: string;
  title: string;
  speakerOrLead?: string | null;
  itemType: 'CEREMONY' | 'AWARD' | 'ANNOUNCEMENT' | string;
  notes?: string | null;
  createdAt?: string;
}

export interface GraduationEvent {
  id: string;
  title: string;
  academicYear: string;
  description?: string | null;
  ceremonyDate: string;
  registrationOpeningDate?: string | null;
  registrationClosingDate?: string | null;
  venue: string;
  status: GraduationStatus;
  registrationEnabled: boolean;
  maximumGuests: number;
  graduateListPublished: boolean;
  publishedAt?: string | null;
  createdBy?: string | null;
  createdAt: string;
  updatedAt: string;
  programmeItems?: GraduationProgrammeItem[];
}

export interface GraduateEligibility {
  id: string;
  graduationEventId: string;
  studentId: string;
  studentName?: string | null;
  programmeId: string;
  programmeName?: string | null;
  status: GraduateEligibilityStatus;
  completedUnits: number;
  requiredUnits: number;
  outstandingUnits: number;
  outstandingAssessments: number;
  outstandingExaminations: number;
  finalResultsApproved: boolean;
  programmeCompletionConfirmed: boolean;
  awardClassification?: string | null;
  reasons: string[];
  reviewNotes?: string | null;
  approvedBy?: string | null;
  approvedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface GraduationClearance {
  id: string;
  registrationId: string;
  department: GraduationClearanceDepartment;
  status: GraduationClearanceStatus;
  reviewedBy?: string | null;
  reviewedAt?: string | null;
  remarks?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface GraduationRegistration {
  id: string;
  graduationEventId: string;
  studentId: string;
  studentName?: string | null;
  status: GraduationRegistrationStatus;
  attendanceConfirmed: boolean;
  guestCount: number;
  gownSize?: string | null;
  seatNumber?: string | null;
  submittedAt: string;
  reviewedBy?: string | null;
  reviewedAt?: string | null;
  remarks?: string | null;
  clearances?: GraduationClearance[];
  createdAt?: string;
  updatedAt?: string;
}

export interface GraduationDashboardSummary {
  event: GraduationEvent | null;
  eligibleStudentsCount: number;
  approvedEligibilityCount: number;
  registeredStudentsCount: number;
  approvedRegistrationsCount: number;
  fullyClearedCount: number;
  pendingClearanceCount: number;
  notClearedCount: number;
  departmentProgress: Array<{
    department: GraduationClearanceDepartment;
    cleared: number;
    waived: number;
    pending: number;
    notCleared: number;
    total: number;
    percentage: number;
  }>;
  registrationsByStatus: Record<string, number>;
  eligibilityByStatus: Record<string, number>;
}
