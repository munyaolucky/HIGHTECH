import crypto from 'node:crypto';
import { getDb, saveDb } from '../../../data/store.ts';
import type {
  FinanceExternalPaymentRecord,
  FinancePaymentRecord,
  FinanceReceiptRecord,
} from '../finance.types.ts';
import {
  confirmPaymentAndIssueReceipt,
  type FinanceStudentIdentity,
} from '../finance.service.ts';
import { isDarajaConfigured, normalizeKenyanPhoneNumber } from '../mpesa/mpesa.utils.ts';
import { FinanceHttpError } from '../mpesa/mpesa.validation.ts';
import { airtelMoneyProvider } from '../providers/airtel-money.provider.ts';
import { cardPaymentProvider } from '../providers/card.provider.ts';
import { validateManualPayment } from './payment-methods.validation.ts';

function createId(prefix: string): string {
  return `${prefix}-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
}

export interface FinanceActor {
  id: string;
  name: string;
  role: string;
}

function audit(
  db: ReturnType<typeof getDb>,
  actor: FinanceActor,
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
  db.financeAuditLogs = db.financeAuditLogs.slice(0, 1000);
}

function channelDisplayName(
  method: FinancePaymentRecord['method'],
  extra?: { bankName?: string; sponsorName?: string }
): string {
  switch (method) {
    case 'AIRTEL_MONEY':
      return 'Airtel Money';
    case 'BANK':
      return extra?.bankName ? `${extra.bankName} Deposit` : 'Bank Transfer (EFT/RTGS)';
    case 'CARD':
      return 'Visa / Mastercard Checkout';
    case 'CASH':
      return 'Cash Payment (Finance Office)';
    case 'CHEQUE':
      return 'Bankers / Institutional Cheque';
    case 'HELB':
      return 'HELB Disbursement';
    case 'SCHOLARSHIP':
      return extra?.sponsorName
        ? `Scholarship (${extra.sponsorName})`
        : 'Scholarship / Bursary';
    case 'SPONSOR':
      return extra?.sponsorName
        ? `Sponsor (${extra.sponsorName})`
        : 'Sponsor / Guardian Remittance';
    default:
      return 'M-Pesa STK Push';
  }
}

export const paymentMethodsService = {
  getChannelCapabilities() {
    const mpesaConfig = isDarajaConfigured();
    return {
      mpesaMode: mpesaConfig ? 'LIVE_DARAJA' : 'SANDBOX_SIMULATOR',
      airtelDirectPushConfigured: airtelMoneyProvider.isConfigured(),
      cardGatewayConfigured: cardPaymentProvider.isConfigured(),
    };
  },

  submitManualPayment(body: unknown, actor: FinanceActor) {
    const input = validateManualPayment(body);
    const db = getDb();

    const account = db.financeStudentAccounts.find(
      (item) => item.studentRegNo.toUpperCase() === input.studentRegNo
    );
    if (!account) {
      throw new FinanceHttpError(404, 'Student fee account was not found.');
    }

    const duplicate = db.financePayments.find(
      (item) =>
        item.referenceNumber.toUpperCase() === input.referenceNumber &&
        item.status !== 'FAILED' &&
        item.status !== 'CANCELLED'
    );
    if (duplicate) {
      throw new FinanceHttpError(409, 'This payment reference has already been submitted.');
    }

    const now = new Date().toISOString();
    const channelLabel = channelDisplayName(input.method, {
      bankName: input.bankName,
      sponsorName: input.sponsorName,
    });

    const payment: FinancePaymentRecord = {
      id: createId('TX'),
      studentId: account.studentId,
      studentRegNo: account.studentRegNo,
      studentName: account.studentName,
      method: input.method,
      channelLabel,
      referenceNumber: input.referenceNumber,
      phoneNumber: input.phoneNumber,
      bankName: input.bankName,
      chequeNumber: input.chequeNumber,
      sponsorName: input.sponsorName,
      amount: input.amount,
      status: 'PENDING',
      description:
        input.description || `${channelLabel} payment submitted for verification`,
      createdAt: now,
      updatedAt: now,
    };

    db.financePayments.unshift(payment);

    if (!Array.isArray(db.externalPaymentRecords)) {
      db.externalPaymentRecords = [];
    }

    const externalRecord: FinanceExternalPaymentRecord = {
      id: createId('EXT'),
      paymentId: payment.id,
      provider: input.method,
      providerReference: input.referenceNumber,
      providerStatus: 'PENDING_REVIEW',
      submittedAt: now,
      notes: input.description,
    };
    db.externalPaymentRecords.unshift(externalRecord);

    audit(
      db,
      actor,
      'MANUAL_PAYMENT_SUBMITTED',
      `Submitted ${input.method} payment ${input.referenceNumber} for KES ${input.amount.toLocaleString()}.`,
      account.studentRegNo
    );

    saveDb(db);

    return {
      payment,
      verification: externalRecord,
    };
  },

  submitStudentChannelReference(identity: FinanceStudentIdentity, body: unknown) {
    const raw = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;
    const method = String(raw.method ?? '').trim().toUpperCase();
    const allowedStudentMethods = [
      'AIRTEL_MONEY',
      'BANK',
      'CHEQUE',
      'HELB',
      'SCHOLARSHIP',
      'SPONSOR',
    ];
    if (!allowedStudentMethods.includes(method)) {
      throw new FinanceHttpError(
        400,
        'Selected payment method is not eligible for student reference submission.'
      );
    }

    const scopedBody = {
      ...raw,
      method,
      studentRegNo: identity.studentRegNo,
    };
    return this.submitManualPayment(scopedBody, {
      id: identity.studentId,
      name: identity.studentName,
      role: 'STUDENT',
    });
  },

  async initiateProviderPayment(
    identity: FinanceStudentIdentity,
    body: unknown,
    originUrl: string
  ) {
    const raw = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;
    const method = String(raw.method ?? '').trim().toUpperCase();
    const amount = Math.round(Number(raw.amount));
    const email = typeof raw.email === 'string' ? raw.email.trim() : undefined;

    if (method !== 'AIRTEL_MONEY' && method !== 'CARD') {
      throw new FinanceHttpError(
        400,
        'Only AIRTEL_MONEY and CARD support hosted provider initiation.'
      );
    }
    if (!Number.isSafeInteger(amount) || amount < 100 || amount > 500_000) {
      throw new FinanceHttpError(
        400,
        'Payment amount must be between KES 100 and KES 500,000.'
      );
    }

    const db = getDb();
    const account = db.financeStudentAccounts.find(
      (a) =>
        a.studentId === identity.studentId ||
        a.studentRegNo.toUpperCase() === identity.studentRegNo.toUpperCase()
    );
    if (!account) {
      throw new FinanceHttpError(404, 'Student fee account was not found.');
    }

    let normalizedPhone: string | undefined;
    if (method === 'AIRTEL_MONEY') {
      const phone = normalizeKenyanPhoneNumber(String(raw.phoneNumber ?? ''));
      if (!phone) {
        throw new FinanceHttpError(
          400,
          'Enter a valid Airtel Money phone number (e.g. 0733XXXXXX or 254733XXXXXX).'
        );
      }
      normalizedPhone = phone;
      if (!airtelMoneyProvider.isConfigured()) {
        throw new FinanceHttpError(
          503,
          'Direct Airtel Money STK gateway credentials are not configured on this server. You can pay via Airtel Money Paybill and submit your Airtel transaction code for Finance verification.'
        );
      }
    } else if (!cardPaymentProvider.isConfigured()) {
      throw new FinanceHttpError(
        503,
        'Hosted Visa/Mastercard payment gateway credentials are not configured on this server. Please contact the Finance Office or use M-Pesa / Bank Transfer.'
      );
    }

    const paymentId = createId('TX');
    const callbackUrl = `${originUrl.replace(/\/+$/, '')}/api/payments/${
      method === 'AIRTEL_MONEY' ? 'airtel' : 'card'
    }/callback`;

    const providerResult =
      method === 'AIRTEL_MONEY'
        ? await airtelMoneyProvider.initiate({
            paymentId,
            amount,
            phoneNumber: normalizedPhone,
            reference: account.studentRegNo,
            description: `Tuition fee payment (${account.studentRegNo})`,
            callbackUrl,
          })
        : await cardPaymentProvider.initiate({
            paymentId,
            amount,
            email,
            reference: account.studentRegNo,
            description: `HI-TECH College Tuition Fee (${account.studentRegNo})`,
            callbackUrl,
            returnUrl: `${originUrl.replace(/\/+$/, '')}/portal/student/fees/history`,
          });

    const now = new Date().toISOString();
    const payment: FinancePaymentRecord = {
      id: paymentId,
      studentId: account.studentId,
      studentRegNo: account.studentRegNo,
      studentName: account.studentName,
      method,
      channelLabel: channelDisplayName(method),
      referenceNumber: providerResult.providerReference,
      phoneNumber: normalizedPhone,
      amount,
      status: providerResult.status,
      description: `Fee payment via ${channelDisplayName(method)}`,
      createdAt: now,
      updatedAt: now,
    };

    db.financePayments.unshift(payment);
    if (!Array.isArray(db.externalPaymentRecords)) {
      db.externalPaymentRecords = [];
    }
    db.externalPaymentRecords.unshift({
      id: createId('EXT'),
      paymentId: payment.id,
      provider: method,
      providerReference: providerResult.providerReference,
      providerStatus: providerResult.status,
      submittedAt: now,
      notes: providerResult.customerMessage,
    });

    audit(
      db,
      { id: identity.studentId, name: identity.studentName, role: 'STUDENT' },
      `${method}_PAYMENT_INITIATED`,
      `Initiated ${method} payment ${providerResult.providerReference} for KES ${amount.toLocaleString()}.`,
      account.studentRegNo
    );
    saveDb(db);

    return {
      payment,
      providerResult,
    };
  },

  /**
   * Settles a hosted-provider payment (CARD / AIRTEL_MONEY) from its webhook
   * callback. Idempotent: an already-confirmed payment returns its receipt.
   */
  processProviderCallback(input: {
    providerReference: string;
    status: 'paid' | 'failed' | string;
    providerTransactionId?: string;
    receiptNumber?: string;
  }): { payment: FinancePaymentRecord; receipt?: FinanceReceiptRecord; alreadyProcessed?: boolean } {
    const db = getDb();
    if (!Array.isArray(db.externalPaymentRecords)) db.externalPaymentRecords = [];
    const external = db.externalPaymentRecords.find(
      (item) => item.providerReference.toUpperCase() === input.providerReference.toUpperCase()
    );
    if (!external) {
      throw new FinanceHttpError(404, 'External payment not found for callback reference.');
    }
    const payment = db.financePayments.find((item) => item.id === external.paymentId);
    if (!payment) {
      throw new FinanceHttpError(404, 'Linked fee payment record not found.');
    }
    const systemActor: FinanceActor = { id: 'system-provider-callback', name: 'Payment Provider Callback', role: 'SYSTEM' };
    if (payment.status === 'CONFIRMED') {
      const receipt = db.financeReceipts.find((r) => r.paymentId === payment.id);
      return { payment, receipt, alreadyProcessed: true };
    }
    const now = new Date().toISOString();
    const paid = String(input.status).toLowerCase() === 'paid';
    if (!paid) {
      payment.status = 'FAILED';
      payment.failureReason = `Provider callback reported status ${input.status}.`;
      payment.updatedAt = now;
      external.providerStatus = 'FAILED';
      external.verifiedAt = now;
      external.providerTransactionId = input.providerTransactionId ?? external.providerTransactionId;
      audit(db, systemActor, `${payment.method}_CALLBACK_FAILED`, `Callback ${input.providerReference}: ${payment.failureReason}`, payment.studentRegNo);
      saveDb(db);
      return { payment };
    }
    if (payment.status !== 'PENDING') {
      throw new FinanceHttpError(409, `Payment cannot be settled from ${payment.status}.`);
    }
    const receiptRef = input.receiptNumber || input.providerTransactionId || input.providerReference;
    external.providerStatus = 'VERIFIED';
    external.verifiedAt = now;
    external.verifiedBy = systemActor.id;
    external.providerTransactionId = input.providerTransactionId;
    const receipt = confirmPaymentAndIssueReceipt(db, payment, receiptRef, systemActor);
    audit(db, systemActor, `${payment.method}_CALLBACK_CONFIRMED`, `Confirmed ${payment.method} payment ${input.providerReference} -> ${receipt.receiptNumber}.`, payment.studentRegNo);
    saveDb(db);
    return { payment, receipt };
  },

  verifyManualPayment(input: {
    paymentId: string;
    decision: 'CONFIRM' | 'REJECT';
    notes?: string;
    actor: FinanceActor;
  }): {
    payment: FinancePaymentRecord;
    receipt?: FinanceReceiptRecord;
    verification?: FinanceExternalPaymentRecord;
  } {
    const db = getDb();

    const payment = db.financePayments.find((item) => item.id === input.paymentId);
    if (!payment) {
      throw new FinanceHttpError(404, 'Payment not found.');
    }

    if (payment.status !== 'PENDING') {
      throw new FinanceHttpError(
        409,
        `Payment cannot be verified from ${payment.status}.`
      );
    }

    if (!Array.isArray(db.externalPaymentRecords)) {
      db.externalPaymentRecords = [];
    }
    const external = db.externalPaymentRecords.find(
      (item) => item.paymentId === payment.id
    );
    const now = new Date().toISOString();

    if (input.decision === 'REJECT') {
      payment.status = 'FAILED';
      payment.failureReason =
        input.notes?.trim() || 'Payment reference could not be verified.';
      payment.verifiedById = input.actor.id;
      payment.verifiedByName = input.actor.name;
      payment.updatedAt = now;

      if (external) {
        external.providerStatus = 'REJECTED';
        external.verifiedAt = now;
        external.verifiedBy = input.actor.id;
        external.notes = payment.failureReason;
      }

      audit(
        db,
        input.actor,
        'PAYMENT_REJECTED',
        `Rejected ${payment.method} payment ${payment.referenceNumber}: ${payment.failureReason}`,
        payment.studentRegNo
      );

      saveDb(db);
      return { payment, verification: external };
    }

    if (!input.notes?.trim()) {
      throw new FinanceHttpError(400, 'Verification evidence or notes are required.');
    }

    const duplicateProviderReference = db.financePayments.some(
      (item) =>
        item.id !== payment.id &&
        item.referenceNumber.toUpperCase() === payment.referenceNumber.toUpperCase() &&
        item.status === 'CONFIRMED'
    );
    if (duplicateProviderReference) {
      throw new FinanceHttpError(
        409,
        'This reference has already been used by a confirmed payment.'
      );
    }

    payment.verifiedById = input.actor.id;
    payment.verifiedByName = input.actor.name;
    payment.updatedAt = now;

    if (external) {
      external.providerStatus = 'VERIFIED';
      external.verifiedAt = now;
      external.verifiedBy = input.actor.id;
      external.notes = input.notes.trim();
    }

    // Issue official receipt via shared single-sequence issuer and refresh student clearances
    const receipt = confirmPaymentAndIssueReceipt(
      db,
      payment,
      payment.referenceNumber,
      input.actor
    );

    audit(
      db,
      input.actor,
      'PAYMENT_VERIFIED',
      `Verified ${payment.method} payment ${payment.referenceNumber} for KES ${payment.amount.toLocaleString()}. Evidence: ${input.notes.trim()}`,
      payment.studentRegNo
    );

    saveDb(db);

    return { payment, receipt, verification: external };
  },
};
