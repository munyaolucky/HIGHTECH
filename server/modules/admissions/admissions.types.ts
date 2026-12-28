export type AdmissionApplicationLifecycleStatus =
  | 'SUBMITTED'
  | 'UNDER_REVIEW'
  | 'DOCUMENTS_REQUIRED'
  | 'APPROVED'
  | 'OFFER_SENT'
  | 'OFFER_ACCEPTED'
  | 'REGISTERED'
  | 'REJECTED'
  | 'DEFERRED'
  | 'WAITLISTED';

/**
 * Explicit registration lifecycle states.
 * Allocating a registration number MUST move the record to ALLOCATED,
 * never directly to ENROLLED.
 */
export type RegistrationLifecycleStatus =
  | 'ALLOCATED'
  | 'PORTAL_PENDING'
  | 'PORTAL_ACTIVE'
  | 'ENROLLED'
  | 'CANCELLED';

export interface AdmissionApplication {
  id: string;
  applicationNumber: string;
  applicantName: string;
  email: string;
  phone: string;
  nationalIdOrIndex: string;
  programmeId?: string;
  programmeName: string;
  campusId?: string;
  campusName: string;
  intakeId?: string;
  intakeName: string;
  status: AdmissionApplicationLifecycleStatus;
  createdBy: string;
  submittedAt: string;
  updatedAt: string;
}

export interface RegistrationLifecycleRecord {
  id: string;
  applicationId: string;
  applicationNumber: string;
  studentName: string;
  studentEmail: string;
  studentUserId: string | null;
  campusId: string;
  campusCode: string;
  campusName: string;
  programmeId: string;
  programmeName: string;
  intakeId: string;
  intakeName: string;
  registrationYear: number;
  sequenceNumber: number;
  registrationNumber: string;
  status: RegistrationLifecycleStatus;
  allocatedBy: string;
  allocatedByName: string;
  allocatedAt: string;
  portalInvitedAt: string | null;
  portalActivatedAt: string | null;
  profileSubmittedAt: string | null;
  admissionsVerifiedAt: string | null;
  admissionsVerifiedBy: string | null;
  admissionsVerifiedByName: string | null;
  enrolledAt: string | null;
  enrolledBy: string | null;
  enrolledByName: string | null;
  returnReason: string | null;
  cancellationReason: string | null;
  updatedAt: string;
}

export interface RegistrationLifecycleAuditEntry {
  id: string;
  registrationId: string;
  action: string;
  fromStatus: RegistrationLifecycleStatus | null;
  toStatus: RegistrationLifecycleStatus | null;
  actorUserId: string;
  actorName: string;
  actorRole: string;
  reason: string | null;
  createdAt: string;
}

export interface ParsedRegistrationNumber {
  institutionCode: string;
  campusCode: string | null;
  programmeCode: string | null;
  year: number;
  sequence: number;
  raw: string;
}

export interface AllocateRegistrationInput {
  applicationId: string;
  applicationNumber?: string;
  studentName: string;
  studentEmail: string;
  studentUserId?: string | null;
  campusId: string;
  campusCode: string;
  campusName?: string;
  programmeId: string;
  programmeName?: string;
  intakeId: string;
  intakeName?: string;
  registrationYear?: number;
  /** Optional pre-existing registration number (e.g. from existing HIC/{YEAR}/{CODE}/{SEQ} allocation). */
  existingRegistrationNumber?: string | null;
  actorUserId: string;
  actorName: string;
  actorRole: string;
}
