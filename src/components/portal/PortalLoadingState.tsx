export interface PortalLoadingStateProps {
  label?: string;
  rows?: number;
  className?: string;
}

const ROW_WIDTH_CLASSES = ['w-full', 'w-11/12', 'w-5/6', 'w-4/5', 'w-3/4', 'w-2/3'] as const;

export function PortalLoadingState({
  label = 'Loading information...',
  rows = 4,
  className = '',
}: PortalLoadingStateProps) {
  const safeRows = Math.max(1, Math.min(rows, 12));

  return (
    <section
      role="status"
      aria-busy="true"
      aria-live="polite"
      className={`rounded-xl border border-[var(--ht-border)] bg-[var(--ht-surface)] p-5 sm:p-6 ${className}`.trim()}
    >
      <div className="w-full max-w-xl space-y-3">
        <p className="text-xs font-medium text-[var(--ht-text-muted)]">{label}</p>
        {Array.from({ length: safeRows }).map((_, index) => (
          <div
            key={index}
            aria-hidden="true"
            className={`hitech-skeleton h-3.5 rounded-md ${ROW_WIDTH_CLASSES[index % ROW_WIDTH_CLASSES.length]}`}
          />
        ))}
      </div>
    </section>
  );
}

export default PortalLoadingState;
