import { Router, type Request, type Response } from 'express';
import { getDb, saveDb } from '../../data/store.ts';
import { requireAuth, requirePermission } from '../../middleware/auth.ts';
import { STAFF_PERMISSIONS } from '../staff/staff.permissions.ts';
import {
  appendAudit,
  ensureNewspaperSlice,
} from './newspaper.service.ts';
import {
  addPublicationVersion,
  ALLOWED_PUBLICATION_EXTENSIONS,
  createSignedPublicationLink,
  ensurePublicationsSlice,
  isPublicationExpired,
  isPubliclyAccessiblePublication,
  MAX_PUBLICATION_SIZE_MB,
  readPublicationBinary,
  resolveSignedPublicationToken,
  reviewPublication,
  uploadPublicationFile,
} from './publications.service.ts';
import {
  createCampaignDraft,
  dispatchCampaignNow,
  ensureDistributionSlice,
  getAudienceCounts,
  getChannelReadiness,
  saveDistributionTemplate,
} from './distribution.service.ts';
import type {
  AudienceGroup,
  DistributionChannel,
  PublicationCategory,
  PublicationFolder,
  PublicationVisibility,
} from './newspaper.types.ts';

const router = Router();

function getActor(req: Request): { id: string; name: string } {
  const user = req.staffUser;
  return {
    id: user?.id ?? 'unknown',
    name: user?.fullName ?? user?.email ?? 'Editorial Staff',
  };
}

function getBaseUrl(req: Request): string {
  const configured = process.env.PUBLIC_BASE_URL?.trim() || process.env.APP_URL?.trim();
  if (configured && configured.startsWith('http')) return configured.replace(/\/+$/, '');
  const proto = req.headers['x-forwarded-proto'] || req.protocol || 'http';
  const host = req.headers['x-forwarded-host'] || req.get('host') || 'localhost:3000';
  return `${proto}://${host}`;
}

function toPublicPublicationDto(pub: ReturnType<typeof ensurePublicationsSlice>[number]) {
  const current = pub.versions[0];
  return {
    id: pub.id,
    title: pub.title,
    category: pub.category,
    folder: pub.folder,
    editionNumber: pub.editionNumber,
    monthLabel: pub.monthLabel,
    year: pub.year,
    description: pub.description,
    coverImageUrl: pub.coverImageUrl,
    authorOrDepartment: pub.authorOrDepartment,
    visibility: pub.visibility,
    status: pub.status,
    currentVersion: pub.currentVersion,
    fileName: current?.originalFileName ?? '',
    mimeType: current?.mimeType ?? 'application/pdf',
    sizeBytes: current?.sizeBytes ?? 0,
    publishedAt: pub.publishedAt,
    expiresAt: pub.expiresAt,
    viewsCount: pub.viewsCount,
    downloadCount: pub.downloadCount,
    viewUrl: `/api/newspaper/public/publications/${encodeURIComponent(pub.id)}/view`,
    downloadUrl: `/api/newspaper/public/publications/${encodeURIComponent(pub.id)}/download`,
  };
}

// =============================================================================
// PUBLIC DIGITAL PUBLICATIONS (ONLY APPROVED/PUBLISHED + PUBLIC + NON-EXPIRED)
// =============================================================================

router.get('/public/publications', (req: Request, res: Response) => {
  const slice = ensureNewspaperSlice(getDb());
  const pubs = ensurePublicationsSlice(slice);
  const folder = String(req.query.folder ?? '').trim().toUpperCase();
  const category = String(req.query.category ?? '').trim().toUpperCase();
  const q = String(req.query.q ?? '').trim().toLowerCase();

  let list = pubs.filter((p) => isPubliclyAccessiblePublication(p));
  if (folder && folder !== 'ALL') {
    list = list.filter((p) => p.folder === folder);
  }
  if (category && category !== 'ALL') {
    list = list.filter((p) => p.category === category);
  }
  if (q) {
    list = list.filter((p) =>
      `${p.title} ${p.description} ${p.editionNumber ?? ''} ${p.authorOrDepartment}`.toLowerCase().includes(q),
    );
  }

  res.json({
    success: true,
    data: {
      publications: list.map(toPublicPublicationDto),
    },
  });
});

