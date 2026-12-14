import type { AIMarkingSuggestion } from './ai-marking.types.js';
import { generateWithAiModel, isAiModelAvailable } from '../ai/ai-model.service.js';

export async function suggestMarks(questionId: string, answer: string, maxMarks: number, rubric?: string): Promise<AIMarkingSuggestion> {
  if (!isAiModelAvailable()) {
    return {
      questionId,
      suggestedMarks: 0,
      confidence: 0.5,
      rationale: 'Advisory only; AI model unavailable; human approval required',
      requiresHumanApproval: true,
    };
  }

  try {
    const { text } = await generateWithAiModel({
      prompt: `Question ID: ${questionId}\nMax marks: ${maxMarks}\nRubric: ${rubric || 'N/A'}\nStudent answer: ${answer}\n\nReturn JSON: {"suggestedMarks": number, "confidence": number, "rationale": string}`,
      systemInstruction: 'You are an advisory exam marker. Return only JSON. Never award full marks without evidence. Human approval required.',
      maxOutputTokens: 256,
      temperature: 0.1,
    });
    const parsed = JSON.parse(text);
    return {
      questionId,
      suggestedMarks: Math.min(maxMarks, Math.max(0, Number(parsed.suggestedMarks) || 0)),
      confidence: Math.min(1, Math.max(0, Number(parsed.confidence) || 0.5)),
      rationale: String(parsed.rationale || 'Advisory suggestion'),
      requiresHumanApproval: true,
    };
  } catch {
    return {
      questionId,
      suggestedMarks: 0,
      confidence: 0.5,
      rationale: 'Advisory only; AI marking failed; human approval required',
      requiresHumanApproval: true,
    };
  }
}
