import { OpenAiProvider } from './providers/openai.provider.js';
import { AnthropicProvider } from './providers/anthropic.provider.js';
import { GeminiProvider } from './providers/gemini.provider.js';
import { SelfHostedProvider } from './providers/self-hosted.provider.js';
import type { AiGenerateInput, AiGenerateOutput, AiProvider, AiProviderName } from './ai.providers.js';

const providers: AiProvider[] = [
  new OpenAiProvider(),
  new AnthropicProvider(),
  new GeminiProvider(),
  new SelfHostedProvider(),
];

export function getAvailableProviders(): AiProviderName[] {
  return providers.filter((p) => p.isAvailable()).map((p) => p.name);
}

export function resolveProvider(name?: AiProviderName): AiProvider | null {
  if (name) {
    const p = providers.find((x) => x.name === name);
    if (p && p.isAvailable()) return p;
    return null;
  }
  // default: prefer openai, then gemini, then anthropic, then self-hosted
  const order: AiProviderName[] = ['openai', 'gemini', 'anthropic', 'self-hosted'];
  for (const n of order) {
    const p = providers.find((x) => x.name === n);
    if (p && p.isAvailable()) return p;
  }
  return null;
}

export async function aiGenerate(input: AiGenerateInput, preferred?: AiProviderName): Promise<AiGenerateOutput> {
  const provider = resolveProvider(preferred);
  if (!provider) throw new Error('No AI provider available');
  return provider.generate(input);
}
