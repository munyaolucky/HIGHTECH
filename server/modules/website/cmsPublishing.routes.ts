import { Router } from 'express';
import { getDb, saveDb } from '../../data/store.ts';
import { requirePermission } from '../../middleware/auth.ts';
import { STAFF_PERMISSIONS } from '../staff/staff.permissions.ts';
import {
  exportSanitizedCmsBackup,
  getCmsAnalyticsAndSeo,
  getPublicCmsPageBySlug,
  getPublishingQueue,
  getShareProviderReadiness,
  getUploadLimits,
  listCmsContent,
  listCmsLibraryItems,
  listCmsNavItems,
  listCmsPages,
  listCmsShareLogs,
  listPublicCmsContent,
  listPublicCmsLibraryItems,
  listPublicCmsPages,
  recordCmsShare,
  saveCmsNavItems,
  transitionPublishingEntity,
  updateUploadLimits,
  upsertCmsContent,
  upsertCmsLibraryItem,
  upsertCmsPage,
  type PublishingEntityKind,
} from './cmsPublishing.service.ts';

// Public read-only routes — mount BEFORE router.use(requireAuth)
export const cmsPublishingPublicRouter = Router();

cmsPublishingPublicRouter.get('/cms/public/pages', (_req, res) => {
  res.json({ success: true, data: listPublicCmsPages(getDb()) });
});

cmsPublishingPublicRouter.get('/cms/public/pages/:slug', (req, res) => {
  const page = getPublicCmsPageBySlug(getDb(), String(req.params.slug));
  if (!page) {
    res.status(404).json({ success: false, error: 'Published page not found.' });
    return;
  }
  res.json({ success: true, data: page });
});

cmsPublishingPublicRouter.get('/cms/public/navigation', (_req, res) => {
  res.json({ success: true, data: listCmsNavItems(getDb(), true) });
});

cmsPublishingPublicRouter.get('/cms/public/content', (req, res) => {
  const data = listPublicCmsContent(getDb(), {
    type: typeof req.query.type === 'string' ? req.query.type : undefined,
    q: typeof req.query.q === 'string' ? req.query.q : undefined,
    tag: typeof req.query.tag === 'string' ? req.query.tag : undefined,
  });
  res.json({ success: true, data });
});

cmsPublishingPublicRouter.get('/cms/public/library', (req, res) => {
  const data = listPublicCmsLibraryItems(getDb(), {
    category: typeof req.query.category === 'string' ? req.query.category : undefined,
    q: typeof req.query.q === 'string' ? req.query.q : undefined,
  });
  res.json({ success: true, data });
});

// Admin routes — mount AFTER router.use(requireAuth)
export const cmsPublishingAdminRouter = Router();

cmsPublishingAdminRouter.get(
  '/cms/pages',
  requirePermission(STAFF_PERMISSIONS.WEBSITE_CONTENT_VIEW),
  (_req, res) => {
    res.json({ success: true, data: listCmsPages(getDb()) });
  },
);

cmsPublishingAdminRouter.post(
  '/cms/pages',
  requirePermission(STAFF_PERMISSIONS.WEBSITE_CONTENT_VIEW),
  (req, res) => {
    const db = getDb();
    const result = upsertCmsPage(db, req.body ?? {}, {
      id: req.staffUser!.id,
      fullName: req.staffUser!.fullName,
      roleTitle: req.staffUser!.roleTitle,
    });
    if (!result.ok) {
      res.status(result.status).json({ success: false, error: result.error });
      return;
    }
    saveDb(db);
    res.status(201).json({ success: true, data: result.page });
  },
);

cmsPublishingAdminRouter.get(
  '/cms/navigation',
  requirePermission(STAFF_PERMISSIONS.WEBSITE_CONTENT_VIEW),
  (_req, res) => {
    res.json({ success: true, data: listCmsNavItems(getDb(), false) });
  },
);

