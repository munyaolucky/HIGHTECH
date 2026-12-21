import { AlertCircle, CheckCircle2, Clock3, Info } from 'lucide-react';

export type PortalStatus = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

export interface PortalStatusBadgeProps {
  status: PortalStatus;
  children: string;
  showIcon?: boolean;
  className?: string;
}

const STATUS_ICONS = {
  success: CheckCircle2,
  warning: Clock3,
  danger: AlertCircle,
  info: Info,
  neutral: Info,
};

const STATUS_TEXT_CLASS: Record<PortalStatus, string> = {
  success: 'text-[var(--ht-success)]',
  warning: 'text-[var(--ht-warning)]',
  danger: 'text-[var(--ht-danger)]',
  info: 'text-[var(--ht-info)]',
  neutral: 'text-[var(--ht-text-muted)]',
};

/** Clean unboxed semantic status text (avoids rounded-full pill clutter and hue-only indicators). */
export function PortalStatusBadge({
  status,
  children,
  showIcon = true,
  className = '',
}: PortalStatusBadgeProps) {
  const Icon = STATUS_ICONS[status];

  return (
    <span
      className={`inline-flex items-center gap-1.5 text-xs font-semibold leading-snug whitespace-nowrap ${STATUS_TEXT_CLASS[status]} ${className}`.trim()}
    >
      {showIcon && <Icon size={13} className="shrink-0" aria-hidden="true" />}
      <span>{children}</span>
    </span>
  );
}

export default PortalStatusBadge;
