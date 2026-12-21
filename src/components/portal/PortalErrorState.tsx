import { AlertTriangle, RefreshCw } from 'lucide-react';

export interface PortalErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
  className?: string;
}

export function PortalErrorState({
  title = 'Unable to load information',
  message,
  onRetry,
  retryLabel = 'Try again',
  className = '',
}: PortalErrorStateProps) {
  return (
    <div
      role="alert"
      className={`rounded-xl border border-[var(--ht-danger)]/40 bg-[var(--ht-danger-soft)] px-5 py-8 text-center flex flex-col items-center gap-2 ${className}`.trim()}
    >
      <div
        aria-hidden="true"
        className="w-11 h-11 rounded-xl bg-[var(--ht-surface)] text-[var(--ht-danger)] flex items-center justify-center mb-1"
      >
        <AlertTriangle size={20} />
      </div>
      <h3 className="font-display text-sm sm:text-base font-bold text-[var(--ht-text)]">{title}</h3>
      <p className="text-xs sm:text-sm text-[var(--ht-text-muted)] max-w-md leading-relaxed">
        {message}
      </p>
      {onRetry && (
        <div className="pt-2">
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center justify-center gap-2 min-h-[40px] px-4 py-2 rounded-lg bg-[var(--ht-accent)] hover:bg-[var(--ht-accent-hover)] text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
          >
            <RefreshCw size={14} aria-hidden="true" />
            <span>{retryLabel}</span>
          </button>
        </div>
      )}
    </div>
  );
}

export default PortalErrorState;
