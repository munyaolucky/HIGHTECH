import { Router } from 'express';
import { getDb, saveDb } from '../../data/store.ts';
import { requirePermission } from '../../middleware/auth.ts';
import { STAFF_PERMISSIONS } from '../staff/staff.permissions.ts';
import {
  createMediaAssociation,
  createMediaFolder,
  createSignedMediaLink,
  deleteMediaAsset,
  ensureCmsMediaSlice,
  getMediaOverview,
  isPubliclyAccessibleMedia,
  listCmsAuditLogs,
  listMediaAssets,
  listMediaAssociations,
  listMediaFolders,
  listPublicMediaAssets,
  readMediaBinary,
  removeMediaAssociation,
  replaceMediaAssetVersion,
  resolveSignedMediaToken,
  toAdminMediaDto,
  transitionMediaStatus,
  updateMediaMetadata,
  uploadMediaAsset,
} from './cmsMedia.service.ts';

function setSafeBinaryHeaders(
  res: import('express').Response,
  mimeType: string,
  fileName: string,
  disposition: 'inline' | 'attachment',
) {
  const safeName = String(fileName || 'file').replace(/[^a-zA-Z0-9._-]/g, '_');
  res.setHeader('Content-Type', mimeType || 'application/octet-stream');
  res.setHeader('Content-Disposition', `${disposition}; filename="${safeName}"`);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'private, max-age=120');
}

// Public routes — mount BEFORE router.use(requireAuth)
export const cmsMediaPublicRouter = Router();

cmsMediaPublicRouter.get('/media/public', (req, res) => {
  const db = getDb();
  const data = listPublicMediaAssets(db, {
    q: typeof req.query.q === 'string' ? req.query.q : undefined,
    kind: typeof req.query.kind === 'string' ? req.query.kind : undefined,
    folderKey: typeof req.query.folderKey === 'string' ? req.query.folderKey : undefined,
    category: typeof req.query.category === 'string' ? req.query.category : undefined,
    placement: typeof req.query.placement === 'string' ? req.query.placement : undefined,
  });
  res.json({ success: true, data });
});

cmsMediaPublicRouter.get('/media/public/signed/:token', (req, res) => {
  const db = getDb();
  const resolved = resolveSignedMediaToken(db, String(req.params.token));
  if (!resolved) {
    res.status(403).json({ success: false, error: 'Signed media link is invalid or expired.' });
    return;
  }
  setSafeBinaryHeaders(res, resolved.version.mimeType, resolved.version.originalFileName, 'inline');
  res.send(resolved.buffer);
});

cmsMediaPublicRouter.get('/media/public/:id/view', (req, res) => {
  const db = getDb();
  const { assets } = ensureCmsMediaSlice(db);
  const asset = assets.find((a) => a.id === String(req.params.id));
  if (!asset || !isPubliclyAccessibleMedia(asset)) {
    res.status(404).json({ success: false, error: 'Public media file not found.' });
    return;
  }
  const binary = readMediaBinary(asset);
  if (!binary) {
    res.status(404).json({ success: false, error: 'Media binary is unavailable.' });
    return;
  }
  asset.viewsCount += 1;
  saveDb(db);
  setSafeBinaryHeaders(res, binary.version.mimeType, binary.version.originalFileName, 'inline');
  res.send(binary.buffer);
});

cmsMediaPublicRouter.get('/media/public/:id/download', (req, res) => {
  const db = getDb();
  const { assets } = ensureCmsMediaSlice(db);
  const asset = assets.find((a) => a.id === String(req.params.id));
  if (!asset || !isPubliclyAccessibleMedia(asset)) {
    res.status(404).json({ success: false, error: 'Public media file not found.' });
    return;
  }
  if (!asset.allowDownload) {
    res.status(403).json({ success: false, error: 'Downloads are disabled for this media item.' });
    return;
  }
  const binary = readMediaBinary(asset);
  if (!binary) {
    res.status(404).json({ success: false, error: 'Media binary is unavailable.' });
    return;
  }
  asset.downloadCount += 1;
  saveDb(db);
  setSafeBinaryHeaders(res, binary.version.mimeType, binary.version.originalFileName, 'attachment');
  res.send(binary.buffer);
});

