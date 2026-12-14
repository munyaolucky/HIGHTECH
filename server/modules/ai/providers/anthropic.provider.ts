import type { AIProvider, AIRequest, AIResponse } from './ai-provider.types.js';

export class AnthropicProvider implements AIProvider {
  readonly name = 'anthropic';
  private apiKey: string;

  constructor(apiKey: string) {
    if (!apiKey) throw new Error('ANTHROPIC_API_KEY is required');
    this.apiKey = apiKey;
  }

  async generate(request: AIRequest): Promise<AIResponse> {
    const model = request.model || 'claude-sonnet-4-20250514';
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': this.apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model,
        max_tokens: request.maxOutputTokens ?? 1024,
        temperature: request.temperature ?? 0.3,
        system: request.systemInstruction,
        messages: request.messages.map((m) => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: m.content })),
      }),
    });
    if (!res.ok) throw new Error(`Anthropic request failed: ${res.status}`);
    const data = await res.json();
    const text = data?.content?.[0]?.text?.trim();
    if (!text) throw new Error('Anthropic returned empty response');
    return { content: text, provider: this.name, model: request.model, inputTokens: data?.usage?.input_tokens ?? 0, outputTokens: data?.usage?.output_tokens ?? 0 };
  }

  async healthCheck(): Promise<boolean> {
    return !!this.apiKey;
  }
}
