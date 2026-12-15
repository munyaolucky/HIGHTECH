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

function assertVideoUrl(videoUrl?: string): void {
  if (!videoUrl) return;
  let url: URL;
  try {
    url = new URL(videoUrl);
  } catch {
    throw new LearningServiceError("Lesson video URL is invalid.", 400);
  }
  if (url.protocol !== "https:") {
    throw new LearningServiceError("Lesson video URL must use HTTPS.", 400);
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
    const lessons = await this.repository.listLessons(courseId);
    return actor.role === "STUDENT" ? lessons.filter((l) => l.status === "PUBLISHED") : lessons;
  }

  async createLesson(actor: LearningActor, input: CreateLessonInput) {
    await this.assertCanManageCourse(actor, input.courseId);
    requireValue(input.title, "Lesson title");
    assertPositiveInteger(input.orderNumber, "Lesson order");
    if (input.durationMinutes !== undefined) assertPositiveInteger(input.durationMinutes, "Lesson duration");
    assertVideoUrl(input.videoUrl);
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
    const start = await this.repository.getSessionStart(sessionId);
    const status = start && new Date() > new Date(start.getTime() + 30 * 60_000) ? "LATE" as const : "PRESENT" as const;
    const record = await this.repository.recordAttendance({
      sessionId,
      studentId: actor.id,
      status,
      remarks: "Student self check-in",
      recordedBy: actor.id,
    });
    return { eligible: true, sessionId, courseId, studentId: actor.id, attendance: record, message: "Attendance recorded." };
  }

  async listVirtualClasses(actor: LearningActor, courseId?: string) {
    if (courseId) await this.assertCourseAccess(actor, courseId);
    return this.repository.listVirtualClasses(courseId);
  }

  async getVirtualClass(actor: LearningActor, sessionId: string) {
    const courseId = await this.repository.getSessionCourseId(sessionId);
    if (!courseId) throw new LearningServiceError("Virtual class not found.", 404);
    await this.assertCourseAccess(actor, courseId);
    const sessions = await this.repository.listVirtualClasses(courseId);
    const session = sessions.find((s) => s.id === sessionId);
    if (!session) throw new LearningServiceError("Virtual class not found.", 404);
    return session;
  }

  async joinVirtualClass(actor: LearningActor, sessionId: string) {
    const session = await this.getVirtualClass(actor, sessionId);
    if (!session.meetingUrl) throw new LearningServiceError("The lecturer has not published a meeting link for this class yet.", 409);
    return { meetingUrl: session.meetingUrl, sessionId: session.id };
  }

  async listPhysicalClasses(actor: LearningActor, courseId?: string) {
    if (courseId) await this.assertCourseAccess(actor, courseId);
    return this.repository.listPhysicalClasses(courseId);
  }

  async getPhysicalClass(actor: LearningActor, sessionId: string) {
    const courseId = await this.repository.getSessionCourseId(sessionId);
    if (!courseId) throw new LearningServiceError("Physical class not found.", 404);
    await this.assertCourseAccess(actor, courseId);
    const sessions = await this.repository.listPhysicalClasses(courseId);
    const session = sessions.find((s) => s.id === sessionId);
    if (!session) throw new LearningServiceError("Physical class not found.", 404);
    return session;
  }

  async listAssignments(actor: LearningActor, courseId: string) {
    await this.assertCourseAccess(actor, courseId);
    return this.repository.listAssignments(courseId);
  }

  async getAssignment(actor: LearningActor, assignmentId: string) {
    const assignment = await this.repository.getAssignment(assignmentId);
    if (!assignment) throw new LearningServiceError("Assignment not found.", 404);
    await this.assertCourseAccess(actor, assignment.courseId);
    return assignment;
  }

  async submitAssignment(actor: LearningActor, assignmentId: string, input: { text?: string; fileName?: string; contentBase64?: string }) {
    if (actor.role !== "STUDENT") throw new LearningServiceError("Only students can submit assignments.", 403);
    const assignment = await this.repository.getAssignment(assignmentId);
    if (!assignment) throw new LearningServiceError("Assignment not found.", 404);
    await this.assertCourseAccess(actor, assignment.courseId);
    const now = new Date();
    if (now < new Date(assignment.availableFrom)) throw new LearningServiceError("This assignment is not available yet.", 409);
    if (now > new Date(assignment.dueDate) && !assignment.allowLateSubmission) {
      throw new LearningServiceError("The submission deadline has passed.", 409);
    }
    if (!input.text?.trim() && !input.contentBase64) {
      throw new LearningServiceError("Provide submission text or a file.", 400);
    }
    if (input.contentBase64) {
      const decodedLength = Math.floor(input.contentBase64.length * 0.75);
      if (decodedLength > 5 * 1024 * 1024) throw new LearningServiceError("Submitted file exceeds the 5 MB limit.", 400);
    }
    return this.repository.createSubmission({ assignmentId, studentId: actor.id, ...input });
  }

  async listCourseAttendance(actor: LearningActor, courseId: string) {
    await this.assertCourseAccess(actor, courseId);
    const studentId = actor.role === "STUDENT" ? actor.id : undefined;
    return this.repository.listAttendance(courseId, studentId);
  }

  async getCourseProgress(actor: LearningActor, courseId: string, studentId?: string) {
    await this.assertCourseAccess(actor, courseId);
    const targetStudentId = actor.role === "STUDENT" ? actor.id : studentId;
    if (!targetStudentId) throw new LearningServiceError("studentId is required.", 400);
    return this.repository.getProgress(courseId, targetStudentId);
  }

  async getMaterial(actor: LearningActor, materialId: string) {
    const material = await this.repository.getMaterial(materialId);
    if (!material) throw new LearningServiceError("Material not found.", 404);
    const lesson = await this.repository.getLesson(material.lessonId);
    if (!lesson) throw new LearningServiceError("Material not found.", 404);
    await this.assertCourseAccess(actor, lesson.courseId);
    return material;
  }

  async createMaterial(actor: LearningActor, lessonId: string, input: { title: string; description?: string; fileName?: string; mimeType?: string; downloadUrl?: string; materialType: string }) {
    const lesson = await this.repository.getLesson(lessonId);
    if (!lesson) throw new LearningServiceError("Lesson not found.", 404);
    await this.assertCanManageCourse(actor, lesson.courseId);
    requireValue(input.title, "Material title");
    if (input.downloadUrl) {
      let url: URL;
      try { url = new URL(input.downloadUrl); } catch { throw new LearningServiceError("Material download URL is invalid.", 400); }
      if (url.protocol !== "https:") throw new LearningServiceError("Material download URL must use HTTPS.", 400);
    }
    return this.repository.createMaterial({ lessonId, ...input });
  }

  async completeLesson(actor: LearningActor, lessonId: string) {
    if (actor.role !== "STUDENT") throw new LearningServiceError("Only students can mark lessons complete.", 403);
    const lesson = await this.repository.getLesson(lessonId);
    if (!lesson) throw new LearningServiceError("Lesson not found.", 404);
    await this.assertCourseAccess(actor, lesson.courseId);
    if (lesson.status !== "PUBLISHED") throw new LearningServiceError("This lesson is not published yet.", 409);
    return this.repository.completeLesson({ lessonId, studentId: actor.id });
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
