import crypto from 'node:crypto';
import { eq } from 'drizzle-orm';
import { db, isPostgresConfigured } from '../../../src/db/index.ts';
import { users } from '../../../src/db/schema.ts';
import { getDb, saveDb } from '../../data/store.ts';
import {
  hashPasswordArgon2id,
  validatePasswordStrength,
} from '../../lib/crypto.ts';
import { sendEmail } from '../../lib/mailer.ts';
import { ensurePostgresSeeded } from '../../lib/pg-sync.ts';
import { notifyAdmissionDocumentReview } from './admission-notifications.service.ts';
import {
  getRegistrationRecordById,
  transitionRegistrationStatus,
} from './registration-lifecycle.service.ts';
import {
  generateStudentInvitationToken,
  hashStudentInvitationToken,
  isInvitationExpired,
  isWellFormedInvitationToken,
  safeCompareTokenHashes,
} from './student-invitation-token.service.ts';
import { renderStudentPortalInvitationEmail } from './templates/student-portal-invitation.ts';

export type StudentInvitationStatus = 'PENDING' | 'USED' | 'REVOKED' | 'EXPIRED';

export interface StoredStudentInvitation {
  id: string;
  registrationId: string;
  studentUserId: string;
  studentEmail: string;
  tokenHash: string;
  status: StudentInvitationStatus;
  expiresAt: string;
  usedAt: string | null;
  revokedAt: string | null;
  invitedBy: string;
  invitedByName: string;
  createdAt: string;
}

export interface StudentActivationAuditRecord {
  id: string;
  invitationId: string | null;
  registrationId: string;
  eventType:
    | 'INVITATION_CREATED'
    | 'INVITATION_REVOKED'
    | 'INVITATION_VALIDATED'
    | 'INVITATION_VALIDATION_FAILED'
    | 'ACCOUNT_ACTIVATED'
    | 'ACTIVATION_FAILED';
  actorType: 'STAFF' | 'STUDENT' | 'SYSTEM';
  actorId: string | null;
  ipAddress: string | null;
  userAgent: string | null;
  detail: string;
  createdAt: string;
}

interface InvitationStoreExt {
  studentPortalInvitations?: StoredStudentInvitation[];
  studentPortalActivationAudit?: StudentActivationAuditRecord[];
  activatedStudentCredentials?: Record<
    string,
    {
      email: string;
      registrationNumber: string;
      passwordHash: string;
      activatedAt: string;
    }
  >;
}

function getInvitationStore() {
  const store = getDb() as ReturnType<typeof getDb> & InvitationStoreExt;
  if (!Array.isArray(store.studentPortalInvitations)) {
    store.studentPortalInvitations = [];
  }
  if (!Array.isArray(store.studentPortalActivationAudit)) {
    store.studentPortalActivationAudit = [];
  }
  if (!store.activatedStudentCredentials || typeof store.activatedStudentCredentials !== 'object') {
    store.activatedStudentCredentials = {};
  }
  return store as ReturnType<typeof getDb> & {
    studentPortalInvitations: StoredStudentInvitation[];
    studentPortalActivationAudit: StudentActivationAuditRecord[];
    activatedStudentCredentials: Record<
      string,
      {
        email: string;
        registrationNumber: string;
        passwordHash: string;
        activatedAt: string;
      }
    >;
  };
}

function appendActivationAudit(
  entry: Omit<StudentActivationAuditRecord, 'id' | 'createdAt'>
): void {
  const store = getInvitationStore();
  store.studentPortalActivationAudit.unshift({
    ...entry,
    id: `actaud-${crypto.randomUUID().slice(0, 12)}`,
    createdAt: new Date().toISOString(),
  });
  if (store.studentPortalActivationAudit.length > 5000) {
    store.studentPortalActivationAudit.length = 5000;
  }
}

export class StudentPortalActivationError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string,
    public readonly code?: string
  ) {
    super(message);
    this.name = 'StudentPortalActivationError';
  }
}

function resolvePublicBaseUrl(originOverride?: string | null): string {
  const configured =
    process.env.APP_URL?.trim() ||
    process.env.PUBLIC_APP_URL?.trim() ||
    originOverride?.trim() ||
    'http://localhost:3000';
  return configured.replace(/\/+$/, '');
}

