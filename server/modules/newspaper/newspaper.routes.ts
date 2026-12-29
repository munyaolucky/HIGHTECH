import crypto from 'node:crypto';
import { Router, type Request, type Response } from 'express';
import { getDb, saveDb } from '../../data/store.ts';
import { requireAuth, requirePermission } from '../../middleware/auth.ts';
import { STAFF_PERMISSIONS } from '../staff/staff.permissions.ts';
import { generateArticlePdfBuffer, generateEditionPdfBuffer } from './newspaper.pdf.ts';
import publicationsAndDistributionRoutes from './publicationsAndDistribution.routes.ts';
import {
  appendAudit,
  applyArticleReviewDecision,
  convertSubmissionToDraftArticle,
  ensureNewspaperSlice,
  estimateReadTime,
  getPublishedArticlesSorted,
  hydratePublicArticle,
  isSafeImageUrl,
  isValidEmail,
  slugify,
} from './newspaper.service.ts';
import type {
  NewspaperArticle,
  NewspaperSectionType,
  NewspaperSubmission,
} from './newspaper.types.ts';

const router = Router();

function getActor(req: Request): { id: string; name: string } {
  const user = req.staffUser;
  return {
    id: user?.id ?? 'unknown',
    name: user?.fullName ?? user?.email ?? 'Editorial Staff',
  };
}

// =============================================================================
// PUBLIC NEWSPAPER ROUTES (NO LOGIN REQUIRED)
// =============================================================================

router.get('/public/frontpage', (_req: Request, res: Response) => {
  const slice = ensureNewspaperSlice(getDb());
  const published = getPublishedArticlesSorted(slice);
  const categories = [...slice.categories].sort((a, b) => a.order - b.order);

  const leadArticle = published.find((a) => a.featuredLead) ?? published[0] ?? null;
  const nonLead = published.filter((a) => a.id !== leadArticle?.id);
  const latestNews = nonLead.filter((a) => a.section === 'NEWS' || a.section === 'LEAD_STORY').slice(0, 6);
  const studentVoices = published.filter((a) => a.section === 'STUDENT_VOICES').slice(0, 3);
  const photoStories = published.filter((a) => a.section === 'PHOTO_STORY').slice(0, 3);
  const interviews = published.filter((a) => a.section === 'INTERVIEW').slice(0, 3);
  const alumniStories = published.filter((a) => a.section === 'ALUMNI').slice(0, 3);

  const editions = [...slice.editions]
    .filter((e) => e.status !== 'DRAFT')
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
  const latestEdition = editions.find((e) => e.status === 'PUBLISHED') ?? editions[0] ?? null;

  const categoryCounts = new Map<string, number>();
  for (const art of published) {
    categoryCounts.set(art.categorySlug, (categoryCounts.get(art.categorySlug) ?? 0) + 1);
  }

  res.json({
    success: true,
    data: {
      settings: slice.settings,
      edition: latestEdition,
      archives: editions.filter((e) => e.id !== latestEdition?.id),
      categories: categories.map((c) => ({ ...c, count: categoryCounts.get(c.slug) ?? 0 })),
      leadStory: leadArticle ? hydratePublicArticle(slice, leadArticle) : null,
      latestNews: latestNews.map((a) => hydratePublicArticle(slice, a)),
      studentVoices: studentVoices.map((a) => hydratePublicArticle(slice, a)),
      photoStories: photoStories.map((a) => hydratePublicArticle(slice, a)),
      interviews: interviews.map((a) => hydratePublicArticle(slice, a)),
      alumniStories: alumniStories.map((a) => hydratePublicArticle(slice, a)),
      totalPublished: published.length,
    },
  });
});

router.get('/public/articles', (req: Request, res: Response) => {
  const slice = ensureNewspaperSlice(getDb());
  const q = String(req.query.q ?? '').trim().toLowerCase();
  const category = String(req.query.category ?? '').trim().toLowerCase();
  const section = String(req.query.section ?? '').trim().toUpperCase();
  const editionId = String(req.query.editionId ?? '').trim();

  let list = getPublishedArticlesSorted(slice);
  if (category && category !== 'all') {
    list = list.filter((a) => a.categorySlug.toLowerCase() === category);
  }
  if (section) {
    list = list.filter((a) => a.section === section);
  }
  if (editionId) {
    list = list.filter((a) => a.editionId === editionId);
  }
  if (q) {
    list = list.filter((a) => {
      const hay = `${a.title} ${a.subtitle} ${a.excerpt} ${a.tags.join(' ')} ${a.bodyParagraphs.join(' ')}`.toLowerCase();
      return hay.includes(q);
    });
  }

  res.json({
    success: true,
    data: {
      total: list.length,
      articles: list.map((a) => hydratePublicArticle(slice, a)),
    },
  });
});

