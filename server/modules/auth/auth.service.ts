import crypto from 'node:crypto';
import { and, desc, eq, gt, isNull, or } from 'drizzle-orm';
import type { Request, Response } from 'express';
import { db, isPostgresConfigured } from '../../../src/db/index.ts';
import {
  authSecurityAuditLogs,
  emailVerificationTokens,
  loginEvents,
  mfaChallenges,
  notificationDeliveries,
  notifications,
  passwordRecoveryTokens,
  studentProfiles,
  trustedDevices,
  userSessions,
  users,
} from '../../../src/db/schema.ts';
import { getOrCreateUser } from '../../../src/db/users.ts';
import { adminAuth } from '../../../src/lib/firebase-admin.ts';
import { getDb, saveDb } from '../../data/store.ts';
import {
  detectDeviceLabel,
  generateNumericOtp,
  generateRandomToken,
  hashEmailVerificationCode,
  hashPasswordArgon2id,
  hashTokenSha256,
  needsPasswordHashUpgrade,
  validatePasswordStrength,
  verifyPassword,
  verifyTimingSafeHex,
} from '../../lib/crypto.ts';
import { ensurePostgresSeeded } from '../../lib/pg-sync.ts';
import { sendEmail } from '../../lib/mailer.ts';
import { isCleanNoDemoRuntime, readBootstrapAdmin, stripDemoOperationalData } from '../../lib/productionDataPolicy.ts';
import {
  TRUSTED_DEVICE_COOKIE_NAME,
  clearSessionCookie,
  parseCookies,
  resolveDestinationForRole,
  setPortalSessionCookie,
  setSessionCookie,
} from '../../middleware/auth.ts';
import { logLoginEvent, logPasswordEvent, logSessionEvent, logSensitiveDataEvent, logSecurityConfigurationEvent } from '../security/security.events.ts';
import { ROLE_DOCUMENT_PERMISSIONS } from '../documents/documents.permissions.ts';
import { ROLE_TO_STAFF_PERMISSIONS, type StaffRoleCode } from '../staff/staff.permissions.ts';

const PRIVILEGED_ROLES = new Set([
  'ADMIN',
  'PRINCIPAL',
  'FINANCE_OFFICER',
  'HR',
  'REGISTRAR',
  'EXAMINATIONS_OFFICER',
]);

export const EMAIL_OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes
export const EMAIL_OTP_COOLDOWN_MS = 60 * 1000; // 60 seconds
export const EMAIL_OTP_MAX_ATTEMPTS = 5;
export const EMAIL_OTP_WINDOW_MS = 30 * 60 * 1000;
export const EMAIL_OTP_MAX_SENDS_PER_WINDOW = 5;

export function maskEmailAddress(email: string): string {
  const [local, domain] = email.split('@');
  if (!local || !domain) return email;
  if (local.length <= 2) return `${local[0] ?? '*'}***@${domain}`;
  return `${local.slice(0, 2)}${'*'.repeat(Math.min(5, Math.max(2, local.length - 2)))}@${domain}`;
}

