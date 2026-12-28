import type { StudentInstalmentRepository } from './instalment.types.ts';

export class StudentInstalmentService {
  constructor(private readonly repository: StudentInstalmentRepository) {}

  async getPlans(userId: string) {
    const plans = await this.repository.getStudentPlans(userId);
    return plans.map((plan) => {
      // Only expose instalment breakdown for Finance-approved payment plans.
      if (plan.approvalStatus !== 'APPROVED') {
        return {
          ...plan,
          instalments: [],
        };
      }
      return {
        ...plan,
        instalments: plan.instalments.map((item) => ({
          ...item,
          outstandingAmount: Math.max(0, Math.round((item.amountDue - item.amountPaid) * 100) / 100),
        })),
      };
    });
  }
}
