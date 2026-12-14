import { verifyAttendanceQrToken } from './attendance.qr';
import type { QrAttendanceRepository } from './attendance.types';

export class QrAttendanceService {
  constructor(private readonly repository: QrAttendanceRepository, private readonly secret: string) {}
  async checkIn(input: { studentId: string; token: string }) {
    const payload = verifyAttendanceQrToken({ token: input.token, secret: this.secret });
    const [enrolled, registerOpen, tokenActive] = await Promise.all([
      this.repository.findStudentEnrollment({ studentId: input.studentId, sessionId: payload.sessionId }),
      this.repository.isRegisterOpen(payload.registerId),
      this.repository.isTokenActive(payload.tokenId),
    ]);
    if (!enrolled) throw new Error('You are not enrolled in this session.');
    if (!registerOpen) throw new Error('Attendance is closed.');
    if (!tokenActive) throw new Error('This QR code has already been used or revoked.');
    await this.repository.consumeTokenAndRecord({ tokenId: payload.tokenId, registerId: payload.registerId, sessionId: payload.sessionId, studentId: input.studentId, checkedInAt: new Date() });
    return { success: true, sessionId: payload.sessionId, checkedInAt: new Date().toISOString() };
  }
}
