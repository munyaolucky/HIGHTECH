import { Router, type NextFunction, type Request, type Response } from 'express';
import { requireAuth, requirePortalAuth } from '../../middleware/auth.ts';
import { STAFF_PERMISSIONS } from '../staff/staff.permissions.ts';
import {
  SkillsServiceError,
  skillsMasteryService,
  type SkillsActor,
} from './skillsMastery.service.ts';

export const skillsRoutes = Router();

function getSkillsActor(req: Request): SkillsActor {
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
  throw new SkillsServiceError(401, 'Authentication required.');
}

function requireAnyAuthenticated(req: Request, res: Response, next: NextFunction) {
  if (req.portalUser) return next();
  return requireAuth(req, res, next);
}

function requireStaffSkillPermission(permission: string) {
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

function handleSkillsError(res: Response, err: unknown) {
  if (err instanceof SkillsServiceError) {
    res.status(err.statusCode).json({ success: false, error: err.message });
    return;
  }
  res.status(500).json({
    success: false,
    error: err instanceof Error ? err.message : 'Skills mastery operation failed.',
  });
}

// Catalogue (available to authenticated students & staff)
skillsRoutes.get('/catalogue', requireAnyAuthenticated, (req, res) => {
  try {
    const includeInactive =
      Boolean(req.staffUser) && req.query.includeInactive === 'true';
    res.json({ success: true, data: skillsMasteryService.getCatalogue(includeInactive) });
  } catch (err) {
    handleSkillsError(res, err);
  }
});

skillsRoutes.post(
  '/categories',
  requireAuth,
  requireStaffSkillPermission(STAFF_PERMISSIONS.SKILLS_CATALOGUE_MANAGE),
  (req, res) => {
    try {
      const created = skillsMasteryService.createCategory(getSkillsActor(req), req.body || {});
      res.status(201).json({ success: true, data: created });
    } catch (err) {
      handleSkillsError(res, err);
    }
  }
);

skillsRoutes.post(
  '/skills',
  requireAuth,
  requireStaffSkillPermission(STAFF_PERMISSIONS.SKILLS_CATALOGUE_MANAGE),
  (req, res) => {
    try {
      const created = skillsMasteryService.createSkill(getSkillsActor(req), req.body || {});
      res.status(201).json({ success: true, data: created });
    } catch (err) {
      handleSkillsError(res, err);
    }
  }
);

skillsRoutes.patch(
  '/skills/:skillId/active',
  requireAuth,
  requireStaffSkillPermission(STAFF_PERMISSIONS.SKILLS_CATALOGUE_MANAGE),
  (req, res) => {
    try {
      const updated = skillsMasteryService.toggleSkillActive(
        req.params.skillId,
        Boolean(req.body?.isActive)
      );
      res.json({ success: true, data: updated });
    } catch (err) {
      handleSkillsError(res, err);
    }
  }
);

// Evidence list (staff assessors)
skillsRoutes.get(
  '/evidence',
  requireAuth,
  requireStaffSkillPermission(STAFF_PERMISSIONS.SKILLS_EVIDENCE_REVIEW),
  (req, res) => {
    try {
      const list = skillsMasteryService.listPendingEvidence({
        status: typeof req.query.status === 'string' ? req.query.status : undefined,
        studentRegNo: typeof req.query.studentRegNo === 'string' ? req.query.studentRegNo : undefined,
      });
      res.json({ success: true, data: list });
    } catch (err) {
      handleSkillsError(res, err);
    }
  }
);

// Submit evidence (students submit for themselves, authorized staff can submit for students)
skillsRoutes.post('/evidence', requireAnyAuthenticated, (req, res) => {
  try {
    const actor = getSkillsActor(req);
    if (
      req.staffUser &&
      !req.staffUser.permissions.includes(STAFF_PERMISSIONS.SKILLS_EVIDENCE_SUBMIT) &&
      !req.staffUser.permissions.includes(STAFF_PERMISSIONS.SKILLS_EVIDENCE_REVIEW)
    ) {
      res.status(403).json({
        success: false,
        error: 'Access denied. Requires skills.evidence.submit permission.',
      });
      return;
    }
    const result = skillsMasteryService.recordSkillEvidence(actor, req.body || {});
    res.status(result.deduplicated ? 200 : 201).json({ success: true, data: result });
  } catch (err) {
    handleSkillsError(res, err);
  }
});

// Review evidence (staff assessors only; assessor derived strictly from session)
skillsRoutes.post(
  '/evidence/:evidenceId/review',
  requireAuth,
  requireStaffSkillPermission(STAFF_PERMISSIONS.SKILLS_EVIDENCE_REVIEW),
  (req, res) => {
    try {
      const result = skillsMasteryService.reviewSkillEvidence(
        getSkillsActor(req),
        req.params.evidenceId,
        req.body || {}
      );
      res.json({ success: true, data: result });
    } catch (err) {
      handleSkillsError(res, err);
    }
  }
);

// Student's own Skills Passport
skillsRoutes.get('/passport/me', requirePortalAuth, (req, res) => {
  try {
    const actor = getSkillsActor(req);
    const data = skillsMasteryService.getStudentSkillsPassport(
      actor,
      req.portalUser!.registrationNumber || ''
    );
    res.json({ success: true, data });
  } catch (err) {
    handleSkillsError(res, err);
  }
});

// Passport by student registration number (student self OR staff with students.view / skills.evidence.review)
skillsRoutes.get('/passport/:studentId', requireAnyAuthenticated, (req, res) => {
  try {
    const actor = getSkillsActor(req);
    if (
      req.staffUser &&
      !req.staffUser.permissions.includes(STAFF_PERMISSIONS.STUDENTS_VIEW) &&
      !req.staffUser.permissions.includes(STAFF_PERMISSIONS.SKILLS_EVIDENCE_REVIEW)
    ) {
      res.status(403).json({
        success: false,
        error: 'Access denied. Requires students.view or skills.evidence.review permission.',
      });
      return;
    }
    const data = skillsMasteryService.getStudentSkillsPassport(actor, req.params.studentId);
    res.json({ success: true, data });
  } catch (err) {
    handleSkillsError(res, err);
  }
});
