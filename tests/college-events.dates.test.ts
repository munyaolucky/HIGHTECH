import test from "node:test";
import assert from "node:assert/strict";
import { getEasterSunday, isLeapYear, isDateWithinRange, getNthWeekdayOfMonth, getLastWeekdayOfMonth, formatDateKey, parseDateKey, addCalendarDays } from "../server/modules/college-events/events.dates";

test("recognises leap years", () => { assert.equal(isLeapYear(2024), true); assert.equal(isLeapYear(2025), false); assert.equal(isLeapYear(2000), true); assert.equal(isLeapYear(1900), false); });
test("calculates Easter Sunday 2027", () => { assert.deepEqual(getEasterSunday(2027), { year: 2027, month: 3, day: 28 }); });
test("calculates Easter Sunday 2028", () => { assert.deepEqual(getEasterSunday(2028), { year: 2028, month: 4, day: 16 }); });
test("checks inclusive event date ranges", () => { assert.equal(isDateWithinRange("2026-12-25","2026-12-01","2026-12-31"), true); assert.equal(isDateWithinRange("2027-01-01","2026-12-01","2026-12-31"), false); });
test("finds first Monday of January 2027", () => { assert.deepEqual(getNthWeekdayOfMonth(2027,1,1,1), { year: 2027, month: 1, day: 4 }); });
test("finds last Sunday of December 2026", () => { assert.deepEqual(getLastWeekdayOfMonth(2026,12,0), { year: 2026, month: 12, day: 27 }); });
test("adds days across month boundaries", () => { assert.deepEqual(addCalendarDays({ year: 2026, month: 12, day: 31 }, 1), { year: 2027, month: 1, day: 1 }); });
test("parses valid dates", () => { assert.deepEqual(parseDateKey("2026-12-25"), { year: 2026, month: 12, day: 25 }); });
test("rejects invalid dates", () => { assert.throws(() => parseDateKey("2026-02-30")); });
test("formats date keys", () => { assert.equal(formatDateKey({ year: 2026, month: 12, day: 25 }), "2026-12-25"); });