// Admin routes — mount AFTER router.use(requireAuth)
export const cmsMediaAdminRouter = Router();

cmsMediaAdminRouter.get(
  '/media/overview',
  requirePermission(STAFF_PERMISSIONS.WEBSITE_CONTENT_VIEW),
  (_req, res) => {
    const db = getDb();
    res.json({ success: true, data: getMediaOverview(db) });
  },
);

cmsMediaAdminRouter.get(
  '/media/folders',
  requirePermission(STAFF_PERMISSIONS.WEBSITE_CONTENT_VIEW),
  (_req, res) => {
    const db = getDb();
    res.json({ success: true, data: listMediaFolders(db) });
  },
);

cmsMediaAdminRouter.post(
  '/media/folders',
  requirePermission(STAFF_PERMISSIONS.WEBSITE_CONTENT_VIEW),
  (req, res) => {
    const db = getDb();
    const result = createMediaFolder(db, req.body ?? {}, {
      id: req.staffUser!.id,
      fullName: req.staffUser!.fullName,
      roleTitle: req.staffUser!.roleTitle,
    });
    if (!result.ok) {
      res.status(result.status).json({ success: false, error: result.error });
      return;
    }
    saveDb(db);
    res.status(201).json({ success: true, data: result.folder });
  },
);

cmsMediaAdminRouter.get(
  '/media',
  requirePermission(STAFF_PERMISSIONS.WEBSITE_CONTENT_VIEW),
  (req, res) => {
    const db = getDb();
    const data = listMediaAssets(db, {
      q: typeof req.query.q === 'string' ? req.query.q : undefined,
      kind: typeof req.query.kind === 'string' ? req.query.kind : undefined,
      folderId: typeof req.query.folderId === 'string' ? req.query.folderId : undefined,
      folderKey: typeof req.query.folderKey === 'string' ? req.query.folderKey : undefined,
      status: typeof req.query.status === 'string' ? req.query.status : undefined,
      visibility: typeof req.query.visibility === 'string' ? req.query.visibility : undefined,
      category: typeof req.query.category === 'string' ? req.query.category : undefined,
      dateFrom: typeof req.query.dateFrom === 'string' ? req.query.dateFrom : undefined,
      dateTo: typeof req.query.dateTo === 'string' ? req.query.dateTo : undefined,
    });
    res.json({ success: true, data });
  },
);

cmsMediaAdminRouter.post(
  '/media/upload',
  requirePermission(STAFF_PERMISSIONS.WEBSITE_CONTENT_VIEW),
  async (req, res) => {
    try {
      const db = getDb();
      const body = req.body ?? {};
      const result = await uploadMediaAsset({
        db,
        fileName: String(body.fileName || ''),
        mimeType: typeof body.mimeType === 'string' ? body.mimeType : undefined,
        contentBase64: String(body.contentBase64 || ''),
        title: typeof body.title === 'string' ? body.title : undefined,
        description: typeof body.description === 'string' ? body.description : undefined,
        category: typeof body.category === 'string' ? body.category : undefined,
        folderId: typeof body.folderId === 'string' ? body.folderId : undefined,
        folderKey: typeof body.folderKey === 'string' ? body.folderKey : undefined,
        tags: body.tags,
        placement: typeof body.placement === 'string' ? body.placement : undefined,
        coverImageUrl: typeof body.coverImageUrl === 'string' ? body.coverImageUrl : null,
        visibility: typeof body.visibility === 'string' ? body.visibility : undefined,
        allowDownload: body.allowDownload !== false,
        seoTitle: typeof body.seoTitle === 'string' ? body.seoTitle : undefined,
        seoDescription: typeof body.seoDescription === 'string' ? body.seoDescription : undefined,
        scheduledPublishAt: typeof body.scheduledPublishAt === 'string' ? body.scheduledPublishAt : null,
        submitForApproval: Boolean(body.submitForApproval),
        allowDuplicate: Boolean(body.allowDuplicate),
        changeNote: typeof body.changeNote === 'string' ? body.changeNote : undefined,
        actor: {
          id: req.staffUser!.id,
          fullName: req.staffUser!.fullName,
          roleTitle: req.staffUser!.roleTitle,
        },
      });
      if (!result.ok) {
        saveDb(db);
        res.status(result.status).json({
          success: false,
          error: result.error,
          duplicateOf: 'duplicateOf' in result ? result.duplicateOf : undefined,
        });
        return;
      }
      saveDb(db);
      res.status(201).json({ success: true, data: toAdminMediaDto(result.asset) });
    } catch (err) {
      res.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'Unable to upload media asset.',
      });
    }
  },
);

