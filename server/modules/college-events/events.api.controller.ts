import type { Request, Response, NextFunction } from "express";
import { CollegeEventsService } from "./events.api.service.ts";
import { validateCreateEvent, validateUpdateEvent } from "./events.api.validation.ts";
import { getEventActor } from "./events.auth.adapter.ts";
import { annualCalendarService } from "./calendar/calendar.service.ts";

const service = new CollegeEventsService();

type Handler = (req: Request, res: Response) => Promise<void> | void;
export function wrap(fn: Handler) {
  return (req: Request, res: Response, next: NextFunction) => { Promise.resolve(fn(req, res)).catch(next); };
}

export const listEvents = wrap((_req, res) => { res.json({ success: true, data: service.listAllEvents() }); });
export const listPublished = wrap((_req, res) => { res.json({ success: true, data: service.listPublishedEvents() }); });
export const getActive = wrap((_req, res) => { res.json({ success: true, data: service.getActive() }); });

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;

/** GET /calendar?startDate=YYYY-MM-DD&endDate=YYYY-MM-DD — published events overlapping the range. No params: active events (back-compat). */
export const getCalendar = wrap((req, res) => {
  const startDate = typeof req.query.startDate === "string" ? req.query.startDate : "";
  const endDate = typeof req.query.endDate === "string" ? req.query.endDate : "";
  if (!startDate && !endDate) {
    res.json({ success: true, data: service.getCalendarEvents() });
    return;
  }
  if (!DATE_KEY.test(startDate) || !DATE_KEY.test(endDate) || startDate > endDate) {
    res.status(400).json({
      success: false,
      code: "INVALID_CALENDAR_RANGE",
      error: "Provide valid startDate and endDate values in YYYY-MM-DD format, with startDate on or before endDate.",
    });
    return;
  }
  const events = service.listPublishedEvents().filter(
    (e) => e.startDate <= endDate && e.endDate >= startDate,
  );
  res.json({ success: true, data: { startDate, endDate, events } });
});

/** Spec §4.14 categories mapped onto the internal annual-catalogue categories. */
const ANNUAL_CATEGORY_MAP: Record<string, string> = {
  KENYA_PUBLIC: "NATIONAL",
  KENYA_CULTURAL: "NATIONAL",
  NATIONAL: "NATIONAL",
  INTERNATIONAL: "INTERNATIONAL",
  RELIGIOUS: "RELIGIOUS",
  ACADEMIC: "ACADEMIC",
  COLLEGE: "COLLEGE",
  SPORTS: "COLLEGE",
};

export const getAnnualCalendar = wrap((req, res) => {
  const rawYear = req.query.year === undefined ? new Date().getFullYear() : Number(req.query.year);
  if (!Number.isInteger(rawYear) || rawYear < 2000 || rawYear > 2200) {
    res.status(400).json({ success: false, code: "INVALID_CALENDAR_YEAR", error: "Supply a valid calendar year (2000-2200)." });
    return;
  }
  const search = typeof req.query.search === "string" ? req.query.search : undefined;
  if (search && search.length > 100) {
    res.status(400).json({ success: false, code: "SEARCH_TOO_LONG", error: "Search must not exceed 100 characters." });
    return;
  }
  let category: string | undefined;
  if (typeof req.query.category === "string" && req.query.category) {
    category = ANNUAL_CATEGORY_MAP[req.query.category.toUpperCase()];
    if (!category) {
      res.status(400).json({ success: false, code: "INVALID_CALENDAR_CATEGORY", error: "The requested category is invalid." });
      return;
    }
  }
  const data = annualCalendarService.getCalendar(rawYear, { category, search });
  res.json({ success: true, data });
});
export const getWelcome = wrap((req, res) => { res.json({ success: true, data: service.getWelcomeMessages(getEventActor(req)) }); });
export const getDailyMotivation = wrap((_req, res) => { res.json({ success: true, data: service.getDailyMotivation() }); });
export const getPreferences = wrap((req, res) => { res.json({ success: true, data: service.getUserPreferences(getEventActor(req).actorKey) }); });
export const patchPreferences = wrap((req, res) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const patch = {
    ...(typeof body.animationsEnabled === "boolean" ? { animationsEnabled: body.animationsEnabled } : {}),
    ...(typeof body.snowEnabled === "boolean" ? { snowEnabled: body.snowEnabled } : {}),
    ...(typeof body.musicEnabled === "boolean" ? { musicEnabled: body.musicEnabled } : {}),
    ...(typeof body.decorationsEnabled === "boolean" ? { decorationsEnabled: body.decorationsEnabled } : {}),
    ...(body.themeOverride === null || typeof body.themeOverride === "string" ? { themeOverride: body.themeOverride as string | null } : {}),
  };
  res.json({ success: true, data: service.saveUserPreferences(getEventActor(req), patch) });
});
export const createEvent = wrap((req, res) => {
  const dto = validateCreateEvent((req.body ?? {}) as Record<string, unknown>);
  res.status(201).json({ success: true, data: service.createEvent(getEventActor(req), dto) });
});
export const getEvent = wrap((req, res) => { res.json({ success: true, data: service.findById(String(req.params.id)) }); });
export const updateEvent = wrap((req, res) => {
  const patch = validateUpdateEvent((req.body ?? {}) as Record<string, unknown>);
  res.json({ success: true, data: service.updateEvent(getEventActor(req), String(req.params.id), patch) });
});
export const deleteEvent = wrap((req, res) => { service.deleteEvent(getEventActor(req), String(req.params.id)); res.json({ success: true, data: { deleted: true } }); });
export const approveEvent = wrap((req, res) => { res.json({ success: true, data: service.approveEvent(getEventActor(req), String(req.params.id)) }); });
export const publishEvent = wrap((req, res) => { res.json({ success: true, data: service.publishEvent(getEventActor(req), String(req.params.id)) }); });
export const pauseEvent = wrap((req, res) => { res.json({ success: true, data: service.pauseEvent(getEventActor(req), String(req.params.id)) }); });
export const cancelEvent = wrap((req, res) => { res.json({ success: true, data: service.cancelEvent(getEventActor(req), String(req.params.id)) }); });
