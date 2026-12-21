import { useEffect } from 'react';
import { LogOut, X } from 'lucide-react';

import {
  COLLEGE_BRAND_NAME,
  COLLEGE_LOGO_ALT,
  COLLEGE_LOGO_HEIGHT,
  COLLEGE_LOGO_SRC,
  COLLEGE_LOGO_WIDTH,
} from '../../config/branding';
import { isNavigationPathActive } from '../../config/portal-navigation';
import type { PortalNavigationItemConfig } from '../../types/portal';
import { PWAInstallButton } from '../pwa/PWAInstallButton';
import { PortalNavigationIcon } from './PortalNavigationItem';

export interface PortalMobileNavigationProps {
  open: boolean;
  navigation: PortalNavigationItemConfig[];
  currentPath: string;
  onClose: () => void;
  onNavigate: (path: string) => void;
  onLogout?: () => void;
}

const DEPTH_PADDING_CLASSES = ['pl-3', 'pl-7', 'pl-11', 'pl-14'] as const;

export function PortalMobileNavigation({
  open,
  navigation,
  currentPath,
  onClose,
  onNavigate,
  onLogout,
}: PortalMobileNavigationProps) {
  useEffect(() => {
    if (!open || typeof window === 'undefined') return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    function handleEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onClose();
      }
    }

    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('keydown', handleEscape);
      document.body.style.overflow = previousOverflow;
    };
  }, [open, onClose]);

  if (!open) return null;

  function renderItems(items: readonly PortalNavigationItemConfig[], depth = 0) {
    const indentClass =
      DEPTH_PADDING_CLASSES[Math.min(depth, DEPTH_PADDING_CLASSES.length - 1)] ?? 'pl-3';

    return items.map((item) => {
      const active = isNavigationPathActive(currentPath, item);
      return (
        <div key={item.id}>
          <button
            type="button"
            aria-current={active ? 'page' : undefined}
            onClick={() => {
              onNavigate(item.path);
              onClose();
            }}
            className={`flex w-full min-h-[44px] items-center gap-3 rounded-lg pr-3 py-2 text-left text-sm transition-colors cursor-pointer ${indentClass} ${
              active
                ? 'bg-[var(--ht-accent-soft)] text-[var(--ht-accent-text)] font-semibold'
                : 'text-[var(--ht-text-muted)] font-medium hover:bg-[var(--ht-surface-muted)] hover:text-[var(--ht-text)]'
            }`}
          >
            <PortalNavigationIcon name={item.icon} size={18} className="shrink-0" />
            <span className="truncate">{item.label}</span>
          </button>

          {item.children && item.children.length > 0 && (
            <div className="space-y-0.5">{renderItems(item.children, depth + 1)}</div>
          )}
        </div>
      );
    });
  }

  return (
    <div
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
      className="fixed inset-0 z-50 lg:hidden bg-slate-950/55 backdrop-blur-xs no-print"
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Mobile navigation"
        className="flex h-full w-[min(86vw,320px)] flex-col bg-[var(--ht-surface)] text-[var(--ht-text)] shadow-2xl border-r border-[var(--ht-border)]"
      >
        <div className="flex min-h-[60px] items-center justify-between gap-3 border-b border-[var(--ht-border)] px-4 py-3 ht-pt-safe">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--ht-border)] bg-white p-1">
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
            <span className="font-display truncate text-xs font-extrabold tracking-tight text-[var(--ht-primary)] dark:text-[var(--ht-text)]">
              {COLLEGE_BRAND_NAME}
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation"
            className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg text-[var(--ht-text-muted)] hover:bg-[var(--ht-surface-muted)] hover:text-[var(--ht-text)] transition-colors cursor-pointer"
          >
            <X size={19} aria-hidden="true" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-0.5 scrollview-clean">
          {renderItems(navigation)}
        </nav>

        <div className="border-t border-[var(--ht-border)] p-3 space-y-1 ht-pb-safe empty:hidden">
          <div className="empty:hidden">
            <PWAInstallButton variant="surface" className="w-full justify-start" />
          </div>
          {onLogout && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onLogout();
              }}
              className="flex w-full min-h-[44px] items-center gap-3 rounded-lg px-3 py-2 text-left text-sm font-semibold text-[var(--ht-danger)] hover:bg-[var(--ht-danger-soft)] transition-colors cursor-pointer"
            >
              <LogOut size={18} aria-hidden="true" />
              <span>Sign out</span>
            </button>
          )}
        </div>
      </aside>
    </div>
  );
}
