# HI-TECH College — Task Centre and Academic Referral Implementation

This is a source-code bundle extracted from the implementation archive. It contains the complete contents of the changed files listed below. It is not a claim that the code has been applied to your live repository or deployed.

## `server/data/store.ts`

```typescript
import fs from 'node:fs';
import path from 'node:path';
import type { QrCodeRecord, QrScanLogRecord } from '../modules/qr/qr.types.ts';
import { createQrModuleSeed } from '../modules/qr/qr.seed.ts';
import {
  ROLE_TO_STAFF_PERMISSIONS,
  type StaffPermission,
  type StaffRoleCode,
} from '../modules/staff/staff.permissions.ts';
import {
  ROLE_DOCUMENT_PERMISSIONS,
  type DocumentPermission,
} from '../modules/documents/documents.permissions.ts';
import {
  INITIAL_DOCUMENT_CATEGORIES,
  type DmsModuleKey,
  type DocumentCategoryConfig,
} from '../modules/documents/documents.catalog.ts';
import {
  REGISTRATION_NUMBER_PREFIX,
  type RegistrationCategory,
  type RegistrationStatus,
} from '../modules/registration/registration.permissions.ts';
import type {
  AdmissionApplicationRecord,
  DepartmentStaffAssignmentRecord,
  WebsiteAuditLogRecord,
  WebsiteDepartmentRecord,
  WebsiteStaffProfileRecord,
} from '../modules/website/website.types.ts';
import {
  SEED_ADMISSION_APPLICATIONS,
  SEED_DEPARTMENT_ASSIGNMENTS,
  SEED_WEBSITE_AUDIT_LOGS,
  SEED_WEBSITE_DEPARTMENTS,
  SEED_WEBSITE_STAFF,
} from '../modules/website/website.seed.ts';
import type {
  AbsenceEvidenceRecord,
  AbsenceExplanationRecord,
  AbsenceEscalationRecord,
  AbsenceReviewRecord,
  AcademicInterventionRecord,
  AttendanceAlertRecord,
  AttendanceCorrectionRequest,
  AttendancePolicyConfig,
  AttendanceSessionRecord,
  CatchUpLessonRecord,
  LessonDeliveryRecordItem,
  LessonObservationRecord,
  SchemeOfWorkRecord,
  StudentAbsenceCaseRecord,
  TeachingAuditLogRecord,
  TeachingDocumentApproval,
  TeachingDocumentItem,
  TeachingDocumentVersion,
  TimetableSessionSlot,
} from '../modules/teaching/teaching.types.ts';
import { createTeachingModuleSeed } from '../modules/teaching/teaching.seed.ts';
import type {
  CollegeEventRecord,
  EventAuditLogRecord,
  EventCertificateRecord,
  EventFeedbackRecord,
  EventInvitationRecord,
  EventMediaRecord,
  EventNotificationRecord,
  EventPaymentRecord,
  EventRegistrationRecord,
  EventScheduleItemRecord,
  EventSettingsRecord,
  EventSpeakerRecord,
  EventVenueRecord,
} from '../modules/events/events.types.ts';
import { createEventsModuleSeed } from '../modules/events/events.seed.ts';
import type {
  SecureExamAuditLogRecord,
  SecureExamDefinitionRecord,
  SecureExamIncidentRecord,
  SecureExamMessageRecord,
  SecureExamSecurityEventRecord,
  SecureExamSessionRecord,
} from '../modules/exams/secure/secureExam.types.ts';
import { createSecureExamSeed } from '../modules/exams/secure/secureExam.seed.ts';
import type {
  FinanceAuditLogRecord,
  FinanceClearanceRecord,
  FinanceFeeStructureRecord,
  FinanceLedgerChargeRecord,
  FinancePaymentPlanRecord,
  FinancePaymentRecord,
  FinanceReceiptRecord,
  FinanceRefundRequestRecord,
  FinanceStudentAccountRecord,
  MpesaTransactionRecord,
} from '../modules/finance/finance.types.ts';
import { createFinanceModuleSeed } from '../modules/finance/finance.seed.ts';
import type { CertificationModuleState } from '../modules/certification/certification.types.ts';
import { createCertificationSeed } from '../modules/certification/certification.seed.ts';

export type StaffTaskStatus = 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'URGENT' | 'SUBMITTED' | 'UNDER_REVIEW' | 'REJECTED' | 'CANCELLED';

export interface StaffAccountRecord {
  id: string;
  employeeNumber: string;
  fullName: string;
  email: string;
  phone: string;
  officeLocation: string;
  bio: string;
  role: StaffRoleCode;
  roleTitle: string;
  departmentId: string;
  department: string;
  campusId: string;
  campus: string;
  allowedCampuses: string[];
  permissions: StaffPermission[];
  documentPermissions: DocumentPermission[];
  restrictedFrom: string[];
  assignedUnits?: string[];
  status: 'ACTIVE' | 'INVITED' | 'SUSPENDED';
  updatedAt: string;
}

export interface CampusRecord {
  id: string;
  code: string;
  name: string;
  address: string;
  phone: string;
  active: boolean;
  createdAt: string;
}

export interface DepartmentRecord {
  id: string;
  code: string;
  name: string;
  campusId: string;
  headStaffId?: string;
  active: boolean;
  createdAt: string;
}

export interface ProgrammeRecord {
  id: string;
  code: string;
  name: string;
  departmentId: string;
  level: string;
  active: boolean;
}

export interface IntakeRecord {
  id: string;
  code: string;
  name: string;
  startDate: string;
  active: boolean;
}

export interface StudentAccountRecord {
  id: string;
  admissionNumber: string;
  fullName: string;
  email: string;
  programme: string;
  campusId: string;
  campusName: string;
  status: 'ACTIVE' | 'PROVISIONAL' | 'SUSPENDED';
  createdAt: string;
  createdById: string;
}

export interface StaffInvitationRecord {
  id: string;
  email: string;
  fullName: string;
  role: StaffRoleCode;
  departmentId: string;
  departmentName: string;
  campusId: string;
  campusName: string;
  status: 'PENDING' | 'ACCEPTED' | 'REVOKED';
  invitedById: string;
  invitedByName: string;
  createdAt: string;
}

export interface ApprovalWorkflowRecord {
  id: string;
  reference: string;
  title: string;
  category: 'ACADEMIC_POLICY' | 'ROLE_CHANGE' | 'CAMPUS_CONFIG' | 'DOCUMENT_GOVERNANCE';
  requestedById: string;
  requestedByName: string;
  campusName: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  decisionComment?: string;
  decidedById?: string;
  decidedByName?: string;
  createdAt: string;
  decidedAt?: string;
}

export interface ServerStaffTask {
  id: string;
  staffId: string;
  role: StaffRoleCode | 'STUDENT' | 'PARENT';
  title: string;
  description: string;
  dueAt?: string;
  status: StaffTaskStatus;
  createdAt: string;
  updatedAt: string;
  createdById?: string;
  createdByName?: string;
  createdByRole?: string;
  assignedToId?: string | null;
  assignedToName?: string | null;
  assignedToRole?: string | null;
  assignedToRegistrationNumber?: string | null;
  departmentId?: string | null;
  campusId?: string | null;
  priority?: 'LOW' | 'NORMAL' | 'HIGH' | 'CRITICAL';
  visibility?: 'PRIVATE' | 'ASSIGNEE' | 'DEPARTMENT' | 'CAMPUS';
  sourceReferralId?: string | null;
  sourceModule?: string | null;
  sourceRecordId?: string | null;
  parentTaskId?: string | null;
  recurrence?: 'NONE' | 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'TERMLY';
  watcherIds?: string[];
  escalatedAt?: string | null;
  startedAt?: string | null;
  completedAt?: string | null;
  submittedAt?: string | null;
  reviewedAt?: string | null;
  reviewComment?: string | null;
  completionEvidence?: string[];
  comments?: Array<{ id: string; authorId: string; authorName: string; body: string; createdAt: string }>;
  history?: Array<{ id: string; actorId: string; actorName: string; action: string; fromStatus?: string; toStatus?: string; note?: string; createdAt: string }>;
}

export interface StaffAuditLogRecord {
  id: string;
  actorId: string;
  actorName: string;
  actorRole: StaffRoleCode | 'UNCONFIGURED';
  action: string;
  description: string;
  departmentId?: string;
  campusId?: string;
  isConfidential: boolean;
  confidentialScope?: 'WELFARE_COUNSELLING' | 'HR_PRIVATE' | 'FINANCE_PRIVATE';
  createdAt: string;
}

export type DocumentCategory =
  | 'ADMISSION_LETTER'
  | 'TRANSCRIPT_CERTIFICATE'
  | 'FEE_STATEMENT'
  | 'EXAM_SCHEDULE'
  | 'EMPLOYMENT_CONTRACT'
  | 'INSTITUTIONAL_POLICY'
  | 'OFFICIAL_MEMO'
  | 'STUDENT_WELFARE_CONFIDENTIAL'
  | 'STUDENT_REGISTRATION_RECORD'
  | 'ABSENCE_EXPLANATION'
  | 'ASSIGNMENT_SUBMISSION'
  | 'PRACTICAL_PROJECT_FILE'
  | 'INDUSTRIAL_ATTACHMENT_DOC'
  | 'SCHOLARSHIP_BURSARY_DOC'
  | 'LESSON_PLAN'
  | 'SCHEME_OF_WORK'
  | 'RECORD_OF_WORK'
  | 'LEARNING_MATERIAL'
  | 'ATTENDANCE_REGISTER_DOC'
  | 'ACADEMIC_CLASS_RESOURCE'
  | 'DEPARTMENT_REPORT'
  | 'MEETING_MINUTES'
  | 'INSTITUTIONAL_REPORT'
  | 'LIBRARY_DIGITAL_RESOURCE'
  | 'EVENT_MEDIA_PROGRAMME'
  | 'WEBSITE_MEDIA_ASSET';

export type DocumentConfidentiality = 'PUBLIC' | 'INTERNAL' | 'CONFIDENTIAL' | 'RESTRICTED';

export type DocumentWorkflowStatus =
  | 'DRAFT'
  | 'UPLOADED'
  | 'SUBMITTED'
  | 'PENDING_REVIEW'
  | 'UNDER_REVIEW'
  | 'UNDER_VERIFICATION'
  | 'CHANGES_REQUESTED'
  | 'REQUIRES_CORRECTION'
  | 'APPROVED'
  | 'SIGNED'
  | 'ISSUED'
  | 'ARCHIVED'
  | 'EXPIRED'
  | 'REJECTED'
  | 'REVOKED';

export interface DocumentDesignConfig {
  fontFamily: 'serif' | 'sans' | 'mono';
  fontSizePt: number;
  accentColor: 'navy' | 'academic-blue' | 'gold' | 'crimson';
  alignment: 'left' | 'justify';
  showWatermark: boolean;
  watermarkText: string;
  showHeader: boolean;
  showFooter: boolean;
  showSignatureBlock: boolean;
  showQrBlock: boolean;
}

export interface DocumentRecord {
  id: string;
  documentNumber?: string | null;
  referenceNumber: string | null;
  title: string;
  category: DocumentCategory;
  moduleKey?: DmsModuleKey;
  originalFileName?: string | null;
  storagePath?: string | null;
  mimeType?: string | null;
  fileSizeBytes?: number;
  checksumSha256?: string | null;
  scanStatus?: 'VERIFIED_CLEAN' | 'QUARANTINED';
  description?: string;
  confidentiality: DocumentConfidentiality;
  status: DocumentWorkflowStatus;
  ownerId: string;
  ownerName: string;
  createdById: string;
  createdByName: string;
  uploadedByRole?: string;
  relatedEntityType?: string | null;
  relatedEntityId?: string | null;
  relatedStudentOrStaffId?: string | null;
  departmentId: string | null;
  departmentName: string | null;
  campusId: string | null;
  campusName: string | null;
  courseOrClass?: string | null;
  academicYear?: string;
  termLabel?: string;
  recipientLabel: string;
  recipientEmail?: string;
  subjectLine: string;
  bodyContent: string;
  metadataFields: Record<string, string>;
  design: DocumentDesignConfig;
  templateId: string | null;
  currentVersion: number;
  verificationHash: string | null;
  uploadedAt?: string;
  approvalOfficerId?: string | null;
  approvalOfficerName?: string | null;
  approvalDate?: string | null;
  retentionDate?: string | null;
  issuedAt: string | null;
  issuedById: string | null;
  issuedByName: string | null;
  revokedReason: string | null;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DocumentVersionRecord {
  id: string;
  documentId: string;
  versionNumber: number;
  title: string;
  fileName?: string | null;
  storagePath?: string | null;
  mimeType?: string | null;
  fileSizeBytes?: number;
  checksumSha256?: string | null;
  subjectLine: string;
  bodyContent: string;
  metadataFields: Record<string, string>;
  editedById: string;
  editedByName: string;
  changeNote: string;
  createdAt: string;
}

export interface DocumentAttachmentRecord {
  id: string;
  documentId: string;
  versionNumber: number;
  fileName: string;
  storagePath: string;
  mimeType: string;
  fileSizeBytes: number;
  checksumSha256: string;
  scanStatus: 'VERIFIED_CLEAN' | 'QUARANTINED';
  uploadedById: string;
  uploadedByName: string;
  createdAt: string;
}

export interface DocumentPermissionRuleRecord {
  id: string;
  documentId: string;
  roleCode: string | null;
  userId: string | null;
  departmentId: string | null;
  scopeLevel: 'PERSONAL' | 'DEPARTMENT' | 'CAMPUS' | 'INSTITUTIONAL';
  canView: boolean;
  canDownload: boolean;
  canApprove: boolean;
  canEdit: boolean;
  grantedById: string;
  createdAt: string;
}

export interface DocumentApprovalRecord {
  id: string;
  documentId: string;
  stepOrder: number;
  reviewerId: string;
  reviewerName: string;
  reviewerRole: StaffRoleCode;
  status: 'PENDING' | 'APPROVED' | 'CHANGES_REQUESTED' | 'REJECTED';
  comment: string | null;
  decidedAt: string | null;
  createdAt: string;
}

export interface DocumentCommentRecord {
  id: string;
  documentId: string;
  authorId: string;
  authorName: string;
  authorRole: string;
  body: string;
  isInternal: boolean;
  createdAt: string;
}

export interface DocumentRecipientRecord {
  id: string;
  documentId: string;
  userId: string;
  userName: string;
  userRole: string;
  canView: boolean;
  canDownload: boolean;
  canPrint: boolean;
  grantedById: string;
  grantedByName: string;
  expiresAt: string | null;
  createdAt: string;
}

export interface DocumentSignatureRecord {
  id: string;
  documentId: string;
  signerId: string;
  signerName: string;
  signerTitle: string;
  signatureTitle: string;
  signatureDigest: string;
  signedAt: string;
}

export interface DocumentTemplateRecord {
  id: string;
  code: string;
  name: string;
  category: DocumentCategory;
  moduleKey?: DmsModuleKey;
  defaultConfidentiality: DocumentConfidentiality;
  description: string;
  subjectTemplate: string;
  bodyTemplate: string;
  defaultFields: Record<string, string>;
  design: DocumentDesignConfig;
  createdById: string;
  createdAt: string;
}

export interface DocumentAuditLogRecord {
  id: string;
  documentId: string;
  actorId: string;
  actorName: string;
  actorRole: string;
  action: string;
  detail: string;
  ipAddress?: string;
  createdAt: string;
}

export interface DocumentRetentionPolicyRecord {
  id: string;
  categoryCode: string;
  moduleKey: DmsModuleKey;
  retentionDays: number;
  actionAfterExpiry: 'ARCHIVE' | 'REVIEW' | 'SECURE_PURGE';
  odpcBasis: string;
  active: boolean;
  updatedById: string | null;
  updatedAt: string;
}

export interface DocumentRequestRecord {
  id: string;
  requestNumber: string;
  targetUserId: string;
  targetUserName: string;
  targetRegNo: string | null;
  targetRole: string;
  requestedById: string;
  requestedByName: string;
  requestedByRole: string;
  categoryCode: string;
  moduleKey: DmsModuleKey;
  title: string;
  instructions: string;
  dueDate: string | null;
  status: 'OPEN' | 'SUBMITTED' | 'FULFILLED' | 'OVERDUE' | 'CANCELLED';
  fulfilledDocumentId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface RegistrationDocumentChecklistItem {
  docType: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  verified: boolean;
}

export interface RegistrationReviewEvent {
  id: string;
  actorId: string;
  actorName: string;
  actorRole: string;
  decision: 'SUBMITTED' | 'UNDER_REVIEW' | 'CHANGES_REQUESTED' | 'APPROVED' | 'REJECTED' | 'INVITED' | 'ACTIVATED' | 'DOCUMENT_VERIFIED';
  comment: string | null;
  createdAt: string;
}

export interface UserRegistrationRecord {
  id: string;
  registrationNumber: string | null;
  category: RegistrationCategory;
  subType: string;
  status: RegistrationStatus;
  fullName: string;
  email: string;
  phone: string;
  gender: string;
  dateOfBirth: string;
  nationality: string;
  identificationNumberMasked: string;
  identificationNumberHash: string;
  identificationType: 'NATIONAL_ID' | 'PASSPORT' | 'ALIEN_ID' | 'BIRTH_CERT';
  campusId: string;
  campusName: string;
  departmentId: string | null;
  departmentName: string | null;
  // Stage 1: Identity / Account (strictly separated)
  userAccountId: string | null;
  accountStatus: 'NOT_CREATED' | 'CREATED' | 'SUSPENDED';
  accountCreatedAt: string | null;
  // Stage 2: College Record (strictly separated)
  collegeRecordId: string | null;
  collegeRecordStatus: 'UNENROLLED' | 'PENDING_VERIFICATION' | 'ENROLLED' | 'SUSPENDED' | 'ARCHIVED';
  // Stage 3: Portal Access (strictly separated)
  portalAccessStatus: 'INACTIVE' | 'INVITED' | 'ACTIVATED' | 'SUSPENDED' | 'REVOKED';
  proposedRole: string;
  assignedRole: string | null;
  assignedPermissions: string[];
  mustChangePasswordOnFirstLogin?: boolean;
  mustCompleteProfileOnFirstLogin?: boolean;
  passwordHash?: string | null;
  // Category-specific structured payloads
  studentDetails?: {
    programmeId?: string;
    programme: string;
    intakeId?: string;
    intake: string;
    studyMode: 'FULL_TIME' | 'PART_TIME' | 'EVENING' | 'ONLINE' | 'HYBRID';
    previousInstitution: string;
    previousQualification: string;
    previousGrade: string;
    guardianName: string;
    guardianPhone: string;
    guardianEmail: string;
    guardianRelationship: string;
    feeCategory: 'SELF_SPONSORED' | 'GOVERNMENT_KUCCPS' | 'HELB_LOAN' | 'SCHOLARSHIP' | 'CORPORATE';
    sponsorshipReference: string;
  };
  staffDetails?: {
    employeeType: 'TEACHING' | 'NON_TEACHING' | 'LECTURER' | 'LIBRARIAN' | 'FINANCE' | 'IT_SUPPORT' | 'ADMINISTRATOR';
    jobTitle: string;
    supervisorName: string;
    contractType: 'PERMANENT' | 'FIXED_TERM' | 'PART_TIME' | 'INTERNSHIP' | 'CONTRACT' | 'TEMPORARY';
    startDate: string;
    endDate: string;
    highestQualification: string;
    specialization: string;
    emergencyContactName: string;
    emergencyContactPhone: string;
    teachingUnitsRequested?: string[];
    compensationBandConfidential?: string;
  };
  otherDetails?: {
    // Parent
    linkedStudentNumber?: string;
    linkedStudentName?: string;
    relationshipToStudent?: string;
    relationshipVerified?: boolean;
    // Alumni
    graduationYear?: string;
    completedProgramme?: string;
    // Contractor / Partner
    organizationName?: string;
    contractOrMouRef?: string;
    departmentSponsor?: string;
    accessExpiryDate?: string;
    // Guest
    hostStaffName?: string;
    visitPurpose?: string;
    visitorBadgeCode?: string;
  };
  documents: RegistrationDocumentChecklistItem[];
  odpcConsentAccepted: boolean;
  odpcConsentTimestamp: string | null;
  duplicateFlag: boolean;
  duplicateNotes: string | null;
  reviewerComment: string | null;
  reviewerHistory?: RegistrationReviewEvent[];
  createdById: string;
  createdByName: string;
  createdByRole: StaffRoleCode;
  submittedAt: string | null;
  reviewedById: string | null;
  reviewedByName: string | null;
  reviewedAt: string | null;
  approvedById: string | null;
  approvedByName: string | null;
  approvedAt: string | null;
  activatedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ActivationInvitationRecord {
  id: string;
  registrationId: string;
  email: string;
  fullName: string;
  category: RegistrationCategory;
  assignedRole: string;
  tokenHash: string; // Stored strictly as SHA-256 hash — never plaintext
  tokenHint: string; // Masked suffix e.g. ****A1B2
  status: 'PENDING' | 'USED' | 'EXPIRED' | 'REVOKED';
  sentById: string;
  sentByName: string;
  expiresAt: string;
  usedAt: string | null;
  createdAt: string;
}

export interface RegistrationAuditLogRecord {
  id: string;
  registrationId: string | null;
  actorId: string;
  actorName: string;
  actorRole: string;
  action: string;
  category: RegistrationCategory | 'SYSTEM';
  detail: string;
  isConfidential: boolean;
  createdAt: string;
}

export interface NewsletterSubscriberRecord {
  id: string;
  email: string;
  source: string;
  status: 'ACTIVE';
  subscribedAt: string;
}

export interface CookieConsentAuditRecord {
  id: string;
  version: string;
  action: 'accept_all' | 'reject_optional' | 'customize' | 'withdraw';
  functional: boolean;
  analytics: boolean;
  marketing: boolean;
  recordedAt: string;
}

export interface PortalDatabase {
  sequences: {
    documentIssuedSeq: number;
    documentRequestSeq?: number;
    staffSeq: number;
    studentSeq: number;
    workflowSeq: number;
    registrationSeq: Record<RegistrationCategory, number>;
    eventRegSeq: number;
    eventCodeSeq: number;
    eventCertSeq: number;
    financeReceiptSeq?: number;
  };
  campuses: CampusRecord[];
  departments: DepartmentRecord[];
  programmes: ProgrammeRecord[];
  intakes: IntakeRecord[];
  staffAccounts: StaffAccountRecord[];
  studentAccounts: StudentAccountRecord[];
  staffInvitations: StaffInvitationRecord[];
  approvalWorkflows: ApprovalWorkflowRecord[];
  tasks: ServerStaffTask[];
  staffAuditLogs: StaffAuditLogRecord[];
  documentCategories: DocumentCategoryConfig[];
  documents: DocumentRecord[];
  documentVersions: DocumentVersionRecord[];
  documentAttachments: DocumentAttachmentRecord[];
  documentPermissions: DocumentPermissionRuleRecord[];
  documentApprovals: DocumentApprovalRecord[];
  documentComments: DocumentCommentRecord[];
  documentRecipients: DocumentRecipientRecord[];
  documentSignatures: DocumentSignatureRecord[];
  documentTemplates: DocumentTemplateRecord[];
  documentAuditLogs: DocumentAuditLogRecord[];
  documentRetentionPolicies: DocumentRetentionPolicyRecord[];
  documentRequests: DocumentRequestRecord[];
  registrations: UserRegistrationRecord[];
  activationInvitations: ActivationInvitationRecord[];
  registrationAuditLogs: RegistrationAuditLogRecord[];
  websiteDepartments: WebsiteDepartmentRecord[];
  websiteStaffProfiles: WebsiteStaffProfileRecord[];
  departmentStaffAssignments: DepartmentStaffAssignmentRecord[];
  websiteAuditLogs: WebsiteAuditLogRecord[];
  admissionApplications: AdmissionApplicationRecord[];
  newsletterSubscribers: NewsletterSubscriberRecord[];
  cookieConsentAudits: CookieConsentAuditRecord[];
  teachingTimetableSlots: TimetableSessionSlot[];
  teachingDocuments: TeachingDocumentItem[];
  teachingDocumentVersions: TeachingDocumentVersion[];
  teachingDocumentApprovals: TeachingDocumentApproval[];
  schemesOfWork: SchemeOfWorkRecord[];
  attendanceSessions: AttendanceSessionRecord[];
  attendanceCorrections: AttendanceCorrectionRequest[];
  lessonDeliveryRecords: LessonDeliveryRecordItem[];
  lessonObservations: LessonObservationRecord[];
  studentAbsenceCases: StudentAbsenceCaseRecord[];
  absenceExplanations: AbsenceExplanationRecord[];
  absenceEvidence: AbsenceEvidenceRecord[];
  absenceReviews: AbsenceReviewRecord[];
  absenceEscalations: AbsenceEscalationRecord[];
  catchUpLessons: CatchUpLessonRecord[];
  academicInterventions: AcademicInterventionRecord[];
  attendancePolicy: AttendancePolicyConfig;
  attendanceAlerts: AttendanceAlertRecord[];
  teachingAuditLogs: TeachingAuditLogRecord[];
  collegeEvents: CollegeEventRecord[];
  collegeEventSchedules: EventScheduleItemRecord[];
  collegeEventSpeakers: EventSpeakerRecord[];
  collegeEventRegistrations: EventRegistrationRecord[];
  collegeEventVenues: EventVenueRecord[];
  collegeEventPayments: EventPaymentRecord[];
  collegeEventInvitations: EventInvitationRecord[];
  collegeEventFeedbacks: EventFeedbackRecord[];
  collegeEventCertificates: EventCertificateRecord[];
  collegeEventMedia: EventMediaRecord[];
  collegeEventNotifications: EventNotificationRecord[];
  collegeEventAuditLogs: EventAuditLogRecord[];
  eventSettings: EventSettingsRecord;
  secureExamDefinitions: SecureExamDefinitionRecord[];
  secureExamSessions: SecureExamSessionRecord[];
  secureExamEvents: SecureExamSecurityEventRecord[];
  secureExamIncidents: SecureExamIncidentRecord[];
  secureExamAuditLogs: SecureExamAuditLogRecord[];
  secureExamMessages: SecureExamMessageRecord[];
  financeStudentAccounts: FinanceStudentAccountRecord[];
  financeLedgerCharges: FinanceLedgerChargeRecord[];
  financePayments: FinancePaymentRecord[];
  mpesaTransactions: MpesaTransactionRecord[];
  financeReceipts: FinanceReceiptRecord[];
  financeFeeStructures: FinanceFeeStructureRecord[];
  financePaymentPlans: FinancePaymentPlanRecord[];
  financeClearances: FinanceClearanceRecord[];
  financeRefundRequests: FinanceRefundRequestRecord[];
  financeAuditLogs: FinanceAuditLogRecord[];
  certificationState: CertificationModuleState;
  qrCodes: QrCodeRecord[];
  qrScanLogs: QrScanLogRecord[];
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const DB_PATH = path.join(DATA_DIR, 'hitech-portal-db.json');

const SEED_CAMPUSES: CampusRecord[] = [
  {
    id: 'cmp-nairobi',
    code: 'NBO',
    name: 'Nairobi Main Campus',
    address: 'Academic Towers, Moi Avenue, Nairobi CBD',
    phone: '+254 700 100 201',
    active: true,
    createdAt: '2026-01-05T08:00:00.000Z',
  },
  {
    id: 'cmp-westlands',
    code: 'WST',
    name: 'Westlands Technology Park Campus',
    address: 'Waiyaki Way, Westlands, Nairobi',
    phone: '+254 700 100 202',
    active: true,
    createdAt: '2026-01-05T08:00:00.000Z',
  },
  {
    id: 'cmp-mombasa',
    code: 'MBA',
    name: 'Mombasa Coastal Campus',
    address: 'Nkrumah Road, Mombasa Island',
    phone: '+254 700 100 203',
    active: true,
    createdAt: '2026-01-05T08:00:00.000Z',
  },
];

const SEED_DEPARTMENTS: DepartmentRecord[] = [
  { id: 'dept-governance', code: 'GOV', name: 'Institutional Operations & Governance', campusId: 'cmp-nairobi', active: true, createdAt: '2026-01-05T08:00:00.000Z' },
  { id: 'dept-principal', code: 'PRN', name: 'Office of the Principal', campusId: 'cmp-nairobi', active: true, createdAt: '2026-01-05T08:00:00.000Z' },
  { id: 'dept-registry', code: 'REG', name: 'Academic Registry & Student Records', campusId: 'cmp-nairobi', active: true, createdAt: '2026-01-05T08:00:00.000Z' },
  { id: 'dept-finance', code: 'FIN', name: 'Finance & Accounts', campusId: 'cmp-nairobi', active: true, createdAt: '2026-01-05T08:00:00.000Z' },
  { id: 'dept-hr', code: 'HRD', name: 'Human Resources & Administration', campusId: 'cmp-nairobi', active: true, createdAt: '2026-01-05T08:00:00.000Z' },
  { id: 'dept-computing', code: 'SCI', name: 'School of Computing & Informatics', campusId: 'cmp-nairobi', active: true, createdAt: '2026-01-05T08:00:00.000Z' },
  { id: 'dept-library', code: 'LIB', name: 'Learning Resource Centre', campusId: 'cmp-nairobi', active: true, createdAt: '2026-01-05T08:00:00.000Z' },
  { id: 'dept-ict', code: 'ICT', name: 'ICT Infrastructure & Help Desk', campusId: 'cmp-nairobi', active: true, createdAt: '2026-01-05T08:00:00.000Z' },
  { id: 'dept-admissions', code: 'ADM', name: 'Admissions & Enrolment Desk', campusId: 'cmp-nairobi', active: true, createdAt: '2026-01-05T08:00:00.000Z' },
  { id: 'dept-exams', code: 'EXM', name: 'Examinations & Quality Assessment', campusId: 'cmp-nairobi', active: true, createdAt: '2026-01-05T08:00:00.000Z' },
  { id: 'dept-qa', code: 'QAS', name: 'Quality Assurance & Standards', campusId: 'cmp-nairobi', active: true, createdAt: '2026-01-05T08:00:00.000Z' },
  { id: 'dept-welfare', code: 'SWL', name: 'Student Welfare & Campus Life', campusId: 'cmp-nairobi', active: true, createdAt: '2026-01-05T08:00:00.000Z' },
  { id: 'dept-hostels', code: 'HST', name: 'Student Residences & Boarding', campusId: 'cmp-nairobi', active: true, createdAt: '2026-01-05T08:00:00.000Z' },
  { id: 'dept-labs', code: 'LAB', name: 'Computing Laboratories & Maintenance', campusId: 'cmp-westlands', active: true, createdAt: '2026-01-05T08:00:00.000Z' },
  { id: 'dept-procurement', code: 'PRC', name: 'Procurement & Tendering', campusId: 'cmp-nairobi', active: true, createdAt: '2026-01-05T08:00:00.000Z' },
  { id: 'dept-stores', code: 'STR', name: 'Central Stores & Assets', campusId: 'cmp-nairobi', active: true, createdAt: '2026-01-05T08:00:00.000Z' },
  { id: 'dept-comms', code: 'COM', name: 'Corporate Communications & Marketing', campusId: 'cmp-nairobi', active: true, createdAt: '2026-01-05T08:00:00.000Z' },
  { id: 'dept-reception', code: 'REC', name: 'Front Office & Client Services', campusId: 'cmp-nairobi', active: true, createdAt: '2026-01-05T08:00:00.000Z' },
  { id: 'dept-security', code: 'SEC', name: 'Campus Safety & Access Control', campusId: 'cmp-nairobi', active: true, createdAt: '2026-01-05T08:00:00.000Z' },
  { id: 'dept-transport', code: 'TRN', name: 'Transport & Logistics', campusId: 'cmp-nairobi', active: true, createdAt: '2026-01-05T08:00:00.000Z' },
];

function makeStaff(
  partial: Omit<
    StaffAccountRecord,
    'permissions' | 'documentPermissions' | 'status' | 'updatedAt' | 'phone' | 'officeLocation' | 'bio'
  > & {
    phone?: string;
    officeLocation?: string;
    bio?: string;
  }
): StaffAccountRecord {
  return {
    ...partial,
    phone: partial.phone ?? '+254 700 100 200',
    officeLocation: partial.officeLocation ?? `${partial.campus} · Block A`,
    bio: partial.bio ?? `Authorized ${partial.roleTitle} serving in ${partial.department}.`,
    permissions: [...ROLE_TO_STAFF_PERMISSIONS[partial.role]],
    documentPermissions: [...ROLE_DOCUMENT_PERMISSIONS[partial.role]],
    status: 'ACTIVE',
    updatedAt: '2026-01-05T08:00:00.000Z',
  };
}

const SEED_STAFF: StaffAccountRecord[] = [
  makeStaff({
    id: 'usr-admin-001',
    employeeNumber: 'HCA/ADMIN/2026/001',
    fullName: 'Grace Nyambura',
    email: 'admin@hitech.ac.ke',
    role: 'ADMIN',
    roleTitle: 'System & Institutional Administrator',
    departmentId: 'dept-governance',
    department: 'Institutional Operations & Governance',
    campusId: 'cmp-nairobi',
    campus: 'Nairobi Main Campus',
    allowedCampuses: ['Nairobi Main Campus', 'Westlands Technology Park Campus', 'Mombasa Coastal Campus'],
    restrictedFrom: ['Confidential Student Counselling Notes', 'Private HR Medical Files', 'Direct Exam Script Altering'],
  }),
  makeStaff({
    id: 'usr-principal-001',
    employeeNumber: 'HCA/STAFF/2026/000',
    fullName: 'Dr. Samuel Karanja',
    email: 'principal@hitech.ac.ke',
    role: 'PRINCIPAL',
    roleTitle: 'College Principal',
    departmentId: 'dept-principal',
    department: 'Office of the Principal',
    campusId: 'cmp-nairobi',
    campus: 'Nairobi Main Campus',
    allowedCampuses: ['Nairobi Main Campus', 'Westlands Technology Park Campus', 'Mombasa Coastal Campus'],
    restrictedFrom: ['Raw Student Counselling Case Text', 'Individual Exam Answer Scripts'],
  }),
  makeStaff({
    id: 'usr-reg-001',
    employeeNumber: 'HCA/STAFF/2026/005',
    fullName: 'H. Oduor',
    email: 'registrar@hitech.ac.ke',
    role: 'REGISTRAR',
    roleTitle: 'Chief Academic Registrar',
    departmentId: 'dept-registry',
    department: 'Academic Registry & Student Records',
    campusId: 'cmp-nairobi',
    campus: 'Nairobi Main Campus',
    allowedCampuses: ['Nairobi Main Campus', 'Westlands Technology Park Campus', 'Mombasa Coastal Campus'],
    restrictedFrom: ['HR Payroll & Salaries', 'M-Pesa Daraja Settlement Keys', 'Procurement Vendor Bids'],
  }),
  makeStaff({
    id: 'usr-fin-001',
    employeeNumber: 'HCA/STAFF/2026/006',
    fullName: 'D. Kiprop',
    email: 'finance@hitech.ac.ke',
    role: 'FINANCE_OFFICER',
    roleTitle: 'Senior Finance Officer',
    departmentId: 'dept-finance',
    department: 'Finance & Accounts',
    campusId: 'cmp-nairobi',
    campus: 'Nairobi Main Campus',
    allowedCampuses: ['Nairobi Main Campus', 'Westlands Technology Park Campus', 'Mombasa Coastal Campus'],
    restrictedFrom: ['Academic Grading & Exam Moderation', 'HR Disciplinary Records', 'Confidential Student Counselling'],
  }),
  makeStaff({
    id: 'usr-hr-primary',
    employeeNumber: 'HCA/STAFF/2026/002',
    fullName: 'Beatrice Wanjiku Mwangi',
    email: 'bwmwangi@hitech.ac.ke',
    role: 'HR',
    roleTitle: 'Human Resources Officer',
    departmentId: 'dept-hr',
    department: 'Human Resources & Administration',
    campusId: 'cmp-nairobi',
    campus: 'Nairobi Main Campus',
    allowedCampuses: ['Nairobi Main Campus', 'Westlands Technology Park Campus', 'Mombasa Coastal Campus'],
    restrictedFrom: ['Student Fee Balances & M-Pesa Ledger', 'Student Examination Marks', 'ICT Firewall Controls'],
  }),
  makeStaff({
    id: 'usr-lecturer-kamau',
    employeeNumber: 'HCA/STAFF/2026/001',
    fullName: 'Eng. Peter Kamau Njoroge',
    email: 'pkamau@hitech.ac.ke',
    role: 'LECTURER',
    roleTitle: 'Senior ICT & AI Lecturer',
    departmentId: 'dept-computing',
    department: 'School of Computing & Informatics',
    campusId: 'cmp-nairobi',
    campus: 'Nairobi Main Campus',
    allowedCampuses: ['Nairobi Main Campus'],
    assignedUnits: [
      'CSC 301 · Advanced Data Structures & Algorithms',
      'ICT 2101 · Software Architecture',
      'AI 3102 · Applied Machine Learning',
      'NET 303 · Cybersecurity Architectures & Forensics',
      'ICT 1104 · Database Systems & SQL Administration',
    ],
    restrictedFrom: ['Student Fee Statements', 'Other Staff Salaries & Contracts', 'Institutional Admissions Decisions'],
  }),
  makeStaff({
    id: 'usr-lecturer-wanjala',
    employeeNumber: 'HCA/STAFF/2026/022',
    fullName: 'CPA Mercy Wanjala',
    email: 'mwanjala@hitech.ac.ke',
    role: 'LECTURER',
    roleTitle: 'Lecturer in Accountancy & Financial Reporting',
    departmentId: 'dept-finance',
    department: 'Finance & Accounts',
    campusId: 'cmp-nairobi',
    campus: 'Nairobi Main Campus',
    allowedCampuses: ['Nairobi Main Campus', 'Westlands Technology Park Campus'],
    assignedUnits: ['FIN 201 · Corporate Financial Reporting & IFRS'],
    restrictedFrom: ['Student Fee Statements', 'Other Staff Salaries & Contracts', 'Unassigned Computing Dept Cases'],
  }),
  makeStaff({
    id: 'usr-lib-001',
    employeeNumber: 'HCA/STAFF/2026/007',
    fullName: 'R. Achieng',
    email: 'library@hitech.ac.ke',
    role: 'LIBRARIAN',
    roleTitle: 'Senior College Librarian',
    departmentId: 'dept-library',
    department: 'Learning Resource Centre',
    campusId: 'cmp-nairobi',
    campus: 'Nairobi Main Campus',
    allowedCampuses: ['Nairobi Main Campus', 'Westlands Technology Park Campus'],
    restrictedFrom: ['Student Tuition Accounts', 'HR Contracts & Payroll', 'Student Counselling Records'],
  }),
  makeStaff({
    id: 'usr-it-001',
    employeeNumber: 'HCA/STAFF/2026/008',
    fullName: 'K. Mutiso',
    email: 'itsupport@hitech.ac.ke',
    role: 'IT_SUPPORT',
    roleTitle: 'IT Support & Systems Officer',
    departmentId: 'dept-ict',
    department: 'ICT Infrastructure & Help Desk',
    campusId: 'cmp-nairobi',
    campus: 'Nairobi Main Campus',
    allowedCampuses: ['Nairobi Main Campus', 'Westlands Technology Park Campus', 'Mombasa Coastal Campus'],
    restrictedFrom: ['HR Payroll Figures', 'Student Counselling Notes', 'Changing Student Exam Grades'],
  }),
  makeStaff({
    id: 'usr-hod-001',
    employeeNumber: 'HCA/STAFF/2026/009',
    fullName: 'Dr. Margaret Wambui',
    email: 'hod.computing@hitech.ac.ke',
    role: 'HOD',
    roleTitle: 'Head of Department (Computing & Informatics)',
    departmentId: 'dept-computing',
    department: 'School of Computing & Informatics',
    campusId: 'cmp-nairobi',
    campus: 'Nairobi Main Campus',
    allowedCampuses: ['Nairobi Main Campus'],
    restrictedFrom: ['Other Departments Private Files', 'Finance Treasury Controls', 'HR Payroll'],
  }),
  makeStaff({
    id: 'usr-adm-001',
    employeeNumber: 'HCA/STAFF/2026/010',
    fullName: 'Alice Mutua',
    email: 'admissions@hitech.ac.ke',
    role: 'ADMISSIONS_OFFICER',
    roleTitle: 'Senior Admissions Officer',
    departmentId: 'dept-admissions',
    department: 'Admissions & Enrolment Desk',
    campusId: 'cmp-nairobi',
    campus: 'Nairobi Main Campus',
    allowedCampuses: ['Nairobi Main Campus', 'Westlands Technology Park Campus', 'Mombasa Coastal Campus'],
    restrictedFrom: ['Enrolled Student Exam Marks', 'HR Contracts', 'Vendor Procurement'],
  }),
  makeStaff({
    id: 'usr-exam-001',
    employeeNumber: 'HCA/STAFF/2026/011',
    fullName: 'F. Kipkemoi',
    email: 'exams@hitech.ac.ke',
    role: 'EXAMINATIONS_OFFICER',
    roleTitle: 'Examinations & Assessment Officer',
    departmentId: 'dept-exams',
    department: 'Examinations & Quality Assessment',
    campusId: 'cmp-nairobi',
    campus: 'Nairobi Main Campus',
    allowedCampuses: ['Nairobi Main Campus', 'Westlands Technology Park Campus', 'Mombasa Coastal Campus'],
    restrictedFrom: ['Finance Cashbook & M-Pesa', 'HR Contracts', 'Hostel Welfare Notes'],
  }),
  makeStaff({
    id: 'usr-qa-officer',
    employeeNumber: 'HCA/STAFF/2026/012',
    fullName: 'C. Mwenda',
    email: 'qa@hitech.ac.ke',
    role: 'QUALITY_ASSURANCE',
    roleTitle: 'Quality Assurance & TVETA Compliance Officer',
    departmentId: 'dept-qa',
    department: 'Quality Assurance & Standards',
    campusId: 'cmp-nairobi',
    campus: 'Nairobi Main Campus',
    allowedCampuses: ['Nairobi Main Campus', 'Westlands Technology Park Campus', 'Mombasa Coastal Campus'],
    restrictedFrom: ['Private Student Counselling Records', 'HR Salary Figures'],
  }),
  makeStaff({
    id: 'usr-welfare',
    employeeNumber: 'HCA/STAFF/2026/013',
    fullName: 'L. Wambui',
    email: 'studentaffairs@hitech.ac.ke',
    role: 'STUDENT_AFFAIRS',
    roleTitle: 'Dean of Student Affairs & Welfare',
    departmentId: 'dept-welfare',
    department: 'Student Welfare & Campus Life',
    campusId: 'cmp-nairobi',
    campus: 'Nairobi Main Campus',
    allowedCampuses: ['Nairobi Main Campus', 'Westlands Technology Park Campus', 'Mombasa Coastal Campus'],
    restrictedFrom: ['Finance Ledger Disbursement', 'Staff Payroll', 'Exam Moderation Keys'],
  }),
  makeStaff({
    id: 'actor-hostel-1',
    employeeNumber: 'HCA/STAFF/2026/014',
    fullName: 'J. Mutua',
    email: 'hostels@hitech.ac.ke',
    role: 'HOSTEL_OFFICER',
    roleTitle: 'Accommodation & Hostel Officer',
    departmentId: 'dept-hostels',
    department: 'Student Residences & Boarding',
    campusId: 'cmp-nairobi',
    campus: 'Nairobi Main Campus',
    allowedCampuses: ['Nairobi Main Campus', 'Westlands Technology Park Campus'],
    restrictedFrom: ['Approving Own Accommodation Charges (Finance Only)', 'Student Exam Grades', 'Confidential Counselling Notes'],
  }),
  makeStaff({
    id: 'usr-tech-001',
    employeeNumber: 'HCA/STAFF/2026/015',
    fullName: 'Brian Kiptoo',
    email: 'labtech@hitech.ac.ke',
    role: 'ICT_TECHNICIAN',
    roleTitle: 'ICT & Computer Laboratory Technician',
    departmentId: 'dept-labs',
    department: 'Computing Laboratories & Maintenance',
    campusId: 'cmp-westlands',
    campus: 'Westlands Technology Park Campus',
    allowedCampuses: ['Nairobi Main Campus', 'Westlands Technology Park Campus'],
    restrictedFrom: ['User Role Privilege Escalation', 'Finance Ledgers', 'HR Contracts'],
  }),
  makeStaff({
    id: 'usr-proc-001',
    employeeNumber: 'HCA/STAFF/2026/016',
    fullName: 'E. Chebet',
    email: 'procurement@hitech.ac.ke',
    role: 'PROCUREMENT_OFFICER',
    roleTitle: 'Procurement & Supply Chain Officer',
    departmentId: 'dept-procurement',
    department: 'Procurement & Tendering',
    campusId: 'cmp-nairobi',
    campus: 'Nairobi Main Campus',
    allowedCampuses: ['Nairobi Main Campus', 'Westlands Technology Park Campus', 'Mombasa Coastal Campus'],
    restrictedFrom: ['Stores Physical Dispatch Sign-Off (Separation of Duties)', 'Student Academic Records', 'HR Payroll'],
  }),
  makeStaff({
    id: 'usr-store-001',
    employeeNumber: 'HCA/STAFF/2026/017',
    fullName: 'P. Onyango',
    email: 'stores@hitech.ac.ke',
    role: 'STORES_OFFICER',
    roleTitle: 'Central Stores & Inventory Officer',
    departmentId: 'dept-stores',
    department: 'Central Stores & Assets',
    campusId: 'cmp-nairobi',
    campus: 'Nairobi Main Campus',
    allowedCampuses: ['Nairobi Main Campus', 'Westlands Technology Park Campus'],
    restrictedFrom: ['Vendor Tender Awarding (Procurement Only)', 'Student Fee Ledgers', 'HR Salaries'],
  }),
  makeStaff({
    id: 'usr-comms-001',
    employeeNumber: 'HCA/STAFF/2026/018',
    fullName: 'N. Muthoni',
    email: 'communications@hitech.ac.ke',
    role: 'COMMUNICATIONS_OFFICER',
    roleTitle: 'Corporate Communications & PR Officer',
    departmentId: 'dept-comms',
    department: 'Corporate Communications & Marketing',
    campusId: 'cmp-nairobi',
    campus: 'Nairobi Main Campus',
    allowedCampuses: ['Nairobi Main Campus', 'Westlands Technology Park Campus', 'Mombasa Coastal Campus'],
    restrictedFrom: ['Confidential Student Welfare Cases', 'HR Personnel Files', 'Finance Bank Reconciliation'],
  }),
  makeStaff({
    id: 'usr-rec-001',
    employeeNumber: 'HCA/STAFF/2026/019',
    fullName: 'S. Akinyi',
    email: 'reception@hitech.ac.ke',
    role: 'RECEPTIONIST',
    roleTitle: 'Front Office & Enquiries Receptionist',
    departmentId: 'dept-reception',
    department: 'Front Office & Client Services',
    campusId: 'cmp-nairobi',
    campus: 'Nairobi Main Campus',
    allowedCampuses: ['Nairobi Main Campus'],
    restrictedFrom: ['Student Academic Grades', 'Finance Fee Balances', 'Confidential Counselling Notes'],
  }),
  makeStaff({
    id: 'usr-sec-001',
    employeeNumber: 'HCA/STAFF/2026/020',
    fullName: 'Sgt. M. Kilonzo',
    email: 'security@hitech.ac.ke',
    role: 'SECURITY_OFFICER',
    roleTitle: 'Chief Campus Security Officer',
    departmentId: 'dept-security',
    department: 'Campus Safety & Access Control',
    campusId: 'cmp-nairobi',
    campus: 'Nairobi Main Campus',
    allowedCampuses: ['Nairobi Main Campus', 'Westlands Technology Park Campus', 'Mombasa Coastal Campus'],
    restrictedFrom: ['Student Academic Transcripts', 'HR Salaries', 'Finance Ledgers'],
  }),
  makeStaff({
    id: 'usr-trn-001',
    employeeNumber: 'HCA/STAFF/2026/021',
    fullName: 'J. Njuguna',
    email: 'transport@hitech.ac.ke',
    role: 'TRANSPORT_OFFICER',
    roleTitle: 'Fleet & Transport Operations Officer',
    departmentId: 'dept-transport',
    department: 'Transport & Logistics',
    campusId: 'cmp-nairobi',
    campus: 'Nairobi Main Campus',
    allowedCampuses: ['Nairobi Main Campus', 'Westlands Technology Park Campus'],
    restrictedFrom: ['Student Academic Marks', 'HR Contracts', 'Vendor Tender Approval'],
  }),
];

const SEED_TEMPLATES: DocumentTemplateRecord[] = [
  {
    id: 'tpl-admission',
    code: 'TPL-ADM-01',
    name: 'Official Admission Offer Letter',
    category: 'ADMISSION_LETTER',
    defaultConfidentiality: 'INTERNAL',
    description: 'Formal admission letter issued by Admissions & Office of the Registrar with reporting date and fee terms.',
    subjectTemplate: 'OFFER OF ADMISSION — {{programme}} ({{intake}})',
    bodyTemplate:
      'Dear {{recipientName}},\n\nFollowing your application and verification of your academic credentials, HI-TECH College is pleased to offer you provisional admission into the {{programme}} programme at {{campusName}}.\n\nRegistration Number: {{registrationNumber}}\nReporting Date: {{reportingDate}}\nTuition Fee Deposit Required: {{feeDeposit}}\n\nYou are required to present your original national identification document and academic certificates during physical registration at the Academic Registry.\n\nCongratulations on your admission to HI-TECH College.',
    defaultFields: {
      programme: 'Diploma in Information Communication Technology (Level 6)',
      intake: 'September 2026 Intake',
      campusName: 'Nairobi Main Campus',
      registrationNumber: 'HCA/STU/2026/0142',
      reportingDate: 'Monday, 7 September 2026',
      feeDeposit: 'KES 18,500',
    },
    design: {
      fontFamily: 'serif',
      fontSizePt: 11,
      accentColor: 'navy',
      alignment: 'left',
      showWatermark: false,
      watermarkText: 'HI-TECH COLLEGE',
      showHeader: true,
      showFooter: true,
      showSignatureBlock: true,
      showQrBlock: true,
    },
    createdById: 'usr-reg-001',
    createdAt: '2026-01-10T09:00:00.000Z',
  },
  {
    id: 'tpl-transcript',
    code: 'TPL-REG-02',
    name: 'Official Academic Completion & Transcript Letter',
    category: 'TRANSCRIPT_CERTIFICATE',
    defaultConfidentiality: 'INTERNAL',
    description: 'Registrar-signed academic standing, unit completion, and verification summary.',
    subjectTemplate: 'OFFICIAL ACADEMIC CONFIRMATION & TRANSCRIPT — {{registrationNumber}}',
    bodyTemplate:
      'TO WHOM IT MAY CONCERN\n\nThis is to certify that {{recipientName}} (Admission No: {{registrationNumber}}) is a bona fide student of HI-TECH College pursuing {{programme}}.\n\nAcademic Standing: {{academicStanding}}\nCumulative Mean Grade: {{meanGrade}}\nCompleted Units Verified: {{unitsCompleted}}\n\nAny alteration renders this document invalid. Authenticity may be confirmed online via the HI-TECH College QR verification portal.',
    defaultFields: {
      registrationNumber: 'HCA/STU/2026/001',
      programme: 'Diploma in Information Communication Technology',
      academicStanding: 'Good Standing — Cleared for Trimester Progression',
      meanGrade: 'Credit Distinction (74%)',
      unitsCompleted: '12 of 14 Core Units',
    },
    design: {
      fontFamily: 'serif',
      fontSizePt: 11,
      accentColor: 'academic-blue',
      alignment: 'left',
      showWatermark: true,
      watermarkText: 'OFFICIAL TRANSCRIPT',
      showHeader: true,
      showFooter: true,
      showSignatureBlock: true,
      showQrBlock: true,
    },
    createdById: 'usr-reg-001',
    createdAt: '2026-01-10T09:10:00.000Z',
  },
  {
    id: 'tpl-hr-contract',
    code: 'TPL-HR-03',
    name: 'Staff Employment Appointment Letter',
    category: 'EMPLOYMENT_CONTRACT',
    defaultConfidentiality: 'CONFIDENTIAL',
    description: 'Confidential HR employment contract appointment subject to independent Principal sign-off.',
    subjectTemplate: 'LETTER OF APPOINTMENT — {{positionTitle}}',
    bodyTemplate:
      'Dear {{recipientName}},\n\nFurther to your successful interview, HI-TECH College appoints you to the position of {{positionTitle}} in the {{departmentName}}, effective {{startDate}}.\n\nEmployee Number: {{employeeNumber}}\nDuty Station: {{campusName}}\nContract Term: {{contractTerm}}\n\nThis appointment is governed by the HI-TECH College Human Resources Policy Manual and requires your signed acceptance within seven (7) working days.',
    defaultFields: {
      positionTitle: 'Senior ICT Lecturer',
      departmentName: 'School of Computing & Informatics',
      startDate: '1 October 2026',
      employeeNumber: 'HCA/STAFF/2026/025',
      campusName: 'Nairobi Main Campus',
      contractTerm: '3 Years Renewable',
    },
    design: {
      fontFamily: 'sans',
      fontSizePt: 11,
      accentColor: 'navy',
      alignment: 'left',
      showWatermark: true,
      watermarkText: 'CONFIDENTIAL · HR',
      showHeader: true,
      showFooter: true,
      showSignatureBlock: true,
      showQrBlock: true,
    },
    createdById: 'usr-hr-primary',
    createdAt: '2026-01-10T09:20:00.000Z',
  },
  {
    id: 'tpl-fee-statement',
    code: 'TPL-FIN-04',
    name: 'Official Tuition Fee Clearance & Statement Notice',
    category: 'FEE_STATEMENT',
    defaultConfidentiality: 'INTERNAL',
    description: 'Finance-verified fee balance and M-Pesa settlement confirmation letter.',
    subjectTemplate: 'FEE ACCOUNT STATEMENT & CLEARANCE — {{registrationNumber}}',
    bodyTemplate:
      'Student Name: {{recipientName}}\nRegistration Number: {{registrationNumber}}\nAcademic Term: {{academicTerm}}\n\nTotal Billed Tuition & Statutory Fees: {{totalBilled}}\nVerified M-Pesa / Bank Receipts: {{totalPaid}}\nOutstanding Balance: {{balance}}\n\nClearance Status: {{clearanceStatus}}\n\nIssued by the Office of the Senior Finance Officer, HI-TECH College.',
    defaultFields: {
      registrationNumber: 'HCA/STU/2026/001',
      academicTerm: 'Trimester 2 · 2026',
      totalBilled: 'KES 42,500',
      totalPaid: 'KES 42,500',
      balance: 'KES 0',
      clearanceStatus: 'CLEARED FOR EXAMINATIONS',
    },
    design: {
      fontFamily: 'sans',
      fontSizePt: 11,
      accentColor: 'gold',
      alignment: 'left',
      showWatermark: false,
      watermarkText: 'FINANCE VERIFIED',
      showHeader: true,
      showFooter: true,
      showSignatureBlock: true,
      showQrBlock: true,
    },
    createdById: 'usr-fin-001',
    createdAt: '2026-01-10T09:30:00.000Z',
  },
  {
    id: 'tpl-memo',
    code: 'TPL-GEN-05',
    name: 'Official Institutional Memorandum',
    category: 'OFFICIAL_MEMO',
    defaultConfidentiality: 'PUBLIC',
    description: 'Standard HI-TECH College institutional circular or departmental notice.',
    subjectTemplate: 'INTERNAL MEMORANDUM — {{memoTopic}}',
    bodyTemplate:
      'TO: {{recipientName}}\nFROM: {{senderOffice}}\nDATE: {{memoDate}}\nSUBJECT: {{memoTopic}}\n\n{{memoSummary}}\n\nAll concerned staff and heads of department are advised to take note and ensure compliance within the stated timelines.',
    defaultFields: {
      senderOffice: 'Office of the Chief Academic Registrar',
      memoDate: '14 November 2026',
      memoTopic: 'Trimester Examination Invigilation & Quality Compliance',
      memoSummary: 'Please submit verified class attendance schedules and CAT continuous assessment marks before the examination lock deadline.',
    },
    design: {
      fontFamily: 'sans',
      fontSizePt: 11,
      accentColor: 'navy',
      alignment: 'left',
      showWatermark: false,
      watermarkText: 'HI-TECH COLLEGE',
      showHeader: true,
      showFooter: true,
      showSignatureBlock: true,
      showQrBlock: true,
    },
    createdById: 'usr-admin-001',
    createdAt: '2026-01-10T09:40:00.000Z',
  },
];

function createSeedDatabase(): PortalDatabase {
  const now = new Date().toISOString();

  const sampleDoc1: DocumentRecord = {
    id: 'doc-seed-001',
    referenceNumber: 'HCA/DOC/2026/000001',
    title: 'TVETA Quality Assurance & Academic Calendar Charter 2026',
    category: 'INSTITUTIONAL_POLICY',
    confidentiality: 'PUBLIC',
    status: 'ISSUED',
    ownerId: 'usr-reg-001',
    ownerName: 'H. Oduor',
    createdById: 'usr-reg-001',
    createdByName: 'H. Oduor',
    departmentId: 'dept-registry',
    departmentName: 'Academic Registry & Student Records',
    campusId: 'cmp-nairobi',
    campusName: 'Nairobi Main Campus',
    recipientLabel: 'All Academic Departments & Campuses',
    subjectLine: 'OFFICIAL ACADEMIC CALENDAR & TVETA QUALITY CHARTER 2026',
    bodyContent:
      'This charter establishes the official 2026 academic calendar, unit registration deadlines, CAT continuous assessment windows, and TVETA institutional audit schedules across Nairobi Main, Westlands Technology Park, and Mombasa Coastal Campuses.',
    metadataFields: {
      effectiveTerm: '2026 Academic Year',
      authority: 'Academic Board & Office of the Principal',
    },
    design: {
      fontFamily: 'serif',
      fontSizePt: 11,
      accentColor: 'navy',
      alignment: 'left',
      showWatermark: false,
      watermarkText: 'OFFICIAL POLICY',
      showHeader: true,
      showFooter: true,
      showSignatureBlock: true,
      showQrBlock: true,
    },
    templateId: 'tpl-memo',
    currentVersion: 1,
    verificationHash: 'HCA-VER-8F29A1C4',
    issuedAt: '2026-02-01T10:00:00.000Z',
    issuedById: 'usr-principal-001',
    issuedByName: 'Dr. Samuel Karanja',
    revokedReason: null,
    archivedAt: null,
    createdAt: '2026-01-28T09:00:00.000Z',
    updatedAt: '2026-02-01T10:00:00.000Z',
  };

  // Confidential welfare document intentionally NOT visible to ADMIN or FINANCE_OFFICER
  const sampleDoc2: DocumentRecord = {
    id: 'doc-seed-002',
    referenceNumber: null,
    title: 'Confidential Student Counselling Intake Summary · Case SWL-2026-04',
    category: 'STUDENT_WELFARE_CONFIDENTIAL',
    confidentiality: 'CONFIDENTIAL',
    status: 'DRAFT',
    ownerId: 'usr-welfare',
    ownerName: 'L. Wambui',
    createdById: 'usr-welfare',
    createdByName: 'L. Wambui',
    departmentId: 'dept-welfare',
    departmentName: 'Student Welfare & Campus Life',
    campusId: 'cmp-nairobi',
    campusName: 'Nairobi Main Campus',
    recipientLabel: 'Office of the Dean of Student Affairs (Restricted)',
    subjectLine: 'CONFIDENTIAL WELFARE ASSESSMENT — CASE SWL-2026-04',
    bodyContent:
      'Restricted student welfare and counselling support plan. Access is strictly limited to the case owner and Student Affairs counselling office.',
    metadataFields: {
      caseCode: 'SWL-2026-04',
      protectionLevel: 'ODPC Strictly Confidential',
    },
    design: {
      fontFamily: 'sans',
      fontSizePt: 11,
      accentColor: 'crimson',
      alignment: 'left',
      showWatermark: true,
      watermarkText: 'CONFIDENTIAL',
      showHeader: true,
      showFooter: true,
      showSignatureBlock: true,
      showQrBlock: false,
    },
    templateId: null,
    currentVersion: 1,
    verificationHash: null,
    issuedAt: null,
    issuedById: null,
    issuedByName: null,
    revokedReason: null,
    archivedAt: null,
    createdAt: '2026-02-10T11:00:00.000Z',
    updatedAt: '2026-02-10T11:00:00.000Z',
  };

  const sampleDoc3: DocumentRecord = {
    id: 'doc-seed-003',
    referenceNumber: null,
    title: 'Trimester 2 Computing Lab Examination Schedule Draft',
    category: 'EXAM_SCHEDULE',
    confidentiality: 'INTERNAL',
    status: 'SUBMITTED',
    ownerId: 'usr-lecturer-kamau',
    ownerName: 'Eng. Peter Kamau Njoroge',
    createdById: 'usr-lecturer-kamau',
    createdByName: 'Eng. Peter Kamau Njoroge',
    departmentId: 'dept-computing',
    departmentName: 'School of Computing & Informatics',
    campusId: 'cmp-nairobi',
    campusName: 'Nairobi Main Campus',
    recipientLabel: 'School of Computing & Informatics Candidates',
    subjectLine: 'PROPOSED PRACTICAL EXAMINATION SCHEDULE — ICT 2101 / AI 3102',
    bodyContent:
      'Practical CBT sitting schedule for ICT 2101 (Software Architecture) and AI 3102 (Applied Machine Learning) at Nairobi Main Campus Computing Labs 1 & 2.',
    metadataFields: {
      unitCodes: 'ICT 2101, AI 3102',
      venue: 'Computing Labs 1 & 2',
    },
    design: {
      fontFamily: 'sans',
      fontSizePt: 11,
      accentColor: 'academic-blue',
      alignment: 'left',
      showWatermark: false,
      watermarkText: 'INTERNAL',
      showHeader: true,
      showFooter: true,
      showSignatureBlock: true,
      showQrBlock: true,
    },
    templateId: 'tpl-memo',
    currentVersion: 1,
    verificationHash: null,
    issuedAt: null,
    issuedById: null,
    issuedByName: null,
    revokedReason: null,
    archivedAt: null,
    createdAt: '2026-02-14T08:30:00.000Z',
    updatedAt: '2026-02-14T08:30:00.000Z',
  };

  return {
    sequences: {
      documentIssuedSeq: 1,
      documentRequestSeq: 2,
      staffSeq: 22,
      studentSeq: 145,
      workflowSeq: 2,
      registrationSeq: {
        STUDENT: 2,
        STAFF: 2,
        PARENT: 1,
        ALUMNI: 1,
        CONTRACTOR: 1,
        PARTNER: 0,
        GUEST: 1,
      },
      eventRegSeq: 12,
      eventCodeSeq: 8,
      eventCertSeq: 2,
    },
    campuses: SEED_CAMPUSES,
    departments: SEED_DEPARTMENTS,
    programmes: [
      { id: 'prog-dict-l6', code: 'DICT-L6', name: 'Diploma in Information Communication Technology (Level 6)', departmentId: 'dept-computing', level: 'Level 6 Diploma', active: true },
      { id: 'prog-dse-l6', code: 'DSE-L6', name: 'Diploma in Software Engineering & Cloud Systems', departmentId: 'dept-computing', level: 'Level 6 Diploma', active: true },
      { id: 'prog-dbit-l6', code: 'DBIT-L6', name: 'Diploma in Business Information Technology', departmentId: 'dept-computing', level: 'Level 6 Diploma', active: true },
      { id: 'prog-dcs-l6', code: 'DCS-L6', name: 'Diploma in Cybersecurity & Digital Forensics', departmentId: 'dept-computing', level: 'Level 6 Diploma', active: true },
      { id: 'prog-cict-l5', code: 'CICT-L5', name: 'Certificate in Information Communication Technology (Level 5)', departmentId: 'dept-computing', level: 'Level 5 Certificate', active: true },
      { id: 'prog-daf-l6', code: 'DAF-L6', name: 'Diploma in Accountancy & Financial Management (KASNEB)', departmentId: 'dept-finance', level: 'Level 6 Diploma', active: true },
      { id: 'prog-dscm-l6', code: 'DSCM-L6', name: 'Diploma in Supply Chain & Procurement Management', departmentId: 'dept-procurement', level: 'Level 6 Diploma', active: true },
    ],
    intakes: [
      { id: 'int-sep-2026', code: 'SEP-2026', name: 'September 2026 Intake', startDate: '2026-09-07', active: true },
      { id: 'int-jan-2027', code: 'JAN-2027', name: 'January 2027 Intake', startDate: '2027-01-11', active: true },
      { id: 'int-may-2027', code: 'MAY-2027', name: 'May 2027 Intake', startDate: '2027-05-04', active: true },
    ],
    staffAccounts: SEED_STAFF,
    studentAccounts: [
      {
        id: 'stu-001',
        admissionNumber: 'HCA/STU/2026/001',
        fullName: 'Brian Kiprop Mutai',
        email: 'bmutai@student.hitech.ac.ke',
        programme: 'Diploma in Information Communication Technology',
        campusId: 'cmp-nairobi',
        campusName: 'Nairobi Main Campus',
        status: 'ACTIVE',
        createdAt: '2026-01-15T09:00:00.000Z',
        createdById: 'usr-adm-001',
      },
      {
        id: 'stu-002',
        admissionNumber: 'HCA/STU/2026/002',
        fullName: 'Faith Wanjiru Kamau',
        email: 'fkamau@student.hitech.ac.ke',
        programme: 'Diploma in Business Information Technology',
        campusId: 'cmp-westlands',
        campusName: 'Westlands Technology Park Campus',
        status: 'ACTIVE',
        createdAt: '2026-01-16T09:00:00.000Z',
        createdById: 'usr-adm-001',
      },
    ],
    staffInvitations: [],
    approvalWorkflows: [
      {
        id: 'wf-001',
        reference: 'WF-2026-001',
        title: 'Westlands Campus Evening Lab Extension Policy',
        category: 'CAMPUS_CONFIG',
        requestedById: 'usr-tech-001',
        requestedByName: 'Brian Kiptoo',
        campusName: 'Westlands Technology Park Campus',
        status: 'PENDING',
        createdAt: '2026-02-12T10:15:00.000Z',
      },
      {
        id: 'wf-002',
        reference: 'WF-2026-002',
        title: 'Trimester 2 Academic Registration Grace Window',
        category: 'ACADEMIC_POLICY',
        requestedById: 'usr-reg-001',
        requestedByName: 'H. Oduor',
        campusName: 'Nairobi Main Campus',
        status: 'PENDING',
        createdAt: '2026-02-14T11:30:00.000Z',
      },
    ],
    tasks: [
      {
        id: 'tsk-seed-adm-1',
        staffId: 'usr-admin-001',
        role: 'ADMIN',
        title: 'Review pending institutional workflow approvals',
        description: 'Verify campus lab schedule extension and academic calendar addendum.',
        dueAt: '2026-11-20',
        status: 'PENDING',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'tsk-seed-hod-1',
        staffId: 'usr-hod-001',
        role: 'HOD',
        title: 'Review Computing Lab practical examination schedule',
        description: 'Inspect ICT 2101 / AI 3102 draft submitted by Eng. Peter Kamau Njoroge.',
        dueAt: '2026-11-18',
        status: 'URGENT',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'tsk-seed-lec-1',
        staffId: 'usr-lecturer-kamau',
        role: 'LECTURER',
        title: 'Finalize ICT 2101 continuous assessment marks',
        description: 'Verify CAT 1 & CAT 2 moderation entries for Nairobi Main Cohort.',
        dueAt: '2026-11-19',
        status: 'IN_PROGRESS',
        createdAt: now,
        updatedAt: now,
      },
    ],
    staffAuditLogs: [
      {
        id: 'sal-1',
        actorId: 'usr-principal-001',
        actorName: 'Dr. Samuel Karanja',
        actorRole: 'PRINCIPAL',
        action: 'POLICY_ISSUED',
        description: 'Issued TVETA Quality Assurance & Academic Calendar Charter 2026 (HCA/DOC/2026/000001).',
        departmentId: 'dept-principal',
        campusId: 'cmp-nairobi',
        isConfidential: false,
        createdAt: '2026-02-01T10:00:00.000Z',
      },
      {
        id: 'sal-2',
        actorId: 'usr-welfare',
        actorName: 'L. Wambui',
        actorRole: 'STUDENT_AFFAIRS',
        action: 'WELFARE_CASE_LOGGED',
        description: 'Recorded confidential student counselling assessment note (SWL-2026-04).',
        departmentId: 'dept-welfare',
        campusId: 'cmp-nairobi',
        isConfidential: true,
        confidentialScope: 'WELFARE_COUNSELLING',
        createdAt: '2026-02-10T11:05:00.000Z',
      },
    ],
    documentCategories: INITIAL_DOCUMENT_CATEGORIES.map((c) => ({ ...c, allowedMimeTypes: [...c.allowedMimeTypes] })),
    documents: [sampleDoc1, sampleDoc2, sampleDoc3],
    documentVersions: [
      {
        id: 'ver-seed-1',
        documentId: 'doc-seed-001',
        versionNumber: 1,
        title: sampleDoc1.title,
        subjectLine: sampleDoc1.subjectLine,
        bodyContent: sampleDoc1.bodyContent,
        metadataFields: sampleDoc1.metadataFields,
        editedById: sampleDoc1.createdById,
        editedByName: sampleDoc1.createdByName,
        changeNote: 'Initial approved edition',
        createdAt: sampleDoc1.createdAt,
      },
      {
        id: 'ver-seed-2',
        documentId: 'doc-seed-002',
        versionNumber: 1,
        title: sampleDoc2.title,
        subjectLine: sampleDoc2.subjectLine,
        bodyContent: sampleDoc2.bodyContent,
        metadataFields: sampleDoc2.metadataFields,
        editedById: sampleDoc2.createdById,
        editedByName: sampleDoc2.createdByName,
        changeNote: 'Initial confidential draft',
        createdAt: sampleDoc2.createdAt,
      },
      {
        id: 'ver-seed-3',
        documentId: 'doc-seed-003',
        versionNumber: 1,
        title: sampleDoc3.title,
        subjectLine: sampleDoc3.subjectLine,
        bodyContent: sampleDoc3.bodyContent,
        metadataFields: sampleDoc3.metadataFields,
        editedById: sampleDoc3.createdById,
        editedByName: sampleDoc3.createdByName,
        changeNote: 'Submitted for department review',
        createdAt: sampleDoc3.createdAt,
      },
    ],
    documentAttachments: [],
    documentPermissions: [],
    documentApprovals: [
      {
        id: 'app-seed-1',
        documentId: 'doc-seed-001',
        stepOrder: 1,
        reviewerId: 'usr-principal-001',
        reviewerName: 'Dr. Samuel Karanja',
        reviewerRole: 'PRINCIPAL',
        status: 'APPROVED',
        comment: 'Approved for institutional publication.',
        decidedAt: '2026-02-01T09:50:00.000Z',
        createdAt: '2026-01-29T10:00:00.000Z',
      },
      {
        id: 'app-seed-3',
        documentId: 'doc-seed-003',
        stepOrder: 1,
        reviewerId: 'usr-hod-001',
        reviewerName: 'Dr. Margaret Wambui',
        reviewerRole: 'HOD',
        status: 'PENDING',
        comment: null,
        decidedAt: null,
        createdAt: '2026-02-14T08:30:00.000Z',
      },
    ],
    documentComments: [
      {
        id: 'dcmt-seed-1',
        documentId: 'doc-seed-003',
        authorId: 'usr-hod-001',
        authorName: 'Dr. Margaret Wambui',
        authorRole: 'HOD',
        body: 'Confirm lab workstation count before final Examinations Office sign-off.',
        isInternal: true,
        createdAt: '2026-02-14T09:15:00.000Z',
      },
    ],
    documentRecipients: [],
    documentSignatures: [
      {
        id: 'sig-seed-1',
        documentId: 'doc-seed-001',
        signerId: 'usr-principal-001',
        signerName: 'Dr. Samuel Karanja',
        signerTitle: 'College Principal',
        signatureTitle: 'Authorized Institutional Signatory',
        signatureDigest: 'SIG-HCA-0001-94F2A8C1',
        signedAt: '2026-02-01T09:55:00.000Z',
      },
    ],
    documentTemplates: SEED_TEMPLATES,
    documentAuditLogs: [
      {
        id: 'daud-1',
        documentId: 'doc-seed-001',
        actorId: 'usr-principal-001',
        actorName: 'Dr. Samuel Karanja',
        actorRole: 'PRINCIPAL',
        action: 'DOCUMENT_ISSUED',
        detail: 'Issued official reference HCA/DOC/2026/000001 after independent approval and signature.',
        createdAt: '2026-02-01T10:00:00.000Z',
      },
      {
        id: 'daud-2',
        documentId: 'doc-seed-003',
        actorId: 'usr-lecturer-kamau',
        actorName: 'Eng. Peter Kamau Njoroge',
        actorRole: 'LECTURER',
        action: 'DOCUMENT_SUBMITTED',
        detail: 'Submitted practical exam schedule draft to HOD (Dr. Margaret Wambui).',
        createdAt: '2026-02-14T08:30:00.000Z',
      },
    ],
    documentRetentionPolicies: INITIAL_DOCUMENT_CATEGORIES.map((cat) => ({
      id: `ret-${cat.code.toLowerCase()}`,
      categoryCode: cat.code,
      moduleKey: cat.moduleKey,
      retentionDays: cat.retentionDays,
      actionAfterExpiry: cat.retentionDays >= 18250 ? ('ARCHIVE' as const) : ('REVIEW' as const),
      odpcBasis: cat.odpcBasis,
      active: cat.active,
      updatedById: 'usr-admin-001',
      updatedAt: now,
    })),
    documentRequests: [
      {
        id: 'dreq-seed-001',
        requestNumber: 'HCA/DREQ/2026/0001',
        targetUserId: 'acc-stu-001',
        targetUserName: 'Brian Kiprop Mutai',
        targetRegNo: 'HCA/STU/2026/0001',
        targetRole: 'STUDENT',
        requestedById: 'usr-reg-001',
        requestedByName: 'H. Oduor',
        requestedByRole: 'REGISTRAR',
        categoryCode: 'STUDENT_REGISTRATION_RECORD',
        moduleKey: 'STUDENT',
        title: 'Signed Trimester 2 Unit Registration Confirmation Form',
        instructions: 'Upload your signed Trimester 2 registration confirmation and national ID copy for academic registry audit.',
        dueDate: '2026-12-05',
        status: 'OPEN',
        fulfilledDocumentId: null,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'dreq-seed-002',
        requestNumber: 'HCA/DREQ/2026/0002',
        targetUserId: 'usr-lecturer-kamau',
        targetUserName: 'Eng. Peter Kamau Njoroge',
        targetRegNo: 'HCA/STAFF/2026/004',
        targetRole: 'LECTURER',
        requestedById: 'usr-hod-001',
        requestedByName: 'Dr. Margaret Wambui',
        requestedByRole: 'HOD',
        categoryCode: 'SCHEME_OF_WORK',
        moduleKey: 'LECTURER',
        title: 'Trimester 3 Scheme of Work — ICT 2101',
        instructions: 'Submit approved Scheme of Work prior to Week 1 lecture commencement.',
        dueDate: '2026-12-01',
        status: 'OPEN',
        fulfilledDocumentId: null,
        createdAt: now,
        updatedAt: now,
      },
    ],
    registrations: [
      {
        id: 'reg-seed-stu-001',
        registrationNumber: 'HCA/STU/2026/0001',
        category: 'STUDENT',
        subType: 'REGULAR_STUDENT',
        status: 'ACTIVATED',
        fullName: 'Brian Kiprop Mutai',
        email: 'bmutai@student.hitech.ac.ke',
        phone: '+254712345678',
        gender: 'Male',
        dateOfBirth: '2004-05-14',
        nationality: 'Kenyan',
        identificationNumberMasked: '****4821',
        identificationNumberHash: 'seed-hash-stu-001',
        identificationType: 'NATIONAL_ID',
        campusId: 'cmp-nairobi',
        campusName: 'Nairobi Main Campus',
        departmentId: 'dept-computing',
        departmentName: 'School of Computing & Informatics',
        userAccountId: 'acc-stu-001',
        accountStatus: 'CREATED',
        accountCreatedAt: '2026-01-14T10:00:00.000Z',
        collegeRecordId: 'stu-001',
        collegeRecordStatus: 'ENROLLED',
        portalAccessStatus: 'ACTIVATED',
        proposedRole: 'STUDENT',
        assignedRole: 'STUDENT',
        assignedPermissions: ['student.portal.access', 'student.units.register'],
        studentDetails: {
          programme: 'Diploma in Information Communication Technology',
          intake: 'January 2026 Intake',
          studyMode: 'FULL_TIME',
          previousInstitution: 'Kapsabet Boys High School',
          previousQualification: 'KCSE Certificate',
          previousGrade: 'B-',
          guardianName: 'Josephat Mutai',
          guardianPhone: '+254722111333',
          guardianEmail: 'jmutai@example.co.ke',
          guardianRelationship: 'Father',
          feeCategory: 'SELF_SPONSORED',
          sponsorshipReference: 'SELF-2026-001',
        },
        documents: [
          { docType: 'National ID Copy', fileName: 'brian_id.pdf', mimeType: 'application/pdf', sizeBytes: 245000, verified: true },
          { docType: 'KCSE Certificate', fileName: 'kcse_slip.pdf', mimeType: 'application/pdf', sizeBytes: 412000, verified: true },
        ],
        odpcConsentAccepted: true,
        odpcConsentTimestamp: '2026-01-13T09:15:00.000Z',
        duplicateFlag: false,
        duplicateNotes: null,
        reviewerComment: 'Verified against KNEC/KUCCPS admission bundle.',
        createdById: 'usr-adm-001',
        createdByName: 'Alice Mutua',
        createdByRole: 'ADMISSIONS_OFFICER',
        submittedAt: '2026-01-13T09:20:00.000Z',
        reviewedById: 'usr-reg-001',
        reviewedByName: 'H. Oduor',
        reviewedAt: '2026-01-14T09:50:00.000Z',
        approvedById: 'usr-reg-001',
        approvedByName: 'H. Oduor',
        approvedAt: '2026-01-14T10:00:00.000Z',
        activatedAt: '2026-01-15T08:00:00.000Z',
        createdAt: '2026-01-13T09:15:00.000Z',
        updatedAt: '2026-01-15T08:00:00.000Z',
      },
      {
        id: 'reg-seed-stu-002',
        registrationNumber: null,
        category: 'STUDENT',
        subType: 'REGULAR_STUDENT',
        status: 'SUBMITTED',
        fullName: 'Mercy Chelangat Too',
        email: 'mchelangat@applicant.hitech.ac.ke',
        phone: '+254723889900',
        gender: 'Female',
        dateOfBirth: '2005-09-21',
        nationality: 'Kenyan',
        identificationNumberMasked: '****9032',
        identificationNumberHash: 'seed-hash-stu-002',
        identificationType: 'NATIONAL_ID',
        campusId: 'cmp-westlands',
        campusName: 'Westlands Technology Park Campus',
        departmentId: 'dept-computing',
        departmentName: 'School of Computing & Informatics',
        userAccountId: null,
        accountStatus: 'NOT_CREATED',
        accountCreatedAt: null,
        collegeRecordId: null,
        collegeRecordStatus: 'PENDING_VERIFICATION',
        portalAccessStatus: 'INACTIVE',
        proposedRole: 'STUDENT',
        assignedRole: null,
        assignedPermissions: [],
        studentDetails: {
          programme: 'Diploma in Software Engineering & Cloud Systems',
          intake: 'September 2026 Intake',
          studyMode: 'FULL_TIME',
          previousInstitution: 'Moi Girls Eldoret',
          previousQualification: 'KCSE Certificate',
          previousGrade: 'B+',
          guardianName: 'Esther Too',
          guardianPhone: '+254733445566',
          guardianEmail: 'etoo@example.co.ke',
          guardianRelationship: 'Mother',
          feeCategory: 'HELB_LOAN',
          sponsorshipReference: 'HELB-2026-7712',
        },
        documents: [
          { docType: 'National ID Copy', fileName: 'mercy_id.pdf', mimeType: 'application/pdf', sizeBytes: 198000, verified: true },
          { docType: 'KCSE Certificate', fileName: 'mercy_kcse.pdf', mimeType: 'application/pdf', sizeBytes: 318000, verified: false },
        ],
        odpcConsentAccepted: true,
        odpcConsentTimestamp: '2026-02-12T10:15:00.000Z',
        duplicateFlag: false,
        duplicateNotes: null,
        reviewerComment: null,
        createdById: 'usr-adm-001',
        createdByName: 'Alice Mutua',
        createdByRole: 'ADMISSIONS_OFFICER',
        submittedAt: '2026-02-12T10:20:00.000Z',
        reviewedById: null,
        reviewedByName: null,
        reviewedAt: null,
        approvedById: null,
        approvedByName: null,
        approvedAt: null,
        activatedAt: null,
        createdAt: '2026-02-12T10:15:00.000Z',
        updatedAt: '2026-02-12T10:20:00.000Z',
      },
      {
        id: 'reg-seed-stf-001',
        registrationNumber: null,
        category: 'STAFF',
        subType: 'LECTURER',
        status: 'SUBMITTED',
        fullName: 'Dr. Dennis Omondi Otieno',
        email: 'domondi@hitech.ac.ke',
        phone: '+254719442211',
        gender: 'Male',
        dateOfBirth: '1988-03-11',
        nationality: 'Kenyan',
        identificationNumberMasked: '****3317',
        identificationNumberHash: 'seed-hash-stf-001',
        identificationType: 'NATIONAL_ID',
        campusId: 'cmp-nairobi',
        campusName: 'Nairobi Main Campus',
        departmentId: 'dept-computing',
        departmentName: 'School of Computing & Informatics',
        userAccountId: null,
        accountStatus: 'NOT_CREATED',
        accountCreatedAt: null,
        collegeRecordId: null,
        collegeRecordStatus: 'PENDING_VERIFICATION',
        portalAccessStatus: 'INACTIVE',
        proposedRole: 'LECTURER',
        assignedRole: null,
        assignedPermissions: [],
        staffDetails: {
          employeeType: 'LECTURER',
          jobTitle: 'Senior Lecturer in Cybersecurity',
          supervisorName: 'Dr. Margaret Wambui (HOD)',
          contractType: 'FIXED_TERM',
          startDate: '2026-09-01',
          endDate: '2029-08-31',
          highestQualification: 'PhD Computer Science',
          specialization: 'Network Forensics & Applied Cryptography',
          emergencyContactName: 'Lilian Otieno',
          emergencyContactPhone: '+254720554433',
          teachingUnitsRequested: ['SEC 3201 · Network Forensics'],
          compensationBandConfidential: 'Scale L4 (HR & Principal Only)',
        },
        documents: [
          { docType: 'Signed Appointment Letter', fileName: 'appointment_draft.pdf', mimeType: 'application/pdf', sizeBytes: 512000, verified: true },
          { docType: 'Academic Transcripts', fileName: 'phd_cert.pdf', mimeType: 'application/pdf', sizeBytes: 820000, verified: true },
        ],
        odpcConsentAccepted: true,
        odpcConsentTimestamp: '2026-02-13T11:00:00.000Z',
        duplicateFlag: false,
        duplicateNotes: null,
        reviewerComment: null,
        createdById: 'usr-hr-primary',
        createdByName: 'Beatrice Wanjiku Mwangi',
        createdByRole: 'HR',
        submittedAt: '2026-02-13T11:05:00.000Z',
        reviewedById: null,
        reviewedByName: null,
        reviewedAt: null,
        approvedById: null,
        approvedByName: null,
        approvedAt: null,
        activatedAt: null,
        createdAt: '2026-02-13T11:00:00.000Z',
        updatedAt: '2026-02-13T11:05:00.000Z',
      },
      {
        id: 'reg-seed-par-001',
        registrationNumber: 'HCA/PAR/2026/0001',
        category: 'PARENT',
        subType: 'GUARDIAN',
        status: 'INVITED',
        fullName: 'Josephat Mutai',
        email: 'jmutai@example.co.ke',
        phone: '+254722111333',
        gender: 'Male',
        dateOfBirth: '1976-08-03',
        nationality: 'Kenyan',
        identificationNumberMasked: '****7104',
        identificationNumberHash: 'seed-hash-par-001',
        identificationType: 'NATIONAL_ID',
        campusId: 'cmp-nairobi',
        campusName: 'Nairobi Main Campus',
        departmentId: 'dept-welfare',
        departmentName: 'Student Welfare & Campus Life',
        userAccountId: 'acc-par-001',
        accountStatus: 'CREATED',
        accountCreatedAt: '2026-02-05T14:00:00.000Z',
        collegeRecordId: 'par-001',
        collegeRecordStatus: 'ENROLLED',
        portalAccessStatus: 'INVITED',
        proposedRole: 'PARENT',
        assignedRole: 'PARENT',
        assignedPermissions: ['parent.portal.view_linked_student'],
        otherDetails: {
          linkedStudentNumber: 'HCA/STU/2026/0001',
          linkedStudentName: 'Brian Kiprop Mutai',
          relationshipToStudent: 'Father',
          relationshipVerified: true,
        },
        documents: [
          { docType: 'Guardian National ID', fileName: 'guardian_id.pdf', mimeType: 'application/pdf', sizeBytes: 185000, verified: true },
        ],
        odpcConsentAccepted: true,
        odpcConsentTimestamp: '2026-02-04T09:00:00.000Z',
        duplicateFlag: false,
        duplicateNotes: null,
        reviewerComment: 'Guardian relationship verified by Student Affairs.',
        createdById: 'usr-welfare',
        createdByName: 'L. Wambui',
        createdByRole: 'STUDENT_AFFAIRS',
        submittedAt: '2026-02-04T09:10:00.000Z',
        reviewedById: 'usr-reg-001',
        reviewedByName: 'H. Oduor',
        reviewedAt: '2026-02-05T13:55:00.000Z',
        approvedById: 'usr-reg-001',
        approvedByName: 'H. Oduor',
        approvedAt: '2026-02-05T14:00:00.000Z',
        activatedAt: null,
        createdAt: '2026-02-04T09:00:00.000Z',
        updatedAt: '2026-02-05T14:15:00.000Z',
      },
      {
        id: 'reg-seed-ctr-001',
        registrationNumber: 'HCA/CTR/2026/0001',
        category: 'CONTRACTOR',
        subType: 'IT_VENDOR',
        status: 'APPROVED',
        fullName: 'Samuel Mwangi (Apex Fiber Systems)',
        email: 'smwangi@apexfiber.co.ke',
        phone: '+254701998877',
        gender: 'Male',
        dateOfBirth: '1984-11-19',
        nationality: 'Kenyan',
        identificationNumberMasked: '****6219',
        identificationNumberHash: 'seed-hash-ctr-001',
        identificationType: 'NATIONAL_ID',
        campusId: 'cmp-westlands',
        campusName: 'Westlands Technology Park Campus',
        departmentId: 'dept-procurement',
        departmentName: 'Procurement & Tendering',
        userAccountId: 'acc-ctr-001',
        accountStatus: 'CREATED',
        accountCreatedAt: '2026-02-11T15:00:00.000Z',
        collegeRecordId: 'ctr-001',
        collegeRecordStatus: 'ENROLLED',
        portalAccessStatus: 'INACTIVE',
        proposedRole: 'CONTRACTOR',
        assignedRole: 'CONTRACTOR',
        assignedPermissions: ['contractor.workorders.view'],
        otherDetails: {
          organizationName: 'Apex Fiber Systems Ltd',
          contractOrMouRef: 'LPO-2026-0419',
          departmentSponsor: 'ICT Infrastructure & Help Desk',
          accessExpiryDate: '2026-12-31',
        },
        documents: [
          { docType: 'Signed SLA / Contract', fileName: 'apex_sla.pdf', mimeType: 'application/pdf', sizeBytes: 420000, verified: true },
        ],
        odpcConsentAccepted: true,
        odpcConsentTimestamp: '2026-02-10T08:00:00.000Z',
        duplicateFlag: false,
        duplicateNotes: null,
        reviewerComment: 'Approved with strict campus expiry date.',
        createdById: 'usr-proc-001',
        createdByName: 'E. Chebet',
        createdByRole: 'PROCUREMENT_OFFICER',
        submittedAt: '2026-02-10T08:30:00.000Z',
        reviewedById: 'usr-principal-001',
        reviewedByName: 'Dr. Samuel Karanja',
        reviewedAt: '2026-02-11T14:50:00.000Z',
        approvedById: 'usr-principal-001',
        approvedByName: 'Dr. Samuel Karanja',
        approvedAt: '2026-02-11T15:00:00.000Z',
        activatedAt: null,
        createdAt: '2026-02-10T08:00:00.000Z',
        updatedAt: '2026-02-11T15:00:00.000Z',
      },
      {
        id: 'reg-seed-gst-001',
        registrationNumber: null,
        category: 'GUEST',
        subType: 'EXTERNAL_EXAMINER',
        status: 'DRAFT',
        fullName: 'Prof. Esther Njeri Kariuki',
        email: 'ekariuki@external-board.org',
        phone: '+254734112233',
        gender: 'Female',
        dateOfBirth: '1970-06-12',
        nationality: 'Kenyan',
        identificationNumberMasked: '****5508',
        identificationNumberHash: 'seed-hash-gst-001',
        identificationType: 'NATIONAL_ID',
        campusId: 'cmp-nairobi',
        campusName: 'Nairobi Main Campus',
        departmentId: 'dept-reception',
        departmentName: 'Front Office & Client Services',
        userAccountId: null,
        accountStatus: 'NOT_CREATED',
        accountCreatedAt: null,
        collegeRecordId: null,
        collegeRecordStatus: 'UNENROLLED',
        portalAccessStatus: 'INACTIVE',
        proposedRole: 'GUEST',
        assignedRole: null,
        assignedPermissions: [],
        otherDetails: {
          hostStaffName: 'H. Oduor (Chief Academic Registrar)',
          visitPurpose: 'TVETA External Moderation Review',
          accessExpiryDate: '2026-11-30',
          visitorBadgeCode: 'GST-TEMP-204',
        },
        documents: [],
        odpcConsentAccepted: true,
        odpcConsentTimestamp: '2026-02-14T07:45:00.000Z',
        duplicateFlag: false,
        duplicateNotes: null,
        reviewerComment: null,
        createdById: 'usr-rec-001',
        createdByName: 'S. Akinyi',
        createdByRole: 'RECEPTIONIST',
        submittedAt: null,
        reviewedById: null,
        reviewedByName: null,
        reviewedAt: null,
        approvedById: null,
        approvedByName: null,
        approvedAt: null,
        activatedAt: null,
        createdAt: '2026-02-14T07:45:00.000Z',
        updatedAt: '2026-02-14T07:45:00.000Z',
      },
    ],
    activationInvitations: [
      {
        id: 'inv-seed-par-001',
        registrationId: 'reg-seed-par-001',
        email: 'jmutai@example.co.ke',
        fullName: 'Josephat Mutai',
        category: 'PARENT',
        assignedRole: 'PARENT',
        tokenHash: '1b8b4e386d4234a5d2219a7fd5e3e1c9f62f2c3f059c5b2b6b8d0c41e18a2a19',
        tokenHint: '****AR01',
        status: 'PENDING',
        sentById: 'usr-reg-001',
        sentByName: 'H. Oduor',
        expiresAt: '2027-12-31T23:59:59.000Z',
        usedAt: null,
        createdAt: '2026-02-05T14:15:00.000Z',
      },
    ],
    registrationAuditLogs: [
      {
        id: 'raud-1',
        registrationId: 'reg-seed-stu-001',
        actorId: 'usr-reg-001',
        actorName: 'H. Oduor',
        actorRole: 'REGISTRAR',
        action: 'REGISTRATION_APPROVED',
        category: 'STUDENT',
        detail: 'Approved student registration and allocated HCA/STU/2026/0001.',
        isConfidential: false,
        createdAt: '2026-01-14T10:00:00.000Z',
      },
      {
        id: 'raud-2',
        registrationId: 'reg-seed-par-001',
        actorId: 'usr-reg-001',
        actorName: 'H. Oduor',
        actorRole: 'REGISTRAR',
        action: 'INVITATION_SENT',
        category: 'PARENT',
        detail: 'Dispatched single-use portal activation invitation for parent HCA/PAR/2026/0001.',
        isConfidential: false,
        createdAt: '2026-02-05T14:15:00.000Z',
      },
      {
        id: 'raud-3',
        registrationId: 'reg-seed-stf-001',
        actorId: 'usr-hr-primary',
        actorName: 'Beatrice Wanjiku Mwangi',
        actorRole: 'HR',
        action: 'REGISTRATION_SUBMITTED',
        category: 'STAFF',
        detail: 'Submitted staff onboarding file for Dr. Dennis Omondi Otieno (awaiting independent Principal approval).',
        isConfidential: true,
        createdAt: '2026-02-13T11:05:00.000Z',
      },
    ],
    websiteDepartments: SEED_WEBSITE_DEPARTMENTS.map((d) => ({ ...d })),
    websiteStaffProfiles: SEED_WEBSITE_STAFF.map((s) => ({ ...s })),
    departmentStaffAssignments: SEED_DEPARTMENT_ASSIGNMENTS.map((a) => ({ ...a })),
    websiteAuditLogs: SEED_WEBSITE_AUDIT_LOGS.map((l) => ({ ...l })),
    admissionApplications: SEED_ADMISSION_APPLICATIONS.map((a) => ({ ...a })),
    newsletterSubscribers: [],
    cookieConsentAudits: [],
    ...createTeachingModuleSeed(),
    ...(() => {
      const eventsSeed = createEventsModuleSeed();
      return {
        collegeEvents: eventsSeed.collegeEvents,
        collegeEventSchedules: eventsSeed.collegeEventSchedules,
        collegeEventSpeakers: eventsSeed.collegeEventSpeakers,
        collegeEventRegistrations: eventsSeed.collegeEventRegistrations,
        collegeEventVenues: eventsSeed.collegeEventVenues,
        collegeEventPayments: eventsSeed.collegeEventPayments,
        collegeEventInvitations: eventsSeed.collegeEventInvitations,
        collegeEventFeedbacks: eventsSeed.collegeEventFeedbacks,
        collegeEventCertificates: eventsSeed.collegeEventCertificates,
        collegeEventMedia: eventsSeed.collegeEventMedia,
        collegeEventNotifications: eventsSeed.collegeEventNotifications,
        collegeEventAuditLogs: eventsSeed.collegeEventAuditLogs,
        eventSettings: eventsSeed.eventSettings,
        ...createSecureExamSeed(),
        ...createFinanceModuleSeed(),
        certificationState: createCertificationSeed(),
        ...createQrModuleSeed(),
      };
    })(),
  };
}

let cachedDb: PortalDatabase | null = null;

function ensureDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function hydrateDatabaseDefaults(loaded: Partial<PortalDatabase>): PortalDatabase {
  const seed = createSeedDatabase();
  const baseStaff = Array.isArray(loaded.staffAccounts) ? loaded.staffAccounts : seed.staffAccounts;
  const mergedStaff = baseStaff.map((acc) => {
    const rolePerms = ROLE_TO_STAFF_PERMISSIONS[acc.role] ?? [];
    const existingSet = new Set(acc.permissions || []);
    for (const perm of rolePerms) {
      if (perm !== 'teaching.evidence.view_restricted' || acc.role !== 'ADMIN') {
        existingSet.add(perm);
      }
    }
    const roleDocPerms = ROLE_DOCUMENT_PERMISSIONS[acc.role] ?? [];
    const existingDocSet = new Set(acc.documentPermissions || []);
    for (const docPerm of roleDocPerms) {
      existingDocSet.add(docPerm);
    }
    return {
      ...acc,
      permissions: Array.from(existingSet),
      documentPermissions: Array.from(existingDocSet),
    };
  });
  for (const sAcc of seed.staffAccounts) {
    if (!mergedStaff.some((m) => m.id === sAcc.id)) {
      mergedStaff.push(sAcc);
    }
  }
  return {
    ...seed,
    ...loaded,
    staffAccounts: mergedStaff,
    sequences: {
      ...seed.sequences,
      ...(loaded.sequences ?? {}),
      registrationSeq: {
        ...seed.sequences.registrationSeq,
        ...(loaded.sequences?.registrationSeq ?? {}),
      },
    },
    programmes: Array.isArray(loaded.programmes) ? loaded.programmes : seed.programmes,
    intakes: Array.isArray(loaded.intakes) ? loaded.intakes : seed.intakes,
    registrations: Array.isArray(loaded.registrations) ? loaded.registrations : seed.registrations,
    activationInvitations: Array.isArray(loaded.activationInvitations)
      ? loaded.activationInvitations
      : seed.activationInvitations,
    registrationAuditLogs: Array.isArray(loaded.registrationAuditLogs)
      ? loaded.registrationAuditLogs
      : seed.registrationAuditLogs,
    websiteDepartments: Array.isArray(loaded.websiteDepartments)
      ? loaded.websiteDepartments
      : seed.websiteDepartments,
    websiteStaffProfiles: Array.isArray(loaded.websiteStaffProfiles)
      ? loaded.websiteStaffProfiles
      : seed.websiteStaffProfiles,
    departmentStaffAssignments: Array.isArray(loaded.departmentStaffAssignments)
      ? loaded.departmentStaffAssignments
      : seed.departmentStaffAssignments,
    websiteAuditLogs: Array.isArray(loaded.websiteAuditLogs)
      ? loaded.websiteAuditLogs
      : seed.websiteAuditLogs,
    admissionApplications: Array.isArray(loaded.admissionApplications)
      ? loaded.admissionApplications
      : seed.admissionApplications,
    newsletterSubscribers: Array.isArray(loaded.newsletterSubscribers)
      ? loaded.newsletterSubscribers
      : seed.newsletterSubscribers,
    cookieConsentAudits: Array.isArray(loaded.cookieConsentAudits)
      ? loaded.cookieConsentAudits
      : seed.cookieConsentAudits,
    teachingTimetableSlots: Array.isArray(loaded.teachingTimetableSlots)
      ? loaded.teachingTimetableSlots
      : seed.teachingTimetableSlots,
    teachingDocuments: Array.isArray(loaded.teachingDocuments)
      ? loaded.teachingDocuments
      : seed.teachingDocuments,
    teachingDocumentVersions: Array.isArray(loaded.teachingDocumentVersions)
      ? loaded.teachingDocumentVersions
      : seed.teachingDocumentVersions,
    teachingDocumentApprovals: Array.isArray(loaded.teachingDocumentApprovals)
      ? loaded.teachingDocumentApprovals
      : seed.teachingDocumentApprovals,
    schemesOfWork: Array.isArray(loaded.schemesOfWork)
      ? loaded.schemesOfWork
      : seed.schemesOfWork,
    attendanceSessions: Array.isArray(loaded.attendanceSessions)
      ? loaded.attendanceSessions
      : seed.attendanceSessions,
    attendanceCorrections: Array.isArray(loaded.attendanceCorrections)
      ? loaded.attendanceCorrections
      : seed.attendanceCorrections,
    lessonDeliveryRecords: Array.isArray(loaded.lessonDeliveryRecords)
      ? loaded.lessonDeliveryRecords
      : seed.lessonDeliveryRecords,
    lessonObservations: Array.isArray(loaded.lessonObservations)
      ? loaded.lessonObservations
      : seed.lessonObservations,
    studentAbsenceCases: Array.isArray(loaded.studentAbsenceCases)
      ? loaded.studentAbsenceCases
      : seed.studentAbsenceCases,
    absenceExplanations: Array.isArray(loaded.absenceExplanations)
      ? loaded.absenceExplanations
      : seed.absenceExplanations,
    absenceEvidence: Array.isArray(loaded.absenceEvidence)
      ? loaded.absenceEvidence
      : seed.absenceEvidence,
    absenceReviews: Array.isArray(loaded.absenceReviews)
      ? loaded.absenceReviews
      : seed.absenceReviews,
    absenceEscalations: Array.isArray(loaded.absenceEscalations)
      ? loaded.absenceEscalations
      : seed.absenceEscalations,
    catchUpLessons: Array.isArray(loaded.catchUpLessons)
      ? loaded.catchUpLessons
      : seed.catchUpLessons,
    academicInterventions: Array.isArray(loaded.academicInterventions)
      ? loaded.academicInterventions
      : seed.academicInterventions,
    attendancePolicy: loaded.attendancePolicy
      ? { ...seed.attendancePolicy, ...loaded.attendancePolicy }
      : seed.attendancePolicy,
    attendanceAlerts: Array.isArray(loaded.attendanceAlerts)
      ? loaded.attendanceAlerts
      : seed.attendanceAlerts,
    teachingAuditLogs: Array.isArray(loaded.teachingAuditLogs)
      ? loaded.teachingAuditLogs
      : seed.teachingAuditLogs,
    collegeEvents: (Array.isArray(loaded.collegeEvents) ? loaded.collegeEvents : seed.collegeEvents).map(
      (ev, idx) => ({
        ...ev,
        eventCode: ev.eventCode || `HTE-2026-${String(idx + 1).padStart(3, '0')}`,
        endDate: ev.endDate || ev.eventDate,
        timezone: ev.timezone || 'Africa/Nairobi',
        isMultiDay: ev.isMultiDay ?? false,
        recurrencePattern: ev.recurrencePattern || ('NONE' as const),
        campus: ev.campus || 'Nairobi Main Campus',
        venueId: ev.venueId ?? null,
        building: ev.building ?? '',
        room: ev.room ?? '',
        mapsLink: ev.mapsLink ?? '',
        onlinePlatform: ev.onlinePlatform ?? '',
        accessibilityInfo: ev.accessibilityInfo ?? '',
        parkingInfo: ev.parkingInfo ?? '',
        showContactPhonePublicly: ev.showContactPhonePublicly ?? true,
        language: ev.language || 'English',
        tags: Array.isArray(ev.tags) ? ev.tags : [],
        visibility: ev.visibility || ('PUBLIC' as const),
        waitlistCapacity: ev.waitlistCapacity ?? 25,
        checkedOutCount: ev.checkedOutCount ?? 0,
        registrationOpenDate: ev.registrationOpenDate || ev.createdAt || '2026-01-01T08:00:00.000Z',
        studentFeeAmount: ev.studentFeeAmount ?? (ev.isPaid ? Math.round((ev.feeAmount || 0) * 0.5) : 0),
        reminderHours: Array.isArray(ev.reminderHours) ? ev.reminderHours : [24, 2],
        confirmationMessage: ev.confirmationMessage ?? '',
        certificateEnabled: ev.certificateEnabled ?? false,
        certificateType: ev.certificateType || 'Certificate of Participation',
        certificateMinAttendance: ev.certificateMinAttendance ?? true,
        feedbackEnabled: ev.feedbackEnabled ?? true,
      })
    ),
    collegeEventSchedules: (Array.isArray(loaded.collegeEventSchedules)
      ? loaded.collegeEventSchedules
      : seed.collegeEventSchedules
    ).map((sc) => ({
      ...sc,
      dayNumber: sc.dayNumber ?? 1,
    })),
    collegeEventSpeakers: (Array.isArray(loaded.collegeEventSpeakers)
      ? loaded.collegeEventSpeakers
      : seed.collegeEventSpeakers
    ).map((sp) => ({
      ...sp,
      speakerRole: sp.speakerRole || ('Guest Speaker' as const),
      confirmationStatus: sp.confirmationStatus || ('CONFIRMED' as const),
    })),
    collegeEventRegistrations: (Array.isArray(loaded.collegeEventRegistrations)
      ? loaded.collegeEventRegistrations
      : seed.collegeEventRegistrations
    ).map((reg) => ({
      ...reg,
      ticketType: reg.ticketType || 'General Admission',
      paymentStatus: reg.paymentStatus || ('PAID' as const),
      amountDue: reg.amountDue ?? 0,
      amountPaid: reg.amountPaid ?? 0,
      checkedOut: reg.checkedOut ?? false,
      checkedOutAt: reg.checkedOutAt ?? null,
      organiserNotes: reg.organiserNotes ?? '',
      certificateCode: reg.certificateCode ?? null,
    })),
    collegeEventVenues: Array.isArray(loaded.collegeEventVenues)
      ? loaded.collegeEventVenues
      : seed.collegeEventVenues,
    collegeEventPayments: Array.isArray(loaded.collegeEventPayments)
      ? loaded.collegeEventPayments
      : seed.collegeEventPayments,
    collegeEventInvitations: Array.isArray(loaded.collegeEventInvitations)
      ? loaded.collegeEventInvitations
      : seed.collegeEventInvitations,
    collegeEventFeedbacks: Array.isArray(loaded.collegeEventFeedbacks)
      ? loaded.collegeEventFeedbacks
      : seed.collegeEventFeedbacks,
    collegeEventCertificates: Array.isArray(loaded.collegeEventCertificates)
      ? loaded.collegeEventCertificates
      : seed.collegeEventCertificates,
    collegeEventMedia: Array.isArray(loaded.collegeEventMedia)
      ? loaded.collegeEventMedia
      : seed.collegeEventMedia,
    collegeEventNotifications: Array.isArray(loaded.collegeEventNotifications)
      ? loaded.collegeEventNotifications
      : seed.collegeEventNotifications,
    collegeEventAuditLogs: Array.isArray(loaded.collegeEventAuditLogs)
      ? loaded.collegeEventAuditLogs
      : seed.collegeEventAuditLogs,
    eventSettings: loaded.eventSettings
      ? { ...seed.eventSettings, ...loaded.eventSettings }
      : seed.eventSettings,
    secureExamDefinitions: Array.isArray(loaded.secureExamDefinitions)
      ? loaded.secureExamDefinitions
      : seed.secureExamDefinitions,
    secureExamSessions: Array.isArray(loaded.secureExamSessions)
      ? loaded.secureExamSessions
      : seed.secureExamSessions,
    secureExamEvents: Array.isArray(loaded.secureExamEvents)
      ? loaded.secureExamEvents
      : seed.secureExamEvents,
    secureExamIncidents: Array.isArray(loaded.secureExamIncidents)
      ? loaded.secureExamIncidents
      : seed.secureExamIncidents,
    secureExamAuditLogs: Array.isArray(loaded.secureExamAuditLogs)
      ? loaded.secureExamAuditLogs
      : seed.secureExamAuditLogs,
    secureExamMessages: Array.isArray(loaded.secureExamMessages)
      ? loaded.secureExamMessages
      : seed.secureExamMessages,
    financeStudentAccounts: Array.isArray(loaded.financeStudentAccounts)
      ? loaded.financeStudentAccounts
      : seed.financeStudentAccounts,
    financeLedgerCharges: Array.isArray(loaded.financeLedgerCharges)
      ? loaded.financeLedgerCharges
      : seed.financeLedgerCharges,
    financePayments: Array.isArray(loaded.financePayments)
      ? loaded.financePayments
      : seed.financePayments,
    mpesaTransactions: Array.isArray(loaded.mpesaTransactions)
      ? loaded.mpesaTransactions
      : seed.mpesaTransactions,
    financeReceipts: Array.isArray(loaded.financeReceipts)
      ? loaded.financeReceipts
      : seed.financeReceipts,
    financeFeeStructures: Array.isArray(loaded.financeFeeStructures)
      ? loaded.financeFeeStructures
      : seed.financeFeeStructures,
    financePaymentPlans: Array.isArray(loaded.financePaymentPlans)
      ? loaded.financePaymentPlans
      : seed.financePaymentPlans,
    financeClearances: Array.isArray(loaded.financeClearances)
      ? loaded.financeClearances
      : seed.financeClearances,
    financeRefundRequests: Array.isArray(loaded.financeRefundRequests)
      ? loaded.financeRefundRequests
      : seed.financeRefundRequests,
    financeAuditLogs: Array.isArray(loaded.financeAuditLogs)
      ? loaded.financeAuditLogs
      : seed.financeAuditLogs,
    documentCategories: Array.isArray(loaded.documentCategories) && loaded.documentCategories.length > 0
      ? loaded.documentCategories
      : seed.documentCategories,
    documentAttachments: Array.isArray(loaded.documentAttachments)
      ? loaded.documentAttachments
      : seed.documentAttachments,
    documentPermissions: Array.isArray(loaded.documentPermissions)
      ? loaded.documentPermissions
      : seed.documentPermissions,
    documentComments: Array.isArray(loaded.documentComments)
      ? loaded.documentComments
      : seed.documentComments,
    documentRetentionPolicies: Array.isArray(loaded.documentRetentionPolicies) && loaded.documentRetentionPolicies.length > 0
      ? loaded.documentRetentionPolicies
      : seed.documentRetentionPolicies,
    documentRequests: Array.isArray(loaded.documentRequests)
      ? loaded.documentRequests
      : seed.documentRequests,
    certificationState: loaded.certificationState
      ? {
          ...seed.certificationState,
          ...loaded.certificationState,
          sequences: {
            ...seed.certificationState.sequences,
            ...(loaded.certificationState.sequences ?? {}),
          },
        }
      : seed.certificationState,
    qrCodes: Array.isArray(loaded.qrCodes) ? loaded.qrCodes : seed.qrCodes,
    qrScanLogs: Array.isArray(loaded.qrScanLogs) ? loaded.qrScanLogs : seed.qrScanLogs,
  };
}

let postgresSyncHook: ((db: PortalDatabase) => Promise<void>) | null = null;
let syncChain: Promise<void> = Promise.resolve();
let suppressSyncHook = false;

function isTestRunnerEnvironment(): boolean {
  return (
    process.env.NODE_ENV === 'test' ||
    Boolean(process.env.NODE_TEST_CONTEXT) ||
    process.execArgv.some((arg) => arg.includes('test')) ||
    process.argv.some((arg) => arg.includes('--test') || /\.test\.[cm]?[jt]sx?$/i.test(arg))
  );
}

export function registerPostgresSyncHook(
  hook: (db: PortalDatabase) => Promise<void>
): void {
  postgresSyncHook = hook;
}

export function hydrateDbFromSnapshot(snapshot: Partial<PortalDatabase>): PortalDatabase {
  const hydrated = hydrateDatabaseDefaults(snapshot);
  suppressSyncHook = true;
  try {
    saveDb(hydrated);
  } finally {
    suppressSyncHook = false;
  }
  return hydrated;
}

export function getDb(): PortalDatabase {
  if (cachedDb) return cachedDb;
  ensureDir();
  if (fs.existsSync(DB_PATH)) {
    try {
      const raw = fs.readFileSync(DB_PATH, 'utf8');
      cachedDb = hydrateDatabaseDefaults(JSON.parse(raw) as Partial<PortalDatabase>);
      return cachedDb;
    } catch {
      // fallback to fresh seed if corrupted
    }
  }
  cachedDb = createSeedDatabase();
  saveDb(cachedDb);
  return cachedDb;
}

export function saveDb(db: PortalDatabase): void {
  ensureDir();
  cachedDb = db;
  const tmpPath = `${DB_PATH}.tmp.${process.pid}`;
  fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpPath, DB_PATH);

  if (!suppressSyncHook && postgresSyncHook && !isTestRunnerEnvironment()) {
    const hook = postgresSyncHook;
    const snapshotCopy = JSON.parse(JSON.stringify(db)) as PortalDatabase;
    syncChain = syncChain
      .then(() => hook(snapshotCopy))
      .catch((err) => {
        console.error('Background PostgreSQL sync error:', err);
      });
  }
}

/**
 * Atomic sequential generator — invoked exclusively at issuance/approval points.
 */
export function allocateDocumentReference(db: PortalDatabase): string {
  db.sequences.documentIssuedSeq += 1;
  const year = new Date().getFullYear();
  return `HCA/DOC/${year}/${String(db.sequences.documentIssuedSeq).padStart(6, '0')}`;
}

export function allocateStudentAdmissionNumber(db: PortalDatabase): string {
  db.sequences.studentSeq += 1;
  const year = new Date().getFullYear();
  return `HCA/STU/${year}/${String(db.sequences.studentSeq).padStart(3, '0')}`;
}

export function allocateEmployeeNumber(db: PortalDatabase): string {
  db.sequences.staffSeq += 1;
  const year = new Date().getFullYear();
  return `HCA/STAFF/${year}/${String(db.sequences.staffSeq).padStart(3, '0')}`;
}

/**
 * Atomic category-specific college registration number generator.
 * Invoked ONLY when a registration is approved / account created — never on draft!
 */
export function allocateRegistrationNumber(
  db: PortalDatabase,
  category: RegistrationCategory
): string {
  const current = db.sequences.registrationSeq[category] ?? 0;
  const next = current + 1;
  db.sequences.registrationSeq[category] = next;
  const year = new Date().getFullYear();
  const prefix = REGISTRATION_NUMBER_PREFIX[category];
  return `${prefix}/${year}/${String(next).padStart(4, '0')}`;
}

export function allocateEventRegistrationNumber(db: PortalDatabase): string {
  const current = db.sequences.eventRegSeq ?? 12;
  const next = current + 1;
  db.sequences.eventRegSeq = next;
  const year = new Date().getFullYear();
  return `HTE-EVT-${year}-${String(next).padStart(4, '0')}`;
}

export function allocateEventCode(db: PortalDatabase): string {
  const current = db.sequences.eventCodeSeq ?? 8;
  const next = current + 1;
  db.sequences.eventCodeSeq = next;
  const year = new Date().getFullYear();
  return `HTE-${year}-${String(next).padStart(3, '0')}`;
}

export function allocateCertificateNumber(db: PortalDatabase): string {
  const current = db.sequences.eventCertSeq ?? 2;
  const next = current + 1;
  db.sequences.eventCertSeq = next;
  const year = new Date().getFullYear();
  return `HTE-CERT-${year}-${String(next).padStart(4, '0')}`;
}

export function allocateFinanceReceiptNumber(db: PortalDatabase): string {
  const current = db.sequences.financeReceiptSeq ?? 2;
  const next = current + 1;
  db.sequences.financeReceiptSeq = next;
  const year = new Date().getFullYear();
  return `RCT-${year}-${String(next).padStart(4, '0')}`;
}

export function allocateDocumentRequestNumber(db: PortalDatabase): string {
  const current = db.sequences.documentRequestSeq ?? 2;
  const next = current + 1;
  db.sequences.documentRequestSeq = next;
  const year = new Date().getFullYear();
  return `HCA/DREQ/${year}/${String(next).padStart(4, '0')}`;
}




```

## `server/modules/certification/certification.types.ts`

```typescript
export type CertificationBodyCode =
  | 'ICDL'
  | 'KASNEB'
  | 'TVET_CDACC'
  | 'NITA'
  | 'KNEC'
  | 'HI_TECH_INTERNAL';

export type ProgressionStage =
  | 'REGISTERED'
  | 'MODULES_ASSIGNED'
  | 'LEARNING'
  | 'ASSESSMENT'
  | 'PASSED'
  | 'CERTIFICATION_ELIGIBLE'
  | 'CERTIFIED';

export type ModuleRequirementKind = 'MANDATORY' | 'OPTIONAL' | 'ELECTIVE';

export type QuestionBankType =
  | 'SINGLE_CHOICE_MCQ'
  | 'MULTIPLE_RESPONSE_MCQ'
  | 'TRUE_FALSE'
  | 'SHORT_ANSWER'
  | 'ESSAY'
  | 'FILL_IN_BLANKS'
  | 'MATCHING'
  | 'ORDERING'
  | 'NUMERICAL'
  | 'PRACTICAL_TASK'
  | 'PROGRAMMING_CODE'
  | 'PRONUNCIATION_AUDIO'
  | 'SPELLING_LANGUAGE';

export type QuestionReviewStatus = 'DRAFT' | 'UNDER_REVIEW' | 'APPROVED' | 'ARCHIVED';

export type PaperStatus = 'DRAFT' | 'UNDER_REVIEW' | 'APPROVED' | 'PUBLISHED';

export type InvigilatorSessionStatus =
  | 'DRAFT'
  | 'SCHEDULED'
  | 'READY'
  | 'ATTENDANCE_IN_PROGRESS'
  | 'IN_PROGRESS'
  | 'PAUSED'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'UNDER_INVESTIGATION';

export type CandidateAttendanceStatus = 'PENDING' | 'PRESENT' | 'LATE' | 'ABSENT';

export type CreditTransactionType =
  | 'ALLOCATION'
  | 'RESERVATION'
  | 'COMMIT'
  | 'REFUND'
  | 'ADJUSTMENT';

export type CreditApprovalStatus = 'COMPLETED' | 'PENDING_APPROVAL' | 'REJECTED';

export type MarkingModerationStatus =
  | 'PENDING_MARKING'
  | 'AI_DRAFT_PENDING_HUMAN_REVIEW'
  | 'MODERATED'
  | 'APPROVED_FOR_RELEASE'
  | 'RELEASED';

export interface CertAcademicDepartment {
  id: string;
  code: string;
  name: string;
  hodName: string;
  hodStaffId: string;
  status: 'ACTIVE' | 'ARCHIVED';
  campusName: string;
  lecturerCount: number;
  programmeCount: number;
}

export interface CertProgramme {
  id: string;
  code: string;
  name: string;
  departmentId: string;
  departmentName: string;
  qualificationLevel: 'Professional' | 'Certificate' | 'Diploma' | 'Short Course';
  durationLabel: string;
  examBody: CertificationBodyCode;
  certificationTitle: string;
  requiredModulesCount: number;
  minimumPassMark: number;
  requiredCredits: number;
  status: 'ACTIVE' | 'ARCHIVED';
}

export interface CertAcademicYearTerm {
  id: string;
  academicYear: string;
  termName: string;
  opensOn: string;
  closesOn: string;
  registrationOpenOn: string;
  registrationCloseOn: string;
  examStartOn: string;
  examEndOn: string;
  status: 'OPEN' | 'UPCOMING' | 'CLOSED';
}

export interface CertModule {
  id: string;
  code: string;
  title: string;
  programmeId: string;
  programmeName: string;
  examBody: CertificationBodyCode;
  assessmentMode: 'Theory' | 'Practical' | 'Theory & Practical';
  trainingHours: number;
  passMarkPercent: number;
  creditCost: number;
  requirementKind: ModuleRequirementKind;
  prerequisiteModuleIds: string[];
  learningOutcomes: string[];
  studyMaterials: { title: string; kind: 'Notes' | 'Video' | 'Practical Lab'; duration: string }[];
  lecturerId: string;
  lecturerName: string;
}

export interface CertClassCohort {
  id: string;
  code: string;
  name: string;
  departmentId: string;
  departmentName: string;
  programmeId: string;
  programmeName: string;
  academicYear: string;
  termName: string;
  campusName: string;
  intakeName: string;
  studyMode: 'FULL_TIME' | 'PART_TIME' | 'EVENING' | 'WEEKEND' | 'ONLINE';
  capacity: number;
  enrolledStudentRegNos: string[];
  leadLecturerName: string;
  status: 'ACTIVE' | 'COMPLETED' | 'ARCHIVED';
}

export interface CertModuleAssignment {
  id: string;
  studentRegNo: string;
  studentName: string;
  programmeId: string;
  programmeName: string;
  classId: string;
  className: string;
  moduleId: string;
  moduleCode: string;
  moduleTitle: string;
  requirementKind: ModuleRequirementKind;
  progressPercent: number;
  status: 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED';
  examEligible: boolean;
  assignedByName: string;
  assignedAt: string;
}

export interface CertLecturerAllocation {
  id: string;
  moduleId: string;
  moduleCode: string;
  moduleTitle: string;
  classId: string;
  className: string;
  primaryLecturerId: string;
  primaryLecturerName: string;
  assistantLecturerName?: string;
  hodOversightName: string;
  teachingHours: number;
  timetableSummary: string;
}

export interface CreditPackage {
  id: string;
  code: string;
  name: string;
  credits: number;
  priceKes: number;
  examBody: CertificationBodyCode | 'ALL';
  validityDays: number;
  taxPercent: number;
  discountPercent: number;
  active: boolean;
}

export interface ExaminationCreditWallet {
  id: string;
  studentRegNo: string;
  studentName: string;
  programmeName: string;
  availableCredits: number;
  reservedCredits: number;
  consumedCredits: number;
  refundedCredits: number;
  lowCreditThreshold: number;
  status: 'ACTIVE' | 'FROZEN';
  updatedAt: string;
}

export interface CreditTransaction {
  id: string;
  txRef: string;
  walletId: string;
  studentRegNo: string;
  studentName: string;
  type: CreditTransactionType;
  creditsDelta: number;
  balanceBefore: number;
  balanceAfter: number;
  referenceSessionId?: string;
  referenceLabel?: string;
  reason: string;
  actorId: string;
  actorName: string;
  approvalStatus: CreditApprovalStatus;
  approvedByName?: string;
  approvedAt?: string;
  createdAt: string;
}

export interface CreditReservation {
  id: string;
  walletId: string;
  studentRegNo: string;
  examId: string;
  examSessionId: string;
  idempotencyKey: string;
  creditsReserved: number;
  status: 'RESERVED' | 'COMMITTED' | 'REFUNDED' | 'RELEASED';
  createdAt: string;
  updatedAt: string;
}

export interface CandidateProgressionRecord {
  studentRegNo: string;
  studentName: string;
  programmeId: string;
  programmeName: string;
  examBody: CertificationBodyCode;
  stage: ProgressionStage;
  assignedModulesCount: number;
  completedModulesCount: number;
  passedExamsCount: number;
  totalRequiredModules: number;
  progressPercent: number;
  eligibleForCertification: boolean;
  eligibilityBlockReason?: string;
  updatedAt: string;
}

export interface QuestionVersionSnapshot {
  version: number;
  title?: string;
  prompt: string;
  marks: number;
  options?: string[];
  correctAnswerSummary: string;
  rubricSummary?: string;
  explanationForLecturer?: string;
  editedByName: string;
  changeNote: string;
  reviewerComment?: string;
  approvedByName?: string;
  approvedAt?: string;
  publishedAt?: string;
  paperIdsUsingVersion?: string[];
  editedAt: string;
}

export interface QuestionReviewerComment {
  actorName: string;
  actorRole: string;
  status: QuestionReviewStatus;
  comment: string;
  createdAt: string;
}

export interface QuestionApprovalHistoryItem {
  action: string;
  actorName: string;
  actorRole: string;
  comment?: string;
  version: number;
  timestamp: string;
}

export interface QuestionBankEntry {
  id: string;
  code: string;
  title: string;
  examBody: CertificationBodyCode;
  departmentId: string;
  departmentName: string;
  programmeId: string;
  programmeName: string;
  moduleCode: string;
  moduleTitle: string;
  topicId?: string;
  topic: string;
  questionType: QuestionBankType;
  difficulty: 'EASY' | 'MEDIUM' | 'HARD';
  marks: number;
  prompt: string;
  options?: string[];
  correctAnswerKey: string;
  correctAnswers?: string[];
  matchingPairs?: Array<{ left: string; right: string }>;
  orderingItems?: string[];
  numericalTolerance?: number;
  practicalChecklist?: string[];
  programmingLanguage?: string;
  starterCode?: string;
  audioReferencePhrase?: string;
  acceptedSpellings?: string[];
  rubricSummary: string;
  explanationForLecturer?: string;
  status: QuestionReviewStatus;
  version: number;
  aiAssistedDraft: boolean;
  authorId: string;
  authorName: string;
  reviewerName?: string;
  approvedByName?: string;
  approvedAt?: string;
  reviewerComments: QuestionReviewerComment[];
  approvalHistory: QuestionApprovalHistoryItem[];
  examPaperIds: string[];
  versions: QuestionVersionSnapshot[];
  createdAt: string;
  updatedAt: string;
}

export interface QuestionCategoryTopic {
  id: string;
  code: string;
  name: string;
  examBody: CertificationBodyCode;
  departmentId: string;
  departmentName: string;
  programmeId: string;
  programmeName: string;
  moduleCode: string;
  moduleTitle: string;
  learningOutcome: string;
  createdByName: string;
  createdAt: string;
}

export interface ExamPaperQuestionSelection {
  questionId: string;
  code: string;
  title: string;
  version: number;
  topic: string;
  difficulty: 'EASY' | 'MEDIUM' | 'HARD';
  marks: number;
}

export interface ExamPaperTemplate {
  id: string;
  code: string;
  name: string;
  examBody: CertificationBodyCode;
  programmeId: string;
  moduleCode: string;
  durationMinutes: number;
  totalMarks: number;
  passMark: number;
  targetQuestionCount: number;
  creditCost: number;
  randomizeQuestions: boolean;
  randomizeOptions: boolean;
  negativeMarking: boolean;
  negativeMarkingPenalty: number;
  maxAttempts: number;
  difficultyDistribution: {
    EASY: number;
    MEDIUM: number;
    HARD: number;
  };
  createdByName: string;
  createdAt: string;
}

export interface ExamPaperBlueprint {
  id: string;
  code: string;
  title: string;
  examBody: CertificationBodyCode;
  programmeId: string;
  moduleCode: string;
  templateId?: string;
  durationMinutes: number;
  totalMarks: number;
  passMark: number;
  creditCost: number;
  randomizeQuestions: boolean;
  randomizeOptions: boolean;
  negativeMarking: boolean;
  negativeMarkingPenalty?: number;
  maxAttempts: number;
  difficultyDistribution?: {
    EASY: number;
    MEDIUM: number;
    HARD: number;
  };
  questionIds: string[];
  questionSelections?: ExamPaperQuestionSelection[];
  status: PaperStatus;
  createdByName: string;
  submittedByName?: string;
  submittedAt?: string;
  reviewComment?: string;
  approvedByName?: string;
  publishedAt?: string;
  createdAt: string;
}

export interface InvigilatorCandidateAttendanceRow {
  studentRegNo: string;
  studentName: string;
  emailVerified: boolean;
  accountActive: boolean;
  moduleAssigned: boolean;
  creditsAvailable: number;
  workstation: string;
  attendanceStatus: CandidateAttendanceStatus;
  examConnectionState: 'NOT_STARTED' | 'ACTIVE' | 'DISCONNECTED' | 'SUBMITTED' | 'FLAGGED';
  lastHeartbeatAt?: string;
  verifiedAt?: string;
  verifiedByName?: string;
  lateMinutes?: number;
}

export interface InvigilatorSessionRecord {
  id: string;
  sessionRef: string;
  examId: string;
  paperId: string;
  examTitle: string;
  examBody: CertificationBodyCode;
  moduleCode: string;
  scheduledDate: string;
  startTime: string;
  durationMinutes: number;
  room: string;
  campusName: string;
  assignedInvigilatorId: string;
  assignedInvigilatorName: string;
  status: InvigilatorSessionStatus;
  candidates: InvigilatorCandidateAttendanceRow[];
  closureReport?: {
    submittedByName: string;
    submittedAt: string;
    registeredCount: number;
    presentCount: number;
    absentCount: number;
    startedCount: number;
    submittedCount: number;
    disconnectedCount: number;
    expiredCount: number;
    incidentCount: number;
    interventionCount: number;
    finalOutcome: string;
    notes: string;
  };
}

export interface ExamMarkingSubmission {
  id: string;
  attemptRef: string;
  examId: string;
  examTitle: string;
  examBody: CertificationBodyCode;
  moduleCode: string;
  studentRegNo: string;
  studentName: string;
  objectiveScore: number;
  manualScore: number;
  totalMarks: number;
  passMark: number;
  aiDraftScore?: number;
  aiDraftFeedback?: string;
  lecturerFeedback: string;
  practicalFeedback?: string;
  moderatorNote?: string;
  moderationStatus: MarkingModerationStatus;
  markedByName?: string;
  moderatedByName?: string;
  approvedByName?: string;
  submittedAt: string;
  releasedAt?: string;
}

export interface DigitalCertificateRecord {
  id: string;
  serialNumber: string;
  verificationCode: string;
  studentRegNo: string;
  studentName: string;
  programmeId: string;
  programmeName: string;
  examBody: CertificationBodyCode;
  qualificationTitle: string;
  issuedByName: string;
  issuedAt: string;
  status: 'ISSUED' | 'REVOKED';
  qrPayload: string;
}

export interface CertificationEligibilityResult {
  eligible: boolean;
  student: {
    studentRegNo: string;
    studentName: string;
  };
  programme: {
    id: string;
    code: string;
    name: string;
    examBody: CertificationBodyCode;
    certificationTitle: string;
    minimumPassMark: number;
    requiredCredits: number;
    requiredModulesCount: number;
  };
  credits: {
    required: number;
    achieved: number;
  };
  requiredUnits: string[];
  completedUnits: string[];
  issues: string[];
  checkedAt: string;
}

export interface CertificationAuditLog {
  id: string;
  domain:
    | 'ACADEMIC'
    | 'CREDITS'
    | 'PROGRESSION'
    | 'QUESTION_BANK'
    | 'INVIGILATOR'
    | 'MARKING'
    | 'CERTIFICATES'
    | 'AWARDING_BODIES'
    | 'QUALIFICATIONS'
    | 'LEARNING';
  actorId: string;
  actorName: string;
  actorRole: string;
  action: string;
  detail: string;
  createdAt: string;
}

export type AwardingBodyCategory =
  | 'INTERNAL'
  | 'PROFESSIONAL'
  | 'REGULATORY'
  | 'INTERNATIONAL'
  | 'INDUSTRY'
  | 'OTHER';

export type AwardingBodyStatus = 'ACTIVE' | 'SUSPENDED' | 'ARCHIVED';

export interface AwardingBodyRecord {
  id: string;
  code: string;
  name: string;
  shortName: string;
  category: AwardingBodyCategory;
  country: string;
  website: string;
  accreditationRef: string;
  description: string;
  isInternal: boolean;
  status: AwardingBodyStatus;
  verificationUrlTemplate: string;
  metadata?: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export type QualificationStatus = 'DRAFT' | 'ACTIVE' | 'SUSPENDED' | 'ARCHIVED';

export type RequirementType =
  | 'COURSE_UNIT'
  | 'CREDIT_TOTAL'
  | 'EXTERNAL_EXAM'
  | 'PRACTICAL_ASSESSMENT'
  | 'PROJECT'
  | 'ATTENDANCE'
  | 'WORK_EXPERIENCE'
  | 'DOCUMENT'
  | 'COMPETENCY'
  | 'APPROVAL';

export interface QualificationDefinitionRecord {
  id: string;
  awardingBodyId: string;
  code: string;
  title: string;
  level: string;
  category: string;
  version: number;
  programId?: string | null;
  totalCredits: number;
  minimumPassMark: number;
  validityMonths?: number | null;
  description: string;
  status: QualificationStatus;
  certificateTitle: string;
  requiresHumanApproval: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface QualificationRequirementRecord {
  id: string;
  qualificationId: string;
  code: string;
  title: string;
  description: string;
  requirementType: RequirementType;
  isMandatory: boolean;
  weight: number;
  minimumScore?: number | null;
  requiredValue?: string | null;
  credits: number;
  sequence: number;
  configuration: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export type StudentQualificationStatus =
  | 'REGISTERED'
  | 'IN_PROGRESS'
  | 'REQUIREMENTS_PENDING'
  | 'ELIGIBLE'
  | 'APPROVED'
  | 'CERTIFIED'
  | 'SUSPENDED'
  | 'WITHDRAWN';

export type EvidenceStatus =
  | 'NOT_SUBMITTED'
  | 'SUBMITTED'
  | 'UNDER_REVIEW'
  | 'ACCEPTED'
  | 'REJECTED'
  | 'WAIVED';

export type RequirementEvaluationStatus =
  | 'NOT_STARTED'
  | 'IN_PROGRESS'
  | 'EVIDENCE_PENDING'
  | 'PASSED'
  | 'FAILED'
  | 'WAIVED'
  | 'BLOCKED';

export interface StudentQualificationRequirementEvaluation {
  requirementId: string;
  code: string;
  title: string;
  requirementType: RequirementType;
  isMandatory: boolean;
  status: RequirementEvaluationStatus;
  evidenceStatus: EvidenceStatus;
  achievedScore?: number | null;
  minimumScore?: number | null;
  requiredValue?: string | null;
  message: string;
}

export interface MultiBodyEligibilityEvaluation {
  studentQualificationId: string;
  studentRegNo: string;
  studentName: string;
  qualificationId: string;
  qualificationCode: string;
  qualificationTitle: string;
  awardingBodyId: string;
  awardingBodyName: string;
  status: 'ELIGIBLE' | 'NOT_ELIGIBLE' | 'PENDING_REVIEW';
  eligible: boolean;
  requiresHumanApproval: boolean;
  humanApprovalGranted: boolean;
  requirementsPassed: number;
  requirementsFailed: number;
  requirementsPending: number;
  requirementsWaived: number;
  mandatoryTotal: number;
  optionalTotal: number;
  blockers: string[];
  results: StudentQualificationRequirementEvaluation[];
  checkedAt: string;
  auditId: string;
}

export interface StudentQualificationRecord {
  id: string;
  studentRegNo: string;
  studentName: string;
  qualificationId: string;
  status: StudentQualificationStatus;
  enrolledAt: string;
  targetCompletionDate?: string | null;
  completedAt?: string | null;
  approvedById?: string | null;
  approvedByName?: string | null;
  approvedAt?: string | null;
  digitalCertificateId?: string | null;
  eligibilitySnapshot?: MultiBodyEligibilityEvaluation | null;
  createdAt: string;
  updatedAt: string;
}

export interface EvidenceAuditItem {
  action: 'SUBMITTED' | 'REVIEWED' | 'ACCEPTED' | 'REJECTED' | 'WAIVED';
  actorId: string;
  actorName: string;
  actorRole: string;
  note: string;
  timestamp: string;
}

export interface StudentQualificationEvidenceRecord {
  id: string;
  studentQualificationId: string;
  requirementId: string;
  studentRegNo: string;
  status: EvidenceStatus;
  score?: number | null;
  numericValue?: number | null;
  textValue?: string | null;
  fileUrl?: string | null;
  externalExamRef?: string | null;
  submittedById?: string | null;
  submittedByName?: string | null;
  submittedAt?: string | null;
  reviewedById?: string | null;
  reviewedByName?: string | null;
  reviewedAt?: string | null;
  reviewNotes?: string | null;
  waiverReason?: string | null;
  auditTrail: EvidenceAuditItem[];
  createdAt: string;
  updatedAt: string;
}

export interface QualificationEligibilityAuditRecord {
  id: string;
  studentQualificationId: string;
  studentRegNo: string;
  qualificationId: string;
  status: 'ELIGIBLE' | 'NOT_ELIGIBLE' | 'PENDING_REVIEW';
  eligible: boolean;
  blockers: string[];
  results: StudentQualificationRequirementEvaluation[];
  checkedById: string;
  checkedByName: string;
  checkedAt: string;
}

export type LearningPathwayStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
export type LessonType = 'CONCEPT' | 'INTERACTIVE' | 'PRACTICE' | 'CHALLENGE' | 'QUIZ';
export type LearningExerciseType =
  | 'MULTIPLE_CHOICE'
  | 'TRUE_FALSE'
  | 'MULTIPLE_SELECT'
  | 'MATCHING'
  | 'ORDERING'
  | 'FILL_BLANK'
  | 'SHORT_ANSWER'
  | 'PRACTICAL_TASK';

export interface LearningPathwayRecord {
  id: string;
  awardingBodyId: string;
  qualificationId?: string | null;
  code: string;
  title: string;
  description: string;
  level: string;
  status: LearningPathwayStatus;
  isSequential: boolean;
  estimatedHours: number;
  createdAt: string;
  updatedAt: string;
}

export interface LearningModuleRecord {
  id: string;
  pathwayId: string;
  code: string;
  title: string;
  description: string;
  sequence: number;
  unlockXpRequired: number;
  estimatedMinutes: number;
  createdAt: string;
  updatedAt: string;
}

export interface LearningLessonRecord {
  id: string;
  moduleId: string;
  code: string;
  title: string;
  lessonType: LessonType;
  content: {
    summary: string;
    keyConcepts: string[];
    readingMinutes?: number;
    practicePrompt?: string;
  };
  sequence: number;
  xpReward: number;
  estimatedMinutes: number;
  isPublished: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface LearningExerciseRecord {
  id: string;
  lessonId: string;
  exerciseType: LearningExerciseType;
  prompt: string;
  options: Array<string | { left: string; right: string }>;
  answerKey: unknown;
  explanation: string;
  xpValue: number;
  sequence: number;
  createdAt: string;
  updatedAt: string;
}

export interface LearningBadge {
  code: string;
  title: string;
  description: string;
  earnedAt: string;
}

export interface LearningEnrollmentRecord {
  id: string;
  studentRegNo: string;
  studentName: string;
  pathwayId: string;
  status: 'ACTIVE' | 'PAUSED' | 'COMPLETED';
  totalXp: number;
  currentLevel: number;
  currentStreakDays: number;
  longestStreakDays: number;
  lastActivityDate?: string | null;
  completedLessonsCount: number;
  badges: LearningBadge[];
  enrolledAt: string;
  updatedAt: string;
}

export interface LearningLessonProgressRecord {
  id: string;
  enrollmentId: string;
  lessonId: string;
  studentRegNo: string;
  status: 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED';
  bestScorePct: number;
  xpAwarded: number;
  attemptsCount: number;
  completedAt?: string | null;
  updatedAt: string;
}

export interface LearningExerciseAttemptRecord {
  id: string;
  exerciseId: string;
  lessonId: string;
  studentRegNo: string;
  submittedAnswer: unknown;
  isCorrect: boolean;
  scorePct: number;
  feedback: string;
  xpEarned: number;
  idempotencyKey: string;
  attemptedAt: string;
}

export interface LearningXpTransactionRecord {
  id: string;
  enrollmentId: string;
  studentRegNo: string;
  pathwayId: string;
  sourceType: 'EXERCISE' | 'LESSON_COMPLETION' | 'STREAK_BONUS' | 'ADJUSTMENT';
  sourceId: string;
  idempotencyKey: string;
  xpDelta: number;
  balanceAfter: number;
  description: string;
  createdAt: string;
}

// ============================================================================
// SKILLS & COMPETENCY MASTERY ENGINE
// ============================================================================

export type SkillLevel =
  | 'NOT_ASSESSED'
  | 'BEGINNER'
  | 'DEVELOPING'
  | 'COMPETENT'
  | 'PROFICIENT'
  | 'EXPERT';

export type SkillEvidenceStatus =
  | 'DRAFT'
  | 'SUBMITTED'
  | 'UNDER_REVIEW'
  | 'ACCEPTED'
  | 'REJECTED';

export type SkillEvidenceType =
  | 'LESSON_EXERCISE'
  | 'PRACTICAL_ASSESSMENT'
  | 'PROJECT'
  | 'EXAM'
  | 'PORTFOLIO'
  | 'LECTURER_REVIEW'
  | 'EXTERNAL_CREDENTIAL'
  | 'OTHER';

export interface SkillCategoryRecord {
  id: string;
  code: string;
  name: string;
  description: string;
  sortOrder: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SkillRecord {
  id: string;
  categoryId: string;
  code: string;
  name: string;
  description: string;
  moduleCode?: string | null;
  targetLevel: SkillLevel;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface StudentSkillRecord {
  id: string;
  studentRegNo: string;
  studentName: string;
  skillId: string;
  masteryScore: number; // 0..100 rounded to 2 decimals
  level: SkillLevel;
  acceptedEvidenceCount: number;
  lastAssessedAt?: string | null;
  updatedAt: string;
}

export interface SkillEvidenceAuditLogRecord {
  id: string;
  evidenceId: string;
  action: 'SUBMITTED' | 'REVIEWED' | 'ACCEPTED' | 'REJECTED';
  actorId: string;
  actorName: string;
  actorRole: string;
  previousStatus?: SkillEvidenceStatus | null;
  newStatus: SkillEvidenceStatus;
  note: string;
  createdAt: string;
}

export interface SkillEvidenceRecord {
  id: string;
  studentRegNo: string;
  skillId: string;
  evidenceType: SkillEvidenceType;
  sourceType: string;
  sourceId: string;
  title: string;
  description: string;
  score: number;
  maxScore: number;
  weight: number;
  status: SkillEvidenceStatus;
  documentId?: string | null;
  submittedById: string;
  submittedAt: string;
  assessorId?: string | null;
  assessorName?: string | null;
  reviewedAt?: string | null;
  reviewNote?: string | null;
  updatedAt: string;
}

// ============================================================================
// PRACTICAL EXAMS, RUBRICS, MULTI-ROUND MARKING & RESULT RELEASE
// ============================================================================

export type PracticalSubmissionStatus =
  | 'STARTED'
  | 'SUBMITTED'
  | 'UNDER_REVIEW'
  | 'GRADED'
  | 'REJECTED';

export interface PracticalTaskSubmissionRecord {
  id: string;
  examSessionId: string;
  questionId: string;
  studentRegNo: string;
  documentId: string;
  fileName: string;
  fileExtension: string;
  fileSizeBytes: number;
  scanStatus: string;
  attemptNumber: number;
  status: PracticalSubmissionStatus;
  score?: number | null;
  maxScore: number;
  reviewerId?: string | null;
  reviewerName?: string | null;
  reviewNotes?: string | null;
  startedAt: string;
  submittedAt: string;
  reviewedAt?: string | null;
}

export interface ExamMarkingCriterionRecord {
  id: string;
  rubricId: string;
  label: string;
  description: string;
  maxMarks: number;
  sortOrder: number;
}

export interface ExamMarkingRubricRecord {
  id: string;
  examId: string;
  questionId?: string | null;
  title: string;
  description: string;
  maxMarks: number;
  criteria: ExamMarkingCriterionRecord[];
  createdById: string;
  createdAt: string;
  updatedAt: string;
}

export type ExamMarkingRound = 'FIRST' | 'SECOND' | 'FINAL';
export type ExamMarkingRecordStatus = 'DRAFT' | 'SUBMITTED' | 'MODERATED' | 'APPROVED';

export interface ExamMarkingRecord {
  id: string;
  markingSubmissionId: string;
  examId: string;
  studentRegNo: string;
  round: ExamMarkingRound;
  markerId: string;
  markerName: string;
  objectiveScore: number;
  manualScore: number;
  totalScore: number;
  maxScore: number;
  criterionScores: Array<{
    criterionId: string;
    label: string;
    score: number;
    maxMarks: number;
    comment?: string;
  }>;
  feedback: string;
  status: ExamMarkingRecordStatus;
  approverId?: string | null;
  approverName?: string | null;
  approvedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ExamModerationRecord {
  id: string;
  markingSubmissionId: string;
  markingRecordId: string;
  moderatorId: string;
  moderatorName: string;
  previousTotalScore: number;
  adjustedTotalScore: number;
  reason: string;
  outcome: 'CONFIRMED' | 'ADJUSTED' | 'REFERRED_BACK';
  createdAt: string;
}

export type ExamResultDecisionStatus = 'PENDING' | 'APPROVED' | 'RELEASED' | 'WITHHELD';

export interface ExamResultDecisionRecord {
  id: string;
  markingSubmissionId: string;
  examId: string;
  studentRegNo: string;
  finalScore: number;
  maxScore: number;
  passed: boolean;
  status: ExamResultDecisionStatus;
  approvedById?: string | null;
  approvedByName?: string | null;
  approvedAt?: string | null;
  releasedById?: string | null;
  releasedByName?: string | null;
  releasedAt?: string | null;
  updatedAt: string;
}

// ============================================================================
// AI-ASSISTED EXAMINATION CREATION & MARKING STUDIO
// ============================================================================

export type AIAssessmentJobType = 'GENERATE_QUESTIONS' | 'SUGGEST_MARKING';
export type AIAssessmentJobStatus = 'QUEUED' | 'PROCESSING' | 'COMPLETED' | 'FAILED' | 'CANCELLED';
export type AIHumanDecision =
  | 'PENDING'
  | 'ACCEPTED'
  | 'EDITED'
  | 'REJECTED'
  | 'REFERRED_TO_HUMAN';

export interface AIAssessmentJobRecord {
  id: string;
  jobType: AIAssessmentJobType;
  status: AIAssessmentJobStatus;
  providerName: string;
  modelName: string;
  requestedById: string;
  requestedByName: string;
  targetEntityId?: string | null;
  inputSummary: Record<string, unknown>;
  outputSummary: Record<string, unknown>;
  errorMessage?: string | null;
  createdAt: string;
  completedAt?: string | null;
}

export interface AIAssessmentReviewRecord {
  id: string;
  jobId: string;
  targetType: 'QUESTION_DRAFT' | 'MARKING_SUGGESTION';
  targetId: string;
  markingSubmissionId?: string | null;
  suggestedScore?: number | null;
  suggestedFeedback?: string | null;
  confidenceScore?: number | null;
  humanDecision: AIHumanDecision;
  lecturerOverrideScore?: number | null;
  lecturerOverrideFeedback?: string | null;
  reviewerId?: string | null;
  reviewerName?: string | null;
  reviewNote?: string | null;
  reviewedAt?: string | null;
  createdAt: string;
}

// ============================================================================
// ACADEMIC INTERVENTION & STUDENT SUCCESS (STRICTLY NON-COUNSELLING)
// ============================================================================

export type WarningRuleCode =
  | 'LOW_ATTENDANCE'
  | 'REPEATED_UNIT_FAILURE'
  | 'MISSING_ASSIGNMENTS';

export interface AcademicWarningAlertRecord {
  id: string;
  studentRegNo: string;
  studentName: string;
  departmentId: string;
  ruleCode: WarningRuleCode;
  periodKey: string;
  severity: 'WATCH' | 'WARNING' | 'CRITICAL';
  metricSummary: string;
  status: 'OPEN' | 'REFERRED' | 'RESOLVED' | 'DISMISSED';
  referralId?: string | null;
  createdAt: string;
  updatedAt: string;
}

export type AcademicReferralStatus =
  | 'SUBMITTED'
  | 'UNDER_HOD_REVIEW'
  | 'ACCEPTED'
  | 'ASSIGNED'
  | 'IN_PROGRESS'
  | 'AWAITING_STUDENT'
  | 'ESCALATED'
  | 'COMPLETED'
  | 'CLOSED'
  | 'REJECTED';

export interface AcademicReferralRecord {
  id: string;
  referralRef: string;
  studentRegNo: string;
  studentName: string;
  departmentId: string;
  unitCode: string;
  reasonCategory: 'ATTENDANCE' | 'ASSESSMENT_FAILURE' | 'COURSEWORK_BACKLOG' | 'PROGRESSION_RISK';
  summary: string;
  referredById: string;
  referredByName: string;
  assignedHodId?: string | null;
  assignedAdvisorId?: string | null;
  assignedAdvisorName?: string | null;
  status: AcademicReferralStatus;
  decisionNote?: string | null;
  priority?: 'LOW' | 'NORMAL' | 'HIGH' | 'CRITICAL';
  targetResolutionDate?: string | null;
  linkedTaskIds?: string[];
  lastReviewedById?: string | null;
  lastReviewedAt?: string | null;
  reviewHistory?: Array<{ reviewerId: string; reviewerName: string; fromStatus: AcademicReferralStatus; toStatus: AcademicReferralStatus; note: string; createdAt: string }>;
  createdAt: string;
  updatedAt: string;
}

export interface InterventionPlanRecord {
  id: string;
  referralId: string;
  studentRegNo: string;
  title: string;
  academicGoal: string;
  targetDate: string;
  ownerAdvisorId: string;
  ownerAdvisorName: string;
  status: 'ACTIVE' | 'COMPLETED' | 'ESCALATED' | 'CANCELLED';
  createdAt: string;
  updatedAt: string;
}

export interface InterventionActivityRecord {
  id: string;
  planId: string;
  studentRegNo: string;
  title: string;
  instructions: string;
  dueDate: string;
  status: 'PENDING' | 'COMPLETED' | 'VERIFIED' | 'OVERDUE';
  documentId?: string | null;
  studentCompletionNote?: string | null;
  completedAt?: string | null;
  createdAt: string;
}

export interface InterventionReviewRecord {
  id: string;
  planId: string;
  reviewerId: string;
  reviewerName: string;
  outcome: 'ON_TRACK' | 'NEEDS_SUPPORT' | 'COMPLETED' | 'ESCALATED_TO_DEAN';
  progressNote: string;
  nextReviewDate?: string | null;
  createdAt: string;
}

export interface CertificationModuleState {
  departments: CertAcademicDepartment[];
  programmes: CertProgramme[];
  academicPeriods: CertAcademicYearTerm[];
  modules: CertModule[];
  classes: CertClassCohort[];
  moduleAssignments: CertModuleAssignment[];
  lecturerAllocations: CertLecturerAllocation[];
  creditPackages: CreditPackage[];
  wallets: ExaminationCreditWallet[];
  creditTransactions: CreditTransaction[];
  creditReservations: CreditReservation[];
  progressions: CandidateProgressionRecord[];
  questionBank: QuestionBankEntry[];
  questionTopics: QuestionCategoryTopic[];
  examTemplates: ExamPaperTemplate[];
  examPapers: ExamPaperBlueprint[];
  invigilatorSessions: InvigilatorSessionRecord[];
  markingSubmissions: ExamMarkingSubmission[];
  certificates: DigitalCertificateRecord[];
  auditLogs: CertificationAuditLog[];
  awardingBodies: AwardingBodyRecord[];
  qualifications: QualificationDefinitionRecord[];
  qualificationRequirements: QualificationRequirementRecord[];
  studentQualifications: StudentQualificationRecord[];
  studentQualificationEvidence: StudentQualificationEvidenceRecord[];
  qualificationEligibilityAudits: QualificationEligibilityAuditRecord[];
  learningPathways: LearningPathwayRecord[];
  learningModules: LearningModuleRecord[];
  learningLessons: LearningLessonRecord[];
  learningExercises: LearningExerciseRecord[];
  learningEnrollments: LearningEnrollmentRecord[];
  learningLessonProgress: LearningLessonProgressRecord[];
  learningExerciseAttempts: LearningExerciseAttemptRecord[];
  learningXpTransactions: LearningXpTransactionRecord[];
  skillCategories?: SkillCategoryRecord[];
  skills?: SkillRecord[];
  studentSkills?: StudentSkillRecord[];
  skillEvidence?: SkillEvidenceRecord[];
  skillEvidenceAuditLogs?: SkillEvidenceAuditLogRecord[];
  practicalTaskSubmissions?: PracticalTaskSubmissionRecord[];
  examMarkingRubrics?: ExamMarkingRubricRecord[];
  examMarkingRecords?: ExamMarkingRecord[];
  examModerationRecords?: ExamModerationRecord[];
  examResultDecisions?: ExamResultDecisionRecord[];
  aiAssessmentJobs?: AIAssessmentJobRecord[];
  aiAssessmentReviews?: AIAssessmentReviewRecord[];
  academicWarningAlerts?: AcademicWarningAlertRecord[];
  academicReferrals?: AcademicReferralRecord[];
  interventionPlans?: InterventionPlanRecord[];
  interventionActivities?: InterventionActivityRecord[];
  interventionReviews?: InterventionReviewRecord[];
  sequences: {
    txSeq: number;
    qSeq: number;
    paperSeq: number;
    certSeq: number;
  };
}



```

## `server/modules/tasks/taskCentre.service.ts`

```typescript
import { getDb, saveDb, type ServerStaffTask, type StaffTaskStatus } from '../../data/store.ts';

export type TaskPriority = 'LOW' | 'NORMAL' | 'HIGH' | 'CRITICAL';
export type TaskVisibility = 'PRIVATE' | 'ASSIGNEE' | 'DEPARTMENT' | 'CAMPUS';
export type TaskActor = {
  id: string;
  fullName: string;
  role: string;
  permissions: string[];
  departmentId?: string | null;
  campusId?: string | null;
  registrationNumber?: string | null;
};
export type TaskCreateInput = {
  title: string;
  description: string;
  assignedToId?: string;
  assignedToName?: string;
  assignedToRole?: string;
  assignedToRegistrationNumber?: string;
  departmentId?: string;
  campusId?: string;
  dueAt?: string;
  priority?: TaskPriority;
  visibility?: TaskVisibility;
  sourceReferralId?: string;
  sourceModule?: string;
  sourceRecordId?: string;
  parentTaskId?: string;
  recurrence?: 'NONE' | 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'TERMLY';
  watcherIds?: string[];
};

export class TaskCentreError extends Error {
  statusCode: number;
  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
    this.name = 'TaskCentreError';
  }
}

const MANAGER_ROLES = new Set([
  'ADMIN', 'PRINCIPAL', 'DEPUTY_PRINCIPAL', 'ACADEMIC_DEAN', 'HOD',
  'REGISTRAR', 'HR', 'FINANCE_OFFICER', 'EXAMINATIONS_OFFICER',
  'STUDENT_AFFAIRS', 'LIBRARIAN', 'IT_SUPPORT',
]);
const TERMINAL = new Set<StaffTaskStatus>(['COMPLETED', 'CANCELLED']);
const STATUS_TRANSITIONS: Record<StaffTaskStatus, StaffTaskStatus[]> = {
  PENDING: ['IN_PROGRESS', 'URGENT', 'CANCELLED'],
  URGENT: ['IN_PROGRESS', 'CANCELLED'],
  IN_PROGRESS: ['SUBMITTED', 'URGENT', 'CANCELLED'],
  SUBMITTED: ['UNDER_REVIEW', 'IN_PROGRESS'],
  UNDER_REVIEW: ['COMPLETED', 'REJECTED'],
  REJECTED: ['IN_PROGRESS', 'CANCELLED'],
  COMPLETED: [],
  CANCELLED: [],
};

export function canTransitionTask(current: StaffTaskStatus, next: StaffTaskStatus): boolean {
  return (STATUS_TRANSITIONS[current] || []).includes(next);
}

export function calculateNextRecurringDueAt(
  dueAt: string | undefined,
  recurrence: NonNullable<ServerStaffTask['recurrence']>,
  referenceTime = new Date()
): string | undefined {
  if (recurrence === 'NONE') return undefined;
  const nextDue = dueAt ? new Date(dueAt) : new Date(referenceTime);
  if (Number.isNaN(nextDue.getTime())) throw new TaskCentreError(400, 'Recurring task due date is invalid.');
  if (recurrence === 'DAILY') nextDue.setDate(nextDue.getDate() + 1);
  if (recurrence === 'WEEKLY') nextDue.setDate(nextDue.getDate() + 7);
  if (recurrence === 'MONTHLY') nextDue.setMonth(nextDue.getMonth() + 1);
  if (recurrence === 'TERMLY') nextDue.setMonth(nextDue.getMonth() + 4);
  return nextDue.toISOString();
}

function now() { return new Date().toISOString(); }
function id(prefix: string) { return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`; }
function has(actor: TaskActor, permission: string) { return actor.permissions.includes(permission); }
function isManager(actor: TaskActor) { return MANAGER_ROLES.has(actor.role); }
function ensureTaskArrays(task: ServerStaffTask) {
  task.comments ??= [];
  task.history ??= [];
  task.completionEvidence ??= [];
  return task;
}
function record(task: ServerStaffTask, actor: TaskActor, action: string, extra: Partial<NonNullable<ServerStaffTask['history']>[number]> = {}) {
  ensureTaskArrays(task).history!.unshift({
    id: id('th'), actorId: actor.id, actorName: actor.fullName, action,
    createdAt: now(), ...extra,
  });
}
export function canViewTask(task: ServerStaffTask, actor: TaskActor): boolean {
  if (task.createdById === actor.id || task.staffId === actor.id || task.assignedToId === actor.id) return true;
  if (task.visibility === 'PRIVATE') return false;
  if (task.watcherIds?.includes(actor.id)) return true;
  if (actor.role === 'STUDENT' && task.assignedToRole === 'STUDENT' && task.assignedToRegistrationNumber && actor.registrationNumber) {
    return task.assignedToRegistrationNumber.toUpperCase() === actor.registrationNumber.toUpperCase();
  }
  if (task.visibility !== 'PRIVATE' && task.departmentId && task.departmentId === actor.departmentId && isManager(actor) && has(actor, 'staff.tasks.update')) {
    return true;
  }
  if (task.visibility === 'DEPARTMENT' && task.departmentId && task.departmentId === actor.departmentId) {
    return has(actor, 'staff.tasks.view') || has(actor, 'tasks.view.department');
  }
  if (task.visibility === 'CAMPUS' && task.campusId && task.campusId === actor.campusId) {
    return has(actor, 'staff.tasks.view') || has(actor, 'tasks.view.all');
  }
  return has(actor, 'tasks.view.all') && actor.role !== 'STUDENT' && actor.role !== 'PARENT';
}
export function canManageTask(task: ServerStaffTask, actor: TaskActor): boolean {
  if (task.createdById === actor.id) return true;
  if (task.assignedToId === actor.id || task.staffId === actor.id) return false;
  return isManager(actor) && has(actor, 'staff.tasks.update') &&
    (!task.departmentId || !actor.departmentId || task.departmentId === actor.departmentId) &&
    (!task.campusId || !actor.campusId || task.campusId === actor.campusId);
}
function cleanText(value: unknown, max: number): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}
export function validateTaskCreateInput(input: TaskCreateInput): void {
  if (cleanText(input.title, 160).length < 3) throw new TaskCentreError(400, 'Task title must contain at least 3 characters.');
  if (cleanText(input.description, 5000).length < 3) throw new TaskCentreError(400, 'Task description must contain at least 3 characters.');
  if (input.dueAt && Number.isNaN(Date.parse(input.dueAt))) throw new TaskCentreError(400, 'Task due date is invalid.');
  if (input.priority && !['LOW', 'NORMAL', 'HIGH', 'CRITICAL'].includes(input.priority)) throw new TaskCentreError(400, 'Invalid task priority.');
  if (input.visibility && !['PRIVATE', 'ASSIGNEE', 'DEPARTMENT', 'CAMPUS'].includes(input.visibility)) throw new TaskCentreError(400, 'Invalid task visibility.');
}

export const taskCentreService = {
  list(actor: TaskActor, filters: { status?: string; priority?: string; search?: string; assignedToMe?: boolean; createdByMe?: boolean } = {}) {
    const db = getDb();
    let rows = db.tasks.filter((task) => canViewTask(task, actor));
    if (filters.status && filters.status !== 'ALL') rows = rows.filter((t) => t.status === filters.status);
    if (filters.priority && filters.priority !== 'ALL') rows = rows.filter((t) => (t.priority || 'NORMAL') === filters.priority);
    if (filters.assignedToMe) rows = rows.filter((t) => t.assignedToId === actor.id || t.staffId === actor.id || (actor.role === 'STUDENT' && t.assignedToRole === 'STUDENT' && actor.registrationNumber && t.assignedToRegistrationNumber?.toUpperCase() === actor.registrationNumber.toUpperCase()));
    if (filters.createdByMe) rows = rows.filter((t) => t.createdById === actor.id);
    if (filters.search) {
      const q = filters.search.toLowerCase();
      rows = rows.filter((t) => `${t.title} ${t.description} ${t.assignedToName || ''}`.toLowerCase().includes(q));
    }
    return rows.map((t) => ({ ...ensureTaskArrays(t) })).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  get(actor: TaskActor, taskId: string) {
    const task = getDb().tasks.find((t) => t.id === taskId);
    if (!task || !canViewTask(task, actor)) throw new TaskCentreError(404, 'Task not found in your permitted scope.');
    return { ...ensureTaskArrays(task) };
  },

  create(actor: TaskActor, input: TaskCreateInput) {
    validateTaskCreateInput(input);
    const db = getDb();
    const assigningOther = Boolean(input.assignedToId && input.assignedToId !== actor.id);
    if (input.visibility === 'DEPARTMENT' && (!isManager(actor) || !has(actor, 'staff.tasks.update') || !actor.departmentId)) {
      throw new TaskCentreError(403, 'Department-visible tasks require a manager with departmental scope.');
    }
    if (input.visibility === 'CAMPUS' && (!isManager(actor) || !has(actor, 'tasks.view.all') || !actor.campusId)) {
      throw new TaskCentreError(403, 'Campus-visible tasks require explicit campus-wide task permission.');
    }
    if (input.watcherIds?.length) {
      if (actor.role === 'STUDENT' || actor.role === 'PARENT' || input.watcherIds.length > 20) throw new TaskCentreError(403, 'Invalid task watcher list.');
      for (const watcherId of input.watcherIds) {
        const watcher = db.staffAccounts.find((staff) => staff.id === watcherId && staff.status === 'ACTIVE');
        if (!watcher) throw new TaskCentreError(404, 'A selected task watcher is not an active staff account.');
        if (actor.departmentId && watcher.departmentId !== actor.departmentId) throw new TaskCentreError(403, 'Task watchers must belong to your department.');
        if (actor.campusId && watcher.campusId !== actor.campusId) throw new TaskCentreError(403, 'Task watchers must belong to your campus.');
      }
    }
    if (assigningOther && (!isManager(actor) || !has(actor, 'staff.tasks.update'))) {
      throw new TaskCentreError(403, 'You are not authorised to assign tasks to other users.');
    }
    if (actor.role === 'STUDENT' && (assigningOther || input.sourceReferralId)) {
      throw new TaskCentreError(403, 'Students may only create personal tasks.');
    }
    const dueAt = input.dueAt ? new Date(input.dueAt).toISOString() : undefined;
    const assignedToId = input.assignedToId || actor.id;
    let assignedRole = assignedToId === actor.id ? actor.role : String(input.assignedToRole || '');
    let resolvedAssigneeName = cleanText(input.assignedToName, 160);
    if (assigningOther && assignedRole !== 'STUDENT') {
      const staff = db.staffAccounts.find((candidate) => candidate.id === assignedToId && candidate.status === 'ACTIVE');
      if (!staff) throw new TaskCentreError(404, 'The selected staff assignee is not an active staff account.');
      if (actor.departmentId && staff.departmentId !== actor.departmentId) throw new TaskCentreError(403, 'You cannot assign tasks outside your department.');
      if (actor.campusId && staff.campusId !== actor.campusId && !actor.permissions.includes('tasks.assign.cross_campus')) throw new TaskCentreError(403, 'You cannot assign tasks outside your campus.');
      assignedRole = staff.role;
      resolvedAssigneeName = staff.fullName;
    }
    if (assigningOther && assignedRole === 'STUDENT') {
      const regNo = cleanText(input.assignedToRegistrationNumber, 80).toUpperCase();
      if (!regNo) throw new TaskCentreError(400, 'A student registration number is required for student tasks.');
      const studentAccount = db.studentAccounts.find((item) => item.admissionNumber.toUpperCase() === regNo && item.status === 'ACTIVE');
      if (!studentAccount) throw new TaskCentreError(404, 'Active student registration number was not found.');
      if (studentAccount.id !== assignedToId) throw new TaskCentreError(403, 'Student account ID and registration number do not identify the same student.');
      const programme = db.programmes.find((item) => item.name.toLowerCase() === studentAccount.programme.toLowerCase());
      const institutionWide = ['ADMIN', 'PRINCIPAL', 'DEPUTY_PRINCIPAL', 'ACADEMIC_DEAN'].includes(actor.role);
      if (actor.campusId && studentAccount.campusId !== actor.campusId && !institutionWide && !has(actor, 'tasks.assign.cross_campus')) {
        throw new TaskCentreError(403, 'You cannot assign a task to a student outside your campus.');
      }
      if (actor.departmentId && programme && programme.departmentId !== actor.departmentId && !institutionWide && !has(actor, 'tasks.assign.cross_department')) {
        throw new TaskCentreError(403, 'You cannot assign a task to a student outside your department.');
      }
      resolvedAssigneeName = studentAccount.fullName;
    }
    if (input.parentTaskId) {
      const parent = db.tasks.find((candidate) => candidate.id === input.parentTaskId);
      if (!parent || !canViewTask(parent, actor)) throw new TaskCentreError(404, 'Parent task was not found in your scope.');
    }
    if (input.sourceReferralId) {
      const referral = db.certificationState.academicReferrals?.find((r) => r.id === input.sourceReferralId);
      if (!referral) throw new TaskCentreError(404, 'Linked academic referral was not found.');
      if (actor.role === 'STUDENT' || actor.role === 'PARENT') throw new TaskCentreError(403, 'Students and parents cannot create referral-linked tasks.');
      const canAccessReferral = referral.referredById === actor.id || referral.assignedHodId === actor.id || referral.assignedAdvisorId === actor.id ||
        (Boolean(actor.departmentId && actor.departmentId === referral.departmentId) && (actor.permissions.includes('interventions.referral.review') || ['ADMIN', 'PRINCIPAL', 'ACADEMIC_DEAN'].includes(actor.role)));
      if (!canAccessReferral) throw new TaskCentreError(403, 'You cannot create a task from a referral outside your authorised scope.');
    }
    const createdAt = now();
    const task: ServerStaffTask = {
      id: id('tsk'), staffId: assignedToId,
      role: assignedRole as ServerStaffTask['role'],
      title: cleanText(input.title, 160), description: cleanText(input.description, 5000),
      dueAt, status: 'PENDING', createdAt, updatedAt: createdAt,
      createdById: actor.id, createdByName: actor.fullName, createdByRole: actor.role,
      assignedToId, assignedToName: resolvedAssigneeName || (assignedToId === actor.id ? actor.fullName : 'Assigned user'),
      assignedToRole: assignedRole, assignedToRegistrationNumber: input.assignedToRegistrationNumber || null,
      departmentId: input.departmentId || actor.departmentId || null,
      campusId: input.campusId || actor.campusId || null,
      priority: input.priority || 'NORMAL', visibility: input.visibility || 'ASSIGNEE',
      sourceReferralId: input.sourceReferralId || null, sourceModule: input.sourceModule || null,
      sourceRecordId: input.sourceRecordId || null, parentTaskId: input.parentTaskId || null,
      recurrence: input.recurrence || 'NONE', watcherIds: input.watcherIds || [], escalatedAt: null,
      startedAt: null, completedAt: null,
      submittedAt: null, reviewedAt: null, reviewComment: null, completionEvidence: [], comments: [], history: [],
    };
    record(task, actor, 'CREATED');
    if (assigningOther) record(task, actor, 'ASSIGNED', { note: `Assigned to ${task.assignedToName}.` });
    db.tasks.unshift(task);
    if (input.sourceReferralId) {
      const referral = db.certificationState.academicReferrals?.find((r) => r.id === input.sourceReferralId);
      if (referral) {
        referral.linkedTaskIds = [...(referral.linkedTaskIds || []), task.id];
        referral.updatedAt = createdAt;
      }
    }
    saveDb(db);
    return task;
  },

  update(actor: TaskActor, taskId: string, input: Partial<TaskCreateInput>) {
    const db = getDb();
    const task = db.tasks.find((t) => t.id === taskId);
    if (!task || !canViewTask(task, actor)) throw new TaskCentreError(404, 'Task not found in your permitted scope.');
    if (!canManageTask(task, actor)) throw new TaskCentreError(403, 'Only the task creator or an authorised manager can edit task details.');
    if (input.title !== undefined) {
      const title = cleanText(input.title, 160);
      if (title.length < 3) throw new TaskCentreError(400, 'Task title must contain at least 3 characters.');
      task.title = title;
    }
    if (input.description !== undefined) {
      const description = cleanText(input.description, 5000);
      if (description.length < 3) throw new TaskCentreError(400, 'Task description must contain at least 3 characters.');
      task.description = description;
    }
    if (input.dueAt !== undefined) {
      if (input.dueAt && Number.isNaN(Date.parse(input.dueAt))) throw new TaskCentreError(400, 'Task due date is invalid.');
      task.dueAt = input.dueAt ? new Date(input.dueAt).toISOString() : undefined;
    }
    if (input.priority) task.priority = input.priority;
    if (input.visibility) task.visibility = input.visibility;
    task.updatedAt = now(); record(task, actor, 'UPDATED'); saveDb(db); return task;
  },

  changeStatus(actor: TaskActor, taskId: string, nextStatus: StaffTaskStatus, note = '') {
    const db = getDb();
    const task = db.tasks.find((t) => t.id === taskId);
    if (!task || !canViewTask(task, actor)) throw new TaskCentreError(404, 'Task not found in your permitted scope.');
    const isAssignee = task.assignedToId === actor.id || task.staffId === actor.id ||
      (actor.role === 'STUDENT' && Boolean(task.assignedToRegistrationNumber && actor.registrationNumber && task.assignedToRegistrationNumber.toUpperCase() === actor.registrationNumber.toUpperCase()));
    const isCreator = task.createdById === actor.id;
    const reviewAction = nextStatus === 'COMPLETED' || nextStatus === 'REJECTED';
    if (reviewAction && task.status === 'UNDER_REVIEW' && (!isManager(actor) || !has(actor, 'staff.tasks.update'))) {
      throw new TaskCentreError(403, 'Only an authorised reviewer can approve or reject submitted work.');
    }
    if (reviewAction && task.status === 'UNDER_REVIEW' && task.createdById === actor.id) {
      throw new TaskCentreError(403, 'The task creator cannot independently approve their own task.');
    }
    if (!isAssignee && !isCreator && !canManageTask(task, actor)) throw new TaskCentreError(403, 'You cannot change this task status.');
    if (nextStatus === 'UNDER_REVIEW' && !isManager(actor)) throw new TaskCentreError(403, 'Only a supervisor can place a task under review.');
    if (nextStatus === 'REJECTED' && cleanText(note, 2000).length < 5) throw new TaskCentreError(400, 'A rejection reason of at least 5 characters is required.');
    if (!canTransitionTask(task.status, nextStatus)) throw new TaskCentreError(409, `Invalid task transition: ${task.status} to ${nextStatus}.`);
    const previous = task.status;
    task.status = nextStatus;
    task.updatedAt = now();
    if (nextStatus === 'IN_PROGRESS') task.startedAt ||= task.updatedAt;
    if (nextStatus === 'SUBMITTED') task.submittedAt = task.updatedAt;
    if (nextStatus === 'COMPLETED') {
      task.completedAt = task.updatedAt;
      if (task.recurrence && task.recurrence !== 'NONE') {
        const nextDueAt = calculateNextRecurringDueAt(task.dueAt, task.recurrence, new Date(task.updatedAt));
        const nextTask: ServerStaffTask = {
          ...task,
          id: id('tsk'),
          status: 'PENDING',
          dueAt: nextDueAt,
          createdAt: task.updatedAt,
          updatedAt: task.updatedAt,
          startedAt: null,
          completedAt: null,
          submittedAt: null,
          reviewedAt: null,
          reviewComment: null,
          completionEvidence: [],
          comments: [],
          history: [],
          escalatedAt: null,
        };
        record(nextTask, actor, 'RECURRING_INSTANCE_CREATED', { note: `Generated from ${task.id}.` });
        db.tasks.unshift(nextTask);
      }
    }
    if (nextStatus === 'COMPLETED' || nextStatus === 'REJECTED') {
      task.reviewedAt = task.updatedAt;
      task.reviewComment = cleanText(note, 2000) || null;
    }
    record(task, actor, 'STATUS_CHANGED', { fromStatus: previous, toStatus: nextStatus, note: cleanText(note, 2000) || undefined });
    saveDb(db); return task;
  },

  addComment(actor: TaskActor, taskId: string, body: string) {
    const db = getDb();
    const task = db.tasks.find((t) => t.id === taskId);
    if (!task || !canViewTask(task, actor)) throw new TaskCentreError(404, 'Task not found in your permitted scope.');
    const text = cleanText(body, 2000);
    if (text.length < 2) throw new TaskCentreError(400, 'Comment must contain at least 2 characters.');
    const comment = { id: id('tcm'), authorId: actor.id, authorName: actor.fullName, body: text, createdAt: now() };
    ensureTaskArrays(task).comments!.unshift(comment);
    task.updatedAt = comment.createdAt; record(task, actor, 'COMMENT_ADDED'); saveDb(db); return comment;
  },

  addEvidence(actor: TaskActor, taskId: string, documentId: string) {
    const db = getDb();
    const task = db.tasks.find((t) => t.id === taskId);
    if (!task || !canViewTask(task, actor)) throw new TaskCentreError(404, 'Task not found in your permitted scope.');
    if (!(task.assignedToId === actor.id || task.staffId === actor.id || task.createdById === actor.id)) throw new TaskCentreError(403, 'Only the task assignee or creator may attach evidence.');
    const doc = db.documents.find((d) => d.id === documentId);
    if (!doc) throw new TaskCentreError(404, 'Document not found in the Document Management System.');
    const owns = doc.ownerId === actor.id || doc.createdById === actor.id ||
      (actor.registrationNumber && doc.relatedStudentOrStaffId?.toUpperCase() === actor.registrationNumber.toUpperCase());
    if (!owns && !has(actor, 'documents.review')) throw new TaskCentreError(403, 'You do not have permission to attach this document.');
    ensureTaskArrays(task);
    if (!task.completionEvidence!.includes(documentId)) task.completionEvidence!.push(documentId);
    task.updatedAt = now(); record(task, actor, 'EVIDENCE_ATTACHED', { note: `DMS document ${documentId}` });
    saveDb(db); return task;
  },

  delete(actor: TaskActor, taskId: string) {
    const db = getDb();
    const index = db.tasks.findIndex((t) => t.id === taskId);
    if (index < 0) throw new TaskCentreError(404, 'Task not found.');
    const task = db.tasks[index];
    if (task.createdById !== actor.id && !(isManager(actor) && has(actor, 'staff.tasks.update'))) throw new TaskCentreError(403, 'Only the creator or an authorised manager can delete this task.');
    if (task.status !== 'PENDING' && task.status !== 'CANCELLED') throw new TaskCentreError(409, 'Only pending or cancelled tasks can be deleted.');
    db.tasks.splice(index, 1); saveDb(db); return { deleted: true, id: taskId };
  },

  createSubtask(actor: TaskActor, parentTaskId: string, input: TaskCreateInput) {
    const parent = this.get(actor, parentTaskId);
    return this.create(actor, { ...input, parentTaskId: parent.id, sourceReferralId: input.sourceReferralId || parent.sourceReferralId || undefined });
  },

  escalateOverdue(actor: TaskActor) {
    if (!isManager(actor) || !has(actor, 'staff.tasks.update')) throw new TaskCentreError(403, 'Task escalation permission required.');
    const db = getDb();
    const threshold = Date.now();
    const escalated: string[] = [];
    for (const task of db.tasks) {
      if (!canViewTask(task, actor) || !task.dueAt || new Date(task.dueAt).getTime() >= threshold) continue;
      if (TERMINAL.has(task.status) || task.status === 'UNDER_REVIEW' || task.status === 'SUBMITTED' || task.status === 'URGENT') continue;
      const previous = task.status;
      task.status = 'URGENT';
      task.priority = 'CRITICAL';
      task.escalatedAt = now();
      task.updatedAt = task.escalatedAt;
      record(task, actor, 'OVERDUE_ESCALATED', { fromStatus: previous, toStatus: 'URGENT', note: 'Deadline passed without completion.' });
      escalated.push(task.id);
    }
    if (escalated.length) saveDb(db);
    return { escalatedCount: escalated.length, taskIds: escalated };
  },

  dashboard(actor: TaskActor) {
    const tasks = this.list(actor);
    const today = new Date();
    const overdue = tasks.filter((t) => t.dueAt && new Date(t.dueAt) < today && !TERMINAL.has(t.status));
    return {
      total: tasks.length,
      pending: tasks.filter((t) => t.status === 'PENDING' || t.status === 'URGENT').length,
      inProgress: tasks.filter((t) => t.status === 'IN_PROGRESS').length,
      submitted: tasks.filter((t) => t.status === 'SUBMITTED' || t.status === 'UNDER_REVIEW').length,
      completed: tasks.filter((t) => t.status === 'COMPLETED').length,
      overdue: overdue.length,
      critical: tasks.filter((t) => t.priority === 'CRITICAL' && !TERMINAL.has(t.status)).length,
    };
  },
};

export function isTaskStatus(value: unknown): value is StaffTaskStatus {
  return typeof value === 'string' && ['PENDING', 'IN_PROGRESS', 'COMPLETED', 'URGENT', 'SUBMITTED', 'UNDER_REVIEW', 'REJECTED', 'CANCELLED'].includes(value);
}

```

## `server/modules/tasks/taskCentre.routes.ts`

```typescript
import { Router, type NextFunction, type Request, type Response } from 'express';
import { requirePortalAuth } from '../../middleware/auth.ts';
import { STAFF_PERMISSIONS } from '../staff/staff.permissions.ts';
import { TaskCentreError, isTaskStatus, taskCentreService, type TaskActor, type TaskCreateInput } from './taskCentre.service.ts';

export const taskCentreRoutes = Router();

function actorFrom(req: Request): TaskActor {
  if (req.staffUser) {
    return {
      id: req.staffUser.id,
      fullName: req.staffUser.fullName,
      role: req.staffUser.role,
      permissions: req.staffUser.permissions,
      departmentId: req.staffUser.departmentId,
      campusId: req.staffUser.campusId,
    };
  }
  if (req.portalUser) {
    return {
      id: req.portalUser.uid,
      fullName: req.portalUser.fullName,
      role: req.portalUser.primaryRole === 'PARENT' ? 'PARENT' : 'STUDENT',
      permissions: [],
      registrationNumber: req.portalUser.registrationNumber,
      departmentId: req.portalUser.departmentId,
      campusId: req.portalUser.campusId,
    };
  }
  throw new TaskCentreError(401, 'Authentication required.');
}

function taskAuth(req: Request, res: Response, next: NextFunction) {
  return requirePortalAuth(req, res, next);
}

function handle(res: Response, error: unknown) {
  if (error instanceof TaskCentreError) {
    res.status(error.statusCode).json({ success: false, error: error.message });
    return;
  }
  res.status(500).json({ success: false, error: error instanceof Error ? error.message : 'Task operation failed.' });
}

function bodyObject(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new TaskCentreError(400, 'A valid request body is required.');
  return value as Record<string, unknown>;
}

function createInput(value: unknown): TaskCreateInput {
  const b = bodyObject(value);
  const priority = String(b.priority || 'NORMAL').toUpperCase() as TaskCreateInput['priority'];
  const visibility = String(b.visibility || 'ASSIGNEE').toUpperCase() as TaskCreateInput['visibility'];
  return {
    title: String(b.title || ''),
    description: String(b.description || ''),
    assignedToId: b.assignedToId ? String(b.assignedToId) : undefined,
    assignedToName: b.assignedToName ? String(b.assignedToName) : undefined,
    assignedToRole: b.assignedToRole ? String(b.assignedToRole) : undefined,
    assignedToRegistrationNumber: b.assignedToRegistrationNumber ? String(b.assignedToRegistrationNumber) : undefined,
    departmentId: b.departmentId ? String(b.departmentId) : undefined,
    campusId: b.campusId ? String(b.campusId) : undefined,
    dueAt: b.dueAt ? String(b.dueAt) : undefined,
    priority,
    visibility,
    sourceReferralId: b.sourceReferralId ? String(b.sourceReferralId) : undefined,
    sourceModule: b.sourceModule ? String(b.sourceModule) : undefined,
    sourceRecordId: b.sourceRecordId ? String(b.sourceRecordId) : undefined,
    parentTaskId: b.parentTaskId ? String(b.parentTaskId) : undefined,
    recurrence: b.recurrence ? String(b.recurrence).toUpperCase() as TaskCreateInput['recurrence'] : 'NONE',
    watcherIds: Array.isArray(b.watcherIds) ? b.watcherIds.map(String) : undefined,
  };
}

// All endpoints use the same authenticated identity, but the service still applies ownership and scope checks.
taskCentreRoutes.use(taskAuth);

taskCentreRoutes.get('/dashboard', (req, res) => {
  try { res.json({ success: true, data: taskCentreService.dashboard(actorFrom(req)) }); }
  catch (error) { handle(res, error); }
});

taskCentreRoutes.get('/', (req, res) => {
  try {
    const actor = actorFrom(req);
    if (actor.role !== 'STUDENT' && actor.role !== 'PARENT' && !actor.permissions.includes(STAFF_PERMISSIONS.TASK_VIEW)) {
      res.status(403).json({ success: false, error: 'Task viewing permission required.' }); return;
    }
    const data = taskCentreService.list(actor, {
      status: req.query.status ? String(req.query.status) : undefined,
      priority: req.query.priority ? String(req.query.priority) : undefined,
      search: req.query.search ? String(req.query.search) : undefined,
      assignedToMe: req.query.assignedToMe === 'true',
      createdByMe: req.query.createdByMe === 'true',
    });
    res.json({ success: true, data });
  } catch (error) { handle(res, error); }
});

taskCentreRoutes.post('/escalate-overdue', (req, res) => {
  try { res.json({ success: true, data: taskCentreService.escalateOverdue(actorFrom(req)) }); }
  catch (error) { handle(res, error); }
});

taskCentreRoutes.post('/:taskId/subtasks', (req, res) => {
  try {
    const data = taskCentreService.createSubtask(actorFrom(req), req.params.taskId, createInput(req.body));
    res.status(201).json({ success: true, data });
  } catch (error) { handle(res, error); }
});

taskCentreRoutes.get('/:taskId', (req, res) => {
  try { res.json({ success: true, data: taskCentreService.get(actorFrom(req), req.params.taskId) }); }
  catch (error) { handle(res, error); }
});

taskCentreRoutes.post('/', (req, res) => {
  try {
    const actor = actorFrom(req);
    if (actor.role !== 'STUDENT' && !actor.permissions.includes(STAFF_PERMISSIONS.TASK_UPDATE)) {
      res.status(403).json({ success: false, error: 'Task creation permission required.' }); return;
    }
    const data = taskCentreService.create(actor, createInput(req.body));
    res.status(201).json({ success: true, data });
  } catch (error) { handle(res, error); }
});

taskCentreRoutes.patch('/:taskId', (req, res) => {
  try {
    const actor = actorFrom(req);
    const b = bodyObject(req.body);
    const data = taskCentreService.update(actor, req.params.taskId, {
      title: b.title === undefined ? undefined : String(b.title),
      description: b.description === undefined ? undefined : String(b.description),
      dueAt: b.dueAt === undefined ? undefined : String(b.dueAt),
      priority: b.priority === undefined ? undefined : String(b.priority).toUpperCase() as TaskCreateInput['priority'],
      visibility: b.visibility === undefined ? undefined : String(b.visibility).toUpperCase() as TaskCreateInput['visibility'],
    });
    res.json({ success: true, data });
  } catch (error) { handle(res, error); }
});

taskCentreRoutes.post('/:taskId/status', (req, res) => {
  try {
    const b = bodyObject(req.body);
    if (!isTaskStatus(b.status)) throw new TaskCentreError(400, 'Unsupported task status.');
    const data = taskCentreService.changeStatus(actorFrom(req), req.params.taskId, b.status, String(b.note || ''));
    res.json({ success: true, data });
  } catch (error) { handle(res, error); }
});

taskCentreRoutes.post('/:taskId/comments', (req, res) => {
  try {
    const b = bodyObject(req.body);
    const data = taskCentreService.addComment(actorFrom(req), req.params.taskId, String(b.body || ''));
    res.status(201).json({ success: true, data });
  } catch (error) { handle(res, error); }
});

taskCentreRoutes.post('/:taskId/evidence', (req, res) => {
  try {
    const b = bodyObject(req.body);
    if (!b.documentId) throw new TaskCentreError(400, 'DMS documentId is required.');
    const data = taskCentreService.addEvidence(actorFrom(req), req.params.taskId, String(b.documentId));
    res.status(201).json({ success: true, data });
  } catch (error) { handle(res, error); }
});

taskCentreRoutes.delete('/:taskId', (req, res) => {
  try { res.json({ success: true, data: taskCentreService.delete(actorFrom(req), req.params.taskId) }); }
  catch (error) { handle(res, error); }
});

```

## `server/modules/interventions/academicInterventions.service.ts`

```typescript
import { getDb, saveDb, type PortalDatabase } from '../../data/store.ts';
import type {
  AcademicReferralRecord,
  AcademicReferralStatus,
  AcademicWarningAlertRecord,
  InterventionActivityRecord,
  InterventionPlanRecord,
  InterventionReviewRecord,
  WarningRuleCode,
} from '../certification/certification.types.ts';

export class InterventionError extends Error {
  statusCode: number;
  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
  }
}

export interface InterventionActor {
  id: string;
  fullName: string;
  role: string;
  departmentId?: string | null;
  campusId?: string | null;
  email?: string;
  registrationNumber?: string;
  permissions?: string[];
  guardianStudentRegNos?: string[];
  guardianConsentVerified?: boolean;
}

const SEED_ALERTS: AcademicWarningAlertRecord[] = [
  {
    id: 'awal-seed-001',
    studentRegNo: 'HCA/STU/2026/025',
    studentName: 'Brian Kipchoge',
    departmentId: 'cdept-ict',
    ruleCode: 'LOW_ATTENDANCE',
    periodKey: '2026-T1',
    severity: 'WARNING',
    metricSummary: 'Attendance at 68% across ICDL-M03 sessions (threshold 75%).',
    status: 'REFERRED',
    referralId: 'aref-seed-001',
    createdAt: '2026-03-01T08:00:00.000Z',
    updatedAt: '2026-03-02T09:00:00.000Z',
  },
];

const SEED_REFERRALS: AcademicReferralRecord[] = [
  {
    id: 'aref-seed-001',
    referralRef: 'REF-2026-0001',
    studentRegNo: 'HCA/STU/2026/025',
    studentName: 'Brian Kipchoge',
    departmentId: 'cdept-ict',
    unitCode: 'ICDL-M03',
    reasonCategory: 'ATTENDANCE',
    summary: 'Missed 3 consecutive practical spreadsheet lab workshops and needs structured catch-up exercises.',
    referredById: 'usr-lecturer-kamau',
    referredByName: 'Eng. Peter Kamau Njoroge',
    assignedHodId: 'usr-hod-001',
    assignedAdvisorId: 'usr-lecturer-kamau',
    assignedAdvisorName: 'Eng. Peter Kamau Njoroge',
    status: 'IN_PROGRESS',
    decisionNote: 'HOD approved practical catch-up schedule with weekly tutor sign-off.',
    createdAt: '2026-03-02T09:00:00.000Z',
    updatedAt: '2026-03-03T10:00:00.000Z',
  },
];

const SEED_PLANS: InterventionPlanRecord[] = [
  {
    id: 'iplan-seed-001',
    referralId: 'aref-seed-001',
    studentRegNo: 'HCA/STU/2026/025',
    title: 'ICDL Spreadsheets Mastery & Lab Catch-Up Plan',
    academicGoal: 'Achieve >= 75% attendance and pass mock practical workbook before final sitting.',
    targetDate: '2026-04-30',
    ownerAdvisorId: 'usr-lecturer-kamau',
    ownerAdvisorName: 'Eng. Peter Kamau Njoroge',
    status: 'ACTIVE',
    createdAt: '2026-03-03T10:15:00.000Z',
    updatedAt: '2026-03-03T10:15:00.000Z',
  },
];

const SEED_ACTIVITIES: InterventionActivityRecord[] = [
  {
    id: 'iact-seed-001',
    planId: 'iplan-seed-001',
    studentRegNo: 'HCA/STU/2026/025',
    title: 'Complete Pivot Table & XLOOKUP Catch-Up Worksheet',
    instructions: 'Upload completed workbook in DMS and submit the document ID here for lecturer review.',
    dueDate: '2026-04-15',
    status: 'PENDING',
    documentId: null,
    studentCompletionNote: null,
    completedAt: null,
    createdAt: '2026-03-03T10:20:00.000Z',
  },
];

const SEED_REVIEWS: InterventionReviewRecord[] = [
  {
    id: 'irev-seed-001',
    planId: 'iplan-seed-001',
    reviewerId: 'usr-hod-001',
    reviewerName: 'Dr. Margaret Wambui',
    outcome: 'ON_TRACK',
    progressNote: 'Student attended remedial lab session 1 and resumed weekly practice.',
    nextReviewDate: '2026-04-20',
    createdAt: '2026-03-10T11:00:00.000Z',
  },
];

export function ensureInterventionsState(db: PortalDatabase) {
  const cs = db.certificationState;
  if (!Array.isArray(cs.academicWarningAlerts) || cs.academicWarningAlerts.length === 0) {
    cs.academicWarningAlerts = SEED_ALERTS.map((a) => ({ ...a }));
  }
  if (!Array.isArray(cs.academicReferrals) || cs.academicReferrals.length === 0) {
    cs.academicReferrals = SEED_REFERRALS.map((r) => ({ ...r }));
  }
  if (!Array.isArray(cs.interventionPlans) || cs.interventionPlans.length === 0) {
    cs.interventionPlans = SEED_PLANS.map((p) => ({ ...p }));
  }
  if (!Array.isArray(cs.interventionActivities) || cs.interventionActivities.length === 0) {
    cs.interventionActivities = SEED_ACTIVITIES.map((a) => ({ ...a }));
  }
  if (!Array.isArray(cs.interventionReviews) || cs.interventionReviews.length === 0) {
    cs.interventionReviews = SEED_REVIEWS.map((r) => ({ ...r }));
  }
  return cs;
}

function assertNoConfidentialCounsellingPayload(payload: Record<string, unknown>) {
  const forbiddenKeys = [
    'counsellingNotes',
    'counselingNotes',
    'welfareCaseId',
    'medicalNotes',
    'studentWelfareConfidential',
  ];
  for (const key of forbiddenKeys) {
    if (payload[key] !== undefined && payload[key] !== null && payload[key] !== '') {
      throw new InterventionError(
        403,
        'Privacy boundary violation: confidential Student Welfare / Counselling notes cannot be attached to academic intervention records.'
      );
    }
  }
  const combined = `${payload.summary || ''} ${payload.decisionNote || ''} ${payload.progressNote || ''}`.toUpperCase();
  if (combined.includes('STUDENT_WELFARE_CONFIDENTIAL')) {
    throw new InterventionError(
      403,
      'Privacy boundary violation: confidential welfare scope cannot be referenced in academic interventions.'
    );
  }
}

function resolveStudent(db: PortalDatabase, regNo: string) {
  const norm = regNo.trim().toUpperCase();
  const stu = db.studentAccounts.find((student) => student.admissionNumber.toUpperCase() === norm);
  const prog = db.certificationState.progressions.find(
    (progression) => progression.studentRegNo.toUpperCase() === norm
  );
  const programme = db.programmes.find((item) =>
    item.id === prog?.programmeId || item.name.toLowerCase() === (stu?.programme || prog?.programmeName || '').toLowerCase()
  );
  return {
    studentRegNo: norm,
    studentName: stu?.fullName || prog?.studentName || norm,
    departmentId: programme?.departmentId || 'cdept-ict',
  };
}

const REFERRAL_TRANSITIONS: Record<AcademicReferralStatus, AcademicReferralStatus[]> = {
  SUBMITTED: ['UNDER_HOD_REVIEW', 'ASSIGNED', 'REJECTED'],
  UNDER_HOD_REVIEW: ['ACCEPTED', 'ASSIGNED', 'REJECTED'],
  ACCEPTED: ['ASSIGNED', 'IN_PROGRESS', 'ESCALATED'],
  ASSIGNED: ['IN_PROGRESS', 'ESCALATED'],
  IN_PROGRESS: ['AWAITING_STUDENT', 'COMPLETED', 'ESCALATED'],
  AWAITING_STUDENT: ['IN_PROGRESS', 'ESCALATED'],
  ESCALATED: ['IN_PROGRESS', 'COMPLETED'],
  COMPLETED: ['CLOSED'],
  CLOSED: [],
  REJECTED: [],
};

export function isReferralTransitionAllowed(current: AcademicReferralStatus, next: AcademicReferralStatus): boolean {
  return (REFERRAL_TRANSITIONS[current] || []).includes(next);
}

function assertReferralTransition(current: AcademicReferralStatus, next: AcademicReferralStatus) {
  if (!isReferralTransitionAllowed(current, next)) {
    throw new InterventionError(409, `Referral cannot move from ${current} to ${next}.`);
  }
}

export const academicInterventionsService = {
  /**
   * Evaluates configurable early-warning rules and creates deduplicated alerts per (studentRegNo, ruleCode, periodKey).
   */
  evaluateEarlyWarnings(input?: {
    periodKey?: string;
    attendanceThresholdPct?: number;
    failureCountThreshold?: number;
    missingAssignmentsThreshold?: number;
  }) {
    const db = getDb();
    const cs = ensureInterventionsState(db);
    const periodKey = (input?.periodKey || '2026-T1').trim();
    const attendanceMin = Number(input?.attendanceThresholdPct ?? 75);
    const failureThreshold = Number(input?.failureCountThreshold ?? 2);
    const missingThreshold = Number(input?.missingAssignmentsThreshold ?? 2);

    const created: AcademicWarningAlertRecord[] = [];
    const skippedDuplicates: number[] = [0];

    const recordAlertIfNew = (
      studentRegNo: string,
      studentName: string,
      departmentId: string,
      ruleCode: WarningRuleCode,
      severity: AcademicWarningAlertRecord['severity'],
      metricSummary: string
    ) => {
      const norm = studentRegNo.trim().toUpperCase();
      const duplicate = cs.academicWarningAlerts!.find(
        (a) =>
          a.studentRegNo.toUpperCase() === norm &&
          a.ruleCode === ruleCode &&
          a.periodKey === periodKey &&
          (a.status === 'OPEN' || a.status === 'REFERRED')
      );
      if (duplicate) {
        skippedDuplicates[0] += 1;
        return;
      }
      const now = new Date().toISOString();
      const alert: AcademicWarningAlertRecord = {
        id: `awal-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        studentRegNo: norm,
        studentName,
        departmentId,
        ruleCode,
        periodKey,
        severity,
        metricSummary,
        status: 'OPEN',
        referralId: null,
        createdAt: now,
        updatedAt: now,
      };
      cs.academicWarningAlerts!.unshift(alert);
      created.push(alert);
    };

    // 1. Check LOW_ATTENDANCE from attendance records (without touching confidential counselling notes)
    const attendanceByStudent = new Map<string, { present: number; total: number }>();
    for (const sess of db.attendanceSessions) {
      for (const mark of sess.records || []) {
        const key = mark.studentRegNo.trim().toUpperCase();
        const cur = attendanceByStudent.get(key) || { present: 0, total: 0 };
        if (mark.status !== 'EXCUSED') {
          cur.total += 1;
          if (mark.status === 'PRESENT' || mark.status === 'LATE') {
            cur.present += 1;
          }
        }
        attendanceByStudent.set(key, cur);
      }
    }
    for (const [regNo, stats] of attendanceByStudent.entries()) {
      if (stats.total > 0) {
        const pct = Math.round((stats.present / stats.total) * 100);
        if (pct < attendanceMin) {
          const stu = resolveStudent(db, regNo);
          recordAlertIfNew(
            regNo,
            stu.studentName,
            stu.departmentId,
            'LOW_ATTENDANCE',
            pct < 60 ? 'CRITICAL' : 'WARNING',
            `Attendance at ${pct}% (${stats.present}/${stats.total} sessions; minimum ${attendanceMin}%).`
          );
        }
      }
    }

    // 2. Check REPEATED_UNIT_FAILURE from released/approved marks
    const failuresByStudent = new Map<string, number>();
    for (const sub of cs.markingSubmissions) {
      if (sub.moderationStatus !== 'RELEASED') continue;
      if (sub.objectiveScore + sub.manualScore < sub.passMark) {
        const key = sub.studentRegNo.trim().toUpperCase();
        failuresByStudent.set(key, (failuresByStudent.get(key) || 0) + 1);
      }
    }
    for (const [regNo, failCount] of failuresByStudent.entries()) {
      if (failCount >= failureThreshold) {
        const stu = resolveStudent(db, regNo);
        recordAlertIfNew(
          regNo,
          stu.studentName,
          stu.departmentId,
          'REPEATED_UNIT_FAILURE',
          'CRITICAL',
          `${failCount} failed assessment(s) recorded (threshold ${failureThreshold}).`
        );
      }
    }

    // 3. Check MISSING_ASSIGNMENTS from module assignments stuck at 0%
    const incompleteByStudent = new Map<string, number>();
    for (const asg of cs.moduleAssignments) {
      if (asg.progressPercent === 0 && asg.status !== 'COMPLETED') {
        const key = asg.studentRegNo.trim().toUpperCase();
        incompleteByStudent.set(key, (incompleteByStudent.get(key) || 0) + 1);
      }
    }
    for (const [regNo, count] of incompleteByStudent.entries()) {
      if (count >= missingThreshold) {
        const stu = resolveStudent(db, regNo);
        recordAlertIfNew(
          regNo,
          stu.studentName,
          stu.departmentId,
          'MISSING_ASSIGNMENTS',
          'WATCH',
          `${count} assigned unit(s) with 0% coursework activity (threshold ${missingThreshold}).`
        );
      }
    }

    if (created.length > 0) {
      saveDb(db);
    }

    return {
      periodKey,
      createdCount: created.length,
      deduplicatedSkippedCount: skippedDuplicates[0],
      created,
      allAlerts: cs.academicWarningAlerts!,
    };
  },

  listDashboard(actor: InterventionActor) {
    const db = getDb();
    const cs = ensureInterventionsState(db);

    if (actor.role === 'PARENT') {
      // Guardian access must use the dedicated consent-verified summary method.
      return { alerts: [], referrals: [], plans: [], activities: [], reviews: [] };
    }

    if (actor.role === 'STUDENT' || (actor.registrationNumber && actor.role !== 'PARENT')) {
      if (!actor.registrationNumber) return { alerts: [], referrals: [], plans: [], activities: [], reviews: [] };
      const regNo = actor.registrationNumber.trim().toUpperCase();
      return {
        alerts: cs.academicWarningAlerts!.filter((a) => a.studentRegNo.toUpperCase() === regNo),
        referrals: cs.academicReferrals!
          .filter((r) => r.studentRegNo.toUpperCase() === regNo)
          .map((referral) => ({
            ...referral,
            // Students receive progress information, not internal reviewer notes or staff identifiers.
            decisionNote: null,
            reviewHistory: [],
            assignedHodId: null,
            referredById: '',
          })),
        plans: cs.interventionPlans!.filter((p) => p.studentRegNo.toUpperCase() === regNo),
        activities: cs.interventionActivities!.filter((act) => act.studentRegNo.toUpperCase() === regNo),
        reviews: cs.interventionReviews!
          .filter((rev) =>
            cs.interventionPlans!.some(
              (p) => p.id === rev.planId && p.studentRegNo.toUpperCase() === regNo
            )
          )
          .map((rev) => ({
            id: rev.id,
            planId: rev.planId,
            outcome: rev.outcome,
            nextReviewDate: rev.nextReviewDate,
            createdAt: rev.createdAt,
          })),
      };
    }

    const canReview = Boolean(actor.permissions?.includes('interventions.referral.review'));
    const institutionWide = canReview && ['ADMIN', 'PRINCIPAL', 'DEPUTY_PRINCIPAL', 'ACADEMIC_DEAN'].includes(actor.role);
    const visibleReferrals = cs.academicReferrals!.filter((ref) => {
      if (institutionWide) return true;
      if (actor.role === 'HOD' && actor.departmentId) return ref.departmentId === actor.departmentId;
      if (actor.departmentId && canReview) return ref.departmentId === actor.departmentId;
      return ref.referredById === actor.id || ref.assignedHodId === actor.id || ref.assignedAdvisorId === actor.id;
    });
    const visibleReferralIds = new Set(visibleReferrals.map((ref) => ref.id));
    const visiblePlans = cs.interventionPlans!.filter((plan) => visibleReferralIds.has(plan.referralId) || plan.ownerAdvisorId === actor.id);
    const visiblePlanIds = new Set(visiblePlans.map((plan) => plan.id));
    const visibleStudentRegs = new Set(visibleReferrals.map((ref) => ref.studentRegNo.toUpperCase()));
    return {
      alerts: cs.academicWarningAlerts!.filter((alert) => institutionWide ||
        (actor.departmentId ? alert.departmentId === actor.departmentId : visibleStudentRegs.has(alert.studentRegNo.toUpperCase()))),
      referrals: visibleReferrals,
      plans: visiblePlans,
      activities: cs.interventionActivities!.filter((activity) => visiblePlanIds.has(activity.planId) || activity.studentRegNo.toUpperCase() === actor.registrationNumber?.toUpperCase()),
      reviews: cs.interventionReviews!.filter((review) => visiblePlanIds.has(review.planId)),
    };
  },

  createReferral(
    actor: InterventionActor,
    input: {
      studentRegNo: string;
      unitCode: string;
      reasonCategory: AcademicReferralRecord['reasonCategory'];
      summary: string;
      alertId?: string;
      [key: string]: unknown;
    }
  ): AcademicReferralRecord {
    assertNoConfidentialCounsellingPayload(input);
    const db = getDb();
    const cs = ensureInterventionsState(db);
    const stu = resolveStudent(db, input.studentRegNo || '');
    const summary = (input.summary || '').trim();
    const unitCode = (input.unitCode || '').trim().toUpperCase();
    const knownStudent = db.studentAccounts.some((student) => student.admissionNumber.toUpperCase() === stu.studentRegNo) ||
      cs.progressions.some((progression) => progression.studentRegNo.toUpperCase() === stu.studentRegNo);
    if (!knownStudent) throw new InterventionError(404, 'Student registration number was not found.');
    const allowedReasons = ['ATTENDANCE', 'ASSESSMENT_FAILURE', 'COURSEWORK_BACKLOG', 'PROGRESSION_RISK'];
    if (!allowedReasons.includes(input.reasonCategory)) throw new InterventionError(400, 'Unsupported academic referral category.');
    if (!stu.studentRegNo || !unitCode || summary.length < 10) {
      throw new InterventionError(
        400,
        'studentRegNo, unitCode, and a summary of at least 10 characters are required.'
      );
    }

    const now = new Date().toISOString();
    const seq = cs.academicReferrals!.length + 1;
    const referral: AcademicReferralRecord = {
      id: `aref-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      referralRef: `REF-2026-${String(seq).padStart(4, '0')}`,
      studentRegNo: stu.studentRegNo,
      studentName: stu.studentName,
      departmentId: stu.departmentId,
      unitCode,
      reasonCategory: input.reasonCategory || 'ASSESSMENT_FAILURE',
      summary,
      referredById: actor.id,
      referredByName: actor.fullName,
      assignedHodId: null,
      assignedAdvisorId: null,
      assignedAdvisorName: null,
      status: 'SUBMITTED',
      decisionNote: null,
      priority: input.priority === 'LOW' || input.priority === 'HIGH' || input.priority === 'CRITICAL' ? input.priority : 'NORMAL',
      targetResolutionDate: input.targetResolutionDate ? String(input.targetResolutionDate) : null,
      linkedTaskIds: [],
      lastReviewedById: null,
      lastReviewedAt: null,
      reviewHistory: [],
      createdAt: now,
      updatedAt: now,
    };
    cs.academicReferrals!.unshift(referral);

    if (input.alertId) {
      const alert = cs.academicWarningAlerts!.find((a) => a.id === input.alertId);
      if (alert) {
        alert.status = 'REFERRED';
        alert.referralId = referral.id;
        alert.updatedAt = now;
      }
    }

    saveDb(db);
    return referral;
  },

  reviewReferral(
    actor: InterventionActor,
    referralId: string,
    input: {
      status: AcademicReferralStatus;
      assignedAdvisorId?: string;
      assignedAdvisorName?: string;
      decisionNote?: string;
      [key: string]: unknown;
    }
  ): AcademicReferralRecord {
    assertNoConfidentialCounsellingPayload(input);
    const db = getDb();
    const cs = ensureInterventionsState(db);
    const ref = cs.academicReferrals!.find((r) => r.id === referralId);
    if (!ref) {
      throw new InterventionError(404, 'Academic referral not found.');
    }
    const institutionWideReviewer = ['ADMIN', 'PRINCIPAL', 'DEPUTY_PRINCIPAL', 'ACADEMIC_DEAN'].includes(actor.role);
    const isReferralParticipant = ref.referredById === actor.id || ref.assignedHodId === actor.id || ref.assignedAdvisorId === actor.id;
    if (!institutionWideReviewer && !isReferralParticipant && (!actor.departmentId || ref.departmentId !== actor.departmentId)) {
      throw new InterventionError(403, 'You can only review referrals within your authorised department or assigned caseload.');
    }
    if (ref.referredById === actor.id && ['ACCEPTED', 'ASSIGNED', 'REJECTED', 'CLOSED'].includes(input.status)) {
      throw new InterventionError(403, 'A referral creator cannot make the independent approval decision on their own referral.');
    }

    if (!input.status || !Object.prototype.hasOwnProperty.call(REFERRAL_TRANSITIONS, input.status)) {
      throw new InterventionError(400, 'A valid referral status is required.');
    }
    assertReferralTransition(ref.status, input.status);
    const decisionNote = (input.decisionNote || '').trim();
    if ((input.status === 'REJECTED' || input.status === 'CLOSED') && decisionNote.length < 5) {
      throw new InterventionError(400, 'A decision note of at least 5 characters is required to reject or close a referral.');
    }
    if (input.assignedAdvisorId && input.assignedAdvisorId === actor.id && actor.role === 'STUDENT') {
      throw new InterventionError(403, 'Students cannot assign themselves as academic advisors.');
    }
    if (input.status === 'ASSIGNED' && !input.assignedAdvisorId && !ref.assignedAdvisorId) {
      throw new InterventionError(400, 'Select an active advisor before assigning the referral.');
    }
    let verifiedAdvisor: (typeof db.staffAccounts)[number] | undefined;
    if (input.assignedAdvisorId) {
      verifiedAdvisor = db.staffAccounts.find((staff) => staff.id === input.assignedAdvisorId && staff.status === 'ACTIVE');
      if (!verifiedAdvisor) throw new InterventionError(404, 'The selected advisor is not an active staff account.');
      if (verifiedAdvisor.departmentId !== ref.departmentId) throw new InterventionError(403, 'The selected advisor must belong to the referral department.');
    } else if (input.assignedAdvisorName) {
      throw new InterventionError(400, 'Advisor name cannot be assigned without a verified advisor account ID.');
    }

    const fromStatus = ref.status;
    const now = new Date().toISOString();
    ref.status = input.status;
    ref.assignedHodId = actor.id;
    ref.lastReviewedById = actor.id;
    ref.lastReviewedAt = now;
    ref.reviewHistory ??= [];
    ref.reviewHistory.unshift({
      reviewerId: actor.id,
      reviewerName: actor.fullName,
      fromStatus,
      toStatus: input.status,
      note: decisionNote,
      createdAt: now,
    });
    if (verifiedAdvisor) {
      ref.assignedAdvisorId = verifiedAdvisor.id;
      ref.assignedAdvisorName = verifiedAdvisor.fullName;
    }
    if (decisionNote) ref.decisionNote = decisionNote;
    ref.updatedAt = now;
    saveDb(db);
    return ref;
  },

  createInterventionPlan(
    actor: InterventionActor,
    input: {
      referralId: string;
      title: string;
      academicGoal: string;
      targetDate: string;
      activities?: Array<{ title: string; instructions: string; dueDate: string }>;
      [key: string]: unknown;
    }
  ) {
    assertNoConfidentialCounsellingPayload(input);
    const db = getDb();
    const cs = ensureInterventionsState(db);
    const ref = cs.academicReferrals!.find((r) => r.id === input.referralId);
    if (!ref) {
      throw new InterventionError(404, 'Academic referral not found.');
    }
    if (!['ACCEPTED', 'ASSIGNED', 'IN_PROGRESS', 'ESCALATED'].includes(ref.status)) {
      throw new InterventionError(409, 'An intervention plan can only be created after a referral has been accepted or assigned.');
    }
    if (actor.role === 'HOD' && actor.departmentId && ref.departmentId !== actor.departmentId) {
      throw new InterventionError(403, 'You can only create plans for referrals in your department.');
    }

    const title = (input.title || '').trim();
    const goal = (input.academicGoal || '').trim();
    if (!title || !goal || !input.targetDate) {
      throw new InterventionError(400, 'Plan title, academicGoal, and targetDate are required.');
    }

    const now = new Date().toISOString();
    const plan: InterventionPlanRecord = {
      id: `iplan-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      referralId: ref.id,
      studentRegNo: ref.studentRegNo,
      title,
      academicGoal: goal,
      targetDate: input.targetDate,
      ownerAdvisorId: ref.assignedAdvisorId || actor.id,
      ownerAdvisorName: ref.assignedAdvisorName || actor.fullName,
      status: 'ACTIVE',
      createdAt: now,
      updatedAt: now,
    };
    cs.interventionPlans!.unshift(plan);

    const createdActivities: InterventionActivityRecord[] = (input.activities || []).map(
      (act, idx) => {
        const rec: InterventionActivityRecord = {
          id: `iact-${Date.now()}-${idx + 1}`,
          planId: plan.id,
          studentRegNo: ref.studentRegNo,
          title: act.title.trim(),
          instructions: act.instructions.trim(),
          dueDate: act.dueDate,
          status: 'PENDING',
          documentId: null,
          studentCompletionNote: null,
          completedAt: null,
          createdAt: now,
        };
        cs.interventionActivities!.unshift(rec);
        return rec;
      }
    );

    ref.status = 'IN_PROGRESS';
    ref.updatedAt = now;
    saveDb(db);
    return { plan, activities: createdActivities };
  },

  completeInterventionActivity(
    actor: InterventionActor,
    activityId: string,
    input: { documentId?: string; studentCompletionNote?: string }
  ): InterventionActivityRecord {
    const db = getDb();
    const cs = ensureInterventionsState(db);
    const act = cs.interventionActivities!.find((a) => a.id === activityId);
    if (!act) {
      throw new InterventionError(404, 'Intervention activity not found.');
    }

    const isStudent = actor.role === 'STUDENT' || Boolean(actor.registrationNumber);
    if (isStudent && act.studentRegNo.toUpperCase() !== actor.registrationNumber!.trim().toUpperCase()) {
      throw new InterventionError(
        403,
        'Students can only submit completion for their own intervention plan activities.'
      );
    }

    if (input.documentId) {
      const doc = db.documents.find((d) => d.id === input.documentId);
      if (!doc) {
        throw new InterventionError(404, 'Referenced DMS document not found.');
      }
      if (isStudent) {
        const normReg = actor.registrationNumber!.trim().toUpperCase();
        const ownsDoc =
          doc.ownerId === actor.id ||
          doc.createdById === actor.id ||
          (doc.relatedStudentOrStaffId &&
            doc.relatedStudentOrStaffId.toUpperCase() === normReg);
        if (!ownsDoc) {
          throw new InterventionError(403, 'You can only attach DMS documents belonging to your own record.');
        }
      }
      act.documentId = doc.id;
    }

    act.studentCompletionNote = (input.studentCompletionNote || '').trim() || 'Completed by student.';
    act.status = 'COMPLETED';
    act.completedAt = new Date().toISOString();
    saveDb(db);
    return act;
  },

  reviewInterventionPlan(
    actor: InterventionActor,
    planId: string,
    input: {
      outcome: InterventionReviewRecord['outcome'];
      progressNote: string;
      nextReviewDate?: string;
      [key: string]: unknown;
    }
  ) {
    assertNoConfidentialCounsellingPayload(input);
    const db = getDb();
    const cs = ensureInterventionsState(db);
    const plan = cs.interventionPlans!.find((p) => p.id === planId);
    if (!plan) {
      throw new InterventionError(404, 'Intervention plan not found.');
    }
    const note = (input.progressNote || '').trim();
    if (note.length < 5) {
      throw new InterventionError(400, 'Progress note must be at least 5 characters.');
    }
    const ref = cs.academicReferrals!.find((item) => item.id === plan.referralId);
    if (!ref) throw new InterventionError(404, 'Linked academic referral not found.');
    const isPlanOwner = plan.ownerAdvisorId === actor.id;
    const isScopedReviewer = ['ADMIN', 'PRINCIPAL', 'DEPUTY_PRINCIPAL', 'ACADEMIC_DEAN'].includes(actor.role) ||
      (actor.role === 'HOD' && actor.departmentId === ref.departmentId);
    if (!isPlanOwner && !isScopedReviewer) throw new InterventionError(403, 'You are not authorised to review this intervention plan.');
    if (!['ON_TRACK', 'NEEDS_SUPPORT', 'COMPLETED', 'ESCALATED_TO_DEAN'].includes(input.outcome)) {
      throw new InterventionError(400, 'Unsupported intervention review outcome.');
    }
    if (input.outcome === 'COMPLETED') assertReferralTransition(ref.status, 'COMPLETED');
    if (input.outcome === 'ESCALATED_TO_DEAN' && ref.status !== 'ESCALATED') assertReferralTransition(ref.status, 'ESCALATED');

    const now = new Date().toISOString();
    const review: InterventionReviewRecord = {
      id: `irev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      planId: plan.id,
      reviewerId: actor.id,
      reviewerName: actor.fullName,
      outcome: input.outcome,
      progressNote: note,
      nextReviewDate: input.nextReviewDate || null,
      createdAt: now,
    };
    cs.interventionReviews!.unshift(review);

    if (input.outcome === 'COMPLETED') {
      plan.status = 'COMPLETED';
      ref.status = 'COMPLETED';
      ref.updatedAt = now;
    } else if (input.outcome === 'ESCALATED_TO_DEAN') {
      plan.status = 'ESCALATED';
      const previousReferralStatus = ref.status;
      ref.status = 'ESCALATED';
      ref.updatedAt = now;
      ref.lastReviewedById = actor.id;
      ref.lastReviewedAt = now;
      ref.reviewHistory ??= [];
      ref.reviewHistory.unshift({ reviewerId: actor.id, reviewerName: actor.fullName, fromStatus: previousReferralStatus, toStatus: 'ESCALATED', note, createdAt: now });
    }
    plan.updatedAt = now;

    saveDb(db);
    return { plan, review };
  },

  /**
   * Guardian academic support summary requiring verified guardian link + consent.
   * Exposes only high-level support status; never exposes staff notes or counselling data.
   */
  getParentInterventionSummary(guardianActor: InterventionActor, studentRegNo: string) {
    const db = getDb();
    const cs = ensureInterventionsState(db);
    const targetReg = studentRegNo.trim().toUpperCase();

    const linkedList = (guardianActor.guardianStudentRegNos || []).map((r) =>
      r.trim().toUpperCase()
    );
    const isLinked = linkedList.includes(targetReg);
    if (!isLinked || !guardianActor.guardianConsentVerified) {
      throw new InterventionError(
        403,
        'Guardian access requires a verified parent/guardian link and active student/institutional consent.'
      );
    }

    const plans = cs.interventionPlans!.filter((p) => p.studentRegNo.toUpperCase() === targetReg);
    const activities = cs.interventionActivities!.filter(
      (a) => a.studentRegNo.toUpperCase() === targetReg
    );

    return {
      studentRegNo: targetReg,
      studentName: resolveStudent(db, targetReg).studentName,
      activeSupportPlanCount: plans.filter((p) => p.status === 'ACTIVE').length,
      plans: plans.map((p) => ({
        id: p.id,
        title: p.title,
        academicGoal: p.academicGoal,
        targetDate: p.targetDate,
        status: p.status,
      })),
      pendingActivitiesCount: activities.filter((a) => a.status === 'PENDING').length,
      completedActivitiesCount: activities.filter(
        (a) => a.status === 'COMPLETED' || a.status === 'VERIFIED'
      ).length,
    };
  },
};

```

## `server/modules/interventions/academicInterventions.routes.ts`

```typescript
import { Router, type NextFunction, type Request, type Response } from 'express';
import { requireAuth, requirePortalAuth } from '../../middleware/auth.ts';
import { STAFF_PERMISSIONS } from '../staff/staff.permissions.ts';
import { taskCentreService, TaskCentreError } from '../tasks/taskCentre.service.ts';
import {
  InterventionError,
  academicInterventionsService,
  type InterventionActor,
} from './academicInterventions.service.ts';

export const interventionsRoutes = Router();

function getActor(req: Request): InterventionActor {
  if (req.portalUser) {
    return {
      id: req.portalUser.uid,
      fullName: req.portalUser.fullName,
      role: req.portalUser.primaryRole === 'PARENT' ? 'PARENT' : 'STUDENT',
      departmentId: req.portalUser.departmentId,
      campusId: req.portalUser.campusId,
      email: req.portalUser.email,
      registrationNumber: req.portalUser.registrationNumber || undefined,
    };
  }
  if (req.staffUser) {
    return {
      id: req.staffUser.id,
      fullName: req.staffUser.fullName,
      role: req.staffUser.role,
      departmentId: req.staffUser.departmentId,
      campusId: req.staffUser.campusId,
      email: req.staffUser.email,
      permissions: req.staffUser.permissions,
    };
  }
  throw new InterventionError(401, 'Authentication required.');
}

function requireAnyAuthenticated(req: Request, res: Response, next: NextFunction) {
  if (req.portalUser) return next();
  return requireAuth(req, res, next);
}

function requireStaffPerm(permission: string) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.staffUser) {
      res.status(401).json({ success: false, error: 'Staff authentication required.' });
      return;
    }
    if (!req.staffUser.permissions.includes(permission)) {
      res.status(403).json({
        success: false,
        error: `Access denied. Requires ${permission} permission.`,
      });
      return;
    }
    next();
  };
}

function handleError(res: Response, err: unknown) {
  if (err instanceof TaskCentreError) {
    res.status(err.statusCode).json({ success: false, error: err.message });
    return;
  }
  if (err instanceof InterventionError) {
    res.status(err.statusCode).json({ success: false, error: err.message });
    return;
  }
  res.status(500).json({
    success: false,
    error: err instanceof Error ? err.message : 'Academic intervention operation failed.',
  });
}

// Strict boundary: counselling / confidential welfare endpoints are never served here
interventionsRoutes.all('/counselling*', (_req, res) => {
  res.status(403).json({
    success: false,
    error: 'Confidential Student Welfare / Counselling records are strictly isolated from Academic Interventions.',
  });
});

// Student's own improvement plan & activities
interventionsRoutes.get('/me', requirePortalAuth, (req, res) => {
  try {
    res.json({ success: true, data: academicInterventionsService.listDashboard(getActor(req)) });
  } catch (err) {
    handleError(res, err);
  }
});

interventionsRoutes.post('/activities/:activityId/complete', requirePortalAuth, (req, res) => {
  try {
    const updated = academicInterventionsService.completeInterventionActivity(
      getActor(req),
      req.params.activityId,
      req.body || {}
    );
    res.json({ success: true, data: updated });
  } catch (err) {
    handleError(res, err);
  }
});

// Staff dashboard (alerts, referrals, plans, reviews — zero counselling data)
interventionsRoutes.get('/dashboard', requireAnyAuthenticated, (req, res) => {
  try {
    if (
      req.staffUser &&
      !req.staffUser.permissions.includes(STAFF_PERMISSIONS.INTERVENTIONS_REFERRAL_CREATE) &&
      !req.staffUser.permissions.includes(STAFF_PERMISSIONS.INTERVENTIONS_REFERRAL_REVIEW) &&
      !req.staffUser.permissions.includes(STAFF_PERMISSIONS.INTERVENTIONS_PLAN_MANAGE)
    ) {
      res.status(403).json({
        success: false,
        error: 'Access denied. Requires academic intervention permission.',
      });
      return;
    }
    res.json({ success: true, data: academicInterventionsService.listDashboard(getActor(req)) });
  } catch (err) {
    handleError(res, err);
  }
});

interventionsRoutes.post(
  '/warnings/evaluate',
  requireAuth,
  requireStaffPerm(STAFF_PERMISSIONS.INTERVENTIONS_PLAN_MANAGE),
  (req, res) => {
    try {
      const result = academicInterventionsService.evaluateEarlyWarnings(req.body || {});
      res.json({ success: true, data: result });
    } catch (err) {
      handleError(res, err);
    }
  }
);

interventionsRoutes.post(
  '/referrals',
  requireAuth,
  requireStaffPerm(STAFF_PERMISSIONS.INTERVENTIONS_REFERRAL_CREATE),
  (req, res) => {
    try {
      const created = academicInterventionsService.createReferral(getActor(req), req.body || {});
      res.status(201).json({ success: true, data: created });
    } catch (err) {
      handleError(res, err);
    }
  }
);

interventionsRoutes.get('/referrals/:referralId', requireAnyAuthenticated, (req, res) => {
  try {
    const data = academicInterventionsService.listDashboard(getActor(req));
    const referral = data.referrals.find((item) => item.id === req.params.referralId);
    if (!referral) {
      res.status(404).json({ success: false, error: 'Referral not found in your permitted scope.' });
      return;
    }
    res.json({ success: true, data: referral });
  } catch (err) { handleError(res, err); }
});

interventionsRoutes.post(
  '/referrals/:referralId/review',
  requireAuth,
  requireStaffPerm(STAFF_PERMISSIONS.INTERVENTIONS_REFERRAL_REVIEW),
  (req, res) => {
    try {
      const updated = academicInterventionsService.reviewReferral(
        getActor(req),
        req.params.referralId,
        req.body || {}
      );
      res.json({ success: true, data: updated });
    } catch (err) {
      handleError(res, err);
    }
  }
);

interventionsRoutes.post(
  '/plans',
  requireAuth,
  requireStaffPerm(STAFF_PERMISSIONS.INTERVENTIONS_PLAN_MANAGE),
  (req, res) => {
    try {
      const result = academicInterventionsService.createInterventionPlan(
        getActor(req),
        req.body || {}
      );
      res.status(201).json({ success: true, data: result });
    } catch (err) {
      handleError(res, err);
    }
  }
);

interventionsRoutes.post(
  '/plans/:planId/reviews',
  requireAuth,
  requireStaffPerm(STAFF_PERMISSIONS.INTERVENTIONS_PLAN_MANAGE),
  (req, res) => {
    try {
      const result = academicInterventionsService.reviewInterventionPlan(
        getActor(req),
        req.params.planId,
        req.body || {}
      );
      res.json({ success: true, data: result });
    } catch (err) {
      handleError(res, err);
    }
  }
);


// Create a task from an existing academic referral without merging the two records.
interventionsRoutes.post(
  '/referrals/:referralId/tasks',
  requireAuth,
  requireStaffPerm(STAFF_PERMISSIONS.INTERVENTIONS_PLAN_MANAGE),
  (req, res) => {
    try {
      const actor = getActor(req);
      const body = req.body || {};
      const created = taskCentreService.create(
        {
          id: actor.id,
          fullName: actor.fullName,
          role: actor.role,
          permissions: actor.permissions || [],
          departmentId: actor.departmentId,
          campusId: actor.campusId,
        },
        {
          title: String(body.title || ''),
          description: String(body.description || ''),
          assignedToId: body.assignedToId ? String(body.assignedToId) : undefined,
          assignedToName: body.assignedToName ? String(body.assignedToName) : undefined,
          assignedToRole: body.assignedToRole ? String(body.assignedToRole) : undefined,
          assignedToRegistrationNumber: body.assignedToRegistrationNumber ? String(body.assignedToRegistrationNumber) : undefined,
          dueAt: body.dueAt ? String(body.dueAt) : undefined,
          priority: body.priority || 'NORMAL',
          visibility: 'ASSIGNEE',
          sourceModule: 'ACADEMIC_INTERVENTIONS',
          sourceReferralId: req.params.referralId,
        }
      );
      res.status(201).json({ success: true, data: created });
    } catch (err) {
      handleError(res, err);
    }
  }
);

interventionsRoutes.get('/referrals/:referralId/history', requireAuth, (req, res) => {
  try {
    const dashboard = academicInterventionsService.listDashboard(getActor(req));
    const referral = dashboard.referrals.find((item) => item.id === req.params.referralId);
    if (!referral) {
      res.status(404).json({ success: false, error: 'Referral not found in your permitted scope.' });
      return;
    }
    res.json({ success: true, data: referral.reviewHistory || [] });
  } catch (err) {
    handleError(res, err);
  }
});


interventionsRoutes.post('/referrals/:referralId/escalate', requireAuth, requireStaffPerm(STAFF_PERMISSIONS.INTERVENTIONS_REFERRAL_REVIEW), (req, res) => {
  try {
    const updated = academicInterventionsService.reviewReferral(getActor(req), req.params.referralId, {
      status: 'ESCALATED',
      decisionNote: String(req.body?.decisionNote || 'Escalated for senior academic review.'),
    });
    res.json({ success: true, data: updated });
  } catch (err) { handleError(res, err); }
});

interventionsRoutes.post('/referrals/:referralId/close', requireAuth, requireStaffPerm(STAFF_PERMISSIONS.INTERVENTIONS_REFERRAL_REVIEW), (req, res) => {
  try {
    const updated = academicInterventionsService.reviewReferral(getActor(req), req.params.referralId, {
      status: 'CLOSED',
      decisionNote: String(req.body?.decisionNote || ''),
    });
    res.json({ success: true, data: updated });
  } catch (err) { handleError(res, err); }
});

```

## `server/modules/staff/staff.schemas.ts`

```typescript
import type { StaffTaskStatus } from '../../data/store.ts';
import {
  ALL_STAFF_PERMISSION_LIST,
  ROLE_TO_STAFF_PERMISSIONS,
  type StaffPermission,
  type StaffRoleCode,
} from './staff.permissions.ts';

export type ValidationResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

const VALID_ROLES = new Set<string>(Object.keys(ROLE_TO_STAFF_PERMISSIONS));
const VALID_TASK_STATUSES = new Set<StaffTaskStatus>([
  'PENDING',
  'IN_PROGRESS',
  'COMPLETED',
  'URGENT',
  'SUBMITTED',
  'UNDER_REVIEW',
  'REJECTED',
  'CANCELLED',
]);

export function validateSessionSwitch(body: unknown): ValidationResult<{
  role: StaffRoleCode | 'UNCONFIGURED';
}> {
  if (!body || typeof body !== 'object') {
    return { ok: false, error: 'Request body must be a JSON object.' };
  }
  const role = String((body as Record<string, unknown>).role ?? '').trim();
  if (role === 'UNCONFIGURED') {
    return { ok: true, data: { role: 'UNCONFIGURED' } };
  }
  if (!VALID_ROLES.has(role)) {
    return { ok: false, error: `Unsupported staff role "${role}".` };
  }
  return { ok: true, data: { role: role as StaffRoleCode } };
}

export function validateProfilePatch(body: unknown): ValidationResult<{
  phone?: string;
  officeLocation?: string;
  bio?: string;
}> {
  if (!body || typeof body !== 'object') {
    return { ok: false, error: 'Request body must be a JSON object.' };
  }
  const obj = body as Record<string, unknown>;
  const patch: { phone?: string; officeLocation?: string; bio?: string } = {};
  const fieldErrors: Record<string, string> = {};

  if (obj.phone !== undefined) {
    const phone = String(obj.phone).trim();
    if (phone.length < 7 || phone.length > 30) {
      fieldErrors.phone = 'Phone must be between 7 and 30 characters.';
    } else {
      patch.phone = phone;
    }
  }
  if (obj.officeLocation !== undefined) {
    const officeLocation = String(obj.officeLocation).trim();
    if (officeLocation.length < 2 || officeLocation.length > 120) {
      fieldErrors.officeLocation = 'Office location must be 2–120 characters.';
    } else {
      patch.officeLocation = officeLocation;
    }
  }
  if (obj.bio !== undefined) {
    const bio = String(obj.bio).trim();
    if (bio.length > 400) {
      fieldErrors.bio = 'Role summary cannot exceed 400 characters.';
    } else {
      patch.bio = bio;
    }
  }

  if (Object.keys(fieldErrors).length > 0) {
    return { ok: false, error: 'Validation failed for profile update.', fieldErrors };
  }
  if (Object.keys(patch).length === 0) {
    return { ok: false, error: 'Provide at least one permitted profile field to update.' };
  }
  return { ok: true, data: patch };
}

export function validatePaginationQuery(query: Record<string, unknown>): {
  page: number;
  pageSize: number;
  search: string;
  status: string;
} {
  const rawPage = Number(query.page ?? 1);
  const rawSize = Number(query.pageSize ?? 10);
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;
  const pageSize =
    Number.isFinite(rawSize) && rawSize >= 1 ? Math.min(50, Math.floor(rawSize)) : 10;
  const search = typeof query.search === 'string' ? query.search.trim().slice(0, 120) : '';
  const status = typeof query.status === 'string' ? query.status.trim().toUpperCase() : 'ALL';
  return { page, pageSize, search, status };
}

export function validateTaskCreate(body: unknown): ValidationResult<{
  title: string;
  description: string;
  dueAt?: string;
  status: StaffTaskStatus;
}> {
  if (!body || typeof body !== 'object') {
    return { ok: false, error: 'Request body must be a JSON object.' };
  }
  const obj = body as Record<string, unknown>;
  const title = String(obj.title ?? '').trim();
  const description = String(obj.description ?? '').trim();
  const dueAt = obj.dueAt ? String(obj.dueAt).trim() : undefined;
  const rawStatus = String(obj.status ?? 'PENDING').trim().toUpperCase() as StaffTaskStatus;

  if (title.length < 3 || title.length > 160) {
    return { ok: false, error: 'Task title must be between 3 and 160 characters.' };
  }
  if (!VALID_TASK_STATUSES.has(rawStatus)) {
    return { ok: false, error: 'Invalid task status.' };
  }

  return {
    ok: true,
    data: {
      title,
      description: description || 'Operational action item.',
      dueAt,
      status: rawStatus,
    },
  };
}

export function validateTaskUpdate(body: unknown): ValidationResult<{
  status: StaffTaskStatus;
}> {
  if (!body || typeof body !== 'object') {
    return { ok: false, error: 'Request body must be a JSON object.' };
  }
  const status = String((body as Record<string, unknown>).status ?? '')
    .trim()
    .toUpperCase() as StaffTaskStatus;
  if (!VALID_TASK_STATUSES.has(status)) {
    return { ok: false, error: 'Status must be a supported task workflow status.' };
  }
  return { ok: true, data: { status } };
}

export function validateStaffInvitation(body: unknown): ValidationResult<{
  fullName: string;
  email: string;
  role: StaffRoleCode;
  departmentId: string;
  campusId: string;
}> {
  if (!body || typeof body !== 'object') {
    return { ok: false, error: 'Request body must be a JSON object.' };
  }
  const obj = body as Record<string, unknown>;
  const fullName = String(obj.fullName ?? '').trim();
  const email = String(obj.email ?? '').trim().toLowerCase();
  const role = String(obj.role ?? '').trim() as StaffRoleCode;
  const departmentId = String(obj.departmentId ?? '').trim();
  const campusId = String(obj.campusId ?? '').trim();

  if (fullName.length < 3) {
    return { ok: false, error: 'Staff full name must be at least 3 characters.' };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, error: 'Provide a valid institutional email address.' };
  }
  if (!VALID_ROLES.has(role)) {
    return { ok: false, error: 'Select a valid staff role.' };
  }
  if (!departmentId || !campusId) {
    return { ok: false, error: 'Select both campus and department.' };
  }
  return { ok: true, data: { fullName, email, role, departmentId, campusId } };
}

export function validateStudentCreate(body: unknown): ValidationResult<{
  fullName: string;
  email: string;
  programme: string;
  campusId: string;
}> {
  if (!body || typeof body !== 'object') {
    return { ok: false, error: 'Request body must be a JSON object.' };
  }
  const obj = body as Record<string, unknown>;
  const fullName = String(obj.fullName ?? '').trim();
  const email = String(obj.email ?? '').trim().toLowerCase();
  const programme = String(obj.programme ?? '').trim();
  const campusId = String(obj.campusId ?? '').trim();

  if (fullName.length < 3) {
    return { ok: false, error: 'Student full name must be at least 3 characters.' };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, error: 'Provide a valid student email address.' };
  }
  if (programme.length < 3) {
    return { ok: false, error: 'Enter the academic programme name.' };
  }
  if (!campusId) {
    return { ok: false, error: 'Select a campus.' };
  }
  return { ok: true, data: { fullName, email, programme, campusId } };
}

export function validateStaffAccessUpdate(body: unknown): ValidationResult<{
  role: StaffRoleCode;
  permissions: StaffPermission[];
  status?: 'ACTIVE' | 'SUSPENDED';
}> {
  if (!body || typeof body !== 'object') {
    return { ok: false, error: 'Request body must be a JSON object.' };
  }
  const obj = body as Record<string, unknown>;
  const role = String(obj.role ?? '').trim() as StaffRoleCode;
  if (!VALID_ROLES.has(role)) {
    return { ok: false, error: 'Invalid staff role specified.' };
  }
  const rawPerms = Array.isArray(obj.permissions) ? obj.permissions : [];
  const allowedSet = new Set<string>(ALL_STAFF_PERMISSION_LIST);
  const permissions = rawPerms
    .map((p) => String(p))
    .filter((p): p is StaffPermission => allowedSet.has(p));

  const rawStatus = obj.status ? String(obj.status).toUpperCase() : undefined;
  const status =
    rawStatus === 'ACTIVE' || rawStatus === 'SUSPENDED' ? rawStatus : undefined;

  return { ok: true, data: { role, permissions, status } };
}

export function validateCampusCreate(body: unknown): ValidationResult<{
  code: string;
  name: string;
  address: string;
  phone: string;
}> {
  if (!body || typeof body !== 'object') {
    return { ok: false, error: 'Request body must be a JSON object.' };
  }
  const obj = body as Record<string, unknown>;
  const code = String(obj.code ?? '').trim().toUpperCase();
  const name = String(obj.name ?? '').trim();
  const address = String(obj.address ?? '').trim();
  const phone = String(obj.phone ?? '').trim();

  if (code.length < 2 || code.length > 8) {
    return { ok: false, error: 'Campus code must be 2–8 characters (e.g. ELD).' };
  }
  if (name.length < 4) {
    return { ok: false, error: 'Campus name must be at least 4 characters.' };
  }
  if (address.length < 4) {
    return { ok: false, error: 'Campus address is required.' };
  }
  return { ok: true, data: { code, name, address, phone: phone || '+254 700 100 200' } };
}

export function validateDepartmentCreate(body: unknown): ValidationResult<{
  code: string;
  name: string;
  campusId: string;
}> {
  if (!body || typeof body !== 'object') {
    return { ok: false, error: 'Request body must be a JSON object.' };
  }
  const obj = body as Record<string, unknown>;
  const code = String(obj.code ?? '').trim().toUpperCase();
  const name = String(obj.name ?? '').trim();
  const campusId = String(obj.campusId ?? '').trim();

  if (code.length < 2 || code.length > 8) {
    return { ok: false, error: 'Department code must be 2–8 characters.' };
  }
  if (name.length < 3) {
    return { ok: false, error: 'Department name must be at least 3 characters.' };
  }
  if (!campusId) {
    return { ok: false, error: 'Select the host campus.' };
  }
  return { ok: true, data: { code, name, campusId } };
}

export function validateWorkflowDecision(body: unknown): ValidationResult<{
  decision: 'APPROVED' | 'REJECTED';
  comment: string;
}> {
  if (!body || typeof body !== 'object') {
    return { ok: false, error: 'Request body must be a JSON object.' };
  }
  const obj = body as Record<string, unknown>;
  const decision = String(obj.decision ?? '').trim().toUpperCase();
  const comment = String(obj.comment ?? '').trim();
  if (decision !== 'APPROVED' && decision !== 'REJECTED') {
    return { ok: false, error: 'Decision must be APPROVED or REJECTED.' };
  }
  if (decision === 'REJECTED' && comment.length < 3) {
    return { ok: false, error: 'A clear reason is required when rejecting a workflow.' };
  }
  return { ok: true, data: { decision, comment } };
}

```

## `server/modules/staff/staff.service.ts`

```typescript
import {
  allocateEmployeeNumber,
  allocateStudentAdmissionNumber,
  getDb,
  saveDb,
  type PortalDatabase,
  type ServerStaffTask,
  type StaffAccountRecord,
  type StaffAuditLogRecord,
  type StaffTaskStatus,
} from '../../data/store.ts';
import type { AuthenticatedSessionUser } from '../../middleware/auth.ts';
import {
  ROLE_DOCUMENT_PERMISSIONS,
} from '../documents/documents.permissions.ts';
import {
  hasStaffPermission,
  STAFF_PERMISSIONS,
  type StaffPermission,
  type StaffRoleCode,
} from './staff.permissions.ts';
import type {
  PaginatedResult,
  StaffDashboardSummary,
  StaffProfileDto,
} from './staff.types.ts';

function paginate<T>(items: T[], page: number, pageSize: number): PaginatedResult<T> {
  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * pageSize;
  return {
    items: items.slice(start, start + pageSize),
    page: safePage,
    pageSize,
    total,
    totalPages,
  };
}

function recordAudit(
  db: PortalDatabase,
  actor: AuthenticatedSessionUser,
  action: string,
  description: string,
  opts?: { isConfidential?: boolean; confidentialScope?: StaffAuditLogRecord['confidentialScope'] }
): void {
  db.staffAuditLogs.unshift({
    id: `sal-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    actorId: actor.id,
    actorName: actor.fullName,
    actorRole: actor.role,
    action,
    description,
    departmentId: actor.departmentId ?? undefined,
    campusId: actor.campusId ?? undefined,
    isConfidential: Boolean(opts?.isConfidential),
    confidentialScope: opts?.confidentialScope,
    createdAt: new Date().toISOString(),
  });
}

function getVisibleActivities(db: PortalDatabase, user: AuthenticatedSessionUser): StaffAuditLogRecord[] {
  return db.staffAuditLogs.filter((entry) => {
    // Strictly exclude confidential counselling/welfare/HR private records from ordinary activity feeds
    if (entry.isConfidential) {
      if (entry.confidentialScope === 'WELFARE_COUNSELLING') {
        return user.role === 'STUDENT_AFFAIRS' || entry.actorId === user.id;
      }
      if (entry.confidentialScope === 'HR_PRIVATE') {
        return user.role === 'HR' || entry.actorId === user.id;
      }
      if (entry.confidentialScope === 'FINANCE_PRIVATE') {
        return user.role === 'FINANCE_OFFICER' || entry.actorId === user.id;
      }
      return entry.actorId === user.id;
    }

    if (user.role === 'ADMIN' || user.role === 'PRINCIPAL') {
      return true;
    }
    if (user.role === 'HOD') {
      return entry.departmentId === user.departmentId || entry.actorId === user.id;
    }
    return entry.actorId === user.id || entry.actorRole === user.role;
  });
}

function buildRoleStatistics(
  db: PortalDatabase,
  user: AuthenticatedSessionUser
): StaffDashboardSummary['statistics'] {
  const perms = user.permissions;
  const openTasks = db.tasks.filter(
    (t) => t.staffId === user.id && t.status !== 'COMPLETED'
  ).length;

  switch (user.role) {
    case 'ADMIN': {
      const pendingWorkflows = db.approvalWorkflows.filter((w) => w.status === 'PENDING').length;
      const activeCampuses = db.campuses.filter((c) => c.active).length;
      return [
        {
          key: 'staff_accounts',
          label: 'Staff Accounts',
          value: hasStaffPermission(perms, STAFF_PERMISSIONS.USERS_VIEW)
            ? db.staffAccounts.length
            : '—',
          description: `${db.staffInvitations.filter((i) => i.status === 'PENDING').length} pending invitations`,
        },
        {
          key: 'student_accounts',
          label: 'Student Accounts',
          value: hasStaffPermission(perms, STAFF_PERMISSIONS.USERS_VIEW)
            ? db.studentAccounts.length
            : '—',
          description: 'Registered portal student records',
        },
        {
          key: 'campuses',
          label: 'Active Campuses',
          value: activeCampuses,
          description: `${db.departments.length} departments configured`,
        },
        {
          key: 'workflows',
          label: 'Pending Approvals',
          value: pendingWorkflows,
          description: 'Governance & calendar workflows',
        },
      ];
    }

    case 'PRINCIPAL': {
      const awaitingDocApproval = db.documents.filter(
        (d) => d.status === 'SUBMITTED' || d.status === 'UNDER_REVIEW'
      ).length;
      const issuedDocs = db.documents.filter((d) => d.status === 'ISSUED').length;
      return [
        {
          key: 'departments',
          label: 'Academic & Admin Units',
          value: db.departments.length,
          description: `Across ${db.campuses.filter((c) => c.active).length} campuses`,
        },
        {
          key: 'staff_headcount',
          label: 'Authorized Staff',
          value: hasStaffPermission(perms, STAFF_PERMISSIONS.USERS_VIEW)
            ? db.staffAccounts.filter((s) => s.status === 'ACTIVE').length
            : '—',
          description: 'Active establishment roster',
        },
        {
          key: 'pending_approvals',
          label: 'Documents in Review',
          value: awaitingDocApproval,
          description: `${db.approvalWorkflows.filter((w) => w.status === 'PENDING').length} policy workflows pending`,
        },
        {
          key: 'issued_docs',
          label: 'Issued Official Documents',
          value: issuedDocs,
          description: 'Verified institutional issuances',
        },
      ];
    }

    case 'REGISTRAR': {
      const issuedDocs = db.documents.filter((d) => d.status === 'ISSUED').length;
      const pendingApprovals = db.documents.filter((d) => d.status === 'SUBMITTED').length;
      return [
        {
          key: 'registered_students',
          label: 'Student Registry',
          value: hasStaffPermission(perms, STAFF_PERMISSIONS.STUDENTS_VIEW)
            ? db.studentAccounts.length
            : '—',
          description: 'Verified student accounts',
        },
        {
          key: 'pending_approvals',
          label: 'Registry Approvals',
          value: pendingApprovals,
          description: 'Documents awaiting sign-off',
        },
        {
          key: 'issued_docs',
          label: 'Issued Transcripts & Letters',
          value: issuedDocs,
          description: 'HCA/DOC atomic sequence',
        },
        {
          key: 'open_tasks',
          label: 'Open Registrar Tasks',
          value: openTasks,
          description: 'Assigned action items',
        },
      ];
    }

    case 'FINANCE_OFFICER': {
      const feeDocs = db.documents.filter((d) => d.category === 'FEE_STATEMENT').length;
      return [
        {
          key: 'fee_statements',
          label: 'Fee Documents',
          value: hasStaffPermission(perms, STAFF_PERMISSIONS.FINANCE_VIEW) ? feeDocs : '—',
          description: 'Statements & clearance letters',
        },
        {
          key: 'student_accounts',
          label: 'Billable Student Accounts',
          value: hasStaffPermission(perms, STAFF_PERMISSIONS.STUDENTS_VIEW)
            ? db.studentAccounts.length
            : '—',
          description: 'Active fee-bearing profiles',
        },
        {
          key: 'reconciled_batches',
          label: 'M-Pesa Reconciliation',
          value: hasStaffPermission(perms, STAFF_PERMISSIONS.PAYMENTS_RECONCILE) ? 0 : '—',
          description: 'Live Daraja webhooks synced',
        },
        {
          key: 'open_tasks',
          label: 'Finance Tasks',
          value: openTasks,
          description: 'Assigned financial reviews',
        },
      ];
    }

    case 'HR': {
      const activeStaff = db.staffAccounts.filter((s) => s.status === 'ACTIVE').length;
      const hrDocs = db.documents.filter((d) => d.category === 'EMPLOYMENT_CONTRACT').length;
      const pendingInvites = db.staffInvitations.filter((i) => i.status === 'PENDING').length;
      return [
        {
          key: 'active_staff',
          label: 'Active Staff Roster',
          value: hasStaffPermission(perms, STAFF_PERMISSIONS.HR_VIEW) ? activeStaff : '—',
          description: 'Verified personnel files',
        },
        {
          key: 'pending_invites',
          label: 'Pending Onboarding Invites',
          value: pendingInvites,
          description: 'Awaiting staff activation',
        },
        {
          key: 'hr_contracts',
          label: 'Employment Documents',
          value: hasStaffPermission(perms, STAFF_PERMISSIONS.HR_MANAGE) ? hrDocs : '—',
          description: 'Appointments & contracts',
        },
        {
          key: 'open_tasks',
          label: 'HR Tasks',
          value: openTasks,
          description: 'Assigned HR actions',
        },
      ];
    }

    case 'LECTURER': {
      // Strictly scoped to this lecturer's assigned units and authored docs/tasks
      const assignedUnitCount = user.assignedUnits?.length ?? 0;
      const myDocs = db.documents.filter(
        (d) => d.ownerId === user.id || d.createdById === user.id
      ).length;
      return [
        {
          key: 'assigned_units',
          label: 'Assigned Teaching Units',
          value: hasStaffPermission(perms, STAFF_PERMISSIONS.ACADEMICS_VIEW)
            ? assignedUnitCount
            : '—',
          description: user.assignedUnits?.join(' · ') || 'No assigned units',
        },
        {
          key: 'authored_docs',
          label: 'My Academic Drafts',
          value: myDocs,
          description: 'Schedules, notes & submissions',
        },
        {
          key: 'open_tasks',
          label: 'Teaching Action Items',
          value: openTasks,
          description: 'Assigned to your unit roster',
        },
        {
          key: 'campus_scope',
          label: 'Campus Assignment',
          value: user.campus,
          description: user.department,
        },
      ];
    }

    case 'HOD': {
      // Strictly scoped to HOD's department
      const deptStaff = db.staffAccounts.filter(
        (s) => s.departmentId === user.departmentId
      ).length;
      const deptDocsPending = db.documents.filter(
        (d) => d.departmentId === user.departmentId && d.status === 'SUBMITTED'
      ).length;
      return [
        {
          key: 'dept_staff',
          label: 'Department Staff',
          value: deptStaff,
          description: user.department,
        },
        {
          key: 'dept_approvals',
          label: 'Department Approvals',
          value: deptDocsPending,
          description: 'Submitted by department staff',
        },
        {
          key: 'open_tasks',
          label: 'HOD Action Queue',
          value: openTasks,
          description: 'Department oversight tasks',
        },
        {
          key: 'campus_scope',
          label: 'Home Campus',
          value: user.campus,
          description: 'Authorized department boundary',
        },
      ];
    }

    default: {
      const myDocs = db.documents.filter(
        (d) => d.ownerId === user.id || d.createdById === user.id
      ).length;
      const deptDocs = user.departmentId
        ? db.documents.filter((d) => d.departmentId === user.departmentId).length
        : 0;
      return [
        {
          key: 'open_tasks',
          label: 'Open Assigned Tasks',
          value: openTasks,
          description: 'Active action items in your queue',
        },
        {
          key: 'my_documents',
          label: 'My Documents',
          value: myDocs,
          description: 'Owned or authored records',
        },
        {
          key: 'dept_documents',
          label: 'Department Documents',
          value: deptDocs,
          description: user.department,
        },
        {
          key: 'campus_scope',
          label: 'Authorized Campus',
          value: user.campus,
          description: user.roleTitle,
        },
      ];
    }
  }
}

export const staffService = {
  getProfile(user: AuthenticatedSessionUser): StaffProfileDto {
    return {
      id: user.id,
      employeeNumber: user.employeeNumber,
      fullName: user.fullName,
      email: user.email,
      phone: user.phone,
      officeLocation: user.officeLocation,
      bio: user.bio,
      role: user.role,
      roleTitle: user.roleTitle,
      department: user.department,
      campus: user.campus,
      allowedCampuses: user.allowedCampuses,
      restrictedFrom: user.restrictedFrom,
      assignedUnits: user.assignedUnits,
    };
  },

  updateOwnProfile(
    user: AuthenticatedSessionUser,
    patch: { phone?: string; officeLocation?: string; bio?: string }
  ): StaffProfileDto {
    const db = getDb();
    const record = db.staffAccounts.find((s) => s.id === user.id);
    if (!record) {
      throw new Error('Staff account record not found.');
    }
    if (patch.phone !== undefined) record.phone = patch.phone;
    if (patch.officeLocation !== undefined) record.officeLocation = patch.officeLocation;
    if (patch.bio !== undefined) record.bio = patch.bio;
    record.updatedAt = new Date().toISOString();

    recordAudit(
      db,
      user,
      'PROFILE_UPDATED',
      `Updated permitted staff profile contact/office details for ${user.employeeNumber}.`
    );
    saveDb(db);

    return {
      ...user,
      phone: record.phone,
      officeLocation: record.officeLocation,
      bio: record.bio,
    };
  },

  getDashboardSummary(user: AuthenticatedSessionUser): StaffDashboardSummary {
    const db = getDb();
    const statistics = buildRoleStatistics(db, user);
    const myTasks = db.tasks
      .filter((t) => t.staffId === user.id || t.assignedToId === user.id || t.createdById === user.id)
      .slice(0, 6)
      .map((t) => ({
        id: t.id,
        title: t.title,
        description: t.description,
        dueAt: t.dueAt,
        status: t.status,
      }));

    const activities = getVisibleActivities(db, user)
      .slice(0, 8)
      .map((a) => ({
        id: a.id,
        action: a.action,
        description: a.description,
        createdAt: a.createdAt,
      }));

    return {
      staff: {
        id: user.id,
        employeeNumber: user.employeeNumber,
        fullName: user.fullName,
        role: user.role,
        department: user.department,
        campus: user.campus,
      },
      statistics,
      tasks: myTasks,
      activities,
    };
  },

  listTasks(
    user: AuthenticatedSessionUser,
    opts: { page: number; pageSize: number; search: string; status: string }
  ): PaginatedResult<ServerStaffTask> {
    const db = getDb();
    const filtered = db.tasks.filter((t) => {
      if (t.staffId !== user.id && t.assignedToId !== user.id && t.createdById !== user.id) return false;
      if (opts.status !== 'ALL' && t.status !== opts.status) return false;
      if (opts.search) {
        const q = opts.search.toLowerCase();
        return (
          t.title.toLowerCase().includes(q) ||
          t.description.toLowerCase().includes(q)
        );
      }
      return true;
    });
    return paginate(filtered, opts.page, opts.pageSize);
  },

  createTask(
    user: AuthenticatedSessionUser,
    input: { title: string; description: string; dueAt?: string; status: StaffTaskStatus }
  ): ServerStaffTask {
    if (user.role === 'UNCONFIGURED') {
      throw new Error('Unconfigured account cannot create tasks.');
    }
    const db = getDb();
    const now = new Date().toISOString();
    const task: ServerStaffTask = {
      id: `tsk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      staffId: user.id,
      role: user.role,
      createdById: user.id,
      createdByName: user.fullName,
      createdByRole: user.role,
      assignedToId: user.id,
      assignedToName: user.fullName,
      assignedToRole: user.role,
      departmentId: user.departmentId,
      campusId: user.campusId,
      priority: 'NORMAL',
      visibility: 'ASSIGNEE',
      completionEvidence: [],
      comments: [],
      history: [],
      title: input.title,
      description: input.description,
      dueAt: input.dueAt,
      status: input.status,
      createdAt: now,
      updatedAt: now,
    };
    db.tasks.unshift(task);
    recordAudit(db, user, 'TASK_CREATED', `Created task "${task.title}".`);
    saveDb(db);
    return task;
  },

  updateTaskStatus(
    user: AuthenticatedSessionUser,
    taskId: string,
    status: StaffTaskStatus
  ): ServerStaffTask | null {
    const db = getDb();
    const target = db.tasks.find(
      (t) => t.id === taskId && (t.staffId === user.id || t.assignedToId === user.id || t.createdById === user.id)
    );
    if (!target) return null;
    const transitions: Record<StaffTaskStatus, StaffTaskStatus[]> = {
      PENDING: ['IN_PROGRESS', 'URGENT', 'CANCELLED'],
      URGENT: ['IN_PROGRESS', 'CANCELLED'],
      IN_PROGRESS: ['SUBMITTED', 'URGENT', 'CANCELLED'],
      SUBMITTED: ['UNDER_REVIEW', 'IN_PROGRESS'],
      UNDER_REVIEW: ['COMPLETED', 'REJECTED'],
      REJECTED: ['IN_PROGRESS', 'CANCELLED'],
      COMPLETED: [],
      CANCELLED: [],
    };
    if (!(transitions[target.status] || []).includes(status)) return null;
    target.status = status;
    target.updatedAt = new Date().toISOString();
    recordAudit(db, user, 'TASK_UPDATED', `Updated task "${target.title}" to ${status}.`);
    saveDb(db);
    return target;
  },

  deleteTask(user: AuthenticatedSessionUser, taskId: string): boolean {
    const db = getDb();
    const idx = db.tasks.findIndex(
      (t) => t.id === taskId && (t.staffId === user.id || t.createdById === user.id)
    );
    if (idx === -1) return false;
    const [removed] = db.tasks.splice(idx, 1);
    recordAudit(db, user, 'TASK_DELETED', `Deleted task "${removed.title}".`);
    saveDb(db);
    return true;
  },

  listActivity(
    user: AuthenticatedSessionUser,
    opts: { page: number; pageSize: number }
  ): PaginatedResult<StaffAuditLogRecord> {
    const db = getDb();
    const visible = getVisibleActivities(db, user);
    return paginate(visible, opts.page, opts.pageSize);
  },

  listDirectory(
    user: AuthenticatedSessionUser,
    opts: { page: number; pageSize: number; search: string }
  ): PaginatedResult<
    Pick<
      StaffAccountRecord,
      'id' | 'employeeNumber' | 'fullName' | 'email' | 'role' | 'roleTitle' | 'department' | 'campus' | 'status'
    >
  > {
    const db = getDb();
    const canViewAll =
      hasStaffPermission(user.permissions, STAFF_PERMISSIONS.USERS_VIEW) ||
      hasStaffPermission(user.permissions, STAFF_PERMISSIONS.HR_VIEW);

    const scoped = db.staffAccounts.filter((acc) => {
      if (!canViewAll && acc.departmentId !== user.departmentId && acc.id !== user.id) {
        return false;
      }
      if (opts.search) {
        const q = opts.search.toLowerCase();
        return (
          acc.fullName.toLowerCase().includes(q) ||
          acc.employeeNumber.toLowerCase().includes(q) ||
          acc.roleTitle.toLowerCase().includes(q) ||
          acc.department.toLowerCase().includes(q)
        );
      }
      return true;
    });

    const mapped = scoped.map((acc) => ({
      id: acc.id,
      employeeNumber: acc.employeeNumber,
      fullName: acc.fullName,
      email: acc.email,
      role: acc.role,
      roleTitle: acc.roleTitle,
      department: acc.department,
      campus: acc.campus,
      status: acc.status,
    }));

    return paginate(mapped, opts.page, opts.pageSize);
  },

  // ---------------- Administrator Governance Operations ----------------

  getAdminOverview(user: AuthenticatedSessionUser) {
    const db = getDb();
    return {
      staffAccounts: db.staffAccounts.map((s) => ({
        id: s.id,
        employeeNumber: s.employeeNumber,
        fullName: s.fullName,
        email: s.email,
        role: s.role,
        roleTitle: s.roleTitle,
        departmentId: s.departmentId,
        department: s.department,
        campusId: s.campusId,
        campus: s.campus,
        permissions: s.permissions,
        status: s.status,
      })),
      studentAccounts: db.studentAccounts,
      invitations: db.staffInvitations,
      campuses: db.campuses,
      departments: db.departments,
      workflows: db.approvalWorkflows,
      auditLogs: getVisibleActivities(db, user).slice(0, 25),
    };
  },

  createStaffInvitation(
    actor: AuthenticatedSessionUser,
    input: {
      fullName: string;
      email: string;
      role: StaffRoleCode;
      departmentId: string;
      campusId: string;
    }
  ) {
    const db = getDb();
    const campus = db.campuses.find((c) => c.id === input.campusId);
    const department = db.departments.find((d) => d.id === input.departmentId);
    if (!campus || !department) {
      throw new Error('Selected campus or department does not exist.');
    }
    if (
      db.staffAccounts.some((s) => s.email.toLowerCase() === input.email) ||
      db.staffInvitations.some(
        (i) => i.email.toLowerCase() === input.email && i.status === 'PENDING'
      )
    ) {
      throw new Error('An account or active invitation already exists for that email.');
    }

    const now = new Date().toISOString();
    const employeeNumber = allocateEmployeeNumber(db);
    const newStaffId = `usr-stf-${Date.now()}`;
    const roleTitle = input.role
      .replaceAll('_', ' ')
      .toLowerCase()
      .replace(/\b\w/g, (ch) => ch.toUpperCase());

    const invitation = {
      id: `inv-${Date.now()}`,
      email: input.email,
      fullName: input.fullName,
      role: input.role,
      departmentId: department.id,
      departmentName: department.name,
      campusId: campus.id,
      campusName: campus.name,
      status: 'PENDING' as const,
      invitedById: actor.id,
      invitedByName: actor.fullName,
      createdAt: now,
    };

    const staffRecord: StaffAccountRecord = {
      id: newStaffId,
      employeeNumber,
      fullName: input.fullName,
      email: input.email,
      phone: '+254 700 000 000',
      officeLocation: `${campus.name} · New Hire`,
      bio: `Invited ${roleTitle} in ${department.name}.`,
      role: input.role,
      roleTitle,
      departmentId: department.id,
      department: department.name,
      campusId: campus.id,
      campus: campus.name,
      allowedCampuses: [campus.name],
      permissions: [...getDefaultStaffPermsForRole(input.role)],
      documentPermissions: [...ROLE_DOCUMENT_PERMISSIONS[input.role]],
      restrictedFrom: ['Confidential Student Counselling Notes', 'Private HR Medical Files'],
      status: 'INVITED',
      updatedAt: now,
    };

    db.staffInvitations.unshift(invitation);
    db.staffAccounts.unshift(staffRecord);
    recordAudit(
      db,
      actor,
      'STAFF_INVITED',
      `Created staff invitation for ${input.fullName} (${employeeNumber}) as ${input.role}.`
    );
    saveDb(db);
    return { invitation, staff: staffRecord };
  },

  createStudentAccount(
    actor: AuthenticatedSessionUser,
    input: { fullName: string; email: string; programme: string; campusId: string }
  ) {
    const db = getDb();
    const campus = db.campuses.find((c) => c.id === input.campusId);
    if (!campus) throw new Error('Selected campus does not exist.');
    if (db.studentAccounts.some((s) => s.email.toLowerCase() === input.email)) {
      throw new Error('A student account with this email already exists.');
    }

    const student = {
      id: `stu-${Date.now()}`,
      admissionNumber: allocateStudentAdmissionNumber(db),
      fullName: input.fullName,
      email: input.email,
      programme: input.programme,
      campusId: campus.id,
      campusName: campus.name,
      status: 'ACTIVE' as const,
      createdAt: new Date().toISOString(),
      createdById: actor.id,
    };
    db.studentAccounts.unshift(student);
    recordAudit(
      db,
      actor,
      'STUDENT_CREATED',
      `Provisioned student account ${student.admissionNumber} for ${student.fullName}.`
    );
    saveDb(db);
    return student;
  },

  updateStaffAccess(
    actor: AuthenticatedSessionUser,
    targetStaffId: string,
    input: {
      role: StaffRoleCode;
      permissions: StaffPermission[];
      status?: 'ACTIVE' | 'SUSPENDED';
    }
  ): StaffAccountRecord {
    const db = getDb();
    const target = db.staffAccounts.find((s) => s.id === targetStaffId);
    if (!target) {
      throw new Error('Target staff account not found.');
    }
    target.role = input.role;
    target.permissions = [...input.permissions];
    target.documentPermissions = [...ROLE_DOCUMENT_PERMISSIONS[input.role]];
    if (input.status) {
      target.status = input.status;
    }
    target.updatedAt = new Date().toISOString();

    recordAudit(
      db,
      actor,
      'STAFF_ACCESS_UPDATED',
      `Updated role/permissions for ${target.fullName} (${target.employeeNumber}) to ${input.role} with ${input.permissions.length} grants.`
    );
    saveDb(db);
    return target;
  },

  createCampus(
    actor: AuthenticatedSessionUser,
    input: { code: string; name: string; address: string; phone: string }
  ) {
    const db = getDb();
    if (db.campuses.some((c) => c.code === input.code || c.name.toLowerCase() === input.name.toLowerCase())) {
      throw new Error('A campus with this code or name already exists.');
    }
    const campus = {
      id: `cmp-${Date.now()}`,
      code: input.code,
      name: input.name,
      address: input.address,
      phone: input.phone,
      active: true,
      createdAt: new Date().toISOString(),
    };
    db.campuses.push(campus);
    recordAudit(db, actor, 'CAMPUS_CREATED', `Added accredited campus ${campus.name} (${campus.code}).`);
    saveDb(db);
    return campus;
  },

  createDepartment(
    actor: AuthenticatedSessionUser,
    input: { code: string; name: string; campusId: string }
  ) {
    const db = getDb();
    const campus = db.campuses.find((c) => c.id === input.campusId);
    if (!campus) throw new Error('Host campus not found.');
    const dept = {
      id: `dept-${Date.now()}`,
      code: input.code,
      name: input.name,
      campusId: campus.id,
      active: true,
      createdAt: new Date().toISOString(),
    };
    db.departments.push(dept);
    recordAudit(
      db,
      actor,
      'DEPARTMENT_CREATED',
      `Added department ${dept.name} (${dept.code}) at ${campus.name}.`
    );
    saveDb(db);
    return dept;
  },

  decideWorkflow(
    actor: AuthenticatedSessionUser,
    workflowId: string,
    input: { decision: 'APPROVED' | 'REJECTED'; comment: string }
  ) {
    const db = getDb();
    const wf = db.approvalWorkflows.find((w) => w.id === workflowId);
    if (!wf) throw new Error('Workflow record not found.');
    if (wf.status !== 'PENDING') throw new Error('Workflow has already been decided.');
    if (wf.requestedById === actor.id) {
      throw new Error('Self-approval is prohibited: another authorized reviewer must decide this workflow.');
    }
    wf.status = input.decision;
    wf.decisionComment = input.comment;
    wf.decidedById = actor.id;
    wf.decidedByName = actor.fullName;
    wf.decidedAt = new Date().toISOString();

    recordAudit(
      db,
      actor,
      `WORKFLOW_${input.decision}`,
      `${input.decision} workflow ${wf.reference} (${wf.title}).`
    );
    saveDb(db);
    return wf;
  },
};

import { ROLE_TO_STAFF_PERMISSIONS } from './staff.permissions.ts';
function getDefaultStaffPermsForRole(role: StaffRoleCode): StaffPermission[] {
  return ROLE_TO_STAFF_PERMISSIONS[role];
}

```

## `server.ts`

```typescript
import http from 'node:http';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';
import staffRoutes from './server/modules/staff/staff.routes.ts';
import usersRoutes from './server/modules/users/users.routes.ts';
import documentsRoutes from './server/modules/documents/documents.routes.ts';
import registrationRoutes from './server/modules/registration/registration.routes.ts';
import authRoutes from './server/modules/auth/auth.routes.ts';
import mfaRoutes from './server/modules/mfa/mfa.routes.ts';
import accountRoutes from './server/modules/account/account.routes.ts';
import notificationsRoutes from './server/modules/notifications/notifications.routes.ts';
import signaturesRoutes from './server/modules/signatures/signatures.routes.ts';
import sisRoutes from './server/modules/sis/sis.routes.ts';
import platformRoutes, {
  studentAcademicRoutes as platformStudentAcademicRoutes,
} from './server/modules/platform/platform.routes.ts';
import publicWebsiteRoutes from './server/modules/website/public.routes.ts';
import websiteCmsRoutes from './server/modules/website/website.routes.ts';
import admissionsRoutes from './server/modules/admissions/admissions.routes.ts';
import {
  publicEventsRoutes,
  staffEventsRoutes,
} from './server/modules/events/events.routes.ts';
import {
  absenceRoutes,
  managementRoutes,
  teachingRoutes,
  studentAcademicRoutes as teachingStudentAcademicRoutes,
} from './server/modules/teaching/teaching.routes.ts';
import {
  studentSecureExamRoutes,
  supervisorSecureExamRoutes,
} from './server/modules/exams/secure/secureExam.routes.ts';
import { secureExamService } from './server/modules/exams/secure/secureExam.service.ts';
import { attachExamMessagingWebSocket } from './server/modules/exams/secure/examMessagingWs.ts';
import {
  mpesaWebhookRoutes,
  staffFinanceRoutes,
  studentFeesRoutes,
} from './server/modules/finance/finance.routes.ts';
import { studentAcademicRoutes } from './server/modules/student/studentAcademic.routes.ts';
import portalCapabilitiesRoutes from './server/modules/portal/capabilities.routes.ts';
import {
  academicCertificationRoutes,
  adminCertificationRoutes,
  candidateCertificationRoutes,
  examAdminRoutes,
  examCreditRoutes,
  invigilatorRoutes,
  publicCertVerifyRoutes,
} from './server/modules/certification/certification.routes.ts';
import { isPostgresConfigured } from './src/db/index.ts';
import { ensurePostgresSeeded } from './server/lib/pg-sync.ts';
import { enforceAccountSecurityGate } from './server/middleware/auth.ts';
import qrCodesRouter from './server/modules/qr/qr.routes.ts';
import {
  awardingBodiesRoutes,
  certificationFrameworkRoutes,
  learningRoutes,
  qualificationsRoutes,
  studentQualificationsRoutes,
} from './server/modules/certification/multiBodyCertification.routes.ts';
import { skillsRoutes } from './server/modules/certification/skillsMastery.routes.ts';
import { examEngineExtensionsRoutes } from './server/modules/certification/examEngineExtensions.routes.ts';
import { aiAssessmentRoutes } from './server/modules/certification/aiAssessment.routes.ts';
import { analyticsRoutes } from './server/modules/analytics/academicAnalytics.routes.ts';
import { interventionsRoutes } from './server/modules/interventions/academicInterventions.routes.ts';
import { taskCentreRoutes } from './server/modules/tasks/taskCentre.routes.ts';

async function startServer() {
  const app = express();
  const server = http.createServer(app);
  const PORT = Number(process.env.PORT ?? 3000);
  const isProd = process.env.NODE_ENV === 'production';

  app.use(express.json({ limit: '35mb' }));

  // Healthcheck
  app.get('/api/health', (_req, res) => {
    res.json({ success: true, status: 'ok', service: 'hi-tech-college-portal' });
  });

  // Lazy Cloud SQL initialization & store hydration on first incoming API request
  app.use('/api', async (req, _res, next) => {
    if (req.path !== '/health' && isPostgresConfigured()) {
      try {
        await ensurePostgresSeeded();
      } catch (err) {
        console.error('Lazy Cloud SQL seed/hydration warning:', err);
      }
    }
    next();
  });

  // Enforce mandatory first-login password change & email verification on all protected APIs
  app.use('/api', enforceAccountSecurityGate);

  // Backend API Modules
  app.use('/api/public/events', publicEventsRoutes);
  app.use('/api/public', publicWebsiteRoutes);
  app.use('/api/website', websiteCmsRoutes);
  app.use('/api/events', staffEventsRoutes);
  app.use('/api/admissions', admissionsRoutes);
  app.use('/api/auth', authRoutes);
  app.use('/api/mfa', mfaRoutes);
  app.use('/api/account', accountRoutes);
  app.use('/api/notifications', notificationsRoutes);
  app.use('/api/staff', staffRoutes);
  app.use('/api/users', usersRoutes);
  app.use('/api/portal', portalCapabilitiesRoutes);
  app.use('/api/documents', documentsRoutes);
  app.use('/api/signatures', signaturesRoutes);
  app.use('/api/registrations', registrationRoutes);
  app.use('/api/sis', sisRoutes);
  app.use('/api/platform', platformRoutes);
  app.use('/api/teaching', teachingRoutes);
  app.use('/api/absence', absenceRoutes);
  app.use('/api/student/academic', teachingStudentAcademicRoutes);
  app.use('/api/student/academic', platformStudentAcademicRoutes);
  app.use('/api/management', managementRoutes);
  app.use('/api/student/exam-sessions', studentSecureExamRoutes);
  app.use('/api/exams/supervisor', supervisorSecureExamRoutes);
  app.use('/api/exam-supervisor', supervisorSecureExamRoutes);
  app.use('/api/public/verify-certificate', publicCertVerifyRoutes);
  app.use('/api/admin', adminCertificationRoutes);
  app.use('/api/academic', academicCertificationRoutes);
  app.use('/api/exam-credits', examCreditRoutes);
  app.use('/api/exam-admin', examAdminRoutes);
  app.use('/api/invigilator', invigilatorRoutes);
  app.use('/api/candidate', candidateCertificationRoutes);
  app.use('/api/student/fees', studentFeesRoutes);
  app.use('/api/student/academic', studentAcademicRoutes);
  app.use('/api/payments', mpesaWebhookRoutes);
  app.use('/api/finance', staffFinanceRoutes);
  app.use('/api/qr-codes', qrCodesRouter);
  app.use('/api/awarding-bodies', awardingBodiesRoutes);
  app.use('/api/qualifications', qualificationsRoutes);
  app.use('/api/student-qualifications', studentQualificationsRoutes);
  app.use('/api/learning', learningRoutes);
  app.use('/api/certification', certificationFrameworkRoutes);
  app.use('/api/skills', skillsRoutes);
  app.use('/api/exam-engine', examEngineExtensionsRoutes);
  app.use('/api/ai-assessment', aiAssessmentRoutes);
  app.use('/api/analytics', analyticsRoutes);
  app.use('/api/interventions', interventionsRoutes);
  app.use('/api/task-centre', taskCentreRoutes);

  // Explicit 404 for unknown API paths so HTML fallback never masks missing routes
  app.use('/api', (_req, res) => {
    res.status(404).json({ success: false, error: 'API endpoint not found.' });
  });

  // Structured API error handler
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const message = err instanceof Error ? err.message : 'Internal server error.';
    res.status(500).json({ success: false, error: message });
  });

  if (!isProd) {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  // Server-authoritative expiry sweep for active exam sessions (single coordinated interval)
  setInterval(() => {
    try {
      secureExamService.expireActiveSessions();
    } catch {
      // Ignore transient sweep errors
    }
  }, 60_000).unref();

  attachExamMessagingWebSocket(server);

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`HI-TECH College full-stack portal listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start HI-TECH College server:', err);
  process.exit(1);
});

```

## `src/modules/interventions/AcademicInterventionWorkspace.tsx`

```tsx
import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Lock,
  Plus,
  RefreshCw,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';

async function intvApi<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
    ...init,
  });
  const body = await res.json().catch(() => ({ success: false, error: 'Invalid JSON response.' }));
  if (!res.ok || !body.success) {
    throw new Error(body.error || `Request failed (${res.status})`);
  }
  return body.data as T;
}

export default function AcademicInterventionWorkspace({ onBack }: { onBack?: () => void }) {
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [data, setData] = useState<any>({
    alerts: [],
    referrals: [],
    plans: [],
    activities: [],
    reviews: [],
  });

  const [referralForm, setReferralForm] = useState({
    studentRegNo: 'HCA/STU/2026/025',
    unitCode: 'ICDL-M03',
    reasonCategory: 'ATTENDANCE',
    summary: '',
  });
  const [planForm, setPlanForm] = useState({
    referralId: 'aref-seed-001',
    title: '',
    academicGoal: '',
    targetDate: '2026-05-15',
    activityTitle: '',
    activityInstructions: '',
  });
  const [reviewForm, setReviewForm] = useState({
    planId: 'iplan-seed-001',
    outcome: 'ON_TRACK',
    progressNote: '',
  });
  const [advisorId, setAdvisorId] = useState('');
  const [advisorName, setAdvisorName] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const payload = await intvApi<any>('/api/interventions/dashboard');
      setData(payload);
      if (payload.referrals?.[0] && !planForm.referralId) {
        setPlanForm((p) => ({ ...p, referralId: payload.referrals[0].id }));
      }
      if (payload.plans?.[0] && !reviewForm.planId) {
        setReviewForm((r) => ({ ...r, planId: payload.plans[0].id }));
      }
    } catch (err) {
      setBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to load academic interventions.',
      });
    } finally {
      setLoading(false);
    }
  }, [planForm.referralId, reviewForm.planId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  return (
    <div className="space-y-6 text-xs">
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="font-mono font-bold text-[#1769AA] dark:text-blue-400">
              ACADEMIC INTERVENTION &amp; STUDENT SUCCESS ENGINE
            </p>
            <h1 className="text-2xl font-bold text-[#102D50] dark:text-white tracking-tight">
              Early-Warning Rules, Academic Referrals &amp; Structured Support Plans
            </h1>
            <p className="text-slate-600 dark:text-slate-300">
              Identifies academic risk from attendance, repeated unit failures, and coursework
              backlogs. Confidential Student Welfare / Counselling notes are strictly isolated and
              never accessible here.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={async () => {
                try {
                  const res = await intvApi<any>('/api/interventions/warnings/evaluate', {
                    method: 'POST',
                    body: JSON.stringify({ periodKey: '2026-T1' }),
                  });
                  setBanner({
                    type: 'ok',
                    text: `Evaluated early-warning rules: ${res.createdCount} new alert(s), ${res.deduplicatedSkippedCount} duplicate(s) skipped.`,
                  });
                  await loadData();
                } catch (err) {
                  setBanner({
                    type: 'err',
                    text: err instanceof Error ? err.message : 'Evaluation failed.',
                  });
                }
              }}
              className="px-3.5 py-2 rounded-xl bg-[#1769AA] text-white font-semibold whitespace-nowrap shrink-0"
            >
              Run Early-Warning Scan
            </button>
            <button
              type="button"
              onClick={() => void loadData()}
              className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <RefreshCw size={14} /> {loading ? 'Refreshing...' : 'Refresh'}
            </button>
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="px-3.5 py-2 rounded-xl bg-[#102D50] text-white font-semibold whitespace-nowrap shrink-0"
              >
                Back to Dashboard
              </button>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F4F7FB] dark:bg-slate-800/60 p-3 flex items-center gap-2 text-slate-700 dark:text-slate-300">
          <Lock size={14} className="text-[#1769AA] shrink-0" />
          <span>
            Privacy Boundary Active: Only academic indicators, referrals, and study support plans
            are stored or displayed in this workspace.
          </span>
        </div>
      </div>

      {banner && (
        <div
          className={`rounded-xl border px-4 py-3 flex items-center justify-between gap-3 ${
            banner.type === 'ok'
              ? 'border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200'
              : 'border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 text-red-900 dark:text-red-200'
          }`}
        >
          <span className="font-medium">{banner.text}</span>
          <button type="button" onClick={() => setBanner(null)} className="underline">
            Dismiss
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Early Warning Alerts & Referrals */}
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <h2 className="text-sm font-bold text-[#102D50] dark:text-white flex items-center gap-2">
              <AlertTriangle size={16} className="text-amber-600" /> Early-Warning Alerts ({data.alerts.length})
            </h2>
            {data.alerts.map((al: any) => (
              <div
                key={al.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-1"
              >
                <div className="flex justify-between font-mono">
                  <strong className="text-[#1769AA] dark:text-blue-400">
                    {al.studentRegNo} · {al.ruleCode}
                  </strong>
                  <span className="font-bold">
                    {al.severity} · {al.status}
                  </span>
                </div>
                <p className="font-semibold text-slate-900 dark:text-white">{al.studentName}</p>
                <p className="text-slate-600 dark:text-slate-300">{al.metricSummary}</p>
              </div>
            ))}
          </div>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await intvApi('/api/interventions/referrals', {
                  method: 'POST',
                  body: JSON.stringify(referralForm),
                });
                setBanner({
                  type: 'ok',
                  text: `Submitted academic referral for ${referralForm.studentRegNo}.`,
                });
                setReferralForm({ ...referralForm, summary: '' });
                await loadData();
              } catch (err) {
                setBanner({
                  type: 'err',
                  text: err instanceof Error ? err.message : 'Referral submission failed.',
                });
              }
            }}
            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
          >
            <h2 className="text-sm font-bold text-[#102D50] dark:text-white flex items-center gap-2">
              <Plus size={16} /> Submit Academic Referral (Lecturer &rarr; HOD)
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                required
                placeholder="Student Reg No"
                value={referralForm.studentRegNo}
                onChange={(e) =>
                  setReferralForm({ ...referralForm, studentRegNo: e.target.value })
                }
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
              />
              <input
                required
                placeholder="Unit Code"
                value={referralForm.unitCode}
                onChange={(e) => setReferralForm({ ...referralForm, unitCode: e.target.value })}
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
              />
              <select
                value={referralForm.reasonCategory}
                onChange={(e) =>
                  setReferralForm({ ...referralForm, reasonCategory: e.target.value })
                }
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
              >
                <option value="ATTENDANCE">Low Attendance</option>
                <option value="ASSESSMENT_FAILURE">Assessment Failure</option>
                <option value="COURSEWORK_BACKLOG">Coursework Backlog</option>
                <option value="PROGRESSION_RISK">Progression Risk</option>
              </select>
            </div>
            <textarea
              required
              rows={2}
              placeholder="Academic observation and recommended catch-up focus (min 10 chars)..."
              value={referralForm.summary}
              onChange={(e) => setReferralForm({ ...referralForm, summary: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-[#102D50] text-white font-semibold"
            >
              Submit Academic Referral
            </button>
          </form>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <h2 className="text-sm font-bold text-[#102D50] dark:text-white flex items-center gap-2">
              <UserCheck size={16} /> Academic Referrals ({data.referrals.length})
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 rounded-xl bg-slate-50 dark:bg-slate-800 p-3">
              <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">Advisor staff account ID
                <input value={advisorId} onChange={(e) => setAdvisorId(e.target.value)} placeholder="Select active staff account ID" className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs" />
              </label>
              <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">Advisor name (display only)
                <input value={advisorName} onChange={(e) => setAdvisorName(e.target.value)} placeholder="Server verifies the account name" className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs" />
              </label>
            </div>
            {data.referrals.map((ref: any) => (
              <div
                key={ref.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-2"
              >
                <div className="flex justify-between font-mono">
                  <strong className="text-[#1769AA] dark:text-blue-400">
                    {ref.referralRef} · {ref.studentRegNo} · {ref.unitCode}
                  </strong>
                  <span className="font-bold">{ref.status}</span>
                </div>
                <p className="text-slate-700 dark:text-slate-300">{ref.summary}</p>
                {ref.status === 'SUBMITTED' && (
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await intvApi(`/api/interventions/referrals/${ref.id}/review`, {
                          method: 'POST',
                          body: JSON.stringify({
                            status: 'ASSIGNED',
                            assignedAdvisorId: advisorId.trim(),
                            assignedAdvisorName: advisorName.trim(),
                            decisionNote: 'HOD assigned academic advisor for structured follow-up.',
                          }),
                        });
                        setBanner({ type: 'ok', text: `Assigned advisor to ${ref.referralRef}.` });
                        await loadData();
                      } catch (err) {
                        setBanner({
                          type: 'err',
                          text: err instanceof Error ? err.message : 'HOD review failed.',
                        });
                      }
                    }}
                    className="px-3 py-1 rounded-lg bg-[#1769AA] text-white font-semibold"
                  >
                    HOD Review &amp; Assign Advisor
                  </button>
                )}
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await intvApi(`/api/interventions/referrals/${ref.id}/tasks`, {
                        method: 'POST',
                        body: JSON.stringify({
                          title: `Follow up: ${ref.reasonCategory.replaceAll('_', ' ')}`,
                          description: `Follow-up action for ${ref.referralRef} (${ref.studentRegNo}): ${ref.summary}`,
                          assignedToId: ref.assignedAdvisorId || undefined,
                          assignedToName: ref.assignedAdvisorName || undefined,
                          assignedToRole: ref.assignedAdvisorId ? 'LECTURER' : undefined,
                          dueAt: ref.targetResolutionDate || undefined,
                          priority: ref.priority || 'NORMAL',
                        }),
                      });
                      setBanner({ type: 'ok', text: `Created follow-up task for ${ref.referralRef}.` });
                      await loadData();
                    } catch (err) {
                      setBanner({ type: 'err', text: err instanceof Error ? err.message : 'Unable to create follow-up task.' });
                    }
                  }}
                  className="ml-2 px-3 py-1 rounded-lg border border-slate-300 dark:border-slate-700 font-semibold"
                >
                  Create follow-up task
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Intervention Plans, Activities & Progress Reviews */}
        <div className="space-y-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await intvApi('/api/interventions/plans', {
                  method: 'POST',
                  body: JSON.stringify({
                    referralId: planForm.referralId,
                    title: planForm.title,
                    academicGoal: planForm.academicGoal,
                    targetDate: planForm.targetDate,
                    activities: planForm.activityTitle
                      ? [
                          {
                            title: planForm.activityTitle,
                            instructions:
                              planForm.activityInstructions ||
                              'Complete assigned worksheet and upload proof.',
                            dueDate: planForm.targetDate,
                          },
                        ]
                      : [],
                  }),
                });
                setBanner({ type: 'ok', text: 'Created structured academic intervention plan.' });
                setPlanForm({
                  ...planForm,
                  title: '',
                  academicGoal: '',
                  activityTitle: '',
                  activityInstructions: '',
                });
                await loadData();
              } catch (err) {
                setBanner({
                  type: 'err',
                  text: err instanceof Error ? err.message : 'Could not create plan.',
                });
              }
            }}
            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
          >
            <h2 className="text-sm font-bold text-[#102D50] dark:text-white flex items-center gap-2">
              <ClipboardList size={16} /> Create Student Academic Support Plan
            </h2>
            <select
              value={planForm.referralId}
              onChange={(e) => setPlanForm({ ...planForm, referralId: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
            >
              {data.referrals.map((r: any) => (
                <option key={r.id} value={r.id}>
                  {r.referralRef} — {r.studentRegNo} ({r.unitCode})
                </option>
              ))}
            </select>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                required
                placeholder="Plan Title"
                value={planForm.title}
                onChange={(e) => setPlanForm({ ...planForm, title: e.target.value })}
                className="sm:col-span-2 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
              <input
                type="date"
                value={planForm.targetDate}
                onChange={(e) => setPlanForm({ ...planForm, targetDate: e.target.value })}
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
              />
            </div>
            <input
              required
              placeholder="Measurable Academic Goal"
              value={planForm.academicGoal}
              onChange={(e) => setPlanForm({ ...planForm, academicGoal: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
            />
            <input
              placeholder="Initial Student Task Title (optional)"
              value={planForm.activityTitle}
              onChange={(e) => setPlanForm({ ...planForm, activityTitle: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-[#102D50] text-white font-semibold"
            >
              Create Intervention Plan
            </button>
          </form>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <h2 className="text-sm font-bold text-[#102D50] dark:text-white flex items-center gap-2">
              <CheckCircle2 size={16} /> Active Plans &amp; Progress Reviews ({data.plans.length})
            </h2>
            {data.plans.map((pl: any) => (
              <div
                key={pl.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-1.5"
              >
                <div className="flex justify-between font-mono">
                  <strong className="text-slate-900 dark:text-white">{pl.studentRegNo}</strong>
                  <span className="font-bold text-emerald-700 dark:text-emerald-400">
                    {pl.status} · Due {pl.targetDate}
                  </span>
                </div>
                <strong className="block text-sm text-[#102D50] dark:text-white">{pl.title}</strong>
                <p className="text-slate-600 dark:text-slate-300">{pl.academicGoal}</p>
              </div>
            ))}

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  await intvApi(`/api/interventions/plans/${reviewForm.planId}/reviews`, {
                    method: 'POST',
                    body: JSON.stringify({
                      outcome: reviewForm.outcome,
                      progressNote: reviewForm.progressNote,
                    }),
                  });
                  setBanner({ type: 'ok', text: 'Recorded intervention progress review.' });
                  setReviewForm({ ...reviewForm, progressNote: '' });
                  await loadData();
                } catch (err) {
                  setBanner({
                    type: 'err',
                    text: err instanceof Error ? err.message : 'Review failed.',
                  });
                }
              }}
              className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2"
            >
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={reviewForm.planId}
                  onChange={(e) => setReviewForm({ ...reviewForm, planId: e.target.value })}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  {data.plans.map((pl: any) => (
                    <option key={pl.id} value={pl.id}>
                      {pl.studentRegNo} — {pl.title}
                    </option>
                  ))}
                </select>
                <select
                  value={reviewForm.outcome}
                  onChange={(e) => setReviewForm({ ...reviewForm, outcome: e.target.value })}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  <option value="ON_TRACK">On Track</option>
                  <option value="NEEDS_SUPPORT">Needs Further Support</option>
                  <option value="COMPLETED">Completed Successfully</option>
                  <option value="ESCALATED_TO_DEAN">Escalate to Academic Dean</option>
                </select>
              </div>
              <div className="flex gap-2">
                <input
                  required
                  placeholder="Progress review note..."
                  value={reviewForm.progressNote}
                  onChange={(e) =>
                    setReviewForm({ ...reviewForm, progressNote: e.target.value })
                  }
                  className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
                <button
                  type="submit"
                  className="px-3.5 py-1.5 rounded-lg bg-[#1769AA] text-white font-semibold whitespace-nowrap shrink-0"
                >
                  Log Review
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}

```

## `src/modules/staff/StaffSharedPages.tsx`

```tsx
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Bell,
  CheckCircle2,
  Download,
  FileText,
  LifeBuoy,
  Lock,
  Mail,
  Moon,
  Plus,
  Send,
  Settings,
  Sun,
  Trash2,
  User,
} from 'lucide-react';
import {
  ALL_STAFF_ROLES,
  STAFF_ACCOUNTS,
  type StaffRole,
  type StaffUserAccount,
} from '../../config/staff-navigation';
import { useTheme } from '../../context/ThemeContext';
import { aiSupportCentreService } from '../../services/aiSupportCentreService';
import { engagementService } from '../../services/engagementService';
import { buildSafeCsv, qualityDocsReportsService } from '../../services/qualityDocsReportsService';
import { staffPortalService } from '../../services/staffPortalService';
import type { SupportAssistantRole, SupportTicketCategory } from '../../types/aiSupportCentre';
import AccountRoleWorkspace from '../../components/portal/AccountRoleWorkspace';
import {
  StaffButton,
  StaffPageHeader,
  StaffPermissionNotice,
  StaffSearchToolbar,
  StaffStatusTag,
} from './components/StaffDashboardUI';

function mapStaffRoleToSupportRole(role: StaffRole): SupportAssistantRole {
  if (role === 'LECTURER' || role === 'HOD') return 'LECTURER';
  if (role === 'REGISTRAR' || role === 'ADMISSIONS_OFFICER' || role === 'EXAMINATIONS_OFFICER')
    return 'REGISTRAR';
  if (role === 'FINANCE_OFFICER') return 'FINANCE_OFFICER';
  if (role === 'HR') return 'HR_OFFICER';
  if (role === 'LIBRARIAN') return 'LIBRARIAN';
  return 'IT_SUPPORT';
}

export function StaffProfilePage({ user }: { user: StaffUserAccount }) {
  const [phone, setPhone] = useState('+254 700 100 200');
  const [office, setOffice] = useState(`${user.campus} · Block A`);
  const [bio, setBio] = useState(
    `Authorized ${user.roleTitle} serving in ${user.department}.`
  );
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/staff/me', { credentials: 'include' })
      .then((res) => res.json())
      .then((json) => {
        if (!active || !json?.success || !json.data) return;
        setPhone(json.data.phone ?? '+254 700 100 200');
        setOffice(json.data.officeLocation ?? `${user.campus} · Block A`);
        setBio(json.data.bio ?? '');
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user.role, user.campus]);

  const handleSaveProfile = async () => {
    setSaving(true);
    setSavedNotice(null);
    setErrorNotice(null);
    try {
      const res = await fetch('/api/staff/me', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, officeLocation: office, bio }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setErrorNotice(json.error || 'Unable to update staff profile.');
      } else {
        setSavedNotice('Staff profile details saved to server.');
      }
    } catch {
      setErrorNotice('Network error while saving profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <StaffPageHeader
        title="My Staff Profile"
        description="Manage your permitted contact details, office location, and review authorized role boundaries."
        breadcrumb="My Profile"
      />

      <div className="grid gap-6 lg:grid-cols-[1.1fr_1.4fr]">
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#102D50] text-lg font-extrabold text-[#E8B44A]">
              {user.fullName.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <h2 className="text-lg font-bold text-[#102D50] dark:text-white truncate">
                {user.fullName}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {user.roleTitle} · <span className="font-mono">{user.employeeNumber}</span>
              </p>
            </div>
          </div>

          <dl className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
            <div className="flex justify-between gap-2 py-2.5">
              <dt className="text-slate-500 dark:text-slate-400">Email</dt>
              <dd className="font-medium text-slate-800 dark:text-slate-100">{user.email}</dd>
            </div>
            <div className="flex justify-between gap-2 py-2.5">
              <dt className="text-slate-500 dark:text-slate-400">Department</dt>
              <dd className="font-medium text-slate-800 dark:text-slate-100">{user.department}</dd>
            </div>
            <div className="flex justify-between gap-2 py-2.5">
              <dt className="text-slate-500 dark:text-slate-400">Primary Campus</dt>
              <dd className="font-medium text-slate-800 dark:text-slate-100">{user.campus}</dd>
            </div>
            <div className="flex justify-between gap-2 py-2.5">
              <dt className="text-slate-500 dark:text-slate-400">Authorized Campuses</dt>
              <dd className="text-right font-medium text-slate-800 dark:text-slate-100">
                {user.allowedCampuses.join(', ')}
              </dd>
            </div>
          </dl>
        </section>

        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex items-center gap-2 text-base font-bold text-[#102D50] dark:text-white">
            <User size={18} />
            <span>Permitted Contact &amp; Office Details</span>
          </div>

          {savedNotice && (
            <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 px-4 py-2.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
              <CheckCircle2 size={15} /> {savedNotice}
            </div>
          )}
          {errorNotice && (
            <div className="rounded-xl border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/50 px-4 py-2.5 text-xs font-semibold text-red-800 dark:text-red-300">
              {errorNotice}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Extension / Work Phone
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 outline-none focus:border-[#1769AA]"
              />
            </label>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Office Location
              <input
                type="text"
                value={office}
                onChange={(e) => setOffice(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 outline-none focus:border-[#1769AA]"
              />
            </label>
          </div>

          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
            Role Responsibility Summary
            <textarea
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 outline-none focus:border-[#1769AA]"
            />
          </label>

          <div className="flex justify-end">
            <StaffButton disabled={saving} onClick={handleSaveProfile}>
              {saving ? 'Saving...' : 'Save Profile Changes'}
            </StaffButton>
          </div>
        </section>
      </div>

      <StaffPermissionNotice
        roleTitle={user.roleTitle}
        dataScopeSummary={user.dataScopeSummary}
        restrictedFrom={user.restrictedFrom}
      />

      <AccountRoleWorkspace roleOverride={user.role} compact />
    </div>
  );
}

interface ApiTaskItem {
  id: string;
  title: string;
  description: string;
  dueAt?: string;
  status: 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'URGENT' | 'SUBMITTED' | 'UNDER_REVIEW' | 'REJECTED' | 'CANCELLED';
  priority?: 'LOW' | 'NORMAL' | 'HIGH' | 'CRITICAL';
  assignedToId?: string | null;
  assignedToName?: string | null;
  createdByName?: string;
  sourceReferralId?: string | null;
  comments?: Array<{ id: string; authorName: string; body: string; createdAt: string }>;
  completionEvidence?: string[];
  history?: Array<{ id: string; action: string; actorName: string; note?: string; createdAt: string }>;
}

export function StaffTasksPage({ user }: { user: StaffUserAccount }) {
  const [tasks, setTasks] = useState<ApiTaskItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('ALL');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [due, setDue] = useState('');
  const [priority, setPriority] = useState('NORMAL');
  const [recurrence, setRecurrence] = useState('NONE');
  const [assigneeId, setAssigneeId] = useState('');
  const [assigneeName, setAssigneeName] = useState('');
  const [assigneeRole, setAssigneeRole] = useState('LECTURER');
  const [studentRegNo, setStudentRegNo] = useState('');
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  const request = useCallback(async (url: string, init?: RequestInit) => {
    const response = await fetch(url, {
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) },
      ...init,
    });
    const json = await response.json().catch(() => ({ success: false, error: 'Invalid server response.' }));
    if (!response.ok || !json.success) throw new Error(json.error || 'Task request failed.');
    return json.data;
  }, []);

  const loadTasks = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (filter !== 'ALL') qs.set('status', filter);
      if (search.trim()) qs.set('search', search.trim());
      const data = await request(`/api/task-centre?${qs.toString()}`);
      setTasks(Array.isArray(data) ? data : []);
    } catch (error) {
      setNotice({ kind: 'error', text: error instanceof Error ? error.message : 'Unable to load tasks.' });
    } finally { setLoading(false); }
  }, [filter, search, request]);

  useEffect(() => { void loadTasks(); }, [loadTasks]);

  const createTask = async (event: FormEvent) => {
    event.preventDefault(); setBusy(true); setNotice(null);
    try {
      await request('/api/task-centre', {
        method: 'POST',
        body: JSON.stringify({
          title, description, dueAt: due || undefined, priority, recurrence,
          assignedToId: assigneeId.trim() || undefined,
          assignedToName: assigneeName.trim() || undefined,
          assignedToRole: assigneeId.trim() ? assigneeRole : undefined,
          assignedToRegistrationNumber: studentRegNo.trim() || undefined,
          visibility: 'ASSIGNEE',
        }),
      });
      setTitle(''); setDescription(''); setDue(''); setAssigneeId(''); setAssigneeName(''); setStudentRegNo('');
      setNotice({ kind: 'ok', text: 'Task created and saved.' });
      await loadTasks();
    } catch (error) {
      setNotice({ kind: 'error', text: error instanceof Error ? error.message : 'Could not create task.' });
    } finally { setBusy(false); }
  };

  const changeStatus = async (task: ApiTaskItem, status: ApiTaskItem['status']) => {
    let note = '';
    if (status === 'REJECTED') {
      const value = window.prompt('Enter the reason for returning this task to the assignee:');
      if (value === null) return;
      note = value.trim();
      if (note.length < 5) { setNotice({ kind: 'error', text: 'A rejection reason of at least 5 characters is required.' }); return; }
    }
    try {
      await request(`/api/task-centre/${task.id}/status`, { method: 'POST', body: JSON.stringify({ status, note }) });
      await loadTasks();
    } catch (error) { setNotice({ kind: 'error', text: error instanceof Error ? error.message : 'Status update failed.' }); }
  };

  const addComment = async (taskId: string) => {
    const body = (commentDrafts[taskId] || '').trim();
    if (!body) return;
    try {
      await request(`/api/task-centre/${taskId}/comments`, { method: 'POST', body: JSON.stringify({ body }) });
      setCommentDrafts((old) => ({ ...old, [taskId]: '' }));
      await loadTasks();
    } catch (error) { setNotice({ kind: 'error', text: error instanceof Error ? error.message : 'Comment failed.' }); }
  };

  const statusOptions: ApiTaskItem['status'][] = ['PENDING', 'IN_PROGRESS', 'SUBMITTED', 'UNDER_REVIEW', 'COMPLETED', 'REJECTED', 'URGENT', 'CANCELLED'];
  const statusTone = (status: string) => status === 'COMPLETED' ? 'bg-emerald-100 text-emerald-800' : status === 'URGENT' ? 'bg-red-100 text-red-800' : status === 'REJECTED' ? 'bg-rose-100 text-rose-800' : 'bg-slate-100 text-slate-700';

  return (
    <div className="space-y-6">
      <StaffPageHeader title="Task Centre" description={`Assignments, follow-ups and work reviews for ${user.roleTitle}.`} breadcrumb="Task Centre" />
      {notice && <div role="status" className={`rounded-xl border px-4 py-3 text-sm flex justify-between ${notice.kind === 'ok' ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : 'border-red-200 bg-red-50 text-red-900'}`}><span>{notice.text}</span><button type="button" onClick={() => setNotice(null)} className="underline">Dismiss</button></div>}
      <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div><h2 className="text-base font-bold text-[#102D50] dark:text-white">Work queue</h2><p className="text-xs text-slate-500">Only tasks visible to your account and institutional scope are returned.</p></div>
            <div className="flex gap-2"><button type="button" onClick={async () => { try { const result = await request('/api/task-centre/escalate-overdue', { method: 'POST', body: JSON.stringify({}) }); setNotice({ kind: 'ok', text: `${result.escalatedCount} overdue task(s) escalated.` }); await loadTasks(); } catch (error) { setNotice({ kind: 'error', text: error instanceof Error ? error.message : 'Escalation failed.' }); } }} className="rounded-lg border px-3 py-2 text-xs font-semibold">Escalate overdue</button><button type="button" onClick={() => void loadTasks()} className="rounded-lg border px-3 py-2 text-xs font-semibold">Refresh</button></div>
          </div>
          <div className="grid gap-2 sm:grid-cols-[1fr_180px]"><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search tasks" className="rounded-lg border px-3 py-2 text-sm dark:bg-slate-800 dark:border-slate-700"/><select value={filter} onChange={(e) => setFilter(e.target.value)} className="rounded-lg border px-3 py-2 text-sm dark:bg-slate-800 dark:border-slate-700"><option value="ALL">All statuses</option>{statusOptions.map((status) => <option key={status} value={status}>{status.replaceAll('_', ' ')}</option>)}</select></div>
          {loading ? <p className="py-8 text-center text-sm text-slate-500">Loading tasks…</p> : tasks.length === 0 ? <div className="rounded-xl border border-dashed p-8 text-center text-sm text-slate-500">No tasks match these filters.</div> : <div className="space-y-3">{tasks.map((task) => <article key={task.id} className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between"><div className="min-w-0"><h3 className="font-bold text-sm text-slate-900 dark:text-white">{task.title}</h3><p className="mt-1 text-xs text-slate-600 dark:text-slate-300 whitespace-pre-wrap">{task.description}</p><p className="mt-2 text-[11px] text-slate-500">Assigned: {task.assignedToName || 'Self'} · Created by: {task.createdByName || '—'}{task.dueAt ? ` · Due ${new Date(task.dueAt).toLocaleDateString()}` : ''}</p></div><span className={`w-fit rounded-full px-2.5 py-1 text-[10px] font-bold ${statusTone(task.status)}`}>{task.status.replaceAll('_', ' ')}</span></div>
            <div className="flex flex-wrap gap-2"><span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-bold text-slate-700">{task.priority || 'NORMAL'} PRIORITY</span>{task.sourceReferralId && <span className="rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-bold text-blue-700">Referral linked</span>}{(task.completionEvidence || []).length > 0 && <span className="rounded-full bg-violet-50 px-2.5 py-1 text-[10px] font-bold text-violet-700">{task.completionEvidence?.length} evidence file(s)</span>}</div>
            <div className="flex flex-wrap gap-2"><select aria-label={`Change status for ${task.title}`} value={task.status} onChange={(e) => void changeStatus(task, e.target.value as ApiTaskItem['status'])} className="rounded-lg border px-2 py-1.5 text-xs dark:bg-slate-800 dark:border-slate-700">{statusOptions.map((status) => <option key={status} value={status}>{status.replaceAll('_', ' ')}</option>)}</select><button type="button" onClick={async () => { const subTitle = window.prompt('Subtask title:'); if (!subTitle?.trim()) return; const subDescription = window.prompt('Subtask instructions:') || subTitle; try { await request(`/api/task-centre/${task.id}/subtasks`, { method: 'POST', body: JSON.stringify({ title: subTitle, description: subDescription, priority: task.priority || 'NORMAL' }) }); await loadTasks(); setNotice({ kind: 'ok', text: 'Subtask created.' }); } catch (error) { setNotice({ kind: 'error', text: error instanceof Error ? error.message : 'Subtask creation failed.' }); } }} className="rounded-lg border px-3 py-1.5 text-xs font-semibold">Add subtask</button><button type="button" onClick={async () => { const documentId = window.prompt('Enter an existing Document Management System document ID:'); if (!documentId?.trim()) return; try { await request(`/api/task-centre/${task.id}/evidence`, { method: 'POST', body: JSON.stringify({ documentId: documentId.trim() }) }); await loadTasks(); setNotice({ kind: 'ok', text: 'DMS evidence linked to task.' }); } catch (error) { setNotice({ kind: 'error', text: error instanceof Error ? error.message : 'Evidence attachment failed.' }); } }} className="rounded-lg border px-3 py-1.5 text-xs font-semibold">Attach DMS evidence</button></div>
            <div className="flex flex-col gap-2 sm:flex-row"><input value={commentDrafts[task.id] || ''} onChange={(e) => setCommentDrafts((old) => ({ ...old, [task.id]: e.target.value }))} placeholder="Add a task comment" className="min-w-0 flex-1 rounded-lg border px-3 py-2 text-xs dark:bg-slate-800 dark:border-slate-700"/><button type="button" onClick={() => void addComment(task.id)} className="rounded-lg bg-[#1769AA] px-3 py-2 text-xs font-bold text-white">Add comment</button></div>
            {(task.comments || []).slice(0, 3).map((comment) => <p key={comment.id} className="text-[11px] text-slate-500"><strong>{comment.authorName}:</strong> {comment.body}</p>)}
            {(task.history || []).slice(0, 3).length > 0 && <details className="text-[11px] text-slate-500"><summary className="cursor-pointer font-semibold">Task audit history</summary><div className="mt-2 space-y-1">{(task.history || []).slice(0, 3).map((event) => <p key={event.id}>{new Date(event.createdAt).toLocaleString()} · {event.actorName} · {event.action.replaceAll('_', ' ')}{event.note ? ` — ${event.note}` : ''}</p>)}</div></details>}
          </article>)}</div>}
        </section>
        <form onSubmit={createTask} className="h-fit rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <h2 className="text-base font-bold text-[#102D50] dark:text-white flex items-center gap-2"><Plus size={17}/> Create or assign task</h2>
          <label className="block text-xs font-semibold">Task title<input required minLength={3} maxLength={160} value={title} onChange={(e) => setTitle(e.target.value)} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm dark:bg-slate-800 dark:border-slate-700" placeholder="e.g. Review student coursework"/></label>
          <label className="block text-xs font-semibold">Description<textarea required minLength={3} maxLength={5000} rows={4} value={description} onChange={(e) => setDescription(e.target.value)} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm dark:bg-slate-800 dark:border-slate-700"/></label>
          <div className="grid grid-cols-2 gap-2"><label className="text-xs font-semibold">Due date<input type="date" value={due} onChange={(e) => setDue(e.target.value)} className="mt-1 w-full rounded-lg border px-2 py-2 text-xs dark:bg-slate-800 dark:border-slate-700"/></label><label className="text-xs font-semibold">Priority<select value={priority} onChange={(e) => setPriority(e.target.value)} className="mt-1 w-full rounded-lg border px-2 py-2 text-xs dark:bg-slate-800 dark:border-slate-700">{['LOW','NORMAL','HIGH','CRITICAL'].map((v) => <option key={v}>{v}</option>)}</select></label></div>
          <label className="block text-xs font-semibold">Recurring schedule<select value={recurrence} onChange={(e) => setRecurrence(e.target.value)} className="mt-1 w-full rounded-lg border px-3 py-2 text-xs dark:bg-slate-800 dark:border-slate-700">{[['NONE','Does not repeat'],['DAILY','Daily'],['WEEKLY','Weekly'],['MONTHLY','Monthly'],['TERMLY','Every term (4 months)']].map(([value,label]) => <option key={value} value={value}>{label}</option>)}</select></label>
          <div className="border-t pt-3 space-y-2"><p className="text-xs font-bold">Assignment (optional)</p><label className="block text-xs">Assignee account ID<input value={assigneeId} onChange={(e) => setAssigneeId(e.target.value)} placeholder="Leave blank to assign to yourself" className="mt-1 w-full rounded-lg border px-3 py-2 text-xs dark:bg-slate-800 dark:border-slate-700"/></label><label className="block text-xs">Assignee display name<input value={assigneeName} onChange={(e) => setAssigneeName(e.target.value)} className="mt-1 w-full rounded-lg border px-3 py-2 text-xs dark:bg-slate-800 dark:border-slate-700"/></label><label className="block text-xs">Assignee role<select value={assigneeRole} onChange={(e) => setAssigneeRole(e.target.value)} className="mt-1 w-full rounded-lg border px-3 py-2 text-xs dark:bg-slate-800 dark:border-slate-700">{['LECTURER','HOD','REGISTRAR','STUDENT','FINANCE_OFFICER','HR','ICT_SUPPORT'].map((v) => <option key={v}>{v}</option>)}</select></label><label className="block text-xs">Student registration number (for student tasks)<input value={studentRegNo} onChange={(e) => setStudentRegNo(e.target.value)} placeholder="HCA/STU/2026/001" className="mt-1 w-full rounded-lg border px-3 py-2 text-xs dark:bg-slate-800 dark:border-slate-700"/></label></div>
          <button disabled={busy} type="submit" className="w-full rounded-xl bg-[#1769AA] px-4 py-3 text-sm font-bold text-white disabled:opacity-50">{busy ? 'Saving…' : 'Create task'}</button>
          <p className="text-[10px] leading-relaxed text-slate-500">Assignments to other users require backend assignment permission and matching campus/department scope. Student access is restricted to their own assigned work.</p>
        </form>
      </div>
    </div>
  );
}

export function StaffMessagesPage({ user }: { user: StaffUserAccount }) {
  const [tick, setTick] = useState(0);
  const [toRole, setToRole] = useState<StaffRole>('REGISTRAR');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  void tick;
  const messages = staffPortalService.getMessagesForRole(user.role);

  return (
    <div className="space-y-6">
      <StaffPageHeader
        title="Internal Staff Messages"
        description="Role-to-role college correspondence and handover notes."
        breadcrumb="Messages"
      />

      {feedback && (
        <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 px-4 py-2.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
          {feedback}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <h2 className="text-base font-bold text-[#102D50] dark:text-white flex items-center gap-2">
            <Mail size={17} /> Inbox &amp; Sent Threads
          </h2>
          {messages.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
              No messages for {user.roleTitle} yet.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {messages.map((m) => (
                <div key={m.id} className="py-4 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-bold text-slate-900 dark:text-white">
                      {m.subject}
                    </span>
                    <StaffStatusTag
                      status={
                        m.fromRole === user.role
                          ? 'SENT'
                          : m.read
                          ? 'READ'
                          : 'UNREAD'
                      }
                    />
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    From: {m.fromName} · To: {STAFF_ACCOUNTS[m.toRole]?.roleTitle ?? m.toRole}
                  </div>
                  <p className="text-sm text-slate-700 dark:text-slate-300">{m.body}</p>
                  {!m.read && m.toRole === user.role && (
                    <button
                      type="button"
                      onClick={() => {
                        staffPortalService.markMessageRead(m.id);
                        setTick((n) => n + 1);
                      }}
                      className="text-xs font-semibold text-[#1769AA] dark:text-blue-400 hover:underline"
                    >
                      Mark as read
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="h-fit rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <h2 className="text-base font-bold text-[#102D50] dark:text-white flex items-center gap-2">
            <Send size={16} /> Compose Staff Memo
          </h2>
          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
            Recipient Office / Role
            <select
              value={toRole}
              onChange={(e) => setToRole(e.target.value as StaffRole)}
              className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
            >
              {ALL_STAFF_ROLES.map((r) => (
                <option key={r} value={r}>
                  {STAFF_ACCOUNTS[r].roleTitle} ({r.replaceAll('_', ' ')})
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
            Subject
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Memo subject..."
              className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            />
          </label>
          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
            Message
            <textarea
              rows={4}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Enter official office communication..."
              className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            />
          </label>
          <StaffButton
            onClick={() => {
              const res = staffPortalService.sendMessage({
                fromRole: user.role,
                toRole,
                subject,
                body,
              });
              if (res.ok) {
                setSubject('');
                setBody('');
                setFeedback('Internal memo dispatched.');
                setTick((n) => n + 1);
              } else {
                setFeedback(res.error ?? 'Unable to send message.');
              }
            }}
          >
            <Send size={14} /> Send Memo
          </StaffButton>
        </section>
      </div>
    </div>
  );
}

export function StaffNotificationsPage() {
  const [tick, setTick] = useState(0);
  void tick;
  const engagement = engagementService.getState();

  return (
    <div className="space-y-6">
      <StaffPageHeader
        title="Notifications"
        description="Institutional notices, security alerts, and workflow reminders."
        breadcrumb="Notifications"
        actions={
          <StaffButton
            variant="secondary"
            onClick={() => {
              engagementService.markAllRead();
              setTick((n) => n + 1);
            }}
          >
            Mark All Read
          </StaffButton>
        }
      />

      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {engagement.notifications.map((n) => (
            <div
              key={n.id}
              className="flex flex-col gap-2 py-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-start gap-3">
                <div className="rounded-lg bg-[#eef4fd] dark:bg-slate-800 p-2 text-[#1769AA] dark:text-blue-400">
                  <Bell size={16} />
                </div>
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span>{n.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{n.createdAt.slice(0, 10)}</span>
                  </div>
                  <p className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-white">
                    {n.title}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">{n.message}</p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <StaffStatusTag status={n.read ? 'READ' : 'UNREAD'} />
                {!n.read && (
                  <StaffButton
                    variant="secondary"
                    onClick={() => {
                      engagementService.markNotificationRead(n.id);
                      setTick((k) => k + 1);
                    }}
                  >
                    Mark read
                  </StaffButton>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export function StaffDocumentsPage({ user }: { user: StaffUserAccount }) {
  const [search, setSearch] = useState('');
  const [downloadNotice, setDownloadNotice] = useState<string | null>(null);
  const docs = qualityDocsReportsService.getState().documents;

  // Respect confidentiality: OWNER_ONLY confidential files belong strictly to their owner/Student Affairs
  const visibleDocs = docs.filter((d) => {
    const canSeeConfidential =
      d.accessPolicy !== 'OWNER_ONLY' ||
      d.ownerUserId === user.id ||
      user.role === 'STUDENT_AFFAIRS';
    if (!canSeeConfidential) return false;
    if (!search.trim()) return true;
    return (
      d.title.toLowerCase().includes(search.toLowerCase()) ||
      d.reference.toLowerCase().includes(search.toLowerCase())
    );
  });

  const exportCsv = () => {
    const csv = buildSafeCsv(
      ['Reference', 'Title', 'Category', 'Access Policy', 'Status', 'Branch'],
      visibleDocs.map((d) => [d.reference, d.title, d.category, d.accessPolicy, d.status, d.branch])
    );
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hitech-staff-documents-${user.role.toLowerCase()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    setDownloadNotice(`Exported ${visibleDocs.length} authorized document records to CSV.`);
  };

  return (
    <div className="space-y-6">
      <StaffPageHeader
        title="College Documents"
        description="Permission-filtered institutional policies, accreditation forms, and departmental manuals."
        breadcrumb="Documents"
        actions={
          <StaffButton variant="secondary" onClick={exportCsv}>
            <Download size={15} /> Export Authorized List (CSV)
          </StaffButton>
        }
      />

      {downloadNotice && (
        <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 px-4 py-2.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
          {downloadNotice}
        </div>
      )}

      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <StaffSearchToolbar
          search={search}
          onSearch={setSearch}
          placeholder="Search document reference or title..."
        />

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400">
                <th className="py-3 pr-4">Reference</th>
                <th className="py-3 pr-4">Title</th>
                <th className="py-3 pr-4">Category</th>
                <th className="py-3 pr-4">Access Policy</th>
                <th className="py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {visibleDocs.map((d) => (
                <tr key={d.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="py-3 pr-4 font-mono text-xs font-semibold text-[#1769AA] dark:text-blue-400">
                    {d.reference}
                  </td>
                  <td className="py-3 pr-4">
                    <div className="flex items-center gap-2 font-medium text-slate-900 dark:text-white">
                      <FileText size={15} className="text-slate-400 shrink-0" />
                      <span>{d.title}</span>
                    </div>
                  </td>
                  <td className="py-3 pr-4 text-xs text-slate-600 dark:text-slate-300">
                    {d.category}
                  </td>
                  <td className="py-3 pr-4 font-mono text-xs text-slate-600 dark:text-slate-300">
                    {d.accessPolicy}
                  </td>
                  <td className="py-3">
                    <StaffStatusTag status={d.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export function StaffSupportPage({ user }: { user: StaffUserAccount }) {
  const [tick, setTick] = useState(0);
  const [category, setCategory] = useState<SupportTicketCategory>('PORTAL_TECH');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  void tick;
  const supportRole = mapStaffRoleToSupportRole(user.role);
  const state = aiSupportCentreService.getState();

  return (
    <div className="space-y-6">
      <StaffPageHeader
        title="Staff Help & Support Centre"
        description="Submit ICT/portal tickets and view requester-visible updates (internal support notes remain restricted to IT Support)."
        breadcrumb="Support Centre"
      />

      {feedback && (
        <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 px-4 py-2.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
          {feedback}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <h2 className="text-base font-bold text-[#102D50] dark:text-white flex items-center gap-2">
            <LifeBuoy size={17} /> Active Support Tickets
          </h2>

          <div className="space-y-3">
            {state.tickets.map((t) => {
              const visibleMessages = aiSupportCentreService.getVisibleTicketMessages(
                t,
                supportRole
              );
              return (
                <div
                  key={t.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-mono text-xs font-bold text-[#1769AA] dark:text-blue-400 mr-2">
                        {t.ticketRef}
                      </span>
                      <span className="text-sm font-semibold text-slate-900 dark:text-white">
                        {t.subject}
                      </span>
                    </div>
                    <StaffStatusTag status={t.status} />
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300">{t.description}</p>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Requester: {t.requesterName} · Priority: {t.priority} · Visible replies:{' '}
                    {visibleMessages.length}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="h-fit rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <h2 className="text-base font-bold text-[#102D50] dark:text-white">
            Open New Support Ticket
          </h2>
          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
            Category
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as SupportTicketCategory)}
              className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
            >
              <option value="PORTAL_TECH">Portal &amp; Network Technical</option>
              <option value="ACCOUNT_ACCESS">Account Access &amp; MFA</option>
              <option value="EXAMS_RESULTS">Examinations &amp; CBT</option>
              <option value="FEES_FINANCE">Fees &amp; Billing</option>
              <option value="HOSTEL_GENERAL">Facilities &amp; Campus</option>
            </select>
          </label>
          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
            Subject
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Brief issue summary..."
              className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            />
          </label>
          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
            Description
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe steps or workstation location..."
              className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            />
          </label>
          <StaffButton
            onClick={() => {
              if (!subject.trim() || !description.trim()) {
                setFeedback('Provide a ticket subject and description.');
                return;
              }
              const res = aiSupportCentreService.createSupportTicket({
                role: supportRole,
                category,
                subject,
                description,
              });
              if (res.ok) {
                setSubject('');
                setDescription('');
                setFeedback(`Ticket ${res.ticketRef} logged with system-assigned priority.`);
                setTick((n) => n + 1);
              }
            }}
          >
            Submit Support Ticket
          </StaffButton>
        </section>
      </div>
    </div>
  );
}

export function StaffSettingsPage({ user }: { user: StaffUserAccount }) {
  const { theme, toggleTheme } = useTheme();
  const [emailAlerts, setEmailAlerts] = useState(true);
  const [compactTables, setCompactTables] = useState(false);

  return (
    <div className="space-y-6">
      <StaffPageHeader
        title="Workspace Settings"
        description="Configure appearance, notification preferences, and review your active RBAC permission grants."
        breadcrumb="Settings"
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <h2 className="text-base font-bold text-[#102D50] dark:text-white flex items-center gap-2">
            <Settings size={17} /> Interface &amp; Display
          </h2>

          <div className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-slate-800 p-4">
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">Color Theme</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Currently using {theme === 'dark' ? 'Dark' : 'Light'} mode across all portals.
              </p>
            </div>
            <StaffButton variant="secondary" onClick={toggleTheme}>
              {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
              <span>Switch to {theme === 'dark' ? 'Light' : 'Dark'}</span>
            </StaffButton>
          </div>

          <label className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-slate-800 p-4 cursor-pointer">
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                Workflow Email Digest
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Receive morning summary of pending approvals in your role queue.
              </p>
            </div>
            <input
              type="checkbox"
              checked={emailAlerts}
              onChange={(e) => setEmailAlerts(e.target.checked)}
              className="h-4 w-4 accent-[#1769AA]"
            />
          </label>

          <label className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-slate-800 p-4 cursor-pointer">
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                High-Density Data Tables
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Prefer compact row padding on large registers and ledgers.
              </p>
            </div>
            <input
              type="checkbox"
              checked={compactTables}
              onChange={(e) => setCompactTables(e.target.checked)}
              className="h-4 w-4 accent-[#1769AA]"
            />
          </label>
        </section>

        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <h2 className="text-base font-bold text-[#102D50] dark:text-white flex items-center gap-2">
            <Lock size={17} /> Active Role Permissions
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Explicit permission scopes bound to {user.roleTitle} ({user.employeeNumber}):
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            {user.permissions.map((perm) => (
              <div
                key={perm}
                className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 px-3 py-2 font-mono text-xs text-slate-700 dark:text-slate-200"
              >
                {perm}
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

```

## `src/modules/student/StudentDashboard.tsx`

```tsx
import React, { useContext, useEffect, useState } from 'react';
import {
  Activity,
  ArrowRight,
  BarChart3,
  Bell,
  BookMarked,
  BookOpen,
  Briefcase,
  CalendarCheck,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  Clock,
  CreditCard,
  Download,
  FileCheck2,
  FileText,
  GraduationCap,
  Headphones,
  HeartHandshake,
  Home,
  Laptop,
  LogOut,
  MapPin,
  Menu,
  MessageCircle,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Receipt,
  Scale,
  Search,
  Settings,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Star,
  Sun,
  UploadCloud,
  User,
  UserCheck,
  UserRound,
  Users,
  Vote,
  Wallet,
  X,
} from 'lucide-react';
import { usePortalShellContext } from '../../context/PortalShellContext';
import campusHeroUrl from '../../assets/images/campus_hero_banner_1794587290452.jpg';
import libraryPromoUrl from '../../assets/images/student_library_promo_1794587291004.jpg';
import studentAvatarUrl from '../../assets/images/student_profile_portrait_1794587291385.jpg';
import { AuthContext } from '../../auth/AuthProvider';
import { useTheme } from '../../context/ThemeContext';
import { subscribeErpSync } from '../../services/collegeErpService';
import { engagementService } from '../../services/engagementService';
import {
  PortalOnboardingStage,
  STUDENT_SECTION_PATHS,
  studentPortalService,
  StudentPortalSection,
} from '../../services/studentPortalService';
import ScrollView from '../../components/ScrollView';
import { PortalConfirmDialog } from '../../components/ui/PortalUI';
import { MobileCompanionTab } from './components/MobileStudentCompanion';
import { useStudentMasterProfile } from './hooks/useStudentMasterProfile';
import StudentAnalyticsRow from './components/StudentAnalyticsRow';
import StudentAssistantWidget from './components/StudentAssistantWidget';
import StudentSidebar from './components/StudentSidebar';
import StudentSubPages from './components/StudentSubPages';
import SecureExamPage from './exams/secure/SecureExamPage';
import { startServerSecureExamSession } from './exams/secure/secureExamData';
import type { ExamSession } from './exams/secure/examTypes';

function StudentTaskSummary() {
  const [tasks, setTasks] = useState<Array<{ id: string; title: string; description: string; dueAt?: string; status: string; priority?: string }>>([]);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState('');
  const load = async () => {
    try {
      const response = await fetch('/api/task-centre?assignedToMe=true', { credentials: 'include' });
      const json = await response.json();
      if (!response.ok || !json.success) throw new Error(json.error || 'Unable to load assigned tasks.');
      setTasks(Array.isArray(json.data) ? json.data : []);
      setError('');
    } catch (e) { setError(e instanceof Error ? e.message : 'Unable to load tasks.'); }
  };
  useEffect(() => { void load(); }, []);
  const update = async (taskId: string, status: string) => {
    setBusyId(taskId);
    try {
      const response = await fetch(`/api/task-centre/${taskId}/status`, {
        method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      const json = await response.json();
      if (!response.ok || !json.success) throw new Error(json.error || 'Task update failed.');
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : 'Task update failed.'); }
    finally { setBusyId(''); }
  };
  const open = tasks.filter((task) => !['COMPLETED', 'CANCELLED'].includes(task.status));
  return (
    <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3" aria-labelledby="student-task-title">
      <div className="flex items-center justify-between gap-3"><div><h2 id="student-task-title" className="font-bold text-[#102D50] dark:text-white">My Tasks &amp; Academic Actions</h2><p className="text-xs text-slate-500">Activities assigned by your lecturers and authorised staff.</p></div><span className="rounded-full bg-blue-50 text-blue-800 px-3 py-1 text-xs font-bold">{open.length} open</span></div>
      {error && <p role="alert" className="text-xs text-red-600">{error}</p>}
      {open.length === 0 ? <p className="rounded-xl bg-slate-50 dark:bg-slate-800 p-4 text-xs text-slate-500">You have no pending assigned tasks.</p> : <div className="space-y-2">{open.slice(0, 4).map((task) => <div key={task.id} className="rounded-xl border border-slate-100 dark:border-slate-800 p-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"><div className="min-w-0"><p className="text-sm font-bold text-slate-900 dark:text-white">{task.title}</p><p className="text-xs text-slate-500 mt-1">{task.description}</p><p className="text-[10px] text-slate-400 mt-1">{task.priority || 'NORMAL'} priority{task.dueAt ? ` · Due ${new Date(task.dueAt).toLocaleDateString()}` : ''}</p></div><div className="flex gap-2 shrink-0"><button type="button" disabled={busyId === task.id || task.status === 'IN_PROGRESS'} onClick={() => void update(task.id, 'IN_PROGRESS')} className="rounded-lg border px-3 py-2 text-[11px] font-bold disabled:opacity-50">Start</button><button type="button" disabled={busyId === task.id || task.status !== 'IN_PROGRESS'} onClick={() => void update(task.id, 'SUBMITTED')} className="rounded-lg bg-[#1769AA] text-white px-3 py-2 text-[11px] font-bold disabled:opacity-50">Submit</button></div></div>)}</div>}
    </section>
  );
}

type StudentDashboardProps = {
  studentName?: string;
  registrationNumber?: string;
  programme?: string;
  academicYear?: string;
  semester?: string;
  registeredCourses?: number;
  attendance?: number;
  gpa?: number;
  initialSection?: StudentPortalSection;
  onSectionPathChange?: (path: string) => void;
  onNavigate?: (page: string) => void;
  onLogout?: () => void;
  onSwitchPortal?: (role: string) => void;
};

const QUICK_ACTIONS: {
  title: string;
  description: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  page: StudentPortalSection;
}[] = [
  {
    title: 'View Timetable',
    description: 'Weekly class schedule',
    icon: CalendarDays,
    page: 'timetable',
  },
  {
    title: 'Register Units',
    description: 'Manage course units',
    icon: CheckCircle2,
    page: 'course-registration',
  },
  {
    title: 'Exams & Results',
    description: 'CATs, CBT & grades',
    icon: ClipboardList,
    page: 'examinations',
  },
  {
    title: 'Pay Fees',
    description: 'Lipa na M-Pesa STK',
    icon: CreditCard,
    page: 'fees-pay',
  },
  {
    title: 'Digital Library',
    description: 'Books & e-resources',
    icon: BookMarked,
    page: 'library',
  },
  {
    title: 'Student Support',
    description: 'Helpdesk & welfare',
    icon: Headphones,
    page: 'support',
  },
];

const SEARCH_DIRECTORY: { label: string; keywords: string; section: StudentPortalSection }[] = [
  { label: 'My Profile & Next of Kin', keywords: 'profile contact phone email kin avatar', section: 'profile' },
  { label: 'My Programme & Onboarding Steps', keywords: 'programme degree onboarding registration status', section: 'programme' },
  { label: 'Course Registration, Nominal Roll & Deferment', keywords: 'courses units add drop nominal roll report deferment leave transfer', section: 'course-registration' },
  { label: 'Weekly Timetable & Assignments', keywords: 'timetable classes schedule assignment submit', section: 'timetable' },
  { label: 'Class Attendance & QR Check-In', keywords: 'attendance register qr checkin roll percentage', section: 'attendance' },
  { label: 'E-Learning Notes & Lab Manuals', keywords: 'elearning lecture notes videos slides labs lms', section: 'elearning' },
  { label: 'Exams & Assessments Overview', keywords: 'exams assessments overview cats cards summary', section: 'examinations' },
  { label: 'My Assessments (CATs, Quizzes, Midterms)', keywords: 'my assessments cat1 cat2 cat3 midterm practical quiz presentation oral', section: 'exams-assessments' },
  { label: 'Assignments & Coursework Uploads', keywords: 'assignments coursework homework submit upload', section: 'exams-assignments' },
  { label: 'Exam Timetable & Venues', keywords: 'exam timetable schedule hall seat knec cdacc', section: 'exams-timetable' },
  { label: 'Online Exams (CBT Sessions)', keywords: 'online exams cbt computer test timed quiz', section: 'exams-online' },
  { label: 'Practical & Competency Assessments', keywords: 'practical lab cdacc competency evidence checklist', section: 'exams-practical' },
  { label: 'Results, Grades & Transcripts', keywords: 'results grades marks gpa transcript cat score', section: 'exams-results' },
  { label: 'Exam Clearance & Permit', keywords: 'exam clearance card permit 75% attendance fee hold', section: 'exams-clearance' },
  { label: 'Assessment History Archive', keywords: 'assessment history past exams supplementary mock', section: 'exams-history' },
  { label: 'Appeals & Remarking Requests', keywords: 'appeal remarking grade correction attendance missed exam fee waiver', section: 'exams-appeals' },
  { label: 'Certificates & Academic Progress', keywords: 'certificates progress credits gpa standing cdacc knec', section: 'exams-progress' },
  { label: 'Certification Hub, Exam Credits & QR Certificates', keywords: 'certification hub icdl modules exam credits wallet ledger qr certificates', section: 'certification-hub' },
  { label: 'Fees & Payments Overview', keywords: 'fees overview balance progress instalment', section: 'fees-overview' },
  { label: 'Fee Statement & Ledger Export', keywords: 'fee statement charges credits balance csv', section: 'fees-statement' },
  { label: 'Pay Fees (M-Pesa STK & Bank Deposit)', keywords: 'pay fees mpesa stk push paybill bank deposit', section: 'fees-pay' },
  { label: 'Payment History & Transactions', keywords: 'payment history transactions checkout status', section: 'fees-history' },
  { label: 'Official Fee Receipts', keywords: 'receipts download tuition ledger print', section: 'fees-receipts' },
  { label: 'Programme Fee Structure', keywords: 'fee structure schedule tuition lab exam', section: 'fees-structure' },
  { label: 'Payment Plans & Instalments', keywords: 'payment plans instalments schedule due', section: 'fees-plans' },
  { label: 'Financial Clearance Standing', keywords: 'financial clearance threshold registration exam graduation', section: 'fees-clearance' },
  { label: 'Fee Refund Requests', keywords: 'refund request overpayment caution deposit', section: 'fees-refunds' },
  { label: 'Digital Library & Book Holds', keywords: 'library books reserve ebooks pdf loans', section: 'library' },
  { label: 'Industrial Attachment & Logbook', keywords: 'attachment internship logbook intro letter career board', section: 'attachment' },
  { label: 'Campus Events, Tickets, QR Passes & Certificates', keywords: 'events workshops seminars tickets qr pass certificates feedback', section: 'events' },
  { label: 'Campus Clubs, Events & SRC Elections', keywords: 'clubs societies events rsvp src voting elections ballot', section: 'campus-life' },
  { label: 'Digital Student ID Card', keywords: 'id card qr print badge', section: 'student-id' },
  { label: 'Official Documents & Uploaded Verification', keywords: 'documents admission letter handbook statement upload kcse', section: 'documents' },
  { label: 'Helpdesk, Lecturers, Hostels & Welfare', keywords: 'support ticket lecturer message hostel counselling', section: 'support' },
  { label: 'Security, MFA, Dark Mode & Guardian Consent', keywords: 'settings password mfa guardian parent audit theme dark light', section: 'settings' },
  { label: 'My Duties, Events, Properties & Permissions', keywords: 'duties events properties permissions capabilities access scope', section: 'role-capabilities' },
  { label: 'Mobile Student Companion Hub', keywords: 'mobile companion app phone schedule assignments library documents cbt mpesa', section: 'mobile-companion' },
];

export default function StudentDashboard({
  initialSection,
  onSectionPathChange,
  onNavigate,
  onLogout,
  onSwitchPortal,
}: StudentDashboardProps) {
  const ctx = usePortalShellContext();
  const { theme, toggleTheme } = useTheme();
  const authCtx = useContext(AuthContext);
  const {
    profile: liveStudentProfile,
    loading: studentProfileLoading,
    error: studentProfileError,
  } = useStudentMasterProfile(
    authCtx?.user ?? null,
    authCtx?.isAuthenticated ?? false,
    authCtx?.isLoading ?? true
  );
  const isDark = theme === 'dark';
  const [activePage, setActivePage] = useState<StudentPortalSection>(initialSection ?? 'dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [notificationOpen, setNotificationOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [searchValue, setSearchValue] = useState('');
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [mobileCompanionTab, setMobileCompanionTab] = useState<MobileCompanionTab>('today');
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [activeModal, setActiveModal] = useState<'privacy' | 'terms' | 'logout' | null>(null);
  const [activeSecureExamSession, setActiveSecureExamSession] = useState<ExamSession | null>(null);
  const [, setVersionTick] = useState(0);

  const refresh = () => setVersionTick((n) => n + 1);
  const notify = (type: 'ok' | 'err', text: string) => setBanner({ type, text });

  useEffect(() => {
    if (initialSection) {
      setActivePage(initialSection);
    }
  }, [initialSection]);

  useEffect(() => {
    return subscribeErpSync(refresh);
  }, []);

  useEffect(() => {
    if (activeModal !== 'privacy' && activeModal !== 'terms' && !mobileSheetOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveModal(null);
        setMobileSheetOpen(false);
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [activeModal, mobileSheetOpen]);

  const state = studentPortalService.getState();

  if (studentProfileLoading) {
    return (
      <div className="min-h-screen bg-[#F6F8FB] dark:bg-[#0B1322] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 text-center space-y-3">
          <GraduationCap size={34} className="mx-auto text-[#1769AA]" />
          <h2 className="text-lg font-bold text-[#102D50] dark:text-white">
            Loading Student Portal
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Verifying your institutional student record...
          </p>
        </div>
      </div>
    );
  }

  if (!liveStudentProfile || studentProfileError) {
    return (
      <div className="min-h-screen bg-[#F6F8FB] dark:bg-[#0B1322] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-red-200 dark:border-red-900 rounded-2xl p-6 space-y-4">
          <ShieldCheck size={34} className="text-red-600" />
          <h2 className="text-lg font-bold text-[#102D50] dark:text-white">
            Student Record Verification Required
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {studentProfileError ?? 'Your student record could not be verified.'}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Your student dashboard will remain unavailable until your institutional account is correctly linked.
          </p>
          <button
            type="button"
            onClick={() => void authCtx?.refreshSession()}
            className="w-full rounded-xl bg-[#102D50] hover:bg-[#1769AA] text-white p-3 font-bold text-sm transition-colors"
          >
            Verify Session Again
          </button>
          <button
            type="button"
            onClick={async () => {
              await authCtx?.signOut().catch(() => {});
              onLogout?.();
            }}
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 p-3 font-bold text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  const profile = liveStudentProfile;
  const fin = studentPortalService.getFinancialSummary();
  const engState = engagementService.getState();

  const unreadNotifications = engState.notifications.filter((n) => !n.read);
  const pendingAssignments = state.assignments.filter((a) => a.status === 'PENDING');

  const resolveNotificationSection = (category: string, title: string): StudentPortalSection => {
    const t = title.toLowerCase();
    if (category === 'FINANCE' || t.includes('fee') || t.includes('mpesa') || t.includes('receipt')) {
      return 'finance';
    }
    if (category === 'CAREERS' || t.includes('attachment')) {
      return 'attachment';
    }
    if (category === 'WELFARE' || t.includes('hostel') || t.includes('support')) {
      return 'support';
    }
    if (category === 'SECURITY') {
      return 'settings';
    }
    if (t.includes('event') || t.includes('ticket') || t.includes('certificate')) {
      return 'events';
    }
    if (t.includes('exam') || t.includes('cat') || t.includes('practical')) {
      return 'examinations';
    }
    return 'timetable';
  };

  const navigate = (page: StudentPortalSection) => {
    setActivePage(page);
    setSidebarOpen(false);
    setMobileSheetOpen(false);
    setNotificationOpen(false);
    setProfileOpen(false);
    setSearchValue('');
    setMobileSearchOpen(false);
    setBanner(null);
    onSectionPathChange?.(STUDENT_SECTION_PATHS[page]);
    onNavigate?.(page);
  };

  const openMobileCompanion = (tab: MobileCompanionTab) => {
    setMobileCompanionTab(tab);
    navigate('mobile-companion');
  };

  const handleLogoutConfirm = async () => {
    setActiveModal(null);
    if (authCtx) {
      await authCtx.signOut().catch(() => {});
    }
    if (onLogout) {
      onLogout();
      return;
    }
    notify('ok', 'Signed out of student workspace cleanly.');
  };

  const progressWidthClass =
    fin.percentPaid >= 100
      ? 'w-full'
      : fin.percentPaid >= 90
      ? 'w-11/12'
      : fin.percentPaid >= 80
      ? 'w-4/5'
      : fin.percentPaid >= 70
      ? 'w-3/4'
      : fin.percentPaid >= 50
      ? 'w-1/2'
      : 'w-1/4';

  const trimmedQuery = searchValue.trim().toLowerCase();
  const searchMatches: { key: string; label: string; category: string; section: StudentPortalSection }[] =
    trimmedQuery
      ? [
          ...SEARCH_DIRECTORY.filter(
            (item) =>
              item.label.toLowerCase().includes(trimmedQuery) ||
              item.keywords.toLowerCase().includes(trimmedQuery)
          ).map((item) => ({
            key: `dir-${item.section}`,
            label: item.label,
            category: 'Portal Section',
            section: item.section,
          })),
          ...state.units
            .filter(
              (u) =>
                u.code.toLowerCase().includes(trimmedQuery) ||
                u.title.toLowerCase().includes(trimmedQuery) ||
                u.lecturerName.toLowerCase().includes(trimmedQuery)
            )
            .map((u) => ({
              key: `unit-${u.code}`,
              label: `${u.code} — ${u.title}`,
              category: 'Course Unit',
              section: 'course-registration' as StudentPortalSection,
            })),
          ...state.transactions
            .filter(
              (tx) =>
                tx.receiptNumber.toLowerCase().includes(trimmedQuery) ||
                tx.referenceNumber.toLowerCase().includes(trimmedQuery) ||
                tx.description.toLowerCase().includes(trimmedQuery)
            )
            .map((tx) => ({
              key: `tx-${tx.id}`,
              label: `${tx.receiptNumber} · KES ${tx.amount.toLocaleString()}`,
              category: 'Fee Receipt',
              section: 'receipts' as StudentPortalSection,
            })),
          ...state.uploadedDocuments
            .filter(
              (doc) =>
                doc.docType.toLowerCase().includes(trimmedQuery) ||
                doc.fileName.toLowerCase().includes(trimmedQuery)
            )
            .map((doc) => ({
              key: `doc-${doc.id}`,
              label: `${doc.docType} (${doc.fileName})`,
              category: 'Document',
              section: 'documents' as StudentPortalSection,
            })),
        ].slice(0, 7)
      : [];

  const upcomingEvents = [
    {
      day: '14',
      month: 'NOV',
      title: pendingAssignments[0]?.title ?? 'Assignment Deadline – Web Technologies',
      time: pendingAssignments[0]?.dueLabel ?? '11:59 PM',
      location: 'LMS Portal',
      actionSection: 'timetable' as StudentPortalSection,
    },
    {
      day: '19',
      month: 'NOV',
      title: 'Distributed Database Systems Case Study',
      time: '10:00 AM – 5:00 PM',
      location: 'Lecture Hall 102',
      actionSection: 'timetable' as StudentPortalSection,
    },
    {
      day: '24',
      month: 'MAR',
      title: 'CSC 301 Final Examination — Data Structures',
      time: '9:00 AM – 12:00 PM',
      location: 'Exam Room A-1',
      actionSection: 'examinations' as StudentPortalSection,
    },
  ];

  const resources = studentPortalService.getStaticResources();
  const examSummary = studentPortalService.getExamDashboardSummary();

  if (activeSecureExamSession) {
    return (
      <SecureExamPage
        initialSession={activeSecureExamSession}
        onExitPortal={() => {
          setActiveSecureExamSession(null);
          refresh();
        }}
        onStartServerSession={(examId) =>
          startServerSecureExamSession(examId, {
            name: profile.fullName,
            regNo: profile.registrationNumber,
          })
        }
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#F6F8FB] dark:bg-[#0B1322] text-[#102D50] dark:text-slate-100 font-sans flex flex-col transition-colors">
      {/* TOP PORTAL HEADER */}
      <header className="sticky top-0 z-40 h-16 px-4 sm:px-6 bg-white dark:bg-slate-900 border-b border-slate-200/90 dark:border-slate-800 flex items-center justify-between gap-4 transition-colors">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            aria-label="Toggle student menu"
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="lg:hidden p-2 rounded-lg text-[#102D50] dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            {sidebarOpen ? <X size={20} /> : <Menu size={20} />}
          </button>

          <button
            type="button"
            onClick={() => navigate('dashboard')}
            className="flex items-center gap-2.5 text-left"
          >
            <div className="w-9 h-9 rounded-lg bg-[#102D50] text-[#F5EBDD] border-b-2 border-[#B83232] flex items-center justify-center shrink-0 font-extrabold text-sm">
              H
            </div>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-bold text-[#102D50] dark:text-white tracking-tight truncate">
                HI-TECH COLLEGE
              </h1>
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 hidden sm:block">
                Student Portal
              </p>
            </div>
          </button>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          {/* MOBILE COMPANION LAUNCHER */}
          <button
            type="button"
            onClick={() => openMobileCompanion('today')}
            className={`hidden sm:inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              activePage === 'mobile-companion'
                ? 'bg-[#102D50] text-white border-[#102D50] dark:bg-[#1769AA] dark:border-[#1769AA]'
                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[#102D50] dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            <Smartphone size={14} />
            <span>Companion</span>
          </button>

          {/* MOBILE SEARCH TOGGLE (<768px) */}
          <button
            type="button"
            aria-label={mobileSearchOpen ? 'Close portal search' : 'Open portal search'}
            aria-expanded={mobileSearchOpen}
            onClick={() => {
              setMobileSearchOpen((prev) => !prev);
              setNotificationOpen(false);
              setProfileOpen(false);
            }}
            className="md:hidden min-h-[44px] min-w-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 flex items-center justify-center text-[#102D50] dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
          >
            {mobileSearchOpen ? <X size={18} /> : <Search size={18} />}
          </button>

          {/* LIVE PORTAL SEARCH (DESKTOP & TABLET) */}
          <div className="relative hidden md:block">
            <div className="w-64 lg:w-72 h-10 px-3 bg-[#F4F7FB] dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl flex items-center gap-2 text-slate-600 dark:text-slate-300 focus-within:border-[#1769AA] focus-within:ring-2 focus-within:ring-[#1769AA]/25">
              <Search size={15} className="shrink-0" aria-hidden="true" />
              <input
                value={searchValue}
                onChange={(e) => setSearchValue(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && searchMatches.length > 0) {
                    navigate(searchMatches[0].section);
                  }
                  if (e.key === 'Escape') setSearchValue('');
                }}
                placeholder="Search sections, units, receipts..."
                aria-label="Search student portal"
                className="w-full bg-transparent text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none"
              />
              {searchValue && (
                <button
                  type="button"
                  onClick={() => setSearchValue('')}
                  aria-label="Clear search query"
                  className="text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            {searchMatches.length > 0 && (
              <div className="absolute top-11 right-0 w-80 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-lg p-1.5 z-50">
                {searchMatches.map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => navigate(item.section)}
                    className="w-full text-left px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-[#eef4fd] dark:hover:bg-slate-800 hover:text-[#102D50] dark:hover:text-white rounded-xl flex items-center justify-between gap-2"
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">{item.label}</span>
                      <span className="block text-[10px] font-mono text-slate-600 dark:text-slate-300">
                        {item.category}
                      </span>
                    </span>
                    <ArrowRight size={13} className="text-slate-500 dark:text-slate-400 shrink-0" aria-hidden="true" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* CAMPUS PORTALS QUICK BUTTON */}
          <button
            type="button"
            onClick={() => ctx?.openSwitcher?.()}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-50 dark:bg-slate-800 hover:bg-blue-100 dark:hover:bg-slate-700 text-[#092c60] dark:text-blue-200 text-xs font-bold border border-blue-200 dark:border-slate-700 transition"
            title="Browse all 20 institutional portals"
          >
            <Sparkles size={14} className="text-amber-500" />
            <span>Campus Portals</span>
          </button>

          {/* LIGHT / DARK THEME SWITCHER */}
          <button
            type="button"
            aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            onClick={toggleTheme}
            className="w-10 h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 flex items-center justify-center text-[#102D50] dark:text-[#E8B44A] hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
          >
            {isDark ? <Sun size={18} /> : <Moon size={18} />}
          </button>

          {/* NOTIFICATIONS DROPDOWN */}
          <div className="relative">
            <button
              type="button"
              aria-label="Notifications"
              aria-expanded={notificationOpen}
              aria-haspopup="true"
              onClick={() => {
                setNotificationOpen(!notificationOpen);
                setProfileOpen(false);
              }}
              className="relative w-10 h-10 rounded-xl flex items-center justify-center text-[#102D50] dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Bell size={20} />
              {unreadNotifications.length > 0 && (
                <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {unreadNotifications.length}
                </span>
              )}
            </button>

            {notificationOpen && (
              <div className="absolute right-0 top-12 w-80 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-xl p-3 z-50 space-y-2">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
                  <div>
                    <strong className="text-xs text-slate-900 dark:text-white block">Notifications</strong>
                    <span className="text-[11px] text-slate-600 dark:text-slate-300">
                      {unreadNotifications.length} unread
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      engagementService.markAllRead();
                      refresh();
                    }}
                    className="text-[11px] font-semibold text-[#1769AA] dark:text-blue-400 hover:underline"
                  >
                    Mark all read
                  </button>
                </div>

                <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-60 scrollview-y pr-1">
                  {engState.notifications.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        engagementService.markNotificationRead(item.id);
                        refresh();
                        navigate(resolveNotificationSection(item.category, item.title));
                      }}
                      className="w-full text-left py-2.5 px-1.5 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg text-xs space-y-0.5"
                    >
                      <strong className={`block ${item.read ? 'text-slate-600 dark:text-slate-300' : 'text-slate-900 dark:text-white'}`}>
                        {item.title}
                      </strong>
                      <p className="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-2">{item.message}</p>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* STUDENT PROFILE MENU */}
          <div className="relative">
            <button
              type="button"
              aria-expanded={profileOpen}
              aria-haspopup="true"
              onClick={() => {
                setProfileOpen(!profileOpen);
                setNotificationOpen(false);
              }}
              className="flex items-center gap-2.5 p-1 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-left"
            >
              <img
                src={studentAvatarUrl}
                alt={profile.fullName}
                referrerPolicy="no-referrer"
                className="w-9 h-9 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
              />
              <div className="hidden sm:block">
                <strong className="text-xs font-bold text-slate-900 dark:text-white block leading-tight">
                  {profile.fullName}
                </strong>
                <span className="text-[10px] font-mono text-slate-600 dark:text-slate-300">
                  {profile.registrationNumber}
                </span>
              </div>
              <ChevronDown size={15} className="text-slate-600 dark:text-slate-300 hidden sm:block" aria-hidden="true" />
            </button>

            {profileOpen && (
              <div className="absolute right-0 top-12 w-56 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-xl p-1.5 z-50 text-xs">
                <button
                  type="button"
                  onClick={() => navigate('profile')}
                  className="w-full px-3 py-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2 text-slate-800 dark:text-slate-100 font-medium"
                >
                  <User size={15} /> My Profile
                </button>
                <button
                  type="button"
                  onClick={() => navigate('student-id')}
                  className="w-full px-3 py-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2 text-slate-800 dark:text-slate-100 font-medium"
                >
                  <UserRound size={15} /> Digital ID Card
                </button>
                <button
                  type="button"
                  onClick={() => navigate('appeals')}
                  className="w-full px-3 py-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2 text-slate-800 dark:text-slate-100 font-medium"
                >
                  <Scale size={15} /> Academic Appeals
                </button>
                <button
                  type="button"
                  onClick={() => navigate('settings')}
                  className="w-full px-3 py-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2 text-slate-800 dark:text-slate-100 font-medium"
                >
                  <Settings size={15} /> Account Settings
                </button>
                <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    setActiveModal('logout');
                  }}
                  className="w-full px-3 py-2 rounded-xl hover:bg-red-50 dark:hover:bg-red-950/50 flex items-center gap-2 text-red-700 dark:text-red-400 font-semibold"
                >
                  <LogOut size={15} /> Log Out
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* EXPANDABLE MOBILE GLOBAL SEARCH BAR */}
      {mobileSearchOpen && (
        <div className="md:hidden px-4 py-3 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 z-30 space-y-2">
          <div className="h-10 px-3 bg-[#F4F7FB] dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl flex items-center gap-2 text-slate-600 dark:text-slate-300 focus-within:border-[#1769AA] focus-within:ring-2 focus-within:ring-[#1769AA]/25">
            <Search size={15} className="shrink-0" aria-hidden="true" />
            <input
              value={searchValue}
              onChange={(e) => setSearchValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && searchMatches.length > 0) {
                  navigate(searchMatches[0].section);
                }
                if (e.key === 'Escape') {
                  setSearchValue('');
                  setMobileSearchOpen(false);
                }
              }}
              autoFocus
              placeholder="Search sections, units, receipts..."
              aria-label="Search student portal on mobile"
              className="w-full bg-transparent text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none"
            />
            {searchValue && (
              <button
                type="button"
                onClick={() => setSearchValue('')}
                aria-label="Clear mobile search"
                className="text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white"
              >
                <X size={14} />
              </button>
            )}
          </div>
          {searchMatches.length > 0 && (
            <div className="bg-[#F4F7FB] dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-1">
              {searchMatches.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => navigate(item.section)}
                  className="w-full text-left px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-white dark:hover:bg-slate-700 rounded-lg flex items-center justify-between gap-2"
                >
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">{item.label}</span>
                    <span className="block text-[10px] font-mono text-slate-600 dark:text-slate-300">
                      {item.category}
                    </span>
                  </span>
                  <ArrowRight size={13} className="text-slate-500 dark:text-slate-400 shrink-0" aria-hidden="true" />
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="flex flex-1 min-h-0">
        <StudentSidebar
          activePage={activePage}
          studentName={profile.fullName}
          registrationNumber={profile.registrationNumber}
          unreadNotificationsCount={unreadNotifications.length}
          pendingAssessmentsCount={examSummary.pendingAssessments}
          sidebarOpen={sidebarOpen}
          sidebarCollapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
          onCloseMobile={() => setSidebarOpen(false)}
          onNavigate={navigate}
          onLogoutClick={() => setActiveModal('logout')}
        />

        {/* MAIN VIEWPORT */}
        <main className="flex-1 min-w-0 p-4 sm:p-6 pb-20 lg:pb-6">
          <div className="max-w-[1440px] mx-auto space-y-5">
            {banner && (
              <div
                role={banner.type === 'err' ? 'alert' : 'status'}
                aria-live={banner.type === 'err' ? 'assertive' : 'polite'}
                className={`p-3.5 rounded-2xl border text-xs font-medium flex items-center justify-between gap-3 ${
                  banner.type === 'ok'
                    ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                    : 'bg-red-50 dark:bg-red-950/60 border-red-200 dark:border-red-800 text-red-900 dark:text-red-200'
                }`}
              >
                <span>{banner.text}</span>
                <button
                  type="button"
                  onClick={() => setBanner(null)}
                  className="text-xs font-bold opacity-80 hover:opacity-100"
                >
                  Dismiss
                </button>
              </div>
            )}

            {activePage !== 'dashboard' ? (
              <StudentSubPages
                activeSection={activePage}
                mobileInitialTab={mobileCompanionTab}
                onBackToDashboard={() => navigate('dashboard')}
                onNavigate={navigate}
                onNotify={notify}
                onRefresh={refresh}
                onSwitchPortal={onSwitchPortal}
                onLaunchSecureExam={(session) => {
                  setSidebarOpen(false);
                  setNotificationOpen(false);
                  setProfileOpen(false);
                  setActiveSecureExamSession(session);
                }}
              />
            ) : (
              <>
                {/* CAMPUS HERO BANNER */}
                <section className="relative min-h-[250px] rounded-2xl overflow-hidden text-white flex items-center bg-[#0a3671]">
                  <img
                    src={campusHeroUrl}
                    alt="HI-TECH College Nairobi Main Campus"
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-r from-[#052352]/95 via-[#052a5b]/85 to-[#052a5b]/25" />

                  <div className="relative z-10 p-6 sm:p-10 max-w-xl space-y-3">
                    <span className="text-[11px] font-extrabold tracking-widest text-[#fbc52e]">
                      {profile.registrationNumber} · {profile.programme}
                    </span>
                    <h2 className="text-3xl sm:text-4xl font-extrabold leading-tight tracking-tight">
                      Welcome back, {profile.fullName.split(' ')[0]}
                    </h2>
                    <p className="text-sm sm:text-base text-blue-100 font-medium">
                      {profile.campus} · {profile.academicYear} {profile.semester} —{' '}
                      {pendingAssignments.length} pending assignment(s) · Nominal Roll:{' '}
                      {state.semesterReported ? 'Reported' : 'Action Required'}
                    </p>
                    <div className="pt-1 flex flex-wrap gap-3">
                      <button
                        type="button"
                        onClick={() => navigate('programme')}
                        className="px-5 py-2.5 bg-[#ffc400] hover:bg-[#ffda54] text-[#092b5d] text-xs font-extrabold rounded-lg inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
                      >
                        Explore Your Programme <ArrowRight size={16} />
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate('finance')}
                        className="px-4 py-2.5 bg-white/15 hover:bg-white/25 text-white text-xs font-semibold rounded-lg border border-white/25 whitespace-nowrap shrink-0 transition-colors"
                      >
                        Balance: KES {fin.balance.toLocaleString()}
                      </button>
                    </div>
                  </div>

                  <div className="hidden sm:flex items-center gap-1.5 absolute right-6 bottom-4 z-10 text-xs font-bold text-blue-100">
                    <ShieldCheck size={15} /> Student Portal · {profile.status}
                  </div>
                </section>

                <StudentTaskSummary />

                {/* MOBILE-FIRST COMPANION TRACKER RINGS & QUICK HUB (<1024px) */}
                <section aria-label="Mobile companion summary" className="lg:hidden space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => openMobileCompanion('today')}
                      className="min-h-[82px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 flex items-center gap-3 text-left shadow-2xs"
                    >
                      <div className="relative w-12 h-12 shrink-0 flex items-center justify-center">
                        <svg viewBox="0 0 36 36" className="w-12 h-12 -rotate-90" aria-hidden="true">
                          <circle cx="18" cy="18" r="15.5" fill="none" strokeWidth="3.5" className="stroke-slate-200 dark:stroke-slate-800" />
                          <circle
                            cx="18"
                            cy="18"
                            r="15.5"
                            fill="none"
                            strokeWidth="3.5"
                            pathLength={100}
                            strokeDasharray="100"
                            strokeDashoffset={100 - Math.min(100, Math.round(profile.attendanceRate))}
                            strokeLinecap="round"
                            className="stroke-emerald-600 dark:stroke-emerald-400"
                          />
                        </svg>
                        <span className="absolute text-[11px] font-extrabold font-mono text-slate-900 dark:text-white">
                          {profile.attendanceRate}%
                        </span>
                      </div>
                      <div className="min-w-0">
                        <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block">Attendance</span>
                        <strong className="text-xs font-extrabold text-[#102D50] dark:text-white block truncate">
                          {profile.attendanceRate >= 75 ? 'Exam Cleared' : 'Action Needed'}
                        </strong>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => openMobileCompanion('alerts-pay')}
                      className="min-h-[82px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 flex items-center gap-3 text-left shadow-2xs"
                    >
                      <div className="relative w-12 h-12 shrink-0 flex items-center justify-center">
                        <svg viewBox="0 0 36 36" className="w-12 h-12 -rotate-90" aria-hidden="true">
                          <circle cx="18" cy="18" r="15.5" fill="none" strokeWidth="3.5" className="stroke-slate-200 dark:stroke-slate-800" />
                          <circle
                            cx="18"
                            cy="18"
                            r="15.5"
                            fill="none"
                            strokeWidth="3.5"
                            pathLength={100}
                            strokeDasharray="100"
                            strokeDashoffset={100 - Math.min(100, Math.round(fin.percentPaid))}
                            strokeLinecap="round"
                            className="stroke-[#1769AA] dark:stroke-blue-400"
                          />
                        </svg>
                        <span className="absolute text-[11px] font-extrabold font-mono text-slate-900 dark:text-white">
                          {fin.percentPaid}%
                        </span>
                      </div>
                      <div className="min-w-0">
                        <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block">Fees Paid</span>
                        <strong className="text-xs font-extrabold text-[#102D50] dark:text-white block truncate">
                          KES {fin.balance.toLocaleString()}
                        </strong>
                      </div>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setMobileSheetOpen(true)}
                    className="w-full min-h-[48px] px-4 py-2.5 bg-[#102D50] hover:bg-[#1769AA] text-white rounded-2xl text-xs font-bold flex items-center justify-between gap-3 shadow-sm"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Smartphone size={16} className="text-[#E8B44A]" />
                      <span>Open Mobile Companion Hub (Learning, Docs, CBT, M-Pesa)</span>
                    </span>
                    <ArrowRight size={15} />
                  </button>
                </section>

                {/* STATUS-AWARE STUDENT READINESS STRIP (ALL 8 LIFECYCLE STATES) */}
                {(() => {
                  const completion = studentPortalService.getProfileCompletion();
                  const effectiveStage: PortalOnboardingStage =
                    profile.status === 'SUSPENDED'
                      ? 'SUSPENDED'
                      : profile.status === 'GRADUATED'
                      ? 'GRADUATED'
                      : state.onboardingStage;

                  const stageMessages: Record<
                    PortalOnboardingStage,
                    { headline: string; ctaLabel?: string; ctaSection?: StudentPortalSection; tone: string }
                  > = {
                    INVITED: {
                      headline:
                        'Portal invitation activated. Complete your personal contacts, Next of Kin, and admission documents to unlock full semester registration.',
                      ctaLabel: 'Start Student Onboarding',
                      ctaSection: 'profile',
                      tone: 'border-blue-300 dark:border-blue-800',
                    },
                    PENDING: {
                      headline:
                        'Student onboarding is pending completion. Review your personal details and upload required KCSE and National ID copies.',
                      ctaLabel: 'Complete Profile & Docs',
                      ctaSection: 'profile',
                      tone: 'border-blue-300 dark:border-blue-800',
                    },
                    INCOMPLETE: {
                      headline: `Saved onboarding draft is ${completion.percent}% complete (${completion.completedCount}/${completion.totalCount} items). Missing: ${
                        completion.missingFields.slice(0, 3).join(', ') || 'Registrar submission'
                      }.`,
                      ctaLabel: 'Resume Saved Draft',
                      ctaSection: 'profile',
                      tone: 'border-amber-300 dark:border-amber-700',
                    },
                    SUBMITTED: {
                      headline:
                        'Your onboarding profile and verification documents have been submitted and are queued for Academic Registrar approval.',
                      ctaLabel: 'Track Verification Status',
                      ctaSection: 'profile',
                      tone: 'border-sky-300 dark:border-sky-800',
                    },
                    RETURNED: {
                      headline:
                        state.onboardingReviewerNote ||
                        'Registrar returned your onboarding submission for correction. Update the highlighted profile or document items and resubmit.',
                      ctaLabel: 'Fix & Resubmit Profile',
                      ctaSection: 'profile',
                      tone: 'border-red-300 dark:border-red-800',
                    },
                    VERIFIED: {
                      headline: !state.semesterReported
                        ? 'Nominal roll reporting is pending for this semester. Confirm attendance to keep exam card eligibility.'
                        : fin.balance > 0
                        ? `Profile verified. Remaining fee balance of KES ${fin.balance.toLocaleString()} must be cleared before final KNEC/CDACC examination sitting.`
                        : 'Academic identity, fee clearance, and semester unit registration are verified.',
                      tone: 'border-slate-200 dark:border-slate-800',
                    },
                    SUSPENDED: {
                      headline:
                        state.onboardingReviewerNote ||
                        'Portal academic services are currently restricted due to administrative or disciplinary hold. Contact the Dean of Students or Registrar.',
                      ctaLabel: 'Contact Student Support',
                      ctaSection: 'support',
                      tone: 'border-red-400 dark:border-red-700',
                    },
                    GRADUATED: {
                      headline:
                        'Programme requirements completed (Alumni standing). You retain read-only access to official transcripts, certificates, and fee receipts.',
                      ctaLabel: 'Download Transcripts & Clearance',
                      ctaSection: 'results',
                      tone: 'border-emerald-300 dark:border-emerald-800',
                    },
                  };

                  const info = stageMessages[effectiveStage];
                  const showStrip =
                    effectiveStage !== 'VERIFIED' ||
                    profile.status !== 'ACTIVE' ||
                    !state.semesterReported ||
                    fin.balance > 0;

                  if (!showStrip) return null;

                  return (
                    <section
                      aria-label="Student readiness status"
                      className={`bg-white dark:bg-slate-900 border ${info.tone} rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs`}
                    >
                      <div className="space-y-0.5">
                        <p className="font-mono font-bold text-[#1769AA] dark:text-blue-400">
                          PORTAL READINESS · ONBOARDING: {effectiveStage} · STANDING: {profile.status}
                        </p>
                        <p className="text-slate-700 dark:text-slate-200">{info.headline}</p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {info.ctaLabel && info.ctaSection && (
                          <button
                            type="button"
                            onClick={() => navigate(info.ctaSection!)}
                            className="px-3.5 py-2 bg-[#102D50] hover:bg-[#1769AA] text-white font-semibold rounded-xl whitespace-nowrap"
                          >
                            {info.ctaLabel}
                          </button>
                        )}
                        {effectiveStage === 'VERIFIED' && !state.semesterReported && (
                          <button
                            type="button"
                            onClick={() => navigate('course-registration')}
                            className="px-3.5 py-2 bg-[#102D50] hover:bg-[#1769AA] text-white font-semibold rounded-xl whitespace-nowrap"
                          >
                            Report &amp; Register Units
                          </button>
                        )}
                        {effectiveStage !== 'SUSPENDED' &&
                          effectiveStage !== 'GRADUATED' &&
                          fin.balance > 0 && (
                            <button
                              type="button"
                              onClick={() => navigate('finance')}
                              className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-xl whitespace-nowrap"
                            >
                              Settle via M-Pesa
                            </button>
                          )}
                      </div>
                    </section>
                  );
                })()}

                {/* 6 QUICK ACTION ITEMS (SINGLE-ELEVATION ARCHITECTURAL RAIL) */}
                <section aria-label="Quick student actions">
                  <ScrollView
                    direction="horizontal"
                    snap
                    showArrows
                    hideScrollbar
                    fadeColor={isDark ? 'from-[#0B1322]' : 'from-[#F6F8FB]'}
                    ariaLabel="Quick actions horizontal scrollview"
                  >
                    <div className="flex xl:grid xl:grid-cols-6 gap-3 pb-1">
                      {QUICK_ACTIONS.map((action) => {
                        const Icon = action.icon;
                        return (
                          <button
                            key={action.page}
                            type="button"
                            onClick={() => navigate(action.page)}
                            className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 hover:border-[#1769AA] dark:hover:border-blue-500 scrollview-snap-item min-w-[205px] xl:min-w-0 rounded-xl p-3.5 min-h-[70px] flex items-center gap-3 text-left transition-colors group"
                          >
                            <span className="w-9 h-9 rounded-lg bg-[#eef4fd] dark:bg-slate-800 text-[#1769AA] dark:text-blue-400 flex items-center justify-center shrink-0 group-hover:bg-[#1769AA] group-hover:text-white transition-colors">
                              <Icon size={18} />
                            </span>
                            <span className="min-w-0 flex-1">
                              <strong className="block text-xs font-semibold text-[#102D50] dark:text-white leading-tight truncate">
                                {action.title}
                              </strong>
                              <span className="block text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                                {action.description}
                              </span>
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </ScrollView>
                </section>

                {/* MAIN 2-COLUMN DASHBOARD GRID */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
                  {/* LEFT 2 COLUMNS */}
                  <div className="lg:col-span-2 space-y-6">
                    {/* ACADEMIC OVERVIEW (UNIFIED FLAT ARCHITECTURAL SURFACE) */}
                    <section className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-xl overflow-hidden">
                      <div className="px-5 py-4 border-b border-slate-200/75 dark:border-slate-800 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-[#102D50] dark:text-white">
                          <BarChart3 size={18} className="text-[#1769AA] dark:text-blue-400" />
                          <h3 className="text-sm font-semibold">Your Academic Overview</h3>
                        </div>
                        <button
                          type="button"
                          onClick={() => navigate('exams-progress')}
                          className="text-xs font-semibold text-[#1769AA] dark:text-blue-400 hover:underline inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                        >
                          View Details <ArrowRight size={13} />
                        </button>
                      </div>

                      <div className="px-5 py-3.5 border-b border-slate-200/70 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
                        <div>
                          <span className="text-slate-500 dark:text-slate-400 block text-[11px]">
                            Current Programme
                          </span>
                          <strong className="text-sm font-semibold text-[#102D50] dark:text-white">
                            {profile.programme}
                          </strong>
                        </div>
                        <div className="flex items-center gap-5 font-mono tabular-nums text-xs text-slate-600 dark:text-slate-300">
                          <div>
                            <span className="text-[11px] text-slate-500 dark:text-slate-400 block font-sans">
                              Academic Year
                            </span>
                            <strong className="text-[#102D50] dark:text-white">
                              {profile.academicYear}
                            </strong>
                          </div>
                          <div>
                            <span className="text-[11px] text-slate-500 dark:text-slate-400 block font-sans">
                              Current Term
                            </span>
                            <strong className="text-[#102D50] dark:text-white font-sans">
                              {profile.semester}
                            </strong>
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-3 divide-x divide-slate-200/80 dark:divide-slate-800">
                        <div className="p-4 sm:p-5">
                          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
                            Registered Units
                          </span>
                          <strong className="text-2xl font-bold text-[#102D50] dark:text-white font-mono tabular-nums mt-1 block">
                            {state.units.length}
                          </strong>
                        </div>
                        <div className="p-4 sm:p-5">
                          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
                            Attendance Rate
                          </span>
                          <strong className="text-2xl font-bold text-emerald-700 dark:text-emerald-400 font-mono tabular-nums mt-1 block">
                            {profile.attendanceRate}%
                          </strong>
                        </div>
                        <div className="p-4 sm:p-5">
                          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
                            Cumulative GPA
                          </span>
                          <strong className="text-2xl font-bold text-[#1769AA] dark:text-blue-400 font-mono tabular-nums mt-1 block">
                            {profile.gpa.toFixed(2)}
                          </strong>
                        </div>
                      </div>
                    </section>

                    {/* INTERACTIVE ATTENDANCE & ACADEMIC PERFORMANCE CHARTS */}
                    <StudentAnalyticsRow
                      units={state.units}
                      gpa={profile.gpa}
                      attendanceRate={profile.attendanceRate}
                      onNavigateResults={() => navigate('results')}
                      onNavigateAttendance={() => navigate('attendance')}
                    />

                    {/* TODAY'S TIMETABLE & RECENT EXAM RESULTS */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2 text-[#102D50] dark:text-white">
                            <Clock size={18} className="text-[#1769AA] dark:text-blue-400" />
                            <h3 className="text-sm font-extrabold">Weekly Classes Snapshot</h3>
                          </div>
                          <button
                            type="button"
                            onClick={() => navigate('timetable')}
                            className="text-xs font-bold text-[#1769AA] dark:text-blue-400 hover:underline"
                          >
                            Timetable
                          </button>
                        </div>
                        <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                          {state.units.slice(0, 4).map((u) => (
                            <div key={u.code} className="py-2.5 flex items-center justify-between gap-2">
                              <div className="min-w-0">
                                <p className="font-mono font-bold text-[#1769AA] dark:text-blue-400">
                                  {u.day} · {u.time}
                                </p>
                                <strong className="text-slate-900 dark:text-slate-100 block truncate">
                                  {u.code} — {u.title}
                                </strong>
                              </div>
                              <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300 shrink-0">
                                {u.room}
                              </span>
                            </div>
                          ))}
                        </div>
                      </section>

                      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2 text-[#102D50] dark:text-white">
                            <FileCheck2 size={18} className="text-[#1769AA] dark:text-blue-400" />
                            <h3 className="text-sm font-extrabold">Recent Exam Results</h3>
                          </div>
                          <button
                            type="button"
                            onClick={() => navigate('results')}
                            className="text-xs font-bold text-[#1769AA] dark:text-blue-400 hover:underline"
                          >
                            Full Transcript
                          </button>
                        </div>
                        <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                          {state.units.slice(0, 4).map((u) => (
                            <div key={u.code} className="py-2.5 flex items-center justify-between gap-2">
                              <div className="min-w-0">
                                <strong className="text-slate-900 dark:text-slate-100 block truncate">
                                  {u.title}
                                </strong>
                                <span className="font-mono text-[11px] text-slate-600 dark:text-slate-300">
                                  {u.code} · {u.credits} Credits
                                </span>
                              </div>
                              <div className="text-right font-mono tabular-nums shrink-0">
                                <strong className="text-[#102D50] dark:text-white block">
                                  {u.score ?? '-'}%
                                </strong>
                                <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                                  Grade {u.grade ?? 'IP'}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </section>
                    </div>

                    {/* UPCOMING EVENTS & PENDING ASSIGNMENTS */}
                    <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-[#102D50] dark:text-white">
                          <CalendarDays size={20} className="text-[#1769AA] dark:text-blue-400" />
                          <h3 className="text-sm font-extrabold">Upcoming Deadlines &amp; Examinations</h3>
                        </div>
                        <button
                          type="button"
                          onClick={() => navigate('calendar')}
                          className="text-xs font-bold text-[#1769AA] dark:text-blue-400 hover:underline inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                        >
                          View Calendar <ArrowRight size={14} />
                        </button>
                      </div>

                      <div className="divide-y divide-slate-100 dark:divide-slate-800">
                        {upcomingEvents.map((ev) => (
                          <button
                            key={ev.title}
                            type="button"
                            onClick={() => navigate(ev.actionSection)}
                            className="w-full min-h-[56px] py-3 flex items-center justify-between gap-3 text-left hover:bg-slate-50/70 dark:hover:bg-slate-800/60 rounded-xl px-1.5 transition-colors"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="w-12 h-11 rounded-xl bg-[#e6f0ff] dark:bg-blue-950/70 text-[#102D50] dark:text-blue-300 flex flex-col items-center justify-center shrink-0">
                                <span className="text-[9px] font-extrabold">{ev.month}</span>
                                <strong className="text-base font-extrabold leading-none font-mono tabular-nums">
                                  {ev.day}
                                </strong>
                              </div>
                              <div className="min-w-0">
                                <strong className="text-xs font-bold text-slate-900 dark:text-slate-100 block truncate">
                                  {ev.title}
                                </strong>
                                <span className="text-[11px] text-slate-600 dark:text-slate-300 inline-flex items-center gap-3 mt-0.5">
                                  <span className="inline-flex items-center gap-1">
                                    <Clock size={12} /> {ev.time}
                                  </span>
                                  <span className="hidden sm:inline-flex items-center gap-1">
                                    <MapPin size={12} /> {ev.location}
                                  </span>
                                </span>
                              </div>
                            </div>
                            <ArrowRight size={14} className="text-slate-600 dark:text-slate-300 shrink-0" />
                          </button>
                        ))}
                      </div>
                    </section>

                    {/* STUDENT SERVICES SHORTCUTS (FLAT HAIRLINE GRID) */}
                    <section className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-xl overflow-hidden">
                      <div className="px-5 py-4 border-b border-slate-200/75 dark:border-slate-800 flex items-center justify-between gap-2 text-[#102D50] dark:text-white">
                        <div className="flex items-center gap-2">
                          <Wallet size={18} className="text-[#1769AA] dark:text-blue-400" />
                          <h3 className="text-sm font-semibold">Student Services</h3>
                        </div>
                        <button
                          type="button"
                          onClick={() => navigate('role-capabilities')}
                          className="text-xs font-semibold text-[#1769AA] dark:text-blue-400 hover:underline inline-flex items-center gap-1"
                        >
                          <ShieldCheck size={14} /> My Duties &amp; Access
                        </button>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 divide-x divide-y divide-slate-200/70 dark:divide-slate-800">
                        <button
                          type="button"
                          onClick={() => navigate('documents')}
                          className="p-4 hover:bg-slate-50 dark:hover:bg-slate-800/60 text-[#102D50] dark:text-slate-200 flex flex-col items-center justify-center gap-2 text-xs font-semibold transition-colors"
                        >
                          <FileText size={18} className="text-[#1769AA] dark:text-blue-400" /> My Documents
                        </button>
                        <button
                          type="button"
                          onClick={() => navigate('receipts')}
                          className="p-4 hover:bg-slate-50 dark:hover:bg-slate-800/60 text-[#102D50] dark:text-slate-200 flex flex-col items-center justify-center gap-2 text-xs font-semibold transition-colors"
                        >
                          <Download size={18} className="text-[#1769AA] dark:text-blue-400" /> Fee Receipts
                        </button>
                        <button
                          type="button"
                          onClick={() => navigate('student-id')}
                          className="p-4 hover:bg-slate-50 dark:hover:bg-slate-800/60 text-[#102D50] dark:text-slate-200 flex flex-col items-center justify-center gap-2 text-xs font-semibold transition-colors"
                        >
                          <UserRound size={18} className="text-[#1769AA] dark:text-blue-400" /> Student ID Card
                        </button>
                        <button
                          type="button"
                          onClick={() => navigate('attendance')}
                          className="p-4 hover:bg-slate-50 dark:hover:bg-slate-800/60 text-[#102D50] dark:text-slate-200 flex flex-col items-center justify-center gap-2 text-xs font-semibold transition-colors"
                        >
                          <UserCheck size={18} className="text-[#1769AA] dark:text-blue-400" /> QR Attendance
                        </button>
                        <button
                          type="button"
                          onClick={() => navigate('elearning')}
                          className="p-4 hover:bg-slate-50 dark:hover:bg-slate-800/60 text-[#102D50] dark:text-slate-200 flex flex-col items-center justify-center gap-2 text-xs font-semibold transition-colors"
                        >
                          <Laptop size={18} className="text-[#1769AA] dark:text-blue-400" /> E-Learning Notes
                        </button>
                        <button
                          type="button"
                          onClick={() => navigate('exams-appeals')}
                          className="p-4 hover:bg-slate-50 dark:hover:bg-slate-800/60 text-[#102D50] dark:text-slate-200 flex flex-col items-center justify-center gap-2 text-xs font-semibold transition-colors"
                        >
                          <Scale size={18} className="text-[#1769AA] dark:text-blue-400" /> Academic Appeals
                        </button>
                        <button
                          type="button"
                          onClick={() => navigate('exams-clearance')}
                          className="p-4 hover:bg-slate-50 dark:hover:bg-slate-800/60 text-[#102D50] dark:text-slate-200 flex flex-col items-center justify-center gap-2 text-xs font-semibold transition-colors"
                        >
                          <FileCheck2 size={18} className="text-[#1769AA] dark:text-blue-400" /> Clearance Form
                        </button>
                        <button
                          type="button"
                          onClick={() => navigate('campus-life')}
                          className="p-4 hover:bg-slate-50 dark:hover:bg-slate-800/60 text-[#102D50] dark:text-slate-200 flex flex-col items-center justify-center gap-2 text-xs font-semibold transition-colors"
                        >
                          <Users size={18} className="text-[#1769AA] dark:text-blue-400" /> Clubs &amp; Voting
                        </button>
                      </div>
                    </section>
                  </div>

                  {/* RIGHT COLUMN */}
                  <div className="space-y-5">
                    {/* LIVE NOTIFICATIONS */}
                    <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 text-[#102D50] dark:text-white">
                          <Bell size={19} className="text-[#1769AA] dark:text-blue-400" />
                          <h3 className="text-sm font-extrabold">Notifications</h3>
                        </div>
                        <button
                          type="button"
                          onClick={() => navigate('notifications')}
                          className="text-xs font-bold text-[#1769AA] dark:text-blue-400 hover:underline inline-flex items-center gap-1"
                        >
                          View All <ArrowRight size={14} />
                        </button>
                      </div>

                      <ScrollView
                        direction="vertical"
                        maxHeight="max-h-72"
                        showEdgeFades
                        ariaLabel="Student notifications scrollview"
                      >
                        <div className="divide-y divide-slate-100 dark:divide-slate-800 pr-1.5">
                          {engState.notifications.map((item) => (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => {
                                engagementService.markNotificationRead(item.id);
                                refresh();
                                navigate(resolveNotificationSection(item.category, item.title));
                              }}
                              className={`w-full py-2.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg px-2 transition-colors ${
                                item.read ? 'bg-slate-50/60 dark:bg-slate-800/35' : ''
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-slate-600 dark:text-slate-300">
                                <span className="font-semibold">{item.category}</span>
                                <span>{new Date(item.createdAt).toLocaleDateString()}</span>
                              </div>
                              <strong className={`text-xs font-bold block mt-0.5 ${item.read ? 'text-slate-700 dark:text-slate-200' : 'text-slate-900 dark:text-white'}`}>
                                {item.title}
                              </strong>
                              <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5 line-clamp-2">
                                {item.message}
                              </p>
                            </button>
                          ))}
                        </div>
                      </ScrollView>

                      <button
                        type="button"
                        onClick={() => {
                          engagementService.markAllRead();
                          refresh();
                        }}
                        className="w-full py-1.5 text-xs font-bold text-[#1769AA] dark:text-blue-400 hover:underline"
                      >
                        Mark all notifications as read
                      </button>
                    </section>

                    {/* LIVE FEE SUMMARY */}
                    <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3.5">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 text-[#102D50] dark:text-white">
                          <CreditCard size={19} className="text-[#1769AA] dark:text-blue-400" />
                          <h3 className="text-sm font-extrabold">Fee Summary</h3>
                        </div>
                        <button
                          type="button"
                          onClick={() => navigate('finance')}
                          className="text-xs font-bold text-[#1769AA] dark:text-blue-400 hover:underline"
                        >
                          Details
                        </button>
                      </div>

                      <div className="pt-1 pb-2 border-y border-slate-200/75 dark:border-slate-800 space-y-1">
                        <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
                          Outstanding Balance
                        </span>
                        <strong className="text-2xl font-bold text-[#102D50] dark:text-white font-mono tabular-nums block">
                          KES {fin.balance.toLocaleString()}.00
                        </strong>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 block font-mono tabular-nums">
                          {state.transactions.length} Verified Receipt(s) · Billed KES {fin.totalBilled.toLocaleString()}
                        </span>
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex justify-between text-xs">
                          <span className="text-slate-600 dark:text-slate-400">Fee clearance progress</span>
                          <strong className="text-emerald-700 dark:text-emerald-400 font-mono tabular-nums">
                            {fin.percentPaid}%
                          </strong>
                        </div>
                        <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                          <div
                            className={`h-full rounded-full bg-emerald-600 transition-all duration-300 ${progressWidthClass}`}
                          />
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => navigate('finance')}
                        className="w-full py-2.5 px-4 bg-[#1769AA] hover:bg-[#12568E] text-white text-xs font-semibold rounded-lg flex items-center justify-between transition-colors"
                      >
                        <span className="inline-flex items-center gap-2">
                          <CreditCard size={15} /> Make a Payment (M-Pesa)
                        </span>
                        <ArrowRight size={14} />
                      </button>
                    </section>

                    {/* RECENT ACTIVITIES AUDIT FEED */}
                    <section className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-xl p-5 space-y-3">
                      <div className="flex items-center justify-between pb-2 border-b border-slate-200/75 dark:border-slate-800">
                        <div className="flex items-center gap-2 text-[#102D50] dark:text-white">
                          <Activity size={17} className="text-[#1769AA] dark:text-blue-400" />
                          <h3 className="text-sm font-semibold">Recent Activity</h3>
                        </div>
                        <button
                          type="button"
                          onClick={() => navigate('settings')}
                          className="text-xs font-semibold text-[#1769AA] dark:text-blue-400 hover:underline"
                        >
                          Audit Log
                        </button>
                      </div>
                      <div className="divide-y divide-slate-200/70 dark:divide-slate-800 text-xs">
                        {state.auditLog.slice(0, 4).map((ev) => (
                          <div key={ev.id} className="py-2.5 first:pt-0 last:pb-0 space-y-0.5">
                            <div className="flex items-center justify-between font-mono text-[10px] text-slate-500 dark:text-slate-400">
                              <span className="font-semibold text-[#1769AA] dark:text-blue-400">{ev.module}</span>
                              <span className="tabular-nums">{new Date(ev.timestampIso).toLocaleTimeString()}</span>
                            </div>
                            <p className="font-medium text-slate-800 dark:text-slate-100 line-clamp-1">
                              {ev.detail}
                            </p>
                          </div>
                        ))}
                      </div>
                    </section>

                    {/* INNOVATION HUB PROMO BANNER */}
                    <section className="relative min-h-[168px] rounded-2xl overflow-hidden text-white p-5 flex items-center bg-[#073b83]">
                      <img
                        src={libraryPromoUrl}
                        alt="HI-TECH College Innovation Hub"
                        referrerPolicy="no-referrer"
                        className="absolute inset-0 w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-gradient-to-r from-[#042868]/95 via-[#053e85]/85 to-[#042d64]/35" />
                      <div className="relative z-10 space-y-2">
                        <span className="text-[10px] font-extrabold tracking-widest text-[#E8B44A]">
                          LEARN • INNOVATE • EXCEL
                        </span>
                        <h3 className="text-lg font-extrabold leading-snug">
                          Build Your Future with <span className="text-[#E8B44A]">HI-TECH College</span>
                        </h3>
                        <p className="text-[11px] text-blue-100">
                          Explore labs, exam cards &amp; campus facilities ({resources.exams.length} scheduled exams).
                        </p>
                        <button
                          type="button"
                          onClick={() => navigate('college-information')}
                          className="px-3.5 py-1.5 bg-[#E8B44A] hover:bg-[#f2c361] text-[#102D50] text-xs font-extrabold rounded-xl inline-flex items-center gap-1.5"
                        >
                          Learn More <ArrowRight size={14} />
                        </button>
                      </div>
                    </section>

                    {/* SUPPORT CARD */}
                    <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex items-start gap-3">
                      <div className="w-10 h-10 rounded-xl bg-[#e8f2ff] dark:bg-blue-950/60 text-[#1769AA] dark:text-blue-400 flex items-center justify-center shrink-0">
                        <Headphones size={20} />
                      </div>
                      <div className="space-y-1">
                        <strong className="text-xs font-bold text-slate-900 dark:text-white block">
                          Student Support Centre
                        </strong>
                        <p className="text-[11px] text-slate-600 dark:text-slate-300">
                          Need help with exams, hostels, or fees?
                        </p>
                        <button
                          type="button"
                          onClick={() => navigate('support')}
                          className="text-xs font-bold text-[#1769AA] dark:text-blue-400 hover:underline inline-flex items-center gap-1"
                        >
                          Get Help <ArrowRight size={13} />
                        </button>
                      </div>
                    </section>
                  </div>
                </div>
              </>
            )}

            {/* CLEAN PORTAL FOOTER */}
            <footer className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-600 dark:text-slate-300">
              <div>
                <strong className="text-[#102D50] dark:text-white block">HI-TECH COLLEGE</strong>
                <span className="text-[11px]">Learn • Innovate • Excel</span>
              </div>
              <p className="text-[11px]">
                © {new Date().getFullYear()} HI-TECH College. All rights reserved.
              </p>
              <div className="flex items-center gap-4 text-[11px]">
                <button
                  type="button"
                  onClick={() => setActiveModal('privacy')}
                  className="hover:text-slate-800 dark:hover:text-slate-200 hover:underline"
                >
                  Privacy
                </button>
                <button
                  type="button"
                  onClick={() => setActiveModal('terms')}
                  className="hover:text-slate-800 dark:hover:text-slate-200 hover:underline"
                >
                  Terms
                </button>
                <button
                  type="button"
                  onClick={() => navigate('support')}
                  className="hover:text-slate-800 dark:hover:text-slate-200 hover:underline"
                >
                  Help Centre
                </button>
              </div>
            </footer>
          </div>
        </main>
      </div>

      {/* MOBILE BOTTOM NAVIGATION BAR (THUMB-ZONE ERGONOMIC) */}
      <nav
        aria-label="Mobile student navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 h-16 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 px-1.5 grid grid-cols-5 items-center no-print"
      >
        <button
          type="button"
          aria-current={activePage === 'dashboard' ? 'page' : undefined}
          onClick={() => navigate('dashboard')}
          className={`min-h-[44px] min-w-[44px] flex flex-col items-center justify-center gap-0.5 rounded-xl text-[10px] font-bold transition-colors ${
            activePage === 'dashboard'
              ? 'text-[#1769AA] dark:text-blue-400 bg-blue-50/80 dark:bg-blue-950/40'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <Home size={19} />
          <span>Home</span>
        </button>
        <button
          type="button"
          aria-current={activePage === 'mobile-companion' ? 'page' : undefined}
          onClick={() => openMobileCompanion('today')}
          className={`min-h-[44px] min-w-[44px] flex flex-col items-center justify-center gap-0.5 rounded-xl text-[10px] font-bold transition-colors ${
            activePage === 'mobile-companion'
              ? 'text-[#1769AA] dark:text-blue-400 bg-blue-50/80 dark:bg-blue-950/40'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <Smartphone size={19} />
          <span>Companion</span>
        </button>
        <button
          type="button"
          aria-current={activePage === 'finance' ? 'page' : undefined}
          onClick={() => navigate('finance')}
          className={`min-h-[44px] min-w-[44px] flex flex-col items-center justify-center gap-0.5 rounded-xl text-[10px] font-bold transition-colors ${
            activePage === 'finance'
              ? 'text-[#1769AA] dark:text-blue-400 bg-blue-50/80 dark:bg-blue-950/40'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <CreditCard size={19} />
          <span>M-Pesa</span>
        </button>
        <button
          type="button"
          aria-current={activePage === 'notifications' ? 'page' : undefined}
          onClick={() => navigate('notifications')}
          className={`relative min-h-[44px] min-w-[44px] flex flex-col items-center justify-center gap-0.5 rounded-xl text-[10px] font-bold transition-colors ${
            activePage === 'notifications'
              ? 'text-[#1769AA] dark:text-blue-400 bg-blue-50/80 dark:bg-blue-950/40'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <Bell size={19} />
          {unreadNotifications.length > 0 && (
            <span className="absolute top-1.5 right-3 w-4 h-4 rounded-full bg-red-600 text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
              {unreadNotifications.length}
            </span>
          )}
          <span>Alerts</span>
        </button>
        <button
          type="button"
          aria-expanded={mobileSheetOpen}
          onClick={() => setMobileSheetOpen(true)}
          className={`min-h-[44px] min-w-[44px] flex flex-col items-center justify-center gap-0.5 rounded-xl text-[10px] font-bold transition-colors ${
            mobileSheetOpen
              ? 'text-[#1769AA] dark:text-blue-400 bg-blue-50/80 dark:bg-blue-950/40'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <Menu size={19} />
          <span>Hub</span>
        </button>
      </nav>

      {/* PHASE 5 MOBILE QUICK ACTION BOTTOM SHEET */}
      {mobileSheetOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile student companion quick hub"
        >
          <div className="w-full bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 rounded-t-3xl p-4 pb-6 space-y-4 shadow-2xl max-h-[82vh] overflow-y-auto">
            <div className="w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto" />
            <div className="flex items-center justify-between gap-2">
              <div>
                <strong className="text-sm font-extrabold text-[#102D50] dark:text-white block">
                  Student Mobile Quick Hub
                </strong>
                <span className="text-xs text-slate-600 dark:text-slate-300">
                  Direct thumb access to all Phase 5 student workflows
                </span>
              </div>
              <button
                type="button"
                aria-label="Close mobile hub"
                onClick={() => setMobileSheetOpen(false)}
                className="min-h-[44px] min-w-[44px] rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200"
              >
                <X size={18} />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              {[
                { label: 'Today & QR Check-In', icon: CalendarDays, action: () => openMobileCompanion('today') },
                { label: 'Learning & Library', icon: BookOpen, action: () => openMobileCompanion('learning') },
                { label: 'Assignments Upload', icon: UploadCloud, action: () => openMobileCompanion('assignments') },
                { label: 'Document Centre', icon: FileText, action: () => openMobileCompanion('documents') },
                { label: 'Assessments & CBT', icon: FileCheck2, action: () => openMobileCompanion('assessments') },
                { label: 'Student Support', icon: Headphones, action: () => openMobileCompanion('support') },
                { label: 'Alerts & M-Pesa Pay', icon: CreditCard, action: () => openMobileCompanion('alerts-pay') },
                { label: 'Campus Events & QR', icon: CalendarCheck, action: () => openMobileCompanion('events') },
                { label: 'Digital Student ID', icon: UserRound, action: () => navigate('student-id') },
              ].map((tile) => {
                const Icon = tile.icon;
                return (
                  <button
                    key={tile.label}
                    type="button"
                    onClick={tile.action}
                    className="min-h-[54px] p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-left flex items-center gap-2.5 font-bold text-[#102D50] dark:text-slate-100 hover:bg-blue-50 dark:hover:bg-slate-700"
                  >
                    <Icon size={18} className="text-[#1769AA] dark:text-blue-400 shrink-0" />
                    <span className="truncate">{tile.label}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => {
                setMobileSheetOpen(false);
                setSidebarOpen(true);
              }}
              className="w-full min-h-[48px] bg-[#102D50] hover:bg-[#1769AA] text-white font-bold text-xs rounded-2xl flex items-center justify-center gap-2"
            >
              <Menu size={16} /> Open Full Portal Directory
            </button>
          </div>
        </div>
      )}

      {/* FLOATING GROUNDED STUDENT ASSISTANT */}
      <StudentAssistantWidget onNavigate={navigate} />

      {/* LOGOUT CONFIRMATION DIALOG */}
      <PortalConfirmDialog
        isOpen={activeModal === 'logout'}
        title="Sign Out of Student Portal"
        message={`Are you sure you want to sign out of ${profile.fullName}'s student portal (${profile.registrationNumber})?`}
        confirmLabel="Confirm Log Out"
        cancelLabel="Stay Signed In"
        onConfirm={handleLogoutConfirm}
        onCancel={() => setActiveModal(null)}
      />

      {/* PRIVACY / TERMS MODAL */}
      {(activeModal === 'privacy' || activeModal === 'terms') && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="student-legal-modal-title"
        >
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3
                id="student-legal-modal-title"
                className="text-base font-bold text-[#102D50] dark:text-white"
              >
                {activeModal === 'privacy'
                  ? 'Student Data Privacy Policy'
                  : 'Portal Academic & Integrity Terms'}
              </h3>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                aria-label="Close modal"
                className="p-1 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X size={18} />
              </button>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {activeModal === 'privacy'
                ? 'HI-TECH College processes student academic, fee, and biometric/QR attendance records in strict compliance with the Kenya Data Protection Act (2019). Guardian portal sharing requires explicit student consent and may be revoked at any time in Settings.'
                : 'Students have read-only access to Registrar-approved examination marks and verified M-Pesa fee receipts. Final examination hall entry requires at least 75% unit attendance and 100% semester fee clearance.'}
            </p>
            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#102D50] hover:bg-[#1769AA] rounded-xl"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

```

## `tests/taskCentreAndReferralWorkflow.test.ts`

```typescript
import assert from 'node:assert/strict';
import test from 'node:test';
import { isTaskStatus } from '../server/modules/tasks/taskCentre.service.ts';
import { isReferralTransitionAllowed } from '../server/modules/interventions/academicInterventions.service.ts';

test('task centre accepts only supported task states', () => {
  for (const status of ['PENDING', 'IN_PROGRESS', 'COMPLETED', 'URGENT', 'SUBMITTED', 'UNDER_REVIEW', 'REJECTED', 'CANCELLED']) {
    assert.equal(isTaskStatus(status), true, `${status} should be accepted`);
  }
  for (const status of ['OPEN', 'APPROVED', 'DELETED', '', null, 42]) {
    assert.equal(isTaskStatus(status), false, `${String(status)} should be rejected`);
  }
});

test('referral workflow requires review before assignment unless HOD performs combined review-and-assign', () => {
  assert.equal(isReferralTransitionAllowed('SUBMITTED', 'UNDER_HOD_REVIEW'), true);
  assert.equal(isReferralTransitionAllowed('SUBMITTED', 'ASSIGNED'), true);
  assert.equal(isReferralTransitionAllowed('SUBMITTED', 'COMPLETED'), false);
  assert.equal(isReferralTransitionAllowed('ASSIGNED', 'IN_PROGRESS'), true);
  assert.equal(isReferralTransitionAllowed('COMPLETED', 'CLOSED'), true);
  assert.equal(isReferralTransitionAllowed('CLOSED', 'IN_PROGRESS'), false);
  assert.equal(isReferralTransitionAllowed('REJECTED', 'ASSIGNED'), false);
});

import {
  calculateNextRecurringDueAt,
  canManageTask,
  canTransitionTask,
  canViewTask,
  validateTaskCreateInput,
  TaskCentreError,
  type TaskActor,
} from '../server/modules/tasks/taskCentre.service.ts';
import type { ServerStaffTask } from '../server/data/store.ts';

const makeActor = (overrides: Partial<TaskActor> = {}): TaskActor => ({
  id: 'staff-lecturer-1',
  fullName: 'Lecturer One',
  role: 'LECTURER',
  permissions: ['staff.tasks.view', 'staff.tasks.update'],
  departmentId: 'dept-ict',
  campusId: 'campus-kitengela',
  ...overrides,
});

const makeTask = (overrides: Partial<ServerStaffTask> = {}): ServerStaffTask => ({
  id: 'task-1',
  staffId: 'student-uid-1',
  role: 'STUDENT',
  title: 'Complete remedial worksheet',
  description: 'Complete the spreadsheet practice worksheet.',
  status: 'PENDING',
  createdAt: '2026-11-01T08:00:00.000Z',
  updatedAt: '2026-11-01T08:00:00.000Z',
  createdById: 'staff-lecturer-1',
  createdByName: 'Lecturer One',
  assignedToId: 'student-uid-1',
  assignedToRole: 'STUDENT',
  assignedToRegistrationNumber: 'HCA/STU/2026/001',
  departmentId: 'dept-ict',
  campusId: 'campus-kitengela',
  priority: 'NORMAL',
  visibility: 'ASSIGNEE',
  ...overrides,
});

test('student can see only their own explicitly assigned task', () => {
  const student = makeActor({
    id: 'student-uid-1',
    role: 'STUDENT',
    permissions: [],
    registrationNumber: 'HCA/STU/2026/001',
  });
  assert.equal(canViewTask(makeTask(), student), true);
  assert.equal(canViewTask(makeTask({ staffId: 'student-uid-2', assignedToId: 'student-uid-2', assignedToRegistrationNumber: 'HCA/STU/2026/002' }), student), false);
});

test('department manager can view scoped non-private tasks but not private tasks', () => {
  const hod = makeActor({ id: 'hod-1', role: 'HOD' });
  assert.equal(canViewTask(makeTask(), hod), true);
  assert.equal(canViewTask(makeTask({ visibility: 'PRIVATE' }), hod), false);
  assert.equal(canViewTask(makeTask({ departmentId: 'dept-business' }), hod), false);
});

test('only task creator or scoped manager can edit task details', () => {
  const task = makeTask();
  const creator = makeActor();
  const assignee = makeActor({ id: 'student-uid-1', role: 'STUDENT', permissions: [] });
  const otherManager = makeActor({ id: 'hod-2', role: 'HOD' });
  assert.equal(canManageTask(task, creator), true);
  assert.equal(canManageTask(task, assignee), false);
  assert.equal(canManageTask(task, otherManager), true);
  assert.equal(canManageTask(makeTask({ departmentId: 'dept-business' }), otherManager), false);
});

test('task transitions enforce submission and independent review', () => {
  assert.equal(canTransitionTask('PENDING', 'IN_PROGRESS'), true);
  assert.equal(canTransitionTask('IN_PROGRESS', 'SUBMITTED'), true);
  assert.equal(canTransitionTask('IN_PROGRESS', 'COMPLETED'), false);
  assert.equal(canTransitionTask('SUBMITTED', 'UNDER_REVIEW'), true);
  assert.equal(canTransitionTask('UNDER_REVIEW', 'COMPLETED'), true);
  assert.equal(canTransitionTask('COMPLETED', 'IN_PROGRESS'), false);
});

test('recurring task dates advance by the configured interval', () => {
  assert.equal(calculateNextRecurringDueAt('2026-11-30T09:00:00.000Z', 'DAILY'), '2026-12-01T09:00:00.000Z');
  assert.equal(calculateNextRecurringDueAt('2026-11-30T09:00:00.000Z', 'WEEKLY'), '2026-12-07T09:00:00.000Z');
  assert.equal(calculateNextRecurringDueAt('2026-11-30T09:00:00.000Z', 'MONTHLY'), '2026-12-30T09:00:00.000Z');
  assert.equal(calculateNextRecurringDueAt('2026-11-30T09:00:00.000Z', 'TERMLY'), '2027-03-30T09:00:00.000Z');
  assert.equal(calculateNextRecurringDueAt(undefined, 'NONE'), undefined);
});

test('task creation rejects invalid titles, descriptions and due dates', () => {
  assert.throws(() => validateTaskCreateInput({ title: 'x', description: 'valid description' }), TaskCentreError);
  assert.throws(() => validateTaskCreateInput({ title: 'Valid title', description: 'ok' }), TaskCentreError);
  assert.throws(() => validateTaskCreateInput({ title: 'Valid title', description: 'A long enough description', dueAt: 'not-a-date' }), TaskCentreError);
  assert.doesNotThrow(() => validateTaskCreateInput({ title: 'Valid title', description: 'A sufficiently detailed description.' }));
});

```


---

**Total source lines: 10,575.**
