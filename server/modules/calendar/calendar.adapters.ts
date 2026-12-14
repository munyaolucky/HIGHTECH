import type { CalendarActor, CalendarQuery, CalendarSource, UnifiedCalendarItem } from './calendar.types.ts';
import type { CalendarLinkedSource } from './calendar.service.ts';

export interface TimetableCalendarReader {
  listPublishedSessions(input: { from: Date; to: Date; actor: CalendarActor }): Promise<Array<{ id: string; title: string; startsAt: Date; endsAt: Date; venue: string | null; courseId: string | null }>>;
}

export interface ExaminationCalendarReader {
  listEligibleExaminations(input: { from: Date; to: Date; actor: CalendarActor }): Promise<Array<{ id: string; title: string; startsAt: Date; endsAt: Date; venue: string | null; deliveryMode: 'ONLINE' | 'PHYSICAL' }>>;
}

export class TimetableCalendarAdapter implements CalendarLinkedSource {
  readonly source: CalendarSource = 'TIMETABLE';
  constructor(private readonly reader: TimetableCalendarReader) {}
  async list(query: CalendarQuery, actor: CalendarActor): Promise<UnifiedCalendarItem[]> {
    const sessions = await this.reader.listPublishedSessions({ from: query.from, to: query.to, actor });
    return sessions.map((session) => ({
      id: `timetable:${session.id}`, title: session.title, description: 'Scheduled teaching session.', eventType: 'LECTURE', status: 'PUBLISHED', startsAt: session.startsAt, endsAt: session.endsAt, allDay: false, venue: session.venue, onlineMeetingUrl: null, source: 'TIMETABLE', sourceRecordId: session.id, canEdit: false, canCancel: false,
    }));
  }
}

export class ExaminationCalendarAdapter implements CalendarLinkedSource {
  readonly source: CalendarSource = 'EXAMINATION';
  constructor(private readonly reader: ExaminationCalendarReader) {}
  async list(query: CalendarQuery, actor: CalendarActor): Promise<UnifiedCalendarItem[]> {
    const examinations = await this.reader.listEligibleExaminations({ from: query.from, to: query.to, actor });
    return examinations.map((exam) => ({
      id: `examination:${exam.id}`, title: exam.title, description: exam.deliveryMode === 'ONLINE' ? 'Online examination.' : 'Physical examination.', eventType: 'EXAMINATION', status: 'PUBLISHED', startsAt: exam.startsAt, endsAt: exam.endsAt, allDay: false, venue: exam.venue, onlineMeetingUrl: null, source: 'EXAMINATION', sourceRecordId: exam.id, canEdit: false, canCancel: false,
    }));
  }
}
