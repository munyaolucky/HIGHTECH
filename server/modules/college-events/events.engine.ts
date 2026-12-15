import { CollegeEvent, ActiveEventResponse, EventTheme } from "./events.types";
import { getDateKeyInTimezone, isDateWithinRange, compareDateKeys } from "./events.dates";
import { COLLEGE_TIMEZONE } from "./events.constants";
export function getActiveEvents(events: CollegeEvent[], now: Date = new Date(), timezone = COLLEGE_TIMEZONE): CollegeEvent[] {
  const today = getDateKeyInTimezone(now, timezone);
  return events.filter(e => (e.status === "ACTIVE" || e.status === "SCHEDULED") && isDateWithinRange(today, e.startDate, e.endDate)).sort((a,b) => b.priority !== a.priority ? b.priority - a.priority : a.title.localeCompare(b.title));
}
export function getPrimaryEvent(events: CollegeEvent[]): CollegeEvent | null { return events[0] ?? null; }
export function getPrimaryTheme(events: CollegeEvent[]): EventTheme | null { return getPrimaryEvent(events)?.theme ?? null; }
export function getNextEvent(events: CollegeEvent[], now: Date = new Date(), timezone = COLLEGE_TIMEZONE): CollegeEvent | null {
  const today = getDateKeyInTimezone(now, timezone);
  const upcoming = events.filter(e => e.status === "SCHEDULED" && compareDateKeys(e.startDate, today) > 0).sort((a,b) => a.startDate.localeCompare(b.startDate));
  return upcoming[0] ?? null;
}
export function buildActiveEventResponse(events: CollegeEvent[], now: Date = new Date(), timezone = COLLEGE_TIMEZONE): ActiveEventResponse {
  const active = getActiveEvents(events, now, timezone);
  return { date: getDateKeyInTimezone(now, timezone), timezone, events: active, primaryEvent: getPrimaryEvent(active), theme: getPrimaryTheme(active), nextEvent: getNextEvent(events, now, timezone) };
}
