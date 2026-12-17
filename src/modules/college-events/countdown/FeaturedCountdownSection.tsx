import React, { useEffect, useState } from 'react';
import { ArrowRight, CalendarDays, MapPin } from 'lucide-react';
import { formatNairobiDateTime } from './countdown.engine';
import { COUNTDOWN_CATEGORY_LABELS, type CollegeCountdown } from './countdown.types';
import { LiveCountdown } from './LiveCountdown';
import { graduationApi } from '../graduation/graduation.api';

export interface FeaturedCountdownSectionProps {
  surface?: 'website' | 'student' | 'staff' | 'mobile';
  onOpenGraduation?: () => void;
  onOpenCalendar?: () => void;
}

export function FeaturedCountdownSection({
  surface = 'website',
  onOpenGraduation,
  onOpenCalendar,
}: FeaturedCountdownSectionProps) {
  const [featured, setFeatured] = useState<CollegeCountdown | null>(null);
  const [upcoming, setUpcoming] = useState<CollegeCountdown[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let active = true;
    Promise.all([
      graduationApi.getFeaturedCountdown(surface).catch(() => null),
      graduationApi.getPublicCountdowns({ surface, limit: 4 }).catch(() => []),
    ]).then(([feat, list]) => {
      if (!active) return;
      setFeatured(feat);
      setUpcoming(list.filter((item) => item.id !== feat?.id).slice(0, 3));
      setLoaded(true);
    });
    return () => {
      active = false;
    };
  }, [surface]);

  if (!loaded || (!featured && upcoming.length === 0)) {
    return null;
  }

  return (
    <section
      className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10"
      aria-label="Featured upcoming HIGHTECH COLLEGE countdown"
    >
      {featured && (
        <div className="grad-hero p-6 sm:p-10">
          <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-3">
              <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#E8B44A]">
                {COUNTDOWN_CATEGORY_LABELS[featured.category] ?? featured.category} · Live Countdown
              </p>
              <h2 className="text-2xl sm:text-4xl font-black tracking-tight text-white leading-tight">
                {featured.title}
              </h2>
              {featured.description && (
                <p className="text-sm text-blue-100/90 max-w-2xl leading-relaxed">
                  {featured.description}
                </p>
              )}
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 pt-1 text-xs font-medium text-blue-100">
                <span className="inline-flex items-center gap-1.5">
                  <CalendarDays size={14} className="text-[#E8B44A]" aria-hidden="true" />
                  <span>
                    {formatNairobiDateTime(
                      featured.targetDate,
                      { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' },
                      featured.timezone
                    )}
                  </span>
                </span>
                {featured.location && (
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin size={14} className="text-[#E8B44A]" aria-hidden="true" />
                    <span>{featured.location}</span>
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-3">
                {featured.category === 'GRADUATION' && onOpenGraduation ? (
                  <button
                    type="button"
                    onClick={onOpenGraduation}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#E8B44A] hover:bg-[#f2c361] px-4 py-2.5 text-xs font-extrabold text-[#102D50] transition-colors cursor-pointer"
                  >
                    <span>Open Graduation Hub</span>
                    <ArrowRight size={14} aria-hidden="true" />
                  </button>
                ) : featured.registrationUrl ? (
                  <a
                    href={featured.registrationUrl}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#E8B44A] hover:bg-[#f2c361] px-4 py-2.5 text-xs font-extrabold text-[#102D50] transition-colors"
                  >
                    <span>View Details</span>
                    <ArrowRight size={14} aria-hidden="true" />
                  </a>
                ) : null}
                {onOpenCalendar && (
                  <button
                    type="button"
                    onClick={onOpenCalendar}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/25 hover:bg-white/10 px-4 py-2.5 text-xs font-bold text-white transition-colors cursor-pointer"
                  >
                    <span>Academic Calendar</span>
                  </button>
                )}
              </div>
            </div>

            <div className="lg:col-span-5">
              <LiveCountdown
                targetDate={featured.targetDate}
                endDate={featured.endDate}
                timezone={featured.timezone}
                variant="hero"
                showTimezone
              />
            </div>
          </div>
        </div>
      )}

      {upcoming.length > 0 && (
        <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-4">
          {upcoming.map((item) => (
            <div
              key={item.id}
              className="rounded-xl border border-[var(--ht-border)] bg-[var(--ht-surface)] p-4 flex flex-col justify-between gap-3"
            >
              <div className="space-y-1">
                <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#1769AA] dark:text-sky-300">
                  {COUNTDOWN_CATEGORY_LABELS[item.category] ?? item.category}
                  {item.location ? ` · ${item.location}` : ''}
                </p>
                <h3 className="text-sm font-extrabold text-[var(--ht-text)] leading-snug">
                  {item.title}
                </h3>
                <p className="text-xs text-[var(--ht-text-muted)]">
                  {formatNairobiDateTime(item.targetDate, undefined, item.timezone)}
                </p>
              </div>
              <div className="pt-2 border-t border-[var(--ht-border)] flex items-center justify-between gap-2">
                <LiveCountdown
                  targetDate={item.targetDate}
                  endDate={item.endDate}
                  timezone={item.timezone}
                  variant="compact"
                />
                {item.registrationUrl && (
                  <a
                    href={item.registrationUrl}
                    className="text-xs font-bold text-[#1769AA] hover:underline"
                  >
                    Details
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export default FeaturedCountdownSection;
