import { GoogleGenAI } from '@google/genai';
import type { AIProvider, AIRequest, AIResponse } from './ai-provider.types.js';

export class GeminiProvider implements AIProvider {
  readonly name = 'gemini';
  private apiKey: string;

  constructor(apiKey: string) {
    if (!apiKey) throw new Error('GEMINI_API_KEY is required');
    this.apiKey = apiKey;
  }

  async generate(request: AIRequest): Promise<AIResponse> {
    const model = request.model || 'gemini-2.5-flash';
    const ai = new GoogleGenAI({ apiKey: this.apiKey });
    const response = await ai.models.generateContent({
      model,
      contents: request.messages.map((m) => m.content).join('\n'),
      config: {
        systemInstruction: request.systemInstruction,
        maxOutputTokens: request.maxOutputTokens ?? 1024,
        temperature: request.temperature ?? 0.3,
      },
    });
    const text = response.text?.trim();
    if (!text) throw new Error('Gemini returned empty response');
    return { content: text, provider: this.name, model: request.model, inputTokens: 0, outputTokens: 0 };
  }

  async healthCheck(): Promise<boolean> {
    return !!this.apiKey;
  }
}
