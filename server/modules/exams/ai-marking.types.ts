export interface AIMarkingSuggestion {
  questionId: string;
  suggestedMarks: number;
  confidence: number;
  rationale: string;
  requiresHumanApproval: true;
}
