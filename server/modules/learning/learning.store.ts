import { randomUUID, createHash } from 'node:crypto';
import { getDb, saveDb, type LearningModuleStateRecord, type StudentAccountRecord } from '../../data/store.ts';
import type {
  LearningCourse, LearningLesson, LearningMaterial, LearningAssignment,
  LearningAttendance, VirtualClassSession, PhysicalClassSession,
} from '../../../src/modules/learning/types/learning.types.ts';
import type {
  LearningRepository, CourseFilter, CreateCourseInput, CreateLessonInput,
  CreateVirtualClassInput, CreatePhysicalClassInput, RecordAttendanceInput,
} from './learning.repository.ts';

type CourseRecord = LearningCourse & { programmeId?: string; campusId?: string };

function ensureState(): LearningModuleStateRecord {
  const db = getDb();
  if (db.learningModuleState) return db.learningModuleState;
  const state: LearningModuleStateRecord = {
    courses: [], lessons: [], materials: [], virtualClasses: [], physicalClasses: [],
    assignments: [], submissions: [], attendance: [], lessonCompletions: [],
    seededFromProgrammes: true,
  };
  const year = db.academicCalendarState?.years.find((y) => y.isCurrent)
    ?? db.academicCalendarState?.years[0];
  const period = year
    ? db.academicCalendarState?.periods.find((p) => p.academicYearId === year.id && p.status === 'ACTIVE')
      ?? db.academicCalendarState?.periods.find((p) => p.academicYearId === year.id)
    : undefined;
  const departmentCampus = new Map(db.departments.map((d) => [d.id, d.campusId]));
  for (const programme of db.programmes) {
    const department = db.departments.find((d) => d.id === programme.departmentId);
    const lecturer =
      (department?.headStaffId ? db.staffAccounts.find((s) => s.id === department.headStaffId) : undefined) ??
      db.staffAccounts.find((s) => s.departmentId === programme.departmentId && s.role === 'LECTURER') ??
      db.staffAccounts.find((s) => s.departmentId === programme.departmentId);
    const course: CourseRecord = {
      id: `lms-${programme.id}`,
      courseCode: programme.code,
      courseName: programme.name,
      deliveryMode: 'HYBRID',
      departmentId: programme.departmentId,
      lecturerId: lecturer?.id,
      term: period ? String(period.name) : 'Current Term',
      academicYear: year ? String(year.name) : 'Current Year',
      status: programme.active ? 'ACTIVE' : 'ARCHIVED',
      programmeId: programme.id,
      campusId: departmentCampus.get(programme.departmentId),
    };
    state.courses.push(course as unknown as Record<string, unknown>);
  }
  db.learningModuleState = state;
  saveDb(db);
  return state;
}

function persist(): void {
  saveDb(getDb());
}

function asCourse(r: Record<string, unknown>): CourseRecord {
  return r as unknown as CourseRecord;
}

function findStudent(studentId: string): StudentAccountRecord | null {
  const db = getDb();
  return db.studentAccounts.find((s) => s.id === studentId || s.admissionNumber === studentId || s.email === studentId) ?? null;
}

export function resolveLearningStudent(actorId: string, regNo?: string | null, email?: string | null): StudentAccountRecord | null {
  const db = getDb();
  return db.studentAccounts.find((s) =>
    s.id === actorId ||
    (regNo ? s.admissionNumber === regNo : false) ||
    (email ? s.email.toLowerCase() === email.toLowerCase() : false)
  ) ?? null;
}

function studentEnrolledInCourse(student: StudentAccountRecord, course: CourseRecord): boolean {
  if (course.programmeId && student.programme === course.programmeId) return true;
  const db = getDb();
  const programme = course.programmeId ? db.programmes.find((p) => p.id === course.programmeId) : undefined;
  return Boolean(programme && (student.programme === programme.name || student.programme === programme.code));
}

