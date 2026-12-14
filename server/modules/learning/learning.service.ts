import type {
  LearningActor,
  LearningRepository,
  CreateCourseInput,
  CreateLessonInput,
  CreateVirtualClassInput,
  CreatePhysicalClassInput,
  RecordAttendanceInput,
} from "./learning.repository";

export class LearningServiceError extends Error {
  constructor(message: string, public readonly statusCode: number) {
    super(message);
    this.name = "LearningServiceError";
  }
}

function requireValue(value: unknown, field: string): asserts value {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new LearningServiceError(`${field} is required.`, 400);
  }
}

function assertValidDateRange(start: Date, end: Date): void {
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    throw new LearningServiceError("Invalid date supplied.", 400);
  }
  if (end.getTime() <= start.getTime()) {
    throw new LearningServiceError("The end time must be later than the start time.", 400);
  }
}

function assertPositiveInteger(value: number, field: string): void {
  if (!Number.isInteger(value) || value <= 0) {
    throw new LearningServiceError(`${field} must be a positive integer.`, 400);
  }
}

export class LearningService {
  constructor(private readonly repository: LearningRepository) {}

  async listCourses(actor: LearningActor) {
    return this.repository.listCourses({
      campusId: actor.campusId ?? undefined,
      departmentId: actor.departmentId ?? undefined,
      lecturerId: actor.role === "LECTURER" ? actor.id : undefined,
      studentId: actor.role === "STUDENT" ? actor.id : undefined,
      limit: 100,
      offset: 0,
    });
  }

  async getCourse(actor: LearningActor, courseId: string) {
    requireValue(courseId, "Course ID");
    const course = await this.repository.getCourse(courseId);
    if (!course) throw new LearningServiceError("Course not found.", 404);
    await this.assertCourseAccess(actor, courseId);
    return course;
  }

  async createCourse(actor: LearningActor, input: CreateCourseInput) {
    if (!["REGISTRAR", "HOD"].includes(actor.role)) {
      throw new LearningServiceError("You cannot create courses.", 403);
    }
    requireValue(input.courseCode, "Course code");
    requireValue(input.courseName, "Course name");
    requireValue(input.departmentId, "Department");
    if (actor.departmentId && actor.role === "HOD" && actor.departmentId !== input.departmentId) {
      throw new LearningServiceError("You cannot create a course outside your department.", 403);
    }
    if (input.startDate && input.endDate) assertValidDateRange(input.startDate, input.endDate);
    return this.repository.createCourse(input);
  }

  async listLessons(actor: LearningActor, courseId: string) {
    await this.assertCourseAccess(actor, courseId);
    return this.repository.listLessons(courseId);
  }

  async createLesson(actor: LearningActor, input: CreateLessonInput) {
    await this.assertCanManageCourse(actor, input.courseId);
    requireValue(input.title, "Lesson title");
    assertPositiveInteger(input.orderNumber, "Lesson order");
    if (input.durationMinutes !== undefined) assertPositiveInteger(input.durationMinutes, "Lesson duration");
    return this.repository.createLesson(input);
  }

  async updateLesson(actor: LearningActor, lessonId: string, input: Partial<CreateLessonInput>) {
    const lesson = await this.repository.getLesson(lessonId);
    if (!lesson) throw new LearningServiceError("Lesson not found.", 404);
    await this.assertCanManageCourse(actor, lesson.courseId);
    return this.repository.updateLesson(lessonId, input);
  }

  async publishLesson(actor: LearningActor, lessonId: string) {
    const lesson = await this.repository.getLesson(lessonId);
    if (!lesson) throw new LearningServiceError("Lesson not found.", 404);
    await this.assertCanManageCourse(actor, lesson.courseId);
    return this.repository.publishLesson(lessonId, actor.id);
  }

  async listMaterials(actor: LearningActor, lessonId: string) {
    const lesson = await this.repository.getLesson(lessonId);
    if (!lesson) throw new LearningServiceError("Lesson not found.", 404);
    await this.assertCourseAccess(actor, lesson.courseId);
    return this.repository.listMaterials(lessonId);
  }

  async createVirtualClass(actor: LearningActor, input: CreateVirtualClassInput) {
    await this.assertCanManageCourse(actor, input.courseId);
    assertValidDateRange(input.scheduledStart, input.scheduledEnd);
    if (await this.repository.lecturerHasConflict(actor.id, input.scheduledStart, input.scheduledEnd)) {
      throw new LearningServiceError("The lecturer has another class during this time.", 409);
    }
    return this.repository.createVirtualClass(input);
  }

