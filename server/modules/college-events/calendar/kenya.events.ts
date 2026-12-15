import type { AnnualEventDefinition } from "./calendar.types.ts";

/** Kenya public holidays (13). FIXED/NTH dates are statutory; Islamic observances are MANUAL (gazetted annually). */
export const KENYA_EVENTS: AnnualEventDefinition[] = [
  { slug: "new-year", title: "New Year's Day", category: "NATIONAL", dateRule: "FIXED", month: 1, day: 1, priority: 80 },
  { slug: "good-friday", title: "Good Friday", category: "NATIONAL", dateRule: "EASTER_RELATIVE", easterOffsetDays: -2, priority: 85, description: "Kenya public holiday (Easter-relative)." },
  { slug: "easter-monday", title: "Easter Monday", category: "NATIONAL", dateRule: "EASTER_RELATIVE", easterOffsetDays: 1, priority: 82 },
  { slug: "labour-day", title: "Labour Day", category: "NATIONAL", dateRule: "FIXED", month: 5, day: 1, priority: 80 },
  { slug: "madaraka-day", title: "Madaraka Day", category: "NATIONAL", dateRule: "FIXED", month: 6, day: 1, priority: 88 },
  { slug: "huduma-day", title: "Huduma Day", category: "NATIONAL", dateRule: "FIXED", month: 6, day: 17, priority: 78 },
  { slug: "utamaduni-day", title: "Utamaduni Day", category: "NATIONAL", dateRule: "FIXED", month: 10, day: 10, priority: 78 },
  { slug: "heroes-day", title: "Heroes Day", category: "NATIONAL", dateRule: "FIXED", month: 10, day: 20, priority: 86 },
  { slug: "jamhuri-day", title: "Jamhuri Day", category: "NATIONAL", dateRule: "FIXED", month: 12, day: 12, priority: 90 },
  { slug: "christmas-day", title: "Christmas Day", category: "NATIONAL", dateRule: "FIXED", month: 12, day: 25, priority: 92 },
  { slug: "boxing-day", title: "Boxing Day", category: "NATIONAL", dateRule: "FIXED", month: 12, day: 26, priority: 84 },
  { slug: "idd-ul-fitr", title: "Idd-Ul-Fitr", category: "NATIONAL", dateRule: "MANUAL", manualKey: "idd-ul-fitr", priority: 84, description: "Date is gazetted annually; supplied via the manual registry." },
  { slug: "idd-ul-adha", title: "Idd-Ul-Adha", category: "NATIONAL", dateRule: "MANUAL", manualKey: "idd-ul-adha", priority: 84, description: "Date is gazetted annually; supplied via the manual registry." },
];
