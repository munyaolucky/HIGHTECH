import type { AnnualEventDefinition } from "./calendar.types.ts";

/** Religious observances (12). Easter-relative feasts computed by the Western computus. */
export const RELIGIOUS_EVENTS: AnnualEventDefinition[] = [
  { slug: "ash-wednesday", title: "Ash Wednesday", category: "RELIGIOUS", dateRule: "EASTER_RELATIVE", easterOffsetDays: -46, priority: 70 },
  { slug: "palm-sunday", title: "Palm Sunday", category: "RELIGIOUS", dateRule: "EASTER_RELATIVE", easterOffsetDays: -7, priority: 72 },
  { slug: "holy-thursday", title: "Holy Thursday", category: "RELIGIOUS", dateRule: "EASTER_RELATIVE", easterOffsetDays: -3, priority: 72 },
  { slug: "good-friday-religious", title: "Good Friday (Religious)", category: "RELIGIOUS", dateRule: "EASTER_RELATIVE", easterOffsetDays: -2, priority: 76 },
  { slug: "easter-sunday", title: "Easter Sunday", category: "RELIGIOUS", dateRule: "EASTER_RELATIVE", easterOffsetDays: 0, priority: 80 },
  { slug: "easter-monday-religious", title: "Easter Monday (Religious)", category: "RELIGIOUS", dateRule: "EASTER_RELATIVE", easterOffsetDays: 1, priority: 76 },
  { slug: "pentecost-sunday", title: "Pentecost Sunday", category: "RELIGIOUS", dateRule: "EASTER_RELATIVE", easterOffsetDays: 49, priority: 74 },
  { slug: "corpus-christi", title: "Corpus Christi", category: "RELIGIOUS", dateRule: "EASTER_RELATIVE", easterOffsetDays: 60, priority: 72 },
  { slug: "assumption-of-mary", title: "Assumption of Mary", category: "RELIGIOUS", dateRule: "FIXED", month: 8, day: 15, priority: 72 },
  { slug: "all-saints-day", title: "All Saints' Day", category: "RELIGIOUS", dateRule: "FIXED", month: 11, day: 1, priority: 72 },
  { slug: "christmas-day-religious", title: "Christmas Day (Religious)", category: "RELIGIOUS", dateRule: "FIXED", month: 12, day: 25, priority: 78 },
  { slug: "diwali", title: "Diwali", category: "RELIGIOUS", dateRule: "MANUAL", manualKey: "diwali", priority: 74, description: "Date set annually; supplied via the manual registry." },
];