function overlaps(aStart: Date, aEnd: Date, bStart: Date, bEnd: Date): boolean {
  return aStart < bEnd && bStart < aEnd;
}

export class StoreLearningRepository implements LearningRepository {
  private state(): LearningModuleStateRecord {
    return ensureState();
  }

  async listCourses(filter: CourseFilter): Promise<LearningCourse[]> {
    const db = getDb();
    let rows = (this.state().courses as Array<Record<string, unknown>>).map(asCourse);
    const campusFilter = filter.campusId;
    if (campusFilter) {
      const campus = db.campuses.find((c) => c.id === campusFilter || c.name.toLowerCase() === campusFilter.toLowerCase());
      const resolvedCampusId = campus?.id;
      rows = rows.filter((c) => c.campusId === campusFilter || (resolvedCampusId && c.campusId === resolvedCampusId));
    }
    if (filter.departmentId) rows = rows.filter((c) => c.departmentId === filter.departmentId);
    if (filter.lecturerId) rows = rows.filter((c) => c.lecturerId === filter.lecturerId);
    if (filter.status) rows = rows.filter((c) => c.status === filter.status);
    if (filter.search) {
      const needle = filter.search.toLowerCase();
      rows = rows.filter((c) => c.courseCode.toLowerCase().includes(needle) || c.courseName.toLowerCase().includes(needle));
    }
    if (filter.studentId) {
      const student = findStudent(filter.studentId);
      rows = student ? rows.filter((c) => studentEnrolledInCourse(student, c)) : [];
    }
    return rows.slice(filter.offset, filter.offset + filter.limit) as LearningCourse[];
  }

  async getCourse(courseId: string): Promise<LearningCourse | null> {
    const course = (this.state().courses as Array<Record<string, unknown>>).map(asCourse)
      .find((c) => c.id === courseId || c.courseCode === courseId);
    return course ?? null;
  }

  async createCourse(input: CreateCourseInput): Promise<LearningCourse> {
    const course: CourseRecord = {
      id: `lms-${randomUUID()}`,
      courseCode: input.courseCode,
      courseName: input.courseName,
      description: input.description,
      deliveryMode: input.deliveryMode,
      departmentId: input.departmentId,
      lecturerId: input.lecturerId,
      term: input.term,
      academicYear: input.academicYear,
      status: 'ACTIVE',
      startDate: input.startDate?.toISOString(),
      endDate: input.endDate?.toISOString(),
    };
    (this.state().courses as Array<Record<string, unknown>>).unshift(course as unknown as Record<string, unknown>);
    persist();
    return course;
  }

  async updateCourse(courseId: string, input: Partial<CreateCourseInput>): Promise<LearningCourse | null> {
    const course = (this.state().courses as Array<Record<string, unknown>>).map(asCourse).find((c) => c.id === courseId);
    if (!course) return null;
    if (input.courseCode) course.courseCode = input.courseCode;
    if (input.courseName) course.courseName = input.courseName;
    if (input.description !== undefined) course.description = input.description;
    if (input.deliveryMode) course.deliveryMode = input.deliveryMode;
    if (input.departmentId) course.departmentId = input.departmentId;
    if (input.lecturerId !== undefined) course.lecturerId = input.lecturerId;
    if (input.term) course.term = input.term;
    if (input.academicYear) course.academicYear = input.academicYear;
    if (input.startDate) course.startDate = input.startDate.toISOString();
    if (input.endDate) course.endDate = input.endDate.toISOString();
    persist();
    return course;
  }

  async isStudentEnrolled(studentId: string, courseId: string): Promise<boolean> {
    const course = (this.state().courses as Array<Record<string, unknown>>).map(asCourse).find((c) => c.id === courseId);
    if (!course) return false;
    const student = findStudent(studentId);
    return student ? studentEnrolledInCourse(student, course) : false;
  }

