import type { AttendanceMethod, AttendanceStatus, AttendanceRepository } from './attendance.types';

export class AttendanceService {
  constructor(private readonly repository: AttendanceRepository) {}
  async openRegister(input: { sessionId: string; actorId: string; canManage: boolean }) {
    if (!input.canManage) throw new Error('You cannot open attendance registers.');
    const session = await this.repository.findSession(input.sessionId);
    if (!session || session.status === 'CANCELLED') throw new Error('This timetable session is unavailable.');
    const existing = await this.repository.findActiveRegister(input.sessionId);
    if (existing) return existing;
    const students = await this.repository.getEnrolledStudents(session.classGroupId);
    if (students.length === 0) throw new Error('No enrolled students were found.');
    return this.repository.createRegister({ sessionId: input.sessionId, openedBy: input.actorId, students: students.map((s) => s.studentId) });
  }
  async markAttendance(input: { registerId: string; studentId: string; status: AttendanceStatus; method: AttendanceMethod; actorId: string | null; remarks?: string; canRecord: boolean }) {
    if (!input.canRecord) throw new Error('You cannot record attendance.');
    const register = await this.repository.findRegister(input.registerId);
    if (!register || register.status !== 'OPEN') throw new Error('Attendance register is not open.');
    await this.repository.recordAttendance({ registerId: input.registerId, studentId: input.studentId, status: input.status, method: input.method, recordedBy: input.actorId, checkInAt: input.status === 'PRESENT' || input.status === 'LATE' ? new Date() : null, remarks: input.remarks?.trim() || null });
  }
  async closeRegister(input: { registerId: string; actorId: string; canClose: boolean }) {
    if (!input.canClose) throw new Error('You cannot close this register.');
    const register = await this.repository.findRegister(input.registerId);
    if (!register || register.status !== 'OPEN') throw new Error('This register cannot be closed.');
    await this.repository.closeRegister({ registerId: input.registerId, closedBy: input.actorId });
  }
}
