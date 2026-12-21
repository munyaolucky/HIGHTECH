import type React from 'react';
import { Menu } from 'lucide-react';

export interface MobileNavItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ size?: number }>;
  active?: boolean;
  onSelect: () => void;
}

export interface PortalMobileBottomNavProps {
  items: readonly MobileNavItem[];
  onOpenMore?: () => void;
  moreOpen?: boolean;
  moreLabel?: string;
  ariaLabel?: string;
  className?: string;
}

const GRID_COLS_CLASS: Record<number, string> = {
  1: 'grid-cols-1',
  2: 'grid-cols-2',
  3: 'grid-cols-3',
  4: 'grid-cols-4',
  5: 'grid-cols-5',
};

function shortNavLabel(label: string): string {
  const cleaned = label.trim();
  if (cleaned.length <= 12) return cleaned;
  const firstWord = cleaned.split(/[\s/&]+/)[0] ?? cleaned;
  return firstWord.length <= 12 ? firstWord : `${firstWord.slice(0, 11)}…`;
}

export function PortalMobileBottomNav({
  items,
  onOpenMore,
  moreOpen = false,
  moreLabel = 'More',
  ariaLabel = 'Mobile primary navigation',
  className = '',
}: PortalMobileBottomNavProps) {
  const maxPrimary = onOpenMore ? 4 : 5;
  const primaryItems = items.slice(0, maxPrimary);
  const totalSlots = primaryItems.length + (onOpenMore ? 1 : 0);

  if (totalSlots === 0) return null;

  return (
    <nav
      aria-label={ariaLabel}
      className={`ht-bottom-nav no-print md:hidden fixed inset-x-0 bottom-0 z-30 bg-[var(--ht-topbar-bg)] backdrop-blur-md border-t border-[var(--ht-border)] ht-pb-safe ${className}`.trim()}
    >
      <div className={`h-14 px-1.5 grid items-center gap-0.5 ${GRID_COLS_CLASS[totalSlots] ?? 'grid-cols-5'}`}>
        {primaryItems.map((item) => {
          const Icon = item.icon;
          const isActive = Boolean(item.active);
          return (
            <button
              key={item.id}
              type="button"
              onClick={item.onSelect}
              aria-current={isActive ? 'page' : undefined}
              aria-label={item.label}
              className={`min-h-[44px] min-w-[44px] px-1 flex flex-col items-center justify-center gap-0.5 rounded-lg text-[10px] font-semibold tracking-tight transition-colors cursor-pointer ${
                isActive
                  ? 'text-[var(--ht-accent-text)] bg-[var(--ht-accent-soft)]'
                  : 'text-[var(--ht-text-muted)] hover:text-[var(--ht-text)]'
              }`}
            >
              <span aria-hidden="true" className="shrink-0">
                <Icon size={18} />
              </span>
              <span className="max-w-full truncate leading-none">{shortNavLabel(item.label)}</span>
            </button>
          );
        })}

        {onOpenMore && (
          <button
            type="button"
            onClick={onOpenMore}
            aria-expanded={moreOpen}
            aria-label={`Open ${moreLabel.toLowerCase()} navigation menu`}
            className={`min-h-[44px] min-w-[44px] px-1 flex flex-col items-center justify-center gap-0.5 rounded-lg text-[10px] font-semibold tracking-tight transition-colors cursor-pointer ${
              moreOpen
                ? 'text-[var(--ht-accent-text)] bg-[var(--ht-accent-soft)]'
                : 'text-[var(--ht-text-muted)] hover:text-[var(--ht-text)]'
            }`}
          >
            <Menu size={18} aria-hidden="true" className="shrink-0" />
            <span className="max-w-full truncate leading-none">{moreLabel}</span>
          </button>
        )}
      </div>
    </nav>
  );
}

export default PortalMobileBottomNav;
