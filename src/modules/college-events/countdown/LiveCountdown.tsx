import React, { useEffect, useState } from 'react';
import {
  calculateCountdown,
  formatCountdownUnit,
  getCountdownStatus,
} from './countdown.engine';
import { DEFAULT_COLLEGE_TIMEZONE, DEFAULT_LIVE_WINDOW_MS } from './countdown.types';

export interface LiveCountdownProps {
  targetDate: string;
  endDate?: string | null;
  timezone?: string;
  variant?: 'hero' | 'light' | 'compact';
  liveLabel?: string;
  completedLabel?: string;
  showTimezone?: boolean;
  onStatusChange?: (status: 'UPCOMING' | 'LIVE' | 'COMPLETED') => void;
}

export function LiveCountdown({
  targetDate,
  endDate,
  timezone = DEFAULT_COLLEGE_TIMEZONE,
  variant = 'hero',
  liveLabel = 'Event Live Now',
  completedLabel = 'Event Completed',
  showTimezone = false,
  onStatusChange,
}: LiveCountdownProps) {
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    if (typeof window === 'undefined') return;
    setNow(new Date());
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [targetDate, endDate]);

  const status = getCountdownStatus(targetDate, now, endDate ?? DEFAULT_LIVE_WINDOW_MS);
  const remaining = calculateCountdown(targetDate, now);

  useEffect(() => {
    onStatusChange?.(status);
  }, [status, onStatusChange]);

  if (status === 'LIVE') {
    return (
      <div
        role="status"
        aria-live="polite"
        className={
          variant === 'compact'
            ? 'inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-300'
            : 'inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-extrabold uppercase tracking-wider text-white'
        }
      >
        <span>●</span>
        <span>{liveLabel}</span>
      </div>
    );
  }

  if (status === 'COMPLETED') {
    return (
      <div
        role="status"
        className={
          variant === 'compact'
            ? 'text-xs font-semibold text-[var(--ht-text-subtle)]'
            : variant === 'hero'
            ? 'inline-flex items-center rounded-lg border border-white/25 bg-white/10 px-4 py-2 text-xs font-bold uppercase tracking-wider text-slate-100'
            : 'inline-flex items-center rounded-lg border border-[var(--ht-border)] bg-[var(--ht-surface-muted)] px-4 py-2 text-xs font-bold uppercase tracking-wider text-[var(--ht-text-muted)]'
        }
      >
        {completedLabel}
      </div>
    );
  }

  if (variant === 'compact') {
    return (
      <span
        className="grad-timer-compact text-xs font-extrabold text-[var(--ht-text)]"
        aria-label={`${remaining.days} days, ${remaining.hours} hours, ${remaining.minutes} minutes, ${remaining.seconds} seconds remaining`}
      >
        <span>{remaining.days}d</span>
        <span className="grad-timer-compact-sep">:</span>
        <span>{formatCountdownUnit(remaining.hours)}h</span>
        <span className="grad-timer-compact-sep">:</span>
        <span>{formatCountdownUnit(remaining.minutes)}m</span>
        <span className="grad-timer-compact-sep">:</span>
        <span>{formatCountdownUnit(remaining.seconds)}s</span>
      </span>
    );
  }

  const cells = [
    { value: formatCountdownUnit(remaining.days, remaining.days >= 100 ? 3 : 2), label: 'Days' },
    { value: formatCountdownUnit(remaining.hours), label: 'Hours' },
    { value: formatCountdownUnit(remaining.minutes), label: 'Minutes' },
    { value: formatCountdownUnit(remaining.seconds), label: 'Seconds' },
  ];

  const cellClass = variant === 'light' ? 'grad-timer-cell grad-timer-cell--light' : 'grad-timer-cell';

  return (
    <div className="space-y-2">
      <div
        className="grad-timer-grid"
        role="timer"
        aria-live="off"
        aria-label={`${remaining.days} days, ${remaining.hours} hours, ${remaining.minutes} minutes, ${remaining.seconds} seconds remaining`}
      >
        {cells.map((cell) => (
          <div key={cell.label} className={cellClass}>
            <span className="grad-timer-value text-2xl sm:text-4xl">{cell.value}</span>
            <span className="grad-timer-label">{cell.label}</span>
          </div>
        ))}
      </div>
      {showTimezone && (
        <p
          className={
            variant === 'light'
              ? 'text-[11px] font-medium text-[var(--ht-text-subtle)]'
              : 'text-[11px] font-medium text-blue-100/80'
          }
        >
          East Africa Time · {timezone}
        </p>
      )}
    </div>
  );
}

export default LiveCountdown;
