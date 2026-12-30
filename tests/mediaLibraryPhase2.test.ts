import assert from 'node:assert/strict';
import http from 'node:http';
import test, { after, before } from 'node:test';
import express from 'express';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { PortalDatabase } from '../server/data/store.ts';
import { requireStaffPortalAuth } from '../server/middleware/auth.ts';
import { cmsMediaAdminRouter } from '../server/modules/website/cmsMedia.routes.ts';
import {
  createMediaAssociation,
  ensureCmsMediaSlice,
  listMediaAssociations,
  removeMediaAssociation,
} from '../server/modules/website/cmsMedia.service.ts';
import type { WebsiteMediaAssetRecord } from '../server/modules/website/website.types.ts';
import type { CmsMediaAssetItem } from '../src/modules/staff/website-cms/cmsMediaApi.ts';
import MediaPreview from '../src/modules/staff/website-cms/MediaPreview.tsx';
import MediaUsagePanel from '../src/modules/staff/website-cms/MediaUsagePanel.tsx';

function assertCleanMarkup(html: string, label: string): void {
  assert.equal(html.includes('animate-pulse'), false, `${label}: unexpected animate-pulse`);
  assert.equal(html.includes('border-l-4'), false, `${label}: unexpected border-l-4`);
  assert.equal(/\sstyle="/i.test(html), false, `${label}: unexpected inline style`);
}

function makeServerAsset(overrides: Partial<WebsiteMediaAssetRecord> = {}): WebsiteMediaAssetRecord {
  const now = '2026-12-30T10:00:00.000Z';
  return {
    id: 'wma-test-1',
    title: 'ICT Lab Banner',
    description: 'Main ICT computer lab photograph',
    category: 'Campus',
    kind: 'IMAGE',
    folderId: 'cmf-images',
    folderKey: 'IMAGES',
    tags: ['ict', 'lab'],
    placement: 'department-banner',
    coverImageUrl: null,
    visibility: 'PUBLIC',
    allowDownload: false,
    status: 'PUBLISHED',
    seoTitle: 'ICT Lab',
    seoDescription: '',
    scheduledPublishAt: null,
    publishedAt: now,
    approvedAt: now,
    approvedById: 'adm-1',
    approvedByName: 'Admin User',
    archivedAt: null,
    reviewNote: null,
    currentVersion: 1,
    versions: [],
    viewsCount: 0,
    downloadCount: 0,
    updatedById: 'adm-1',
    updatedByName: 'Admin User',
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

function makeClientAsset(overrides: Partial<CmsMediaAssetItem> = {}): CmsMediaAssetItem {
  const now = '2026-12-30T10:00:00.000Z';
  return {
    id: 'wma-test-1',
    title: 'College Prospectus 2027',
    description: 'Official prospectus PDF',
    category: 'Documents',
    kind: 'DOCUMENT',
    folderId: 'cmf-documents',
    folderKey: 'DOCUMENTS',
    tags: ['prospectus'],
    placement: 'downloads',
    coverImageUrl: null,
    visibility: 'PUBLIC',
    allowDownload: true,
    status: 'PUBLISHED',
    seoTitle: '',
    seoDescription: '',
    scheduledPublishAt: null,
    publishedAt: now,
    approvedAt: now,
    approvedByName: 'Admin User',
    archivedAt: null,
    reviewNote: null,
    currentVersion: 1,
    originalFileName: 'prospectus-2027.pdf',
    mimeType: 'application/pdf',
    extension: '.pdf',
    sizeBytes: 512000,
    checksumSha256: 'abcdef123456',
    scanStatus: 'VERIFIED_CLEAN',
    scanSummary: 'Clean',
    viewsCount: 5,
    downloadCount: 2,
    updatedByName: 'Admin User',
    createdAt: now,
    updatedAt: now,
    previewUrl: '/api/website/media/wma-test-1/preview',
    publicViewUrl: '/api/website/media/public/wma-test-1/view',
    publicDownloadUrl: '/api/website/media/public/wma-test-1/download',
    versions: [],
    ...overrides,
  };
}

let server: http.Server;
let baseUrl = '';

before(async () => {
  const app = express();
  app.use(express.json());
  app.use('/api/website', requireStaffPortalAuth, cmsMediaAdminRouter);
  await new Promise<void>((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      if (addr && typeof addr === 'object') {
        baseUrl = `http://127.0.0.1:${addr.port}`;
      }
      resolve();
    });
  });
});

after(async () => {
  await new Promise<void>((resolve) => server?.close(() => resolve()));
});

test('media association routes reject unauthenticated requests with 401', async () => {
  const getRes = await fetch(`${baseUrl}/api/website/media/wma-test-1/associations`);
  assert.equal(getRes.status, 401);

  const postRes = await fetch(`${baseUrl}/api/website/media/associations`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      mediaId: 'wma-test-1',
      entityType: 'DEPARTMENT',
      entityId: 'ict',
      usage: 'Banner',
    }),
  });
  assert.equal(postRes.status, 401);

  const delRes = await fetch(`${baseUrl}/api/website/media/associations/assoc-1`, {
    method: 'DELETE',
  });
  assert.equal(delRes.status, 401);
});

