import { generateWithAiModel, isAiModelAvailable } from '../modules/ai/ai-model.service.ts';

export interface StructuredAiResult<T> {
  data: T;
  provider: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
}

function extractJsonObject(text: string): unknown {
  const trimmed = text.trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    const start = trimmed.indexOf('{');
    const end = trimmed.lastIndexOf('}');
    if (start === -1 || end <= start) throw new Error('AI response did not contain a JSON object.');
    return JSON.parse(trimmed.slice(start, end + 1));
  }
}

/**
 * Structured-generation adapter shared by ai-learning and lecturer-studio:
 * asks the configured Gemini model for a JSON object matching the named
 * schema and parses it. Throws when no AI provider is configured.
 */
export async function generateStructuredWithAi<T>(input: {
  userId: string;
  taskType: string;
  module: string;
  prompt: string;
  schemaName: string;
  systemInstruction?: string;
}): Promise<StructuredAiResult<T>> {
  if (!isAiModelAvailable()) {
    throw new Error('AI provider is not configured (set GEMINI_API_KEY).');
  }
  const result = await generateWithAiModel({
    prompt: `${input.prompt}\n\nRespond with ONLY a valid JSON object matching this schema: ${input.schemaName}. Do not include markdown fences or extra commentary.`,
    systemInstruction:
      input.systemInstruction ||
      'You are an academic content assistant for HI-TECH College. Return strictly valid JSON where a structured response is requested.',
    maxOutputTokens: 4096,
  });
  const data = extractJsonObject(result.text) as T;
  return {
    data,
    provider: 'gemini',
    model: result.model,
    inputTokens: 0,
    outputTokens: 0,
  };
}
