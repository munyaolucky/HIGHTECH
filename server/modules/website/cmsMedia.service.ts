import crypto from 'node:crypto';
import path from 'node:path';
import type { PortalDatabase } from '../../data/store.ts';
import {
  readPrivateDocumentFile,
  sanitizeFileName,
  savePrivateDocumentFile,
  signDownloadToken,
  validateAndScanUpload,
  verifyDownloadToken,
} from '../documents/documents.storage.ts';
import { integrationService } from '../integrations/integration.service.ts';
import { multiProviderScannerService } from '../integrations/security/scanner.service.ts';
import type {
  WebsiteAuditLogRecord,
  WebsiteContentStatus,
  WebsiteMediaAssetRecord,
  WebsiteMediaAssociationEntityType,
  WebsiteMediaAssociationRecord,
  WebsiteMediaFolderRecord,
  WebsiteMediaKind,
  WebsiteMediaVersion,
  WebsiteMediaVisibility,
} from './website.types.ts';

export const MAX_CMS_MEDIA_SIZE_MB = 25;

export const CMS_MEDIA_EXTENSIONS = new Set([
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.gif',
  '.mp4',
  '.webm',
  '.mov',
  '.pdf',
  '.doc',
  '.docx',
  '.ppt',
  '.pptx',
  '.xls',
  '.xlsx',
  '.epub',
  '.mp3',
  '.wav',
  '.m4a',
  '.zip',
]);

const MIME_BY_EXT: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
  '.pdf': 'application/pdf',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.ppt': 'application/vnd.ms-powerpoint',
  '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  '.xls': 'application/vnd.ms-excel',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.epub': 'application/epub+zip',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.m4a': 'audio/mp4',
  '.zip': 'application/zip',
};

const DEFAULT_FOLDERS: Array<{ key: string; name: string; description: string }> = [
  { key: 'GENERAL', name: 'General', description: 'Shared college-wide media files and reusable assets.' },
  { key: 'HOMEPAGE', name: 'Homepage & Hero', description: 'Hero imagery, campaign graphics, and homepage cards.' },
  { key: 'BANNERS', name: 'Banners', description: 'Wide promotional banners for website sections and portals.' },
  { key: 'IMAGES', name: 'Images', description: 'Official campus photography, facilities, and portraits.' },
  { key: 'VIDEOS', name: 'Videos', description: 'Campus tours, speeches, interviews, and student highlights.' },
  { key: 'DOCUMENTS', name: 'Documents', description: 'Fee structures, brochures, handbooks, policies, and forms.' },
  { key: 'EBOOKS', name: 'eBooks', description: 'Digital guides, prospectuses, and college eBook editions.' },
  { key: 'NEWSPAPERS', name: 'Newspapers', description: 'Campus newspaper PDFs and magazine supplements.' },
  { key: 'EVENTS', name: 'Events', description: 'Event posters, schedules, galleries, and recap media.' },
  { key: 'COURSES', name: 'Courses', description: 'Department pamphlets, syllabi, and programme media.' },
  { key: 'GALLERY', name: 'Gallery', description: 'Curated photo collections for the public campus gallery.' },
  { key: 'DOWNLOADS', name: 'Downloads', description: 'Public downloadable packs and reference archives.' },
  { key: 'AUDIO', name: 'Audio', description: 'Podcasts, radio spots, and official audio briefings.' },
];

export interface CmsActor {
  id: string;
  fullName: string;
  roleTitle?: string;
}

export function inferCmsMime(fileName: string, fallback = 'application/octet-stream'): string {
  const ext = path.extname(fileName).toLowerCase();
  return MIME_BY_EXT[ext] ?? fallback;
}

export function inferMediaKind(ext: string): WebsiteMediaKind {
  const e = ext.toLowerCase();
  if (['.jpg', '.jpeg', '.png', '.webp', '.gif'].includes(e)) return 'IMAGE';
  if (['.mp4', '.webm', '.mov'].includes(e)) return 'VIDEO';
  if (['.mp3', '.wav', '.m4a'].includes(e)) return 'AUDIO';
  if (e === '.epub') return 'EBOOK';
  if (e === '.zip') return 'ARCHIVE';
  return 'DOCUMENT';
}

