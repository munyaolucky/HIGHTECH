import type { CalendarEvent, CalendarEventCreateInput, CalendarEventUpdateInput, CalendarQuery } from './calendar.types.ts';

export interface CalendarRepository {
  create(input: CalendarEventCreateInput & { createdBy: number }): Promise<CalendarEvent>;
  findById(id: string): Promise<CalendarEvent | null>;
  update(id: string, input: CalendarEventUpdateInput): Promise<CalendarEvent>;
  list(query: CalendarQuery): Promise<CalendarEvent[]>;
  findOverlapping(startsAt: Date, endsAt: Date, departmentId?: string | null): Promise<CalendarEvent[]>;
  cancel(id: string, cancelledBy: number): Promise<CalendarEvent>;
  deleteDraft(id: string): Promise<void>;
}

export class CalendarNotFoundError extends Error {
  constructor() { super('Calendar event not found.'); this.name = 'CalendarNotFoundError'; }
}

export class CalendarConflictError extends Error {
  constructor(message: string) { super(message); this.name = 'CalendarConflictError'; }
}