test('media association service validates input, prevents duplicates, audits, and detaches without deleting the asset', () => {
  const mockDb = {
    websiteMediaFolders: [],
    websiteMediaAssets: [makeServerAsset()],
    websiteMediaAssociations: [],
    websiteAuditLogs: [],
  } as unknown as PortalDatabase;
  ensureCmsMediaSlice(mockDb);

  const actor = { id: 'usr-editor', fullName: 'Jane Editor', roleTitle: 'CMS Editor' };

  // Validation failures
  const badType = createMediaAssociation(
    mockDb,
    { mediaId: 'wma-test-1', entityType: 'INVALID', entityId: 'ict', usage: 'Hero' },
    actor,
  );
  assert.equal(badType.ok, false);
  if (!badType.ok) assert.equal(badType.status, 400);

  const missingMedia = createMediaAssociation(
    mockDb,
    { mediaId: 'does-not-exist', entityType: 'DEPARTMENT', entityId: 'ict', usage: 'Hero' },
    actor,
  );
  assert.equal(missingMedia.ok, false);
  if (!missingMedia.ok) assert.equal(missingMedia.status, 404);

  // Create two distinct associations
  const first = createMediaAssociation(
    mockDb,
    {
      mediaId: 'wma-test-1',
      entityType: 'DEPARTMENT',
      entityId: 'dept-ict',
      usage: 'Hero banner',
      displayOrder: 2,
    },
    actor,
  );
  assert.equal(first.ok, true);

  const second = createMediaAssociation(
    mockDb,
    {
      mediaId: 'wma-test-1',
      entityType: 'EVENT',
      entityId: 'ev-graduation-2027',
      usage: 'Gallery image',
      displayOrder: 1,
    },
    actor,
  );
  assert.equal(second.ok, true);

  // Duplicate guard
  const dup = createMediaAssociation(
    mockDb,
    {
      mediaId: 'wma-test-1',
      entityType: 'DEPARTMENT',
      entityId: 'dept-ict',
      usage: 'hero banner',
    },
    actor,
  );
  assert.equal(dup.ok, false);
  if (!dup.ok) assert.equal(dup.status, 409);

  // List sorted by displayOrder
  const listed = listMediaAssociations(mockDb, 'wma-test-1');
  assert.equal(listed.ok, true);
  if (listed.ok) {
    assert.equal(listed.associations.length, 2);
    assert.equal(listed.associations[0].entityType, 'EVENT');
    assert.equal(listed.associations[1].entityType, 'DEPARTMENT');
  }

  // Detach removes ONLY the association, never the original asset
  if (first.ok) {
    const removed = removeMediaAssociation(mockDb, first.association.id, actor);
    assert.equal(removed.ok, true);
  }
  assert.equal(mockDb.websiteMediaAssets?.length, 1, 'original media asset must remain intact');
  assert.equal(mockDb.websiteMediaAssociations?.length, 1);

  // Audit logs recorded both events
  const actions = mockDb.websiteAuditLogs.map((l) => l.action);
  assert.ok(actions.includes('MEDIA_ASSOCIATED'));
  assert.ok(actions.includes('MEDIA_DISASSOCIATED'));
});

