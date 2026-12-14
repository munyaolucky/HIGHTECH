import { Router, type Request, type Response } from 'express';
import {
  requireAuth,
  requirePermission,
  requirePortalAuth,
} from '../../../middleware/auth.ts';
import { STAFF_PERMISSIONS } from '../../staff/staff.permissions.ts';
import {
  ExamTimetableHttpError,
  examTimetableService,
  type ExamTimetableActor,
} from './examTimetable.service.ts';

const router = Router();

function handleError(res: Response, err: unknown): void {
  if (err instanceof ExamTimetableHttpError) {
    res.status(err.statusCode).json({
      success: false,
      error: err.message,
      ...(err.details ? { details: err.details } : {}),
    });
    return;
  }
  const message =
    err instanceof Error ? err.message : 'Unexpected examination timetabling error.';
  res.status(500).json({ success: false, error: message });
}

function getActor(req: Request): ExamTimetableActor {
  if (!req.staffUser) {
    throw new ExamTimetableHttpError(401, 'Staff session required for timetabling actions.');
  }
  return {
    id: req.staffUser.id,
    name: req.staffUser.fullName,
    role: req.staffUser.role,
    canManageExams: (req.staffUser.permissions ?? []).includes(
      STAFF_PERMISSIONS.EXAMINATIONS_MANAGE
    ),
  };
}

// ============================================================================
// STUDENT & INVIGILATOR PERSONAL SCHEDULE LOOKUP (PUBLISHED TIMETABLE ONLY)
// ============================================================================
router.get('/my-schedule', requirePortalAuth, (req: Request, res: Response) => {
  try {
    if (req.portalUser?.primaryRole?.toUpperCase() === 'STUDENT' && !req.staffUser) {
      const regNo = req.portalUser.registrationNumber?.trim();
      if (!regNo) {
        res.status(403).json({
          success: false,
          error: 'No student registration number is linked to this account.',
        });
        return;
      }
      const data = examTimetableService.getPublishedScheduleForStudent(regNo);
      res.json({ success: true, data });
      return;
    }

    if (req.staffUser) {
      const data = examTimetableService.getPublishedScheduleForStaff(req.staffUser.id);
      res.json({ success: true, data });
      return;
    }

    res.status(403).json({
      success: false,
      error: 'Authentication required to access examination schedules.',
    });
  } catch (err) {
    handleError(res, err);
  }
});

// ============================================================================
// STAFF TIMETABLING ENDPOINTS (/api/exams/timetable)
// ============================================================================
router.use(requireAuth);

router.get(
  '/overview',
  requirePermission(
    STAFF_PERMISSIONS.EXAMINATIONS_MANAGE,
    STAFF_PERMISSIONS.ACADEMICS_VIEW,
    STAFF_PERMISSIONS.INVIGILATE_SESSIONS,
    STAFF_PERMISSIONS.TEACHING_REPORTS_VIEW
  ),
  async (_req, res) => {
    try {
      const data = await examTimetableService.getOverviewPayload();
      res.json({ success: true, data });
    } catch (err) {
      handleError(res, err);
    }
  }
);

router.get(
  '/registrations',
  requirePermission(
    STAFF_PERMISSIONS.EXAMINATIONS_MANAGE,
    STAFF_PERMISSIONS.ACADEMICS_VIEW,
    STAFF_PERMISSIONS.STUDENTS_VIEW
  ),
  async (req, res) => {
    try {
      const data = await examTimetableService.listCourseRegistrations({
        academicPeriodId: typeof req.query.academicPeriodId === 'string' ? req.query.academicPeriodId : undefined,
        campusId: typeof req.query.campusId === 'string' ? req.query.campusId : undefined,
      });
      res.json({ success: true, data });
    } catch (err) {
      handleError(res, err);
    }
  }
);

router.post(
  '/registrations',
  requirePermission(
    STAFF_PERMISSIONS.EXAMINATIONS_MANAGE,
    STAFF_PERMISSIONS.REGISTRATION_MANAGE
  ),
  async (req, res) => {
    try {
      const record = await examTimetableService.registerStudentUnit(
        req.body || {},
        getActor(req)
      );
      res.status(201).json({ success: true, data: record });
    } catch (err) {
      handleError(res, err);
    }
  }
);

