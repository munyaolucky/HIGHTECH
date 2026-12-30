import crypto from 'node:crypto';
import type { PortalDatabase } from '../../data/store.ts';
import { validateEmailAddress } from './admissions.validation.ts';
import {
  DEFAULT_INVITATION_EXPIRY_HOURS,
  generateStudentInvitationToken,
  hashStudentInvitationToken,
  isInvitationExpired,
  isWellFormedInvitationToken,
  safeCompareTokenHashes,
} from './student-invitation-token.service.ts';

export type ApplicantInvitationStatus =
  | 'CREATED'
  | 'SENT'
  | 'OPENED'
  | 'APPLICATION_STARTED'
  | 'ACCEPTED'
  | 'EXPIRED'
  | 'CANCELLED';

export interface ApplicantInvitationRecord {
  id: string;
  reference: string;
  fullName: string;
  email: string;
  phone: string;
  programmeName: string;
  intakeName: string;
  campusName: string;
  message: string | null;
  tokenHash: string;
  status: ApplicantInvitationStatus;
  expiresAt: string;
  createdById: string;
  createdByName: string;
  createdAt: string;
  sentAt: string | null;
  openedAt: string | null;
  acceptedAt: string | null;
  cancelledAt: string | null;
  cancellationReason: string | null;
  updatedAt: string;
}

export interface ApplicantInvitationDto {
  id: string;
  reference: string;
  fullName: string;
  email: string;
  phone: string;
  programmeName: string;
  intakeName: string;
  campusName: string;
  message: string | null;
  status: ApplicantInvitationStatus;
  expiresAt: string;
  createdByName: string;
  createdAt: string;
  sentAt: string | null;
  openedAt: string | null;
  acceptedAt: string | null;
  cancelledAt: string | null;
  cancellationReason: string | null;
  updatedAt: string;
}

export interface ApplicantInvitationAuditEntry {
  id: string;
  invitationId: string;
  actorId: string;
  actorName: string;
  action: string;
  fromStatus: ApplicantInvitationStatus | null;
  toStatus: ApplicantInvitationStatus | null;
  reason: string | null;
  createdAt: string;
}

export interface InvitationActor {
  id: string;
  fullName: string;
}

const ALLOWED_TRANSITIONS: Record<ApplicantInvitationStatus, readonly ApplicantInvitationStatus[]> = {
  CREATED: ['SENT', 'CANCELLED', 'EXPIRED'],
  SENT: ['OPENED', 'EXPIRED', 'CANCELLED'],
  OPENED: ['APPLICATION_STARTED', 'ACCEPTED', 'EXPIRED', 'CANCELLED'],
  APPLICATION_STARTED: ['ACCEPTED', 'EXPIRED', 'CANCELLED'],
  ACCEPTED: [],
  EXPIRED: [],
  CANCELLED: [],
};

const KENYAN_PHONE_RE = /^(\+254|254|0)[17]\d{8}$/;

export function canTransitionApplicantInvitation(
  from: ApplicantInvitationStatus,
  to: ApplicantInvitationStatus,
): boolean {
  return ALLOWED_TRANSITIONS[from]?.includes(to) ?? false;
}

export function assertApplicantInvitationTransition(
  from: ApplicantInvitationStatus,
  to: ApplicantInvitationStatus,
): void {
  if (!canTransitionApplicantInvitation(from, to)) {
    throw new Error(`Invalid applicant invitation status transition: ${from} -> ${to}`);
  }
}

export function validateKenyanMobile(raw: string): string {
  const compact = String(raw || '').trim().replace(/[\s-]/g, '');
  if (!KENYAN_PHONE_RE.test(compact)) {
    throw new Error('Enter a valid Kenyan mobile number (e.g., 07XXXXXXXX or +2547XXXXXXXX).');
  }
  return compact;
}

