import { randomUUID } from 'node:crypto';
import type { AITaskType, AIMessage } from './providers/ai-provider.types.js';
import { AIRouter } from './ai.router.js';

export interface AIUserContext {
  userId: string;
  role: string;
  permissions: string[];
  departmentId?: string;
}

export interface AIServiceRequest {
  taskType: AITaskType;
  module: string;
  prompt: string;
  systemInstruction?: string;
}

export interface AIServiceResult {
  requestId: string;
  answer: string;
  provider: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  requiresHumanApproval: boolean;
}

const approvalRequiredTasks: AITaskType[] = ['exam_generation', 'exam_feedback'];

export class AIService {
  constructor(
    private router: AIRouter,
    private saveUsage: (data: {
      requestId: string;
      userId: string;
      module: string;
      taskType: string;
      provider: string;
      model: string;
      inputTokens: number;
      outputTokens: number;
    }) => Promise<void>
  ) {}

  async execute(user: AIUserContext, input: AIServiceRequest): Promise<AIServiceResult> {
    if (!user.permissions.includes('ai.use')) throw new Error('AI access denied');
    if (!input.prompt.trim()) throw new Error('Prompt cannot be empty');

    const requestId = randomUUID();
    const messages: AIMessage[] = [
      {
        role: 'system',
        content: input.systemInstruction ?? 'You are the HI-TECH College learning assistant. Provide accurate, clear and educational answers. Do not invent college policies or examination results.',
      },
      { role: 'user', content: input.prompt },
    ];

    const result = await this.router.execute(input.taskType, { messages, maxOutputTokens: 1500 });

    await this.saveUsage({
      requestId,
      userId: user.userId,
      module: input.module,
      taskType: input.taskType,
      provider: result.provider,
      model: result.model,
      inputTokens: result.inputTokens,
      outputTokens: result.outputTokens,
    });

    return {
      requestId,
      answer: result.content,
      provider: result.provider,
      model: result.model,
      inputTokens: result.inputTokens,
      outputTokens: result.outputTokens,
      requiresHumanApproval: approvalRequiredTasks.includes(input.taskType),
    };
  }
}
