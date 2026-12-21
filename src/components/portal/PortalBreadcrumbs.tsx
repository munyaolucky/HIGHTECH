import { ChevronRight, Home } from 'lucide-react';

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export interface PortalBreadcrumbsProps {
  items: readonly BreadcrumbItem[];
  onNavigate?: (href: string) => void;
  homeHref?: string;
  homeLabel?: string;
  className?: string;
}

export function PortalBreadcrumbs({
  items,
  onNavigate,
  homeHref = '/portal',
  homeLabel = 'Portal home',
  className = '',
}: PortalBreadcrumbsProps) {
  return (
    <nav
      aria-label="Breadcrumb"
      className={`flex flex-wrap items-center gap-1.5 text-xs text-[var(--ht-text-muted)] ${className}`.trim()}
    >
      <a
        href={homeHref}
        aria-label={homeLabel}
        onClick={(event) => {
          if (!onNavigate) return;
          event.preventDefault();
          onNavigate(homeHref);
        }}
        className="inline-flex items-center justify-center p-1 -ml-1 rounded-md text-[var(--ht-text-muted)] hover:text-[var(--ht-accent-text)] hover:bg-[var(--ht-surface-subtle)] transition-colors"
      >
        <Home size={13} aria-hidden="true" />
      </a>

      {items.map((item, index) => {
        const isLast = index === items.length - 1;
        return (
          <span key={`${item.label}-${index}`} className="inline-flex items-center gap-1.5 min-w-0">
            <ChevronRight
              size={13}
              aria-hidden="true"
              className="text-[var(--ht-text-subtle)] shrink-0"
            />
            {item.href && !isLast ? (
              <a
                href={item.href}
                onClick={(event) => {
                  if (!onNavigate) return;
                  event.preventDefault();
                  onNavigate(item.href!);
                }}
                className="font-medium text-[var(--ht-text-muted)] hover:text-[var(--ht-accent-text)] transition-colors truncate max-w-[200px]"
              >
                {item.label}
              </a>
            ) : (
              <span
                aria-current={isLast ? 'page' : undefined}
                className={`truncate max-w-[240px] ${
                  isLast ? 'font-semibold text-[var(--ht-text)]' : 'font-normal text-[var(--ht-text-muted)]'
                }`}
              >
                {item.label}
              </span>
            )}
          </span>
        );
      })}
    </nav>
  );
}

export default PortalBreadcrumbs;
