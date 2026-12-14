import type { AiGenerateInput, AiGenerateOutput, AiProvider } from '../ai.providers.js';

export class OpenAiProvider implements AiProvider {
  name = 'openai' as const;

  isAvailable(): boolean {
    return !!process.env.OPENAI_API_KEY?.trim();
  }

  async generate(input: AiGenerateInput): Promise<AiGenerateOutput> {
    const apiKey = process.env.OPENAI_API_KEY?.trim();
    if (!apiKey) throw new Error('OPENAI_API_KEY not configured');

    const model = input.model || 'gpt-4o';
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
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

    if (!res.ok) throw new Error(`OpenAI request failed: ${res.status}`);
    const data = await res.json();
    const text = data?.choices?.[0]?.message?.content?.trim();
    if (!text) throw new Error('OpenAI returned empty response');
    return { text, model, provider: 'openai', tokensUsed: data?.usage?.total_tokens };
  }
}
