import type {
  NextFunction,
  Response,
} from "express";

import type {
  EventAuthenticatedUser,
  EventRequest,
} from "./events.api.types";

export function requireEventUser(
  req: EventRequest,
  res: Response,
  next: NextFunction,
): void {
  const user = req.user;

  if (!user?.uid || !user.role) {
    res.status(401).json({
      success: false,
      error: {
        code: "EVENT_AUTHENTICATION_REQUIRED",
        message: "Please sign in to continue.",
      },
    });
    return;
  }

  next();
}

export function hasEventPermission(
  user: EventAuthenticatedUser | undefined,
  permission: string,
): boolean {
  if (!user?.uid || !Array.isArray(user.permissions)) {
    return false;
  }

  return user.permissions.includes(permission);
}