export async function issueStudentPortalInvitation(input: {
  registrationId: string;
  expiryHours?: number;
  baseUrl?: string | null;
  actor: { id: string; name: string; role: string };
  ipAddress?: string | null;
  userAgent?: string | null;
}): Promise<{
  invitationId: string;
  registrationId: string;
  registrationNumber: string;
  studentEmail: string;
  expiresAt: string;
  emailSent: boolean;
  emailSkipped: boolean;
  status: 'PORTAL_PENDING';
}> {
  const record = getRegistrationRecordById(input.registrationId);
  if (!record) {
    throw new StudentPortalActivationError(404, 'Registration record not found.', 'NOT_FOUND');
  }
  if (record.status === 'ENROLLED') {
    throw new StudentPortalActivationError(
      409,
      'This student is already enrolled and active.',
      'ALREADY_ENROLLED'
    );
  }
  if (record.status === 'CANCELLED') {
    throw new StudentPortalActivationError(
      409,
      'Cannot invite a cancelled registration record.',
      'CANCELLED'
    );
  }

  let generated;
  try {
    generated = generateStudentInvitationToken(input.expiryHours);
  } catch (err) {
    throw new StudentPortalActivationError(
      400,
      err instanceof Error ? err.message : 'Invalid invitation expiry.',
      'INVALID_EXPIRY'
    );
  }

  const store = getInvitationStore();
  const now = new Date().toISOString();

  // Revoke any existing pending invitations for this registration
  for (const inv of store.studentPortalInvitations) {
    if (inv.registrationId === record.id && inv.status === 'PENDING') {
      inv.status = 'REVOKED';
      inv.revokedAt = now;
      appendActivationAudit({
        invitationId: inv.id,
        registrationId: record.id,
        eventType: 'INVITATION_REVOKED',
        actorType: 'STAFF',
        actorId: input.actor.id,
        ipAddress: input.ipAddress ?? null,
        userAgent: input.userAgent ?? null,
        detail: 'Automatically revoked when a new invitation was issued.',
      });
    }
  }

  const invitation: StoredStudentInvitation = {
    id: `sinv-${crypto.randomUUID().slice(0, 12)}`,
    registrationId: record.id,
    studentUserId: record.studentUserId ?? `pending:${record.id}`,
    studentEmail: record.studentEmail,
    tokenHash: generated.tokenHash,
    status: 'PENDING',
    expiresAt: generated.expiresAt,
    usedAt: null,
    revokedAt: null,
    invitedBy: input.actor.id,
    invitedByName: input.actor.name,
    createdAt: now,
  };

  store.studentPortalInvitations.unshift(invitation);

  transitionRegistrationStatus(record.id, 'PORTAL_PENDING', input.actor, {
    action: 'PORTAL_INVITATION_SENT',
    reason: 'Student portal activation invitation issued.',
  });

  appendActivationAudit({
    invitationId: invitation.id,
    registrationId: record.id,
    eventType: 'INVITATION_CREATED',
    actorType: 'STAFF',
    actorId: input.actor.id,
    ipAddress: input.ipAddress ?? null,
    userAgent: input.userAgent ?? null,
    detail: `Invitation created (expires ${generated.expiresAt}).`,
  });
  saveDb(store);

  // Send email OUTSIDE transaction / lock — never log raw token
  const activationUrl = `${resolvePublicBaseUrl(input.baseUrl)}/activate-student?token=${encodeURIComponent(generated.rawToken)}`;
  const mail = renderStudentPortalInvitationEmail({
    studentName: record.studentName,
    registrationNumber: record.registrationNumber,
    programmeName: record.programmeName,
    activationUrl,
    expiresAtIso: generated.expiresAt,
  });

  const emailResult = await sendEmail({
    to: record.studentEmail,
    subject: mail.subject,
    text: mail.text,
    html: mail.html,
  });

  if (record.studentEmail) {
    const numericUserId =
      record.studentUserId && /^\d+$/.test(record.studentUserId)
        ? Number(record.studentUserId)
        : undefined;
    void notifyAdmissionDocumentReview({
      studentUserId: numericUserId,
      studentEmail: record.studentEmail,
      applicationId: record.applicationId,
      documentId: invitation.id,
      documentTitle: 'Student Portal Activation Invitation',
      registrationNumber: record.registrationNumber,
      action: 'APPROVED',
      comment: `Activation invitation issued for ${record.registrationNumber}.`,
      reviewerName: input.actor.name,
    });
  }

  return {
    invitationId: invitation.id,
    registrationId: record.id,
    registrationNumber: record.registrationNumber,
    studentEmail: record.studentEmail,
    expiresAt: generated.expiresAt,
    emailSent: emailResult.sent,
    emailSkipped: emailResult.skipped,
    status: 'PORTAL_PENDING',
  };
}

