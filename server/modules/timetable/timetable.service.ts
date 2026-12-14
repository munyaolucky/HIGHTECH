import { TimetableValidationError } from './timetable.validation';
import { validateSession } from './timetable.validation';
import type { SessionInput } from './timetable.types';
import type { TimetableRepository } from './timetable.repository';

export class TimetableService {
  constructor(private readonly repository: TimetableRepository) {}
  async create(input: { session: SessionInput; lecturerIds: string[]; actorId: string }) {
    validateSession(input.session);
    if (input.lecturerIds.length === 0) throw new TimetableValidationError('At least one lecturer must be assigned.', 'LECTURER_REQUIRED');
    const group = await this.repository.findClassGroup(input.session.classGroupId);
    if (!group || !group.active) throw new TimetableValidationError('Class group is unavailable.', 'CLASS_GROUP_UNAVAILABLE');
    const period = await this.repository.findAcademicPeriod(input.session.academicPeriodId);
    if (!period || period.status !== 'ACTIVE') throw new TimetableValidationError('The academic period is not active.', 'ACADEMIC_PERIOD_INACTIVE');
    if (input.session.sessionDate < period.startsOn || input.session.sessionDate > period.endsOn) throw new TimetableValidationError('The session is outside the academic period.', 'SESSION_OUTSIDE_PERIOD');
    if (input.session.roomId) {
      const room = await this.repository.findRoom(input.session.roomId);
      if (!room || !room.active) throw new TimetableValidationError('The selected room is unavailable.', 'ROOM_UNAVAILABLE');
      if (room.campusId !== group.campusId) throw new TimetableValidationError('The room belongs to another campus.', 'ROOM_CAMPUS_MISMATCH');
      const studentCount = await this.repository.getClassGroupStudentCount(group.id);
      if (studentCount > room.capacity) throw new TimetableValidationError('Room capacity is insufficient for this class group.', 'ROOM_CAPACITY_EXCEEDED');
    }
    const conflicts = await this.repository.findResourceConflicts({ sessionDate: input.session.sessionDate, startTime: input.session.startTime, endTime: input.session.endTime, roomId: input.session.roomId, lecturerIds: input.lecturerIds, classGroupId: input.session.classGroupId });
    if (conflicts.length > 0) throw new TimetableValidationError('The session conflicts with an existing timetable entry.', 'TIMETABLE_CONFLICT');
    return this.repository.createSession({ session: input.session, lecturerIds: [...new Set(input.lecturerIds)], createdBy: input.actorId });
  }
  async getSession(id: string) {
    const session = await this.repository.getSession(id);
    if (!session) throw new TimetableValidationError('Timetable session was not found.', 'SESSION_NOT_FOUND');
    return session;
  }
  async getSchedule(input: { from: string; to: string; classGroupId?: string; lecturerId?: string; campusId?: string }) {
    if (input.from > input.to) throw new TimetableValidationError('Start date must not be after end date.', 'INVALID_DATE_RANGE');
    const days = (Date.parse(input.to) - Date.parse(input.from)) / 86_400_000;
    if (!Number.isFinite(days) || days > 93) throw new TimetableValidationError('Timetable queries cannot exceed 93 days.', 'DATE_RANGE_TOO_LARGE');
    return this.repository.listSessions(input);
  }
}
