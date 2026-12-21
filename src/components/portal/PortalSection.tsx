import type { ReactNode } from 'react';

export interface PortalSectionProps {
  title?: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  surface?: boolean;
}

export function PortalSection({
  title,
  description,
  actions,
  children,
  className = '',
  surface = true,
}: PortalSectionProps) {
  const containerClass = surface
    ? 'bg-[var(--ht-surface)] border border-[var(--ht-border)] rounded-xl p-4 sm:p-6 space-y-4 min-w-0'
    : 'space-y-4 min-w-0';

  return (
    <section className={`${containerClass} ${className}`.trim()}>
      {(title || description || actions) && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            {title && (
              <h2 className="font-display text-base font-bold tracking-tight text-[var(--ht-text)] leading-snug">
                {title}
              </h2>
            )}
            {description && (
              <p className="text-xs sm:text-sm text-[var(--ht-text-muted)] mt-0.5 leading-relaxed">
                {description}
              </p>
            )}
          </div>

          {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
        </div>
      )}

      {children}
    </section>
  );
}

export default PortalSection;
