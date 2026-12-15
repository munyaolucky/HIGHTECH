import { Router, type Request, type Response, type NextFunction } from 'express';
import { randomUUID } from 'node:crypto';
import { getDb, saveDb } from '../../data/store.ts';
import { requirePortalAuth } from '../../middleware/auth.ts';
import { resolveModuleActor, type ModuleActor } from '../../lib/moduleActor.ts';
import { AttendanceService } from './attendance.service.ts';
import { QrAttendanceService } from './attendance.qr.service.ts';
import { OnlineAttendanceService } from './attendance.online.ts';
import { AttendanceLeaveService } from './attendance.leave.service.ts';
import { calculateAttendance } from './attendance.analytics.ts';
import { createAttendanceQrToken } from './attendance.qr.ts';
import { StoreAttendanceRepository, ensureAttendanceState, registerQrToken, resolveStudentAccount, enrolledStudentsForClassGroup } from './attendance.store.ts';
import type { AttendanceRecord, AttendanceStatus } from './attendance.types.ts';

const repository = new StoreAttendanceRepository();
const attendanceService = new AttendanceService(repository);
const leaveService = new AttendanceLeaveService(repository);
const onlineService = new OnlineAttendanceService(repository);

const STAFF_MANAGE_ROLES = new Set(['ADMIN', 'SUPER_ADMIN', 'REGISTRAR', 'PRINCIPAL', 'DEPUTY_PRINCIPAL', 'ACADEMIC_DEAN', 'HOD', 'LECTURER']);
const STAFF_REVIEW_ROLES = new Set(['ADMIN', 'SUPER_ADMIN', 'REGISTRAR', 'PRINCIPAL', 'DEPUTY_PRINCIPAL', 'ACADEMIC_DEAN', 'HOD', 'STUDENT_AFFAIRS']);

function canManage(actor: ModuleActor): boolean {
  return actor.permissions.includes('attendance.register.open') || STAFF_MANAGE_ROLES.has(actor.role);
}

function qrSecret(): string {
  return process.env.ATTENDANCE_QR_SECRET?.trim() || process.env.SESSION_SECRET?.trim() || process.env.DOCUMENT_DOWNLOAD_SECRET?.trim() || '';
}

function myStudent(req: Request) {
  const actor = resolveModuleActor(req);
  const student = resolveStudentAccount(actor.id, actor.regNo, actor.email);
  return { actor, student };
}

interface MySessionRow {
  sessionId: string;
  sessionDate: string;
  title: string;
  startTime: string | null;
  endTime: string | null;
  status: AttendanceStatus;
  lecturerName: string | null;
  recordedAt: string | null;
}

function collectMySessions(studentId: string, regNo: string): MySessionRow[] {
  const db = getDb();
  const rows: MySessionRow[] = [];
  const sessionsById = new Map((db.timetableState?.sessions ?? []).map((s) => [String(s.id), s]));
  for (const record of ensureAttendanceState().records as unknown as AttendanceRecord[]) {
    if (record.studentId !== studentId) continue;
    const session = sessionsById.get(record.sessionId);
    rows.push({
      sessionId: record.sessionId,
      sessionDate: session ? String(session.sessionDate) : record.createdAt.slice(0, 10),
      title: session ? String(session.title ?? 'Class session') : 'Class session',
      startTime: session ? String(session.startTime) : null,
      endTime: session ? String(session.endTime) : null,
      status: record.status,
      lecturerName: null,
      recordedAt: record.checkInAt ?? record.updatedAt,
    });
  }
  for (const session of db.attendanceSessions ?? []) {
    const record = (session.records ?? []).find((r) => r.studentRegNo === regNo);
    if (!record) continue;
    rows.push({
      sessionId: session.id,
      sessionDate: session.sessionDate,
      title: session.unitCode,
      startTime: session.startTime ?? null,
      endTime: session.endTime ?? null,
      status: record.status as AttendanceStatus,
      lecturerName: session.lecturerName ?? null,
      recordedAt: record.markedAt ?? null,
    });
  }
  rows.sort((a, b) => b.sessionDate.localeCompare(a.sessionDate));
  return rows;
}

type Handler = (req: Request, res: Response) => Promise<unknown>;
function wrap(fn: Handler) {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res)).catch(next);
  };
}

