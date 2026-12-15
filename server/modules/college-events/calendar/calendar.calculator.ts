import type { AnnualEventDefinition, ManualDateRegistry } from "./calendar.types.ts";
import { addCalendarDays, formatDateKey, getEasterSunday, getLastWeekdayOfMonth, getNthWeekdayOfMonth, parseDateKey, type CalendarDate } from "../events.dates.ts";

export function resolveDefinitionDate(def: AnnualEventDefinition, year: number, manualDates: ManualDateRegistry = {}): CalendarDate | null {
  switch (def.dateRule) {
    case "FIXED":
      return { year, month: def.month!, day: def.day! };
    case "EASTER_RELATIVE":
      return addCalendarDays(getEasterSunday(year), def.easterOffsetDays ?? 0);
    case "NTH_WEEKDAY":
      try { return getNthWeekdayOfMonth(year, def.month!, def.weekday!, def.occurrence!); } catch { return null; }
    case "LAST_WEEKDAY":
      return getLastWeekdayOfMonth(year, def.month!, def.weekday!);
    case "MANUAL": {
      const raw = def.manualKey ? manualDates[def.manualKey]?.[year] : undefined;
      if (!raw) return null;
      try { return parseDateKey(raw); } catch { return null; }
    }
  }
}

export function resolveDefinitionRange(def: AnnualEventDefinition, year: number, manualDates: ManualDateRegistry = {}): { startDate: string; endDate: string } | null {
  const start = resolveDefinitionDate(def, year, manualDates);
  if (!start) return null;
  const end = def.endOffsetDays ? addCalendarDays(start, def.endOffsetDays) : start;
  return { startDate: formatDateKey(start), endDate: formatDateKey(end) };
}
