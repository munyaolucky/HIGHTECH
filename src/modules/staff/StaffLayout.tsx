import { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Bell, CalendarDays, CheckCircle, ClipboardList, Home, Menu } from 'lucide-react';
import { AuthContext } from '../../auth/AuthProvider';
import CommandPaletteModal, { type CommandPaletteItem } from '../../components/CommandPaletteModal';
import PortalSeasonalGreeting from '../../components/PortalSeasonalGreeting';
import { PortalConfirmDialog } from '../../components/ui/PortalUI';
import { useTheme } from '../../context/ThemeContext';
import {
  buildPermittedNavigationTree,
  createDefaultUserUiPreferences,
  type NavGroupId,
  type NavNode,
  type ResolvedNavGroup,
  type UserUiPreferences,
} from '../../config/navigationTree';
import {
  STAFF_ACCOUNTS,
  type StaffRole,
  type StaffUserAccount,
} from '../../config/staff-navigation';
import type { PortalRole } from '../../types';
import StaffDashboardRouter from './StaffDashboardRouter';
import StaffHeader from './StaffHeader';
import StaffSidebar from './StaffSidebar';

export interface StaffUser {
  id: string;
  fullName: string;
  role: StaffRole | 'UNCONFIGURED';
  permissions: string[];
}

interface Props {
  role: StaffRole | 'UNCONFIGURED';
  initialPath?: string;
  onSwitchPortal?: (portal: PortalRole) => void;
  onOpenActivationPage?: (token?: string) => void;
  onOpenPublicPreview?: (publicPath: string) => void;
  onLogout: () => void;
}

const PREFS_STORAGE_PREFIX = 'hitech_staff_ui_prefs_v1_';

