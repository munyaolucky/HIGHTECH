import type { AnnualCalendarOptions, GeneratedAnnualEvent } from "./calendar.types.ts";
import { ALL_ANNUAL_DEFINITIONS } from "./calendar.registry.ts";
import { resolveDefinitionRange } from "./calendar.calculator.ts";
import { isVerifiedRule } from "./calendar.validation.ts";

/**
 * Generates the annual celebration calendar for a year, in memory only.
 * MANUAL definitions without a registry date for the year are skipped.
 * Duplicates on the same date range (e.g. Kenya Christmas Day vs Religious
 * Christmas Day) are collapsed to the highest-priority NATIONAL entry so a
 * single presented calendar never double-lists them.
 */
export function generateAnnualCalendar(year: number, options: AnnualCalendarOptions = {}): GeneratedAnnualEvent[] {
  if (!Number.isInteger(year) || year < 2000 || year > 2200) {
    throw new Error("Calendar year must be between 2000 and 2200.");
  }
  const manualDates = options.manualDates ?? {};
  const defs = ALL_ANNUAL_DEFINITIONS.filter((d) => !options.categories?.length || options.categories.includes(d.category));
  const events: GeneratedAnnualEvent[] = [];
  for (const def of defs) {
    const range = resolveDefinitionRange(def, year, manualDates);
    if (!range) continue;
    events.push({
      slug: def.slug,
      title: def.title,
      category: def.category,
      year,
      startDate: range.startDate,
      endDate: range.endDate,
      dateRule: def.dateRule,
      priority: def.priority,
      verified: isVerifiedRule(def.dateRule),
      ...(def.description ? { description: def.description } : {}),
    });
  }
  return deduplicate(events);
}

export function deduplicate(events: GeneratedAnnualEvent[]): GeneratedAnnualEvent[] {
  const byKey = new Map<string, GeneratedAnnualEvent>();
  for (const e of events) {
    const key = `${e.startDate}..${e.endDate}`;
    const existing = byKey.get(key);
    if (!existing) { byKey.set(key, e); continue; }
    const eIsNational = e.category === "NATIONAL";
    const existingIsNational = existing.category === "NATIONAL";
    if (eIsNational && !existingIsNational) { byKey.set(key, e); continue; }
    if (!existingIsNational && !eIsNational && e.priority > existing.priority) byKey.set(key, e);
    // otherwise keep the existing (NATIONAL or higher-priority) entry
  }
  return [...byKey.values()].sort((a, b) => a.startDate.localeCompare(b.startDate) || b.priority - a.priority || a.title.localeCompare(b.title));
}

export function getEventsOnDate(events: GeneratedAnnualEvent[], dateKey: string): GeneratedAnnualEvent[] {
  return events.filter((e) => dateKey >= e.startDate && dateKey <= e.endDate);
}