router.get('/public/articles/:category/:slug', (req: Request, res: Response) => {
  const db = getDb();
  const slice = ensureNewspaperSlice(db);
  const category = String(req.params.category ?? '').toLowerCase();
  const slug = String(req.params.slug ?? '').toLowerCase();

  const article = slice.articles.find(
    (a) => a.status === 'PUBLISHED' && a.slug.toLowerCase() === slug && a.categorySlug.toLowerCase() === category,
  ) ?? slice.articles.find((a) => a.status === 'PUBLISHED' && a.slug.toLowerCase() === slug);

  if (!article) {
    res.status(404).json({ success: false, error: 'Article not found.' });
    return;
  }

  article.viewsCount += 1;
  saveDb(db);

  const related = getPublishedArticlesSorted(slice)
    .filter((a) => a.id !== article.id)
    .sort((a, b) => {
      const aMatch = a.categorySlug === article.categorySlug ? 1 : 0;
      const bMatch = b.categorySlug === article.categorySlug ? 1 : 0;
      return bMatch - aMatch;
    })
    .slice(0, 4)
    .map((a) => hydratePublicArticle(slice, a));

  res.json({
    success: true,
    data: {
      settings: slice.settings,
      article: hydratePublicArticle(slice, article),
      relatedStories: related,
    },
  });
});

router.get('/public/editions', (_req: Request, res: Response) => {
  const slice = ensureNewspaperSlice(getDb());
  const editions = [...slice.editions]
    .filter((e) => e.status !== 'DRAFT')
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));

  res.json({ success: true, data: { editions } });
});

router.get('/public/editions/:editionId/pdf', (req: Request, res: Response) => {
  const db = getDb();
  const slice = ensureNewspaperSlice(db);
  const edition = slice.editions.find((e) => e.id === req.params.editionId && e.status !== 'DRAFT');
  if (!edition) {
    res.status(404).json({ success: false, error: 'Edition not found.' });
    return;
  }

  const published = getPublishedArticlesSorted(slice);
  const editionArticles = published.filter((a) => a.editionId === edition.id);
  const articlesForPdf = editionArticles.length > 0 ? editionArticles : published.slice(0, 6);

  edition.downloadCount += 1;
  saveDb(db);

  const pdfBuffer = generateEditionPdfBuffer({
    settings: slice.settings,
    edition,
    articles: articlesForPdf,
    authorsById: new Map(slice.authors.map((a) => [a.id, a])),
    categoriesBySlug: new Map(slice.categories.map((c) => [c.slug, c.name])),
  });

  const safeFilename = `HIGHTECH-TIMES-${slugify(edition.title || edition.id)}.pdf`;
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${safeFilename}"`);
  res.setHeader('Content-Length', String(pdfBuffer.length));
  res.send(pdfBuffer);
});

router.get('/public/articles/:category/:slug/pdf', (req: Request, res: Response) => {
  const slice = ensureNewspaperSlice(getDb());
  const slug = String(req.params.slug ?? '').toLowerCase();
  const article = slice.articles.find((a) => a.status === 'PUBLISHED' && a.slug.toLowerCase() === slug);
  if (!article) {
    res.status(404).json({ success: false, error: 'Article not found.' });
    return;
  }

  const author = slice.authors.find((a) => a.id === article.authorId);
  const categoryName = slice.categories.find((c) => c.slug === article.categorySlug)?.name ?? article.categorySlug;

  const pdfBuffer = generateArticlePdfBuffer({
    settings: slice.settings,
    article,
    author,
    categoryName,
  });

  const safeFilename = `HIGHTECH-TIMES-${slugify(article.slug)}.pdf`;
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${safeFilename}"`);
  res.setHeader('Content-Length', String(pdfBuffer.length));
  res.send(pdfBuffer);
});

router.post('/public/subscribe', (req: Request, res: Response) => {
  const db = getDb();
  const slice = ensureNewspaperSlice(db);
  if (!slice.settings.newsletterEnabled) {
    res.status(403).json({ success: false, error: 'Newsletter subscriptions are currently paused.' });
    return;
  }

  const email = String(req.body?.email ?? '').trim().toLowerCase();
  const name = String(req.body?.name ?? '').trim().slice(0, 80);

  if (!email || !isValidEmail(email) || email.length > 160) {
    res.status(400).json({ success: false, error: 'Please provide a valid email address.' });
    return;
  }

  const existing = slice.subscribers.find((s) => s.email.toLowerCase() === email);
  if (existing) {
    res.json({
      success: true,
      alreadySubscribed: true,
      message: 'This email is already subscribed to HIGHTECH TIMES.',
    });
    return;
  }

  slice.subscribers.push({
    id: `subscr-${crypto.randomUUID().slice(0, 8)}`,
    email,
    name: name || undefined,
    subscribedAt: new Date().toISOString(),
    active: true,
  });
  saveDb(db);

  res.status(201).json({
    success: true,
    alreadySubscribed: false,
    message: 'Thank you for subscribing to HIGHTECH TIMES.',
  });
});

