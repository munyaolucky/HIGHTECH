export interface TimeInterval { start: string; end: string; }
export interface ScheduledResource { resourceId: string; date: string; startTime: string; endTime: string; sessionId: string; }

export function intervalsOverlap(a: TimeInterval, b: TimeInterval): boolean {
  return a.start < b.end && b.start < a.end;
}

export function findResourceConflicts(candidate: ScheduledResource, existing: ScheduledResource[]): ScheduledResource[] {
  return existing.filter((item) => {
    if (item.sessionId === candidate.sessionId) return false;
    if (item.resourceId !== candidate.resourceId) return false;
    if (item.date !== candidate.date) return false;
    return intervalsOverlap({ start: candidate.startTime, end: candidate.endTime }, { start: item.startTime, end: item.endTime });
  });
}

export interface TimetableConflict { type: 'LECTURER' | 'ROOM' | 'CLASS_GROUP'; resourceId: string; conflictingSessionId: string; message: string; }

export function assertNoConflicts(conflicts: TimetableConflict[]): void {
  if (conflicts.length === 0) return;
  throw new Error(conflicts.map((item) => item.message).join('; '));
}
