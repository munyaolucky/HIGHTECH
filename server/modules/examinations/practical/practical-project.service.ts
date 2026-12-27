import crypto from 'node:crypto';
import {
  validateCreateTask,
  validateSubmission,
  type CreatePracticalTaskInput,
  type CreateSubmissionInput,
  type ProjectSubmissionType,
} from './practical-project.validation.ts';

export interface ProjectActor {
  id: string;
  fullName?: string;
  role: string;
}

export interface ProjectTask {
  id: string;
  assessmentId: string;
  title: string;
  instructions: string;
  submissionType: ProjectSubmissionType;
  maximumFileSizeMb: number;
  allowedExtensions: string[];
  maximumMarks: number;
  dueAt?: string;
  sequenceNumber: number;
  createdBy: string;
  createdAt: string;
}

export type ProjectSubmissionStatus =
  | 'DRAFT'
  | 'SUBMITTED'
  | 'UNDER_REVIEW'
  | 'RETURNED'
  | 'RESUBMITTED'
  | 'ASSESSED'
  | 'WITHDRAWN';

export interface ProjectSubmissionVersion {
  id: string;
  submissionId: string;
  versionNumber: number;
  contentSnapshot?: string;
  urlSnapshot?: string;
  changeDescription?: string;
  submittedBy: string;
  submittedAt: string;
}

export interface ProjectSubmission {
  id: string;
  taskId: string;
  studentId: string;
  studentName?: string;
  submissionStatus: ProjectSubmissionStatus;
  submissionText?: string;
  submissionUrl?: string;
  latestVersion: number;
  submittedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectReview {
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
  createdAt: string;
}

export type ServiceResult<T> =
  | { ok: true; value: T }
  | { ok: false; status: number; errors: string[] };

export function buildProjectTask(
  input: CreatePracticalTaskInput,
  actor: ProjectActor
): ServiceResult<ProjectTask> {
  const errors = validateCreateTask(input);
  if (errors.length > 0) {
    return { ok: false, status: 400, errors };
  }
  return {
    ok: true,
    value: {
      id: crypto.randomUUID(),
      assessmentId: input.assessmentId,
      title: input.title.trim(),
      instructions: input.instructions.trim(),
      submissionType: input.submissionType,
      maximumFileSizeMb: input.maximumFileSizeMb,
      allowedExtensions: (input.allowedExtensions ?? []).map((e) =>
        e.toLowerCase().replace(/^\./, '').trim()
      ),
      maximumMarks: input.maximumMarks,
      dueAt: input.dueAt ? new Date(input.dueAt).toISOString() : undefined,
      sequenceNumber: input.sequenceNumber,
      createdBy: actor.id,
      createdAt: new Date().toISOString(),
    },
  };
}

export function applyProjectSubmission(
  task: ProjectTask,
  existing: ProjectSubmission | undefined,
  input: CreateSubmissionInput,
  actor: ProjectActor
): ServiceResult<{ submission: ProjectSubmission; version: ProjectSubmissionVersion }> {
  if (existing && existing.studentId !== actor.id) {
    return {
      ok: false,
      status: 403,
      errors: ['You may only submit or revise your own practical project.'],
    };
  }

  const errors = validateSubmission(input);
  if (errors.length > 0) {
    return { ok: false, status: 400, errors };
  }

  if (existing && existing.submissionStatus === 'ASSESSED') {
    return {
      ok: false,
      status: 409,
      errors: ['Assessed submissions cannot be overwritten without assessor return.'],
    };
  }

  const now = new Date().toISOString();
  const nextVersion = (existing?.latestVersion ?? 0) + 1;
  const status: ProjectSubmissionStatus = existing ? 'RESUBMITTED' : 'SUBMITTED';

  const submission: ProjectSubmission = existing
    ? {
        ...existing,
        submissionStatus: status,
        submissionText: input.content?.trim(),
        submissionUrl: input.url?.trim(),
        latestVersion: nextVersion,
        submittedAt: now,
        updatedAt: now,
      }
    : {
        id: crypto.randomUUID(),
        taskId: task.id,
        studentId: actor.id,
        studentName: actor.fullName,
        submissionStatus: status,
        submissionText: input.content?.trim(),
        submissionUrl: input.url?.trim(),
        latestVersion: nextVersion,
        submittedAt: now,
        createdAt: now,
        updatedAt: now,
      };

  const version: ProjectSubmissionVersion = {
    id: crypto.randomUUID(),
    submissionId: submission.id,
    versionNumber: nextVersion,
    contentSnapshot: input.content?.trim(),
    urlSnapshot: input.url?.trim(),
    changeDescription: input.changeDescription?.trim() || `Submission version ${nextVersion}`,
    submittedBy: actor.id,
    submittedAt: now,
  };

  return { ok: true, value: { submission, version } };
}

export function buildProjectReview(
  submission: ProjectSubmission,
  version: ProjectSubmissionVersion,
  task: ProjectTask,
  input: {
    reviewStatus: ProjectReview['reviewStatus'];
    marksAwarded: number | null;
    feedback: string;
  },
  actor: ProjectActor
): ServiceResult<{ review: ProjectReview; nextSubmissionStatus: ProjectSubmissionStatus }> {
  if (submission.studentId === actor.id) {
    return {
      ok: false,
      status: 403,
      errors: ['Self-assessment of your own practical submission is not permitted.'],
    };
  }

  if (
    input.marksAwarded !== null &&
    (!Number.isFinite(input.marksAwarded) ||
      input.marksAwarded < 0 ||
      input.marksAwarded > task.maximumMarks)
  ) {
    return {
      ok: false,
      status: 400,
      errors: [`Awarded marks must be between 0 and ${task.maximumMarks}.`],
    };
  }

  if (!input.feedback.trim()) {
    return {
      ok: false,
      status: 400,
      errors: ['Assessor feedback is required when reviewing a submission.'],
    };
  }

  const now = new Date().toISOString();
  const review: ProjectReview = {
    id: crypto.randomUUID(),
    submissionId: submission.id,
    versionId: version.id,
    assessorId: actor.id,
    assessorName: actor.fullName,
    reviewStatus: input.reviewStatus,
    marksAwarded: input.marksAwarded,
    maximumMarks: task.maximumMarks,
    feedback: input.feedback.trim().slice(0, 5000),
    reviewedAt: now,
    createdAt: now,
  };

  const nextSubmissionStatus: ProjectSubmissionStatus =
    input.reviewStatus === 'RETURNED'
      ? 'RETURNED'
      : input.reviewStatus === 'COMPLETED'
      ? 'ASSESSED'
      : 'UNDER_REVIEW';

  return { ok: true, value: { review, nextSubmissionStatus } };
}
