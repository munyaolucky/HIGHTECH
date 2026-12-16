import {
  OFFICIAL_RESULT_STATUSES,
  type TranscriptType,
  type TranscriptUnitSnapshot,
} from './transcript.types';

export interface TranscriptEligibilityInput {
  transcriptType: TranscriptType;
  units: ReadonlyArray<Pick<TranscriptUnitSnapshot, 'unitCode' | 'resultStatus'>>;
  programmeCompletionApproved: boolean;
  hasActiveMalpracticeHold?: boolean;
}

export interface TranscriptEligibilityResult {
  eligible: boolean;
  reasons: string[];
  unapprovedUnitCodes: string[];
  approvedUnitCount: number;
}

/**
 * Enforces that ONLY APPROVED/PUBLISHED results may appear on official transcripts,
 * and FINAL transcripts require approved programme completion.
 */
export function evaluateTranscriptEligibility(
  input: TranscriptEligibilityInput
): TranscriptEligibilityResult {
  const reasons: string[] = [];
  const unapprovedUnitCodes: string[] = [];
  let approvedUnitCount = 0;

  for (const u of input.units) {
    const st = String(u.resultStatus ?? '').toUpperCase();
    if (OFFICIAL_RESULT_STATUSES.includes(st)) {
      approvedUnitCount += 1;
    } else {
      unapprovedUnitCodes.push(u.unitCode);
    }
  }

  if (approvedUnitCount === 0) {
    reasons.push('At least one approved or published unit result is required to prepare an official transcript.');
  }
  if (unapprovedUnitCodes.length > 0) {
    reasons.push(
      `Draft or unapproved results cannot appear on official transcripts (${unapprovedUnitCodes.slice(0, 5).join(', ')}${unapprovedUnitCodes.length > 5 ? '…' : ''}).`
    );
  }
  if (input.transcriptType === 'FINAL' && !input.programmeCompletionApproved) {
    reasons.push('A FINAL official transcript requires approved programme completion by the Academic Board.');
  }
  if (input.hasActiveMalpracticeHold) {
    reasons.push('Transcript issuance is held pending resolution of an active examination integrity review.');
  }

  return {
    eligible: reasons.length === 0,
    reasons,
    unapprovedUnitCodes,
    approvedUnitCount,
  };
}
