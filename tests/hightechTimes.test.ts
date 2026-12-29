import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createInitialNewspaperSeed } from '../server/modules/newspaper/newspaper.seed.ts';
import {
  applyArticleReviewDecision,
  convertSubmissionToDraftArticle,
  getPublishedArticlesSorted,
  isSafeImageUrl,
  isValidEmail,
} from '../server/modules/newspaper/newspaper.service.ts';
import {
  generateArticlePdfBuffer,
  generateEditionPdfBuffer,
} from '../server/modules/newspaper/newspaper.pdf.ts';
import { NewspaperHomePage } from '../src/modules/newspaper/NewspaperHomePage.tsx';
import { NewspaperArticlePage } from '../src/modules/newspaper/NewspaperArticlePage.tsx';
import NewspaperAdminPortal from '../src/modules/newspaper/admin/NewspaperAdminPortal.tsx';
import PublicationsLibraryPanel from '../src/modules/newspaper/admin/PublicationsLibraryPanel.tsx';
import DistributionCentrePanel from '../src/modules/newspaper/admin/DistributionCentrePanel.tsx';
import {
  addPublicationVersion,
  createSignedPublicationLink,
  ensurePublicationsSlice,
  isPubliclyAccessiblePublication,
  resolveSignedPublicationToken,
  reviewPublication,
  uploadPublicationFile,
} from '../server/modules/newspaper/publications.service.ts';
import {
  createCampaignDraft,
  dispatchCampaignNow,
  ensureDistributionSlice,
  validateCampaignAudienceSecurity,
} from '../server/modules/newspaper/distribution.service.ts';
import { validateAndScanUpload } from '../server/modules/documents/documents.storage.ts';
import type { PortalDatabase } from '../server/data/store.ts';

test('HIGHTECH TIMES seed contains 8 categories, lead story, and January 2027 Issue No. 001', () => {
  const slice = createInitialNewspaperSeed();
  assert.equal(slice.categories.length, 8);
  const categoryNames = slice.categories.map((c) => c.name);
  for (const required of [
    'Campus News',
    'Technology',
    'Education',
    'Business',
    'Student Life',
    'Sports',
    'Career Opportunities',
    'Editorials',
  ]) {
    assert.ok(categoryNames.includes(required), `Missing category: ${required}`);
  }

  const lead = slice.articles.find((a) => a.featuredLead && a.status === 'PUBLISHED');
  assert.ok(lead, 'Expected a published featured lead story');
  assert.equal(lead?.slug, 'digital-learning-at-hightech');

  const ed = slice.editions.find((e) => e.id === 'ed-2027-01');
  assert.ok(ed, 'Expected January 2027 edition');
  assert.equal(ed?.issueNumber, 'Issue No. 001');
});

test('PDF generator produces valid %PDF-1.4 binary output for editions and articles', () => {
  const slice = createInitialNewspaperSeed();
  const edition = slice.editions[0];
  const published = getPublishedArticlesSorted(slice);

  const editionPdf = generateEditionPdfBuffer({
    settings: slice.settings,
    edition,
    articles: published,
    authorsById: new Map(slice.authors.map((a) => [a.id, a])),
    categoriesBySlug: new Map(slice.categories.map((c) => [c.slug, c.name])),
  });
  const editionText = editionPdf.toString('utf8');
  assert.ok(editionText.startsWith('%PDF-1.4'), 'Edition PDF must start with %PDF-1.4');
  assert.ok(editionText.includes('%%EOF'), 'Edition PDF must contain %%EOF trailer');
  assert.ok(editionText.includes('HIGHTECH TIMES'), 'Edition PDF must include publication masthead');
  assert.ok(editionText.includes('Issue No. 001'), 'Edition PDF must include issue number');

  const article = published[0];
  const articlePdf = generateArticlePdfBuffer({
    settings: slice.settings,
    article,
    author: slice.authors.find((a) => a.id === article.authorId),
    categoryName: 'Technology',
  });
  const articleText = articlePdf.toString('utf8');
  assert.ok(articleText.startsWith('%PDF-1.4'), 'Article PDF must start with %PDF-1.4');
  assert.ok(articleText.includes('%%EOF'), 'Article PDF must contain %%EOF trailer');
});