export default function StaffLayout({
  role,
  initialPath = '/staff/dashboard',
  onSwitchPortal,
  onOpenActivationPage,
  onOpenPublicPreview,
  onLogout,
}: Props) {
  const authCtx = useContext(AuthContext);
  const { toggleTheme } = useTheme();
  const actualRole = (authCtx?.user?.primaryRole ?? role).toUpperCase();
  const userId = authCtx?.user?.uid ?? `role-${role}`;

  const [mobileOpen, setMobileOpen] = useState(false);
  const [activePath, setActivePath] = useState(initialPath);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);

  const [preferences, setPreferences] = useState<UserUiPreferences>(() => {
    try {
      const saved = window.localStorage.getItem(`${PREFS_STORAGE_PREFIX}${userId}`);
      if (saved) {
        return {
          ...createDefaultUserUiPreferences(userId),
          ...(JSON.parse(saved) as Partial<UserUiPreferences>),
          userId,
        };
      }
    } catch {
      // Ignore storage failures in restricted contexts
    }
    return createDefaultUserUiPreferences(userId);
  });

  const [serverGroups, setServerGroups] = useState<ResolvedNavGroup[] | null>(null);
  const [serverItems, setServerItems] = useState<NavNode[] | null>(null);
  const [badgesByPath, setBadgesByPath] = useState<Record<string, number>>({});
  const [sessionExpiresAt, setSessionExpiresAt] = useState<string | null>(null);
  const [sessionWarningMinutes, setSessionWarningMinutes] = useState(15);
  const [maintenanceMode, setMaintenanceMode] = useState(false);
  const [maintenanceMessage, setMaintenanceMessage] = useState<string | undefined>(undefined);
  const appliedInitialLandingRef = useRef(false);

  useEffect(() => {
    setActivePath(initialPath);
  }, [initialPath]);

  const resolvedStaffRole: StaffRole | null =
    role !== 'UNCONFIGURED' ? role : null;
  const accountTemplate: StaffUserAccount | null =
    resolvedStaffRole ? STAFF_ACCOUNTS[resolvedStaffRole] ?? null : null;

  const account: StaffUserAccount | null =
    accountTemplate && resolvedStaffRole
      ? {
          ...accountTemplate,
          id: authCtx?.user?.uid ?? '',
          fullName: authCtx?.user?.fullName ?? '',
          email: authCtx?.user?.email ?? '',
          employeeNumber:
            authCtx?.user?.registrationNumber ?? accountTemplate.employeeNumber,
          role: resolvedStaffRole,
          roleTitle: authCtx?.user?.roleTitle ?? accountTemplate.roleTitle,
          department: authCtx?.user?.department ?? accountTemplate.department,
          campus: authCtx?.user?.campus ?? accountTemplate.campus,
          permissions: authCtx?.user?.permissions ?? [],
        }
      : null;

  const [selectedCampus, setSelectedCampus] = useState<string>(
    account?.campus ?? 'Nairobi Main Campus'
  );

  const activeCampus =
    account && account.allowedCampuses.includes(selectedCampus)
      ? selectedCampus
      : account?.campus ?? 'Nairobi Main Campus';

  const fallbackTree = useMemo(
    () =>
      buildPermittedNavigationTree({
        role,
        actualRole,
        permissions: account?.permissions ?? [],
      }),
    [role, actualRole, account?.permissions]
  );

  const effectiveGroups = serverGroups ?? fallbackTree.groups;
  const effectiveItems = serverItems ?? fallbackTree.items;

  const loadNavigationAndIndicators = useCallback(async () => {
    try {
      const [navRes, indRes] = await Promise.all([
        fetch('/api/portal/navigation', { credentials: 'include' }),
        fetch('/api/portal/navigation/indicators', { credentials: 'include' }),
      ]);

      if (navRes.ok) {
        const navJson = (await navRes.json()) as {
          success?: boolean;
          data?: {
            groups: ResolvedNavGroup[];
            items: NavNode[];
            defaultLandingPath: string;
            preferences: UserUiPreferences;
            sessionExpiresAt: string;
            sessionWarningMinutes: number;
            maintenanceMode: boolean;
            maintenanceMessage?: string;
          };
        };
        if (navJson.success && navJson.data) {
          setServerGroups(navJson.data.groups);
          setServerItems(navJson.data.items);
          setSessionExpiresAt(navJson.data.sessionExpiresAt);
          setSessionWarningMinutes(navJson.data.sessionWarningMinutes ?? 15);
          setMaintenanceMode(Boolean(navJson.data.maintenanceMode));
          setMaintenanceMessage(navJson.data.maintenanceMessage);

          if (navJson.data.preferences) {
            setPreferences(navJson.data.preferences);
            try {
              window.localStorage.setItem(
                `${PREFS_STORAGE_PREFIX}${userId}`,
                JSON.stringify(navJson.data.preferences)
              );
            } catch {
              // Ignore localStorage error
            }
          }

          if (!appliedInitialLandingRef.current) {
            appliedInitialLandingRef.current = true;
            const preferred = navJson.data.preferences?.defaultLandingPath;
            const targetLanding =
              preferred &&
              preferred !== '/staff/dashboard' &&
              navJson.data.items.some((i) => i.path === preferred)
                ? preferred
                : navJson.data.defaultLandingPath;
            if (
              initialPath === '/staff/dashboard' &&
              targetLanding &&
              targetLanding !== '/staff/dashboard'
            ) {
              setActivePath(targetLanding);
            }
          }
        }
      }

      if (indRes.ok) {
        const indJson = (await indRes.json()) as {
          success?: boolean;
          data?: { badgesByPath?: Record<string, number> };
        };
        if (indJson.success && indJson.data?.badgesByPath) {
          setBadgesByPath(indJson.data.badgesByPath);
        }
      }
    } catch {
      // Fallback tree remains active if offline
    }
  }, [initialPath, userId]);

  useEffect(() => {
    void loadNavigationAndIndicators();
  }, [loadNavigationAndIndicators, role, actualRole]);

  // Global keyboard shortcuts: Cmd/Ctrl + K for Command Palette
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((open) => !open);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const persistPreferences = useCallback(
    async (patch: Partial<UserUiPreferences>) => {
      setPreferences((curr) => {
        const next = { ...curr, ...patch, updatedAt: new Date().toISOString() };
        try {
          window.localStorage.setItem(`${PREFS_STORAGE_PREFIX}${userId}`, JSON.stringify(next));
        } catch {
          // Ignore storage error
        }
        return next;
      });

      try {
        const res = await fetch('/api/portal/navigation/preferences', {
          method: 'PUT',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(patch),
        });
        if (res.ok) {
          const json = (await res.json()) as { success?: boolean; data?: UserUiPreferences };
          if (json.success && json.data) {
            setPreferences(json.data);
          }
        }
      } catch {
        // Optimistic local state already applied
      }
    },
    [userId]
  );

  const handleNavigate = useCallback(
    (path: string) => {
      setActivePath(path);
      const matched = effectiveItems.find((i) => i.path === path);
      const label = matched?.label ?? path.split('/').pop() ?? 'Workspace';

      setPreferences((curr) => ({
        ...curr,
        recentPages: [
          { path, label, visitedAt: new Date().toISOString() },
          ...curr.recentPages.filter((r) => r.path !== path),
        ].slice(0, 8),
      }));

      void fetch('/api/portal/navigation/recent', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ path, label }),
      }).catch(() => {});
    },
    [effectiveItems]
  );

  const handleToggleFavorite = useCallback(
    (path: string) => {
      const nextFavs = preferences.favorites.includes(path)
        ? preferences.favorites.filter((p) => p !== path)
        : [...preferences.favorites, path];
      void persistPreferences({ favorites: nextFavs });
    },
    [preferences.favorites, persistPreferences]
  );

  const handleToggleGroup = useCallback(
    (groupId: NavGroupId) => {
      const nextGroups = preferences.expandedGroups.includes(groupId)
        ? preferences.expandedGroups.filter((g) => g !== groupId)
        : [...preferences.expandedGroups, groupId];
      void persistPreferences({ expandedGroups: nextGroups });
    },
    [preferences.expandedGroups, persistPreferences]
  );

  const handleExtendSession = useCallback(async () => {
    const res = await fetch('/api/portal/navigation/extend-session', {
      method: 'POST',
      credentials: 'include',
    });
    if (res.ok) {
      const json = (await res.json()) as {
        success?: boolean;
        data?: { expiresAt?: string };
      };
      if (json.success && json.data?.expiresAt) {
        setSessionExpiresAt(json.data.expiresAt);
      }
    }
  }, []);

  const commandItems = useMemo<CommandPaletteItem[]>(() => {
    const navEntries: CommandPaletteItem[] = effectiveItems.map((item) => ({
      id: `cmd-${item.path}`,
      label: item.label,
      description: item.description,
      category: item.group.replaceAll('_', ' ').toUpperCase(),
      keywords: item.keywords.join(' '),
      badgeCount: badgesByPath[item.path],
      isFavorite: preferences.favorites.includes(item.path),
      isRecent: preferences.recentPages.some((r) => r.path === item.path),
      onSelect: () => handleNavigate(item.path),
    }));

    navEntries.push(
      {
        id: 'cmd-toggle-theme',
        label: 'Toggle Dark / Light Mode',
        description: 'Switch portal visual color scheme',
        category: 'INTERFACE',
        keywords: 'theme dark light appearance',
        onSelect: toggleTheme,
      },
      {
        id: 'cmd-toggle-sidebar',
        label: preferences.sidebarCollapsed ? 'Expand Navigation Sidebar' : 'Collapse Navigation Sidebar',
        description: 'Toggle compact icon-rail vs full menu sidebar',
        category: 'INTERFACE',
        keywords: 'sidebar collapse expand menu',
        onSelect: () => void persistPreferences({ sidebarCollapsed: !preferences.sidebarCollapsed }),
      }
    );

    return navEntries;
  }, [
    effectiveItems,
    badgesByPath,
    preferences.favorites,
    preferences.recentPages,
    preferences.sidebarCollapsed,
    handleNavigate,
    toggleTheme,
    persistPreferences,
  ]);

  return (
    <div className="min-h-screen lg:h-screen lg:overflow-hidden bg-[var(--ht-bg)] text-[var(--ht-text)] flex">
      <StaffSidebar
        role={role}
        actualRole={actualRole}
        activePath={activePath}
        onNavigate={handleNavigate}
        permissions={account?.permissions ?? []}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        collapsed={preferences.sidebarCollapsed}
        sidebarWidth={preferences.sidebarWidth}
        density={preferences.density}
        language={preferences.language}
        groups={effectiveGroups}
        badgesByPath={badgesByPath}
        favorites={preferences.favorites}
        recentPages={preferences.recentPages}
        expandedGroups={preferences.expandedGroups}
        onToggleGroup={handleToggleGroup}
        onToggleFavorite={handleToggleFavorite}
        onOpenCommandPalette={() => setCommandOpen(true)}
      />

      <div className="flex min-h-screen lg:min-h-0 lg:h-full lg:overflow-hidden flex-1 flex-col min-w-0 pb-20 lg:pb-0">
        <StaffHeader
          staffName={account?.fullName ?? authCtx?.user?.fullName ?? 'Unconfigured Staff Account'}
          staffRole={role}
          actualRole={actualRole}
          activePath={activePath}
          activeCampus={activeCampus}
          allowedCampuses={account?.allowedCampuses ?? ['Nairobi Main Campus']}
          permissions={account?.permissions ?? []}
          permittedItems={effectiveItems}
          badgesByPath={badgesByPath}
          language={preferences.language}
          sessionExpiresAt={sessionExpiresAt}
          sessionWarningMinutes={sessionWarningMinutes}
          maintenanceMode={maintenanceMode}
          maintenanceMessage={maintenanceMessage}
          sidebarCollapsed={preferences.sidebarCollapsed}
          onToggleCollapse={() =>
            void persistPreferences({ sidebarCollapsed: !preferences.sidebarCollapsed })
          }
          onCampusChange={setSelectedCampus}
          onLanguageChange={(language) => void persistPreferences({ language })}
          onExtendSession={handleExtendSession}
          onOpenCommandPalette={() => setCommandOpen(true)}
          onMenuClick={() => setMobileOpen(true)}
          onNavigate={handleNavigate}
          onRequestLogout={() => setLogoutConfirmOpen(true)}
        />

        <main
          className={`w-full flex-1 lg:min-h-0 lg:overflow-y-auto lg:overscroll-contain flex flex-col`}
        >
          <div
            className={`mx-auto w-full max-w-[1360px] flex-1 space-y-5 ${
              preferences.density === 'compact' ? 'p-4' : 'p-4 md:p-6'
            }`}
          >
            {activePath === '/staff/dashboard' && <PortalSeasonalGreeting compact />}
            <StaffDashboardRouter
              role={role}
              actualRole={actualRole}
              user={account}
              activePath={activePath}
              activeCampus={activeCampus}
              preferences={preferences}
              badgesByPath={badgesByPath}
              permittedItems={effectiveItems}
              onUpdatePreferences={persistPreferences}
              onNavigationConfigChanged={loadNavigationAndIndicators}
              onNavigate={handleNavigate}
              onSwitchPortal={onSwitchPortal}
              onOpenActivationPage={onOpenActivationPage}
              onOpenPublicPreview={onOpenPublicPreview}
              onRequestLogout={() => setLogoutConfirmOpen(true)}
            />
          </div>

          <footer className="no-print border-t border-[var(--ht-border)] bg-[var(--ht-surface)] px-5 py-4 text-center text-xs text-[var(--ht-text-muted)] shrink-0">
            © {new Date().getFullYear()} HIGHTECH INTERNATIONAL COLLEGE · Staff Portal
          </footer>
        </main>
      </div>

      {/* MOBILE STAFF BOTTOM NAVIGATION BAR */}
      <nav
        aria-label="Mobile staff quick navigation"
        className="lg:hidden fixed inset-x-0 bottom-0 z-30 h-16 bg-[var(--ht-surface)]/95 backdrop-blur-md border-t border-[var(--ht-border)] px-2 grid grid-cols-5 items-center gap-1"
      >
        <button
          type="button"
          aria-current={activePath === '/staff/dashboard' ? 'page' : undefined}
          onClick={() => handleNavigate('/staff/dashboard')}
          className={`min-h-[44px] min-w-[44px] flex flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-semibold transition-colors ${
            activePath === '/staff/dashboard'
              ? 'text-[#1769AA] dark:text-blue-400 bg-blue-50/80 dark:bg-blue-950/40'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <Home size={18} aria-hidden="true" />
          <span>Home</span>
        </button>
        <button
          type="button"
          aria-current={activePath === '/staff/tasks' ? 'page' : undefined}
          onClick={() => handleNavigate('/staff/tasks')}
          className={`min-h-[44px] min-w-[44px] flex flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-semibold transition-colors ${
            activePath === '/staff/tasks'
              ? 'text-[#1769AA] dark:text-blue-400 bg-blue-50/80 dark:bg-blue-950/40'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <ClipboardList size={18} aria-hidden="true" />
          <span>Tasks</span>
        </button>
        <button
          type="button"
          aria-current={activePath === '/staff/approvals' ? 'page' : undefined}
          onClick={() => handleNavigate('/staff/approvals')}
          className={`min-h-[44px] min-w-[44px] flex flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-semibold transition-colors ${
            activePath === '/staff/approvals'
              ? 'text-[#1769AA] dark:text-blue-400 bg-blue-50/80 dark:bg-blue-950/40'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <CheckCircle size={18} aria-hidden="true" />
          <span>Approvals</span>
        </button>
        <button
          type="button"
          aria-current={activePath === '/staff/calendar' ? 'page' : undefined}
          onClick={() => handleNavigate('/staff/calendar')}
          className={`min-h-[44px] min-w-[44px] flex flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-semibold transition-colors ${
            activePath === '/staff/calendar'
              ? 'text-[#1769AA] dark:text-blue-400 bg-blue-50/80 dark:bg-blue-950/40'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <CalendarDays size={18} aria-hidden="true" />
          <span>Calendar</span>
        </button>
        <button
          type="button"
          aria-expanded={mobileOpen}
          onClick={() => setMobileOpen(true)}
          className={`min-h-[44px] min-w-[44px] flex flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-semibold transition-colors ${
            mobileOpen
              ? 'text-[#1769AA] dark:text-blue-400 bg-blue-50/80 dark:bg-blue-950/40'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <Menu size={18} aria-hidden="true" />
          <span>Menu</span>
        </button>
      </nav>

      <CommandPaletteModal
        isOpen={commandOpen}
        onClose={() => setCommandOpen(false)}
        items={commandItems}
      />

      <PortalConfirmDialog
        isOpen={logoutConfirmOpen}
        title="Sign out of Staff Portal"
        message="You will exit your current staff workspace and return to the HIGHTECH INTERNATIONAL COLLEGE public portal."
        confirmLabel="Sign out"
        cancelLabel="Stay signed in"
        tone="danger"
        onConfirm={async () => {
          setLogoutConfirmOpen(false);
          if (authCtx) {
            await authCtx.signOut().catch(() => {});
          } else {
            await Promise.allSettled([
              fetch('/api/auth/logout', { method: 'POST', credentials: 'include' }),
              fetch('/api/staff/logout', { method: 'POST', credentials: 'include' }),
            ]);
          }
          onLogout();
        }}
        onCancel={() => setLogoutConfirmOpen(false)}
      />
    </div>
  );
}
