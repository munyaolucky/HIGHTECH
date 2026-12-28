import type { FinancialClearanceRepository } from './financial-clearance.types.ts';

export class FinancialClearanceService {
  constructor(private readonly repository: FinancialClearanceRepository) {}

  async getMyClearances(userId: string) {
    return this.repository.getStudentClearances(userId);
  }
}
