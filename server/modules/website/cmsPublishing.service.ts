import crypto from 'node:crypto';
import type { PortalDatabase } from '../../data/store.ts';
import {
  appendCmsAudit,
  ensureCmsMediaSlice,
  getMediaOverview,
  isPubliclyAccessibleMedia,
  toPublicMediaDto,
  transitionMediaStatus,
  type CmsActor,
} from './cmsMedia.service.ts';
import type {
  WebsiteCmsContentRecord,
  WebsiteCmsContentType,
  WebsiteCmsLibraryCategory,
  WebsiteCmsLibraryItemRecord,
  WebsiteCmsNavItemRecord,
  WebsiteCmsPageRecord,
  WebsiteCmsPageSection,
  WebsiteCmsSectionType,
  WebsiteCmsShareLogRecord,
  WebsiteCmsUploadLimitConfig,
  WebsiteContentStatus,
  WebsiteMediaVisibility,
} from './website.types.ts';

export const DEFAULT_UPLOAD_LIMITS: WebsiteCmsUploadLimitConfig = {
  imagesMb: 15,
  pdfsMb: 50,
  officeMb: 50,
  ebooksMb: 100,
  audioMb: 100,
  videosMb: 500,
};

const VALID_SECTION_TYPES = new Set<WebsiteCmsSectionType>([
  'HERO',
  'RICH_TEXT',
  'MEDIA_GRID',
  'DOCUMENT_LIST',
  'FAQ',
  'CALL_TO_ACTION',
]);

const VALID_CONTENT_TYPES = new Set<WebsiteCmsContentType>([
  'NEWS',
  'BLOG',
  'VIDEO',
  'GALLERY_ALBUM',
  'EVENT',
]);

const VALID_LIBRARY_CATEGORIES = new Set<WebsiteCmsLibraryCategory>([
  'EBOOK',
  'NEWSPAPER',
  'MAGAZINE',
  'REPORT',
  'HANDBOOK',
  'PROSPECTUS',
]);

