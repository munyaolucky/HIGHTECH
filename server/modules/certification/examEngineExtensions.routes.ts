import { Router, type NextFunction, type Request, type Response } from 'express';
import { requireAuth, requirePortalAuth } from '../../middleware/auth.ts';
import { STAFF_PERMISSIONS } from '../staff/staff.permissions.ts';
import {
  ExamEngineError,
  examEngineExtensionsService,
  type ExamActor,
} from './examEngineExtensions.service.ts';

export const examEngineExtensionsRoutes = Router();

function getExamActor(req: Request): ExamActor {
  if (req.portalUser) {
    return {
      id: req.portalUser.uid,
      fullName: req.portalUser.fullName,
      role: 'STUDENT',
      registrationNumber: req.portalUser.registrationNumber || undefined,
    };
  }
  if (req.staffUser) {
    return {
      id: req.staffUser.id,
      fullName: req.staffUser.fullName,
      role: req.staffUser.role,
      permissions: req.staffUser.permissions,
    };
  }
  throw new ExamEngineError(401, 'Authentication required.');
}

function requireStaffPerm(permission: string) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.staffUser) {
      res.status(401).json({ success: false, error: 'Staff authentication required.' });
      return;
    }
    if (!req.staffUser.permissions.includes(permission)) {
      res.status(403).json({
        success: false,
        error: `Access denied. Requires ${permission} permission.`,
      });
      return;
    }
    next();
  };
}

function handleExamError(res: Response, err: unknown) {
  if (err instanceof ExamEngineError) {
    res.status(err.statusCode).json({ success: false, error: err.message });
    return;
  }
  res.status(500).json({
    success: false,
    error: err instanceof Error ? err.message : 'Examination operation failed.',
  });
}

// Candidate paper snapshot (student or staff preview)
examEngineExtensionsRoutes.post('/candidate/paper-snapshot', requirePortalAuth, (req, res) => {
  try {
    const snap = examEngineExtensionsService.buildCandidatePaper(getExamActor(req), req.body || {});
    res.json({ success: true, data: snap });
  } catch (err) {
    handleExamError(res, err);
  }
});

// Candidate practical tasks
examEngineExtensionsRoutes.post('/candidate/practical/start', requirePortalAuth, (req, res) => {
  try {
    const data = examEngineExtensionsService.startPracticalTask(getExamActor(req), req.body || {});
    res.json({ success: true, data });
  } catch (err) {
    handleExamError(res, err);
  }
});

examEngineExtensionsRoutes.post('/candidate/practical/submit', requirePortalAuth, (req, res) => {
  try {
    const record = examEngineExtensionsService.submitPracticalTask(getExamActor(req), req.body || {});
    res.status(201).json({ success: true, data: record });
  } catch (err) {
    handleExamError(res, err);
  }
});

examEngineExtensionsRoutes.get('/candidate/practical/submissions', requirePortalAuth, (req, res) => {
  try {
    const rows = examEngineExtensionsService.listPracticalSubmissions({
      studentRegNo: req.portalUser!.registrationNumber || undefined,
      examSessionId: typeof req.query.examSessionId === 'string' ? req.query.examSessionId : undefined,
    });
    res.json({ success: true, data: rows });
  } catch (err) {
    handleExamError(res, err);
  }
});

// Staff practical review
examEngineExtensionsRoutes.get(
  '/practical/submissions',
  requireAuth,
  requireStaffPerm(STAFF_PERMISSIONS.EXAM_MARK),
  (req, res) => {
    try {
      const rows = examEngineExtensionsService.listPracticalSubmissions({
        studentRegNo: typeof req.query.studentRegNo === 'string' ? req.query.studentRegNo : undefined,
        examSessionId: typeof req.query.examSessionId === 'string' ? req.query.examSessionId : undefined,
      });
      res.json({ success: true, data: rows });
    } catch (err) {
      handleExamError(res, err);
    }
  }
);

examEngineExtensionsRoutes.post(
  '/practical/submissions/:submissionId/review',
  requireAuth,
  requireStaffPerm(STAFF_PERMISSIONS.EXAM_MARK),
  (req, res) => {
    try {
      const updated = examEngineExtensionsService.reviewPracticalTask(
        getExamActor(req),
        req.params.submissionId,
        req.body || {}
      );
      res.json({ success: true, data: updated });
    } catch (err) {
      handleExamError(res, err);
    }
  }
);

// Supervisor live monitor counts & controlled termination
examEngineExtensionsRoutes.get(
  '/invigilator/sessions/:sessionId/monitor',
  requireAuth,
  requireStaffPerm(STAFF_PERMISSIONS.INVIGILATE_SESSIONS),
  (req, res) => {
    try {
      const data = examEngineExtensionsService.getSupervisorSessionMonitor(req.params.sessionId);
      res.json({ success: true, data });
    } catch (err) {
      handleExamError(res, err);
    }
  }
);

