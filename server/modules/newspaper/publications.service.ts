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
import { generateEditionPdfBuffer } from './newspaper.pdf.ts';
import { appendAudit, ensureNewspaperSlice, getPublishedArticlesSorted, isSafeImageUrl } from './newspaper.service.ts';
import type {
  NewspaperPublication,
  NewspaperStoreSlice,
  PublicationCategory,
  PublicationFolder,
  PublicationStatus,
  PublicationVersion,
  PublicationVisibility,
} from './newspaper.types.ts';

export const MAX_PUBLICATION_SIZE_MB = 25;

export const ALLOWED_PUBLICATION_EXTENSIONS: Record<PublicationCategory, string[]> = {
  NEWSPAPER_EDITION: ['.pdf'],
  ARTICLE_DOCUMENT: ['.pdf', '.doc', '.docx'],
  PHOTOGRAPH: ['.jpg', '.jpeg', '.png', '.webp'],
  POSTER_ANNOUNCEMENT: ['.pdf', '.png', '.jpg', '.jpeg'],
  NEWSLETTER: ['.pdf'],
  COLLEGE_REPORT: ['.pdf', '.doc', '.docx', '.xls', '.xlsx'],
  CERTIFICATE_PUBLICATION: ['.pdf', '.png', '.jpg', '.jpeg'],
  VIDEO_INTERVIEW: ['.mp4', '.webm'],
};

const ALL_ALLOWED_EXTS = new Set(Object.values(ALLOWED_PUBLICATION_EXTENSIONS).flat());

const MIME_BY_EXT: Record<string, string> = {
  '.pdf': 'application/pdf',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.xls': 'application/vnd.ms-excel',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
};

export function inferMimeFromExtension(fileName: string, fallback = 'application/octet-stream'): string {
  const ext = path.extname(fileName).toLowerCase();
  return MIME_BY_EXT[ext] ?? fallback;
}

export function isPublicationExpired(pub: NewspaperPublication, nowMs = Date.now()): boolean {
  if (!pub.expiresAt) return false;
  const exp = new Date(pub.expiresAt).getTime();
  return !Number.isNaN(exp) && exp < nowMs;
}

export function isPubliclyAccessiblePublication(pub: NewspaperPublication, nowMs = Date.now()): boolean {
  return (
    pub.visibility === 'PUBLIC' &&
    pub.status === 'PUBLISHED' &&
    !isPublicationExpired(pub, nowMs)
  );
}