export function isSafeCmsHref(raw?: string | null): boolean {
  if (!raw || !raw.trim()) return true;
  const trimmed = raw.trim();
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//');
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function slugify(raw: string): string {
  return String(raw || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

function normalizeVisibility(raw?: string): WebsiteMediaVisibility {
  if (raw === 'STUDENTS_ONLY' || raw === 'INTERNAL_STAFF') return raw;
  return 'PUBLIC';
}

function normalizeTags(raw?: string[] | string): string[] {
  const arr = Array.isArray(raw) ? raw : typeof raw === 'string' ? raw.split(',') : [];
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

function isDueAndPublic(
  item: { visibility: WebsiteMediaVisibility; status: WebsiteContentStatus; scheduledPublishAt: string | null },
  nowMs = Date.now(),
): boolean {
  if (item.visibility !== 'PUBLIC' || item.status !== 'PUBLISHED') return false;
  if (item.scheduledPublishAt) {
    const ts = new Date(item.scheduledPublishAt).getTime();
    if (!Number.isNaN(ts) && ts > nowMs) return false;
  }
  return true;
}

export function ensureCmsPublishingSlice(db: PortalDatabase) {
  const now = '2026-02-01T08:00:00.000Z';

  if (!Array.isArray(db.websiteCmsPages) || db.websiteCmsPages.length === 0) {
    const seedPages: Array<{ slug: string; title: string; summary: string; heading: string; body: string }> = [
      {
        slug: 'about',
        title: 'About HIGHTECH International College',
        summary: 'Institutional heritage, accreditation, governance, and campus mission.',
        heading: 'Excellence in Technical & Professional Training',
        body: 'HIGHTECH International College delivers career-focused diploma, certificate, and professional qualifications aligned with industry demand.',
      },
      {
        slug: 'academics',
        title: 'Academics & Programmes',
        summary: 'Schools, departments, examining bodies, and study modes.',
        heading: 'Structured Schools Built for Employability',
        body: 'Explore Computing & Informatics, Business & Accounting, Engineering, Hospitality, and Applied Sciences.',
      },
      {
        slug: 'admissions',
        title: 'Admissions & Intakes',
        summary: 'Entry requirements, intake dates, application steps, and fee guidance.',
        heading: 'Apply for the Upcoming Intake',
        body: 'Submit your online application, attach academic certificates, and track verification directly from the Admissions portal.',
      },
      {
        slug: 'campus-life',
        title: 'Campus Life & Student Services',
        summary: 'Clubs, sports, digital library, welfare, and accommodation.',
        heading: 'A Supportive Learning Community',
        body: 'Beyond the classroom, students participate in innovation clubs, athletics, career clinics, and community outreach.',
      },
      {
        slug: 'downloads',
        title: 'Public Downloads & Publications',
        summary: 'Approved brochures, fee structures, prospectuses, and policy handbooks.',
        heading: 'Official College Documents',
        body: 'Access verified fee structures, academic calendars, admission handbooks, and college reports.',
      },
    ];
    db.websiteCmsPages = seedPages.map((p, idx) => ({
      id: `cmsp-${p.slug}`,
      slug: p.slug,
      title: p.title,
      summary: p.summary,
      sections: [
        {
          id: `sec-${p.slug}-1`,
          type: idx === 4 ? 'DOCUMENT_LIST' : 'HERO',
          heading: p.heading,
          body: p.body,
          ctaLabel: p.slug === 'admissions' ? 'Apply Now' : 'Learn More',
          ctaHref: p.slug === 'admissions' ? '/apply' : `/${p.slug}`,
          mediaAssetIds: [],
          displayOrder: 1,
          visible: true,
        },
      ],
      seoTitle: `${p.title} | HIGHTECH International College`,
      seoDescription: p.summary,
      visibility: 'PUBLIC',
      status: 'PUBLISHED',
      scheduledPublishAt: null,
      publishedAt: now,
      approvedByName: 'Website CMS',
      currentVersion: 1,
      revisions: [
        {
          version: 1,
          summary: 'Initial published page structure',
          actorName: 'Website CMS',
          createdAt: now,
          title: p.title,
          body: p.body,
        },
      ],
      updatedById: 'system',
      updatedByName: 'Website CMS',
      createdAt: now,
      updatedAt: now,
    }));
  }

  if (!Array.isArray(db.websiteCmsNavItems) || db.websiteCmsNavItems.length === 0) {
    const items: Array<{ label: string; href: string; group: 'HEADER' | 'FOOTER' | 'PORTAL'; order: number }> = [
      { label: 'Home', href: '/', group: 'HEADER', order: 1 },
      { label: 'About', href: '/about', group: 'HEADER', order: 2 },
      { label: 'Academics', href: '/academics', group: 'HEADER', order: 3 },
      { label: 'Admissions', href: '/admissions', group: 'HEADER', order: 4 },
      { label: 'HIGHTECH TIMES', href: '/news', group: 'HEADER', order: 5 },
      { label: 'Events', href: '/events', group: 'HEADER', order: 6 },
      { label: 'Contact', href: '/contact', group: 'HEADER', order: 7 },
      { label: 'Downloads', href: '/resources', group: 'FOOTER', order: 1 },
      { label: 'Our Staff', href: '/our-staff', group: 'FOOTER', order: 2 },
      { label: 'Verify Certificate', href: '/verify', group: 'FOOTER', order: 3 },
    ];
    db.websiteCmsNavItems = items.map((item, idx) => ({
      id: `nav-${idx + 1}`,
      label: item.label,
      href: item.href,
      group: item.group,
      displayOrder: item.order,
      visible: true,
      openInNewTab: false,
      updatedAt: now,
    }));
  }

  if (!Array.isArray(db.websiteCmsContent)) {
    db.websiteCmsContent = [
      {
        id: 'cmsc-seed-1',
        type: 'NEWS',
        slug: 'innovation-lab-2027-expansion',
        title: 'AI & Applied Computing Lab Expansion Opens for 2027 Cohort',
        excerpt: 'New hands-on workstations and cloud sandboxes support diploma and certificate trainees.',
        body: 'The expanded computing centre introduces collaborative workbenches, high-speed networking, and dedicated lab hours for final-year capstone projects.',
        coverImageUrl: null,
        externalMediaUrl: null,
        mediaAssetIds: [],
        authorName: 'Communications Office',
        department: 'Computing & Informatics',
        tags: ['innovation', 'campus', 'computing'],
        eventDate: null,
        eventVenue: null,
        featured: true,
        visibility: 'PUBLIC',
        status: 'PUBLISHED',
        seoTitle: 'AI & Applied Computing Lab Expansion | HIGHTECH',
        seoDescription: 'New hands-on workstations support the 2027 computing cohort at HIGHTECH International College.',
        scheduledPublishAt: null,
        publishedAt: now,
        approvedByName: 'Website CMS',
        viewsCount: 42,
        currentVersion: 1,
        revisions: [
          {
            version: 1,
            summary: 'Initial published news story',
            actorName: 'Website CMS',
            createdAt: now,
            title: 'AI & Applied Computing Lab Expansion Opens for 2027 Cohort',
            body: 'The expanded computing centre introduces collaborative workbenches, high-speed networking, and dedicated lab hours for final-year capstone projects.',
          },
        ],
        updatedById: 'system',
        updatedByName: 'Website CMS',
        createdAt: now,
        updatedAt: now,
      },
    ];
  }

  if (!Array.isArray(db.websiteCmsLibrary)) {
    db.websiteCmsLibrary = [
      {
        id: 'cmsl-seed-1',
        title: 'HIGHTECH College Prospectus 2027',
        category: 'PROSPECTUS',
        description: 'Official overview of accredited programmes, intakes, campuses, and student services.',
        authorOrDepartment: 'Admissions & Marketing',
        issueRef: 'Edition 2027',
        year: 2027,
        coverImageUrl: null,
        mediaAssetId: null,
        externalUrl: null,
        tags: ['prospectus', 'admissions', '2027'],
        featured: true,
        visibility: 'PUBLIC',
        allowDownload: true,
        status: 'PUBLISHED',
        seoTitle: 'College Prospectus 2027 | HIGHTECH International College',
        seoDescription: 'Explore programmes, intakes, and campus facilities in the 2027 prospectus.',
        scheduledPublishAt: null,
        publishedAt: now,
        approvedByName: 'Website CMS',
        viewsCount: 84,
        downloadCount: 31,
        updatedById: 'system',
        updatedByName: 'Website CMS',
        createdAt: now,
        updatedAt: now,
      },
    ];
  }

  if (!Array.isArray(db.websiteCmsShareLogs)) {
    db.websiteCmsShareLogs = [];
  }

  if (!db.websiteCmsUploadLimits) {
    db.websiteCmsUploadLimits = { ...DEFAULT_UPLOAD_LIMITS };
  }

  return {
    pages: db.websiteCmsPages,
    navItems: db.websiteCmsNavItems,
    content: db.websiteCmsContent,
    library: db.websiteCmsLibrary,
    shareLogs: db.websiteCmsShareLogs,
    uploadLimits: db.websiteCmsUploadLimits,
  };
}

// ---------- PHASE 2: PAGES & NAVIGATION MENUS ----------

export function listCmsPages(db: PortalDatabase) {
  const { pages } = ensureCmsPublishingSlice(db);
  return [...pages].sort((a, b) => a.title.localeCompare(b.title));
}

export function listPublicCmsPages(db: PortalDatabase) {
  const { pages } = ensureCmsPublishingSlice(db);
  const nowMs = Date.now();
  return pages
    .filter((p) => isDueAndPublic(p, nowMs))
    .map((p) => ({
      slug: p.slug,
      title: p.title,
      summary: p.summary,
      seoTitle: p.seoTitle,
      seoDescription: p.seoDescription,
      publishedAt: p.publishedAt,
      sections: [...p.sections]
        .filter((s) => s.visible)
        .sort((a, b) => a.displayOrder - b.displayOrder),
    }));
}

export function getPublicCmsPageBySlug(db: PortalDatabase, slug: string) {
  return listPublicCmsPages(db).find((p) => p.slug === slug.toLowerCase()) ?? null;
}

export function upsertCmsPage(
  db: PortalDatabase,
  input: {
    id?: string;
    slug: string;
    title: string;
    summary?: string;
    sections?: Partial<WebsiteCmsPageSection>[];
    seoTitle?: string;
    seoDescription?: string;
    visibility?: string;
    scheduledPublishAt?: string | null;
    revisionSummary?: string;
  },
  actor: CmsActor,
): { ok: true; page: WebsiteCmsPageRecord } | { ok: false; status: number; error: string } {
  const { pages } = ensureCmsPublishingSlice(db);
  const title = String(input.title || '').trim();
  const slug = slugify(input.slug || title);
  if (!title || !slug) {
    return { ok: false, status: 400, error: 'Page title and valid slug are required.' };
  }

  const normalizedSections: WebsiteCmsPageSection[] = Array.isArray(input.sections)
    ? input.sections.map((sec, idx) => {
        const type = VALID_SECTION_TYPES.has(sec.type as WebsiteCmsSectionType)
          ? (sec.type as WebsiteCmsSectionType)
          : 'RICH_TEXT';
        const ctaHref = isSafeCmsHref(sec.ctaHref) ? String(sec.ctaHref || '').trim() : '';
        return {
          id: sec.id || `sec-${crypto.randomUUID().slice(0, 8)}`,
          type,
          heading: String(sec.heading || '').trim().slice(0, 140),
          body: String(sec.body || '').trim().slice(0, 4000),
          ctaLabel: String(sec.ctaLabel || '').trim().slice(0, 60),
          ctaHref,
          mediaAssetIds: Array.isArray(sec.mediaAssetIds)
            ? sec.mediaAssetIds.map((id) => String(id)).slice(0, 24)
            : [],
          displayOrder: Number.isFinite(sec.displayOrder) ? Number(sec.displayOrder) : idx + 1,
          visible: sec.visible !== false,
        };
      })
    : [];

  const scheduled =
    input.scheduledPublishAt && !Number.isNaN(new Date(input.scheduledPublishAt).getTime())
      ? new Date(input.scheduledPublishAt).toISOString()
      : null;

  const now = new Date().toISOString();
  const existing =
    (input.id ? pages.find((p) => p.id === input.id) : undefined) ??
    pages.find((p) => p.slug === slug);

  if (existing) {
    if (pages.some((p) => p.id !== existing.id && p.slug === slug)) {
      return { ok: false, status: 409, error: `Another page already uses slug "/${slug}".` };
    }
    const nextVersion = existing.currentVersion + 1;
    existing.slug = slug;
    existing.title = title.slice(0, 140);
    existing.summary = String(input.summary ?? existing.summary).trim().slice(0, 400);
    if (Array.isArray(input.sections)) {
      existing.sections = normalizedSections.sort((a, b) => a.displayOrder - b.displayOrder);
    }
    existing.seoTitle = String(input.seoTitle ?? existing.seoTitle).trim().slice(0, 120);
    existing.seoDescription = String(input.seoDescription ?? existing.seoDescription).trim().slice(0, 240);
    existing.visibility = normalizeVisibility(input.visibility ?? existing.visibility);
    existing.scheduledPublishAt = input.scheduledPublishAt === undefined ? existing.scheduledPublishAt : scheduled;
    existing.currentVersion = nextVersion;
    existing.revisions.unshift({
      version: nextVersion,
      summary: String(input.revisionSummary || 'Updated page content').trim().slice(0, 180),
      actorName: actor.fullName,
      createdAt: now,
      title: existing.title,
      body: existing.sections[0]?.body ?? existing.summary,
    });
    if (existing.revisions.length > 20) existing.revisions.length = 20;
    existing.updatedById = actor.id;
    existing.updatedByName = actor.fullName;
    existing.updatedAt = now;

    appendCmsAudit(db, {
      entityType: 'CMS_PAGE',
      entityId: existing.id,
      entityLabel: existing.title,
      action: 'PAGE_UPDATED',
      actorId: actor.id,
      actorName: actor.fullName,
      actorRole: actor.roleTitle || 'Staff',
      detail: `Saved page revision v${nextVersion} for "/${existing.slug}".`,
    });
    return { ok: true, page: existing };
  }

  const page: WebsiteCmsPageRecord = {
    id: `cmsp-${crypto.randomUUID().slice(0, 8)}`,
    slug,
    title: title.slice(0, 140),
    summary: String(input.summary || '').trim().slice(0, 400),
    sections: normalizedSections.sort((a, b) => a.displayOrder - b.displayOrder),
    seoTitle: String(input.seoTitle || title).trim().slice(0, 120),
    seoDescription: String(input.seoDescription || input.summary || '').trim().slice(0, 240),
    visibility: normalizeVisibility(input.visibility),
    status: 'DRAFT',
    scheduledPublishAt: scheduled,
    publishedAt: null,
    approvedByName: null,
    currentVersion: 1,
    revisions: [
      {
        version: 1,
        summary: 'Initial draft created',
        actorName: actor.fullName,
        createdAt: now,
        title: title.slice(0, 140),
        body: normalizedSections[0]?.body ?? '',
      },
    ],
    updatedById: actor.id,
    updatedByName: actor.fullName,
    createdAt: now,
    updatedAt: now,
  };
  pages.push(page);
  appendCmsAudit(db, {
    entityType: 'CMS_PAGE',
    entityId: page.id,
    entityLabel: page.title,
    action: 'PAGE_CREATED',
    actorId: actor.id,
    actorName: actor.fullName,
    actorRole: actor.roleTitle || 'Staff',
    detail: `Created CMS page "/${page.slug}" with ${page.sections.length} section(s).`,
  });
  return { ok: true, page };
}

export function listCmsNavItems(db: PortalDatabase, publicOnly = false) {
  const { navItems } = ensureCmsPublishingSlice(db);
  return [...navItems]
    .filter((i) => (publicOnly ? i.visible : true))
    .sort((a, b) => a.group.localeCompare(b.group) || a.displayOrder - b.displayOrder);
}

export function saveCmsNavItems(
  db: PortalDatabase,
  items: Partial<WebsiteCmsNavItemRecord>[],
  actor: CmsActor,
): { ok: true; items: WebsiteCmsNavItemRecord[] } | { ok: false; status: number; error: string } {
  ensureCmsPublishingSlice(db);
  if (!Array.isArray(items) || items.length === 0) {
    return { ok: false, status: 400, error: 'Navigation menu must include at least one item.' };
  }
  const now = new Date().toISOString();
  const normalized: WebsiteCmsNavItemRecord[] = [];
  for (let i = 0; i < items.length; i += 1) {
    const raw = items[i];
    const label = String(raw.label || '').trim().slice(0, 60);
    const href = String(raw.href || '').trim();
    if (!label || !href) {
      return { ok: false, status: 400, error: 'Every navigation item needs a label and destination URL.' };
    }
    if (!isSafeCmsHref(href)) {
      return { ok: false, status: 400, error: `Unsafe navigation URL blocked: "${href}".` };
    }
    const group =
      raw.group === 'FOOTER' || raw.group === 'PORTAL' ? raw.group : 'HEADER';
    normalized.push({
      id: raw.id || `nav-${crypto.randomUUID().slice(0, 8)}`,
      label,
      href,
      group,
      displayOrder: Number.isFinite(raw.displayOrder) ? Number(raw.displayOrder) : i + 1,
      visible: raw.visible !== false,
      openInNewTab: Boolean(raw.openInNewTab),
      updatedAt: now,
    });
  }
  db.websiteCmsNavItems = normalized;
  appendCmsAudit(db, {
    entityType: 'CMS_MENU',
    entityId: 'navigation-menus',
    entityLabel: 'Website Navigation',
    action: 'MENU_UPDATED',
    actorId: actor.id,
    actorName: actor.fullName,
    actorRole: actor.roleTitle || 'Staff',
    detail: `Saved ${normalized.length} navigation menu items across header, footer, and portal.`,
  });
  return { ok: true, items: listCmsNavItems(db) };
}

// ---------- PHASE 3: DIGITAL LIBRARY & UPLOAD LIMITS ----------

export function listCmsLibraryItems(
  db: PortalDatabase,
  filters: { category?: string; status?: string; q?: string } = {},
) {
  const { library } = ensureCmsPublishingSlice(db);
  const q = (filters.q || '').trim().toLowerCase();
  return [...library]
    .filter((item) => {
      if (filters.category && filters.category !== 'ALL' && item.category !== filters.category) return false;
      if (filters.status && filters.status !== 'ALL' && item.status !== filters.status) return false;
      if (q) {
        const hay = `${item.title} ${item.description} ${item.authorOrDepartment} ${item.issueRef} ${item.tags.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function listPublicCmsLibraryItems(
  db: PortalDatabase,
  filters: { category?: string; q?: string } = {},
) {
  const { library } = ensureCmsPublishingSlice(db);
  const { assets } = ensureCmsMediaSlice(db);
  const nowMs = Date.now();
  const q = (filters.q || '').trim().toLowerCase();

  return library
    .filter((item) => {
      if (!isDueAndPublic(item, nowMs)) return false;
      if (filters.category && filters.category !== 'ALL' && item.category !== filters.category) return false;
      if (q) {
        const hay = `${item.title} ${item.description} ${item.authorOrDepartment} ${item.tags.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .map((item) => {
      const linked = item.mediaAssetId ? assets.find((a) => a.id === item.mediaAssetId) : undefined;
      const mediaDto = linked && isPubliclyAccessibleMedia(linked, nowMs) ? toPublicMediaDto(linked) : null;
      return {
        id: item.id,
        title: item.title,
        category: item.category,
        description: item.description,
        authorOrDepartment: item.authorOrDepartment,
        issueRef: item.issueRef,
        year: item.year,
        coverImageUrl: item.coverImageUrl,
        allowDownload: item.allowDownload,
        externalUrl: item.externalUrl,
        tags: item.tags,
        featured: item.featured,
        publishedAt: item.publishedAt,
        media: mediaDto,
      };
    });
}

export function upsertCmsLibraryItem(
  db: PortalDatabase,
  input: {
    id?: string;
    title: string;
    category: string;
    description?: string;
    authorOrDepartment?: string;
    issueRef?: string;
    year?: number;
    coverImageUrl?: string | null;
    mediaAssetId?: string | null;
    externalUrl?: string | null;
    tags?: string[] | string;
    featured?: boolean;
    visibility?: string;
    allowDownload?: boolean;
    seoTitle?: string;
    seoDescription?: string;
    scheduledPublishAt?: string | null;
  },
  actor: CmsActor,
): { ok: true; item: WebsiteCmsLibraryItemRecord } | { ok: false; status: number; error: string } {
  const { library } = ensureCmsPublishingSlice(db);
  const title = String(input.title || '').trim();
  if (!title) return { ok: false, status: 400, error: 'Title is required.' };
  const category = VALID_LIBRARY_CATEGORIES.has(input.category as WebsiteCmsLibraryCategory)
    ? (input.category as WebsiteCmsLibraryCategory)
    : 'EBOOK';
  if (!isSafeCmsHref(input.coverImageUrl) || !isSafeCmsHref(input.externalUrl)) {
    return { ok: false, status: 400, error: 'URLs must use https://, http://, or a safe relative path.' };
  }
  const scheduled =
    input.scheduledPublishAt && !Number.isNaN(new Date(input.scheduledPublishAt).getTime())
      ? new Date(input.scheduledPublishAt).toISOString()
      : null;
  const now = new Date().toISOString();

  if (input.id) {
    const existing = library.find((i) => i.id === input.id);
    if (!existing) return { ok: false, status: 404, error: 'Library item not found.' };
    existing.title = title.slice(0, 140);
    existing.category = category;
    existing.description = String(input.description ?? existing.description).trim().slice(0, 600);
    existing.authorOrDepartment = String(input.authorOrDepartment ?? existing.authorOrDepartment).trim().slice(0, 100);
    existing.issueRef = String(input.issueRef ?? existing.issueRef).trim().slice(0, 60);
    existing.year = Number.isFinite(input.year) ? Number(input.year) : existing.year;
    existing.coverImageUrl = input.coverImageUrl === undefined ? existing.coverImageUrl : (input.coverImageUrl?.trim() || null);
    existing.mediaAssetId = input.mediaAssetId === undefined ? existing.mediaAssetId : (input.mediaAssetId?.trim() || null);
    existing.externalUrl = input.externalUrl === undefined ? existing.externalUrl : (input.externalUrl?.trim() || null);
    existing.tags = input.tags === undefined ? existing.tags : normalizeTags(input.tags);
    existing.featured = input.featured === undefined ? existing.featured : Boolean(input.featured);
    existing.visibility = normalizeVisibility(input.visibility ?? existing.visibility);
    existing.allowDownload = input.allowDownload === undefined ? existing.allowDownload : Boolean(input.allowDownload);
    existing.seoTitle = String(input.seoTitle ?? existing.seoTitle).trim().slice(0, 120);
    existing.seoDescription = String(input.seoDescription ?? existing.seoDescription).trim().slice(0, 240);
    existing.scheduledPublishAt = input.scheduledPublishAt === undefined ? existing.scheduledPublishAt : scheduled;
    existing.updatedById = actor.id;
    existing.updatedByName = actor.fullName;
    existing.updatedAt = now;

    appendCmsAudit(db, {
      entityType: 'CMS_LIBRARY',
      entityId: existing.id,
      entityLabel: existing.title,
      action: 'LIBRARY_ITEM_UPDATED',
      actorId: actor.id,
      actorName: actor.fullName,
      actorRole: actor.roleTitle || 'Staff',
      detail: `Updated ${existing.category} record (${existing.visibility}).`,
    });
    return { ok: true, item: existing };
  }

  const item: WebsiteCmsLibraryItemRecord = {
    id: `cmsl-${crypto.randomUUID().slice(0, 8)}`,
    title: title.slice(0, 140),
    category,
    description: String(input.description || '').trim().slice(0, 600),
    authorOrDepartment: String(input.authorOrDepartment || 'Academic Office').trim().slice(0, 100),
    issueRef: String(input.issueRef || '').trim().slice(0, 60),
    year: Number.isFinite(input.year) ? Number(input.year) : new Date().getFullYear(),
    coverImageUrl: input.coverImageUrl?.trim() || null,
    mediaAssetId: input.mediaAssetId?.trim() || null,
    externalUrl: input.externalUrl?.trim() || null,
    tags: normalizeTags(input.tags),
    featured: Boolean(input.featured),
    visibility: normalizeVisibility(input.visibility),
    allowDownload: input.allowDownload !== false,
    status: 'DRAFT',
    seoTitle: String(input.seoTitle || title).trim().slice(0, 120),
    seoDescription: String(input.seoDescription || input.description || '').trim().slice(0, 240),
    scheduledPublishAt: scheduled,
    publishedAt: null,
    approvedByName: null,
    viewsCount: 0,
    downloadCount: 0,
    updatedById: actor.id,
    updatedByName: actor.fullName,
    createdAt: now,
    updatedAt: now,
  };
  library.unshift(item);
  appendCmsAudit(db, {
    entityType: 'CMS_LIBRARY',
    entityId: item.id,
    entityLabel: item.title,
    action: 'LIBRARY_ITEM_CREATED',
    actorId: actor.id,
    actorName: actor.fullName,
    actorRole: actor.roleTitle || 'Staff',
    detail: `Added ${item.category} item "${item.title}" as DRAFT.`,
  });
  return { ok: true, item };
}

export function getUploadLimits(db: PortalDatabase): WebsiteCmsUploadLimitConfig {
  return { ...ensureCmsPublishingSlice(db).uploadLimits };
}

export function updateUploadLimits(
  db: PortalDatabase,
  patch: Partial<WebsiteCmsUploadLimitConfig>,
  actor: CmsActor,
): WebsiteCmsUploadLimitConfig {
  ensureCmsPublishingSlice(db);
  const clamp = (v: unknown, fallback: number, max: number) => {
    const n = Number(v);
    if (!Number.isFinite(n) || n < 1) return fallback;
    return Math.min(max, Math.round(n));
  };
  const current = db.websiteCmsUploadLimits ?? DEFAULT_UPLOAD_LIMITS;
  const next: WebsiteCmsUploadLimitConfig = {
    imagesMb: clamp(patch.imagesMb, current.imagesMb, 100),
    pdfsMb: clamp(patch.pdfsMb, current.pdfsMb, 250),
    officeMb: clamp(patch.officeMb, current.officeMb, 250),
    ebooksMb: clamp(patch.ebooksMb, current.ebooksMb, 500),
    audioMb: clamp(patch.audioMb, current.audioMb, 500),
    videosMb: clamp(patch.videosMb, current.videosMb, 2048),
  };
  db.websiteCmsUploadLimits = next;
  appendCmsAudit(db, {
    entityType: 'CMS_SETTINGS',
    entityId: 'upload-limits',
    entityLabel: 'Upload Limits Configuration',
    action: 'SETTINGS_UPDATED',
    actorId: actor.id,
    actorName: actor.fullName,
    actorRole: actor.roleTitle || 'Staff',
    detail: `Limits set: Images ${next.imagesMb}MB, PDF ${next.pdfsMb}MB, Office ${next.officeMb}MB, eBooks ${next.ebooksMb}MB, Audio ${next.audioMb}MB, Video ${next.videosMb}MB.`,
  });
  return next;
}

// ---------- PHASE 4: NEWS, BLOGS, VIDEOS, GALLERY & EVENTS ----------

export function listCmsContent(
  db: PortalDatabase,
  filters: { type?: string; status?: string; q?: string } = {},
) {
  const { content } = ensureCmsPublishingSlice(db);
  const q = (filters.q || '').trim().toLowerCase();
  return [...content]
    .filter((item) => {
      if (filters.type && filters.type !== 'ALL' && item.type !== filters.type) return false;
      if (filters.status && filters.status !== 'ALL' && item.status !== filters.status) return false;
      if (q) {
        const hay = `${item.title} ${item.excerpt} ${item.authorName} ${item.department} ${item.tags.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function listPublicCmsContent(
  db: PortalDatabase,
  filters: { type?: string; q?: string; tag?: string } = {},
) {
  const { content } = ensureCmsPublishingSlice(db);
  const nowMs = Date.now();
  const q = (filters.q || '').trim().toLowerCase();
  const tag = (filters.tag || '').trim().toLowerCase();

  return content
    .filter((item) => {
      if (!isDueAndPublic(item, nowMs)) return false;
      if (filters.type && filters.type !== 'ALL' && item.type !== filters.type) return false;
      if (tag && !item.tags.some((t) => t.toLowerCase() === tag)) return false;
      if (q) {
        const hay = `${item.title} ${item.excerpt} ${item.body} ${item.tags.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => (b.publishedAt || b.updatedAt).localeCompare(a.publishedAt || a.updatedAt))
    .map((item) => ({
      id: item.id,
      type: item.type,
      slug: item.slug,
      title: item.title,
      excerpt: item.excerpt,
      body: item.body,
      coverImageUrl: item.coverImageUrl,
      externalMediaUrl: item.externalMediaUrl,
      authorName: item.authorName,
      department: item.department,
      tags: item.tags,
      eventDate: item.eventDate,
      eventVenue: item.eventVenue,
      featured: item.featured,
      publishedAt: item.publishedAt,
      seoTitle: item.seoTitle,
      seoDescription: item.seoDescription,
    }));
}

export function upsertCmsContent(
  db: PortalDatabase,
  input: {
    id?: string;
    type: string;
    title: string;
    slug?: string;
    excerpt?: string;
    body?: string;
    coverImageUrl?: string | null;
    externalMediaUrl?: string | null;
    mediaAssetIds?: string[];
    authorName?: string;
    department?: string;
    tags?: string[] | string;
    eventDate?: string | null;
    eventVenue?: string | null;
    featured?: boolean;
    visibility?: string;
    seoTitle?: string;
    seoDescription?: string;
    scheduledPublishAt?: string | null;
    revisionSummary?: string;
  },
  actor: CmsActor,
): { ok: true; item: WebsiteCmsContentRecord } | { ok: false; status: number; error: string } {
  const { content } = ensureCmsPublishingSlice(db);
  const title = String(input.title || '').trim();
  if (!title) return { ok: false, status: 400, error: 'Content title is required.' };
  const type = VALID_CONTENT_TYPES.has(input.type as WebsiteCmsContentType)
    ? (input.type as WebsiteCmsContentType)
    : 'NEWS';
  if (!isSafeCmsHref(input.coverImageUrl) || !isSafeCmsHref(input.externalMediaUrl)) {
    return { ok: false, status: 400, error: 'Media URLs must use https://, http://, or a safe relative path.' };
  }
  const scheduled =
    input.scheduledPublishAt && !Number.isNaN(new Date(input.scheduledPublishAt).getTime())
      ? new Date(input.scheduledPublishAt).toISOString()
      : null;
  const now = new Date().toISOString();

  if (input.id) {
    const existing = content.find((c) => c.id === input.id);
    if (!existing) return { ok: false, status: 404, error: 'Content entry not found.' };
    const nextVersion = existing.currentVersion + 1;
    existing.type = type;
    existing.title = title.slice(0, 140);
    existing.slug = slugify(input.slug || title) || existing.slug;
    existing.excerpt = String(input.excerpt ?? existing.excerpt).trim().slice(0, 360);
    existing.body = String(input.body ?? existing.body).trim().slice(0, 10000);
    existing.coverImageUrl = input.coverImageUrl === undefined ? existing.coverImageUrl : (input.coverImageUrl?.trim() || null);
    existing.externalMediaUrl = input.externalMediaUrl === undefined ? existing.externalMediaUrl : (input.externalMediaUrl?.trim() || null);
    if (Array.isArray(input.mediaAssetIds)) {
      existing.mediaAssetIds = input.mediaAssetIds.map((m) => String(m)).slice(0, 30);
    }
    existing.authorName = String(input.authorName ?? existing.authorName).trim().slice(0, 80);
    existing.department = String(input.department ?? existing.department).trim().slice(0, 80);
    existing.tags = input.tags === undefined ? existing.tags : normalizeTags(input.tags);
    existing.eventDate = input.eventDate === undefined ? existing.eventDate : (input.eventDate?.trim() || null);
    existing.eventVenue = input.eventVenue === undefined ? existing.eventVenue : (input.eventVenue?.trim() || null);
    existing.featured = input.featured === undefined ? existing.featured : Boolean(input.featured);
    existing.visibility = normalizeVisibility(input.visibility ?? existing.visibility);
    existing.seoTitle = String(input.seoTitle ?? existing.seoTitle).trim().slice(0, 120);
    existing.seoDescription = String(input.seoDescription ?? existing.seoDescription).trim().slice(0, 240);
    existing.scheduledPublishAt = input.scheduledPublishAt === undefined ? existing.scheduledPublishAt : scheduled;
    existing.currentVersion = nextVersion;
    existing.revisions.unshift({
      version: nextVersion,
      summary: String(input.revisionSummary || 'Updated content entry').trim().slice(0, 180),
      actorName: actor.fullName,
      createdAt: now,
      title: existing.title,
      body: existing.body.slice(0, 400),
    });
    if (existing.revisions.length > 20) existing.revisions.length = 20;
    existing.updatedById = actor.id;
    existing.updatedByName = actor.fullName;
    existing.updatedAt = now;

    appendCmsAudit(db, {
      entityType: 'CMS_CONTENT',
      entityId: existing.id,
      entityLabel: existing.title,
      action: 'CONTENT_UPDATED',
      actorId: actor.id,
      actorName: actor.fullName,
      actorRole: actor.roleTitle || 'Staff',
      detail: `Saved ${existing.type} revision v${nextVersion}.`,
    });
    return { ok: true, item: existing };
  }

  const item: WebsiteCmsContentRecord = {
    id: `cmsc-${crypto.randomUUID().slice(0, 8)}`,
    type,
    slug: slugify(input.slug || title) || `item-${Date.now()}`,
    title: title.slice(0, 140),
    excerpt: String(input.excerpt || '').trim().slice(0, 360),
    body: String(input.body || '').trim().slice(0, 10000),
    coverImageUrl: input.coverImageUrl?.trim() || null,
    externalMediaUrl: input.externalMediaUrl?.trim() || null,
    mediaAssetIds: Array.isArray(input.mediaAssetIds)
      ? input.mediaAssetIds.map((m) => String(m)).slice(0, 30)
      : [],
    authorName: String(input.authorName || actor.fullName).trim().slice(0, 80),
    department: String(input.department || 'Communications').trim().slice(0, 80),
    tags: normalizeTags(input.tags),
    eventDate: input.eventDate?.trim() || null,
    eventVenue: input.eventVenue?.trim() || null,
    featured: Boolean(input.featured),
    visibility: normalizeVisibility(input.visibility),
    status: 'DRAFT',
    seoTitle: String(input.seoTitle || title).trim().slice(0, 120),
    seoDescription: String(input.seoDescription || input.excerpt || '').trim().slice(0, 240),
    scheduledPublishAt: scheduled,
    publishedAt: null,
    approvedByName: null,
    viewsCount: 0,
    currentVersion: 1,
    revisions: [
      {
        version: 1,
        summary: 'Initial draft created',
        actorName: actor.fullName,
        createdAt: now,
        title: title.slice(0, 140),
        body: String(input.body || '').trim().slice(0, 400),
      },
    ],
    updatedById: actor.id,
    updatedByName: actor.fullName,
    createdAt: now,
    updatedAt: now,
  };
  content.unshift(item);
  appendCmsAudit(db, {
    entityType: 'CMS_CONTENT',
    entityId: item.id,
    entityLabel: item.title,
    action: 'CONTENT_CREATED',
    actorId: actor.id,
    actorName: actor.fullName,
    actorRole: actor.roleTitle || 'Staff',
    detail: `Created ${item.type} entry "${item.title}" as DRAFT.`,
  });
  return { ok: true, item };
}

// ---------- PHASE 5: UNIFIED PUBLISHING & SCHEDULING QUEUE ----------

export type PublishingEntityKind = 'PAGE' | 'CONTENT' | 'LIBRARY_ITEM' | 'MEDIA_ASSET';

export function getPublishingQueue(db: PortalDatabase) {
  const { pages, content, library } = ensureCmsPublishingSlice(db);
  const { assets } = ensureCmsMediaSlice(db);
  const nowMs = Date.now();

  const queue: Array<{
    entityKind: PublishingEntityKind;
    id: string;
    title: string;
    subType: string;
    status: WebsiteContentStatus;
    visibility: WebsiteMediaVisibility;
    scheduledPublishAt: string | null;
    isDueNow: boolean;
    updatedByName: string;
    updatedAt: string;
  }> = [];

  for (const p of pages) {
    if (p.status === 'PENDING_APPROVAL' || (p.status === 'PUBLISHED' && p.scheduledPublishAt && new Date(p.scheduledPublishAt).getTime() > nowMs)) {
      queue.push({
        entityKind: 'PAGE',
        id: p.id,
        title: p.title,
        subType: `/${p.slug}`,
        status: p.status,
        visibility: p.visibility,
        scheduledPublishAt: p.scheduledPublishAt,
        isDueNow: Boolean(p.scheduledPublishAt && new Date(p.scheduledPublishAt).getTime() <= nowMs),
        updatedByName: p.updatedByName,
        updatedAt: p.updatedAt,
      });
    }
  }
  for (const c of content) {
    if (c.status === 'PENDING_APPROVAL' || (c.status === 'PUBLISHED' && c.scheduledPublishAt && new Date(c.scheduledPublishAt).getTime() > nowMs)) {
      queue.push({
        entityKind: 'CONTENT',
        id: c.id,
        title: c.title,
        subType: c.type,
        status: c.status,
        visibility: c.visibility,
        scheduledPublishAt: c.scheduledPublishAt,
        isDueNow: Boolean(c.scheduledPublishAt && new Date(c.scheduledPublishAt).getTime() <= nowMs),
        updatedByName: c.updatedByName,
        updatedAt: c.updatedAt,
      });
    }
  }
  for (const l of library) {
    if (l.status === 'PENDING_APPROVAL' || (l.status === 'PUBLISHED' && l.scheduledPublishAt && new Date(l.scheduledPublishAt).getTime() > nowMs)) {
      queue.push({
        entityKind: 'LIBRARY_ITEM',
        id: l.id,
        title: l.title,
        subType: l.category,
        status: l.status,
        visibility: l.visibility,
        scheduledPublishAt: l.scheduledPublishAt,
        isDueNow: Boolean(l.scheduledPublishAt && new Date(l.scheduledPublishAt).getTime() <= nowMs),
        updatedByName: l.updatedByName,
        updatedAt: l.updatedAt,
      });
    }
  }
  for (const a of assets) {
    if (a.status === 'PENDING_APPROVAL' || (a.status === 'PUBLISHED' && a.scheduledPublishAt && new Date(a.scheduledPublishAt).getTime() > nowMs)) {
      queue.push({
        entityKind: 'MEDIA_ASSET',
        id: a.id,
        title: a.title,
        subType: a.kind,
        status: a.status,
        visibility: a.visibility,
        scheduledPublishAt: a.scheduledPublishAt,
        isDueNow: Boolean(a.scheduledPublishAt && new Date(a.scheduledPublishAt).getTime() <= nowMs),
        updatedByName: a.updatedByName,
        updatedAt: a.updatedAt,
      });
    }
  }

  return queue.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function transitionPublishingEntity(
  db: PortalDatabase,
  entityKind: PublishingEntityKind,
  id: string,
  action: 'SUBMIT' | 'APPROVE' | 'PUBLISH' | 'REJECT' | 'ARCHIVE' | 'RESTORE',
  actor: CmsActor,
  note?: string,
): { ok: true; status: WebsiteContentStatus } | { ok: false; status: number; error: string } {
  if (entityKind === 'MEDIA_ASSET') {
    const res = transitionMediaStatus(db, id, action, actor, note);
    if (!res.ok) return res;
    return { ok: true, status: res.asset.status };
  }

  const { pages, content, library } = ensureCmsPublishingSlice(db);
  const collection =
    entityKind === 'PAGE'
      ? pages
      : entityKind === 'CONTENT'
      ? content
      : entityKind === 'LIBRARY_ITEM'
      ? library
      : null;
  if (!collection) return { ok: false, status: 400, error: 'Unsupported publishing entity type.' };

  const target = collection.find((i) => i.id === id);
  if (!target) return { ok: false, status: 404, error: 'Item not found.' };

  const now = new Date().toISOString();
  if (action === 'SUBMIT') {
    target.status = 'PENDING_APPROVAL';
  } else if (action === 'APPROVE' || action === 'PUBLISH') {
    target.status = 'PUBLISHED';
    target.approvedByName = actor.fullName;
    target.publishedAt = target.publishedAt ?? now;
  } else if (action === 'REJECT' || action === 'RESTORE') {
    target.status = 'DRAFT';
    if (action === 'REJECT') target.publishedAt = null;
  } else if (action === 'ARCHIVE') {
    target.status = 'ARCHIVED';
  } else {
    return { ok: false, status: 400, error: 'Unsupported workflow action.' };
  }

  target.updatedById = actor.id;
  target.updatedByName = actor.fullName;
  target.updatedAt = now;

  appendCmsAudit(db, {
    entityType:
      entityKind === 'PAGE'
        ? 'CMS_PAGE'
        : entityKind === 'CONTENT'
        ? 'CMS_CONTENT'
        : 'CMS_LIBRARY',
    entityId: target.id,
    entityLabel: target.title,
    action: `${entityKind}_${action}`,
    actorId: actor.id,
    actorName: actor.fullName,
    actorRole: actor.roleTitle || 'Staff',
    detail: note ? `${action}: ${note}` : `Status updated to ${target.status}.`,
  });

  return { ok: true, status: target.status };
}

// ---------- PHASE 6: INTEGRATIONS & SOCIAL SHARING ----------

export function getShareProviderReadiness() {
  const hasEmail = Boolean(
    process.env.SMTP_HOST?.trim() ||
      process.env.RESEND_API_KEY?.trim() ||
      process.env.SENDGRID_API_KEY?.trim(),
  );
  const hasWhatsApp = Boolean(
    process.env.WHATSAPP_API_TOKEN?.trim() && process.env.WHATSAPP_PHONE_NUMBER_ID?.trim(),
  );
  const hasTelegram = Boolean(
    process.env.TELEGRAM_BOT_TOKEN?.trim() && process.env.TELEGRAM_CHAT_ID?.trim(),
  );

  return [
    {
      channel: 'EMAIL',
      label: 'Email Broadcast API',
      configured: hasEmail,
      detail: hasEmail
        ? 'Provider credentials detected in server environment.'
        : 'Not configured. Set SMTP_HOST, RESEND_API_KEY, or SENDGRID_API_KEY to enable automated email dispatch. Mailto share links remain available.',
    },
    {
      channel: 'WHATSAPP',
      label: 'WhatsApp Business Cloud API',
      configured: hasWhatsApp,
      detail: hasWhatsApp
        ? 'WhatsApp Business API credentials detected.'
        : 'Not configured. Set WHATSAPP_API_TOKEN and WHATSAPP_PHONE_NUMBER_ID for automated broadcasts. Direct wa.me share links remain available.',
    },
    {
      channel: 'TELEGRAM',
      label: 'Telegram Bot Channel API',
      configured: hasTelegram,
      detail: hasTelegram
        ? 'Telegram Bot credentials detected.'
        : 'Not configured. Set TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID for automated posting. Direct Telegram share links remain available.',
    },
    {
      channel: 'SOCIAL',
      label: 'Social Share Links (X, LinkedIn, Facebook)',
      configured: true,
      detail: 'Direct share links are ready immediately without storing third-party passwords or tokens.',
    },
  ];
}

export function buildSafeShareLink(
  channel: WebsiteCmsShareLogRecord['channel'],
  title: string,
  targetUrl: string,
): string {
  const encodedUrl = encodeURIComponent(targetUrl);
  const encodedText = encodeURIComponent(`${title} — HIGHTECH International College`);
  switch (channel) {
    case 'WHATSAPP':
      return `https://wa.me/?text=${encodedText}%20${encodedUrl}`;
    case 'TELEGRAM':
      return `https://t.me/share/url?url=${encodedUrl}&text=${encodedText}`;
    case 'X':
      return `https://twitter.com/intent/tweet?url=${encodedUrl}&text=${encodedText}`;
    case 'LINKEDIN':
      return `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`;
    case 'FACEBOOK':
      return `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`;
    default:
      return `mailto:?subject=${encodedText}&body=${encodedUrl}`;
  }
}

export function recordCmsShare(
  db: PortalDatabase,
  input: {
    channel: WebsiteCmsShareLogRecord['channel'];
    entityType: WebsiteCmsShareLogRecord['entityType'];
    entityId: string;
    entityTitle: string;
    targetUrl: string;
  },
  actor: CmsActor,
): { ok: true; shareLog: WebsiteCmsShareLogRecord } | { ok: false; status: number; error: string } {
  const { shareLogs } = ensureCmsPublishingSlice(db);
  if (!isSafeCmsHref(input.targetUrl)) {
    return { ok: false, status: 400, error: 'Share target URL must be a valid https://, http://, or relative URL.' };
  }
  const shareUrl = buildSafeShareLink(input.channel, input.entityTitle, input.targetUrl);
  const log: WebsiteCmsShareLogRecord = {
    id: `sh-${crypto.randomUUID().slice(0, 8)}`,
    channel: input.channel,
    entityType: input.entityType,
    entityId: input.entityId,
    entityTitle: String(input.entityTitle || 'College Update').trim().slice(0, 140),
    shareUrl,
    mode: 'SHARE_LINK_GENERATED',
    actorName: actor.fullName,
    createdAt: new Date().toISOString(),
  };
  shareLogs.unshift(log);
  if (shareLogs.length > 200) shareLogs.length = 200;

  appendCmsAudit(db, {
    entityType: 'CMS_SHARE',
    entityId: log.id,
    entityLabel: log.entityTitle,
    action: `SHARE_${log.channel}`,
    actorId: actor.id,
    actorName: actor.fullName,
    actorRole: actor.roleTitle || 'Staff',
    detail: `Generated ${log.channel} share link for "${log.entityTitle}".`,
  });

  return { ok: true, shareLog: log };
}

export function listCmsShareLogs(db: PortalDatabase) {
  return [...ensureCmsPublishingSlice(db).shareLogs].slice(0, 50);
}

// ---------- PHASE 7: ANALYTICS, SEO HEALTH, SECURITY & BACKUP ----------

export function getCmsAnalyticsAndSeo(db: PortalDatabase) {
  const { pages, navItems, content, library, shareLogs, uploadLimits } = ensureCmsPublishingSlice(db);
  const mediaOverview = getMediaOverview(db);
  const queue = getPublishingQueue(db);

  const seoIssues: Array<{ entityKind: string; id: string; title: string; issue: string }> = [];
  for (const p of pages) {
    if (!p.seoTitle.trim()) seoIssues.push({ entityKind: 'PAGE', id: p.id, title: p.title, issue: 'Missing SEO title' });
    if (!p.seoDescription.trim()) seoIssues.push({ entityKind: 'PAGE', id: p.id, title: p.title, issue: 'Missing SEO description' });
  }
  for (const c of content) {
    if (!c.seoTitle.trim()) seoIssues.push({ entityKind: 'CONTENT', id: c.id, title: c.title, issue: 'Missing SEO title' });
    if (!c.seoDescription.trim()) seoIssues.push({ entityKind: 'CONTENT', id: c.id, title: c.title, issue: 'Missing SEO description' });
  }
  for (const l of library) {
    if (!l.seoDescription.trim()) seoIssues.push({ entityKind: 'LIBRARY_ITEM', id: l.id, title: l.title, issue: 'Missing SEO description' });
  }

  return {
    pagesCount: pages.length,
    publishedPagesCount: pages.filter((p) => p.status === 'PUBLISHED').length,
    navItemsCount: navItems.length,
    contentCount: content.length,
    publishedContentCount: content.filter((c) => c.status === 'PUBLISHED').length,
    libraryCount: library.length,
    publishedLibraryCount: library.filter((l) => l.status === 'PUBLISHED').length,
    pendingQueueCount: queue.length,
    sharesCount: shareLogs.length,
    media: mediaOverview,
    uploadLimits,
    seoHealth: {
      totalChecked: pages.length + content.length + library.length,
      issuesCount: seoIssues.length,
      issues: seoIssues.slice(0, 25),
    },
    securityControls: [
      { label: 'Private File Storage', status: 'ENABLED', detail: 'All uploads stored outside /public in private DMS directory.' },
      { label: 'File Signature & Malware Scan', status: 'ENABLED', detail: 'Magic-byte checks, EICAR, script, PE/ELF/Mach-O, and SVG/HTML blocking active.' },
      { label: 'Role-Based Publishing Workflow', status: 'ENABLED', detail: 'Drafts require approval permission before public release.' },
      { label: 'Signed Private Preview Links', status: 'ENABLED', detail: 'HMAC-signed expiring tokens gate non-public assets.' },
      { label: 'Backup Storage Policy', status: 'MANUAL_EXPORT', detail: 'Authorized admins can export sanitized CMS JSON backups on demand.' },
    ],
  };
}

export function exportSanitizedCmsBackup(db: PortalDatabase, actor: CmsActor) {
  const { pages, navItems, content, library, shareLogs, uploadLimits } = ensureCmsPublishingSlice(db);
  const { folders, assets } = ensureCmsMediaSlice(db);

  appendCmsAudit(db, {
    entityType: 'CMS_SETTINGS',
    entityId: 'cms-backup',
    entityLabel: 'CMS Backup Export',
    action: 'BACKUP_EXPORTED',
    actorId: actor.id,
    actorName: actor.fullName,
    actorRole: actor.roleTitle || 'Staff',
    detail: `Exported sanitized JSON snapshot (${pages.length} pages, ${content.length} content, ${library.length} library, ${assets.length} media metadata).`,
  });

  return {
    exportedAt: new Date().toISOString(),
    exportedBy: actor.fullName,
    schemaVersion: '1.0',
    uploadLimits,
    folders,
    mediaAssetsMetadata: assets.map((a) => ({
      id: a.id,
      title: a.title,
      category: a.category,
      kind: a.kind,
      folderKey: a.folderKey,
      visibility: a.visibility,
      allowDownload: a.allowDownload,
      status: a.status,
      seoTitle: a.seoTitle,
      seoDescription: a.seoDescription,
      currentVersion: a.currentVersion,
      checksumSha256: a.versions[0]?.checksumSha256 ?? '',
      updatedAt: a.updatedAt,
    })),
    pages,
    navItems,
    content,
    library,
    shareLogs,
  };
}
