import type { GeneratedAnnualEvent } from "./calendar.types.ts";
import { parseDateKey } from "../events.dates.ts";

export function validateGeneratedCalendar(events: GeneratedAnnualEvent[], year: number): string[] {
  const errors: string[] = [];
  const seen = new Set<string>();
  for (const e of events) {
    if (e.year !== year) errors.push(`${e.slug}: year mismatch`);
    if (seen.has(e.slug)) errors.push(`Duplicate generated event: ${e.slug}`);
    seen.add(e.slug);
    try {
      parseDateKey(e.startDate);
      parseDateKey(e.endDate);
    } catch {
      errors.push(`${e.slug}: invalid date key`);
      continue;
    }
    if (e.endDate < e.startDate) errors.push(`${e.slug}: endDate before startDate`);
  }
  return errors;
}

/** A generated event is VERIFIED when its date follows a deterministic rule (FIXED/EASTER_RELATIVE/NTH/LAST). MANUAL dates are authority-supplied, so they are not marked verified by the rule engine. */
export function isVerifiedRule(dateRule: GeneratedAnnualEvent["dateRule"]): boolean {
  return dateRule !== "MANUAL";
}
