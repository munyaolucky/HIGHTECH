import crypto from 'node:crypto';
import { isMpesaCallbackAuthorised } from '../../lib/productionGuards.ts';
import { Router, type Request, type Response } from 'express';
import {
  requireAuth,
  requirePermission,
  requirePortalAuth,
} from '../../middleware/auth.ts';
import { STAFF_PERMISSIONS } from '../staff/staff.permissions.ts';
import { financeService, type FinanceStudentIdentity } from './finance.service.ts';
import { FinanceHttpError } from './mpesa/mpesa.validation.ts';
import { mpesaService, isB2cPayoutConfigured } from './mpesa/mpesa.service.ts';
import { paymentMethodsService } from './payment-methods/payment-methods.service.ts';
import {
  buildFinancialSummaryFilename,
  exportFinancialSummaryPdfBytes,
} from '../../../src/modules/finance/financeSummaryPdf.ts';

function handleFinanceError(res: Response, err: unknown): void {
  if (err instanceof FinanceHttpError) {
    res.status(err.statusCode).json({ success: false, error: err.message });
    return;
  }
  const message = err instanceof Error ? err.message : 'Unexpected finance service error.';
  res.status(500).json({ success: false, error: message });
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

// ============================================================================
// STUDENT FEES & M-PESA ROUTES (/api/student/fees)
// ============================================================================
export const studentFeesRoutes = Router();

studentFeesRoutes.use(requirePortalAuth);

studentFeesRoutes.get('/overview', (req, res) => {
  try {
    const identity = resolveStudentIdentity(req);
    const data = financeService.getStudentOverview(identity);
    res.json({ success: true, data });
  } catch (err) {
    handleFinanceError(res, err);
  }
});

studentFeesRoutes.get('/statement', (req, res) => {
  try {
    const identity = resolveStudentIdentity(req);
    const term = typeof req.query.term === 'string' ? req.query.term : undefined;
    const data = financeService.getStudentStatement(identity, term);
    res.json({ success: true, data });
  } catch (err) {
    handleFinanceError(res, err);
  }
});

studentFeesRoutes.get('/payments', (req, res) => {
  try {
    const identity = resolveStudentIdentity(req);
    const data = financeService.listStudentPayments(identity, {
      status: typeof req.query.status === 'string' ? req.query.status : undefined,
      method: typeof req.query.method === 'string' ? req.query.method : undefined,
      search: typeof req.query.search === 'string' ? req.query.search : undefined,
    });
    res.json({ success: true, data: { payments: data } });
  } catch (err) {
    handleFinanceError(res, err);
  }
});

studentFeesRoutes.get('/payments/verify', (req, res) => {
  try {
    const identity = resolveStudentIdentity(req);
    const ref = typeof req.query.ref === 'string' ? req.query.ref : '';
    const verification = financeService.verifyMpesaReceiptForStudent(identity, ref);
    res.json({ success: true, data: { verification } });
  } catch (err) {
    handleFinanceError(res, err);
  }
});

studentFeesRoutes.get('/payments/:id', (req, res) => {
  try {
    const identity = resolveStudentIdentity(req);
    const data = financeService.getStudentPaymentById(identity, String(req.params.id));
    res.json({ success: true, data });
  } catch (err) {
    handleFinanceError(res, err);
  }
});

studentFeesRoutes.post('/payments/mpesa/stk-push', async (req, res) => {
  try {
    const identity = resolveStudentIdentity(req);
    const headerKey =
      typeof req.headers['idempotency-key'] === 'string'
        ? req.headers['idempotency-key']
        : undefined;
    const data = await financeService.initiateMpesaStkPush(identity, req.body, headerKey);
    res.status(data.reusedIdempotencyKey ? 200 : 201).json({ success: true, data });
  } catch (err) {
    handleFinanceError(res, err);
  }
});

studentFeesRoutes.post('/payments/mpesa/:id/sandbox-complete', (req, res) => {
  try {
    const identity = resolveStudentIdentity(req);
    const outcome =
      req.body?.outcome === 'CANCELLED'
        ? 'CANCELLED'
        : req.body?.outcome === 'FAILED'
        ? 'FAILED'
        : 'SUCCESS';
    const data = financeService.completeSandboxStkPayment(
      identity,
      String(req.params.id),
      outcome
    );
    res.json({ success: true, data });
  } catch (err) {
    handleFinanceError(res, err);
  }
});

studentFeesRoutes.post('/payments/bank-reference', (req, res) => {
  try {
    const identity = resolveStudentIdentity(req);
    const payment = financeService.submitBankReference(identity, req.body);
    res.status(201).json({ success: true, data: { payment } });
  } catch (err) {
    handleFinanceError(res, err);
  }
});

studentFeesRoutes.get('/channels/status', (_req, res) => {
  try {
    const status = paymentMethodsService.getChannelCapabilities();
    res.json({ success: true, data: status });
  } catch (err) {
    handleFinanceError(res, err);
  }
});

studentFeesRoutes.post('/payments/channel-reference', (req, res) => {
  try {
    const identity = resolveStudentIdentity(req);
    const result = paymentMethodsService.submitStudentChannelReference(identity, req.body);
    res.status(201).json({ success: true, data: result });
  } catch (err) {
    handleFinanceError(res, err);
  }
});

studentFeesRoutes.post('/payments/provider/initiate', async (req, res) => {
  try {
    const identity = resolveStudentIdentity(req);
    const method = String(req.body?.method ?? '').trim().toUpperCase();
    const originUrl =
      process.env.APP_URL?.trim() || `${req.protocol}://${req.get('host') || 'localhost:3000'}`;
    const result = await paymentMethodsService.initiateProviderPayment(
      identity,
      { ...req.body, method },
      originUrl
    );
    res.status(201).json({ success: true, data: result });
  } catch (err) {
    handleFinanceError(res, err);
  }
});

studentFeesRoutes.get('/receipts', (req, res) => {
  try {
    const identity = resolveStudentIdentity(req);
    const receipts = financeService.listStudentReceipts(identity);
    res.json({ success: true, data: { receipts } });
  } catch (err) {
    handleFinanceError(res, err);
  }
});

studentFeesRoutes.get('/receipts/:id', (req, res) => {
  try {
    const identity = resolveStudentIdentity(req);
    const receipt = financeService.getStudentReceipt(identity, String(req.params.id));
    res.json({ success: true, data: { receipt } });
  } catch (err) {
    handleFinanceError(res, err);
  }
});

studentFeesRoutes.get('/structure', (req, res) => {
  try {
    const programme =
      typeof req.query.programme === 'string' ? req.query.programme : undefined;
    const structures = financeService.listFeeStructures(programme);
    res.json({ success: true, data: { structures } });
  } catch (err) {
    handleFinanceError(res, err);
  }
});

studentFeesRoutes.get('/payment-plans', (req, res) => {
  try {
    const identity = resolveStudentIdentity(req);
    const plans = financeService.getPaymentPlans(identity);
    res.json({ success: true, data: { plans } });
  } catch (err) {
    handleFinanceError(res, err);
  }
});

studentFeesRoutes.post('/payment-plans', (req, res) => {
  try {
    const identity = resolveStudentIdentity(req);
    const plan = financeService.requestPaymentPlan(identity, req.body);
    res.status(201).json({ success: true, data: { plan } });
  } catch (err) {
    handleFinanceError(res, err);
  }
});

studentFeesRoutes.get('/clearance', (req, res) => {
  try {
    const identity = resolveStudentIdentity(req);
    const data = financeService.getFinancialClearance(identity);
    res.json({ success: true, data });
  } catch (err) {
    handleFinanceError(res, err);
  }
});

studentFeesRoutes.get('/refund-requests', (req, res) => {
  try {
    const identity = resolveStudentIdentity(req);
    const requests = financeService.listRefundRequests(identity);
    res.json({ success: true, data: { requests } });
  } catch (err) {
    handleFinanceError(res, err);
  }
});

studentFeesRoutes.post('/refund-requests', (req, res) => {
  try {
    const identity = resolveStudentIdentity(req);
    const request = financeService.submitRefundRequest(identity, req.body);
    res.status(201).json({ success: true, data: { request } });
  } catch (err) {
    handleFinanceError(res, err);
  }
});

// ============================================================================
// PUBLIC M-PESA DARAJA WEBHOOK ROUTE (/api/payments/mpesa/callback)
// ============================================================================
export const mpesaWebhookRoutes = Router();

mpesaWebhookRoutes.post('/mpesa/callback', (req, res) => {
  if (!isMpesaCallbackAuthorised(req.query.token)) {
    res.status(403).json({ ResultCode: 1, ResultDesc: 'Forbidden' });
    return;
  }
  try {
    financeService.processMpesaCallback(req.body);
    // Do not disclose internal student/payment information in public provider callback responses.
    res.status(200).json({
      ResultCode: 0,
      ResultDesc: 'Accepted',
    });
  } catch (error) {
    // Daraja callback acknowledgement must not expose stack traces, DB details, or student info.
    console.error(
      '[M-PESA CALLBACK]',
      error instanceof Error ? error.message : 'Unknown error'
    );
    res.status(200).json({
      ResultCode: 0,
      ResultDesc: 'Callback received',
    });
  }
});

mpesaWebhookRoutes.post('/mpesa/c2b/validation', (req, res) => {
  if (!isMpesaCallbackAuthorised(req.query.token)) {
    res.status(403).json({ ResultCode: 'C2B00016', ResultDesc: 'Rejected' });
    return;
  }
  try {
    res.status(200).json(financeService.validateMpesaC2b(req.body));
  } catch {
    res.status(200).json({ ResultCode: 'C2B00016', ResultDesc: 'Rejected' });
  }
});

mpesaWebhookRoutes.post('/mpesa/c2b/confirmation', (req, res) => {
  if (!isMpesaCallbackAuthorised(req.query.token)) {
    res.status(403).json({ ResultCode: 1, ResultDesc: 'Forbidden' });
    return;
  }
  try {
    financeService.processMpesaC2bConfirmation(req.body);
  } catch (error) {
    console.error('[M-PESA C2B]', error instanceof Error ? error.message : 'Unknown error');
  }
  // Daraja must always get an acknowledgement; no internal data is returned.
  res.status(200).json({ ResultCode: 0, ResultDesc: 'Accepted' });
});

function verifyProviderCallbackSignature(req: Request): boolean {
  const secret = process.env.CARD_GATEWAY_SECRET?.trim() || process.env.MPESA_CALLBACK_SECRET?.trim();
  if (!secret) return false;
  const signature = String(req.headers['x-webhook-signature'] ?? '').trim();
  if (!signature) return false;
  const expected = crypto.createHmac('sha256', secret).update(JSON.stringify(req.body ?? {})).digest('hex');
  const supplied = Buffer.from(signature);
  const expectedBuf = Buffer.from(expected);
  return supplied.length === expectedBuf.length && crypto.timingSafeEqual(supplied, expectedBuf);
}

function handleProviderCallback(req: Request, res: Response) {
  if (!process.env.CARD_GATEWAY_SECRET?.trim() && !process.env.MPESA_CALLBACK_SECRET?.trim()) {
    res.status(503).json({ success: false, error: 'Payment callback signing secret is not configured.' });
    return;
  }
  if (!verifyProviderCallbackSignature(req) && !isMpesaCallbackAuthorised(req.query.token)) {
    res.status(403).json({ success: false, error: 'Invalid callback signature.' });
    return;
  }
  try {
    const result = paymentMethodsService.processProviderCallback({
      providerReference: String(req.body?.providerReference ?? req.body?.reference ?? req.body?.checkout_id ?? ''),
      status: String(req.body?.status ?? ''),
      providerTransactionId: req.body?.providerTransactionId ? String(req.body.providerTransactionId) : undefined,
      receiptNumber: req.body?.receipt ? String(req.body.receipt) : req.body?.receiptNumber ? String(req.body.receiptNumber) : undefined,
    });
    res.status(200).json({ success: true, data: { status: result.payment.status } });
  } catch (error) {
    const status = error instanceof FinanceHttpError ? error.statusCode : 500;
    res.status(status).json({ success: false, error: error instanceof Error ? error.message : 'Callback processing failed.' });
  }
}

mpesaWebhookRoutes.post('/card/callback', handleProviderCallback);
mpesaWebhookRoutes.post('/airtel/callback', handleProviderCallback);

// ============================================================================
// STAFF FINANCE OFFICER ROUTES (/api/finance)
// ============================================================================
export const staffFinanceRoutes = Router();

staffFinanceRoutes.use(requireAuth);

staffFinanceRoutes.get(
  '/dashboard',
  requirePermission(STAFF_PERMISSIONS.FINANCE_VIEW),
  (_req, res) => {
    try {
      const data = financeService.getStaffFinanceDashboard();
      res.json({ success: true, data });
    } catch (err) {
      handleFinanceError(res, err);
    }
  }
);

staffFinanceRoutes.post(
  '/mpesa/c2b/register',
  requirePermission(STAFF_PERMISSIONS.FINANCE_MANAGE),
  async (req, res) => {
    try {
      const base = String(req.body?.publicBaseUrl ?? process.env.PUBLIC_BASE_URL ?? '').replace(/\/+$/, '');
      const secret = process.env.MPESA_CALLBACK_SECRET ?? '';
      if (!/^https:\/\//.test(base)) {
        throw new FinanceHttpError(400, 'A public https base URL is required to register C2B URLs.');
      }
      const q = secret ? `?token=${encodeURIComponent(secret)}` : '';
      const data = await mpesaService.registerC2bUrls({
        confirmationUrl: `${base}/api/payments/mpesa/c2b/confirmation${q}`,
        validationUrl: `${base}/api/payments/mpesa/c2b/validation${q}`,
      });
      res.json({ success: true, data });
    } catch (err) {
      handleFinanceError(res, err);
    }
  }
);

staffFinanceRoutes.post(
  '/mpesa/stk/:checkoutRequestId/reconcile',
  requirePermission(STAFF_PERMISSIONS.FINANCE_MANAGE),
  async (req, res) => {
    try {
      const data = await financeService.reconcileStkPayment(String(req.params.checkoutRequestId));
      res.json({ success: true, data });
    } catch (err) {
      handleFinanceError(res, err);
    }
  }
);

staffFinanceRoutes.post(
  '/payments/manual',
  requirePermission(STAFF_PERMISSIONS.FINANCE_MANAGE),
  (req, res) => {
    try {
      const actor = req.staffUser!;
      const data = financeService.recordStaffManualPayment({
        studentRegNo: String(req.body?.studentRegNo ?? ''),
        amount: Number(req.body?.amount),
        method: req.body?.method ?? 'BANK',
        referenceNumber: String(req.body?.referenceNumber ?? ''),
        description:
          typeof req.body?.description === 'string' ? req.body.description : undefined,
        bankName:
          typeof req.body?.bankName === 'string' ? req.body.bankName : undefined,
        chequeNumber:
          typeof req.body?.chequeNumber === 'string' ? req.body.chequeNumber : undefined,
        sponsorName:
          typeof req.body?.sponsorName === 'string' ? req.body.sponsorName : undefined,
        actor: { id: actor.id, name: actor.fullName, role: actor.role },
      });
      res.status(201).json({ success: true, data });
    } catch (err) {
      handleFinanceError(res, err);
    }
  }
);

staffFinanceRoutes.post(
  '/payments/submit-manual',
  requirePermission(STAFF_PERMISSIONS.FINANCE_MANAGE),
  (req, res) => {
    try {
      const actor = req.staffUser!;
      const result = paymentMethodsService.submitManualPayment(req.body, {
        id: actor.id,
        name: actor.fullName,
        role: actor.role,
      });
      res.status(201).json({ success: true, data: result });
    } catch (error) {
      handleFinanceError(res, error);
    }
  }
);

staffFinanceRoutes.post(
  '/payments/:paymentId/verify-bank',
  requirePermission(STAFF_PERMISSIONS.PAYMENTS_RECONCILE),
  (req, res) => {
    try {
      const actor = req.staffUser!;
      const decision = req.body?.decision === 'REJECT' ? 'REJECT' : 'CONFIRM';
      const data = financeService.verifyBankPayment({
        paymentId: String(req.params.paymentId),
        decision,
        notes: typeof req.body?.notes === 'string' ? req.body.notes : undefined,
        actor: { id: actor.id, name: actor.fullName, role: actor.role },
      });
      res.json({ success: true, data });
    } catch (err) {
      handleFinanceError(res, err);
    }
  }
);

staffFinanceRoutes.post(
  '/payments/:paymentId/verify',
  requirePermission(STAFF_PERMISSIONS.PAYMENTS_RECONCILE),
  (req, res) => {
    try {
      const actor = req.staffUser!;
      const decision = req.body?.decision === 'REJECT' ? 'REJECT' : 'CONFIRM';
      const result = paymentMethodsService.verifyManualPayment({
        paymentId: String(req.params.paymentId),
        decision,
        notes: typeof req.body?.notes === 'string' ? req.body.notes : undefined,
        actor: { id: actor.id, name: actor.fullName, role: actor.role },
      });
      res.json({ success: true, data: result });
    } catch (error) {
      handleFinanceError(res, error);
    }
  }
);

staffFinanceRoutes.post(
  '/payment-plans/:planId/review',
  requirePermission(STAFF_PERMISSIONS.FINANCE_MANAGE),
  (req, res) => {
    try {
      const actor = req.staffUser!;
      const decision = req.body?.decision === 'REJECT' ? 'REJECT' : 'APPROVE';
      const plan = financeService.reviewPaymentPlan({
        planId: String(req.params.planId),
        decision,
        notes: typeof req.body?.notes === 'string' ? req.body.notes : undefined,
        actor: { id: actor.id, name: actor.fullName, role: actor.role },
      });
      res.json({ success: true, data: { plan } });
    } catch (err) {
      handleFinanceError(res, err);
    }
  }
);

staffFinanceRoutes.post(
  '/refund-requests/:refundId/review',
  requirePermission(STAFF_PERMISSIONS.FINANCE_MANAGE),
  async (req, res) => {
    try {
      const actor = req.staffUser!;
      const decision =
        req.body?.decision === 'REJECT'
          ? 'REJECT'
          : req.body?.decision === 'DISBURSE'
          ? 'DISBURSE'
          : 'APPROVE';
      let payoutReference = typeof req.body?.payoutReference === 'string' ? req.body.payoutReference : undefined;
      let payoutMethod: 'MANUAL' | 'MPESA_B2C' = 'MANUAL';
      if (decision === 'DISBURSE' && req.body?.useB2c === true) {
        const refund = financeService.getRefundRequest(String(req.params.refundId));
        if (!refund) throw new FinanceHttpError(404, 'Refund request not found.');
        if (refund.payoutChannel !== 'MPESA') {
          throw new FinanceHttpError(400, 'Daraja B2C payout only applies to M-Pesa payout channels.');
        }
        if (!isB2cPayoutConfigured()) {
          throw new FinanceHttpError(503, 'Daraja B2C payout is not configured on this server. Disburse with a manual payoutReference instead.');
        }
        const payout = await mpesaService.initiateB2cPayout({
          phoneNumber: refund.payoutAccount,
          amount: refund.amount,
          remarks: `Refund ${refund.id} to ${refund.studentRegNo}`,
        });
        payoutReference = payout.conversationId;
        payoutMethod = 'MPESA_B2C';
      }
      const refund = financeService.reviewRefundRequest({
        refundId: String(req.params.refundId),
        decision,
        notes: typeof req.body?.notes === 'string' ? req.body.notes : undefined,
        payoutReference,
        payoutMethod,
        actor: { id: actor.id, name: actor.fullName, role: actor.role },
      });
      res.json({ success: true, data: { refund } });
    } catch (err) {
      handleFinanceError(res, err);
    }
  }
);

staffFinanceRoutes.get(
  '/payments',
  requirePermission(STAFF_PERMISSIONS.FINANCE_VIEW),
  (req, res) => {
    try {
      const payments = financeService.listStaffPayments({
        status: typeof req.query.status === 'string' ? req.query.status : undefined,
        method: typeof req.query.method === 'string' ? req.query.method : undefined,
        search: typeof req.query.search === 'string' ? req.query.search : undefined,
      });
      res.json({ success: true, data: { payments } });
    } catch (err) {
      handleFinanceError(res, err);
    }
  }
);

staffFinanceRoutes.post(
  '/payments/:paymentId/allocate',
  requirePermission(STAFF_PERMISSIONS.PAYMENTS_RECONCILE),
  (req, res) => {
    try {
      const actor = req.staffUser!;
      const result = financeService.allocatePaymentToStudent({
        paymentId: String(req.params.paymentId),
        studentRegNo: String(req.body?.studentRegNo ?? ''),
        notes: typeof req.body?.notes === 'string' ? req.body.notes : undefined,
        actor: { id: actor.id, name: actor.fullName, role: actor.role },
      });
      res.json({ success: true, data: result });
    } catch (err) {
      handleFinanceError(res, err);
    }
  }
);

staffFinanceRoutes.get(
  '/reconciliation',
  requirePermission(STAFF_PERMISSIONS.FINANCE_VIEW),
  (_req, res) => {
    try {
      const batches = financeService.listReconciliationBatches();
      res.json({ success: true, data: { batches } });
    } catch (err) {
      handleFinanceError(res, err);
    }
  }
);

staffFinanceRoutes.post(
  '/reconciliation/import',
  requirePermission(STAFF_PERMISSIONS.PAYMENTS_RECONCILE),
  (req, res) => {
    try {
      const actor = req.staffUser!;
      const batch = financeService.reconcileStatementOrResolveMismatch({
        mode: 'IMPORT',
        label: String(req.body?.label ?? ''),
        channel: req.body?.channel === 'MPESA' ? 'MPESA' : 'BANK',
        statementDate:
          typeof req.body?.statementDate === 'string' ? req.body.statementDate : undefined,
        entries: Array.isArray(req.body?.entries) ? req.body.entries : [],
        actor: { id: actor.id, name: actor.fullName, role: actor.role },
      });
      res.status(201).json({ success: true, data: { batch } });
    } catch (err) {
      handleFinanceError(res, err);
    }
  }
);

staffFinanceRoutes.post(
  '/reconciliation/:batchId/entries/:entryId/resolve',
  requirePermission(STAFF_PERMISSIONS.PAYMENTS_RECONCILE),
  (req, res) => {
    try {
      const actor = req.staffUser!;
      const batch = financeService.reconcileStatementOrResolveMismatch({
        mode: 'RESOLVE',
        batchId: String(req.params.batchId),
        entryId: String(req.params.entryId),
        resolutionNote: String(req.body?.resolutionNote ?? ''),
        matchedStudentRegNo:
          typeof req.body?.matchedStudentRegNo === 'string'
            ? req.body.matchedStudentRegNo
            : undefined,
        actor: { id: actor.id, name: actor.fullName, role: actor.role },
      });
      res.json({ success: true, data: { batch } });
    } catch (err) {
      handleFinanceError(res, err);
    }
  }
);

staffFinanceRoutes.get(
  '/reports/debtors-ageing',
  requirePermission(STAFF_PERMISSIONS.FINANCE_VIEW),
  (_req, res) => {
    try {
      const report = financeService.getDebtorsAgeingReport();
      res.json({ success: true, data: report });
    } catch (err) {
      handleFinanceError(res, err);
    }
  }
);

staffFinanceRoutes.get(
  '/reports/financial-summary/pdf',
  requirePermission(STAFF_PERMISSIONS.FINANCE_VIEW),
  (req, res) => {
    try {
      const dashboard = financeService.getStaffFinanceDashboard();
      const ageing = financeService.getDebtorsAgeingReport();
      const generatedAt = new Date().toISOString();
      const pdfBytes = exportFinancialSummaryPdfBytes({
        metrics: dashboard.metrics,
        payments: dashboard.payments.map((p) => ({
          method: p.method,
          amount: p.amount,
          status: p.status,
        })),
        monthlyTrends: (dashboard.monthlyTrends ?? []).map((t) => ({
          periodLabel: t.monthLabel,
          collections: t.collected,
          outstandingBalance: t.outstanding,
          paymentCount: t.paymentsCount,
        })),
        ageingSummary: ageing.summary,
        topDebtors: ageing.rows,
        feeStructures: (dashboard.feeStructures ?? []).map((fs) => ({
          programmeName: fs.programmeName,
          programmeCode: fs.programmeCode,
          termLabel: fs.termLabel,
          academicYear: fs.academicYear,
          totalFee: fs.totalAmount,
          isActive: fs.active,
        })),
        generatedBy: req.staffUser?.fullName ?? 'Finance Office',
        generatedAt,
      });
      const filename = buildFinancialSummaryFilename(generatedAt.slice(0, 10));
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.status(200).send(Buffer.from(pdfBytes));
    } catch (err) {
      handleFinanceError(res, err);
    }
  }
);

staffFinanceRoutes.get(
  '/ledgers',
  requirePermission(STAFF_PERMISSIONS.FINANCE_VIEW),
  (req, res) => {
    try {
      const studentRegNo =
        typeof req.query.studentRegNo === 'string' ? req.query.studentRegNo : undefined;
      const search = typeof req.query.search === 'string' ? req.query.search : undefined;
      const ledgers = financeService.getItemizedFeeLedgers({ studentRegNo, search });
      const monthlyTrends = financeService.getMonthlyCollectionTrends();
      res.json({ success: true, data: { ledgers, monthlyTrends } });
    } catch (err) {
      handleFinanceError(res, err);
    }
  }
);

staffFinanceRoutes.get(
  '/adjustments',
  requirePermission(STAFF_PERMISSIONS.FINANCE_VIEW),
  (_req, res) => {
    try {
      const adjustments = financeService.listAdjustments();
      res.json({ success: true, data: { adjustments } });
    } catch (err) {
      handleFinanceError(res, err);
    }
  }
);

staffFinanceRoutes.post(
  '/adjustments',
  requirePermission(STAFF_PERMISSIONS.FINANCE_MANAGE, STAFF_PERMISSIONS.PAYMENTS_RECONCILE),
  (req, res) => {
    try {
      const actor = req.staffUser!;
      const adjustment = financeService.createFeeAdjustment({
        studentRegNo: String(req.body?.studentRegNo ?? ''),
        type:
          req.body?.type === 'BURSARY' ||
          req.body?.type === 'CREDIT_NOTE' ||
          req.body?.type === 'SCHOLARSHIP'
            ? req.body.type
            : 'WAIVER',
        amount: Number(req.body?.amount),
        reason: String(req.body?.reason ?? ''),
        referenceDocument:
          typeof req.body?.referenceDocument === 'string'
            ? req.body.referenceDocument
            : undefined,
        actor: { id: actor.id, name: actor.fullName, role: actor.role },
      });
      res.status(201).json({ success: true, data: { adjustment } });
    } catch (err) {
      handleFinanceError(res, err);
    }
  }
);

staffFinanceRoutes.post(
  '/adjustments/:adjustmentId/decide',
  requirePermission(STAFF_PERMISSIONS.FINANCE_MANAGE),
  (req, res) => {
    try {
      const actor = req.staffUser!;
      const decision = req.body?.decision === 'REJECT' ? 'REJECT' : 'APPROVE';
      const adjustment = financeService.approveFeeAdjustment({
        adjustmentId: String(req.params.adjustmentId),
        decision,
        decisionNote:
          typeof req.body?.decisionNote === 'string' ? req.body.decisionNote : undefined,
        actor: { id: actor.id, name: actor.fullName, role: actor.role },
      });
      res.json({ success: true, data: { adjustment } });
    } catch (err) {
      handleFinanceError(res, err);
    }
  }
);
