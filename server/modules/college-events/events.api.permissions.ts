import type {
  NextFunction,
  Response,
} from "express";

import type {
  EventPermission,
  EventRequest,
} from "./events.api.types.ts";

import {
  hasEventPermission,
} from "./events.auth.adapter.ts";

export function requireEventPermission(
  permission: EventPermission,
) {
  return (
    req: EventRequest,
    res: Response,
    next: NextFunction,
  ): void => {
    if (!req.user) {
      res.status(401).json({
        success: false,
        error: {
          code: "AUTHENTICATION_REQUIRED",
          message: "Authentication is required.",
        },
      });
      return;
    }

    if (!hasEventPermission(req.user, permission)) {
      res.status(403).json({
        success: false,
        error: {
          code: "EVENT_PERMISSION_DENIED",
          message: "You do not have permission to perform this action.",
          details: { permission },
        },
      });
      return;
    }

    next();
  };
}

export const EVENT_PERMISSION_CATALOG = [
  {
    key: "events.view",
    description: "View college events and calendars.",
  },
  {
    key: "events.create",
    description: "Create new events.",
  },
  {
    key: "events.update",
    description: "Edit existing events.",
  },
  {
    key: "events.delete",
    description: "Cancel events.",
  },
  {
    key: "events.approve",
    description: "Approved events before publication.",
  },
  {
    key: "events.publish",
    description: "Publish approved events.",
  },
  {
    key: "events.manage_themes",
    description: "Manage event branding and visual themes.",
  },
  {
    key: "events.manage_greetings",
    description: "Manage login greetings.",
  },
  {
    key: "events.manage_motivation",
    description: "Manage motivational messages.",
  },
  {
    key: "events.manage_preferences",
    description: "Manage event display preferences.",
  },
  {
    key: "events.manage_animations",
    description: "Manage celebration animations.",
  },
] as const;