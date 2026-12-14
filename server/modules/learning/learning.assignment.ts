import crypto from "node:crypto";

export interface AssignmentRecord {
  id: string;
  courseId: string;
  title: string;
  totalMarks: number;
  availableFrom: Date;
  dueDate: Date;
  allowLateSubmission: boolean;
  status: "DRAFT" | "PUBLISHED" | "OPEN" | "CLOSED" | "MARKED";
}

export interface AssignmentFile {
  storageKey: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  checksum: string;
}

export interface AssignmentSubmission {
  id: string;
  assignmentId: string;
  studentId: string;
  submittedAt: Date;
  isLate: boolean;
  files: AssignmentFile[];
}

export interface AssignmentRepository {
  getAssignment(id: string): Promise<AssignmentRecord | null>;
  isEnrolled(studentId: string, courseId: string): Promise<boolean>;
  getSubmission(assignmentId: string, studentId: string): Promise<AssignmentSubmission | null>;
  createSubmission(input: { id: string; assignmentId: string; studentId: string; submittedAt: Date; isLate: boolean; files: AssignmentFile[] }): Promise<AssignmentSubmission>;
  saveAudit(input: { actorId: string; action: string; entityId: string; details: Record<string, unknown> }): Promise<void>;
}

export interface AssignmentFileStorage {
  upload(input: { originalName: string; mimeType: string; bytes: Buffer }): Promise<{ storageKey: string }>;
  delete(storageKey: string): Promise<void>;
}

const ALLOWED_TYPES = new Set([
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "image/jpeg",
  "image/png",
  "text/plain",
]);

const MAX_FILE_SIZE = 20 * 1024 * 1024;
const MAX_FILES = 5;

export class AssignmentSubmissionService {
  constructor(private readonly repository: AssignmentRepository, private readonly storage: AssignmentFileStorage) {}

  async submit(student: { id: string; role: string }, assignmentId: string, uploads: Array<{ originalName: string; mimeType: string; bytes: Buffer }>) {
    if (student.role !== "STUDENT") throw new Error("Only students can submit assignments.");
    if (!Array.isArray(uploads) || uploads.length === 0 || uploads.length > MAX_FILES) {
      throw new Error(`Submit between 1 and ${MAX_FILES} files.`);
    }
    const assignment = await this.repository.getAssignment(assignmentId);
    if (!assignment) throw new Error("Assignment not found.");
    if (assignment.status === "DRAFT" || assignment.status === "CLOSED" || assignment.status === "MARKED") {
      throw new Error("This assignment is not accepting submissions.");
    }
    const now = new Date();
    if (now < assignment.availableFrom) throw new Error("The assignment is not yet available.");
    const isLate = now > assignment.dueDate;
    if (isLate && !assignment.allowLateSubmission) throw new Error("The submission deadline has passed.");
    const enrolled = await this.repository.isEnrolled(student.id, assignment.courseId);
    if (!enrolled) throw new Error("You are not enrolled in this course.");
    const existing = await this.repository.getSubmission(assignmentId, student.id);
    if (existing) throw new Error("A submission already exists. Use the resubmission process if permitted.");

    const uploaded: AssignmentFile[] = [];
    try {
      for (const file of uploads) {
        if (!file.bytes || file.bytes.length === 0) throw new Error("An uploaded file is empty.");
        if (file.bytes.length > MAX_FILE_SIZE) throw new Error("An uploaded file exceeds 20 MB.");
        if (!ALLOWED_TYPES.has(file.mimeType)) throw new Error("Unsupported assignment file type.");
        const checksum = crypto.createHash("sha256").update(file.bytes).digest("hex");
        const saved = await this.storage.upload({ originalName: file.originalName, mimeType: file.mimeType, bytes: file.bytes });
        uploaded.push({ storageKey: saved.storageKey, originalName: file.originalName, mimeType: file.mimeType, sizeBytes: file.bytes.length, checksum });
      }
      const submission = await this.repository.createSubmission({
        id: crypto.randomUUID(),
        assignmentId,
        studentId: student.id,
        submittedAt: now,
        isLate,
        files: uploaded,
      });
      await this.repository.saveAudit({ actorId: student.id, action: "ASSIGNMENT_SUBMITTED", entityId: submission.id, details: { assignmentId, fileCount: uploaded.length, isLate } });
      return submission;
    } catch (error) {
      await Promise.allSettled(uploaded.map((file) => this.storage.delete(file.storageKey)));
      throw error;
    }
  }
}
