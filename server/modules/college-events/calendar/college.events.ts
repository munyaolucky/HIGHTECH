import type { AnnualEventDefinition } from "./calendar.types.ts";

/**
 * College celebrations (10 MANUAL definitions). Dates are set by the college
 * in the manual registry per year — the generator never invents them.
 */
const college = (slug: string, title: string, manualKey: string, priority: number, description?: string): AnnualEventDefinition => ({
  slug, title, category: "COLLEGE", dateRule: "MANUAL", manualKey, priority, description,
});

export const COLLEGE_EVENTS: AnnualEventDefinition[] = [
  college("graduation-ceremony", "Graduation Ceremony", "college-graduation", 100, "College graduation celebration."),
  college("college-anniversary", "College Anniversary", "college-anniversary", 98),
  college("cultural-day", "Cultural Day", "college-cultural-day", 86),
  college("sports-day", "Sports Day", "college-sports-day", 84),
  college("talent-day", "Talent Day", "college-talent-day", 82),
  college("open-day", "Open Day", "college-open-day", 85),
  college("careers-day", "Careers Day", "college-careers-day", 85),
  college("tree-planting-day", "Tree Planting Day", "college-tree-planting", 80),
  college("founders-day", "Founders Day", "college-founders-day", 90),
  college("christmas-celebration", "College Christmas Celebration", "college-christmas-celebration", 88),
];