export function ensurePublicationsSlice(slice: NewspaperStoreSlice): NewspaperPublication[] {
  if (!Array.isArray(slice.publications)) {
    const edition = slice.editions.find((e) => e.id === 'ed-2027-01') ?? slice.editions[0];
    const now = '2027-01-04T06:30:00.000Z';

    const seedEntries: NewspaperPublication[] = [];

    if (edition) {
      const pdfBuf = generateEditionPdfBuffer({
        settings: slice.settings,
        edition,
        articles: getPublishedArticlesSorted(slice).filter((a) => a.editionId === edition.id),
        authorsById: new Map(slice.authors.map((a) => [a.id, a])),
        categoriesBySlug: new Map(slice.categories.map((c) => [c.slug, c.name])),
      });
      const stored = savePrivateDocumentFile({
        academicYear: '2027',
        moduleKey: 'HIGHTECH_TIMES',
        fileName: 'HIGHTECH-TIMES-January-2027-Issue-001.pdf',
        contentBase64: pdfBuf.toString('base64'),
        title: 'HIGHTECH TIMES – January 2027',
      });
      seedEntries.push({
        id: 'pub-htt-2027-01',
        title: 'HIGHTECH TIMES – January 2027',
        category: 'NEWSPAPER_EDITION',
        folder: 'HIGHTECH_TIMES',
        editionNumber: 'Issue No. 001',
        monthLabel: 'January',
        year: 2027,
        description: 'Official PDF newspaper edition featuring innovation highlights, the AI lab launch, business forum coverage, and sports season fixtures.',
        coverImageUrl: '/src/assets/images/hightech_times_edition_cover_1798533994770.jpg',
        authorOrDepartment: 'Editorial Office',
        visibility: 'PUBLIC',
        status: 'PUBLISHED',
        currentVersion: 1,
        versions: [
          {
            version: 1,
            originalFileName: 'HIGHTECH-TIMES-January-2027-Issue-001.pdf',
            storagePath: stored.storagePath,
            mimeType: 'application/pdf',
            sizeBytes: stored.byteLength,
            checksumSha256: stored.checksumSha256,
            scanStatus: 'VERIFIED_CLEAN',
            scanSummary: 'Verified clean on initial publication.',
            uploadedBy: 'Amina Wanjiku',
            uploadedAt: now,
            changeNote: 'Initial print-ready broadsheet release.',
          },
        ],
        linkedEditionId: edition.id,
        publishedAt: now,
        expiresAt: null,
        reviewedBy: 'Amina Wanjiku',
        reviewedAt: now,
        viewsCount: 286,
        downloadCount: 164,
        createdAt: now,
        updatedAt: now,
      });
    }

    const newsletterEdition = {
      id: 'pub-newsletter-source',
      issueNumber: 'Newsletter 2027-Q1',
      title: 'College Newsletter – Term 1, 2027',
      monthLabel: 'January 2027',
      year: 2027,
      volume: 'Vol. 14',
      summary: 'Key intake updates, academic calendar milestones, student welfare notices, and upcoming campus career clinics for students, parents, and partners.',
      coverImageUrl: '/src/assets/images/hightech_times_campus_life_1798533993073.jpg',
      coverImageAlt: 'Students along the campus courtyard',
      highlights: [
        'January 2027 orientation schedule and student ID issuance',
        'Fee payment verification and instalment reminders',
        'Upcoming employer roundtable and CV workshops',
      ],
      publishedAt: '2027-01-03T08:00:00.000Z',
      status: 'PUBLISHED' as const,
      downloadCount: 92,
    };
    const newsletterBuf = generateEditionPdfBuffer({
      settings: slice.settings,
      edition: newsletterEdition,
      articles: getPublishedArticlesSorted(slice).slice(0, 3),
      authorsById: new Map(slice.authors.map((a) => [a.id, a])),
      categoriesBySlug: new Map(slice.categories.map((c) => [c.slug, c.name])),
    });
    const storedNewsletter = savePrivateDocumentFile({
      academicYear: '2027',
      moduleKey: 'PUBLICATIONS',
      fileName: 'College-Newsletter-Term-1-2027.pdf',
      contentBase64: newsletterBuf.toString('base64'),
      title: 'College Newsletter',
    });

    seedEntries.push({
      id: 'pub-newsletter-2027-q1',
      title: 'College Newsletter – Term 1, 2027',
      category: 'NEWSLETTER',
      folder: 'PUBLICATIONS',
      editionNumber: 'Vol. 14 · Q1',
      monthLabel: 'January',
      year: 2027,
      description: 'Official college newsletter summarizing academic milestones, calendar dates, student life, and parent notices.',
      coverImageUrl: '/src/assets/images/hightech_times_campus_life_1798533993073.jpg',
      authorOrDepartment: 'Communications & Public Relations',
      visibility: 'PUBLIC',
      status: 'PUBLISHED',
      currentVersion: 1,
      versions: [
        {
          version: 1,
          originalFileName: 'College-Newsletter-Term-1-2027.pdf',
          storagePath: storedNewsletter.storagePath,
          mimeType: 'application/pdf',
          sizeBytes: storedNewsletter.byteLength,
          checksumSha256: storedNewsletter.checksumSha256,
          scanStatus: 'VERIFIED_CLEAN',
          scanSummary: 'Verified clean on initial publication.',
          uploadedBy: 'Amina Wanjiku',
          uploadedAt: '2027-01-03T08:00:00.000Z',
          changeNote: 'Term 1 official college newsletter.',
        },
      ],
      publishedAt: '2027-01-03T08:00:00.000Z',
      expiresAt: null,
      reviewedBy: 'Amina Wanjiku',
      reviewedAt: '2027-01-03T08:00:00.000Z',
      viewsCount: 158,
      downloadCount: 92,
      createdAt: '2027-01-03T08:00:00.000Z',
      updatedAt: '2027-01-03T08:00:00.000Z',
    });

    slice.publications = seedEntries;
  }
  return slice.publications;
}