test('Editorial review workflow keeps unapproved submissions off the public feed and logs audit entries', () => {
  const slice = createInitialNewspaperSeed();
  const initialPublishedCount = getPublishedArticlesSorted(slice).length;
  const sub = slice.submissions[0];
  assert.ok(sub, 'Expected seeded submission');

  const actor = { id: 'editor-1', name: 'Amina Wanjiku' };
  const draft = convertSubmissionToDraftArticle(slice, sub, actor);
  assert.equal(draft.status, 'DRAFT');
  assert.equal(getPublishedArticlesSorted(slice).length, initialPublishedCount, 'Draft must NOT appear publicly');

  const approved = applyArticleReviewDecision(slice, draft.id, 'APPROVE', actor, 'Ready for next issue');
  assert.equal(approved?.status, 'APPROVED');
  assert.equal(getPublishedArticlesSorted(slice).length, initialPublishedCount, 'Approved but unpublished must NOT appear publicly');

  const published = applyArticleReviewDecision(slice, draft.id, 'PUBLISH', actor, 'Cleared for front page');
  assert.equal(published?.status, 'PUBLISHED');
  assert.ok(published?.publishedAt, 'Published article must receive publishedAt timestamp');
  assert.equal(getPublishedArticlesSorted(slice).length, initialPublishedCount + 1);

  assert.ok(slice.auditLogs.some((l) => l.action === 'SUBMISSION_CONVERTED_TO_DRAFT'));
  assert.ok(slice.auditLogs.some((l) => l.action === 'ARTICLE_PUBLISH' && l.entityId === draft.id));
});

test('Input validation helpers enforce safe image URLs and valid email formats', () => {
  assert.equal(isValidEmail('student@hitech.ac.ke'), true);
  assert.equal(isValidEmail('invalid-email'), false);

  assert.equal(isSafeImageUrl('/src/assets/images/hightech_times_lead_1798533993150.jpg'), true);
  assert.equal(isSafeImageUrl('https://example.com/photo.jpg'), true);
  assert.equal(isSafeImageUrl('javascript:alert(1)'), false);
  assert.equal(isSafeImageUrl('data:text/html,<script>alert(1)</script>'), false);
});

