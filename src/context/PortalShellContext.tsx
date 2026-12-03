import React, { createContext, useContext, useState } from 'react';
import { PortalRole } from '../types';

const USER_PREFS_STORAGE_KEY = 'hitech_user_portal_shell_prefs_v1';

interface UserShellUiPrefs {
  sidebarCollapsed: boolean;
  favoritesByRole: Partial<Record<PortalRole, string[]>>;
  recentByRole: Partial<Record<PortalRole, string[]>>;
  collapsedGroupsByRole: Partial<Record<PortalRole, string[]>>;
}

function loadInitialUiPrefs(): UserShellUiPrefs {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(USER_PREFS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<UserShellUiPrefs>;
        return {
          sidebarCollapsed: Boolean(parsed.sidebarCollapsed),
          favoritesByRole: parsed.favoritesByRole ?? {},
          recentByRole: parsed.recentByRole ?? {},
          collapsedGroupsByRole: parsed.collapsedGroupsByRole ?? {},
        };
      }
    }
  } catch {
    // Ignore storage errors in restricted environments
  }
  return {
    sidebarCollapsed: false,
    favoritesByRole: {},
    recentByRole: {},
    collapsedGroupsByRole: {},
  };
}

function saveUiPrefs(prefs: UserShellUiPrefs): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(USER_PREFS_STORAGE_KEY, JSON.stringify(prefs));
    }
  } catch {
    // Ignore storage errors
  }
}

interface PortalShellContextValue {
  currentRole?: PortalRole;
  setCurrentRole?: (role: PortalRole) => void;
  tabsByRole: Partial<Record<PortalRole, string>>;
  overviewOpenByRole: Partial<Record<PortalRole, boolean>>;
  setPortalTab: (role: PortalRole, tab: string) => void;
  setOverviewOpen: (role: PortalRole, isOpen: boolean) => void;
  isSwitcherOpen: boolean;
  setIsSwitcherOpen: (isOpen: boolean) => void;
  openSwitcher: () => void;
  closeSwitcher: () => void;
  sidebarCollapsed: boolean;
  toggleSidebarCollapsed: () => void;
  favoritesByRole: Partial<Record<PortalRole, string[]>>;
  toggleFavoriteTab: (role: PortalRole, tabId: string) => void;
  recentByRole: Partial<Record<PortalRole, string[]>>;
  collapsedGroupsByRole: Partial<Record<PortalRole, string[]>>;
  toggleNavGroup: (role: PortalRole, group: string) => void;
}

const PortalShellContext = createContext<PortalShellContextValue | null>(null);

export function PortalShellProvider({
  children,
  currentRole,
  onRoleChange,
}: {
  children: React.ReactNode;
  currentRole?: PortalRole;
  onRoleChange?: (role: PortalRole) => void;
}) {
  const [internalRole, setInternalRole] = useState<PortalRole>('website');
  const [tabsByRole, setTabsByRole] = useState<Partial<Record<PortalRole, string>>>({});
  const [overviewOpenByRole, setOverviewOpenByRole] = useState<Partial<Record<PortalRole, boolean>>>({});
  const [isSwitcherOpen, setIsSwitcherOpen] = useState(false);
  const [uiPrefs, setUiPrefs] = useState<UserShellUiPrefs>(() => loadInitialUiPrefs());

  const activeRole = currentRole ?? internalRole;

  const handleRoleChange = (role: PortalRole) => {
    if (onRoleChange) {
      onRoleChange(role);
    } else {
      setInternalRole(role);
    }
  };

  const setPortalTab = (role: PortalRole, tab: string) => {
    setTabsByRole((prev) => ({ ...prev, [role]: tab }));
    setOverviewOpenByRole((prev) => ({ ...prev, [role]: false }));
    setUiPrefs((prev) => {
      const existing = prev.recentByRole[role] ?? [];
      const nextRecent = [tab, ...existing.filter((t) => t !== tab)].slice(0, 5);
      const next: UserShellUiPrefs = {
        ...prev,
        recentByRole: { ...prev.recentByRole, [role]: nextRecent },
      };
      saveUiPrefs(next);
      return next;
    });
  };

  const setOverviewOpen = (role: PortalRole, isOpen: boolean) => {
    setOverviewOpenByRole((prev) => ({ ...prev, [role]: isOpen }));
  };

  const toggleSidebarCollapsed = () => {
    setUiPrefs((prev) => {
      const next: UserShellUiPrefs = { ...prev, sidebarCollapsed: !prev.sidebarCollapsed };
      saveUiPrefs(next);
      return next;
    });
  };

  const toggleFavoriteTab = (role: PortalRole, tabId: string) => {
    setUiPrefs((prev) => {
      const curr = prev.favoritesByRole[role] ?? [];
      const nextList = curr.includes(tabId)
        ? curr.filter((id) => id !== tabId)
        : [tabId, ...curr].slice(0, 12);
      const next: UserShellUiPrefs = {
        ...prev,
        favoritesByRole: { ...prev.favoritesByRole, [role]: nextList },
      };
      saveUiPrefs(next);
      return next;
    });
  };

  const toggleNavGroup = (role: PortalRole, group: string) => {
    setUiPrefs((prev) => {
      const curr = prev.collapsedGroupsByRole[role] ?? [];
      const nextList = curr.includes(group)
        ? curr.filter((g) => g !== group)
        : [...curr, group];
      const next: UserShellUiPrefs = {
        ...prev,
        collapsedGroupsByRole: { ...prev.collapsedGroupsByRole, [role]: nextList },
      };
      saveUiPrefs(next);
      return next;
    });
  };

  return (
    <PortalShellContext.Provider
      value={{
        currentRole: activeRole,
        setCurrentRole: handleRoleChange,
        tabsByRole,
        overviewOpenByRole,
        setPortalTab,
        setOverviewOpen,
        isSwitcherOpen,
        setIsSwitcherOpen,
        openSwitcher: () => setIsSwitcherOpen(true),
        closeSwitcher: () => setIsSwitcherOpen(false),
        sidebarCollapsed: uiPrefs.sidebarCollapsed,
        toggleSidebarCollapsed,
        favoritesByRole: uiPrefs.favoritesByRole,
        toggleFavoriteTab,
        recentByRole: uiPrefs.recentByRole,
        collapsedGroupsByRole: uiPrefs.collapsedGroupsByRole,
        toggleNavGroup,
      }}
    >
      {children}
    </PortalShellContext.Provider>
  );
}

export function usePortalShellContext() {
  return useContext(PortalShellContext);
}

export function useSyncedPortalTab<T extends string>(
  role: PortalRole,
  defaultTab: T
): [T, (tab: T) => void] {
  const ctx = useContext(PortalShellContext);
  const [localTab, setLocalTab] = useState<T>(defaultTab);

  if (!ctx) {
    return [localTab, setLocalTab];
  }

  const active = (ctx.tabsByRole[role] as T | undefined) ?? localTab;
  const setTab = (next: T) => {
    setLocalTab(next);
    ctx.setPortalTab(role, next);
  };

  return [active, setTab];
}
