import { Router, type Request, type Response } from 'express';
import { and, eq, isNull } from 'drizzle-orm';
import { db, isPostgresConfigured } from '../../../src/db/index.ts';
import { notifications, userSessions } from '../../../src/db/schema.ts';
import {
  buildPermittedNavigationTree,
  createDefaultNavigationAdminConfig,
  createDefaultPlatformSystemConfig,
  createDefaultUserUiPreferences,
  DEFAULT_WIDGET_ORDER,
  hasPermissionOrBackendAlias,
  isPathSafeForPortal,
  MASTER_NAV_NODES,
  NAV_GROUPS,
  type DashboardWidgetId,
  type NavBadgeKey,
  type NavGroupId,
  type NavigationAdminConfig,
  type PlatformSystemConfig,
  type UserUiPreferences,
} from '../../../src/config/navigationTree.ts';
import { STAFF_ACCOUNTS, type StaffRole } from '../../../src/config/staff-navigation.ts';
import { getDb, saveDb, type PortalDatabase } from '../../data/store.ts';
import {
  requireAuth,
  requirePortalAuth,
  setSessionCookie,
  type AuthenticatedSessionUser,
  type PortalSessionContext,
} from '../../middleware/auth.ts';

const router = Router();

const VALID_GROUPS = new Set<NavGroupId>(NAV_GROUPS.map((g) => g.id));
const VALID_WIDGETS = new Set<DashboardWidgetId>(DEFAULT_WIDGET_ORDER);
const EXTENDED_TO_BASE_STAFF_ROLE: Record<string, StaffRole> = {
  SUPER_ADMIN: 'ADMIN',
  DEPUTY_PRINCIPAL: 'PRINCIPAL',
  ACADEMIC_DEAN: 'REGISTRAR',
  FINANCE_MANAGER: 'FINANCE_OFFICER',
  ACCOUNTANT: 'FINANCE_OFFICER',
  CASHIER: 'FINANCE_OFFICER',
  TRAINER: 'LECTURER',
};

function resolveStaffRoleAndActual(
  staffUser?: AuthenticatedSessionUser,
  portalUser?: PortalSessionContext
): {
  staffRole: StaffRole | 'UNCONFIGURED';
  actualRole: string;
  userId: string;
  permissions: string[];
} {
  const actualRole = (
    portalUser?.primaryRole ??
    staffUser?.role ??
    'UNCONFIGURED'
  )
    .trim()
    .toUpperCase();

  let staffRole: StaffRole | 'UNCONFIGURED' = 'UNCONFIGURED';
  if (staffUser && staffUser.role !== 'UNCONFIGURED' && STAFF_ACCOUNTS[staffUser.role as StaffRole]) {
    staffRole = staffUser.role as StaffRole;
  } else if (STAFF_ACCOUNTS[actualRole as StaffRole]) {
    staffRole = actualRole as StaffRole;
  } else if (EXTENDED_TO_BASE_STAFF_ROLE[actualRole]) {
    staffRole = EXTENDED_TO_BASE_STAFF_ROLE[actualRole];
  }

  const permissions =
    staffUser?.permissions && staffUser.permissions.length > 0
      ? staffUser.permissions
      : staffRole !== 'UNCONFIGURED'
      ? STAFF_ACCOUNTS[staffRole].permissions
      : [];

  const userId = portalUser?.uid ?? staffUser?.id ?? 'anonymous';

  return {
    staffRole,
    actualRole,
    userId,
    permissions,
  };
}

function ensureNavStore(store: PortalDatabase): void {
  if (!store.navigationConfig) {
    store.navigationConfig = createDefaultNavigationAdminConfig();
  }
  if (!Array.isArray(store.navigationAuditLogs)) {
    store.navigationAuditLogs = [];
  }
  if (!store.userUiPreferences || typeof store.userUiPreferences !== 'object') {
    store.userUiPreferences = {};
  }
  if (!store.platformSystemConfig) {
    store.platformSystemConfig = createDefaultPlatformSystemConfig();
  }
}

