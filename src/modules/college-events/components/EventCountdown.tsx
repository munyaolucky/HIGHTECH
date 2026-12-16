import React, { useEffect, useState } from 'react';
import { CalendarDays } from 'lucide-react';
import { type PortalSurface } from '../services/events.api';
import { LiveCountdown } from '../countdown/LiveCountdown';
import { formatNairobiDateTime } from '../countdown/countdown.engine';
import { COUNTDOWN_CATEGORY_LABELS, type CollegeCountdown } from '../countdown/countdown.types';
import { graduationApi } from '../graduation/graduation.api';

export function EventCountdown({
  surface,
  limit = 4,
}: {
  surface?: PortalSurface;
  limit?: number;
}) {
  const [countdowns, setCountdowns] = useState<CollegeCountdown[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let cancelled = false;
    graduationApi
      .getPublicCountdowns({ surface, limit })
      .then((items) => {
        if (!cancelled) {
          setCountdowns(items);
          setLoaded(true);
        }
      })
      .catch(() => {
        if (!cancelled) setLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, [surface, limit]);

  if (!loaded || countdowns.length === 0) {
    return null;
  }

  return (
    <section className="ht-card p-4 sm:p-5 space-y-3" aria-label="Upcoming college observances countdown">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <CalendarDays size={16} className="text-[var(--ht-accent)]" aria-hidden="true" />
          <h3 className="text-sm font-extrabold text-[var(--ht-text)]">
            Upcoming College Countdowns &amp; Observances
          </h3>
        </div>
        <span className="text-[11px] font-semibold text-[var(--ht-text-subtle)]">
          Africa/Nairobi
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {countdowns.map((item) => (
          <div
            key={item.id || item.eventId}
            className="rounded-xl border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] p-3 flex flex-col justify-between gap-2"
          >
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--ht-accent)]">
                {COUNTDOWN_CATEGORY_LABELS[item.category] ?? item.category}
              </span>
              <div className="text-xs font-bold text-[var(--ht-text)] mt-0.5 line-clamp-2">
                {item.title}
              </div>
            </div>
            <div className="flex items-center justify-between gap-2 text-[11px] pt-1.5 border-t border-[var(--ht-border)]">
              <span className="text-[var(--ht-text-muted)]">
                {formatNairobiDateTime(item.targetDate, undefined, item.timezone)}
              </span>
              <LiveCountdown
                targetDate={item.targetDate}
                endDate={item.endDate}
                timezone={item.timezone}
                variant="compact"
              />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

export default EventCountdown;
