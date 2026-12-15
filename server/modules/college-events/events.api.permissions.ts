import type { Request, Response, NextFunction } from "express";
import { resolveModuleActor, type ModuleActor } from "../../lib/moduleActor.ts";
import { eventForbidden } from "./events.api.errors.ts";

export const EVENT_PERMISSIONS = [
  "events.view", "events.create", "events.update", "events.delete", "events.approve",
  "events.publish", "events.manage_themes", "events.manage_greetings", "events.manage_motivation",
  "events.manage_preferences", "events.manage_animations",
] as const;
export type EventPermission = (typeof EVENT_PERMISSIONS)[number];

const FULL_MANAGEMENT_ROLES = new Set(["ADMIN", "SUPER_ADMIN", "PRINCIPAL", "DEPUTY_PRINCIPAL", "REGISTRAR", "ACADEMIC_DEAN"]);

/**
 * Maps the portal's authenticated identity (req.staffUser / req.portalUser set
 * by requirePortalAuth) to the event module actor. There is no separate event
 * login and no passport-style req.user in this codebase.
 */
export function resolveEventActor(req: Request): ModuleActor {
  return resolveModuleActor(req);
}

export function hasEventPermission(actor: ModuleActor, permission: EventPermission): boolean {
  if (FULL_MANAGEMENT_ROLES.has(actor.role)) return true;
  return actor.permissions.includes(permission);
}

/** Fail-closed guard: unknown/unmapped permissions deny access. */
export function requireEventPermission(permission: EventPermission) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const actor = resolveEventActor(req);
    if (!hasEventPermission(actor, permission)) {
      const err = eventForbidden(permission);
      res.status(err.status).json({ success: false, code: err.code, error: err.message });
      return;
    }
    next();
  };
}