export function revokeStudentPortalInvitation(input: {
  registrationId: string;
  actor: { id: string; name: string; role: string };
  ipAddress?: string | null;
  userAgent?: string | null;
}): { revokedCount: number } {
  const store = getInvitationStore();
  const now = new Date().toISOString();
  let revokedCount = 0;

  for (const inv of store.studentPortalInvitations) {
    if (inv.registrationId === input.registrationId && inv.status === 'PENDING') {
      inv.status = 'REVOKED';
      inv.revokedAt = now;
      revokedCount += 1;
      appendActivationAudit({
        invitationId: inv.id,
        registrationId: input.registrationId,
        eventType: 'INVITATION_REVOKED',
        actorType: 'STAFF',
        actorId: input.actor.id,
        ipAddress: input.ipAddress ?? null,
        userAgent: input.userAgent ?? null,
        detail: `Invitation manually revoked by ${input.actor.name}.`,
      });
    }
  }
  saveDb(store);
  return { revokedCount };
}

function findInvitationByRawToken(rawToken: string): StoredStudentInvitation | null {
  if (!isWellFormedInvitationToken(rawToken)) return null;
  const candidateHash = hashStudentInvitationToken(rawToken);
  const store = getInvitationStore();

  for (const inv of store.studentPortalInvitations) {
    if (safeCompareTokenHashes(inv.tokenHash, candidateHash)) {
      return inv;
    }
  }
  return null;
}

export function validateStudentActivationToken(
  rawToken: unknown,
  meta?: { ipAddress?: string | null; userAgent?: string | null }
): {
  valid: boolean;
  expiresAt?: string;
  registrationNumber?: string;
  studentName?: string;
  reason?: string;
} {
  if (!isWellFormedInvitationToken(rawToken)) {
    return { valid: false, reason: 'This activation link is invalid or incomplete.' };
  }

  const invitation = findInvitationByRawToken(rawToken);
  if (!invitation) {
    return { valid: false, reason: 'This activation link is invalid or has already been used.' };
  }

  if (invitation.status !== 'PENDING') {
    appendActivationAudit({
      invitationId: invitation.id,
      registrationId: invitation.registrationId,
      eventType: 'INVITATION_VALIDATION_FAILED',
      actorType: 'STUDENT',
      actorId: null,
      ipAddress: meta?.ipAddress ?? null,
      userAgent: meta?.userAgent ?? null,
      detail: `Token rejected due to status ${invitation.status}.`,
    });
    saveDb(getInvitationStore());
    return {
      valid: false,
      reason:
        invitation.status === 'USED'
          ? 'This activation link has already been used.'
          : 'This activation link is no longer valid. Please request a new invitation.',
    };
  }

  if (isInvitationExpired(invitation.expiresAt)) {
    invitation.status = 'EXPIRED';
    appendActivationAudit({
      invitationId: invitation.id,
      registrationId: invitation.registrationId,
      eventType: 'INVITATION_VALIDATION_FAILED',
      actorType: 'STUDENT',
      actorId: null,
      ipAddress: meta?.ipAddress ?? null,
      userAgent: meta?.userAgent ?? null,
      detail: 'Token rejected because it has expired.',
    });
    saveDb(getInvitationStore());
    return {
      valid: false,
      reason: 'This activation link has expired. Please contact Admissions for a new link.',
    };
  }

  const record = getRegistrationRecordById(invitation.registrationId);
  if (!record || record.status === 'CANCELLED') {
    return { valid: false, reason: 'This student registration is no longer active.' };
  }

  appendActivationAudit({
    invitationId: invitation.id,
    registrationId: invitation.registrationId,
    eventType: 'INVITATION_VALIDATED',
    actorType: 'STUDENT',
    actorId: null,
    ipAddress: meta?.ipAddress ?? null,
    userAgent: meta?.userAgent ?? null,
    detail: 'Activation link verified.',
  });
  saveDb(getInvitationStore());

  return {
    valid: true,
    expiresAt: invitation.expiresAt,
    registrationNumber: record.registrationNumber,
    studentName: record.studentName,
  };
}

/**
 * Validates password strength, hashes with the existing Argon2id hasher BEFORE
 * acquiring state updates, atomically consumes the invitation token once,
 * updates the user credential record (PostgreSQL when configured + local store),
 * and transitions the registration to PORTAL_ACTIVE (never ENROLLED).
 */
