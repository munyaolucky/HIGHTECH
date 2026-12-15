import type { NextFunction, Request, Response } from "express";
import { requirePortalAuth } from "../../middleware/auth.ts";
import { resolveModuleActor, type ModuleActor } from "../../lib/moduleActor.ts";
import type { EventAuthenticatedUser, EventRequest } from "./events.api.types.ts";

/**
 * Auth adapter: the existing portal session (requirePortalAuth, which sets
 * req.portalUser/req.staffUser) is authoritative. The spec-shaped req.user is
 * populated FROM that real actor so permissions middleware works unchanged.
 * There is no separate event login and no passport-style req.user upstream.
 */
export function getEventActor(req: Request): ModuleActor {
  return resolveModuleActor(req);
}

export function hasEventPermission(user: EventAuthenticatedUser | undefined, permission: string): boolean {
  if (!user?.uid || !Array.isArray(user.permissions)) return false;
  return user.permissions.includes(permission);
}

export const eventAuthMiddleware = (req: Request, res: Response, next: NextFunction): void => {
  void requirePortalAuth(req, res, () => {
    const actor = resolveModuleActor(req);
    (req as EventRequest).user = {
      uid: actor.id,
      role: actor.role,
      permissions: actor.permissions,
      displayName: actor.name,
    };
    next();
  });
};

export const requireEventUser = eventAuthMiddleware;
