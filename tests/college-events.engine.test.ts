import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_KENYAN_AND_COLLEGE_EVENTS } from '../server/modules/college-events/events.catalogue.ts';
import {
  buildActiveEventResponse,
  getActiveEvents,
  getNextEvent,
  getPrimaryEvent,
  getPrimaryTheme,
  listUpcomingCountdowns,
} from '../server/modules/college-events/events.engine.ts';

test('Christmas Celebration activates with SANTA_HAT and SNOW across all surfaces on Dec 25', () => {
  const christmasMorningNairobi = new Date('2026-12-25T06:00:00.000Z');
  for (const surface of ['website', 'student', 'staff', 'mobile'] as const) {
    const active = buildActiveEventResponse(
      DEFAULT_KENYAN_AND_COLLEGE_EVENTS,
      christmasMorningNairobi,
      'Africa/Nairobi',
      { surface }
    );
    assert.equal(active.primaryEvent?.slug, 'christmas-celebration');
    assert.equal(active.theme?.logoOverlay, 'SANTA_HAT');
    assert.equal(active.theme?.animation, 'SNOW');
    assert.equal(active.theme?.snowEnabled, true);
    assert.equal(active.quietMode, false);
  }
});

test('Jamhuri Day activates on Dec 12 with Kenya Heritage Ribbon and highest national priority', () => {
  const jamhuriDay = new Date('2026-12-12T08:00:00.000Z');
  const active = buildActiveEventResponse(
    DEFAULT_KENYAN_AND_COLLEGE_EVENTS,
    jamhuriDay,
    'Africa/Nairobi',
    { surface: 'website' }
  );
  assert.equal(active.primaryEvent?.slug, 'jamhuri-day-kenya');
  assert.equal(active.theme?.logoOverlay, 'KENYA_RIBBON');
  assert.equal(active.theme?.snowEnabled, false);
});

test('Exam Focus Week enforces quiet mode on student/staff portals while excluding website', () => {
  const examWeekDate = new Date('2026-12-01T08:00:00.000Z');

  const websiteActive = buildActiveEventResponse(
    DEFAULT_KENYAN_AND_COLLEGE_EVENTS,
    examWeekDate,
    'Africa/Nairobi',
    { surface: 'website' }
  );
  assert.equal(websiteActive.events.some((e) => e.slug === 'end-year-examination-focus'), false);

  const studentActive = buildActiveEventResponse(
    DEFAULT_KENYAN_AND_COLLEGE_EVENTS,
    examWeekDate,
    'Africa/Nairobi',
    { surface: 'student' }
  );
  assert.equal(studentActive.primaryEvent?.slug, 'end-year-examination-focus');
  assert.equal(studentActive.quietMode, true);
  assert.equal(studentActive.theme?.animation, 'NONE');
  assert.equal(studentActive.theme?.animationEnabled, false);
  assert.equal(studentActive.theme?.snowEnabled, false);
});

test('Annual priority winner resolves highest priority event first and respects PAUSED status', () => {
  // Founders week (2026-09-14..18) vs custom paused higher-priority event
  const foundersDay = new Date('2026-09-15T09:00:00.000Z');
  const active = getActiveEvents(DEFAULT_KENYAN_AND_COLLEGE_EVENTS, foundersDay, 'Africa/Nairobi');
  assert.equal(getPrimaryEvent(active)?.slug, 'hitech-founders-anniversary');
  assert.equal(getPrimaryTheme(active)?.logoOverlay, 'ANNIVERSARY_LAUREL');

  // Verify paused event is excluded
  const pausedClone = DEFAULT_KENYAN_AND_COLLEGE_EVENTS.map((ev) =>
    ev.slug === 'christmas-celebration' ? { ...ev, status: 'PAUSED' as const } : ev
  );
  const dec25Paused = getActiveEvents(
    pausedClone,
    new Date('2026-12-25T09:00:00.000Z'),
    'Africa/Nairobi'
  );
  assert.equal(dec25Paused.some((e) => e.slug === 'christmas-celebration'), false);
});

test('getNextEvent and listUpcomingCountdowns return chronological upcoming observances', () => {
  const dec10 = new Date('2026-12-10T09:00:00.000Z');
  const next = getNextEvent(DEFAULT_KENYAN_AND_COLLEGE_EVENTS, dec10, 'Africa/Nairobi', {
    surface: 'website',
  });
  assert.equal(next?.slug, 'jamhuri-day-kenya');

  const countdowns = listUpcomingCountdowns(
    DEFAULT_KENYAN_AND_COLLEGE_EVENTS,
    dec10,
    'Africa/Nairobi',
    5
  );
  assert.equal(countdowns.length, 5);
  assert.equal(countdowns[0].slug, 'jamhuri-day-kenya');
  assert.equal(countdowns[0].daysRemaining, 2);
});
