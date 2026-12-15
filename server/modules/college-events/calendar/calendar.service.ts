import type { AnnualCalendarOptions, GeneratedAnnualEvent } from "./calendar.types.ts";
import { generateAnnualCalendar, getEventsOnDate } from "./calendar.generator.ts";
import { ALL_ANNUAL_DEFINITIONS, DEFINITIONS_BY_CATEGORY } from "./calendar.registry.ts";
import { getDateKeyInTimezone } from "../events.dates.ts";
import { COLLEGE_TIMEZONE } from "../events.constants.ts";

export class AnnualCalendarService {
  constructor(private readonly options: AnnualCalendarOptions = {}) {}

  getCalendar(year: number, query: { category?: string; search?: string } = {}): { year: number; timezone: string; total: number; countsByCategory: Record<string, number>; events: GeneratedAnnualEvent[] } {
    let events = generateAnnualCalendar(year, this.options);
    if (query.category) events = events.filter((e) => e.category === query.category);
    if (query.search?.trim()) {
      const term = query.search.trim().toLowerCase();
      events = events.filter((e) => `${e.title} ${e.description ?? ""} ${e.slug}`.toLowerCase().includes(term));
    }
    const countsByCategory: Record<string, number> = {};
    for (const e of events) countsByCategory[e.category] = (countsByCategory[e.category] ?? 0) + 1;
    return { year, timezone: COLLEGE_TIMEZONE, total: events.length, countsByCategory, events };
  }

  getTodaysEvents(now: Date = new Date()): GeneratedAnnualEvent[] {
    const parts = getDateKeyInTimezone(now, COLLEGE_TIMEZONE).split("-").map(Number);
    return getEventsOnDate(generateAnnualCalendar(parts[0], this.options), getDateKeyInTimezone(now, COLLEGE_TIMEZONE));
  }

  getUpcoming(now: Date = new Date(), limit = 5): GeneratedAnnualEvent[] {
    const today = getDateKeyInTimezone(now, COLLEGE_TIMEZONE);
    const year = Number(today.slice(0, 4));
    const all = [...generateAnnualCalendar(year, this.options), ...generateAnnualCalendar(year + 1, this.options)];
    return all.filter((e) => e.startDate > today).sort((a, b) => a.startDate.localeCompare(b.startDate)).slice(0, Math.max(1, limit));
  }

  getDefinitionCounts(): Record<string, number> {
    const counts: Record<string, number> = {};
    for (const [category, defs] of Object.entries(DEFINITIONS_BY_CATEGORY)) counts[category] = defs.length;
    counts.total = ALL_ANNUAL_DEFINITIONS.length;
    counts.kenya = DEFINITIONS_BY_CATEGORY.NATIONAL.length;
    counts.international = DEFINITIONS_BY_CATEGORY.INTERNATIONAL.length;
    counts.religious = DEFINITIONS_BY_CATEGORY.RELIGIOUS.length;
    counts.academic = DEFINITIONS_BY_CATEGORY.ACADEMIC.length;
    counts.college = DEFINITIONS_BY_CATEGORY.COLLEGE.length;
    return counts;
  }
}

export const annualCalendarService = new AnnualCalendarService();
