import { isMpesaSimulatorAllowed } from '../../lib/productionGuards.ts';
import crypto from 'node:crypto';
import {
  allocateFinanceReceiptNumber,
  getDb,
  saveDb,
  type PortalDatabase,
} from '../../data/store.ts';
import type {
  FeePaymentMethod,
  FeeTermInvoiceSummary,
  FinanceAdjustmentRecord,
  FinanceClearanceRecord,
  FinanceMonthlyTrendPoint,
  FinancePaymentPlanRecord,
  FinancePaymentRecord,
  FinanceReceiptRecord,
  FinanceReconciliationBatchRecord,
  FinanceReconciliationEntry,
  FinanceRefundRequestRecord,
  FinanceStudentAccountRecord,
  MpesaTransactionRecord,
  MpesaVerificationReceiptView,
  StaffLedgerEntryItem,
  StaffStudentFeeLedger,
} from './finance.types.ts';
import { mpesaService } from './mpesa/mpesa.service.ts';
import {
  extractCallbackMetadata,
  isDarajaConfigured,
  normalizeKenyanPhoneNumber,
} from './mpesa/mpesa.utils.ts';
import {
  FinanceHttpError,
  validateBankReferenceInput,
  validateDarajaCallbackPayload,
  validatePaymentPlanRequestInput,
  validateRefundRequestInput,
  validateStkPushInput,
} from './mpesa/mpesa.validation.ts';

export interface FinanceStudentIdentity {
  studentId: string;
  studentRegNo: string;
  studentName: string;
  programme?: string;
}

