import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { and, eq, gt, isNull } from 'drizzle-orm';
import { db, isPostgresConfigured } from '../../src/db/index.ts';
import { userSessions, users } from '../../src/db/schema.ts';
import { getDb } from '../data/store.ts';
import { ensurePostgresSeeded } from '../lib/pg-sync.ts';
import { hashTokenSha256 } from '../lib/crypto.ts';
import {
  ROLE_TO_STAFF_PERMISSIONS,
  type StaffPermission,
  type StaffRoleCode,
} from '../modules/staff/staff.permissions.ts';
import {
  ROLE_DOCUMENT_PERMISSIONS,
  type DocumentPermission,
} from '../modules/documents/documents.permissions.ts';
import {
  ROLE_REGISTRATION_PERMISSIONS,
  type RegistrationPermission,
} from '../modules/registration/registration.permissions.ts';

export interface AuthenticatedSessionUser {
  id: string;
  employeeNumber: string;
  fullName: string;
  email: string;
  phone: string;
  officeLocation: string;
  bio: string;
  role: StaffRoleCode | 'UNCONFIGURED';
  roleTitle: string;
  departmentId: string | null;
  department: string;
  campusId: string | null;
  campus: string;
  allowedCampuses: string[];
  permissions: string[];
  documentPermissions: string[];
  registrationPermissions: string[];
  restrictedFrom: string[];
  assignedUnits?: string[];
}

export interface PortalSessionContext {
  pgUserId: number;
  uid: string;
  email: string;
  registrationNumber: string | null;
  fullName: string;
  primaryRole: string;
  accountStatus: string;
  mustChangePassword: boolean;
  passwordChangedAt: string | null;
  emailVerified: boolean;
  emailVerifiedAt: string | null;
  emailVerificationRequired: boolean;
  requiresProfileCompletion: boolean;
  mfaEnabled: boolean;
  campusId: string | null;
  departmentId: string | null;
  sessionId: string | null;
  destination: string;
}

declare global {
  namespace Express {
    interface Request {
      staffUser?: AuthenticatedSessionUser;
      portalUser?: PortalSessionContext;
    }
  }
}

export const SESSION_COOKIE_NAME = 'hitech_staff_session';
export const PORTAL_SESSION_COOKIE_NAME = 'hitech_portal_session';
export const TRUSTED_DEVICE_COOKIE_NAME = 'hitech_trusted_device';

const STAFF_SESSION_TTL_MS = 1000 * 60 * 60 * 12;

const SESSION_SECRET = (() => {
  const configured = process.env.SESSION_SECRET?.trim();
  if (process.env.NODE_ENV === 'production') {
    if (!configured) {
      throw new Error('SESSION_SECRET must be configured in production.');
    }
    if (configured.length < 32) {
      throw new Error('SESSION_SECRET must contain at least 32 characters in production.');
    }
  }
  return configured || 'hitech-college-dev-session-secret-2026';
})();

interface SessionPayload {
  userId: string;
  role: StaffRoleCode | 'UNCONFIGURED';
  iat: number;
}

function signPayload(payloadB64: string): string {
  return crypto.createHmac('sha256', SESSION_SECRET).update(payloadB64).digest('base64url');
}

export function createSessionToken(payload: SessionPayload): string {
  const b64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = signPayload(b64);
  return `${b64}.${sig}`;
}

export function verifySessionToken(token: string | undefined): SessionPayload | null {
  if (!token || !token.includes('.')) return null;
  const [b64, sig] = token.split('.', 2);
  if (!b64 || !sig) return null;
  const expected = signPayload(b64);
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const payload = JSON.parse(
      Buffer.from(b64, 'base64url').toString('utf8')
    ) as Partial<SessionPayload>;
    if (
      typeof payload.userId !== 'string' ||
      !payload.userId.trim() ||
      typeof payload.role !== 'string' ||
      !payload.role.trim() ||
      typeof payload.iat !== 'number' ||
      !Number.isFinite(payload.iat)
    ) {
      return null;
    }

    const now = Date.now();
    if (payload.iat > now + 60_000 || now - payload.iat > STAFF_SESSION_TTL_MS) {
      return null;
    }

    return payload as SessionPayload;
  } catch {
    return null;
  }
}

