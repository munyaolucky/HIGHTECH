export interface StudentRefundRequest {
  id: string;
  reason: string;
  requestedAmount: number;
  invoiceId?: string;
  paymentId?: string;
  status: 'SUBMITTED' | 'UNDER_REVIEW' | 'APPROVED' | 'REJECTED' | 'PROCESSING' | 'REFUNDED';
  submittedAt: string;
  decisionReason?: string;
}

export interface StudentRefundRepository {
  createRequest(input: {
    authenticatedUserId: string;
    reason: string;
    requestedAmount: number;
    paymentId?: string;
    payoutChannel?: 'MPESA' | 'BANK';
    payoutAccount?: string;
  }): Promise<StudentRefundRequest>;

  getMyRequests(authenticatedUserId: string): Promise<StudentRefundRequest[]>;
}
