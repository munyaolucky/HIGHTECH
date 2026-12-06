import React, { useId } from 'react';

export interface FieldProps {
  label: string;
  hint?: string;
  error?: string;
  required?: boolean;
  children: (inputProps: {
    id: string;
    'aria-invalid'?: true;
    'aria-describedby'?: string;
  }) => React.ReactNode;
}

export function Field({ label, hint, error, required, children }: FieldProps) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errId = error ? `${id}-err` : undefined;
  const describedBy = [hintId, errId].filter(Boolean).join(' ') || undefined;

  return (
    <div className="ht-field">
      <label htmlFor={id} className="ht-field__label">
        <span>{label}</span>
        {required && (
          <span className="ht-field__req" aria-hidden="true">
            *
          </span>
        )}
      </label>
      {children({
        id,
        'aria-invalid': error ? true : undefined,
        'aria-describedby': describedBy,
      })}
      {hint && !error && (
        <p id={hintId} className="ht-field__hint">
          {hint}
        </p>
      )}
      {error && (
        <p id={errId} role="alert" className="ht-field__error">
          {error}
        </p>
      )}
    </div>
  );
}
