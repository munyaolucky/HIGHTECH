export type StudentFinanceStatus =
  | 'CURRENT'
  | 'PARTIALLY_PAID'
  | 'OVERDUE'
  | 'CLEARED'
  | 'UNDER_REVIEW';

export interface StudentFinanceOverview {
  studentId: string;
  registrationNumber: string;
  studentName: string;
  programmeName: string;
  academicPeriodName: string;
  totalInvoiced: number;
  totalVerifiedPayments: number;
  approvedCredits: number;
  outstandingBalance: number;
  status: StudentFinanceStatus;
  currency: 'KES';
  lastUpdated: string;
}

export interface StudentInvoice {
  id: string;
  invoiceNumber: string;
  description: string;
  invoiceDate: string;
  dueDate: string;
  totalAmount: number;
  paidAmount: number;
  outstandingAmount: number;
  status: 'UNPAID' | 'PARTIAL' | 'PAID' | 'CANCELLED';
}

export interface StudentPayment {
  id: string;
  receiptNumber?: string;
  providerReference?: string;
  paymentMethod: 'MPESA' | 'BANK' | 'CASH' | 'OTHER';
  amount: number;
  currency: 'KES';
  status: 'PENDING' | 'VERIFIED' | 'FAILED' | 'REVERSED';
  paidAt?: string;
}

export interface StudentFinanceStatement {
  student: {
    registrationNumber: string;
    fullName: string;
  };
  periodLabel: string;
  generatedAt: string;
  verificationReference: string;
  transactions: {
    id: string;
    date: string;
    reference: string;
    description: string;
    debit: number;
    credit: number;
    balance: number;
  }[];
  openingBalance: number;
  closingBalance: number;
}