test('Publications service stores PDFs privately, blocks malicious uploads, validates WebM, and versions replacements', async () => {
  const slice = createInitialNewspaperSeed();
  const fakeDb = {
    newspaper: slice,
    staffAccounts: [],
    registrations: [],
    admissionApplications: [],
  } as unknown as PortalDatabase;
  const actor = { id: 'editor-1', name: 'Amina Wanjiku' };

  const validPdfB64 = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\n%%EOF\n', 'utf8').toString('base64');
  const uploaded = await uploadPublicationFile({
    db: fakeDb,
    fileName: 'Test-Edition.pdf',
    mimeType: 'application/pdf',
    contentBase64: validPdfB64,
    title: 'Test Edition 2027',
    category: 'NEWSPAPER_EDITION',
    folder: 'HIGHTECH_TIMES',
    year: 2027,
    visibility: 'PUBLIC',
    actor,
  });
  assert.equal(uploaded.ok, true);
  if (!uploaded.ok) return;
  const pub = uploaded.publication;
  assert.equal(pub.status, 'PENDING_REVIEW');
  assert.ok(!pub.versions[0].storagePath.includes('/public/'), 'Must never store uploads under /public');
  assert.equal(isPubliclyAccessiblePublication(pub), false, 'Pending upload must not be public yet');

  // Approve and publish -> now publicly accessible
  reviewPublication(slice, pub.id, 'PUBLISH', actor, 'Cleared');
  assert.equal(isPubliclyAccessiblePublication(pub), true);

  // Replace file -> keeps v1 history and resets status to PENDING_REVIEW
  const v2PdfB64 = Buffer.from('%PDF-1.4\n% revised edition\n%%EOF\n', 'utf8').toString('base64');
  const v2 = await addPublicationVersion({
    db: fakeDb,
    publicationId: pub.id,
    fileName: 'Test-Edition-v2.pdf',
    mimeType: 'application/pdf',
    contentBase64: v2PdfB64,
    changeNote: 'Corrected masthead typo',
    actor,
  });
  assert.equal(v2.ok, true);
  assert.equal(pub.currentVersion, 2);
  assert.equal(pub.versions.length, 2, 'Version history must retain v1');
  assert.equal(pub.status, 'PENDING_REVIEW', 'Replaced file must require re-approval');

  // Expired or internal publications are never publicly accessible
  const expiredPub = { ...pub, status: 'PUBLISHED' as const, expiresAt: '2020-01-01T00:00:00.000Z' };
  assert.equal(isPubliclyAccessiblePublication(expiredPub), false);
  const internalPub = { ...pub, status: 'PUBLISHED' as const, visibility: 'INTERNAL_STAFF' as const, expiresAt: null };
  assert.equal(isPubliclyAccessiblePublication(internalPub), false);

  // EICAR test string disguised as PDF must be blocked with 422
  const eicarPdfB64 = Buffer.from(
    '%PDF-1.4\nX5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*\n%%EOF',
    'utf8',
  ).toString('base64');
  const blockedEicar = await uploadPublicationFile({
    db: fakeDb,
    fileName: 'infected.pdf',
    mimeType: 'application/pdf',
    contentBase64: eicarPdfB64,
    title: 'Infected Test',
    category: 'NEWSPAPER_EDITION',
    folder: 'HIGHTECH_TIMES',
    actor,
  });
  assert.equal(blockedEicar.ok, false);
  if (!blockedEicar.ok) assert.equal(blockedEicar.status, 422);

  // PE executable masquerading as PDF must be blocked
  const peB64 = Buffer.from([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00, 0x00, 0x00]).toString('base64');
  const blockedPe = await uploadPublicationFile({
    db: fakeDb,
    fileName: 'fake-news.pdf',
    mimeType: 'application/pdf',
    contentBase64: peB64,
    title: 'Fake PE',
    category: 'NEWSPAPER_EDITION',
    folder: 'HIGHTECH_TIMES',
    actor,
  });
  assert.equal(blockedPe.ok, false);
  if (!blockedPe.ok) assert.equal(blockedPe.status, 422);

  // WebM EBML magic-byte validation
  const validWebm = Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42, 0x86, 0x81, 0x01]).toString('base64');
  assert.equal(
    validateAndScanUpload({ fileName: 'interview.webm', mimeType: 'video/webm', contentBase64: validWebm, maxSizeMb: 25 }).ok,
    true,
  );
  const fakeWebm = Buffer.from('NOT_A_REAL_WEBM_FILE').toString('base64');
  assert.equal(
    validateAndScanUpload({ fileName: 'interview.webm', mimeType: 'video/webm', contentBase64: fakeWebm, maxSizeMb: 25 }).ok,
    false,
  );

  // HMAC signed token creation/verification & tamper rejection
  const signed = createSignedPublicationLink(pub, 'editor-1', 600);
  const resolved = resolveSignedPublicationToken(slice, signed.token);
  assert.ok(resolved);
  assert.equal(resolved?.publication.id, pub.id);
  assert.equal(resolveSignedPublicationToken(slice, `${signed.token}tampered`), null);
});

