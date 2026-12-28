import crypto from 'node:crypto';
import { Router, type Request, type Response } from 'express';
import { getDb } from '../../data/store.ts';
import {
  requireAuth,
  requirePermission,
  requirePortalAuth,
} from '../../middleware/auth.ts';
import { STAFF_PERMISSIONS } from '../staff/staff.permissions.ts';
import { financeService, type FinanceStudentIdentity } from '../finance/finance.service.ts';
import { FinanceHttpError } from '../finance/mpesa/mpesa.validation.ts';
import { paymentMethodsService } from '../finance/payment-methods/payment-methods.service.ts';
import type {
  FeeStructureWorkflowRecord,
  FinanceManagementActor,
} from './finance-management.types.ts';
import {
  assertSegregationOfDuties,
  createPaybillInstructions,
  maskPhoneNumber,
  validateFeeStructureInput,
  validateIdempotencyKey,
  validateInvoiceIds,
} from './finance-management.validation.ts';
import {
  appendFinanceManagementAudit,
  ensureFinanceManagementSlice,
  getStudentVerifiedTotals,
  persistFinanceDb,
} from './finance-management.store.ts';
import { allocatePaymentOldestFirst } from './payment-allocation.service.ts';
import { evaluateReconciliationEntry } from './reconciliation.service.ts';
import { createSponsorAuthorizationRecord } from './sponsors/sponsor.service.ts';
import {
  createManagedInstalmentPlan,
  decideManagedInstalmentPlan,
} from './instalments/instalment.service.ts';
import {
  applyBursaryToBalance,
  createBursaryAward,
  decideBursaryAward,
} from './bursaries/bursary.service.ts';
import {
  evaluateFinancialClearance,
  validateClearanceDecisionNote,
} from './clearance/clearance.service.ts';
import {
  createManagedRefundRequest,
  transitionManagedRefund,
} from './refunds/refund.service.ts';
import {
  createPaymentReversalRequest,
  transitionPaymentReversal,
} from './reversals/reversal.service.ts';
import { buildDailyCashbook } from './cashbook/cashbook.service.ts';
import { buildFinanceCollectionReport } from './reports/finance-report.service.ts';

