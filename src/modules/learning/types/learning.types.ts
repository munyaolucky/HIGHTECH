export type LearningMode =
  | "ONLINE"
  | "PHYSICAL"
  | "HYBRID";

export type CourseStatus =
  | "DRAFT"
  | "ACTIVE"
  | "SUSPENDED"
  | "COMPLETED"
  | "ARCHIVED";

export type LessonStatus =
  | "DRAFT"
  | "PUBLISHED"
  | "ARCHIVED";

export type LessonContentType =
  | "TEXT"
  | "VIDEO"
  | "AUDIO"
  | "PDF"
  | "DOCUMENT"
  | "PRESENTATION"
  | "EXTERNAL_LINK"
  | "SCORM";

export type AttendanceStatus =
  | "PRESENT"
  | "LATE"
  | "ABSENT"
  | "EXCUSED"
  | "REMOTE";

export type SessionStatus =
  | "SCHEDULED"
  | "OPEN"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "CANCELLED";

export type AssignmentStatus =
  | "DRAFT"
  | "PUBLISHED"
  | "OPEN"
  | "CLOSED"
  | "MARKED";

export interface LearningCourse {
  id: string;
  courseCode: string;
  courseName: string;
  description?: string;
  deliveryMode: LearningMode;
  departmentId?: string;
  lecturerId?: string;
  term: string;
  academicYear: string;
  status: CourseStatus;
  startDate?: string;
  endDate?: string;
}

export interface LearningLesson {
  id: string;
  courseId: string;
  title: string;
  description?: string;
  contentType: LessonContentType;
  content?: string;
  videoUrl?: string;
  durationMinutes?: number;
  orderNumber: number;
  status: LessonStatus;
  publishedAt?: string;
}

export interface LearningMaterial {
  id: string;
  lessonId: string;
  title: string;
  description?: string;
  fileName?: string;
  mimeType?: string;
  fileSize?: number;
  downloadUrl?: string;
  materialType: LessonContentType;
  createdAt: string;
}

export interface VirtualClassSession {
  id: string;
  courseId: string;
  title: string;
  description?: string;
  lecturerId: string;
  scheduledStart: string;
  scheduledEnd: string;
  meetingUrl?: string;
  status: SessionStatus;
}

export interface PhysicalClassSession {
  id: string;
  courseId: string;
  classroomId: string;
  title: string;
  lecturerId: string;
  scheduledStart: string;
  scheduledEnd: string;
  status: SessionStatus;
}

export interface LearningAttendance {
  id: string;
  sessionId: string;
  studentId: string;
  status: AttendanceStatus;
  checkInTime?: string;
  recordedBy?: string;
  remarks?: string;
}

export interface LearningAssignment {
  id: string;
  courseId: string;
  title: string;
  instructions: string;
  totalMarks: number;
  availableFrom: string;
  dueDate: string;
  status: AssignmentStatus;
  allowLateSubmission: boolean;
}

export interface LearningProgress {
  courseId: string;
  studentId: string;
  completedLessons: number;
  totalLessons: number;
  completedAssignments: number;
  totalAssignments: number;
  attendancePercentage: number;
  completionPercentage: number;
  lastActivityAt?: string;
}
