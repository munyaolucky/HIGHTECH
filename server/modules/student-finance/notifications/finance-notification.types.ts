export type FinanceNotificationType =
  | 'PAYMENT_CONFIRMED'
  | 'PAYMENT_FAILED'
  | 'RECEIPT_ISSUED'
  | 'INSTALMENT_DUE'
  | 'INSTALMENT_OVERDUE'
  | 'SPONSOR_CONTRIBUTION'
  | 'REFUND_UPDATE'
  | 'CLEARANCE_UPDATE';

export interface FinanceNotification {
  id: string;
  type: FinanceNotificationType;
  title: string;
  message: string;
  createdAt: string;
  read: boolean;
}