export function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  if (!cookieHeader) return {};
  const result: Record<string, string> = {};
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        result[key] = decodeURIComponent(val);
      } catch {
        continue;
      }
    }
  }
  return result;
}

export function isSecureCookieRequest(res: Response): boolean {
  if (process.env.NODE_ENV === 'production') return true;
  const req = res.req;
  if (!req) return false;
  if (req.secure) return true;
  const forwardedProto = String(req.headers?.['x-forwarded-proto'] ?? '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  return forwardedProto === 'https';
}

export function resolveSessionCookieOptions(res: Response): {
  httpOnly: true;
  secure: boolean;
  sameSite: 'none' | 'lax';
  path: '/';
} {
  const secure = isSecureCookieRequest(res);
  return {
    httpOnly: true,
    secure,
    sameSite: secure ? 'none' : 'lax',
    path: '/',
  };
}

export function setSessionCookie(
  res: Response,
  userId: string,
  role: StaffRoleCode | 'UNCONFIGURED'
): void {
  const token = createSessionToken({ userId, role, iat: Date.now() });
  res.cookie(SESSION_COOKIE_NAME, token, {
    ...resolveSessionCookieOptions(res),
    maxAge: STAFF_SESSION_TTL_MS,
  });
}

export function setPortalSessionCookie(
  res: Response,
  rawSessionToken: string,
  rememberMe: boolean
): void {
  res.cookie(PORTAL_SESSION_COOKIE_NAME, rawSessionToken, {
    ...resolveSessionCookieOptions(res),
    maxAge: rememberMe ? 1000 * 60 * 60 * 24 * 14 : 1000 * 60 * 60 * 12,
  });
}

export function clearSessionCookie(res: Response): void {
  const { path, sameSite, secure } = resolveSessionCookieOptions(res);
  res.clearCookie(SESSION_COOKIE_NAME, { path, sameSite, secure });
  res.clearCookie(PORTAL_SESSION_COOKIE_NAME, { path, sameSite, secure });
}

export function resolveDestinationForRole(role: string): string {
  const upper = role.toUpperCase();
  if (upper === 'STUDENT') return '/portal/student';
  if (upper === 'PARENT') return '/portal/parent';
  if (upper === 'ALUMNI' || upper === 'CONTRACTOR' || upper === 'PARTNER' || upper === 'GUEST') {
    return '/portal/campus-services';
  }
  return '/portal/staff';
}

function buildStaffSessionFromAccount(accountId: string): AuthenticatedSessionUser | null {
  const dbStore = getDb();
  const account = dbStore.staffAccounts.find(
    (s) => s.id === accountId && s.status !== 'SUSPENDED'
  );
  if (!account) return null;
  return {
    id: account.id,
    employeeNumber: account.employeeNumber,
    fullName: account.fullName,
    email: account.email,
    phone: account.phone,
    officeLocation: account.officeLocation,
    bio: account.bio,
    role: account.role,
    roleTitle: account.roleTitle,
    departmentId: account.departmentId,
    department: account.department,
    campusId: account.campusId,
    campus: account.campus,
    allowedCampuses: account.allowedCampuses,
    permissions: account.permissions,
    documentPermissions: account.documentPermissions,
    registrationPermissions: [...(ROLE_REGISTRATION_PERMISSIONS[account.role] ?? [])],
    restrictedFrom: account.restrictedFrom,
    assignedUnits: account.assignedUnits,
  };
}

export async function resolveSessionContextFromCookieHeader(
  cookieHeader: string | undefined,
  requirePortalSession = false
): Promise<{
  portalUser?: PortalSessionContext;
  staffUser?: AuthenticatedSessionUser;
}> {
  const cookies = parseCookies(cookieHeader);

  // 1. Check PostgreSQL unified portal session cookie first
  const portalToken = cookies[PORTAL_SESSION_COOKIE_NAME];
  if (portalToken && isPostgresConfigured()) {
    try {
      await ensurePostgresSeeded();
      const tokenHash = hashTokenSha256(portalToken);
      const rows = await db
        .select({
          session: userSessions,
          user: users,
        })
        .from(userSessions)
        .innerJoin(users, eq(userSessions.userId, users.id))
        .where(
          and(
            eq(userSessions.tokenHash, tokenHash),
            isNull(userSessions.revokedAt),
            gt(userSessions.expiresAt, new Date())
          )
        )
        .limit(1);

      if (rows[0] && rows[0].user.accountStatus === 'ACTIVE') {
        const { session, user } = rows[0];
        await db
          .update(userSessions)
          .set({ lastActiveAt: new Date() })
          .where(eq(userSessions.id, session.id));

        const portalUser: PortalSessionContext = {
          pgUserId: user.id,
          uid: user.uid,
          email: user.email,
          registrationNumber: user.registrationNumber,
          fullName: user.fullName,
          primaryRole: user.primaryRole,
          accountStatus: user.accountStatus,
          mustChangePassword: user.mustChangePassword,
          passwordChangedAt: user.passwordChangedAt ? user.passwordChangedAt.toISOString() : null,
          emailVerified: Boolean(user.emailVerifiedAt),
          emailVerifiedAt: user.emailVerifiedAt ? user.emailVerifiedAt.toISOString() : null,
          emailVerificationRequired: user.emailVerificationRequired,
          requiresProfileCompletion: user.requiresProfileCompletion,
          mfaEnabled: user.mfaEnabled,
          campusId: user.campusId,
          departmentId: user.departmentId,
          sessionId: session.id,
          destination: resolveDestinationForRole(user.primaryRole),
        };

        const staffUser =
          buildStaffSessionFromAccount(user.uid) ??
          (() => {
            const store = getDb();
            const matchByEmail = store.staffAccounts.find(
              (s) => s.email.toLowerCase() === user.email.toLowerCase() && s.status !== 'SUSPENDED'
            );
            if (matchByEmail) return buildStaffSessionFromAccount(matchByEmail.id);

            const roleUpper = user.primaryRole.trim().toUpperCase();
            const effectiveStaffRole = (
              roleUpper === 'SUPER_ADMIN' ? 'ADMIN' : roleUpper
            ) as StaffRoleCode;
            const rolePerms = ROLE_TO_STAFF_PERMISSIONS[effectiveStaffRole];
            if (!rolePerms) return null;

            const campus = store.campuses.find((c) => c.id === user.campusId);
            const department = store.departments.find((d) => d.id === user.departmentId);
            const roleTitle =
              effectiveStaffRole === 'ADMIN'
                ? 'Super Administrator'
                : effectiveStaffRole
                    .replace(/_/g, ' ')
                    .toLowerCase()
                    .replace(/\b\w/g, (ch) => ch.toUpperCase());

            return {
              id: user.uid,
              employeeNumber: user.registrationNumber ?? user.uid,
              fullName: user.fullName,
              email: user.email,
              phone: '',
              officeLocation: campus?.name ?? 'Nairobi Main Campus',
              bio: '',
              role: effectiveStaffRole,
              roleTitle,
              departmentId: user.departmentId ?? null,
              department: department?.name ?? 'College Administration',
              campusId: user.campusId ?? null,
              campus: campus?.name ?? 'Nairobi Main Campus',
              allowedCampuses: store.campuses.filter((c) => c.active).map((c) => c.name),
              permissions: [...rolePerms],
              documentPermissions: [...(ROLE_DOCUMENT_PERMISSIONS[effectiveStaffRole] ?? [])],
              registrationPermissions: [...(ROLE_REGISTRATION_PERMISSIONS[effectiveStaffRole] ?? [])],
              restrictedFrom: [],
            } satisfies AuthenticatedSessionUser;
          })() ??
          undefined;

        return { portalUser, staffUser };
      }
    } catch (err) {
      console.error('Portal session validation error:', err);
    }
  }

  // Strict callers must never fall back to legacy staff cookies.
  if (requirePortalSession) {
    return {};
  }

  // 2. Fallback to signed staff session cookie (for role-switcher / existing staff APIs)
  const payload = verifySessionToken(cookies[SESSION_COOKIE_NAME]);
  if (!payload) return {};

  if (payload.role === 'UNCONFIGURED') {
    const staffUser: AuthenticatedSessionUser = {
      id: 'usr-unconfigured',
      employeeNumber: 'HCA/PENDING/000',
      fullName: 'Unconfigured Staff Account',
      email: 'pending@hitech.ac.ke',
      phone: '',
      officeLocation: 'Unassigned',
      bio: 'Pending role assignment by System Administrator.',
      role: 'UNCONFIGURED',
      roleTitle: 'Unconfigured Role',
      departmentId: null,
      department: 'Unassigned',
      campusId: null,
      campus: 'Nairobi Main Campus',
      allowedCampuses: [],
      permissions: [],
      documentPermissions: [],
      registrationPermissions: [],
      restrictedFrom: ['All college operational workspaces until role is provisioned'],
    };
    return { staffUser };
  }

  const staffUser = buildStaffSessionFromAccount(payload.userId);
  if (!staffUser) {
    // Local runtime: registration-backed accounts (Parent, Student, Alumni…)
    // authenticate with the staff cookie but have no staff account record.
    // Resolve an equivalent portal context from their activated registration.
    if (!isPostgresConfigured()) {
      const registration = getDb().registrations.find(
        (r) => r.userAccountId === payload.userId || r.id === payload.userId
      );
      const role = (registration?.assignedRole ?? registration?.proposedRole ?? '')
        .trim()
        .toUpperCase();
      if (registration && registration.status === 'ACTIVATED' && role) {
        const emailVerificationRequired = Boolean(process.env.SMTP_HOST?.trim());
        const portalUser: PortalSessionContext = {
          pgUserId: 0,
          uid: payload.userId,
          email: registration.email,
          registrationNumber: registration.registrationNumber ?? null,
          fullName: registration.fullName,
          primaryRole: role,
          accountStatus: 'ACTIVE',
          mustChangePassword: Boolean(registration.mustChangePasswordOnFirstLogin),
          passwordChangedAt: null,
          emailVerified: !emailVerificationRequired,
          emailVerifiedAt: emailVerificationRequired ? null : registration.createdAt ?? null,
          emailVerificationRequired,
          requiresProfileCompletion: Boolean(registration.mustCompleteProfileOnFirstLogin),
          mfaEnabled: false,
          campusId: registration.campusId ?? null,
          departmentId: registration.departmentId ?? null,
          sessionId: null,
          destination: resolveDestinationForRole(role),
        };
        return { portalUser };
      }
    }
    return {};
  }

  let portalUser: PortalSessionContext | undefined;
  if (isPostgresConfigured()) {
    try {
      await ensurePostgresSeeded();
      const [pgUser] = await db
        .select()
        .from(users)
        .where(eq(users.email, staffUser.email.toLowerCase()))
        .limit(1);
      if (pgUser) {
        portalUser = {
          pgUserId: pgUser.id,
          uid: pgUser.uid,
          email: pgUser.email,
          registrationNumber: pgUser.registrationNumber,
          fullName: pgUser.fullName,
          primaryRole: pgUser.primaryRole,
          accountStatus: pgUser.accountStatus,
          mustChangePassword: pgUser.mustChangePassword,
          passwordChangedAt: pgUser.passwordChangedAt ? pgUser.passwordChangedAt.toISOString() : null,
          emailVerified: Boolean(pgUser.emailVerifiedAt),
          emailVerifiedAt: pgUser.emailVerifiedAt ? pgUser.emailVerifiedAt.toISOString() : null,
          emailVerificationRequired: pgUser.emailVerificationRequired,
          requiresProfileCompletion: pgUser.requiresProfileCompletion,
          mfaEnabled: pgUser.mfaEnabled,
          campusId: pgUser.campusId,
          departmentId: pgUser.departmentId,
          sessionId: null,
          destination: resolveDestinationForRole(pgUser.primaryRole),
        };
      }
    } catch {
      // Ignore PG lookup failures in fallback
    }
  } else {
    // Local (non-PostgreSQL) runtime: synthesize the portal context from the
    // staff account so downstream security gates and portal-aware handlers
    // behave identically to the PostgreSQL-backed path.
    const localRegistration = getDb().registrations.find(
      (r) =>
        r.email.toLowerCase() === staffUser.email.toLowerCase() &&
        (r.userAccountId === staffUser.id || r.collegeRecordId === staffUser.id)
    );
    portalUser = {
      pgUserId: 0,
      uid: staffUser.id,
      email: staffUser.email,
      registrationNumber: staffUser.employeeNumber || null,
      fullName: staffUser.fullName,
      primaryRole: staffUser.role,
      accountStatus: 'ACTIVE',
      mustChangePassword: Boolean(localRegistration?.mustChangePasswordOnFirstLogin),
      passwordChangedAt: null,
      emailVerified: true,
      emailVerificationRequired: false,
      emailVerifiedAt: null,
      requiresProfileCompletion: false,
      mfaEnabled: false,
      campusId: staffUser.campusId,
      departmentId: staffUser.departmentId,
      sessionId: null,
      destination: resolveDestinationForRole(staffUser.role),
    };
  }

  return { staffUser, portalUser };
}

const SECURITY_GATE_ALLOWED_PREFIXES = [
  '/health',
  '/ready',
  '/public',
  '/auth',
  '/mfa',
  '/registrations/activation',
  '/student-activation/activation',
  '/payments/mpesa',
];

export function isPathExemptFromSecurityGate(apiRelativePath: string): boolean {
  return SECURITY_GATE_ALLOWED_PREFIXES.some(
    (prefix) => apiRelativePath === prefix || apiRelativePath.startsWith(`${prefix}/`)
  );
}

export function getPortalSecurityBlock(
  portalUser: PortalSessionContext | undefined
): { code: 'PASSWORD_CHANGE_REQUIRED' | 'EMAIL_VERIFICATION_REQUIRED'; error: string } | null {
  if (!portalUser) return null;
  if (portalUser.mustChangePassword) {
    return {
      code: 'PASSWORD_CHANGE_REQUIRED',
      error: 'You must change your temporary password before accessing portal services.',
    };
  }
  if (portalUser.emailVerificationRequired && !portalUser.emailVerified) {
    return {
      code: 'EMAIL_VERIFICATION_REQUIRED',
      error: 'You must verify your registered email address before accessing portal services.',
    };
  }
  return null;
}

export async function enforceAccountSecurityGate(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  if (isPathExemptFromSecurityGate(req.path)) {
    next();
    return;
  }

  const { portalUser, staffUser } = await resolveSessionContextFromCookieHeader(req.headers.cookie);
  if (portalUser) req.portalUser = portalUser;
  if (staffUser) req.staffUser = staffUser;

  const block = getPortalSecurityBlock(portalUser);
  if (block) {
    res.status(403).json({
      success: false,
      code: block.code,
      error: block.error,
    });
    return;
  }

  next();
}

/**
 * Derives authenticated staff identity strictly from signed HttpOnly session cookie
 * or unified PostgreSQL session cookie.
 */
export async function requireAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  const { staffUser, portalUser } = await resolveSessionContextFromCookieHeader(req.headers.cookie);
  if (portalUser) req.portalUser = portalUser;

  const block = getPortalSecurityBlock(portalUser);
  const apiRelPath = req.baseUrl ? `${req.baseUrl.replace(/^\/api/, '')}${req.path}` : req.path;
  if (block && !isPathExemptFromSecurityGate(apiRelPath)) {
    res.status(403).json({
      success: false,
      code: block.code,
      error: block.error,
    });
    return;
  }

  if (!staffUser) {
    res.status(401).json({
      success: false,
      error: 'Authentication required. Please sign in to the HIGHTECH INTERNATIONAL COLLEGE Portal.',
    });
    return;
  }

  req.staffUser = staffUser;
  next();
}

