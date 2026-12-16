import type { NextFunction, Response } from 'express';
import type {
  EventPermission,
  EventRequest,
} from './events.api.types.ts';
import { hasEventPermission } from './events.auth.adapter.ts';

export function requireEventPermission(permission: EventPermission) {
  return (req: EventRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({
        success: false,
        error: {
          code: 'AUTHENTICATION_REQUIRED',
          message: 'Authentication is required.',
        },
      });
      return;
    }

    if (!hasEventPermission(req.user, permission)) {
      res.status(403).json({
        success: false,
        error: {
          code: 'EVENT_PERMISSION_DENIED',
          message: 'You do not have permission to perform this action.',
          details: { permission },
        },
      });
      return;
    }

    next();
  };
}

export function requireAnyPermission(permissions: readonly string[]) {
  return (req: EventRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({
        success: false,
        error: {
          code: 'AUTHENTICATION_REQUIRED',
          message: 'Authentication is required.',
        },
      });
      return;
    }

    const allowed = permissions.some((perm) => hasEventPermission(req.user, perm));
    if (!allowed) {
      res.status(403).json({
        success: false,
        error: {
          code: 'PERMISSION_DENIED',
          message: 'You do not have permission to perform this action.',
        },
      });
      return;
    }

    next();
  };
}

export function requirePermission(permission: string) {
  return requireAnyPermission([permission]);
}

/**
 * Lightweight sliding-window rate limiter protecting write and preference endpoints.
 */
export function createEventRateLimiter(maxRequests: number, windowMs: number) {
  const buckets = new Map<string, number[]>();

  return (req: EventRequest, res: Response, next: NextFunction): void => {
    const key = `${req.user?.uid ?? req.ip ?? 'anon'}:${req.baseUrl}:${req.path}`;
    const now = Date.now();
    const cutoff = now - windowMs;
    const recent = (buckets.get(key) ?? []).filter((ts) => ts > cutoff);
    if (recent.length >= maxRequests) {
      res.status(429).json({
        success: false,
        error: {
          code: 'EVENT_RATE_LIMITED',
          message: 'Too many requests in a short window. Please wait a moment and try again.',
        },
      });
      return;
    }
    recent.push(now);
    buckets.set(key, recent);
    if (buckets.size > 2000) {
      for (const [k, v] of buckets.entries()) {
        if (v.every((ts) => ts <= cutoff)) buckets.delete(k);
      }
    }
    next();
  };
}

/**
 * IP-bucketed rate limiter for public token verification endpoints.
 * Keys on client IP + bucketName (NOT req.path) so varying tokens cannot bypass throttling.
 */
export function createPublicVerifyRateLimiter(
  bucketName: string,
  maxRequests = 30,
  windowMs = 60_000
) {
  const buckets = new Map<string, number[]>();

  return (req: EventRequest, res: Response, next: NextFunction): void => {
    const key = `${req.ip || 'anon'}:${bucketName}`;
    const now = Date.now();
    const cutoff = now - windowMs;
    const recent = (buckets.get(key) ?? []).filter((ts) => ts > cutoff);
    if (recent.length >= maxRequests) {
      res.status(429).json({
        success: false,
        error: {
          code: 'VERIFICATION_RATE_LIMITED',
          message: 'Too many verification lookups. Please wait a minute and try again.',
        },
      });
      return;
    }
    recent.push(now);
    buckets.set(key, recent);
    if (buckets.size > 3000) {
      for (const [k, v] of buckets.entries()) {
        if (v.every((ts) => ts <= cutoff)) buckets.delete(k);
      }
    }
    next();
  };
}

export const EVENT_PERMISSION_CATALOG = [
  {
    key: 'events.view',
    description: 'View college events and calendars.',
  },
  {
    key: 'events.create',
    description: 'Create new events.',
  },
  {
    key: 'events.update',
    description: 'Edit existing events.',
  },
  {
    key: 'events.delete',
    description: 'Cancel events.',
  },
  {
    key: 'events.approve',
    description: 'Approve events before publication.',
  },
  {
    key: 'events.publish',
    description: 'Publish approved events.',
  },
  {
    key: 'events.manage_themes',
    description: 'Manage event branding and visual themes.',
  },
  {
    key: 'events.manage_greetings',
    description: 'Manage login greetings.',
  },
  {
    key: 'events.manage_motivation',
    description: 'Manage motivational messages.',
  },
  {
    key: 'events.manage_preferences',
    description: 'Manage event display preferences.',
  },
  {
    key: 'events.manage_animations',
    description: 'Manage celebration animations.',
  },
] as const;
