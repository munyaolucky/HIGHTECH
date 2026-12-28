import type { StudentReceiptRepository } from './student-receipt.types.ts';

export class StudentReceiptService {
  constructor(private readonly repository: StudentReceiptRepository) {}

  async list(userId: string) {
    const receipts = await this.repository.listReceipts(userId);
    return receipts.filter((receipt) => receipt.status !== 'VOIDED');
  }

  async get(userId: string, receiptId: string) {
    const receipt = await this.repository.getReceipt(userId, receiptId);
    if (!receipt || receipt.status === 'VOIDED') {
      throw new Error('Receipt not found.');
    }
    return receipt;
  }
}
