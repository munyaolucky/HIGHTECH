import crypto from 'node:crypto';
import { getDb, saveDb } from '../../data/store.ts';
import { financeService, type FinanceStudentIdentity } from '../finance/finance.service.ts';
import {
  ensureFinanceManagementSlice,
  getStudentVerifiedTotals,
} from '../finance-management/finance-management.store.ts';
import { evaluateFinancialClearance } from '../finance-management/clearance/clearance.service.ts';
import type {
  StudentFinanceOverview,
  StudentFinanceStatement,
  StudentInvoice,
  StudentPayment,
} from './student-finance.types.ts';
import type {
  StudentReceipt,
  StudentReceiptRepository,
} from './receipts/student-receipt.types.ts';
import type {
  InstalmentStatus,
  StudentInstalmentPlan,
  StudentInstalmentRepository,
} from './instalments/instalment.types.ts';
import type {
  StudentSponsorContribution,
  StudentSponsorRepository,
} from './sponsors/student-sponsor.types.ts';
import type {
  ClearanceStatus,
  ClearanceType,
  FinancialClearanceRepository,
  StudentClearanceRecord,
} from './clearance/financial-clearance.types.ts';
import type { FinanceNotification } from './notifications/finance-notification.types.ts';
import type {
  StudentRefundRepository,
  StudentRefundRequest,
} from './refunds/student-refund.types.ts';

