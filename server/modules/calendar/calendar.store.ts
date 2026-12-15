import { randomUUID } from 'node:crypto';
import { getDb, saveDb, type StoredCalendarEventRecord } from '../../data/store.ts';
import type { CalendarEvent, CalendarVisibility } from './calendar.types.ts';
import type { CalendarRepository, CalendarListFilter, LinkedCalendarSource, LinkedSourceReader } from './calendar.repository.ts';
import type { CalendarActor } from './calendar.permissions.ts';
import { createCalendarRouter } from './calendar.routes.ts';
import { CalendarService } from './calendar.service.ts';
import { requirePortalAuth } from '../../middleware/auth.ts';
import { resolveModuleActor } from '../../lib/moduleActor.ts';
import type { Request } from 'express';

function toDomain(record: StoredCalendarEventRecord): CalendarEvent {
  return {
    id: record.id,
    title: record.title,
    description: record.description,
    eventType: record.eventType as CalendarEvent['eventType'],
    status: record.status as CalendarEvent['status'],
    visibility: record.visibility as CalendarVisibility,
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

function overlaps(record: StoredCalendarEventRecord, from: Date | null, to: Date | null): boolean {
  const start = new Date(record.startsAt).getTime();
  const end = new Date(record.endsAt).getTime();
  if (from && end <= from.getTime()) return false;
  if (to && start >= to.getTime()) return false;
  return true;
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

  async list(filter: CalendarListFilter): Promise<CalendarEvent[]> {
    let rows = this.events().filter((r) => overlaps(r, filter.from, filter.to));
    if (filter.statuses?.length) rows = rows.filter((r) => filter.statuses!.includes(r.status as CalendarEvent['status']));
    if (filter.types?.length) rows = rows.filter((r) => filter.types!.includes(r.eventType as CalendarEvent['eventType']));
    if (filter.visibility) rows = rows.filter((r) => r.visibility === filter.visibility);
    if (filter.departmentId) rows = rows.filter((r) => r.departmentId === filter.departmentId);
    if (filter.courseId) rows = rows.filter((r) => r.courseId === filter.courseId);
    if (filter.search) {
      const needle = filter.search.toLowerCase();
      rows = rows.filter((r) => r.title.toLowerCase().includes(needle) || (r.description ?? '').toLowerCase().includes(needle));
    }
    rows.sort((a, b) => a.startsAt.localeCompare(b.startsAt));
    return rows.slice(0, filter.limit).map(toDomain);
  }

  async findById(id: string): Promise<CalendarEvent | null> {
    const record = this.events().find((r) => r.id === id);
    return record ? toDomain(record) : null;
  }

  async create(input: Omit<CalendarEvent, 'id' | 'createdAt' | 'updatedAt'>): Promise<CalendarEvent> {
    const now = new Date().toISOString();
    const record: StoredCalendarEventRecord = {
      id: `cal-${randomUUID()}`,
      title: input.title,
      description: input.description,
      eventType: input.eventType,
      status: input.status,
      visibility: input.visibility,
      startsAt: input.startsAt.toISOString(),
      endsAt: input.endsAt.toISOString(),
      allDay: input.allDay,
      timezone: input.timezone,
      venue: input.venue,
      onlineMeetingUrl: input.onlineMeetingUrl,
      departmentId: input.departmentId,
      courseId: input.courseId,
      createdBy: input.createdBy,
      createdByKey: String(input.createdBy),
      source: input.source,
      sourceRecordId: input.sourceRecordId,
      reminderMinutes: input.reminderMinutes,
      requiresRegistration: input.requiresRegistration,
      createdAt: now,
      updatedAt: now,
    };
    this.events().unshift(record);
    this.persist();
    return toDomain(record);
  }

  async update(id: string, input: Partial<CalendarEvent>): Promise<CalendarEvent | null> {
    const record = this.events().find((r) => r.id === id);
    if (!record) return null;
    if (input.title !== undefined) record.title = input.title;
    if (input.description !== undefined) record.description = input.description;
    if (input.eventType !== undefined) record.eventType = input.eventType;
    if (input.status !== undefined) record.status = input.status;
    if (input.visibility !== undefined) record.visibility = input.visibility;
    if (input.startsAt) record.startsAt = input.startsAt.toISOString();
    if (input.endsAt) record.endsAt = input.endsAt.toISOString();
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

  async delete(id: string): Promise<boolean> {
    const rows = this.events();
    const index = rows.findIndex((r) => r.id === id);
    if (index === -1) return false;
    rows.splice(index, 1);
    this.persist();
    return true;
  }
}

function dateTime(date: string, time: string): Date {
  const parsed = new Date(`${date}T${time.length === 5 ? `${time}:00` : time}`);
  return Number.isNaN(parsed.getTime()) ? new Date(date) : parsed;
}

export const timetableCalendarReader: LinkedSourceReader = {
  async read(from: Date, to: Date): Promise<LinkedCalendarSource[]> {
    const db = getDb();
    const state = db.timetableState;
    if (!state?.sessions?.length) return [];
    const roomNames = new Map((state.rooms ?? []).map((r) => [String(r.id), String(r.name ?? '')]));
    const groupNames = new Map((state.classGroups ?? []).map((g) => [String(g.id), String(g.name ?? '')]));
    const out: LinkedCalendarSource[] = [];
    for (const s of state.sessions) {
      if (s.status === 'CANCELLED') continue;
      const startsAt = dateTime(String(s.sessionDate), String(s.startTime));
      const endsAt = dateTime(String(s.sessionDate), String(s.endTime));
      if (endsAt <= from || startsAt >= to) continue;
      out.push({
        source: 'TIMETABLE',
        sourceRecordId: String(s.id),
        title: String(s.title ?? 'Teaching session'),
        description: null,
        startsAt,
        endsAt,
        venue: s.roomId ? roomNames.get(String(s.roomId)) ?? null : null,
        departmentId: null,
        courseId: String(s.courseOfferingId ?? '') || null,
        metadata: { classGroup: groupNames.get(String(s.classGroupId)) ?? null },
      });
    }
    return out;
  },
};

export const examinationCalendarReader: LinkedSourceReader = {
  async read(from: Date, to: Date): Promise<LinkedCalendarSource[]> {
    const db = getDb();
    const runs = db.examTimetableState?.runs ?? [];
    const out: LinkedCalendarSource[] = [];
    for (const run of runs) {
      if (run.status !== 'PUBLISHED') continue;
      for (const session of run.sessions ?? []) {
        const startsAt = dateTime(session.examDate, session.startTime);
        const endsAt = dateTime(session.examDate, session.endTime);
        if (endsAt <= from || startsAt >= to) continue;
        out.push({
          source: 'EXAMINATION',
          sourceRecordId: session.id,
          title: `${session.unitCode} — ${session.unitTitle} examination`,
          description: session.examBody,
          startsAt,
          endsAt,
          venue: session.venueName ?? null,
          departmentId: null,
          courseId: session.unitCode,
          metadata: { examBody: session.examBody, runId: run.id },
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
        db.auditLogs.unshift({
          id: `aud-${randomUUID()}`,
          actorId: String(input.actorId),
          actorName: 'Calendar',
          actorRole: 'SYSTEM',
          action: input.action,
          category: 'SYSTEM',
          detail: `${input.entityType} ${input.entityId}: ${JSON.stringify(input.metadata)}`,
          isConfidential: false,
          createdAt: new Date().toISOString(),
        });
        saveDb(db);
      },
    },
    resolveCalendarActor,
    [timetableCalendarReader, examinationCalendarReader]
  );
  return createCalendarRouter({
    service,
    authenticate: requirePortalAuth,
    resolveActor: resolveCalendarActor,
  });
}
