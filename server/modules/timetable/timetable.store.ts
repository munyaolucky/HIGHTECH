import { randomUUID } from 'node:crypto';
import { getDb, saveDb, type TimetableStateRecord } from '../../data/store.ts';
import type { TimetableSession, SessionInput, RoomRecord } from './timetable.types.ts';
import type { TimetableRepository } from './timetable.repository.ts';
import type { RescheduleRepository } from './timetable.reschedule.ts';

export interface ClassGroupRecord {
  id: string;
  name: string;
  capacity: number;
  campusId: string;
  courseOfferingId: string;
  programmeId: string;
  active: boolean;
}

function slug(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || 'room';
}

export function ensureTimetableState(): TimetableStateRecord {
  const db = getDb();
  if (db.timetableState) return db.timetableState;
  const state: TimetableStateRecord = { rooms: [], classGroups: [], sessions: [], sessionLecturers: [], sessionChanges: [] };

  // Seed rooms from venues already used by teaching timetable slots.
  const seenRooms = new Map<string, RoomRecord>();
  for (const slot of db.teachingTimetableSlots ?? []) {
    const roomName = String((slot as { room?: unknown }).room ?? '').trim();
    if (!roomName || seenRooms.has(roomName)) continue;
    const campusId = String((slot as { campusId?: unknown }).campusId ?? db.campuses[0]?.id ?? 'main-campus');
    seenRooms.set(roomName, {
      id: `room-${slug(roomName)}`,
      code: roomName.toUpperCase().replace(/[^A-Z0-9]+/g, '-').slice(0, 20),
      name: roomName,
      type: 'CLASSROOM',
      capacity: Number((slot as { capacity?: unknown }).capacity ?? 60) || 60,
      campusId,
      building: null,
      active: true,
    });
  }
  state.rooms = [...seenRooms.values()] as unknown as Array<Record<string, unknown>>;

  const departmentCampus = new Map(db.departments.map((d) => [d.id, d.campusId]));
  state.classGroups = db.programmes.map((programme) => {
    const group: ClassGroupRecord = {
      id: `cg-${programme.id}`,
      name: `${programme.code} Cohort`,
      capacity: 80,
      campusId: departmentCampus.get(programme.departmentId) ?? db.campuses[0]?.id ?? 'main-campus',
      courseOfferingId: programme.id,
      programmeId: programme.id,
      active: programme.active,
    };
    return group as unknown as Record<string, unknown>;
  });

  db.timetableState = state;
  saveDb(db);
  return state;
}

function asSession(value: Record<string, unknown>): TimetableSession {
  return value as unknown as TimetableSession;
}

function asRoom(value: Record<string, unknown>): RoomRecord {
  return value as unknown as RoomRecord;
}

export function listTimetableRooms(): RoomRecord[] {
  return (ensureTimetableState().rooms as Array<Record<string, unknown>>).map(asRoom);
}

export function listClassGroups(): ClassGroupRecord[] {
  return (ensureTimetableState().classGroups as Array<Record<string, unknown>>) as unknown as ClassGroupRecord[];
}

export function cancelTimetableSession(id: string): TimetableSession | null {
  const state = ensureTimetableState();
  const session = (state.sessions as Array<Record<string, unknown>>).map(asSession).find((s) => s.id === id);
  if (!session) return null;
  (session as TimetableSession).status = 'CANCELLED';
  saveDb(getDb());
  return session;
}

export class StoreTimetableRepository implements TimetableRepository, RescheduleRepository {
  private state(): TimetableStateRecord {
    return ensureTimetableState();
  }

  private persist(): void {
    saveDb(getDb());
  }

  async findClassGroup(id: string) {
    const group = this.state().classGroups.find((g) => g.id === id) as unknown as ClassGroupRecord | undefined;
    if (!group) return null;
    return { id: group.id, capacity: group.capacity, campusId: group.campusId, courseOfferingId: group.courseOfferingId, active: group.active };
  }

