import { COLLEGE_TIMEZONE } from './events.constants.ts';
import {
  compareDateKeys,
  daysBetweenDateKeys,
  getDateInTimezone,
  getDateKeyInTimezone,
  isDateWithinRange,
  resolveEventDatesForYear,
} from './events.dates.ts';
import type {
  ActiveEventResponse,
  AudienceRole,
  CollegeEvent,
  EventCountdown,
  EventTheme,
  PortalSurface,
} from './events.types.ts';

export interface ActiveEventFilterOptions {
  surface?: PortalSurface;
  role?: AudienceRole | string;
}

function matchesSurface(event: CollegeEvent, surface?: PortalSurface): boolean {
  if (!surface) return true;
  if (surface === 'website') return event.showOnWebsite;
  if (surface === 'student') return event.showOnStudentPortal;
  if (surface === 'staff') return event.showOnStaffPortal;
  if (surface === 'mobile') return event.showOnMobile;
  return true;
}

function matchesAudience(event: CollegeEvent, role?: AudienceRole | string): boolean {
  if (!role || event.audiences.includes('ALL')) return true;
  const upper = role.toUpperCase();
  if (upper === 'ALL') return true;
  return event.audiences.some((a) => a.toUpperCase() === upper);
}

/**
 * Projects an annual or Easter/weekday-rule event onto the relevant calendar year(s)
 * so recurring Kenyan holidays and college milestones activate automatically each year.
 */
export function projectEventToDateWindow(
  event: CollegeEvent,
  referenceYear: number
): CollegeEvent {
  if (event.dateRule === 'MANUAL' || event.dateRule === 'ISLAMIC_MANUAL') {
    return event;
  }

  // Handle cross-year wrap (e.g., Dec 28 -> Jan 03 tested against Jan 01)
  const currentProjection = resolveEventDatesForYear(event, referenceYear);
  const prevProjection = resolveEventDatesForYear(event, referenceYear - 1);

  return {
    ...event,
    startDate: currentProjection.startDate,
    endDate: currentProjection.endDate,
    metadata: {
      ...(event.metadata ?? {}),
      previousYearStartDate: prevProjection.startDate,
      previousYearEndDate: prevProjection.endDate,
    },
  };
}

export function getActiveEvents(
  events: CollegeEvent[],
  now: Date = new Date(),
  timezone = COLLEGE_TIMEZONE,
  filter?: ActiveEventFilterOptions
): CollegeEvent[] {
  const today = getDateKeyInTimezone(now, timezone);
  const { year } = getDateInTimezone(now, timezone);

  const resolved: CollegeEvent[] = [];

  for (const event of events) {
    if (event.status !== 'ACTIVE' && event.status !== 'SCHEDULED') {
      continue;
    }
    if (!matchesSurface(event, filter?.surface)) {
      continue;
    }
    if (!matchesAudience(event, filter?.role)) {
      continue;
    }

    if (!event.annual && (event.dateRule === 'MANUAL' || event.dateRule === 'ISLAMIC_MANUAL')) {
      if (isDateWithinRange(today, event.startDate, event.endDate)) {
        resolved.push(event);
      }
      continue;
    }

    // Check current year projection, or previous year projection if event spans Dec->Jan
    const curr = resolveEventDatesForYear(event, year);
    if (isDateWithinRange(today, curr.startDate, curr.endDate)) {
      resolved.push({
        ...event,
        startDate: curr.startDate,
        endDate: curr.endDate,
      });
      continue;
    }

    if (event.annual) {
      const prev = resolveEventDatesForYear(event, year - 1);
      if (isDateWithinRange(today, prev.startDate, prev.endDate)) {
        resolved.push({
          ...event,
          startDate: prev.startDate,
          endDate: prev.endDate,
        });
      }
    }
  }

  return resolved.sort((a, b) => {
    if (b.priority !== a.priority) {
      return b.priority - a.priority;
    }
    return a.title.localeCompare(b.title);
  });
}

export function getPrimaryEvent(events: CollegeEvent[]): CollegeEvent | null {
  return events[0] ?? null;
}

export function getPrimaryTheme(events: CollegeEvent[]): EventTheme | null {
  const primary = getPrimaryEvent(events);
  if (!primary?.theme) return null;

  // Exam Focus Week suppresses decorative particles across overlapping secondary celebrations
  const quietMode = events.some((ev) => Boolean(ev.metadata?.quietExamMode));
  if (quietMode && primary.metadata?.quietExamMode) {
    return {
      ...primary.theme,
      animation: 'NONE',
      animationEnabled: false,
      snowEnabled: false,
      musicEnabled: false,
    };
  }

  return primary.theme;
}

