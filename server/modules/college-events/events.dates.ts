import { COLLEGE_TIMEZONE } from './events.constants.ts';
import type { CollegeEvent } from './events.types.ts';

export interface CalendarDate {
  year: number;
  month: number;
  day: number;
}

export function getDateInTimezone(
  date: Date = new Date(),
  timezone = COLLEGE_TIMEZONE
): CalendarDate {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);

  const get = (type: string): number => {
    const value = parts.find((part) => part.type === type)?.value;
    if (!value) {
      throw new Error(`Missing calendar part: ${type}`);
    }
    return Number(value);
  };

  return {
    year: get('year'),
    month: get('month'),
    day: get('day'),
  };
}

export function getHourInTimezone(
  date: Date = new Date(),
  timezone = COLLEGE_TIMEZONE
): number {
  const formatted = new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    hourCycle: 'h23',
    timeZone: timezone,
  }).format(date);
  return Number(formatted);
}

export function formatDateKey(date: CalendarDate): string {
  return [
    String(date.year).padStart(4, '0'),
    String(date.month).padStart(2, '0'),
    String(date.day).padStart(2, '0'),
  ].join('-');
}

export function parseDateKey(value: string): CalendarDate {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new Error('Date must use YYYY-MM-DD format');
  }

  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));

  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    throw new Error('Invalid calendar date');
  }

  return { year, month, day };
}

export function compareDateKeys(a: string, b: string): number {
  return a.localeCompare(b);
}

export function isDateWithinRange(current: string, start: string, end: string): boolean {
  return compareDateKeys(current, start) >= 0 && compareDateKeys(current, end) <= 0;
}

export function isLeapYear(year: number): boolean {
  return year % 400 === 0 || (year % 4 === 0 && year % 100 !== 0);
}

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/**
 * Gregorian Easter Sunday algorithm (Meeus/Jones/Butcher).
 */
export function getEasterSunday(year: number): CalendarDate {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);

  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;

  return { year, month, day };
}

export function getGoodFriday(year: number): CalendarDate {
  return addCalendarDays(getEasterSunday(year), -2);
}

export function getEasterMonday(year: number): CalendarDate {
  return addCalendarDays(getEasterSunday(year), 1);
}

export function addCalendarDays(input: CalendarDate, amount: number): CalendarDate {
  const date = new Date(Date.UTC(input.year, input.month - 1, input.day + amount));
  return {
    year: date.getUTCFullYear(),
    month: date.getUTCMonth() + 1,
    day: date.getUTCDate(),
  };
}

export function daysBetweenDateKeys(fromKey: string, toKey: string): number {
  const from = parseDateKey(fromKey);
  const to = parseDateKey(toKey);
  const msA = Date.UTC(from.year, from.month - 1, from.day);
  const msB = Date.UTC(to.year, to.month - 1, to.day);
  return Math.round((msB - msA) / (24 * 60 * 60 * 1000));
}

export function getWeekday(date: CalendarDate): number {
  return new Date(Date.UTC(date.year, date.month - 1, date.day)).getUTCDay();
}

export function getNthWeekdayOfMonth(
  year: number,
  month: number,
  weekday: number,
  occurrence: number
): CalendarDate {
  if (weekday < 0 || weekday > 6 || occurrence < 1 || occurrence > 5) {
    throw new Error('Invalid weekday occurrence');
  }

  const firstDay = { year, month, day: 1 };
  const offset = (weekday - getWeekday(firstDay) + 7) % 7;
  const day = 1 + offset + (occurrence - 1) * 7;

  if (day > daysInMonth(year, month)) {
    throw new Error('Requested weekday occurrence does not exist');
  }

  return { year, month, day };
}

