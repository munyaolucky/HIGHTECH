import { GoogleGenAI } from '@google/genai';
import type { AiGenerateInput, AiGenerateOutput, AiProvider } from '../ai.providers.js';

export class GeminiProvider implements AiProvider {
  name = 'gemini' as const;

  isAvailable(): boolean {
    return !!process.env.GEMINI_API_KEY?.trim();
  }

  async generate(input: AiGenerateInput): Promise<AiGenerateOutput> {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) throw new Error('GEMINI_API_KEY not configured');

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
    if (!text) throw new Error('Gemini returned empty response');
    return { text, model, provider: 'gemini' };
  }
}
