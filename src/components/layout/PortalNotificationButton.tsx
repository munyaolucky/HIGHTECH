import { Bell } from 'lucide-react';

export interface PortalNotificationButtonProps {
  unreadCount: number;
  onClick: () => void;
}

export function PortalNotificationButton({ unreadCount, onClick }: PortalNotificationButtonProps) {
  const safeCount = Math.max(0, Math.floor(unreadCount));

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={safeCount > 0 ? `${safeCount} unread notifications` : 'Notifications'}
      className="relative inline-flex min-h-[44px] min-w-[44px] sm:min-h-[40px] sm:min-w-[40px] shrink-0 items-center justify-center rounded-lg border border-transparent text-[var(--ht-text-muted)] hover:border-[var(--ht-border)] hover:bg-[var(--ht-surface-muted)] hover:text-[var(--ht-text)] transition-colors cursor-pointer"
    >
      <Bell size={19} aria-hidden="true" />

      {safeCount > 0 && (
        <span className="absolute top-0.5 right-0.5 inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-md bg-[#b82933] px-1 font-mono text-[10px] font-bold leading-none text-white tabular-nums">
          {safeCount > 99 ? '99+' : safeCount}
        </span>
      )}
    </button>
  );
}
