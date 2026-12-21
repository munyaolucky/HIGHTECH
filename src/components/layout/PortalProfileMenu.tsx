import { useEffect, useRef, useState } from 'react';
import { ChevronDown, LogOut, Settings, UserRound } from 'lucide-react';

import { PORTAL_ROLE_LABELS } from '../../config/portal-permissions';
import type { PortalUser } from '../../types/portal';

export interface PortalProfileMenuProps {
  user: PortalUser;
  onNavigate: (path: string) => void;
  onLogout: () => void;
}

export function PortalProfileMenu({ user, onNavigate, onLogout }: PortalProfileMenuProps) {
  const [open, setOpen] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open || typeof document === 'undefined') return;

    function closeOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    }

    document.addEventListener('mousedown', closeOutside);
    document.addEventListener('keydown', closeOnEscape);

    return () => {
      document.removeEventListener('mousedown', closeOutside);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [open]);

  const initials =
    user.name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('') || 'HT';

  return (
    <div className="relative shrink-0" ref={menuRef}>
      <button
        type="button"
        onClick={() => setOpen((previous) => !previous)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={`Account menu for ${user.name}`}
        className="inline-flex min-h-[44px] sm:min-h-[40px] items-center gap-2 rounded-lg px-1.5 py-1 text-left text-[var(--ht-text)] hover:bg-[var(--ht-surface-muted)] transition-colors cursor-pointer whitespace-nowrap"
      >
        <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-[var(--ht-accent-soft)] text-xs font-bold text-[var(--ht-accent-text)]">
          {user.avatarUrl && !avatarFailed ? (
            <img
              src={user.avatarUrl}
              alt={user.name}
              referrerPolicy="no-referrer"
              onError={() => setAvatarFailed(true)}
              className="h-full w-full object-cover"
            />
          ) : (
            <span aria-hidden="true">{initials}</span>
          )}
        </span>

        <span className="hidden sm:flex max-w-[144px] flex-col leading-tight min-w-0">
          <span className="truncate text-xs font-semibold text-[var(--ht-text)]">{user.name}</span>
          <span className="truncate text-[11px] text-[var(--ht-text-subtle)]">
            {PORTAL_ROLE_LABELS[user.role]}
          </span>
        </span>

        <ChevronDown
          size={15}
          aria-hidden="true"
          className={`hidden sm:block shrink-0 text-[var(--ht-text-muted)] transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-[calc(100%+8px)] z-50 w-60 rounded-xl border border-[var(--ht-border)] bg-[var(--ht-surface)] p-1.5 text-[var(--ht-text)] shadow-[var(--ht-shadow-md)]"
        >
          <div className="px-2.5 py-2 border-b border-[var(--ht-border)] mb-1">
            <div className="truncate text-xs font-semibold text-[var(--ht-text)]">{user.name}</div>
            <div className="truncate text-[11px] text-[var(--ht-text-subtle)] mt-0.5">
              {user.email}
            </div>
          </div>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onNavigate('/portal/profile');
            }}
            className="flex w-full min-h-[40px] items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-[var(--ht-text)] hover:bg-[var(--ht-surface-muted)] transition-colors cursor-pointer"
          >
            <UserRound size={16} aria-hidden="true" className="text-[var(--ht-text-muted)]" />
            <span>My Profile</span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onNavigate('/portal/settings');
            }}
            className="flex w-full min-h-[40px] items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-[var(--ht-text)] hover:bg-[var(--ht-surface-muted)] transition-colors cursor-pointer"
          >
            <Settings size={16} aria-hidden="true" className="text-[var(--ht-text-muted)]" />
            <span>Settings</span>
          </button>

          <div className="my-1 border-t border-[var(--ht-border)]" role="separator" />

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onLogout();
            }}
            className="flex w-full min-h-[40px] items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-semibold text-[var(--ht-danger)] hover:bg-[var(--ht-danger-soft)] transition-colors cursor-pointer"
          >
            <LogOut size={16} aria-hidden="true" />
            <span>Sign out</span>
          </button>
        </div>
      )}
    </div>
  );
}