function id(prefix: string): string {
  return `${prefix}-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
}

function handleError(res: Response, err: unknown): void {
  if (err instanceof FinanceHttpError) {
    res.status(err.statusCode).json({ success: false, error: err.message });
    return;
  }
  const message = err instanceof Error ? err.message : 'Unexpected finance management error.';
  res.status(500).json({ success: false, error: message });
}

function staffActor(req: Request): FinanceManagementActor {
  const user = req.staffUser!;
  return {
    id: user.id,
    name: user.fullName,
    role: user.role,
    campusId: (user as { campusId?: string }).campusId,
  };
}

function resolveStudentIdentity(req: Request): FinanceStudentIdentity {
  const portal = req.portalUser;
  if (!portal || portal.primaryRole.toUpperCase() !== 'STUDENT') {
    throw new FinanceHttpError(
      403,
      'Only the authenticated student account can access student financial records.'
    );
  }
  if (!portal.uid || !portal.registrationNumber) {
    throw new FinanceHttpError(
      403,
      'Your account is not linked to a valid student registration number.'
    );
  }
  return {
    studentId: portal.uid,
    studentRegNo: portal.registrationNumber,
    studentName: portal.fullName,
  };
}

function todayNairobi(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Nairobi',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

// ============================================================================
// CONSOLIDATED STAFF FINANCE MANAGEMENT ROUTES (/api/finance-management)
// Reuses existing store.finance* ledger, financeService, and RBAC middleware.
// ============================================================================
export const financeManagementRoutes = Router();

financeManagementRoutes.use(requireAuth);

// --- 1. Consolidated Workspace Summary ---
financeManagementRoutes.get(
  '/workspace',
  requirePermission(STAFF_PERMISSIONS.FINANCE_VIEW),
  (req, res) => {
    try {
      const db = getDb();
      const slice = ensureFinanceManagementSlice(db);
      const dashboard = financeService.getStaffFinanceDashboard();
      const today = todayNairobi();
      const yearStart = `${today.slice(0, 4)}-01-01`;

      const pendingApprovals = {
        feeStructures: slice.feeStructureWorkflows.filter((f) => f.status === 'PENDING_APPROVAL').length,
        instalmentPlans: slice.managedInstalmentPlans.filter((p) => p.status === 'PENDING_APPROVAL').length,
        bursaries: slice.bursaryAwards.filter((b) => b.status === 'PENDING_APPROVAL').length,
        refunds: slice.managedRefunds.filter((r) => r.status === 'PENDING_REVIEW').length,
        reversals: slice.paymentReversals.filter((r) => r.status === 'PENDING_APPROVAL').length,
        bankVerifications: db.financePayments.filter(
          (p) => p.status === 'PENDING' || p.status === 'PROCESSING'
        ).length,
      };

      const totalPendingApprovals = Object.values(pendingApprovals).reduce((s, n) => s + n, 0);
      const cashbookToday = buildDailyCashbook({
        fromDate: today,
        toDate: today,
        payments: db.financePayments,
        settledRefunds: slice.managedRefunds,
        completedReversals: slice.paymentReversals,
      });

      const reportYtd = buildFinanceCollectionReport({
        fromDate: yearStart,
        toDate: today,
        accounts: db.financeStudentAccounts,
        payments: db.financePayments,
        settledRefunds: slice.managedRefunds,
        completedReversals: slice.paymentReversals,
      });

      res.json({
        success: true,
        data: {
          viewerRole: req.staffUser?.role,
          metrics: dashboard.metrics,
          pendingApprovals,
          totalPendingApprovals,
          todayCashIn: cashbookToday.totalCashIn,
          todayCashOut: cashbookToday.totalCashOut,
          ytdNetCollections: reportYtd.netCollections,
          totalOutstanding: reportYtd.totalOutstanding,
          activeSponsorsCount: slice.sponsorAuthorizations.filter((s) => s.active).length,
          recentActivities: (db.financeAuditLogs ?? []).slice(0, 20),
          channelCapabilities: paymentMethodsService.getChannelCapabilities(),
        },
      });
    } catch (err) {
      handleError(res, err);
    }
  }
);

// --- 2. Student Account Search ---
financeManagementRoutes.get(
  '/students/search',
  requirePermission(STAFF_PERMISSIONS.FINANCE_VIEW),
  (req, res) => {
    try {
      const q = String(req.query.q ?? '').trim().toLowerCase();
      const db = getDb();
      const rows = db.financeStudentAccounts
        .filter((acc) => {
          if (!q) return true;
          return (
            acc.studentRegNo.toLowerCase().includes(q) ||
            acc.studentName.toLowerCase().includes(q) ||
            acc.programme.toLowerCase().includes(q)
          );
        })
        .slice(0, 30)
        .map((acc) => {
          const totals = getStudentVerifiedTotals(db, acc.studentRegNo);
          return {
            studentId: acc.studentId,
            studentRegNo: acc.studentRegNo,
            studentName: acc.studentName,
            programme: acc.programme,
            termLabel: acc.termLabel,
            totalBilled: totals.totalBilled,
            totalVerifiedPaid: totals.totalVerifiedPaid,
            outstandingBalance: totals.outstandingBalance,
            unappliedPaymentAmount: totals.unappliedPaymentAmount,
          };
        });
      res.json({ success: true, data: { students: rows } });
    } catch (err) {
      handleError(res, err);
    }
  }
);

// --- 3. Fee Structure Workflow (Draft -> Pending -> Approved -> Active) ---
financeManagementRoutes.get(
  '/fee-structures',
  requirePermission(STAFF_PERMISSIONS.FINANCE_VIEW),
  (_req, res) => {
    try {
      const db = getDb();
      const slice = ensureFinanceManagementSlice(db);
      res.json({
        success: true,
        data: {
          workflows: slice.feeStructureWorkflows,
          publishedStructures: db.financeFeeStructures,
        },
      });
    } catch (err) {
      handleError(res, err);
    }
  }
);

financeManagementRoutes.post(
  '/fee-structures',
  requirePermission(STAFF_PERMISSIONS.FINANCE_FEE_STRUCTURE_CREATE, STAFF_PERMISSIONS.FINANCE_MANAGE),
  (req, res) => {
    try {
      const actor = staffActor(req);
      const parsed = validateFeeStructureInput(req.body);
      const db = getDb();
      const slice = ensureFinanceManagementSlice(db);
      if (slice.feeStructureWorkflows.some((f) => f.code === parsed.code)) {
        throw new FinanceHttpError(409, `Fee structure code ${parsed.code} already exists.`);
      }
      const now = new Date().toISOString();
      const record: FeeStructureWorkflowRecord = {
        id: id('FSW'),
        ...parsed,
        status: 'DRAFT',
        createdById: actor.id,
        createdByName: actor.name,
        createdAt: now,
        updatedAt: now,
      };
      slice.feeStructureWorkflows.unshift(record);
      appendFinanceManagementAudit(
        db,
        actor,
        'FEE_STRUCTURE_DRAFTED',
        `Drafted fee structure ${record.code} (KES ${record.totalAmount.toLocaleString()}).`
      );
      persistFinanceDb(db);
      res.status(201).json({ success: true, data: { feeStructure: record } });
    } catch (err) {
      handleError(res, err);
    }
  }
);

financeManagementRoutes.post(
  '/fee-structures/:structureId/transition',
  requirePermission(STAFF_PERMISSIONS.FINANCE_FEE_STRUCTURE_CREATE, STAFF_PERMISSIONS.FINANCE_FEE_STRUCTURE_APPROVE),
  (req, res) => {
    try {
      const actor = staffActor(req);
      const action = String(req.body?.action ?? '').trim().toUpperCase();
      const notes = typeof req.body?.notes === 'string' ? req.body.notes.trim() : undefined;
      const db = getDb();
      const slice = ensureFinanceManagementSlice(db);
      const record = slice.feeStructureWorkflows.find((f) => f.id === req.params.structureId);
      if (!record) throw new FinanceHttpError(404, 'Fee structure workflow record not found.');

      const now = new Date().toISOString();
      if (action === 'SUBMIT') {
        if (record.status !== 'DRAFT') {
          throw new FinanceHttpError(409, 'Only DRAFT fee structures can be submitted for approval.');
        }
        record.status = 'PENDING_APPROVAL';
        record.submittedAt = now;
      } else if (action === 'APPROVE') {
        if (!req.staffUser?.permissions.includes(STAFF_PERMISSIONS.FINANCE_FEE_STRUCTURE_APPROVE)) {
          throw new FinanceHttpError(403, 'You do not have permission to approve fee structures.');
        }
        if (record.status !== 'PENDING_APPROVAL') {
          throw new FinanceHttpError(409, 'Only PENDING_APPROVAL fee structures can be approved.');
        }
        assertSegregationOfDuties(record.createdById, actor.id, 'fee structure');
        record.status = 'APPROVED';
        record.approvedById = actor.id;
        record.approvedByName = actor.name;
        record.approvedAt = now;
      } else if (action === 'ACTIVATE') {
        if (!req.staffUser?.permissions.includes(STAFF_PERMISSIONS.FINANCE_FEE_STRUCTURE_APPROVE)) {
          throw new FinanceHttpError(403, 'You do not have permission to activate fee structures.');
        }
        if (record.status !== 'APPROVED') {
          throw new FinanceHttpError(409, 'Fee structure must be APPROVED before activation.');
        }
        record.status = 'ACTIVE';
        record.activatedAt = now;
        // Reflect into the existing financeFeeStructures catalog so there is one source of truth.
        const existingIdx = db.financeFeeStructures.findIndex(
          (fs) =>
            fs.programmeCode === record.programmeCode &&
            fs.academicYear === record.academicYear &&
            fs.termLabel === record.termLabel
        );
        const published = {
          id: existingIdx >= 0 ? db.financeFeeStructures[existingIdx].id : id('FS'),
          programmeCode: record.programmeCode,
          programmeName: record.programmeName,
          academicYear: record.academicYear,
          termLabel: record.termLabel,
          items: record.items,
          totalAmount: record.totalAmount,
          active: true,
        };
        if (existingIdx >= 0) db.financeFeeStructures[existingIdx] = published;
        else db.financeFeeStructures.unshift(published);
      } else {
        throw new FinanceHttpError(400, 'Invalid action. Expected SUBMIT, APPROVE, or ACTIVATE.');
      }

      if (notes) record.decisionNotes = notes;
      record.updatedAt = now;
      appendFinanceManagementAudit(
        db,
        actor,
        `FEE_STRUCTURE_${action}`,
        `Transitioned ${record.code} to ${record.status}.`
      );
      persistFinanceDb(db);
      res.json({ success: true, data: { feeStructure: record } });
    } catch (err) {
      handleError(res, err);
    }
  }
);

// --- 4. Oldest-First Payment Allocation Preview & Execution ---
financeManagementRoutes.post(
  '/payments/:paymentId/allocate-oldest-first',
  requirePermission(STAFF_PERMISSIONS.FINANCE_PAYMENT_ALLOCATE, STAFF_PERMISSIONS.PAYMENTS_RECONCILE),
  (req, res) => {
    try {
      const actor = staffActor(req);
      const db = getDb();
      const payment = db.financePayments.find((p) => p.id === req.params.paymentId);
      if (!payment) throw new FinanceHttpError(404, 'Payment record not found.');

      const stmt = financeService.getStudentStatement({
        studentId: payment.studentId,
        studentRegNo: payment.studentRegNo,
        studentName: payment.studentName,
      });

      const invoiceTargets = (stmt.termInvoices ?? []).map((inv) => ({
        id: inv.invoiceNumber,
        invoiceNumber: inv.invoiceNumber,
        termLabel: inv.termLabel,
        dueDate: inv.dueDate,
        balanceDue: inv.balanceDue,
        status: inv.status,
      }));

      const preferredInvoiceIds = Array.isArray(req.body?.invoiceIds)
        ? validateInvoiceIds(req.body.invoiceIds)
        : undefined;

      const allocation = allocatePaymentOldestFirst({
        paymentStatus: payment.status,
        amount: payment.amount,
        invoices: invoiceTargets,
        preferredInvoiceIds,
      });

      appendFinanceManagementAudit(
        db,
        actor,
        'PAYMENT_ALLOCATED_OLDEST_FIRST',
        `Evaluated oldest-first allocation for ${payment.referenceNumber}: allocated KES ${allocation.allocatedTotal.toLocaleString()}, unapplied KES ${allocation.unappliedAmount.toLocaleString()}.`,
        payment.studentRegNo
      );
      persistFinanceDb(db);
      res.json({ success: true, data: { paymentId: payment.id, ...allocation } });
    } catch (err) {
      handleError(res, err);
    }
  }
);

// --- 5. Reconciliation Preview (never auto-posts unmatched/mismatched) ---
financeManagementRoutes.post(
  '/reconciliation/evaluate',
  requirePermission(STAFF_PERMISSIONS.FINANCE_RECONCILIATION_VIEW, STAFF_PERMISSIONS.PAYMENTS_RECONCILE),
  (req, res) => {
    try {
      const entries = Array.isArray(req.body?.entries) ? req.body.entries : [];
      if (entries.length === 0) {
        throw new FinanceHttpError(400, 'Provide at least one statement entry to evaluate.');
      }
      const db = getDb();
      const alreadyReconciledRefs = new Set<string>();
      for (const batch of db.financeReconciliationBatches ?? []) {
        for (const e of batch.entries ?? []) {
          if (e.status === 'MATCHED' || e.status === 'RESOLVED') {
            alreadyReconciledRefs.add(e.externalRef.toUpperCase());
          }
        }
      }

      const results = entries.map((raw: Record<string, unknown>) =>
        evaluateReconciliationEntry({
          externalRef: String(raw?.externalRef ?? ''),
          amount: Number(raw?.amount ?? 0),
          existingPayments: db.financePayments,
          alreadyReconciledRefs,
        })
      );

      res.json({
        success: true,
        data: {
          results,
          summary: {
            matched: results.filter((r: { status: string }) => r.status === 'MATCHED').length,
            unmatched: results.filter((r: { status: string }) => r.status === 'UNMATCHED').length,
            mismatched: results.filter((r: { status: string }) => r.status === 'AMOUNT_MISMATCH').length,
            duplicates: results.filter((r: { status: string }) => r.status === 'DUPLICATE').length,
            pendingReview: results.filter((r: { status: string }) => r.status === 'PENDING_REVIEW').length,
          },
        },
      });
    } catch (err) {
      handleError(res, err);
    }
  }
);

// --- 6. Student Sponsorship & Parent Authorization ---
financeManagementRoutes.get(
  '/sponsors',
  requirePermission(STAFF_PERMISSIONS.FINANCE_SPONSOR_VIEW, STAFF_PERMISSIONS.FINANCE_VIEW),
  (req, res) => {
    try {
      const db = getDb();
      const slice = ensureFinanceManagementSlice(db);
      const regFilter = typeof req.query.studentRegNo === 'string' ? req.query.studentRegNo.trim().toUpperCase() : '';
      const authorizations = slice.sponsorAuthorizations.filter((item) =>
        regFilter ? item.studentRegNo === regFilter : true
      );
      res.json({
        success: true,
        data: {
          sponsors: db.financeSponsors,
          authorizations,
        },
      });
    } catch (err) {
      handleError(res, err);
    }
  }
);

financeManagementRoutes.post(
  '/sponsors/authorizations',
  requirePermission(STAFF_PERMISSIONS.FINANCE_SPONSOR_MANAGE, STAFF_PERMISSIONS.FINANCE_SPONSOR_AUTHORIZATION),
  (req, res) => {
    try {
      const actor = staffActor(req);
      const db = getDb();
      const slice = ensureFinanceManagementSlice(db);
      const reg = String(req.body?.studentRegNo ?? '').trim().toUpperCase();
      const account = db.financeStudentAccounts.find((a) => a.studentRegNo.toUpperCase() === reg);
      if (!account) throw new FinanceHttpError(404, 'Student fee account not found.');

      const record = createSponsorAuthorizationRecord({
        existingAuthorizations: slice.sponsorAuthorizations,
        studentId: account.studentId,
        studentRegNo: account.studentRegNo,
        sponsorId: typeof req.body?.sponsorId === 'string' ? req.body.sponsorId : undefined,
        sponsorName: String(req.body?.sponsorName ?? ''),
        sponsorType: req.body?.sponsorType ?? 'PARENT',
        relationship: String(req.body?.relationship ?? ''),
        coveragePercent: Number(req.body?.coveragePercent),
        contactEmail: typeof req.body?.contactEmail === 'string' ? req.body.contactEmail : undefined,
        contactPhone: typeof req.body?.contactPhone === 'string' ? req.body.contactPhone : undefined,
        canViewInvoices: Boolean(req.body?.canViewInvoices),
        canMakePayments: req.body?.canMakePayments !== false,
        canReceiveReceipts: req.body?.canReceiveReceipts !== false,
        // Never auto-grant academic record access for paying fees; require explicit true flag + authorization perm.
        canViewAcademicInformation:
          req.body?.canViewAcademicInformation === true &&
          req.staffUser?.permissions.includes(STAFF_PERMISSIONS.FINANCE_SPONSOR_AUTHORIZATION),
        verified: req.body?.verified === true,
        actor,
      });

      slice.sponsorAuthorizations.unshift(record);
      appendFinanceManagementAudit(
        db,
        actor,
        'SPONSOR_AUTHORIZED',
        `Authorized ${record.sponsorName} (${record.coveragePercent}% coverage; academic access: ${record.canViewAcademicInformation ? 'EXPLICIT' : 'NO'}).`,
        record.studentRegNo
      );
      persistFinanceDb(db);
      res.status(201).json({ success: true, data: { authorization: record } });
    } catch (err) {
      handleError(res, err);
    }
  }
);

financeManagementRoutes.post(
  '/sponsors/authorizations/:authId/revoke',
  requirePermission(STAFF_PERMISSIONS.FINANCE_SPONSOR_AUTHORIZATION),
  (req, res) => {
    try {
      const actor = staffActor(req);
      const db = getDb();
      const slice = ensureFinanceManagementSlice(db);
      const record = slice.sponsorAuthorizations.find((s) => s.id === req.params.authId);
      if (!record) throw new FinanceHttpError(404, 'Sponsor authorization not found.');
      const reason = String(req.body?.reason ?? '').trim();
      if (reason.length < 5) {
        throw new FinanceHttpError(400, 'Provide a reason for revoking sponsor authorization.');
      }
      record.active = false;
      record.revokedAt = new Date().toISOString();
      record.revokedReason = reason;
      record.updatedAt = record.revokedAt;
      appendFinanceManagementAudit(
        db,
        actor,
        'SPONSOR_REVOKED',
        `Revoked ${record.sponsorName}: ${reason}`,
        record.studentRegNo
      );
      persistFinanceDb(db);
      res.json({ success: true, data: { authorization: record } });
    } catch (err) {
      handleError(res, err);
    }
  }
);

// --- 7. Managed Instalment Plans (2-24 strictly ordered instalments) ---
financeManagementRoutes.get(
  '/instalments',
  requirePermission(STAFF_PERMISSIONS.FINANCE_VIEW),
  (_req, res) => {
    try {
      const db = getDb();
      const slice = ensureFinanceManagementSlice(db);
      res.json({ success: true, data: { plans: slice.managedInstalmentPlans } });
    } catch (err) {
      handleError(res, err);
    }
  }
);

financeManagementRoutes.post(
  '/instalments',
  requirePermission(STAFF_PERMISSIONS.FINANCE_INSTALMENT_CREATE, STAFF_PERMISSIONS.FINANCE_MANAGE),
  (req, res) => {
    try {
      const actor = staffActor(req);
      const db = getDb();
      const slice = ensureFinanceManagementSlice(db);
      const reg = String(req.body?.studentRegNo ?? '').trim().toUpperCase();
      const account = db.financeStudentAccounts.find((a) => a.studentRegNo.toUpperCase() === reg);
      if (!account) throw new FinanceHttpError(404, 'Student fee account not found.');

      const totals = getStudentVerifiedTotals(db, account.studentRegNo);
      const plan = createManagedInstalmentPlan({
        existingPlans: slice.managedInstalmentPlans,
        studentId: account.studentId,
        studentRegNo: account.studentRegNo,
        studentName: account.studentName,
        invoiceId: String(req.body?.invoiceId ?? `${account.studentRegNo}-${account.termLabel}`),
        termLabel: String(req.body?.termLabel ?? account.termLabel),
        invoiceBalance: Number(req.body?.invoiceBalance ?? totals.outstandingBalance),
        schedule: Array.isArray(req.body?.schedule) ? req.body.schedule : [],
        actor,
      });

      slice.managedInstalmentPlans.unshift(plan);
      appendFinanceManagementAudit(
        db,
        actor,
        'INSTALMENT_PLAN_CREATED',
        `Created ${plan.instalments.length}-instalment plan totalling KES ${plan.totalCoveredAmount.toLocaleString()}.`,
        plan.studentRegNo
      );
      persistFinanceDb(db);
      res.status(201).json({ success: true, data: { plan } });
    } catch (err) {
      handleError(res, err);
    }
  }
);

financeManagementRoutes.post(
  '/instalments/:planId/decide',
  requirePermission(STAFF_PERMISSIONS.FINANCE_INSTALMENT_APPROVE),
  (req, res) => {
    try {
      const actor = staffActor(req);
      const db = getDb();
      const slice = ensureFinanceManagementSlice(db);
      const idx = slice.managedInstalmentPlans.findIndex((p) => p.id === req.params.planId);
      if (idx < 0) throw new FinanceHttpError(404, 'Instalment plan not found.');
      const updated = decideManagedInstalmentPlan({
        plan: slice.managedInstalmentPlans[idx],
        decision: req.body?.decision === 'REJECT' ? 'REJECT' : 'APPROVE',
        notes: typeof req.body?.notes === 'string' ? req.body.notes : undefined,
        actor,
      });
      slice.managedInstalmentPlans[idx] = updated;
      appendFinanceManagementAudit(
        db,
        actor,
        `INSTALMENT_PLAN_${updated.status}`,
        `Set instalment plan ${updated.id} to ${updated.status}.`,
        updated.studentRegNo
      );
      persistFinanceDb(db);
      res.json({ success: true, data: { plan: updated } });
    } catch (err) {
      handleError(res, err);
    }
  }
);

// --- 8. Bursaries & Scholarships (creator != approver, capped application) ---
financeManagementRoutes.get(
  '/bursaries',
  requirePermission(STAFF_PERMISSIONS.FINANCE_VIEW),
  (_req, res) => {
    try {
      const db = getDb();
      const slice = ensureFinanceManagementSlice(db);
      res.json({ success: true, data: { awards: slice.bursaryAwards } });
    } catch (err) {
      handleError(res, err);
    }
  }
);

financeManagementRoutes.post(
  '/bursaries',
  requirePermission(STAFF_PERMISSIONS.FINANCE_BURSARY_CREATE, STAFF_PERMISSIONS.FINANCE_MANAGE),
  (req, res) => {
    try {
      const actor = staffActor(req);
      const db = getDb();
      const slice = ensureFinanceManagementSlice(db);
      const reg = String(req.body?.studentRegNo ?? '').trim().toUpperCase();
      const account = db.financeStudentAccounts.find((a) => a.studentRegNo.toUpperCase() === reg);
      if (!account) throw new FinanceHttpError(404, 'Student fee account not found.');

      const award = createBursaryAward({
        existingAwards: slice.bursaryAwards,
        referenceNumber: String(req.body?.referenceNumber ?? ''),
        studentId: account.studentId,
        studentRegNo: account.studentRegNo,
        studentName: account.studentName,
        type:
          req.body?.type === 'SCHOLARSHIP' ||
          req.body?.type === 'WAIVER' ||
          req.body?.type === 'CREDIT_NOTE'
            ? req.body.type
            : 'BURSARY',
        sponsorName: String(req.body?.sponsorName ?? ''),
        awardedAmount: Number(req.body?.awardedAmount),
        reason: String(req.body?.reason ?? ''),
        actor,
      });

      slice.bursaryAwards.unshift(award);
      appendFinanceManagementAudit(
        db,
        actor,
        'BURSARY_AWARD_CREATED',
        `Created ${award.type} ${award.referenceNumber} for KES ${award.awardedAmount.toLocaleString()}.`,
        award.studentRegNo
      );
      persistFinanceDb(db);
      res.status(201).json({ success: true, data: { award } });
    } catch (err) {
      handleError(res, err);
    }
  }
);

financeManagementRoutes.post(
  '/bursaries/:awardId/decide',
  requirePermission(STAFF_PERMISSIONS.FINANCE_BURSARY_APPROVE),
  (req, res) => {
    try {
      const actor = staffActor(req);
      const db = getDb();
      const slice = ensureFinanceManagementSlice(db);
      const idx = slice.bursaryAwards.findIndex((a) => a.id === req.params.awardId);
      if (idx < 0) throw new FinanceHttpError(404, 'Bursary award not found.');
      const updated = decideBursaryAward({
        award: slice.bursaryAwards[idx],
        decision: req.body?.decision === 'REJECT' ? 'REJECT' : 'APPROVE',
        notes: typeof req.body?.notes === 'string' ? req.body.notes : undefined,
        actor,
      });
      slice.bursaryAwards[idx] = updated;
      appendFinanceManagementAudit(
        db,
        actor,
        `BURSARY_AWARD_${updated.status}`,
        `Set award ${updated.referenceNumber} to ${updated.status}.`,
        updated.studentRegNo
      );
      persistFinanceDb(db);
      res.json({ success: true, data: { award: updated } });
    } catch (err) {
      handleError(res, err);
    }
  }
);

financeManagementRoutes.post(
  '/bursaries/:awardId/apply',
  requirePermission(STAFF_PERMISSIONS.FINANCE_BURSARY_APPLY, STAFF_PERMISSIONS.FINANCE_BURSARY_APPROVE),
  (req, res) => {
    try {
      const actor = staffActor(req);
      const db = getDb();
      const slice = ensureFinanceManagementSlice(db);
      const idx = slice.bursaryAwards.findIndex((a) => a.id === req.params.awardId);
      if (idx < 0) throw new FinanceHttpError(404, 'Bursary award not found.');
      const award = slice.bursaryAwards[idx];
      const totals = getStudentVerifiedTotals(db, award.studentRegNo);
      const result = applyBursaryToBalance({
        award,
        outstandingBalance: totals.outstandingBalance,
      });

      slice.bursaryAwards[idx] = result.updatedAward;
      // Record credit as a non-cash ledger credit entry inside existing financePayments (excluded from cashbook).
      const now = new Date().toISOString();
      db.financePayments.unshift({
        id: id('CR'),
        studentId: award.studentId,
        studentRegNo: award.studentRegNo,
        studentName: award.studentName,
        method: 'SCHOLARSHIP',
        channelLabel: `${award.type} Credit (${award.sponsorName})`,
        referenceNumber: `${award.referenceNumber}-APP-${Date.now().toString().slice(-4)}`,
        sponsorName: award.sponsorName,
        amount: result.appliedCredit,
        status: 'CONFIRMED',
        description: `Applied ${award.type} credit (${award.referenceNumber}). Remaining award: KES ${result.remainingAwardAmount.toLocaleString()}.`,
        verifiedById: actor.id,
        verifiedByName: actor.name,
        createdAt: now,
        updatedAt: now,
        paidAt: now,
      });

      appendFinanceManagementAudit(
        db,
        actor,
        'BURSARY_APPLIED',
        `Applied KES ${result.appliedCredit.toLocaleString()} from ${award.referenceNumber}. Remaining award: KES ${result.remainingAwardAmount.toLocaleString()}.`,
        award.studentRegNo
      );
      persistFinanceDb(db);
      res.json({ success: true, data: result });
    } catch (err) {
      handleError(res, err);
    }
  }
);

// --- 9. Independent Financial Clearance ---
financeManagementRoutes.get(
  '/clearance/evaluate/:studentRegNo',
  requirePermission(STAFF_PERMISSIONS.FINANCE_CLEARANCE_VIEW, STAFF_PERMISSIONS.FINANCE_VIEW),
  (req, res) => {
    try {
      const db = getDb();
      const reg = String(req.params.studentRegNo ?? '').trim().toUpperCase();
      const account = db.financeStudentAccounts.find((a) => a.studentRegNo.toUpperCase() === reg);
      if (!account) throw new FinanceHttpError(404, 'Student fee account not found.');
      const category =
        req.query.category === 'REGISTRATION' ||
        req.query.category === 'GRADUATION' ||
        req.query.category === 'LIBRARY'
          ? req.query.category
          : 'EXAMINATION';
      const totals = getStudentVerifiedTotals(db, reg);
      const evaluation = evaluateFinancialClearance({
        studentRegNo: reg,
        category,
        outstandingBalance: totals.outstandingBalance,
        disputedAmount: totals.disputedAmount,
        unappliedPaymentAmount: totals.unappliedPaymentAmount,
      });
      res.json({ success: true, data: { studentRegNo: reg, category, totals, evaluation } });
    } catch (err) {
      handleError(res, err);
    }
  }
);

financeManagementRoutes.post(
  '/clearance/:studentRegNo/review',
  requirePermission(STAFF_PERMISSIONS.FINANCE_CLEARANCE_REVIEW),
  (req, res) => {
    try {
      const actor = staffActor(req);
      const db = getDb();
      const reg = String(req.params.studentRegNo ?? '').trim().toUpperCase();
      const account = db.financeStudentAccounts.find((a) => a.studentRegNo.toUpperCase() === reg);
      if (!account) throw new FinanceHttpError(404, 'Student fee account not found.');
      const decision: 'CLEARED' | 'PROVISIONAL' | 'HOLD' =
        req.body?.decision === 'CLEARED'
          ? 'CLEARED'
          : req.body?.decision === 'PROVISIONAL'
          ? 'PROVISIONAL'
          : 'HOLD';
      const category =
        req.body?.category === 'REGISTRATION' ||
        req.body?.category === 'GRADUATION' ||
        req.body?.category === 'LIBRARY'
          ? req.body.category
          : 'EXAMINATION';
      const note = validateClearanceDecisionNote(decision, req.body?.note);
      const now = new Date().toISOString();
      const existing = db.financeClearances.find(
        (c) => c.studentRegNo.toUpperCase() === reg && c.category === category
      );
      if (existing) {
        existing.status = decision;
        existing.requirementNote = note;
        existing.checkedAt = now;
        existing.checkedBy = actor.name;
      } else {
        db.financeClearances.unshift({
          id: id('CLR'),
          studentId: account.studentId,
          studentRegNo: reg,
          category,
          label: `${category} Financial Clearance`,
          thresholdPercent: 100,
          status: decision,
          requirementNote: note,
          checkedAt: now,
          checkedBy: actor.name,
        });
      }
      appendFinanceManagementAudit(
        db,
        actor,
        'FINANCIAL_CLEARANCE_REVIEWED',
        `Set ${category} financial clearance to ${decision}: ${note}`,
        reg
      );
      persistFinanceDb(db);
      res.json({ success: true, data: { studentRegNo: reg, category, status: decision, note } });
    } catch (err) {
      handleError(res, err);
    }
  }
);

// --- 10. Managed Refunds & Payment Reversals ---
financeManagementRoutes.get(
  '/refunds',
  requirePermission(STAFF_PERMISSIONS.FINANCE_VIEW),
  (_req, res) => {
    try {
      const db = getDb();
      const slice = ensureFinanceManagementSlice(db);
      res.json({
        success: true,
        data: {
          refunds: slice.managedRefunds.map((r) => ({
            ...r,
            payoutAccountMasked: r.payoutChannel === 'MPESA' ? maskPhoneNumber(r.payoutAccount) : r.payoutAccount,
          })),
        },
      });
    } catch (err) {
      handleError(res, err);
    }
  }
);

financeManagementRoutes.post(
  '/refunds',
  requirePermission(STAFF_PERMISSIONS.FINANCE_REFUND_REQUEST, STAFF_PERMISSIONS.FINANCE_MANAGE),
  (req, res) => {
    try {
      const actor = staffActor(req);
      const db = getDb();
      const slice = ensureFinanceManagementSlice(db);
      const payment = db.financePayments.find((p) => p.id === String(req.body?.paymentId ?? '').trim());
      if (!payment) throw new FinanceHttpError(404, 'Referenced payment record was not found.');

      const headerKey =
        typeof req.headers['idempotency-key'] === 'string'
          ? req.headers['idempotency-key']
          : req.body?.idempotencyKey;
      const result = createManagedRefundRequest({
        existingRefunds: slice.managedRefunds,
        payment,
        body: req.body,
        idempotencyKey: validateIdempotencyKey(headerKey),
        actor,
      });

      if (!result.reusedIdempotencyKey) {
        slice.managedRefunds.unshift(result.refund);
        appendFinanceManagementAudit(
          db,
          actor,
          'REFUND_REQUESTED',
          `Requested refund ${result.refund.id} for KES ${result.refund.amount.toLocaleString()} on payment ${payment.referenceNumber}.`,
          payment.studentRegNo
        );
        persistFinanceDb(db);
      }

      res.status(result.reusedIdempotencyKey ? 200 : 201).json({ success: true, data: result });
    } catch (err) {
      handleError(res, err);
    }
  }
);

financeManagementRoutes.post(
  '/refunds/:refundId/transition',
  requirePermission(
    STAFF_PERMISSIONS.FINANCE_REFUND_APPROVE,
    STAFF_PERMISSIONS.FINANCE_REFUND_PROCESS,
    STAFF_PERMISSIONS.FINANCE_REFUND_REVIEW
  ),
  (req, res) => {
    try {
      const actor = staffActor(req);
      const action = String(req.body?.action ?? '').trim().toUpperCase() as
        | 'APPROVE'
        | 'REJECT'
        | 'MARK_PROCESSING'
        | 'CONFIRM_SETTLED';
      if (!['APPROVE', 'REJECT', 'MARK_PROCESSING', 'CONFIRM_SETTLED'].includes(action)) {
        throw new FinanceHttpError(400, 'Invalid refund transition action.');
      }

      if (
        (action === 'APPROVE') &&
        !req.staffUser?.permissions.includes(STAFF_PERMISSIONS.FINANCE_REFUND_APPROVE)
      ) {
        throw new FinanceHttpError(403, 'You do not have permission to approve refunds.');
      }
      if (
        (action === 'MARK_PROCESSING' || action === 'CONFIRM_SETTLED') &&
        !req.staffUser?.permissions.includes(STAFF_PERMISSIONS.FINANCE_REFUND_PROCESS)
      ) {
        throw new FinanceHttpError(403, 'You do not have permission to process or settle refunds.');
      }

      const db = getDb();
      const slice = ensureFinanceManagementSlice(db);
      const idx = slice.managedRefunds.findIndex((r) => r.id === req.params.refundId);
      if (idx < 0) throw new FinanceHttpError(404, 'Refund request not found.');

      const updated = transitionManagedRefund({
        refund: slice.managedRefunds[idx],
        action,
        notes: typeof req.body?.notes === 'string' ? req.body.notes : undefined,
        providerReference:
          typeof req.body?.providerReference === 'string' ? req.body.providerReference : undefined,
        settlementReference:
          typeof req.body?.settlementReference === 'string' ? req.body.settlementReference : undefined,
        actor,
      });

      slice.managedRefunds[idx] = updated;
      if (updated.status === 'SETTLED') {
        const pay = db.financePayments.find((p) => p.id === updated.paymentId);
        if (pay) {
          const totalSettled = slice.managedRefunds
            .filter((r) => r.paymentId === pay.id && r.status === 'SETTLED')
            .reduce((s, r) => s + r.amount, 0);
          pay.status = totalSettled >= pay.amount ? 'REFUNDED' : 'PARTIALLY_REFUNDED';
          pay.updatedAt = new Date().toISOString();
        }
      }

      appendFinanceManagementAudit(
        db,
        actor,
        `REFUND_${updated.status}`,
        `Transitioned refund ${updated.id} to ${updated.status}.`,
        updated.studentRegNo
      );
      persistFinanceDb(db);
      res.json({ success: true, data: { refund: updated } });
    } catch (err) {
      handleError(res, err);
    }
  }
);

financeManagementRoutes.get(
  '/reversals',
  requirePermission(STAFF_PERMISSIONS.FINANCE_VIEW),
  (_req, res) => {
    try {
      const db = getDb();
      const slice = ensureFinanceManagementSlice(db);
      res.json({ success: true, data: { reversals: slice.paymentReversals } });
    } catch (err) {
      handleError(res, err);
    }
  }
);

financeManagementRoutes.post(
  '/reversals',
  requirePermission(STAFF_PERMISSIONS.FINANCE_REVERSAL_CREATE, STAFF_PERMISSIONS.FINANCE_MANAGE),
  (req, res) => {
    try {
      const actor = staffActor(req);
      const db = getDb();
      const slice = ensureFinanceManagementSlice(db);
      const payment = db.financePayments.find((p) => p.id === String(req.body?.paymentId ?? '').trim());
      if (!payment) throw new FinanceHttpError(404, 'Payment record not found.');

      const reversal = createPaymentReversalRequest({
        existingReversals: slice.paymentReversals,
        payment,
        reason: String(req.body?.reason ?? ''),
        reversalKind: req.body?.reversalKind === 'PROVIDER_DISPUTE' ? 'PROVIDER_DISPUTE' : 'INTERNAL_LEDGER',
        actor,
      });

      slice.paymentReversals.unshift(reversal);
      appendFinanceManagementAudit(
        db,
        actor,
        'PAYMENT_REVERSAL_REQUESTED',
        `Requested ${reversal.reversalKind} reversal ${reversal.id} for payment ${payment.referenceNumber}.`,
        payment.studentRegNo
      );
      persistFinanceDb(db);
      res.status(201).json({ success: true, data: { reversal } });
    } catch (err) {
      handleError(res, err);
    }
  }
);

financeManagementRoutes.post(
  '/reversals/:reversalId/transition',
  requirePermission(STAFF_PERMISSIONS.FINANCE_REVERSAL_APPROVE, STAFF_PERMISSIONS.FINANCE_REVERSAL_COMPLETE),
  (req, res) => {
    try {
      const actor = staffActor(req);
      const action = String(req.body?.action ?? '').trim().toUpperCase() as 'APPROVE' | 'REJECT' | 'COMPLETE';
      if (!['APPROVE', 'REJECT', 'COMPLETE'].includes(action)) {
        throw new FinanceHttpError(400, 'Invalid reversal transition action.');
      }
      if (
        action === 'COMPLETE' &&
        !req.staffUser?.permissions.includes(STAFF_PERMISSIONS.FINANCE_REVERSAL_COMPLETE)
      ) {
        throw new FinanceHttpError(403, 'You do not have permission to complete payment reversals.');
      }

      const db = getDb();
      const slice = ensureFinanceManagementSlice(db);
      const idx = slice.paymentReversals.findIndex((r) => r.id === req.params.reversalId);
      if (idx < 0) throw new FinanceHttpError(404, 'Reversal request not found.');

      const { reversal, compensatingEntryId } = transitionPaymentReversal({
        reversal: slice.paymentReversals[idx],
        action,
        notes: typeof req.body?.notes === 'string' ? req.body.notes : undefined,
        actor,
      });

      slice.paymentReversals[idx] = reversal;
      if (reversal.status === 'COMPLETED') {
        // Never delete payment history: update status and append a compensating debit charge.
        const payment = db.financePayments.find((p) => p.id === reversal.paymentId);
        if (payment) {
          payment.status = 'REVERSED';
          payment.updatedAt = new Date().toISOString();
        }
        const account = db.financeStudentAccounts.find(
          (a) => a.studentRegNo.toUpperCase() === reversal.studentRegNo.toUpperCase()
        );
        db.financeLedgerCharges.unshift({
          id: compensatingEntryId || id('COMP'),
          studentId: reversal.studentId,
          studentRegNo: reversal.studentRegNo,
          termLabel: account?.termLabel || 'Current Term',
          academicYear: account?.academicYear || new Date().getUTCFullYear().toString(),
          category: 'ADJUSTMENT',
          description: `Compensating reversal entry for ${reversal.originalReference}: ${reversal.reason}`,
          amount: reversal.amount,
          postedAt: new Date().toISOString(),
        });
      }

      appendFinanceManagementAudit(
        db,
        actor,
        `PAYMENT_REVERSAL_${reversal.status}`,
        `Transitioned reversal ${reversal.id} to ${reversal.status}${compensatingEntryId ? ` (entry ${compensatingEntryId})` : ''}.`,
        reversal.studentRegNo
      );
      persistFinanceDb(db);
      res.json({ success: true, data: { reversal, compensatingEntryId } });
    } catch (err) {
      handleError(res, err);
    }
  }
);

// --- 11. Daily Cashbook & Collection Reports ---
financeManagementRoutes.get(
  '/cashbook',
  requirePermission(STAFF_PERMISSIONS.FINANCE_CASHBOOK_VIEW, STAFF_PERMISSIONS.FINANCE_VIEW),
  (req, res) => {
    try {
      const today = todayNairobi();
      const fromDate = typeof req.query.fromDate === 'string' && req.query.fromDate ? req.query.fromDate : today;
      const toDate = typeof req.query.toDate === 'string' && req.query.toDate ? req.query.toDate : fromDate;
      const db = getDb();
      const slice = ensureFinanceManagementSlice(db);
      const data = buildDailyCashbook({
        fromDate,
        toDate,
        payments: db.financePayments,
        settledRefunds: slice.managedRefunds,
        completedReversals: slice.paymentReversals,
      });
      res.json({ success: true, data });
    } catch (err) {
      handleError(res, err);
    }
  }
);

financeManagementRoutes.get(
  '/reports/collections',
  requirePermission(STAFF_PERMISSIONS.FINANCE_VIEW),
  (req, res) => {
    try {
      const today = todayNairobi();
      const fromDate =
        typeof req.query.fromDate === 'string' && req.query.fromDate
          ? req.query.fromDate
          : `${today.slice(0, 4)}-01-01`;
      const toDate = typeof req.query.toDate === 'string' && req.query.toDate ? req.query.toDate : today;
      const db = getDb();
      const slice = ensureFinanceManagementSlice(db);
      const report = buildFinanceCollectionReport({
        fromDate,
        toDate,
        accounts: db.financeStudentAccounts,
        payments: db.financePayments,
        settledRefunds: slice.managedRefunds,
        completedReversals: slice.paymentReversals,
      });
      res.json({ success: true, data: report });
    } catch (err) {
      handleError(res, err);
    }
  }
);

// ============================================================================
// STUDENT FINANCE CONSOLIDATED ROUTES (/api/student-finance)
// Delegates to the single existing financeService ledger & Daraja config.
// ============================================================================
export const studentFinanceSummaryRoutes = Router();

studentFinanceSummaryRoutes.use(requirePortalAuth);

studentFinanceSummaryRoutes.get('/paybill-instructions', (req, res) => {
  try {
    const identity = resolveStudentIdentity(req);
    const overview = financeService.getStudentOverview(identity);
    const amountRaw = Number(req.query.amount ?? (overview.outstandingBalance > 0 ? overview.outstandingBalance : 100));
    const instructions = createPaybillInstructions({
      accountReference: identity.studentRegNo,
      amount: Math.max(1, Math.round(amountRaw)),
    });
    res.json({ success: true, data: instructions });
  } catch (err) {
    handleError(res, err);
  }
});

studentFinanceSummaryRoutes.get('/summary', (req, res) => {
  try {
    const identity = resolveStudentIdentity(req);
    const db = getDb();
    const slice = ensureFinanceManagementSlice(db);
    const overview = financeService.getStudentOverview(identity);
    const totals = getStudentVerifiedTotals(db, identity.studentRegNo);
    const sponsors = slice.sponsorAuthorizations
      .filter((s) => s.studentRegNo.toUpperCase() === identity.studentRegNo.toUpperCase() && s.active)
      .map((s) => ({
        id: s.id,
        sponsorName: s.sponsorName,
        relationship: s.relationship,
        coveragePercent: s.coveragePercent,
        canViewInvoices: s.canViewInvoices,
        canMakePayments: s.canMakePayments,
        canReceiveReceipts: s.canReceiveReceipts,
        canViewAcademicInformation: s.canViewAcademicInformation,
      }));
    const instalmentPlans = slice.managedInstalmentPlans.filter(
      (p) => p.studentRegNo.toUpperCase() === identity.studentRegNo.toUpperCase()
    );
    const clearanceEvaluation = evaluateFinancialClearance({
      studentRegNo: identity.studentRegNo,
      category: 'EXAMINATION',
      outstandingBalance: totals.outstandingBalance,
      disputedAmount: totals.disputedAmount,
      unappliedPaymentAmount: totals.unappliedPaymentAmount,
    });
    const paybillInstructions = createPaybillInstructions({
      accountReference: identity.studentRegNo,
      amount: Math.max(1, Math.round(totals.outstandingBalance > 0 ? totals.outstandingBalance : 100)),
    });
    res.json({
      success: true,
      data: {
        overview,
        totals,
        sponsors,
        instalmentPlans,
        clearanceEvaluation,
        paybillInstructions,
      },
    });
  } catch (err) {
    handleError(res, err);
  }
});
