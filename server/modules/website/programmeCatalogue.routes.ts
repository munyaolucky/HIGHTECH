import { Router } from 'express';
import { requirePermission } from '../../middleware/auth.ts';
import { STAFF_PERMISSIONS } from '../staff/staff.permissions.ts';
import { programmeCatalogueService } from './programmeCatalogue.service.ts';

export const programmeCataloguePublicRouter = Router();

programmeCataloguePublicRouter.get('/programmes/public', (req, res) => {
  const data = programmeCatalogueService.listPublic({
    q: typeof req.query.q === 'string' ? req.query.q : undefined,
    level: typeof req.query.level === 'string' ? req.query.level : undefined,
    department: typeof req.query.department === 'string' ? req.query.department : undefined,
    intake: typeof req.query.intake === 'string' ? req.query.intake : undefined,
    studyMode: typeof req.query.studyMode === 'string' ? req.query.studyMode : undefined,
    openOnly: req.query.openOnly === 'true',
  });
  res.json({ success: true, data });
});

programmeCataloguePublicRouter.get('/programmes/public/:slug', (req, res) => {
  const track = req.query.track !== 'false';
  const item = programmeCatalogueService.getPublicBySlugOrCode(String(req.params.slug), track);
  if (!item) {
    res.status(404).json({
      success: false,
      error: 'Published programme not found.',
    });
    return;
  }
  res.json({ success: true, data: item });
});

programmeCataloguePublicRouter.post('/programmes/public/:slug/track-apply', (req, res) => {
  const ok = programmeCatalogueService.trackApplyClick(String(req.params.slug));
  if (!ok) {
    res.status(404).json({ success: false, error: 'Published programme not found.' });
    return;
  }
  res.json({ success: true });
});

export const programmeCatalogueAdminRouter = Router();

programmeCatalogueAdminRouter.get(
  '/programmes',
  requirePermission(STAFF_PERMISSIONS.WEBSITE_CONTENT_VIEW),
  (req, res) => {
    const data = programmeCatalogueService.listCms({
      q: typeof req.query.q === 'string' ? req.query.q : undefined,
      status: typeof req.query.status === 'string' ? req.query.status : undefined,
      departmentId: typeof req.query.departmentId === 'string' ? req.query.departmentId : undefined,
      verificationStatus:
        typeof req.query.verificationStatus === 'string' ? req.query.verificationStatus : undefined,
    });
    res.json({ success: true, data });
  }
);

programmeCatalogueAdminRouter.get(
  '/programmes/audit',
  requirePermission(STAFF_PERMISSIONS.WEBSITE_CONTENT_VIEW),
  (req, res) => {
    const limit = req.query.limit ? Number(req.query.limit) : 50;
    res.json({ success: true, data: programmeCatalogueService.listAuditLogs(limit) });
  }
);

programmeCatalogueAdminRouter.post(
  '/programmes',
  requirePermission(STAFF_PERMISSIONS.WEBSITE_DEPT_CREATE),
  (req, res) => {
    try {
      const created = programmeCatalogueService.createProgramme(req.staffUser!, req.body ?? {});
      res.status(201).json({ success: true, data: created });
    } catch (err) {
      res.status(400).json({
        success: false,
        error: err instanceof Error ? err.message : 'Unable to create programme.',
      });
    }
  }
);

programmeCatalogueAdminRouter.patch(
  '/programmes/:id',
  requirePermission(STAFF_PERMISSIONS.WEBSITE_DEPT_EDIT),
  (req, res) => {
    try {
      const updated = programmeCatalogueService.updateProgramme(
        req.staffUser!,
        String(req.params.id),
        req.body ?? {}
      );
      res.json({ success: true, data: updated });
    } catch (err) {
      res.status(400).json({
        success: false,
        error: err instanceof Error ? err.message : 'Unable to update programme.',
      });
    }
  }
);

programmeCatalogueAdminRouter.post(
  '/programmes/:id/submit',
  requirePermission(STAFF_PERMISSIONS.WEBSITE_DEPT_EDIT),
  (req, res) => {
    try {
      const updated = programmeCatalogueService.transitionStatus(
        req.staffUser!,
        String(req.params.id),
        'SUBMIT'
      );
      res.json({ success: true, data: updated });
    } catch (err) {
      res.status(400).json({ success: false, error: err instanceof Error ? err.message : 'Error' });
    }
  }
);

programmeCatalogueAdminRouter.post(
  '/programmes/:id/approve',
  requirePermission(STAFF_PERMISSIONS.WEBSITE_CONTENT_APPROVE),
  (req, res) => {
    try {
      const updated = programmeCatalogueService.transitionStatus(
        req.staffUser!,
        String(req.params.id),
        'APPROVE'
      );
      res.json({ success: true, data: updated });
    } catch (err) {
      res.status(400).json({ success: false, error: err instanceof Error ? err.message : 'Error' });
    }
  }
);

programmeCatalogueAdminRouter.post(
  '/programmes/:id/publish',
  requirePermission(STAFF_PERMISSIONS.WEBSITE_DEPT_PUBLISH),
  (req, res) => {
    try {
      const updated = programmeCatalogueService.transitionStatus(
        req.staffUser!,
        String(req.params.id),
        'PUBLISH'
      );
      res.json({ success: true, data: updated });
    } catch (err) {
      res.status(400).json({ success: false, error: err instanceof Error ? err.message : 'Error' });
    }
  }
);

programmeCatalogueAdminRouter.post(
  '/programmes/:id/archive',
  requirePermission(STAFF_PERMISSIONS.WEBSITE_DEPT_EDIT),
  (req, res) => {
    try {
      const updated = programmeCatalogueService.transitionStatus(
        req.staffUser!,
        String(req.params.id),
        'ARCHIVE'
      );
      res.json({ success: true, data: updated });
    } catch (err) {
      res.status(400).json({ success: false, error: err instanceof Error ? err.message : 'Error' });
    }
  }
);

programmeCatalogueAdminRouter.post(
  '/programmes/:id/return-to-draft',
  requirePermission(STAFF_PERMISSIONS.WEBSITE_DEPT_EDIT),
  (req, res) => {
    try {
      const updated = programmeCatalogueService.transitionStatus(
        req.staffUser!,
        String(req.params.id),
        'RETURN_TO_DRAFT'
      );
      res.json({ success: true, data: updated });
    } catch (err) {
      res.status(400).json({ success: false, error: err instanceof Error ? err.message : 'Error' });
    }
  }
);

programmeCatalogueAdminRouter.post(
  '/programmes/:id/intakes',
  requirePermission(STAFF_PERMISSIONS.WEBSITE_DEPT_EDIT),
  (req, res) => {
    try {
      const updated = programmeCatalogueService.updateIntakes(
        req.staffUser!,
        String(req.params.id),
        Boolean(req.body?.admissionsOpen),
        Array.isArray(req.body?.intakes) ? req.body.intakes : undefined
      );
      res.json({ success: true, data: updated });
    } catch (err) {
      res.status(400).json({ success: false, error: err instanceof Error ? err.message : 'Error' });
    }
  }
);