examEngineExtensionsRoutes.post(
  '/invigilator/sessions/:sessionId/terminate',
  requireAuth,
  requireStaffPerm(STAFF_PERMISSIONS.INVIGILATE_SESSIONS),
  (req, res) => {
    try {
      const data = examEngineExtensionsService.terminateCandidateSessionControlled(
        getExamActor(req),
        req.params.sessionId,
        String(req.body?.studentRegNo || ''),
        String(req.body?.reason || '')
      );
      res.json({ success: true, data });
    } catch (err) {
      handleExamError(res, err);
    }
  }
);

// Rubrics, multi-round marking, moderation & separation-of-duties release
examEngineExtensionsRoutes.get(
  '/marking/rubrics',
  requireAuth,
  requireStaffPerm(STAFF_PERMISSIONS.EXAM_MARK),
  (req, res) => {
    try {
      const rows = examEngineExtensionsService.listMarkingRubrics(
        typeof req.query.examId === 'string' ? req.query.examId : undefined
      );
      res.json({ success: true, data: rows });
    } catch (err) {
      handleExamError(res, err);
    }
  }
);

examEngineExtensionsRoutes.post(
  '/marking/rubrics',
  requireAuth,
  requireStaffPerm(STAFF_PERMISSIONS.EXAMINATIONS_MANAGE),
  (req, res) => {
    try {
      const rubric = examEngineExtensionsService.createMarkingRubric(
        getExamActor(req),
        req.body || {}
      );
      res.status(201).json({ success: true, data: rubric });
    } catch (err) {
      handleExamError(res, err);
    }
  }
);

examEngineExtensionsRoutes.get(
  '/marking/records',
  requireAuth,
  requireStaffPerm(STAFF_PERMISSIONS.EXAM_MARK),
  (req, res) => {
    try {
      const data = examEngineExtensionsService.listMarkingRecords(
        typeof req.query.markingSubmissionId === 'string'
          ? req.query.markingSubmissionId
          : undefined
      );
      res.json({ success: true, data });
    } catch (err) {
      handleExamError(res, err);
    }
  }
);

examEngineExtensionsRoutes.get(
  '/marking/:markingSubmissionId/compare',
  requireAuth,
  requireStaffPerm(STAFF_PERMISSIONS.EXAM_MODERATE),
  (req, res) => {
    try {
      const data = examEngineExtensionsService.compareMarkingRounds(
        req.params.markingSubmissionId
      );
      res.json({ success: true, data });
    } catch (err) {
      handleExamError(res, err);
    }
  }
);

examEngineExtensionsRoutes.post(
  '/marking/records',
  requireAuth,
  requireStaffPerm(STAFF_PERMISSIONS.EXAM_MARK),
  (req, res) => {
    try {
      const rec = examEngineExtensionsService.saveExamMark(getExamActor(req), req.body || {});
      res.status(201).json({ success: true, data: rec });
    } catch (err) {
      handleExamError(res, err);
    }
  }
);

examEngineExtensionsRoutes.post(
  '/marking/moderate',
  requireAuth,
  requireStaffPerm(STAFF_PERMISSIONS.EXAM_MODERATE),
  (req, res) => {
    try {
      const data = examEngineExtensionsService.moderateExamMark(getExamActor(req), req.body || {});
      res.json({ success: true, data });
    } catch (err) {
      handleExamError(res, err);
    }
  }
);

examEngineExtensionsRoutes.post(
  '/marking/records/:markingRecordId/approve',
  requireAuth,
  requireStaffPerm(STAFF_PERMISSIONS.EXAM_MARKS_APPROVE),
  (req, res) => {
    try {
      const rec = examEngineExtensionsService.approveExamMark(
        getExamActor(req),
        req.params.markingRecordId
      );
      res.json({ success: true, data: rec });
    } catch (err) {
      handleExamError(res, err);
    }
  }
);

examEngineExtensionsRoutes.post(
  '/results/:markingSubmissionId/approve',
  requireAuth,
  requireStaffPerm(STAFF_PERMISSIONS.EXAM_RESULTS_APPROVE),
  (req, res) => {
    try {
      const dec = examEngineExtensionsService.approveExamResult(
        getExamActor(req),
        req.params.markingSubmissionId
      );
      res.json({ success: true, data: dec });
    } catch (err) {
      handleExamError(res, err);
    }
  }
);

examEngineExtensionsRoutes.post(
  '/results/:markingSubmissionId/release',
  requireAuth,
  requireStaffPerm(STAFF_PERMISSIONS.EXAM_RESULTS_RELEASE),
  (req, res) => {
    try {
      const dec = examEngineExtensionsService.releaseExamResult(
        getExamActor(req),
        req.params.markingSubmissionId
      );
      res.json({ success: true, data: dec });
    } catch (err) {
      handleExamError(res, err);
    }
  }
);
