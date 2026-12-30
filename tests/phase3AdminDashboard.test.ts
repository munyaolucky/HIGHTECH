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
const { getDb } = await import('../server/data/store.ts');
const { PORTAL_SESSION_COOKIE_NAME } = await import('../server/middleware/auth.ts');
const { default: staffRoutes } = await import('../server/modules/staff/staff.routes.ts');
const { staffService } = await import('../server/modules/staff/staff.service.ts');
const { default: AdminDashboard } = await import('../src/modules/portal/AdminDashboard.tsx');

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
        fullName: `Phase3 Test ${primaryRole}`,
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

  const rawToken = `p3-test-${crypto.randomBytes(12).toString('hex')}`;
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

test('GET /api/staff/admin/dashboard-summary returns 401 when unauthenticated', async () => {
  const res = await fetch(`${baseUrl}/api/staff/admin/dashboard-summary`);
  assert.equal(res.status, 401);
});

test('GET /api/staff/admin/dashboard-summary enforces 403 for LECTURER and returns scoped summary for ADMIN', async () => {
  const lecturerCookie = await createPortalCookie('LECTURER', `p3-lec-${Date.now()}`);
  const adminCookie = await createPortalCookie('ADMIN', `p3-adm-${Date.now()}`);
  if (!lecturerCookie || !adminCookie) return;

  const lecRes = await fetch(`${baseUrl}/api/staff/admin/dashboard-summary`, {
    headers: { cookie: lecturerCookie },
  });
  assert.equal(lecRes.status, 403);

  const admRes = await fetch(`${baseUrl}/api/staff/admin/dashboard-summary`, {
    headers: { cookie: adminCookie },
  });
  assert.equal(admRes.status, 200);

  const json = (await admRes.json()) as {
    success: boolean;
    data: {
      generatedAt: string;
      campusScope: string;
      metrics: {
        totalStudents: number;
        totalStaff: number;
        totalCampuses: number;
        totalDepartments: number;
        pendingInvitations: number;
        pendingWorkflows: number;
      };
      recentActivities: Array<{ id: string; action: string; description: string; createdAt: string }>;
    };
  };

  assert.equal(json.success, true);
  assert.equal(typeof json.data.generatedAt, 'string');
  assert.equal(typeof json.data.metrics.totalStudents, 'number');
  assert.equal(typeof json.data.metrics.totalStaff, 'number');
  assert.equal(typeof json.data.metrics.totalCampuses, 'number');
  assert.equal(typeof json.data.metrics.totalDepartments, 'number');
  assert.equal(typeof json.data.metrics.pendingInvitations, 'number');
  assert.equal(typeof json.data.metrics.pendingWorkflows, 'number');
  assert.equal('staffAccounts' in json.data, false, 'must not return full staffAccounts list');
  assert.equal('permissions' in json.data, false, 'must not return permission arrays');
});