// Controlled HMAC-signed private file access (never exposes raw storage paths)
router.get('/public/publications/signed/:token', (req: Request, res: Response) => {
  const db = getDb();
  const slice = ensureNewspaperSlice(db);
  const resolved = resolveSignedPublicationToken(slice, String(req.params.token ?? ''));
  if (!resolved) {
    res.status(403).json({ success: false, error: 'Download link is invalid or expired.' });
    return;
  }

  const binary = readPublicationBinary(resolved.publication, resolved.versionNumber);
  if (!binary) {
    res.status(404).json({ success: false, error: 'Stored file could not be retrieved.' });
    return;
  }

  resolved.publication.downloadCount += 1;
  saveDb(db);

  res.setHeader('Content-Type', binary.version.mimeType);
  res.setHeader('Content-Disposition', `inline; filename="${binary.version.originalFileName}"`);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.send(binary.buffer);
});

router.get('/public/publications/:id/view', (req: Request, res: Response) => {
  const db = getDb();
  const slice = ensureNewspaperSlice(db);
  const pub = ensurePublicationsSlice(slice).find((p) => p.id === req.params.id);
  if (!pub) {
    res.status(404).json({ success: false, error: 'Publication not found.' });
    return;
  }
  if (!isPubliclyAccessiblePublication(pub)) {
    res.status(403).json({ success: false, error: 'This document is restricted or not published.' });
    return;
  }

  const binary = readPublicationBinary(pub);
  if (!binary) {
    res.status(404).json({ success: false, error: 'Publication file is missing from private storage.' });
    return;
  }

  pub.viewsCount += 1;
  saveDb(db);

  res.setHeader('Content-Type', binary.version.mimeType);
  res.setHeader('Content-Disposition', `inline; filename="${binary.version.originalFileName}"`);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.send(binary.buffer);
});

router.get('/public/publications/:id/download', (req: Request, res: Response) => {
  const db = getDb();
  const slice = ensureNewspaperSlice(db);
  const pub = ensurePublicationsSlice(slice).find((p) => p.id === req.params.id);
  if (!pub) {
    res.status(404).json({ success: false, error: 'Publication not found.' });
    return;
  }
  if (!isPubliclyAccessiblePublication(pub)) {
    res.status(403).json({ success: false, error: 'This document is restricted or not published.' });
    return;
  }

  const binary = readPublicationBinary(pub);
  if (!binary) {
    res.status(404).json({ success: false, error: 'Publication file is missing from private storage.' });
    return;
  }

  pub.downloadCount += 1;
  saveDb(db);

  res.setHeader('Content-Type', binary.version.mimeType);
  res.setHeader('Content-Disposition', `attachment; filename="${binary.version.originalFileName}"`);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.send(binary.buffer);
});

// =============================================================================
// ADMIN PUBLICATIONS & DOCUMENT LIBRARY (PRIVATE STORAGE + VERSIONING)
// =============================================================================

router.use('/admin', requireAuth);

router.get('/admin/publications', requirePermission(STAFF_PERMISSIONS.NEWSPAPER_VIEW), (req: Request, res: Response) => {
  const slice = ensureNewspaperSlice(getDb());
  const pubs = ensurePublicationsSlice(slice);
  const folder = String(req.query.folder ?? '').trim().toUpperCase();
  const status = String(req.query.status ?? '').trim().toUpperCase();

  let list = [...pubs];
  if (folder && folder !== 'ALL') list = list.filter((p) => p.folder === folder);
  if (status && status !== 'ALL') list = list.filter((p) => p.status === status);

  res.json({
    success: true,
    data: {
      maxSizeMb: MAX_PUBLICATION_SIZE_MB,
      allowedExtensions: ALLOWED_PUBLICATION_EXTENSIONS,
      publications: list.map((p) => ({
        ...p,
        expired: isPublicationExpired(p),
        previewUrl: `/api/newspaper/admin/publications/${encodeURIComponent(p.id)}/preview`,
      })),
    },
  });
});

