import React, { useState } from 'react';
import { Calendar, Pause, Play, Sparkles, X } from 'lucide-react';
import { useCollegeEventContext } from './CollegeEventProvider';
import type { PortalSurface } from '../services/events.api';

interface EventBannerProps {
  surface?: PortalSurface;
  onOpenCalendar?: () => void;
}

export function EventBanner({ onOpenCalendar }: EventBannerProps) {
  const ctx = useCollegeEventContext();
  const [dismissedSlug, setDismissedSlug] = useState<string | null>(null);

  const primary = ctx?.primaryEvent;
  if (!primary || dismissedSlug === primary.slug) {
    return null;
  }

  const overlapping = ctx?.activeResponse?.overlappingEvents ?? [];
  const countdown = ctx?.activeResponse?.countdown;
  const badgeLabel = primary.metadata?.badgeLabel || primary.category;
  const tagline = primary.metadata?.tagline || primary.description;
  const hasAnimations = Boolean(ctx?.theme?.animationEnabled && ctx.theme.animation !== 'NONE');

  return (
    <section
      aria-label="Active college celebration"
      className="ce-banner"
    >
      <div className="ce-banner__accent-strip" />
      <div className="max-w-[1510px] mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 min-w-0 flex-1">
          <span className="ce-banner__badge inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider shrink-0">
            <Sparkles size={12} aria-hidden="true" />
            <span>{badgeLabel}</span>
          </span>

          <div className="min-w-0 flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
            <strong className="text-xs sm:text-sm font-extrabold tracking-tight text-white">
              {primary.title}
            </strong>
            {tagline && (
              <span className="text-xs text-blue-100/95 truncate max-w-2xl">
                {tagline}
              </span>
            )}
          </div>

          {overlapping.slice(0, 2).map((extra) => (
            <span
              key={extra.id}
              className="ce-banner__chip hidden md:inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold"
            >
              + {extra.metadata?.badgeLabel || extra.title}
            </span>
          ))}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {countdown && !countdown.isOngoing && countdown.daysRemaining <= 14 && (
            <span className="ce-banner__chip hidden sm:inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-semibold tabular-nums">
              <Calendar size={12} aria-hidden="true" />
              <span>
                {countdown.title}: {countdown.daysRemaining}d
              </span>
            </span>
          )}

          {onOpenCalendar && (
            <button
              type="button"
              onClick={onOpenCalendar}
              className="rounded-lg bg-white/15 hover:bg-white/25 px-2.5 py-1 text-[11px] font-bold text-white transition-colors"
            >
              Calendar
            </button>
          )}

          {hasAnimations && !ctx?.reducedMotion && (
            <button
              type="button"
              onClick={() => ctx?.toggleAnimationsPaused()}
              aria-label={ctx?.animationsPaused ? 'Resume celebration effects' : 'Pause celebration effects'}
              className="inline-flex items-center gap-1 rounded-lg bg-white/15 hover:bg-white/25 px-2 py-1 text-[11px] font-semibold text-white transition-colors"
            >
              {ctx?.animationsPaused ? <Play size={12} /> : <Pause size={12} />}
              <span className="hidden sm:inline">{ctx?.animationsPaused ? 'Resume' : 'Pause'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setDismissedSlug(primary.slug)}
            aria-label="Dismiss celebration banner"
            className="rounded-lg p-1 text-white/80 hover:text-white hover:bg-white/15 transition-colors"
          >
            <X size={15} />
          </button>
        </div>
      </div>
    </section>
  );
}

export default EventBanner;