export function getNextEvent(
  events: CollegeEvent[],
  now: Date = new Date(),
  timezone = COLLEGE_TIMEZONE,
  filter?: ActiveEventFilterOptions
): CollegeEvent | null {
  const today = getDateKeyInTimezone(now, timezone);
  const { year } = getDateInTimezone(now, timezone);

  const candidates: CollegeEvent[] = [];

  for (const event of events) {
    if (event.status !== 'SCHEDULED' && event.status !== 'ACTIVE') {
      continue;
    }
    if (!matchesSurface(event, filter?.surface)) {
      continue;
    }
    if (!matchesAudience(event, filter?.role)) {
      continue;
    }

    const thisYear = resolveEventDatesForYear(event, year);
    if (compareDateKeys(thisYear.startDate, today) > 0) {
      candidates.push({
        ...event,
        startDate: thisYear.startDate,
        endDate: thisYear.endDate,
      });
      continue;
    }

    if (event.annual) {
      const nextYear = resolveEventDatesForYear(event, year + 1);
      if (compareDateKeys(nextYear.startDate, today) > 0) {
        candidates.push({
          ...event,
          startDate: nextYear.startDate,
          endDate: nextYear.endDate,
        });
      }
    }
  }

  candidates.sort((a, b) => {
    const dateDiff = compareDateKeys(a.startDate, b.startDate);
    if (dateDiff !== 0) return dateDiff;
    return b.priority - a.priority;
  });

  return candidates[0] ?? null;
}

export function buildCountdown(
  event: CollegeEvent | null,
  todayKey: string
): EventCountdown | null {
  if (!event) return null;
  const isOngoing = isDateWithinRange(todayKey, event.startDate, event.endDate);
  const daysRemaining = isOngoing ? 0 : Math.max(0, daysBetweenDateKeys(todayKey, event.startDate));
  return {
    eventId: event.id,
    title: event.title,
    slug: event.slug,
    category: event.category,
    targetDate: event.startDate,
    daysRemaining,
    isOngoing,
    accentColor: event.theme?.accentColor,
  };
}

export function listUpcomingCountdowns(
  events: CollegeEvent[],
  now: Date = new Date(),
  timezone = COLLEGE_TIMEZONE,
  limit = 6
): EventCountdown[] {
  const today = getDateKeyInTimezone(now, timezone);
  const { year } = getDateInTimezone(now, timezone);

  const projected: CollegeEvent[] = [];
  for (const event of events) {
    if (event.status !== 'SCHEDULED' && event.status !== 'ACTIVE') continue;
    const curr = resolveEventDatesForYear(event, year);
    if (compareDateKeys(curr.endDate, today) >= 0) {
      projected.push({ ...event, startDate: curr.startDate, endDate: curr.endDate });
    } else if (event.annual) {
      const next = resolveEventDatesForYear(event, year + 1);
      projected.push({ ...event, startDate: next.startDate, endDate: next.endDate });
    }
  }

  projected.sort((a, b) => {
    const cmp = compareDateKeys(a.startDate, b.startDate);
    if (cmp !== 0) return cmp;
    return b.priority - a.priority;
  });

  return projected
    .slice(0, limit)
    .map((ev) => buildCountdown(ev, today))
    .filter((c): c is EventCountdown => Boolean(c));
}

export function buildActiveEventResponse(
  events: CollegeEvent[],
  now: Date = new Date(),
  timezone = COLLEGE_TIMEZONE,
  filter?: ActiveEventFilterOptions
): ActiveEventResponse {
  const today = getDateKeyInTimezone(now, timezone);
  const active = getActiveEvents(events, now, timezone, filter);
  const primary = getPrimaryEvent(active);
  const nextEvent = getNextEvent(events, now, timezone, filter);
  const quietMode = active.some((ev) => Boolean(ev.metadata?.quietExamMode));

  return {
    date: today,
    timezone,
    events: active,
    overlappingEvents: active.slice(1),
    primaryEvent: primary,
    theme: getPrimaryTheme(active),
    nextEvent,
    countdown: buildCountdown(nextEvent ?? primary, today),
    quietMode,
  };
}
