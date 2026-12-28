import crypto from 'node:crypto';
import type { PortalDatabase } from '../../../data/store.ts';
import { resolveStudentDirectory } from '../student-information.search.ts';
import {
  ensureSisSlice,
  type PublicIdCardVerification,
  type SisIdCardRecord,
} from '../student-information.types.ts';

export class SisIdCardError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
  }
}

export function issueStudentIdCard(
  store: PortalDatabase,
  input: {
    studentKey: string;
    validityMonths?: number;
    actorId: string;
    actorName: string;
  }
): SisIdCardRecord {
  const student = resolveStudentDirectory(store).find(
    (s) =>
      s.studentKey === input.studentKey ||
      s.registrationNumber.toUpperCase() === input.studentKey.toUpperCase()
  );
  if (!student) throw new SisIdCardError('Student record not found.', 404);
  if (student.status !== 'ACTIVE' && student.status !== 'ADMITTED') {
    throw new SisIdCardError(
      `ID cards can only be issued to ACTIVE or ADMITTED students (current: ${student.status}).`,
      409
    );
  }

  const slice = ensureSisSlice(store);
  const now = new Date();
  const months = Math.max(1, Math.min(60, Math.floor(input.validityMonths ?? 12)));
  const expiresAt = new Date(now);
  expiresAt.setMonth(expiresAt.getMonth() + months);

  // Revoke any previous active card for this student so only one card is valid at a time.
  for (const existing of slice.idCards) {
    if (existing.studentKey === student.studentKey && existing.status === 'ACTIVE') {
      existing.status = 'REVOKED';
      existing.revokedAt = now.toISOString();
      existing.revokedById = input.actorId;
      existing.revokeReason = 'Replaced by newly issued ID card';
    }
  }

  const seq = String(slice.idCards.length + 1).padStart(5, '0');
  const card: SisIdCardRecord = {
    id: `idc-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    cardNumber: `HIC-ID-${now.getFullYear()}-${seq}`,
    studentKey: student.studentKey,
    registrationNumber: student.registrationNumber,
    studentName: student.fullName,
    programmeName: student.programmeName,
    campusId: student.campusId,
    campusName: student.campusName,
    verificationToken: crypto.randomBytes(24).toString('base64url'),
    status: 'ACTIVE',
    issuedAt: now.toISOString(),
    expiresAt: expiresAt.toISOString(),
    issuedById: input.actorId,
    issuedByName: input.actorName,
  };

  slice.idCards.unshift(card);
  slice.auditLogs.unshift({
    id: `sisaud-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
    studentKey: student.studentKey,
    registrationNumber: student.registrationNumber,
    campusId: student.campusId,
    action: 'ID_CARD_ISSUED',
    detail: `Issued student ID card ${card.cardNumber}.`,
    actorId: input.actorId,
    actorName: input.actorName,
    createdAt: now.toISOString(),
  });

  return card;
}

export function revokeStudentIdCard(
  store: PortalDatabase,
  input: {
    cardId: string;
    reason: string;
    actorId: string;
    actorName: string;
  }
): SisIdCardRecord {
  const slice = ensureSisSlice(store);
  const card = slice.idCards.find((c) => c.id === input.cardId);
  if (!card) throw new SisIdCardError('Student ID card not found.', 404);
  if (card.status === 'REVOKED') throw new SisIdCardError('ID card is already revoked.', 409);

  const now = new Date().toISOString();
  card.status = 'REVOKED';
  card.revokedAt = now;
  card.revokedById = input.actorId;
  card.revokeReason = input.reason.trim() || 'Revoked by Academic Registry';

  slice.auditLogs.unshift({
    id: `sisaud-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
    studentKey: card.studentKey,
    registrationNumber: card.registrationNumber,
    campusId: card.campusId,
    action: 'ID_CARD_REVOKED',
    detail: `Revoked ID card ${card.cardNumber}: ${card.revokeReason}`,
    actorId: input.actorId,
    actorName: input.actorName,
    createdAt: now,
  });

  return card;
}

/**
 * Public QR verification exposes ONLY minimal validity details —
 * never national IDs, emails, phone numbers, addresses, or fee balances.
 */
export function verifyStudentIdToken(
  store: PortalDatabase,
  token: string
): PublicIdCardVerification | null {
  const cleaned = token.trim();
  if (!cleaned || cleaned.length < 16) return null;
  const slice = ensureSisSlice(store);
  const card = slice.idCards.find((c) => c.verificationToken === cleaned);
  if (!card) return null;

  const isExpired = new Date(card.expiresAt).getTime() < Date.now();
  const effectiveStatus: PublicIdCardVerification['status'] =
    card.status === 'REVOKED' ? 'REVOKED' : isExpired ? 'EXPIRED' : 'ACTIVE';

  return {
    valid: effectiveStatus === 'ACTIVE',
    status: effectiveStatus,
    college: 'HIGHTECH INTERNATIONAL COLLEGE',
    fullName: card.studentName,
    programmeName: card.programmeName,
    campusName: card.campusName,
    cardNumber: card.cardNumber,
    expiresAt: card.expiresAt,
  };
}
