import { useState } from 'react';
import { ChevronLeft, ChevronRight, LogOut, Settings } from 'lucide-react';

import {
  COLLEGE_BRAND_NAME,
  COLLEGE_LOGO_ALT,
  COLLEGE_LOGO_HEIGHT,
  COLLEGE_LOGO_SRC,
  COLLEGE_LOGO_WIDTH,
} from '../../config/branding';
import { PORTAL_ROLE_LABELS } from '../../config/portal-permissions';
import type { PortalNavigationItemConfig, PortalUser } from '../../types/portal';
import { PWAInstallButton } from '../pwa/PWAInstallButton';
import { PortalNavigationGroup } from './PortalNavigationGroup';

export interface PortalSidebarProps {
  user: PortalUser;
  navigation: PortalNavigationItemConfig[];
  currentPath: string;
  collapsed: boolean;
  onToggle: () => void;
  onNavigate: (path: string) => void;
  onLogout: () => void;
  campusLabel?: string;
}

function getInitials(name: string): string {
  return (
    name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('') || 'HT'
  );
}

export function PortalSidebar({
  user,
  navigation,
  currentPath,
  collapsed,
  onToggle,
  onNavigate,
  onLogout,
  campusLabel = 'Kitengela Campus',
}: PortalSidebarProps) {
  const [avatarFailed, setAvatarFailed] = useState(false);

  return (
    <aside
      aria-label="Main navigation"
      className={`hidden lg:flex fixed inset-y-0 left-0 z-40 flex-col border-r border-[var(--ht-border)] bg-[var(--ht-surface)] text-[var(--ht-text)] no-print ${
        collapsed ? 'w-[72px]' : 'w-[264px]'
      }`}
    >
      <div
        className={`flex min-h-[68px] items-center gap-3 border-b border-[var(--ht-border)] px-3.5 py-3 ${
          collapsed ? 'justify-center' : ''
        }`}
      >
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--ht-border)] bg-white p-1">
          <img
            src={COLLEGE_LOGO_SRC}
            alt={COLLEGE_LOGO_ALT}
            width={COLLEGE_LOGO_WIDTH}
            height={COLLEGE_LOGO_HEIGHT}
            referrerPolicy="no-referrer"
            decoding="async"
            className="h-full w-full object-contain"
          />
        </div>

        {!collapsed && (
          <div className="min-w-0 flex-1 leading-tight">
            <div className="font-display text-xs font-extrabold tracking-tight text-[var(--ht-primary)] dark:text-[var(--ht-text)] truncate">
              {COLLEGE_BRAND_NAME}
            </div>
            <div className="text-[11px] text-[var(--ht-text-subtle)] truncate mt-0.5">
              {campusLabel}
            </div>
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={onToggle}
        aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        aria-expanded={!collapsed}
        className="absolute top-[74px] -right-3.5 z-10 inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--ht-border)] bg-[var(--ht-surface)] text-[var(--ht-text-muted)] hover:text-[var(--ht-text)] hover:border-[var(--ht-border-strong)] shadow-xs transition-colors cursor-pointer"
      >
        {collapsed ? (
          <ChevronRight size={15} aria-hidden="true" />
        ) : (
          <ChevronLeft size={15} aria-hidden="true" />
        )}
      </button>

      <div
        className={`flex min-h-[64px] items-center gap-2.5 border-b border-[var(--ht-border)] px-3.5 py-3 ${
          collapsed ? 'justify-center' : ''
        }`}
      >
        <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-[var(--ht-accent-soft)] text-xs font-bold text-[var(--ht-accent-text)]">
          {user.avatarUrl && !avatarFailed ? (
            <img
              src={user.avatarUrl}
              alt={user.name}
              referrerPolicy="no-referrer"
              onError={() => setAvatarFailed(true)}
              className="h-full w-full object-cover"
            />
          ) : (
            <span aria-hidden="true">{getInitials(user.name)}</span>
          )}
        </div>

        {!collapsed && (
          <div className="min-w-0 flex-1 leading-tight">
            <div className="truncate text-xs font-semibold text-[var(--ht-text)]">{user.name}</div>
            <div className="truncate text-[11px] text-[var(--ht-text-subtle)] mt-0.5">
              {PORTAL_ROLE_LABELS[user.role]}
            </div>
          </div>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-1 scrollview-clean">
        {!collapsed && (
          <div className="px-3 pb-1.5 text-[11px] font-semibold text-[var(--ht-text-subtle)]">
            Navigation
          </div>
        )}

        {navigation.map((item) => (
          <PortalNavigationGroup
            key={item.id}
            item={item}
            currentPath={currentPath}
            collapsed={collapsed}
            onNavigate={onNavigate}
          />
        ))}
      </nav>

      <div className="border-t border-[var(--ht-border)] p-2.5 space-y-1">
        <div className="empty:hidden">
          <PWAInstallButton
            variant="surface"
            compact={collapsed}
            className={collapsed ? 'w-full justify-center px-0' : 'w-full justify-start'}
          />
        </div>

        <button
          type="button"
          onClick={() => onNavigate('/portal/settings')}
          title={collapsed ? 'Settings' : undefined}
          aria-label={collapsed ? 'Settings' : undefined}
          className={`flex w-full min-h-[42px] items-center gap-3 rounded-lg px-3 py-2 text-left text-[13px] font-medium text-[var(--ht-text-muted)] hover:bg-[var(--ht-surface-muted)] hover:text-[var(--ht-text)] transition-colors cursor-pointer whitespace-nowrap ${
            collapsed ? 'justify-center px-2' : ''
          }`}
        >
          <Settings size={18} className="shrink-0" aria-hidden="true" />
          {!collapsed && <span className="truncate">Settings</span>}
        </button>

        <button
          type="button"
          onClick={onLogout}
          title={collapsed ? 'Sign out' : undefined}
          aria-label={collapsed ? 'Sign out' : undefined}
          className={`flex w-full min-h-[42px] items-center gap-3 rounded-lg px-3 py-2 text-left text-[13px] font-medium text-[var(--ht-danger)] hover:bg-[var(--ht-danger-soft)] transition-colors cursor-pointer whitespace-nowrap ${
            collapsed ? 'justify-center px-2' : ''
          }`}
        >
          <LogOut size={18} className="shrink-0" aria-hidden="true" />
          {!collapsed && <span className="truncate">Sign out</span>}
        </button>
      </div>
    </aside>
  );
}
