import { Router, type NextFunction, type Request, type Response } from 'express';
import { requireAuth, requirePortalAuth } from '../../middleware/auth.ts';
import { STAFF_PERMISSIONS } from '../staff/staff.permissions.ts';
import {
  AnalyticsError,
  academicAnalyticsService,
} from './academicAnalytics.service.ts';

export const analyticsRoutes = Router();

function requireStaffAnalyticsPerm(permission: string) {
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

function handleAnalyticsError(res: Response, err: unknown) {
  if (err instanceof AnalyticsError) {
    res.status(err.statusCode).json({ success: false, error: err.message });
    return;
  }
  res.status(500).json({
    success: false,
    error: err instanceof Error ? err.message : 'Analytics query failed.',
  });
}

analyticsRoutes.get(
  '/exams/overview',
  requireAuth,
  requireStaffAnalyticsPerm(STAFF_PERMISSIONS.ANALYTICS_EXAMS_VIEW),
  (req, res) => {
    try {
      const data = academicAnalyticsService.getExamsOverview({
        examCode: typeof req.query.examCode === 'string' ? req.query.examCode : undefined,
        departmentId:
          typeof req.query.departmentId === 'string' ? req.query.departmentId : undefined,
        term: typeof req.query.term === 'string' ? req.query.term : undefined,
      });
      res.json({ success: true, data });
    } catch (err) {
      handleAnalyticsError(res, err);
    }
  }
);

analyticsRoutes.get(
  '/questions',
  requireAuth,
  requireStaffAnalyticsPerm(STAFF_PERMISSIONS.ANALYTICS_QUESTIONS_VIEW),
  (_req, res) => {
    try {
      res.json({ success: true, data: academicAnalyticsService.getQuestionAnalytics() });
    } catch (err) {
      handleAnalyticsError(res, err);
    }
  }
);

analyticsRoutes.get(
  '/departments',
  requireAuth,
  requireStaffAnalyticsPerm(STAFF_PERMISSIONS.ANALYTICS_EXAMS_VIEW),
  (_req, res) => {
    try {
      res.json({ success: true, data: academicAnalyticsService.getDepartmentTermSummary() });
    } catch (err) {
      handleAnalyticsError(res, err);
    }
  }
);

// Student self-service academic summary (strictly their own official marks & skills)
analyticsRoutes.get('/students/me', requirePortalAuth, (req, res) => {
  try {
    const data = academicAnalyticsService.getStudentPerformanceSummary(
      req.portalUser!.registrationNumber || ''
    );
    res.json({ success: true, data });
  } catch (err) {
    handleAnalyticsError(res, err);
  }
});

analyticsRoutes.get(
  '/students/:studentId',
  requireAuth,
  requireStaffAnalyticsPerm(STAFF_PERMISSIONS.ANALYTICS_STUDENTS_VIEW),
  (req, res) => {
    try {
      const data = academicAnalyticsService.getStudentPerformanceSummary(req.params.studentId);
      res.json({ success: true, data });
    } catch (err) {
      handleAnalyticsError(res, err);
    }
  }
);

analyticsRoutes.get(
  '/export',
  requireAuth,
  requireStaffAnalyticsPerm(STAFF_PERMISSIONS.ANALYTICS_REPORTS_EXPORT),
  (req, res) => {
    try {
      const format = req.query.format === 'json' ? 'json' : 'csv';
      const exported = academicAnalyticsService.exportAnalyticsReport(
        {
          id: req.staffUser!.id,
          fullName: req.staffUser!.fullName,
          role: req.staffUser!.role,
        },
        format
      );
      res.setHeader('Content-Type', exported.contentType);
      res.setHeader('Content-Disposition', `attachment; filename="${exported.filename}"`);
      res.send(exported.body);
    } catch (err) {
      handleAnalyticsError(res, err);
    }
  }
);
