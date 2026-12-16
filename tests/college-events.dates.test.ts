import assert from 'node:assert/strict';
import test from 'node:test';
import {
  addCalendarDays,
  compareDateKeys,
  daysBetweenDateKeys,
  daysInMonth,
  formatDateKey,
  getDateInTimezone,
  getDateKeyInTimezone,
  getEasterMonday,
  getEasterSunday,
  getGoodFriday,
  getLastWeekdayOfMonth,
  getNthWeekdayOfMonth,
  isDateWithinRange,
  isLeapYear,
  isSameMonthAndDay,
  parseDateKey,
  resolveEventDatesForYear,
} from '../server/modules/college-events/events.dates.ts';

test('Easter Sunday, Good Friday, and Easter Monday match Gregorian calendar for 2025-2028', () => {
  assert.deepEqual(getEasterSunday(2025), { year: 2025, month: 4, day: 20 });
  assert.deepEqual(getGoodFriday(2025), { year: 2025, month: 4, day: 18 });
  assert.deepEqual(getEasterMonday(2025), { year: 2025, month: 4, day: 21 });

  assert.deepEqual(getEasterSunday(2026), { year: 2026, month: 4, day: 5 });
  assert.deepEqual(getGoodFriday(2026), { year: 2026, month: 4, day: 3 });
  assert.deepEqual(getEasterMonday(2026), { year: 2026, month: 4, day: 6 });

  assert.deepEqual(getEasterSunday(2027), { year: 2027, month: 3, day: 28 });
  assert.deepEqual(getEasterSunday(2028), { year: 2028, month: 4, day: 16 });
});

test('parseDateKey and calendar utilities validate dates and leap years', () => {
  assert.equal(isLeapYear(2024), true);
  assert.equal(isLeapYear(2025), false);
  assert.equal(isLeapYear(2000), true);
  assert.equal(isLeapYear(1900), false);
  assert.equal(daysInMonth(2024, 2), 29);
  assert.equal(daysInMonth(2026, 2), 28);

  assert.throws(() => parseDateKey('2026-02-29'));
  assert.throws(() => parseDateKey('2026/12/25'));
  assert.deepEqual(parseDateKey('2026-12-25'), { year: 2026, month: 12, day: 25 });

  assert.equal(formatDateKey({ year: 2026, month: 1, day: 5 }), '2026-01-05');
  assert.equal(compareDateKeys('2026-12-12', '2026-12-25') < 0, true);
  assert.equal(isDateWithinRange('2026-12-25', '2026-12-14', '2026-12-27'), true);
  assert.equal(daysBetweenDateKeys('2026-12-14', '2026-12-25'), 11);
  assert.deepEqual(addCalendarDays({ year: 2026, month: 12, day: 30 }, 3), {
    year: 2027,
    month: 1,
    day: 2,
  });
  assert.equal(isSameMonthAndDay('1998-05-14', '2026-05-14'), true);
  assert.equal(isSameMonthAndDay('1998-05-14', '2026-05-15'), false);
});

test('getNthWeekdayOfMonth and getLastWeekdayOfMonth resolve weekday rules accurately', () => {
  // 2nd Sunday of May 2026 -> May 10, 2026 (weekday 0)
  assert.deepEqual(getNthWeekdayOfMonth(2026, 5, 0, 2), { year: 2026, month: 5, day: 10 });
  // Last Friday of November 2026 -> Nov 27, 2026 (weekday 5)
  assert.deepEqual(getLastWeekdayOfMonth(2026, 11, 5), { year: 2026, month: 11, day: 27 });
});

test('Africa/Nairobi timezone formatting resolves East Africa local calendar day', () => {
  // 2026-12-24 22:30 UTC is 2026-12-25 01:30 EAT (Christmas Day in Kenya!)
  const instant = new Date('2026-12-24T22:30:00.000Z');
  assert.equal(getDateKeyInTimezone(instant, 'Africa/Nairobi'), '2026-12-25');
  assert.deepEqual(getDateInTimezone(instant, 'Africa/Nairobi'), {
    year: 2026,
    month: 12,
    day: 25,
  });
});

test('resolveEventDatesForYear projects fixed, leap-day fallback, Easter, nth-weekday, and manual dates', () => {
  const jamhuri = resolveEventDatesForYear(
    { dateRule: 'FIXED', startDate: '2026-12-12', endDate: '2026-12-12', annual: true },
    2030
  );
  assert.deepEqual(jamhuri, { startDate: '2030-12-12', endDate: '2030-12-12' });

  // Feb 29 falls back safely to Feb 28 in non-leap year
  const leapEvent = resolveEventDatesForYear(
    { dateRule: 'FIXED', startDate: '2024-02-29', endDate: '2024-02-29', annual: true },
    2026
  );
  assert.deepEqual(leapEvent, { startDate: '2026-02-28', endDate: '2026-02-28' });

  const goodFriday2027 = resolveEventDatesForYear(
    {
      dateRule: 'EASTER_RELATIVE',
      startDate: '2026-04-03',
      endDate: '2026-04-03',
      annual: true,
      metadata: { easterOffsetDays: -2 },
    },
    2027
  );
  assert.deepEqual(goodFriday2027, { startDate: '2027-03-26', endDate: '2027-03-26' });

  const eidManual = resolveEventDatesForYear(
    { dateRule: 'ISLAMIC_MANUAL', startDate: '2026-03-20', endDate: '2026-03-21', annual: false },
    2028
  );
  assert.deepEqual(eidManual, { startDate: '2026-03-20', endDate: '2026-03-21' });
});
