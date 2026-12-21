import type React from 'react';

export type FormTextareaProps = {
  id: string;
  name: string;
  label: string;
  value: string;
  onChange: (event: React.ChangeEvent<HTMLTextAreaElement>) => void;
  placeholder?: string;
  rows?: number;
  maxLength?: number;
  required?: boolean;
  disabled?: boolean;
  error?: string;
  hint?: string;
  className?: string;
};

export function FormTextarea({
  id,
  name,
  label,
  value,
  onChange,
  placeholder,
  rows = 4,
  maxLength,
  required = false,
  disabled = false,
  error,
  hint,
  className = '',
}: FormTextareaProps) {
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [hint ? hintId : '', error ? errorId : ''].filter(Boolean).join(' ') || undefined;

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

      <textarea
        id={id}
        name={name}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        rows={rows}
        maxLength={maxLength}
        required={required}
        disabled={disabled}
        aria-invalid={Boolean(error)}
        aria-required={required || undefined}
        aria-describedby={describedBy}
        className={`block w-full min-w-0 min-h-[108px] resize-y rounded-lg border px-3.5 py-2.5 text-base sm:text-sm leading-relaxed text-[var(--ht-text)] placeholder:text-[var(--ht-text-subtle)] transition-colors outline-none disabled:cursor-not-allowed disabled:opacity-60 disabled:bg-[var(--ht-surface-muted)] ${
          error
            ? 'border-[var(--ht-danger)] bg-[var(--ht-danger-soft)]/30 focus-visible:border-[var(--ht-danger)] focus-visible:ring-2 focus-visible:ring-[var(--ht-danger)]/20'
            : 'border-[var(--ht-border-strong)] bg-[var(--ht-surface)] hover:border-[var(--ht-text-subtle)] focus-visible:border-[var(--ht-accent)] focus-visible:ring-2 focus-visible:ring-[var(--ht-accent)]/20'
        }`}
      />

      {(hint || maxLength !== undefined) && (
        <div className="flex items-start justify-between gap-3">
          {hint ? (
            <small id={hintId} className="text-xs leading-relaxed text-[var(--ht-text-muted)]">
              {hint}
            </small>
          ) : (
            <span />
          )}

          {maxLength !== undefined && (
            <span className="font-mono text-[11px] tabular-nums text-[var(--ht-text-subtle)] whitespace-nowrap shrink-0">
              {value.length}/{maxLength}
            </span>
          )}
        </div>
      )}

      {error && (
        <small id={errorId} className="text-xs font-medium text-[var(--ht-danger)]" role="alert">
          {error}
        </small>
      )}
    </div>
  );
}
