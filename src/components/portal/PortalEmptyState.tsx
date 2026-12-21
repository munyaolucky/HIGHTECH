import type { ReactNode } from 'react';
import { Inbox } from 'lucide-react';

export interface PortalEmptyStateProps {
  title?: string;
  description?: string;
  icon?: ReactNode;
  action?: ReactNode;
  className?: string;
}

export function PortalEmptyState({
  title = 'No records found',
  description = 'There is currently no information to display.',
  icon,
  action,
  className = '',
}: PortalEmptyStateProps) {
  return (
    <div
      role="status"
      className={`rounded-xl border border-dashed border-[var(--ht-border-strong)] bg-[var(--ht-surface)] px-5 py-10 text-center flex flex-col items-center gap-2 ${className}`.trim()}
    >
      <div
        aria-hidden="true"
        className="w-12 h-12 rounded-xl bg-[var(--ht-surface-subtle)] text-[var(--ht-accent-text)] flex items-center justify-center mb-1"
      >
        {icon ?? <Inbox size={22} />}
      </div>
      <h3 className="font-display text-sm sm:text-base font-bold text-[var(--ht-text)]">{title}</h3>
      <p className="text-xs sm:text-sm text-[var(--ht-text-muted)] max-w-md leading-relaxed">
        {description}
      </p>
      {action && <div className="pt-2">{action}</div>}
    </div>
  );
}

export default PortalEmptyState;
