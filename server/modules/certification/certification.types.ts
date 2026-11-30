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

export type QuestionDifficulty = 'EASY' | 'MEDIUM' | 'HARD';

export interface QuestionVersionSnapshot {
  version: number;
  status?: string;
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
  reviewNotes?: string;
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
  reviewHistory?: Array<{
    reviewerId: string;
    reviewerName: string;
    fromStatus: AcademicReferralStatus;
    toStatus: AcademicReferralStatus;
    note: string;
    createdAt: string;
  }>;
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


