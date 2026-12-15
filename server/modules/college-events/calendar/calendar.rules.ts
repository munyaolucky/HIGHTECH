import type { AnnualEventDefinition } from "./calendar.types.ts";
import { daysInMonth } from "../events.dates.ts";

export function validateDefinition(def: AnnualEventDefinition): string[] {
  const errors: string[] = [];
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(def.slug)) errors.push(`Invalid slug: ${def.slug}`);
  if (!def.title.trim()) errors.push(`Missing title for ${def.slug}`);
  if (def.priority < 0 || def.priority > 100) errors.push(`Priority out of range for ${def.slug}`);
  switch (def.dateRule) {
    case "FIXED":
      if (!def.month || def.month < 1 || def.month > 12) errors.push(`FIXED ${def.slug} needs month 1-12`);
      else if (!def.day || def.day < 1 || def.day > daysInMonth(2024, def.month)) errors.push(`FIXED ${def.slug} needs valid day`);
      break;
    case "EASTER_RELATIVE":
      if (def.easterOffsetDays === undefined || Math.abs(def.easterOffsetDays) > 60) errors.push(`EASTER_RELATIVE ${def.slug} needs offset within ±60 days`);
      break;
    case "NTH_WEEKDAY":
      if (def.month === undefined || def.weekday === undefined || def.weekday < 0 || def.weekday > 6 || !def.occurrence || def.occurrence < 1 || def.occurrence > 4) errors.push(`NTH_WEEKDAY ${def.slug} needs month/weekday/occurrence(1-4)`);
      break;
    case "LAST_WEEKDAY":
      if (def.month === undefined || def.weekday === undefined || def.weekday < 0 || def.weekday > 6) errors.push(`LAST_WEEKDAY ${def.slug} needs month/weekday`);
      break;
    case "MANUAL":
      if (!def.manualKey) errors.push(`MANUAL ${def.slug} needs manualKey`);
      break;
  }
  return errors;
}

export function validateDefinitions(defs: AnnualEventDefinition[]): string[] {
  const errors: string[] = [];
  const seen = new Set<string>();
  for (const def of defs) {
    errors.push(...validateDefinition(def));
    const key = `${def.category}:${def.slug}`;
    if (seen.has(key)) errors.push(`Duplicate definition: ${key}`);
    seen.add(key);
  }
  return errors;
}
