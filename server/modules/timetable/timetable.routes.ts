import { Router, type Request, type Response, type NextFunction } from 'express';
import { randomUUID } from 'node:crypto';
import { getDb, saveDb } from '../../data/store.ts';
import { requirePortalAuth } from '../../middleware/auth.ts';
import { resolveModuleActor, type ModuleActor } from '../../lib/moduleActor.ts';
import { TimetableService } from './timetable.service.ts';
import { TimetableChangeService } from './timetable.reschedule.ts';
import { TimetableValidationError } from './timetable.validation.ts';
import { detectSessionConflicts } from '../scheduling/conflict.service.ts';
import {
  StoreTimetableRepository, ensureTimetableState, listTimetableRooms, listClassGroups, cancelTimetableSession,
} from './timetable.store.ts';
import type { TimetableSession, SessionInput } from './timetable.types.ts';

const repository = new StoreTimetableRepository();
const service = new TimetableService(repository);
const changeService = new TimetableChangeService(repository);

function has(actor: ModuleActor, permission: string): boolean {
  return actor.permissions.includes(permission);
}

function requirePermission(actor: ModuleActor, permission: string): void {
  if (!has(actor, permission)) {
    const err = new Error(`Missing permission: ${permission}`) as Error & { status?: number };
    err.status = 403;
    throw err;
  }
}

function adaptSession(session: TimetableSession, lecturerNames: Map<string, string>) {
  const rooms = new Map(listTimetableRooms().map((r) => [r.id, r.name]));
  const groups = new Map(listClassGroups().map((g) => [g.id, g.name]));
  return {
    ...session,
    roomName: session.roomId ? rooms.get(session.roomId) ?? null : null,
    groupName: groups.get(session.classGroupId) ?? session.classGroupId,
    lecturerNames: (repository as unknown as { _names?: Map<string, string> })._names
      ? []
      : lecturerNames,
  };
}

async function adapt(actor: ModuleActor, sessions: TimetableSession[]) {
  const db = getDb();
  const staffNames = new Map(db.staffAccounts.map((s) => [s.id, s.fullName]));
  const out = [];
  for (const session of sessions) {
    const lecturerIds = await repository.getSessionLecturers(session.id);
    const adapted = adaptSession(session, lecturerIds.map((id) => staffNames.get(id) ?? id) as unknown as Map<string, string>);
    out.push({ ...adapted, lecturerIds, lecturerNames: lecturerIds.map((id) => staffNames.get(id) ?? id) });
  }
  void actor;
  return out;
}

type Handler = (req: Request, res: Response) => Promise<unknown>;
function wrap(fn: Handler) {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res)).catch(next);
  };
}

const router = Router();
router.use(requirePortalAuth);

router.get('/sessions', wrap(async (req, res) => {
  const actor = resolveModuleActor(req);
  requirePermission(actor, 'timetable.view');
  const today = new Date().toISOString().slice(0, 10);
  const from = String(req.query.from ?? today);
  const to = String(req.query.to ?? today);
  let lecturerId = String(req.query.lecturerId ?? '') || undefined;
  let classGroupId = String(req.query.classGroupId ?? '') || undefined;
  if (actor.role === 'LECTURER' && !has(actor, 'timetable.view')) lecturerId = actor.id;
  if (actor.role === 'STUDENT') {
    const db = getDb();
    const student = db.studentAccounts.find((s) => s.id === actor.id || s.admissionNumber === (actor.regNo ?? ''));
    const mine = student ? listClassGroups().filter((g) => {
      const programme = db.programmes.find((p) => p.id === g.programmeId);
      return student.programme === g.programmeId || programme?.name === student.programme || programme?.code === student.programme;
    }).map((g) => g.id) : [];
    if (!classGroupId || !mine.includes(classGroupId)) classGroupId = mine[0];
    if (!classGroupId) {
      res.json({ success: true, data: { sessions: [] } });
      return;
    }
  }
  const sessions = await service.getSchedule({
    from, to,
    classGroupId,
    lecturerId: actor.role === 'LECTURER' && !has(actor, 'timetable.view') ? actor.id : lecturerId,
    campusId: String(req.query.campusId ?? '') || undefined,
  });
  res.json({ success: true, data: { sessions: await adapt(actor, sessions) } });
}));

router.get('/sessions/:sessionId', wrap(async (req, res) => {
  const actor = resolveModuleActor(req);
  requirePermission(actor, 'timetable.view');
  const session = await service.getSession(req.params.sessionId);
  const [adapted] = await adapt(actor, [session]);
  res.json({ success: true, data: adapted });
}));

router.post('/sessions', wrap(async (req, res) => {
  const actor = resolveModuleActor(req);
  requirePermission(actor, 'timetable.session.create');
  const body = (req.body ?? {}) as Record<string, unknown>;
  const sessionInput: SessionInput = {
    classGroupId: String(body.classGroupId ?? ''),
    academicPeriodId: String(body.academicPeriodId ?? ''),
    title: String(body.title ?? ''),
    sessionDate: String(body.sessionDate ?? ''),
    startTime: String(body.startTime ?? ''),
    endTime: String(body.endTime ?? ''),
    timezone: String(body.timezone ?? 'Africa/Nairobi'),
    mode: (String(body.mode ?? 'PHYSICAL') as SessionInput['mode']),
    roomId: body.roomId ? String(body.roomId) : null,
    onlineMeetingUrl: body.onlineMeetingUrl ? String(body.onlineMeetingUrl) : null,
  };
  const lecturerIds = Array.isArray(body.lecturerIds) ? body.lecturerIds.map(String) : [];
  const created = await service.create({ session: sessionInput, lecturerIds, actorId: actor.id });
  const [adapted] = await adapt(actor, [created]);
  audit(actor, 'TIMETABLE_SESSION_CREATED', created.id);
  res.status(201).json({ success: true, data: adapted });
}));

