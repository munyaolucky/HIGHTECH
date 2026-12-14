import type { AiGenerateInput, AiGenerateOutput, AiProvider } from '../ai.providers.js';

export class AnthropicProvider implements AiProvider {
  name = 'anthropic' as const;

  isAvailable(): boolean {
    return !!process.env.ANTHROPIC_API_KEY?.trim();
  }

  async generate(input: AiGenerateInput): Promise<AiGenerateOutput> {
    const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
    if (!apiKey) throw new Error('ANTHROPIC_API_KEY not configured');

    const model = input.model || 'claude-sonnet-4-20250514';
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model,
        max_tokens: input.maxOutputTokens ?? 1024,
        temperature: input.temperature ?? 0.3,
        system: input.systemInstruction,
        messages: [{ role: 'user', content: input.prompt }],
      }),
    });

    if (!res.ok) throw new Error(`Anthropic request failed: ${res.status}`);
    const data = await res.json();
    const text = data?.content?.[0]?.text?.trim();
    if (!text) throw new Error('Anthropic returned empty response');
    return { text, model, provider: 'anthropic', tokensUsed: data?.usage?.input_tokens + (data?.usage?.output_tokens || 0) };
  }
}
