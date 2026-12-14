import type {
  LearningCourse,
  LearningLesson,
  LearningMaterial,
  LearningAssignment,
  LearningAttendance,
  VirtualClassSession,
  PhysicalClassSession,
} from "../../../src/modules/learning/types/learning.types";

export interface LearningActor {
  id: string;
  role: string;
  campusId?: string | null;
  departmentId?: string | null;
}

export interface CourseFilter {
  campusId?: string;
  departmentId?: string;
  lecturerId?: string;
  studentId?: string;
  status?: string;
  search?: string;
  limit: number;
  offset: number;
}

export interface CreateCourseInput {
  courseCode: string;
  courseName: string;
  description?: string;
  deliveryMode: "ONLINE" | "PHYSICAL" | "HYBRID";
  departmentId: string;
  lecturerId?: string;
  term: string;
  academicYear: string;
  startDate?: Date;
  endDate?: Date;
}

export interface CreateLessonInput {
  courseId: string;
  title: string;
  description?: string;
  contentType: string;
  content?: string;
  durationMinutes?: number;
  orderNumber: number;
}

export interface CreateVirtualClassInput {
  courseId: string;
  title: string;
  description?: string;
  scheduledStart: Date;
  scheduledEnd: Date;
  meetingProvider?: string;
}

export interface CreatePhysicalClassInput {
  courseId: string;
  classroomId: string;
  title: string;
  scheduledStart: Date;
  scheduledEnd: Date;
}

export interface RecordAttendanceInput {
  sessionId: string;
  studentId: string;
  status: "PRESENT" | "LATE" | "ABSENT" | "EXCUSED" | "REMOTE";
  remarks?: string;
  recordedBy: string;
}

export interface LearningRepository {
  listCourses(filter: CourseFilter): Promise<LearningCourse[]>;
  getCourse(courseId: string): Promise<LearningCourse | null>;
  createCourse(input: CreateCourseInput): Promise<LearningCourse>;
  updateCourse(courseId: string, input: Partial<CreateCourseInput>): Promise<LearningCourse | null>;
  isStudentEnrolled(studentId: string, courseId: string): Promise<boolean>;
  isLecturerAssigned(lecturerId: string, courseId: string): Promise<boolean>;
  listLessons(courseId: string): Promise<LearningLesson[]>;
  getLesson(lessonId: string): Promise<LearningLesson | null>;
  createLesson(input: CreateLessonInput): Promise<LearningLesson>;
  updateLesson(lessonId: string, input: Partial<CreateLessonInput>): Promise<LearningLesson | null>;
  publishLesson(lessonId: string, publishedBy: string): Promise<LearningLesson | null>;
  listMaterials(lessonId: string): Promise<LearningMaterial[]>;
  listVirtualClasses(courseId?: string): Promise<VirtualClassSession[]>;
  createVirtualClass(input: CreateVirtualClassInput): Promise<VirtualClassSession>;
  listPhysicalClasses(courseId?: string): Promise<PhysicalClassSession[]>;
  createPhysicalClass(input: CreatePhysicalClassInput): Promise<PhysicalClassSession>;
  classroomHasConflict(classroomId: string, start: Date, end: Date): Promise<boolean>;
  lecturerHasConflict(lecturerId: string, start: Date, end: Date): Promise<boolean>;
  studentHasConflict(studentId: string, start: Date, end: Date): Promise<boolean>;
  getSessionCourseId(sessionId: string): Promise<string | null>;
  getSessionStart(sessionId: string): Promise<Date | null>;
  getSessionEnd(sessionId: string): Promise<Date | null>;
  getStudentAttendance(studentId: string, sessionId: string): Promise<LearningAttendance | null>;
  recordAttendance(input: RecordAttendanceInput): Promise<LearningAttendance>;
  listAttendance(courseId: string, studentId?: string): Promise<LearningAttendance[]>;
  createAssignment(input: {
    courseId: string;
    title: string;
    instructions: string;
    totalMarks: number;
    availableFrom: Date;
    dueDate: Date;
    allowLateSubmission: boolean;
    createdBy: string;
  }): Promise<LearningAssignment>;
}
