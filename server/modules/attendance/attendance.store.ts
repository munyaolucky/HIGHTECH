import { randomUUID } from 'node:crypto';
import { getDb, saveDb, type AttendanceModuleStateRecord, type StudentAccountRecord } from '../../data/store.ts';
import type {
  AttendanceRecord, AttendanceRepository, QrAttendanceRepository, OnlineAttendanceRepository,
  LeaveRepository, RegisterStudent, AttendanceStatus,
} from './attendance.types.ts';
import { listClassGroups } from '../timetable/timetable.store.ts';

export function ensureAttendanceState(): AttendanceModuleStateRecord {
  const db = getDb();
  db.attendanceModuleState ??= { registers: [], records: [], leaveRequests: [], onlineActivity: [], qrTokens: [] };
  return db.attendanceModuleState;
}

function persist(): void {
  saveDb(getDb());
}

export function resolveStudentAccount(actorId: string, regNo?: string | null, email?: string | null): StudentAccountRecord | null {
  const db = getDb();
  return db.studentAccounts.find((s) =>
    s.id === actorId ||
    (regNo ? s.admissionNumber === regNo : false) ||
    (email ? s.email.toLowerCase() === email.toLowerCase() : false)
  ) ?? null;
}

export function enrolledStudentsForClassGroup(classGroupId: string): RegisterStudent[] {
  const group = listClassGroups().find((g) => g.id === classGroupId);
  if (!group) return [];
  const db = getDb();
  const programme = db.programmes.find((p) => p.id === group.programmeId);
  return db.studentAccounts
    .filter((s) => s.programme === group.programmeId || (programme ? s.programme === programme.name || s.programme === programme.code : false))
    .map((s) => ({ studentId: s.id, studentNumber: s.admissionNumber, fullName: s.fullName }));
}

function findTimetableSession(sessionId: string) {
  const db = getDb();
  return db.timetableState?.sessions.find((s) => s.id === sessionId) ?? null;
}

function upsertRecord(input: { registerId?: string; sessionId: string; studentId: string; status: AttendanceStatus; method: AttendanceRecord['method']; recordedBy: string | null; checkInAt: Date | null; remarks: string | null }): void {
  const state = ensureAttendanceState();
  const now = new Date().toISOString();
  const existing = (state.records as Array<Record<string, unknown>>).find(
    (r) => r.sessionId === input.sessionId && r.studentId === input.studentId
  ) as AttendanceRecord | undefined;
  if (existing) {
    existing.status = input.status;
    existing.method = input.method;
    existing.recordedBy = input.recordedBy;
    existing.checkInAt = input.checkInAt ? input.checkInAt.toISOString() : existing.checkInAt;
    existing.remarks = input.remarks;
    existing.updatedAt = now;
    return;
  }
  const record: AttendanceRecord & { registerId?: string } = {
    id: `att-${randomUUID()}`,
    registerId: input.registerId,
    sessionId: input.sessionId,
    studentId: input.studentId,
    status: input.status,
    method: input.method,
    checkInAt: input.checkInAt ? input.checkInAt.toISOString() : null,
    checkOutAt: null,
    recordedBy: input.recordedBy,
    remarks: input.remarks,
    createdAt: now,
    updatedAt: now,
  };
  (state.records as Array<Record<string, unknown>>).unshift(record as unknown as Record<string, unknown>);
}

export class StoreAttendanceRepository implements AttendanceRepository, QrAttendanceRepository, OnlineAttendanceRepository, LeaveRepository {
  // AttendanceRepository
  async findSession(sessionId: string) {
    const session = findTimetableSession(sessionId);
    if (!session) return null;
    return {
      id: String(session.id),
      status: String(session.status),
      sessionDate: String(session.sessionDate),
      startTime: String(session.startTime),
      endTime: String(session.endTime),
      classGroupId: String(session.classGroupId),
    };
  }

  async findActiveRegister(sessionId: string) {
    const register = ensureAttendanceState().registers.find((r) => r.sessionId === sessionId && r.status === 'OPEN');
    return register ? { id: String(register.id), status: String(register.status) } : null;
  }

  async getEnrolledStudents(classGroupId: string): Promise<RegisterStudent[]> {
    return enrolledStudentsForClassGroup(classGroupId);
  }

  async createRegister(input: { sessionId: string; openedBy: string; students: string[] }) {
    const state = ensureAttendanceState();
    const register = {
      id: `reg-${randomUUID()}`,
      sessionId: input.sessionId,
      status: 'OPEN',
      openedBy: input.openedBy,
      closedBy: null,
      studentIds: input.students,
      createdAt: new Date().toISOString(),
      closedAt: null,
    };
    (state.registers as Array<Record<string, unknown>>).unshift(register as unknown as Record<string, unknown>);
    for (const studentId of input.students) {
      upsertRecord({ registerId: register.id, sessionId: input.sessionId, studentId, status: 'PENDING', method: 'MANUAL', recordedBy: null, checkInAt: null, remarks: null });
    }
    persist();
    return { id: register.id };
  }

  async findRegister(id: string) {
    const register = ensureAttendanceState().registers.find((r) => r.id === id);
    return register ? { id: String(register.id), sessionId: String(register.sessionId), status: String(register.status) } : null;
  }

  async recordAttendance(input: { registerId: string; studentId: string; status: AttendanceStatus; method: AttendanceRecord['method']; recordedBy: string | null; checkInAt: Date | null; remarks: string | null }): Promise<void> {
    const register = ensureAttendanceState().registers.find((r) => r.id === input.registerId);
    if (!register) throw new Error('Attendance register was not found.');
    upsertRecord({ registerId: input.registerId, sessionId: String(register.sessionId), studentId: input.studentId, status: input.status, method: input.method, recordedBy: input.recordedBy, checkInAt: input.checkInAt, remarks: input.remarks });
    persist();
  }