export async function uploadPublicationFile(params: {
  db: PortalDatabase;
  fileName: string;
  mimeType?: string;
  contentBase64: string;
  title: string;
  category: PublicationCategory;
  folder: PublicationFolder;
  editionNumber?: string;
  monthLabel?: string;
  year?: number;
  description?: string;
  coverImageUrl?: string;
  authorOrDepartment?: string;
  visibility?: PublicationVisibility;
  expiresAt?: string | null;
  changeNote?: string;
  actor: { id: string; name: string };
}): Promise<{ ok: true; publication: NewspaperPublication } | { ok: false; status: number; error: string }> {
  const slice = ensureNewspaperSlice(params.db);
  const pubs = ensurePublicationsSlice(slice);

  const safeName = sanitizeFileName(params.fileName);
  const ext = path.extname(safeName).toLowerCase();
  if (!ext || !ALL_ALLOWED_EXTS.has(ext)) {
    return {
      ok: false,
      status: 400,
      error: `Unsupported file extension "${ext || 'none'}". Permitted: PDF, DOCX, DOC, XLSX, XLS, JPG, PNG, WEBP, MP4, WEBM.`,
    };
  }

  const allowedForCategory = ALLOWED_PUBLICATION_EXTENSIONS[params.category];
  if (allowedForCategory && !allowedForCategory.includes(ext)) {
    return {
      ok: false,
      status: 400,
      error: `For ${params.category.replace(/_/g, ' ')}, upload one of: ${allowedForCategory.join(', ').toUpperCase()}.`,
    };
  }

  if (!params.contentBase64 || !params.contentBase64.trim()) {
    return { ok: false, status: 400, error: 'File payload is empty.' };
  }

  const inferredMime = inferMimeFromExtension(safeName, params.mimeType || 'application/octet-stream');

  // 1) Validate extension, size limit, executable/double extension, magic bytes, EICAR & script checks
  const validation = validateAndScanUpload({
    fileName: safeName,
    mimeType: inferredMime,
    contentBase64: params.contentBase64,
    maxSizeMb: MAX_PUBLICATION_SIZE_MB,
  });
  if (!validation.ok) {
    return {
      ok: false,
      status: validation.scanStatus === 'QUARANTINED' ? 422 : 400,
      error: validation.error || 'File failed security validation.',
    };
  }

  // 2) Run configured multi-provider malware scanner (fail-closed)
  const strippedB64 = params.contentBase64.includes(',')
    ? params.contentBase64.slice(params.contentBase64.indexOf(',') + 1)
    : params.contentBase64;
  const rawBuffer = Buffer.from(strippedB64.trim(), 'base64');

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

  // 3) Save strictly inside private DMS storage root (never under /public)
  const stored = savePrivateDocumentFile({
    academicYear: String(params.year || new Date().getFullYear()),
    moduleKey: params.folder,
    fileName: safeName,
    contentBase64: rawBuffer.toString('base64'),
    title: params.title,
  });

  const now = new Date().toISOString();
  const coverUrl = params.coverImageUrl && isSafeImageUrl(params.coverImageUrl)
    ? params.coverImageUrl.trim()
    : '/src/assets/images/hightech_times_edition_cover_1798533994770.jpg';

  const version: PublicationVersion = {
    version: 1,
    originalFileName: safeName,
    storagePath: stored.storagePath,
    mimeType: inferredMime,
    sizeBytes: stored.byteLength,
    checksumSha256: stored.checksumSha256,
    scanStatus: 'VERIFIED_CLEAN',
    scanSummary: scanOutcome.summary,
    uploadedBy: params.actor.name,
    uploadedAt: now,
    changeNote: params.changeNote?.trim() || 'Initial upload',
  };

  const publication: NewspaperPublication = {
    id: `pub-${crypto.randomUUID().slice(0, 8)}`,
    title: params.title.trim().slice(0, 180),
    category: params.category,
    folder: params.folder,
    editionNumber: params.editionNumber?.trim().slice(0, 40) || undefined,
    monthLabel: params.monthLabel?.trim().slice(0, 40) || undefined,
    year: Number(params.year) || new Date().getFullYear(),
    description: params.description?.trim().slice(0, 600) || '',
    coverImageUrl: coverUrl,
    authorOrDepartment: params.authorOrDepartment?.trim().slice(0, 120) || 'Editorial Office',
    visibility: params.visibility ?? 'PUBLIC',
    status: 'PENDING_REVIEW',
    currentVersion: 1,
    versions: [version],
    publishedAt: null,
    expiresAt: params.expiresAt ? params.expiresAt : null,
    viewsCount: 0,
    downloadCount: 0,
    createdAt: now,
    updatedAt: now,
  };

  pubs.unshift(publication);
  appendAudit(slice, {
    actorId: params.actor.id,
    actorName: params.actor.name,
    action: 'PUBLICATION_UPLOADED',
    entityType: 'PUBLICATION',
    entityId: publication.id,
    summary: `Uploaded "${publication.title}" (${safeName}, ${(stored.byteLength / 1024).toFixed(1)} KB) to private storage.`,
  });

  return { ok: true, publication };
}

