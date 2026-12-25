export type StudentPortalSection =
  | 'dashboard'
  | 'profile'
  | 'programme'
  | 'academic-progress'
  | 'course-registration'
  | 'timetable'
  | 'calendar'
  | 'attendance'
  | 'elearning'
  | 'learning-communication'
  | 'examinations'
  | 'exams-assessments'
  | 'exams-assignments'
  | 'exams-timetable'
  | 'exams-online'
  | 'exams-practical'
  | 'exams-results'
  | 'exams-clearance'
  | 'exams-history'
  | 'exams-appeals'
  | 'exams-progress'
  | 'certification-hub'
  | 'results'
  | 'finance'
  | 'fees-overview'
  | 'fees-statement'
  | 'fees-pay'
  | 'fees-history'
  | 'fees-receipts'
  | 'fees-structure'
  | 'fees-plans'
  | 'fees-clearance'
  | 'fees-refunds'
  | 'receipts'
  | 'library'
  | 'attachment'
  | 'clearance'
  | 'campus-life'
  | 'events'
  | 'student-id'
  | 'documents'
  | 'appeals'
  | 'support'
  | 'college-connect'
  | 'notifications'
  | 'settings'
  | 'role-capabilities'
  | 'college-information'
  | 'mobile-companion'
  | 'apply-admission'
  | 'apply-applications'
  | 'apply-status'
  | 'apply-requirements'
  | 'apply-catalogue'
  | 'apply-refer'
  | 'apply-my-referrals'
  | 'apply-ambassador';

export const STUDENT_SECTION_PATHS: Record<StudentPortalSection, string> = {
  dashboard: '/portal/student',
  profile: '/portal/student/profile',
  programme: '/portal/student/programme',
  'academic-progress': '/portal/student/exams/progress',
  'course-registration': '/portal/student/registration',
  timetable: '/portal/student/timetable',
  calendar: '/portal/student/calendar',
  attendance: '/portal/student/attendance',
  elearning: '/portal/student/learning',
  'learning-communication': '/portal/student/learning-communication',
  examinations: '/portal/student/exams',
  'exams-assessments': '/portal/student/exams/assessments',
  'exams-assignments': '/portal/student/exams/assignments',
  'exams-timetable': '/portal/student/exams/timetable',
  'exams-online': '/portal/student/exams/online',
  'exams-practical': '/portal/student/exams/practical',
  'exams-results': '/portal/student/exams/results',
  'exams-clearance': '/portal/student/exams/clearance',
  'exams-history': '/portal/student/exams/history',
  'exams-appeals': '/portal/student/exams/appeals',
  'exams-progress': '/portal/student/exams/progress',
  'certification-hub': '/portal/student/certification',
  results: '/portal/student/exams/results',
  finance: '/portal/student/finance',
  'fees-overview': '/portal/student/fees',
  'fees-statement': '/portal/student/fees/statement',
  'fees-pay': '/portal/student/fees/pay',
  'fees-history': '/portal/student/fees/history',
  'fees-receipts': '/portal/student/fees/receipts',
  'fees-structure': '/portal/student/fees/structure',
  'fees-plans': '/portal/student/fees/plans',
  'fees-clearance': '/portal/student/fees/clearance',
  'fees-refunds': '/portal/student/fees/refunds',
  receipts: '/portal/student/receipts',
  library: '/portal/student/library',
  attachment: '/portal/student/attachment',
  clearance: '/portal/student/exams/clearance',
  'campus-life': '/portal/student/campus-life',
  events: '/portal/student/events',
  'student-id': '/portal/student/student-id',
  documents: '/portal/student/documents',
  appeals: '/portal/student/exams/appeals',
  support: '/portal/student/support',
  'college-connect': '/portal/student/connect',
  notifications: '/portal/student/notifications',
  settings: '/portal/student/settings',
  'role-capabilities': '/portal/student/access',
  'college-information': '/portal/student/college-information',
  'mobile-companion': '/portal/student/mobile-companion',
  'apply-admission': '/portal/student/apply',
  'apply-applications': '/portal/student/apply/applications',
  'apply-status': '/portal/student/apply/status',
  'apply-requirements': '/portal/student/apply/requirements',
  'apply-catalogue': '/portal/student/apply/courses',
  'apply-refer': '/portal/student/apply/refer',
  'apply-my-referrals': '/portal/student/apply/referrals',
  'apply-ambassador': '/portal/student/apply/ambassador',
};

