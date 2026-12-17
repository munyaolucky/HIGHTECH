import {
  DEFAULT_COLLEGE_TIMEZONE,
  DEFAULT_LIVE_WINDOW_MS,
  type CollegeCountdown,
  type CountdownLifecycleStatus,
  type CountdownRemaining,
} from './countdown.types';

/**
 * Normalises a date-only string (YYYY-MM-DD) into Africa/Nairobi midnight (+03:00),
 * while respecting full ISO-8601 timestamps with explicit offsets or Z.
 */
export function parseCountdownTimestamp(targetDate: string | Date): number {
  if (targetDate instanceof Date) {
    const ms = targetDate.getTime();
    return Number.isFinite(ms) ? ms : NaN;
  }
  const trimmed = String(targetDate ?? '').trim();
  if (!trimmed) return NaN;

  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return Date.parse(`${trimmed}T00:00:00+03:00`);
  }
  if (/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2})?$/.test(trimmed)) {
    return Date.parse(`${trimmed.replace(' ', 'T')}+03:00`);
  }
  return Date.parse(trimmed);
}

/**
 * Calculates remaining days, hours, minutes, and seconds relative to `now`
 * (defaults to current instant; absolute epoch timestamps are compared cleanly
 * while display formatting uses Africa/Nairobi).
 */
export function calculateCountdown(
  targetDate: string | Date,
  now: Date = new Date()
): CountdownRemaining {
  const targetMs = parseCountdownTimestamp(targetDate);
  const nowMs = now.getTime();

  if (!Number.isFinite(targetMs) || !Number.isFinite(nowMs)) {
    return {
      completed: true,
      totalMilliseconds: 0,
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
    };
  }

  const diff = targetMs - nowMs;
  if (diff <= 0) {
    return {
      completed: true,
      totalMilliseconds: 0,
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
    };
  }

  const totalSeconds = Math.floor(diff / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return {
    completed: false,
    totalMilliseconds: diff,
    days,
    hours,
    minutes,
    seconds,
  };
}

export function formatCountdownUnit(value: number, padLength = 2): string {
  const safe = Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
  return String(safe).padStart(padLength, '0');
}

/**
 * Determines automatic lifecycle transition: UPCOMING -> LIVE -> COMPLETED.
 */
export function getCountdownStatus(
  targetDate: string | Date,
  now: Date = new Date(),
  liveWindowMsOrEndDate: number | string | Date = DEFAULT_LIVE_WINDOW_MS
): CountdownLifecycleStatus {
  const targetMs = parseCountdownTimestamp(targetDate);
  const nowMs = now.getTime();
  if (!Number.isFinite(targetMs) || !Number.isFinite(nowMs)) {
    return 'COMPLETED';
  }
  if (nowMs < targetMs) {
    return 'UPCOMING';
  }

  let endMs: number;
  if (typeof liveWindowMsOrEndDate === 'number') {
    endMs = targetMs + Math.max(0, liveWindowMsOrEndDate);
  } else {
    const parsedEnd = parseCountdownTimestamp(liveWindowMsOrEndDate);
    endMs = Number.isFinite(parsedEnd) && parsedEnd >= targetMs
      ? parsedEnd
      : targetMs + DEFAULT_LIVE_WINDOW_MS;
  }

  return nowMs <= endMs ? 'LIVE' : 'COMPLETED';
}

/**
 * Formats an instant into a crisp Africa/Nairobi date/time label.
 */
export function formatNairobiDateTime(
  value: string | Date,
  options?: Intl.DateTimeFormatOptions,
  timezone: string = DEFAULT_COLLEGE_TIMEZONE
): string {
  const ms = parseCountdownTimestamp(value);
  if (!Number.isFinite(ms)) return 'Date to be confirmed';
  try {
    return new Intl.DateTimeFormat('en-KE', {
      timeZone: timezone || DEFAULT_COLLEGE_TIMEZONE,
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      ...options,
    }).format(new Date(ms));
  } catch {
    return new Date(ms).toISOString().slice(0, 10);
  }
}

/**
 * Orders countdowns so LIVE items surface first, then UPCOMING by featured/priority/soonest date,
 * and COMPLETED items last.
 */
export function sortCountdowns(
  countdowns: readonly CollegeCountdown[],
  now: Date = new Date()
): CollegeCountdown[] {
  const statusRank: Record<CountdownLifecycleStatus, number> = {
    LIVE: 0,
    UPCOMING: 1,
    COMPLETED: 2,
  };

  return [...countdowns].sort((a, b) => {
    const statusA = getCountdownStatus(a.targetDate, now, a.endDate ?? DEFAULT_LIVE_WINDOW_MS);
    const statusB = getCountdownStatus(b.targetDate, now, b.endDate ?? DEFAULT_LIVE_WINDOW_MS);
    if (statusRank[statusA] !== statusRank[statusB]) {
      return statusRank[statusA] - statusRank[statusB];
    }

    const featuredDiff = Number(Boolean(b.isFeatured)) - Number(Boolean(a.isFeatured));
    if (featuredDiff !== 0) return featuredDiff;

    const priorityDiff = (b.priority ?? 0) - (a.priority ?? 0);
    if (priorityDiff !== 0) return priorityDiff;

    const timeA = parseCountdownTimestamp(a.targetDate);
    const timeB = parseCountdownTimestamp(b.targetDate);
    const safeA = Number.isFinite(timeA) ? timeA : Number.MAX_SAFE_INTEGER;
    const safeB = Number.isFinite(timeB) ? timeB : Number.MAX_SAFE_INTEGER;
    if (statusA === 'COMPLETED') {
      return safeB - safeA;
    }
    return safeA - safeB;
  });
}

/**
 * Routes where celebratory animations must be suppressed automatically.
 */
export function isQuietCelebrationPath(pathname: string): boolean {
  const lower = pathname.toLowerCase();
  return (
    lower.includes('/exams/online') ||
    lower.includes('/exam-session') ||
    lower.includes('/secure-exam') ||
    lower.includes('/fees/pay') ||
    lower.includes('/payment') ||
    lower.includes('/learning')
  );
}

/**
 * Allows only relative in-app paths or http(s) URLs for countdown action links.
 */
export function isSafeCountdownUrl(url?: string | null): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return true;
  return /^https?:\/\//i.test(trimmed);
}