  async isLecturerAssigned(lecturerId: string, courseId: string): Promise<boolean> {
    const course = (this.state().courses as Array<Record<string, unknown>>).map(asCourse).find((c) => c.id === courseId);
    return Boolean(course && course.lecturerId === lecturerId);
  }

  async listLessons(courseId: string): Promise<LearningLesson[]> {
    return (this.state().lessons as unknown as LearningLesson[])
      .filter((l) => l.courseId === courseId)
      .sort((a, b) => a.orderNumber - b.orderNumber);
  }

  async getLesson(lessonId: string): Promise<LearningLesson | null> {
    return (this.state().lessons as unknown as LearningLesson[]).find((l) => l.id === lessonId) ?? null;
  }

  async createLesson(input: CreateLessonInput): Promise<LearningLesson> {
    const lesson: LearningLesson = {
      id: `les-${randomUUID()}`,
      courseId: input.courseId,
      title: input.title,
      description: input.description,
      contentType: input.contentType as LearningLesson['contentType'],
      content: input.content,
      videoUrl: input.videoUrl,
      durationMinutes: input.durationMinutes,
      orderNumber: input.orderNumber,
      status: 'DRAFT',
    };
    (this.state().lessons as Array<Record<string, unknown>>).unshift(lesson as unknown as Record<string, unknown>);
    persist();
    return lesson;
  }

  async updateLesson(lessonId: string, input: Partial<CreateLessonInput>): Promise<LearningLesson | null> {
    const lesson = await this.getLesson(lessonId);
    if (!lesson) return null;
    if (input.title) lesson.title = input.title;
    if (input.description !== undefined) lesson.description = input.description;
    if (input.content !== undefined) lesson.content = input.content;
    if (input.videoUrl !== undefined) lesson.videoUrl = input.videoUrl;
    if (input.durationMinutes !== undefined) lesson.durationMinutes = input.durationMinutes;
    if (input.orderNumber !== undefined) lesson.orderNumber = input.orderNumber;
    persist();
    return lesson;
  }

  async publishLesson(lessonId: string, _publishedBy: string): Promise<LearningLesson | null> {
    const lesson = await this.getLesson(lessonId);
    if (!lesson) return null;
    lesson.status = 'PUBLISHED';
    lesson.publishedAt = new Date().toISOString();
    persist();
    return lesson;
  }

  async listMaterials(lessonId: string): Promise<LearningMaterial[]> {
    return (this.state().materials as unknown as LearningMaterial[]).filter((m) => m.lessonId === lessonId);
  }

  async listVirtualClasses(courseId?: string): Promise<VirtualClassSession[]> {
    let rows = this.state().virtualClasses as unknown as VirtualClassSession[];
    if (courseId) rows = rows.filter((v) => v.courseId === courseId);
    return [...rows].sort((a, b) => a.scheduledStart.localeCompare(b.scheduledStart));
  }

  async createVirtualClass(input: CreateVirtualClassInput): Promise<VirtualClassSession> {
    const course = (this.state().courses as Array<Record<string, unknown>>).map(asCourse).find((c) => c.id === input.courseId);
    const id = `vc-${randomUUID()}`;
    const meetingUrl = input.meetingProvider && /^https:\/\//.test(input.meetingProvider)
      ? input.meetingProvider
      : `https://meet.jit.si/hitechcollege-${id.slice(3, 11)}`;
    const session: VirtualClassSession = {
      id,
      courseId: input.courseId,
      title: input.title,
      description: input.description,
      lecturerId: course?.lecturerId ?? '',
      scheduledStart: input.scheduledStart.toISOString(),
      scheduledEnd: input.scheduledEnd.toISOString(),
      meetingUrl,
      status: 'SCHEDULED',
    };
    (this.state().virtualClasses as Array<Record<string, unknown>>).unshift(session as unknown as Record<string, unknown>);
    persist();
    return session;
  }