function id(prefix: string): string {
  return `${prefix}-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
}

function resolveIdentityByUserId(userId: string): FinanceStudentIdentity {
  const db = getDb();
  const regUpper = userId.trim().toUpperCase();
  const account = db.financeStudentAccounts.find(
    (a) => a.studentId === userId || a.studentRegNo.toUpperCase() === regUpper
  );
  if (account) {
    return {
      studentId: account.studentId,
      studentRegNo: account.studentRegNo,
      studentName: account.studentName,
    };
  }
  return {
    studentId: userId,
    studentRegNo: userId,
    studentName: 'Student',
  };
}

function mapMethod(method: string): StudentPayment['paymentMethod'] {
  if (method === 'MPESA') return 'MPESA';
  if (method === 'BANK') return 'BANK';
  if (method === 'CASH') return 'CASH';
  return 'OTHER';
}

function mapPaymentStatus(status: string): StudentPayment['status'] {
  if (status === 'CONFIRMED' || status === 'PARTIALLY_REFUNDED' || status === 'REFUNDED') return 'VERIFIED';
  if (status === 'REVERSED') return 'REVERSED';
  if (status === 'FAILED' || status === 'CANCELLED') return 'FAILED';
  return 'PENDING';
}

function mapClearanceType(category: string): ClearanceType {
  if (category === 'REGISTRATION') return 'SEMESTER_REGISTRATION';
  if (category === 'GRADUATION') return 'GRADUATION';
  if (category === 'TRANSCRIPT') return 'TRANSCRIPT';
  if (category === 'CERTIFICATE') return 'CERTIFICATE';
  return 'EXAMINATION';
}

function mapClearanceStatus(status: string): ClearanceStatus {
  if (status === 'CLEARED') return 'CLEARED';
  if (status === 'PROVISIONAL') return 'WAIVER_APPROVED';
  if (status === 'HOLD') return 'NOT_CLEARED';
  return 'UNDER_REVIEW';
}

function mapRefundStatus(status: string): StudentRefundRequest['status'] {
  switch (status) {
    case 'APPROVED':
      return 'APPROVED';
    case 'REJECTED':
      return 'REJECTED';
    case 'PROCESSING':
      return 'PROCESSING';
    case 'DISBURSED':
    case 'SETTLED':
      return 'REFUNDED';
    case 'PENDING_REVIEW':
      return 'UNDER_REVIEW';
    default:
      return 'SUBMITTED';
  }
}

export class StoreBackedStudentFinanceRepository
  implements
    StudentReceiptRepository,
    StudentInstalmentRepository,
    StudentSponsorRepository,
    FinancialClearanceRepository,
    StudentRefundRepository
{
  async getStudentOverview(identity: FinanceStudentIdentity): Promise<StudentFinanceOverview> {
    const db = getDb();
    const overview = financeService.getStudentOverview(identity);
    const totals = getStudentVerifiedTotals(db, identity.studentRegNo);
    const slice = ensureFinanceManagementSlice(db);
    const approvedCredits = slice.bursaryAwards
      .filter(
        (b) =>
          b.studentRegNo.toUpperCase() === identity.studentRegNo.toUpperCase() &&
          (b.status === 'APPROVED' || b.status === 'APPLIED' || b.status === 'PARTIALLY_APPLIED')
      )
      .reduce((sum, b) => sum + b.appliedAmount, 0);

    const status: StudentFinanceOverview['status'] =
      totals.disputedAmount > 0
        ? 'UNDER_REVIEW'
        : totals.outstandingBalance <= 0
        ? 'CLEARED'
        : totals.totalVerifiedPaid > 0
        ? 'PARTIALLY_PAID'
        : 'CURRENT';

    return {
      studentId: identity.studentId,
      registrationNumber: identity.studentRegNo,
      studentName: identity.studentName,
      programmeName: overview.account.programme,
      academicPeriodName: `${overview.account.academicYear} · ${overview.account.termLabel}`,
      totalInvoiced: totals.totalBilled,
      totalVerifiedPayments: totals.totalVerifiedPaid,
      approvedCredits: Math.round(approvedCredits * 100) / 100,
      outstandingBalance: totals.outstandingBalance,
      status,
      currency: 'KES',
      lastUpdated: overview.account.updatedAt || new Date().toISOString(),
    };
  }

  async getStudentInvoices(identity: FinanceStudentIdentity): Promise<StudentInvoice[]> {
    const stmt = financeService.getStudentStatement(identity);
    return (stmt.termInvoices ?? []).map((inv) => ({
      id: inv.invoiceNumber,
      invoiceNumber: inv.invoiceNumber,
      description: `${inv.termLabel} (${inv.academicYear}) Tuition & Fees`,
      invoiceDate: inv.items[0]?.postedAt?.slice(0, 10) || inv.dueDate,
      dueDate: inv.dueDate,
      totalAmount: inv.totalBilled,
      paidAmount: inv.totalCredited,
      outstandingAmount: inv.balanceDue,
      status: inv.status === 'PAID' ? 'PAID' : inv.status === 'PARTIAL' ? 'PARTIAL' : 'UNPAID',
    }));
  }

  async getInvoice(identity: FinanceStudentIdentity, invoiceId: string): Promise<StudentInvoice | null> {
    const invoices = await this.getStudentInvoices(identity);
    return invoices.find((inv) => inv.id === invoiceId || inv.invoiceNumber === invoiceId) ?? null;
  }

  async getStudentPayments(identity: FinanceStudentIdentity): Promise<StudentPayment[]> {
    const payments = financeService.listStudentPayments(identity);
    return payments.map((p) => ({
      id: p.id,
      receiptNumber: p.receiptNumber,
      providerReference: p.referenceNumber,
      paymentMethod: mapMethod(p.method),
      amount: p.amount,
      currency: 'KES',
      status: mapPaymentStatus(p.status),
      paidAt: p.paidAt,
    }));
  }

  async getStudentStatement(identity: FinanceStudentIdentity, term?: string): Promise<StudentFinanceStatement> {
    const stmt = financeService.getStudentStatement(identity, term);
    const transactions = (stmt.entries ?? []).map((entry) => ({
      id: entry.id,
      date: entry.date.slice(0, 10),
      reference: entry.receiptNumber || entry.reference,
      description: entry.description,
      debit: entry.debit,
      credit: entry.credit,
      balance: entry.runningBalance,
    }));
    const first = transactions[0];
    const openingBalance = first
      ? Math.max(0, Math.round((first.balance - first.debit + first.credit) * 100) / 100)
      : 0;
    const closingBalance = transactions.length > 0 ? transactions[transactions.length - 1].balance : 0;

    return {
      student: {
        registrationNumber: identity.studentRegNo,
        fullName: identity.studentName,
      },
      periodLabel: term || `${stmt.account.academicYear} · ${stmt.account.termLabel}`,
      generatedAt: new Date().toISOString(),
      verificationReference: `STMT-${crypto.createHash('sha256').update(`${identity.studentRegNo}:${closingBalance}:${transactions.length}`).digest('hex').slice(0, 10).toUpperCase()}`,
      transactions,
      openingBalance,
      closingBalance,
    };
  }

  async listReceipts(authenticatedUserId: string): Promise<StudentReceipt[]> {
    const identity = resolveIdentityByUserId(authenticatedUserId);
    const receipts = financeService.listStudentReceipts(identity);
    return receipts.map((r) => ({
      id: r.id,
      receiptNumber: r.receiptNumber,
      studentRegistrationNumber: r.studentRegNo,
      studentName: r.studentName,
      amount: r.amount,
      currency: 'KES',
      paymentMethod: r.method,
      providerReference: r.referenceNumber,
      invoiceNumber: r.termLabel,
      issuedAt: r.issuedAt,
      status: 'ISSUED',
    }));
  }

  async getReceipt(authenticatedUserId: string, receiptId: string): Promise<StudentReceipt | null> {
    const list = await this.listReceipts(authenticatedUserId);
    return list.find((r) => r.id === receiptId || r.receiptNumber === receiptId) ?? null;
  }

  // Strictly finance-side helper: never mounted on any student route.
  async createReceiptForVerifiedPayment(paymentId: string): Promise<StudentReceipt> {
    const db = getDb();
    const payment = db.financePayments.find((p) => p.id === paymentId);
    if (!payment || payment.status !== 'CONFIRMED') {
      throw new Error('Receipts may only be issued for verified, confirmed payments.');
    }
    const existing = db.financeReceipts.find((r) => r.paymentId === paymentId);
    if (existing) {
      return {
        id: existing.id,
        receiptNumber: existing.receiptNumber,
        studentRegistrationNumber: existing.studentRegNo,
        studentName: existing.studentName,
        amount: existing.amount,
        currency: 'KES',
        paymentMethod: existing.method,
        providerReference: existing.referenceNumber,
        issuedAt: existing.issuedAt,
        status: 'ISSUED',
      };
    }
    throw new Error('Verified payment must be receipted through the finance confirmation ledger.');
  }

  async getStudentPlans(authenticatedUserId: string): Promise<StudentInstalmentPlan[]> {
    const identity = resolveIdentityByUserId(authenticatedUserId);
    const db = getDb();
    const slice = ensureFinanceManagementSlice(db);
    const regUpper = identity.studentRegNo.toUpperCase();

    const managed = slice.managedInstalmentPlans
      .filter((p) => p.studentRegNo.toUpperCase() === regUpper)
      .map((plan) => {
        const totalPaid = plan.instalments.reduce((sum, item) => sum + item.paidAmount, 0);
        return {
          id: plan.id,
          academicPeriod: plan.termLabel,
          totalAmount: plan.totalCoveredAmount,
          totalPaid,
          remainingAmount: Math.max(0, plan.totalCoveredAmount - totalPaid),
          approvalStatus:
            plan.status === 'ACTIVE' || plan.status === 'COMPLETED'
              ? ('APPROVED' as const)
              : plan.status === 'REJECTED'
              ? ('REJECTED' as const)
              : ('PENDING' as const),
          instalments: plan.instalments.map((item, idx) => ({
            id: item.id,
            planId: plan.id,
            instalmentNumber: idx + 1,
            description: item.label,
            dueDate: item.dueDate,
            amountDue: item.amount,
            amountPaid: item.paidAmount,
            outstandingAmount: Math.max(0, item.amount - item.paidAmount),
            status: (item.paidAmount >= item.amount
              ? 'PAID'
              : item.paidAmount > 0
              ? 'PARTIALLY_PAID'
              : item.status) as InstalmentStatus,
          })),
        };
      });

    if (managed.length > 0) return managed;

    const legacy = financeService.getPaymentPlans(identity);
    return legacy.map((plan) => {
      const totalPaid = plan.instalments.reduce((sum, item) => sum + item.paidAmount, 0);
      return {
        id: plan.id,
        academicPeriod: plan.termLabel,
        totalAmount: plan.totalCoveredAmount,
        totalPaid,
        remainingAmount: Math.max(0, plan.totalCoveredAmount - totalPaid),
        approvalStatus:
          plan.status === 'ACTIVE' || plan.status === 'COMPLETED'
            ? ('APPROVED' as const)
            : plan.status === 'REJECTED'
            ? ('REJECTED' as const)
            : ('PENDING' as const),
        instalments: plan.instalments.map((item, idx) => ({
          id: item.id,
          planId: plan.id,
          instalmentNumber: idx + 1,
          description: item.label,
          dueDate: item.dueDate,
          amountDue: item.amount,
          amountPaid: item.paidAmount,
          outstandingAmount: Math.max(0, item.amount - item.paidAmount),
          status: (item.paidAmount >= item.amount
            ? 'PAID'
            : item.paidAmount > 0
            ? 'PARTIALLY_PAID'
            : item.status) as InstalmentStatus,
        })),
      };
    });
  }

  async getAuthorizedContributions(authenticatedUserId: string): Promise<StudentSponsorContribution[]> {
    const identity = resolveIdentityByUserId(authenticatedUserId);
    const db = getDb();
    const slice = ensureFinanceManagementSlice(db);
    const regUpper = identity.studentRegNo.toUpperCase();

    const totals = getStudentVerifiedTotals(db, identity.studentRegNo);
    // Strip private sponsor contact details (email, phone, ID documents).
    const sponsorRows: StudentSponsorContribution[] = slice.sponsorAuthorizations
      .filter((s) => s.studentRegNo.toUpperCase() === regUpper && s.active)
      .map((s) => {
        const awarded = Math.round(((totals.totalBilled * s.coveragePercent) / 100) * 100) / 100;
        const relUpper = s.sponsorType.toUpperCase();
        const relationship: StudentSponsorContribution['relationship'] =
          relUpper === 'PARENT' ||
          relUpper === 'GUARDIAN' ||
          relUpper === 'BURSARY' ||
          relUpper === 'SCHOLARSHIP'
            ? (relUpper as StudentSponsorContribution['relationship'])
            : 'SPONSOR';
        return {
          id: s.id,
          displayName: s.sponsorName,
          relationship,
          amountAwarded: awarded,
          amountReceived: 0,
          status: 'APPROVED',
        };
      });

    const bursaryRows: StudentSponsorContribution[] = slice.bursaryAwards
      .filter((b) => b.studentRegNo.toUpperCase() === regUpper && b.status !== 'REJECTED')
      .map((b) => ({
        id: b.id,
        displayName: b.sponsorName,
        relationship: b.type === 'SCHOLARSHIP' ? 'SCHOLARSHIP' : 'BURSARY',
        amountAwarded: b.awardedAmount,
        amountReceived: b.appliedAmount,
        status:
          b.status === 'APPLIED'
            ? 'COMPLETED'
            : b.status === 'PARTIALLY_APPLIED'
            ? 'PARTIALLY_RECEIVED'
            : b.status === 'APPROVED'
            ? 'APPROVED'
            : 'PENDING',
      }));

    return [...sponsorRows, ...bursaryRows];
  }

  async getStudentClearances(authenticatedUserId: string): Promise<StudentClearanceRecord[]> {
    const identity = resolveIdentityByUserId(authenticatedUserId);
    const db = getDb();
    const regUpper = identity.studentRegNo.toUpperCase();
    const totals = getStudentVerifiedTotals(db, regUpper);
    const stored = db.financeClearances.filter((c) => c.studentRegNo.toUpperCase() === regUpper);

    if (stored.length > 0) {
      return stored.map((c) => ({
        id: c.id,
        clearanceType: mapClearanceType(c.category),
        academicPeriod: 'Current Academic Period',
        status: mapClearanceStatus(c.status),
        outstandingAmount: totals.outstandingBalance,
        reason: c.requirementNote,
        reviewedAt: c.checkedAt,
      }));
    }

    const categories: ('EXAMINATION' | 'REGISTRATION' | 'GRADUATION')[] = [
      'EXAMINATION',
      'REGISTRATION',
      'GRADUATION',
    ];
    return categories.map((cat) => {
      const evalRes = evaluateFinancialClearance({
        studentRegNo: regUpper,
        category: cat,
        outstandingBalance: totals.outstandingBalance,
        disputedAmount: totals.disputedAmount,
        unappliedPaymentAmount: totals.unappliedPaymentAmount,
      });
      return {
        id: `EVAL-${cat}`,
        clearanceType: mapClearanceType(cat),
        academicPeriod: 'Current Academic Period',
        status: evalRes.eligible ? 'CLEARED' : 'NOT_CLEARED',
        outstandingAmount: totals.outstandingBalance,
        reason: evalRes.note,
      };
    });
  }

  async getNotifications(identity: FinanceStudentIdentity): Promise<FinanceNotification[]> {
    const db = getDb();
    const regUpper = identity.studentRegNo.toUpperCase();
    const logs = (db.financeAuditLogs ?? [])
      .filter((log) => (log.studentRegNo ?? '').toUpperCase() === regUpper)
      .slice(0, 25);

    return logs.map((log) => {
      const act = log.action.toUpperCase();
      let type: FinanceNotification['type'] = 'PAYMENT_CONFIRMED';
      if (act.includes('FAIL') || act.includes('CANCEL')) type = 'PAYMENT_FAILED';
      else if (act.includes('RECEIPT')) type = 'RECEIPT_ISSUED';
      else if (act.includes('INSTALMENT')) type = 'INSTALMENT_DUE';
      else if (act.includes('SPONSOR') || act.includes('BURSARY')) type = 'SPONSOR_CONTRIBUTION';
      else if (act.includes('REFUND')) type = 'REFUND_UPDATE';
      else if (act.includes('CLEARANCE')) type = 'CLEARANCE_UPDATE';

      return {
        id: log.id,
        type,
        title: log.action.replaceAll('_', ' '),
        message: log.detail,
        createdAt: log.createdAt,
        read: false,
      };
    });
  }

  async createRequest(input: {
    authenticatedUserId: string;
    reason: string;
    requestedAmount: number;
    paymentId?: string;
    payoutChannel?: 'MPESA' | 'BANK';
    payoutAccount?: string;
  }): Promise<StudentRefundRequest> {
    const identity = resolveIdentityByUserId(input.authenticatedUserId);
    const db = getDb();
    const now = new Date().toISOString();
    const refund = {
      id: id('RFD'),
      studentId: identity.studentId,
      studentRegNo: identity.studentRegNo,
      studentName: identity.studentName,
      amount: input.requestedAmount,
      reason: input.reason,
      payoutChannel: input.payoutChannel === 'BANK' ? ('BANK' as const) : ('MPESA' as const),
      payoutAccount: input.payoutAccount || 'PENDING_CONFIRMATION',
      supportingReference: input.paymentId,
      status: 'PENDING' as const,
      requestedById: identity.studentId,
      createdAt: now,
      updatedAt: now,
    };
    db.financeRefundRequests.unshift(refund);
    saveDb(db);
    return {
      id: refund.id,
      reason: refund.reason,
      requestedAmount: refund.amount,
      paymentId: input.paymentId,
      status: 'SUBMITTED',
      submittedAt: now,
    };
  }

  async getMyRequests(authenticatedUserId: string): Promise<StudentRefundRequest[]> {
    const identity = resolveIdentityByUserId(authenticatedUserId);
    const db = getDb();
    const slice = ensureFinanceManagementSlice(db);
    const regUpper = identity.studentRegNo.toUpperCase();

    const managed = slice.managedRefunds
      .filter((r) => r.studentRegNo.toUpperCase() === regUpper)
      .map((r) => ({
        id: r.id,
        reason: r.reason,
        requestedAmount: r.amount,
        paymentId: r.paymentId,
        status: mapRefundStatus(r.status),
        submittedAt: r.createdAt,
        decisionReason: r.decisionNotes,
      }));

    const legacy = db.financeRefundRequests
      .filter((r) => r.studentRegNo.toUpperCase() === regUpper)
      .map((r) => ({
        id: r.id,
        reason: r.reason,
        requestedAmount: r.amount,
        paymentId: r.supportingReference,
        status: mapRefundStatus(r.status),
        submittedAt: r.createdAt,
        decisionReason: r.reviewerNotes,
      }));

    return [...managed, ...legacy];
  }
}

export const studentFinanceRepository = new StoreBackedStudentFinanceRepository();
