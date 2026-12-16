import {
  computeHolderInitials,
  hashVerificationToken,
  isValidVerificationTokenSyntax,
  timingSafeTokenHashEqual,
} from './certificate.security';
import type {
  CertificateRecord,
  PublicCertificateVerificationResult,
} from './certificate.types';

/**
 * SERVER-ONLY verification evaluator.
 * Never import from browser bundles.
 */
export function normalizeVerificationToken(raw: string): string | null {
  const trimmed = String(raw ?? '').trim();
  if (!isValidVerificationTokenSyntax(trimmed)) return null;
  return trimmed;
}

export function evaluatePublicCertificateVerification(
  rawToken: string,
  record: (Pick<
    CertificateRecord,
    | 'certificateNumber'
    | 'certificateType'
    | 'qualificationName'
    | 'awardingBodyName'
    | 'awardClassification'
    | 'status'
    | 'issuedAt'
    | 'issueDate'
    | 'revokedAt'
    | 'studentName'
  > & { verificationTokenHash: string | null }) | null | undefined
): PublicCertificateVerificationResult {
  const cleanToken = normalizeVerificationToken(rawToken);
  if (!cleanToken || !record) {
    return {
      valid: false,
      status: 'NOT_FOUND',
      message: 'No matching issued certificate was found for this verification token.',
    };
  }

  const candidateHash = hashVerificationToken(cleanToken);
  if (!timingSafeTokenHashEqual(candidateHash, record.verificationTokenHash)) {
    return {
      valid: false,
      status: 'NOT_FOUND',
      message: 'No matching issued certificate was found for this verification token.',
    };
  }

  const issuedDate = record.issuedAt || record.issueDate || null;
  const basePayload = {
    certificateNumber: record.certificateNumber,
    certificateType: record.certificateType,
    qualificationName: record.qualificationName,
    awardingBodyName: record.awardingBodyName ?? 'HI-TECH College of Accountancy & Technology',
    awardClassification: record.awardClassification ?? null,
    institutionName: 'HI-TECH College',
    issuedDate,
    holderInitials: computeHolderInitials(record.studentName),
  };

  if (record.status === 'ISSUED') {
    return {
      valid: true,
      status: 'VALID',
      ...basePayload,
      message: 'This certificate is authentic and currently valid in the HI-TECH College registry.',
    };
  }

  if (record.status === 'REVOKED') {
    return {
      valid: false,
      status: 'REVOKED',
      ...basePayload,
      revokedDate: record.revokedAt ?? null,
      message: 'This certificate has been revoked by HI-TECH College and is no longer valid.',
    };
  }

  if (record.status === 'SUPERSEDED' || record.status === 'REPLACED') {
    return {
      valid: false,
      status: 'SUPERSEDED',
      ...basePayload,
      message: 'This certificate has been superseded by an officially reissued replacement.',
    };
  }

  return {
    valid: false,
    status: 'NOT_FOUND',
    message: 'No matching issued certificate was found for this verification token.',
  };
}
