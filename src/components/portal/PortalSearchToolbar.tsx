import { useId, type ReactNode } from 'react';
import { Search, X } from 'lucide-react';

export interface PortalSearchToolbarProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  label?: string;
  children?: ReactNode;
  className?: string;
}

export function PortalSearchToolbar({
  value,
  onChange,
  placeholder = 'Search records...',
  label = 'Search records',
  children,
  className = '',
}: PortalSearchToolbarProps) {
  const inputId = useId();

  return (
    <div
      className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${className}`.trim()}
    >
      <div className="relative flex-1 min-w-0 sm:max-w-md">
        <Search
          size={15}
          aria-hidden="true"
          className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ht-text-subtle)] pointer-events-none"
        />
        <label htmlFor={inputId} className="sr-only">
          {label}
        </label>
        <input
          id={inputId}
          type="search"
          value={value}
          placeholder={placeholder}
          onChange={(event) => onChange(event.target.value)}
          className="w-full min-h-[40px] pl-9 pr-9 py-2 rounded-lg border border-[var(--ht-border-strong)] bg-[var(--ht-surface)] text-sm text-[var(--ht-text)] placeholder:text-[var(--ht-text-subtle)] focus:border-[var(--ht-accent)] focus:outline-none focus:ring-2 focus:ring-[var(--ht-accent)]/20 transition-colors"
        />
        {value.length > 0 && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => onChange('')}
            className="absolute right-1.5 top-1/2 -translate-y-1/2 inline-flex items-center justify-center w-7 h-7 rounded-md text-[var(--ht-text-subtle)] hover:text-[var(--ht-text)] hover:bg-[var(--ht-surface-subtle)] transition-colors cursor-pointer"
          >
            <X size={14} aria-hidden="true" />
          </button>
        )}
      </div>

      {children && (
        <div className="flex flex-wrap items-center gap-2 shrink-0">{children}</div>
      )}
    </div>
  );
}

export default PortalSearchToolbar;
