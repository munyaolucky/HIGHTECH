export type Phase5RegistrationStatus =
  | 'DRAFT'
  | 'SUBMITTED'
  | 'UNDER_REVIEW'
  | 'CHANGES_REQUESTED'
  | 'APPROVED'
  | 'INVITED'
  | 'ACTIVATED'
  | 'REJECTED'
  | 'SUSPENDED'
  | 'ARCHIVED';

export type Phase5RegistrationCategory =
  | 'STUDENT'
  | 'STAFF'
  | 'PARENT'
  | 'ALUMNI'
  | 'CONTRACTOR'
  | 'PARTNER'
  | 'GUEST';

export interface RegistrarQueueItem {
  id: string;
  category: Phase5RegistrationCategory;
  applicantName: string;
  email: string;
  phone: string;
  applicationNumber: string;
  registrationNumber: string | null;
  programmeName: string | null;
  campusName: string;
  intakeName: string | null;
  status: Phase5RegistrationStatus;
  submittedAt: string | null;
  updatedAt: string;
  documentsTotal: number;
  documentsVerified: number;
  duplicateFlag: boolean;
  createdById: string;
  createdByName: string;
  reviewerComment: string | null;
}

export interface RegistrationDocumentItem {
  docType: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  verified: boolean;
}

export interface RegistrationReviewHistoryEvent {
  id: string;
  actorId: string;
  actorName: string;
  actorRole: string;
  decision: string;
  comment: string | null;
  createdAt: string;
}

export interface RegistrationDetailRecord {
  id: string;
  registrationNumber: string | null;
  category: Phase5RegistrationCategory;
  subType: string;
  status: Phase5RegistrationStatus;
  fullName: string;
  email: string;
  phone: string;
  gender: string;
  dateOfBirth: string;
  nationality: string;
  identificationType: string;
  identificationNumberMasked: string;
  campusId: string;
  campusName: string;
  departmentName: string | null;
  proposedRole: string;
  odpcConsentAccepted: boolean;
  duplicateFlag: boolean;
  duplicateNotes: string | null;
  reviewerComment: string | null;
  createdById: string;
  createdByName: string;
  createdByRole: string;
  submittedAt: string | null;
  reviewedByName: string | null;
  reviewedAt: string | null;
  approvedByName: string | null;
  approvedAt: string | null;
  documents: RegistrationDocumentItem[];
  reviewerHistory: RegistrationReviewHistoryEvent[];
  studentDetails?: {
    programme: string;
    intake: string;
    studyMode: string;
    previousInstitution: string;
    previousQualification: string;
    previousGrade: string;
    guardianName: string;
    guardianPhone: string;
    guardianRelationship: string;
    feeCategory: string;
    sponsorshipReference: string;
  };
  staffDetails?: {
    employeeType: string;
    jobTitle: string;
    contractType: string;
    startDate: string;
    highestQualification: string;
    specialization: string;
    supervisorName: string;
  };
}

export const PHASE5_STATUS_STYLES: Record<
  Phase5RegistrationStatus,
  { label: string; className: string }
> = {
  DRAFT: {
    label: 'Draft',
    className:
      'border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
  },
  SUBMITTED: {
    label: 'Submitted',
    className:
      'border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-800 dark:bg-blue-950/50 dark:text-blue-300',
  },
  UNDER_REVIEW: {
    label: 'Under Review',
    className:
      'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300',
  },
  CHANGES_REQUESTED: {
    label: 'Returned',
    className:
      'border-orange-200 bg-orange-50 text-orange-800 dark:border-orange-800 dark:bg-orange-950/50 dark:text-orange-300',
  },
  APPROVED: {
    label: 'Approved',
    className:
      'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300',
  },
  INVITED: {
    label: 'Invited',
    className:
      'border-teal-200 bg-teal-50 text-teal-800 dark:border-teal-800 dark:bg-teal-950/50 dark:text-teal-300',
  },
  ACTIVATED: {
    label: 'Activated',
    className:
      'border-emerald-300 bg-emerald-100 text-emerald-900 dark:border-emerald-700 dark:bg-emerald-950 dark:text-emerald-200',
  },
  REJECTED: {
    label: 'Rejected',
    className:
      'border-red-200 bg-red-50 text-red-700 dark:border-red-800 dark:bg-red-950/50 dark:text-red-300',
  },
  SUSPENDED: {
    label: 'Suspended',
    className:
      'border-red-300 bg-red-100 text-red-800 dark:border-red-800 dark:bg-red-950 dark:text-red-200',
  },
  ARCHIVED: {
    label: 'Archived',
    className:
      'border-slate-300 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400',
  },
};