cmsPublishingAdminRouter.put(
  '/cms/navigation',
  requirePermission(STAFF_PERMISSIONS.WEBSITE_CONTENT_APPROVE),
  (req, res) => {
    const db = getDb();
    const items = Array.isArray(req.body?.items) ? req.body.items : [];
    const result = saveCmsNavItems(db, items, {
      id: req.staffUser!.id,
      fullName: req.staffUser!.fullName,
      roleTitle: req.staffUser!.roleTitle,
    });
    if (!result.ok) {
      res.status(result.status).json({ success: false, error: result.error });
      return;
    }
    saveDb(db);
    res.json({ success: true, data: result.items });
  },
);

cmsPublishingAdminRouter.get(
  '/cms/library',
  requirePermission(STAFF_PERMISSIONS.WEBSITE_CONTENT_VIEW),
  (req, res) => {
    const data = listCmsLibraryItems(getDb(), {
      category: typeof req.query.category === 'string' ? req.query.category : undefined,
      status: typeof req.query.status === 'string' ? req.query.status : undefined,
      q: typeof req.query.q === 'string' ? req.query.q : undefined,
    });
    res.json({ success: true, data });
  },
);

cmsPublishingAdminRouter.post(
  '/cms/library',
  requirePermission(STAFF_PERMISSIONS.WEBSITE_CONTENT_VIEW),
  (req, res) => {
    const db = getDb();
    const result = upsertCmsLibraryItem(db, req.body ?? {}, {
      id: req.staffUser!.id,
      fullName: req.staffUser!.fullName,
      roleTitle: req.staffUser!.roleTitle,
    });
    if (!result.ok) {
      res.status(result.status).json({ success: false, error: result.error });
      return;
    }
    saveDb(db);
    res.status(201).json({ success: true, data: result.item });
  },
);

cmsPublishingAdminRouter.get(
  '/cms/upload-limits',
  requirePermission(STAFF_PERMISSIONS.WEBSITE_CONTENT_VIEW),
  (_req, res) => {
    res.json({ success: true, data: getUploadLimits(getDb()) });
  },
);

cmsPublishingAdminRouter.put(
  '/cms/upload-limits',
  requirePermission(STAFF_PERMISSIONS.WEBSITE_CONTENT_APPROVE),
  (req, res) => {
    const db = getDb();
    const updated = updateUploadLimits(db, req.body ?? {}, {
      id: req.staffUser!.id,
      fullName: req.staffUser!.fullName,
      roleTitle: req.staffUser!.roleTitle,
    });
    saveDb(db);
    res.json({ success: true, data: updated });
  },
);

cmsPublishingAdminRouter.get(
  '/cms/content',
  requirePermission(STAFF_PERMISSIONS.WEBSITE_CONTENT_VIEW),
  (req, res) => {
    const data = listCmsContent(getDb(), {
      type: typeof req.query.type === 'string' ? req.query.type : undefined,
      status: typeof req.query.status === 'string' ? req.query.status : undefined,
      q: typeof req.query.q === 'string' ? req.query.q : undefined,
    });
    res.json({ success: true, data });
  },
);

cmsPublishingAdminRouter.post(
  '/cms/content',
  requirePermission(STAFF_PERMISSIONS.WEBSITE_CONTENT_VIEW),
  (req, res) => {
    const db = getDb();
    const result = upsertCmsContent(db, req.body ?? {}, {
      id: req.staffUser!.id,
      fullName: req.staffUser!.fullName,
      roleTitle: req.staffUser!.roleTitle,
    });
    if (!result.ok) {
      res.status(result.status).json({ success: false, error: result.error });
      return;
    }
    saveDb(db);
    res.status(201).json({ success: true, data: result.item });
  },
);

cmsPublishingAdminRouter.get(
  '/cms/publishing/queue',
  requirePermission(STAFF_PERMISSIONS.WEBSITE_CONTENT_VIEW),
  (_req, res) => {
    res.json({ success: true, data: getPublishingQueue(getDb()) });
  },
);