router.get(
  '/venues',
  requirePermission(
    STAFF_PERMISSIONS.EXAMINATIONS_MANAGE,
    STAFF_PERMISSIONS.ACADEMICS_VIEW
  ),
  (_req, res) => {
    try {
      res.json({ success: true, data: examTimetableService.listVenues() });
    } catch (err) {
      handleError(res, err);
    }
  }
);

router.post(
  '/venues',
  requirePermission(STAFF_PERMISSIONS.EXAMINATIONS_MANAGE),
  (req, res) => {
    try {
      const venue = examTimetableService.createVenue(req.body || {}, getActor(req));
      res.status(201).json({ success: true, data: venue });
    } catch (err) {
      handleError(res, err);
    }
  }
);

router.post(
  '/generate',
  requirePermission(STAFF_PERMISSIONS.EXAMINATIONS_MANAGE),
  async (req, res) => {
    try {
      const run = await examTimetableService.generateTimetableRun(
        req.body || {},
        getActor(req)
      );
      res.status(201).json({ success: true, data: run });
    } catch (err) {
      handleError(res, err);
    }
  }
);

router.patch(
  '/runs/:runId/sessions/:sessionId',
  requirePermission(STAFF_PERMISSIONS.EXAMINATIONS_MANAGE),
  (req, res) => {
    try {
      const run = examTimetableService.reassignSession(
        String(req.params.runId),
        String(req.params.sessionId),
        req.body || {},
        getActor(req)
      );
      res.json({ success: true, data: run });
    } catch (err) {
      handleError(res, err);
    }
  }
);

router.get(
  '/runs/:runId/sessions/:sessionId/attendance',
  (req, res) => {
    try {
      const data = examTimetableService.getSessionAttendance(
        String(req.params.runId),
        String(req.params.sessionId),
        getActor(req)
      );
      res.json({ success: true, data });
    } catch (err) {
      handleError(res, err);
    }
  }
);

router.post(
  '/runs/:runId/sessions/:sessionId/attendance',
  (req, res) => {
    try {
      const action = String(req.body?.action ?? '').trim().toUpperCase();
      if (!['CHECK_IN', 'MARK_ABSENT', 'COLLECT_SCRIPT'].includes(action)) {
        handleError(
          res,
          new ExamTimetableHttpError(400, 'action must be CHECK_IN, MARK_ABSENT, or COLLECT_SCRIPT.')
        );
        return;
      }
      const data = examTimetableService.recordCandidateAttendance(
        String(req.params.runId),
        String(req.params.sessionId),
        {
          studentRegNo: String(req.body?.studentRegNo ?? ''),
          action: action as 'CHECK_IN' | 'MARK_ABSENT' | 'COLLECT_SCRIPT',
          idVerified: req.body?.idVerified === true,
          note: typeof req.body?.note === 'string' ? req.body.note : undefined,
        },
        getActor(req)
      );
      res.json({ success: true, data });
    } catch (err) {
      handleError(res, err);
    }
  }
);

router.post(
  '/runs/:runId/publish',
  requirePermission(
    STAFF_PERMISSIONS.EXAMINATIONS_MANAGE,
    STAFF_PERMISSIONS.EXAM_RESULTS_APPROVE,
    STAFF_PERMISSIONS.RESULTS_APPROVE
  ),
  (req, res) => {
    try {
      const run = examTimetableService.publishTimetableRun(
        String(req.params.runId),
        getActor(req)
      );
      res.json({ success: true, data: run });
    } catch (err) {
      handleError(res, err);
    }
  }
);

router.get(
  '/runs/:runId/export.csv',
  requirePermission(
    STAFF_PERMISSIONS.EXAMINATIONS_MANAGE,
    STAFF_PERMISSIONS.ACADEMICS_VIEW,
    STAFF_PERMISSIONS.REPORTS_EXPORT
  ),
  (req, res) => {
    try {
      const exported = examTimetableService.exportRunCsv(String(req.params.runId));
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${exported.fileName}"`);
      res.send(exported.csv);
    } catch (err) {
      handleError(res, err);
    }
  }
);

export default router;