router.post('/public/submissions', (req: Request, res: Response) => {
  const db = getDb();
  const slice = ensureNewspaperSlice(db);
  if (!slice.settings.submissionsEnabled) {
    res.status(403).json({ success: false, error: 'Public story submissions are currently closed.' });
    return;
  }

  const title = String(req.body?.title ?? '').trim().slice(0, 160);
  const categorySlug = String(req.body?.categorySlug ?? 'campus-news').trim().toLowerCase();
  const contributorName = String(req.body?.contributorName ?? '').trim().slice(0, 100);
  const contributorEmail = String(req.body?.contributorEmail ?? '').trim().toLowerCase().slice(0, 160);
  const rawRole = String(req.body?.contributorRole ?? 'STUDENT').trim().toUpperCase();
  const departmentOrRegNo = String(req.body?.departmentOrRegNo ?? '').trim().slice(0, 100);
  const summary = String(req.body?.summary ?? '').trim().slice(0, 320);
  const bodyText = String(req.body?.bodyText ?? '').trim().slice(0, 12000);

  if (title.length < 8) {
    res.status(400).json({ success: false, error: 'Headline must be at least 8 characters.' });
    return;
  }
  if (!contributorName || contributorName.length < 2) {
    res.status(400).json({ success: false, error: 'Please include your full name.' });
    return;
  }
  if (!isValidEmail(contributorEmail)) {
    res.status(400).json({ success: false, error: 'Please provide a valid email address.' });
    return;
  }
  if (summary.length < 15) {
    res.status(400).json({ success: false, error: 'Please include a short summary (at least 15 characters).' });
    return;
  }
  if (bodyText.length < 40) {
    res.status(400).json({ success: false, error: 'Story draft must be at least 40 characters.' });
    return;
  }

  const allowedRoles: NewspaperSubmission['contributorRole'][] = ['STUDENT', 'LECTURER', 'STAFF', 'ALUMNI', 'GUEST'];
  const contributorRole = allowedRoles.includes(rawRole as NewspaperSubmission['contributorRole'])
    ? (rawRole as NewspaperSubmission['contributorRole'])
    : 'STUDENT';

  const submission: NewspaperSubmission = {
    id: `sub-${crypto.randomUUID().slice(0, 8)}`,
    title,
    categorySlug: slice.categories.some((c) => c.slug === categorySlug) ? categorySlug : 'campus-news',
    contributorName,
    contributorEmail,
    contributorRole,
    departmentOrRegNo,
    summary,
    bodyText,
    status: 'SUBMITTED',
    submittedAt: new Date().toISOString(),
  };

  slice.submissions.unshift(submission);
  saveDb(db);

  res.status(201).json({
    success: true,
    data: { id: submission.id, status: submission.status },
    message: 'Story submitted for editorial review. Our desk will follow up via email.',
  });
});

// =============================================================================
// EDITORIAL MANAGEMENT DASHBOARD ROUTES (AUTH + RBAC REQUIRED)
// =============================================================================

router.use('/admin', requireAuth);

router.get('/admin/overview', requirePermission(STAFF_PERMISSIONS.NEWSPAPER_VIEW), (_req: Request, res: Response) => {
  const slice = ensureNewspaperSlice(getDb());
  const totalViews = slice.articles.reduce((sum, a) => sum + a.viewsCount, 0);
  const totalDownloads = slice.editions.reduce((sum, e) => sum + e.downloadCount, 0);
  const pendingReviewCount = slice.articles.filter(
    (a) => a.status === 'PENDING_REVIEW' || a.status === 'CHANGES_REQUESTED',
  ).length;
  const openSubmissionsCount = slice.submissions.filter(
    (s) => s.status === 'SUBMITTED' || s.status === 'UNDER_REVIEW',
  ).length;

  res.json({
    success: true,
    data: {
      stats: {
        totalArticles: slice.articles.length,
        publishedArticles: slice.articles.filter((a) => a.status === 'PUBLISHED').length,
        draftArticles: slice.articles.filter((a) => a.status === 'DRAFT').length,
        pendingReviewCount,
        openSubmissionsCount,
        totalViews,
        totalEditions: slice.editions.length,
        totalDownloads,
        subscribersCount: slice.subscribers.filter((s) => s.active).length,
      },
      settings: slice.settings,
      categories: [...slice.categories].sort((a, b) => a.order - b.order),
      authors: slice.authors,
      editions: [...slice.editions].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)),
      articles: [...slice.articles].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
      submissions: [...slice.submissions].sort((a, b) => b.submittedAt.localeCompare(a.submittedAt)),
      media: slice.media,
      auditLogs: slice.auditLogs.slice(0, 60),
    },
  });
});