  async listPhysicalClasses(courseId?: string): Promise<PhysicalClassSession[]> {
    let rows = this.state().physicalClasses as unknown as PhysicalClassSession[];
    if (courseId) rows = rows.filter((p) => p.courseId === courseId);
    return [...rows].sort((a, b) => a.scheduledStart.localeCompare(b.scheduledStart));
  }

  async createPhysicalClass(input: CreatePhysicalClassInput): Promise<PhysicalClassSession> {
    const course = (this.state().courses as Array<Record<string, unknown>>).map(asCourse).find((c) => c.id === input.courseId);
    const session: PhysicalClassSession = {
      id: `pc-${randomUUID()}`,
      courseId: input.courseId,
      classroomId: input.classroomId,
      title: input.title,
      lecturerId: course?.lecturerId ?? '',
      scheduledStart: input.scheduledStart.toISOString(),
      scheduledEnd: input.scheduledEnd.toISOString(),
      status: 'SCHEDULED',
    };
    (this.state().physicalClasses as Array<Record<string, unknown>>).unshift(session as unknown as Record<string, unknown>);
    persist();
    return session;
  }

  async classroomHasConflict(classroomId: string, start: Date, end: Date): Promise<boolean> {
    return (this.state().physicalClasses as unknown as PhysicalClassSession[])
      .filter((p) => p.classroomId === classroomId && p.status !== 'CANCELLED')
      .some((p) => overlaps(start, end, new Date(p.scheduledStart), new Date(p.scheduledEnd)));
  }

  async lecturerHasConflict(lecturerId: string, start: Date, end: Date): Promise<boolean> {
    const all = [
      ...(this.state().virtualClasses as unknown as VirtualClassSession[]),
      ...(this.state().physicalClasses as unknown as PhysicalClassSession[]),
    ];
    return all
      .filter((s) => s.lecturerId === lecturerId && s.status !== 'CANCELLED')
      .some((s) => overlaps(start, end, new Date(s.scheduledStart), new Date(s.scheduledEnd)));
  }

  async studentHasConflict(studentId: string, start: Date, end: Date): Promise<boolean> {
    const student = findStudent(studentId);
    if (!student) return false;
    const enrolledCourseIds = new Set(
      (this.state().courses as Array<Record<string, unknown>>).map(asCourse)
        .filter((c) => studentEnrolledInCourse(student, c)).map((c) => c.id)
    );
    const all = [
      ...(this.state().virtualClasses as unknown as VirtualClassSession[]),
      ...(this.state().physicalClasses as unknown as PhysicalClassSession[]),
    ];
    return all
      .filter((s) => enrolledCourseIds.has(s.courseId) && s.status !== 'CANCELLED')
      .some((s) => overlaps(start, end, new Date(s.scheduledStart), new Date(s.scheduledEnd)));
  }

  async getSessionCourseId(sessionId: string): Promise<string | null> {
    const virtual = (this.state().virtualClasses as unknown as VirtualClassSession[]).find((v) => v.id === sessionId);
    if (virtual) return virtual.courseId;
    const physical = (this.state().physicalClasses as unknown as PhysicalClassSession[]).find((p) => p.id === sessionId);
    return physical?.courseId ?? null;
  }

  async getSessionStart(sessionId: string): Promise<Date | null> {
    const all = [
      ...(this.state().virtualClasses as unknown as VirtualClassSession[]),
      ...(this.state().physicalClasses as unknown as PhysicalClassSession[]),
    ];
    const found = all.find((s) => s.id === sessionId);
    return found ? new Date(found.scheduledStart) : null;
  }

  async getSessionEnd(sessionId: string): Promise<Date | null> {
    const all = [
      ...(this.state().virtualClasses as unknown as VirtualClassSession[]),
      ...(this.state().physicalClasses as unknown as PhysicalClassSession[]),
    ];
    const found = all.find((s) => s.id === sessionId);
    return found ? new Date(found.scheduledEnd) : null;
  }