test('getAdminDashboardSummary strictly enforces allowedCampuses scope (fail-closed)', () => {
  const db = getDb();
  const firstCampus = db.campuses[0];
  assert.ok(firstCampus, 'Expected at least one campus');

  const baseActor = {
    id: 'test-admin-scope',
    fullName: 'Scoped Admin',
    email: 'scoped.admin@hitech.ac.ke',
    employeeNumber: 'HTC/ADM/999',
    role: 'ADMIN' as const,
    roleTitle: 'Campus Administrator',
    department: 'Administration',
    departmentId: 'dept-admin',
    campus: firstCampus.name,
    campusId: firstCampus.id,
    phone: '',
    officeLocation: '',
    bio: '',
    restrictedFrom: [],
    permissions: ['staff.dashboard.view', 'users.view'],
    documentPermissions: [],
    registrationPermissions: [],
  };

  const unrestricted = staffService.getAdminDashboardSummary({
    ...baseActor,
    allowedCampuses: ['All Campuses'],
  });
  assert.equal(unrestricted.metrics.totalCampuses, db.campuses.length);
  assert.equal(unrestricted.metrics.totalStudents, db.studentAccounts.length);

  const singleCampus = staffService.getAdminDashboardSummary({
    ...baseActor,
    allowedCampuses: [firstCampus.name],
  });
  assert.equal(singleCampus.metrics.totalCampuses, 1);
  assert.equal(singleCampus.campusScope, firstCampus.name);
  assert.ok(singleCampus.metrics.totalStaff <= unrestricted.metrics.totalStaff);
  assert.ok(singleCampus.metrics.totalDepartments <= unrestricted.metrics.totalDepartments);

  const emptyScope = staffService.getAdminDashboardSummary({
    ...baseActor,
    allowedCampuses: [],
  });
  assert.equal(emptyScope.metrics.totalCampuses, 0);
  assert.equal(emptyScope.metrics.totalStudents, 0);
  assert.equal(emptyScope.metrics.totalStaff, 0);
  assert.equal(emptyScope.metrics.totalDepartments, 0);
  assert.equal(emptyScope.metrics.pendingInvitations, 0);
  assert.equal(emptyScope.metrics.pendingWorkflows, 0);
  assert.equal(emptyScope.recentActivities.length, 0);
});

test('AdminDashboard SSR renders clean empty and populated states without anti-patterns', () => {
  const emptyHtml = renderToStaticMarkup(
    React.createElement(AdminDashboard, {
      displayName: 'Grace Muthoni',
      initialSummary: {
        generatedAt: '2026-12-30T09:00:00.000Z',
        campusScope: 'Nairobi Main Campus',
        metrics: {
          totalStudents: 0,
          totalStaff: 0,
          totalCampuses: 1,
          totalDepartments: 0,
          pendingInvitations: 0,
          pendingWorkflows: 0,
        },
        recentActivities: [],
      },
      initialStaffSummary: {
        staff: {
          fullName: 'Grace Muthoni',
          role: 'ADMIN',
          campus: 'Nairobi Main Campus',
          department: 'Administration',
        },
        statistics: [],
        tasks: [],
        activities: [],
      },
    })
  );
  assert.ok(emptyHtml.includes('Good day, Grace'));
  assert.ok(emptyHtml.includes('No recent activity is available'));
  assert.ok(emptyHtml.includes('You have no assigned tasks to display'));
  assertCleanMarkup(emptyHtml, 'AdminDashboard empty state');

  const populatedHtml = renderToStaticMarkup(
    React.createElement(AdminDashboard, {
      displayName: 'Grace Muthoni',
      onNavigate: () => {},
      initialSummary: {
        generatedAt: '2026-12-30T09:00:00.000Z',
        campusScope: 'All Campuses',
        metrics: {
          totalStudents: 124,
          totalStaff: 18,
          totalCampuses: 3,
          totalDepartments: 7,
          pendingInvitations: 2,
          pendingWorkflows: 5,
        },
        recentActivities: [
          {
            id: 'act-1',
            action: 'STAFF_INVITED',
            description: 'Invited lecturer to Computing Department.',
            createdAt: '2026-12-30T08:30:00.000Z',
          },
        ],
      },
      initialStaffSummary: {
        staff: {
          fullName: 'Grace Muthoni',
          role: 'ADMIN',
          campus: 'Nairobi Main Campus',
          department: 'Administration',
        },
        statistics: [],
        tasks: [
          {
            id: 'tsk-1',
            title: 'Review pending staff access change',
            description: 'Approve campus transfer request.',
            status: 'IN_PROGRESS',
            dueAt: '2026-12-31T10:00:00.000Z',
          },
        ],
        activities: [],
      },
    })
  );
  assert.ok(populatedHtml.includes('124'));
  assert.ok(populatedHtml.includes('Invited lecturer to Computing Department.'));
  assert.ok(populatedHtml.includes('Review pending staff access change'));
  assert.ok(populatedHtml.includes('IN PROGRESS'));
  assertCleanMarkup(populatedHtml, 'AdminDashboard populated state');
});
