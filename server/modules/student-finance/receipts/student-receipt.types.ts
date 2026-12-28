export interface StudentReceipt {
  id: string;
  receiptNumber: string;
  studentRegistrationNumber: string;
  studentName: string;
  amount: number;
  currency: 'KES';
  paymentMethod: string;
  providerReference?: string;
  invoiceNumber?: string;
  issuedAt: string;
  status: 'ISSUED' | 'VOIDED';
}

export interface ReceiptDownload {
  receiptId: string;
  downloadUrl: string;
  expiresAt: string;
}

export interface StudentReceiptRepository {
  listReceipts(authenticatedUserId: string): Promise<StudentReceipt[]>;
  getReceipt(authenticatedUserId: string, receiptId: string): Promise<StudentReceipt | null>;
  createReceiptForVerifiedPayment(paymentId: string): Promise<StudentReceipt>;
}
