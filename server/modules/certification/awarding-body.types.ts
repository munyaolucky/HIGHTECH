export type AwardingBodyStatus = "ACTIVE" | "INACTIVE" | "SUSPENDED" | "UNDER_REVIEW";
export type AwardingBodyIntegrationType = "MANUAL" | "CSV_IMPORT" | "API" | "SFTP" | "PORTAL";
export type QualificationStatus = "DRAFT" | "ACTIVE" | "SUSPENDED" | "ARCHIVED";
export type QualificationLevel = "FOUNDATION" | "CERTIFICATE" | "DIPLOMA" | "HIGHER_DIPLOMA" | "PROFESSIONAL" | "UNDERGRADUATE" | "POSTGRADUATE" | "OTHER";
export type CertificationRequirementType = "COMPULSORY_UNIT" | "ELECTIVE_UNIT" | "MINIMUM_CREDITS" | "MINIMUM_GRADE" | "ATTENDANCE" | "PRACTICAL_ASSESSMENT" | "WORK_EXPERIENCE" | "PORTFOLIO" | "EXTERNAL_RESULT" | "FEE_CLEARANCE" | "DOCUMENT";
export type CertificationApplicationStatus = "DRAFT" | "SUBMITTED" | "UNDER_REVIEW" | "RETURNED" | "APPROVED" | "REJECTED" | "WITHDRAWN";
export type CertificateStatus = "PENDING_APPROVAL" | "APPROVED" | "ISSUED" | "REISSUED" | "SUSPENDED" | "REVOKED";
export type ExternalRegistrationStatus = "NOT_SUBMITTED" | "PREPARED" | "SUBMITTED" | "ACKNOWLEDGED" | "REGISTERED" | "REJECTED" | "COMPLETED";

export interface AwardingBody { id: string; code: string; name: string; description?: string; countryCode: string; website?: string; contactEmail?: string; contactPhone?: string; integrationType: AwardingBodyIntegrationType; status: AwardingBodyStatus; createdAt: Date; updatedAt: Date; }
export interface Qualification { id: string; awardingBodyId: string; code: string; title: string; description?: string; level: QualificationLevel; version: string; durationMonths?: number; minimumCredits?: number; status: QualificationStatus; effectiveFrom?: Date; effectiveTo?: Date; }
export interface CertificationRequirement { id: string; qualificationId: string; type: CertificationRequirementType; name: string; description?: string; required: boolean; configuration: Record<string, unknown>; }
export interface CertificationApplication { id: string; studentQualificationEnrolmentId: string; applicationNumber: string; status: CertificationApplicationStatus; eligibilitySnapshot?: Record<string, unknown>; submittedAt?: Date; reviewedAt?: Date; reviewedBy?: string; reviewNotes?: string; createdAt: Date; updatedAt: Date; }
export interface Certificate { id: string; applicationId: string; certificateNumber: string; studentId: string; qualificationId: string; status: CertificateStatus; issueDate?: Date; approvedBy?: string; approvedAt?: Date; issuedBy?: string; issuedAt?: Date; originalCertificateId?: string; revocationReason?: string; revokedBy?: string; revokedAt?: Date; createdAt: Date; }
export interface ExternalCandidateRegistration { id: string; studentQualificationEnrolmentId: string; awardingBodyId: string; externalCandidateNumber?: string; examinationSession?: string; registrationStatus: ExternalRegistrationStatus; submittedAt?: Date; acknowledgedAt?: Date; externalReference?: string; evidence?: Record<string, unknown>; createdAt: Date; }
export interface ExternalCandidateResult { id: string; externalRegistrationId: string; unitCode?: string; resultCode: string; marks?: number; resultDate?: Date; sourceReference?: string; sourceFileHash?: string; verified: boolean; verifiedBy?: string; verifiedAt?: Date; importedAt: Date; }
export interface CertificateDocument { id: string; certificateId: string; storageKey: string; fileName: string; mimeType: string; sha256Hash: string; documentVersion: number; createdAt: Date; createdBy: string; }
export interface CertificateVerificationToken { id: string; certificateId: string; tokenHash: string; createdAt: Date; revokedAt?: Date; }
export interface CertificateAuditLog { id: string; certificateId: string; actorId: string; action: string; reason?: string; occurredAt: Date; }
