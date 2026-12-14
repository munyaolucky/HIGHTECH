import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildICalendar } from '../../server/modules/calendar/calendar.ical.ts';

describe('iCalendar export', () => {
  it('produces a valid calendar envelope', () => {
    const output = buildICalendar([]);
    expect(output).toContain('BEGIN:VCALENDAR');
    expect(output).toContain('VERSION:2.0');
    expect(output).toContain('END:VCALENDAR');
  });
  it('escapes event text', () => {
    const output = buildICalendar([
      {
        id: 'event-1',
        title: 'Exam, Mathematics',
        description: 'Bring a pen; calculator required.',
        eventType: 'EXAMINATION',
        status: 'PUBLISHED',
        startsAt: new Date('2027-01-15T08:00:00Z'),
        endsAt: new Date('2027-01-15T11:00:00Z'),
        allDay: false,
        venue: 'Room A',
        onlineMeetingUrl: null,
        source: 'CALENDAR',
        sourceRecordId: null,
        canEdit: false,
        canCancel: false,
      },
    ]);
    expect(output).toContain('SUMMARY:Exam\\, Mathematics');
    expect(output).toContain('Bring a pen\\;calculator required.');
  });
});
