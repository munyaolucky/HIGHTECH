import { Router, type NextFunction, type Request, type Response } from 'express';
import { requireAuth, requirePortalAuth } from '../../middleware/auth.ts';
import { STAFF_PERMISSIONS } from '../staff/staff.permissions.ts';
import {
  InterventionError,
  academicInterventionsService,
  type InterventionActor,
} from './academicInterventions.service.ts';
import { taskCentreService, TaskCentreError } from '../tasks/taskCentre.service.ts';

export const interventionsRoutes = Router();

function getActor(req: Request): InterventionActor {
  if (req.staffUser) {
    return {
      id: req.staffUser.id,
      fullName: req.staffUser.fullName,
      role: req.staffUser.role,
      email: req.staffUser.email,
      departmentId: req.staffUser.departmentId,
      campusId: req.staffUser.campusId,
      permissions: req.staffUser.permissions,
    };
  }
  if (req.portalUser) {
    return {
      id: req.portalUser.uid,
      fullName: req.portalUser.fullName,
      role: req.portalUser.primaryRole === 'PARENT' ? 'PARENT' : 'STUDENT',
      email: req.portalUser.email,
      registrationNumber: req.portalUser.registrationNumber || undefined,
      departmentId: req.portalUser.departmentId,
      campusId: req.portalUser.campusId,
    };
  }
  throw new InterventionError(401, 'Authentication required.');
}

