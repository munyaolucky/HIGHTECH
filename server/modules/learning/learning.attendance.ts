import crypto from "node:crypto";

export interface AttendanceSession {
  id: string;
  courseId: string;
  startsAt: Date;
  endsAt: Date;
  attendanceOpensAt: Date;
  attendanceClosesAt: Date;
  status: "SCHEDULED" | "OPEN" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED";
}

export interface AttendanceCodeRecord {
  sessionId: string;
  codeHash: string;
  expiresAt: Date;
  createdBy: string;
}

export interface AttendanceRepository {
  getSession(sessionId: string): Promise<AttendanceSession | null>;
  saveAttendanceCode(record: AttendanceCodeRecord): Promise<void>;
  getAttendanceCode(sessionId: string): Promise<AttendanceCodeRecord | null>;
  deleteAttendanceCode(sessionId: string): Promise<void>;
  isEnrolled(studentId: string, courseId: string): Promise<boolean>;
  getAttendance(studentId: string, sessionId: string): Promise<{ id: string } | null>;
  createCheckIn(input: { studentId: string; sessionId: string; status: "PRESENT" | "LATE"; checkedInAt: Date }): Promise<{ id: string }>;
  recordAudit(input: { actorId: string; action: string; entityId: string; details: Record<string, unknown> }): Promise<void>;
}

export class AttendanceCodeService {
  constructor(private readonly repository: AttendanceRepository, private readonly secret: string) {
    if (secret.length < 32) throw new Error("Attendance signing secret must contain at least 32 characters.");
  }

  private hash(sessionId: string, code: string): string {
    return crypto.createHmac("sha256", this.secret).update(`${sessionId}:${code}`).digest("hex");
  }

  private safeEqual(left: string, right: string): boolean {
    const a = Buffer.from(left, "hex");
    const b = Buffer.from(right, "hex");
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  }

  async openAttendance(actor: { id: string; role: string }, sessionId: string) {
    if (!["LECTURER", "HOD", "REGISTRAR"].includes(actor.role)) {
      throw new Error("Attendance management permission required.");
    }
    const session = await this.repository.getSession(sessionId);
    if (!session) throw new Error("Class session not found.");
    if (session.status === "CANCELLED" || session.status === "COMPLETED") {
      throw new Error("This session cannot accept attendance.");
    }
    const now = new Date();
    if (now < session.attendanceOpensAt) throw new Error("Attendance has not opened yet.");
    if (now > session.attendanceClosesAt) throw new Error("The attendance period has expired.");
    const code = crypto.randomBytes(5).toString("hex").toUpperCase();
    const expiresAt = new Date(Math.min(now.getTime() + 5 * 60 * 1000, session.attendanceClosesAt.getTime()));
    await this.repository.saveAttendanceCode({ sessionId, codeHash: this.hash(sessionId, code), expiresAt, createdBy: actor.id });
    await this.repository.recordAudit({ actorId: actor.id, action: "ATTENDANCE_CODE_CREATED", entityId: sessionId, details: { expiresAt: expiresAt.toISOString() } });
    return { sessionId, code, expiresAt: expiresAt.toISOString(), validitySeconds: Math.floor((expiresAt.getTime() - now.getTime()) / 1000) };
  }

  async checkIn(student: { id: string; role: string }, sessionId: string, submittedCode: string) {
    if (student.role !== "STUDENT") throw new Error("Student account required.");
    if (!/^[A-F0-9]{10}$/i.test(submittedCode)) throw new Error("Invalid attendance code.");
    const session = await this.repository.getSession(sessionId);
    if (!session) throw new Error("Class session not found.");
    const now = new Date();
    if (now < session.attendanceOpensAt || now > session.attendanceClosesAt) {
      throw new Error("Attendance is not currently available.");
    }
    const enrolled = await this.repository.isEnrolled(student.id, session.courseId);
    if (!enrolled) throw new Error("You are not enrolled in this course.");
    const existing = await this.repository.getAttendance(student.id, sessionId);
    if (existing) throw new Error("Attendance has already been submitted.");
    const record = await this.repository.getAttendanceCode(sessionId);
    if (!record || record.expiresAt.getTime() < now.getTime()) throw new Error("Attendance code has expired.");
    const expected = record.codeHash;
    const supplied = this.hash(sessionId, submittedCode);
    if (!this.safeEqual(expected, supplied)) throw new Error("Incorrect attendance code.");
    const status = now.getTime() > session.startsAt.getTime() + 10 * 60 * 1000 ? "LATE" : "PRESENT";
    const attendance = await this.repository.createCheckIn({ studentId: student.id, sessionId, status, checkedInAt: now });
    await this.repository.recordAudit({ actorId: student.id, action: "STUDENT_ATTENDANCE_CHECK_IN", entityId: attendance.id, details: { sessionId, status } });
    return { attendanceId: attendance.id, sessionId, status, checkedInAt: now.toISOString() };
  }
}
