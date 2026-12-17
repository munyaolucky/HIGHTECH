import type { NextFunction, Response } from 'express';
import { resolveSessionContextFromCookieHeader } from '../../middleware/auth.ts';
import { getDb } from '../../data/store.ts';
import { COLLEGE_TIMEZONE } from './events.constants.ts';
import type {
  EventAuthenticatedUser,
  EventRequest,
} from './events.api.types.ts';

const PORTAL_VIEW_ONLY_PERMISSIONS = ['events.view', 'events.manage_preferences'];

function extractFirstName(fullName: string | undefined): string {
  if (!fullName) return 'there';
  const clean = fullName.trim();
  if (!clean) return 'there';
  const parts = clean.split(/\s+/);
  // Preserve title + surname/given name gracefully for Dr./Prof.
  if (parts.length >= 2 && /^(dr\.?|prof\.?|mr\.?|ms\.?|mrs\.?)$/i.test(parts[0])) {
    return `${parts[0]} ${parts[1]}`;
  }
  return parts[0];
}

function resolveUserFromRequest(req: EventRequest): EventAuthenticatedUser | undefined {
  if (req.user?.uid && req.user.role) {
    return req.user;
  }

  if (req.staffUser) {
    const perms = new Set<string>(req.staffUser.permissions ?? []);
    // All authenticated staff can view events and manage their own celebration preferences
    perms.add('events.view');
    perms.add('events.manage_preferences');
    return {
      uid: req.portalUser?.uid || req.staffUser.id,
      role: req.portalUser?.primaryRole || req.staffUser.role,
      permissions: Array.from(perms),
      displayName: req.staffUser.fullName,
      firstName: extractFirstName(req.staffUser.fullName),
      timezone: COLLEGE_TIMEZONE,
    };
  }

  if (req.portalUser) {
    // Check if an internal student profile carries a birth date for optional birthday greetings
    let dateOfBirth: string | null = null;
    try {
      const store = getDb();
      const profile = store.studentAccounts?.find(
        (s) =>
          s.id === req.portalUser?.uid ||
          s.admissionNumber === req.portalUser?.registrationNumber ||
          s.email?.toLowerCase() === req.portalUser?.email?.toLowerCase()
      );
      const dob = (profile as { dateOfBirth?: string } | undefined)?.dateOfBirth;
      if (typeof dob === 'string') {
        dateOfBirth = dob;
      }
    } catch {
      dateOfBirth = null;
    }

    return {
      uid: req.portalUser.uid,
      role: req.portalUser.primaryRole.toUpperCase(),
      permissions: PORTAL_VIEW_ONLY_PERMISSIONS,
      displayName: req.portalUser.fullName,
      firstName: extractFirstName(req.portalUser.fullName),
      timezone: COLLEGE_TIMEZONE,
      dateOfBirth,
      registrationNumber: req.portalUser.registrationNumber ?? null,
    };
  }

  return undefined;
}

/**
 * Resolves existing HIGHTECH Portal/Staff session onto req.user without blocking unauthenticated public routes.
 */
export async function attachOptionalEventUser(
  req: EventRequest,
  _res: Response,
  next: NextFunction
): Promise<void> {
  if (req.user?.uid) {
    next();
    return;
  }

  try {
    if (!req.staffUser && !req.portalUser && req.headers.cookie) {
      const ctx = await resolveSessionContextFromCookieHeader(req.headers.cookie);
      if (ctx.portalUser) req.portalUser = ctx.portalUser;
      if (ctx.staffUser) req.staffUser = ctx.staffUser;
    }
    const resolved = resolveUserFromRequest(req);
    if (resolved) {
      req.user = resolved;
    }
  } catch {
    // Ignore cookie resolution errors for public endpoints; protected endpoints will fail closed.
  }

  next();
}

/**
 * SECURITY INTEGRATION POINT:
 * Connects directly to HIGHTECH's existing session middleware and fails closed.
 */
export async function requireEventUser(
  req: EventRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  if (!req.user?.uid && !req.staffUser && !req.portalUser && req.headers.cookie) {
    try {
      const ctx = await resolveSessionContextFromCookieHeader(req.headers.cookie);
      if (ctx.portalUser) req.portalUser = ctx.portalUser;
      if (ctx.staffUser) req.staffUser = ctx.staffUser;
    } catch {
      // Fail closed below
    }
  }

  const user = resolveUserFromRequest(req);
  if (!user?.uid || !user.role) {
    res.status(401).json({
      success: false,
      error: {
        code: 'EVENT_AUTHENTICATION_REQUIRED',
        message: 'Please sign in to continue.',
      },
    });
    return;
  }

  req.user = user;
  next();
}

/**
 * Fail-closed RBAC check originating strictly from server-derived permissions.
 */
export function hasEventPermission(
  user: EventAuthenticatedUser | undefined,
  permission: string
): boolean {
  if (!user?.uid || !Array.isArray(user.permissions)) {
    return false;
  }
  return user.permissions.includes(permission) || user.permissions.includes('*');
}