  async getStudentAttendance(studentId: string, sessionId: string): Promise<LearningAttendance | null> {
    return (this.state().attendance as unknown as LearningAttendance[])
      .find((a) => a.studentId === studentId && a.sessionId === sessionId) ?? null;
  }

  async recordAttendance(input: RecordAttendanceInput): Promise<LearningAttendance> {
    const state = this.state();
    const existing = await this.getStudentAttendance(input.studentId, input.sessionId);
    if (existing) {
      existing.status = input.status;
      existing.recordedBy = input.recordedBy;
      existing.remarks = input.remarks;
      persist();
      return existing;
    }
    const record: LearningAttendance = {
      id: `latt-${randomUUID()}`,
      sessionId: input.sessionId,
      studentId: input.studentId,
      status: input.status,
      checkInTime: new Date().toISOString(),
      recordedBy: input.recordedBy,
      remarks: input.remarks,
    };
    (state.attendance as Array<Record<string, unknown>>).unshift(record as unknown as Record<string, unknown>);
    persist();
    return record;
  }

  async listAttendance(courseId: string, studentId?: string): Promise<LearningAttendance[]> {
    const state = this.state();
    const sessionCourse = new Map<string, string>();
    for (const v of state.virtualClasses as unknown as VirtualClassSession[]) sessionCourse.set(v.id, v.courseId);
    for (const p of state.physicalClasses as unknown as PhysicalClassSession[]) sessionCourse.set(p.id, p.courseId);
    return (state.attendance as unknown as LearningAttendance[]).filter((a) =>
      sessionCourse.get(a.sessionId) === courseId && (!studentId || a.studentId === studentId)
    );
  }

  async listAssignments(courseId: string): Promise<LearningAssignment[]> {
    return (this.state().assignments as unknown as LearningAssignment[]).filter((a) => a.courseId === courseId);
  }

  async getAssignment(assignmentId: string): Promise<LearningAssignment | null> {
    return (this.state().assignments as unknown as LearningAssignment[]).find((a) => a.id === assignmentId) ?? null;
  }

  async createSubmission(input: { assignmentId: string; studentId: string; text?: string; fileName?: string; contentBase64?: string }) {
    const assignment = await this.getAssignment(input.assignmentId);
    if (!assignment) throw new Error('Assignment not found.');
    const now = new Date();
    let checksumSha256: string | undefined;
    let sizeBytes = 0;
    if (input.contentBase64) {
      const bytes = Buffer.from(input.contentBase64, 'base64');
      sizeBytes = bytes.length;
      checksumSha256 = createHash('sha256').update(bytes).digest('hex');
    }
    const submission = {
      id: `sub-${randomUUID()}`,
      assignmentId: input.assignmentId,
      courseId: assignment.courseId,
      studentId: input.studentId,
      text: input.text ?? null,
      fileName: input.fileName ?? null,
      contentBase64: input.contentBase64 ?? null,
      sizeBytes,
      checksumSha256,
      submittedAt: now.toISOString(),
      late: now.getTime() > new Date(assignment.dueDate).getTime(),
    };
    (this.state().submissions as Array<Record<string, unknown>>).unshift(submission as unknown as Record<string, unknown>);
    persist();
    return { id: submission.id, assignmentId: submission.assignmentId, studentId: submission.studentId, submittedAt: submission.submittedAt, late: submission.late };
  }

  async listSubmissions(assignmentId: string, studentId?: string): Promise<Array<Record<string, unknown>>> {
    return (this.state().submissions as Array<Record<string, unknown>>)
      .filter((s) => s.assignmentId === assignmentId && (!studentId || s.studentId === studentId))
      .map(({ contentBase64: _omit, ...rest }) => rest);
  }

  async getMaterial(materialId: string): Promise<LearningMaterial | null> {
    return (this.state().materials as unknown as LearningMaterial[]).find((m) => m.id === materialId) ?? null;
  }

