import { randomUUID } from 'node:crypto';
import { getDb, saveDb, type StoredCalendarEventRecord } from '../../data/store.ts';
import type { CalendarEvent, CalendarEventCreateInput, CalendarEventUpdateInput, CalendarQuery, CalendarActor, CalendarEventStatus } from './calendar.types.ts';
import { CalendarNotFoundError, type CalendarRepository } from './calendar.repository.ts';
import { createCalendarRouter } from './calendar.routes.ts';
import { CalendarService } from './calendar.service.ts';
import { TimetableCalendarAdapter, ExaminationCalendarAdapter, type TimetableCalendarReader, type ExaminationCalendarReader } from './calendar.adapters.ts';
import { requirePortalAuth } from '../../middleware/auth.ts';
import { resolveModuleActor } from '../../lib/moduleActor.ts';
import type { Request } from 'express';

function toDomain(record: StoredCalendarEventRecord): CalendarEvent {
  return {
    id: record.id,
    title: record.title,
    description: record.description,
    eventType: record.eventType as CalendarEvent['eventType'],
    status: record.status as CalendarEventStatus,
    visibility: record.visibility as CalendarEvent['visibility'],
    startsAt: new Date(record.startsAt),
    endsAt: new Date(record.endsAt),
    allDay: record.allDay,
    timezone: record.timezone,
    venue: record.venue,
    onlineMeetingUrl: record.onlineMeetingUrl,
    departmentId: record.departmentId,
    courseId: record.courseId,
    createdBy: record.createdBy,
    source: record.source as CalendarEvent['source'],
    sourceRecordId: record.sourceRecordId,
    reminderMinutes: record.reminderMinutes,
    requiresRegistration: record.requiresRegistration,
    createdAt: new Date(record.createdAt),
    updatedAt: new Date(record.updatedAt),
  };
}

function overlaps(record: StoredCalendarEventRecord, from: Date, to: Date): boolean {
  return new Date(record.endsAt) > from && new Date(record.startsAt) < to;
}

export class StoreCalendarRepository implements CalendarRepository {
  private events(): StoredCalendarEventRecord[] {
    const db = getDb();
    db.unifiedCalendarEvents ??= [];
    return db.unifiedCalendarEvents;
  }

  private persist(): void {
    saveDb(getDb());
  }

  async create(input: CalendarEventCreateInput & { createdBy: number }): Promise<CalendarEvent> {
    const now = new Date().toISOString();
    const record: StoredCalendarEventRecord = {
      id: `cal-${randomUUID()}`,
      title: input.title,
      description: input.description ?? null,
      eventType: input.eventType,
      status: input.visibility === 'PRIVATE' ? 'DRAFT' : 'PUBLISHED',
      visibility: input.visibility,
      startsAt: new Date(input.startsAt).toISOString(),
      endsAt: new Date(input.endsAt).toISOString(),
      allDay: Boolean(input.allDay),
      timezone: 'Africa/Nairobi',
      venue: input.venue ?? null,
      onlineMeetingUrl: input.onlineMeetingUrl ?? null,
      departmentId: input.departmentId ?? null,
      courseId: input.courseId ?? null,
      createdBy: input.createdBy,
      createdByKey: String(input.createdBy),
      source: 'CALENDAR',
      sourceRecordId: null,
      reminderMinutes: input.reminderMinutes ?? [],
      requiresRegistration: Boolean(input.requiresRegistration),
      createdAt: now,
      updatedAt: now,
    };
    this.events().unshift(record);
    this.persist();
    return toDomain(record);
  }

  async findById(id: string): Promise<CalendarEvent | null> {
    const record = this.events().find((r) => r.id === id);
    return record ? toDomain(record) : null;
  }

  async update(id: string, input: CalendarEventUpdateInput): Promise<CalendarEvent> {
    const record = this.events().find((r) => r.id === id);
    if (!record) throw new CalendarNotFoundError();
    if (input.title !== undefined) record.title = input.title;
    if (input.description !== undefined) record.description = input.description;
    if (input.eventType !== undefined) record.eventType = input.eventType;
    if (input.visibility !== undefined) record.visibility = input.visibility;
    if (input.status !== undefined) record.status = input.status;
    if (input.startsAt) record.startsAt = new Date(input.startsAt).toISOString();
    if (input.endsAt) record.endsAt = new Date(input.endsAt).toISOString();
    if (input.allDay !== undefined) record.allDay = input.allDay;
    if (input.venue !== undefined) record.venue = input.venue;
    if (input.onlineMeetingUrl !== undefined) record.onlineMeetingUrl = input.onlineMeetingUrl;
    if (input.departmentId !== undefined) record.departmentId = input.departmentId;
    if (input.courseId !== undefined) record.courseId = input.courseId;
    if (input.reminderMinutes !== undefined) record.reminderMinutes = input.reminderMinutes;
    if (input.requiresRegistration !== undefined) record.requiresRegistration = input.requiresRegistration;
    record.updatedAt = new Date().toISOString();
    this.persist();
    return toDomain(record);
  }

