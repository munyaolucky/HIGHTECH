import type { AIProvider, AIRequest, AIResponse } from './ai-provider.types.js';

export class OpenAIProvider implements AIProvider {
  readonly name = 'openai';
  private apiKey: string;

  constructor(apiKey: string) {
    if (!apiKey) throw new Error('OPENAI_API_KEY is required');
    this.apiKey = apiKey;
  }

  async generate(request: AIRequest): Promise<AIResponse> {
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${this.apiKey}` },
      body: JSON.stringify({
        model: request.model,
        messages: request.messages.map((m) => ({ role: m.role, content: m.content })),
        max_tokens: request.maxOutputTokens ?? 1500,
        temperature: request.temperature ?? 0.3,
      }),
    });
    if (!res.ok) throw new Error(`OpenAI request failed: ${res.status}`);
    const data = await res.json();
    const text = data?.choices?.[0]?.message?.content?.trim();
    if (!text) throw new Error('OpenAI returned empty response');
    return {
      content: text,
      provider: this.name,
      model: request.model,
      inputTokens: data?.usage?.prompt_tokens ?? 0,
      outputTokens: data?.usage?.completion_tokens ?? 0,
    };
  }

  async healthCheck(): Promise<boolean> {
    return !!this.apiKey;
  }
}
