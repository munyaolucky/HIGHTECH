export interface ScheduledSession { id: string; date: string; startTime: string; endTime: string; lecturerIds: string[]; studentGroupIds: string[]; resourceId?: string | null; capacityRequired?: number | null; }
export interface SchedulingConflict { type: 'LECTURER' | 'STUDENT_GROUP' | 'RESOURCE'; sessionA: string; sessionB: string; description: string; }

function toMinutes(value: string): number {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
  if (!match) throw new Error(`Invalid time: ${value}`);
  return Number(match[1]) * 60 + Number(match[2]);
}

export function sessionsOverlap(a: ScheduledSession, b: ScheduledSession): boolean {
  if (a.date !== b.date) return false;
  const aStart = toMinutes(a.startTime);
  const aEnd = toMinutes(a.endTime);
  const bStart = toMinutes(b.startTime);
  const bEnd = toMinutes(b.endTime);
  if (aEnd <= aStart || bEnd <= bStart) throw new Error('Session end must follow session start');
  return aStart < bEnd && bStart < aEnd;
}

function hasIntersection(first: string[], second: string[]): boolean {
  const values = new Set(first);
  return second.some((value) => values.has(value));
}

export function detectSessionConflicts(sessions: ScheduledSession[]): SchedulingConflict[] {
  const conflicts: SchedulingConflict[] = [];
  for (let i = 0; i < sessions.length; i++) {
    for (let j = i + 1; j < sessions.length; j++) {
      const a = sessions[i];
      const b = sessions[j];
      if (!sessionsOverlap(a, b)) continue;
      if (hasIntersection(a.lecturerIds, b.lecturerIds)) conflicts.push({ type: 'LECTURER', sessionA: a.id, sessionB: b.id, description: 'Lecturer is double-booked' });
      if (hasIntersection(a.studentGroupIds, b.studentGroupIds)) conflicts.push({ type: 'STUDENT_GROUP', sessionA: a.id, sessionB: b.id, description: 'Student group has overlapping sessions' });
      if (a.resourceId && b.resourceId && a.resourceId === b.resourceId) conflicts.push({ type: 'RESOURCE', sessionA: a.id, sessionB: b.id, description: 'Campus resource is double-booked' });
    }
  }
  return conflicts;
}
