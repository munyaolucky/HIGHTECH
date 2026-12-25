import React from 'react';
import {
  CalendarDays,
  Sparkles,
  X,
} from 'lucide-react';
import type { Celebration } from '../lib/celebrations';

interface CelebrationBannerProps {
  celebration: Celebration;
  onDismiss?: () => void;
}

export default function CelebrationBanner({
  celebration,
  onDismiss,
}: CelebrationBannerProps) {
  return (
    <section
      aria-label="College celebration"
      className="relative overflow-hidden rounded-2xl border border-amber-200 bg-gradient-to-r from-amber-50 via-white to-orange-50 p-5 shadow-sm dark:border-amber-900 dark:from-amber-950/40 dark:via-slate-900 dark:to-orange-950/30 sm:p-7"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-8 -top-12 h-40 w-40 rounded-full border-[22px] border-amber-200/30 dark:border-amber-500/10"
      />

      <div className="relative flex items-start gap-4">
        <div
          className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-amber-100 text-3xl dark:bg-amber-900/50"
          aria-hidden="true"
        >
          {celebration.emoji}
        </div>

        <div className="min-w-0 flex-1">
          <div className="mb-2 flex flex-wrap items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
            <Sparkles size={14} />
            HIGHTECH INTERNATIONAL COLLEGE Celebration
          </div>

          <h2 className="text-xl font-extrabold text-slate-900 dark:text-white sm:text-2xl">
            {celebration.title}
          </h2>

          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            {celebration.message}
          </p>

          <div className="mt-4 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <CalendarDays size={14} />
            {celebration.category === 'COLLEGE'
              ? 'College event'
              : celebration.category === 'NATIONAL'
                ? 'Kenyan national celebration'
                : celebration.category === 'RELIGIOUS'
                  ? 'Seasonal and religious celebration'
                  : 'Seasonal greeting'}
          </div>
        </div>

        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss celebration message"
            className="relative rounded-lg p-2 text-slate-500 transition hover:bg-black/5 hover:text-slate-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-600 dark:hover:bg-white/10 dark:hover:text-white"
          >
            <X size={18} />
          </button>
        )}
      </div>
    </section>
  );
}