router.post('/admin/publications/upload', requirePermission(STAFF_PERMISSIONS.NEWSPAPER_EDITION_MANAGE), async (req: Request, res: Response) => {
  const db = getDb();
  const actor = getActor(req);

  const title = String(req.body?.title ?? '').trim();
  const fileName = String(req.body?.fileName ?? '').trim();
  const contentBase64 = String(req.body?.contentBase64 ?? '');
  if (!title || !fileName || !contentBase64) {
    res.status(400).json({ success: false, error: 'Title, file name, and file content are required.' });
    return;
  }

  const allowedCategories: PublicationCategory[] = [
    'NEWSPAPER_EDITION',
    'ARTICLE_DOCUMENT',
    'PHOTOGRAPH',
    'POSTER_ANNOUNCEMENT',
    'NEWSLETTER',
    'COLLEGE_REPORT',
    'CERTIFICATE_PUBLICATION',
    'VIDEO_INTERVIEW',
  ];
  const rawCategory = String(req.body?.category ?? 'NEWSPAPER_EDITION').toUpperCase();
  const category = allowedCategories.includes(rawCategory as PublicationCategory)
    ? (rawCategory as PublicationCategory)
    : 'NEWSPAPER_EDITION';

  const allowedFolders: PublicationFolder[] = [
    'HIGHTECH_TIMES',
    'PUBLICATIONS',
    'DOWNLOADS_CENTRE',
    'STUDENT_DOCUMENTS',
    'STAFF_DOCUMENTS',
  ];
  const rawFolder = String(req.body?.folder ?? 'HIGHTECH_TIMES').toUpperCase();
  const folder = allowedFolders.includes(rawFolder as PublicationFolder)
    ? (rawFolder as PublicationFolder)
    : 'HIGHTECH_TIMES';

  const allowedVisibility: PublicationVisibility[] = ['PUBLIC', 'STUDENTS_ONLY', 'INTERNAL_STAFF'];
  const rawVis = String(req.body?.visibility ?? 'PUBLIC').toUpperCase();
  const visibility = allowedVisibility.includes(rawVis as PublicationVisibility)
    ? (rawVis as PublicationVisibility)
    : 'PUBLIC';

  const result = await uploadPublicationFile({
    db,
    fileName,
    mimeType: String(req.body?.mimeType ?? ''),
    contentBase64,
    title,
    category,
    folder,
    editionNumber: String(req.body?.editionNumber ?? ''),
    monthLabel: String(req.body?.monthLabel ?? ''),
    year: Number(req.body?.year) || new Date().getFullYear(),
    description: String(req.body?.description ?? ''),
    coverImageUrl: String(req.body?.coverImageUrl ?? ''),
    authorOrDepartment: String(req.body?.authorOrDepartment ?? ''),
    visibility,
    expiresAt: req.body?.expiresAt ? String(req.body.expiresAt) : null,
    changeNote: String(req.body?.changeNote ?? ''),
    actor,
  });

  if (!result.ok) {
    res.status(result.status).json({ success: false, error: result.error });
    return;
  }

  saveDb(db);
  res.status(201).json({ success: true, data: { publication: result.publication } });
});

router.post('/admin/publications/:id/versions', requirePermission(STAFF_PERMISSIONS.NEWSPAPER_EDITION_MANAGE), async (req: Request, res: Response) => {
  const db = getDb();
  const actor = getActor(req);
  const fileName = String(req.body?.fileName ?? '').trim();
  const contentBase64 = String(req.body?.contentBase64 ?? '');
  if (!fileName || !contentBase64) {
    res.status(400).json({ success: false, error: 'Replacement file name and content are required.' });
    return;
  }

  const result = await addPublicationVersion({
    db,
    publicationId: String(req.params.id),
    fileName,
    mimeType: String(req.body?.mimeType ?? ''),
    contentBase64,
    changeNote: String(req.body?.changeNote ?? ''),
    actor,
  });

  if (!result.ok) {
    res.status(result.status).json({ success: false, error: result.error });
    return;
  }

  saveDb(db);
  res.status(201).json({ success: true, data: { publication: result.publication } });
});

