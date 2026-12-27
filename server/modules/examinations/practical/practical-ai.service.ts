import crypto from 'node:crypto';

export type PracticalAiSuggestionType =
  | 'RUBRIC_ALIGNMENT'
  | 'FEEDBACK'
  | 'CODE_REVIEW'
  | 'DOCUMENT_REVIEW'
  | 'SIMILARITY_FLAG';

export type HumanReviewStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'MODIFIED';

export interface PracticalAiSuggestion {
  id: string;
  submissionId: string;
  versionId: string;
  suggestionType: PracticalAiSuggestionType;
  modelName: string;
  summary: string;
  suggestedFeedback: string;
  rubricChecklist: Array<{ criterion: string; observation: string }>;
  humanReviewStatus: HumanReviewStatus;
  reviewedBy?: string;
  reviewedAt?: string;
  createdAt: string;
}

/**
 * AI suggestions are strictly advisory. They ALWAYS start in `PENDING` human
 * review and can NEVER independently assign, approve, or publish official marks.
 */
export function createPendingAiSuggestion(input: {
  submissionId: string;
  versionId: string;
  suggestionType: PracticalAiSuggestionType;
  modelName: string;
  summary: string;
  suggestedFeedback: string;
  rubricChecklist?: Array<{ criterion: string; observation: string }>;
}): PracticalAiSuggestion {
  return {
    id: crypto.randomUUID(),
    submissionId: input.submissionId,
    versionId: input.versionId,
    suggestionType: input.suggestionType,
    modelName: input.modelName.trim().slice(0, 120) || 'advisory-engine',
    summary: input.summary.trim().slice(0, 1000),
    suggestedFeedback: input.suggestedFeedback.trim().slice(0, 5000),
    rubricChecklist: (input.rubricChecklist ?? []).slice(0, 25),
    humanReviewStatus: 'PENDING',
    createdAt: new Date().toISOString(),
  };
}

export function applyHumanReviewToSuggestion(
  suggestion: PracticalAiSuggestion,
  decision: Exclude<HumanReviewStatus, 'PENDING'>,
  reviewerId: string,
  revisedFeedback?: string
): { ok: true; suggestion: PracticalAiSuggestion } | { ok: false; message: string } {
  if (!reviewerId.trim()) {
    return { ok: false, message: 'A verified human reviewer ID is required.' };
  }
  if (decision === 'MODIFIED' && !revisedFeedback?.trim()) {
    return { ok: false, message: 'Provide revised feedback when marking a suggestion MODIFIED.' };
  }
  return {
    ok: true,
    suggestion: {
      ...suggestion,
      suggestedFeedback:
        decision === 'MODIFIED' && revisedFeedback
          ? revisedFeedback.trim().slice(0, 5000)
          : suggestion.suggestedFeedback,
      humanReviewStatus: decision,
      reviewedBy: reviewerId,
      reviewedAt: new Date().toISOString(),
    },
  };
}

/**
 * Explicitly enforces that official marks can only be finalized by an authorized
 * human assessor — never by an automated AI suggestion alone.
 */
export function canPublishFromAiSuggestionOnly(): false {
  return false;
}