  async createPhysicalClass(actor: LearningActor, input: CreatePhysicalClassInput) {
    await this.assertCanManageCourse(actor, input.courseId);
    assertValidDateRange(input.scheduledStart, input.scheduledEnd);
    if (await this.repository.classroomHasConflict(input.classroomId, input.scheduledStart, input.scheduledEnd)) {
      throw new LearningServiceError("The classroom is already booked during this period.", 409);
    }
    if (await this.repository.lecturerHasConflict(actor.id, input.scheduledStart, input.scheduledEnd)) {
      throw new LearningServiceError("The lecturer has another class during this time.", 409);
    }
    return this.repository.createPhysicalClass(input);
  }

  async recordAttendance(actor: LearningActor, input: Omit<RecordAttendanceInput, "recordedBy">) {
    if (!["LECTURER", "HOD", "REGISTRAR"].includes(actor.role)) {
      throw new LearningServiceError("You cannot record attendance.", 403);
    }
    const courseId = await this.repository.getSessionCourseId(input.sessionId);
    if (!courseId) throw new LearningServiceError("Class session not found.", 404);
    await this.assertCanManageCourse(actor, courseId);
    const enrolled = await this.repository.isStudentEnrolled(input.studentId, courseId);
    if (!enrolled) throw new LearningServiceError("The student is not enrolled in this course.", 403);
    const existing = await this.repository.getStudentAttendance(input.studentId, input.sessionId);
    if (existing) throw new LearningServiceError("Attendance has already been recorded.", 409);
    return this.repository.recordAttendance({ ...input, recordedBy: actor.id });
  }

  async checkInStudent(actor: LearningActor, sessionId: string) {
    if (actor.role !== "STUDENT") throw new LearningServiceError("Only students can use student check-in.", 403);
    const courseId = await this.repository.getSessionCourseId(sessionId);
    if (!courseId) throw new LearningServiceError("Class session not found.", 404);
    const enrolled = await this.repository.isStudentEnrolled(actor.id, courseId);
    if (!enrolled) throw new LearningServiceError("You are not enrolled in this course.", 403);
    const existing = await this.repository.getStudentAttendance(actor.id, sessionId);
    if (existing) throw new LearningServiceError("Attendance has already been recorded.", 409);
    return { eligible: true, sessionId, courseId, studentId: actor.id, message: "Student is eligible for attendance check-in." };
  }

  async createAssignment(actor: LearningActor, input: {
    courseId: string; title: string; instructions: string; totalMarks: number;
    availableFrom: Date; dueDate: Date; allowLateSubmission: boolean;
  }) {
    await this.assertCanManageCourse(actor, input.courseId);
    requireValue(input.title, "Assignment title");
    requireValue(input.instructions, "Instructions");
    assertPositiveInteger(input.totalMarks, "Total marks");
    assertValidDateRange(input.availableFrom, input.dueDate);
    return this.repository.createAssignment({ ...input, createdBy: actor.id });
  }

  private async assertCourseAccess(actor: LearningActor, courseId: string) {
    const course = await this.repository.getCourse(courseId);
    if (!course) throw new LearningServiceError("Course not found.", 404);
    if (actor.campusId && course.departmentId && actor.departmentId && actor.departmentId !== course.departmentId) {
      throw new LearningServiceError("This course is outside your department access.", 403);
    }
    if (actor.role === "STUDENT") {
      const allowed = await this.repository.isStudentEnrolled(actor.id, courseId);
      if (!allowed) throw new LearningServiceError("You are not enrolled in this course.", 403);
      return;
    }
    if (actor.role === "LECTURER") {
      const allowed = await this.repository.isLecturerAssigned(actor.id, courseId);
      if (!allowed) throw new LearningServiceError("You are not assigned to this course.", 403);
      return;
    }
    if (!["HOD", "REGISTRAR", "PRINCIPAL"].includes(actor.role)) {
      throw new LearningServiceError("Course access denied.", 403);
    }
  }

  private async assertCanManageCourse(actor: LearningActor, courseId: string) {
    const course = await this.repository.getCourse(courseId);
    if (!course) throw new LearningServiceError("Course not found.", 404);
    if (actor.role === "LECTURER") {
      const assigned = await this.repository.isLecturerAssigned(actor.id, courseId);
      if (!assigned) throw new LearningServiceError("You are not assigned to this course.", 403);
      return;
    }
    if (actor.role === "HOD") {
      if (actor.departmentId && actor.departmentId !== course.departmentId) {
        throw new LearningServiceError("You cannot manage another department's course.", 403);
      }
      return;
    }
    if (actor.role !== "REGISTRAR") {
      throw new LearningServiceError("Course management access denied.", 403);
    }
  }
}
