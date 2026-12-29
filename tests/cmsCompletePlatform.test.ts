import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { PortalDatabase } from '../server/data/store.ts';
import {
  exportSanitizedCmsBackup,
  getCmsAnalyticsAndSeo,
  getPublicCmsPageBySlug,
  getPublishingQueue,
  getShareProviderReadiness,
  isSafeCmsHref,
  listCmsNavItems,
  listPublicCmsContent,
  listPublicCmsLibraryItems,
  recordCmsShare,
  saveCmsNavItems,
  transitionPublishingEntity,
  updateUploadLimits,
  upsertCmsContent,
  upsertCmsLibraryItem,
  upsertCmsPage,
} from '../server/modules/website/cmsPublishing.service.ts';
import CmsPagesMenusPanel from '../src/modules/staff/website-cms/CmsPagesMenusPanel.tsx';
import CmsLibraryContentPanel from '../src/modules/staff/website-cms/CmsLibraryContentPanel.tsx';
import CmsPublishingSharePanel from '../src/modules/staff/website-cms/CmsPublishingSharePanel.tsx';
import CmsAnalyticsSeoPanel from '../src/modules/staff/website-cms/CmsAnalyticsSeoPanel.tsx';

function createTestDb(): PortalDatabase {
  return {
    websiteAuditLogs: [],
  } as unknown as PortalDatabase;
}

const ACTOR = { id: 'admin-1', fullName: 'CMS Director', roleTitle: 'Administrator' };

test('Phase 2: Page builder supports revisions, scheduling, safe URLs, and navigation menus', () => {
  const db = createTestDb();

  assert.equal(isSafeCmsHref('javascript:alert(1)'), false);
  assert.equal(isSafeCmsHref('//evil.example/x'), false);
  assert.equal(isSafeCmsHref('/admissions'), true);
  assert.equal(isSafeCmsHref('https://hitechcollege.ac.ke/guide'), true);

  const created = upsertCmsPage(
    db,
    {
      slug: 'scholarships-2027',
      title: 'Scholarships 2027',
      summary: 'Merit and bursary opportunities.',
      sections: [
        {
          type: 'HERO',
          heading: 'Apply for Aid',
          body: 'Open to eligible Diploma and Certificate applicants.',
          ctaLabel: 'Apply',
          ctaHref: 'javascript:alert(1)',
        },
      ],
      visibility: 'PUBLIC',
      scheduledPublishAt: '2099-01-01T00:00:00.000Z',
    },
    ACTOR,
  );
  assert.equal(created.ok, true);
  if (!created.ok) return;
  assert.equal(created.page.sections[0].ctaHref, '');
  assert.equal(getPublicCmsPageBySlug(db, 'scholarships-2027'), null);

  transitionPublishingEntity(db, 'PAGE', created.page.id, 'PUBLISH', ACTOR);
  // Still future-scheduled -> hidden publicly
  assert.equal(getPublicCmsPageBySlug(db, 'scholarships-2027'), null);

  const updated = upsertCmsPage(
    db,
    {
      id: created.page.id,
      slug: 'scholarships-2027',
      title: 'Scholarships 2027',
      scheduledPublishAt: '2025-01-01T00:00:00.000Z',
      revisionSummary: 'Opened immediately',
    },
    ACTOR,
  );
  assert.equal(updated.ok, true);
  if (!updated.ok) return;
  assert.equal(updated.page.currentVersion, 2);
  assert.ok(getPublicCmsPageBySlug(db, 'scholarships-2027'));

  const badNav = saveCmsNavItems(db, [{ label: 'Bad', href: 'javascript:void(0)', group: 'HEADER' }], ACTOR);
  assert.equal(badNav.ok, false);

  const goodNav = saveCmsNavItems(
    db,
    [
      { label: 'Home', href: '/', group: 'HEADER', displayOrder: 1 },
      { label: 'Scholarships', href: '/scholarships-2027', group: 'HEADER', displayOrder: 2 },
    ],
    ACTOR,
  );
  assert.equal(goodNav.ok, true);
  assert.equal(listCmsNavItems(db, true).length, 2);
});

