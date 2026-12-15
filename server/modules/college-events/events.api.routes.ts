import { Router } from "express";
import { eventAuthMiddleware } from "./events.auth.adapter.ts";
import { requireEventPermission } from "./events.api.permissions.ts";
import { eventApiErrorHandler } from "./events.api.errors.ts";
import * as controller from "./events.api.controller.ts";

export function createCollegeEventsRouter(): Router {
  const router = Router();
  router.use(eventAuthMiddleware);

  // Named routes first — never shadowed by /:id.
  router.get("/active", requireEventPermission("events.view"), controller.getActive);
  router.get("/calendar", requireEventPermission("events.view"), controller.getCalendar);
  router.get("/annual-calendar", requireEventPermission("events.view"), controller.getAnnualCalendar);
  router.get("/published", requireEventPermission("events.view"), controller.listPublished);
  router.get("/welcome", requireEventPermission("events.view"), controller.getWelcome);
  router.get("/motivation/daily", requireEventPermission("events.view"), controller.getDailyMotivation);
  router.get("/preferences", requireEventPermission("events.manage_preferences"), controller.getPreferences);
  router.patch("/preferences", requireEventPermission("events.manage_preferences"), controller.patchPreferences);

  router.post("/", requireEventPermission("events.create"), controller.createEvent);
  router.get("/", requireEventPermission("events.view"), controller.listEvents);
  router.get("/:id", requireEventPermission("events.view"), controller.getEvent);
  router.patch("/:id", requireEventPermission("events.update"), controller.updateEvent);
  router.delete("/:id", requireEventPermission("events.delete"), controller.deleteEvent);
  router.post("/:id/approve", requireEventPermission("events.approve"), controller.approveEvent);
  router.post("/:id/publish", requireEventPermission("events.publish"), controller.publishEvent);
  router.post("/:id/pause", requireEventPermission("events.publish"), controller.pauseEvent);
  router.post("/:id/cancel", requireEventPermission("events.update"), controller.cancelEvent);

  router.use(eventApiErrorHandler);
  return router;
}
