export type CalendarView = 'month' | 'week' | 'day' | 'agenda';

export interface CollegeCalendarEvent {
  id: string;
  title: string;
  description: string | null;
  eventType: string;
  status: string;
  startsAt: string;
  endsAt: string;
  allDay: boolean;
  venue: string | null;
  onlineMeetingUrl: string | null;
  source: string;
  sourceRecordId: string | null;
  canEdit: boolean;
  canCancel: boolean;
}

export interface CalendarFilters {
  eventTypes: string[];
  showInstitutional: boolean;
  showTimetable: boolean;
  showExaminations: boolean;
  showAssignments: boolean;
  showAdmissions: boolean;
}