function getOrCreateUserPrefs(store: PortalDatabase, userId: string): UserUiPreferences {
  ensureNavStore(store);
  const existing = store.userUiPreferences![userId];
  if (existing) {
    return {
      ...createDefaultUserUiPreferences(userId),
      ...existing,
      userId,
      favorites: Array.isArray(existing.favorites) ? existing.favorites : [],
      recentPages: Array.isArray(existing.recentPages) ? existing.recentPages : [],
      expandedGroups: Array.isArray(existing.expandedGroups) ? existing.expandedGroups : ['dashboard', 'workspace'],
      hiddenWidgets: Array.isArray(existing.hiddenWidgets) ? existing.hiddenWidgets : [],
      widgetOrder:
        Array.isArray(existing.widgetOrder) && existing.widgetOrder.length > 0
          ? existing.widgetOrder
          : [...DEFAULT_WIDGET_ORDER],
    };
  }
  const created = createDefaultUserUiPreferences(userId);
  store.userUiPreferences![userId] = created;
  return created;
}

function isNavAdminAuthorized(req: Request): boolean {
  const actualRole = (req.portalUser?.primaryRole ?? req.staffUser?.role ?? '').toUpperCase();
  const perms = req.staffUser?.permissions ?? [];
  return (
    actualRole === 'SUPER_ADMIN' ||
    actualRole === 'ADMIN' ||
    perms.includes('admin.users.manage') ||
    perms.includes('platform.config.manage')
  );
}

function isPlatformViewerAuthorized(req: Request): boolean {
  if (isNavAdminAuthorized(req)) return true;
  const actualRole = (req.portalUser?.primaryRole ?? req.staffUser?.role ?? '').toUpperCase();
  const perms = req.staffUser?.permissions ?? [];
  return (
    actualRole === 'PRINCIPAL' ||
    actualRole === 'IT_SUPPORT' ||
    actualRole === 'QUALITY_ASSURANCE' ||
    perms.includes('platform.baseline.read') ||
    perms.includes('platform.config.read')
  );
}

async function computeRoleScopedIndicators(req: Request): Promise<{
  counts: Record<NavBadgeKey, number>;
  badgesByPath: Record<string, number>;
}> {
  const store = getDb();
  const { staffRole, actualRole, userId, permissions } = resolveStaffRoleAndActual(
    req.staffUser,
    req.portalUser
  );
  const hasPerm = (p: string) => hasPermissionOrBackendAlias(permissions, p);
  const isSuperAdmin = actualRole === 'SUPER_ADMIN';

  let unreadNotifications = 0;
  if (req.portalUser?.pgUserId && isPostgresConfigured()) {
    try {
      const rows = await db
        .select({ id: notifications.id })
        .from(notifications)
        .where(
          and(
            eq(notifications.recipientUserId, req.portalUser.pgUserId),
            isNull(notifications.readAt)
          )
        );
      unreadNotifications = rows.length;
    } catch {
      unreadNotifications = 0;
    }
  }

  const todayIso = new Date().toISOString().slice(0, 10);
  const myTasks = store.tasks.filter(
    (t) =>
      (t.staffId === userId || t.assignedToId === userId || t.role === staffRole) &&
      t.status !== 'COMPLETED' &&
      t.status !== 'CANCELLED'
  );
  const pendingTasks = myTasks.length;
  const overdueTasks = myTasks.filter((t) => Boolean(t.dueAt && t.dueAt < todayIso)).length;

  const pendingDocuments =
    !isSuperAdmin && hasPerm('staff.documents.read')
      ? store.documents.filter(
          (d) =>
            (d.status === 'SUBMITTED' || d.status === 'UNDER_REVIEW') &&
            (staffRole === 'PRINCIPAL' ||
              staffRole === 'ADMIN' ||
              staffRole === 'REGISTRAR' ||
              staffRole === 'HOD' ||
              d.createdById === userId)
        ).length
      : 0;

  const pendingAdmissions =
    !isSuperAdmin && (hasPerm('registrar.admissions.manage') || hasPerm('admissions.applications.manage'))
      ? store.admissionApplications.filter(
          (a) => a.status === 'SUBMITTED' || a.status === 'UNDER_REVIEW'
        ).length
      : 0;

  const pendingRegistrations =
    !isSuperAdmin && hasPerm('staff.registration.view')
      ? store.registrations.filter(
          (r) => r.status === 'SUBMITTED' || r.status === 'UNDER_REVIEW'
        ).length
      : 0;

  const unmarkedScripts =
    !isSuperAdmin &&
    (hasPerm('exams.cbt.manage') || hasPerm('lecturer.assessments.manage') || hasPerm('hod.moderation.review'))
      ? store.secureExamSessions.filter(
          (s) =>
            (s.status === 'SUBMITTED' || s.status === 'EXPIRED') &&
            typeof s.totalMarksAwarded !== 'number'
        ).length
      : 0;

  const examIncidents =
    !isSuperAdmin && hasPerm('exams.invigilate.sessions')
      ? store.secureExamIncidents.filter((i) => i.status === 'OPEN' || i.status === 'UNDER_REVIEW').length
      : 0;

  const unreconciledPayments =
    !isSuperAdmin && hasPerm('finance.accounts.read')
      ? store.mpesaTransactions.filter((m) => m.status === 'PENDING').length +
        (store.financeReconciliationBatches ?? []).reduce((sum, b) => sum + b.mismatchCount, 0)
      : 0;

  const pendingLeave =
    !isSuperAdmin && (hasPerm('hr.leave.review') || hasPerm('hr.contracts.manage'))
      ? (store.hrState?.leaveRequests ?? []).filter((l) => l.status === 'SUBMITTED').length
      : 0;

  const unresolvedTickets = hasPerm('it.tickets.manage') || hasPerm('tech.faults.resolve')
    ? (store.supportState?.tickets ?? []).filter((t) => t.status === 'OPEN' || t.status === 'IN_PROGRESS').length
    : hasPerm('staff.support.access')
    ? (store.supportState?.tickets ?? []).filter(
        (t) =>
          (t.requesterName === req.staffUser?.fullName || t.requesterRole === staffRole) &&
          (t.status === 'OPEN' || t.status === 'IN_PROGRESS')
      ).length
    : 0;

  const workflowApprovalsCount =
    hasPerm('admin.workflows.approve') || hasPerm('principal.approvals.manage')
      ? store.approvalWorkflows.filter((w) => w.status === 'PENDING').length
      : 0;

  const pendingApprovals = workflowApprovalsCount + pendingDocuments + pendingLeave;

  const counts: Record<NavBadgeKey, number> = {
    unreadNotifications,
    pendingTasks,
    overdueTasks,
    pendingApprovals,
    pendingAdmissions,
    pendingRegistrations,
    pendingDocuments,
    unmarkedScripts,
    examIncidents,
    unreconciledPayments,
    pendingLeave,
    unresolvedTickets,
  };

  const badgesByPath: Record<string, number> = {};
  for (const node of MASTER_NAV_NODES) {
    if (node.badgeKey && counts[node.badgeKey] > 0) {
      badgesByPath[node.path] = counts[node.badgeKey];
    }
  }

  return { counts, badgesByPath };
}