test('MediaPreview enforces public vs protected preview URLs and blocks unsafe schemes', () => {
  const publicPdf = renderToStaticMarkup(
    React.createElement(MediaPreview, {
      asset: makeClientAsset({ status: 'PUBLISHED', visibility: 'PUBLIC' }),
      preferPublic: true,
    }),
  );
  assert.ok(publicPdf.includes('/api/website/media/public/wma-test-1/view'));
  assert.ok(publicPdf.includes('Public published'));
  assertCleanMarkup(publicPdf, 'MediaPreview public PDF');

  const privatePdf = renderToStaticMarkup(
    React.createElement(MediaPreview, {
      asset: makeClientAsset({ status: 'DRAFT', visibility: 'INTERNAL_STAFF' }),
      preferPublic: true,
    }),
  );
  assert.equal(privatePdf.includes('/api/website/media/public/'), false);
  assert.ok(privatePdf.includes('/api/website/media/wma-test-1/preview'));
  assert.ok(privatePdf.includes('Protected preview'));
  assertCleanMarkup(privatePdf, 'MediaPreview private PDF');

  const unsafeImg = renderToStaticMarkup(
    React.createElement(MediaPreview, {
      asset: makeClientAsset({
        kind: 'IMAGE',
        extension: '.jpg',
        mimeType: 'image/jpeg',
        previewUrl: 'javascript:alert(1)',
        publicViewUrl: 'javascript:alert(1)',
      }),
      preferPublic: true,
    }),
  );
  assert.equal(unsafeImg.includes('javascript:alert(1)'), false);
  assert.ok(unsafeImg.includes('/api/website/media/wma-test-1/preview'));
  assertCleanMarkup(unsafeImg, 'MediaPreview unsafe image URL');
});

test('MediaUsagePanel SSR renders empty and populated usage states cleanly', () => {
  const emptyHtml = renderToStaticMarkup(
    React.createElement(MediaUsagePanel, {
      mediaId: 'wma-test-1',
      initialItems: [],
    }),
  );
  assert.ok(emptyHtml.includes('This file is not attached to any website content yet.'));
  assertCleanMarkup(emptyHtml, 'MediaUsagePanel empty');

  const populatedHtml = renderToStaticMarkup(
    React.createElement(MediaUsagePanel, {
      mediaId: 'wma-test-1',
      initialItems: [
        {
          id: 'assoc-1',
          mediaId: 'wma-test-1',
          entityType: 'DEPARTMENT',
          entityId: 'dept-ict',
          usage: 'Hero banner',
          displayOrder: 0,
          createdById: 'usr-1',
          createdByName: 'Jane Editor',
          createdAt: '2026-12-30T10:00:00.000Z',
        },
        {
          id: 'assoc-2',
          mediaId: 'wma-test-1',
          entityType: 'PROGRAMME',
          entityId: 'dip-cs',
          usage: 'Course brochure',
          displayOrder: 1,
          createdById: 'usr-1',
          createdByName: 'Jane Editor',
          createdAt: '2026-12-30T10:00:00.000Z',
        },
      ],
    }),
  );
  assert.ok(populatedHtml.includes('DEPARTMENT'));
  assert.ok(populatedHtml.includes('dept-ict'));
  assert.ok(populatedHtml.includes('Hero banner'));
  assert.ok(populatedHtml.includes('PROGRAMME'));
  assert.ok(populatedHtml.includes('Course brochure'));
  assert.ok(populatedHtml.includes('Detach'));
  assertCleanMarkup(populatedHtml, 'MediaUsagePanel populated');
});