  async findAcademicPeriod(id: string) {
    const db = getDb();
    const period = db.academicCalendarState?.periods.find((p) => p.id === id);
    if (!period) return null;
    return { id, startsOn: String(period.startDate), endsOn: String(period.endDate), status: String(period.status) };
  }

  async findRoom(id: string) {
    const room = this.state().rooms.find((r) => r.id === id) as unknown as RoomRecord | undefined;
    if (!room) return null;
    return { id: room.id, capacity: room.capacity, campusId: room.campusId, active: room.active };
  }

  async getClassGroupStudentCount(classGroupId: string): Promise<number> {
    const group = this.state().classGroups.find((g) => g.id === classGroupId) as unknown as ClassGroupRecord | undefined;
    if (!group) return 0;
    const db = getDb();
    const programme = db.programmes.find((p) => p.id === group.programmeId);
    return db.studentAccounts.filter((s) =>
      s.programme === group.programmeId ||
      (programme ? s.programme === programme.name || s.programme === programme.code : false)
    ).length;
  }

  async getSessionLecturers(sessionId: string): Promise<string[]> {
    return this.state().sessionLecturers
      .filter((row) => row.sessionId === sessionId)
      .map((row) => String(row.lecturerId));
  }

  async findResourceConflicts(input: { sessionDate: string; startTime: string; endTime: string; roomId: string | null; lecturerIds: string[]; classGroupId: string; excludeSessionId?: string }) {
    const sessions = (this.state().sessions as Array<Record<string, unknown>>).map(asSession)
      .filter((s) => s.status !== 'CANCELLED' && s.id !== input.excludeSessionId && s.sessionDate === input.sessionDate);
    const conflicts: Array<{ sessionId: string; resourceType: string; resourceId: string }> = [];
    const overlaps = (s: TimetableSession) => input.startTime < s.endTime && s.startTime < input.endTime;
    for (const session of sessions) {
      if (!overlaps(session)) continue;
      if (input.roomId && session.roomId === input.roomId) conflicts.push({ sessionId: session.id, resourceType: 'ROOM', resourceId: input.roomId });
      if (session.classGroupId === input.classGroupId) conflicts.push({ sessionId: session.id, resourceType: 'CLASS_GROUP', resourceId: input.classGroupId });
      const lecturers = await this.getSessionLecturers(session.id);
      for (const lecturerId of input.lecturerIds) {
        if (lecturers.includes(lecturerId)) conflicts.push({ sessionId: session.id, resourceType: 'LECTURER', resourceId: lecturerId });
      }
    }
    return conflicts;
  }

  async createSession(input: { session: SessionInput; createdBy: string; lecturerIds: string[] }): Promise<TimetableSession> {
    const state = this.state();
    const session: TimetableSession = {
      id: `tt-${randomUUID()}`,
      ...input.session,
      status: 'SCHEDULED',
      createdBy: input.createdBy,
    };
    (state.sessions as Array<Record<string, unknown>>).unshift(session as unknown as Record<string, unknown>);
    for (const lecturerId of input.lecturerIds) {
      (state.sessionLecturers as Array<Record<string, unknown>>).push({ sessionId: session.id, lecturerId, role: 'LEAD' });
    }
    this.persist();
    return session;
  }

  async getSession(id: string): Promise<TimetableSession | null> {
    const session = this.state().sessions.find((s) => s.id === id);
    return session ? asSession(session) : null;
  }

