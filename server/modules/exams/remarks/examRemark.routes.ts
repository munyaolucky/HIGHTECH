import crypto from 'node:crypto';
import { Router, type Request, type Response } from 'express';
import { getDb, saveDb } from '../../../data/store.ts';
import {
  requireAuth,
  requirePermission,
  requirePortalAuth,
  resolveSessionContextFromCookieHeader,
} from '../../../middleware/auth.ts';
import { STAFF_PERMISSIONS } from '../../staff/staff.permissions.ts';
import { resolveAcademicStudentIdentity } from '../../student/studentAcademic.routes.ts';
import { StudentAcademicHttpError } from '../../student/studentAcademic.service.ts';
import type { ExamRemarkRequestRecord } from './examRemark.types.ts';

export class ExamRemarkHttpError extends Error {
  statusCode: number;
  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
  }
}

function normalizeRegNo(value: string): string {
  return value.trim().toUpperCase().replace(/\s+/g, '');
}

function getRemarkRequests(): ExamRemarkRequestRecord[] {
  const store = getDb();
  if (!Array.isArray(store.examRemarkRequests)) {
    store.examRemarkRequests = [];
  }
  return store.examRemarkRequests;
}

function canManageRemarks(req: Request): boolean {
  const permissions = req.staffUser?.permissions ?? [];
  return (
    permissions.includes(STAFF_PERMISSIONS.RESULTS_MANAGE) ||
    permissions.includes(STAFF_PERMISSIONS.EXAM_MARKS_APPROVE)
  );
}

function handleError(res: Response, err: unknown): void {
  if (err instanceof ExamRemarkHttpError) {
    res.status(err.statusCode).json({ success: false, error: err.message });
    return;
  }
  if (err instanceof StudentAcademicHttpError) {
    res.status(err.statusCode).json({ success: false, error: err.message });
    return;
  }
  res.status(500).json({
    success: false,
    error: err instanceof Error ? err.message : 'Unexpected examination remark service error.',
  });
}

function findSubmissionOrThrow(resultId: string) {
  const store = getDb();
  const submission = store.certificationState.markingSubmissions.find((s) => s.id === resultId);
  if (!submission) {
    throw new ExamRemarkHttpError(404, 'Released examination result not found.');
  }
  return submission;
}

function assertStaffManageOrStudentOwner(req: Request, record: ExamRemarkRequestRecord): void {
  if (canManageRemarks(req) && req.staffUser) return;
  const portal = req.portalUser;
  if (
    portal &&
    portal.primaryRole.toUpperCase() === 'STUDENT' &&
    portal.registrationNumber &&
    normalizeRegNo(portal.registrationNumber) === normalizeRegNo(record.studentRegNo)
  ) {
    return;
  }
  throw new ExamRemarkHttpError(403, 'You do not have access to this remark request.');
}

export const examRemarkRoutes = Router();

async function resolveAnyAuth(req: Request, res: Response, next: () => void): Promise<void> {
  const { staffUser, portalUser } = await resolveSessionContextFromCookieHeader(req.headers.cookie);
  if (!staffUser && !portalUser) {
    res.status(401).json({ success: false, error: 'Authentication required.' });
    return;
  }
  req.staffUser = staffUser;
  req.portalUser = portalUser;
  next();
}

