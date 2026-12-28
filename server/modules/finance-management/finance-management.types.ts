export interface FinanceManagementActor {
  id: string;
  name: string;
  role: string;
  campusId?: string;
}

export type FeeStructureWorkflowStatus = 'DRAFT' | 'PENDING_APPROVAL' | 'APPROVED' | 'ACTIVE' | 'ARCHIVED';

export interface FeeStructureWorkflowRecord {
  id: string;
  code: string;
  programmeCode: string;
  programmeName: string;
  academicYear: string;
  termLabel: string;
  campusId?: string;
  currency: 'KES';
  items: { code: string; label: string; amount: number }[];
  totalAmount: number;
  status: FeeStructureWorkflowStatus;
  createdById: string;
  createdByName: string;
  submittedAt?: string;
  approvedById?: string;
  approvedByName?: string;
  approvedAt?: string;
  activatedAt?: string;
  decisionNotes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface InvoiceAllocationTarget {
  id: string;
  invoiceNumber: string;
  termLabel: string;
  dueDate: string;
  balanceDue: number;
  status: 'PAID' | 'PARTIAL' | 'DUE';
}

export interface PaymentAllocationResultItem {
  invoiceId: string;
  invoiceNumber: string;
  allocatedAmount: number;
  remainingInvoiceBalance: number;
  newStatus: 'PAID' | 'PARTIAL' | 'DUE';
}

export interface PaybillInstructions {
  configured: boolean;
  provider: 'MPESA_PAYBILL' | 'MPESA_TILL';
  shortCode: string | null;
  accountReference: string;
  amount: number;
  steps: string[];
  warning: string | null;
}

export type ReconciliationOutcomeStatus =
  | 'MATCHED'
  | 'UNMATCHED'
  | 'AMOUNT_MISMATCH'
  | 'DUPLICATE'
  | 'PENDING_REVIEW';

export interface ReconciliationEvaluationResult {
  externalRef: string;
  status: ReconciliationOutcomeStatus;
  matchedPaymentId?: string;
  matchedStudentRegNo?: string;
  expectedAmount?: number;
  receivedAmount: number;
  autoPostLedger: false;
  reason: string;
}

export interface SponsorAuthorizationRecord {
  id: string;
  studentId: string;
  studentRegNo: string;
  sponsorId: string;
  sponsorName: string;
  sponsorType: 'PARENT' | 'GUARDIAN' | 'HELB' | 'GOVERNMENT' | 'CORPORATE' | 'NGO' | 'BURSARY' | 'OTHER';
  relationship: string;
  coveragePercent: number;
  contactEmail?: string;
  contactPhone?: string;
  canViewInvoices: boolean;
  canMakePayments: boolean;
  canReceiveReceipts: boolean;
  canViewAcademicInformation: boolean;
  verified: boolean;
  active: boolean;
  authorizedById: string;
  authorizedByName: string;
  authorizedAt: string;
  revokedAt?: string;
  revokedReason?: string;
  createdAt: string;
  updatedAt: string;
}

export interface InstalmentScheduleItemInput {
  label: string;
  dueDate: string;
  amount: number;
}

export interface ManagedInstalmentPlanRecord {
  id: string;
  studentId: string;
  studentRegNo: string;
  studentName: string;
  invoiceId: string;
  termLabel: string;
  totalCoveredAmount: number;
  instalments: {
    id: string;
    label: string;
    dueDate: string;
    amount: number;
    paidAmount: number;
    status: 'PAID' | 'DUE' | 'UPCOMING' | 'OVERDUE';
  }[];
  status: 'PENDING_APPROVAL' | 'ACTIVE' | 'COMPLETED' | 'REJECTED';
  createdById: string;
  createdByName: string;
  approvedById?: string;
  approvedByName?: string;
  decisionNotes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface BursaryAwardRecord {
  id: string;
  referenceNumber: string;
  studentId: string;
  studentRegNo: string;
  studentName: string;
  type: 'BURSARY' | 'SCHOLARSHIP' | 'WAIVER' | 'CREDIT_NOTE';
  sponsorName: string;
  awardedAmount: number;
  appliedAmount: number;
  remainingAwardAmount: number;
  reason: string;
  status: 'PENDING_APPROVAL' | 'APPROVED' | 'APPLIED' | 'PARTIALLY_APPLIED' | 'REJECTED';
  createdById: string;
  createdByName: string;
  approvedById?: string;
  approvedByName?: string;
  decisionNotes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ClearanceEvaluationInput {
  studentRegNo: string;
  category: 'EXAMINATION' | 'REGISTRATION' | 'GRADUATION' | 'LIBRARY';
  outstandingBalance: number;
  disputedAmount: number;
  unappliedPaymentAmount: number;
  thresholdAmount?: number;
}

export interface ClearanceEvaluationResult {
  eligible: boolean;
  recommendedStatus: 'CLEARED' | 'PROVISIONAL' | 'HOLD';
  blockers: string[];
  note: string;
  academicMaterialsAffected: false;
}

export interface ManagedRefundRecord {
  id: string;
  idempotencyKey: string;
  paymentId: string;
  studentId: string;
  studentRegNo: string;
  studentName: string;
  amount: number;
  reason: string;
  payoutChannel: 'MPESA' | 'BANK';
  payoutAccount: string;
  status: 'PENDING_REVIEW' | 'APPROVED' | 'PROCESSING' | 'SETTLED' | 'REJECTED';
  requestedById: string;
  requestedByName: string;
  reviewedById?: string;
  reviewedByName?: string;
  approvedById?: string;
  approvedByName?: string;
  processedById?: string;
  processedByName?: string;
  providerReference?: string;
  settlementReference?: string;
  decisionNotes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentReversalRecord {
  id: string;
  paymentId: string;
  originalReference: string;
  studentId: string;
  studentRegNo: string;
  studentName: string;
  amount: number;
  reason: string;
  reversalKind: 'INTERNAL_LEDGER' | 'PROVIDER_DISPUTE';
  providerReversalStatus: 'NOT_APPLICABLE' | 'PENDING_PROVIDER' | 'CONFIRMED_PROVIDER';
  status: 'PENDING_APPROVAL' | 'APPROVED' | 'COMPLETED' | 'REJECTED';
  requestedById: string;
  requestedByName: string;
  approvedById?: string;
  approvedByName?: string;
  completedById?: string;
  completedByName?: string;
  compensatingEntryId?: string;
  decisionNotes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CashbookEntryView {
  id: string;
  date: string;
  postedAt: string;
  reference: string;
  studentRegNo: string;
  method: string;
  entryType: 'RECEIPT' | 'REFUND_SETTLED' | 'REVERSAL';
  cashIn: number;
  cashOut: number;
  runningBalance: number;
  description: string;
}

export interface FinanceCollectionReportResult {
  fromDate: string;
  toDate: string;
  timezone: 'Africa/Nairobi';
  totalCollected: number;
  totalRefunded: number;
  totalReversed: number;
  netCollections: number;
  totalOutstanding: number;
  byMethod: { method: string; count: number; total: number }[];
  byProgramme: { programme: string; billed: number; collected: number; outstanding: number }[];
  topOutstanding: { studentRegNo: string; studentName: string; programme: string; outstandingBalance: number }[];
  generatedAt: string;
}

export interface FinanceManagementStoreSlice {
  feeStructureWorkflows: FeeStructureWorkflowRecord[];
  sponsorAuthorizations: SponsorAuthorizationRecord[];
  managedInstalmentPlans: ManagedInstalmentPlanRecord[];
  bursaryAwards: BursaryAwardRecord[];
  managedRefunds: ManagedRefundRecord[];
  paymentReversals: PaymentReversalRecord[];
}
