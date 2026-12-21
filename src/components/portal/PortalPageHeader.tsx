import type { ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';

export interface PortalPageHeaderProps {
  title: string;
  description?: string;
  eyebrow?: string;
  actions?: ReactNode;
  backAction?: () => void;
  backLabel?: string;
  children?: ReactNode;
  className?: string;
}

export function PortalPageHeader({
  title,
  description,
  eyebrow,
  actions,
  backAction,
  backLabel = 'Back',
  children,
  className = '',
}: PortalPageHeaderProps) {
  return (
    <header
      className={`flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-[var(--ht-border)] ${className}`.trim()}
    >
      <div className="min-w-0 flex-1 space-y-1.5">
        {backAction && (
          <div className="mb-1">
            <button
              type="button"
              onClick={backAction}
              aria-label={backLabel === 'Back' ? 'Go back' : backLabel}
              className="inline-flex items-center gap-1.5 min-h-[36px] -ml-2 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[var(--ht-text-muted)] hover:text-[var(--ht-text)] hover:bg-[var(--ht-surface-subtle)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft size={15} aria-hidden="true" />
              <span>{backLabel}</span>
            </button>
          </div>
        )}

        {eyebrow && (
          <p className="text-xs font-medium text-[var(--ht-text-muted)] leading-snug">{eyebrow}</p>
        )}

        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[var(--ht-text)] text-balance leading-tight">
          {title}
        </h1>

        {description && (
          <p className="text-sm text-[var(--ht-text-muted)] max-w-2xl leading-relaxed">
            {description}
          </p>
        )}

        {children}
      </div>

      {actions && (
        <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>
      )}
    </header>
  );
}

export default PortalPageHeader;
