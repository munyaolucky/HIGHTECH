import type { AnnualEventDefinition } from "./calendar.types.ts";

/**
 * Academic calendar (12 MANUAL definitions). Dates are set by college
 * management in the manual registry per year — the generator never invents them.
 */
const academic = (slug: string, title: string, manualKey: string, priority = 88, description?: string): AnnualEventDefinition => ({
  slug, title, category: "ACADEMIC", dateRule: "MANUAL", manualKey, priority, description,
});

export const ACADEMIC_EVENTS: AnnualEventDefinition[] = [
  academic("reporting-day", "Student Reporting Day", "academic-reporting-day"),
  academic("opening-day", "Semester Opening Day", "academic-opening-day", 92),
  academic("orientation-week", "Orientation Week", "academic-orientation-week", 84, "Multi-day orientation; end date via endOffsetDays in registry entry."),
  academic("registration-deadline", "Unit Registration Deadline", "academic-registration-deadline"),
  academic("mid-semester-examinations", "Mid-Semester Examinations", "academic-mid-semester-examinations"),
  academic("mid-semester-break", "Mid-Semester Break", "academic-mid-semester-break"),
  academic("examination-week", "End-Semester Examinations", "academic-examination-week", 95),
  academic("results-release", "Examination Results Release", "academic-results-release"),
  academic("industrial-attachment-start", "Industrial Attachment Start", "academic-attachment-start"),
  academic("industrial-attachment-end", "Industrial Attachment End", "academic-attachment-end"),
  academic("closing-day", "Semester Closing Day", "academic-closing-day"),
  academic("reopening-day", "Semester Reopening Day", "academic-reopening-day", 90),
];