/**
 * Derives any authenticated portal user (Student, Staff, Parent, Alumni, etc.)
 * from PostgreSQL session or staff session cookie.
 */
export async function requirePortalAuth(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const { staffUser, portalUser } = await resolveSessionContextFromCookieHeader(req.headers.cookie);
  if (staffUser) req.staffUser = staffUser;
  if (portalUser) req.portalUser = portalUser;

  if (!portalUser && !staffUser) {
    res.status(401).json({
      success: false,
      error: 'Authentication required. Please sign in to the HIGHTECH INTERNATIONAL COLLEGE Portal.',
    });
    return;
  }

  const block = getPortalSecurityBlock(portalUser);
  if (block && !isPathExemptFromSecurityGate(req.baseUrl ? `${req.baseUrl.replace(/^\/api/, '')}${req.path}` : req.path)) {
    res.status(403).json({
      success: false,
      code: block.code,
      error: block.error,
    });
    return;
  }

  next();
}

/**
 * Strict authentication for institutional staff portals.
 *
 * Requirements:
 * 1. A valid PostgreSQL portal session must exist.
 * 2. The portal account must be active.
 * 3. The account must map to an actual staff record.
 * 4. The portal role must match the staff record role.
 * 5. Legacy staff cookies alone must never authorize this middleware.
 */