export function isSafeMediaUrl(raw?: string | null): boolean {
  if (!raw || !raw.trim()) return true;
  const trimmed = raw.trim();
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//');
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function appendCmsAudit(
  db: PortalDatabase,
  entry: Omit<WebsiteAuditLogRecord, 'id' | 'createdAt'>,
): void {
  if (!Array.isArray(db.websiteAuditLogs)) {
    db.websiteAuditLogs = [];
  }
  db.websiteAuditLogs.unshift({
    id: `wal-${crypto.randomUUID().slice(0, 10)}`,
    ...entry,
    createdAt: new Date().toISOString(),
  });
  if (db.websiteAuditLogs.length > 400) {
    db.websiteAuditLogs.length = 400;
  }
}

export function ensureCmsMediaSlice(db: PortalDatabase): {
  folders: WebsiteMediaFolderRecord[];
  assets: WebsiteMediaAssetRecord[];
} {
  if (!Array.isArray(db.websiteMediaFolders) || db.websiteMediaFolders.length === 0) {
    const now = '2026-01-10T08:00:00.000Z';
    db.websiteMediaFolders = DEFAULT_FOLDERS.map((f) => ({
      id: `cmf-${f.key.toLowerCase()}`,
      key: f.key,
      name: f.name,
      description: f.description,
      isSystem: true,
      createdById: 'system',
      createdByName: 'Website CMS',
      createdAt: now,
    }));
  }
  if (!Array.isArray(db.websiteMediaAssets)) {
    db.websiteMediaAssets = [];
  }
  return {
    folders: db.websiteMediaFolders,
    assets: db.websiteMediaAssets,
  };
}

export function isPubliclyAccessibleMedia(
  asset: WebsiteMediaAssetRecord,
  nowMs = Date.now(),
): boolean {
  if (asset.visibility !== 'PUBLIC' || asset.status !== 'PUBLISHED') return false;
  if (asset.scheduledPublishAt) {
    const ts = new Date(asset.scheduledPublishAt).getTime();
    if (!Number.isNaN(ts) && ts > nowMs) return false;
  }
  return true;
}

export function getActiveVersion(asset: WebsiteMediaAssetRecord): WebsiteMediaVersion | undefined {
  return asset.versions.find((v) => v.version === asset.currentVersion) ?? asset.versions[0];
}

export function toAdminMediaDto(asset: WebsiteMediaAssetRecord) {
  const active = getActiveVersion(asset);
  const publicReady = isPubliclyAccessibleMedia(asset);
  return {
    id: asset.id,
    title: asset.title,
    description: asset.description,
    category: asset.category,
    kind: asset.kind,
    folderId: asset.folderId,
    folderKey: asset.folderKey,
    tags: asset.tags,
    placement: asset.placement,
    coverImageUrl: asset.coverImageUrl,
    visibility: asset.visibility,
    allowDownload: asset.allowDownload,
    status: asset.status,
    seoTitle: asset.seoTitle,
    seoDescription: asset.seoDescription,
    scheduledPublishAt: asset.scheduledPublishAt,
    publishedAt: asset.publishedAt,
    approvedAt: asset.approvedAt,
    approvedByName: asset.approvedByName,
    archivedAt: asset.archivedAt,
    reviewNote: asset.reviewNote,
    currentVersion: asset.currentVersion,
    originalFileName: active?.originalFileName ?? '',
    mimeType: active?.mimeType ?? 'application/octet-stream',
    extension: active?.extension ?? '',
    sizeBytes: active?.sizeBytes ?? 0,
    checksumSha256: active?.checksumSha256 ?? '',
    scanStatus: active?.scanStatus ?? 'VERIFIED_CLEAN',
    scanSummary: active?.scanSummary ?? '',
    viewsCount: asset.viewsCount,
    downloadCount: asset.downloadCount,
    updatedByName: asset.updatedByName,
    createdAt: asset.createdAt,
    updatedAt: asset.updatedAt,
    previewUrl: `/api/website/media/${asset.id}/preview`,
    publicViewUrl: publicReady ? `/api/website/media/public/${asset.id}/view` : null,
    publicDownloadUrl:
      publicReady && asset.allowDownload ? `/api/website/media/public/${asset.id}/download` : null,
    versions: asset.versions.map((v) => ({
      version: v.version,
      originalFileName: v.originalFileName,
      mimeType: v.mimeType,
      extension: v.extension,
      sizeBytes: v.sizeBytes,
      checksumSha256: v.checksumSha256,
      scanStatus: v.scanStatus,
      scanSummary: v.scanSummary,
      changeNote: v.changeNote,
      uploadedByName: v.uploadedByName,
      uploadedAt: v.uploadedAt,
    })),
  };
}

export function toPublicMediaDto(asset: WebsiteMediaAssetRecord) {
  const active = getActiveVersion(asset);
  return {
    id: asset.id,
    title: asset.title,
    description: asset.description,
    category: asset.category,
    kind: asset.kind,
    folderKey: asset.folderKey,
    tags: asset.tags,
    placement: asset.placement,
    coverImageUrl: asset.coverImageUrl,
    allowDownload: asset.allowDownload,
    seoTitle: asset.seoTitle,
    seoDescription: asset.seoDescription,
    publishedAt: asset.publishedAt,
    originalFileName: active?.originalFileName ?? '',
    mimeType: active?.mimeType ?? 'application/octet-stream',
    extension: active?.extension ?? '',
    sizeBytes: active?.sizeBytes ?? 0,
    viewUrl: `/api/website/media/public/${asset.id}/view`,
    downloadUrl: asset.allowDownload ? `/api/website/media/public/${asset.id}/download` : null,
  };
}

export function getMediaOverview(db: PortalDatabase) {
  const { folders, assets } = ensureCmsMediaSlice(db);
  const byKind: Record<WebsiteMediaKind, number> = {
    IMAGE: 0,
    VIDEO: 0,
    DOCUMENT: 0,
    EBOOK: 0,
    AUDIO: 0,
    ARCHIVE: 0,
  };
  let totalBytes = 0;
  let publishedCount = 0;
  let pendingApprovalCount = 0;
  let draftCount = 0;
  let archivedCount = 0;
  let totalViews = 0;
  let totalDownloads = 0;

  for (const asset of assets) {
    byKind[asset.kind] = (byKind[asset.kind] ?? 0) + 1;
    const latest = getActiveVersion(asset);
    totalBytes += latest?.sizeBytes ?? 0;
    if (asset.status === 'PUBLISHED') publishedCount += 1;
    else if (asset.status === 'PENDING_APPROVAL') pendingApprovalCount += 1;
    else if (asset.status === 'DRAFT') draftCount += 1;
    else if (asset.status === 'ARCHIVED') archivedCount += 1;
    totalViews += asset.viewsCount;
    totalDownloads += asset.downloadCount;
  }

  const recentAssets = [...assets]
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, 6)
    .map(toAdminMediaDto);

  return {
    totalAssets: assets.length,
    totalFolders: folders.length,
    totalBytes,
    publishedCount,
    pendingApprovalCount,
    draftCount,
    archivedCount,
    totalViews,
    totalDownloads,
    byKind,
    recentAssets,
    recentAuditLogs: (db.websiteAuditLogs ?? []).slice(0, 8),
  };
}