function requireAnyAuthenticated(req: Request, res: Response, next: NextFunction) {
  if (req.portalUser) return next();
  return requireAuth(req, res, next);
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

function handleError(res: Response, err: unknown) {
  if (err instanceof InterventionError || err instanceof TaskCentreError) {
    res.status(err.statusCode).json({ success: false, error: err.message });
    return;
  }
  res.status(500).json({
    success: false,
    error: err instanceof Error ? err.message : 'Academic intervention operation failed.',
  });
}

// Strict boundary: counselling / confidential welfare endpoints are never served here
interventionsRoutes.all('/counselling*', (_req, res) => {
  res.status(403).json({
    success: false,
    error: 'Confidential Student Welfare / Counselling records are strictly isolated from Academic Interventions.',
  });
});

// Student's own improvement plan & activities
interventionsRoutes.get('/me', requirePortalAuth, (req, res) => {
  try {
    res.json({ success: true, data: academicInterventionsService.listDashboard(getActor(req)) });
  } catch (err) {
    handleError(res, err);
  }
});

interventionsRoutes.post('/activities/:activityId/complete', requirePortalAuth, (req, res) => {
  try {
    const updated = academicInterventionsService.completeInterventionActivity(
      getActor(req),
      req.params.activityId,
      req.body || {}
    );
    res.json({ success: true, data: updated });
  } catch (err) {
    handleError(res, err);
  }
});

// Staff dashboard (alerts, referrals, plans, reviews — zero counselling data)
interventionsRoutes.get('/dashboard', requireAnyAuthenticated, (req, res) => {
  try {
    if (
      req.staffUser &&
      !req.staffUser.permissions.includes(STAFF_PERMISSIONS.INTERVENTIONS_REFERRAL_CREATE) &&
      !req.staffUser.permissions.includes(STAFF_PERMISSIONS.INTERVENTIONS_REFERRAL_REVIEW) &&
      !req.staffUser.permissions.includes(STAFF_PERMISSIONS.INTERVENTIONS_PLAN_MANAGE)
    ) {
      res.status(403).json({
        success: false,
        error: 'Access denied. Requires academic intervention permission.',
      });
      return;
    }
    res.json({ success: true, data: academicInterventionsService.listDashboard(getActor(req)) });
  } catch (err) {
    handleError(res, err);
  }
});

interventionsRoutes.post(
  '/warnings/evaluate',
  requireAuth,
  requireStaffPerm(STAFF_PERMISSIONS.INTERVENTIONS_PLAN_MANAGE),
  (req, res) => {
    try {
      const result = academicInterventionsService.evaluateEarlyWarnings(req.body || {});
      res.json({ success: true, data: result });
    } catch (err) {
      handleError(res, err);
    }
  }
);

interventionsRoutes.post(
  '/referrals',
  requireAuth,
  requireStaffPerm(STAFF_PERMISSIONS.INTERVENTIONS_REFERRAL_CREATE),
  (req, res) => {
    try {
      const created = academicInterventionsService.createReferral(getActor(req), req.body || {});
      res.status(201).json({ success: true, data: created });
    } catch (err) {
      handleError(res, err);
    }
  }
);

interventionsRoutes.get('/referrals/:referralId', requireAnyAuthenticated, (req, res) => {
  try {
    if (
      req.staffUser &&
      !req.staffUser.permissions.includes(STAFF_PERMISSIONS.INTERVENTIONS_REFERRAL_CREATE) &&
      !req.staffUser.permissions.includes(STAFF_PERMISSIONS.INTERVENTIONS_REFERRAL_REVIEW) &&
      !req.staffUser.permissions.includes(STAFF_PERMISSIONS.INTERVENTIONS_PLAN_MANAGE)
    ) {
      res.status(403).json({
        success: false,
        error: 'Access denied. Requires academic intervention permission.',
      });
      return;
    }
    const actor = getActor(req);
    const dashboard = academicInterventionsService.listDashboard(actor);
    const referral = dashboard.referrals.find((item) => item.id === req.params.referralId);
    if (!referral) {
      res.status(404).json({ success: false, error: 'Referral not found in your permitted scope.' });
      return;
    }
    res.json({ success: true, data: referral });
  } catch (err) {
    handleError(res, err);
  }
});

interventionsRoutes.post(
  '/referrals/:referralId/review',
  requireAuth,
  requireStaffPerm(STAFF_PERMISSIONS.INTERVENTIONS_REFERRAL_REVIEW),
  (req, res) => {
    try {
      const updated = academicInterventionsService.reviewReferral(
        getActor(req),
        req.params.referralId,
        req.body || {}
      );
      res.json({ success: true, data: updated });
    } catch (err) {
      handleError(res, err);
    }
  }
);

interventionsRoutes.post(
  '/referrals/:referralId/tasks',
  requireAuth,
  requireStaffPerm(STAFF_PERMISSIONS.INTERVENTIONS_PLAN_MANAGE),
  (req, res) => {
    try {
      const actor = getActor(req);
      const body = (req.body || {}) as Record<string, unknown>;
      const created = taskCentreService.create(
        {
          id: actor.id,
          fullName: actor.fullName,
          role: actor.role,
          permissions: actor.permissions || [],
          departmentId: actor.departmentId,
          campusId: actor.campusId,
        },
        {
          title: String(body.title || ''),
          description: String(body.description || ''),
          assignedToId: body.assignedToId ? String(body.assignedToId) : undefined,
          assignedToName: body.assignedToName ? String(body.assignedToName) : undefined,
          assignedToRole: body.assignedToRole ? String(body.assignedToRole) : undefined,
          assignedToRegistrationNumber: body.assignedToRegistrationNumber
            ? String(body.assignedToRegistrationNumber)
            : undefined,
          dueAt: body.dueAt ? String(body.dueAt) : undefined,
          priority: (body.priority as 'LOW' | 'NORMAL' | 'HIGH' | 'CRITICAL') || 'NORMAL',
          visibility: 'ASSIGNEE',
          sourceModule: 'ACADEMIC_INTERVENTIONS',
          sourceReferralId: req.params.referralId,
        }
      );
      res.status(201).json({ success: true, data: created });
    } catch (err) {
      handleError(res, err);
    }
  }
);

interventionsRoutes.get('/referrals/:referralId/history', requireAuth, (req, res) => {
  try {
    if (
      req.staffUser &&
      !req.staffUser.permissions.includes(STAFF_PERMISSIONS.INTERVENTIONS_REFERRAL_CREATE) &&
      !req.staffUser.permissions.includes(STAFF_PERMISSIONS.INTERVENTIONS_REFERRAL_REVIEW) &&
      !req.staffUser.permissions.includes(STAFF_PERMISSIONS.INTERVENTIONS_PLAN_MANAGE)
    ) {
      res.status(403).json({
        success: false,
        error: 'Access denied. Requires academic intervention permission.',
      });
      return;
    }
    const dashboard = academicInterventionsService.listDashboard(getActor(req));
    const referral = dashboard.referrals.find((item) => item.id === req.params.referralId);
    if (!referral) {
      res.status(404).json({ success: false, error: 'Referral not found in your permitted scope.' });
      return;
    }
    res.json({ success: true, data: referral.reviewHistory || [] });
  } catch (err) {
    handleError(res, err);
  }
});

interventionsRoutes.post(
  '/referrals/:referralId/escalate',
  requireAuth,
  requireStaffPerm(STAFF_PERMISSIONS.INTERVENTIONS_REFERRAL_REVIEW),
  (req, res) => {
    try {
      const updated = academicInterventionsService.reviewReferral(
        getActor(req),
        req.params.referralId,
        {
          status: 'ESCALATED',
          decisionNote: String(
            req.body?.decisionNote || 'Escalated for senior academic review.'
          ),
        }
      );
      res.json({ success: true, data: updated });
    } catch (err) {
      handleError(res, err);
    }
  }
);

interventionsRoutes.post(
  '/referrals/:referralId/close',
  requireAuth,
  requireStaffPerm(STAFF_PERMISSIONS.INTERVENTIONS_REFERRAL_REVIEW),
  (req, res) => {
    try {
      const updated = academicInterventionsService.reviewReferral(
        getActor(req),
        req.params.referralId,
        {
          status: 'CLOSED',
          decisionNote: String(req.body?.decisionNote || ''),
        }
      );
      res.json({ success: true, data: updated });
    } catch (err) {
      handleError(res, err);
    }
  }
);

interventionsRoutes.post(
  '/plans',
  requireAuth,
  requireStaffPerm(STAFF_PERMISSIONS.INTERVENTIONS_PLAN_MANAGE),
  (req, res) => {
    try {
      const result = academicInterventionsService.createInterventionPlan(
        getActor(req),
        req.body || {}
      );
      res.status(201).json({ success: true, data: result });
    } catch (err) {
      handleError(res, err);
    }
  }
);

interventionsRoutes.post(
  '/plans/:planId/reviews',
  requireAuth,
  requireStaffPerm(STAFF_PERMISSIONS.INTERVENTIONS_PLAN_MANAGE),
  (req, res) => {
    try {
      const result = academicInterventionsService.reviewInterventionPlan(
        getActor(req),
        req.params.planId,
        req.body || {}
      );
      res.json({ success: true, data: result });
    } catch (err) {
      handleError(res, err);
    }
  }
);