router.post('/admin/articles', requirePermission(STAFF_PERMISSIONS.NEWSPAPER_ARTICLE_CREATE), (req: Request, res: Response) => {
  const db = getDb();
  const slice = ensureNewspaperSlice(db);
  const actor = getActor(req);

  const title = String(req.body?.title ?? '').trim().slice(0, 180);
  if (title.length < 5) {
    res.status(400).json({ success: false, error: 'Article headline must be at least 5 characters.' });
    return;
  }

  const baseSlug = slugify(req.body?.slug || title) || `article-${Date.now()}`;
  const slug = slice.articles.some((a) => a.slug === baseSlug)
    ? `${baseSlug}-${crypto.randomBytes(2).toString('hex')}`
    : baseSlug;

  const rawBody = Array.isArray(req.body?.bodyParagraphs)
    ? req.body.bodyParagraphs.map((p: unknown) => String(p ?? '').trim()).filter(Boolean)
    : String(req.body?.bodyText ?? '')
        .split(/\n{2,}|\r\n\r\n/)
        .map((p) => p.trim())
        .filter(Boolean);

  if (rawBody.length === 0) {
    res.status(400).json({ success: false, error: 'Please include article body content.' });
    return;
  }

  const allowedSections: NewspaperSectionType[] = ['NEWS', 'LEAD_STORY', 'STUDENT_VOICES', 'PHOTO_STORY', 'INTERVIEW', 'ALUMNI'];
  const requestedSection = String(req.body?.section ?? 'NEWS').toUpperCase();
  const section = allowedSections.includes(requestedSection as NewspaperSectionType)
    ? (requestedSection as NewspaperSectionType)
    : 'NEWS';

  const imgUrl = String(req.body?.featuredImageUrl ?? '').trim();
  const safeUrl = isSafeImageUrl(imgUrl)
    ? imgUrl
    : '/src/assets/images/hightech_times_lead_1798533993150.jpg';

  const now = new Date().toISOString();
  const featuredLead = Boolean(req.body?.featuredLead);
  if (featuredLead) {
    for (const item of slice.articles) item.featuredLead = false;
  }

  const article: NewspaperArticle = {
    id: `art-${crypto.randomUUID().slice(0, 8)}`,
    slug,
    title,
    subtitle: String(req.body?.subtitle ?? '').trim().slice(0, 320),
    excerpt: String(req.body?.excerpt ?? req.body?.subtitle ?? rawBody[0]?.slice(0, 220) ?? '').trim().slice(0, 320),
    bodyParagraphs: rawBody,
    pullQuote: String(req.body?.pullQuote ?? '').trim().slice(0, 280) || undefined,
    pullQuoteAttribution: String(req.body?.pullQuoteAttribution ?? '').trim().slice(0, 120) || undefined,
    categorySlug: slice.categories.some((c) => c.slug === req.body?.categorySlug)
      ? String(req.body.categorySlug)
      : slice.categories[0]?.slug ?? 'campus-news',
    section,
    authorId: slice.authors.some((a) => a.id === req.body?.authorId)
      ? String(req.body.authorId)
      : slice.authors[0]?.id ?? 'auth-amina',
    editionId: slice.editions.some((e) => e.id === req.body?.editionId)
      ? String(req.body.editionId)
      : slice.editions[0]?.id,
    featuredImageUrl: safeUrl,
    featuredImageAlt: String(req.body?.featuredImageAlt ?? title).trim().slice(0, 220),
    featuredImageCaption: String(req.body?.featuredImageCaption ?? '').trim().slice(0, 260),
    status: 'DRAFT',
    featuredLead,
    readTimeMinutes: estimateReadTime(rawBody),
    viewsCount: 0,
    publishedAt: null,
    createdAt: now,
    updatedAt: now,
    tags: Array.isArray(req.body?.tags)
      ? req.body.tags.map((t: unknown) => String(t ?? '').trim()).filter(Boolean).slice(0, 8)
      : String(req.body?.tags ?? '')
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean)
          .slice(0, 8),
  };

  slice.articles.unshift(article);
  appendAudit(slice, {
    actorId: actor.id,
    actorName: actor.name,
    action: 'ARTICLE_CREATED',
    entityType: 'ARTICLE',
    entityId: article.id,
    summary: `Created draft article "${article.title}".`,
  });
  saveDb(db);

  res.status(201).json({ success: true, data: { article } });
});

