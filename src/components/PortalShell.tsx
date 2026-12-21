import React, { useEffect, useState } from 'react';
import {
  Bell,
  ChevronRight,
  LogOut,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Sun,
  X,
} from 'lucide-react';
import { PortalNavGroup, filterNavByPermissions } from '../config/portal-ui-navigation';
import { FestiveLogo } from '../modules/college-events';
import { PortalMobileBottomNav } from './portal/PortalMobileBottomNav';
import { PWAInstallButton } from './pwa/PWAInstallButton';

export interface PortalShellProps {
  brandTitle?: string;
  brandSubtitle?: string;
  navGroups: PortalNavGroup[];
  activePath: string;
  onNavigate: (path: string) => void;
  userName: string;
  userRole: string;
  permissions: readonly string[];
  unreadCount?: number;
  theme?: 'light' | 'dark';
  onToggleTheme?: () => void;
  onSearch?: () => void;
  onNotifications?: () => void;
  onProfile?: () => void;
  onSignOut: () => void;
  children: React.ReactNode;
}

export function PortalShell({
  brandTitle = 'HIGHTECH COLLEGE',
  brandSubtitle = 'Academic Portal',
  navGroups,
  activePath,
  onNavigate,
  userName,
  userRole,
  permissions,
  unreadCount = 0,
  theme = 'light',
  onToggleTheme,
  onSearch,
  onNotifications,
  onProfile,
  onSignOut,
  children,
}: PortalShellProps) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const visibleGroups = filterNavByPermissions(navGroups, permissions);

  const activeBreadcrumb = (() => {
    for (const group of visibleGroups) {
      const matched = group.items.find(
        (item) => activePath === item.path || activePath.startsWith(`${item.path}/`)
      );
      if (matched) {
        return { groupLabel: group.label, itemLabel: matched.label };
      }
    }
    return null;
  })();

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [activePath]);

  useEffect(() => {
    if (!mobileMenuOpen || typeof window === 'undefined') return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [mobileMenuOpen]);

  const flatNavItems = visibleGroups.flatMap((group) => group.items);

  const initials =
    userName
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((s) => s[0]?.toUpperCase() ?? '')
      .join('') || 'HT';

  return (
    <div className={`portal-shell ${sidebarCollapsed ? 'portal-shell--collapsed' : ''}`}>
      <a href="#portal-shell-main" className="ht-skip-link">
        Skip to main content
      </a>

      {mobileMenuOpen && (
        <button
          type="button"
          className="portal-sidebar__backdrop lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close navigation menu"
        />
      )}

      <aside
        className={`portal-sidebar ${mobileMenuOpen ? 'is-mobile-open' : ''}`}
        aria-label="Primary navigation"
      >
        <div className="portal-sidebar__brand">
          <FestiveLogo variant="sidebar" size="sm" compact={sidebarCollapsed} />
          {!sidebarCollapsed && (
            <div className="portal-sidebar__brand-text min-w-0 flex-1">
              <div className="portal-sidebar__brand-title truncate">{brandTitle}</div>
              <div className="portal-sidebar__brand-subtitle truncate">{brandSubtitle}</div>
            </div>
          )}
          {mobileMenuOpen && (
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close sidebar"
              className="lg:hidden ml-auto p-1.5 rounded-lg text-slate-200 hover:bg-white/10"
            >
              <X size={18} />
            </button>
          )}
        </div>

        <nav className="portal-sidebar__nav">
          {visibleGroups.map((group) => (
            <div key={group.id}>
              {!sidebarCollapsed && (
                <div className="portal-sidebar__group-label">{group.label}</div>
              )}
              <ul className="list-none m-0 p-0 space-y-1">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const isActive =
                    activePath === item.path || activePath.startsWith(`${item.path}/`);
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => onNavigate(item.path)}
                        aria-current={isActive ? 'page' : undefined}
                        title={sidebarCollapsed ? item.label : undefined}
                        className={`portal-sidebar__item ${isActive ? 'is-active' : ''}`}
                      >
                        <Icon size={18} aria-hidden />
                        {!sidebarCollapsed && (
                          <span className="portal-sidebar__label truncate">{item.label}</span>
                        )}
                        {!sidebarCollapsed && item.badge !== undefined && (
                          <span className="portal-sidebar__badge">{item.badge}</span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="portal-sidebar__footer space-y-1.5">
          <PWAInstallButton variant="sidebar" compact={sidebarCollapsed} />
          <button
            type="button"
            onClick={onSignOut}
            className="portal-sidebar__item"
            title="Sign out"
            aria-label="Sign out"
          >
            <LogOut size={18} aria-hidden />
            {!sidebarCollapsed && <span className="portal-sidebar__label">Sign out</span>}
          </button>
        </div>
      </aside>

      <div className="portal-main">
        <header className="portal-topbar">
          <div className="portal-topbar__left">
            <button
              type="button"
              className="portal-icon-btn lg:hidden"
              onClick={() => setMobileMenuOpen((open) => !open)}
              aria-expanded={mobileMenuOpen}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            >
              {mobileMenuOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
            <button
              type="button"
              className="portal-icon-btn hidden lg:inline-flex shrink-0"
              onClick={() => setSidebarCollapsed((c) => !c)}
              aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {sidebarCollapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
            </button>

            {activeBreadcrumb && (
              <div className="portal-topbar__crumb hidden md:inline-flex min-w-0">
                <span className="truncate max-w-[140px]">{activeBreadcrumb.groupLabel}</span>
                <ChevronRight size={13} className="shrink-0 opacity-60" aria-hidden="true" />
                <span className="portal-topbar__crumb-current truncate max-w-[190px]">
                  {activeBreadcrumb.itemLabel}
                </span>
              </div>
            )}

            <button
              type="button"
              onClick={onSearch}
              disabled={!onSearch}
              className="portal-topbar__search-trigger hidden sm:inline-flex whitespace-nowrap shrink-0"
              aria-label="Quick search"
            >
              <Search size={15} aria-hidden="true" />
              <span>Search portals, students, classes...</span>
              <kbd className="portal-topbar__kbd">Ctrl K</kbd>
            </button>
          </div>

          <div className="portal-topbar__right">
            {onToggleTheme && (
              <button
                type="button"
                className="portal-icon-btn"
                onClick={onToggleTheme}
                aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
              >
                {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
              </button>
            )}

            <button
              type="button"
              className="portal-icon-btn relative"
              onClick={onNotifications}
              disabled={!onNotifications}
              aria-label={
                unreadCount > 0 ? `Notifications (${unreadCount} unread)` : 'Notifications'
              }
            >
              <Bell size={18} />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-md bg-[#b82933] px-1 text-[10px] font-bold text-white tabular-nums">
                  {unreadCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={onProfile}
              disabled={!onProfile}
              className="portal-user-chip"
              aria-label={`Profile menu for ${userName}`}
            >
              <span className="portal-user-chip__avatar" aria-hidden="true">
                {initials}
              </span>
              <span className="hidden sm:block">
                <span className="portal-user-chip__name">{userName}</span>
                <span className="portal-user-chip__role">{userRole}</span>
              </span>
            </button>
          </div>
        </header>

        <main id="portal-shell-main" tabIndex={-1} className="portal-content outline-none">
          {children}
        </main>
      </div>

      <PortalMobileBottomNav
        ariaLabel="Mobile portal navigation"
        items={flatNavItems.slice(0, 4).map((item) => ({
          id: item.id,
          label: item.label,
          icon: item.icon,
          active: activePath === item.path || activePath.startsWith(`${item.path}/`),
          onSelect: () => onNavigate(item.path),
        }))}
        onOpenMore={flatNavItems.length > 0 ? () => setMobileMenuOpen(true) : undefined}
        moreOpen={mobileMenuOpen}
      />
    </div>
  );
}

export default PortalShell;
