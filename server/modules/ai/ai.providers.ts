export type AiProviderName = 'openai' | 'anthropic' | 'gemini' | 'self-hosted';

export interface AiGenerateInput {
  prompt: string;
  systemInstruction?: string;
  maxOutputTokens?: number;
  temperature?: number;
  model?: string;
}

export interface AiGenerateOutput {
  text: string;
  model: string;
  provider: AiProviderName;
  tokensUsed?: number;
}

export interface AiProvider {
  name: AiProviderName;
  isAvailable(): boolean;
  generate(input: AiGenerateInput): Promise<AiGenerateOutput>;
}
