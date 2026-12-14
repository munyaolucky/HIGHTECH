import { CALENDAR_EVENT_TYPES, CALENDAR_VISIBILITIES, type CalendarEventCreateInput, type CalendarEventUpdateInput } from './calendar.types.ts';

const MAX_TITLE_LENGTH = 180;
const MAX_DESCRIPTION_LENGTH = 10_000;
const MAX_REMINDERS = 5;

function requiredString(value: unknown, field: string, maxLength: number): string {
  if (typeof value !== 'string') throw new Error(`${field} is required.`);
  const result = value.trim();
  if (!result || result.length > maxLength) throw new Error(`${field} is invalid.`);
  return result;
}

function optionalString(value: unknown, field: string, maxLength: number): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null || value === '') return null;
  if (typeof value !== 'string') throw new Error(`${field} must be text.`);
  const result = value.trim();
  if (result.length > maxLength) throw new Error(`${field} is too long.`);
  return result;
}

function parseDate(value: unknown, field: string): Date {
  if (typeof value !== 'string') throw new Error(`${field} must be an ISO date string.`);
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw new Error(`${field} is invalid.`);
  return date;
}

function validateReminders(value: unknown): number[] {
  if (value === undefined) return [60, 1440];
  if (!Array.isArray(value) || value.length > MAX_REMINDERS) throw new Error('Invalid reminder configuration.');
  const reminders = value.map(Number);
  for (const minutes of reminders) {
    if (!Number.isInteger(minutes) || minutes < 0 || minutes > 30 * 24 * 60) {
      throw new Error('Reminder must be between 0 and 30 days.');
    }
  }
  return [...new Set(reminders)];
}

export function validateCalendarEventCreate(body: Record<string, unknown>): CalendarEventCreateInput {
  const title = requiredString(body.title, 'Title', MAX_TITLE_LENGTH);
  const description = optionalString(body.description, 'Description', MAX_DESCRIPTION_LENGTH);
  const eventType = String(body.eventType ?? '');
  if (!CALENDAR_EVENT_TYPES.includes(eventType as CalendarEventCreateInput['eventType'])) {
    throw new Error('Invalid calendar event type.');
  }
  const visibility = String(body.visibility ?? '');
  if (!CALENDAR_VISIBILITIES.includes(visibility as CalendarEventCreateInput['visibility'])) {
    throw new Error('Invalid calendar visibility.');
  }
  const startsAt = parseDate(body.startsAt, 'Start date');
  const endsAt = parseDate(body.endsAt, 'End date');
  if (endsAt <= startsAt) throw new Error('Event end must be after event start.');
  const allDay = Boolean(body.allDay);
  const venue = optionalString(body.venue, 'Venue', 250);
  const onlineMeetingUrl = optionalString(body.onlineMeetingUrl, 'Meeting URL', 2048);
  if (onlineMeetingUrl) {
    let url: URL;
    try { url = new URL(onlineMeetingUrl); } catch { throw new Error('Meeting URL is invalid.'); }
    if (url.protocol !== 'https:') throw new Error('Meeting URL must use HTTPS.');
  }
  const departmentId = optionalString(body.departmentId, 'Department ID', 100);
  const courseId = optionalString(body.courseId, 'Course ID', 100);
  return {
    title,
    description,
    eventType: eventType as CalendarEventCreateInput['eventType'],
    visibility: visibility as CalendarEventCreateInput['visibility'],
    startsAt: startsAt.toISOString(),
    endsAt: endsAt.toISOString(),
    allDay,
    venue,
    onlineMeetingUrl,
    departmentId,
    courseId,
    reminderMinutes: validateReminders(body.reminderMinutes),
    requiresRegistration: Boolean(body.requiresRegistration),
  };
}

export function validateCalendarEventUpdate(body: Record<string, unknown>): CalendarEventUpdateInput {
  const allowed = ['title', 'description', 'eventType', 'visibility', 'startsAt', 'endsAt', 'allDay', 'venue', 'onlineMeetingUrl', 'departmentId', 'courseId', 'reminderMinutes', 'requiresRegistration', 'status'];
  if (!Object.keys(body).some((key) => allowed.includes(key))) {
    throw new Error('No valid update fields were supplied.');
  }
  return body as CalendarEventUpdateInput;
}
