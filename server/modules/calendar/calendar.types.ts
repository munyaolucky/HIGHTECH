export const CALENDAR_EVENT_TYPES = [
  'ACADEMIC_TERM',
  'HOLIDAY',
  'INSTITUTIONAL',
  'MEETING',
  'CEREMONY',
  'WORKSHOP',
  'SPORTS',
  'LECTURE',
  'PRACTICAL',
  'REVISION',
  'EXAMINATION',
  'ASSIGNMENT',
  'ADMISSIONS',
  'REGISTRATION',
  'STAFF_TRAINING',
  'STAFF_DUTY',
  'OTHER',
] as const;

export type CalendarEventType = (typeof CALENDAR_EVENT_TYPES)[number];

export const CALENDAR_EVENT_STATUSES = [
  'DRAFT',
  'PUBLISHED',
  'CANCELLED',
  'COMPLETED',
] as const;

export type CalendarEventStatus = (typeof CALENDAR_EVENT_STATUSES)[number];

export const CALENDAR_VISIBILITIES = [
  'COLLEGE',
  'STAFF',
  'LECTURERS',
  'STUDENTS',
  'PARENTS',
  'COURSE',
  'DEPARTMENT',
  'PRIVATE',
] as const;

export type CalendarVisibility = (typeof CALENDAR_VISIBILITIES)[number];

export type CalendarSource =
  | 'CALENDAR'
  | 'TIMETABLE'
  | 'EXAMINATION'
  | 'ASSIGNMENT'
  | 'ADMISSIONS'
  | 'HR';

export interface CalendarEvent {
  id: string;
  title: string;
  description: string | null;
  eventType: CalendarEventType;
  status: CalendarEventStatus;
  visibility: CalendarVisibility;
  startsAt: Date;
  endsAt: Date;
  allDay: boolean;
  timezone: string;
  venue: string | null;
  onlineMeetingUrl: string | null;
  departmentId: string | null;
  courseId: string | null;
  createdBy: number;
  source: CalendarSource;
  sourceRecordId: string | null;
  reminderMinutes: number[];
  requiresRegistration: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface CalendarEventCreateInput {
  title: string;
  description?: string | null;
  eventType: CalendarEventType;
  visibility: CalendarVisibility;
  startsAt: string;
  endsAt: string;
  allDay?: boolean;
  venue?: string | null;
  onlineMeetingUrl?: string | null;
  departmentId?: string | null;
  courseId?: string | null;
  reminderMinutes?: number[];
  requiresRegistration?: boolean;
}

export interface CalendarEventUpdateInput extends Partial<CalendarEventCreateInput> {
  status?: CalendarEventStatus;
}

export interface CalendarQuery {
  from: Date;
  to: Date;
  eventTypes?: CalendarEventType[];
  statuses?: CalendarEventStatus[];
  departmentId?: string;
  courseId?: string;
  includeLinkedEvents?: boolean;
}

export interface CalendarActor {
  userId: number;
  roles: string[];
  departmentIds: string[];
  courseIds: string[];
}

export interface UnifiedCalendarItem {
  id: string;
  title: string;
  description: string | null;
  eventType: CalendarEventType;
  status: CalendarEventStatus;
  startsAt: Date;
  endsAt: Date;
  allDay: boolean;
  venue: string | null;
  onlineMeetingUrl: string | null;
  source: CalendarSource;
  sourceRecordId: string | null;
  canEdit: boolean;
  canCancel: boolean;
}
