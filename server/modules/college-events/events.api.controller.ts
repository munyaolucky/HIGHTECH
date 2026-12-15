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
export const getCalendar = wrap((_req, res) => { res.json({ success: true, data: service.getCalendarEvents() }); });
export const getAnnualCalendar = wrap((_req, res) => {
  const year = Number((_req.query.year as string) || new Date().getFullYear());
  res.json({ success: true, data: annualCalendarService.getCalendar(Number.isInteger(year) ? year : new Date().getFullYear()) });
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