router.post('/admin/publications/:id/review', requirePermission(STAFF_PERMISSIONS.NEWSPAPER_ARTICLE_REVIEW), (req: Request, res: Response) => {
  const db = getDb();
  const slice = ensureNewspaperSlice(db);
  const actor = getActor(req);
  const decision = String(req.body?.decision ?? '').toUpperCase();
  const allowed = ['APPROVE', 'PUBLISH', 'REJECT', 'ARCHIVE'] as const;
  if (!allowed.includes(decision as (typeof allowed)[number])) {
    res.status(400).json({ success: false, error: 'Invalid publication decision.' });
    return;
  }

  const updated = reviewPublication(
    slice,
    String(req.params.id),
    decision as (typeof allowed)[number],
    actor,
    String(req.body?.note ?? ''),
  );
  if (!updated) {
    res.status(404).json({ success: false, error: 'Publication not found.' });
    return;
  }

  saveDb(db);
  res.json({ success: true, data: { publication: updated } });
});

router.get('/admin/publications/:id/preview', requirePermission(STAFF_PERMISSIONS.NEWSPAPER_VIEW), (req: Request, res: Response) => {
  const slice = ensureNewspaperSlice(getDb());
  const pub = ensurePublicationsSlice(slice).find((p) => p.id === req.params.id);
  if (!pub) {
    res.status(404).json({ success: false, error: 'Publication not found.' });
    return;
  }
  const requestedVer = req.query.version ? Number(req.query.version) : undefined;
  const binary = readPublicationBinary(pub, requestedVer);
  if (!binary) {
    res.status(404).json({ success: false, error: 'File version not found in private storage.' });
    return;
  }

  res.setHeader('Content-Type', binary.version.mimeType);
  res.setHeader('Content-Disposition', `inline; filename="${binary.version.originalFileName}"`);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.send(binary.buffer);
});

router.get('/admin/publications/:id/signed-link', requirePermission(STAFF_PERMISSIONS.NEWSPAPER_VIEW), (req: Request, res: Response) => {
  const slice = ensureNewspaperSlice(getDb());
  const pub = ensurePublicationsSlice(slice).find((p) => p.id === req.params.id);
  if (!pub) {
    res.status(404).json({ success: false, error: 'Publication not found.' });
    return;
  }
  const actor = getActor(req);
  const ttl = Math.min(3600, Math.max(60, Number(req.query.ttl) || 600));
  const link = createSignedPublicationLink(pub, actor.id, ttl);
  res.json({ success: true, data: link });
});

// =============================================================================
// COMMUNICATION & PUBLICATION DISTRIBUTION CENTRE
// =============================================================================

router.get('/admin/distribution/overview', requirePermission(STAFF_PERMISSIONS.NEWSPAPER_VIEW), (_req: Request, res: Response) => {
  const db = getDb();
  const slice = ensureNewspaperSlice(db);
  const { templates, campaigns, logs } = ensureDistributionSlice(slice);
  const pubs = ensurePublicationsSlice(slice);

  res.json({
    success: true,
    data: {
      channels: getChannelReadiness(),
      audienceCounts: getAudienceCounts(db),
      templates,
      campaigns,
      logs: logs.slice(0, 100),
      distributablePublications: pubs
        .filter((p) => p.status === 'APPROVED' || p.status === 'PUBLISHED')
        .map((p) => ({
          id: p.id,
          title: p.title,
          visibility: p.visibility,
          status: p.status,
          category: p.category,
        })),
      summary: {
        totalCampaigns: campaigns.length,
        connectedChannels: getChannelReadiness().filter((c) => c.configured).length,
        totalRecipientsTargeted: campaigns.reduce((sum, c) => sum + c.recipientCount, 0),
        totalDelivered: campaigns.reduce((sum, c) => sum + c.deliveredCount, 0),
      },
    },
  });
});

