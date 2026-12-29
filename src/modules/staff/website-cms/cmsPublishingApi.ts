export type CmsSectionType =
  | 'HERO'
  | 'RICH_TEXT'
  | 'MEDIA_GRID'
  | 'DOCUMENT_LIST'
  | 'FAQ'
  | 'CALL_TO_ACTION';

export interface CmsPageSectionItem {
  id: string;
  type: CmsSectionType;
  heading: string;
  body: string;
  ctaLabel: string;
  ctaHref: string;
  mediaAssetIds: string[];
  displayOrder: number;
  visible: boolean;
}

export interface CmsRevisionItem {
  version: number;
  summary: string;
  actorName: string;
  createdAt: string;
  title: string;
  body?: string;
}

export interface CmsPageItem {
  id: string;
  slug: string;
  title: string;
  summary: string;
  sections: CmsPageSectionItem[];
  seoTitle: string;
  seoDescription: string;
  visibility: 'PUBLIC' | 'STUDENTS_ONLY' | 'INTERNAL_STAFF';
  status: 'DRAFT' | 'PENDING_APPROVAL' | 'PUBLISHED' | 'ARCHIVED';
  scheduledPublishAt: string | null;
  publishedAt: string | null;
  approvedByName: string | null;
  currentVersion: number;
  revisions: CmsRevisionItem[];
  updatedByName: string;
  createdAt: string;
  updatedAt: string;
}

export interface CmsNavItem {
  id: string;
  label: string;
  href: string;
  group: 'HEADER' | 'FOOTER' | 'PORTAL';
  displayOrder: number;
  visible: boolean;
  openInNewTab: boolean;
  updatedAt: string;
}

export type CmsContentType = 'NEWS' | 'BLOG' | 'VIDEO' | 'GALLERY_ALBUM' | 'EVENT';

export interface CmsContentItem {
  id: string;
  type: CmsContentType;
  slug: string;
  title: string;
  excerpt: string;
  body: string;
  coverImageUrl: string | null;
  externalMediaUrl: string | null;
  mediaAssetIds: string[];
  authorName: string;
  department: string;
  tags: string[];
  eventDate: string | null;
  eventVenue: string | null;
  featured: boolean;
  visibility: 'PUBLIC' | 'STUDENTS_ONLY' | 'INTERNAL_STAFF';
  status: 'DRAFT' | 'PENDING_APPROVAL' | 'PUBLISHED' | 'ARCHIVED';
  seoTitle: string;
  seoDescription: string;
  scheduledPublishAt: string | null;
  publishedAt: string | null;
  approvedByName: string | null;
  viewsCount: number;
  currentVersion: number;
  revisions: CmsRevisionItem[];
  updatedByName: string;
  createdAt: string;
  updatedAt: string;
}

export type CmsLibraryCategory =
  | 'EBOOK'
  | 'NEWSPAPER'
  | 'MAGAZINE'
  | 'REPORT'
  | 'HANDBOOK'
  | 'PROSPECTUS';

export interface CmsLibraryItem {
  id: string;
  title: string;
  category: CmsLibraryCategory;
  description: string;
  authorOrDepartment: string;
  issueRef: string;
  year: number;
  coverImageUrl: string | null;
  mediaAssetId: string | null;
  externalUrl: string | null;
  tags: string[];
  featured: boolean;
  visibility: 'PUBLIC' | 'STUDENTS_ONLY' | 'INTERNAL_STAFF';
  allowDownload: boolean;
  status: 'DRAFT' | 'PENDING_APPROVAL' | 'PUBLISHED' | 'ARCHIVED';
  seoTitle: string;
  seoDescription: string;
  scheduledPublishAt: string | null;
  publishedAt: string | null;
  approvedByName: string | null;
  viewsCount: number;
  downloadCount: number;
  updatedByName: string;
  createdAt: string;
  updatedAt: string;
}

export interface CmsUploadLimits {
  imagesMb: number;
  pdfsMb: number;
  officeMb: number;
  ebooksMb: number;
  audioMb: number;
  videosMb: number;
}

export interface CmsPublishingQueueItem {
  entityKind: 'PAGE' | 'CONTENT' | 'LIBRARY_ITEM' | 'MEDIA_ASSET';
  id: string;
  title: string;
  subType: string;
  status: 'DRAFT' | 'PENDING_APPROVAL' | 'PUBLISHED' | 'ARCHIVED';
  visibility: 'PUBLIC' | 'STUDENTS_ONLY' | 'INTERNAL_STAFF';
  scheduledPublishAt: string | null;
  isDueNow: boolean;
  updatedByName: string;
  updatedAt: string;
}

export interface CmsProviderReadiness {
  channel: string;
  label: string;
  configured: boolean;
  detail: string;
}

export interface CmsShareLogItem {
  id: string;
  channel: 'EMAIL' | 'WHATSAPP' | 'TELEGRAM' | 'X' | 'LINKEDIN' | 'FACEBOOK';
  entityType: 'PAGE' | 'CONTENT' | 'LIBRARY_ITEM' | 'MEDIA_ASSET';
  entityId: string;
  entityTitle: string;
  shareUrl: string;
  mode: 'SHARE_LINK_GENERATED' | 'PROVIDER_NOT_CONFIGURED';
  actorName: string;
  createdAt: string;
}

