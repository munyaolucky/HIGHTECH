import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { PortalDatabase } from '../server/data/store.ts';
import {
  createMediaFolder,
  createSignedMediaLink,
  getMediaOverview,
  isPubliclyAccessibleMedia,
  listCmsAuditLogs,
  listMediaAssets,
  listMediaFolders,
  listPublicMediaAssets,
  replaceMediaAssetVersion,
  resolveSignedMediaToken,
  toPublicMediaDto,
  transitionMediaStatus,
  uploadMediaAsset,
} from '../server/modules/website/cmsMedia.service.ts';
import CmsMediaLibraryPanel from '../src/modules/staff/website-cms/CmsMediaLibraryPanel.tsx';
import CmsAuditLogsPanel from '../src/modules/staff/website-cms/CmsAuditLogsPanel.tsx';

function createTestDb(): PortalDatabase {
  return {
    websiteAuditLogs: [],
    websiteMediaFolders: undefined,
    websiteMediaAssets: undefined,
  } as unknown as PortalDatabase;
}

const ACTOR = { id: 'staff-cms-1', fullName: 'Editorial Lead', roleTitle: 'Communications' };

const PNG_HEADER = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);
const GIF_HEADER = Buffer.from('GIF89a\x01\x00\x01\x00\x80\x00\x00\xff\xff\xff\x00\x00\x00!\xf9\x04\x01\x00\x00\x00\x00,\x00\x00\x00\x00\x01\x00\x01\x00\x00\x02\x02D\x01\x00;', 'binary');
const EPUB_HEADER = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00, 0x00, 0x00, 0x65, 0x70, 0x75, 0x62]);
const MOV_HEADER = Buffer.from([0x00, 0x00, 0x00, 0x14, 0x66, 0x74, 0x79, 0x70, 0x71, 0x74, 0x20, 0x20, 0x00, 0x00, 0x00, 0x00]);
const M4A_HEADER = Buffer.from([0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x4d, 0x34, 0x41, 0x20, 0x00, 0x00, 0x00, 0x00]);
const PDF_HEADER = Buffer.from('%PDF-1.4\n% HIGHTECH CMS Test Document\n1 0 obj <<>> endobj\n', 'utf8');
const PE_EXE_HEADER = Buffer.from([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00, 0x00, 0x00]);
const REAL_EICAR = Buffer.from(
  'X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*',
  'utf8',
);

test('CMS Media Library uploads valid PDF, PNG, GIF, EPUB, MOV, and M4A into private storage', async () => {
  const db = createTestDb();
  const samples = [
    { fileName: 'brochure-2027.pdf', buf: PDF_HEADER, folderKey: 'DOCUMENTS', kind: 'DOCUMENT' },
    { fileName: 'campus-banner.png', buf: PNG_HEADER, folderKey: 'BANNERS', kind: 'IMAGE' },
    { fileName: 'anim-loop.gif', buf: GIF_HEADER, folderKey: 'IMAGES', kind: 'IMAGE' },
    { fileName: 'prospectus.epub', buf: EPUB_HEADER, folderKey: 'EBOOKS', kind: 'EBOOK' },
    { fileName: 'tour.mov', buf: MOV_HEADER, folderKey: 'VIDEOS', kind: 'VIDEO' },
    { fileName: 'briefing.m4a', buf: M4A_HEADER, folderKey: 'AUDIO', kind: 'AUDIO' },
  ];

  for (const sample of samples) {
    const res = await uploadMediaAsset({
      db,
      fileName: sample.fileName,
      contentBase64: sample.buf.toString('base64'),
      title: `Test ${sample.fileName}`,
      folderKey: sample.folderKey,
      actor: ACTOR,
    });
    assert.equal(res.ok, true, `Expected ${sample.fileName} to upload cleanly`);
    if (!res.ok) continue;
    assert.equal(res.asset.kind, sample.kind);
    assert.ok(!res.asset.versions[0].storagePath.includes('/public/'));
    assert.equal(res.asset.versions[0].scanStatus, 'VERIFIED_CLEAN');
  }

  const ov = getMediaOverview(db);
  assert.equal(ov.totalAssets, 6);
  assert.equal(ov.byKind.IMAGE, 2);
  assert.equal(ov.byKind.EBOOK, 1);
  assert.equal(ov.byKind.VIDEO, 1);
  assert.equal(ov.byKind.AUDIO, 1);
  assert.equal(ov.byKind.DOCUMENT, 1);
});

