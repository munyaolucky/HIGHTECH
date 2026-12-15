import test from "node:test";
import assert from "node:assert/strict";
import { DEFINITIONS_BY_CATEGORY, ALL_ANNUAL_DEFINITIONS } from "../server/modules/college-events/calendar/calendar.registry.ts";
import { generateAnnualCalendar } from "../server/modules/college-events/calendar/calendar.generator.ts";
import { getEasterSunday, formatDateKey, getNthWeekdayOfMonth, getLastWeekdayOfMonth, addCalendarDays } from "../server/modules/college-events/events.dates.ts";
import { validateDefinitions } from "../server/modules/college-events/calendar/calendar.rules.ts";
import { validateGeneratedCalendar } from "../server/modules/college-events/calendar/calendar.validation.ts";
import { CollegeEventsService } from "../server/modules/college-events/events.api.service.ts";
import { validateCreateEvent } from "../server/modules/college-events/events.api.validation.ts";
import { annualCalendarService } from "../server/modules/college-events/calendar/calendar.service.ts";

test("annual registry counts match the specification", () => {
  assert.equal(DEFINITIONS_BY_CATEGORY.NATIONAL.length, 13);
  assert.equal(DEFINITIONS_BY_CATEGORY.INTERNATIONAL.length, 22);
  assert.equal(DEFINITIONS_BY_CATEGORY.RELIGIOUS.length, 12);
  assert.equal(DEFINITIONS_BY_CATEGORY.ACADEMIC.length, 12);
  assert.equal(DEFINITIONS_BY_CATEGORY.COLLEGE.length, 10);
  assert.equal(ALL_ANNUAL_DEFINITIONS.length, 69);
  assert.deepEqual(validateDefinitions(ALL_ANNUAL_DEFINITIONS), []);
});

test("Easter computus matches known dates", () => {
  assert.equal(formatDateKey(getEasterSunday(2027)), "2027-03-28");
  assert.equal(formatDateKey(getEasterSunday(2028)), "2028-04-16");
});

test("generated calendar dedupes Kenya Christmas vs Religious Christmas", () => {
  const events = generateAnnualCalendar(2026);
  const christmas = events.filter((e) => e.startDate === "2026-12-25" && /christmas/i.test(e.slug));
  assert.equal(christmas.length, 1);
  assert.equal(christmas[0].category, "NATIONAL");
  assert.deepEqual(validateGeneratedCalendar(events, 2026), []);
});

test("MANUAL academic/college dates are skipped until an authority registry supplies them", () => {
  const without = generateAnnualCalendar(2026);
  assert.equal(without.some((e) => e.category === "ACADEMIC"), false);
  const withManual = generateAnnualCalendar(2026, { manualDates: { "academic-opening-day": { 2026: "2026-09-07" } } });
  const opening = withManual.find((e) => e.slug === "opening-day");
  assert.ok(opening);
  assert.equal(opening.startDate, "2026-09-07");
  assert.equal(opening.verified, false);
});

test("event validation rejects bad dates and accepts a valid payload", () => {
  assert.throws(() => validateCreateEvent({ title: "X", category: "COLLEGE", startDate: "2026-13-01", endDate: "2026-12-02" }));
  assert.throws(() => validateCreateEvent({ title: "X", category: "COLLEGE", startDate: "2026-12-03", endDate: "2026-12-02" }));
  const dto = validateCreateEvent({ title: "Founders Day Celebration", category: "COLLEGE", startDate: "2026-12-01", endDate: "2026-12-01" });
  assert.equal(dto.slug, "founders-day-celebration");
});

test("event lifecycle DRAFT -> APPROVED -> PUBLISHED gates public listing", () => {
  const service = new CollegeEventsService();
  const actor = { id: "test-admin", actorKey: "test-admin", role: "ADMIN", name: "Test Admin", permissions: [] } as never;
  const slug = `test-lifecycle-${Date.now()}`;
  const created = service.createEvent(actor, validateCreateEvent({
    title: "Lifecycle Test Event", slug, category: "COLLEGE", startDate: "2099-01-01", endDate: "2099-01-01",
  }));
  try {
    assert.equal(created.lifecycle, "DRAFT");
    assert.equal(service.listPublishedEvents().some((e) => e.id === created.id), false);
    assert.throws(() => service.publishEvent(actor, created.id));
    service.approveEvent(actor, created.id);
    const published = service.publishEvent(actor, created.id);
    assert.equal(published.lifecycle, "PUBLISHED");
    assert.equal(service.listPublishedEvents().some((e) => e.id === created.id), true);
    const paused = service.pauseEvent(actor, created.id);
    assert.equal(paused.lifecycle, "PAUSED");
    assert.equal(service.listPublishedEvents().some((e) => e.id === created.id), false);
  } finally {
    try { service.deleteEvent(actor, created.id); } catch { /* already gone */ }
  }
});

test("calculator: nth/last weekday and day addition across boundaries (spec 4.15)", () => {
  assert.equal(formatDateKey(getNthWeekdayOfMonth(2027, 1, 1, 1)), "2027-01-04"); // first Monday Jan 2027
  assert.equal(formatDateKey(getLastWeekdayOfMonth(2026, 12, 0)), "2026-12-27"); // last Sunday Dec 2026
  assert.equal(formatDateKey(addCalendarDays({ year: 2027, month: 1, day: 31 }, 1)), "2027-02-01");
  assert.equal(formatDateKey(addCalendarDays({ year: 2026, month: 12, day: 31 }, 1)), "2027-01-01");
});

test("generator: 2027 fixed + Easter-relative dates, sorted, invalid year rejected (spec 4.15)", () => {
  const events = generateAnnualCalendar(2027);
  const bySlug = new Map(events.map((e) => [e.slug, e]));
  assert.equal(bySlug.get("christmas-day")?.startDate, "2027-12-25");
  assert.equal(bySlug.get("madaraka-day")?.startDate, "2027-06-01");
  assert.equal(bySlug.get("heroes-day")?.startDate, "2027-10-20"); // Mashujaa Day
  assert.equal(bySlug.get("good-friday")?.startDate, "2027-03-26"); // Easter 2027-03-28 minus 2
  assert.equal(bySlug.get("easter-monday")?.startDate, "2027-03-29");
  for (let i = 1; i < events.length; i++) {
    assert.ok(events[i].startDate >= events[i - 1].startDate, "events must be chronological");
  }
  assert.throws(() => generateAnnualCalendar(1800));
  // MANUAL dates (Idd/Ramadan-type) absent without registry, never silently verified.
  assert.equal(bySlug.has("idd-ul-fitr"), false);
});

test("annual calendar service filters by category and search (spec 4.14)", () => {
  const intl = annualCalendarService.getCalendar(2027, { category: "INTERNATIONAL" });
  assert.ok(intl.events.length > 0 && intl.events.every((e) => e.category === "INTERNATIONAL"));
  const edu = annualCalendarService.getCalendar(2027, { search: "education" });
  assert.ok(edu.events.some((e) => /education/i.test(e.title)));
  assert.equal(annualCalendarService.getCalendar(2027).timezone, "Africa/Nairobi");
});
