import type React from 'react';

export type FormSectionProps = {
  title: string;
  description?: string;
  children: React.ReactNode;
  columns?: 1 | 2 | 3;
  className?: string;
};

const COLUMN_CLASSES: Record<1 | 2 | 3, string> = {
  1: 'grid-cols-1',
  2: 'grid-cols-1 sm:grid-cols-2',
  3: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3',
};

export function FormSection({
  title,
  description,
  children,
  columns = 2,
  className = '',
}: FormSectionProps) {
  return (
    <section
      className={`rounded-xl border border-[var(--ht-border)] bg-[var(--ht-surface)] p-4 sm:p-6 space-y-5 ${className}`.trim()}
    >
      <div className="space-y-1">
        <h3 className="font-display text-base font-bold text-[var(--ht-text)] leading-snug">
          {title}
        </h3>
        {description && (
          <p className="text-xs sm:text-[13px] leading-relaxed text-[var(--ht-text-muted)]">
            {description}
          </p>
        )}
      </div>

      <div className={`grid w-full gap-4 sm:gap-5 ${COLUMN_CLASSES[columns]}`}>{children}</div>
    </section>
  );
}
