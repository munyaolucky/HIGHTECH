import type { ReactNode } from 'react';
import { Minus, TrendingDown, TrendingUp } from 'lucide-react';

export type TrendDirection = 'up' | 'down' | 'neutral';
export type PortalStatTone = 'default' | 'primary' | 'success' | 'warning' | 'danger' | 'info';

export interface PortalStatCardProps {
  label?: string;
  title?: string;
  value: string | number;
  description?: string;
  icon?: ReactNode;
  tone?: PortalStatTone;
  trend?: {
    direction: TrendDirection;
    value: string;
    label?: string;
  };
  onClick?: () => void;
  className?: string;
}

const VALUE_TONE_CLASS: Record<PortalStatTone, string> = {
  default: 'text-[var(--ht-text)]',
  primary: 'text-[var(--ht-accent-text)]',
  info: 'text-[var(--ht-info)]',
  success: 'text-[var(--ht-success)]',
  warning: 'text-[var(--ht-warning)]',
  danger: 'text-[var(--ht-danger)]',
};

const ICON_TONE_CLASS: Record<PortalStatTone, string> = {
  default: 'bg-[var(--ht-accent-soft)] text-[var(--ht-accent-text)]',
  primary: 'bg-[var(--ht-accent-soft)] text-[var(--ht-accent-text)]',
  info: 'bg-[var(--ht-info-soft)] text-[var(--ht-info)]',
  success: 'bg-[var(--ht-success-soft)] text-[var(--ht-success)]',
  warning: 'bg-[var(--ht-warning-soft)] text-[var(--ht-warning)]',
  danger: 'bg-[var(--ht-danger-soft)] text-[var(--ht-danger)]',
};

export function PortalStatCard({
  label,
  title,
  value,
  description,
  icon,
  tone = 'default',
  trend,
  onClick,
  className = '',
}: PortalStatCardProps) {
  const heading = label ?? title ?? '';

  const content = (
    <div className="w-full min-w-0 flex flex-col gap-2">
      <div className="flex items-start justify-between gap-3">
        <span className="text-xs font-medium text-[var(--ht-text-subtle)] leading-snug">
          {heading}
        </span>
        {icon && (
          <span
            aria-hidden="true"
            className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${ICON_TONE_CLASS[tone]}`}
          >
            {icon}
          </span>
        )}
      </div>

      <div
        className={`font-display text-2xl font-bold tracking-tight tabular-nums leading-tight ${VALUE_TONE_CLASS[tone]}`}
      >
        {value}
      </div>

      {(description || trend) && (
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--ht-text-muted)] pt-0.5">
          {trend && (
            <span
              className={`inline-flex items-center gap-1 font-semibold tabular-nums ${
                trend.direction === 'up'
                  ? 'text-[var(--ht-success)]'
                  : trend.direction === 'down'
                    ? 'text-[var(--ht-danger)]'
                    : 'text-[var(--ht-text-muted)]'
              }`}
            >
              {trend.direction === 'up' && (
                <TrendingUp size={14} aria-label="Increasing" />
              )}
              {trend.direction === 'down' && (
                <TrendingDown size={14} aria-label="Decreasing" />
              )}
              {trend.direction === 'neutral' && (
                <Minus size={14} aria-label="Unchanged" />
              )}
              <span>{trend.value}</span>
              {trend.label && (
                <span className="font-normal text-[var(--ht-text-muted)]">{trend.label}</span>
              )}
            </span>
          )}
          {description && <span className="leading-snug">{description}</span>}
        </div>
      )}
    </div>
  );

  const baseClass =
    'bg-[var(--ht-surface)] border border-[var(--ht-border)] rounded-xl p-4 sm:p-5 transition-colors';

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={`w-full text-left cursor-pointer hover:border-[var(--ht-border-strong)] hover:bg-[var(--ht-surface-muted)] ${baseClass} ${className}`.trim()}
      >
        {content}
      </button>
    );
  }

  return <article className={`${baseClass} ${className}`.trim()}>{content}</article>;
}

export default PortalStatCard;
