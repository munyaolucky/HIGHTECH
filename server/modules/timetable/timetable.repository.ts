import type { SessionInput, TimetableSession } from './timetable.types';

export interface TimetableRepository {
  findClassGroup(id: string): Promise<{ id: string; capacity: number; campusId: string; courseOfferingId: string; active: boolean } | null>;
  findAcademicPeriod(id: string): Promise<{ id: string; startsOn: string; endsOn: string; status: string } | null>;
  findRoom(id: string): Promise<{ id: string; capacity: number; campusId: string; active: boolean } | null>;
  getClassGroupStudentCount(classGroupId: string): Promise<number>;
  getSessionLecturers(sessionId: string): Promise<string[]>;
  findResourceConflicts(input: { sessionDate: string; startTime: string; endTime: string; roomId: string | null; lecturerIds: string[]; classGroupId: string; excludeSessionId?: string }): Promise<Array<{ sessionId: string; resourceType: string; resourceId: string }>>;
  createSession(input: { session: SessionInput; createdBy: string; lecturerIds: string[] }): Promise<TimetableSession>;
  getSession(id: string): Promise<TimetableSession | null>;
  updateSession(input: { id: string; session: SessionInput; changedBy: string; lecturerIds: string[]; reason: string }): Promise<TimetableSession>;
  listSessions(input: { from: string; to: string; classGroupId?: string; lecturerId?: string; campusId?: string }): Promise<TimetableSession[]>;
}