export async function addPublicationVersion(params: {
  db: PortalDatabase;
  publicationId: string;
  fileName: string;
  mimeType?: string;
  contentBase64: string;
  changeNote?: string;
  actor: { id: string; name: string };
}): Promise<{ ok: true; publication: NewspaperPublication } | { ok: false; status: number; error: string }> {
  const slice = ensureNewspaperSlice(params.db);
  const pubs = ensurePublicationsSlice(slice);
  const pub = pubs.find((p) => p.id === params.publicationId);
  if (!pub) {
    return { ok: false, status: 404, error: 'Publication not found.' };
  }

  const safeName = sanitizeFileName(params.fileName);
  const ext = path.extname(safeName).toLowerCase();
  if (!ext || !ALL_ALLOWED_EXTS.has(ext)) {
    return { ok: false, status: 400, error: `Unsupported file extension "${ext || 'none'}".` };
  }

  const inferredMime = inferMimeFromExtension(safeName, params.mimeType || 'application/octet-stream');
  const validation = validateAndScanUpload({
    fileName: safeName,
    mimeType: inferredMime,
    contentBase64: params.contentBase64,
    maxSizeMb: MAX_PUBLICATION_SIZE_MB,
  });
  if (!validation.ok) {
    return {
      ok: false,
      status: validation.scanStatus === 'QUARANTINED' ? 422 : 400,
      error: validation.error || 'Replacement file failed security validation.',
    };
  }

  const strippedB64 = params.contentBase64.includes(',')
    ? params.contentBase64.slice(params.contentBase64.indexOf(',') + 1)
    : params.contentBase64;
  const rawBuffer = Buffer.from(strippedB64.trim(), 'base64');

  const integrationCfg = integrationService.getConfig();
  const scanOutcome = await multiProviderScannerService.scan(
    { fileName: safeName, mimeType: inferredMime, buffer: rawBuffer },
    integrationCfg.security,
  );
  if (!scanOutcome.allowed) {
    return { ok: false, status: 422, error: `Blocked by malware scanner: ${scanOutcome.summary}` };
  }

  const stored = savePrivateDocumentFile({
    academicYear: String(pub.year),
    moduleKey: pub.folder,
    fileName: safeName,
    contentBase64: rawBuffer.toString('base64'),
    title: pub.title,
  });

  const nextVersionNum = pub.currentVersion + 1;
  const now = new Date().toISOString();
  pub.versions.unshift({
    version: nextVersionNum,
    originalFileName: safeName,
    storagePath: stored.storagePath,
    mimeType: inferredMime,
    sizeBytes: stored.byteLength,
    checksumSha256: stored.checksumSha256,
    scanStatus: 'VERIFIED_CLEAN',
    scanSummary: scanOutcome.summary,
    uploadedBy: params.actor.name,
    uploadedAt: now,
    changeNote: params.changeNote?.trim() || `Replaced with version ${nextVersionNum}`,
  });
  pub.currentVersion = nextVersionNum;
  pub.status = 'PENDING_REVIEW'; // Require re-approval whenever a file is replaced
  pub.updatedAt = now;

  appendAudit(slice, {
    actorId: params.actor.id,
    actorName: params.actor.name,
    action: 'PUBLICATION_VERSION_UPLOADED',
    entityType: 'PUBLICATION',
    entityId: pub.id,
    summary: `Uploaded v${nextVersionNum} (${safeName}) for "${pub.title}". Sent back for approval.`,
    note: params.changeNote,
  });

  return { ok: true, publication: pub };
}