export function resolveStudentSectionFromPath(pathname: string): StudentPortalSection {
  const clean = pathname.replace(/\/+$/, '') || '/portal/student';
  if (clean === '/portal/student') return 'dashboard';
  if (clean === '/portal/student/learning') return 'elearning';
  if (clean === '/portal/student/learning-communication') return 'learning-communication';
  if (clean === '/portal/student/connect') return 'college-connect';
  if (clean === '/portal/student/exams') return 'examinations';
  if (clean === '/portal/student/exams/assessments') return 'exams-assessments';
  if (clean === '/portal/student/exams/assignments') return 'exams-assignments';
  if (clean === '/portal/student/exams/timetable') return 'exams-timetable';
  if (clean === '/portal/student/exams/online') return 'exams-online';
  if (clean === '/portal/student/exams/practical') return 'exams-practical';
  if (clean === '/portal/student/exams/results') return 'exams-results';
  if (clean === '/portal/student/exams/clearance') return 'exams-clearance';
  if (clean === '/portal/student/exams/history') return 'exams-history';
  if (clean === '/portal/student/exams/appeals') return 'exams-appeals';
  if (clean === '/portal/student/exams/progress') return 'exams-progress';
  if (clean === '/portal/student/certification') return 'certification-hub';
  if (clean === '/portal/student/fees' || clean === '/portal/student/fees/overview') {
    return 'fees-overview';
  }
  if (clean === '/portal/student/fees/statement') return 'fees-statement';
  if (clean === '/portal/student/fees/pay') return 'fees-pay';
  if (clean === '/portal/student/fees/history') return 'fees-history';
  if (clean === '/portal/student/fees/receipts') return 'fees-receipts';
  if (clean === '/portal/student/fees/structure') return 'fees-structure';
  if (clean === '/portal/student/fees/plans') return 'fees-plans';
  if (clean === '/portal/student/fees/clearance') return 'fees-clearance';
  if (clean === '/portal/student/fees/refunds') return 'fees-refunds';
  if (clean === '/portal/student/apply') return 'apply-admission';
  if (clean === '/portal/student/apply/applications') return 'apply-applications';
  if (clean === '/portal/student/apply/status') return 'apply-status';
  if (clean === '/portal/student/apply/requirements') return 'apply-requirements';
  if (clean === '/portal/student/apply/courses') return 'apply-catalogue';
  if (clean === '/portal/student/apply/refer') return 'apply-refer';
  if (clean === '/portal/student/apply/referrals') return 'apply-my-referrals';
  if (clean === '/portal/student/apply/ambassador') return 'apply-ambassador';

  const matched = (Object.entries(STUDENT_SECTION_PATHS) as [StudentPortalSection, string][]).find(
    ([, path]) => path === clean
  );
  return matched ? matched[0] : 'dashboard';
}

export const STUDENT_ASSESSMENT_TYPES = [
  'CAT 1',
  'CAT 2',
  'CAT 3',
  'End-term exam',
  'Midterm',
  'Practical',
  'Assignment',
  'Project',
  'Oral assessment',
  'Presentation',
  'Quiz',
  'Competency assessment',
  'Mock exam',
  'Supplementary exam',
] as const;

export type StudentAssessmentType = (typeof STUDENT_ASSESSMENT_TYPES)[number];

export type StudentAssessmentStatus =
  | 'Pending'
  | 'In progress'
  | 'Submitted'
  | 'Marked'
  | 'Overdue'
  | 'Upcoming';

export interface StudentAssessmentItem {
  id: string;
  title: string;
  unitCode: string;
  unitTitle: string;
  assessmentType: StudentAssessmentType;
  totalMarks: number;
  weightPercent: number;
  startDate: string;
  deadline: string;
  deadlineIso: string;
  status: StudentAssessmentStatus;
  termLabel: string;
  lecturerName: string;
  venue?: string;
  durationMinutes?: number;
  examBody?: 'HI-TECH INTERNAL' | 'TVET CDACC' | 'KNEC' | 'KASNEB';
  scoreObtained?: number;
  gradeLabel?: string;
  lecturerFeedback?: string;
  submissionNote?: string;
  attachmentName?: string;
  attachmentSize?: string;
  submittedAt?: string;
  cbtAssessmentId?: string;
  instructions?: string;
  checklistSteps?: string[];
  completedSteps?: boolean[];
}

export interface StudentExamNotice {
  id: string;
  title: string;
  unitCode: string;
  noticeType: 'SCHEDULE_CHANGE' | 'VENUE_UPDATE' | 'CANCELLATION' | 'INSTRUCTIONS' | 'RESULTS_RELEASE';
  message: string;
  publishedAt: string;
  urgent: boolean;
  acknowledged: boolean;
}

