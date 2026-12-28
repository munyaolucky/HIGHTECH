import { Router, type Request, type Response } from 'express';
import { requirePortalAuth } from '../../middleware/auth.ts';
import { financeService, type FinanceStudentIdentity } from '../finance/finance.service.ts';
import { FinanceHttpError } from '../finance/mpesa/mpesa.validation.ts';
import { studentFinanceRepository } from './student-finance.repository.ts';
import { StudentReceiptService } from './receipts/student-receipt.service.ts';
import { StudentInstalmentService } from './instalments/instalment.service.ts';
import { StudentSponsorService } from './sponsors/student-sponsor.service.ts';
import { FinancialClearanceService } from './clearance/financial-clearance.service.ts';
import { StudentRefundService } from './refunds/student-refund.service.ts';

const receiptService = new StudentReceiptService(studentFinanceRepository);
const instalmentService = new StudentInstalmentService(studentFinanceRepository);
const sponsorService = new StudentSponsorService(studentFinanceRepository);
const clearanceService = new FinancialClearanceService(studentFinanceRepository);
const refundService = new StudentRefundService(studentFinanceRepository);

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

function handleErr(res: Response, err: unknown, notFoundMessage?: string): void {
  if (err instanceof FinanceHttpError) {
    res.status(err.statusCode).json({ success: false, message: err.message, error: err.message });
    return;
  }
  const message = err instanceof Error ? err.message : 'Unable to process student finance request.';
  const status =
    message === notFoundMessage || message === 'Receipt not found.' || message === 'Invoice not found.'
      ? 404
      : 400;
  res.status(status).json({ success: false, message, error: message });
}

export const studentFinanceRoutes = Router();

studentFinanceRoutes.use(requirePortalAuth);

studentFinanceRoutes.get('/overview', async (req, res) => {
  try {
    const identity = resolveStudentIdentity(req);
    const data = await studentFinanceRepository.getStudentOverview(identity);
    res.json({ success: true, data });
  } catch (err) {
    handleErr(res, err);
  }
});

studentFinanceRoutes.get('/invoices', async (req, res) => {
  try {
    const identity = resolveStudentIdentity(req);
    const data = await studentFinanceRepository.getStudentInvoices(identity);
    res.json({ success: true, data });
  } catch (err) {
    handleErr(res, err);
  }
});

studentFinanceRoutes.get('/invoices/:invoiceId', async (req, res) => {
  try {
    const identity = resolveStudentIdentity(req);
    const invoice = await studentFinanceRepository.getInvoice(identity, String(req.params.invoiceId));
    if (!invoice) {
      throw new FinanceHttpError(404, 'Invoice not found.');
    }
    res.json({ success: true, data: invoice });
  } catch (err) {
    handleErr(res, err, 'Invoice not found.');
  }
});

studentFinanceRoutes.get('/payments', async (req, res) => {
  try {
    const identity = resolveStudentIdentity(req);
    const data = await studentFinanceRepository.getStudentPayments(identity);
    res.json({ success: true, data });
  } catch (err) {
    handleErr(res, err);
  }
});

studentFinanceRoutes.post('/payments/mpesa/stk-push', async (req, res) => {
  try {
    const identity = resolveStudentIdentity(req);
    const headerKey =
      typeof req.headers['idempotency-key'] === 'string'
        ? req.headers['idempotency-key']
        : undefined;
    const data = await financeService.initiateMpesaStkPush(identity, req.body, headerKey);
    res.status(data.reusedIdempotencyKey ? 200 : 202).json({ success: true, data });
  } catch (err) {
    handleErr(res, err);
  }
});

studentFinanceRoutes.get('/statement', async (req, res) => {
  try {
    const identity = resolveStudentIdentity(req);
    const term = typeof req.query.term === 'string' ? req.query.term : undefined;
    const data = await studentFinanceRepository.getStudentStatement(identity, term);
    res.json({ success: true, data });
  } catch (err) {
    handleErr(res, err);
  }
});

studentFinanceRoutes.get('/receipts', async (req, res) => {
  try {
    const identity = resolveStudentIdentity(req);
    const receipts = await receiptService.list(identity.studentId);
    res.json({ success: true, data: receipts });
  } catch (err) {
    handleErr(res, err);
  }
});

studentFinanceRoutes.get('/receipts/:receiptId', async (req, res) => {
  try {
    const identity = resolveStudentIdentity(req);
    const receipt = await receiptService.get(identity.studentId, String(req.params.receiptId));
    res.json({ success: true, data: receipt });
  } catch (err) {
    handleErr(res, err, 'Receipt not found.');
  }
});

studentFinanceRoutes.get('/payment-plan', async (req, res) => {
  try {
    const identity = resolveStudentIdentity(req);
    const plans = await instalmentService.getPlans(identity.studentId);
    res.json({ success: true, data: plans });
  } catch (err) {
    handleErr(res, err);
  }
});

studentFinanceRoutes.get('/sponsors', async (req, res) => {
  try {
    const identity = resolveStudentIdentity(req);
    const contributions = await sponsorService.contributions(identity.studentId);
    res.json({ success: true, data: contributions });
  } catch (err) {
    handleErr(res, err);
  }
});

studentFinanceRoutes.get('/clearance', async (req, res) => {
  try {
    const identity = resolveStudentIdentity(req);
    const records = await clearanceService.getMyClearances(identity.studentId);
    res.json({ success: true, data: records });
  } catch (err) {
    handleErr(res, err);
  }
});

studentFinanceRoutes.get('/notifications', async (req, res) => {
  try {
    const identity = resolveStudentIdentity(req);
    const notifications = await studentFinanceRepository.getNotifications(identity);
    res.json({ success: true, data: notifications });
  } catch (err) {
    handleErr(res, err);
  }
});

studentFinanceRoutes.get('/refunds', async (req, res) => {
  try {
    const identity = resolveStudentIdentity(req);
    const requests = await refundService.list(identity.studentId);
    res.json({ success: true, data: requests });
  } catch (err) {
    handleErr(res, err);
  }
});

studentFinanceRoutes.post('/refunds', async (req, res) => {
  try {
    const identity = resolveStudentIdentity(req);
    const request = await refundService.submit(identity.studentId, {
      reason: String(req.body?.reason ?? ''),
      requestedAmount: Number(req.body?.requestedAmount ?? req.body?.amount),
      paymentId: typeof req.body?.paymentId === 'string' ? req.body.paymentId : undefined,
      payoutChannel: req.body?.payoutChannel === 'BANK' ? 'BANK' : 'MPESA',
      payoutAccount: typeof req.body?.payoutAccount === 'string' ? req.body.payoutAccount : undefined,
    });
    res.status(201).json({ success: true, data: request });
  } catch (err) {
    handleErr(res, err);
  }
});