export class AuthHttpError extends Error {
  statusCode: number;
  code?: string;
  constructor(statusCode: number, message: string, code?: string) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

type EmailOtpTestObserver = (payload: {
  userId: number;
  email: string;
  code: string;
  expiresAt: Date;
}) => void;

let emailOtpObserver: EmailOtpTestObserver | null = null;

export function setEmailOtpObserverForTests(observer: EmailOtpTestObserver | null): void {
  emailOtpObserver = observer;
}

export function serializePortalUser(userRow: typeof users.$inferSelect) {
  return {
    uid: userRow.uid,
    email: userRow.email,
    registrationNumber: userRow.registrationNumber,
    fullName: userRow.fullName,
    primaryRole: userRow.primaryRole,
    accountStatus: userRow.accountStatus,
    mustChangePassword: userRow.mustChangePassword,
    passwordChangedAt: userRow.passwordChangedAt ? userRow.passwordChangedAt.toISOString() : null,
    emailVerified: Boolean(userRow.emailVerifiedAt),
    emailVerifiedAt: userRow.emailVerifiedAt ? userRow.emailVerifiedAt.toISOString() : null,
    emailVerificationRequired: userRow.emailVerificationRequired,
    requiresProfileCompletion: userRow.requiresProfileCompletion,
    mfaEnabled: userRow.mfaEnabled,
    campusId: userRow.campusId,
    departmentId: userRow.departmentId,
  };
}

export function resolveSecurityRedirect(userRow: typeof users.$inferSelect): string {
  if (userRow.mustChangePassword) return '/portal/change-password';
  if (userRow.emailVerificationRequired && !userRow.emailVerifiedAt) {
    return '/portal/verify-email';
  }
  if (userRow.requiresProfileCompletion) return '/portal/complete-profile';
  return resolveDestinationForRole(userRow.primaryRole);
}

async function recordSecurityAudit(params: {
  userId?: number | null;
  actorUid?: string | null;
  email: string;
  eventType: string;
  detail: string;
  req?: Request;
}) {
  await db.insert(authSecurityAuditLogs).values({
    userId: params.userId ?? null,
    actorUid: params.actorUid ?? null,
    email: params.email.toLowerCase(),
    eventType: params.eventType,
    detail: params.detail,
    ipAddress: params.req?.ip || '127.0.0.1',
    userAgent: String(params.req?.headers['user-agent'] || '').slice(0, 240),
  });
}

export async function issueFullUserSession(
  res: Response,
  userRow: typeof users.$inferSelect,
  reqMeta: { ipAddress: string; userAgent: string; rememberMe: boolean }
) {
  const rawToken = generateRandomToken('HTC-SES', 32);
  const tokenHash = hashTokenSha256(rawToken);
  const sessionId = `ses-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
  const ttlMs = reqMeta.rememberMe ? 1000 * 60 * 60 * 24 * 14 : 1000 * 60 * 60 * 12;
  const expiresAt = new Date(Date.now() + ttlMs);

  await db.insert(userSessions).values({
    id: sessionId,
    userId: userRow.id,
    tokenHash,
    deviceLabel: detectDeviceLabel(reqMeta.userAgent),
    ipAddress: reqMeta.ipAddress,
    userAgent: reqMeta.userAgent.slice(0, 240),
    rememberMe: reqMeta.rememberMe,
    expiresAt,
  });

  await db
    .update(users)
    .set({ lastLoginAt: new Date(), updatedAt: new Date() })
    .where(eq(users.id, userRow.id));

  setPortalSessionCookie(res, rawToken, reqMeta.rememberMe);

  // Also bind legacy staff cookie if account maps to a staff record
  const store = getDb();
  const matchedStaff = store.staffAccounts.find(
    (s) => s.id === userRow.uid || s.email.toLowerCase() === userRow.email.toLowerCase()
  );
  if (matchedStaff) {
    setSessionCookie(res, matchedStaff.id, matchedStaff.role);
  }

  return {
    sessionId,
    destination: resolveDestinationForRole(userRow.primaryRole),
    securityRedirect: resolveSecurityRedirect(userRow),
    mfaPolicyRecommended: PRIVILEGED_ROLES.has(userRow.primaryRole) && !userRow.mfaEnabled,
    user: serializePortalUser(userRow),
  };
}

async function createSecurityNotification(
  userId: number,
  title: string,
  message: string,
  actionUrl = '/staff/security'
) {
  const notifId = `notif-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
  await db.insert(notifications).values({
    id: notifId,
    recipientUserId: userId,
    category: 'SECURITY',
    priority: 'HIGH',
    title,
    message,
    actionUrl,
    senderName: 'HI-TECH Security & Identity',
  });
  await db.insert(notificationDeliveries).values({
    id: `ndel-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    notificationId: notifId,
    channel: 'IN_APP',
    status: 'DELIVERED',
  });
}

async function syncActivatedRegistrationIntoPg(identifier: string) {
  const store = getDb();
  const clean = identifier.trim().toLowerCase();
  const reg = store.registrations.find(
    (r) =>
      r.email.toLowerCase() === clean ||
      (r.registrationNumber && r.registrationNumber.toLowerCase() === clean)
  );
  if (!reg) return { reg, pgUser: null };
  if (reg.status !== 'ACTIVATED' || reg.portalAccessStatus !== 'ACTIVATED') {
    return { reg, pgUser: null };
  }

  const [existing] = await db
    .select()
    .from(users)
    .where(eq(users.email, reg.email.toLowerCase()))
    .limit(1);

  if (existing) return { reg, pgUser: existing };

  const [inserted] = await db
    .insert(users)
    .values({
      uid: reg.userAccountId ?? reg.id,
      email: reg.email.toLowerCase(),
      registrationNumber: reg.registrationNumber,
      fullName: reg.fullName,
      primaryRole: reg.assignedRole ?? reg.proposedRole,
      accountStatus: 'ACTIVE',
      passwordHash: reg.passwordHash ?? null,
      mustChangePassword: Boolean(reg.mustChangePasswordOnFirstLogin),
      emailVerifiedAt: null,
      emailVerificationRequired: Boolean(process.env.SMTP_HOST?.trim()),
      requiresProfileCompletion: Boolean(reg.mustCompleteProfileOnFirstLogin),
      campusId: reg.campusId,
      departmentId: reg.departmentId,
    })
    .returning();

  return { reg, pgUser: inserted };
}

async function dispatchEmailVerificationCodeInternal(
  userRow: typeof users.$inferSelect,
  req: Request | undefined,
  options: { isResend: boolean; skipCooldownIfActive?: boolean }
) {
  const now = new Date();
  const windowCutoff = new Date(now.getTime() - EMAIL_OTP_WINDOW_MS);

  const recentTokens = await db
    .select()
    .from(emailVerificationTokens)
    .where(
      and(
        eq(emailVerificationTokens.userId, userRow.id),
        gt(emailVerificationTokens.createdAt, windowCutoff)
      )
    )
    .orderBy(desc(emailVerificationTokens.createdAt));

  const latestToken = recentTokens[0];
  if (latestToken) {
    const elapsedMs = now.getTime() - latestToken.createdAt.getTime();
    if (elapsedMs < EMAIL_OTP_COOLDOWN_MS) {
      const waitSeconds = Math.ceil((EMAIL_OTP_COOLDOWN_MS - elapsedMs) / 1000);
      if (options.skipCooldownIfActive && !latestToken.usedAt && latestToken.expiresAt > now) {
        return {
          alreadyActive: true,
          email: userRow.email,
          maskedEmail: maskEmailAddress(userRow.email),
          expiresInSeconds: Math.max(1, Math.ceil((latestToken.expiresAt.getTime() - now.getTime()) / 1000)),
          cooldownSeconds: waitSeconds,
          message: 'A 6-digit verification code has already been sent to your registered email address.',
        };
      }
      throw new AuthHttpError(
        429,
        `Please wait ${waitSeconds} seconds before requesting another verification code.`,
        'OTP_COOLDOWN_ACTIVE'
      );
    }

    if (recentTokens.length >= EMAIL_OTP_MAX_SENDS_PER_WINDOW) {
      throw new AuthHttpError(
        429,
        'Too many verification code requests. Please wait 30 minutes before trying again.',
        'OTP_RATE_LIMITED'
      );
    }
  }

  // Invalidate any previous unused OTPs for this user
  await db
    .update(emailVerificationTokens)
    .set({ usedAt: now })
    .where(
      and(
        eq(emailVerificationTokens.userId, userRow.id),
        isNull(emailVerificationTokens.usedAt)
      )
    );

  const rawCode = generateNumericOtp(6);
  const codeHash = hashEmailVerificationCode(userRow.id, rawCode);
  const expiresAt = new Date(now.getTime() + EMAIL_OTP_TTL_MS);
  const nextResendCount = latestToken ? latestToken.resendCount + (options.isResend ? 1 : 0) : 0;

  await db.insert(emailVerificationTokens).values({
    userId: userRow.id,
    email: userRow.email.toLowerCase(),
    codeHash,
    expiresAt,
    attempts: 0,
    resendCount: nextResendCount,
    requestedIp: req?.ip || '127.0.0.1',
  });

  await recordSecurityAudit({
    userId: userRow.id,
    actorUid: userRow.uid,
    email: userRow.email,
    eventType: options.isResend ? 'EMAIL_OTP_RESENT' : 'EMAIL_OTP_SENT',
    detail: `Issued 6-digit email verification OTP expiring in 10 minutes (hashed at rest).`,
    req,
  });

  await createSecurityNotification(
    userRow.id,
    'Email verification code sent',
    `A 6-digit verification code valid for 10 minutes was dispatched to ${maskEmailAddress(userRow.email)}.`,
    '/portal/verify-email'
  );

  void sendEmail({
    to: userRow.email,
    subject: 'Your HI-TECH College verification code',
    text: `Hello ${userRow.fullName},\n\nYour HI-TECH College email verification code is ${rawCode}. It expires in 10 minutes.\n\nIf you did not request this code, ignore this email — your account remains unchanged.\n\nHI-TECH College Portal`,
  });

  if (emailOtpObserver) {
    emailOtpObserver({
      userId: userRow.id,
      email: userRow.email,
      code: rawCode,
      expiresAt,
    });
  }

  return {
    sent: true,
    email: userRow.email,
    maskedEmail: maskEmailAddress(userRow.email),
    expiresInSeconds: Math.round(EMAIL_OTP_TTL_MS / 1000),
    cooldownSeconds: Math.round(EMAIL_OTP_COOLDOWN_MS / 1000),
    message: `A 6-digit verification code has been sent to ${maskEmailAddress(userRow.email)}.`,
  };
}

let bootstrapClaimInProgress = false;

export const authService = {
  async getBootstrapStatus(): Promise<{
    needsSuperAdminSetup: boolean;
    hasConfiguredBootstrapEmail: boolean;
  }> {
    const hasConfiguredBootstrapEmail = Boolean(readBootstrapAdmin()?.email);
    if (!isPostgresConfigured()) {
      const store = getDb();
      const hasClaimedStaffAdmin = store.staffAccounts.some(
        (account) =>
          (account.role === 'ADMIN' || (account.role as string) === 'SUPER_ADMIN') &&
          account.status === 'ACTIVE' &&
          (Boolean(account.passwordHash) || Boolean(process.env.SEED_DEFAULT_PASSWORD))
      );
      return {
        needsSuperAdminSetup: !hasClaimedStaffAdmin,
        hasConfiguredBootstrapEmail,
      };
    }

    await ensurePostgresSeeded();
    const adminRows = await db
      .select({ id: users.id, passwordHash: users.passwordHash })
      .from(users)
      .where(
        and(
          eq(users.accountStatus, 'ACTIVE'),
          or(eq(users.primaryRole, 'ADMIN'), eq(users.primaryRole, 'SUPER_ADMIN'))
        )
      );
    const hasClaimedAdmin = adminRows.some((row) => Boolean(row.passwordHash));
    return {
      needsSuperAdminSetup: !hasClaimedAdmin,
      hasConfiguredBootstrapEmail,
    };
  },

  async bootstrapSuperAdmin(
    req: Request,
    res: Response,
    input: { fullName: string; email: string; password: string; phone?: string }
  ) {
    if (bootstrapClaimInProgress) {
      throw new AuthHttpError(409, 'Super Admin setup is already in progress. Please wait.');
    }
    bootstrapClaimInProgress = true;
    try {
      const fullName = input.fullName.trim();
      const email = input.email.trim().toLowerCase();
      const password = input.password;
      const phone = (input.phone ?? '').trim() || '+254 700 000 000';

      if (fullName.length < 3) {
        throw new AuthHttpError(400, 'Full name must be at least 3 characters.');
      }
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        throw new AuthHttpError(400, 'Please enter a valid institutional email address.');
      }
      const strengthError = validatePasswordStrength(password);
      if (strengthError) {
        throw new AuthHttpError(400, strengthError);
      }

      const status = await authService.getBootstrapStatus();
      if (!status.needsSuperAdminSetup) {
        throw new AuthHttpError(
          409,
          'Super Admin account has already been claimed. Please sign in with your credentials.',
          'BOOTSTRAP_ALREADY_CLAIMED'
        );
      }

      const passwordHash = await hashPasswordArgon2id(password);
      const now = new Date();
      const nowIso = now.toISOString();
      const store = getDb();

      if (isCleanNoDemoRuntime() && store.staffAccounts.length === 0) {
        stripDemoOperationalData(store);
      }

      const defaultCampus =
        store.campuses.find((c) => c.id === 'cmp-nairobi') ??
        store.campuses.find((c) => c.active) ??
        store.campuses[0];
      const defaultDepartment =
        store.departments.find((d) => d.id === 'dept-registry') ??
        store.departments.find((d) => d.id === 'dept-computing') ??
        store.departments[0];

      const campusId = defaultCampus?.id ?? 'cmp-nairobi';
      const campusName = defaultCampus?.name ?? 'Nairobi Main Campus';
      const departmentId = defaultDepartment?.id ?? 'dept-computing';
      const departmentName = defaultDepartment?.name ?? 'Office of the Academic Registrar';
      const adminUid = 'usr-admin-001';
      const adminRegNo = 'HCA/ADMIN/2026/001';

      const staffAdminRecord = {
        id: adminUid,
        employeeNumber: adminRegNo,
        fullName,
        email,
        phone,
        officeLocation: `${campusName} · Executive Administration Suite`,
        bio: 'Institutional Super Administrator with full governance, user provisioning, and security privileges.',
        role: 'ADMIN' as StaffRoleCode,
        roleTitle: 'Super Administrator',
        departmentId,
        department: departmentName,
        campusId,
        campus: campusName,
        allowedCampuses: store.campuses.filter((c) => c.active).map((c) => c.name),
        permissions: [...ROLE_TO_STAFF_PERMISSIONS.ADMIN],
        documentPermissions: [...ROLE_DOCUMENT_PERMISSIONS.ADMIN],
        restrictedFrom: [],
        status: 'ACTIVE' as const,
        passwordHash,
        updatedAt: nowIso,
      };

      const existingStaffIdx = store.staffAccounts.findIndex(
        (s) => s.id === adminUid || s.email.toLowerCase() === email
      );
      if (existingStaffIdx >= 0) {
        store.staffAccounts[existingStaffIdx] = staffAdminRecord;
      } else {
        store.staffAccounts.unshift(staffAdminRecord);
      }
      store.sequences.staffSeq = Math.max(1, store.sequences.staffSeq || 0);
      saveDb(store);

      if (!isPostgresConfigured()) {
        setSessionCookie(res, staffAdminRecord.id, staffAdminRecord.role);
        return {
          mfaRequired: false,
          sessionId: `legacy-${staffAdminRecord.id}`,
          destination: resolveDestinationForRole(staffAdminRecord.role),
          securityRedirect: resolveDestinationForRole(staffAdminRecord.role),
          mfaPolicyRecommended: false,
          user: {
            uid: staffAdminRecord.id,
            email: staffAdminRecord.email,
            registrationNumber: staffAdminRecord.employeeNumber,
            fullName: staffAdminRecord.fullName,
            primaryRole: staffAdminRecord.role,
            accountStatus: 'ACTIVE',
            mustChangePassword: false,
            passwordChangedAt: nowIso,
            emailVerified: true,
            emailVerifiedAt: nowIso,
            emailVerificationRequired: false,
            requiresProfileCompletion: false,
            mfaEnabled: false,
            campusId: staffAdminRecord.campusId,
            departmentId: staffAdminRecord.departmentId,
          },
        };
      }

      const [existingByEmail] = await db
        .select()
        .from(users)
        .where(or(eq(users.email, email), eq(users.uid, adminUid)))
        .limit(1);

      let adminPgRow: typeof users.$inferSelect;
      if (existingByEmail) {
        if (
          existingByEmail.passwordHash &&
          existingByEmail.primaryRole !== 'ADMIN' &&
          existingByEmail.primaryRole !== 'SUPER_ADMIN'
        ) {
          throw new AuthHttpError(
            409,
            'This email address is already registered to a non-administrator account.'
          );
        }
        const [updated] = await db
          .update(users)
          .set({
            uid: adminUid,
            email,
            registrationNumber: adminRegNo,
            fullName,
            primaryRole: 'ADMIN',
            accountStatus: 'ACTIVE',
            passwordHash,
            mustChangePassword: false,
            passwordChangedAt: now,
            emailVerifiedAt: now,
            emailVerificationRequired: false,
            requiresProfileCompletion: false,
            campusId,
            departmentId,
            updatedAt: now,
          })
          .where(eq(users.id, existingByEmail.id))
          .returning();
        adminPgRow = updated;
      } else {
        const [inserted] = await db
          .insert(users)
          .values({
            uid: adminUid,
            email,
            registrationNumber: adminRegNo,
            fullName,
            primaryRole: 'ADMIN',
            accountStatus: 'ACTIVE',
            passwordHash,
            mustChangePassword: false,
            passwordChangedAt: now,
            emailVerifiedAt: now,
            emailVerificationRequired: false,
            requiresProfileCompletion: false,
            mfaEnabled: false,
            campusId,
            departmentId,
          })
          .returning();
        adminPgRow = inserted;
      }

      await recordSecurityAudit({
        userId: adminPgRow.id,
        actorUid: adminPgRow.uid,
        email: adminPgRow.email,
        eventType: 'SUPER_ADMIN_CLAIMED',
        detail: `Initial Super Administrator (${adminRegNo}) claimed platform access with Argon2id credentials.`,
        req,
      });

      const ipAddress = req.ip || '127.0.0.1';
      const userAgent = String(req.headers['user-agent'] || '');
      await db.insert(loginEvents).values({
        userId: adminPgRow.id,
        identifier: adminPgRow.email,
        authMethod: 'PASSWORD',
        outcome: 'SUCCESS',
        ipAddress,
        deviceLabel: detectDeviceLabel(userAgent),
      });

      const sessionResult = await issueFullUserSession(res, adminPgRow, {
        ipAddress,
        userAgent,
        rememberMe: true,
      });

      return {
        mfaRequired: false,
        ...sessionResult,
      };
    } finally {
      bootstrapClaimInProgress = false;
    }
  },

  async loginWithCredentials(
    req: Request,
    res: Response,
    input: { identifier: string; password: string; rememberMe?: boolean }
  ) {
    const identifier = input.identifier.trim();
    const password = input.password;
    const ipAddress = req.ip || '127.0.0.1';
    const userAgent = req.headers['user-agent'] || '';
    const deviceLabel = detectDeviceLabel(userAgent);

    if (!identifier || !password) {
      throw new AuthHttpError(400, 'Please enter your email or registration number and password.');
    }

    if (!isPostgresConfigured()) {
      const store = getDb();
      const clean = identifier.toLowerCase();
      const staff = store.staffAccounts.find(
        (account) =>
          account.status !== 'SUSPENDED' &&
          (account.email.toLowerCase() === clean ||
            account.employeeNumber.toLowerCase() === clean)
      );
      if (!staff) {
        // Registration-backed accounts (Parent, Student, Alumni, ...) have no
        // staff account record; authenticate against their activated
        // registration record, mirroring the PostgreSQL users-table path.
        const registration = store.registrations.find(
          (r) =>
            r.email.toLowerCase() === clean ||
            (r.registrationNumber ?? '').toUpperCase() === clean.toUpperCase()
        );
        const regRole = (registration?.assignedRole ?? registration?.proposedRole ?? '')
          .trim()
          .toUpperCase();
        if (
          registration &&
          registration.status === 'ACTIVATED' &&
          registration.passwordHash &&
          regRole &&
          (await verifyPassword(password, registration.passwordHash))
        ) {
          const uid = registration.userAccountId ?? registration.id;
          setSessionCookie(res, uid, regRole as StaffRoleCode);
          const emailVerificationRequired = Boolean(process.env.SMTP_HOST?.trim());
          const mustChangePassword = Boolean(registration.mustChangePasswordOnFirstLogin);
          const destination = resolveDestinationForRole(regRole);
          return {
            sessionId: `legacy-${uid}`,
            destination,
            securityRedirect: mustChangePassword
              ? '/portal/change-password'
              : emailVerificationRequired
                ? '/portal/verify-email'
                : destination,
            mfaPolicyRecommended: false,
            user: {
              uid,
              email: registration.email,
              registrationNumber: registration.registrationNumber ?? null,
              fullName: registration.fullName,
              primaryRole: regRole,
              accountStatus: 'ACTIVE',
              mustChangePassword,
              passwordChangedAt: null,
              emailVerified: !emailVerificationRequired,
              emailVerifiedAt: emailVerificationRequired ? null : registration.createdAt ?? null,
              emailVerificationRequired,
              requiresProfileCompletion: Boolean(registration.mustCompleteProfileOnFirstLogin),
              mfaEnabled: false,
              campusId: registration.campusId ?? null,
              departmentId: registration.departmentId ?? null,
            },
          };
        }
        throw new AuthHttpError(401, 'Invalid email/registration number or password.');
      }

      let passwordValid = false;
      if (staff.passwordHash) {
        passwordValid = await verifyPassword(password, staff.passwordHash);
      } else {
        const seedPassword = process.env.SEED_DEFAULT_PASSWORD;
        passwordValid = Boolean(seedPassword && password === seedPassword);
      }
      if (!passwordValid) {
        throw new AuthHttpError(401, 'Invalid email/registration number or password.');
      }

      setSessionCookie(res, staff.id, staff.role);
      const localRegistration = store.registrations.find(
        (r) =>
          r.email.toLowerCase() === staff.email.toLowerCase() &&
          (r.userAccountId === staff.id || r.collegeRecordId === staff.id)
      );
      const mustChangePassword = Boolean(localRegistration?.mustChangePasswordOnFirstLogin);
      const destination = resolveDestinationForRole(staff.role);
      return {
        sessionId: `legacy-${staff.id}`,
        destination,
        securityRedirect: mustChangePassword ? '/portal/change-password' : destination,
        mfaPolicyRecommended: false,
        user: {
          uid: staff.id,
          email: staff.email,
          registrationNumber: staff.employeeNumber,
          fullName: staff.fullName,
          primaryRole: staff.role,
          accountStatus: 'ACTIVE',
          mustChangePassword,
          passwordChangedAt: null,
          emailVerified: true,
          emailVerifiedAt: null,
          emailVerificationRequired: false,
          requiresProfileCompletion: false,
          mfaEnabled: false,
          campusId: staff.campusId,
          departmentId: staff.departmentId,
        },
      };
    }

    await ensurePostgresSeeded();

    const cleanLower = identifier.toLowerCase();
    const cleanUpper = identifier.toUpperCase();

    // Check PostgreSQL first
    let [userRow] = await db
      .select()
      .from(users)
      .where(or(eq(users.email, cleanLower), eq(users.registrationNumber, cleanUpper)))
      .limit(1);

    if (!userRow) {
      const synced = await syncActivatedRegistrationIntoPg(identifier);
      if (synced.reg && synced.reg.status !== 'ACTIVATED') {
        await db.insert(loginEvents).values({
          identifier,
          authMethod: 'PASSWORD',
          outcome: 'BLOCKED',
          failureReason: `ACCOUNT_STATUS_${synced.reg.status}`,
          ipAddress,
          deviceLabel,
        });
        throw new AuthHttpError(
          403,
          'Your account has not been activated yet. Please complete activation using your invitation link.'
        );
      }
      if (synced.pgUser) {
        userRow = synced.pgUser;
      }
    }

    if (!userRow) {
      await db.insert(loginEvents).values({
        identifier,
        authMethod: 'PASSWORD',
        outcome: 'FAILED',
        failureReason: 'INVALID_CREDENTIALS',
        ipAddress,
        deviceLabel,
      });
      await logLoginEvent({
        actorUid: null,
        email: identifier,
        outcome: 'FAILED',
        authMethod: 'PASSWORD',
        ipAddress,
        userAgent,
        deviceLabel,
        failureReason: 'INVALID_CREDENTIALS',
      });
      throw new AuthHttpError(401, 'Invalid email/registration number or password.');
    }

    if (userRow.accountStatus !== 'ACTIVE') {
      await db.insert(loginEvents).values({
        userId: userRow.id,
        identifier,
        authMethod: 'PASSWORD',
        outcome: 'BLOCKED',
        failureReason: `ACCOUNT_${userRow.accountStatus}`,
        ipAddress,
        deviceLabel,
      });
      await logLoginEvent({
        userId: userRow.id,
        email: userRow.email,
        outcome: 'BLOCKED',
        authMethod: 'PASSWORD',
        ipAddress,
        userAgent,
        deviceLabel,
        failureReason: `ACCOUNT_${userRow.accountStatus}`,
      });
      throw new AuthHttpError(
        403,
        userRow.accountStatus === 'INVITED' || userRow.accountStatus === 'PENDING_ACTIVATION'
          ? 'Your account is pending activation. Please check your invitation link.'
          : 'This account is currently suspended or disabled. Contact Institutional Administration.'
      );
    }

    if (!(await verifyPassword(password, userRow.passwordHash))) {
      await db.insert(loginEvents).values({
        userId: userRow.id,
        identifier,
        authMethod: 'PASSWORD',
        outcome: 'FAILED',
        failureReason: 'WRONG_PASSWORD',
        ipAddress,
        deviceLabel,
      });
      await logLoginEvent({
        userId: userRow.id,
        email: userRow.email,
        outcome: 'FAILED',
        authMethod: 'PASSWORD',
        ipAddress,
        userAgent,
        deviceLabel,
        failureReason: 'WRONG_PASSWORD',
      });
      throw new AuthHttpError(401, 'Invalid email/registration number or password.');
    }

    if (needsPasswordHashUpgrade(userRow.passwordHash)) {
      const upgradedHash = await hashPasswordArgon2id(password);
      await db
        .update(users)
        .set({ passwordHash: upgradedHash, updatedAt: new Date() })
        .where(eq(users.id, userRow.id));
      const store = getDb();
      const registration = store.registrations.find(
        (r) => r.email.toLowerCase() === userRow.email.toLowerCase()
      );
      if (registration) {
        registration.passwordHash = upgradedHash;
        registration.updatedAt = new Date().toISOString();
        saveDb(store);
      }
    }

    // Check MFA & Trusted Device
    if (userRow.mfaEnabled) {
      const cookies = parseCookies(req.headers.cookie);
      const trustedToken = cookies[TRUSTED_DEVICE_COOKIE_NAME];
      let deviceTrusted = false;

      if (trustedToken) {
        const deviceHash = hashTokenSha256(trustedToken);
        const [trusted] = await db
          .select()
          .from(trustedDevices)
          .where(
            and(
              eq(trustedDevices.userId, userRow.id),
              eq(trustedDevices.deviceTokenHash, deviceHash),
              isNull(trustedDevices.revokedAt),
              gt(trustedDevices.expiresAt, new Date())
            )
          )
          .limit(1);
        if (trusted) {
          deviceTrusted = true;
          await db
            .update(trustedDevices)
            .set({ lastUsedAt: new Date() })
            .where(eq(trustedDevices.id, trusted.id));
        }
      }

      if (!deviceTrusted) {
        const challengeToken = generateRandomToken('MFA', 24);
        const challengeHash = hashTokenSha256(challengeToken);
        await db.insert(mfaChallenges).values({
          id: `mfac-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`,
          userId: userRow.id,
          challengeTokenHash: challengeHash,
          rememberMe: Boolean(input.rememberMe),
          expiresAt: new Date(Date.now() + 5 * 60 * 1000),
        });

        await db.insert(loginEvents).values({
          userId: userRow.id,
          identifier,
          authMethod: 'PASSWORD',
          outcome: 'MFA_CHALLENGE',
          ipAddress,
          deviceLabel,
        });

        await logLoginEvent({
          userId: userRow.id,
          email: userRow.email,
          outcome: 'MFA_CHALLENGE',
          authMethod: 'PASSWORD',
          ipAddress,
          userAgent,
          deviceLabel,
          failureReason: 'MFA_REQUIRED',
        });

        return {
          mfaRequired: true,
          challengeToken,
          methods: ['TOTP', 'EMAIL_OTP', 'BACKUP_CODE'],
          maskedEmail: maskEmailAddress(userRow.email),
        };
      }
    }

    await db.insert(loginEvents).values({
      userId: userRow.id,
      identifier,
      authMethod: 'PASSWORD',
      outcome: 'SUCCESS',
      ipAddress,
      deviceLabel,
    });

    await logLoginEvent({
      userId: userRow.id,
      email: userRow.email,
      outcome: 'SUCCESS',
      authMethod: 'PASSWORD',
      ipAddress,
      userAgent,
      deviceLabel,
    });

    const sessionResult = await issueFullUserSession(res, userRow, {
      ipAddress,
      userAgent,
      rememberMe: Boolean(input.rememberMe),
    });

    // If user already passed temporary password change (or was created without temp password)
    // and still needs email verification, prepare an OTP automatically unless cooldown active.
    if (!userRow.mustChangePassword && userRow.emailVerificationRequired && !userRow.emailVerifiedAt) {
      await dispatchEmailVerificationCodeInternal(userRow, req, {
        isResend: false,
        skipCooldownIfActive: true,
      }).catch(() => undefined);
    }

    return {
      mfaRequired: false,
      ...sessionResult,
    };
  },

  async loginWithFirebaseToken(req: Request, res: Response, idToken: string) {
    await ensurePostgresSeeded();

    if (!idToken) {
      throw new AuthHttpError(400, 'Missing Firebase ID token.');
    }

    let decoded;
    try {
      decoded = await adminAuth.verifyIdToken(idToken);
    } catch {
throw new AuthHttpError(401, 'Invalid or expired federated sign-in credential.');
    }

    const signInProvider = (decoded as { firebase?: { sign_in_provider?: string } }).firebase?.sign_in_provider;
    const isMicrosoft = signInProvider === 'microsoft.com';
    const providerLabel = isMicrosoft ? 'Microsoft' : 'Google';
    const authMethod = isMicrosoft ? 'MICROSOFT' : 'GOOGLE';

    const email = decoded.email;
    if (!email) {
throw new AuthHttpError(400, `${providerLabel} account did not supply a verified email address.`);
    }

    const ipAddress = req.ip || '127.0.0.1';
    const userAgent = req.headers['user-agent'] || '';
    const deviceLabel = detectDeviceLabel(userAgent);
    const verifiedFromProvider = Boolean(decoded.email_verified);

    // Link to existing institutional user if email matches, otherwise create scoped user
    const [existing] = await db
      .select()
      .from(users)
      .where(eq(users.email, email.toLowerCase()))
      .limit(1);

    const userRow =
      existing ??
      (await getOrCreateUser(decoded.uid, email, {
        fullName: decoded.name || email.split('@')[0],
        primaryRole: 'STUDENT',
        accountStatus: 'ACTIVE',
        emailVerifiedAt: verifiedFromProvider ? new Date() : null,
        emailVerificationRequired: !verifiedFromProvider,
      }));

    if (userRow.accountStatus !== 'ACTIVE') {
      throw new AuthHttpError(
        403,
        'This portal account is suspended or pending administrative activation.'
      );
    }

    await db.insert(loginEvents).values({
      userId: userRow.id,
      identifier: email,
      authMethod: decoded.firebase?.sign_in_provider === 'microsoft.com' ? 'MICROSOFT' : 'GOOGLE',
      outcome: 'SUCCESS',
      ipAddress,
      deviceLabel,
    });

    await logLoginEvent({
      userId: userRow.id,
      email,
      outcome: 'SUCCESS',
      authMethod: 'GOOGLE',
      ipAddress,
      userAgent,
      deviceLabel,
    });

    const sessionResult = await issueFullUserSession(res, userRow, {
      ipAddress,
      userAgent,
      rememberMe: false,
    });

    return {
      mfaRequired: false,
      ...sessionResult,
    };
  },

  async requestPasswordRecovery(req: Request, identifier: string) {
    await ensurePostgresSeeded();

    const clean = identifier.trim();
    if (!clean) {
      throw new AuthHttpError(400, 'Please enter your email or registration number.');
    }

    const cleanLower = clean.toLowerCase();
    const cleanUpper = clean.toUpperCase();

    const [userRow] = await db
      .select()
      .from(users)
      .where(or(eq(users.email, cleanLower), eq(users.registrationNumber, cleanUpper)))
      .limit(1);

    if (userRow && userRow.accountStatus === 'ACTIVE') {
      // Invalidate previous active recovery tokens for this user
      await db
        .update(passwordRecoveryTokens)
        .set({ usedAt: new Date() })
        .where(
          and(
            eq(passwordRecoveryTokens.userId, userRow.id),
            isNull(passwordRecoveryTokens.usedAt)
          )
        );

      const rawToken = generateRandomToken('REC', 24);
      const tokenHash = hashTokenSha256(rawToken);
      const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

      await db.insert(passwordRecoveryTokens).values({
        userId: userRow.id,
        tokenHash,
        expiresAt,
        requestedIp: req.ip || '127.0.0.1',
      });

      await recordSecurityAudit({
        userId: userRow.id,
        actorUid: userRow.uid,
        email: userRow.email,
        eventType: 'PASSWORD_RECOVERY_REQUESTED',
        detail: 'Single-use 15-minute password recovery token issued (hashed at rest).',
        req,
      });

      await createSecurityNotification(
        userRow.id,
        'Password recovery requested',
        'A password recovery link valid for 15 minutes was requested for your account. If this was not you, revoke your active sessions immediately.',
        '/staff/security'
      );

      const origin = (process.env.APP_URL || '').trim().replace(/\/+$/, '') || `${req.protocol}://${req.get('host') || 'localhost:3000'}`;
      void sendEmail({
        to: userRow.email,
        subject: 'Reset your HI-TECH College password',
        text: `Hello ${userRow.fullName},\n\nA password reset was requested for your HI-TECH College portal account. Reset your password within 15 minutes using this single-use link:\n\n${origin}/portal/reset-password?token=${rawToken}\n\nIf you did not request this, ignore this email — your password will not change.\n\nHI-TECH College Portal`,
      });
    }

    // Strict anti-enumeration response — never leaks whether account exists or raw token
    return {
      message:
        'If an active HI-TECH College portal account matches those details, a single-use 15-minute password recovery link has been dispatched.',
    };
  },

  async completePasswordRecovery(req: Request, token: string, newPassword: string) {
    await ensurePostgresSeeded();

    if (!token.trim()) {
      throw new AuthHttpError(400, 'Recovery token is required.');
    }
    const strengthErr = validatePasswordStrength(newPassword);
    if (strengthErr) {
      throw new AuthHttpError(400, strengthErr);
    }

    const tokenHash = hashTokenSha256(token);
    const [tokenRow] = await db
      .select()
      .from(passwordRecoveryTokens)
      .where(eq(passwordRecoveryTokens.tokenHash, tokenHash))
      .limit(1);

    if (!tokenRow || tokenRow.usedAt || tokenRow.expiresAt.getTime() < Date.now()) {
      throw new AuthHttpError(
        400,
        'This password recovery link is invalid, expired, or has already been used.'
      );
    }

    const newHash = await hashPasswordArgon2id(newPassword);
    const now = new Date();

    await db
      .update(passwordRecoveryTokens)
      .set({ usedAt: now })
      .where(eq(passwordRecoveryTokens.id, tokenRow.id));

    await db
      .update(users)
      .set({
        passwordHash: newHash,
        mustChangePassword: false,
        passwordChangedAt: now,
        updatedAt: now,
      })
      .where(eq(users.id, tokenRow.userId));

    // Sync to JSON registration store if applicable
    const [userRow] = await db
      .select()
      .from(users)
      .where(eq(users.id, tokenRow.userId))
      .limit(1);

    if (userRow) {
      const store = getDb();
      const reg = store.registrations.find(
        (r) => r.email.toLowerCase() === userRow.email.toLowerCase()
      );
      if (reg) {
        reg.passwordHash = newHash;
        reg.mustChangePasswordOnFirstLogin = false;
        reg.updatedAt = now.toISOString();
        saveDb(store);
      }

      // Revoke all existing sessions for security
      await db
        .update(userSessions)
        .set({ revokedAt: now })
        .where(and(eq(userSessions.userId, userRow.id), isNull(userSessions.revokedAt)));

      await db.insert(loginEvents).values({
        userId: userRow.id,
        identifier: userRow.email,
        authMethod: 'PASSWORD_RESET',
        outcome: 'SUCCESS',
        ipAddress: req.ip || '127.0.0.1',
        deviceLabel: detectDeviceLabel(req.headers['user-agent']),
      });

      await recordSecurityAudit({
        userId: userRow.id,
        actorUid: userRow.uid,
        email: userRow.email,
        eventType: 'PASSWORD_RECOVERY_COMPLETED',
        detail: 'Password updated via single-use recovery token and all existing sessions revoked.',
        req,
      });

      await logSessionEvent({
        userId: userRow.id,
        actorUid: userRow.uid,
        email: userRow.email,
        eventType: 'SESSION_REVOKED',
        description: 'All active sessions revoked after password recovery.',
        ipAddress: req.ip || '127.0.0.1',
        userAgent: String(req.headers['user-agent'] || ''),
      });

      await logPasswordEvent({
        userId: userRow.id,
        actorUid: userRow.uid,
        email: userRow.email,
        eventType: 'PASSWORD_CHANGED',
        description: 'Password updated via single-use recovery token.',
        severity: 'INFO',
        ipAddress: req.ip || '127.0.0.1',
        userAgent: String(req.headers['user-agent'] || ''),
      });

      await createSecurityNotification(
        userRow.id,
        'Password successfully reset',
        'Your HI-TECH College portal password was reset and all previous active sessions were signed out.',
        '/staff/security'
      );
    }

    return { message: 'Password updated successfully. You may now sign in with your new password.' };
  },

  async changePassword(
    pgUserId: number,
    currentSessionId: string | null,
    currentPassword: string,
    newPassword: string,
    req?: Request,
    res?: Response
  ) {
    await ensurePostgresSeeded();

    const [userRow] = await db
      .select()
      .from(users)
      .where(eq(users.id, pgUserId))
      .limit(1);
    if (!userRow) throw new AuthHttpError(404, 'User account not found.');

    if (!(await verifyPassword(currentPassword, userRow.passwordHash))) {
      await recordSecurityAudit({
        userId: userRow.id,
        actorUid: userRow.uid,
        email: userRow.email,
        eventType: 'PASSWORD_CHANGE_FAILED',
        detail: 'Rejected password change because current/temporary password did not match.',
        req,
      });
      await logPasswordEvent({
        userId: userRow.id,
        actorUid: userRow.uid,
        email: userRow.email,
        eventType: 'PASSWORD_CHANGE_FAILED',
        description: 'Rejected password change because current/temporary password did not match.',
        severity: 'HIGH',
        ipAddress: req?.ip ?? '127.0.0.1',
        userAgent: req ? String(req.headers['user-agent'] || '') : '',
      });
      throw new AuthHttpError(401, 'Current or temporary password is incorrect.');
    }

    const strengthErr = validatePasswordStrength(newPassword);
    if (strengthErr) {
      throw new AuthHttpError(400, strengthErr);
    }

    if (await verifyPassword(newPassword, userRow.passwordHash)) {
      throw new AuthHttpError(
        400,
        'Your new password must be different from your temporary or current password.'
      );
    }

    const wasFirstLoginChange = userRow.mustChangePassword;
    const newHash = await hashPasswordArgon2id(newPassword);
    const now = new Date();

    const [updatedUser] = await db
      .update(users)
      .set({
        passwordHash: newHash,
        mustChangePassword: false,
        passwordChangedAt: now,
        updatedAt: now,
      })
      .where(eq(users.id, userRow.id))
      .returning();

    // Sync to store registration if present
    const store = getDb();
    const reg = store.registrations.find(
      (r) => r.email.toLowerCase() === userRow.email.toLowerCase()
    );
    if (reg) {
      reg.passwordHash = newHash;
      reg.mustChangePasswordOnFirstLogin = false;
      reg.updatedAt = now.toISOString();
      saveDb(store);
    }

    // Revoke all old active sessions; if res is available, rotate into a clean fresh session
    await db
      .update(userSessions)
      .set({ revokedAt: now })
      .where(
        and(
          eq(userSessions.userId, userRow.id),
          isNull(userSessions.revokedAt)
        )
      );

    let rotatedSessionId = currentSessionId;
    if (res && req) {
      const rotated = await issueFullUserSession(res, updatedUser, {
        ipAddress: req.ip || '127.0.0.1',
        userAgent: String(req.headers['user-agent'] || ''),
        rememberMe: false,
      });
      rotatedSessionId = rotated.sessionId;
    } else if (currentSessionId) {
      // Keep current session active when called without HTTP response context
      await db
        .update(userSessions)
        .set({ revokedAt: null })
        .where(eq(userSessions.id, currentSessionId));
    }

    await recordSecurityAudit({
      userId: userRow.id,
      actorUid: userRow.uid,
      email: userRow.email,
      eventType: wasFirstLoginChange ? 'FIRST_LOGIN_PASSWORD_CHANGED' : 'PASSWORD_CHANGED',
      detail: wasFirstLoginChange
        ? 'Completed mandatory first-login temporary password replacement and invalidated prior sessions.'
        : 'Updated portal password and invalidated prior sessions.',
      req,
    });

    await logPasswordEvent({
      userId: userRow.id,
      actorUid: userRow.uid,
      email: userRow.email,
      eventType: wasFirstLoginChange ? 'FIRST_LOGIN_PASSWORD_CHANGED' : 'PASSWORD_CHANGED',
      description: wasFirstLoginChange
        ? 'Completed mandatory first-login temporary password replacement and invalidated prior sessions.'
        : 'Updated portal password and invalidated prior sessions.',
      severity: 'INFO',
      ipAddress: req?.ip ?? '127.0.0.1',
      userAgent: req ? String(req.headers['user-agent'] || '') : '',
    });

    await createSecurityNotification(
      userRow.id,
      'Account password changed',
      'Your HI-TECH College portal password was updated and previous active sessions were invalidated.',
      '/staff/security'
    );

    const needsEmailVerification =
      updatedUser.emailVerificationRequired && !updatedUser.emailVerifiedAt;
    if (needsEmailVerification) {
      await dispatchEmailVerificationCodeInternal(updatedUser, req, {
        isResend: false,
        skipCooldownIfActive: true,
      }).catch(() => undefined);
    }

    const nextStep = needsEmailVerification
      ? 'VERIFY_EMAIL'
      : updatedUser.requiresProfileCompletion
      ? 'COMPLETE_PROFILE'
      : 'DASHBOARD';

    return {
      message: needsEmailVerification
        ? 'Password updated. Please verify your email address using the 6-digit code sent to you.'
        : 'Password changed successfully.',
      nextStep,
      destination: resolveSecurityRedirect(updatedUser),
      requiresEmailVerification: needsEmailVerification,
      requiresProfileCompletion: updatedUser.requiresProfileCompletion,
      sessionId: rotatedSessionId,
      user: serializePortalUser(updatedUser),
    };
  },

  async sendEmailVerification(pgUserId: number, req?: Request, options?: { isResend?: boolean }) {
    await ensurePostgresSeeded();

    const [userRow] = await db
      .select()
      .from(users)
      .where(eq(users.id, pgUserId))
      .limit(1);
    if (!userRow) throw new AuthHttpError(404, 'User account not found.');

    if (userRow.emailVerifiedAt && !userRow.emailVerificationRequired) {
      return {
        alreadyVerified: true,
        email: userRow.email,
        maskedEmail: maskEmailAddress(userRow.email),
        emailVerifiedAt: userRow.emailVerifiedAt.toISOString(),
        destination: resolveSecurityRedirect(userRow),
        message: 'Your email address is already verified.',
      };
    }

    return dispatchEmailVerificationCodeInternal(userRow, req, {
      isResend: Boolean(options?.isResend),
      skipCooldownIfActive: !options?.isResend,
    });
  },

  async verifyEmailOtp(pgUserId: number, rawCode: string, req?: Request) {
    await ensurePostgresSeeded();

    const normalizedCode = rawCode.replace(/\s+/g, '');
    if (!/^\d{6}$/.test(normalizedCode)) {
      throw new AuthHttpError(400, 'Enter the 6-digit numeric verification code.');
    }

    const [userRow] = await db
      .select()
      .from(users)
      .where(eq(users.id, pgUserId))
      .limit(1);
    if (!userRow) throw new AuthHttpError(404, 'User account not found.');

    if (userRow.emailVerifiedAt && !userRow.emailVerificationRequired) {
      return {
        verified: true,
        emailVerifiedAt: userRow.emailVerifiedAt.toISOString(),
        destination: resolveSecurityRedirect(userRow),
        nextStep: userRow.requiresProfileCompletion ? 'COMPLETE_PROFILE' : 'DASHBOARD',
        user: serializePortalUser(userRow),
        message: 'Your email address is already verified.',
      };
    }

    const [latestToken] = await db
      .select()
      .from(emailVerificationTokens)
      .where(
        and(
          eq(emailVerificationTokens.userId, userRow.id),
          isNull(emailVerificationTokens.usedAt)
        )
      )
      .orderBy(desc(emailVerificationTokens.createdAt))
      .limit(1);

    if (!latestToken) {
      throw new AuthHttpError(
        400,
        'No active verification code found. Please request a new 6-digit code.',
        'OTP_NOT_FOUND'
      );
    }

    const now = new Date();
    if (latestToken.expiresAt.getTime() < now.getTime()) {
      await db
        .update(emailVerificationTokens)
        .set({ usedAt: now })
        .where(eq(emailVerificationTokens.id, latestToken.id));
      await recordSecurityAudit({
        userId: userRow.id,
        actorUid: userRow.uid,
        email: userRow.email,
        eventType: 'EMAIL_VERIFY_FAILED',
        detail: 'Verification failed because 6-digit OTP expired (10-minute window exceeded).',
        req,
      });
      throw new AuthHttpError(
        400,
        'This verification code has expired. Please resend a fresh 6-digit code.',
        'OTP_EXPIRED'
      );
    }

    if (latestToken.attempts >= EMAIL_OTP_MAX_ATTEMPTS) {
      await db
        .update(emailVerificationTokens)
        .set({ usedAt: now })
        .where(eq(emailVerificationTokens.id, latestToken.id));
      throw new AuthHttpError(
        429,
        'Too many invalid attempts for this verification code. Please resend a new 6-digit code.',
        'OTP_ATTEMPTS_EXCEEDED'
      );
    }

    const candidateHash = hashEmailVerificationCode(userRow.id, normalizedCode);
    if (!verifyTimingSafeHex(latestToken.codeHash, candidateHash)) {
      const nextAttempts = latestToken.attempts + 1;
      const lockedOut = nextAttempts >= EMAIL_OTP_MAX_ATTEMPTS;
      await db
        .update(emailVerificationTokens)
        .set({
          attempts: nextAttempts,
          ...(lockedOut ? { usedAt: now } : {}),
        })
        .where(eq(emailVerificationTokens.id, latestToken.id));

      await recordSecurityAudit({
        userId: userRow.id,
        actorUid: userRow.uid,
        email: userRow.email,
        eventType: 'EMAIL_VERIFY_FAILED',
        detail: `Invalid 6-digit email verification code entered (attempt ${nextAttempts}/${EMAIL_OTP_MAX_ATTEMPTS}).`,
        req,
      });

      if (lockedOut) {
        throw new AuthHttpError(
          429,
          'Maximum verification attempts reached. Please resend a new 6-digit code.',
          'OTP_ATTEMPTS_EXCEEDED'
        );
      }

      const remaining = EMAIL_OTP_MAX_ATTEMPTS - nextAttempts;
      throw new AuthHttpError(
        400,
        `Invalid verification code. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`,
        'OTP_INVALID'
      );
    }

    await db
      .update(emailVerificationTokens)
      .set({ usedAt: now })
      .where(eq(emailVerificationTokens.id, latestToken.id));

    const [updatedUser] = await db
      .update(users)
      .set({
        emailVerifiedAt: now,
        emailVerificationRequired: false,
        updatedAt: now,
      })
      .where(eq(users.id, userRow.id))
      .returning();

    await recordSecurityAudit({
      userId: userRow.id,
      actorUid: userRow.uid,
      email: userRow.email,
      eventType: 'EMAIL_VERIFIED',
      detail: 'Email address verified via 6-digit OTP.',
      req,
    });

    await createSecurityNotification(
      userRow.id,
      'Email address verified',
      'Your HI-TECH College email address has been verified successfully.',
      resolveDestinationForRole(userRow.primaryRole)
    );

    const nextStep = updatedUser.mustChangePassword
      ? 'CHANGE_PASSWORD'
      : updatedUser.requiresProfileCompletion
      ? 'COMPLETE_PROFILE'
      : 'DASHBOARD';

    return {
      verified: true,
      emailVerifiedAt: now.toISOString(),
      nextStep,
      destination: resolveSecurityRedirect(updatedUser),
      user: serializePortalUser(updatedUser),
      message: 'Email verified successfully. Redirecting to your portal workspace.',
    };
  },

  async getSecurityStatus(pgUserId: number) {
    await ensurePostgresSeeded();

    const [userRow] = await db
      .select()
      .from(users)
      .where(eq(users.id, pgUserId))
      .limit(1);
    if (!userRow) throw new AuthHttpError(404, 'User account not found.');

    const activeSessions = await db
      .select({ id: userSessions.id })
      .from(userSessions)
      .where(
        and(
          eq(userSessions.userId, pgUserId),
          isNull(userSessions.revokedAt),
          gt(userSessions.expiresAt, new Date())
        )
      );

    const [latestOtp] = await db
      .select()
      .from(emailVerificationTokens)
      .where(eq(emailVerificationTokens.userId, pgUserId))
      .orderBy(desc(emailVerificationTokens.createdAt))
      .limit(1);

    const nowMs = Date.now();
    const cooldownRemainingSeconds = latestOtp
      ? Math.max(0, Math.ceil((latestOtp.createdAt.getTime() + EMAIL_OTP_COOLDOWN_MS - nowMs) / 1000))
      : 0;

    return {
      ...serializePortalUser(userRow),
      maskedEmail: maskEmailAddress(userRow.email),
      destination: resolveDestinationForRole(userRow.primaryRole),
      securityRedirect: resolveSecurityRedirect(userRow),
      activeSessionsCount: activeSessions.length,
      cooldownRemainingSeconds,
      otpExpiresAt:
        latestOtp && !latestOtp.usedAt && latestOtp.expiresAt.getTime() > nowMs
          ? latestOtp.expiresAt.toISOString()
          : null,
    };
  },

  async listSecurityAuditLogs(limit = 50) {
    await ensurePostgresSeeded();
    const safeLimit = Math.min(200, Math.max(1, limit));
    const rows = await db
      .select()
      .from(authSecurityAuditLogs)
      .orderBy(desc(authSecurityAuditLogs.createdAt))
      .limit(safeLimit);

    return rows.map((row) => ({
      id: row.id,
      userId: row.userId,
      actorUid: row.actorUid,
      email: row.email,
      eventType: row.eventType,
      detail: row.detail,
      ipAddress: row.ipAddress,
      userAgent: row.userAgent,
      createdAt: row.createdAt.toISOString(),
    }));
  },

  async completeOnboardingProfile(
    pgUserId: number,
    input: { phoneNumber?: string; address?: string; fullName?: string }
  ) {
    await ensurePostgresSeeded();

    const [userRow] = await db
      .select()
      .from(users)
      .where(eq(users.id, pgUserId))
      .limit(1);
    if (!userRow) throw new AuthHttpError(404, 'User account not found.');

    if (userRow.mustChangePassword) {
      throw new AuthHttpError(
        403,
        'Change your temporary password before completing your profile.',
        'PASSWORD_CHANGE_REQUIRED'
      );
    }
    if (userRow.emailVerificationRequired && !userRow.emailVerifiedAt) {
      throw new AuthHttpError(
        403,
        'Verify your email address before completing your profile.',
        'EMAIL_VERIFICATION_REQUIRED'
      );
    }

    const now = new Date();
    await db
      .update(users)
      .set({
        fullName: input.fullName?.trim() || userRow.fullName,
        requiresProfileCompletion: false,
        updatedAt: now,
      })
      .where(eq(users.id, userRow.id));

    await db
      .update(studentProfiles)
      .set({
        phoneNumber: input.phoneNumber?.trim() || undefined,
        address: input.address?.trim() || undefined,
        profileCompleted: true,
        updatedAt: now,
      })
      .where(eq(studentProfiles.userId, userRow.id));

    return { completed: true };
  },

  async logoutSession(sessionId: string | null, res: Response) {
    if (sessionId) {
      await db
        .update(userSessions)
        .set({ revokedAt: new Date() })
        .where(eq(userSessions.id, sessionId));
    }
    clearSessionCookie(res);
  },

  async logoutAllSessions(pgUserId: number, res: Response) {
    await db
      .update(userSessions)
      .set({ revokedAt: new Date() })
      .where(and(eq(userSessions.userId, pgUserId), isNull(userSessions.revokedAt)));
    clearSessionCookie(res);
  },

  getStaffRoleCodes(): StaffRoleCode[] {
    return [
      'ADMIN',
      'PRINCIPAL',
      'REGISTRAR',
      'FINANCE_OFFICER',
      'HR',
      'LECTURER',
      'LIBRARIAN',
      'IT_SUPPORT',
      'HOD',
      'ADMISSIONS_OFFICER',
      'EXAMINATIONS_OFFICER',
      'QUALITY_ASSURANCE',
      'STUDENT_AFFAIRS',
      'HOSTEL_OFFICER',
      'ICT_TECHNICIAN',
      'PROCUREMENT_OFFICER',
      'STORES_OFFICER',
      'COMMUNICATIONS_OFFICER',
      'RECEPTIONIST',
      'SECURITY_OFFICER',
      'TRANSPORT_OFFICER',
    ];
  },
};
