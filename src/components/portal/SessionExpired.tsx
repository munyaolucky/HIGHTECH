import { Clock3, LogIn } from 'lucide-react';
import {
  COLLEGE_LOGO_ALT,
  COLLEGE_LOGO_HEIGHT,
  COLLEGE_LOGO_SRC,
  COLLEGE_LOGO_WIDTH,
} from '../../config/branding';

export function SessionExpired({
  message = 'Your authenticated portal session has ended for security. Please sign in again to continue.',
  onSignIn,
  onNavigateHome,
}: {
  message?: string;
  onSignIn: () => void;
  onNavigateHome?: () => void;
}) {
  return (
    <div className="min-h-screen bg-[var(--ht-bg)] flex items-center justify-center p-6">
      <section
        role="alert"
        className="w-full max-w-lg rounded-2xl border border-[var(--ht-border)] bg-[var(--ht-surface)] p-7 text-center shadow-[var(--ht-shadow-md)] space-y-4"
        aria-labelledby="portal-session-expired-title"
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

        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--ht-warning-soft)] text-[var(--ht-warning)]">
          <Clock3 size={24} aria-hidden="true" />
        </div>

        <h1
          id="portal-session-expired-title"
          className="text-xl font-extrabold text-[var(--ht-text)] tracking-tight"
        >
          Session expired
        </h1>

        <p className="text-sm text-[var(--ht-text-muted)] leading-relaxed">
          {message}
        </p>

        <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={onSignIn}
            className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#102D50] hover:bg-[#1769AA] px-5 py-2.5 text-sm font-semibold text-white transition"
          >
            <LogIn size={16} aria-hidden="true" />
            <span>Sign in again</span>
          </button>
          {onNavigateHome && (
            <button
              type="button"
              onClick={onNavigateHome}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 px-4 py-2.5 text-sm font-semibold text-[#102D50] dark:text-slate-100 transition"
            >
              Back to Website
            </button>
          )}
        </div>
      </section>
    </div>
  );
}

export default SessionExpired;
