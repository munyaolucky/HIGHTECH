import { ChevronRight, Menu, Search } from 'lucide-react';

import { COLLEGE_BRAND_NAME } from '../../config/branding';
import type { PortalBreadcrumbItem, PortalUser } from '../../types/portal';
import { PortalNotificationButton } from './PortalNotificationButton';
import { PortalProfileMenu } from './PortalProfileMenu';

export interface PortalTopbarProps {
  user: PortalUser;
  title?: string;
  breadcrumbs?: PortalBreadcrumbItem[];
  unreadCount: number;
  onOpenMobileMenu: () => void;
  onOpenSearch: () => void;
  onOpenNotifications: () => void;
  onNavigate: (path: string) => void;
  onLogout: () => void;
}

export function PortalTopbar({
  user,
  title = `${COLLEGE_BRAND_NAME} Portal`,
  breadcrumbs,
  unreadCount,
  onOpenMobileMenu,
  onOpenSearch,
  onOpenNotifications,
  onNavigate,
  onLogout,
}: PortalTopbarProps) {
  return (
    <header className="sticky top-0 z-30 flex min-h-[56px] lg:min-h-[64px] items-center justify-between gap-3 sm:gap-6 border-b border-[var(--ht-border)] bg-[var(--ht-topbar-bg)] backdrop-blur-md px-3 sm:px-5 lg:px-6 ht-pt-safe no-print">
      <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="inline-flex lg:hidden min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg text-[var(--ht-text-muted)] hover:bg-[var(--ht-surface-muted)] hover:text-[var(--ht-text)] transition-colors cursor-pointer"
        >
          <Menu size={20} aria-hidden="true" />
        </button>

        <div className="min-w-0 flex-1">
          {breadcrumbs && breadcrumbs.length > 0 && (
            <nav
              aria-label="Breadcrumb"
              className="hidden md:flex items-center gap-1 text-[11px] text-[var(--ht-text-subtle)] mb-0.5 min-w-0"
            >
              {breadcrumbs.map((crumb, index) => {
                const isLast = index === breadcrumbs.length - 1;
                return (
                  <span key={`${crumb.label}-${index}`} className="inline-flex items-center gap-1 min-w-0">
                    {index > 0 && (
                      <ChevronRight size={12} aria-hidden="true" className="shrink-0 opacity-60" />
                    )}
                    {crumb.href && !isLast ? (
                      <button
                        type="button"
                        onClick={() => onNavigate(crumb.href!)}
                        className="truncate max-w-[140px] hover:text-[var(--ht-text)] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        {crumb.label}
                      </button>
                    ) : (
                      <span
                        className={`truncate max-w-[160px] whitespace-nowrap ${
                          isLast ? 'font-medium text-[var(--ht-text-muted)]' : ''
                        }`}
                      >
                        {crumb.label}
                      </span>
                    )}
                  </span>
                );
              })}
            </nav>
          )}

          <div className="font-display truncate text-sm lg:text-base font-bold tracking-tight text-[var(--ht-primary)] dark:text-[var(--ht-text)] leading-tight">
            {title}
          </div>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
        <button
          type="button"
          onClick={onOpenSearch}
          aria-label="Search portal"
          className="inline-flex min-h-[44px] min-w-[44px] sm:min-h-[38px] sm:min-w-0 items-center justify-center sm:justify-start gap-2 rounded-lg border border-transparent sm:border-[var(--ht-border)] bg-transparent sm:bg-[var(--ht-surface)] px-0 sm:px-3 text-xs font-medium text-[var(--ht-text-muted)] hover:border-[var(--ht-border-strong)] hover:text-[var(--ht-text)] transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Search size={16} aria-hidden="true" className="shrink-0" />
          <span className="hidden sm:inline">Search portal</span>
          <kbd className="hidden md:inline-flex items-center rounded border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[var(--ht-text-subtle)]">
            Ctrl K
          </kbd>
        </button>

        <PortalNotificationButton unreadCount={unreadCount} onClick={onOpenNotifications} />

        <PortalProfileMenu user={user} onNavigate={onNavigate} onLogout={onLogout} />
      </div>
    </header>
  );
}
