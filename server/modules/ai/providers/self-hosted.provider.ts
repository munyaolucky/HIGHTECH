import type { AIProvider, AIRequest, AIResponse } from './ai-provider.types.js';

export class SelfHostedProvider implements AIProvider {
  readonly name = 'self-hosted';
  private baseUrl: string;

  constructor(baseUrl: string) {
    if (!baseUrl) throw new Error('SELF_HOSTED_AI_URL is required');
    this.baseUrl = baseUrl;
  }

  async generate(request: AIRequest): Promise<AIResponse> {
    const model = request.model || 'llama';
    const res = await fetch(`${this.baseUrl}/v1/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        messages: request.messages.map((m) => ({ role: m.role, content: m.content })),
        max_tokens: request.maxOutputTokens ?? 1024,
        temperature: request.temperature ?? 0.3,
      }),
    });
    if (!res.ok) throw new Error(`Self-hosted request failed: ${res.status}`);
    const data = await res.json();
    const text = data?.choices?.[0]?.message?.content?.trim();
    if (!text) throw new Error('Self-hosted returned empty response');
    return { content: text, provider: this.name, model: request.model, inputTokens: data?.usage?.prompt_tokens ?? 0, outputTokens: data?.usage?.completion_tokens ?? 0 };
  }

  async healthCheck(): Promise<boolean> {
    return !!this.baseUrl;
  }
}
