import type { AnnualEventCategory, AnnualEventDefinition } from "./calendar.types.ts";
import { KENYA_EVENTS } from "./kenya.events.ts";
import { INTERNATIONAL_EVENTS } from "./international.events.ts";
import { RELIGIOUS_EVENTS } from "./religious.events.ts";
import { ACADEMIC_EVENTS } from "./academic.events.ts";
import { COLLEGE_EVENTS } from "./college.events.ts";

export const ALL_ANNUAL_DEFINITIONS: AnnualEventDefinition[] = [
  ...KENYA_EVENTS, ...INTERNATIONAL_EVENTS, ...RELIGIOUS_EVENTS, ...ACADEMIC_EVENTS, ...COLLEGE_EVENTS,
];

export const DEFINITIONS_BY_CATEGORY: Record<AnnualEventCategory, AnnualEventDefinition[]> = {
  NATIONAL: KENYA_EVENTS,
  INTERNATIONAL: INTERNATIONAL_EVENTS,
  RELIGIOUS: RELIGIOUS_EVENTS,
  ACADEMIC: ACADEMIC_EVENTS,
  COLLEGE: COLLEGE_EVENTS,
};

export function getDefinitionBySlug(slug: string): AnnualEventDefinition | undefined {
  return ALL_ANNUAL_DEFINITIONS.find((d) => d.slug === slug);
}

export function getDefinitionsByCategory(category: AnnualEventCategory): AnnualEventDefinition[] {
  return DEFINITIONS_BY_CATEGORY[category] ?? [];
}