router.post('/sessions/:sessionId/cancel', wrap(async (req, res) => {
  const actor = resolveModuleActor(req);
  requirePermission(actor, 'timetable.session.cancel');
  const cancelled = cancelTimetableSession(req.params.sessionId);
  if (!cancelled) {
    res.status(404).json({ success: false, error: 'Timetable session was not found.' });
    return;
  }
  audit(actor, 'TIMETABLE_SESSION_CANCELLED', cancelled.id);
  res.json({ success: true, data: cancelled });
}));

router.post('/sessions/:sessionId/reschedule', wrap(async (req, res) => {
  const actor = resolveModuleActor(req);
  await changeService.reschedule({
    sessionId: req.params.sessionId,
    newDate: String(req.body?.newDate ?? ''),
    newStartTime: String(req.body?.newStartTime ?? ''),
    newEndTime: String(req.body?.newEndTime ?? ''),
    reason: String(req.body?.reason ?? ''),
    actorId: actor.id,
    canReschedule: has(actor, 'timetable.session.reschedule'),
  });
  audit(actor, 'TIMETABLE_SESSION_RESCHEDULED', req.params.sessionId);
  res.json({ success: true, data: await repository.getSession(req.params.sessionId) });
}));

router.post('/sessions/:sessionId/substitute', wrap(async (req, res) => {
  const actor = resolveModuleActor(req);
  await changeService.substituteLecturer({
    sessionId: req.params.sessionId,
    outgoingLecturerId: String(req.body?.outgoingLecturerId ?? ''),
    incomingLecturerId: String(req.body?.incomingLecturerId ?? ''),
    reason: String(req.body?.reason ?? ''),
    actorId: actor.id,
    canSubstitute: has(actor, 'timetable.lecturer.substitute'),
  });
  audit(actor, 'TIMETABLE_LECTURER_SUBSTITUTED', req.params.sessionId);
  res.json({ success: true, data: await repository.getSession(req.params.sessionId) });
}));

router.get('/rooms', wrap(async (req, res) => {
  const actor = resolveModuleActor(req);
  requirePermission(actor, 'timetable.room.view');
  void ensureTimetableState();
  res.json({ success: true, data: { rooms: listTimetableRooms() } });
}));

router.post('/rooms', wrap(async (req, res) => {
  const actor = resolveModuleActor(req);
  requirePermission(actor, 'timetable.room.manage');
  const state = ensureTimetableState();
  const body = (req.body ?? {}) as Record<string, unknown>;
  const name = String(body.name ?? '').trim();
  const campusId = String(body.campusId ?? '').trim();
  if (!name || !campusId) {
    res.status(400).json({ success: false, error: 'Room name and campusId are required.' });
    return;
  }
  const room = {
    id: `room-${randomUUID()}`,
    code: String(body.code ?? name.toUpperCase().replace(/[^A-Z0-9]+/g, '-').slice(0, 20)),
    name,
    type: String(body.type ?? 'CLASSROOM'),
    capacity: Number(body.capacity ?? 60) || 60,
    campusId,
    building: body.building ? String(body.building) : null,
    active: true,
  };
  (state.rooms as Array<Record<string, unknown>>).push(room as unknown as Record<string, unknown>);
  saveDb(getDb());
  audit(actor, 'TIMETABLE_ROOM_CREATED', room.id);
  res.status(201).json({ success: true, data: room });
}));

router.get('/class-groups', wrap(async (req, res) => {
  const actor = resolveModuleActor(req);
  requirePermission(actor, 'timetable.view');
  res.json({ success: true, data: { classGroups: listClassGroups() } });
}));

router.get('/conflicts', wrap(async (req, res) => {
  const actor = resolveModuleActor(req);
  requirePermission(actor, 'timetable.conflict.view');
  const today = new Date().toISOString().slice(0, 10);
  const from = String(req.query.from ?? today);
  const to = String(req.query.to ?? today);
  const sessions = await service.getSchedule({ from, to });
  const mapped = [];
  for (const s of sessions) {
    mapped.push({
      id: s.id,
      date: s.sessionDate,
      startTime: s.startTime,
      endTime: s.endTime,
      lecturerIds: await repository.getSessionLecturers(s.id),
      studentGroupIds: [s.classGroupId],
      resourceId: s.roomId,
    });
  }
  res.json({ success: true, data: { conflicts: detectSessionConflicts(mapped) } });
}));

function audit(actor: ModuleActor, action: string, recordId: string): void {
  const db = getDb();
  db.registrationAuditLogs.unshift({
    id: `aud-${randomUUID()}`,
    registrationId: null,
    actorId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action,
    category: 'SYSTEM',
    detail: recordId,
    isConfidential: false,
    createdAt: new Date().toISOString(),
  });
  saveDb(db);
}

router.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (error instanceof TimetableValidationError) {
    const status = error.code === 'SESSION_NOT_FOUND' ? 404 : error.code === 'TIMETABLE_CONFLICT' ? 409 : 400;
    return res.status(status).json({ success: false, error: error.message, code: error.code });
  }
  const err = error as Error & { status?: number };
  const message = error instanceof Error ? error.message : 'Timetable request failed.';
  return res.status(err.status ?? (message.startsWith('Missing permission') ? 403 : 400)).json({ success: false, error: message });
});

export default router;