export async function requireStaffPortalAuth(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { portalUser, staffUser } = await resolveSessionContextFromCookieHeader(
      req.headers.cookie,
      true
    );

    // Do not accept a legacy staff cookie as proof of portal authentication.
    if (!portalUser || !staffUser) {
      res.status(401).json({
        success: false,
        code: 'STAFF_PORTAL_AUTH_REQUIRED',
        error: 'Please sign in using your institutional portal account.',
      });
      return;
    }

    if (portalUser.accountStatus !== 'ACTIVE') {
      res.status(403).json({
        success: false,
        code: 'ACCOUNT_NOT_ACTIVE',
        error: 'Your institutional account is not active.',
      });
      return;
    }

    const portalRole = portalUser.primaryRole.trim().toUpperCase();
    const staffRole = staffUser.role.trim().toUpperCase();

    // Prevent a portal account from borrowing another staff role.
    if (portalRole !== staffRole) {
      res.status(403).json({
        success: false,
        code: 'STAFF_ROLE_MISMATCH',
        error: 'Your portal role does not match your staff account.',
      });
      return;
    }

    const securityBlock = getPortalSecurityBlock(portalUser);

    if (securityBlock) {
      res.status(403).json({
        success: false,
        code: securityBlock.code,
        error: securityBlock.error,
      });
      return;
    }

    req.portalUser = portalUser;
    req.staffUser = staffUser;

    next();
  } catch (error) {
    console.error('Staff portal authentication failed:', error);

    res.status(500).json({
      success: false,
      code: 'STAFF_AUTHENTICATION_ERROR',
      error: 'Unable to verify your staff portal session.',
    });
  }
}

