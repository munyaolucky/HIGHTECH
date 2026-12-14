export class TimetableValidationError extends Error {
  constructor(message: string, public readonly code: string) { super(message); this.name = 'TimetableValidationError'; }
}

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

export function validateSession(input: import('./timetable.types').SessionInput): void {
  if (!input.title.trim()) throw new TimetableValidationError('Session title is required.', 'TITLE_REQUIRED');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.sessionDate)) throw new TimetableValidationError('Session date must use YYYY-MM-DD format.', 'INVALID_SESSION_DATE');
  const parsedDate = new Date(`${input.sessionDate}T00:00:00.000Z`);
  if (Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== input.sessionDate) throw new TimetableValidationError('Session date is invalid.', 'INVALID_SESSION_DATE');
  if (!TIME_PATTERN.test(input.startTime) || !TIME_PATTERN.test(input.endTime)) throw new TimetableValidationError('Session times must use HH:mm format.', 'INVALID_SESSION_TIME');
  if (input.endTime <= input.startTime) throw new TimetableValidationError('Session end time must be after its start time.', 'INVALID_TIME_RANGE');
  if (input.mode === 'PHYSICAL' && (!input.roomId || input.onlineMeetingUrl)) throw new TimetableValidationError('A physical session requires a room and no online meeting URL.', 'INVALID_PHYSICAL_CONFIGURATION');
  if (input.mode === 'ONLINE' && (!input.onlineMeetingUrl || input.roomId)) throw new TimetableValidationError('An online session requires a meeting URL and no physical room.', 'INVALID_ONLINE_CONFIGURATION');
  if (input.mode === 'HYBRID' && (!input.roomId || !input.onlineMeetingUrl)) throw new TimetableValidationError('A hybrid session requires both a physical room and an online meeting URL.', 'INVALID_HYBRID_CONFIGURATION');
  if (input.onlineMeetingUrl) {
    let url: URL;
    try { url = new URL(input.onlineMeetingUrl); } catch { throw new TimetableValidationError('Online meeting URL is invalid.', 'INVALID_MEETING_URL'); }
    if (url.protocol !== 'https:') throw new TimetableValidationError('Online meeting links must use HTTPS.', 'INSECURE_MEETING_URL');
  }
  try { new Intl.DateTimeFormat('en', { timeZone: input.timezone }); } catch { throw new TimetableValidationError('The specified timezone is invalid.', 'INVALID_TIMEZONE'); }
}
