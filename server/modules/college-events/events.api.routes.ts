import { Router, type NextFunction, type Request, type Response } from "express";
import { eventAuthMiddleware } from "./events.auth.adapter.ts";
import { requireEventPermission } from "./events.api.permissions.ts";
import { eventApiErrorHandler } from "./events.api.errors.ts";
import * as controller from "./events.api.controller.ts";

/** Lightweight in-memory limiter for management/preference writes (same pattern as auth.routes.ts). */
const writeBuckets = new Map<string, number[]>();
function rateLimitEventWrites(maxPerMinute = 120) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const user = (req as Request & { user?: { uid?: string } }).user;
    const key = `${user?.uid || req.ip || "local"}:${req.method}:${req.path}`;
    const now = Date.now();
    const recent = (writeBuckets.get(key) ?? []).filter((ts) => now - ts < 60_000);
    if (recent.length >= maxPerMinute) {
      res.status(429).json({
        success: false,
        code: "EVENT_RATE_LIMITED",
        error: "Too many event requests. Please wait a minute before trying again.",
      });
      return;
    }
    recent.push(now);
    writeBuckets.set(key, recent);
    next();
  };
}

export function createCollegeEventsRouter(): Router {
  const router = Router();

  // Public information — published events only (service filters drafts/lifecycle).
  // No authentication: the public website branding fetches /active as a guest.
  router.get("/active", controller.getActive);
  router.get("/calendar", controller.getCalendar);
  router.get("/annual-calendar", controller.getAnnualCalendar);
  router.get("/published", controller.listPublished);

  // Authenticated portal endpoints: any signed-in portal user (spec §3.9).
  router.get("/welcome", eventAuthMiddleware, controller.getWelcome);
  router.get("/motivation/daily", eventAuthMiddleware, controller.getDailyMotivation);
  router.get("/preferences", eventAuthMiddleware, requireEventPermission("events.manage_preferences"), controller.getPreferences);
  router.patch("/preferences", eventAuthMiddleware, requireEventPermission("events.manage_preferences"), rateLimitEventWrites(), controller.patchPreferences);

  // Event management.
  router.post("/", eventAuthMiddleware, requireEventPermission("events.create"), rateLimitEventWrites(), controller.createEvent);
  router.get("/", eventAuthMiddleware, requireEventPermission("events.view"), controller.listEvents);
  router.get("/:id", eventAuthMiddleware, requireEventPermission("events.view"), controller.getEvent);
  router.patch("/:id", eventAuthMiddleware, requireEventPermission("events.update"), rateLimitEventWrites(), controller.updateEvent);
  router.delete("/:id", eventAuthMiddleware, requireEventPermission("events.delete"), rateLimitEventWrites(), controller.deleteEvent);
  router.post("/:id/approve", eventAuthMiddleware, requireEventPermission("events.approve"), rateLimitEventWrites(), controller.approveEvent);
  router.post("/:id/publish", eventAuthMiddleware, requireEventPermission("events.publish"), rateLimitEventWrites(), controller.publishEvent);
  router.post("/:id/pause", eventAuthMiddleware, requireEventPermission("events.publish"), rateLimitEventWrites(), controller.pauseEvent);
  router.post("/:id/cancel", eventAuthMiddleware, requireEventPermission("events.delete"), rateLimitEventWrites(), controller.cancelEvent);

  router.use(eventApiErrorHandler);
  return router;
}