export function listMediaFolders(db: PortalDatabase) {
  const { folders, assets } = ensureCmsMediaSlice(db);
  return folders.map((f) => ({
    ...f,
    assetCount: assets.filter((a) => a.folderId === f.id && a.status !== 'ARCHIVED').length,
  }));
}

export function createMediaFolder(
  db: PortalDatabase,
  input: { name: string; description?: string },
  actor: CmsActor,
): { ok: true; folder: WebsiteMediaFolderRecord } | { ok: false; status: number; error: string } {
  const { folders } = ensureCmsMediaSlice(db);
  const name = String(input.name || '').trim();
  if (name.length < 2 || name.length > 60) {
    return { ok: false, status: 400, error: 'Folder name must be between 2 and 60 characters.' };
  }
  const key = name
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 32);
  if (!key) {
    return { ok: false, status: 400, error: 'Folder name must contain letters or numbers.' };
  }
  if (folders.some((f) => f.key === key)) {
    return { ok: false, status: 409, error: `A folder matching "${name}" already exists.` };
  }

  const folder: WebsiteMediaFolderRecord = {
    id: `cmf-${crypto.randomUUID().slice(0, 8)}`,
    key,
    name,
    description: String(input.description || '').trim().slice(0, 200),
    isSystem: false,
    createdById: actor.id,
    createdByName: actor.fullName,
    createdAt: new Date().toISOString(),
  };
  folders.push(folder);

  appendCmsAudit(db, {
    entityType: 'MEDIA_FOLDER',
    entityId: folder.id,
    entityLabel: folder.name,
    action: 'FOLDER_CREATED',
    actorId: actor.id,
    actorName: actor.fullName,
    actorRole: actor.roleTitle || 'Staff',
    detail: `Created CMS media folder "${folder.name}" (${folder.key}).`,
  });

  return { ok: true, folder };
}

