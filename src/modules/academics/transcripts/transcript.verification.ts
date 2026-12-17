import {
  computeHolderInitials,
  hashVerificationToken,
  isValidVerificationTokenSyntax,
  timingSafeTokenHashEqual,
} from '../../certification/certificates/certificate.security';
import type {
  AcademicTranscript,
  PublicTranscriptVerificationResult,
} from './transcript.types';

/**
 * SERVER-ONLY privacy-preserving transcript verification evaluator.
 * Never import from browser bundles.
 * Never returns grades, marks, GPA, unit lists, or PII.
 */
export function evaluatePublicTranscriptVerification(
  rawToken: string,
  record: (Pick<
    AcademicTranscript,
    | 'transcriptNumber'
    | 'transcriptType'
    | 'programmeName'
    | 'qualificationName'
    | 'status'
    | 'version'
    | 'issuedAt'
    | 'studentName'
  > & { verificationTokenHash: string | null }) | null | undefined
): PublicTranscriptVerificationResult {
  const cleanToken = String(rawToken ?? '').trim();
  if (!isValidVerificationTokenSyntax(cleanToken) || !record) {
    return {
      valid: false,
      status: 'NOT_FOUND',
      message: 'No matching issued transcript was found for this verification token.',
    };
  }

  const candidateHash = hashVerificationToken(cleanToken);
  if (!timingSafeTokenHashEqual(candidateHash, record.verificationTokenHash)) {
    return {
      valid: false,
      status: 'NOT_FOUND',
      message: 'No matching issued transcript was found for this verification token.',
    };
  }

  const base = {
    transcriptNumber: record.transcriptNumber,
    transcriptType: record.transcriptType,
    programmeName: record.programmeName,
    qualificationName: record.qualificationName,
    institutionName: 'HIGHTECH COLLEGE',
    version: record.version,
    issuedDate: record.issuedAt ?? null,
    holderInitials: computeHolderInitials(record.studentName),
  };

  if (record.status === 'ISSUED') {
    return {
      valid: true,
      status: 'VALID',
      ...base,
      message: 'This official academic transcript is authentic and currently valid.',
    };
  }
  if (record.status === 'REVOKED') {
    return {
      valid: false,
      status: 'REVOKED',
      ...base,
      message: 'This academic transcript has been revoked and is no longer valid.',
    };
  }
  if (record.status === 'SUPERSEDED') {
    return {
      valid: false,
      status: 'SUPERSEDED',
      ...base,
      message: 'This transcript has been superseded by a newer official version.',
    };
  }

  return {
    valid: false,
    status: 'NOT_FOUND',
    message: 'No matching issued transcript was found for this verification token.',
  };
}
