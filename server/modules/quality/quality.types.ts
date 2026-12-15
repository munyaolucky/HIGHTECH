export type AccreditationStatus = 'draft' | 'submitted' | 'under-review' | 'accredited' | 'expired' | 'suspended' | 'revoked';

export interface AccreditationRecord {
  id: string;
  institutionId: string;
  awardingBodyId: string;
  programmeId: string;
  status: AccreditationStatus;
  certificateNumber?: string;
  issuedAt?: Date;
  expiresAt?: Date;
  evidenceDocuments: string[];
  submittedBy: string;
  reviewedBy?: string;
  reviewNotes?: string;
  createdAt: Date;
  updatedAt: Date;
}

export type ComplianceStatus = 'compliant' | 'non-compliant' | 'pending' | 'exempt';

export interface ComplianceCheck {
  id: string;
  institutionId: string;
  standard: string;
  requirement: string;
  status: ComplianceStatus;
  evidence: string[];
  assessedBy: string;
  assessedAt: Date;
  nextReviewDate?: Date;
  notes?: string;
}

export type ProgrammeReviewType = 'self-assessment' | 'peer-review' | 'external-audit' | 'periodic-review';
export type ProgrammeReviewStatus = 'planned' | 'in-progress' | 'completed' | 'cancelled';

export interface ProgrammeReview {
  id: string;
  programmeId: string;
  reviewType: ProgrammeReviewType;
  status: ProgrammeReviewStatus;
  startDate: Date;
  endDate?: Date;
  reviewers: string[];
  findings: string[];
  recommendations: string[];
  overallRating?: number;
  reportUrl?: string;
}

export type SurveyType = 'course-evaluation' | 'learner-satisfaction' | 'staff-survey' | 'employer-feedback' | 'graduate-tracer';
export type SurveyStatus = 'draft' | 'active' | 'closed' | 'archived';

export interface Survey {
  id: string;
  institutionId: string;
  title: string;
  surveyType: SurveyType;
  status: SurveyStatus;
  questions: SurveyQuestion[];
  targetAudience: string[];
  startDate: Date;
  endDate: Date;
  responseCount: number;
  createdBy: string;
}

export interface SurveyQuestion {
  id: string;
  text: string;
  type: 'rating' | 'multiple-choice' | 'text' | 'yes-no';
  options?: string[];
  required: boolean;
}

export interface SurveyResponse {
  id: string;
  surveyId: string;
  respondentId: string;
  answers: Record<string, string | number>;
  submittedAt: Date;
}

export type AuditType = 'internal' | 'external' | 'regulatory' | 'financial';
export type AuditStatus = 'planned' | 'in-progress' | 'completed' | 'cancelled';

export interface Audit {
  id: string;
  institutionId: string;
  auditType: AuditType;
  status: AuditStatus;
  scope: string;
  startDate: Date;
  endDate?: Date;
  auditors: string[];
  findings: string[];
  recommendations: string[];
  reportUrl?: string;
}

export type FindingSeverity = 'critical' | 'major' | 'minor' | 'observation';
export type FindingStatus = 'open' | 'in-progress' | 'resolved' | 'closed' | 'verified';

export interface Finding {
  id: string;
  auditId?: string;
  reviewId?: string;
  severity: FindingSeverity;
  status: FindingStatus;
  description: string;
  rootCause?: string;
  correctiveAction?: string;
  responsibleParty?: string;
  dueDate?: Date;
  resolvedAt?: Date;
  verifiedBy?: string;
  createdAt: Date;
}

export interface QualityDashboard {
  institutionId: string;
  accreditationCount: number;
  compliantCount: number;
  nonCompliantCount: number;
  openFindings: number;
  criticalFindings: number;
  activeSurveys: number;
  pendingReviews: number;
  lastAuditDate?: Date;
  overallScore: number;
}