router.patch('/admin/articles/:id', requirePermission(STAFF_PERMISSIONS.NEWSPAPER_ARTICLE_EDIT), (req: Request, res: Response) => {
  const db = getDb();
  const slice = ensureNewspaperSlice(db);
  const actor = getActor(req);
  const article = slice.articles.find((a) => a.id === req.params.id);
  if (!article) {
    res.status(404).json({ success: false, error: 'Article not found.' });
    return;
  }

  if (typeof req.body?.title === 'string' && req.body.title.trim().length >= 5) {
    article.title = req.body.title.trim().slice(0, 180);
  }
  if (typeof req.body?.subtitle === 'string') {
    article.subtitle = req.body.subtitle.trim().slice(0, 320);
  }
  if (typeof req.body?.excerpt === 'string') {
    article.excerpt = req.body.excerpt.trim().slice(0, 320);
  }
  if (typeof req.body?.bodyText === 'string' && req.body.bodyText.trim()) {
    article.bodyParagraphs = req.body.bodyText.split(/\n{2,}|\r\n\r\n/).map((p: string) => p.trim()).filter(Boolean);
    article.readTimeMinutes = estimateReadTime(article.bodyParagraphs);
  } else if (Array.isArray(req.body?.bodyParagraphs)) {
    const cleaned = req.body.bodyParagraphs.map((p: unknown) => String(p ?? '').trim()).filter(Boolean);
    if (cleaned.length > 0) {
      article.bodyParagraphs = cleaned;
      article.readTimeMinutes = estimateReadTime(cleaned);
    }
  }
  if (typeof req.body?.categorySlug === 'string' && slice.categories.some((c) => c.slug === req.body.categorySlug)) {
    article.categorySlug = req.body.categorySlug;
  }
  if (typeof req.body?.authorId === 'string' && slice.authors.some((a) => a.id === req.body.authorId)) {
    article.authorId = req.body.authorId;
  }
  if (typeof req.body?.editionId === 'string' && slice.editions.some((e) => e.id === req.body.editionId)) {
    article.editionId = req.body.editionId;
  }
  if (typeof req.body?.section === 'string') {
    const allowed: NewspaperSectionType[] = ['NEWS', 'LEAD_STORY', 'STUDENT_VOICES', 'PHOTO_STORY', 'INTERVIEW', 'ALUMNI'];
    if (allowed.includes(req.body.section.toUpperCase() as NewspaperSectionType)) {
      article.section = req.body.section.toUpperCase() as NewspaperSectionType;
    }
  }
  if (typeof req.body?.featuredImageUrl === 'string' && isSafeImageUrl(req.body.featuredImageUrl)) {
    article.featuredImageUrl = req.body.featuredImageUrl.trim();
  }
  if (typeof req.body?.featuredImageAlt === 'string') {
    article.featuredImageAlt = req.body.featuredImageAlt.trim().slice(0, 220);
  }
  if (typeof req.body?.featuredImageCaption === 'string') {
    article.featuredImageCaption = req.body.featuredImageCaption.trim().slice(0, 260);
  }
  if (typeof req.body?.pullQuote === 'string') {
    article.pullQuote = req.body.pullQuote.trim().slice(0, 280) || undefined;
  }
  if (typeof req.body?.pullQuoteAttribution === 'string') {
    article.pullQuoteAttribution = req.body.pullQuoteAttribution.trim().slice(0, 120) || undefined;
  }
  if (typeof req.body?.featuredLead === 'boolean') {
    if (req.body.featuredLead) {
      for (const item of slice.articles) item.featuredLead = false;
    }
    article.featuredLead = req.body.featuredLead;
  }
  if (req.body?.status === 'PENDING_REVIEW') {
    article.status = 'PENDING_REVIEW';
  }
  article.updatedAt = new Date().toISOString();

  appendAudit(slice, {
    actorId: actor.id,
    actorName: actor.name,
    action: 'ARTICLE_UPDATED',
    entityType: 'ARTICLE',
    entityId: article.id,
    summary: `Updated article "${article.title}".`,
  });
  saveDb(db);

  res.json({ success: true, data: { article } });
});

router.delete('/admin/articles/:id', requirePermission(STAFF_PERMISSIONS.NEWSPAPER_ARTICLE_EDIT), (req: Request, res: Response) => {
  const db = getDb();
  const slice = ensureNewspaperSlice(db);
  const actor = getActor(req);
  const idx = slice.articles.findIndex((a) => a.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ success: false, error: 'Article not found.' });
    return;
  }

  const [removed] = slice.articles.splice(idx, 1);
  appendAudit(slice, {
    actorId: actor.id,
    actorName: actor.name,
    action: 'ARTICLE_DELETED',
    entityType: 'ARTICLE',
    entityId: removed.id,
    summary: `Deleted article "${removed.title}".`,
  });
  saveDb(db);

  res.json({ success: true, data: { deletedId: removed.id } });
});

