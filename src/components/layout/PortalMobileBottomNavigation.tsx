import { isNavigationPathActive } from '../../config/portal-navigation';
import type { PortalNavigationItemConfig } from '../../types/portal';
import { PortalNavigationIcon } from './PortalNavigationItem';

export interface PortalMobileBottomNavigationProps {
  items: PortalNavigationItemConfig[];
  currentPath: string;
  onNavigate: (path: string) => void;
}

const GRID_COLS_BY_COUNT: Record<number, string> = {
  1: 'grid-cols-1',
  2: 'grid-cols-2',
  3: 'grid-cols-3',
  4: 'grid-cols-4',
  5: 'grid-cols-5',
};

export function PortalMobileBottomNavigation({
  items,
  currentPath,
  onNavigate,
}: PortalMobileBottomNavigationProps) {
  const visibleItems = items.slice(0, 5);
  if (!visibleItems.length) return null;

  const gridClass = GRID_COLS_BY_COUNT[visibleItems.length] ?? 'grid-cols-4';

  return (
    <nav
      aria-label="Quick navigation"
      className={`md:hidden fixed inset-x-0 bottom-0 z-40 grid ${gridClass} items-stretch h-14 px-1 border-t border-[var(--ht-border)] bg-[var(--ht-topbar-bg)] backdrop-blur-md ht-bottom-nav ht-pb-safe no-print`}
    >
      {visibleItems.map((item) => {
        const active = isNavigationPathActive(currentPath, item);
        return (
          <button
            type="button"
            key={item.id}
            onClick={() => onNavigate(item.path)}
            aria-current={active ? 'page' : undefined}
            className={`flex min-w-0 min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-lg px-1 py-1 text-center transition-colors cursor-pointer ${
              active
                ? 'text-[var(--ht-accent-text)] font-semibold'
                : 'text-[var(--ht-text-muted)] font-medium hover:text-[var(--ht-text)]'
            }`}
          >
            <PortalNavigationIcon name={item.icon} size={19} className="shrink-0" />
            <span className="block w-full truncate text-[10px] leading-tight">{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
