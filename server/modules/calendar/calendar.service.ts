import type { CalendarActor, CalendarEvent, CalendarEventCreateInput, CalendarEventUpdateInput, CalendarQuery, UnifiedCalendarItem } from './calendar.types.ts';
import { CalendarConflictError, CalendarNotFoundError, type CalendarRepository } from './calendar.repository.ts';
import { canCreateCollegeEvent, canCreateDepartmentEvent, canEditCalendarEvent, canViewCalendarEvent } from './calendar.permissions.ts';
import { validateCalendarEventCreate } from './calendar.validation.ts';

export interface CalendarAuditWriter {
  record(input: { actorId: number; action: string; resourceId: string; metadata?: Record<string, unknown> }): Promise<void>;
}

export interface CalendarLinkedSource {
  readonly source: 'TIMETABLE' | 'EXAMINATION' | 'ASSIGNMENT' | 'ADMISSIONS' | 'HR';
  list(query: CalendarQuery, actor: CalendarActor): Promise<UnifiedCalendarItem[]>;
}

export class CalendarService {
  constructor(private readonly repository: CalendarRepository, private readonly audit: CalendarAuditWriter, private readonly linkedSources: CalendarLinkedSource[] = []) {}

  async create(actor: CalendarActor, rawInput: Record<string, unknown>): Promise<CalendarEvent> {
    const input = validateCalendarEventCreate(rawInput);
    if (input.visibility === 'COLLEGE') {
      if (!canCreateCollegeEvent(actor)) throw new Error('You do not have permission to publish college-wide events.');
    } else if (input.departmentId) {
      if (!canCreateDepartmentEvent(actor, input.departmentId)) throw new Error('You cannot create events for this department.');
    } else if (input.visibility === 'PRIVATE' && !actor.userId) {
      throw new Error('Authentication required.');
    } else if (!canCreateCollegeEvent(actor) && !input.departmentId) {
      throw new Error('An authorized department or college event scope is required.');
    }
    const conflicts = await this.repository.findOverlapping(new Date(input.startsAt), new Date(input.endsAt), input.departmentId);
    const sameDepartmentConflicts = conflicts.filter((event) => event.status === 'PUBLISHED' && event.eventType === 'INSTITUTIONAL' && event.departmentId === input.departmentId);
    if (sameDepartmentConflicts.length > 0) throw new CalendarConflictError('There is an overlapping institutional event in this department.');
    const created = await this.repository.create({ ...input, createdBy: actor.userId });
    await this.audit.record({ actorId: actor.userId, action: 'CALENDAR_EVENT_CREATED', resourceId: created.id, metadata: { eventType: created.eventType, visibility: created.visibility } });
    return created;
  }

  async get(actor: CalendarActor, id: string): Promise<CalendarEvent> {
    const event = await this.repository.findById(id);
    if (!event) throw new CalendarNotFoundError();
    if (!canViewCalendarEvent(actor, event)) throw new Error('You cannot view this calendar event.');
    return event;
  }

  async update(actor: CalendarActor, id: string, patch: CalendarEventUpdateInput): Promise<CalendarEvent> {
    const current = await this.repository.findById(id);
    if (!current) throw new CalendarNotFoundError();
    if (!canEditCalendarEvent(actor, current)) throw new Error('You cannot edit this calendar event.');
    if (current.status === 'CANCELLED') throw new Error('Cancelled events cannot be edited.');
    const merged = {
      title: patch.title ?? current.title,
      description: patch.description !== undefined ? patch.description : current.description,
      eventType: patch.eventType ?? current.eventType,
      visibility: patch.visibility ?? current.visibility,
      startsAt: patch.startsAt ?? current.startsAt.toISOString(),
      endsAt: patch.endsAt ?? current.endsAt.toISOString(),
      allDay: patch.allDay ?? current.allDay,
      venue: patch.venue !== undefined ? patch.venue : current.venue,
      onlineMeetingUrl: patch.onlineMeetingUrl !== undefined ? patch.onlineMeetingUrl : current.onlineMeetingUrl,
      departmentId: patch.departmentId !== undefined ? patch.departmentId : current.departmentId,
      courseId: patch.courseId !== undefined ? patch.courseId : current.courseId,
      reminderMinutes: patch.reminderMinutes ?? current.reminderMinutes,
      requiresRegistration: patch.requiresRegistration ?? current.requiresRegistration,
    };
    const validated = validateCalendarEventCreate(merged as any);
    const updated = await this.repository.update(id, { ...validated, status: patch.status ?? current.status });
    await this.audit.record({ actorId: actor.userId, action: 'CALENDAR_EVENT_UPDATED', resourceId: id });
    return updated;
  }

  async cancel(actor: CalendarActor, id: string): Promise<CalendarEvent> {
    const event = await this.repository.findById(id);
    if (!event) throw new CalendarNotFoundError();
    if (!canEditCalendarEvent(actor, event)) throw new Error('You cannot cancel this event.');
    const cancelled = await this.repository.cancel(id, actor.userId);
    await this.audit.record({ actorId: actor.userId, action: 'CALENDAR_EVENT_CANCELLED', resourceId: id });
    return cancelled;
  }

  async list(actor: CalendarActor, query: CalendarQuery): Promise<UnifiedCalendarItem[]> {
    if (query.to <= query.from) throw new Error('Calendar end date must be after start date.');
    const maximumRange = 366 * 24 * 60 * 60 * 1000;
    if (query.to.getTime() - query.from.getTime() > maximumRange) throw new Error('Calendar range cannot exceed one year.');
    const ownEvents = await this.repository.list(query);
    const visibleOwnEvents = ownEvents.filter((event) => canViewCalendarEvent(actor, event)).map((event) => this.toCalendarItem(actor, event));
    const linkedEvents = query.includeLinkedEvents === false ? [] : (await Promise.all(this.linkedSources.map((source) => source.list(query, actor)))).flat();
    return [...visibleOwnEvents, ...linkedEvents].filter((event) => event.status !== 'CANCELLED').sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
  }

  private toCalendarItem(actor: CalendarActor, event: CalendarEvent): UnifiedCalendarItem {
    return {
      id: event.id,
      title: event.title,
      description: event.description,
      eventType: event.eventType,
      status: event.status,
      startsAt: event.startsAt,
      endsAt: event.endsAt,
      allDay: event.allDay,
      venue: event.venue,
      onlineMeetingUrl: event.onlineMeetingUrl,
      source: event.source,
      sourceRecordId: event.sourceRecordId,
      canEdit: canEditCalendarEvent(actor, event),
      canCancel: canEditCalendarEvent(actor, event),
    };
  }
}
