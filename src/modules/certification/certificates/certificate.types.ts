export type CertificateStatus =
  | 'DRAFT'
  | 'PENDING_APPROVAL'
  | 'APPROVED'
  | 'GENERATED'
  | 'ISSUED'
  | 'REVOKED'
  | 'SUPERSEDED'
  | 'REPLACED';

export type CertificateType =
  | 'ACADEMIC_CERTIFICATE'
  | 'DIPLOMA'
  | 'HIGHER_DIPLOMA'
  | 'PROFESSIONAL_CERTIFICATE'
  | 'TECHNICAL_CERTIFICATE'
  | 'SHORT_COURSE_CERTIFICATE'
  | 'ACHIEVEMENT_AWARD'
  | 'PARTICIPATION_CERTIFICATE';

export const VALID_CERTIFICATE_TYPES: readonly CertificateType[] = [
  'ACADEMIC_CERTIFICATE',
  'DIPLOMA',
  'HIGHER_DIPLOMA',
  'PROFESSIONAL_CERTIFICATE',
  'TECHNICAL_CERTIFICATE',
  'SHORT_COURSE_CERTIFICATE',
  'ACHIEVEMENT_AWARD',
  'PARTICIPATION_CERTIFICATE',
];

export const CERTIFICATE_TYPE_LABELS: Record<CertificateType, string> = {
  ACADEMIC_CERTIFICATE: 'Academic Certificate',
  DIPLOMA: 'Diploma',
  HIGHER_DIPLOMA: 'Higher Diploma',
  PROFESSIONAL_CERTIFICATE: 'Professional Certificate',
  TECHNICAL_CERTIFICATE: 'Technical Certificate',
  SHORT_COURSE_CERTIFICATE: 'Short Course Certificate',
  ACHIEVEMENT_AWARD: 'Achievement Award',
  PARTICIPATION_CERTIFICATE: 'Certificate of Participation',
};

export interface CertificateRecord {
  id: string;
  certificateNumber: string;
  studentId: string;
  qualificationId: string;
  awardingBodyId?: string | null;
  graduationEventId?: string | null;
  replacedFromId?: string | null;
  templateId: string;
  certificateType: CertificateType;
  status: CertificateStatus;
  studentName: string;
  qualificationName: string;
  awardingBodyName?: string | null;
  awardClassification?: string | null;
  programmeCode: string;
  issueDate?: string | null;
  completionDate?: string | null;
  documentStorageKey?: string | null;
  documentHash?: string | null;
  approvedBy?: string | null;
  approvedAt?: string | null;
  issuedBy?: string | null;
  issuedAt?: string | null;
  revokedBy?: string | null;
  revokedAt?: string | null;
  revocationReason?: string | null;
  correctionNote?: string | null;
  createdBy?: string | null;
  createdAt: string;
  updatedAt: string;
  hasVerificationToken?: boolean;
  /** Returned strictly once upon certificate issuance to the issuing officer so the QR/link can be shared; never re-read from DB. */
  verificationUrl?: string;
}

export interface CertificateAuditLog {
  id: string;
  certificateId: string;
  action: string;
  previousStatus?: string | null;
  newStatus?: string | null;
  actorUid?: string | null;
  reason?: string | null;
  documentHash?: string | null;
  metadata?: Record<string, unknown>;
  createdAt: string;
}

export type PublicCertificateVerificationStatus =
  | 'VALID'
  | 'REVOKED'
  | 'SUPERSEDED'
  | 'NOT_FOUND';

/**
 * Privacy-preserving public verification response.
 * Intentionally omits student national ID, email, phone, DOB, marks, and PDF download links.
 */
export interface PublicCertificateVerificationResult {
  valid: boolean;
  status: PublicCertificateVerificationStatus;
  certificateNumber?: string;
  certificateType?: CertificateType;
  qualificationName?: string;
  awardingBodyName?: string | null;
  awardClassification?: string | null;
  institutionName?: string;
  issuedDate?: string | null;
  revokedDate?: string | null;
  holderInitials?: string;
  message: string;
}