  async list(query: CalendarQuery): Promise<CalendarEvent[]> {
    let rows = this.events().filter((r) => overlaps(r, query.from, query.to));
    if (query.statuses?.length) rows = rows.filter((r) => query.statuses!.includes(r.status as CalendarEventStatus));
    if (query.eventTypes?.length) rows = rows.filter((r) => query.eventTypes!.includes(r.eventType as CalendarEvent['eventType']));
    if (query.departmentId) rows = rows.filter((r) => r.departmentId === query.departmentId);
    if (query.courseId) rows = rows.filter((r) => r.courseId === query.courseId);
    rows.sort((a, b) => a.startsAt.localeCompare(b.startsAt));
    return rows.map(toDomain);
  }

  async findOverlapping(startsAt: Date, endsAt: Date, departmentId?: string | null): Promise<CalendarEvent[]> {
    return this.events()
      .filter((r) => r.status !== 'CANCELLED' && overlaps(r, startsAt, endsAt))
      .filter((r) => departmentId === undefined || departmentId === null || r.departmentId === departmentId || r.departmentId === null)
      .map(toDomain);
  }

  async cancel(id: string): Promise<CalendarEvent> {
    const record = this.events().find((r) => r.id === id);
    if (!record) throw new CalendarNotFoundError();
    record.status = 'CANCELLED';
    record.updatedAt = new Date().toISOString();
    this.persist();
    return toDomain(record);
  }

  async deleteDraft(id: string): Promise<void> {
    const rows = this.events();
    const index = rows.findIndex((r) => r.id === id);
    if (index === -1) throw new CalendarNotFoundError();
    if (rows[index].status !== 'DRAFT') throw new Error('Only draft calendar events can be deleted.');
    rows.splice(index, 1);
    this.persist();
  }
}

function dateTime(date: string, time: string): Date {
  const parsed = new Date(`${date}T${time.length === 5 ? `${time}:00` : time}`);
  return Number.isNaN(parsed.getTime()) ? new Date(date) : parsed;
}

const timetableReader: TimetableCalendarReader = {
  async listPublishedSessions(input) {
    const db = getDb();
    const state = db.timetableState;
    if (!state?.sessions?.length) return [];
    const roomNames = new Map((state.rooms ?? []).map((r) => [String(r.id), String(r.name ?? '')]));
    const out: Array<{ id: string; title: string; startsAt: Date; endsAt: Date; venue: string | null; courseId: string | null }> = [];
    for (const s of state.sessions) {
      if (s.status === 'CANCELLED') continue;
      const startsAt = dateTime(String(s.sessionDate), String(s.startTime));
      const endsAt = dateTime(String(s.sessionDate), String(s.endTime));
      if (endsAt <= input.from || startsAt >= input.to) continue;
      out.push({
        id: String(s.id),
        title: String(s.title ?? 'Teaching session'),
        startsAt,
        endsAt,
        venue: s.roomId ? roomNames.get(String(s.roomId)) ?? null : null,
        courseId: String(s.classGroupId ?? '') || null,
      });
    }
    return out;
  },
};

const examinationReader: ExaminationCalendarReader = {
  async listEligibleExaminations(input) {
    const db = getDb();
    const runs = db.examTimetableState?.runs ?? [];
    const out: Array<{ id: string; title: string; startsAt: Date; endsAt: Date; venue: string | null; deliveryMode: 'ONLINE' | 'PHYSICAL' }> = [];
    for (const run of runs) {
      if (run.status !== 'PUBLISHED') continue;
      for (const session of run.sessions ?? []) {
        const startsAt = dateTime(session.examDate, session.startTime);
        const endsAt = dateTime(session.examDate, session.endTime);
        if (endsAt <= input.from || startsAt >= input.to) continue;
        out.push({
          id: session.id,
          title: `${session.unitCode} — ${session.unitTitle} examination`,
          startsAt,
          endsAt,
          venue: session.venueName ?? null,
          deliveryMode: 'PHYSICAL',
        });
      }
    }
    return out;
  },
};

function resolveCalendarActor(req: Request): CalendarActor {
  const actor = resolveModuleActor(req);
  return {
    userId: actor.userId,
    roles: actor.roles,
    departmentIds: actor.departmentIds,
    courseIds: actor.courseIds,
  };
}

export function createConfiguredCalendarRouter() {
  const repository = new StoreCalendarRepository();
  const service = new CalendarService(
    repository,
    {
      async record(input) {
        const db = getDb();
        db.registrationAuditLogs.unshift({
          id: `aud-${randomUUID()}`,
          registrationId: null,
          actorId: String(input.actorId),
          actorName: 'Calendar',
          actorRole: 'SYSTEM',
          action: input.action,
          category: 'SYSTEM',
          detail: `${input.resourceId}: ${JSON.stringify(input.metadata ?? {})}`,
          isConfidential: false,
          createdAt: new Date().toISOString(),
        });
        saveDb(db);
      },
    },
    [new TimetableCalendarAdapter(timetableReader), new ExaminationCalendarAdapter(examinationReader)]
  );
  return createCalendarRouter({
    service,
    requirePortalAuth,
    resolveActor: async (req: Request) => resolveCalendarActor(req),
  });
}
