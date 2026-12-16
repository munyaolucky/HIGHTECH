export type TranscriptStatus =
  | 'DRAFT'
  | 'PENDING_APPROVAL'
  | 'APPROVED'
  | 'ISSUED'
  | 'REVOKED'
  | 'SUPERSEDED';

export type TranscriptType = 'INTERIM' | 'FINAL';

export type GradingMethod =
  | 'PERCENTAGE'
  | 'LETTER_GRADE'
  | 'GPA'
  | 'COMPETENCY'
  | 'PASS_FAIL'
  | 'CLASSIFICATION';

export type UnitAttemptType = 'REGULAR' | 'SUPPLEMENTARY' | 'REPEAT' | 'EXEMPT' | 'TRANSFER';

export const VALID_GRADING_METHODS: readonly GradingMethod[] = [
  'PERCENTAGE',
  'LETTER_GRADE',
  'GPA',
  'COMPETENCY',
  'PASS_FAIL',
  'CLASSIFICATION',
];

export const OFFICIAL_RESULT_STATUSES: readonly string[] = ['APPROVED', 'PUBLISHED'];

export interface GradingSchemeBand {
  id?: string;
  gradingSchemeId?: string;
  grade: string;
  minimumScore: number;
  maximumScore: number;
  gradePoints?: number | null;
  description?: string | null;
  passing: boolean;
}

export interface GradingScheme {
  id: string;
  name: string;
  code: string;
  programmeId?: string | null;
  qualificationId?: string | null;
  method: GradingMethod;
  maximumScore: number;
  passingScore: number;
  maximumGradePoints?: number | null;
  active: boolean;
  bands: GradingSchemeBand[];
  createdBy?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface TranscriptUnitSnapshot {
  id?: string;
  transcriptId?: string;
  sourceResultId?: string | null;
  sourceResultVersion?: number;
  unitId: string;
  unitCode: string;
  unitName: string;
  academicYear: string;
  semester: string;
  creditUnits: number;
  courseworkScore?: number | null;
  examinationScore?: number | null;
  finalScore?: number | null;
  grade?: string | null;
  gradePoints?: number | null;
  resultStatus: string;
  attemptType: UnitAttemptType;
}

export interface TranscriptSemesterRecord {
  id?: string;
  transcriptId?: string;
  academicYear: string;
  semester: string;
  creditsAttempted: number;
  creditsEarned: number;
  semesterGpa: number | null;
  averageScore: number | null;
  approved: boolean;
}

export interface AcademicTranscript {
  id: string;
  transcriptNumber: string;
  studentId: string;
  studentName: string;
  admissionNumber: string;
  programmeId: string;
  qualificationName: string;
  programmeName: string;
  transcriptType: TranscriptType;
  gradingSchemeId?: string | null;
  status: TranscriptStatus;
  cumulativeGpa?: number | null;
  cumulativeAverage?: number | null;
  classification?: string | null;
  purpose?: string | null;
  version: number;
  supersededById?: string | null;
  documentStorageKey?: string | null;
  documentHash?: string | null;
  requestedBy?: string | null;
  preparedBy?: string | null;
  approvedBy?: string | null;
  approvedAt?: string | null;
  issuedBy?: string | null;
  issuedAt?: string | null;
  correctionRequestNote?: string | null;
  createdAt: string;
  updatedAt: string;
  semesters?: TranscriptSemesterRecord[];
  units?: TranscriptUnitSnapshot[];
  verificationUrl?: string;
}

export interface TranscriptAuditLog {
  id: string;
  transcriptId: string;
  action: string;
  previousStatus?: string | null;
  newStatus?: string | null;
  actorUid?: string | null;
  reason?: string | null;
  documentHash?: string | null;
  metadata?: Record<string, unknown>;
  createdAt: string;
}

/**
 * Privacy-preserving public transcript verification response.
 * Intentionally excludes marks, GPA, grades, units, and student PII.
 */
export interface PublicTranscriptVerificationResult {
  valid: boolean;
  status: 'VALID' | 'REVOKED' | 'SUPERSEDED' | 'NOT_FOUND';
  transcriptNumber?: string;
  transcriptType?: TranscriptType;
  programmeName?: string;
  qualificationName?: string;
  institutionName?: string;
  version?: number;
  issuedDate?: string | null;
  holderInitials?: string;
  message: string;
}