cmsMediaAdminRouter.post(
  '/media/:id/versions',
  requirePermission(STAFF_PERMISSIONS.WEBSITE_CONTENT_VIEW),
  async (req, res) => {
    try {
      const db = getDb();
      const body = req.body ?? {};
      const result = await replaceMediaAssetVersion({
        db,
        assetId: String(req.params.id),
        fileName: String(body.fileName || ''),
        mimeType: typeof body.mimeType === 'string' ? body.mimeType : undefined,
        contentBase64: String(body.contentBase64 || ''),
        changeNote: typeof body.changeNote === 'string' ? body.changeNote : undefined,
        actor: {
          id: req.staffUser!.id,
          fullName: req.staffUser!.fullName,
          roleTitle: req.staffUser!.roleTitle,
        },
      });
      if (!result.ok) {
        saveDb(db);
        res.status(result.status).json({ success: false, error: result.error });
        return;
      }
      saveDb(db);
      res.json({ success: true, data: toAdminMediaDto(result.asset) });
    } catch (err) {
      res.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'Unable to replace media file version.',
      });
    }
  },
);

cmsMediaAdminRouter.patch(
  '/media/:id',
  requirePermission(STAFF_PERMISSIONS.WEBSITE_CONTENT_VIEW),
  (req, res) => {
    const db = getDb();
    const result = updateMediaMetadata(db, String(req.params.id), req.body ?? {}, {
      id: req.staffUser!.id,
      fullName: req.staffUser!.fullName,
      roleTitle: req.staffUser!.roleTitle,
    });
    if (!result.ok) {
      res.status(result.status).json({ success: false, error: result.error });
      return;
    }
    saveDb(db);
    res.json({ success: true, data: toAdminMediaDto(result.asset) });
  },
);

