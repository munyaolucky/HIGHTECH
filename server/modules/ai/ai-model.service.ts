import { GoogleGenAI } from '@google/genai';

export interface AiModelRequest {
  prompt: string;
  systemInstruction?: string;
  maxOutputTokens?: number;
  temperature?: number;
  model?: string;
}

export interface AiModelResponse {
  text: string;
  model: string;
}

export class AiModelUnavailableError extends Error {}

export async function generateWithAiModel(input: AiModelRequest): Promise<AiModelResponse> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) throw new AiModelUnavailableError('GEMINI_API_KEY not configured');

  const model = input.model || 'gemini-2.5-flash';
  const ai = new GoogleGenAI({ apiKey });
  const response = await ai.models.generateContent({
    model,
    contents: input.prompt,
    config: {
      systemInstruction: input.systemInstruction,
      maxOutputTokens: input.maxOutputTokens ?? 1024,
      temperature: input.temperature ?? 0.3,
    },
  });

  const text = response.text?.trim();
  if (!text) throw new Error('AI model returned an empty response.');
  return { text, model };
}

export function isAiModelAvailable(): boolean {
  return !!process.env.GEMINI_API_KEY?.trim();
}