router.post('/admin/articles/:id/review', requirePermission(STAFF_PERMISSIONS.NEWSPAPER_ARTICLE_REVIEW), (req: Request, res: Response) => {
  const db = getDb();
  const slice = ensureNewspaperSlice(db);
  const actor = getActor(req);
  const decision = String(req.body?.decision ?? '').toUpperCase();
  const allowed = ['APPROVE', 'PUBLISH', 'REQUEST_CHANGES', 'REJECT', 'ARCHIVE'] as const;
  if (!allowed.includes(decision as (typeof allowed)[number])) {
    res.status(400).json({ success: false, error: 'Invalid review decision.' });
    return;
  }

  if (decision === 'PUBLISH' && !(req.staffUser?.permissions?.includes(STAFF_PERMISSIONS.NEWSPAPER_ARTICLE_PUBLISH) || req.staffUser?.role === 'ADMIN')) {
    res.status(403).json({ success: false, error: 'Publish permission is required to publish articles.' });
    return;
  }

  const note = String(req.body?.note ?? '').trim().slice(0, 400);
  const updated = applyArticleReviewDecision(
    slice,
    String(req.params.id),
    decision as (typeof allowed)[number],
    actor,
    note,
  );
  if (!updated) {
    res.status(404).json({ success: false, error: 'Article not found.' });
    return;
  }

  saveDb(db);
  res.json({ success: true, data: { article: updated } });
});

router.patch('/admin/submissions/:id', requirePermission(STAFF_PERMISSIONS.NEWSPAPER_ARTICLE_REVIEW), (req: Request, res: Response) => {
  const db = getDb();
  const slice = ensureNewspaperSlice(db);
  const actor = getActor(req);
  const submission = slice.submissions.find((s) => s.id === req.params.id);
  if (!submission) {
    res.status(404).json({ success: false, error: 'Submission not found.' });
    return;
  }

  const action = String(req.body?.action ?? '').toUpperCase();
  const note = String(req.body?.note ?? '').trim().slice(0, 400);

  if (action === 'CONVERT_TO_DRAFT') {
    const article = convertSubmissionToDraftArticle(slice, submission, actor);
    saveDb(db);
    res.json({ success: true, data: { submission, article } });
    return;
  }

  const allowedStatus: NewspaperSubmission['status'][] = ['UNDER_REVIEW', 'CHANGES_REQUESTED', 'APPROVED', 'REJECTED'];
  if (!allowedStatus.includes(action as NewspaperSubmission['status'])) {
    res.status(400).json({ success: false, error: 'Invalid submission action.' });
    return;
  }

  submission.status = action as NewspaperSubmission['status'];
  submission.reviewNote = note || undefined;
  submission.reviewedAt = new Date().toISOString();
  submission.reviewedBy = actor.name;

  appendAudit(slice, {
    actorId: actor.id,
    actorName: actor.name,
    action: `SUBMISSION_${action}`,
    entityType: 'SUBMISSION',
    entityId: submission.id,
    summary: `${action} on submission "${submission.title}".`,
    note: submission.reviewNote,
  });
  saveDb(db);

  res.json({ success: true, data: { submission } });
});

router.post('/admin/categories', requirePermission(STAFF_PERMISSIONS.NEWSPAPER_SETTINGS_MANAGE), (req: Request, res: Response) => {
  const db = getDb();
  const slice = ensureNewspaperSlice(db);
  const actor = getActor(req);
  const name = String(req.body?.name ?? '').trim().slice(0, 60);
  const slug = slugify(req.body?.slug || name);
  if (!name || !slug) {
    res.status(400).json({ success: false, error: 'Category name is required.' });
    return;
  }
  if (slice.categories.some((c) => c.slug === slug)) {
    res.status(409).json({ success: false, error: 'Category already exists.' });
    return;
  }

  const category = {
    id: `cat-${crypto.randomUUID().slice(0, 8)}`,
    slug,
    name,
    description: String(req.body?.description ?? '').trim().slice(0, 220),
    order: slice.categories.length + 1,
  };
  slice.categories.push(category);
  appendAudit(slice, {
    actorId: actor.id,
    actorName: actor.name,
    action: 'CATEGORY_CREATED',
    entityType: 'CATEGORY',
    entityId: category.id,
    summary: `Added newspaper category "${category.name}".`,
  });
  saveDb(db);

  res.status(201).json({ success: true, data: { category } });
});

