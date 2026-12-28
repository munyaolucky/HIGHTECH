export type StudentOnboardingSubmissionStatus =
  | 'DRAFT'
  | 'SUBMITTED'
  | 'CORRECTION_REQUESTED'
  | 'VERIFIED'
  | 'ENROLLED'
  | 'CANCELLED';

export interface StudentOnboardingProfile {
  firstName: string;
  middleName?: string;
  lastName: string;
  /** Immutable account email — never overwritten by student profile edits. */
  email: string;
  /** Immutable allocated registration number. */
  registrationNumber: string | null;
  phoneNumber: string;
  dateOfBirth: string;
  gender: 'MALE' | 'FEMALE' | 'OTHER' | 'PREFER_NOT_TO_SAY' | '';
  nationality: string;
  nationalIdOrPassport: string;
  county: string;
  town: string;
  postalAddress: string;
  residentialAddress: string;
  emergencyContactName: string;
  emergencyContactRelationship: string;
  emergencyContactPhone: string;
  submissionStatus: StudentOnboardingSubmissionStatus;
  correctionReason: string | null;
  submittedAt: string | null;
  verifiedAt: string | null;
  updatedAt: string;
}

export interface StudentProfileCompletionResult {
  percentage: number;
  completedFields: number;
  totalFields: number;
  missingFields: string[];
  isReadyToSubmit: boolean;
}