const router = Router();
router.use(requirePortalAuth);

router.get('/me/summary', wrap(async (req, res) => {
  const { student } = myStudent(req);
  if (!student) {
    res.status(404).json({ success: false, error: 'Student record not found for this account.' });
    return;
  }
  const sessions = collectMySessions(student.id, student.admissionNumber);
  const counts = { present: 0, late: 0, absent: 0, excused: 0, leftEarly: 0, pending: 0 };
  for (const s of sessions) {
    if (s.status === 'PRESENT') counts.present += 1;
    else if (s.status === 'LATE') counts.late += 1;
    else if (s.status === 'ABSENT') counts.absent += 1;
    else if (s.status === 'EXCUSED') counts.excused += 1;
    else if (s.status === 'LEFT_EARLY') counts.leftEarly += 1;
    else counts.pending += 1;
  }
  const result = calculateAttendance(counts, {
    lateCountsAsPresent: true,
    leftEarlyCountsAsPresent: false,
    excludeExcusedFromDenominator: false,
    warningThreshold: 80,
    criticalThreshold: 60,
  });
  res.json({
    success: true,
    data: {
      totalSessions: result.eligibleSessions,
      present: counts.present,
      late: counts.late,
      absent: counts.absent,
      excused: counts.excused,
      leftEarly: counts.leftEarly,
      pending: counts.pending,
      attendancePercentage: result.attendancePercentage ?? 0,
      percentage: result.eligibleSessions ? result.attendancePercentage : null,
      warningThreshold: 80,
      criticalThreshold: 60,
      alert: result.alert,
      warning: result.alert,
    },
  });
}));

router.get('/me/sessions', wrap(async (req, res) => {
  const { student } = myStudent(req);
  if (!student) {
    res.status(404).json({ success: false, error: 'Student record not found for this account.' });
    return;
  }
  res.json({ success: true, data: { sessions: collectMySessions(student.id, student.admissionNumber) } });
}));

router.post('/registers/open', wrap(async (req, res) => {
  const actor = resolveModuleActor(req);
  const sessionId = String(req.body?.sessionId ?? '');
  const register = await attendanceService.openRegister({ sessionId, actorId: actor.id, canManage: canManage(actor) });
  audit(actor, 'ATTENDANCE_REGISTER_OPENED', register.id);
  res.status(201).json({ success: true, data: register });
}));

router.post('/registers/:registerId/mark', wrap(async (req, res) => {
  const actor = resolveModuleActor(req);
  await attendanceService.markAttendance({
    registerId: req.params.registerId,
    studentId: String(req.body?.studentId ?? ''),
    status: String(req.body?.status ?? 'PRESENT') as AttendanceStatus,
    method: 'MANUAL',
    actorId: actor.id,
    remarks: req.body?.remarks ? String(req.body.remarks) : undefined,
    canRecord: canManage(actor),
  });
  audit(actor, 'ATTENDANCE_MARKED_MANUAL', req.params.registerId);
  res.json({ success: true, data: { recorded: true } });
}));

router.post('/registers/:registerId/close', wrap(async (req, res) => {
  const actor = resolveModuleActor(req);
  await attendanceService.closeRegister({
    registerId: req.params.registerId,
    actorId: actor.id,
    canClose: canManage(actor),
  });
  audit(actor, 'ATTENDANCE_REGISTER_CLOSED', req.params.registerId);
  res.json({ success: true, data: { closed: true } });
}));

router.get('/registers/:registerId/records', wrap(async (req, res) => {
  const actor = resolveModuleActor(req);
  if (!canManage(actor)) {
    res.status(403).json({ success: false, error: 'You do not have permission to view registers.' });
    return;
  }
  const state = ensureAttendanceState();
  const register = state.registers.find((r) => r.id === req.params.registerId);
  if (!register) {
    res.status(404).json({ success: false, error: 'Register not found.' });
    return;
  }
  const records = (state.records as unknown as Array<AttendanceRecord & { registerId?: string }>).filter((r) => r.registerId === req.params.registerId);
  const students = enrolledStudentsForClassGroup(
    String(getDb().timetableState?.sessions.find((s) => s.id === register.sessionId)?.classGroupId ?? '')
  );
  res.json({ success: true, data: { register, records, students } });
}));

