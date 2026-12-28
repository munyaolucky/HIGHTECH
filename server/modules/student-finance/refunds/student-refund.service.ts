import type { StudentRefundRepository } from './student-refund.types.ts';

export class StudentRefundService {
  constructor(private readonly repository: StudentRefundRepository) {}

  async submit(
    userId: string,
    input: {
      reason: string;
      requestedAmount: number;
      paymentId?: string;
      payoutChannel?: 'MPESA' | 'BANK';
      payoutAccount?: string;
    }
  ) {
    const reason = String(input.reason ?? '').trim();
    if (reason.length < 10 || reason.length > 1000) {
      throw new Error('Provide a refund reason between 10 and 1000 characters.');
    }
    if (!Number.isSafeInteger(input.requestedAmount) || input.requestedAmount <= 0) {
      throw new Error('Enter a valid whole-KES refund amount.');
    }
    return this.repository.createRequest({
      authenticatedUserId: userId,
      reason,
      requestedAmount: input.requestedAmount,
      paymentId: input.paymentId?.trim() || undefined,
      payoutChannel: input.payoutChannel,
      payoutAccount: input.payoutAccount?.trim() || undefined,
    });
  }

  async list(userId: string) {
    return this.repository.getMyRequests(userId);
  }
}
