import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { validateCalendarEventCreate } from '../../server/modules/calendar/calendar.validation.ts';

const validEvent = {
  title: 'Student Orientation',
  description: 'Orientation for newly admitted students.',
  eventType: 'INSTITUTIONAL',
  visibility: 'COLLEGE',
  startsAt: '2027-01-12T08:00:00.000Z',
  endsAt: '2027-01-12T15:00:00.000Z',
  allDay: false,
  venue: 'HI-TECH College Main Hall',
  reminderMinutes: [60, 1440],
};

describe('calendar event validation', () => {
  it('accepts a valid institutional event', () => {
    const result = validateCalendarEventCreate(validEvent);
    expect(result.title).toBe('Student Orientation');
    expect(result.reminderMinutes).toEqual([60, 1440]);
  });
  it('rejects an empty title', () => {
    expect(() => validateCalendarEventCreate({ ...validEvent, title: ' ' })).toThrow();
  });
  it('rejects an end date before the start date', () => {
    expect(() => validateCalendarEventCreate({ ...validEvent, endsAt: '2027-01-11T08:00:00.000Z' })).toThrow();
  });
  it('rejects unsupported visibility', () => {
    expect(() => validateCalendarEventCreate({ ...validEvent, visibility: 'EVERYONE_INTERNET' })).toThrow();
  });
  it('rejects an insecure meeting URL', () => {
    expect(() => validateCalendarEventCreate({ ...validEvent, onlineMeetingUrl: 'http://example.com/meeting' })).toThrow();
  });
  it('rejects excessive reminders', () => {
    expect(() => validateCalendarEventCreate({ ...validEvent, reminderMinutes: [1, 2, 3, 4, 5, 6] })).toThrow();
  });
});