// ----------------------------------------------------------------------------
// 1. GET /api/portal/navigation
// ----------------------------------------------------------------------------
router.get('/', requirePortalAuth, async (req: Request, res: Response) => {
  try {
    const store = getDb();
    ensureNavStore(store);

    const { staffRole, actualRole, userId, permissions } = resolveStaffRoleAndActual(
      req.staffUser,
      req.portalUser
    );
    const prefs = getOrCreateUserPrefs(store, userId);

    const tree = buildPermittedNavigationTree({
      role: staffRole,
      actualRole,
      permissions,
      adminConfig: store.navigationConfig,
    });

    const sysConfig = store.platformSystemConfig ?? createDefaultPlatformSystemConfig();

    let sessionExpiresAt = new Date(
      Date.now() + sysConfig.sessionTimeoutMinutes * 60_000
    ).toISOString();

    if (req.portalUser?.sessionId && isPostgresConfigured()) {
      try {
        const [sessionRow] = await db
          .select({ expiresAt: userSessions.expiresAt })
          .from(userSessions)
          .where(
            and(
              eq(userSessions.id, req.portalUser.sessionId),
              isNull(userSessions.revokedAt)
            )
          )
          .limit(1);
        if (sessionRow?.expiresAt) {
          sessionExpiresAt = sessionRow.expiresAt.toISOString();
        }
      } catch {
        // Fallback to computed timeout
      }
    }

    res.json({
      success: true,
      data: {
        staffRole,
        actualRole,
        groups: tree.groups,
        items: tree.items,
        defaultLandingPath: tree.defaultLandingPath,
        preferences: prefs,
        sessionExpiresAt,
        sessionWarningMinutes: sysConfig.sessionWarningMinutes,
        maintenanceMode: sysConfig.maintenanceMode,
        maintenanceMessage: sysConfig.maintenanceMessage,
        featureFlags: sysConfig.featureFlags,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to resolve navigation tree.';
    res.status(500).json({ success: false, error: message });
  }
});

// ----------------------------------------------------------------------------
// 2. GET /api/portal/navigation/indicators
// ----------------------------------------------------------------------------
router.get('/indicators', requirePortalAuth, async (req: Request, res: Response) => {
  try {
    const indicators = await computeRoleScopedIndicators(req);
    res.json({ success: true, data: indicators });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to compute navigation indicators.';
    res.status(500).json({ success: false, error: message });
  }
});

// ----------------------------------------------------------------------------
// 3. GET & PUT /api/portal/navigation/preferences
// ----------------------------------------------------------------------------
router.get('/preferences', requirePortalAuth, (req: Request, res: Response) => {
  const store = getDb();
  const { userId } = resolveStaffRoleAndActual(req.staffUser, req.portalUser);
  const prefs = getOrCreateUserPrefs(store, userId);
  res.json({ success: true, data: prefs });
});

router.put('/preferences', requirePortalAuth, (req: Request, res: Response) => {
  const store = getDb();
  const { userId } = resolveStaffRoleAndActual(req.staffUser, req.portalUser);
  const current = getOrCreateUserPrefs(store, userId);
  const body = (req.body ?? {}) as Partial<UserUiPreferences>;

  if (body.defaultLandingPath !== undefined && !isPathSafeForPortal(body.defaultLandingPath)) {
    res.status(400).json({
      success: false,
      error: 'Invalid defaultLandingPath. Only internal /staff/ or /portal/ paths are permitted.',
    });
    return;
  }

  let nextFavorites = current.favorites;
  if (Array.isArray(body.favorites)) {
    const invalid = body.favorites.find((p) => !isPathSafeForPortal(p));
    if (invalid) {
      res.status(400).json({
        success: false,
        error: 'Favorites may only contain internal portal paths.',
      });
      return;
    }
    nextFavorites = Array.from(new Set(body.favorites.map((p) => p.trim()))).slice(0, 20);
  }

  const nextExpandedGroups = Array.isArray(body.expandedGroups)
    ? body.expandedGroups.filter((g): g is NavGroupId => VALID_GROUPS.has(g))
    : current.expandedGroups;

  const nextHiddenWidgets = Array.isArray(body.hiddenWidgets)
    ? body.hiddenWidgets.filter((w): w is DashboardWidgetId => VALID_WIDGETS.has(w))
    : current.hiddenWidgets;

  const nextWidgetOrder = Array.isArray(body.widgetOrder)
    ? (() => {
        const filtered = body.widgetOrder.filter((w): w is DashboardWidgetId => VALID_WIDGETS.has(w));
        for (const def of DEFAULT_WIDGET_ORDER) {
          if (!filtered.includes(def)) filtered.push(def);
        }
        return filtered;
      })()
    : current.widgetOrder;

  const updated: UserUiPreferences = {
    ...current,
    sidebarCollapsed:
      typeof body.sidebarCollapsed === 'boolean' ? body.sidebarCollapsed : current.sidebarCollapsed,
    sidebarWidth:
      body.sidebarWidth === 'wide' || body.sidebarWidth === 'standard'
        ? body.sidebarWidth
        : current.sidebarWidth,
    density:
      body.density === 'compact' || body.density === 'comfortable'
        ? body.density
        : current.density,
    language:
      body.language === 'sw' || body.language === 'en' ? body.language : current.language,
    themeMode:
      body.themeMode === 'light' || body.themeMode === 'dark' || body.themeMode === 'system'
        ? body.themeMode
        : current.themeMode,
    defaultLandingPath:
      body.defaultLandingPath !== undefined
        ? body.defaultLandingPath.trim()
        : current.defaultLandingPath,
    favorites: nextFavorites,
    expandedGroups: nextExpandedGroups,
    hiddenWidgets: nextHiddenWidgets,
    widgetOrder: nextWidgetOrder,
    updatedAt: new Date().toISOString(),
  };

  store.userUiPreferences![userId] = updated;
  saveDb(store);
  res.json({ success: true, data: updated });
});

// ----------------------------------------------------------------------------
// 4. POST /api/portal/navigation/recent
// ----------------------------------------------------------------------------
router.post('/recent', requirePortalAuth, (req: Request, res: Response) => {
  const store = getDb();
  const { userId } = resolveStaffRoleAndActual(req.staffUser, req.portalUser);
  const prefs = getOrCreateUserPrefs(store, userId);

  const rawPath = String(req.body?.path ?? '').trim();
  const rawLabel = String(req.body?.label ?? '').trim();
  if (!isPathSafeForPortal(rawPath) || !rawLabel) {
    res.status(400).json({
      success: false,
      error: 'Valid internal portal path and label are required.',
    });
    return;
  }

  const sanitizedLabel = rawLabel.slice(0, 80);
  const nextRecent = [
    {
      path: rawPath,
      label: sanitizedLabel,
      visitedAt: new Date().toISOString(),
    },
    ...prefs.recentPages.filter((r) => r.path !== rawPath),
  ].slice(0, 8);

  const updated: UserUiPreferences = {
    ...prefs,
    recentPages: nextRecent,
    updatedAt: new Date().toISOString(),
  };
  store.userUiPreferences![userId] = updated;
  saveDb(store);

  res.json({ success: true, data: updated.recentPages });
});

// ----------------------------------------------------------------------------
// 5. POST /api/portal/navigation/extend-session
// ----------------------------------------------------------------------------
router.post('/extend-session', requirePortalAuth, async (req: Request, res: Response) => {
  try {
    const store = getDb();
    ensureNavStore(store);
    const timeoutMinutes = store.platformSystemConfig?.sessionTimeoutMinutes ?? 720;
    const newExpiry = new Date(Date.now() + timeoutMinutes * 60_000);

    if (req.portalUser?.sessionId && isPostgresConfigured()) {
      await db
        .update(userSessions)
        .set({ expiresAt: newExpiry, lastActiveAt: new Date() })
        .where(
          and(
            eq(userSessions.id, req.portalUser.sessionId),
            isNull(userSessions.revokedAt)
          )
        );
    }

    if (req.staffUser) {
      setSessionCookie(res, req.staffUser.id, req.staffUser.role);
    }

    res.json({
      success: true,
      data: {
        extended: true,
        expiresAt: newExpiry.toISOString(),
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to extend active session.';
    res.status(500).json({ success: false, error: message });
  }
});

// ----------------------------------------------------------------------------
// 6. GET & PUT /api/portal/navigation/admin (Admin/SuperAdmin Menu Customization)
// ----------------------------------------------------------------------------
router.get('/admin', requireAuth, (req: Request, res: Response) => {
  if (!isNavAdminAuthorized(req)) {
    res.status(403).json({
      success: false,
      error: 'Menu & navigation governance requires Administrator or Super Administrator privileges.',
    });
    return;
  }

  const store = getDb();
  ensureNavStore(store);
  res.json({
    success: true,
    data: {
      config: store.navigationConfig,
      auditLogs: (store.navigationAuditLogs ?? []).slice(0, 50),
      catalogNodes: MASTER_NAV_NODES,
      groups: NAV_GROUPS,
    },
  });
});

router.put('/admin', requireAuth, (req: Request, res: Response) => {
  if (!isNavAdminAuthorized(req)) {
    res.status(403).json({
      success: false,
      error: 'Only Administrator or Super Administrator roles may customize menu configuration.',
    });
    return;
  }

  const store = getDb();
  ensureNavStore(store);
  const body = (req.body ?? {}) as Partial<NavigationAdminConfig>;
  const current = store.navigationConfig ?? createDefaultNavigationAdminConfig();

  const nextDisabled: Record<string, string[]> = { ...current.disabledPathsByRole };
  if (body.disabledPathsByRole && typeof body.disabledPathsByRole === 'object') {
    for (const [roleKey, paths] of Object.entries(body.disabledPathsByRole)) {
      if (!Array.isArray(paths)) continue;
      const safeRoleKey = roleKey.trim().toUpperCase().slice(0, 40);
      const validPaths = paths.filter((p) => isPathSafeForPortal(p));
      nextDisabled[safeRoleKey] = Array.from(new Set(validPaths));
    }
  }

  const nextDefaultLanding: Record<string, string> = { ...current.defaultLandingByRole };
  if (body.defaultLandingByRole && typeof body.defaultLandingByRole === 'object') {
    for (const [roleKey, landing] of Object.entries(body.defaultLandingByRole)) {
      if (!isPathSafeForPortal(landing)) {
        res.status(400).json({
          success: false,
          error: `Unsafe landing path specified for ${roleKey}.`,
        });
        return;
      }
      nextDefaultLanding[roleKey.trim().toUpperCase().slice(0, 40)] = landing.trim();
    }
  }

  const nextLabels: Record<string, string> = { ...current.labelOverrides };
  if (body.labelOverrides && typeof body.labelOverrides === 'object') {
    for (const [nodePath, label] of Object.entries(body.labelOverrides)) {
      if (!isPathSafeForPortal(nodePath)) continue;
      const cleaned = String(label ?? '').trim().slice(0, 64);
      if (cleaned) {
        nextLabels[nodePath] = cleaned;
      } else {
        delete nextLabels[nodePath];
      }
    }
  }

  const nextDescriptions: Record<string, string> = { ...current.descriptionOverrides };
  if (body.descriptionOverrides && typeof body.descriptionOverrides === 'object') {
    for (const [nodePath, desc] of Object.entries(body.descriptionOverrides)) {
      if (!isPathSafeForPortal(nodePath)) continue;
      const cleaned = String(desc ?? '').trim().slice(0, 180);
      if (cleaned) {
        nextDescriptions[nodePath] = cleaned;
      } else {
        delete nextDescriptions[nodePath];
      }
    }
  }

  const nextGroups: Record<string, NavGroupId> = { ...current.groupOverrides };
  if (body.groupOverrides && typeof body.groupOverrides === 'object') {
    for (const [nodePath, grp] of Object.entries(body.groupOverrides)) {
      if (isPathSafeForPortal(nodePath) && VALID_GROUPS.has(grp)) {
        nextGroups[nodePath] = grp;
      }
    }
  }

  const actor = req.staffUser!;
  const updatedConfig: NavigationAdminConfig = {
    disabledPathsByRole: nextDisabled,
    labelOverrides: nextLabels,
    descriptionOverrides: nextDescriptions,
    groupOverrides: nextGroups,
    defaultLandingByRole: nextDefaultLanding,
    updatedAt: new Date().toISOString(),
    updatedBy: actor.fullName,
  };

  store.navigationConfig = updatedConfig;

  const auditEntry = {
    id: `navaud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    actorId: actor.id,
    actorName: actor.fullName,
    actorRole: req.portalUser?.primaryRole ?? actor.role,
    action: 'MENU_CUSTOMIZATION_UPDATED' as const,
    detail: `Updated sidebar menu visibility, labels, and default landing routes across ${Object.keys(nextDisabled).length} role rules.`,
    createdAt: new Date().toISOString(),
  };
  store.navigationAuditLogs!.unshift(auditEntry);
  store.staffAuditLogs.unshift({
    id: `sal-nav-${Date.now()}`,
    actorId: actor.id,
    actorName: actor.fullName,
    actorRole: actor.role,
    action: 'NAVIGATION_CONFIG_UPDATED',
    description: auditEntry.detail,
    isConfidential: false,
    createdAt: auditEntry.createdAt,
  });

  saveDb(store);
  res.json({
    success: true,
    data: {
      config: updatedConfig,
      auditLogs: store.navigationAuditLogs!.slice(0, 50),
    },
  });
});

// ----------------------------------------------------------------------------
// 7. GET & PUT /api/portal/navigation/system-config (Platform Controls)
// ----------------------------------------------------------------------------
router.get('/system-config', requireAuth, (req: Request, res: Response) => {
  if (!isPlatformViewerAuthorized(req)) {
    res.status(403).json({
      success: false,
      error: 'Platform system configuration requires authorized governance permissions.',
    });
    return;
  }

  const store = getDb();
  ensureNavStore(store);
  res.json({
    success: true,
    data: {
      config: store.platformSystemConfig,
      auditLogs: (store.navigationAuditLogs ?? [])
        .filter((a) => a.action === 'PLATFORM_CONFIG_UPDATED')
        .slice(0, 25),
    },
  });
});

router.put('/system-config', requireAuth, (req: Request, res: Response) => {
  if (!isNavAdminAuthorized(req)) {
    res.status(403).json({
      success: false,
      error: 'Only Administrator or Super Administrator accounts may update platform governance settings.',
    });
    return;
  }

  const store = getDb();
  ensureNavStore(store);
  const current = store.platformSystemConfig ?? createDefaultPlatformSystemConfig();
  const body = (req.body ?? {}) as Partial<PlatformSystemConfig>;

  const timeoutMin =
    typeof body.sessionTimeoutMinutes === 'number'
      ? Math.min(1440, Math.max(15, Math.round(body.sessionTimeoutMinutes)))
      : current.sessionTimeoutMinutes;
  const warningMin =
    typeof body.sessionWarningMinutes === 'number'
      ? Math.min(60, Math.max(2, Math.round(body.sessionWarningMinutes)))
      : current.sessionWarningMinutes;
  const retentionDays =
    typeof body.dataRetentionDays === 'number'
      ? Math.min(36500, Math.max(365, Math.round(body.dataRetentionDays)))
      : current.dataRetentionDays;

  const actor = req.staffUser!;
  const updated: PlatformSystemConfig = {
    maintenanceMode:
      typeof body.maintenanceMode === 'boolean' ? body.maintenanceMode : current.maintenanceMode,
    maintenanceMessage:
      typeof body.maintenanceMessage === 'string' && body.maintenanceMessage.trim()
        ? body.maintenanceMessage.trim().slice(0, 240)
        : current.maintenanceMessage,
    sessionTimeoutMinutes: timeoutMin,
    sessionWarningMinutes: warningMin,
    dataRetentionDays: retentionDays,
    mfaRequiredForPrivileged:
      typeof body.mfaRequiredForPrivileged === 'boolean'
        ? body.mfaRequiredForPrivileged
        : current.mfaRequiredForPrivileged,
    featureFlags: {
      ...current.featureFlags,
      ...(body.featureFlags && typeof body.featureFlags === 'object' ? body.featureFlags : {}),
    },
    updatedAt: new Date().toISOString(),
    updatedBy: actor.fullName,
  };

  store.platformSystemConfig = updated;
  const auditEntry = {
    id: `navaud-plat-${Date.now()}`,
    actorId: actor.id,
    actorName: actor.fullName,
    actorRole: req.portalUser?.primaryRole ?? actor.role,
    action: 'PLATFORM_CONFIG_UPDATED' as const,
    detail: `Updated platform configuration (maintenanceMode=${updated.maintenanceMode}, retentionDays=${updated.dataRetentionDays}, sessionTimeout=${updated.sessionTimeoutMinutes}m).`,
    createdAt: new Date().toISOString(),
  };
  store.navigationAuditLogs!.unshift(auditEntry);
  store.staffAuditLogs.unshift({
    id: `sal-plat-${Date.now()}`,
    actorId: actor.id,
    actorName: actor.fullName,
    actorRole: actor.role,
    action: 'PLATFORM_SYSTEM_CONFIG_UPDATED',
    description: auditEntry.detail,
    isConfidential: false,
    createdAt: auditEntry.createdAt,
  });

  saveDb(store);
  res.json({ success: true, data: updated });
});

// ----------------------------------------------------------------------------
// 8. GET /api/portal/navigation/calendar-feed
// ----------------------------------------------------------------------------
router.get('/calendar-feed', requirePortalAuth, (req: Request, res: Response) => {
  const store = getDb();
  const { staffRole, userId } = resolveStaffRoleAndActual(req.staffUser, req.portalUser);

  const items: Array<{
    id: string;
    title: string;
    date: string;
    category: 'EVENT' | 'EXAM' | 'TASK';
    location: string;
    status: string;
    targetPath: string;
  }> = [];

  for (const ev of store.collegeEvents.slice(0, 15)) {
    items.push({
      id: `ev-${ev.id}`,
      title: ev.title,
      date: ev.eventDate,
      category: 'EVENT',
      location: ev.campus || 'Nairobi Main Campus',
      status: ev.status,
      targetPath: '/staff/events',
    });
  }

  for (const ex of store.secureExamDefinitions.slice(0, 12)) {
    items.push({
      id: `exam-${ex.id}`,
      title: `${ex.unitCode} · ${ex.title}`,
      date: ex.startsAt.slice(0, 10),
      category: 'EXAM',
      location: ex.subject || 'Examination Venue',
      status: ex.isPublished ? 'PUBLISHED' : 'DRAFT',
      targetPath: '/staff/module/examination',
    });
  }

  for (const t of store.tasks) {
    if (
      (t.staffId === userId || t.assignedToId === userId || t.role === staffRole) &&
      t.status !== 'COMPLETED' &&
      t.status !== 'CANCELLED' &&
      t.dueAt
    ) {
      items.push({
        id: `task-${t.id}`,
        title: t.title,
        date: t.dueAt,
        category: 'TASK',
        location: 'Assigned Task SLA',
        status: t.status,
        targetPath: '/staff/tasks',
      });
    }
  }

  items.sort((a, b) => a.date.localeCompare(b.date));
  res.json({ success: true, data: items });
});

// ----------------------------------------------------------------------------
// 9. GET /api/portal/navigation/approvals-feed
// ----------------------------------------------------------------------------
router.get('/approvals-feed', requirePortalAuth, (req: Request, res: Response) => {
  const store = getDb();
  const { staffRole, actualRole, permissions } = resolveStaffRoleAndActual(
    req.staffUser,
    req.portalUser
  );
  const hasPerm = (p: string) => permissions.includes(p);
  const isSuperAdmin = actualRole === 'SUPER_ADMIN';

  const approvals: Array<{
    id: string;
    type: 'WORKFLOW' | 'DOCUMENT' | 'REGISTRATION' | 'HR_LEAVE' | 'FINANCE_REFUND';
    title: string;
    requester: string;
    submittedAt: string;
    status: string;
    targetPath: string;
  }> = [];

  if (hasPerm('admin.workflows.approve') || hasPerm('principal.approvals.manage')) {
    for (const w of store.approvalWorkflows.filter((item) => item.status === 'PENDING')) {
      approvals.push({
        id: `wf-${w.id}`,
        type: 'WORKFLOW',
        title: w.title,
        requester: w.requestedByName,
        submittedAt: w.createdAt,
        status: w.status,
        targetPath: staffRole === 'PRINCIPAL' ? '/staff/principal/approvals' : '/staff/admin/approvals',
      });
    }
  }

  if (!isSuperAdmin && (hasPerm('teaching.documents.approve') || hasPerm('admin.workflows.approve') || staffRole === 'REGISTRAR')) {
    for (const d of store.documents.filter((doc) => doc.status === 'SUBMITTED' || doc.status === 'UNDER_REVIEW')) {
      approvals.push({
        id: `doc-${d.id}`,
        type: 'DOCUMENT',
        title: `${d.referenceNumber || d.documentNumber || 'DRAFT'} · ${d.title}`,
        requester: d.createdByName,
        submittedAt: d.updatedAt,
        status: d.status,
        targetPath: '/staff/documents',
      });
    }
  }

  if (!isSuperAdmin && (hasPerm('registrar.admissions.manage') || hasPerm('staff.registration.view'))) {
    for (const r of store.registrations.filter((reg) => reg.status === 'SUBMITTED' || reg.status === 'UNDER_REVIEW')) {
      approvals.push({
        id: `reg-${r.id}`,
        type: 'REGISTRATION',
        title: `${r.category} Onboarding · ${r.fullName}`,
        requester: r.createdByName,
        submittedAt: r.submittedAt || r.createdAt,
        status: r.status,
        targetPath: '/staff/registration',
      });
    }
  }

  if (!isSuperAdmin && (hasPerm('hr.leave.review') || hasPerm('principal.approvals.manage'))) {
    for (const l of (store.hrState?.leaveRequests ?? []).filter((reqItem) => reqItem.status === 'SUBMITTED')) {
      approvals.push({
        id: `hr-${l.id}`,
        type: 'HR_LEAVE',
        title: `${l.leaveType} Leave (${l.requestedDays}d) · ${l.staffName}`,
        requester: l.staffName,
        submittedAt: l.createdAt,
        status: l.status,
        targetPath: '/staff/hr/operations',
      });
    }
  }

  if (!isSuperAdmin && hasPerm('finance.approvals.manage')) {
    for (const f of store.financeRefundRequests.filter((refItem) => refItem.status === 'PENDING')) {
      approvals.push({
        id: `fin-${f.id}`,
        type: 'FINANCE_REFUND',
        title: `Refund Request KES ${f.amount.toLocaleString()} · ${f.studentName}`,
        requester: f.requestedById || 'Finance Desk',
        submittedAt: f.createdAt,
        status: f.status,
        targetPath: '/staff/module/finance',
      });
    }
  }

  approvals.sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime());
  res.json({ success: true, data: approvals });
});

export default router;
