import { useCallback, useEffect, type ReactNode } from 'react';

import { usePortalLayout } from '../../hooks/usePortalLayout';
import { usePortalNavigation } from '../../hooks/usePortalNavigation';
import type { PortalNotification, PortalPageMeta, PortalUser } from '../../types/portal';
import { PortalCommandSearch } from './PortalCommandSearch';
import { PortalContent } from './PortalContent';
import { PortalMobileBottomNavigation } from './PortalMobileBottomNavigation';
import { PortalMobileNavigation } from './PortalMobileNavigation';
import { PortalSidebar } from './PortalSidebar';
import { PortalTopbar } from './PortalTopbar';

export interface PortalShellProps {
  user: PortalUser;
  currentPath: string;
  children: ReactNode;
  notifications?: PortalNotification[];
  pageMeta?: PortalPageMeta;
  onNavigate: (path: string) => void;
  onLogout: () => void;
  onOpenNotifications?: () => void;
  campusLabel?: string;
}

export function PortalShell({
  user,
  currentPath,
  children,
  notifications = [],
  pageMeta,
  onNavigate,
  onLogout,
  onOpenNotifications,
  campusLabel,
}: PortalShellProps) {
  const {
    collapsed,
    mobileMenuOpen,
    searchOpen,
    toggleSidebar,
    openMobileMenu,
    closeMobileMenu,
    openSearch,
    closeSearch,
  } = usePortalLayout(currentPath);

  const { navigation, bottomNavigation, findByPath } = usePortalNavigation(user);

  const unreadCount = notifications.filter((notification) => !notification.read).length;
  const resolvedTitle = pageMeta?.title ?? findByPath(currentPath)?.label;

  const navigate = useCallback(
    (path: string) => {
      onNavigate(path);
      closeMobileMenu();
    },
    [onNavigate, closeMobileMenu]
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;

    function handleKeyboard(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        openSearch();
      }
    }

    window.addEventListener('keydown', handleKeyboard);
    return () => window.removeEventListener('keydown', handleKeyboard);
  }, [openSearch]);

  return (
    <div className="min-h-screen bg-[var(--ht-bg)] text-[var(--ht-text)]">
      <a href="#ht-portal-main" className="ht-skip-link">
        Skip to main content
      </a>

      <PortalSidebar
        user={user}
        navigation={navigation}
        currentPath={currentPath}
        collapsed={collapsed}
        onToggle={toggleSidebar}
        onNavigate={navigate}
        onLogout={onLogout}
        campusLabel={campusLabel}
      />

      <div
        className={`flex min-h-screen min-w-0 flex-col ${
          collapsed ? 'lg:pl-[72px]' : 'lg:pl-[264px]'
        }`}
      >
        <PortalTopbar
          user={user}
          title={resolvedTitle}
          breadcrumbs={pageMeta?.breadcrumbs}
          unreadCount={unreadCount}
          onOpenMobileMenu={openMobileMenu}
          onOpenSearch={openSearch}
          onOpenNotifications={
            onOpenNotifications ?? (() => navigate('/portal/notifications'))
          }
          onNavigate={navigate}
          onLogout={onLogout}
        />

        <PortalContent>{children}</PortalContent>
      </div>

      <PortalMobileNavigation
        open={mobileMenuOpen}
        navigation={navigation}
        currentPath={currentPath}
        onClose={closeMobileMenu}
        onNavigate={navigate}
        onLogout={onLogout}
      />

      <PortalMobileBottomNavigation
        items={bottomNavigation}
        currentPath={currentPath}
        onNavigate={navigate}
      />

      <PortalCommandSearch
        open={searchOpen}
        navigation={navigation}
        onClose={closeSearch}
        onNavigate={navigate}
      />
    </div>
  );
}

export default PortalShell;
