import { OpenAIProvider } from './providers/openai.provider.js';
import { AnthropicProvider } from './providers/anthropic.provider.js';
import { GeminiProvider } from './providers/gemini.provider.js';
import { SelfHostedProvider } from './providers/self-hosted.provider.js';
import type { AIProvider, AIProviderName } from './providers/ai-provider.types.js';
import { AIProviderRegistry } from './ai.router.js';

const registry = new AIProviderRegistry();
if (process.env.OPENAI_API_KEY?.trim()) registry.register(new OpenAIProvider(process.env.OPENAI_API_KEY.trim()));
if (process.env.ANTHROPIC_API_KEY?.trim()) registry.register(new AnthropicProvider(process.env.ANTHROPIC_API_KEY.trim()));
if (process.env.GEMINI_API_KEY?.trim()) registry.register(new GeminiProvider(process.env.GEMINI_API_KEY.trim()));
if (process.env.SELF_HOSTED_AI_URL?.trim()) registry.register(new SelfHostedProvider(process.env.SELF_HOSTED_AI_URL.trim()));

export function getAvailableProviders(): AIProviderName[] {
  return registry.list() as AIProviderName[];
}

export function resolveProvider(name?: AIProviderName): AIProvider | null {
  if (name) {
    try { return registry.get(name); } catch { return null; }
  }
  const order: AIProviderName[] = ['openai', 'gemini', 'anthropic', 'self-hosted'];
  for (const n of order) {
    try { return registry.get(n); } catch { /* skip */ }
  }
  return null;
}

export { registry };

export async function aiGenerate(input: any, preferred?: any): Promise<any> {
  const provider = resolveProvider(preferred);
  if (!provider) throw new Error('No AI provider available');
  return provider.generate(input);
}
