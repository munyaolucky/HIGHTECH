import type React from 'react';

export type FormFieldProps = {
  id: string;
  label: string;
  name: string;
  value: string | number;
  onChange: (
    event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => void;
  type?: React.HTMLInputTypeAttribute;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  error?: string;
  hint?: string;
  min?: number | string;
  max?: number | string;
  step?: number | string;
  maxLength?: number;
  autoComplete?: string;
  inputMode?: React.HTMLAttributes<HTMLInputElement>['inputMode'];
  className?: string;
};

export function FormField({
  id,
  label,
  name,
  value,
  onChange,
  type = 'text',
  placeholder,
  required = false,
  disabled = false,
  readOnly = false,
  error,
  hint,
  min,
  max,
  step,
  maxLength,
  autoComplete,
  inputMode,
  className = '',
}: FormFieldProps) {
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  const describedBy = [hint ? hintId : '', error ? errorId : ''].filter(Boolean).join(' ') || undefined;

  return (
    <div className={`flex min-w-0 flex-col gap-1.5 ${className}`.trim()}>
      <label
        className="text-[13px] font-semibold text-[var(--ht-text)] leading-snug"
        htmlFor={id}
      >
        {label}
        {required && (
          <span className="ml-1 text-[var(--ht-danger)]" aria-hidden="true">
            *
          </span>
        )}
      </label>

      <input
        id={id}
        name={name}
        type={type}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        required={required}
        disabled={disabled}
        readOnly={readOnly}
        min={min}
        max={max}
        step={step}
        maxLength={maxLength}
        autoComplete={autoComplete}
        inputMode={inputMode}
        aria-invalid={Boolean(error)}
        aria-required={required || undefined}
        aria-describedby={describedBy}
        className={`block w-full min-w-0 min-h-[46px] sm:min-h-[44px] rounded-lg border px-3.5 py-2.5 text-base sm:text-sm text-[var(--ht-text)] placeholder:text-[var(--ht-text-subtle)] transition-colors outline-none disabled:cursor-not-allowed disabled:opacity-60 disabled:bg-[var(--ht-surface-muted)] ${
          error
            ? 'border-[var(--ht-danger)] bg-[var(--ht-danger-soft)]/30 focus-visible:border-[var(--ht-danger)] focus-visible:ring-2 focus-visible:ring-[var(--ht-danger)]/20'
            : 'border-[var(--ht-border-strong)] bg-[var(--ht-surface)] hover:border-[var(--ht-text-subtle)] focus-visible:border-[var(--ht-accent)] focus-visible:ring-2 focus-visible:ring-[var(--ht-accent)]/20'
        }`}
      />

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