cmsMediaAdminRouter.post(
  '/media/:id/status',
  requirePermission(STAFF_PERMISSIONS.WEBSITE_CONTENT_VIEW),
  (req, res) => {
    const db = getDb();
    const action = String(req.body?.action || '').toUpperCase() as
      | 'SUBMIT'
      | 'APPROVE'
      | 'PUBLISH'
      | 'ARCHIVE'
      | 'REJECT'
      | 'RESTORE';
    const requiresApprove = ['APPROVE', 'PUBLISH', 'ARCHIVE', 'REJECT', 'RESTORE'].includes(action);
    if (
      requiresApprove &&
      !req.staffUser!.permissions.includes(STAFF_PERMISSIONS.WEBSITE_CONTENT_APPROVE)
    ) {
      res.status(403).json({
        success: false,
        error: 'Editorial approval permission is required for this status action.',
      });
      return;
    }
    const result = transitionMediaStatus(
      db,
      String(req.params.id),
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
    res.json({ success: true, data: toAdminMediaDto(result.asset) });
  },
);

cmsMediaAdminRouter.get(
  '/media/:id/preview',
  requirePermission(STAFF_PERMISSIONS.WEBSITE_CONTENT_VIEW),
  (req, res) => {
    const db = getDb();
    const { assets } = ensureCmsMediaSlice(db);
    const asset = assets.find((a) => a.id === String(req.params.id));
    if (!asset) {
      res.status(404).json({ success: false, error: 'Media asset not found.' });
      return;
    }
    const versionParam = req.query.version ? Number(req.query.version) : undefined;
    const binary = readMediaBinary(asset, Number.isFinite(versionParam) ? versionParam : undefined);
    if (!binary) {
      res.status(404).json({ success: false, error: 'Media binary is unavailable.' });
      return;
    }
    setSafeBinaryHeaders(res, binary.version.mimeType, binary.version.originalFileName, 'inline');
    res.send(binary.buffer);
  },
);

cmsMediaAdminRouter.get(
  '/media/:id/signed-link',
  requirePermission(STAFF_PERMISSIONS.WEBSITE_CONTENT_VIEW),
  (req, res) => {
    const db = getDb();
    const { assets } = ensureCmsMediaSlice(db);
    const asset = assets.find((a) => a.id === String(req.params.id));
    if (!asset) {
      res.status(404).json({ success: false, error: 'Media asset not found.' });
      return;
    }
    const ttl = req.query.ttl ? Number(req.query.ttl) : 600;
    const link = createSignedMediaLink(asset, req.staffUser!.id, Number.isFinite(ttl) ? ttl : 600);
    res.json({ success: true, data: link });
  },
);

cmsMediaAdminRouter.delete(
  '/media/:id',
  requirePermission(STAFF_PERMISSIONS.WEBSITE_CONTENT_APPROVE),
  (req, res) => {
    const db = getDb();
    const result = deleteMediaAsset(db, String(req.params.id), {
      id: req.staffUser!.id,
      fullName: req.staffUser!.fullName,
      roleTitle: req.staffUser!.roleTitle,
    });
    if (!result.ok) {
      res.status(result.status).json({ success: false, error: result.error });
      return;
    }
    saveDb(db);
    res.json({ success: true, data: { deleted: true } });
  },
);

cmsMediaAdminRouter.post(
  '/media/associations',
  requirePermission(STAFF_PERMISSIONS.WEBSITE_CONTENT_VIEW),
  (req, res) => {
    const db = getDb();
    const result = createMediaAssociation(db, req.body ?? {}, {
      id: req.staffUser!.id,
      fullName: req.staffUser!.fullName,
      roleTitle: req.staffUser!.roleTitle,
    });
    if (!result.ok) {
      res.status(result.status).json({ success: false, error: result.error });
      return;
    }
    saveDb(db);
    res.status(201).json({ success: true, data: result.association });
  },
);

cmsMediaAdminRouter.get(
  '/media/:id/associations',
  requirePermission(STAFF_PERMISSIONS.WEBSITE_CONTENT_VIEW),
  (req, res) => {
    const db = getDb();
    const result = listMediaAssociations(db, String(req.params.id));
    if (!result.ok) {
      res.status(result.status).json({ success: false, error: result.error });
      return;
    }
    res.json({ success: true, data: result.associations });
  },
);

cmsMediaAdminRouter.delete(
  '/media/associations/:associationId',
  requirePermission(STAFF_PERMISSIONS.WEBSITE_CONTENT_VIEW),
  (req, res) => {
    const db = getDb();
    const result = removeMediaAssociation(db, String(req.params.associationId), {
      id: req.staffUser!.id,
      fullName: req.staffUser!.fullName,
      roleTitle: req.staffUser!.roleTitle,
    });
    if (!result.ok) {
      res.status(result.status).json({ success: false, error: result.error });
      return;
    }
    saveDb(db);
    res.json({ success: true, data: { removed: true } });
  },
);

cmsMediaAdminRouter.get(
  '/audit-logs',
  requirePermission(STAFF_PERMISSIONS.WEBSITE_CONTENT_VIEW),
  (req, res) => {
    const db = getDb();
    const data = listCmsAuditLogs(db, {
      entityType: typeof req.query.entityType === 'string' ? req.query.entityType : undefined,
      q: typeof req.query.q === 'string' ? req.query.q : undefined,
      limit: req.query.limit ? Number(req.query.limit) : 100,
    });
    res.json({ success: true, data });
  },
);
