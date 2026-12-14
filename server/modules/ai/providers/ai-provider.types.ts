export type AITaskType =
  | 'general' | 'tutoring' | 'lesson_planning' | 'exam_generation' | 'exam_feedback'
  | 'document_analysis' | 'image_analysis' | 'code_assistance' | 'research' | 'management_reporting';

export interface AIMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export type AIProviderName = 'openai' | 'anthropic' | 'gemini' | 'self-hosted';

export interface AIRequest {
  model: string;
  messages: AIMessage[];
  temperature?: number;
  maxOutputTokens?: number;
  systemInstruction?: string;
  metadata?: Record<string, string>;
}

export interface AIResponse {
  content: string;
  provider: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  finishReason?: string;
}

export interface AIProvider {
  readonly name: string;
  generate(request: AIRequest): Promise<AIResponse>;
  healthCheck(): Promise<boolean>;
}