function createId(prefix: string): string {
  return `${prefix}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
}

interface ParsedDarajaC2b {
  transId: string;
  amount: number;
  phoneNumber: string;
  billRefNumber: string;
  transTime: string | null;
  businessShortCode: string;
}

function parseDarajaC2bPayload(body: unknown): ParsedDarajaC2b {
  const raw = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;
  const str = (key: string) => (raw[key] === undefined || raw[key] === null ? '' : String(raw[key]).trim());
  return {
    transId: str('TransID').toUpperCase(),
    amount: Number(raw.TransAmount ?? 0),
    phoneNumber: str('MSISDN'),
    billRefNumber: str('BillRefNumber'),
    transTime: str('TransTime') || null,
    businessShortCode: str('BusinessShortCode'),
  };
}

function findFeeAccountByReference(reference: string): FinanceStudentAccountRecord | null {
  const db = getDb();
  const normalized = reference.replace(/\s+/g, '').toUpperCase();
  if (!normalized) return null;
  const byFinanceAccount = db.financeStudentAccounts.find(
    (a) => a.studentRegNo.replace(/\s+/g, '').toUpperCase() === normalized
  );
  if (byFinanceAccount) return byFinanceAccount;
  const student = db.studentAccounts.find(
    (s) => s.admissionNumber.replace(/\s+/g, '').toUpperCase() === normalized
  );
  if (!student) return null;
  return (
    db.financeStudentAccounts.find(
      (a) => a.studentId === student.id || a.studentRegNo.toUpperCase() === student.admissionNumber.toUpperCase()
    ) ?? null
  );
}

function appendFinanceAudit(
  db: PortalDatabase,
  actor: { id: string; name: string; role: string },
  action: string,
  detail: string,
  studentRegNo?: string
) {
  db.financeAuditLogs.unshift({
    id: createId('FINAUD'),
    actorId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    studentRegNo,
    action,
    detail,
    createdAt: new Date().toISOString(),
  });
  if (db.financeAuditLogs.length > 500) {
    db.financeAuditLogs.length = 500;
  }
}

function ensureStudentAccount(
  db: PortalDatabase,
  identity: FinanceStudentIdentity
): FinanceStudentAccountRecord {
  const existing = db.financeStudentAccounts.find(
    (a) =>
      a.studentId === identity.studentId ||
      a.studentRegNo.toUpperCase() === identity.studentRegNo.toUpperCase()
  );
  if (existing) return existing;

  const account: FinanceStudentAccountRecord = {
    studentId: identity.studentId,
    studentRegNo: identity.studentRegNo,
    studentName: identity.studentName,
    programme: identity.programme || 'BSc. Computer Science',
    academicYear: '2026',
    termLabel: 'Academic Year 2026 · Semester 1',
    totalFees: 45000,
    nextInstalmentAmount: 15000,
    nextInstalmentDueDate: '2026-12-05',
    sponsorshipStatus: 'Self-Sponsored',
    updatedAt: new Date().toISOString(),
  };
  db.financeStudentAccounts.push(account);
  return account;
}

function computeAccountTotals(db: PortalDatabase, account: FinanceStudentAccountRecord) {
  const charges = db.financeLedgerCharges.filter(
    (c) =>
      c.studentId === account.studentId ||
      c.studentRegNo.toUpperCase() === account.studentRegNo.toUpperCase()
  );
  const chargeSum =
    charges.length > 0
      ? charges.reduce((sum, item) => sum + item.amount, 0)
      : account.totalFees;

  const payments = db.financePayments
    .filter(
      (p) =>
        p.studentId === account.studentId ||
        p.studentRegNo.toUpperCase() === account.studentRegNo.toUpperCase()
    )
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const totalPaid = payments
    .filter((p) => p.status === 'CONFIRMED')
    .reduce((sum, p) => sum + p.amount, 0);

  const totalFees = Math.max(0, chargeSum);
  const outstandingBalance = Math.max(0, totalFees - totalPaid);
  const progressPercent =
    totalFees > 0 ? Math.min(100, Math.round((totalPaid / totalFees) * 100)) : 100;
  const nextInstalment =
    outstandingBalance === 0
      ? 0
      : Math.min(outstandingBalance, account.nextInstalmentAmount || outstandingBalance);

  return {
    totalFees,
    totalPaid,
    outstandingBalance,
    nextInstalment,
    progressPercent,
    charges,
    payments,
  };
}

function refreshClearanceStatuses(
  db: PortalDatabase,
  account: FinanceStudentAccountRecord,
  progressPercent: number,
  outstandingBalance: number
): FinanceClearanceRecord[] {
  const existing = db.financeClearances.filter(
    (c) =>
      c.studentId === account.studentId ||
      c.studentRegNo.toUpperCase() === account.studentRegNo.toUpperCase()
  );
  const nowIso = new Date().toISOString();

  if (existing.length === 0) {
    const defaults: FinanceClearanceRecord[] = [
      {
        id: createId('FCLR'),
        studentId: account.studentId,
        studentRegNo: account.studentRegNo,
        category: 'REGISTRATION',
        label: 'Semester Unit Registration Clearance',
        thresholdPercent: 40,
        status: progressPercent >= 40 ? 'CLEARED' : 'HOLD',
        requirementNote:
          progressPercent >= 40
            ? `Minimum 40% fee requirement satisfied (${progressPercent}% paid).`
            : `Requires 40% minimum fee payment (${progressPercent}% paid).`,
        checkedAt: nowIso,
        checkedBy: 'Automated Finance Ledger',
      },
      {
        id: createId('FCLR'),
        studentId: account.studentId,
        studentRegNo: account.studentRegNo,
        category: 'EXAMINATION',
        label: 'Mid-Term CATs & Final Examination Permit',
        thresholdPercent: 75,
        status:
          outstandingBalance === 0
            ? 'CLEARED'
            : progressPercent >= 75
            ? 'PROVISIONAL'
            : 'HOLD',
        requirementNote:
          outstandingBalance === 0
            ? '100% fees settled — eligible for stamped Final Examination Card.'
            : `${progressPercent}% paid — KES ${outstandingBalance.toLocaleString()} outstanding.`,
        checkedAt: nowIso,
        checkedBy: 'Automated Finance Ledger',
      },
      {
        id: createId('FCLR'),
        studentId: account.studentId,
        studentRegNo: account.studentRegNo,
        category: 'GRADUATION',
        label: 'Final Transcript & Graduation Financial Clearance',
        thresholdPercent: 100,
        status: outstandingBalance === 0 ? 'CLEARED' : 'PENDING',
        requirementNote:
          outstandingBalance === 0
            ? 'Zero balance verified.'
            : 'Requires 100% settlement of all tuition & examination fees.',
        checkedAt: nowIso,
        checkedBy: 'Automated Finance Ledger',
      },
    ];
    db.financeClearances.push(...defaults);
    return defaults;
  }

  for (const clr of existing) {
    clr.checkedAt = nowIso;
    if (clr.category === 'REGISTRATION') {
      clr.status = progressPercent >= 40 ? 'CLEARED' : 'HOLD';
      clr.requirementNote =
        progressPercent >= 40
          ? `Minimum 40% fee payment met (${progressPercent}% paid).`
          : `Requires at least 40% fee settlement (${progressPercent}% paid).`;
    } else if (clr.category === 'EXAMINATION') {
      if (outstandingBalance === 0) {
        clr.status = 'CLEARED';
        clr.requirementNote = '100% fees settled — Final Examination Card unlocked.';
      } else if (progressPercent >= 75) {
        clr.status = 'PROVISIONAL';
        clr.requirementNote = `${progressPercent}% paid (CAT threshold cleared). Clear KES ${outstandingBalance.toLocaleString()} for final exams.`;
      } else {
        clr.status = 'PROVISIONAL';
        clr.requirementNote = `${progressPercent}% paid — pay KES ${Math.max(
          0,
          Math.ceil(account.totalFees * 0.75) - Math.round((account.totalFees * progressPercent) / 100)
        ).toLocaleString()}+ to reach 75% CAT threshold.`;
      }
    } else if (clr.category === 'GRADUATION') {
      clr.status = outstandingBalance === 0 ? 'CLEARED' : 'PENDING';
      clr.requirementNote =
        outstandingBalance === 0
          ? '100% settled — ready for transcript & graduation clearance.'
          : 'Requires 100% settlement of all academic & graduation fees.';
    }
  }

  return existing;
}

export function confirmPaymentAndIssueReceipt(
  db: PortalDatabase,
  payment: FinancePaymentRecord,
  receiptRef: string,
  actor: { id: string; name: string; role: string }
): FinanceReceiptRecord {
  const existingReceipt = db.financeReceipts.find((r) => r.paymentId === payment.id);
  if (existingReceipt) return existingReceipt;

  const account = db.financeStudentAccounts.find(
    (a) =>
      a.studentId === payment.studentId ||
      a.studentRegNo.toUpperCase() === payment.studentRegNo.toUpperCase()
  );

  const nowIso = new Date().toISOString();
  const receiptNumber = allocateFinanceReceiptNumber(db);
  const verificationCode = `VRF-${receiptRef.slice(-8).toUpperCase()}-${receiptNumber.slice(-2)}`;

  const receipt: FinanceReceiptRecord = {
    id: createId('RCT'),
    receiptNumber,
    paymentId: payment.id,
    studentId: payment.studentId,
    studentRegNo: payment.studentRegNo,
    studentName: payment.studentName,
    programme: account?.programme || 'BSc. Computer Science',
    academicYear: account?.academicYear || '2026',
    termLabel: account?.termLabel || 'Semester 1 (2026)',
    method: payment.method,
    referenceNumber: receiptRef,
    amount: payment.amount,
    description: payment.description,
    verificationCode,
    issuedAt: nowIso,
  };

  payment.status = 'CONFIRMED';
  payment.referenceNumber = receiptRef;
  payment.receiptId = receipt.id;
  payment.receiptNumber = receipt.receiptNumber;
  payment.paidAt = nowIso;
  payment.updatedAt = nowIso;

  db.financeReceipts.unshift(receipt);
  appendFinanceAudit(
    db,
    actor,
    'PAYMENT_CONFIRMED_RECEIPT_ISSUED',
    `Confirmed KES ${payment.amount.toLocaleString()} (${payment.method} · ${receiptRef}) -> ${receipt.receiptNumber}.`,
    payment.studentRegNo
  );

  if (account) {
    const totals = computeAccountTotals(db, account);
    refreshClearanceStatuses(db, account, totals.progressPercent, totals.outstandingBalance);
  }

  return receipt;
}

export const financeService = {
  getStudentOverview(identity: FinanceStudentIdentity) {
    const db = getDb();
    const account = ensureStudentAccount(db, identity);
    const totals = computeAccountTotals(db, account);
    const clearances = refreshClearanceStatuses(
      db,
      account,
      totals.progressPercent,
      totals.outstandingBalance
    );
    const examClearance = clearances.find((c) => c.category === 'EXAMINATION') ?? clearances[0];

    return {
      account,
      totalFees: totals.totalFees,
      totalPaid: totals.totalPaid,
      outstandingBalance: totals.outstandingBalance,
      nextInstalment: totals.nextInstalment,
      nextInstalmentDueDate: account.nextInstalmentDueDate,
      progressPercent: totals.progressPercent,
      clearanceStatus: examClearance?.status ?? 'PENDING',
      recentTransactions: totals.payments.slice(0, 6),
    };
  },

  getStudentStatement(identity: FinanceStudentIdentity, termFilter?: string) {
    const db = getDb();
    const account = ensureStudentAccount(db, identity);
    const totals = computeAccountTotals(db, account);

    const charges = termFilter
      ? totals.charges.filter((c) =>
          c.termLabel.toLowerCase().includes(termFilter.trim().toLowerCase())
        )
      : totals.charges;

    const confirmedPayments = totals.payments.filter((p) => p.status === 'CONFIRMED');
    const studentMpesaTx = db.mpesaTransactions.filter(
      (m) =>
        m.studentId === account.studentId ||
        m.studentRegNo.toUpperCase() === account.studentRegNo.toUpperCase()
    );
    const studentReceipts = db.financeReceipts.filter(
      (r) =>
        r.studentId === account.studentId ||
        r.studentRegNo.toUpperCase() === account.studentRegNo.toUpperCase()
    );

    type StatementRow = {
      id: string;
      date: string;
      termLabel?: string;
      reference: string;
      description: string;
      entryType: 'CHARGE' | 'PAYMENT' | 'CREDIT';
      paymentMethod?: FeePaymentMethod;
      channelLabel?: string;
      mpesaReceiptNumber?: string;
      checkoutRequestId?: string;
      merchantRequestId?: string;
      phoneNumber?: string;
      receiptNumber?: string;
      verificationCode?: string;
      verificationStatus?: 'VERIFIED_MPESA' | 'VERIFIED_RECEIPT' | 'BILLED' | 'CREDIT_NOTE';
      callbackReceivedAt?: string;
      resultDesc?: string;
      verificationMode?: 'LIVE_DARAJA' | 'SANDBOX_SIMULATOR';
      debit: number;
      credit: number;
      runningBalance: number;
    };

    const rawRows: Omit<StatementRow, 'runningBalance'>[] = [
      ...charges.map((c) => ({
        id: c.id,
        date: c.postedAt,
        termLabel: c.termLabel,
        reference: c.id,
        description: c.description,
        entryType: (c.amount < 0 ? 'CREDIT' : 'CHARGE') as 'CHARGE' | 'CREDIT',
        verificationStatus: (c.amount < 0 ? 'CREDIT_NOTE' : 'BILLED') as
          | 'CREDIT_NOTE'
          | 'BILLED',
        debit: c.amount > 0 ? c.amount : 0,
        credit: c.amount < 0 ? Math.abs(c.amount) : 0,
      })),
      ...confirmedPayments.map((p) => {
        const mpesa = studentMpesaTx.find((m) => m.paymentId === p.id);
        const receipt =
          studentReceipts.find((r) => r.paymentId === p.id) ||
          (p.receiptId ? studentReceipts.find((r) => r.id === p.receiptId) : undefined);
        const mpesaCode =
          mpesa?.mpesaReceiptNumber ||
          (p.method === 'MPESA' ? p.referenceNumber : undefined);

        return {
          id: p.id,
          date: p.paidAt || p.createdAt,
          termLabel: receipt?.termLabel || account.termLabel,
          reference: p.receiptNumber || p.referenceNumber,
          description: `${p.description} (${p.channelLabel})`,
          entryType: 'PAYMENT' as const,
          paymentMethod: p.method,
          channelLabel: p.channelLabel,
          mpesaReceiptNumber: mpesaCode,
          checkoutRequestId: mpesa?.checkoutRequestId,
          merchantRequestId: mpesa?.merchantRequestId,
          phoneNumber: mpesa?.phoneNumber || p.phoneNumber,
          receiptNumber: receipt?.receiptNumber || p.receiptNumber,
          verificationCode: receipt?.verificationCode,
          verificationStatus:
            p.method === 'MPESA' && (mpesa?.status === 'CONFIRMED' || Boolean(mpesaCode))
              ? ('VERIFIED_MPESA' as const)
              : ('VERIFIED_RECEIPT' as const),
          callbackReceivedAt: mpesa?.callbackReceivedAt || p.paidAt,
          resultDesc: mpesa?.resultDesc,
          verificationMode: mpesa?.mode,
          debit: 0,
          credit: p.amount,
        };
      }),
    ].sort((a, b) => a.date.localeCompare(b.date));

    let running = 0;
    const entries: StatementRow[] = rawRows.map((row) => {
      running = Math.max(0, running + row.debit - row.credit);
      return { ...row, runningBalance: running };
    });

    // Build downloadable term invoices grouped chronologically by term
    const invoiceGroups = new Map<
      string,
      {
        termLabel: string;
        academicYear: string;
        earliestDate: string;
        items: FeeTermInvoiceSummary['items'];
      }
    >();

    for (const c of charges) {
      if (c.amount <= 0) continue;
      const key = `${c.academicYear}::${c.termLabel}`;
      const bucket = invoiceGroups.get(key) ?? {
        termLabel: c.termLabel,
        academicYear: c.academicYear,
        earliestDate: c.postedAt,
        items: [],
      };
      if (c.postedAt < bucket.earliestDate) {
        bucket.earliestDate = c.postedAt;
      }
      bucket.items.push({
        id: c.id,
        category: c.category,
        description: c.description,
        amount: c.amount,
        postedAt: c.postedAt,
      });
      invoiceGroups.set(key, bucket);
    }

    if (invoiceGroups.size === 0 && totals.totalFees > 0 && !termFilter) {
      invoiceGroups.set(`${account.academicYear}::${account.termLabel}`, {
        termLabel: account.termLabel,
        academicYear: account.academicYear,
        earliestDate: account.updatedAt,
        items: [
          {
            id: `INV-ITEM-${account.academicYear}`,
            category: 'TUITION',
            description: `${account.programme} — Consolidated Term Fee`,
            amount: totals.totalFees,
            postedAt: account.updatedAt,
          },
        ],
      });
    }

    const sortedGroups = Array.from(invoiceGroups.values()).sort((a, b) =>
      a.earliestDate.localeCompare(b.earliestDate)
    );
    const totalCreditsOffset = charges
      .filter((c) => c.amount < 0)
      .reduce((sum, c) => sum + Math.abs(c.amount), 0);
    let remainingPaidPool = totals.totalPaid + totalCreditsOffset;

    const termInvoices: FeeTermInvoiceSummary[] = sortedGroups.map((group, index) => {
      const totalBilled = group.items.reduce((sum, item) => sum + item.amount, 0);
      const totalCredited = Math.min(totalBilled, Math.max(0, remainingPaidPool));
      remainingPaidPool = Math.max(0, remainingPaidPool - totalCredited);
      const balanceDue = Math.max(0, totalBilled - totalCredited);
      const semMatch = group.termLabel.match(/semester\s*(\d+)|term\s*(\d+)/i);
      const termSuffix = semMatch
        ? `S${semMatch[1] || semMatch[2]}`
        : `T${index + 1}`;
      const status: FeeTermInvoiceSummary['status'] =
        balanceDue === 0 ? 'PAID' : totalCredited > 0 ? 'PARTIAL' : 'DUE';

      return {
        invoiceNumber: `INV-${group.academicYear}-${termSuffix}-${String(index + 1).padStart(2, '0')}`,
        termLabel: group.termLabel,
        academicYear: group.academicYear,
        dueDate: account.nextInstalmentDueDate,
        totalBilled,
        totalCredited,
        balanceDue,
        status,
        items: group.items,
      };
    });

    const mpesaVerifications: MpesaVerificationReceiptView[] = confirmedPayments
      .filter((p) => p.method === 'MPESA')
      .map((p) => {
        const mpesa = studentMpesaTx.find((m) => m.paymentId === p.id);
        const receipt =
          studentReceipts.find((r) => r.paymentId === p.id) ||
          (p.receiptId ? studentReceipts.find((r) => r.id === p.receiptId) : undefined);
        const code = mpesa?.mpesaReceiptNumber || p.referenceNumber;
        return {
          paymentId: p.id,
          mpesaReceiptNumber: code,
          receiptNumber: receipt?.receiptNumber || p.receiptNumber || p.id,
          verificationCode:
            receipt?.verificationCode || `VRF-${code.slice(-8).toUpperCase()}-MP`,
          checkoutRequestId: mpesa?.checkoutRequestId || `CHK-${p.id}`,
          merchantRequestId: mpesa?.merchantRequestId,
          phoneNumber: mpesa?.phoneNumber || p.phoneNumber,
          amount: p.amount,
          accountReference: mpesa?.accountReference || account.studentRegNo,
          paidAt: p.paidAt || p.createdAt,
          callbackReceivedAt: mpesa?.callbackReceivedAt || p.paidAt,
          resultCode: mpesa?.resultCode ?? 0,
          resultDesc:
            mpesa?.resultDesc || 'The service request is processed successfully.',
          mode: mpesa?.mode || 'SANDBOX_SIMULATOR',
          status: mpesa?.status || 'CONFIRMED',
        };
      })
      .sort((a, b) => b.paidAt.localeCompare(a.paidAt));

    return {
      account,
      totalFees: totals.totalFees,
      totalPaid: totals.totalPaid,
      outstandingBalance: totals.outstandingBalance,
      entries,
      termInvoices,
      mpesaVerifications,
    };
  },

  verifyMpesaReceiptForStudent(identity: FinanceStudentIdentity, rawQuery: string) {
    const query = String(rawQuery ?? '').trim().toUpperCase();
    if (!query) {
      throw new FinanceHttpError(
        400,
        'Enter an M-Pesa confirmation code, CheckoutRequestID, or official receipt number to verify.'
      );
    }

    const statement = this.getStudentStatement(identity);
    const match = (statement.mpesaVerifications ?? []).find(
      (item) =>
        item.mpesaReceiptNumber.toUpperCase() === query ||
        item.checkoutRequestId.toUpperCase() === query ||
        item.receiptNumber.toUpperCase() === query ||
        item.verificationCode.toUpperCase() === query ||
        item.paymentId.toUpperCase() === query
    );

    if (!match) {
      throw new FinanceHttpError(
        404,
        `No verified M-Pesa transaction matching "${rawQuery.trim()}" was found on your ledger.`
      );
    }

    return match;
  },

  listStudentPayments(
    identity: FinanceStudentIdentity,
    filters?: { status?: string; method?: string; search?: string }
  ) {
    const db = getDb();
    const account = ensureStudentAccount(db, identity);
    const totals = computeAccountTotals(db, account);
    const q = (filters?.search ?? '').trim().toLowerCase();

    const items = totals.payments.filter((p) => {
      if (filters?.status && filters.status !== 'ALL' && p.status !== filters.status) {
        return false;
      }
      if (filters?.method && filters.method !== 'ALL' && p.method !== filters.method) {
        return false;
      }
      if (!q) return true;
      return (
        p.id.toLowerCase().includes(q) ||
        p.referenceNumber.toLowerCase().includes(q) ||
        (p.receiptNumber ?? '').toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q)
      );
    });

    return items.map((p) => {
      const mpesa = db.mpesaTransactions.find((m) => m.paymentId === p.id);
      return {
        ...p,
        checkoutRequestId: mpesa?.checkoutRequestId,
        mpesaReceiptNumber: mpesa?.mpesaReceiptNumber,
        resultDesc: mpesa?.resultDesc,
      };
    });
  },

  getStudentPaymentById(identity: FinanceStudentIdentity, paymentId: string) {
    const db = getDb();
    const payment = db.financePayments.find(
      (p) =>
        p.id === paymentId &&
        (p.studentId === identity.studentId ||
          p.studentRegNo.toUpperCase() === identity.studentRegNo.toUpperCase())
    );
    if (!payment) {
      throw new FinanceHttpError(404, 'Payment record not found.');
    }
    const mpesa = db.mpesaTransactions.find((m) => m.paymentId === payment.id);
    const receipt = payment.receiptId
      ? db.financeReceipts.find((r) => r.id === payment.receiptId)
      : undefined;
    return { payment, mpesa, receipt };
  },

  async initiateMpesaStkPush(
    identity: FinanceStudentIdentity,
    body: unknown,
    idempotencyKeyHeader?: string
  ) {
    const { phoneNumber, amount, idempotencyKey } = validateStkPushInput(
      body,
      idempotencyKeyHeader
    );

    const db = getDb();
    const account = ensureStudentAccount(db, identity);
    const totals = computeAccountTotals(db, account);

    // Idempotency return for same key belonging to this student
    const existingByKey = db.financePayments.find(
      (p) =>
        p.idempotencyKey === idempotencyKey &&
        (p.studentId === account.studentId ||
          p.studentRegNo.toUpperCase() === account.studentRegNo.toUpperCase())
    );
    if (existingByKey) {
      const existingMpesa = db.mpesaTransactions.find(
        (m) => m.paymentId === existingByKey.id
      );
      return {
        payment: existingByKey,
        mpesaTransaction: existingMpesa,
        customerMessage:
          existingMpesa?.resultDesc || 'Existing M-Pesa STK request returned idempotently.',
        reusedIdempotencyKey: true,
      };
    }

    if (totals.outstandingBalance <= 0) {
      throw new FinanceHttpError(409, 'Your fee balance is already settled in full (KES 0).');
    }
    if (amount > totals.outstandingBalance) {
      throw new FinanceHttpError(
        400,
        `Payment amount KES ${amount.toLocaleString()} exceeds your outstanding fee balance of KES ${totals.outstandingBalance.toLocaleString()}.`
      );
    }

    const stk = await mpesaService.initiateStkPush({
      phoneNumber,
      amount,
      accountReference: account.studentRegNo,
      transactionDesc: 'College Fee',
    });

    const nowIso = new Date().toISOString();
    const paymentId = createId('TX');

    const payment: FinancePaymentRecord = {
      id: paymentId,
      studentId: account.studentId,
      studentRegNo: account.studentRegNo,
      studentName: account.studentName,
      method: 'MPESA',
      channelLabel: 'M-Pesa STK Push',
      referenceNumber: stk.checkoutRequestId,
      idempotencyKey,
      phoneNumber,
      amount,
      status: 'PENDING',
      description: `Fee payment — M-Pesa STK Push (${phoneNumber})`,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const mpesaTx: MpesaTransactionRecord = {
      id: createId('MPESA'),
      paymentId,
      studentId: account.studentId,
      studentRegNo: account.studentRegNo,
      phoneNumber,
      amount,
      accountReference: account.studentRegNo,
      transactionDesc: 'College Fee Payment',
      merchantRequestId: stk.merchantRequestId,
      checkoutRequestId: stk.checkoutRequestId,
      status: 'PENDING',
      mode: stk.mode,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    db.financePayments.unshift(payment);
    db.mpesaTransactions.unshift(mpesaTx);
    appendFinanceAudit(
      db,
      { id: account.studentId, name: account.studentName, role: 'STUDENT' },
      'MPESA_STK_INITIATED',
      `Initiated KES ${amount.toLocaleString()} M-Pesa STK Push (${stk.mode}) to ${phoneNumber}.`,
      account.studentRegNo
    );
    saveDb(db);

    return {
      payment,
      mpesaTransaction: mpesaTx,
      customerMessage: stk.customerMessage,
      reusedIdempotencyKey: false,
    };
  },

  processMpesaCallback(body: unknown) {
    const parsed = validateDarajaCallbackPayload(body);
    const db = getDb();

    const mpesaTx = db.mpesaTransactions.find(
      (item) => item.checkoutRequestId === parsed.checkoutRequestId
    );
    if (!mpesaTx) {
      return {
        processed: false,
        status: 'NOT_FOUND',
        checkoutRequestId: parsed.checkoutRequestId,
      };
    }

    const payment = db.financePayments.find((item) => item.id === mpesaTx.paymentId);
    if (!payment) {
      throw new FinanceHttpError(404, 'Linked fee payment record not found.');
    }

    // Strict idempotency guard: a repeated successful callback must not issue another receipt.
    if (mpesaTx.status === 'CONFIRMED' || payment.status === 'CONFIRMED') {
      const receipt = db.financeReceipts.find((item) => item.paymentId === payment.id);
      return {
        processed: true,
        alreadyProcessed: true,
        status: payment.status,
        payment,
        receipt,
      };
    }

    // Do not allow a callback to settle a failed, cancelled, reversed, or otherwise terminal payment.
    if (payment.status !== 'PENDING' || mpesaTx.status !== 'PENDING') {
      return {
        processed: false,
        status: 'INVALID_STATE',
        paymentStatus: payment.status,
      };
    }

    const nowIso = new Date().toISOString();
    mpesaTx.callbackReceivedAt = nowIso;
    mpesaTx.resultCode = parsed.resultCode;
    mpesaTx.resultDesc = parsed.resultDesc;
    mpesaTx.rawCallback = body;
    mpesaTx.updatedAt = nowIso;

    if (parsed.resultCode !== 0) {
      const cancelled = parsed.resultCode === 1032;
      mpesaTx.status = cancelled ? 'CANCELLED' : 'FAILED';
      payment.status = cancelled ? 'CANCELLED' : 'FAILED';
      payment.failureReason = parsed.resultDesc;
      payment.updatedAt = nowIso;

      appendFinanceAudit(
        db,
        { id: 'system-mpesa-callback', name: 'Safaricom Daraja Callback', role: 'SYSTEM' },
        cancelled ? 'MPESA_STK_CANCELLED' : 'MPESA_STK_FAILED',
        `Checkout ${mpesaTx.checkoutRequestId}: ${parsed.resultDesc}`,
        payment.studentRegNo
      );
      saveDb(db);

      return {
        processed: true,
        alreadyProcessed: false,
        status: payment.status,
        payment,
      };
    }

    // Successful callback verification: exact amount, valid M-Pesa receipt format, matching phone, no replay
    const metadata = extractCallbackMetadata(parsed.callbackItems);
    if (
      metadata.amount === undefined ||
      !Number.isFinite(metadata.amount) ||
      metadata.amount <= 0
    ) {
      throw new FinanceHttpError(
        400,
        'Successful M-Pesa callback is missing a valid amount.'
      );
    }

    if (Math.round(metadata.amount) !== payment.amount) {
      appendFinanceAudit(
        db,
        { id: 'system-mpesa-callback', name: 'Safaricom Daraja Callback', role: 'SYSTEM' },
        'MPESA_AMOUNT_MISMATCH',
        `Expected KES ${payment.amount}; received KES ${metadata.amount}. Payment not settled.`,
        payment.studentRegNo
      );
      saveDb(db);
      throw new FinanceHttpError(
        409,
        'M-Pesa callback amount does not match the initiated payment.'
      );
    }

    const receiptNumberMpesa = String(metadata.mpesaReceiptNumber ?? '')
      .trim()
      .toUpperCase();
    if (!receiptNumberMpesa || receiptNumberMpesa.length < 6) {
      throw new FinanceHttpError(
        400,
        'Successful callback is missing a valid M-Pesa receipt number.'
      );
    }
    if (!/^([A-Z0-9]{6,20})$/.test(receiptNumberMpesa)) {
      throw new FinanceHttpError(400, 'Invalid M-Pesa receipt number format.');
    }

    if (metadata.phoneNumber) {
      const callbackPhone = normalizeKenyanPhoneNumber(String(metadata.phoneNumber));
      const initiatedPhone = normalizeKenyanPhoneNumber(
        payment.phoneNumber ?? mpesaTx.phoneNumber
      );
      if (!callbackPhone || !initiatedPhone || callbackPhone !== initiatedPhone) {
        throw new FinanceHttpError(
          409,
          'M-Pesa callback phone number does not match the initiated payment.'
        );
      }
    }

    const duplicateReceipt = db.mpesaTransactions.find(
      (item) =>
        item.id !== mpesaTx.id &&
        item.mpesaReceiptNumber?.toUpperCase() === receiptNumberMpesa
    );
    if (duplicateReceipt) {
      throw new FinanceHttpError(409, 'This M-Pesa receipt has already been used.');
    }

    // Never overwrite payment.amount with callback metadata; the initiated amount is authoritative.
    mpesaTx.mpesaReceiptNumber = receiptNumberMpesa;
    mpesaTx.transactionDate = metadata.transactionDate || nowIso;
    mpesaTx.status = 'CONFIRMED';
    mpesaTx.amount = payment.amount;
    mpesaTx.updatedAt = nowIso;

    payment.status = 'CONFIRMED';
    payment.paidAt = nowIso;
    payment.updatedAt = nowIso;

    const receipt = confirmPaymentAndIssueReceipt(db, payment, receiptNumberMpesa, {
      id: 'system-mpesa-callback',
      name: 'Safaricom Daraja Callback',
      role: 'SYSTEM',
    });

    appendFinanceAudit(
      db,
      { id: 'system-mpesa-callback', name: 'Safaricom Daraja Callback', role: 'SYSTEM' },
      'MPESA_PAYMENT_CONFIRMED',
      `Confirmed KES ${payment.amount.toLocaleString()} using receipt ${receiptNumberMpesa}.`,
      payment.studentRegNo
    );
    saveDb(db);

    return {
      processed: true,
      alreadyProcessed: false,
      status: 'CONFIRMED',
      payment,
      receipt,
    };
  },

  processMpesaC2bValidation(body: unknown) {
    const parsed = parseDarajaC2bPayload(body);
    if (!parsed.transId || !parsed.billRefNumber || !(parsed.amount > 0)) {
      return { accepted: false, reason: 'Malformed C2B validation payload.' };
    }
    const account = findFeeAccountByReference(parsed.billRefNumber);
    if (!account) {
      return { accepted: false, reason: 'Account reference not recognised.' };
    }
    return { accepted: true, reason: 'Accepted' };
  },

  processMpesaC2bConfirmation(body: unknown) {
    const parsed = parseDarajaC2bPayload(body);
    const db = getDb();
    const actor = { id: 'system-mpesa-c2b', name: 'Safaricom Daraja C2B', role: 'SYSTEM' };
    if (!parsed.transId || !(parsed.amount > 0)) {
      appendFinanceAudit(db, actor, 'MPESA_C2B_REJECTED', 'C2B confirmation missing transaction id or amount.', parsed.billRefNumber);
      saveDb(db);
      return { processed: false, status: 'INVALID_PAYLOAD' };
    }
    const duplicate = db.mpesaTransactions.find(
      (item) => item.mpesaReceiptNumber?.toUpperCase() === parsed.transId.toUpperCase()
    );
    if (duplicate) {
      return { processed: true, alreadyProcessed: true, status: 'CONFIRMED' };
    }
    const account = findFeeAccountByReference(parsed.billRefNumber);
    if (!account) {
      appendFinanceAudit(db, actor, 'MPESA_C2B_UNMATCHED', `C2B ${parsed.transId} KES ${parsed.amount} could not be matched to a student account (ref ${parsed.billRefNumber}).`, parsed.billRefNumber);
      saveDb(db);
      return { processed: false, status: 'ACCOUNT_NOT_FOUND' };
    }

    const nowIso = new Date().toISOString();
    const payment: FinancePaymentRecord = {
      id: createId('PAY'),
      studentId: account.studentId,
      studentRegNo: account.studentRegNo,
      studentName: account.studentName,
      method: 'MPESA',
      channelLabel: 'M-Pesa PayBill (C2B)',
      referenceNumber: parsed.transId,
      phoneNumber: parsed.phoneNumber ? normalizeKenyanPhoneNumber(parsed.phoneNumber) ?? parsed.phoneNumber : undefined,
      amount: Math.round(parsed.amount),
      status: 'PENDING',
      description: 'Fee payment via M-Pesa PayBill (C2B)',
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    db.financePayments.unshift(payment);

    const mpesaTx: MpesaTransactionRecord = {
      id: createId('MPX'),
      paymentId: payment.id,
      studentId: account.studentId,
      studentRegNo: account.studentRegNo,
      phoneNumber: payment.phoneNumber ?? '',
      amount: payment.amount,
      accountReference: parsed.billRefNumber,
      transactionDesc: 'C2B PayBill fee payment',
      merchantRequestId: parsed.transId,
      checkoutRequestId: `C2B-${parsed.transId}`,
      mpesaReceiptNumber: parsed.transId,
      transactionDate: parsed.transTime ?? nowIso,
      resultCode: 0,
      resultDesc: 'C2B payment completed',
      status: 'CONFIRMED',
      mode: isDarajaConfigured() ? 'LIVE_DARAJA' : 'SANDBOX_SIMULATOR',
      callbackReceivedAt: nowIso,
      rawCallback: body,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    db.mpesaTransactions.unshift(mpesaTx);

    const receipt = confirmPaymentAndIssueReceipt(db, payment, parsed.transId, actor);
    appendFinanceAudit(
      db,
      actor,
      'MPESA_C2B_PAYMENT_CONFIRMED',
      `Confirmed KES ${payment.amount.toLocaleString()} via C2B PayBill (receipt ${parsed.transId}).`,
      payment.studentRegNo
    );
    saveDb(db);
    return { processed: true, alreadyProcessed: false, status: 'CONFIRMED', payment, receipt };
  },

  completeSandboxStkPayment(
    identity: FinanceStudentIdentity,
    paymentId: string,
    outcome: 'SUCCESS' | 'CANCELLED' | 'FAILED' = 'SUCCESS'
  ) {
    const db = getDb();
    const payment = db.financePayments.find(
      (p) =>
        p.id === paymentId &&
        (p.studentId === identity.studentId ||
          p.studentRegNo.toUpperCase() === identity.studentRegNo.toUpperCase())
    );
    if (!payment) {
      throw new FinanceHttpError(404, 'M-Pesa payment session not found.');
    }
    const mpesaTx = db.mpesaTransactions.find((m) => m.paymentId === payment.id);
    if (!mpesaTx) {
      throw new FinanceHttpError(404, 'M-Pesa transaction metadata not found.');
    }

    if (!isMpesaSimulatorAllowed()) {
      throw new FinanceHttpError(403, 'The M-Pesa simulator is disabled in production.');
    }

    if (mpesaTx.mode !== 'SANDBOX_SIMULATOR') {
      throw new FinanceHttpError(
        409,
        'Live Daraja transactions can only be settled by Safaricom callback.'
      );
    }

    const fakeCode = `Q${crypto.randomBytes(4).toString('hex').toUpperCase()}`.slice(0, 10);
    const callbackPayload =
      outcome === 'SUCCESS'
        ? {
            Body: {
              stkCallback: {
                MerchantRequestID: mpesaTx.merchantRequestId,
                CheckoutRequestID: mpesaTx.checkoutRequestId,
                ResultCode: 0,
                ResultDesc: 'The service request is processed successfully.',
                CallbackMetadata: {
                  Item: [
                    { Name: 'Amount', Value: payment.amount },
                    { Name: 'MpesaReceiptNumber', Value: fakeCode },
                    { Name: 'TransactionDate', Value: Date.now().toString() },
                    { Name: 'PhoneNumber', Value: mpesaTx.phoneNumber },
                  ],
                },
              },
            },
          }
        : {
            Body: {
              stkCallback: {
                MerchantRequestID: mpesaTx.merchantRequestId,
                CheckoutRequestID: mpesaTx.checkoutRequestId,
                ResultCode: outcome === 'CANCELLED' ? 1032 : 1037,
                ResultDesc:
                  outcome === 'CANCELLED'
                    ? 'Request cancelled by user.'
                    : 'DS timeout user cannot be reached.',
              },
            },
          };

    return this.processMpesaCallback(callbackPayload);
  },

  /** C2B validation: accept only payments whose BillRefNumber is a known student registration number. */
  validateMpesaC2b(body: unknown) {
    const b = (body ?? {}) as Record<string, unknown>;
    const regNo = String(b.BillRefNumber ?? '').trim().toUpperCase();
    const amount = Number(b.TransAmount);
    const db = getDb();
    const account = db.financeStudentAccounts.find((a) => a.studentRegNo.toUpperCase() === regNo);
    if (!account) return { ResultCode: 'C2B00012', ResultDesc: 'Invalid account number' };
    if (!Number.isFinite(amount) || amount < 1) return { ResultCode: 'C2B00013', ResultDesc: 'Invalid amount' };
    return { ResultCode: '0', ResultDesc: 'Accepted' };
  },

  /** C2B confirmation (paybill/till payments made outside the app). Idempotent on TransID. */
  processMpesaC2bConfirmation(body: unknown) {
    const b = (body ?? {}) as Record<string, unknown>;
    const transId = String(b.TransID ?? '').trim().toUpperCase();
    const regNo = String(b.BillRefNumber ?? '').trim().toUpperCase();
    const amount = Math.round(Number(b.TransAmount));
    if (!transId || !Number.isFinite(amount) || amount < 1) {
      throw new FinanceHttpError(400, 'Malformed C2B confirmation payload.');
    }
    const db = getDb();
    const duplicate = db.financePayments.find(
      (p) => p.method === 'MPESA' && p.referenceNumber.toUpperCase() === transId
    );
    if (duplicate) return { processed: false, status: 'DUPLICATE', transId };

    const account = db.financeStudentAccounts.find((a) => a.studentRegNo.toUpperCase() === regNo);
    const nowIso = new Date().toISOString();
    const actor = { id: 'system-mpesa-c2b', name: 'M-Pesa C2B', role: 'SYSTEM' };
    if (!account) {
      // Money received for an unknown account: keep it visible for manual reconciliation.
      appendFinanceAudit(
        db, actor, 'C2B_UNMATCHED_PAYMENT',
        `Unmatched C2B ${transId} KES ${amount} (BillRef "${String(b.BillRefNumber ?? '')}").`, regNo || 'UNKNOWN'
      );
      saveDb(db);
      return { processed: false, status: 'UNMATCHED', transId };
    }
    const payment: FinancePaymentRecord = {
      id: createId('TX'),
      studentId: account.studentId,
      studentRegNo: account.studentRegNo,
      studentName: account.studentName,
      method: 'MPESA',
      channelLabel: 'M-Pesa · Paybill (C2B)',
      referenceNumber: transId,
      phoneNumber: b.MSISDN ? String(b.MSISDN) : undefined,
      amount,
      status: 'PENDING',
      description: `M-Pesa paybill payment ${transId}`,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    db.financePayments.unshift(payment);
    const receipt = confirmPaymentAndIssueReceipt(db, payment, transId, actor);
    saveDb(db);
    return { processed: true, status: 'CONFIRMED', transId, receiptNumber: receipt.receiptNumber };
  },

  /** Asks Daraja for the true result of a still-pending STK push and applies it. */
  async reconcileStkPayment(checkoutRequestId: string) {
    const db = getDb();
    const tx = db.mpesaTransactions.find((m) => m.checkoutRequestId === checkoutRequestId);
    if (!tx) throw new FinanceHttpError(404, 'STK request not found.');
    if (tx.status === 'CONFIRMED') return { status: 'CONFIRMED' as const };
    const q = await mpesaService.queryStkStatus(checkoutRequestId);
    if (q.resultCode === 0) {
      // Success without metadata: the callback carries the receipt number, so flag for follow-up.
      return { status: 'PENDING_CALLBACK' as const, resultDesc: q.resultDesc };
    }
    const payment = db.financePayments.find((p) => p.id === tx.paymentId);
    if (payment && payment.status === 'PENDING') {
      payment.status = 'FAILED';
      payment.failureReason = q.resultDesc || 'Payment not completed.';
      payment.updatedAt = new Date().toISOString();
    }
    tx.resultCode = q.resultCode;
    tx.resultDesc = q.resultDesc;
    saveDb(db);
    return { status: 'FAILED' as const, resultDesc: q.resultDesc };
  },

  submitBankReference(identity: FinanceStudentIdentity, body: unknown) {
    const input = validateBankReferenceInput(body);
    const db = getDb();
    const account = ensureStudentAccount(db, identity);

    const dupRef = db.financePayments.find(
      (p) =>
        p.method === 'BANK' &&
        p.referenceNumber.toUpperCase() === input.referenceNumber.toUpperCase() &&
        p.status !== 'FAILED' &&
        p.status !== 'CANCELLED'
    );
    if (dupRef) {
      throw new FinanceHttpError(
        409,
        `Bank reference ${input.referenceNumber} has already been submitted.`
      );
    }

    const nowIso = new Date().toISOString();
    const payment: FinancePaymentRecord = {
      id: createId('TX'),
      studentId: account.studentId,
      studentRegNo: account.studentRegNo,
      studentName: account.studentName,
      method: 'BANK',
      channelLabel: `${input.bankName} Deposit`,
      bankName: input.bankName,
      referenceNumber: input.referenceNumber,
      amount: input.amount,
      status: 'PENDING',
      description: input.notes
        ? `Bank deposit (${input.bankName} · ${input.depositedAt}): ${input.notes}`
        : `Bank deposit / EFT (${input.bankName} · ${input.depositedAt})`,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    db.financePayments.unshift(payment);
    appendFinanceAudit(
      db,
      { id: account.studentId, name: account.studentName, role: 'STUDENT' },
      'BANK_REFERENCE_SUBMITTED',
      `Submitted ${input.bankName} deposit ref ${input.referenceNumber} for KES ${input.amount.toLocaleString()} (awaiting Finance verification).`,
      account.studentRegNo
    );
    saveDb(db);

    return payment;
  },

  listStudentReceipts(identity: FinanceStudentIdentity) {
    const db = getDb();
    ensureStudentAccount(db, identity);
    return db.financeReceipts
      .filter(
        (r) =>
          r.studentId === identity.studentId ||
          r.studentRegNo.toUpperCase() === identity.studentRegNo.toUpperCase()
      )
      .sort((a, b) => b.issuedAt.localeCompare(a.issuedAt));
  },

  getStudentReceipt(identity: FinanceStudentIdentity, receiptId: string) {
    const db = getDb();
    const receipt = db.financeReceipts.find(
      (r) =>
        (r.id === receiptId || r.receiptNumber === receiptId) &&
        (r.studentId === identity.studentId ||
          r.studentRegNo.toUpperCase() === identity.studentRegNo.toUpperCase())
    );
    if (!receipt) {
      throw new FinanceHttpError(404, 'Receipt not found.');
    }
    return receipt;
  },

  listFeeStructures(programmeCode?: string) {
    const db = getDb();
    if (!programmeCode) return db.financeFeeStructures;
    return db.financeFeeStructures.filter((s) =>
      s.programmeCode.toLowerCase().includes(programmeCode.trim().toLowerCase())
    );
  },

  getPaymentPlans(identity: FinanceStudentIdentity) {
    const db = getDb();
    ensureStudentAccount(db, identity);
    return db.financePaymentPlans.filter(
      (p) =>
        p.studentId === identity.studentId ||
        p.studentRegNo.toUpperCase() === identity.studentRegNo.toUpperCase()
    );
  },

  requestPaymentPlan(identity: FinanceStudentIdentity, body: unknown) {
    const { instalmentCount, requestedNotes } = validatePaymentPlanRequestInput(body);
    const db = getDb();
    const account = ensureStudentAccount(db, identity);
    const totals = computeAccountTotals(db, account);

    if (totals.outstandingBalance <= 0) {
      throw new FinanceHttpError(409, 'You have no outstanding fee balance requiring a payment plan.');
    }

    const baseAmount = Math.floor(totals.outstandingBalance / instalmentCount);
    const remainder = totals.outstandingBalance - baseAmount * instalmentCount;
    const now = Date.now();
    const instalments = Array.from({ length: instalmentCount }, (_, idx) => ({
      id: createId('INST'),
      label: `Requested Instalment ${idx + 1} of ${instalmentCount}`,
      dueDate: new Date(now + (idx + 1) * 14 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
      amount: idx === instalmentCount - 1 ? baseAmount + remainder : baseAmount,
      paidAmount: 0,
      status: 'UPCOMING' as const,
    }));

    const nowIso = new Date().toISOString();
    const plan: FinancePaymentPlanRecord = {
      id: createId('FPLAN'),
      studentId: account.studentId,
      studentRegNo: account.studentRegNo,
      studentName: account.studentName,
      termLabel: account.termLabel,
      totalCoveredAmount: totals.outstandingBalance,
      instalments,
      status: 'PENDING_APPROVAL',
      requestedNotes,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    db.financePaymentPlans.unshift(plan);
    appendFinanceAudit(
      db,
      { id: account.studentId, name: account.studentName, role: 'STUDENT' },
      'PAYMENT_PLAN_REQUESTED',
      `Requested ${instalmentCount}-instalment plan covering KES ${totals.outstandingBalance.toLocaleString()}.`,
      account.studentRegNo
    );
    saveDb(db);
    return plan;
  },

  getFinancialClearance(identity: FinanceStudentIdentity) {
    const db = getDb();
    const account = ensureStudentAccount(db, identity);
    const totals = computeAccountTotals(db, account);
    const items = refreshClearanceStatuses(
      db,
      account,
      totals.progressPercent,
      totals.outstandingBalance
    );
    saveDb(db);

    return {
      progressPercent: totals.progressPercent,
      outstandingBalance: totals.outstandingBalance,
      totalFees: totals.totalFees,
      totalPaid: totals.totalPaid,
      items,
    };
  },

  listRefundRequests(identity: FinanceStudentIdentity) {
    const db = getDb();
    ensureStudentAccount(db, identity);
    return db.financeRefundRequests
      .filter(
        (r) =>
          r.studentId === identity.studentId ||
          r.studentRegNo.toUpperCase() === identity.studentRegNo.toUpperCase()
      )
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  submitRefundRequest(identity: FinanceStudentIdentity, body: unknown) {
    const input = validateRefundRequestInput(body);
    const db = getDb();
    const account = ensureStudentAccount(db, identity);
    const totals = computeAccountTotals(db, account);

    if (input.amount > totals.totalPaid) {
      throw new FinanceHttpError(
        400,
        `Requested refund KES ${input.amount.toLocaleString()} exceeds verified paid fees (KES ${totals.totalPaid.toLocaleString()}).`
      );
    }

    const nowIso = new Date().toISOString();
    const refund: FinanceRefundRequestRecord = {
      id: createId('RFD'),
      studentId: account.studentId,
      studentRegNo: account.studentRegNo,
      studentName: account.studentName,
      amount: input.amount,
      reason: input.reason,
      payoutChannel: input.payoutChannel,
      payoutAccount: input.payoutAccount,
      supportingReference: input.supportingReference,
      status: 'PENDING',
      requestedById: account.studentId,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    db.financeRefundRequests.unshift(refund);
    appendFinanceAudit(
      db,
      { id: account.studentId, name: account.studentName, role: 'STUDENT' },
      'REFUND_REQUEST_SUBMITTED',
      `Submitted refund request ${refund.id} for KES ${input.amount.toLocaleString()} via ${input.payoutChannel}.`,
      account.studentRegNo
    );
    saveDb(db);
    return refund;
  },

  // =========================================================================
  // STAFF FINANCE OFFICER / ACCOUNTS OPERATIONS
  // =========================================================================

  getItemizedFeeLedgers(filters?: {
    studentRegNo?: string;
    search?: string;
  }): StaffStudentFeeLedger[] {
    const db = getDb();
    const regFilter = (filters?.studentRegNo ?? '').trim().toUpperCase();
    const q = (filters?.search ?? '').trim().toLowerCase();

    return db.financeStudentAccounts
      .filter((acc) => {
        if (regFilter && acc.studentRegNo.toUpperCase() !== regFilter) {
          return false;
        }
        if (!q) return true;
        return (
          acc.studentRegNo.toLowerCase().includes(q) ||
          acc.studentName.toLowerCase().includes(q) ||
          acc.programme.toLowerCase().includes(q)
        );
      })
      .map((acc) => {
        const totals = computeAccountTotals(db, acc);
        const confirmedPayments = totals.payments.filter((p) => p.status === 'CONFIRMED');
        const rawItems: Array<Omit<StaffLedgerEntryItem, 'runningBalance'> & { sortOrder: number }> =
          [];

        if (totals.charges.length > 0) {
          for (const chg of totals.charges) {
            const isCredit = chg.amount < 0;
            rawItems.push({
              id: chg.id,
              date: chg.postedAt,
              termLabel: chg.termLabel,
              reference: chg.id,
              category: chg.category,
              description: chg.description,
              entryType: isCredit ? 'CREDIT' : 'CHARGE',
              debit: isCredit ? 0 : chg.amount,
              credit: isCredit ? Math.abs(chg.amount) : 0,
              sortOrder: 0,
            });
          }
        } else if (totals.totalFees > 0) {
          rawItems.push({
            id: `ASSESSED-${acc.studentId}`,
            date: acc.updatedAt,
            termLabel: acc.termLabel,
            reference: `INV-${acc.academicYear}`,
            category: 'TUITION',
            description: `${acc.programme} — Consolidated Term Fee Assessment`,
            entryType: 'CHARGE',
            debit: totals.totalFees,
            credit: 0,
            sortOrder: 0,
          });
        }

        for (const p of confirmedPayments) {
          const mpesaTx =
            p.method === 'MPESA'
              ? db.mpesaTransactions.find((m) => m.paymentId === p.id)
              : undefined;
          const refCode = mpesaTx?.mpesaReceiptNumber || p.referenceNumber;
          rawItems.push({
            id: p.id,
            date: p.paidAt ?? p.createdAt,
            termLabel: acc.termLabel,
            reference: p.receiptNumber || refCode,
            category: p.method,
            description: p.description || `${p.channelLabel} (${refCode})`,
            entryType: 'PAYMENT',
            channelLabel: p.channelLabel,
            receiptNumber: p.receiptNumber || refCode,
            debit: 0,
            credit: p.amount,
            sortOrder: 1,
          });
        }

        rawItems.sort((a, b) => {
          const timeA = Date.parse(a.date);
          const timeB = Date.parse(b.date);
          if (Number.isFinite(timeA) && Number.isFinite(timeB) && timeA !== timeB) {
            return timeA - timeB;
          }
          const cmp = a.date.localeCompare(b.date);
          if (cmp !== 0) return cmp;
          return a.sortOrder - b.sortOrder;
        });

        let runningBalance = 0;
        const entries: StaffLedgerEntryItem[] = rawItems.map(({ sortOrder: _sortOrder, ...item }) => {
          runningBalance = Math.max(0, runningBalance + item.debit - item.credit);
          return {
            ...item,
            runningBalance,
          };
        });

        return {
          studentId: acc.studentId,
          studentRegNo: acc.studentRegNo,
          studentName: acc.studentName,
          programme: acc.programme,
          academicYear: acc.academicYear,
          termLabel: acc.termLabel,
          sponsorshipStatus: acc.sponsorshipStatus,
          totalBilled: totals.totalFees,
          totalPaid: totals.totalPaid,
          outstandingBalance: totals.outstandingBalance,
          progressPercent: totals.progressPercent,
          entries,
        };
      })
      .sort((a, b) => b.outstandingBalance - a.outstandingBalance || a.studentRegNo.localeCompare(b.studentRegNo));
  },

  getMonthlyCollectionTrends(): FinanceMonthlyTrendPoint[] {
    const db = getDb();
    const toMonthKey = (rawDate: string | undefined): string | null => {
      if (!rawDate) return null;
      const parsed = new Date(rawDate);
      if (Number.isNaN(parsed.getTime())) return null;
      const year = parsed.getUTCFullYear();
      const month = String(parsed.getUTCMonth() + 1).padStart(2, '0');
      return `${year}-${month}`;
    };

    const buckets = new Map<
      string,
      { billed: number; collected: number; paymentsCount: number; chargesCount: number }
    >();

    const ensureBucket = (monthKey: string) => {
      let existing = buckets.get(monthKey);
      if (!existing) {
        existing = { billed: 0, collected: 0, paymentsCount: 0, chargesCount: 0 };
        buckets.set(monthKey, existing);
      }
      return existing;
    };

    for (const chg of db.financeLedgerCharges) {
      const monthKey = toMonthKey(chg.postedAt);
      if (!monthKey) continue;
      const bucket = ensureBucket(monthKey);
      bucket.billed += chg.amount;
      bucket.chargesCount += 1;
    }

    // Account for any student accounts billed without itemized ledger charge rows
    for (const acc of db.financeStudentAccounts) {
      const hasCharges = db.financeLedgerCharges.some(
        (c) =>
          c.studentId === acc.studentId ||
          c.studentRegNo.toUpperCase() === acc.studentRegNo.toUpperCase()
      );
      if (!hasCharges && acc.totalFees > 0) {
        const monthKey = toMonthKey(acc.updatedAt);
        if (!monthKey) continue;
        const bucket = ensureBucket(monthKey);
        bucket.billed += acc.totalFees;
        bucket.chargesCount += 1;
      }
    }

    for (const p of db.financePayments) {
      if (p.status !== 'CONFIRMED') continue;
      const monthKey = toMonthKey(p.paidAt ?? p.createdAt);
      if (!monthKey) continue;
      const bucket = ensureBucket(monthKey);
      bucket.collected += p.amount;
      bucket.paymentsCount += 1;
    }

    const sortedKeys = Array.from(buckets.keys()).sort((a, b) => a.localeCompare(b));
    let cumulativeBilled = 0;
    let cumulativeCollected = 0;

    return sortedKeys.map((monthKey) => {
      const b = buckets.get(monthKey)!;
      cumulativeBilled += b.billed;
      cumulativeCollected += b.collected;
      const [yearStr, monthStr] = monthKey.split('-');
      const labelDate = new Date(Date.UTC(Number(yearStr), Number(monthStr) - 1, 1));
      const monthLabel = Number.isNaN(labelDate.getTime())
        ? monthKey
        : labelDate.toLocaleDateString('en-KE', {
            month: 'short',
            year: 'numeric',
            timeZone: 'UTC',
          });

      return {
        monthKey,
        monthLabel,
        collected: Math.round(b.collected),
        billed: Math.round(b.billed),
        outstanding: Math.max(0, Math.round(cumulativeBilled - cumulativeCollected)),
        paymentsCount: b.paymentsCount,
        chargesCount: b.chargesCount,
      };
    });
  },

  getStaffFinanceDashboard() {
    const db = getDb();
    const totalCollections = db.financePayments
      .filter((p) => p.status === 'CONFIRMED')
      .reduce((sum, p) => sum + p.amount, 0);

    const accountsWithTotals = db.financeStudentAccounts.map((acc) => {
      const totals = computeAccountTotals(db, acc);
      return {
        ...acc,
        totalFees: totals.totalFees,
        totalPaid: totals.totalPaid,
        outstandingBalance: totals.outstandingBalance,
        progressPercent: totals.progressPercent,
      };
    });

    const totalOutstanding = accountsWithTotals.reduce(
      (sum, acc) => sum + acc.outstandingBalance,
      0
    );

    const studentLedgers = this.getItemizedFeeLedgers();
    const monthlyTrends = this.getMonthlyCollectionTrends();

    return {
      metrics: {
        totalCollections,
        totalOutstanding,
        confirmedReceipts: db.financeReceipts.length,
        pendingBankVerifications: db.financePayments.filter(
          (p) => p.method !== 'MPESA' && p.status === 'PENDING'
        ).length,
        pendingMpesaCallbacks: db.mpesaTransactions.filter((m) => m.status === 'PENDING')
          .length,
        pendingPlans: db.financePaymentPlans.filter((p) => p.status === 'PENDING_APPROVAL')
          .length,
        pendingRefunds: db.financeRefundRequests.filter((r) => r.status === 'PENDING')
          .length,
        pendingAdjustments: (db.financeAdjustments ?? []).filter((a) => a.status === 'PENDING')
          .length,
      },
      studentAccounts: accountsWithTotals,
      studentLedgers,
      monthlyTrends,
      payments: db.financePayments,
      mpesaTransactions: db.mpesaTransactions,
      externalPaymentRecords: db.externalPaymentRecords ?? [],
      receipts: db.financeReceipts,
      feeStructures: db.financeFeeStructures,
      paymentPlans: db.financePaymentPlans,
      refundRequests: db.financeRefundRequests,
      reconciliationBatches: db.financeReconciliationBatches ?? [],
      adjustments: db.financeAdjustments ?? [],
      auditLogs: db.financeAuditLogs.slice(0, 120),
    };
  },

  verifyBankPayment(input: {
    paymentId: string;
    decision: 'CONFIRM' | 'REJECT';
    notes?: string;
    actor: { id: string; name: string; role: string };
  }) {
    const db = getDb();
    const payment = db.financePayments.find((p) => p.id === input.paymentId);
    if (!payment) {
      throw new FinanceHttpError(404, 'Payment record not found.');
    }
    if (payment.status !== 'PENDING') {
      throw new FinanceHttpError(409, `Payment is already ${payment.status}.`);
    }

    if (input.decision === 'CONFIRM') {
      payment.verifiedById = input.actor.id;
      payment.verifiedByName = input.actor.name;
      const receipt = confirmPaymentAndIssueReceipt(
        db,
        payment,
        payment.referenceNumber,
        input.actor
      );
      saveDb(db);
      return { payment, receipt };
    }

    payment.status = 'FAILED';
    payment.failureReason = input.notes?.trim() || 'Bank reference could not be verified.';
    payment.verifiedById = input.actor.id;
    payment.verifiedByName = input.actor.name;
    payment.updatedAt = new Date().toISOString();
    appendFinanceAudit(
      db,
      input.actor,
      'BANK_PAYMENT_REJECTED',
      `Rejected bank payment ${payment.referenceNumber}: ${payment.failureReason}`,
      payment.studentRegNo
    );
    saveDb(db);
    return { payment };
  },

  recordStaffManualPayment(input: {
    studentRegNo: string;
    amount: number;
    method: FeePaymentMethod;
    referenceNumber: string;
    description?: string;
    bankName?: string;
    chequeNumber?: string;
    sponsorName?: string;
    actor: { id: string; name: string; role: string };
  }) {
    const regNo = String(input.studentRegNo ?? '').trim().toUpperCase();
    const amount = Math.round(Number(input.amount));
    const ref = String(input.referenceNumber ?? '').trim().toUpperCase();
    if (!regNo || !ref || !Number.isFinite(amount) || amount < 50) {
      throw new FinanceHttpError(
        400,
        'Student registration number, reference number, and valid amount (>= KES 50) are required.'
      );
    }

    const db = getDb();
    const account = db.financeStudentAccounts.find(
      (a) => a.studentRegNo.toUpperCase() === regNo
    );
    if (!account) {
      throw new FinanceHttpError(404, `Student fee account ${regNo} not found.`);
    }

    const nowIso = new Date().toISOString();
    const payment: FinancePaymentRecord = {
      id: createId('TX'),
      studentId: account.studentId,
      studentRegNo: account.studentRegNo,
      studentName: account.studentName,
      method: input.method,
      channelLabel: `${input.method} · Finance Desk`,
      referenceNumber: ref,
      bankName: input.bankName?.trim() || undefined,
      chequeNumber: input.chequeNumber?.trim() || undefined,
      sponsorName: input.sponsorName?.trim() || undefined,
      amount,
      status: 'PENDING',
      description:
        input.description?.trim() ||
        `Verified ${input.method} fee settlement recorded by ${input.actor.name}`,
      verifiedById: input.actor.id,
      verifiedByName: input.actor.name,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    db.financePayments.unshift(payment);
    const receipt = confirmPaymentAndIssueReceipt(db, payment, ref, input.actor);
    saveDb(db);
    return { payment, receipt };
  },

  reviewPaymentPlan(input: {
    planId: string;
    decision: 'APPROVE' | 'REJECT';
    notes?: string;
    actor: { id: string; name: string; role: string };
  }) {
    const db = getDb();
    const plan = db.financePaymentPlans.find((p) => p.id === input.planId);
    if (!plan) {
      throw new FinanceHttpError(404, 'Payment plan not found.');
    }
    plan.status = input.decision === 'APPROVE' ? 'ACTIVE' : 'REJECTED';
    plan.reviewerNotes = input.notes?.trim() || undefined;
    plan.reviewedByName = input.actor.name;
    plan.updatedAt = new Date().toISOString();

    appendFinanceAudit(
      db,
      input.actor,
      input.decision === 'APPROVE' ? 'PAYMENT_PLAN_APPROVED' : 'PAYMENT_PLAN_REJECTED',
      `Payment plan ${plan.id} marked ${plan.status}.`,
      plan.studentRegNo
    );
    saveDb(db);
    return plan;
  },

  getRefundRequest(refundId: string) {
    const db = getDb();
    return db.financeRefundRequests.find((r) => r.id === refundId) ?? null;
  },

  reviewRefundRequest(input: {
    refundId: string;
    decision: 'APPROVE' | 'REJECT' | 'DISBURSE';
    notes?: string;
    payoutReference?: string;
    payoutMethod?: 'MANUAL' | 'MPESA_B2C';
    actor: { id: string; name: string; role: string };
  }) {
    if (input.actor.role === 'CASHIER') {
      throw new FinanceHttpError(
        403,
        'Cashier role is not permitted to approve, reject, or disburse fee refunds.'
      );
    }

    const db = getDb();
    const refund = db.financeRefundRequests.find((r) => r.id === input.refundId);
    if (!refund) {
      throw new FinanceHttpError(404, 'Refund request not found.');
    }

    const nowIso = new Date().toISOString();

    if (input.decision === 'APPROVE' || input.decision === 'REJECT') {
      if (refund.status !== 'PENDING') {
        throw new FinanceHttpError(
          409,
          `Refund ${refund.id} is already ${refund.status} and cannot be ${input.decision.toLowerCase()}ed.`
        );
      }
      if (refund.requestedById && refund.requestedById === input.actor.id) {
        throw new FinanceHttpError(
          403,
          'Dual-control policy: the requester cannot approve or reject their own refund request.'
        );
      }
      refund.status = input.decision === 'APPROVE' ? 'APPROVED' : 'REJECTED';
      refund.reviewerNotes = input.notes?.trim() || refund.reviewerNotes;
      refund.reviewedById = input.actor.id;
      refund.reviewedByName = input.actor.name;
      refund.reviewedAt = nowIso;
      refund.updatedAt = nowIso;
    } else {
      // DISBURSE
      if (refund.status !== 'APPROVED') {
        throw new FinanceHttpError(
          409,
          'Dual-control policy: a refund must be APPROVED before disbursement.'
        );
      }
      if (
        (refund.reviewedById && refund.reviewedById === input.actor.id) ||
        (refund.requestedById && refund.requestedById === input.actor.id)
      ) {
        throw new FinanceHttpError(
          403,
          'Dual-control policy: the officer who approved a refund cannot also disburse it.'
        );
      }
      if (!input.payoutReference?.trim()) {
        throw new FinanceHttpError(
          400,
          'A payout reference (M-Pesa/bank transaction code, or Daraja B2C conversation ID) is required to disburse a refund.'
        );
      }
      refund.status = 'DISBURSED';
      refund.payoutReference = input.payoutReference.trim();
      refund.payoutMethod = input.payoutMethod ?? 'MANUAL';
      refund.reviewerNotes = input.notes?.trim() || refund.reviewerNotes;
      refund.disbursedById = input.actor.id;
      refund.disbursedByName = input.actor.name;
      refund.disbursedAt = nowIso;
      refund.updatedAt = nowIso;
    }

    appendFinanceAudit(
      db,
      input.actor,
      `REFUND_${refund.status}`,
      `Refund ${refund.id} (KES ${refund.amount.toLocaleString()}) marked ${refund.status}.`,
      refund.studentRegNo
    );
    saveDb(db);
    return refund;
  },

  listStaffPayments(filters?: { status?: string; method?: string; search?: string }) {
    const db = getDb();
    const q = (filters?.search ?? '').trim().toLowerCase();
    return db.financePayments.filter((p) => {
      if (filters?.status && filters.status !== 'ALL' && p.status !== filters.status) {
        return false;
      }
      if (filters?.method && filters.method !== 'ALL' && p.method !== filters.method) {
        return false;
      }
      if (!q) return true;
      return (
        p.id.toLowerCase().includes(q) ||
        p.studentRegNo.toLowerCase().includes(q) ||
        p.studentName.toLowerCase().includes(q) ||
        p.referenceNumber.toLowerCase().includes(q) ||
        (p.receiptNumber ?? '').toLowerCase().includes(q)
      );
    });
  },

  allocatePaymentToStudent(input: {
    paymentId: string;
    studentRegNo: string;
    notes?: string;
    actor: { id: string; name: string; role: string };
  }) {
    if (input.actor.role === 'CASHIER') {
      throw new FinanceHttpError(
        403,
        'Cashier role cannot reallocate posted collection receipts across student ledgers.'
      );
    }

    const db = getDb();
    const payment = db.financePayments.find((p) => p.id === input.paymentId);
    if (!payment) {
      throw new FinanceHttpError(404, 'Payment record not found.');
    }

    const regNo = String(input.studentRegNo ?? '').trim().toUpperCase();
    const targetAccount = db.financeStudentAccounts.find(
      (a) => a.studentRegNo.toUpperCase() === regNo
    );
    if (!targetAccount) {
      throw new FinanceHttpError(404, `Target student fee account ${regNo} not found.`);
    }

    const previousRegNo = payment.studentRegNo;
    const prevAccount = db.financeStudentAccounts.find(
      (a) => a.studentRegNo.toUpperCase() === previousRegNo.toUpperCase()
    );

    payment.studentId = targetAccount.studentId;
    payment.studentRegNo = targetAccount.studentRegNo;
    payment.studentName = targetAccount.studentName;
    payment.verifiedById = input.actor.id;
    payment.verifiedByName = input.actor.name;
    payment.updatedAt = new Date().toISOString();

    let receipt = db.financeReceipts.find((r) => r.paymentId === payment.id);
    if (receipt) {
      receipt.studentId = targetAccount.studentId;
      receipt.studentRegNo = targetAccount.studentRegNo;
      receipt.studentName = targetAccount.studentName;
      receipt.programme = targetAccount.programme;
    } else if (payment.status === 'PENDING') {
      receipt = confirmPaymentAndIssueReceipt(db, payment, payment.referenceNumber, input.actor);
    }

    if (prevAccount) {
      const prevTotals = computeAccountTotals(db, prevAccount);
      refreshClearanceStatuses(
        db,
        prevAccount,
        prevTotals.progressPercent,
        prevTotals.outstandingBalance
      );
    }
    const targetTotals = computeAccountTotals(db, targetAccount);
    refreshClearanceStatuses(
      db,
      targetAccount,
      targetTotals.progressPercent,
      targetTotals.outstandingBalance
    );

    appendFinanceAudit(
      db,
      input.actor,
      'PAYMENT_ALLOCATED',
      `Allocated payment ${payment.id} (${payment.referenceNumber}, KES ${payment.amount.toLocaleString()}) from ${previousRegNo} to ${targetAccount.studentRegNo}.${input.notes ? ` Note: ${input.notes}` : ''}`,
      targetAccount.studentRegNo
    );
    saveDb(db);
    return { payment, receipt };
  },

  listReconciliationBatches() {
    const db = getDb();
    return db.financeReconciliationBatches ?? [];
  },

  reconcileStatementOrResolveMismatch(
    input:
      | {
          mode: 'IMPORT';
          label: string;
          channel: 'MPESA' | 'BANK';
          statementDate?: string;
          entries: Array<{
            externalRef: string;
            amount: number;
            payerName?: string;
            paidAt?: string;
          }>;
          actor: { id: string; name: string; role: string };
        }
      | {
          mode: 'RESOLVE';
          batchId: string;
          entryId: string;
          resolutionNote: string;
          matchedStudentRegNo?: string;
          actor: { id: string; name: string; role: string };
        }
  ) {
    if (input.actor.role === 'CASHIER') {
      throw new FinanceHttpError(
        403,
        'Cashier role cannot import bank/M-Pesa statements or resolve reconciliation mismatches.'
      );
    }

    const db = getDb();
    if (!db.financeReconciliationBatches) {
      db.financeReconciliationBatches = [];
    }
    const nowIso = new Date().toISOString();

    if (input.mode === 'IMPORT') {
      if (!Array.isArray(input.entries) || input.entries.length === 0) {
        throw new FinanceHttpError(400, 'At least one bank or M-Pesa statement entry is required.');
      }
      const mappedEntries: FinanceReconciliationEntry[] = input.entries.map((row) => {
        const ref = String(row.externalRef ?? '').trim().toUpperCase();
        const amount = Math.round(Number(row.amount ?? 0));
        const matchedPayment = db.financePayments.find(
          (p) => p.referenceNumber.toUpperCase() === ref
        );

        let status: FinanceReconciliationEntry['status'] = 'UNMATCHED';
        if (matchedPayment) {
          status = matchedPayment.amount === amount ? 'MATCHED' : 'AMOUNT_MISMATCH';
        }

        return {
          id: createId('REC'),
          externalRef: ref,
          channel: input.channel,
          amount,
          payerName: String(row.payerName ?? matchedPayment?.studentName ?? 'Unidentified Payer').trim(),
          paidAt: row.paidAt || nowIso,
          status,
          matchedPaymentId: matchedPayment?.id,
          matchedStudentRegNo: matchedPayment?.studentRegNo,
        };
      });

      const batch: FinanceReconciliationBatchRecord = {
        id: createId('RECB'),
        label: input.label.trim() || `${input.channel} Statement (${nowIso.slice(0, 10)})`,
        channel: input.channel,
        statementDate: input.statementDate || nowIso.slice(0, 10),
        importedById: input.actor.id,
        importedByName: input.actor.name,
        entries: mappedEntries,
        matchedCount: mappedEntries.filter((e) => e.status === 'MATCHED').length,
        mismatchCount: mappedEntries.filter((e) => e.status !== 'MATCHED').length,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      db.financeReconciliationBatches.unshift(batch);
      appendFinanceAudit(
        db,
        input.actor,
        'STATEMENT_RECONCILED',
        `Imported ${input.channel} batch "${batch.label}" (${batch.matchedCount} matched, ${batch.mismatchCount} unmatched/mismatch).`
      );
      saveDb(db);
      return batch;
    }

    const batch = db.financeReconciliationBatches.find((b) => b.id === input.batchId);
    if (!batch) {
      throw new FinanceHttpError(404, 'Reconciliation batch not found.');
    }
    const entry = batch.entries.find((e) => e.id === input.entryId);
    if (!entry) {
      throw new FinanceHttpError(404, 'Reconciliation entry not found.');
    }
    const note = String(input.resolutionNote ?? '').trim();
    if (!note) {
      throw new FinanceHttpError(400, 'A resolution note is required to clear a reconciliation exception.');
    }

    entry.status = 'RESOLVED';
    entry.resolutionNote = note;
    entry.resolvedByName = input.actor.name;
    entry.resolvedAt = nowIso;
    if (input.matchedStudentRegNo) {
      entry.matchedStudentRegNo = input.matchedStudentRegNo.trim().toUpperCase();
    }

    batch.matchedCount = batch.entries.filter(
      (e) => e.status === 'MATCHED' || e.status === 'RESOLVED'
    ).length;
    batch.mismatchCount = batch.entries.filter(
      (e) => e.status === 'UNMATCHED' || e.status === 'AMOUNT_MISMATCH'
    ).length;
    batch.updatedAt = nowIso;

    appendFinanceAudit(
      db,
      input.actor,
      'RECONCILIATION_MISMATCH_RESOLVED',
      `Resolved ${entry.externalRef} in batch ${batch.id}: ${note}`,
      entry.matchedStudentRegNo
    );
    saveDb(db);
    return batch;
  },

  getDebtorsAgeingReport() {
    const db = getDb();
    const nowMs = Date.now();
    const buckets = {
      bucket0To30: 0,
      bucket31To60: 0,
      bucket61To90: 0,
      bucket90Plus: 0,
    };

    const rows = db.financeStudentAccounts
      .map((acc) => {
        const totals = computeAccountTotals(db, acc);
        if (totals.outstandingBalance <= 0) return null;

        const oldestChargeDate = totals.charges
          .filter((c) => c.amount > 0)
          .map((c) => Date.parse(c.postedAt))
          .filter((t) => Number.isFinite(t))
          .sort((a, b) => a - b)[0];

        const refMs = oldestChargeDate ?? Date.parse(acc.nextInstalmentDueDate);
        const daysOverdue = Number.isFinite(refMs)
          ? Math.max(0, Math.floor((nowMs - refMs) / 86_400_000))
          : 0;

        let bucket: '0-30' | '31-60' | '61-90' | '90+' = '0-30';
        if (daysOverdue > 90) {
          bucket = '90+';
          buckets.bucket90Plus += totals.outstandingBalance;
        } else if (daysOverdue > 60) {
          bucket = '61-90';
          buckets.bucket61To90 += totals.outstandingBalance;
        } else if (daysOverdue > 30) {
          bucket = '31-60';
          buckets.bucket31To60 += totals.outstandingBalance;
        } else {
          buckets.bucket0To30 += totals.outstandingBalance;
        }

        return {
          studentId: acc.studentId,
          studentRegNo: acc.studentRegNo,
          studentName: acc.studentName,
          programme: acc.programme,
          totalFees: totals.totalFees,
          totalPaid: totals.totalPaid,
          outstandingBalance: totals.outstandingBalance,
          daysOverdue,
          ageingBucket: bucket,
        };
      })
      .filter((r): r is NonNullable<typeof r> => Boolean(r))
      .sort((a, b) => b.outstandingBalance - a.outstandingBalance);

    const totalOutstanding = rows.reduce((sum, r) => sum + r.outstandingBalance, 0);

    return {
      summary: {
        totalOutstanding,
        debtorCount: rows.length,
        ...buckets,
      },
      rows,
    };
  },

  listAdjustments() {
    const db = getDb();
    return db.financeAdjustments ?? [];
  },

  createFeeAdjustment(input: {
    studentRegNo: string;
    type: 'WAIVER' | 'BURSARY' | 'CREDIT_NOTE' | 'SCHOLARSHIP';
    amount: number;
    reason: string;
    referenceDocument?: string;
    actor: { id: string; name: string; role: string };
  }) {
    if (input.actor.role === 'CASHIER') {
      throw new FinanceHttpError(
        403,
        'Cashier role is not authorized to originate fee waivers, bursaries, or credit notes.'
      );
    }

    const regNo = String(input.studentRegNo ?? '').trim().toUpperCase();
    const amount = Math.round(Number(input.amount));
    const reason = String(input.reason ?? '').trim();
    if (!regNo || !Number.isFinite(amount) || amount < 50 || !reason) {
      throw new FinanceHttpError(
        400,
        'Student registration number, valid amount (>= KES 50), and justification are required.'
      );
    }

    const db = getDb();
    const account = db.financeStudentAccounts.find(
      (a) => a.studentRegNo.toUpperCase() === regNo
    );
    if (!account) {
      throw new FinanceHttpError(404, `Student fee account ${regNo} not found.`);
    }

    if (!db.financeAdjustments) {
      db.financeAdjustments = [];
    }
    const nowIso = new Date().toISOString();
    const adjustment: FinanceAdjustmentRecord = {
      id: createId('FADJ'),
      studentId: account.studentId,
      studentRegNo: account.studentRegNo,
      studentName: account.studentName,
      type: input.type || 'WAIVER',
      amount,
      reason,
      referenceDocument: input.referenceDocument?.trim() || undefined,
      status: 'PENDING',
      requestedById: input.actor.id,
      requestedByName: input.actor.name,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    db.financeAdjustments.unshift(adjustment);
    appendFinanceAudit(
      db,
      input.actor,
      'FEE_ADJUSTMENT_REQUESTED',
      `Requested ${adjustment.type} of KES ${amount.toLocaleString()} for ${account.studentRegNo}: ${reason}`,
      account.studentRegNo
    );
    saveDb(db);
    return adjustment;
  },

  approveFeeAdjustment(input: {
    adjustmentId: string;
    decision: 'APPROVE' | 'REJECT';
    decisionNote?: string;
    actor: { id: string; name: string; role: string };
  }) {
    if (input.actor.role === 'CASHIER' || input.actor.role === 'ACCOUNTANT') {
      throw new FinanceHttpError(
        403,
        'Only Finance Manager, Finance Officer, Principal, Deputy Principal, or Admin may approve fee waivers or credit notes.'
      );
    }

    const db = getDb();
    const adjustment = (db.financeAdjustments ?? []).find((a) => a.id === input.adjustmentId);
    if (!adjustment) {
      throw new FinanceHttpError(404, 'Fee adjustment record not found.');
    }
    if (adjustment.status !== 'PENDING') {
      throw new FinanceHttpError(409, `Adjustment ${adjustment.id} is already ${adjustment.status}.`);
    }
    if (adjustment.requestedById === input.actor.id) {
      throw new FinanceHttpError(
        403,
        'Dual-control policy: the officer who created a fee waiver/credit note cannot approve it.'
      );
    }

    const nowIso = new Date().toISOString();
    adjustment.status = input.decision === 'APPROVE' ? 'APPROVED' : 'REJECTED';
    adjustment.approvedById = input.actor.id;
    adjustment.approvedByName = input.actor.name;
    adjustment.decisionNote = input.decisionNote?.trim() || undefined;
    adjustment.decidedAt = nowIso;
    adjustment.updatedAt = nowIso;

    if (input.decision === 'APPROVE') {
      db.financeLedgerCharges.push({
        id: createId('FCHG'),
        studentId: adjustment.studentId,
        studentRegNo: adjustment.studentRegNo,
        termLabel: 'Semester 1 (2026)',
        academicYear: '2026',
        category: 'ADJUSTMENT',
        description: `${adjustment.type} Credit (${adjustment.id}): ${adjustment.reason}`,
        amount: -adjustment.amount,
        postedAt: nowIso,
      });

      const account = db.financeStudentAccounts.find(
        (a) => a.studentRegNo.toUpperCase() === adjustment.studentRegNo.toUpperCase()
      );
      if (account) {
        const totals = computeAccountTotals(db, account);
        refreshClearanceStatuses(db, account, totals.progressPercent, totals.outstandingBalance);
      }
    }

    appendFinanceAudit(
      db,
      input.actor,
      `FEE_ADJUSTMENT_${adjustment.status}`,
      `${adjustment.type} ${adjustment.id} (KES ${adjustment.amount.toLocaleString()}) marked ${adjustment.status}.`,
      adjustment.studentRegNo
    );
    saveDb(db);
    return adjustment;
  },
};
