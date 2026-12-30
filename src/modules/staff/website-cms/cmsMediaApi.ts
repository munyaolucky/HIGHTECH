export type CmsMediaKind = 'IMAGE' | 'VIDEO' | 'DOCUMENT' | 'EBOOK' | 'AUDIO' | 'ARCHIVE';
export type CmsMediaVisibility = 'PUBLIC' | 'STUDENTS_ONLY' | 'INTERNAL_STAFF';
export type CmsMediaStatus = 'DRAFT' | 'PENDING_APPROVAL' | 'PUBLISHED' | 'ARCHIVED';
export type CmsMediaAssociationEntityType =
  | 'DEPARTMENT'
  | 'PROGRAMME'
  | 'EVENT'
  | 'NEWS'
  | 'ANNOUNCEMENT'
  | 'PAGE';

export interface CmsMediaAssociationItem {
  id: string;
  mediaId: string;
  entityType: CmsMediaAssociationEntityType;
  entityId: string;
  usage: string;
  displayOrder: number;
  createdById: string;
  createdByName: string;
  createdAt: string;
}

export interface CmsMediaAssociationInput {
  mediaId: string;
  entityType: CmsMediaAssociationEntityType;
  entityId: string;
  usage: string;
  displayOrder?: number;
}

export interface CmsMediaFolderItem {
  id: string;
  key: string;
  name: string;
  description: string;
  isSystem: boolean;
  assetCount: number;
  createdAt: string;
}

export interface CmsMediaVersionItem {
  version: number;
  originalFileName: string;
  mimeType: string;
  extension: string;
  sizeBytes: number;
  checksumSha256: string;
  scanStatus: 'VERIFIED_CLEAN' | 'QUARANTINED';
  scanSummary: string;
  changeNote: string;
  uploadedByName: string;
  uploadedAt: string;
}

export interface CmsMediaAssetItem {
  id: string;
  title: string;
  description: string;
  category: string;
  kind: CmsMediaKind;
  folderId: string;
  folderKey: string;
  tags: string[];
  placement: string;
  coverImageUrl: string | null;
  visibility: CmsMediaVisibility;
  allowDownload: boolean;
  status: CmsMediaStatus;
  seoTitle: string;
  seoDescription: string;
  scheduledPublishAt: string | null;
  publishedAt: string | null;
  approvedAt: string | null;
  approvedByName: string | null;
  archivedAt: string | null;
  reviewNote: string | null;
  currentVersion: number;
  originalFileName: string;
  mimeType: string;
  extension: string;
  sizeBytes: number;
  checksumSha256: string;
  scanStatus: 'VERIFIED_CLEAN' | 'QUARANTINED';
  scanSummary: string;
  viewsCount: number;
  downloadCount: number;
  updatedByName: string;
  createdAt: string;
  updatedAt: string;
  previewUrl: string;
  publicViewUrl: string | null;
  publicDownloadUrl: string | null;
  versions: CmsMediaVersionItem[];
}

export interface CmsAuditLogItem {
  id: string;
  entityType: 'STAFF_PROFILE' | 'DEPARTMENT' | 'ASSIGNMENT' | 'HOMEPAGE' | 'NEWSLETTER' | 'MEDIA_ASSET' | 'MEDIA_FOLDER';
  entityId: string;
  entityLabel: string;
  action: string;
  actorId: string;
  actorName: string;
  actorRole: string;
  detail: string;
  createdAt: string;
}

export interface CmsMediaOverview {
  totalAssets: number;
  totalFolders: number;
  totalBytes: number;
  publishedCount: number;
  pendingApprovalCount: number;
  draftCount: number;
  archivedCount: number;
  totalViews: number;
  totalDownloads: number;
  byKind: Record<CmsMediaKind, number>;
  recentAssets: CmsMediaAssetItem[];
  recentAuditLogs: CmsAuditLogItem[];
}

export class CmsMediaApiError extends Error {
  status: number;
  duplicateOf?: { id: string; title: string; folderKey: string };
  constructor(
    message: string,
    status: number,
    duplicateOf?: { id: string; title: string; folderKey: string },
  ) {
    super(message);
    this.status = status;
    this.duplicateOf = duplicateOf;
  }
}

async function requestMediaJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    credentials: 'include',
    headers: {
      Accept: 'application/json',
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...(init?.headers ?? {}),
    },
  });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.success) {
    throw new CmsMediaApiError(
      json?.error || `Request failed (${res.status})`,
      res.status,
      json?.duplicateOf,
    );
  }
  return json.data as T;
}

