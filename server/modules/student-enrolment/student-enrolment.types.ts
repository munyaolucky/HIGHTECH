export type EnrolmentReadinessBlockerCode =
  | 'REGISTRATION_CANCELLED'
  | 'PORTAL_NOT_ACTIVATED'
  | 'PROFILE_NOT_SUBMITTED'
  | 'MISSING_PROGRAMME_OR_INTAKE'
  | 'REQUIRED_DOCUMENT_MISSING'
  | 'REQUIRED_DOCUMENT_NOT_VERIFIED'
  | 'ADMISSIONS_NOT_VERIFIED';

export interface EnrolmentReadinessBlocker {
  code: EnrolmentReadinessBlockerCode;
  message: string;
}

export interface EnrolmentDocumentSnapshot {
  documentType: string;
  required: boolean;
  status: string;
}

export interface EnrolmentReadinessInput {
  registrationStatus: string;
  profileSubmitted: boolean;
  admissionsVerified: boolean;
  hasProgramme: boolean;
  hasIntake: boolean;
  documents: EnrolmentDocumentSnapshot[];
}

export interface EnrolmentReadinessResult {
  readyForAdmissionsVerification: boolean;
  readyForRegistrarApproval: boolean;
  requiredDocumentsTotal: number;
  requiredDocumentsVerified: number;
  blockers: EnrolmentReadinessBlocker[];
}

export type RegistrarEnrolmentDecision = 'APPROVE' | 'RETURN' | 'CANCEL';
