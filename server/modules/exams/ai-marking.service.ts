import type { AIMarkingSuggestion } from './ai-marking.types.js';

export function suggestMarks(questionId: string, answer: string, maxMarks: number): AIMarkingSuggestion {
  return {
    questionId,
    suggestedMarks: 0,
    confidence: 0.5,
    rationale: 'Advisory only; human approval required',
    requiresHumanApproval: true,
  };
}