router.post('/qr/token', wrap(async (req, res) => {
  const actor = resolveModuleActor(req);
  if (!canManage(actor)) {
    res.status(403).json({ success: false, error: 'You do not have permission to issue attendance QR codes.' });
    return;
  }
  const secret = qrSecret();
  if (secret.length < 32) {
    res.status(503).json({ success: false, error: 'Attendance QR signing secret is not configured (set SESSION_SECRET or ATTENDANCE_QR_SECRET, at least 32 characters).' });
    return;
  }
  const registerId = String(req.body?.registerId ?? '');
  const register = ensureAttendanceState().registers.find((r) => r.id === registerId && r.status === 'OPEN');
  if (!register) {
    res.status(404).json({ success: false, error: 'Open register not found.' });
    return;
  }
  const token = createAttendanceQrToken({ registerId, sessionId: String(register.sessionId), secret });
  const payload = JSON.parse(Buffer.from(token.split('.')[0], 'base64url').toString('utf8')) as { tokenId: string; expiresAt: number };
  registerQrToken({ tokenId: payload.tokenId, registerId, sessionId: String(register.sessionId), expiresAt: payload.expiresAt });
  res.status(201).json({ success: true, data: { token, expiresInSeconds: 60 } });
}));

router.post('/qr/check-in', wrap(async (req, res) => {
  const { student } = myStudent(req);
  if (!student) {
    res.status(404).json({ success: false, error: 'Student record not found for this account.' });
    return;
  }
  const secret = qrSecret();
  if (secret.length < 32) {
    res.status(503).json({ success: false, error: 'Attendance QR signing secret is not configured.' });
    return;
  }
  const service = new QrAttendanceService(repository, secret);
  const result = await service.checkIn({ studentId: student.id, token: String(req.body?.token ?? '') });
  res.json({ success: true, data: result });
}));

router.post('/online/activity', wrap(async (req, res) => {
  const { student } = myStudent(req);
  if (!student) {
    res.status(404).json({ success: false, error: 'Student record not found for this account.' });
    return;
  }
  const participation = await onlineService.recordActivity({
    sessionId: String(req.body?.sessionId ?? ''),
    studentId: student.id,
    eventId: String(req.body?.eventId ?? randomUUID()),
    eventType: (String(req.body?.eventType ?? 'HEARTBEAT') as 'JOIN' | 'HEARTBEAT' | 'LEAVE'),
    occurredAt: req.body?.occurredAt ? new Date(String(req.body.occurredAt)) : new Date(),
  });
  res.json({
    success: true,
    data: {
      totalMinutes: participation.totalMinutes,
      joinedAt: participation.joinedAt?.toISOString() ?? null,
      leftAt: participation.leftAt?.toISOString() ?? null,
    },
  });
}));

router.post('/leave', wrap(async (req, res) => {
  const { student } = myStudent(req);
  if (!student) {
    res.status(404).json({ success: false, error: 'Student record not found for this account.' });
    return;
  }
  const created = await leaveService.submit({
    studentId: student.id,
    startDate: String(req.body?.startDate ?? ''),
    endDate: String(req.body?.endDate ?? ''),
    reason: String(req.body?.reason ?? ''),
    evidenceDocumentId: req.body?.evidenceDocumentId ? String(req.body.evidenceDocumentId) : undefined,
  });
  res.status(201).json({ success: true, data: created });
}));

router.post('/leave/:requestId/review', wrap(async (req, res) => {
  const actor = resolveModuleActor(req);
  await leaveService.review({
    requestId: req.params.requestId,
    decision: String(req.body?.decision ?? '') as 'APPROVED' | 'REJECTED',
    reviewerId: actor.id,
    reason: String(req.body?.reason ?? ''),
    canReview: STAFF_REVIEW_ROLES.has(actor.role),
  });
  audit(actor, 'ATTENDANCE_LEAVE_REVIEWED', req.params.requestId);
  res.json({ success: true, data: { reviewed: true } });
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
  const message = error instanceof Error ? error.message : 'Attendance request failed.';
  return res.status(message.includes('cannot') || message.includes('not enrolled') ? 403 : 400).json({ success: false, error: message });
});

export default router;
