import crypto from 'node:crypto';
import type { PortalDatabase } from '../../data/store.ts';
import { createInitialNewspaperSeed } from './newspaper.seed.ts';
import type {
  NewspaperArticle,
  NewspaperArticleStatus,
  NewspaperAuditEntry,
  NewspaperStoreSlice,
  NewspaperSubmission,
} from './newspaper.types.ts';

export function ensureNewspaperSlice(db: PortalDatabase): NewspaperStoreSlice {
  if (!db.newspaper) {
    db.newspaper = createInitialNewspaperSeed();
  }
  return db.newspaper;
}

export function slugify(input: string): string {
  return String(input ?? '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 90);
}

export function estimateReadTime(paragraphs: string[]): number {
  const words = paragraphs
    .join(' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
  return Math.max(1, Math.round(words / 180));
}

export function appendAudit(
  slice: NewspaperStoreSlice,
  params: {
    actorId: string;
    actorName: string;
    action: string;
    entityType: NewspaperAuditEntry['entityType'];
    entityId: string;
    summary: string;
    note?: string;
  },
): NewspaperAuditEntry {
  const entry: NewspaperAuditEntry = {
    id: `aud-${crypto.randomUUID().slice(0, 8)}`,
    actorId: params.actorId,
    actorName: params.actorName,
    action: params.action,
    entityType: params.entityType,
    entityId: params.entityId,
    summary: params.summary,
    note: params.note,
    timestamp: new Date().toISOString(),
  };
  slice.auditLogs.unshift(entry);
  if (slice.auditLogs.length > 250) {
    slice.auditLogs.length = 250;
  }
  return entry;
}

export function hydratePublicArticle(slice: NewspaperStoreSlice, article: NewspaperArticle) {
  const author = slice.authors.find((a) => a.id === article.authorId) ?? {
    id: article.authorId,
    name: 'HIGHTECH TIMES Desk',
    role: 'Editorial Staff',
    department: 'Communications Office',
    bio: 'Official campus newspaper editorial team.',
    email: slice.settings.editorialEmail,
    initials: 'HT',
  };
  const category = slice.categories.find((c) => c.slug === article.categorySlug) ?? {
    id: article.categorySlug,
    slug: article.categorySlug,
    name: article.categorySlug.replace(/-/g, ' '),
    description: '',
    order: 99,
  };
  const edition = article.editionId
    ? slice.editions.find((e) => e.id === article.editionId) ?? null
    : null;
  return {
    ...article,
    author,
    category,
    edition: edition
      ? { id: edition.id, issueNumber: edition.issueNumber, title: edition.title, monthLabel: edition.monthLabel }
      : null,
  };
}

export function getPublishedArticlesSorted(slice: NewspaperStoreSlice): NewspaperArticle[] {
  return slice.articles
    .filter((a) => a.status === 'PUBLISHED')
    .sort((a, b) => (b.publishedAt ?? b.createdAt).localeCompare(a.publishedAt ?? a.createdAt));
}

export function applyArticleReviewDecision(
  slice: NewspaperStoreSlice,
  articleId: string,
  decision: 'APPROVE' | 'PUBLISH' | 'REQUEST_CHANGES' | 'REJECT' | 'ARCHIVE',
  actor: { id: string; name: string },
  note?: string,
): NewspaperArticle | null {
  const article = slice.articles.find((a) => a.id === articleId);
  if (!article) return null;

  const statusMap: Record<typeof decision, NewspaperArticleStatus> = {
    APPROVE: 'APPROVED',
    PUBLISH: 'PUBLISHED',
    REQUEST_CHANGES: 'CHANGES_REQUESTED',
    REJECT: 'REJECTED',
    ARCHIVE: 'ARCHIVED',
  };

  article.status = statusMap[decision];
  article.reviewNote = note?.trim() || undefined;
  article.updatedAt = new Date().toISOString();
  if (decision === 'PUBLISH' && !article.publishedAt) {
    article.publishedAt = article.updatedAt;
  }

  appendAudit(slice, {
    actorId: actor.id,
    actorName: actor.name,
    action: `ARTICLE_${decision}`,
    entityType: 'ARTICLE',
    entityId: article.id,
    summary: `${decision} on article "${article.title}"`,
    note: article.reviewNote,
  });

  return article;
}

export function convertSubmissionToDraftArticle(
  slice: NewspaperStoreSlice,
  submission: NewspaperSubmission,
  actor: { id: string; name: string },
): NewspaperArticle {
  const baseSlug = slugify(submission.title) || `story-${Date.now()}`;
  const uniqueSlug = slice.articles.some((a) => a.slug === baseSlug)
    ? `${baseSlug}-${crypto.randomBytes(2).toString('hex')}`
    : baseSlug;

  // Match contributor to an author or create a guest author record safely
  let author = slice.authors.find(
    (a) => a.email.toLowerCase() === submission.contributorEmail.toLowerCase(),
  );
  if (!author) {
    const initials = submission.contributorName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('') || 'HC';
    author = {
      id: `auth-${crypto.randomUUID().slice(0, 8)}`,
      name: submission.contributorName,
      role: submission.contributorRole === 'LECTURER' ? 'Faculty Contributor' : 'Student Contributor',
      department: submission.departmentOrRegNo || 'Campus Community',
      bio: 'Community contributor to HIGHTECH TIMES.',
      email: submission.contributorEmail,
      initials,
    };
    slice.authors.push(author);
  }

  const bodyParagraphs = submission.bodyText
    .split(/\n{2,}|\r\n\r\n/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (bodyParagraphs.length === 0) {
    bodyParagraphs.push(submission.bodyText.trim());
  }

  const now = new Date().toISOString();
  const latestPublishedEdition = slice.editions.find((e) => e.status === 'PUBLISHED');
  const article: NewspaperArticle = {
    id: `art-${crypto.randomUUID().slice(0, 8)}`,
    slug: uniqueSlug,
    title: submission.title,
    subtitle: submission.summary,
    excerpt: submission.summary,
    bodyParagraphs,
    categorySlug: slice.categories.some((c) => c.slug === submission.categorySlug)
      ? submission.categorySlug
      : slice.categories[0]?.slug ?? 'campus-news',
    section: submission.contributorRole === 'STUDENT' ? 'STUDENT_VOICES' : 'NEWS',
    authorId: author.id,
    editionId: latestPublishedEdition?.id,
    featuredImageUrl: '/src/assets/images/hightech_times_campus_life_1798533993073.jpg',
    featuredImageAlt: submission.title,
    featuredImageCaption: 'Submitted to HIGHTECH TIMES editorial desk.',
    status: 'DRAFT',
    featuredLead: false,
    readTimeMinutes: estimateReadTime(bodyParagraphs),
    viewsCount: 0,
    publishedAt: null,
    createdAt: now,
    updatedAt: now,
    tags: [submission.contributorRole === 'STUDENT' ? 'Student Voices' : 'Contributor'],
  };

  slice.articles.unshift(article);
  submission.status = 'APPROVED';
  submission.linkedArticleId = article.id;
  submission.reviewedAt = now;
  submission.reviewedBy = actor.name;

  appendAudit(slice, {
    actorId: actor.id,
    actorName: actor.name,
    action: 'SUBMISSION_CONVERTED_TO_DRAFT',
    entityType: 'SUBMISSION',
    entityId: submission.id,
    summary: `Approved submission "${submission.title}" and created draft article ${article.id}.`,
  });

  return article;
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}

export function isSafeImageUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/src/assets/') || trimmed.startsWith('/assets/')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}