cmsPublishingAdminRouter.post(
  '/cms/publishing/transition',
  requirePermission(STAFF_PERMISSIONS.WEBSITE_CONTENT_VIEW),
  (req, res) => {
    const entityKind = String(req.body?.entityKind || '').toUpperCase() as PublishingEntityKind;
    const action = String(req.body?.action || '').toUpperCase() as
      | 'SUBMIT'
      | 'APPROVE'
      | 'PUBLISH'
      | 'REJECT'
      | 'ARCHIVE'
      | 'RESTORE';
    const requiresApprove = ['APPROVE', 'PUBLISH', 'REJECT', 'ARCHIVE', 'RESTORE'].includes(action);
    if (
      requiresApprove &&
      !req.staffUser!.permissions.includes(STAFF_PERMISSIONS.WEBSITE_CONTENT_APPROVE)
    ) {
      res.status(403).json({
        success: false,
        error: 'Editorial approval permission is required for this workflow action.',
      });
      return;
    }

    const db = getDb();
    const result = transitionPublishingEntity(
      db,
      entityKind,
      String(req.body?.id || ''),
      action,
      {
        id: req.staffUser!.id,
        fullName: req.staffUser!.fullName,
        roleTitle: req.staffUser!.roleTitle,
      },
      typeof req.body?.note === 'string' ? req.body.note : undefined,
    );
    if (!result.ok) {
      res.status(result.status).json({ success: false, error: result.error });
      return;
    }
    saveDb(db);
    res.json({ success: true, data: result });
  },
);

cmsPublishingAdminRouter.get(
  '/cms/integrations/readiness',
  requirePermission(STAFF_PERMISSIONS.WEBSITE_CONTENT_VIEW),
  (_req, res) => {
    res.json({ success: true, data: getShareProviderReadiness() });
  },
);

cmsPublishingAdminRouter.get(
  '/cms/share-logs',
  requirePermission(STAFF_PERMISSIONS.WEBSITE_CONTENT_VIEW),
  (_req, res) => {
    res.json({ success: true, data: listCmsShareLogs(getDb()) });
  },
);

cmsPublishingAdminRouter.post(
  '/cms/share',
  requirePermission(STAFF_PERMISSIONS.WEBSITE_CONTENT_VIEW),
  (req, res) => {
    const db = getDb();
    const result = recordCmsShare(
      db,
      {
        channel: String(req.body?.channel || 'WHATSAPP').toUpperCase() as
          | 'EMAIL'
          | 'WHATSAPP'
          | 'TELEGRAM'
          | 'X'
          | 'LINKEDIN'
          | 'FACEBOOK',
        entityType: String(req.body?.entityType || 'PAGE').toUpperCase() as
          | 'PAGE'
          | 'CONTENT'
          | 'LIBRARY_ITEM'
          | 'MEDIA_ASSET',
        entityId: String(req.body?.entityId || ''),
        entityTitle: String(req.body?.entityTitle || ''),
        targetUrl: String(req.body?.targetUrl || ''),
      },
      {
        id: req.staffUser!.id,
        fullName: req.staffUser!.fullName,
        roleTitle: req.staffUser!.roleTitle,
      },
    );
    if (!result.ok) {
      res.status(result.status).json({ success: false, error: result.error });
      return;
    }
    saveDb(db);
    res.status(201).json({ success: true, data: result.shareLog });
  },
);

cmsPublishingAdminRouter.get(
  '/cms/analytics',
  requirePermission(STAFF_PERMISSIONS.WEBSITE_CONTENT_VIEW),
  (_req, res) => {
    res.json({ success: true, data: getCmsAnalyticsAndSeo(getDb()) });
  },
);

cmsPublishingAdminRouter.get(
  '/cms/backup/export',
  requirePermission(STAFF_PERMISSIONS.WEBSITE_CONTENT_APPROVE),
  (req, res) => {
    const db = getDb();
    const snapshot = exportSanitizedCmsBackup(db, {
      id: req.staffUser!.id,
      fullName: req.staffUser!.fullName,
      roleTitle: req.staffUser!.roleTitle,
    });
    saveDb(db);
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="hitech-cms-backup-${new Date().toISOString().slice(0, 10)}.json"`,
    );
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.send(JSON.stringify(snapshot, null, 2));
  },
);