  async closeRegister(input: { registerId: string; closedBy: string }): Promise<void> {
    const state = ensureAttendanceState();
    const register = state.registers.find((r) => r.id === input.registerId);
    if (!register) throw new Error('Attendance register was not found.');
    register.status = 'CLOSED';
    register.closedBy = input.closedBy;
    register.closedAt = new Date().toISOString();
    for (const record of state.records as Array<Record<string, unknown>>) {
      if (record.registerId === input.registerId && record.status === 'PENDING') {
        record.status = 'ABSENT';
        record.updatedAt = new Date().toISOString();
      }
    }
    persist();
  }

  // QrAttendanceRepository
  async findStudentEnrollment(input: { studentId: string; sessionId: string }): Promise<boolean> {
    const register = ensureAttendanceState().registers.find((r) => r.sessionId === input.sessionId && r.status === 'OPEN');
    if (register) return (register.studentIds as string[]).includes(input.studentId);
    const session = await this.findSession(input.sessionId);
    if (!session) return false;
    return enrolledStudentsForClassGroup(session.classGroupId).some((s) => s.studentId === input.studentId);
  }

  async isRegisterOpen(registerId: string): Promise<boolean> {
    const register = ensureAttendanceState().registers.find((r) => r.id === registerId);
    return register?.status === 'OPEN';
  }

  async isTokenActive(tokenId: string): Promise<boolean> {
    const token = ensureAttendanceState().qrTokens.find((t) => t.tokenId === tokenId);
    return Boolean(token && !token.consumedAt && !token.revokedAt);
  }

  async consumeTokenAndRecord(input: { tokenId: string; registerId: string; sessionId: string; studentId: string; checkedInAt: Date }): Promise<void> {
    const state = ensureAttendanceState();
    const token = state.qrTokens.find((t) => t.tokenId === input.tokenId);
    if (token) token.consumedAt = input.checkedInAt.toISOString();
    upsertRecord({ registerId: input.registerId, sessionId: input.sessionId, studentId: input.studentId, status: 'PRESENT', method: 'QR_CODE', recordedBy: null, checkInAt: input.checkedInAt, remarks: 'QR check-in' });
    persist();
  }

  // OnlineAttendanceRepository
  async findOnlineSession(sessionId: string) {
    const session = findTimetableSession(sessionId);
    if (!session) return null;
    return { id: String(session.id), mode: String(session.mode), status: String(session.status) };
  }

  async findEnrollment(input: { studentId: string; sessionId: string }): Promise<boolean> {
    return this.findStudentEnrollment(input);
  }

  async recordOnlineActivity(input: { sessionId: string; studentId: string; eventId: string; occurredAt: Date; eventType: 'JOIN' | 'HEARTBEAT' | 'LEAVE' }): Promise<void> {
    const state = ensureAttendanceState();
    if ((state.onlineActivity as Array<Record<string, unknown>>).some((r) => r.eventId === input.eventId)) return;
    (state.onlineActivity as Array<Record<string, unknown>>).unshift({
      sessionId: input.sessionId, studentId: input.studentId, eventId: input.eventId,
      occurredAt: input.occurredAt.toISOString(), eventType: input.eventType,
    });
    persist();
  }

  async getParticipation(input: { sessionId: string; studentId: string }) {
    const rows = ensureAttendanceState().onlineActivity
      .filter((r) => r.sessionId === input.sessionId && r.studentId === input.studentId)
      .sort((a, b) => String(a.occurredAt).localeCompare(String(b.occurredAt)));
    if (!rows.length) return { totalMinutes: 0, joinedAt: null, leftAt: null };
    const first = new Date(String(rows[0].occurredAt));
    const last = new Date(String(rows[rows.length - 1].occurredAt));
    return {
      totalMinutes: Math.max(0, Math.round((last.getTime() - first.getTime()) / 60000)),
      joinedAt: first,
      leftAt: last,
    };
  }

  // LeaveRepository
  async create(input: { studentId: string; startDate: string; endDate: string; reason: string; evidenceDocumentId: string | null }) {
    const state = ensureAttendanceState();
    const request = {
      id: `leave-${randomUUID()}`,
      ...input,
      status: 'SUBMITTED',
      reviewerId: null,
      reviewReason: null,
      reviewedAt: null,
      createdAt: new Date().toISOString(),
    };
    (state.leaveRequests as Array<Record<string, unknown>>).unshift(request as unknown as Record<string, unknown>);
    persist();
    return { id: request.id };
  }

  async getRequest(id: string) {
    const request = ensureAttendanceState().leaveRequests.find((r) => r.id === id);
    return request ? { id: String(request.id), status: String(request.status), studentId: String(request.studentId) } : null;
  }

  async decide(input: { requestId: string; decision: 'APPROVED' | 'REJECTED'; reviewerId: string; reason: string }): Promise<void> {
    const request = ensureAttendanceState().leaveRequests.find((r) => r.id === input.requestId);
    if (!request) throw new Error('Leave request was not found.');
    request.status = input.decision;
    request.reviewerId = input.reviewerId;
    request.reviewReason = input.reason;
    request.reviewedAt = new Date().toISOString();
    persist();
  }
}

export function registerQrToken(input: { tokenId: string; registerId: string; sessionId: string; expiresAt: number }): void {
  const state = ensureAttendanceState();
  (state.qrTokens as Array<Record<string, unknown>>).unshift({
    tokenId: input.tokenId, registerId: input.registerId, sessionId: input.sessionId,
    expiresAt: input.expiresAt, consumedAt: null, revokedAt: null,
    createdAt: new Date().toISOString(),
  });
  persist();
}
