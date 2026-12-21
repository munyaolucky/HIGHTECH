import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Loader2 } from 'lucide-react';

export type PortalActionVariant = 'primary' | 'secondary' | 'danger' | 'ghost';
export type PortalActionSize = 'sm' | 'md' | 'lg';

export interface PortalActionButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: PortalActionVariant;
  size?: PortalActionSize;
  loading?: boolean;
  icon?: ReactNode;
  children: ReactNode;
}

const VARIANT_CLASS: Record<PortalActionVariant, string> = {
  primary:
    'bg-[var(--ht-accent)] hover:bg-[var(--ht-accent-hover)] text-[var(--ht-accent-foreground)] border-transparent',
  secondary:
    'bg-[var(--ht-surface)] hover:bg-[var(--ht-surface-muted)] text-[var(--ht-text)] border-[var(--ht-border-strong)]',
  danger: 'bg-[#b82933] hover:bg-[#961f28] text-white border-transparent',
  ghost:
    'bg-transparent hover:bg-[var(--ht-surface-subtle)] text-[var(--ht-text-muted)] hover:text-[var(--ht-text)] border-transparent',
};

const SIZE_CLASS: Record<PortalActionSize, string> = {
  sm: 'min-h-[36px] px-3 py-1.5 text-xs',
  md: 'min-h-[40px] px-4 py-2 text-xs sm:text-sm',
  lg: 'min-h-[44px] px-5 py-2.5 text-sm',
};

export function PortalActionButton({
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled,
  icon,
  type = 'button',
  className = '',
  children,
  ...rest
}: PortalActionButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`inline-flex items-center justify-center gap-2 rounded-lg border font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed ${VARIANT_CLASS[variant]} ${SIZE_CLASS[size]} ${className}`.trim()}
      {...rest}
    >
      {loading ? (
        <Loader2 size={15} className="ht-spin shrink-0" aria-hidden="true" />
      ) : (
        icon && (
          <span className="shrink-0" aria-hidden="true">
            {icon}
          </span>
        )
      )}
      <span>{children}</span>
    </button>
  );
}

export default PortalActionButton;