router.post('/admin/editions', requirePermission(STAFF_PERMISSIONS.NEWSPAPER_EDITION_MANAGE), (req: Request, res: Response) => {
  const db = getDb();
  const slice = ensureNewspaperSlice(db);
  const actor = getActor(req);
  const title = String(req.body?.title ?? '').trim().slice(0, 120);
  const issueNumber = String(req.body?.issueNumber ?? '').trim().slice(0, 40);
  if (!title || !issueNumber) {
    res.status(400).json({ success: false, error: 'Edition title and issue number are required.' });
    return;
  }

  const rawCover = String(req.body?.coverImageUrl ?? '').trim();
  const edition = {
    id: `ed-${crypto.randomUUID().slice(0, 8)}`,
    issueNumber,
    title,
    monthLabel: String(req.body?.monthLabel ?? title).trim().slice(0, 60),
    year: Number(req.body?.year) || new Date().getFullYear(),
    volume: String(req.body?.volume ?? slice.settings.currentVolume).trim().slice(0, 30),
    summary: String(req.body?.summary ?? '').trim().slice(0, 500),
    coverImageUrl: isSafeImageUrl(rawCover)
      ? rawCover
      : '/src/assets/images/hightech_times_edition_cover_1798533994770.jpg',
    coverImageAlt: `${title} cover photograph`,
    highlights: Array.isArray(req.body?.highlights)
      ? req.body.highlights.map((h: unknown) => String(h ?? '').trim()).filter(Boolean).slice(0, 6)
      : String(req.body?.highlightsText ?? '')
          .split('\n')
          .map((h) => h.trim())
          .filter(Boolean)
          .slice(0, 6),
    publishedAt: new Date().toISOString(),
    status: req.body?.status === 'PUBLISHED' ? ('PUBLISHED' as const) : ('DRAFT' as const),
    downloadCount: 0,
  };

  slice.editions.unshift(edition);
  appendAudit(slice, {
    actorId: actor.id,
    actorName: actor.name,
    action: 'EDITION_CREATED',
    entityType: 'EDITION',
    entityId: edition.id,
    summary: `Created edition "${edition.title}" (${edition.issueNumber}).`,
  });
  saveDb(db);

  res.status(201).json({ success: true, data: { edition } });
});

router.patch('/admin/editions/:id', requirePermission(STAFF_PERMISSIONS.NEWSPAPER_EDITION_MANAGE), (req: Request, res: Response) => {
  const db = getDb();
  const slice = ensureNewspaperSlice(db);
  const actor = getActor(req);
  const edition = slice.editions.find((e) => e.id === req.params.id);
  if (!edition) {
    res.status(404).json({ success: false, error: 'Edition not found.' });
    return;
  }

  if (req.body?.status === 'PUBLISHED' || req.body?.status === 'ARCHIVED' || req.body?.status === 'DRAFT') {
    edition.status = req.body.status;
    if (req.body.status === 'PUBLISHED') {
      edition.publishedAt = new Date().toISOString();
    }
  }
  appendAudit(slice, {
    actorId: actor.id,
    actorName: actor.name,
    action: 'EDITION_UPDATED',
    entityType: 'EDITION',
    entityId: edition.id,
    summary: `Updated edition "${edition.title}" status to ${edition.status}.`,
  });
  saveDb(db);

  res.json({ success: true, data: { edition } });
});

router.post('/admin/media', requirePermission(STAFF_PERMISSIONS.NEWSPAPER_MEDIA_MANAGE), (req: Request, res: Response) => {
  const db = getDb();
  const slice = ensureNewspaperSlice(db);
  const actor = getActor(req);
  const url = String(req.body?.url ?? '').trim();
  const title = String(req.body?.title ?? '').trim().slice(0, 120);
  if (!title || !isSafeImageUrl(url)) {
    res.status(400).json({ success: false, error: 'Provide a valid title and safe image URL.' });
    return;
  }

  const item = {
    id: `med-${crypto.randomUUID().slice(0, 8)}`,
    title,
    url,
    altText: String(req.body?.altText ?? title).trim().slice(0, 220),
    caption: String(req.body?.caption ?? '').trim().slice(0, 260),
    credit: String(req.body?.credit ?? 'HIGHTECH TIMES Photography Desk').trim().slice(0, 120),
    categorySlug: String(req.body?.categorySlug ?? 'campus-news').trim(),
    aspectRatio: (req.body?.aspectRatio === '16:9' || req.body?.aspectRatio === '3:4' ? req.body.aspectRatio : '4:3') as '16:9' | '4:3' | '3:4',
    uploadedAt: new Date().toISOString(),
  };

  slice.media.unshift(item);
  appendAudit(slice, {
    actorId: actor.id,
    actorName: actor.name,
    action: 'MEDIA_ADDED',
    entityType: 'MEDIA',
    entityId: item.id,
    summary: `Added photo "${item.title}" to media library.`,
  });
  saveDb(db);

  res.status(201).json({ success: true, data: { item } });
});

