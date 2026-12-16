import React from 'react';
import { Quote, Sparkles } from 'lucide-react';
import { useWelcomeExperience } from '../hooks/useWelcomeExperience';

export function DailyMotivation() {
  const { motivation, preferences, openWelcome, welcome } = useWelcomeExperience();

  if (preferences && !preferences.showMotivation) {
    return null;
  }

  if (!motivation) {
    return null;
  }

  return (
    <section
      aria-label="Daily campus motivation"
      className="ht-card ce-accent-border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
    >
      <div className="flex items-start gap-3 min-w-0">
        <div className="w-10 h-10 rounded-xl bg-[var(--ht-surface-subtle)] text-[var(--ht-accent)] flex items-center justify-center shrink-0">
          <Quote size={18} aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--ht-accent)]">
              Daily Inspiration · {motivation.category}
            </span>
          </div>
          <h3 className="text-sm font-extrabold text-[var(--ht-text)] mt-0.5">
            {motivation.title}
          </h3>
          <p className="text-xs sm:text-sm text-[var(--ht-text-muted)] mt-1 leading-relaxed">
            {motivation.message}
          </p>
          {motivation.attribution && (
            <p className="text-[11px] text-[var(--ht-text-subtle)] mt-1">
              — {motivation.attribution}
            </p>
          )}
        </div>
      </div>

      {welcome && (
        <button
          type="button"
          onClick={openWelcome}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] hover:bg-[var(--ht-surface-subtle)] px-3 py-2 text-xs font-bold text-[var(--ht-text)] whitespace-nowrap shrink-0 transition-colors"
        >
          <Sparkles size={14} className="text-amber-500" aria-hidden="true" />
          <span>View Welcome Card</span>
        </button>
      )}
    </section>
  );
}

export default DailyMotivation;
