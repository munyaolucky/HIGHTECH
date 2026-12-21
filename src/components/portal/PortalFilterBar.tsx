import type { ReactNode } from 'react';

export interface PortalFilterOption {
  value: string;
  label: string;
  count?: number;
}

export interface PortalFilterBarProps {
  options: readonly PortalFilterOption[];
  value: string;
  onChange: (value: string) => void;
  ariaLabel?: string;
  trailing?: ReactNode;
  className?: string;
}

export function PortalFilterBar({
  options,
  value,
  onChange,
  ariaLabel = 'Filter records',
  trailing,
  className = '',
}: PortalFilterBarProps) {
  return (
    <div
      className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${className}`.trim()}
    >
      <div
        role="group"
        aria-label={ariaLabel}
        className="flex items-center gap-1.5 overflow-x-auto scrollview-clean pb-0.5 min-w-0"
      >
        {options.map((option) => {
          const active = option.value === value;
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(option.value)}
              className={`inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                active
                  ? 'bg-[var(--ht-accent)] border-[var(--ht-accent)] text-white'
                  : 'bg-[var(--ht-surface)] border-[var(--ht-border)] text-[var(--ht-text-muted)] hover:text-[var(--ht-text)] hover:bg-[var(--ht-surface-subtle)]'
              }`}
            >
              <span>{option.label}</span>
              {option.count !== undefined && (
                <span
                  className={`font-mono text-[11px] tabular-nums ${
                    active ? 'text-white/85' : 'text-[var(--ht-text-subtle)]'
                  }`}
                >
                  {option.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {trailing && <div className="flex flex-wrap items-center gap-2 shrink-0">{trailing}</div>}
    </div>
  );
}

export default PortalFilterBar;