export async function completeStudentPortalActivation(input: {
  token: unknown;
  password: unknown;
  confirmPassword: unknown;
  ipAddress?: string | null;
  userAgent?: string | null;
}): Promise<{
  activated: true;
  registrationNumber: string;
  status: 'PORTAL_ACTIVE';
}> {
  if (!isWellFormedInvitationToken(input.token)) {
    throw new StudentPortalActivationError(
      400,
      'This activation link is invalid or incomplete.',
      'INVALID_TOKEN'
    );
  }

  const password = typeof input.password === 'string' ? input.password : '';
  const confirmPassword = typeof input.confirmPassword === 'string' ? input.confirmPassword : '';
  if (password !== confirmPassword) {
    throw new StudentPortalActivationError(
      400,
      'Password and confirmation do not match.',
      'PASSWORD_MISMATCH'
    );
  }

  const strengthError = validatePasswordStrength(password);
  if (strengthError) {
    throw new StudentPortalActivationError(400, strengthError, 'WEAK_PASSWORD');
  }

  const invitation = findInvitationByRawToken(input.token);
  if (!invitation) {
    throw new StudentPortalActivationError(
      400,
      'This activation link is invalid or has already been used.',
      'INVALID_TOKEN'
    );
  }

  if (invitation.status !== 'PENDING') {
    throw new StudentPortalActivationError(
      409,
      invitation.status === 'USED'
        ? 'This activation link has already been used.'
        : 'This activation link is no longer valid.',
      'TOKEN_NOT_PENDING'
    );
  }

  if (isInvitationExpired(invitation.expiresAt)) {
    invitation.status = 'EXPIRED';
    saveDb(getInvitationStore());
    throw new StudentPortalActivationError(
      410,
      'This activation link has expired. Please contact Admissions for a new invitation.',
      'TOKEN_EXPIRED'
    );
  }

  const record = getRegistrationRecordById(invitation.registrationId);
  if (!record || record.status === 'CANCELLED') {
    throw new StudentPortalActivationError(
      404,
      'Registration record is not available for activation.',
      'REGISTRATION_UNAVAILABLE'
    );
  }

  // Hash password using the repository's existing Argon2id hasher BEFORE updating records
  const passwordHash = await hashPasswordArgon2id(password);
  const now = new Date().toISOString();

  // Re-check status synchronously before consuming (single-use guarantee)
  if (invitation.status !== 'PENDING') {
    throw new StudentPortalActivationError(
      409,
      'This activation link has already been consumed.',
      'TOKEN_CONSUMED'
    );
  }

  invitation.status = 'USED';
  invitation.usedAt = now;

  const store = getInvitationStore();
  store.activatedStudentCredentials[record.id] = {
    email: record.studentEmail,
    registrationNumber: record.registrationNumber,
    passwordHash,
    activatedAt: now,
  };

  // Synchronize existing PostgreSQL user account when configured
  if (isPostgresConfigured()) {
    try {
      await ensurePostgresSeeded();
      await db
        .update(users)
        .set({
          passwordHash,
          accountStatus: 'ACTIVE',
          emailVerifiedAt: new Date(),
          mustChangePassword: false,
          passwordChangedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(users.email, record.studentEmail.toLowerCase()));
    } catch (err) {
      console.warn(
        'Student activation PG user sync skipped:',
        err instanceof Error ? err.message : 'database unavailable'
      );
    }
  }

  if (record.status === 'PORTAL_PENDING' || record.status === 'ALLOCATED') {
    if (record.status === 'ALLOCATED') {
      transitionRegistrationStatus(record.id, 'PORTAL_PENDING', {
        id: record.studentUserId ?? record.id,
        name: record.studentName,
        role: 'STUDENT',
      });
    }
    transitionRegistrationStatus(
      record.id,
      'PORTAL_ACTIVE',
      {
        id: record.studentUserId ?? record.id,
        name: record.studentName,
        role: 'STUDENT',
      },
      {
        action: 'PORTAL_ACCOUNT_ACTIVATED',
        reason: 'Student set password and activated portal account.',
      }
    );
  }

  appendActivationAudit({
    invitationId: invitation.id,
    registrationId: record.id,
    eventType: 'ACCOUNT_ACTIVATED',
    actorType: 'STUDENT',
    actorId: record.studentUserId ?? record.id,
    ipAddress: input.ipAddress ?? null,
    userAgent: input.userAgent ?? null,
    detail: `Portal account activated for ${record.registrationNumber}.`,
  });
  saveDb(store);

  return {
    activated: true,
    registrationNumber: record.registrationNumber,
    status: 'PORTAL_ACTIVE',
  };
}

export function getLatestInvitationSummary(registrationId: string): Omit<
  StoredStudentInvitation,
  'tokenHash'
> | null {
  const store = getInvitationStore();
  const match = store.studentPortalInvitations.find((inv) => inv.registrationId === registrationId);
  if (!match) return null;
  const { tokenHash: _omit, ...safe } = match;
  return safe;
}

export function listActivationAudit(registrationId: string): StudentActivationAuditRecord[] {
  const store = getInvitationStore();
  return store.studentPortalActivationAudit.filter((a) => a.registrationId === registrationId);
}