router.post('/admin/authors', requirePermission(STAFF_PERMISSIONS.NEWSPAPER_SETTINGS_MANAGE), (req: Request, res: Response) => {
  const db = getDb();
  const slice = ensureNewspaperSlice(db);
  const name = String(req.body?.name ?? '').trim().slice(0, 100);
  const role = String(req.body?.role ?? 'Staff Writer').trim().slice(0, 80);
  const email = String(req.body?.email ?? '').trim().toLowerCase();
  if (!name || !isValidEmail(email)) {
    res.status(400).json({ success: false, error: 'Author name and valid email are required.' });
    return;
  }

  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('') || 'HT';

  const author = {
    id: `auth-${crypto.randomUUID().slice(0, 8)}`,
    name,
    role,
    department: String(req.body?.department ?? 'Editorial Office').trim().slice(0, 100),
    bio: String(req.body?.bio ?? '').trim().slice(0, 320),
    email,
    initials,
  };
  slice.authors.push(author);
  saveDb(db);

  res.status(201).json({ success: true, data: { author } });
});

router.get('/admin/analytics', requirePermission(STAFF_PERMISSIONS.NEWSPAPER_VIEW), (_req: Request, res: Response) => {
  const slice = ensureNewspaperSlice(getDb());
  const topArticles = [...slice.articles]
    .sort((a, b) => b.viewsCount - a.viewsCount)
    .slice(0, 10)
    .map((a) => ({
      id: a.id,
      title: a.title,
      categorySlug: a.categorySlug,
      status: a.status,
      viewsCount: a.viewsCount,
      readTimeMinutes: a.readTimeMinutes,
    }));

  const byCategory = slice.categories.map((cat) => {
    const matching = slice.articles.filter((a) => a.categorySlug === cat.slug);
    return {
      slug: cat.slug,
      name: cat.name,
      articles: matching.length,
      views: matching.reduce((sum, a) => sum + a.viewsCount, 0),
    };
  });

  res.json({
    success: true,
    data: {
      totalViews: slice.articles.reduce((sum, a) => sum + a.viewsCount, 0),
      totalDownloads: slice.editions.reduce((sum, e) => sum + e.downloadCount, 0),
      subscribersCount: slice.subscribers.filter((s) => s.active).length,
      topArticles,
      byCategory,
    },
  });
});

router.put('/admin/settings', requirePermission(STAFF_PERMISSIONS.NEWSPAPER_SETTINGS_MANAGE), (req: Request, res: Response) => {
  const db = getDb();
  const slice = ensureNewspaperSlice(db);
  const actor = getActor(req);

  if (typeof req.body?.publicationName === 'string' && req.body.publicationName.trim()) {
    slice.settings.publicationName = req.body.publicationName.trim().slice(0, 80);
  }
  if (typeof req.body?.tagline === 'string') {
    slice.settings.tagline = req.body.tagline.trim().slice(0, 180);
  }
  if (typeof req.body?.currentVolume === 'string') {
    slice.settings.currentVolume = req.body.currentVolume.trim().slice(0, 30);
  }
  if (typeof req.body?.editorialEmail === 'string' && isValidEmail(req.body.editorialEmail)) {
    slice.settings.editorialEmail = req.body.editorialEmail.trim().toLowerCase();
  }
  if (typeof req.body?.newsletterEnabled === 'boolean') {
    slice.settings.newsletterEnabled = req.body.newsletterEnabled;
  }
  if (typeof req.body?.submissionsEnabled === 'boolean') {
    slice.settings.submissionsEnabled = req.body.submissionsEnabled;
  }
  if (typeof req.body?.printerNotice === 'string') {
    slice.settings.printerNotice = req.body.printerNotice.trim().slice(0, 240);
  }

  appendAudit(slice, {
    actorId: actor.id,
    actorName: actor.name,
    action: 'SETTINGS_UPDATED',
    entityType: 'SETTINGS',
    entityId: 'global',
    summary: 'Updated HIGHTECH TIMES publication settings.',
  });
  saveDb(db);

  res.json({ success: true, data: { settings: slice.settings } });
});

router.get('/admin/audit', requirePermission(STAFF_PERMISSIONS.NEWSPAPER_AUDIT_VIEW), (_req: Request, res: Response) => {
  const slice = ensureNewspaperSlice(getDb());
  res.json({ success: true, data: { auditLogs: slice.auditLogs } });
});

router.use(publicationsAndDistributionRoutes);

export default router;