examRemarkRoutes.post('/', requirePortalAuth, (req, res) => {
  try {
    const identity = resolveAcademicStudentIdentity(req);
    const resultId = String(req.body?.resultId ?? '').trim();
    const reason = String(req.body?.reason ?? '').trim();
    if (!resultId) {
      throw new ExamRemarkHttpError(400, 'resultId is required.');
    }
    if (reason.length < 10) {
      throw new ExamRemarkHttpError(
        400,
        'Please explain your remark request in at least 10 characters (e.g. which questions you believe were mis-marked).'
      );
    }
    const submission = findSubmissionOrThrow(resultId);
    if (normalizeRegNo(submission.studentRegNo) !== normalizeRegNo(identity.studentRegNo)) {
      throw new ExamRemarkHttpError(403, 'You can only request a remark for your own released results.');
    }
    if (submission.moderationStatus !== 'RELEASED') {
      throw new ExamRemarkHttpError(400, 'Remarks can only be requested after results are officially released.');
    }
    const requests = getRemarkRequests();
    const pendingDuplicate = requests.find(
      (r) => r.markingSubmissionId === submission.id && r.status === 'PENDING'
    );
    if (pendingDuplicate) {
      throw new ExamRemarkHttpError(
        409,
        'A remark request for this result is already under review. You will be notified of the outcome.'
      );
    }

    const nowIso = new Date().toISOString();
    const record: ExamRemarkRequestRecord = {
      id: `rmk-${crypto.randomUUID().slice(0, 8)}`,
      markingSubmissionId: submission.id,
      examId: submission.examId,
      examTitle: submission.examTitle,
      moduleCode: submission.moduleCode,
      studentRegNo: submission.studentRegNo,
      studentName: submission.studentName,
      reason,
      grounds: typeof req.body?.grounds === 'string' && req.body.grounds.trim() ? req.body.grounds.trim() : undefined,
      status: 'PENDING',
      publishedScoreAtRequest: submission.objectiveScore + submission.manualScore,
      publishedTotalMarks: submission.totalMarks,
      decisionComment: null,
      amendedManualScore: null,
      decidedById: null,
      decidedByName: null,
      decidedAt: null,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    requests.unshift(record);
    saveDb(getDb());
    res.status(201).json({ success: true, data: record });
  } catch (err) {
    handleError(res, err);
  }
});

examRemarkRoutes.get('/', resolveAnyAuth, (req, res) => {
  try {
    const requests = getRemarkRequests();
    const portalRole = req.portalUser?.primaryRole?.toUpperCase();
    if (portalRole === 'STUDENT') {
      const identity = resolveAcademicStudentIdentity(req);
      const mine = requests.filter(
        (r) => normalizeRegNo(r.studentRegNo) === normalizeRegNo(identity.studentRegNo)
      );
      res.json({ success: true, data: mine });
      return;
    }
    if (!req.staffUser) {
      throw new ExamRemarkHttpError(401, 'Authentication required.');
    }
    if (!canManageRemarks(req)) {
      throw new ExamRemarkHttpError(403, 'Results permission required to review remark requests.');
    }
    const statusFilter = typeof req.query.status === 'string' ? req.query.status.trim().toUpperCase() : '';
    const visible = statusFilter
      ? requests.filter((r) => r.status === statusFilter)
      : requests;
    res.json({ success: true, data: visible });
  } catch (err) {
    handleError(res, err);
  }
});

examRemarkRoutes.get('/:id', resolveAnyAuth, (req, res) => {
  try {
    const record = getRemarkRequests().find((r) => r.id === String(req.params.id));
    if (!record) {
      throw new ExamRemarkHttpError(404, 'Remark request not found.');
    }
    assertStaffManageOrStudentOwner(req, record);
    res.json({ success: true, data: record });
  } catch (err) {
    handleError(res, err);
  }
});

examRemarkRoutes.post(
  '/:id/decide',
  requireAuth,
  requirePermission(STAFF_PERMISSIONS.RESULTS_MANAGE, STAFF_PERMISSIONS.EXAM_MARKS_APPROVE),
  (req, res) => {
    try {
      const store = getDb();
      const requests = getRemarkRequests();
      const record = requests.find((r) => r.id === String(req.params.id));
      if (!record) {
        throw new ExamRemarkHttpError(404, 'Remark request not found.');
      }
      if (record.status !== 'PENDING') {
        throw new ExamRemarkHttpError(
          409,
          `This remark request has already been decided (${record.status.toLowerCase()}).`
        );
      }
      const decision = String(req.body?.decision ?? '').trim().toUpperCase();
      const comment = String(req.body?.comment ?? '').trim();
      if (!['UPHOLD', 'AMEND'].includes(decision)) {
        throw new ExamRemarkHttpError(400, 'decision must be UPHOLD or AMEND.');
      }
      if (comment.length < 3) {
        throw new ExamRemarkHttpError(400, 'A decision comment for the student is required.');
      }

      const nowIso = new Date().toISOString();
      record.decisionComment = comment;
      record.decidedById = req.staffUser!.id;
      record.decidedByName = req.staffUser!.fullName;
      record.decidedAt = nowIso;
      record.updatedAt = nowIso;

      if (decision === 'UPHOLD') {
        record.status = 'UPHELD';
        record.amendedManualScore = null;
      } else {
        const amendedManualScore = Number(req.body?.amendedManualScore);
        const submission = findSubmissionOrThrow(record.markingSubmissionId);
        const maxManualScore = Math.max(0, submission.totalMarks - submission.objectiveScore);
        if (
          !Number.isFinite(amendedManualScore) ||
          amendedManualScore < 0 ||
          amendedManualScore > maxManualScore
        ) {
          throw new ExamRemarkHttpError(
            400,
            `amendedManualScore must be between 0 and ${maxManualScore} (total marks minus objective score).`
          );
        }
        submission.manualScore = amendedManualScore;
        submission.lecturerFeedback = [
          submission.lecturerFeedback?.trim(),
          `Remark review (${req.staffUser!.fullName}): ${comment}`,
        ]
          .filter(Boolean)
          .join('\n');
        record.status = 'AMENDED';
        record.amendedManualScore = amendedManualScore;
      }

      saveDb(store);
      res.json({ success: true, data: record });
    } catch (err) {
      handleError(res, err);
    }
  }
);

export default examRemarkRoutes;
