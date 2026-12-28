import crypto from 'node:crypto';
import { getDb, saveDb } from '../../data/store.ts';
import type { FinanceManagementActor, FinanceManagementStoreSlice } from './finance-management.types.ts';

function id(prefix: string): string {
  return `${prefix}-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
}

export function ensureFinanceManagementSlice(db: ReturnType<typeof getDb>): FinanceManagementStoreSlice {
  if (!db.financeManagement || typeof db.financeManagement !== 'object') {
    db.financeManagement = {
      feeStructureWorkflows: [],
      sponsorAuthorizations: [],
      managedInstalmentPlans: [],
      bursaryAwards: [],
      managedRefunds: [],
      paymentReversals: [],
    };
  }
  const s = db.financeManagement;
  if (!Array.isArray(s.feeStructureWorkflows)) s.feeStructureWorkflows = [];
  if (!Array.isArray(s.sponsorAuthorizations)) s.sponsorAuthorizations = [];
  if (!Array.isArray(s.managedInstalmentPlans)) s.managedInstalmentPlans = [];
  if (!Array.isArray(s.bursaryAwards)) s.bursaryAwards = [];
  if (!Array.isArray(s.managedRefunds)) s.managedRefunds = [];
  if (!Array.isArray(s.paymentReversals)) s.paymentReversals = [];
  return s;
}

export function appendFinanceManagementAudit(
  db: ReturnType<typeof getDb>,
  actor: FinanceManagementActor,
  action: string,
  detail: string,
  studentRegNo?: string
): void {
  if (!Array.isArray(db.financeAuditLogs)) {
    db.financeAuditLogs = [];
  }
  db.financeAuditLogs.unshift({
    id: id('FINAUD'),
    actorId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    studentRegNo,
    action,
    detail,
    createdAt: new Date().toISOString(),
  });
  db.financeAuditLogs = db.financeAuditLogs.slice(0, 1000);
}

export function getStudentVerifiedTotals(
  db: ReturnType<typeof getDb>,
  studentRegNo: string
): {
  totalBilled: number;
  totalVerifiedPaid: number;
  outstandingBalance: number;
  unappliedPaymentAmount: number;
  disputedAmount: number;
} {
  const reg = studentRegNo.trim().toUpperCase();
  const account = db.financeStudentAccounts.find((a) => a.studentRegNo.toUpperCase() === reg);
  const charges = db.financeLedgerCharges.filter((c) => c.studentRegNo.toUpperCase() === reg);
  const totalBilled = charges.length > 0
    ? charges.reduce((sum, c) => sum + c.amount, 0)
    : account?.totalFees ?? 0;

  const payments = db.financePayments.filter((p) => p.studentRegNo.toUpperCase() === reg);
  const totalVerifiedPaid = payments
    .filter((p) => p.status === 'CONFIRMED' || p.status === 'PARTIALLY_REFUNDED')
    .reduce((sum, p) => sum + p.amount, 0);

  const unappliedPaymentAmount = payments
    .filter((p) => p.status === 'PENDING' || p.status === 'PROCESSING' || p.status === 'INITIATED')
    .reduce((sum, p) => sum + p.amount, 0);

  const slice = ensureFinanceManagementSlice(db);
  const disputedAmount = slice.paymentReversals
    .filter((r) => r.studentRegNo.toUpperCase() === reg && r.status === 'PENDING_APPROVAL')
    .reduce((sum, r) => sum + r.amount, 0);

  const outstandingBalance = Math.max(0, Math.round((totalBilled - totalVerifiedPaid) * 100) / 100);
  return {
    totalBilled,
    totalVerifiedPaid,
    outstandingBalance,
    unappliedPaymentAmount,
    disputedAmount,
  };
}

export function persistFinanceDb(db: ReturnType<typeof getDb>): void {
  saveDb(db);
}