export const cmsMediaApi = {
  getOverview() {
    return requestMediaJson<CmsMediaOverview>('/api/website/media/overview');
  },

  listFolders() {
    return requestMediaJson<CmsMediaFolderItem[]>('/api/website/media/folders');
  },

  createFolder(payload: { name: string; description?: string }) {
    return requestMediaJson<CmsMediaFolderItem>('/api/website/media/folders', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  listAssets(params: {
    q?: string;
    kind?: string;
    folderId?: string;
    status?: string;
    visibility?: string;
    dateFrom?: string;
    dateTo?: string;
  }) {
    const qs = new URLSearchParams();
    if (params.q) qs.set('q', params.q);
    if (params.kind && params.kind !== 'ALL') qs.set('kind', params.kind);
    if (params.folderId && params.folderId !== 'ALL') qs.set('folderId', params.folderId);
    if (params.status && params.status !== 'ALL') qs.set('status', params.status);
    if (params.visibility && params.visibility !== 'ALL') qs.set('visibility', params.visibility);
    if (params.dateFrom) qs.set('dateFrom', params.dateFrom);
    if (params.dateTo) qs.set('dateTo', params.dateTo);
    return requestMediaJson<CmsMediaAssetItem[]>(`/api/website/media?${qs.toString()}`);
  },

  uploadAsset(payload: {
    fileName: string;
    mimeType?: string;
    contentBase64: string;
    title?: string;
    description?: string;
    category?: string;
    folderId?: string;
    tags?: string;
    placement?: string;
    coverImageUrl?: string;
    visibility?: CmsMediaVisibility;
    allowDownload?: boolean;
    seoTitle?: string;
    seoDescription?: string;
    scheduledPublishAt?: string;
    submitForApproval?: boolean;
    allowDuplicate?: boolean;
    changeNote?: string;
  }) {
    return requestMediaJson<CmsMediaAssetItem>('/api/website/media/upload', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  replaceVersion(
    id: string,
    payload: {
      fileName: string;
      mimeType?: string;
      contentBase64: string;
      changeNote?: string;
    },
  ) {
    return requestMediaJson<CmsMediaAssetItem>(`/api/website/media/${encodeURIComponent(id)}/versions`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateMetadata(
    id: string,
    payload: Partial<{
      title: string;
      description: string;
      category: string;
      folderId: string;
      tags: string;
      placement: string;
      coverImageUrl: string;
      visibility: CmsMediaVisibility;
      allowDownload: boolean;
      seoTitle: string;
      seoDescription: string;
      scheduledPublishAt: string;
    }>,
  ) {
    return requestMediaJson<CmsMediaAssetItem>(`/api/website/media/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  transitionStatus(
    id: string,
    action: 'SUBMIT' | 'APPROVE' | 'PUBLISH' | 'ARCHIVE' | 'REJECT' | 'RESTORE',
    note?: string,
  ) {
    return requestMediaJson<CmsMediaAssetItem>(`/api/website/media/${encodeURIComponent(id)}/status`, {
      method: 'POST',
      body: JSON.stringify({ action, note }),
    });
  },

  createSignedLink(id: string, ttlSeconds = 600) {
    return requestMediaJson<{ url: string; expiresAt: string }>(
      `/api/website/media/${encodeURIComponent(id)}/signed-link?ttl=${ttlSeconds}`,
    );
  },

  deleteAsset(id: string) {
    return requestMediaJson<{ deleted: boolean }>(`/api/website/media/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  listAssociations(mediaId: string) {
    return requestMediaJson<CmsMediaAssociationItem[]>(
      `/api/website/media/${encodeURIComponent(mediaId)}/associations`,
    );
  },

  associate(input: CmsMediaAssociationInput) {
    return requestMediaJson<CmsMediaAssociationItem>('/api/website/media/associations', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  removeAssociation(associationId: string) {
    return requestMediaJson<{ removed: boolean }>(
      `/api/website/media/associations/${encodeURIComponent(associationId)}`,
      {
        method: 'DELETE',
      },
    );
  },

  listAuditLogs(params: { entityType?: string; q?: string; limit?: number } = {}) {
    const qs = new URLSearchParams();
    if (params.entityType && params.entityType !== 'ALL') qs.set('entityType', params.entityType);
    if (params.q) qs.set('q', params.q);
    if (params.limit) qs.set('limit', String(params.limit));
    return requestMediaJson<CmsAuditLogItem[]>(`/api/website/audit-logs?${qs.toString()}`);
  },
};

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
