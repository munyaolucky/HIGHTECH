export interface AIQuota {
  userId: string;
  monthlyTokenLimit: number;
  monthlyRequestLimit: number;
  monthlyCostLimit: number;
}

export interface AIUsageSummary {
  requestCount: number;
  inputTokens: number;
  outputTokens: number;
  estimatedCost: number;
}

export interface AIUsageRepository {
  getQuota(userId: string): Promise<AIQuota>;
  getCurrentMonth(userId: string): Promise<AIUsageSummary>;
}

export class AIQuotaService {
  constructor(private repository: AIUsageRepository) {}

  async assertCanUse(userId: string): Promise<void> {
    const [quota, usage] = await Promise.all([
      this.repository.getQuota(userId),
      this.repository.getCurrentMonth(userId),
    ]);
    const usedTokens = usage.inputTokens + usage.outputTokens;
    if (usage.requestCount >= quota.monthlyRequestLimit) throw new Error('Monthly AI request limit reached');
    if (usedTokens >= quota.monthlyTokenLimit) throw new Error('Monthly AI token limit reached');
    if (usage.estimatedCost >= quota.monthlyCostLimit) throw new Error('Monthly AI spending limit reached');
  }
}
