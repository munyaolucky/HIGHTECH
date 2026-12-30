import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import { registerHooks } from 'node:module';
import test, { after, before } from 'node:test';
import { eq } from 'drizzle-orm';
import express from 'express';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

registerHooks({
  resolve(specifier, context, nextResolve) {
    const clean = specifier.split(/[?#]/)[0];
    if (/\.(css|jpg|jpeg|png|gif|webp|svg|woff|woff2|ttf|otf|mp4|webm|avif|ico)$/i.test(clean)) {
      return {
        url: 'data:text/javascript,' + encodeURIComponent(`export default "/mock-asset.jpg";`),
        shortCircuit: true,
      };
    }
    return nextResolve(specifier, context);
  },
});

const { db, isPostgresConfigured } = await import('../src/db/index.ts');
const { userSessions, users } = await import('../src/db/schema.ts');
const { hashTokenSha256 } = await import('../server/lib/crypto.ts');
const { PORTAL_SESSION_COOKIE_NAME } = await import('../server/middleware/auth.ts');
const { default: staffRoutes } = await import('../server/modules/staff/staff.routes.ts');
const { default: AdminDashboard } = await import('../src/modules/portal/AdminDashboard.tsx');
const { default: ContentMediaPicker } = await import(
  '../src/modules/staff/website-cms/ContentMediaPicker.tsx'
);

let server: http.Server;
let baseUrl = '';
const createdPgSessionIds: string[] = [];
const createdPgUserIds: number[] = [];

async function createPortalCookie(
  primaryRole: 'ADMIN' | 'LECTURER',
  uid: string
): Promise<string | null> {
  if (!isPostgresConfigured()) return null;
  const email = `${uid.toLowerCase()}@test.hitech.ac.ke`;
  const existing = await db.select().from(users).where(eq(users.email, email)).limit(1);
  let pgUserId: number;
  if (existing[0]) {
    pgUserId = existing[0].id;
  } else {
    const [inserted] = await db
      .insert(users)
      .values({
        uid,
        email,
        registrationNumber: `HCA/STAFF/${uid.toUpperCase()}`,
        fullName: `Phase4 Test ${primaryRole}`,
        primaryRole,
        accountStatus: 'ACTIVE',
        passwordHash: 'test-hash-placeholder',
        mustChangePassword: false,
        passwordChangedAt: new Date(),
        emailVerifiedAt: new Date(),
        emailVerificationRequired: false,
        requiresProfileCompletion: false,
        mfaEnabled: false,
        campusId: 'cmp-nairobi',
        departmentId: 'dept-computing',
      })
      .returning();
    pgUserId = inserted.id;
    createdPgUserIds.push(pgUserId);
  }

  const rawToken = `p4-test-${crypto.randomBytes(12).toString('hex')}`;
  const sessionId = `sess-${crypto.randomBytes(6).toString('hex')}`;
  createdPgSessionIds.push(sessionId);

  await db.insert(userSessions).values({
    id: sessionId,
    userId: pgUserId,
    tokenHash: hashTokenSha256(rawToken),
    expiresAt: new Date(Date.now() + 30 * 60_000),
    lastActiveAt: new Date(),
  });

  return `${PORTAL_SESSION_COOKIE_NAME}=${encodeURIComponent(rawToken)}`;
}

function assertCleanMarkup(html: string, label: string): void {
  assert.equal(html.includes('animate-pulse'), false, `${label}: unexpected animate-pulse`);
  assert.equal(html.includes('border-l-4'), false, `${label}: unexpected border-l-4`);
  assert.equal(/\sstyle="/i.test(html), false, `${label}: unexpected inline style`);
}

before(async () => {
  const app = express();
  app.use(express.json());
  app.use('/api/staff', staffRoutes);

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
  await new Promise<void>((resolve) => {
    server?.close(() => resolve());
  });
  if (isPostgresConfigured()) {
    for (const sid of createdPgSessionIds) {
      await db.delete(userSessions).where(eq(userSessions.id, sid)).catch(() => {});
    }
    for (const uid of createdPgUserIds) {
      await db.delete(users).where(eq(users.id, uid)).catch(() => {});
    }
  }
});

test('GET /api/staff/admin/system-health returns 401 when unauthenticated', async () => {
  const res = await fetch(`${baseUrl}/api/staff/admin/system-health`);
  assert.equal(res.status, 401);
});

test('GET /api/staff/admin/system-health enforces 403 for LECTURER and returns safe payload for ADMIN', async () => {
  const lecturerCookie = await createPortalCookie('LECTURER', `p4-lec-${Date.now()}`);
  const adminCookie = await createPortalCookie('ADMIN', `p4-adm-${Date.now()}`);
  if (!lecturerCookie || !adminCookie) return;

  const lecRes = await fetch(`${baseUrl}/api/staff/admin/system-health`, {
    headers: { cookie: lecturerCookie },
  });
  assert.equal(lecRes.status, 403);

  const admRes = await fetch(`${baseUrl}/api/staff/admin/system-health`, {
    headers: { cookie: adminCookie },
  });
  assert.equal(admRes.status, 200);

  const rawText = await admRes.text();
  const json = JSON.parse(rawText) as {
    success: boolean;
    data: {
      status: string;
      service: string;
      checkedAt: string;
      uptimeSeconds: number;
      checks: {
        api: { status: string; responseMs: number };
        database: { status: string; responseMs: number | null };
      };
    };
  };

  assert.equal(json.success, true);
  assert.ok(['OPERATIONAL', 'DEGRADED'].includes(json.data.status));
  assert.equal(json.data.service, 'hi-tech-college-portal');
  assert.equal(typeof json.data.checkedAt, 'string');
  assert.equal(typeof json.data.uptimeSeconds, 'number');
  assert.equal(typeof json.data.checks.api.responseMs, 'number');
  assert.ok(['CONNECTED', 'DISCONNECTED', 'NOT_CONFIGURED'].includes(json.data.checks.database.status));

  // Verify no database credentials, connection strings, or stack traces leak
  const lower = rawText.toLowerCase();
  assert.equal(lower.includes('password'), false);
  assert.equal(lower.includes('connectionstring'), false);
  assert.equal(lower.includes('sql_host'), false);
  assert.equal(lower.includes('stack'), false);
});

test('AdminDashboard SSR renders OPERATIONAL and DEGRADED system health plus registration summary cleanly', () => {
  const baseSummary = {
    generatedAt: '2026-12-30T10:00:00.000Z',
    campusScope: 'All Campuses',
    metrics: {
      totalStudents: 210,
      totalStaff: 28,
      totalCampuses: 3,
      totalDepartments: 8,
      pendingInvitations: 3,
      pendingWorkflows: 4,
    },
    recentActivities: [],
  };

  const operationalHtml = renderToStaticMarkup(
    React.createElement(AdminDashboard, {
      displayName: 'Grace Muthoni',
      onNavigate: () => {},
      initialSummary: baseSummary,
      initialSystemHealth: {
        status: 'OPERATIONAL',
        service: 'hi-tech-college-portal',
        checkedAt: '2026-12-30T10:00:00.000Z',
        uptimeSeconds: 90_060,
        checks: {
          api: { status: 'OPERATIONAL', responseMs: 14 },
          database: { status: 'CONNECTED', responseMs: 9 },
        },
      },
      initialRegistrationSummary: {
        total: 42,
        drafts: 5,
        pendingApproval: 8,
        approvedAwaitingInvite: 4,
        invitedPendingActivation: 6,
        activated: 17,
        suspendedOrRejected: 2,
        duplicateAlerts: 1,
      },
    })
  );

  assert.ok(operationalHtml.includes('OPERATIONAL'));
  assert.ok(operationalHtml.includes('CONNECTED'));
  assert.ok(operationalHtml.includes('14 ms'));
  assert.ok(operationalHtml.includes('9 ms'));
  assert.ok(operationalHtml.includes('1d 1h 1m'));
  assert.ok(operationalHtml.includes('User registration &amp; onboarding'));
  assert.ok(operationalHtml.includes('Duplicate alerts'));
  assert.ok(operationalHtml.includes('Website media library'));
  assertCleanMarkup(operationalHtml, 'AdminDashboard OPERATIONAL');

  const degradedHtml = renderToStaticMarkup(
    React.createElement(AdminDashboard, {
      displayName: 'Grace Muthoni',
      initialSummary: baseSummary,
      initialSystemHealth: {
        status: 'DEGRADED',
        service: 'hi-tech-college-portal',
        checkedAt: '2026-12-30T10:00:00.000Z',
        uptimeSeconds: 180,
        checks: {
          api: { status: 'OPERATIONAL', responseMs: 22 },
          database: { status: 'DISCONNECTED', responseMs: null },
        },
      },
    })
  );

  assert.ok(degradedHtml.includes('DEGRADED'));
  assert.ok(degradedHtml.includes('DISCONNECTED'));
  assert.ok(degradedHtml.includes('3m'));
  assert.equal(degradedHtml.includes('User registration &amp; onboarding'), false);
  assertCleanMarkup(degradedHtml, 'AdminDashboard DEGRADED');
});

test('ContentMediaPicker SSR renders empty and populated states safely', () => {
  const emptyHtml = renderToStaticMarkup(
    React.createElement(ContentMediaPicker, {
      selectedIds: [],
      onSelect: () => {},
      initialAssets: [],
      initialFolders: [],
    })
  );
  assert.ok(emptyHtml.includes('No media assets match your current filters.'));
  assertCleanMarkup(emptyHtml, 'ContentMediaPicker empty');

  const populatedHtml = renderToStaticMarkup(
    React.createElement(ContentMediaPicker, {
      selectedIds: ['asset-1'],
      onSelect: () => {},
      onRemove: () => {},
      initialFolders: [
        {
          id: 'fld-1',
          key: 'campus',
          name: 'Campus Photos',
          description: '',
          isSystem: true,
          assetCount: 2,
          createdAt: '2026-12-01T00:00:00.000Z',
        },
      ],
      initialAssets: [
        {
          id: 'asset-1',
          title: 'Main Campus Aerial',
          description: '',
          category: 'Campus',
          kind: 'IMAGE',
          folderId: 'fld-1',
          folderKey: 'campus',
          tags: ['campus', 'hero'],
          placement: 'homepage',
          coverImageUrl: null,
          visibility: 'PUBLIC',
          allowDownload: false,
          status: 'PUBLISHED',
          seoTitle: '',
          seoDescription: '',
          scheduledPublishAt: null,
          publishedAt: '2026-12-20T00:00:00.000Z',
          approvedAt: '2026-12-20T00:00:00.000Z',
          approvedByName: 'Admin',
          archivedAt: null,
          reviewNote: null,
          currentVersion: 1,
          originalFileName: 'campus-aerial.jpg',
          mimeType: 'image/jpeg',
          extension: 'jpg',
          sizeBytes: 245760,
          checksumSha256: 'abc',
          scanStatus: 'VERIFIED_CLEAN',
          scanSummary: 'Clean',
          viewsCount: 12,
          downloadCount: 0,
          updatedByName: 'Admin',
          createdAt: '2026-12-20T00:00:00.000Z',
          updatedAt: '2026-12-20T00:00:00.000Z',
          previewUrl: '/api/website/media/asset-1/preview',
          publicViewUrl: '/api/website/media/public/asset-1/view',
          publicDownloadUrl: null,
          versions: [],
        },
        {
          id: 'asset-2',
          title: 'Unsafe Preview Test',
          description: '',
          category: 'Campus',
          kind: 'IMAGE',
          folderId: 'fld-1',
          folderKey: 'campus',
          tags: [],
          placement: 'homepage',
          coverImageUrl: null,
          visibility: 'PUBLIC',
          allowDownload: false,
          status: 'PUBLISHED',
          seoTitle: '',
          seoDescription: '',
          scheduledPublishAt: null,
          publishedAt: '2026-12-20T00:00:00.000Z',
          approvedAt: '2026-12-20T00:00:00.000Z',
          approvedByName: 'Admin',
          archivedAt: null,
          reviewNote: null,
          currentVersion: 1,
          originalFileName: 'unsafe.jpg',
          mimeType: 'image/jpeg',
          extension: 'jpg',
          sizeBytes: 1024,
          checksumSha256: 'def',
          scanStatus: 'VERIFIED_CLEAN',
          scanSummary: 'Clean',
          viewsCount: 0,
          downloadCount: 0,
          updatedByName: 'Admin',
          createdAt: '2026-12-20T00:00:00.000Z',
          updatedAt: '2026-12-20T00:00:00.000Z',
          previewUrl: 'javascript:alert(1)',
          publicViewUrl: 'javascript:alert(1)',
          publicDownloadUrl: null,
          versions: [],
        },
      ],
    })
  );

  assert.ok(populatedHtml.includes('Main Campus Aerial'));
  assert.ok(populatedHtml.includes('aria-pressed="true"'));
  assert.ok(populatedHtml.includes('/api/website/media/public/asset-1/view'));
  assert.equal(populatedHtml.includes('javascript:alert(1)'), false);
  assert.ok(populatedHtml.includes('1 asset(s) selected'));
  assertCleanMarkup(populatedHtml, 'ContentMediaPicker populated');
});