  async createMaterial(input: { lessonId: string; title: string; description?: string; fileName?: string; mimeType?: string; downloadUrl?: string; materialType: string }): Promise<LearningMaterial> {
    const material: LearningMaterial = {
      id: `mat-${randomUUID()}`,
      lessonId: input.lessonId,
      title: input.title,
      description: input.description,
      fileName: input.fileName,
      mimeType: input.mimeType,
      downloadUrl: input.downloadUrl,
      materialType: input.materialType as LearningMaterial['materialType'],
      createdAt: new Date().toISOString(),
    };
    (this.state().materials as Array<Record<string, unknown>>).unshift(material as unknown as Record<string, unknown>);
    persist();
    return material;
  }

  async completeLesson(input: { lessonId: string; studentId: string }) {
    const state = this.state();
    const exists = (state.lessonCompletions as Array<Record<string, unknown>>)
      .some((c) => c.lessonId === input.lessonId && c.studentId === input.studentId);
    if (exists) return { completed: true, alreadyCompleted: true };
    (state.lessonCompletions as Array<Record<string, unknown>>).unshift({
      lessonId: input.lessonId, studentId: input.studentId, completedAt: new Date().toISOString(),
    });
    persist();
    return { completed: true, alreadyCompleted: false };
  }

  async getProgress(courseId: string, studentId: string) {
    const state = this.state();
    const published = (state.lessons as unknown as LearningLesson[])
      .filter((l) => l.courseId === courseId && l.status === 'PUBLISHED');
    const completedLessonIds = new Set(
      (state.lessonCompletions as Array<Record<string, unknown>>)
        .filter((c) => c.studentId === studentId)
        .map((c) => String(c.lessonId))
    );
    const completedLessons = published.filter((l) => completedLessonIds.has(l.id)).length;
    const assignments = (state.assignments as unknown as LearningAssignment[]).filter((a) => a.courseId === courseId);
    const submittedIds = new Set(
      (state.submissions as Array<Record<string, unknown>>)
        .filter((s) => s.studentId === studentId)
        .map((s) => String(s.assignmentId))
    );
    const completedAssignments = assignments.filter((a) => submittedIds.has(a.id)).length;
    const attendance = await this.listAttendance(courseId, studentId);
    const attended = attendance.filter((a) => a.status === 'PRESENT' || a.status === 'LATE' || a.status === 'REMOTE').length;
    const attendancePercentage = attendance.length ? Math.round((attended / attendance.length) * 10000) / 100 : 0;
    const completionPercentage = published.length ? Math.round((completedLessons / published.length) * 10000) / 100 : 0;
    const lastActivityAt = (state.lessonCompletions as Array<Record<string, unknown>>)
      .filter((c) => c.studentId === studentId)
      .map((c) => String(c.completedAt))
      .sort()
      .at(-1);
    return {
      courseId,
      studentId,
      completedLessons,
      totalLessons: published.length,
      completedAssignments,
      totalAssignments: assignments.length,
      attendancePercentage,
      completionPercentage,
      lastActivityAt,
    };
  }

  async createAssignment(input: {
    courseId: string;
    title: string;
    instructions: string;
    totalMarks: number;
    availableFrom: Date;
    dueDate: Date;
    allowLateSubmission: boolean;
    createdBy: string;
  }): Promise<LearningAssignment> {
    const assignment: LearningAssignment = {
      id: `asg-${randomUUID()}`,
      courseId: input.courseId,
      title: input.title,
      instructions: input.instructions,
      totalMarks: input.totalMarks,
      availableFrom: input.availableFrom.toISOString(),
      dueDate: input.dueDate.toISOString(),
      status: 'PUBLISHED',
      allowLateSubmission: input.allowLateSubmission,
    };
    (this.state().assignments as Array<Record<string, unknown>>).unshift({
      ...(assignment as unknown as Record<string, unknown>),
      createdBy: input.createdBy,
    });
    persist();
    return assignment;
  }
}
