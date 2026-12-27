export type PracticalAssessmentType =
  | 'LABORATORY'
  | 'WORKSHOP'
  | 'FIELDWORK'
  | 'PROJECT'
  | 'DEMONSTRATION'
  | 'SIMULATION'
  | 'ORAL_PRACTICAL';

export type PracticalAssessmentStatus =
  | 'DRAFT'
  | 'SCHEDULED'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'MARKING'
  | 'MODERATED'
  | 'APPROVED'
  | 'CANCELLED';

export type AttendanceStatus = 'PRESENT' | 'ABSENT' | 'LATE' | 'EXCUSED';

export interface PracticalAssessment {
  id: string;
  title: string;
  description?: string;
  unitId: string;
  venue?: string;
  assessmentType: PracticalAssessmentType;
  status: PracticalAssessmentStatus;
  startAt: string;
  endAt: string;
  durationMinutes: number;
  totalMarks: number;
  passMarks: number;
  instructions?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface PracticalCompetency {
  id: string;
  assessmentId: string;
  competencyCode?: string;
  competencyName: string;
  description?: string;
  maximumMarks: number;
  weight: number;
  sequenceNumber: number;
}

export interface PracticalCandidate {
  id: string;
  assessmentId: string;
  studentId: string;
  studentName: string;
  stationCode?: string;
  allocationStatus: 'ALLOCATED' | 'CONFIRMED' | 'WITHDRAWN' | 'COMPLETED';
  attendance: {
    attendanceStatus: AttendanceStatus;
    remarks?: string;
    updatedAt: string;
  } | null;
}

export interface PracticalProjectTask {
  id: string;
  assessmentId: string;
  title: string;
  instructions: string;
  submissionType: 'FILE' | 'TEXT' | 'CODE' | 'URL' | 'MULTIPLE_FILES';
  maximumFileSizeMb: number;
  allowedExtensions: string[];
  maximumMarks: number;
  dueAt?: string;
  sequenceNumber: number;
  createdAt: string;
}

export interface PracticalProjectSubmission {
  id: string;
  taskId: string;
  studentId: string;
  studentName?: string;
  submissionStatus:
    | 'DRAFT'
    | 'SUBMITTED'
    | 'UNDER_REVIEW'
    | 'RETURNED'
    | 'RESUBMITTED'
    | 'ASSESSED'
    | 'WITHDRAWN';
  submissionText?: string;
  submissionUrl?: string;
  latestVersion: number;
  submittedAt?: string;
  updatedAt: string;
}

export interface PracticalProjectReview {
  id: string;
  submissionId: string;
  versionId: string;
  assessorId: string;
  assessorName?: string;
  reviewStatus: 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'RETURNED';
  marksAwarded: number | null;
  maximumMarks: number;
  feedback: string;
  reviewedAt: string;
}

export interface PracticalProjectProgress {
  totalTasks: number;
  submissionsCount: number;
  assessedCount: number;
  returnedCount: number;
  tasks: PracticalProjectTask[];
  submissions: PracticalProjectSubmission[];
  reviews: PracticalProjectReview[];
}
