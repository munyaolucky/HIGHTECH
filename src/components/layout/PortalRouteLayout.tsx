import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';

import { useAuth } from '../../auth/useAuth';
import { toShellPortalUser } from '../../config/portal-permissions';
import type { PortalNotification, PortalPageMeta, PortalUser } from '../../types/portal';
import { PortalShell } from './PortalShell';

export interface PortalRouteLayoutProps {
  /** Optional explicit shell user; defaults to the authenticated session user from `useAuth()`. */
  user?: PortalUser;
  /** Optional explicit pathname; defaults to synchronized `window.location.pathname`. */
  currentPath?: string;
  notifications?: PortalNotification[];
  pageMeta?: PortalPageMeta;
  onNavigate?: (path: string) => void;
  onLogout?: () => void;
  onOpenNotifications?: () => void;
  children: ReactNode;
}

function readPathname(): string {
  if (typeof window === 'undefined') return '/portal';
  return window.location.pathname || '/portal';
}

/**
 * Connects `PortalShell` to the application's existing `AuthProvider` and History API
 * navigation without introducing a second router instance.
 */
export function PortalRouteLayout({
  user: explicitUser,
  currentPath: explicitPath,
  notifications = [],
  pageMeta,
  onNavigate,
  onLogout,
  onOpenNotifications,
  children,
}: PortalRouteLayoutProps) {
  const { user: authUser, signOut } = useAuth();
  const [pathname, setPathname] = useState<string>(readPathname);

  useEffect(() => {
    if (explicitPath !== undefined || typeof window === 'undefined') return;
    const handlePopState = () => setPathname(readPathname());
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [explicitPath]);

  const shellUser = useMemo<PortalUser | null>(() => {
    if (explicitUser) return explicitUser;
    return authUser ? toShellPortalUser(authUser) : null;
  }, [explicitUser, authUser]);

  const handleNavigate = useCallback(
    (path: string) => {
      if (onNavigate) {
        onNavigate(path);
        return;
      }
      if (typeof window !== 'undefined' && window.location.pathname !== path) {
        window.history.pushState({}, '', path);
        window.dispatchEvent(new PopStateEvent('popstate'));
        setPathname(path);
      }
    },
    [onNavigate]
  );

  const handleLogout = useCallback(() => {
    if (onLogout) {
      onLogout();
      return;
    }
    void signOut().then(() => handleNavigate('/portal/login'));
  }, [onLogout, signOut, handleNavigate]);

  if (!shellUser) {
    return null;
  }

  return (
    <PortalShell
      user={shellUser}
      currentPath={explicitPath ?? pathname}
      notifications={notifications}
      pageMeta={pageMeta}
      onNavigate={handleNavigate}
      onLogout={handleLogout}
      onOpenNotifications={onOpenNotifications}
    >
      {children}
    </PortalShell>
  );
}
