import type { AiGenerateInput, AiGenerateOutput, AiProvider } from '../ai.providers.js';

export class SelfHostedProvider implements AiProvider {
  name = 'self-hosted' as const;

  isAvailable(): boolean {
    return !!process.env.SELF_HOSTED_AI_URL?.trim();
  }

  async generate(input: AiGenerateInput): Promise<AiGenerateOutput> {
    const baseUrl = process.env.SELF_HOSTED_AI_URL?.trim();
    if (!baseUrl) throw new Error('SELF_HOSTED_AI_URL not configured');

    const model = input.model || 'llama';
    const res = await fetch(`${baseUrl}/v1/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        messages: [
          ...(input.systemInstruction ? [{ role: 'system', content: input.systemInstruction }] : []),
          { role: 'user', content: input.prompt },
        ],
        max_tokens: input.maxOutputTokens ?? 1024,
        temperature: input.temperature ?? 0.3,
      }),
    });
    if (!res.ok) throw new Error(`Self-hosted request failed: ${res.status}`);
    const data = await res.json();
    const text = data?.choices?.[0]?.message?.content?.trim();
    if (!text) throw new Error('Self-hosted returned empty response');
    return { text, model, provider: 'self-hosted' };
  }
}