test('Distribution Centre enforces visibility security and honestly reports unconfigured providers', async () => {
  const slice = createInitialNewspaperSeed();
  const pubs = ensurePublicationsSlice(slice);
  ensureDistributionSlice(slice);
  const fakeDb = {
    newspaper: slice,
    staffAccounts: [],
    registrations: [],
    admissionApplications: [],
  } as unknown as PortalDatabase;
  const actor = { id: 'editor-1', name: 'Amina Wanjiku' };

  const publicPub = pubs[0];
  const internalPub = { ...publicPub, id: 'pub-internal-1', visibility: 'INTERNAL_STAFF' as const, status: 'PUBLISHED' as const };
  const studentPub = { ...publicPub, id: 'pub-student-1', visibility: 'STUDENTS_ONLY' as const, status: 'PUBLISHED' as const };

  assert.equal(validateCampaignAudienceSecurity(internalPub, ['EMAIL'], ['PUBLIC_SUBSCRIBERS']).ok, false);
  assert.equal(validateCampaignAudienceSecurity(internalPub, ['EMAIL'], ['APPLICANTS']).ok, false);
  assert.equal(validateCampaignAudienceSecurity(internalPub, ['FACEBOOK'], ['STAFF']).ok, false);
  assert.equal(validateCampaignAudienceSecurity(studentPub, ['TELEGRAM'], ['STUDENTS']).ok, false);
  assert.equal(validateCampaignAudienceSecurity(studentPub, ['INSTAGRAM'], ['STUDENTS']).ok, false);
  assert.equal(validateCampaignAudienceSecurity(internalPub, ['EMAIL'], ['STAFF']).ok, true);

  // Ensure no Telegram/Meta env keys exist during this check
  const prevTgToken = process.env.TELEGRAM_BOT_TOKEN;
  const prevTgChat = process.env.TELEGRAM_CHAT_ID;
  delete process.env.TELEGRAM_BOT_TOKEN;
  delete process.env.TELEGRAM_CHAT_ID;

  try {
    const created = createCampaignDraft({
      db: fakeDb,
      title: 'January Edition Telegram Broadcast',
      publicationId: publicPub.id,
      channels: ['TELEGRAM'],
      audiences: ['PUBLIC_SUBSCRIBERS'],
      subject: 'New Edition Released',
      messageBody: 'Read {{title}} at {{link}}',
      includeSecureLink: true,
      includePdfAttachment: false,
      actor,
    });
    assert.equal(created.ok, true);
    if (!created.ok) return;

    // Must be approved before sending
    const unapprovedSend = await dispatchCampaignNow(fakeDb, created.campaign.id, actor, 'http://localhost:3000');
    assert.equal(unapprovedSend.ok, false);

    created.campaign.status = 'APPROVED';
    const sent = await dispatchCampaignNow(fakeDb, created.campaign.id, actor, 'http://localhost:3000');
    assert.equal(sent.ok, true);
    if (!sent.ok) return;
    assert.equal(sent.campaign.deliveredCount, 0, 'Must never fake delivered count when provider is unconfigured');
    assert.ok(sent.newLogs.some((l) => l.status === 'PROVIDER_NOT_CONFIGURED'));
  } finally {
    if (prevTgToken !== undefined) process.env.TELEGRAM_BOT_TOKEN = prevTgToken;
    if (prevTgChat !== undefined) process.env.TELEGRAM_CHAT_ID = prevTgChat;
  }
});

test('SSR smoke render of NewspaperHomePage, NewspaperArticlePage, NewspaperAdminPortal, and new panels', () => {
  const homeHtml = renderToStaticMarkup(React.createElement(NewspaperHomePage));
  assert.ok(homeHtml.length > 0);

  const articleHtml = renderToStaticMarkup(
    React.createElement(NewspaperArticlePage, {
      categorySlug: 'technology',
      articleSlug: 'digital-learning-at-hightech',
    }),
  );
  assert.ok(articleHtml.length > 0);

  const adminHtml = renderToStaticMarkup(React.createElement(NewspaperAdminPortal));
  assert.ok(adminHtml.length > 0);

  const pubPanelHtml = renderToStaticMarkup(React.createElement(PublicationsLibraryPanel));
  assert.ok(pubPanelHtml.length > 0);

  const distPanelHtml = renderToStaticMarkup(React.createElement(DistributionCentrePanel));
  assert.ok(distPanelHtml.length > 0);
});
