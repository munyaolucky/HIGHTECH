export interface RescheduleRepository {
  getSessionForUpdate(id: string): Promise<{ id: string; status: string; sessionDate: string; startTime: string; endTime: string } | null>;
  reschedule(input: { sessionId: string; newDate: string; newStartTime: string; newEndTime: string; reason: string; changedBy: string }): Promise<void>;
  replaceLecturer(input: { sessionId: string; outgoingLecturerId: string; incomingLecturerId: string; reason: string; changedBy: string }): Promise<void>;
}

export class TimetableChangeService {
  constructor(private readonly repository: RescheduleRepository) {}
  async reschedule(input: { sessionId: string; newDate: string; newStartTime: string; newEndTime: string; reason: string; actorId: string; canReschedule: boolean }) {
    if (!input.canReschedule) throw new Error('You cannot reschedule this session.');
    if (!input.reason.trim()) throw new Error('A reason for rescheduling is required.');
    if (input.newEndTime <= input.newStartTime) throw new Error('End time must be after start time.');
    const session = await this.repository.getSessionForUpdate(input.sessionId);
    if (!session || session.status !== 'SCHEDULED') throw new Error('Only scheduled sessions can be rescheduled.');
    await this.repository.reschedule({ sessionId: input.sessionId, newDate: input.newDate, newStartTime: input.newStartTime, newEndTime: input.newEndTime, reason: input.reason.trim(), changedBy: input.actorId });
  }
  async substituteLecturer(input: { sessionId: string; outgoingLecturerId: string; incomingLecturerId: string; reason: string; actorId: string; canSubstitute: boolean }) {
    if (!input.canSubstitute) throw new Error('You cannot substitute lecturers.');
    if (input.outgoingLecturerId === input.incomingLecturerId) throw new Error('The replacement lecturer must be different.');
    if (!input.reason.trim()) throw new Error('A substitution reason is required.');
    await this.repository.replaceLecturer({ sessionId: input.sessionId, outgoingLecturerId: input.outgoingLecturerId, incomingLecturerId: input.incomingLecturerId, reason: input.reason.trim(), changedBy: input.actorId });
  }
}