export type PermissionMode = 'ANY' | 'ALL';

export interface PermissionOptions {
  permissions: StaffPermission[];
  mode?: PermissionMode;
}

export function requirePermission(...permissions: StaffPermission[]) {
  return requirePermissions({ permissions, mode: 'ANY' });
}

export function requirePermissions({ permissions, mode = 'ANY' }: PermissionOptions) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const user = req.staffUser;
    if (!user) {
      res.status(401).json({ success: false, error: 'Authentication required.' });
      return;
    }
    if (permissions.length === 0) {
      res.status(403).json({
        success: false,
        error: 'Access denied: no permissions configured for this route.',
      });
      return;
    }
    const allowed =
      mode === 'ALL'
        ? permissions.every((permission) => user.permissions.includes(permission))
        : permissions.some((permission) => user.permissions.includes(permission));
    if (!allowed) {
      const joiner = mode === 'ALL' ? ' and ' : ' or ';
      res.status(403).json({
        success: false,
        error: `Access denied: requires ${permissions.join(joiner)} permission.`,
      });
      return;
    }
    next();
  };
}

export function requireDocumentPermission(permission: DocumentPermission) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const user = req.staffUser;
    if (!user) {
      res.status(401).json({ success: false, error: 'Authentication required.' });
      return;
    }
    if (!user.documentPermissions.includes(permission)) {
      res.status(403).json({
        success: false,
        error: `Document permission denied: requires ${permission}.`,
      });
      return;
    }
    next();
  };
}

export function requireRegistrationPermission(permission: RegistrationPermission) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const user = req.staffUser;
    if (!user) {
      res.status(401).json({ success: false, error: 'Authentication required.' });
      return;
    }
    if (!user.registrationPermissions.includes(permission)) {
      res.status(403).json({
        success: false,
        error: `Registration permission denied: requires ${permission}.`,
      });
      return;
    }
    next();
  };
}
