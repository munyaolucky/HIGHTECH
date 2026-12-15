import type { Request, Response, NextFunction } from "express";

export class EventApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "EventApiError";
  }
}

/** Router-scoped error handler: preserves the portal-global handler order in server.ts. */
export function eventApiErrorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction): void {
  if (err instanceof EventApiError) {
    res.status(err.status).json({ success: false, code: err.code, error: err.message });
    return;
  }
  const message = err instanceof Error ? err.message : "College events request failed.";
  const status = message.startsWith("Missing permission") ? 403 : 400;
  res.status(status).json({ success: false, code: "EVENT_API_ERROR", error: message });
}

export const eventNotFound = () => new EventApiError(404, "EVENT_NOT_FOUND", "College event was not found.");
export const eventValidationFailed = (detail: string) => new EventApiError(400, "EVENT_VALIDATION_FAILED", detail);
export const eventForbidden = (permission: string) => new EventApiError(403, "EVENT_FORBIDDEN", `Access denied: requires ${permission} permission.`);
export const eventInvalidTransition = (from: string, action: string) => new EventApiError(409, "EVENT_INVALID_TRANSITION", `Cannot ${action} an event in state ${from}.`);