router.post('/admin/distribution/campaigns', requirePermission(STAFF_PERMISSIONS.NEWSPAPER_EDITION_MANAGE), (req: Request, res: Response) => {
  const db = getDb();
  const actor = getActor(req);

  const allowedChannels: DistributionChannel[] = ['EMAIL', 'WHATSAPP', 'TELEGRAM', 'SMS', 'FACEBOOK', 'INSTAGRAM'];
  const channels = Array.isArray(req.body?.channels)
    ? req.body.channels
        .map((c: unknown) => String(c ?? '').toUpperCase())
        .filter((c: string): c is DistributionChannel => allowedChannels.includes(c as DistributionChannel))
    : [];

  const allowedAudiences: AudienceGroup[] = ['STUDENTS', 'PARENTS', 'LECTURERS', 'STAFF', 'ALUMNI', 'APPLICANTS', 'PUBLIC_SUBSCRIBERS'];
  const audiences = Array.isArray(req.body?.audiences)
    ? req.body.audiences
        .map((a: unknown) => String(a ?? '').toUpperCase())
        .filter((a: string): a is AudienceGroup => allowedAudiences.includes(a as AudienceGroup))
    : [];

  const result = createCampaignDraft({
    db,
    title: String(req.body?.title ?? ''),
    publicationId: req.body?.publicationId ? String(req.body.publicationId) : undefined,
    editionId: req.body?.editionId ? String(req.body.editionId) : undefined,
    channels,
    audiences,
    subject: String(req.body?.subject ?? ''),
    messageBody: String(req.body?.messageBody ?? ''),
    includeSecureLink: req.body?.includeSecureLink !== false,
    includePdfAttachment: Boolean(req.body?.includePdfAttachment),
    scheduledAt: req.body?.scheduledAt ? String(req.body.scheduledAt) : null,
    actor,
  });

  if (!result.ok) {
    res.status(result.status).json({ success: false, error: result.error });
    return;
  }

  saveDb(db);
  res.status(201).json({ success: true, data: { campaign: result.campaign } });
});

router.post('/admin/distribution/campaigns/:id/approve', requirePermission(STAFF_PERMISSIONS.NEWSPAPER_ARTICLE_PUBLISH), (req: Request, res: Response) => {
  const db = getDb();
  const slice = ensureNewspaperSlice(db);
  const { campaigns } = ensureDistributionSlice(slice);
  const actor = getActor(req);
  const campaign = campaigns.find((c) => c.id === req.params.id);
  if (!campaign) {
    res.status(404).json({ success: false, error: 'Campaign not found.' });
    return;
  }

  campaign.status = 'APPROVED';
  campaign.approvedBy = actor.name;
  campaign.approvedAt = new Date().toISOString();
  campaign.updatedAt = campaign.approvedAt;

  appendAudit(slice, {
    actorId: actor.id,
    actorName: actor.name,
    action: 'CAMPAIGN_APPROVED',
    entityType: 'CAMPAIGN',
    entityId: campaign.id,
    summary: `Approved distribution campaign "${campaign.title}".`,
  });
  saveDb(db);

  res.json({ success: true, data: { campaign } });
});

router.post('/admin/distribution/campaigns/:id/send', requirePermission(STAFF_PERMISSIONS.NEWSPAPER_ARTICLE_PUBLISH), async (req: Request, res: Response) => {
  const db = getDb();
  const actor = getActor(req);
  const result = await dispatchCampaignNow(db, String(req.params.id), actor, getBaseUrl(req));
  if (!result.ok) {
    res.status(result.status).json({ success: false, error: result.error });
    return;
  }
  saveDb(db);
  res.json({
    success: true,
    data: {
      campaign: result.campaign,
      deliveryLogs: result.newLogs,
    },
  });
});

router.post('/admin/distribution/templates', requirePermission(STAFF_PERMISSIONS.NEWSPAPER_SETTINGS_MANAGE), (req: Request, res: Response) => {
  const db = getDb();
  const slice = ensureNewspaperSlice(db);
  const allowedChannels: DistributionChannel[] = ['EMAIL', 'WHATSAPP', 'TELEGRAM', 'SMS', 'FACEBOOK', 'INSTAGRAM'];
  const rawCh = String(req.body?.channel ?? 'EMAIL').toUpperCase();
  const channel = allowedChannels.includes(rawCh as DistributionChannel) ? (rawCh as DistributionChannel) : 'EMAIL';

  const name = String(req.body?.name ?? '').trim();
  const subject = String(req.body?.subject ?? '').trim();
  const body = String(req.body?.body ?? '').trim();
  if (!name || !body) {
    res.status(400).json({ success: false, error: 'Template name and body are required.' });
    return;
  }

  const template = saveDistributionTemplate(slice, {
    id: req.body?.id ? String(req.body.id) : undefined,
    name,
    channel,
    subject: subject || name,
    body,
  });
  saveDb(db);
  res.status(201).json({ success: true, data: { template } });
});

export default router;
