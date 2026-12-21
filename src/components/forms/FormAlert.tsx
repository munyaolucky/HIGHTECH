import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';

export type FormAlertType = 'success' | 'error' | 'warning' | 'info';

export type FormAlertProps = {
  type: FormAlertType;
  title: string;
  message: string;
  onClose?: () => void;
  className?: string;
};

const ALERT_STYLES: Record<
  FormAlertType,
  {
    container: string;
    icon: typeof CheckCircle2;
  }
> = {
  success: {
    container:
      'border-[var(--ht-success)]/30 bg-[var(--ht-success-soft)] text-[var(--ht-success)]',
    icon: CheckCircle2,
  },
  error: {
    container: 'border-[var(--ht-danger)]/30 bg-[var(--ht-danger-soft)] text-[var(--ht-danger)]',
    icon: AlertCircle,
  },
  warning: {
    container:
      'border-[var(--ht-warning)]/35 bg-[var(--ht-warning-soft)] text-[var(--ht-warning)]',
    icon: AlertTriangle,
  },
  info: {
    container: 'border-[var(--ht-info)]/30 bg-[var(--ht-info-soft)] text-[var(--ht-accent-text)]',
    icon: Info,
  },
};

export function FormAlert({ type, title, message, onClose, className = '' }: FormAlertProps) {
  const { container, icon: Icon } = ALERT_STYLES[type];

  return (
    <div
      role={type === 'error' ? 'alert' : 'status'}
      className={`flex items-start gap-3 rounded-xl border px-4 py-3.5 ${container} ${className}`.trim()}
    >
      <Icon size={18} className="mt-0.5 shrink-0" aria-hidden="true" />

      <div className="min-w-0 flex-1">
        <div className="text-sm font-semibold leading-snug">{title}</div>
        <p className="mt-0.5 text-xs sm:text-[13px] leading-relaxed opacity-90">{message}</p>
      </div>

      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Close notification"
          className="inline-flex min-h-[32px] min-w-[32px] shrink-0 items-center justify-center rounded-lg hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
        >
          <X size={16} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
