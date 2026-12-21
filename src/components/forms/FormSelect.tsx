import { useMemo, useState, type ChangeEvent } from 'react';
import { ChevronDown, Search } from 'lucide-react';

export type SelectOption = {
  label: string;
  value: string;
  disabled?: boolean;
};

export type FormSelectProps = {
  id: string;
  name: string;
  label: string;
  value: string;
  options: readonly SelectOption[];
  onChange: (event: ChangeEvent<HTMLSelectElement>) => void;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  searchable?: boolean;
  searchPlaceholder?: string;
  error?: string;
  hint?: string;
  className?: string;
};

export function FormSelect({
  id,
  name,
  label,
  value,
  options,
  onChange,
  placeholder = 'Select an option',
  required = false,
  disabled = false,
  searchable = false,
  searchPlaceholder = 'Filter options...',
  error,
  hint,
  className = '',
}: FormSelectProps) {
  const [filterQuery, setFilterQuery] = useState('');
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [hint ? hintId : '', error ? errorId : ''].filter(Boolean).join(' ') || undefined;

  const filteredOptions = useMemo(() => {
    const query = filterQuery.trim().toLowerCase();
    if (!searchable || !query) return options;
    return options.filter(
      (option) =>
        option.value === value ||
        option.label.toLowerCase().includes(query) ||
        option.value.toLowerCase().includes(query)
    );
  }, [filterQuery, options, searchable, value]);

  return (
    <div className={`flex min-w-0 flex-col gap-1.5 ${className}`.trim()}>
      <label
        htmlFor={id}
        className="text-[13px] font-semibold text-[var(--ht-text)] leading-snug"
      >
        {label}
        {required && (
          <span className="ml-1 text-[var(--ht-danger)]" aria-hidden="true">
            *
          </span>
        )}
      </label>

      {searchable && (
        <div className="relative">
          <Search
            size={15}
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ht-text-subtle)]"
          />
          <input
            type="search"
            value={filterQuery}
            disabled={disabled}
            onChange={(event) => setFilterQuery(event.target.value)}
            placeholder={searchPlaceholder}
            aria-label={`Filter ${label.toLowerCase()} options`}
            className="block w-full min-h-[38px] rounded-lg border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] pl-9 pr-3 py-1.5 text-sm sm:text-xs text-[var(--ht-text)] placeholder:text-[var(--ht-text-subtle)] outline-none focus-visible:border-[var(--ht-accent)] focus-visible:ring-2 focus-visible:ring-[var(--ht-accent)]/20 disabled:opacity-60"
          />
        </div>
      )}

      <div className="relative">
        <select
          id={id}
          name={name}
          value={value}
          onChange={onChange}
          required={required}
          disabled={disabled}
          aria-invalid={Boolean(error)}
          aria-required={required || undefined}
          aria-describedby={describedBy}
          className={`block w-full min-w-0 min-h-[46px] sm:min-h-[44px] appearance-none rounded-lg border pl-3.5 pr-10 py-2.5 text-base sm:text-sm text-[var(--ht-text)] transition-colors outline-none cursor-pointer disabled:cursor-not-allowed disabled:opacity-60 disabled:bg-[var(--ht-surface-muted)] ${
            error
              ? 'border-[var(--ht-danger)] bg-[var(--ht-danger-soft)]/30 focus-visible:border-[var(--ht-danger)] focus-visible:ring-2 focus-visible:ring-[var(--ht-danger)]/20'
              : 'border-[var(--ht-border-strong)] bg-[var(--ht-surface)] hover:border-[var(--ht-text-subtle)] focus-visible:border-[var(--ht-accent)] focus-visible:ring-2 focus-visible:ring-[var(--ht-accent)]/20'
          }`}
        >
          <option value="">{placeholder}</option>

          {filteredOptions.map((option) => (
            <option key={option.value} value={option.value} disabled={option.disabled}>
              {option.label}
            </option>
          ))}
        </select>
        <ChevronDown
          size={16}
          aria-hidden="true"
          className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[var(--ht-text-muted)]"
        />
      </div>

      {hint && (
        <small id={hintId} className="text-xs leading-relaxed text-[var(--ht-text-muted)]">
          {hint}
        </small>
      )}

      {error && (
        <small id={errorId} className="text-xs font-medium text-[var(--ht-danger)]" role="alert">
          {error}
        </small>
      )}
    </div>
  );
}
