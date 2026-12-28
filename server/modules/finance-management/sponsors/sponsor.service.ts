import crypto from 'node:crypto';
import { FinanceHttpError } from '../../finance/mpesa/mpesa.validation.ts';
import type {
  FinanceManagementActor,
  SponsorAuthorizationRecord,
} from '../finance-management.types.ts';

function id(prefix: string): string {
  return `${prefix}-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
}

export function validateSponsorAssignment(input: {
  existingAuthorizations: SponsorAuthorizationRecord[];
  studentRegNo: string;
  coveragePercent: number;
  verified: boolean;
}): { totalCoverageAfter: number } {
  if (!input.verified) {
    throw new FinanceHttpError(
      400,
      'A sponsor or parent account must be verified before linking it to a student fee account.'
    );
  }
  const pct = Number(input.coveragePercent);
  if (!Number.isFinite(pct) || pct <= 0 || pct > 100) {
    throw new FinanceHttpError(400, 'Sponsor coverage percentage must be between 0.01% and 100%.');
  }

  const activeTotal = input.existingAuthorizations
    .filter((item) => item.studentRegNo.toUpperCase() === input.studentRegNo.toUpperCase() && item.active)
    .reduce((sum, item) => sum + item.coveragePercent, 0);

  const totalAfter = Math.round((activeTotal + pct) * 100) / 100;
  if (totalAfter > 100) {
    throw new FinanceHttpError(
      400,
      `Combined active sponsorship (${totalAfter}%) cannot exceed 100%. Currently allocated: ${Math.round(activeTotal * 100) / 100}%.`
    );
  }

  return { totalCoverageAfter: totalAfter };
}

export function createSponsorAuthorizationRecord(input: {
  existingAuthorizations: SponsorAuthorizationRecord[];
  studentId: string;
  studentRegNo: string;
  sponsorId?: string;
  sponsorName: string;
  sponsorType: SponsorAuthorizationRecord['sponsorType'];
  relationship: string;
  coveragePercent: number;
  contactEmail?: string;
  contactPhone?: string;
  canViewInvoices?: boolean;
  canMakePayments?: boolean;
  canReceiveReceipts?: boolean;
  canViewAcademicInformation?: boolean;
  verified: boolean;
  actor: FinanceManagementActor;
}): SponsorAuthorizationRecord {
  const sponsorName = input.sponsorName.trim();
  const relationship = input.relationship.trim();
  if (sponsorName.length < 2) {
    throw new FinanceHttpError(400, 'Sponsor or guardian name is required.');
  }
  if (relationship.length < 2) {
    throw new FinanceHttpError(400, 'Relationship description is required (e.g. Parent, Guardian, HELB).');
  }

  validateSponsorAssignment({
    existingAuthorizations: input.existingAuthorizations,
    studentRegNo: input.studentRegNo,
    coveragePercent: input.coveragePercent,
    verified: input.verified,
  });

  const now = new Date().toISOString();
  // Never auto-grant academic record access simply because a sponsor or parent pays fees.
  return {
    id: id('SPAUTH'),
    studentId: input.studentId,
    studentRegNo: input.studentRegNo.toUpperCase(),
    sponsorId: input.sponsorId?.trim() || id('SPN'),
    sponsorName,
    sponsorType: input.sponsorType,
    relationship,
    coveragePercent: Math.round(Number(input.coveragePercent) * 100) / 100,
    contactEmail: input.contactEmail?.trim() || undefined,
    contactPhone: input.contactPhone?.trim() || undefined,
    canViewInvoices: Boolean(input.canViewInvoices),
    canMakePayments: input.canMakePayments !== false,
    canReceiveReceipts: input.canReceiveReceipts !== false,
    canViewAcademicInformation: input.canViewAcademicInformation === true,
    verified: true,
    active: true,
    authorizedById: input.actor.id,
    authorizedByName: input.actor.name,
    authorizedAt: now,
    createdAt: now,
    updatedAt: now,
  };
}