export interface CmsAnalyticsData {
  pagesCount: number;
  publishedPagesCount: number;
  navItemsCount: number;
  contentCount: number;
  publishedContentCount: number;
  libraryCount: number;
  publishedLibraryCount: number;
  pendingQueueCount: number;
  sharesCount: number;
  media: {
    totalAssets: number;
    totalFolders: number;
    totalBytes: number;
    publishedCount: number;
    pendingApprovalCount: number;
    totalViews: number;
    totalDownloads: number;
  };
  uploadLimits: CmsUploadLimits;
  seoHealth: {
    totalChecked: number;
    issuesCount: number;
    issues: Array<{ entityKind: string; id: string; title: string; issue: string }>;
  };
  securityControls: Array<{ label: string; status: string; detail: string }>;
}

async function reqJson<T>(url: string, init?: RequestInit): Promise<T> {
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
    throw new Error(json?.error || `Request failed (${res.status})`);
  }
  return json.data as T;
}

export const cmsPublishingApi = {
  listPages: () => reqJson<CmsPageItem[]>('/api/website/cms/pages'),
  savePage: (payload: Partial<CmsPageItem> & { revisionSummary?: string }) =>
    reqJson<CmsPageItem>('/api/website/cms/pages', { method: 'POST', body: JSON.stringify(payload) }),

  listNav: () => reqJson<CmsNavItem[]>('/api/website/cms/navigation'),
  saveNav: (items: Partial<CmsNavItem>[]) =>
    reqJson<CmsNavItem[]>('/api/website/cms/navigation', { method: 'PUT', body: JSON.stringify({ items }) }),

  listLibrary: (params?: { category?: string; status?: string; q?: string }) => {
    const qs = new URLSearchParams();
    if (params?.category && params.category !== 'ALL') qs.set('category', params.category);
    if (params?.status && params.status !== 'ALL') qs.set('status', params.status);
    if (params?.q) qs.set('q', params.q);
    return reqJson<CmsLibraryItem[]>(`/api/website/cms/library?${qs.toString()}`);
  },
  saveLibraryItem: (payload: Partial<CmsLibraryItem>) =>
    reqJson<CmsLibraryItem>('/api/website/cms/library', { method: 'POST', body: JSON.stringify(payload) }),

  getUploadLimits: () => reqJson<CmsUploadLimits>('/api/website/cms/upload-limits'),
  saveUploadLimits: (payload: Partial<CmsUploadLimits>) =>
    reqJson<CmsUploadLimits>('/api/website/cms/upload-limits', { method: 'PUT', body: JSON.stringify(payload) }),

  listContent: (params?: { type?: string; status?: string; q?: string }) => {
    const qs = new URLSearchParams();
    if (params?.type && params.type !== 'ALL') qs.set('type', params.type);
    if (params?.status && params.status !== 'ALL') qs.set('status', params.status);
    if (params?.q) qs.set('q', params.q);
    return reqJson<CmsContentItem[]>(`/api/website/cms/content?${qs.toString()}`);
  },
  saveContent: (payload: Partial<CmsContentItem> & { revisionSummary?: string }) =>
    reqJson<CmsContentItem>('/api/website/cms/content', { method: 'POST', body: JSON.stringify(payload) }),

  getQueue: () => reqJson<CmsPublishingQueueItem[]>('/api/website/cms/publishing/queue'),
  transitionEntity: (payload: {
    entityKind: 'PAGE' | 'CONTENT' | 'LIBRARY_ITEM' | 'MEDIA_ASSET';
    id: string;
    action: 'SUBMIT' | 'APPROVE' | 'PUBLISH' | 'REJECT' | 'ARCHIVE' | 'RESTORE';
    note?: string;
  }) =>
    reqJson<{ ok: boolean; status: string }>('/api/website/cms/publishing/transition', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getReadiness: () => reqJson<CmsProviderReadiness[]>('/api/website/cms/integrations/readiness'),
  listShareLogs: () => reqJson<CmsShareLogItem[]>('/api/website/cms/share-logs'),
  createShare: (payload: {
    channel: 'EMAIL' | 'WHATSAPP' | 'TELEGRAM' | 'X' | 'LINKEDIN' | 'FACEBOOK';
    entityType: 'PAGE' | 'CONTENT' | 'LIBRARY_ITEM' | 'MEDIA_ASSET';
    entityId: string;
    entityTitle: string;
    targetUrl: string;
  }) => reqJson<CmsShareLogItem>('/api/website/cms/share', { method: 'POST', body: JSON.stringify(payload) }),

  getAnalytics: () => reqJson<CmsAnalyticsData>('/api/website/cms/analytics'),
  downloadBackup: async () => {
    const res = await fetch('/api/website/cms/backup/export', { credentials: 'include' });
    if (!res.ok) throw new Error('Unable to export CMS backup.');
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `hitech-cms-backup-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
  },
};