export function getLastWeekdayOfMonth(
  year: number,
  month: number,
  weekday: number
): CalendarDate {
  if (weekday < 0 || weekday > 6) {
    throw new Error('Invalid weekday');
  }

  const lastDay = daysInMonth(year, month);
  const last = { year, month, day: lastDay };
  const offset = (getWeekday(last) - weekday + 7) % 7;

  return {
    year,
    month,
    day: lastDay - offset,
  };
}

export function getDateKeyInTimezone(
  date: Date = new Date(),
  timezone = COLLEGE_TIMEZONE
): string {
  return formatDateKey(getDateInTimezone(date, timezone));
}

/**
 * Resolves the concrete YYYY-MM-DD start and end dates for an event in a target calendar year.
 * Handles annual fixed dates (with Feb 29 leap-year fallback and cross-year New Year spans),
 * Easter-relative Kenyan holidays, nth-weekday observances, last-weekday observances, and
 * manually verified Islamic / custom dates.
 */
export function resolveEventDatesForYear(
  event: Pick<CollegeEvent, 'dateRule' | 'startDate' | 'endDate' | 'annual' | 'metadata'>,
  targetYear: number
): { startDate: string; endDate: string } {
  const baseStart = parseDateKey(event.startDate);
  const baseEnd = parseDateKey(event.endDate);

  if (event.dateRule === 'EASTER_RELATIVE') {
    const offset = Number(event.metadata?.easterOffsetDays ?? 0);
    const spanDays = Math.max(0, daysBetweenDateKeys(event.startDate, event.endDate));
    const computedStart = addCalendarDays(getEasterSunday(targetYear), offset);
    const computedEnd = addCalendarDays(computedStart, spanDays);
    return {
      startDate: formatDateKey(computedStart),
      endDate: formatDateKey(computedEnd),
    };
  }

  if (event.dateRule === 'NTH_WEEKDAY' && event.metadata?.nthWeekday) {
    const { month, weekday, occurrence } = event.metadata.nthWeekday;
    const spanDays = Math.max(0, daysBetweenDateKeys(event.startDate, event.endDate));
    const computedStart = getNthWeekdayOfMonth(targetYear, month, weekday, occurrence);
    const computedEnd = addCalendarDays(computedStart, spanDays);
    return {
      startDate: formatDateKey(computedStart),
      endDate: formatDateKey(computedEnd),
    };
  }

  if (event.dateRule === 'LAST_WEEKDAY' && event.metadata?.lastWeekday) {
    const { month, weekday } = event.metadata.lastWeekday;
    const spanDays = Math.max(0, daysBetweenDateKeys(event.startDate, event.endDate));
    const computedStart = getLastWeekdayOfMonth(targetYear, month, weekday);
    const computedEnd = addCalendarDays(computedStart, spanDays);
    return {
      startDate: formatDateKey(computedStart),
      endDate: formatDateKey(computedEnd),
    };
  }

  if (!event.annual || event.dateRule === 'MANUAL' || event.dateRule === 'ISLAMIC_MANUAL') {
    return {
      startDate: event.startDate,
      endDate: event.endDate,
    };
  }

  // Annual FIXED event projection for targetYear
  const startDay = Math.min(baseStart.day, daysInMonth(targetYear, baseStart.month));
  const projectedStart = { year: targetYear, month: baseStart.month, day: startDay };
  const yearDelta = baseEnd.year - baseStart.year;
  const endTargetYear = targetYear + Math.max(0, yearDelta);
  const endDay = Math.min(baseEnd.day, daysInMonth(endTargetYear, baseEnd.month));
  const projectedEnd = { year: endTargetYear, month: baseEnd.month, day: endDay };

  return {
    startDate: formatDateKey(projectedStart),
    endDate: formatDateKey(projectedEnd),
  };
}

export function isSameMonthAndDay(dateKeyA: string, dateKeyB: string): boolean {
  try {
    const a = parseDateKey(dateKeyA);
    const b = parseDateKey(dateKeyB);
    return a.month === b.month && a.day === b.day;
  } catch {
    return false;
  }
}
