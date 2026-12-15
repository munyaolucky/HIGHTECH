import type { AnnualEventDefinition } from "./calendar.types.ts";

/** International observances (22). Weekday rules: 0=Sunday. */
export const INTERNATIONAL_EVENTS: AnnualEventDefinition[] = [
  { slug: "international-day-of-education", title: "International Day of Education", category: "INTERNATIONAL", dateRule: "FIXED", month: 1, day: 24, priority: 62 },
  { slug: "valentines-day", title: "Valentine's Day", category: "INTERNATIONAL", dateRule: "FIXED", month: 2, day: 14, priority: 58 },
  { slug: "international-womens-day", title: "International Women's Day", category: "INTERNATIONAL", dateRule: "FIXED", month: 3, day: 8, priority: 66 },
  { slug: "world-water-day", title: "World Water Day", category: "INTERNATIONAL", dateRule: "FIXED", month: 3, day: 22, priority: 60 },
  { slug: "world-health-day", title: "World Health Day", category: "INTERNATIONAL", dateRule: "FIXED", month: 4, day: 7, priority: 62 },
  { slug: "earth-day", title: "Earth Day", category: "INTERNATIONAL", dateRule: "FIXED", month: 4, day: 22, priority: 64 },
  { slug: "world-book-day", title: "World Book Day", category: "INTERNATIONAL", dateRule: "FIXED", month: 4, day: 23, priority: 60 },
  { slug: "international-workers-day", title: "International Workers' Day", category: "INTERNATIONAL", dateRule: "FIXED", month: 5, day: 1, priority: 66 },
  { slug: "world-press-freedom-day", title: "World Press Freedom Day", category: "INTERNATIONAL", dateRule: "FIXED", month: 5, day: 3, priority: 58 },
  { slug: "international-nurses-day", title: "International Nurses Day", category: "INTERNATIONAL", dateRule: "FIXED", month: 5, day: 12, priority: 60 },
  { slug: "mothers-day", title: "Mother's Day", category: "INTERNATIONAL", dateRule: "NTH_WEEKDAY", month: 5, weekday: 0, occurrence: 2, priority: 62 },
  { slug: "world-environment-day", title: "World Environment Day", category: "INTERNATIONAL", dateRule: "FIXED", month: 6, day: 5, priority: 64 },
  { slug: "world-oceans-day", title: "World Oceans Day", category: "INTERNATIONAL", dateRule: "FIXED", month: 6, day: 8, priority: 60 },
  { slug: "fathers-day", title: "Father's Day", category: "INTERNATIONAL", dateRule: "NTH_WEEKDAY", month: 6, weekday: 0, occurrence: 3, priority: 62 },
  { slug: "world-refugee-day", title: "World Refugee Day", category: "INTERNATIONAL", dateRule: "FIXED", month: 6, day: 20, priority: 60 },
  { slug: "world-youth-skills-day", title: "World Youth Skills Day", category: "INTERNATIONAL", dateRule: "FIXED", month: 7, day: 15, priority: 62 },
  { slug: "world-tourism-day", title: "World Tourism Day", category: "INTERNATIONAL", dateRule: "FIXED", month: 9, day: 27, priority: 60 },
  { slug: "world-heart-day", title: "World Heart Day", category: "INTERNATIONAL", dateRule: "FIXED", month: 9, day: 29, priority: 58 },
  { slug: "world-teachers-day", title: "World Teachers' Day", category: "INTERNATIONAL", dateRule: "FIXED", month: 10, day: 5, priority: 66 },
  { slug: "united-nations-day", title: "United Nations Day", category: "INTERNATIONAL", dateRule: "FIXED", month: 10, day: 24, priority: 62 },
  { slug: "international-day-of-persons-with-disabilities", title: "International Day of Persons with Disabilities", category: "INTERNATIONAL", dateRule: "FIXED", month: 12, day: 3, priority: 62 },
  { slug: "human-rights-day", title: "Human Rights Day", category: "INTERNATIONAL", dateRule: "FIXED", month: 12, day: 10, priority: 62 },
];