/**
 * Computes an integer 0-100 progress value inside a rolling horizon window (default 90 days)
 * for display in a semantic <progress> element without inline styles.
 */
export function computeCountdownHorizonProgress(
  targetDate: string | Date,
  now: Date = new Date(),
  windowDays = 90
): number {
  const targetMs = parseCountdownTimestamp(targetDate);
  const nowMs = now.getTime();
  if (!Number.isFinite(targetMs) || !Number.isFinite(nowMs) || windowDays <= 0) {
    return 0;
  }
  const diffMs = targetMs - nowMs;
  if (diffMs <= 0) return 100;
  const windowMs = windowDays * 86_400_000;
  const ratio = 1 - Math.min(1, diffMs / windowMs);
  return Math.max(2, Math.min(99, Math.round(ratio * 100)));
}

function escapeIcsText(raw: string): string {
  return raw
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

function formatIcsUtcStamp(ms: number): string {
  const iso = new Date(ms).toISOString();
  return iso.replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

/**
 * Builds a valid RFC 5545 iCalendar (.ics) payload with a 24-hour reminder alarm
 * for any upcoming HIGHTECH COLLEGE countdown item.
 */
export function buildCountdownIcs(
  countdown: Pick<
    CollegeCountdown,
    'id' | 'title' | 'description' | 'targetDate' | 'endDate' | 'location' | 'timezone'
  >,
  eventUrl?: string,
  now: Date = new Date()
): string {
  const startMs = parseCountdownTimestamp(countdown.targetDate);
  const safeStartMs = Number.isFinite(startMs) ? startMs : now.getTime();
  const parsedEndMs = countdown.endDate ? parseCountdownTimestamp(countdown.endDate) : NaN;
  const safeEndMs =
    Number.isFinite(parsedEndMs) && parsedEndMs > safeStartMs
      ? parsedEndMs
      : safeStartMs + 2 * 60 * 60 * 1000;

  const uidSafe = String(countdown.id || 'event').replace(/[^a-zA-Z0-9._-]/g, '-');
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//HIGHTECH COLLEGE//Academic Calendar//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${uidSafe}@hightechcollege.ac.ke`,
    `DTSTAMP:${formatIcsUtcStamp(now.getTime())}`,
    `DTSTART:${formatIcsUtcStamp(safeStartMs)}`,
    `DTEND:${formatIcsUtcStamp(safeEndMs)}`,
    `SUMMARY:${escapeIcsText(`${countdown.title} — HIGHTECH COLLEGE`)}`,
  ];

  const descParts = [countdown.description?.trim() || 'Official HIGHTECH COLLEGE scheduled date.'];
  if (eventUrl && /^https?:\/\//i.test(eventUrl)) {
    descParts.push(`Details: ${eventUrl}`);
  }
  lines.push(`DESCRIPTION:${escapeIcsText(descParts.join('\n\n'))}`);

  if (countdown.location?.trim()) {
    lines.push(`LOCATION:${escapeIcsText(countdown.location.trim())}`);
  }
  if (eventUrl && /^https?:\/\//i.test(eventUrl)) {
    lines.push(`URL:${eventUrl}`);
  }

  lines.push(
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeIcsText(`Reminder: ${countdown.title} starts in 24 hours.`)}`,
    'TRIGGER:-P1D',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
    ''
  );

  return lines.join('\r\n');
}

