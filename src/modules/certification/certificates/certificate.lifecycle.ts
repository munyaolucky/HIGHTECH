import type { CertificateStatus } from './certificate.types';

/**
 * Authoritative certificate lifecycle state machine.
 * Revocation and replacement NEVER delete the underlying record.
 * Generated PDFs are NOT automatically issued.
 */
export const CERTIFICATE_TRANSITIONS: Record<CertificateStatus, readonly CertificateStatus[]> = {
  DRAFT: ['PENDING_APPROVAL'],
  PENDING_APPROVAL: ['APPROVED', 'DRAFT'],
  APPROVED: ['GENERATED', 'REVOKED'],
  GENERATED: ['ISSUED', 'GENERATED', 'REVOKED'],
  ISSUED: ['REVOKED', 'SUPERSEDED', 'REPLACED'],
  REVOKED: ['REPLACED'],
  SUPERSEDED: ['REPLACED'],
  REPLACED: [],
};

export function canTransitionCertificate(
  from: CertificateStatus,
  to: CertificateStatus
): boolean {
  return CERTIFICATE_TRANSITIONS[from]?.includes(to) ?? false;
}

export function assertCertificateTransition(
  from: CertificateStatus,
  to: CertificateStatus
): { ok: true } | { ok: false; message: string } {
  if (canTransitionCertificate(from, to)) {
    return { ok: true };
  }
  return {
    ok: false,
    message: `Cannot transition certificate from ${from} to ${to}.`,
  };
}

export function isCertificateDownloadable(status: CertificateStatus): boolean {
  return status === 'ISSUED';
}