export interface StudentCertificateRecord {
  id: string;
  title: string;
  issuingBody: string;
  unitOrProgramme: string;
  status: 'Issued' | 'In Progress' | 'Eligible';
  issuedDate?: string;
  verificationCode?: string;
}

export interface StudentContactSettings {
  phoneNumber: string;
  email: string;
  residenceAddress: string;
  nextOfKinName: string;
  nextOfKinRelation: string;
  nextOfKinPhone: string;
  mfaEnabled: boolean;
  smsAlertsEnabled: boolean;
  highContrastMode: boolean;
}

export type PortalOnboardingStage =
  | 'INVITED'
  | 'PENDING'
  | 'INCOMPLETE'
  | 'SUBMITTED'
  | 'RETURNED'
  | 'VERIFIED'
  | 'SUSPENDED'
  | 'GRADUATED';

export interface OnboardingSubmissionEntry {
  id: string;
  stage: PortalOnboardingStage;
  summary: string;
  reviewerNote?: string;
  actor: string;
  timestampIso: string;
}

export interface StudentAssignmentTask {
  id: string;
  unitCode: string;
  title: string;
  dueDate: string;
  dueLabel: string;
  lecturerName: string;
  status: 'PENDING' | 'SUBMITTED' | 'GRADED';
  submissionNote?: string;
  attachmentName?: string;
  attachmentSize?: string;
  submittedAt?: string;
  scoreLabel?: string;
}

export interface UnitChangeItem {
  id: string;
  action: 'ADD' | 'DROP' | 'SWAP';
  unitCode: string;
  reason: string;
  status: 'PENDING_REGISTRAR' | 'APPROVED' | 'REJECTED';
  requestedAt: string;
}

export interface DefermentRequestItem {
  id: string;
  type: 'ACADEMIC_LEAVE' | 'DEFERMENT' | 'CAMPUS_TRANSFER';
  targetSemester: string;
  reason: string;
  status: 'SUBMITTED_TO_DEAN' | 'APPROVED' | 'REJECTED';
  requestedAt: string;
  reviewedBy?: string;
}

export interface AttendanceSessionRecord {
  id: string;
  unitCode: string;
  sessionTitle: string;
  date: string;
  method: 'QR_CHECKIN' | 'LECTURER_ROLL' | 'BIOMETRIC';
  status: 'PRESENT' | 'EXCUSED';
}

export interface ELearningMaterial {
  id: string;
  unitCode: string;
  title: string;
  format: 'SLIDES_PDF' | 'RECORDED_CLASS' | 'LAB_MANUAL';
  durationOrSize: string;
  lecturerName: string;
  completed: boolean;
}

export interface FeeStructureLine {
  code: string;
  voteHead: string;
  amount: number;
}

export interface AttachmentPlacement {
  companyName: string;
  supervisorName: string;
  supervisorPhone: string;
  startDate: string;
  endDate: string;
  status: 'ACTIVE' | 'NOT_STARTED';
}

export interface AttachmentLogEntry {
  id: string;
  weekNumber: number;
  summary: string;
  skillsApplied: string;
  loggedAt: string;
  status: 'VERIFIED' | 'PENDING_SUPERVISOR';
}

export interface LecturerMessageItem {
  id: string;
  unitCode: string;
  recipientName: string;
  subject: string;
  body: string;
  direction: 'OUTBOUND' | 'INBOUND';
  sentAt: string;
}

export interface OnboardingStepItem {
  stepNumber: number;
  title: string;
  owner: string;
  status: 'COMPLETED' | 'ACTIVE';
}

export interface StudentAuditEntry {
  id: string;
  module: string;
  action: string;
  detail: string;
  timestampIso: string;
}

export interface StudentAppealItem {
  id: string;
  category: 'GRADE_REMARKING' | 'ATTENDANCE_CORRECTION' | 'FEE_WAIVER_REVIEW' | 'EXAM_MISSED';
  unitCode: string;
  subject: string;
  evidenceRef: string;
  reason: string;
  status: 'Under Review' | 'Approved' | 'Rejected' | 'Pending';
  submittedAt: string;
  reviewerComment?: string;
}

export interface StudentUploadedDocument {
  id: string;
  docType: string;
  fileName: string;
  fileSize?: string;
  uploadedAt: string;
  verificationStatus: 'Approved' | 'Under Review' | 'Pending';
  verifiedBy: string;
}