test('Phase 3 & 4: Digital library, content workflow, visibility gating, and upload limits policy', () => {
  const db = createTestDb();

  const limits = updateUploadLimits(db, { videosMb: 600, imagesMb: 20 }, ACTOR);
  assert.equal(limits.videosMb, 600);
  assert.equal(limits.imagesMb, 20);

  const libRes = upsertCmsLibraryItem(
    db,
    {
      title: 'Staff Internal Policy Manual',
      category: 'HANDBOOK',
      visibility: 'INTERNAL_STAFF',
      allowDownload: false,
    },
    ACTOR,
  );
  assert.equal(libRes.ok, true);
  if (!libRes.ok) return;
  transitionPublishingEntity(db, 'LIBRARY_ITEM', libRes.item.id, 'PUBLISH', ACTOR);
  // Internal staff item must NOT leak to public library
  assert.equal(listPublicCmsLibraryItems(db).some((i) => i.id === libRes.item.id), false);

  const evRes = upsertCmsContent(
    db,
    {
      type: 'EVENT',
      title: 'Annual Tech Expo 2027',
      excerpt: 'Student prototypes and employer booths.',
      eventDate: '2027-06-15T09:00:00.000Z',
      eventVenue: 'Main Auditorium',
      visibility: 'PUBLIC',
    },
    ACTOR,
  );
  assert.equal(evRes.ok, true);
  if (!evRes.ok) return;
  transitionPublishingEntity(db, 'CONTENT', evRes.item.id, 'SUBMIT', ACTOR);
  assert.equal(getPublishingQueue(db).some((q) => q.id === evRes.item.id), true);
  assert.equal(listPublicCmsContent(db, { type: 'EVENT' }).length, 0);

  transitionPublishingEntity(db, 'CONTENT', evRes.item.id, 'APPROVE', ACTOR);
  assert.equal(listPublicCmsContent(db, { type: 'EVENT' }).length, 1);
});

test('Phase 5, 6 & 7: Honest readiness checks, share logging, analytics/SEO, and sanitized backup export', () => {
  const db = createTestDb();
  const readiness = getShareProviderReadiness();
  assert.ok(readiness.some((r) => r.channel === 'EMAIL'));
  assert.ok(readiness.some((r) => r.channel === 'WHATSAPP'));
  assert.ok(readiness.some((r) => r.channel === 'TELEGRAM'));

  const badShare = recordCmsShare(
    db,
    {
      channel: 'WHATSAPP',
      entityType: 'PAGE',
      entityId: 'p1',
      entityTitle: 'Bad',
      targetUrl: 'javascript:alert(1)',
    },
    ACTOR,
  );
  assert.equal(badShare.ok, false);

  const share = recordCmsShare(
    db,
    {
      channel: 'WHATSAPP',
      entityType: 'PAGE',
      entityId: 'cmsp-about',
      entityTitle: 'About HIGHTECH',
      targetUrl: 'https://hitechcollege.ac.ke/about',
    },
    ACTOR,
  );
  assert.equal(share.ok, true);
  if (share.ok) assert.ok(share.shareLog.shareUrl.startsWith('https://wa.me/'));

  const analytics = getCmsAnalyticsAndSeo(db);
  assert.ok(analytics.pagesCount >= 5);
  assert.equal(analytics.sharesCount, 1);
  assert.ok(analytics.securityControls.length >= 4);

  const backup = exportSanitizedCmsBackup(db, ACTOR);
  assert.equal(backup.schemaVersion, '1.0');
  assert.ok(Array.isArray(backup.pages));
  assert.equal(backup.shareLogs.length, 1);
});

test('SSR smoke render of all Phase 2-7 CMS UI panels', () => {
  const noop = () => undefined;
  assert.ok(
    renderToStaticMarkup(React.createElement(CmsPagesMenusPanel, { canApprove: true, onNotice: noop, onError: noop })).includes('Website Page Builder'),
  );
  assert.ok(
    renderToStaticMarkup(React.createElement(CmsLibraryContentPanel, { canApprove: true, onNotice: noop, onError: noop })).includes('Digital Library'),
  );
  assert.ok(
    renderToStaticMarkup(React.createElement(CmsPublishingSharePanel, { canApprove: true, onNotice: noop, onError: noop })).includes('Unified Publishing'),
  );
  assert.ok(
    renderToStaticMarkup(React.createElement(CmsAnalyticsSeoPanel, { canApprove: true, onNotice: noop, onError: noop })).includes('CMS Analytics'),
  );
});
