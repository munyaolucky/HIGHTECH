import React, { useEffect } from 'react';
import { Sparkles, X } from 'lucide-react';
import { useCollegeEventContext } from './CollegeEventProvider';
import { FestiveLogo } from './FestiveLogo';

export function EventLoadingScreen() {
  const ctx = useCollegeEventContext();

  useEffect(() => {
    if (!ctx?.loadingScreenVisible) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') ctx.dismissLoadingScreen();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [ctx]);

  if (!ctx?.loadingScreenVisible || !ctx.primaryEvent) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={`HIGHTECH COLLEGE ${ctx.primaryEvent.title}`}
      className="ce-loading-screen"
    >
      <div className="max-w-md w-full text-center space-y-5">
        <div className="flex justify-center">
          <FestiveLogo size="lg" variant="website" />
        </div>

        <div className="space-y-2">
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-amber-200">
            <Sparkles size={12} aria-hidden="true" />
            <span>HIGHTECH COLLEGE Kenya</span>
          </span>
          <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white">
            {ctx.primaryEvent.title}
          </h2>
          {ctx.primaryEvent.metadata?.tagline && (
            <p className="text-xs sm:text-sm text-blue-100 leading-relaxed">
              {ctx.primaryEvent.metadata.tagline}
            </p>
          )}
        </div>

        <div className="flex justify-center">
          <button
            type="button"
            onClick={ctx.dismissLoadingScreen}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/15 hover:bg-white/25 px-4 py-2 text-xs font-bold text-white transition-colors"
          >
            <X size={14} />
            <span>Continue to Portal</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export default EventLoadingScreen;
