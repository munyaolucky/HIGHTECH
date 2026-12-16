import { COLLEGE_TIMEZONE } from './events.constants.ts';
import { getDateInTimezone, getDateKeyInTimezone, isDateWithinRange, resolveEventDatesForYear } from './events.dates.ts';
import { collegeEventsRepository } from './events.repository.ts';
import { seedCollegeEventsIfEmpty } from './events.seed.ts';

let schedulerTimer: NodeJS.Timeout | null = null;

/**
 * Synchronizes scheduled vs active event windows against Africa/Nairobi calendar dates.
 * Non-annual custom events transition cleanly to ACTIVE or COMPLETED when dates pass.
 */
export async function runCollegeEventsLifecycleTick(now: Date = new Date()): Promise<{
  activated: number;
  completed: number;
}> {
  await seedCollegeEventsIfEmpty();
  const events = await collegeEventsRepository.listAllEvents();
  const today = getDateKeyInTimezone(now, COLLEGE_TIMEZONE);
  const { year } = getDateInTimezone(now, COLLEGE_TIMEZONE);

  let activated = 0;
  let completed = 0;

  for (const ev of events) {
    if (ev.status !== 'SCHEDULED' && ev.status !== 'ACTIVE') continue;

    const range =
      !ev.annual && (ev.dateRule === 'MANUAL' || ev.dateRule === 'ISLAMIC_MANUAL')
        ? { startDate: ev.startDate, endDate: ev.endDate }
        : resolveEventDatesForYear(ev, year);

    const insideCurrentYear = isDateWithinRange(today, range.startDate, range.endDate);
    const prevRange = ev.annual ? resolveEventDatesForYear(ev, year - 1) : null;
    const insidePrevYear = prevRange
      ? isDateWithinRange(today, prevRange.startDate, prevRange.endDate)
      : false;
    const isOngoing = insideCurrentYear || insidePrevYear;

    if (ev.status === 'SCHEDULED' && isOngoing) {
      await collegeEventsRepository.updateEvent(ev.id, {
        status: 'ACTIVE',
        publishedAt: ev.publishedAt ? new Date(ev.publishedAt) : now,
      });
      activated += 1;
    } else if (ev.status === 'ACTIVE' && !isOngoing) {
      if (ev.annual) {
        await collegeEventsRepository.updateEvent(ev.id, { status: 'SCHEDULED' });
      } else {
        await collegeEventsRepository.updateEvent(ev.id, { status: 'COMPLETED' });
      }
      completed += 1;
    }
  }

  return { activated, completed };
}

export function startCollegeEventsScheduler(intervalMs = 15 * 60_000): void {
  if (schedulerTimer) return;

  // Initial asynchronous seed & alignment
  void runCollegeEventsLifecycleTick().catch((err) => {
    console.error('[College Events Scheduler] Initial sync warning:', err);
  });

  schedulerTimer = setInterval(() => {
    void runCollegeEventsLifecycleTick().catch((err) => {
      console.error('[College Events Scheduler] Tick warning:', err);
    });
  }, intervalMs);

  schedulerTimer.unref();
}

export function stopCollegeEventsScheduler(): void {
  if (schedulerTimer) {
    clearInterval(schedulerTimer);
    schedulerTimer = null;
  }
}