test('CMS Media Library blocks SVG, HTML, PE/MZ executables, spoofed PDFs, and EICAR payloads', async () => {
  const db = createTestDb();

  const svgRes = await uploadMediaAsset({
    db,
    fileName: 'logo.svg',
    contentBase64: Buffer.from('<svg><script>alert(1)</script></svg>').toString('base64'),
    actor: ACTOR,
  });
  assert.equal(svgRes.ok, false);
  if (!svgRes.ok) assert.equal(svgRes.status, 422);

  const htmlRes = await uploadMediaAsset({
    db,
    fileName: 'page.html',
    contentBase64: Buffer.from('<html><body>xss</body></html>').toString('base64'),
    actor: ACTOR,
  });
  assert.equal(htmlRes.ok, false);
  if (!htmlRes.ok) assert.equal(htmlRes.status, 422);

  const peRes = await uploadMediaAsset({
    db,
    fileName: 'disguised.pdf',
    contentBase64: PE_EXE_HEADER.toString('base64'),
    actor: ACTOR,
  });
  assert.equal(peRes.ok, false);
  if (!peRes.ok) assert.equal(peRes.status, 422);

  const spoofRes = await uploadMediaAsset({
    db,
    fileName: 'fake-image.png',
    contentBase64: Buffer.from('not really a png file content').toString('base64'),
    actor: ACTOR,
  });
  assert.equal(spoofRes.ok, false);
  if (!spoofRes.ok) assert.equal(spoofRes.status, 422);

  const eicarRes = await uploadMediaAsset({
    db,
    fileName: 'eicar.pdf',
    contentBase64: REAL_EICAR.toString('base64'),
    actor: ACTOR,
  });
  assert.equal(eicarRes.ok, false);
  if (!eicarRes.ok) assert.equal(eicarRes.status, 422);

  const blockedLogs = listCmsAuditLogs(db, { entityType: 'MEDIA_ASSET' }).filter(
    (l) => l.action === 'UPLOAD_BLOCKED',
  );
  assert.equal(blockedLogs.length, 5);
});

test('CMS Media Library detects SHA-256 duplicates, supports custom folders, versioning with re-approval, and public/signed gating', async () => {
  const db = createTestDb();

  const folderRes = createMediaFolder(
    db,
    { name: 'Graduation 2027', description: 'Commencement assets' },
    ACTOR,
  );
  assert.equal(folderRes.ok, true);
  if (!folderRes.ok) return;

  const folders = listMediaFolders(db);
  assert.ok(folders.some((f) => f.key === 'GRADUATION_2027'));

  const first = await uploadMediaAsset({
    db,
    fileName: 'commencement-guide.pdf',
    contentBase64: PDF_HEADER.toString('base64'),
    title: 'Commencement Guide 2027',
    folderId: folderRes.folder.id,
    visibility: 'PUBLIC',
    allowDownload: false,
    scheduledPublishAt: '2099-01-01T00:00:00.000Z',
    actor: ACTOR,
  });
  assert.equal(first.ok, true);
  if (!first.ok) return;

  // Duplicate checksum rejected unless explicitly forced
  const dup = await uploadMediaAsset({
    db,
    fileName: 'commencement-copy.pdf',
    contentBase64: PDF_HEADER.toString('base64'),
    title: 'Copy',
    actor: ACTOR,
  });
  assert.equal(dup.ok, false);
  if (!dup.ok) {
    assert.equal(dup.status, 409);
    assert.equal(dup.duplicateOf?.id, first.asset.id);
  }

  // Publish future-scheduled item -> must NOT appear publicly yet
  transitionMediaStatus(db, first.asset.id, 'PUBLISH', ACTOR, 'Approved for future release');
  assert.equal(isPubliclyAccessibleMedia(first.asset), false);
  assert.equal(listPublicMediaAssets(db).length, 0);

  // Move schedule to past -> now public, downloadUrl null because allowDownload=false, no storagePath leak
  first.asset.scheduledPublishAt = '2025-01-01T00:00:00.000Z';
  assert.equal(isPubliclyAccessibleMedia(first.asset), true);
  const publicItems = listPublicMediaAssets(db);
  assert.equal(publicItems.length, 1);
  assert.equal(publicItems[0].downloadUrl, null);
  assert.equal('storagePath' in toPublicMediaDto(first.asset), false);

  // Signed link works
  const signed = createSignedMediaLink(first.asset, ACTOR.id, 300);
  const token = signed.url.split('/').pop()!;
  const resolved = resolveSignedMediaToken(db, token);
  assert.ok(resolved);
  assert.equal(resolved?.asset.id, first.asset.id);

  // Replace file version -> retains history and resets status to PENDING_APPROVAL
  const pdfV2 = Buffer.from('%PDF-1.4\n% HIGHTECH CMS Test Document v2\n', 'utf8');
  const replaced = await replaceMediaAssetVersion({
    db,
    assetId: first.asset.id,
    fileName: 'commencement-guide-v2.pdf',
    contentBase64: pdfV2.toString('base64'),
    changeNote: 'Updated venue map',
    actor: ACTOR,
  });
  assert.equal(replaced.ok, true);
  if (!replaced.ok) return;
  assert.equal(replaced.asset.currentVersion, 2);
  assert.equal(replaced.asset.versions.length, 2);
  assert.equal(replaced.asset.status, 'PENDING_APPROVAL');
  assert.equal(listPublicMediaAssets(db).length, 0);

  // Filtering works
  const filtered = listMediaAssets(db, { folderId: folderRes.folder.id, status: 'PENDING_APPROVAL' });
  assert.equal(filtered.length, 1);
});

test('CMS Media Library and Audit Logs panels render cleanly via SSR', () => {
  const mediaHtml = renderToStaticMarkup(
    React.createElement(CmsMediaLibraryPanel, {
      canApprove: true,
      onNotice: () => undefined,
      onError: () => undefined,
    }),
  );
  assert.ok(mediaHtml.includes('Upload Media'));
  assert.ok(mediaHtml.includes('Central Media Library'));

  const auditHtml = renderToStaticMarkup(
    React.createElement(CmsAuditLogsPanel, {
      onError: () => undefined,
    }),
  );
  assert.ok(auditHtml.includes('CMS Editorial'));
});