  async updateSession(input: { id: string; session: SessionInput; changedBy: string; lecturerIds: string[]; reason: string }): Promise<TimetableSession> {
    const state = this.state();
    const session = (state.sessions as Array<Record<string, unknown>>).map(asSession).find((s) => s.id === input.id);
    if (!session) throw new Error('Timetable session was not found.');
    Object.assign(session, input.session);
    state.sessionLecturers = state.sessionLecturers.filter((row) => row.sessionId !== input.id);
    for (const lecturerId of input.lecturerIds) state.sessionLecturers.push({ sessionId: input.id, lecturerId, role: 'LEAD' });
    state.sessionChanges.push({
      id: `ttc-${randomUUID()}`, sessionId: input.id,
      previousDate: '', previousStartTime: '', previousEndTime: '',
      newDate: input.session.sessionDate, newStartTime: input.session.startTime, newEndTime: input.session.endTime,
      reason: input.reason, changedBy: input.changedBy, changedAt: new Date().toISOString(),
    });
    this.persist();
    return session;
  }

  async listSessions(input: { from: string; to: string; classGroupId?: string; lecturerId?: string; campusId?: string }): Promise<TimetableSession[]> {
    const state = this.state();
    let rows = (state.sessions as Array<Record<string, unknown>>).map(asSession)
      .filter((s) => s.sessionDate >= input.from && s.sessionDate <= input.to);
    if (input.classGroupId) rows = rows.filter((s) => s.classGroupId === input.classGroupId);
    if (input.campusId) {
      const rooms = new Map(listTimetableRooms().map((r) => [r.id, r.campusId]));
      rows = rows.filter((s) => !s.roomId || rooms.get(s.roomId) === input.campusId);
    }
    if (input.lecturerId) {
      const own = new Set(state.sessionLecturers.filter((r) => r.lecturerId === input.lecturerId).map((r) => String(r.sessionId)));
      rows = rows.filter((s) => own.has(s.id));
    }
    rows.sort((a, b) => `${a.sessionDate}T${a.startTime}`.localeCompare(`${b.sessionDate}T${b.startTime}`));
    return rows;
  }

  // RescheduleRepository
  async getSessionForUpdate(id: string) {
    const session = await this.getSession(id);
    if (!session) return null;
    return { id: session.id, status: session.status, sessionDate: session.sessionDate, startTime: session.startTime, endTime: session.endTime };
  }

  async reschedule(input: { sessionId: string; newDate: string; newStartTime: string; newEndTime: string; reason: string; changedBy: string }): Promise<void> {
    const state = this.state();
    const session = (state.sessions as Array<Record<string, unknown>>).map(asSession).find((s) => s.id === input.sessionId);
    if (!session) throw new Error('Timetable session was not found.');
    const conflicts = await this.findResourceConflicts({
      sessionDate: input.newDate, startTime: input.newStartTime, endTime: input.newEndTime,
      roomId: session.roomId, lecturerIds: await this.getSessionLecturers(session.id),
      classGroupId: session.classGroupId, excludeSessionId: session.id,
    });
    if (conflicts.length) throw new Error('The new time conflicts with an existing timetable entry.');
    state.sessionChanges.push({
      id: `ttc-${randomUUID()}`, sessionId: session.id,
      previousDate: session.sessionDate, previousStartTime: session.startTime, previousEndTime: session.endTime,
      newDate: input.newDate, newStartTime: input.newStartTime, newEndTime: input.newEndTime,
      reason: input.reason, changedBy: input.changedBy, changedAt: new Date().toISOString(),
    });
    session.sessionDate = input.newDate;
    session.startTime = input.newStartTime;
    session.endTime = input.newEndTime;
    this.persist();
  }

  async replaceLecturer(input: { sessionId: string; outgoingLecturerId: string; incomingLecturerId: string; reason: string; changedBy: string }): Promise<void> {
    const state = this.state();
    const rows = state.sessionLecturers.filter((r) => r.sessionId === input.sessionId);
    const target = rows.find((r) => r.lecturerId === input.outgoingLecturerId);
    if (!target) throw new Error('The outgoing lecturer is not assigned to this session.');
    target.lecturerId = input.incomingLecturerId;
    target.role = 'SUBSTITUTE';
    this.persist();
  }
}
