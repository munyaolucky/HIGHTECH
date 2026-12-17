import { ArrowLeft, ShieldAlert } from 'lucide-react';
import {
  COLLEGE_LOGO_ALT,
  COLLEGE_LOGO_HEIGHT,
  COLLEGE_LOGO_SRC,
  COLLEGE_LOGO_WIDTH,
} from '../../config/branding';

export function AccessDenied({
  title = 'Access denied',
  message = 'You do not have permission to view this portal workspace or perform this action.',
  actionLabel = 'Return to Portal Login',
  onAction,
  secondaryLabel = 'College Website',
  onSecondaryAction,
}: {
  title?: string;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
  secondaryLabel?: string;
  onSecondaryAction?: () => void;
}) {
  return (
    <div className="min-h-screen bg-[var(--ht-bg)] flex items-center justify-center p-6">
      <section
        role="alert"
        className="w-full max-w-lg rounded-2xl border border-[var(--ht-border)] bg-[var(--ht-surface)] p-7 text-center shadow-[var(--ht-shadow-md)] space-y-4"
        aria-labelledby="portal-access-denied-title"
      >
        <div className="mx-auto inline-flex items-center justify-center rounded-xl bg-white border border-slate-200/80 px-2.5 py-1.5 shadow-sm">
          <img
            src={COLLEGE_LOGO_SRC}
            alt={COLLEGE_LOGO_ALT}
            width={COLLEGE_LOGO_WIDTH}
            height={COLLEGE_LOGO_HEIGHT}
            className="h-9 w-auto max-w-[60px] object-contain"
            decoding="async"
          />
        </div>

        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--ht-danger-soft)] text-[var(--ht-danger)]">
          <ShieldAlert size={24} aria-hidden="true" />
        </div>

        <h1
          id="portal-access-denied-title"
          className="text-xl font-extrabold text-[var(--ht-text)] tracking-tight"
        >
          {title}
        </h1>

        <p className="text-sm text-[var(--ht-text-muted)] leading-relaxed">
          {message}
        </p>

        <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
          {onAction && (
            <button
              type="button"
              onClick={onAction}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#102D50] hover:bg-[#1769AA] px-5 py-2.5 text-sm font-semibold text-white transition"
            >
              <ArrowLeft size={16} aria-hidden="true" />
              <span>{actionLabel}</span>
            </button>
          )}
          {onSecondaryAction && (
            <button
              type="button"
              onClick={onSecondaryAction}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 px-4 py-2.5 text-sm font-semibold text-[#102D50] dark:text-slate-100 transition"
            >
              {secondaryLabel}
            </button>
          )}
        </div>
      </section>
    </div>
  );
}

export default AccessDenied;