export function listMediaAssets(
  db: PortalDatabase,
  filters: {
    q?: string;
    kind?: string;
    folderId?: string;
    folderKey?: string;
    status?: string;
    visibility?: string;
    category?: string;
    dateFrom?: string;
    dateTo?: string;
  } = {},
) {
  const { assets } = ensureCmsMediaSlice(db);
  const q = (filters.q || '').trim().toLowerCase();
  const fromMs = filters.dateFrom ? new Date(filters.dateFrom).getTime() : NaN;
  const toMs = filters.dateTo ? new Date(filters.dateTo).getTime() : NaN;

  return assets
    .filter((asset) => {
      if (filters.kind && filters.kind !== 'ALL' && asset.kind !== filters.kind) return false;
      if (filters.folderId && filters.folderId !== 'ALL' && asset.folderId !== filters.folderId) return false;
      if (filters.folderKey && filters.folderKey !== 'ALL' && asset.folderKey !== filters.folderKey) return false;
      if (filters.status && filters.status !== 'ALL' && asset.status !== filters.status) return false;
      if (filters.visibility && filters.visibility !== 'ALL' && asset.visibility !== filters.visibility) return false;
      if (filters.category && filters.category !== 'ALL' && asset.category.toLowerCase() !== filters.category.toLowerCase()) return false;
      if (!Number.isNaN(fromMs) && new Date(asset.createdAt).getTime() < fromMs) return false;
      if (!Number.isNaN(toMs) && new Date(asset.createdAt).getTime() > toMs + 86_400_000) return false;
      if (q) {
        const active = getActiveVersion(asset);
        const hay = [
          asset.title,
          asset.description,
          asset.category,
          asset.folderKey,
          asset.placement,
          active?.originalFileName ?? '',
          ...asset.tags,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .map(toAdminMediaDto);
}

export function listPublicMediaAssets(
  db: PortalDatabase,
  filters: {
    q?: string;
    kind?: string;
    folderKey?: string;
    category?: string;
    placement?: string;
  } = {},
) {
  const { assets } = ensureCmsMediaSlice(db);
  const nowMs = Date.now();
  const q = (filters.q || '').trim().toLowerCase();

  return assets
    .filter((asset) => {
      if (!isPubliclyAccessibleMedia(asset, nowMs)) return false;
      if (filters.kind && filters.kind !== 'ALL' && asset.kind !== filters.kind) return false;
      if (filters.folderKey && filters.folderKey !== 'ALL' && asset.folderKey !== filters.folderKey) return false;
      if (filters.category && filters.category !== 'ALL' && asset.category.toLowerCase() !== filters.category.toLowerCase()) return false;
      if (filters.placement && asset.placement.toLowerCase() !== filters.placement.toLowerCase()) return false;
      if (q) {
        const hay = [asset.title, asset.description, asset.category, ...asset.tags].join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => (b.publishedAt || b.updatedAt).localeCompare(a.publishedAt || a.updatedAt))
    .map(toPublicMediaDto);
}

function normalizeTags(raw?: string[] | string): string[] {
  const arr = Array.isArray(raw)
    ? raw
    : typeof raw === 'string'
    ? raw.split(',')
    : [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of arr) {
    const cleaned = String(item || '').trim().slice(0, 40);
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(cleaned);
    }
  }
  return out.slice(0, 15);
}

function normalizeVisibility(raw?: string): WebsiteMediaVisibility {
  if (raw === 'STUDENTS_ONLY' || raw === 'INTERNAL_STAFF') return raw;
  return 'PUBLIC';
}

async function validateScanAndPersist(params: {
  fileName: string;
  mimeType?: string;
  contentBase64: string;
  title: string;
  folderKey: string;
}): Promise<
  | {
      ok: true;
      safeName: string;
      ext: string;
      inferredMime: string;
      storagePath: string;
      checksumSha256: string;
      byteLength: number;
      scanSummary: string;
    }
  | { ok: false; status: number; error: string }
> {
  const safeName = sanitizeFileName(params.fileName);
  const ext = path.extname(safeName).toLowerCase();
  if (!ext || !CMS_MEDIA_EXTENSIONS.has(ext)) {
    return {
      ok: false,
      status: 422,
      error: `Security Quarantine: File "${safeName}" uses an unsupported or prohibited extension. Permitted formats: JPG, PNG, WebP, GIF, MP4, WebM, MOV, PDF, DOC/DOCX, PPT/PPTX, XLS/XLSX, EPUB, MP3, WAV, M4A, ZIP.`,
    };
  }
  if (!params.contentBase64 || !params.contentBase64.trim()) {
    return { ok: false, status: 400, error: 'File payload is empty.' };
  }

  const inferredMime = inferCmsMime(safeName, params.mimeType || 'application/octet-stream');
  const validation = validateAndScanUpload({
    fileName: safeName,
    mimeType: inferredMime,
    contentBase64: params.contentBase64,
    maxSizeMb: MAX_CMS_MEDIA_SIZE_MB,
  });
  if (!validation.ok) {
    return {
      ok: false,
      status: validation.scanStatus === 'QUARANTINED' ? 422 : 400,
      error: validation.error || 'File failed security validation.',
    };
  }

  const stripped = params.contentBase64.includes(',')
    ? params.contentBase64.slice(params.contentBase64.indexOf(',') + 1)
    : params.contentBase64;
  const rawBuffer = Buffer.from(stripped.trim(), 'base64');

  const integrationCfg = integrationService.getConfig();
  const scanOutcome = await multiProviderScannerService.scan(
    { fileName: safeName, mimeType: inferredMime, buffer: rawBuffer },
    integrationCfg.security,
  );
  if (!scanOutcome.allowed) {
    return {
      ok: false,
      status: 422,
      error: `Upload blocked by malware scanner: ${scanOutcome.summary}`,
    };
  }

  const year = String(new Date().getFullYear());
  const stored = savePrivateDocumentFile({
    academicYear: year,
    moduleKey: `WEBSITE_CMS_${params.folderKey.replace(/[^A-Z0-9_-]/g, '') || 'GENERAL'}`,
    fileName: safeName,
    contentBase64: params.contentBase64,
    title: params.title,
  });

  return {
    ok: true,
    safeName,
    ext,
    inferredMime,
    storagePath: stored.storagePath,
    checksumSha256: stored.checksumSha256,
    byteLength: stored.byteLength,
    scanSummary: scanOutcome.summary || 'Verified clean.',
  };
}

export function findDuplicateByChecksum(
  db: PortalDatabase,
  checksumSha256: string,
  excludeAssetId?: string,
): WebsiteMediaAssetRecord | undefined {
  const { assets } = ensureCmsMediaSlice(db);
  return assets.find(
    (a) =>
      a.id !== excludeAssetId &&
      a.status !== 'ARCHIVED' &&
      a.versions.some((v) => v.checksumSha256 === checksumSha256),
  );
}

export async function uploadMediaAsset(params: {
  db: PortalDatabase;
  fileName: string;
  mimeType?: string;
  contentBase64: string;
  title?: string;
  description?: string;
  category?: string;
  folderId?: string;
  folderKey?: string;
  tags?: string[] | string;
  placement?: string;
  coverImageUrl?: string | null;
  visibility?: string;
  allowDownload?: boolean;
  seoTitle?: string;
  seoDescription?: string;
  scheduledPublishAt?: string | null;
  submitForApproval?: boolean;
  allowDuplicate?: boolean;
  changeNote?: string;
  actor: CmsActor;
}): Promise<
  | { ok: true; asset: WebsiteMediaAssetRecord }
  | { ok: false; status: number; error: string; duplicateOf?: { id: string; title: string; folderKey: string } }
> {
  const { folders, assets } = ensureCmsMediaSlice(params.db);
  if (!isSafeMediaUrl(params.coverImageUrl)) {
    return { ok: false, status: 400, error: 'Cover image URL must use https://, http://, or a safe relative path.' };
  }

  const folder =
    folders.find((f) => f.id === params.folderId) ??
    folders.find((f) => f.key === String(params.folderKey || '').toUpperCase()) ??
    folders[0];

  const stripped = (params.contentBase64 || '').includes(',')
    ? params.contentBase64.slice(params.contentBase64.indexOf(',') + 1)
    : params.contentBase64 || '';
  const previewBuf = Buffer.from(stripped.trim(), 'base64');
  const preliminarySha = previewBuf.length > 0
    ? crypto.createHash('sha256').update(previewBuf).digest('hex')
    : '';

  if (preliminarySha && !params.allowDuplicate) {
    const duplicate = findDuplicateByChecksum(params.db, preliminarySha);
    if (duplicate) {
      return {
        ok: false,
        status: 409,
        error: `Duplicate file detected: "${duplicate.title}" already exists in ${duplicate.folderKey}.`,
        duplicateOf: { id: duplicate.id, title: duplicate.title, folderKey: duplicate.folderKey },
      };
    }
  }

  const baseTitle = String(params.title || path.parse(params.fileName || 'Untitled').name)
    .trim()
    .slice(0, 140);

  const saved = await validateScanAndPersist({
    fileName: params.fileName,
    mimeType: params.mimeType,
    contentBase64: params.contentBase64,
    title: baseTitle || 'CMS Asset',
    folderKey: folder.key,
  });
  if (!saved.ok) {
    appendCmsAudit(params.db, {
      entityType: 'MEDIA_ASSET',
      entityId: 'quarantined',
      entityLabel: sanitizeFileName(params.fileName || 'upload'),
      action: 'UPLOAD_BLOCKED',
      actorId: params.actor.id,
      actorName: params.actor.fullName,
      actorRole: params.actor.roleTitle || 'Staff',
      detail: saved.error,
    });
    return saved;
  }

  const now = new Date().toISOString();
  const status: WebsiteContentStatus = params.submitForApproval ? 'PENDING_APPROVAL' : 'DRAFT';
  const kind = inferMediaKind(saved.ext);
  const scheduled =
    params.scheduledPublishAt && !Number.isNaN(new Date(params.scheduledPublishAt).getTime())
      ? new Date(params.scheduledPublishAt).toISOString()
      : null;

  const version: WebsiteMediaVersion = {
    version: 1,
    originalFileName: saved.safeName,
    storagePath: saved.storagePath,
    mimeType: saved.inferredMime,
    extension: saved.ext,
    sizeBytes: saved.byteLength,
    checksumSha256: saved.checksumSha256,
    scanStatus: 'VERIFIED_CLEAN',
    scanSummary: saved.scanSummary,
    changeNote: String(params.changeNote || 'Initial upload').trim().slice(0, 200),
    uploadedById: params.actor.id,
    uploadedByName: params.actor.fullName,
    uploadedAt: now,
  };

  const asset: WebsiteMediaAssetRecord = {
    id: `cma-${crypto.randomUUID().slice(0, 10)}`,
    title: baseTitle || saved.safeName,
    description: String(params.description || '').trim().slice(0, 600),
    category: String(params.category || kind).trim().slice(0, 60),
    kind,
    folderId: folder.id,
    folderKey: folder.key,
    tags: normalizeTags(params.tags),
    placement: String(params.placement || '').trim().slice(0, 80),
    coverImageUrl: params.coverImageUrl?.trim() || null,
    visibility: normalizeVisibility(params.visibility),
    allowDownload: params.allowDownload !== false,
    status,
    seoTitle: String(params.seoTitle || baseTitle).trim().slice(0, 120),
    seoDescription: String(params.seoDescription || params.description || '').trim().slice(0, 240),
    scheduledPublishAt: scheduled,
    publishedAt: null,
    approvedAt: null,
    approvedById: null,
    approvedByName: null,
    archivedAt: null,
    reviewNote: null,
    currentVersion: 1,
    versions: [version],
    viewsCount: 0,
    downloadCount: 0,
    updatedById: params.actor.id,
    updatedByName: params.actor.fullName,
    createdAt: now,
    updatedAt: now,
  };

  assets.unshift(asset);
  appendCmsAudit(params.db, {
    entityType: 'MEDIA_ASSET',
    entityId: asset.id,
    entityLabel: asset.title,
    action: 'MEDIA_UPLOADED',
    actorId: params.actor.id,
    actorName: params.actor.fullName,
    actorRole: params.actor.roleTitle || 'Staff',
    detail: `Uploaded ${saved.safeName} (${kind}, ${(saved.byteLength / 1024).toFixed(1)} KB) to ${folder.name} [${status}].`,
  });

  return { ok: true, asset };
}

export async function replaceMediaAssetVersion(params: {
  db: PortalDatabase;
  assetId: string;
  fileName: string;
  mimeType?: string;
  contentBase64: string;
  changeNote?: string;
  actor: CmsActor;
}): Promise<{ ok: true; asset: WebsiteMediaAssetRecord } | { ok: false; status: number; error: string }> {
  const { assets } = ensureCmsMediaSlice(params.db);
  const asset = assets.find((a) => a.id === params.assetId);
  if (!asset) return { ok: false, status: 404, error: 'Media asset not found.' };

  const saved = await validateScanAndPersist({
    fileName: params.fileName,
    mimeType: params.mimeType,
    contentBase64: params.contentBase64,
    title: asset.title,
    folderKey: asset.folderKey,
  });
  if (!saved.ok) {
    appendCmsAudit(params.db, {
      entityType: 'MEDIA_ASSET',
      entityId: asset.id,
      entityLabel: asset.title,
      action: 'VERSION_REPLACE_BLOCKED',
      actorId: params.actor.id,
      actorName: params.actor.fullName,
      actorRole: params.actor.roleTitle || 'Staff',
      detail: saved.error,
    });
    return saved;
  }

  const now = new Date().toISOString();
  const nextVersion = asset.currentVersion + 1;
  asset.versions.unshift({
    version: nextVersion,
    originalFileName: saved.safeName,
    storagePath: saved.storagePath,
    mimeType: saved.inferredMime,
    extension: saved.ext,
    sizeBytes: saved.byteLength,
    checksumSha256: saved.checksumSha256,
    scanStatus: 'VERIFIED_CLEAN',
    scanSummary: saved.scanSummary,
    changeNote: String(params.changeNote || `Replaced with ${saved.safeName}`).trim().slice(0, 200),
    uploadedById: params.actor.id,
    uploadedByName: params.actor.fullName,
    uploadedAt: now,
  });
  asset.currentVersion = nextVersion;
  asset.kind = inferMediaKind(saved.ext);
  // Replacing a file always requires editorial re-approval before public release.
  asset.status = 'PENDING_APPROVAL';
  asset.approvedAt = null;
  asset.approvedById = null;
  asset.approvedByName = null;
  asset.publishedAt = null;
  asset.reviewNote = 'New file version uploaded — pending editorial re-approval.';
  asset.updatedById = params.actor.id;
  asset.updatedByName = params.actor.fullName;
  asset.updatedAt = now;

  appendCmsAudit(params.db, {
    entityType: 'MEDIA_ASSET',
    entityId: asset.id,
    entityLabel: asset.title,
    action: 'MEDIA_VERSION_REPLACED',
    actorId: params.actor.id,
    actorName: params.actor.fullName,
    actorRole: params.actor.roleTitle || 'Staff',
    detail: `Uploaded v${nextVersion} (${saved.safeName}); status reset to PENDING_APPROVAL for re-review.`,
  });

  return { ok: true, asset };
}

export function updateMediaMetadata(
  db: PortalDatabase,
  assetId: string,
  patch: {
    title?: string;
    description?: string;
    category?: string;
    folderId?: string;
    tags?: string[] | string;
    placement?: string;
    coverImageUrl?: string | null;
    visibility?: string;
    allowDownload?: boolean;
    seoTitle?: string;
    seoDescription?: string;
    scheduledPublishAt?: string | null;
  },
  actor: CmsActor,
): { ok: true; asset: WebsiteMediaAssetRecord } | { ok: false; status: number; error: string } {
  const { folders, assets } = ensureCmsMediaSlice(db);
  const asset = assets.find((a) => a.id === assetId);
  if (!asset) return { ok: false, status: 404, error: 'Media asset not found.' };
  if (patch.coverImageUrl !== undefined && !isSafeMediaUrl(patch.coverImageUrl)) {
    return { ok: false, status: 400, error: 'Cover image URL must use https://, http://, or a safe relative path.' };
  }

  if (patch.title !== undefined) {
    const t = String(patch.title).trim();
    if (!t) return { ok: false, status: 400, error: 'Title cannot be empty.' };
    asset.title = t.slice(0, 140);
  }
  if (patch.description !== undefined) asset.description = String(patch.description).trim().slice(0, 600);
  if (patch.category !== undefined) asset.category = String(patch.category).trim().slice(0, 60);
  if (patch.placement !== undefined) asset.placement = String(patch.placement).trim().slice(0, 80);
  if (patch.tags !== undefined) asset.tags = normalizeTags(patch.tags);
  if (patch.coverImageUrl !== undefined) asset.coverImageUrl = patch.coverImageUrl?.trim() || null;
  if (patch.visibility !== undefined) asset.visibility = normalizeVisibility(patch.visibility);
  if (patch.allowDownload !== undefined) asset.allowDownload = Boolean(patch.allowDownload);
  if (patch.seoTitle !== undefined) asset.seoTitle = String(patch.seoTitle).trim().slice(0, 120);
  if (patch.seoDescription !== undefined) asset.seoDescription = String(patch.seoDescription).trim().slice(0, 240);
  if (patch.scheduledPublishAt !== undefined) {
    asset.scheduledPublishAt =
      patch.scheduledPublishAt && !Number.isNaN(new Date(patch.scheduledPublishAt).getTime())
        ? new Date(patch.scheduledPublishAt).toISOString()
        : null;
  }
  if (patch.folderId) {
    const folder = folders.find((f) => f.id === patch.folderId);
    if (!folder) return { ok: false, status: 400, error: 'Selected folder does not exist.' };
    asset.folderId = folder.id;
    asset.folderKey = folder.key;
  }

  asset.updatedById = actor.id;
  asset.updatedByName = actor.fullName;
  asset.updatedAt = new Date().toISOString();

  appendCmsAudit(db, {
    entityType: 'MEDIA_ASSET',
    entityId: asset.id,
    entityLabel: asset.title,
    action: 'MEDIA_UPDATED',
    actorId: actor.id,
    actorName: actor.fullName,
    actorRole: actor.roleTitle || 'Staff',
    detail: `Updated metadata (${asset.folderKey}, visibility=${asset.visibility}, download=${asset.allowDownload ? 'ON' : 'OFF'}).`,
  });

  return { ok: true, asset };
}

export function transitionMediaStatus(
  db: PortalDatabase,
  assetId: string,
  action: 'SUBMIT' | 'APPROVE' | 'PUBLISH' | 'ARCHIVE' | 'REJECT' | 'RESTORE',
  actor: CmsActor,
  note?: string,
): { ok: true; asset: WebsiteMediaAssetRecord } | { ok: false; status: number; error: string } {
  const { assets } = ensureCmsMediaSlice(db);
  const asset = assets.find((a) => a.id === assetId);
  if (!asset) return { ok: false, status: 404, error: 'Media asset not found.' };

  const now = new Date().toISOString();
  const cleanedNote = String(note || '').trim().slice(0, 260) || null;

  if (action === 'SUBMIT') {
    asset.status = 'PENDING_APPROVAL';
  } else if (action === 'APPROVE' || action === 'PUBLISH') {
    asset.status = 'PUBLISHED';
    asset.approvedAt = now;
    asset.approvedById = actor.id;
    asset.approvedByName = actor.fullName;
    asset.publishedAt = asset.publishedAt ?? now;
    asset.archivedAt = null;
  } else if (action === 'REJECT') {
    asset.status = 'DRAFT';
    asset.publishedAt = null;
  } else if (action === 'ARCHIVE') {
    asset.status = 'ARCHIVED';
    asset.archivedAt = now;
  } else if (action === 'RESTORE') {
    asset.status = 'DRAFT';
    asset.archivedAt = null;
  } else {
    return { ok: false, status: 400, error: 'Unsupported status action.' };
  }

  asset.reviewNote = cleanedNote ?? asset.reviewNote;
  asset.updatedById = actor.id;
  asset.updatedByName = actor.fullName;
  asset.updatedAt = now;

  appendCmsAudit(db, {
    entityType: 'MEDIA_ASSET',
    entityId: asset.id,
    entityLabel: asset.title,
    action: `MEDIA_${action}`,
    actorId: actor.id,
    actorName: actor.fullName,
    actorRole: actor.roleTitle || 'Staff',
    detail: cleanedNote ? `${action} applied: ${cleanedNote}` : `Status transitioned to ${asset.status}.`,
  });

  return { ok: true, asset };
}

export function deleteMediaAsset(
  db: PortalDatabase,
  assetId: string,
  actor: CmsActor,
): { ok: true } | { ok: false; status: number; error: string } {
  const { assets } = ensureCmsMediaSlice(db);
  const idx = assets.findIndex((a) => a.id === assetId);
  if (idx === -1) return { ok: false, status: 404, error: 'Media asset not found.' };
  const [removed] = assets.splice(idx, 1);
  appendCmsAudit(db, {
    entityType: 'MEDIA_ASSET',
    entityId: removed.id,
    entityLabel: removed.title,
    action: 'MEDIA_DELETED',
    actorId: actor.id,
    actorName: actor.fullName,
    actorRole: actor.roleTitle || 'Staff',
    detail: `Removed media asset "${removed.title}" (${removed.folderKey}) from library index.`,
  });
  return { ok: true };
}

export function readMediaBinary(
  asset: WebsiteMediaAssetRecord,
  versionNumber?: number,
): { buffer: Buffer; version: WebsiteMediaVersion } | null {
  const version = versionNumber
    ? asset.versions.find((v) => v.version === versionNumber)
    : getActiveVersion(asset);
  if (!version) return null;
  const buffer = readPrivateDocumentFile(version.storagePath);
  if (!buffer) return null;
  return { buffer, version };
}

export function createSignedMediaLink(
  asset: WebsiteMediaAssetRecord,
  userId: string,
  ttlSeconds = 600,
) {
  const signed = signDownloadToken(
    { docId: asset.id, version: asset.currentVersion, userId },
    ttlSeconds,
  );
  return {
    url: `/api/website/media/public/signed/${signed.token}`,
    expiresAt: signed.expiresAt,
  };
}

export function resolveSignedMediaToken(db: PortalDatabase, token: string) {
  const parsed = verifyDownloadToken(token);
  if (!parsed) return null;
  const { assets } = ensureCmsMediaSlice(db);
  const asset = assets.find((a) => a.id === parsed.docId);
  if (!asset) return null;
  const binary = readMediaBinary(asset, parsed.version);
  if (!binary) return null;
  return { asset, ...binary };
}

export function listCmsAuditLogs(
  db: PortalDatabase,
  filters: { entityType?: string; q?: string; limit?: number } = {},
) {
  const logs = Array.isArray(db.websiteAuditLogs) ? db.websiteAuditLogs : [];
  const q = (filters.q || '').trim().toLowerCase();
  const limit = Math.max(1, Math.min(250, Number(filters.limit || 100)));

  return logs
    .filter((log) => {
      if (filters.entityType && filters.entityType !== 'ALL' && log.entityType !== filters.entityType) {
        return false;
      }
      if (q) {
        const hay = `${log.entityLabel} ${log.action} ${log.actorName} ${log.actorRole} ${log.detail}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .slice(0, limit);
}

const VALID_MEDIA_ASSOCIATION_ENTITY_TYPES = new Set<WebsiteMediaAssociationEntityType>([
  'DEPARTMENT',
  'PROGRAMME',
  'EVENT',
  'NEWS',
  'ANNOUNCEMENT',
  'PAGE',
]);

export function ensureCmsMediaAssociationsSlice(db: PortalDatabase): WebsiteMediaAssociationRecord[] {
  if (!Array.isArray(db.websiteMediaAssociations)) {
    db.websiteMediaAssociations = [];
  }
  return db.websiteMediaAssociations;
}

export function listMediaAssociations(
  db: PortalDatabase,
  mediaId: string,
): { ok: true; associations: WebsiteMediaAssociationRecord[] } | { ok: false; status: number; error: string } {
  const { assets } = ensureCmsMediaSlice(db);
  const asset = assets.find((a) => a.id === mediaId);
  if (!asset) {
    return { ok: false, status: 404, error: 'Media asset not found.' };
  }
  const associations = ensureCmsMediaAssociationsSlice(db)
    .filter((item) => item.mediaId === mediaId)
    .sort((a, b) => a.displayOrder - b.displayOrder || b.createdAt.localeCompare(a.createdAt));
  return { ok: true, associations };
}

export function createMediaAssociation(
  db: PortalDatabase,
  payload: Record<string, unknown>,
  actor: CmsActor,
): { ok: true; association: WebsiteMediaAssociationRecord } | { ok: false; status: number; error: string } {
  const mediaId = String(payload.mediaId ?? '').trim();
  const entityTypeRaw = String(payload.entityType ?? '').trim().toUpperCase() as WebsiteMediaAssociationEntityType;
  const entityId = String(payload.entityId ?? '').trim().slice(0, 120);
  const usage = String(payload.usage ?? '').trim().slice(0, 120);
  const displayOrderRaw = Number(payload.displayOrder ?? 0);
  const displayOrder = Number.isFinite(displayOrderRaw) && displayOrderRaw >= 0 ? Math.floor(displayOrderRaw) : 0;

  if (!mediaId) {
    return { ok: false, status: 400, error: 'A valid mediaId is required.' };
  }
  if (!VALID_MEDIA_ASSOCIATION_ENTITY_TYPES.has(entityTypeRaw)) {
    return {
      ok: false,
      status: 400,
      error: 'entityType must be DEPARTMENT, PROGRAMME, EVENT, NEWS, ANNOUNCEMENT, or PAGE.',
    };
  }
  if (!entityId) {
    return { ok: false, status: 400, error: 'Target content identifier (entityId) is required.' };
  }
  if (!usage) {
    return { ok: false, status: 400, error: 'Usage label is required (e.g., Hero banner, Gallery, Brochure).' };
  }

  const { assets } = ensureCmsMediaSlice(db);
  const asset = assets.find((a) => a.id === mediaId);
  if (!asset) {
    return { ok: false, status: 404, error: 'Media asset not found.' };
  }

  const associations = ensureCmsMediaAssociationsSlice(db);
  const duplicate = associations.find(
    (item) =>
      item.mediaId === mediaId &&
      item.entityType === entityTypeRaw &&
      item.entityId.toLowerCase() === entityId.toLowerCase() &&
      item.usage.toLowerCase() === usage.toLowerCase(),
  );
  if (duplicate) {
    return { ok: false, status: 409, error: 'This media file is already attached with the same usage label.' };
  }

  const record: WebsiteMediaAssociationRecord = {
    id: `wma-${crypto.randomUUID().slice(0, 10)}`,
    mediaId,
    entityType: entityTypeRaw,
    entityId,
    usage,
    displayOrder,
    createdById: actor.id,
    createdByName: actor.fullName,
    createdAt: new Date().toISOString(),
  };

  associations.unshift(record);
  appendCmsAudit(db, {
    entityType: 'MEDIA_ASSET',
    entityId: asset.id,
    entityLabel: asset.title,
    action: 'MEDIA_ASSOCIATED',
    actorId: actor.id,
    actorName: actor.fullName,
    actorRole: actor.roleTitle || 'Staff',
    detail: `Attached "${asset.title}" to ${entityTypeRaw} (${entityId}) as "${usage}".`,
  });

  return { ok: true, association: record };
}

export function removeMediaAssociation(
  db: PortalDatabase,
  associationId: string,
  actor: CmsActor,
): { ok: true; removed: WebsiteMediaAssociationRecord } | { ok: false; status: number; error: string } {
  const associations = ensureCmsMediaAssociationsSlice(db);
  const index = associations.findIndex((item) => item.id === associationId);
  if (index === -1) {
    return { ok: false, status: 404, error: 'Media association was not found.' };
  }

  const association = associations[index];
  const { assets } = ensureCmsMediaSlice(db);
  const asset = assets.find((a) => a.id === association.mediaId);

  // Detach the association record only; never delete the original media file.
  associations.splice(index, 1);

  appendCmsAudit(db, {
    entityType: 'MEDIA_ASSET',
    entityId: association.mediaId,
    entityLabel: asset?.title ?? association.mediaId,
    action: 'MEDIA_DISASSOCIATED',
    actorId: actor.id,
    actorName: actor.fullName,
    actorRole: actor.roleTitle || 'Staff',
    detail: `Detached "${asset?.title ?? association.mediaId}" from ${association.entityType} (${association.entityId}) [${association.usage}].`,
  });

  return { ok: true, removed: association };
}
