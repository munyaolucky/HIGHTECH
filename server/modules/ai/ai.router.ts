import type { AIProvider, AIRequest, AIResponse, AITaskType } from './providers/ai-provider.types.js';

export interface AIRoute {
  taskType: AITaskType;
  providerName: string;
  model: string;
  capabilities: string[];
  enabled: boolean;
  maxOutputTokens: number;
}

export class AIProviderRegistry {
  private providers = new Map<string, AIProvider>();
  register(provider: AIProvider): void { this.providers.set(provider.name, provider); }
  get(name: string): AIProvider {
    const provider = this.providers.get(name);
    if (!provider) throw new Error(`AI provider '${name}' is not registered`);
    return provider;
  }
  has(name: string): boolean { return this.providers.has(name); }
  list(): string[] { return [...this.providers.keys()]; }
}

export class AIRouter {
  constructor(private registry: AIProviderRegistry, private routes: AIRoute[]) {}

  select(task: AITaskType): AIRoute {
    const route = this.routes.find((item) => item.taskType === task && item.enabled && this.registry.has(item.providerName));
    if (!route) throw new Error(`No enabled AI route for task: ${task}`);
    return route;
  }

  async execute(task: AITaskType, request: Omit<AIRequest, 'model'>): Promise<AIResponse> {
    const route = this.select(task);
    const provider = this.registry.get(route.providerName);
    return provider.generate({
      ...request,
      model: route.model,
      maxOutputTokens: Math.min(request.maxOutputTokens ?? route.maxOutputTokens, route.maxOutputTokens),
    });
  }
}
