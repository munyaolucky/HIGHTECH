import React from 'react';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'success';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  leadingIcon?: React.ReactNode;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  function Button(
    {
      variant = 'primary',
      size = 'md',
      loading = false,
      disabled,
      leadingIcon,
      children,
      className = '',
      type = 'button',
      ...rest
    },
    ref
  ) {
    const mappedVariant = variant === 'outline' ? 'secondary' : variant;
    const isDisabled = Boolean(disabled || loading);

    return (
      <button
        ref={ref}
        type={type}
        disabled={isDisabled}
        aria-busy={loading || undefined}
        className={`ht-button ht-button--${mappedVariant} ht-button--${size} ${className}`.trim()}
        {...rest}
      >
        {loading ? (
          <span className="ht-spinner" aria-hidden="true" />
        ) : (
          leadingIcon && <span className="inline-flex shrink-0">{leadingIcon}</span>
        )}
        <span>{children}</span>
      </button>
    );
  }
);
