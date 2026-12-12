import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import { registerHooks } from 'node:module';
import path from 'node:path';
import test, { after, before } from 'node:test';
import express from 'express';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { eq } from 'drizzle-orm';

registerHooks({
  load(url, context, nextLoad) {
    if (/\.(css|jpg|jpeg|png|webp|svg|woff|woff2)$/i.test(url)) {
      return { format: 'module', shortCircuit: true, source: 'export default {};' };
    }
        const cleanUrl = url.split(/[?#]/)[0];
    if (/\.(css|jpg|jpeg|png|gif|webp|svg|woff|woff2|ttf|otf|mp4|webm|avif|ico)$/i.test(cleanUrl)) {
      return { format: 'module', shortCircuit: true, source: 'export default {};' };
    }
    if (cleanUrl.startsWith('file://')) {
      const ext = cleanUrl.split('.').pop()?.toLowerCase() ?? '';
      if (ext === 'ts' || ext === 'tsx' || ext === 'mts' || ext === 'cts') {
        return nextLoad(url, context);
      }
      const source = fs.readFileSync(new URL(cleanUrl), 'utf8');
      const format =
        ext === 'json'
          ? 'json'
          : ext === 'cjs'
            ? 'commonjs'
            : ext === 'mjs' || ext === 'js'
              ? /^\s*(import|export)\s/m.test(source)
                ? 'module'
                : 'commonjs'
              : 'module';
      return { format, shortCircuit: true, source };
    }
    return nextLoad(url, context);
  },
});

function installMemoryStorage(): void {
  const store = new Map<string, string>();
  (globalThis as unknown as { localStorage: Storage }).localStorage = {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

installMemoryStorage();

const dbFilePath = path.join(process.cwd(), '.data', 'hitech-portal-db.json');
const hadExistingDbFile = fs.existsSync(dbFilePath);
const originalDbFileContents = hadExistingDbFile ? fs.readFileSync(dbFilePath, 'utf8') : null;

const { db, isPostgresConfigured } = await import('../src/db/index.ts');
const { userSessions, users } = await import('../src/db/schema.ts');
const { getDb, saveDb } = await import('../server/data/store.ts');
const { hashTokenSha256 } = await import('../server/lib/crypto.ts');
const {
  PORTAL_SESSION_COOKIE_NAME,
  SESSION_COOKIE_NAME,
  createSessionToken,
} = await import('../server/middleware/auth.ts');
const { ROLE_TO_STAFF_PERMISSIONS } = await import('../server/modules/staff/staff.permissions.ts');
const { default: navigationRoutes } = await import('../server/modules/portal/navigation.routes.ts');
const {
  buildPermittedNavigationTree,
  createDefaultUserUiPreferences,
  isPathSafeForPortal,
} = await import('../src/config/navigationTree.ts');
const { STAFF_ACCOUNTS } = await import('../src/config/staff-navigation.ts');
const { getPortalShellConfig } = await import('../src/config/portalShellConfigs.ts');
const { PortalShellProvider } = await import('../src/context/PortalShellContext.tsx');
const { ThemeProvider } = await import('../src/context/ThemeContext.tsx');
const { default: CommandPaletteModal } = await import('../src/components/CommandPaletteModal.tsx');
const { default: UserPortalShell } = await import('../src/components/UserPortalShell.tsx');
const { default: StaffSidebar } = await import('../src/modules/staff/StaffSidebar.tsx');
const { default: StaffHeader } = await import('../src/modules/staff/StaffHeader.tsx');
const { default: StaffAdminNavigationPage } = await import(
  '../src/modules/staff/StaffAdminNavigationPage.tsx'
);
const { default: StaffDashboardRouter } = await import(
  '../src/modules/staff/StaffDashboardRouter.tsx'
);

let server: http.Server;
let baseUrl = '';
const createdPgSessionIds: string[] = [];
const createdPgUserIds: number[] = [];

function staffCookie(userId: string, role: keyof typeof ROLE_TO_STAFF_PERMISSIONS): string {
  const token = createSessionToken({ userId, role, iat: Date.now() });
  return `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`;
}

async function createExtendedRolePortalCookie(primaryRole: string, uid: string): Promise<string | null> {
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
        fullName: `Test ${primaryRole}`,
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

  const rawToken = `nav-test-${crypto.randomBytes(12).toString('hex')}`;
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
  assert.equal(html.includes('animate-pulse'), false, `${label}: must not contain animate-pulse`);
  assert.equal(html.includes('border-l-4'), false, `${label}: must not contain border-l-4`);
  assert.equal(/\sstyle="/i.test(html), false, `${label}: must not contain inline style="..."`);
}

before(async () => {
  const app = express();
  app.use(express.json());
  app.use('/api/portal/navigation', navigationRoutes);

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

  if (hadExistingDbFile && originalDbFileContents !== null) {
    fs.writeFileSync(dbFilePath, originalDbFileContents, 'utf8');
  } else if (!hadExistingDbFile && fs.existsSync(dbFilePath)) {
    fs.unlinkSync(dbFilePath);
  }
});

test('unauthenticated requests to /api/portal/navigation* fail closed with HTTP 401', async () => {
  const checks: Array<{ method: string; endpoint: string }> = [
    { method: 'GET', endpoint: '/api/portal/navigation' },
    { method: 'GET', endpoint: '/api/portal/navigation/indicators' },
    { method: 'GET', endpoint: '/api/portal/navigation/preferences' },
    { method: 'PUT', endpoint: '/api/portal/navigation/preferences' },
    { method: 'POST', endpoint: '/api/portal/navigation/recent' },
    { method: 'POST', endpoint: '/api/portal/navigation/extend-session' },
    { method: 'GET', endpoint: '/api/portal/navigation/admin' },
    { method: 'PUT', endpoint: '/api/portal/navigation/admin' },
    { method: 'GET', endpoint: '/api/portal/navigation/system-config' },
    { method: 'PUT', endpoint: '/api/portal/navigation/system-config' },
    { method: 'GET', endpoint: '/api/portal/navigation/calendar-feed' },
    { method: 'GET', endpoint: '/api/portal/navigation/approvals-feed' },
  ];

  for (const c of checks) {
    const res = await fetch(`${baseUrl}${c.endpoint}`, { method: c.method });
    assert.equal(res.status, 401, `${c.method} ${c.endpoint} must return 401`);
  }
});

test('navigation tree isolates SUPER_ADMIN, CASHIER, and LECTURER strictly by role & permissions', () => {
  const adminPerms = [...ROLE_TO_STAFF_PERMISSIONS.ADMIN];
  const superAdminTree = buildPermittedNavigationTree({
    role: 'ADMIN',
    actualRole: 'SUPER_ADMIN',
    permissions: adminPerms,
  });
  const superPaths = new Set(superAdminTree.items.map((i) => i.path));
  assert.equal(superPaths.has('/staff/admin/platform'), true);
  assert.equal(superPaths.has('/staff/admin/navigation'), true);
  assert.equal(superPaths.has('/staff/admin/users'), true);
  assert.equal(superPaths.has('/staff/admin/audit'), true);
  assert.equal(superPaths.has('/staff/sis'), false, 'SUPER_ADMIN must not see SIS student records');
  assert.equal(superPaths.has('/staff/module/finance'), false, 'SUPER_ADMIN must not see Finance ledger');
  assert.equal(superPaths.has('/staff/module/hr'), false, 'SUPER_ADMIN must not see HR files');
  assert.equal(superPaths.has('/staff/module/lecturer'), false, 'SUPER_ADMIN must not see Teaching');
  assert.equal(superPaths.has('/staff/invigilator'), false, 'SUPER_ADMIN must not see Invigilator ops');
  assert.equal(superPaths.has('/staff/admin/question-bank'), false, 'SUPER_ADMIN must not see Question Bank');
  assert.equal(superAdminTree.defaultLandingPath, '/staff/admin/platform');

  const cashierTree = buildPermittedNavigationTree({
    role: 'FINANCE_OFFICER',
    actualRole: 'CASHIER',
    permissions: [...ROLE_TO_STAFF_PERMISSIONS.FINANCE_OFFICER],
  });
  const cashierPaths = new Set(cashierTree.items.map((i) => i.path));
  assert.equal(cashierPaths.has('/staff/finance/cashier'), true);
  assert.equal(cashierPaths.has('/staff/finance/accounting'), false, 'CASHIER must not access Accounting Journals');
  assert.equal(cashierPaths.has('/staff/module/finance'), false, 'CASHIER must not access general Finance/M-Pesa reconciliation');

  const lecturerTree = buildPermittedNavigationTree({
    role: 'LECTURER',
    actualRole: 'LECTURER',
    permissions: [...ROLE_TO_STAFF_PERMISSIONS.LECTURER],
  });
  const lecturerPaths = new Set(lecturerTree.items.map((i) => i.path));
  assert.equal(lecturerPaths.has('/staff/module/lecturer'), true);
  assert.equal(lecturerPaths.has('/staff/calendar'), true);
  assert.equal(lecturerPaths.has('/staff/approvals'), true);
  assert.equal(lecturerPaths.has('/staff/admin/users'), false);
  assert.equal(lecturerPaths.has('/staff/admin/navigation'), false);
  assert.equal(lecturerPaths.has('/staff/module/finance'), false);

  assert.equal(isPathSafeForPortal('/staff/dashboard'), true);
  assert.equal(isPathSafeForPortal('/portal/student'), true);
  assert.equal(isPathSafeForPortal('javascript:alert(1)'), false);
  assert.equal(isPathSafeForPortal('https://evil.example/staff'), false);
  assert.equal(isPathSafeForPortal('//evil.example/staff'), false);
});

test('API enforces privilege boundaries, validates preferences, tracks recent/session, and logs menu customization audit trail', async () => {
  const store = getDb();
  const adminAcc = store.staffAccounts.find((s) => s.role === 'ADMIN')!;
  const lecturerAcc = store.staffAccounts.find((s) => s.role === 'LECTURER')!;
  const financeAcc = store.staffAccounts.find((s) => s.role === 'FINANCE_OFFICER')!;

  const adminCookie = staffCookie(adminAcc.id, 'ADMIN');
  const lecturerCookie = staffCookie(lecturerAcc.id, 'LECTURER');
  const financeCookie = staffCookie(financeAcc.id, 'FINANCE_OFFICER');

  // 1. Lecturer navigation fetch returns strictly scoped groups + items
  const lecNavRes = await fetch(`${baseUrl}/api/portal/navigation`, {
    headers: { cookie: lecturerCookie },
  });
  assert.equal(lecNavRes.status, 200);
  const lecNavJson = (await lecNavRes.json()) as {
    success: boolean;
    data: { items: Array<{ path: string }>; groups: Array<{ id: string }>; defaultLandingPath: string };
  };
  assert.equal(lecNavJson.success, true);
  assert.ok(lecNavJson.data.items.some((i) => i.path === '/staff/module/lecturer'));
  assert.equal(lecNavJson.data.items.some((i) => i.path === '/staff/admin/users'), false);

  // 2. Privilege escalation attempts by LECTURER & FINANCE_OFFICER return HTTP 403
  for (const forbiddenReq of [
    { method: 'GET', path: '/api/portal/navigation/admin', cookie: lecturerCookie },
    { method: 'PUT', path: '/api/portal/navigation/admin', cookie: lecturerCookie },
    { method: 'GET', path: '/api/portal/navigation/system-config', cookie: lecturerCookie },
    { method: 'PUT', path: '/api/portal/navigation/system-config', cookie: lecturerCookie },
    { method: 'PUT', path: '/api/portal/navigation/admin', cookie: financeCookie },
    { method: 'PUT', path: '/api/portal/navigation/system-config', cookie: financeCookie },
  ]) {
    const res = await fetch(`${baseUrl}${forbiddenReq.path}`, {
      method: forbiddenReq.method,
      headers: { cookie: forbiddenReq.cookie, 'Content-Type': 'application/json' },
      body: forbiddenReq.method === 'PUT' ? JSON.stringify({}) : undefined,
    });
    assert.equal(
      res.status,
      403,
      `${forbiddenReq.method} ${forbiddenReq.path} must forbid unprivileged actor`
    );
  }

  // 3. Unsafe redirect paths in preferences fail closed with 400
  for (const unsafePath of ['javascript:alert(1)', 'https://phish.test', '//evil.test/foo', '/outside']) {
    const badLandingRes = await fetch(`${baseUrl}/api/portal/navigation/preferences`, {
      method: 'PUT',
      headers: { cookie: lecturerCookie, 'Content-Type': 'application/json' },
      body: JSON.stringify({ defaultLandingPath: unsafePath }),
    });
    assert.equal(badLandingRes.status, 400);

    const badFavRes = await fetch(`${baseUrl}/api/portal/navigation/preferences`, {
      method: 'PUT',
      headers: { cookie: lecturerCookie, 'Content-Type': 'application/json' },
      body: JSON.stringify({ favorites: [unsafePath] }),
    });
    assert.equal(badFavRes.status, 400);
  }

  // 4. Valid UI preference save & retrieval
  const savePrefRes = await fetch(`${baseUrl}/api/portal/navigation/preferences`, {
    method: 'PUT',
    headers: { cookie: lecturerCookie, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      sidebarCollapsed: true,
      sidebarWidth: 'wide',
      density: 'compact',
      language: 'sw',
      defaultLandingPath: '/staff/tasks',
      favorites: ['/staff/tasks', '/staff/calendar'],
      hiddenWidgets: ['activity'],
      widgetOrder: ['workflow_indicators', 'stats', 'performance_chart', 'tasks', 'calendar', 'approvals', 'documents', 'quick_actions', 'activity'],
    }),
  });
  assert.equal(savePrefRes.status, 200);
  const savePrefJson = (await savePrefRes.json()) as {
    success: boolean;
    data: { sidebarCollapsed: boolean; sidebarWidth: string; language: string; hiddenWidgets: string[] };
  };
  assert.equal(savePrefJson.data.sidebarCollapsed, true);
  assert.equal(savePrefJson.data.sidebarWidth, 'wide');
  assert.equal(savePrefJson.data.language, 'sw');
  assert.deepEqual(savePrefJson.data.hiddenWidgets, ['activity']);

  // 5. Recent pages tracking + session extension
  const recentRes = await fetch(`${baseUrl}/api/portal/navigation/recent`, {
    method: 'POST',
    headers: { cookie: lecturerCookie, 'Content-Type': 'application/json' },
    body: JSON.stringify({ path: '/staff/module/lecturer', label: 'Teaching Workspace' }),
  });
  assert.equal(recentRes.status, 200);
  const recentJson = (await recentRes.json()) as { data: Array<{ path: string }> };
  assert.equal(recentJson.data[0]?.path, '/staff/module/lecturer');

  const extRes = await fetch(`${baseUrl}/api/portal/navigation/extend-session`, {
    method: 'POST',
    headers: { cookie: lecturerCookie },
  });
  assert.equal(extRes.status, 200);
  const extJson = (await extRes.json()) as { data: { extended: boolean; expiresAt: string } };
  assert.equal(extJson.data.extended, true);
  assert.ok(Date.parse(extJson.data.expiresAt) > Date.now());

  // 6. Admin menu customization updates navigation tree & records audit log
  const updateNavRes = await fetch(`${baseUrl}/api/portal/navigation/admin`, {
    method: 'PUT',
    headers: { cookie: adminCookie, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      disabledPathsByRole: { LECTURER: ['/staff/messages'] },
      labelOverrides: { '/staff/tasks': 'Lecturer Action Queue' },
      defaultLandingByRole: { LECTURER: '/staff/module/lecturer' },
    }),
  });
  assert.equal(updateNavRes.status, 200);
  const updateNavJson = (await updateNavRes.json()) as {
    data: { auditLogs: Array<{ action: string; actorId: string }> };
  };
  assert.equal(updateNavJson.data.auditLogs[0]?.action, 'MENU_CUSTOMIZATION_UPDATED');

  const updatedLecNavRes = await fetch(`${baseUrl}/api/portal/navigation`, {
    headers: { cookie: lecturerCookie },
  });
  const updatedLecNavJson = (await updatedLecNavRes.json()) as {
    data: { items: Array<{ path: string; label: string }>; defaultLandingPath: string };
  };
  assert.equal(updatedLecNavJson.data.items.some((i) => i.path === '/staff/messages'), false);
  assert.equal(
    updatedLecNavJson.data.items.find((i) => i.path === '/staff/tasks')?.label,
    'Lecturer Action Queue'
  );
  assert.equal(updatedLecNavJson.data.defaultLandingPath, '/staff/module/lecturer');

  // 7. System governance update + feeds
  const sysUpdateRes = await fetch(`${baseUrl}/api/portal/navigation/system-config`, {
    method: 'PUT',
    headers: { cookie: adminCookie, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      maintenanceMode: true,
      maintenanceMessage: 'Database backup window 23:00 EAT',
      dataRetentionDays: 3650,
    }),
  });
  assert.equal(sysUpdateRes.status, 200);

  const calRes = await fetch(`${baseUrl}/api/portal/navigation/calendar-feed`, {
    headers: { cookie: adminCookie },
  });
  assert.equal(calRes.status, 200);
  const appRes = await fetch(`${baseUrl}/api/portal/navigation/approvals-feed`, {
    headers: { cookie: adminCookie },
  });
  assert.equal(appRes.status, 200);

  // Optional PG extended role test if PG is live
  const superPortalCookie = await createExtendedRolePortalCookie(
    'SUPER_ADMIN',
    `sup-${Date.now()}`
  );
  if (superPortalCookie) {
    const supNavRes = await fetch(`${baseUrl}/api/portal/navigation`, {
      headers: { cookie: superPortalCookie },
    });
    assert.equal(supNavRes.status, 200);
    const supJson = (await supNavRes.json()) as {
      data: { actualRole: string; items: Array<{ path: string }>; defaultLandingPath: string };
    };
    assert.equal(supJson.data.actualRole, 'SUPER_ADMIN');
    assert.equal(supJson.data.defaultLandingPath, '/staff/admin/platform');
    assert.equal(supJson.data.items.some((i) => i.path === '/staff/sis'), false);
  }
});

test('SSR rendering of navigation shell, command palette, admin nav editor, and role guard is clean without anti-patterns', () => {
  const adminAccount = STAFF_ACCOUNTS.ADMIN;
  const lecturerAccount = STAFF_ACCOUNTS.LECTURER;
  const tree = buildPermittedNavigationTree({
    role: 'ADMIN',
    actualRole: 'ADMIN',
    permissions: adminAccount.permissions,
  });
  const prefs = createDefaultUserUiPreferences(adminAccount.id);

  const sidebarHtml = renderToStaticMarkup(
    React.createElement(StaffSidebar, {
      role: 'ADMIN',
      actualRole: 'ADMIN',
      activePath: '/staff/dashboard',
      onNavigate: () => {},
      mobileOpen: false,
      onCloseMobile: () => {},
      permissions: adminAccount.permissions,
      groups: tree.groups,
      badgesByPath: { '/staff/tasks': 3, '/staff/approvals': 2 },
      favorites: ['/staff/dashboard', '/staff/tasks'],
      recentPages: [{ path: '/staff/calendar', label: 'Institutional Calendar', visitedAt: new Date().toISOString() }],
      expandedGroups: ['dashboard', 'workspace', 'administration'],
      language: 'sw',
      sidebarWidth: 'wide',
      onToggleGroup: () => {},
      onToggleFavorite: () => {},
    })
  );
  assert.ok(sidebarHtml.includes('HI-TECH COLLEGE'));
  assert.ok(sidebarHtml.includes('Zilizopendelewa'));
  assert.ok(sidebarHtml.includes('Zilizotembelewa Hivi Karibuni'));
  assertCleanMarkup(sidebarHtml, 'StaffSidebar');

  const headerHtml = renderToStaticMarkup(
    React.createElement(ThemeProvider, {
      children: React.createElement(StaffHeader, {
        staffName: adminAccount.fullName,
        staffRole: 'ADMIN',
        actualRole: 'SUPER_ADMIN',
        activePath: '/staff/admin/platform',
        activeCampus: 'Nairobi Main Campus',
        allowedCampuses: adminAccount.allowedCampuses,
        permissions: adminAccount.permissions,
        permittedItems: tree.items,
        badgesByPath: { '/staff/approvals': 4 },
        language: 'en',
        sessionExpiresAt: new Date(Date.now() + 5 * 60_000).toISOString(),
        sessionWarningMinutes: 15,
        maintenanceMode: true,
        maintenanceMessage: 'Planned maintenance window active.',
        sidebarCollapsed: false,
        onToggleCollapse: () => {},
        onCampusChange: () => {},
        onLanguageChange: () => {},
        onExtendSession: async () => {},
        onOpenCommandPalette: () => {},
        onMenuClick: () => {},
        onNavigate: () => {},
        onRequestLogout: () => {},
      }),
    })
  );
  assert.ok(headerHtml.includes('Planned maintenance window active.'));
  assert.ok(headerHtml.includes('Extend Session'));
  assert.ok(headerHtml.includes('Quick Create'));
  assertCleanMarkup(headerHtml, 'StaffHeader');

  const paletteHtml = renderToStaticMarkup(
    React.createElement(CommandPaletteModal, {
      isOpen: true,
      onClose: () => {},
      items: [
        {
          id: 'p1',
          label: 'Platform Configuration & Flags',
          description: 'Maintenance mode and feature flags',
          category: 'ADMINISTRATION',
          isFavorite: true,
          badgeCount: 1,
          onSelect: () => {},
        },
      ],
    })
  );
  assert.ok(paletteHtml.includes('Platform Configuration &amp; Flags'));
  assertCleanMarkup(paletteHtml, 'CommandPaletteModal');

  const navAdminHtml = renderToStaticMarkup(
    React.createElement(StaffAdminNavigationPage, {
      user: adminAccount,
      onBack: () => {},
    })
  );
  assert.ok(navAdminHtml.includes('Menu &amp; Navigation Administration'));
  assert.ok(navAdminHtml.includes('Navigation Administration Audit Log'));
  assertCleanMarkup(navAdminHtml, 'StaffAdminNavigationPage');

  // SuperAdmin manually routed to /staff/sis is denied
  const superAdminSisHtml = renderToStaticMarkup(
    React.createElement(StaffDashboardRouter, {
      role: 'ADMIN',
      actualRole: 'SUPER_ADMIN',
      user: adminAccount,
      activePath: '/staff/sis',
      activeCampus: 'Nairobi Main Campus',
      preferences: prefs,
      permittedItems: tree.items,
      onNavigate: () => {},
    })
  );
  assert.ok(superAdminSisHtml.includes('Access denied') || superAdminSisHtml.includes('does not have authorization'));
  assertCleanMarkup(superAdminSisHtml, 'StaffDashboardRouter SUPER_ADMIN SIS Guard');

  // Lecturer opening /staff/admin/navigation is denied
  const lecNavAdminHtml = renderToStaticMarkup(
    React.createElement(StaffDashboardRouter, {
      role: 'LECTURER',
      actualRole: 'LECTURER',
      user: lecturerAccount,
      activePath: '/staff/admin/navigation',
      activeCampus: 'Nairobi Main Campus',
      onNavigate: () => {},
    })
  );
  assert.ok(lecNavAdminHtml.includes('requires Administrator or Super Administrator privileges'));
  assertCleanMarkup(lecNavAdminHtml, 'StaffDashboardRouter LECTURER Nav Admin Guard');

  // User portal shell renders clean without border-l-4 / animate-pulse / inline styles
  const shellConfig = getPortalShellConfig('registrar');
  const userShellHtml = renderToStaticMarkup(
    React.createElement(ThemeProvider, {
      children: React.createElement(PortalShellProvider, {
        currentRole: 'registrar',
        children: React.createElement(UserPortalShell, {
          config: shellConfig,
          onSwitchPortal: () => {},
          onLogout: () => {},
          children: React.createElement('div', null, 'Portal Workspace Body'),
        }),
      }),
    })
  );
  assert.ok(userShellHtml.includes('Academic Registrar Dashboard'));
  assert.ok(userShellHtml.includes('Channel Alerts'));
  assertCleanMarkup(userShellHtml, 'UserPortalShell');
});
