import type { OnlineAttendanceRepository } from './attendance.types';

export class OnlineAttendanceService {
  constructor(private readonly repository: OnlineAttendanceRepository) {}
  async recordActivity(input: { sessionId: string; studentId: string; eventId: string; eventType: 'JOIN' | 'HEARTBEAT' | 'LEAVE'; occurredAt: Date }) {
    const session = await this.repository.findOnlineSession(input.sessionId);
    if (!session || !['ONLINE', 'HYBRID'].includes(session.mode) || session.status === 'CANCELLED') throw new Error('Online attendance is unavailable.');
    const enrolled = await this.repository.findEnrollment({ studentId: input.studentId, sessionId: input.sessionId });
    if (!enrolled) throw new Error('Student is not enrolled in this session.');
    await this.repository.recordOnlineActivity({ ...input });
    return this.repository.getParticipation({ sessionId: input.sessionId, studentId: input.studentId });
  }
}