export function buildInvitationFragmentUrl(baseApplyUrl: string, rawToken: string): string {
  const cleanBase = baseApplyUrl.replace(/#.*$/, '').replace(/\?.*$/, '');
  return `${cleanBase}#invitation=${encodeURIComponent(rawToken)}`;
}

function ensureInvitationSlices(db: PortalDatabase): {
  invitations: ApplicantInvitationRecord[];
  auditLogs: ApplicantInvitationAuditEntry[];
} {
  if (!Array.isArray(db.applicantInvitations)) {
    db.applicantInvitations = [];
  }
  if (!Array.isArray(db.applicantInvitationAuditLogs)) {
    db.applicantInvitationAuditLogs = [];
  }
  return {
    invitations: db.applicantInvitations,
    auditLogs: db.applicantInvitationAuditLogs,
  };
}

function toInvitationDto(record: ApplicantInvitationRecord): ApplicantInvitationDto {
  return {
    id: record.id,
    reference: record.reference,
    fullName: record.fullName,
    email: record.email,
    phone: record.phone,
    programmeName: record.programmeName,
    intakeName: record.intakeName,
    campusName: record.campusName,
    message: record.message,
    status: record.status,
    expiresAt: record.expiresAt,
    createdByName: record.createdByName,
    createdAt: record.createdAt,
    sentAt: record.sentAt,
    openedAt: record.openedAt,
    acceptedAt: record.acceptedAt,
    cancelledAt: record.cancelledAt,
    cancellationReason: record.cancellationReason,
    updatedAt: record.updatedAt,
  };
}

function appendAudit(
  auditLogs: ApplicantInvitationAuditEntry[],
  entry: Omit<ApplicantInvitationAuditEntry, 'id' | 'createdAt'>,
): void {
  auditLogs.unshift({
    id: `aia-${crypto.randomUUID().slice(0, 10)}`,
    ...entry,
    createdAt: new Date().toISOString(),
  });
  if (auditLogs.length > 500) {
    auditLogs.length = 500;
  }
}

function syncExpiredStatus(
  record: ApplicantInvitationRecord,
  auditLogs: ApplicantInvitationAuditEntry[],
  nowMs = Date.now(),
): void {
  if (
    (record.status === 'CREATED' ||
      record.status === 'SENT' ||
      record.status === 'OPENED' ||
      record.status === 'APPLICATION_STARTED') &&
    isInvitationExpired(record.expiresAt, nowMs)
  ) {
    const previous = record.status;
    record.status = 'EXPIRED';
    record.updatedAt = new Date(nowMs).toISOString();
    appendAudit(auditLogs, {
      invitationId: record.id,
      actorId: 'system',
      actorName: 'System',
      action: 'INVITATION_EXPIRED',
      fromStatus: previous,
      toStatus: 'EXPIRED',
      reason: 'Invitation passed its expiry timestamp.',
    });
  }
}

export function listApplicantInvitations(
  db: PortalDatabase,
  filters: { status?: string; search?: string } = {},
) {
  const { invitations, auditLogs } = ensureInvitationSlices(db);
  const nowMs = Date.now();
  for (const record of invitations) {
    syncExpiredStatus(record, auditLogs, nowMs);
  }

  const summary = {
    total: invitations.length,
    sent: invitations.filter((i) => i.status === 'SENT' || i.status === 'CREATED').length,
    opened: invitations.filter((i) => i.status === 'OPENED' || i.status === 'APPLICATION_STARTED').length,
    accepted: invitations.filter((i) => i.status === 'ACCEPTED').length,
    expiredOrCancelled: invitations.filter((i) => i.status === 'EXPIRED' || i.status === 'CANCELLED').length,
  };

  const statusFilter = (filters.status || 'ALL').trim().toUpperCase();
  const q = (filters.search || '').trim().toLowerCase();

  const items = invitations
    .filter((item) => {
      if (statusFilter !== 'ALL' && item.status !== statusFilter) return false;
      if (!q) return true;
      return (
        item.fullName.toLowerCase().includes(q) ||
        item.email.toLowerCase().includes(q) ||
        item.reference.toLowerCase().includes(q) ||
        item.programmeName.toLowerCase().includes(q) ||
        item.intakeName.toLowerCase().includes(q)
      );
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map(toInvitationDto);

  return { items, summary };
}

export function createApplicantInvitation(
  db: PortalDatabase,
  input: Record<string, unknown>,
  actor: InvitationActor,
  baseApplyUrl: string,
): { ok: true; invitation: ApplicantInvitationDto; invitationUrl: string } | { ok: false; status: number; error: string } {
  let fullName = '';
  let email = '';
  let phone = '';
  let programmeName = '';
  let intakeName = '';
  let campusName = 'Main Campus';
  let message: string | null = null;
  let expiryHours = DEFAULT_INVITATION_EXPIRY_HOURS;

  try {
    fullName = String(input.fullName ?? '').trim().slice(0, 160);
    if (!fullName) throw new Error('Full name is required.');
    email = validateEmailAddress(String(input.email ?? ''));
    phone = validateKenyanMobile(String(input.phone ?? ''));
    programmeName = String(input.programmeName ?? '').trim().slice(0, 160);
    if (!programmeName) throw new Error('Target programme is required.');
    intakeName = String(input.intakeName ?? '').trim().slice(0, 100);
    if (!intakeName) throw new Error('Target intake is required.');
    const campusRaw = String(input.campusName ?? '').trim().slice(0, 120);
    if (campusRaw) campusName = campusRaw;
    const msgRaw = String(input.message ?? '').trim().slice(0, 600);
    message = msgRaw || null;
    if (input.expiryHours !== undefined && input.expiryHours !== null && input.expiryHours !== '') {
      expiryHours = Number(input.expiryHours);
    }
  } catch (err) {
    return { ok: false, status: 400, error: err instanceof Error ? err.message : 'Invalid invitation details.' };
  }

  const { invitations, auditLogs } = ensureInvitationSlices(db);
  const nowMs = Date.now();
  for (const existing of invitations) {
    syncExpiredStatus(existing, auditLogs, nowMs);
  }

  const duplicate = invitations.find(
    (item) =>
      item.email.toLowerCase() === email &&
      item.programmeName.toLowerCase() === programmeName.toLowerCase() &&
      item.intakeName.toLowerCase() === intakeName.toLowerCase() &&
      (item.status === 'CREATED' || item.status === 'SENT' || item.status === 'OPENED' || item.status === 'APPLICATION_STARTED'),
  );
  if (duplicate) {
    return {
      ok: false,
      status: 409,
      error: `An active invitation already exists for this applicant (${duplicate.reference}). Use Resend to issue a new link.`,
    };
  }

  let generated;
  try {
    generated = generateStudentInvitationToken(expiryHours, nowMs);
  } catch (err) {
    return { ok: false, status: 400, error: err instanceof Error ? err.message : 'Invalid expiry hours.' };
  }

  const nowIso = new Date(nowMs).toISOString();
  const year = new Date(nowMs).getUTCFullYear();
  const seq = String(invitations.length + 1).padStart(4, '0');
  const record: ApplicantInvitationRecord = {
    id: `inv-${crypto.randomUUID().slice(0, 10)}`,
    reference: `INV-${year}-${seq}`,
    fullName,
    email,
    phone,
    programmeName,
    intakeName,
    campusName,
    message,
    tokenHash: generated.tokenHash,
    status: 'SENT',
    expiresAt: generated.expiresAt,
    createdById: actor.id,
    createdByName: actor.fullName,
    createdAt: nowIso,
    sentAt: nowIso,
    openedAt: null,
    acceptedAt: null,
    cancelledAt: null,
    cancellationReason: null,
    updatedAt: nowIso,
  };

  invitations.unshift(record);
  appendAudit(auditLogs, {
    invitationId: record.id,
    actorId: actor.id,
    actorName: actor.fullName,
    action: 'INVITATION_CREATED_AND_SENT',
    fromStatus: 'CREATED',
    toStatus: 'SENT',
    reason: null,
  });

  return {
    ok: true,
    invitation: toInvitationDto(record),
    invitationUrl: buildInvitationFragmentUrl(baseApplyUrl, generated.rawToken),
  };
}

export function inspectApplicantInvitation(
  db: PortalDatabase,
  rawToken: unknown,
):
  | {
      ok: true;
      data: {
        reference: string;
        fullName: string;
        email: string;
        programmeName: string;
        intakeName: string;
        campusName: string;
        message: string | null;
        expiresAt: string;
        status: ApplicantInvitationStatus;
      };
    }
  | { ok: false; status: number; error: string } {
  if (!isWellFormedInvitationToken(rawToken)) {
    return { ok: false, status: 400, error: 'Invalid invitation token format.' };
  }

  const candidateHash = hashStudentInvitationToken(rawToken);
  const { invitations, auditLogs } = ensureInvitationSlices(db);
  const match = invitations.find((item) => safeCompareTokenHashes(item.tokenHash, candidateHash));
  if (!match) {
    return { ok: false, status: 404, error: 'Invitation not found.' };
  }

  syncExpiredStatus(match, auditLogs);
  if (match.status === 'EXPIRED') {
    return { ok: false, status: 410, error: 'This invitation has expired.' };
  }
  if (match.status === 'CANCELLED') {
    return { ok: false, status: 410, error: 'This invitation has been cancelled.' };
  }
  if (match.status === 'ACCEPTED') {
    return { ok: false, status: 409, error: 'This invitation has already been used for an application.' };
  }

  if (match.status === 'SENT') {
    assertApplicantInvitationTransition('SENT', 'OPENED');
    const nowIso = new Date().toISOString();
    match.status = 'OPENED';
    match.openedAt = nowIso;
    match.updatedAt = nowIso;
    appendAudit(auditLogs, {
      invitationId: match.id,
      actorId: 'applicant',
      actorName: match.fullName,
      action: 'INVITATION_OPENED',
      fromStatus: 'SENT',
      toStatus: 'OPENED',
      reason: null,
    });
  }

  return {
    ok: true,
    data: {
      reference: match.reference,
      fullName: match.fullName,
      email: match.email,
      programmeName: match.programmeName,
      intakeName: match.intakeName,
      campusName: match.campusName,
      message: match.message,
      expiresAt: match.expiresAt,
      status: match.status,
    },
  };
}

export function resendApplicantInvitation(
  db: PortalDatabase,
  invitationId: string,
  expiryHoursRaw: unknown,
  actor: InvitationActor,
  baseApplyUrl: string,
): { ok: true; invitation: ApplicantInvitationDto; invitationUrl: string } | { ok: false; status: number; error: string } {
  const { invitations, auditLogs } = ensureInvitationSlices(db);
  const record = invitations.find((item) => item.id === invitationId);
  if (!record) {
    return { ok: false, status: 404, error: 'Invitation not found.' };
  }

  if (record.status === 'ACCEPTED' || record.status === 'CANCELLED') {
    return { ok: false, status: 409, error: `Cannot resend an invitation with status ${record.status}.` };
  }

  const expiryHours =
    expiryHoursRaw !== undefined && expiryHoursRaw !== null && expiryHoursRaw !== ''
      ? Number(expiryHoursRaw)
      : DEFAULT_INVITATION_EXPIRY_HOURS;

  let generated;
  try {
    generated = generateStudentInvitationToken(expiryHours);
  } catch (err) {
    return { ok: false, status: 400, error: err instanceof Error ? err.message : 'Invalid expiry hours.' };
  }

  const previous = record.status;
  const nowIso = new Date().toISOString();
  record.tokenHash = generated.tokenHash;
  record.expiresAt = generated.expiresAt;
  record.status = 'SENT';
  record.sentAt = nowIso;
  record.updatedAt = nowIso;

  appendAudit(auditLogs, {
    invitationId: record.id,
    actorId: actor.id,
    actorName: actor.fullName,
    action: 'INVITATION_RESENT',
    fromStatus: previous,
    toStatus: 'SENT',
    reason: 'Rotated invitation token and extended expiry.',
  });

  return {
    ok: true,
    invitation: toInvitationDto(record),
    invitationUrl: buildInvitationFragmentUrl(baseApplyUrl, generated.rawToken),
  };
}

export function cancelApplicantInvitation(
  db: PortalDatabase,
  invitationId: string,
  reasonRaw: unknown,
  actor: InvitationActor,
): { ok: true; invitation: ApplicantInvitationDto } | { ok: false; status: number; error: string } {
  const { invitations, auditLogs } = ensureInvitationSlices(db);
  const record = invitations.find((item) => item.id === invitationId);
  if (!record) {
    return { ok: false, status: 404, error: 'Invitation not found.' };
  }

  if (!canTransitionApplicantInvitation(record.status, 'CANCELLED')) {
    return {
      ok: false,
      status: 409,
      error: `Cannot cancel an invitation with status ${record.status}.`,
    };
  }

  const reason = String(reasonRaw ?? '').trim().slice(0, 400) || 'Cancelled by admissions staff.';
  const previous = record.status;
  const nowIso = new Date().toISOString();
  record.status = 'CANCELLED';
  record.cancelledAt = nowIso;
  record.cancellationReason = reason;
  record.updatedAt = nowIso;

  appendAudit(auditLogs, {
    invitationId: record.id,
    actorId: actor.id,
    actorName: actor.fullName,
    action: 'INVITATION_CANCELLED',
    fromStatus: previous,
    toStatus: 'CANCELLED',
    reason,
  });

  return {
    ok: true,
    invitation: toInvitationDto(record),
  };
}

export function markApplicantInvitationAccepted(
  db: PortalDatabase,
  rawToken: unknown,
  applicantEmail: string,
): { ok: true; invitationId: string } | { ok: false; status: number; error: string } {
  if (!isWellFormedInvitationToken(rawToken)) {
    return { ok: false, status: 400, error: 'Invalid invitation token format.' };
  }
  const candidateHash = hashStudentInvitationToken(rawToken);
  const { invitations, auditLogs } = ensureInvitationSlices(db);
  const match = invitations.find((item) => safeCompareTokenHashes(item.tokenHash, candidateHash));
  if (!match) {
    return { ok: false, status: 404, error: 'Invitation not found.' };
  }

  syncExpiredStatus(match, auditLogs);
  if (match.status === 'EXPIRED' || match.status === 'CANCELLED') {
    return { ok: false, status: 410, error: `Invitation is ${match.status.toLowerCase()}.` };
  }
  if (match.status === 'ACCEPTED') {
    return { ok: false, status: 409, error: 'Invitation has already been used.' };
  }
  if (match.email.toLowerCase() !== applicantEmail.trim().toLowerCase()) {
    return { ok: false, status: 403, error: 'The application email does not match the invitation.' };
  }

  if (match.status === 'SENT') {
    match.status = 'OPENED';
    match.openedAt = new Date().toISOString();
  }
  assertApplicantInvitationTransition(match.status, 'ACCEPTED');

  const previous = match.status;
  const nowIso = new Date().toISOString();
  match.status = 'ACCEPTED';
  match.acceptedAt = nowIso;
  match.updatedAt = nowIso;
  appendAudit(auditLogs, {
    invitationId: match.id,
    actorId: 'applicant',
    actorName: match.fullName,
    action: 'INVITATION_ACCEPTED',
    fromStatus: previous,
    toStatus: 'ACCEPTED',
    reason: 'Linked to submitted application.',
  });

  return { ok: true, invitationId: match.id };
}
