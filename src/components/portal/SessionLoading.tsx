import {
  COLLEGE_LOGO_ALT,
  COLLEGE_LOGO_HEIGHT,
  COLLEGE_LOGO_SRC,
  COLLEGE_LOGO_WIDTH,
} from '../../config/branding';

export function SessionLoading({
  message = 'Verifying your HIGHTECH COLLEGE portal session...',
}: {
  message?: string;
}) {
  return (
    <div
      className="min-h-screen bg-[var(--ht-bg)] flex items-center justify-center p-6"
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <div className="w-full max-w-md rounded-2xl border border-[var(--ht-border)] bg-[var(--ht-surface)] p-7 text-center shadow-[var(--ht-shadow-md)] space-y-5">
        <div className="mx-auto inline-flex items-center justify-center rounded-xl bg-white border border-slate-200/80 px-3 py-1.5 shadow-sm">
          <img
            src={COLLEGE_LOGO_SRC}
            alt={COLLEGE_LOGO_ALT}
            width={COLLEGE_LOGO_WIDTH}
            height={COLLEGE_LOGO_HEIGHT}
            className="h-12 w-auto max-w-[84px] object-contain"
            decoding="async"
          />
        </div>
        <div className="space-y-2">
          <h1 className="text-lg font-extrabold tracking-tight text-[var(--ht-text)]">
            HIGHTECH COLLEGE Digital Portal
          </h1>
          <p className="text-xs text-[var(--ht-text-muted)]">{message}</p>
        </div>
        <div className="space-y-2.5" aria-hidden="true">
          <div className="h-3 w-3/4 mx-auto rounded-lg hitech-skeleton" />
          <div className="h-3 w-1/2 mx-auto rounded-lg hitech-skeleton" />
        </div>
      </div>
    </div>
  );
}

export default SessionLoading;