export function reviewPublication(
  slice: NewspaperStoreSlice,
  publicationId: string,
  decision: 'APPROVE' | 'PUBLISH' | 'REJECT' | 'ARCHIVE',
  actor: { id: string; name: string },
  note?: string,
): NewspaperPublication | null {
  const pubs = ensurePublicationsSlice(slice);
  const pub = pubs.find((p) => p.id === publicationId);
  if (!pub) return null;

  const statusMap: Record<typeof decision, PublicationStatus> = {
    APPROVE: 'APPROVED',
    PUBLISH: 'PUBLISHED',
    REJECT: 'REJECTED',
    ARCHIVE: 'ARCHIVED',
  };

  pub.status = statusMap[decision];
  pub.reviewNote = note?.trim() || undefined;
  pub.reviewedBy = actor.name;
  pub.reviewedAt = new Date().toISOString();
  pub.updatedAt = pub.reviewedAt;
  if (decision === 'PUBLISH' && !pub.publishedAt) {
    pub.publishedAt = pub.updatedAt;
  }

  appendAudit(slice, {
    actorId: actor.id,
    actorName: actor.name,
    action: `PUBLICATION_${decision}`,
    entityType: 'PUBLICATION',
    entityId: pub.id,
    summary: `${decision} on publication "${pub.title}" (v${pub.currentVersion}).`,
    note: pub.reviewNote,
  });
  return pub;
}

export function readPublicationBinary(pub: NewspaperPublication, requestedVersion?: number): {
  buffer: Buffer;
  version: PublicationVersion;
} | null {
  const version = requestedVersion
    ? pub.versions.find((v) => v.version === requestedVersion)
    : pub.versions[0];
  if (!version) return null;
  const buffer = readPrivateDocumentFile(version.storagePath);
  if (!buffer) return null;
  return { buffer, version };
}

export function createSignedPublicationLink(pub: NewspaperPublication, userId: string, ttlSeconds = 600) {
  const signed = signDownloadToken(
    {
      docId: pub.id,
      version: pub.currentVersion,
      userId,
    },
    ttlSeconds,
  );
  return {
    token: signed.token,
    expiresAt: signed.expiresAt,
    url: `/api/newspaper/public/publications/signed/${encodeURIComponent(signed.token)}`,
  };
}

export function resolveSignedPublicationToken(slice: NewspaperStoreSlice, token: string): {
  publication: NewspaperPublication;
  versionNumber?: number;
} | null {
  const payload = verifyDownloadToken(token);
  if (!payload) return null;
  const pubs = ensurePublicationsSlice(slice);
  const pub = pubs.find((p) => p.id === payload.docId);
  if (!pub) return null;
  return { publication: pub, versionNumber: payload.version };
}
