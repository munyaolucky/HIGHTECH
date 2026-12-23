import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { evaluateReadiness } from '../server/lib/readiness.ts';
import { MultiProviderEmailService } from '../server/modules/integrations/email/email.service.ts';
import { integrationService } from '../server/modules/integrations/integration.service.ts';
import {
  isSafeExternalHttpsUrl,
  type EmailAdapter,
  type MalwareScannerAdapter,
  type PaymentAdapter,
  type SmsAdapter,
} from '../server/modules/integrations/integration.types.ts';
import { MultiProviderPaymentService } from '../server/modules/integrations/payments/payment.service.ts';
import { MultiProviderScannerService } from '../server/modules/integrations/security/scanner.service.ts';
import { MultiProviderSmsService } from '../server/modules/integrations/sms/sms.service.ts';
import IntegrationCentrePage from '../src/modules/staff/integrations/IntegrationCentrePage.tsx';

test('Email failover retries only on definite rejection and stops on ambiguous errors', async () => {
  const calls: string[] = [];
  const primaryDefinite: EmailAdapter = {
    name: 'RESEND',
    isConfigured: () => true,
    async send() {
      calls.push('RESEND');
      return { provider: 'RESEND', status: 'FAILED', definitiveFailure: true, error: '403 Forbidden' };
    },
  };
  const backupOk: EmailAdapter = {
    name: 'BREVO',
    isConfigured: () => true,
    async send() {
      calls.push('BREVO');
      return { provider: 'BREVO', status: 'SENT', messageId: 'msg-123' };
    },
  };

  const svc1 = new MultiProviderEmailService([primaryDefinite, backupOk]);
  const res1 = await svc1.send(
    { to: 'student@hitech.ac.ke', subject: 'Hi', text: 'Hello' },
    { primary: 'RESEND', enabled: ['RESEND', 'BREVO'], automaticFailover: true }
  );
  assert.equal(res1.status, 'SENT');
  assert.equal(res1.provider, 'BREVO');
  assert.equal(res1.failoverUsed, true);
  assert.deepEqual(calls, ['RESEND', 'BREVO']);

  calls.length = 0;
  const primaryAmbiguous: EmailAdapter = {
    name: 'RESEND',
    isConfigured: () => true,
    async send() {
      calls.push('RESEND');
      return { provider: 'RESEND', status: 'FAILED', definitiveFailure: false, error: 'timeout' };
    },
  };
  const svc2 = new MultiProviderEmailService([primaryAmbiguous, backupOk]);
  const res2 = await svc2.send(
    { to: 'student@hitech.ac.ke', subject: 'Hi', text: 'Hello' },
    { primary: 'RESEND', enabled: ['RESEND', 'BREVO'], automaticFailover: true }
  );
  assert.equal(res2.status, 'FAILED');
  assert.deepEqual(calls, ['RESEND']);
});

test('SMS failover retries only on definite rejection', async () => {
  const calls: string[] = [];
  const infobip: SmsAdapter = {
    name: 'INFOBIP',
    isConfigured: () => true,
    async send() {
      calls.push('INFOBIP');
      return { provider: 'INFOBIP', status: 'FAILED', definitiveFailure: true, error: '401 Unauthorized' };
    },
  };
  const twilio: SmsAdapter = {
    name: 'TWILIO',
    isConfigured: () => true,
    async send() {
      calls.push('TWILIO');
      return { provider: 'TWILIO', status: 'SENT', messageId: 'SM123' };
    },
  };

  const svc = new MultiProviderSmsService([infobip, twilio]);
  const res = await svc.send(
    { to: '+254712345678', message: 'Test' },
    { primary: 'INFOBIP', enabled: ['INFOBIP', 'TWILIO'], automaticFailover: true }
  );
  assert.equal(res.status, 'SENT');
  assert.equal(res.provider, 'TWILIO');
  assert.equal(res.failoverUsed, true);
  assert.deepEqual(calls, ['INFOBIP', 'TWILIO']);
});

test('Payment service initiates strictly once on primary provider and never fails over', async () => {
  const calls: string[] = [];
  const daraja: PaymentAdapter = {
    name: 'DARAJA',
    isConfigured: () => true,
    async initiate() {
      calls.push('DARAJA');
      throw new Error('Network timeout');
    },
    async checkStatus(ref) {
      return { provider: 'DARAJA', providerReference: ref, status: 'PENDING' };
    },
    async verifyWebhook() {
      return false;
    },
  };
  const intasend: PaymentAdapter = {
    name: 'INTASEND',
    isConfigured: () => true,
    async initiate() {
      calls.push('INTASEND');
      return { provider: 'INTASEND', providerReference: 'IS-1', status: 'PENDING' };
    },
    async checkStatus(ref) {
      return { provider: 'INTASEND', providerReference: ref, status: 'PENDING' };
    },
    async verifyWebhook() {
      return false;
    },
  };

  const svc = new MultiProviderPaymentService([daraja, intasend]);
  await assert.rejects(() =>
    svc.initiate('DARAJA', {
      studentId: 'stu-1',
      invoiceId: 'inv-1',
      amount: 1000,
      phoneNumber: '254712345678',
      reference: 'REG001',
      idempotencyKey: 'idem-1',
    })
  );
  assert.deepEqual(calls, ['DARAJA']);
});

test('Integration registry locks payment automaticFailover off and blocks SSRF base URLs', () => {
  const updated = integrationService.updateConfig(
    {
      payments: {
        primary: 'INTASEND',
        enabled: ['INTASEND', 'DARAJA'],
        automaticFailover: true,
      },
    },
    'Test Admin'
  );
  assert.equal(updated.payments.primary, 'INTASEND');
  assert.equal(updated.payments.automaticFailover, false);

  assert.equal(isSafeExternalHttpsUrl('https://api.infobip.com'), true);
  assert.equal(isSafeExternalHttpsUrl('http://api.infobip.com'), false);
  assert.equal(isSafeExternalHttpsUrl('https://127.0.0.1:8080'), false);
  assert.equal(isSafeExternalHttpsUrl('https://localhost/api'), false);
  assert.equal(isSafeExternalHttpsUrl('https://169.254.169.254/latest'), false);
  assert.equal(isSafeExternalHttpsUrl('https://10.0.0.5'), false);
  assert.equal(isSafeExternalHttpsUrl('https://192.168.1.10'), false);

  // Restore default primary cleanly
  integrationService.updateConfig(
    {
      payments: {
        primary: 'DARAJA',
        enabled: ['DARAJA', 'INTASEND', 'PESAPAL'],
        automaticFailover: false,
      },
    },
    'Test Admin'
  );
});

test('Multi-engine malware scanner fails closed when an engine errors or flags a threat', async () => {
  const clean: MalwareScannerAdapter = {
    name: 'CLAMAV',
    isConfigured: () => true,
    async scan() {
      return { provider: 'CLAMAV', status: 'CLEAN', threats: [] };
    },
  };
  const errEngine: MalwareScannerAdapter = {
    name: 'OPSWAT',
    isConfigured: () => true,
    async scan() {
      return { provider: 'OPSWAT', status: 'ERROR', threats: ['Engine unavailable'] };
    },
  };

  const svc = new MultiProviderScannerService([clean, errEngine]);
  const res = await svc.scan(
    { fileName: 'notes.txt', buffer: Buffer.from('hello world') },
    { primary: 'CLAMAV', enabled: ['CLAMAV', 'OPSWAT'], requireMultipleScans: true }
  );
  assert.equal(res.allowed, false);
  assert.equal(res.results.length, 2);
});

test('Readiness recognizes alternative email, SMS, payment, and malware providers', () => {
  const checks = evaluateReadiness({
    NODE_ENV: 'production',
    APP_URL: 'https://portal.hitech.ac.ke',
    RESEND_API_KEY: 're_test_placeholder',
    INFOBIP_BASE_URL: 'https://example.api.infobip.com',
    INFOBIP_API_KEY: 'infobip_placeholder',
    INTASEND_SECRET_KEY: 'intasend_placeholder',
    OPSWAT_API_KEY: 'opswat_placeholder',
    BACKUP_SCHEDULER_ENABLED: 'true',
    BACKUP_DIR: '/mnt/backups',
    DATABASE_URL: 'postgres://user:pass@db.internal:5432/hitech',
  });
  assert.equal(checks.filter((c) => c.level === 'BLOCKER').length, 0);
  assert.ok(checks.some((c) => c.area === 'Email' && c.level === 'OK'));
  assert.ok(checks.some((c) => c.area === 'SMS' && c.level === 'OK'));
  assert.ok(checks.some((c) => c.area === 'Payments' && c.level === 'OK'));
  assert.ok(checks.some((c) => c.area === 'Malware scanning' && c.level === 'OK'));
});

test('IntegrationCentrePage renders clean markup with no secret inputs or visual anti-patterns', () => {
  const html = renderToStaticMarkup(React.createElement(IntegrationCentrePage));
  assert.ok(!html.includes('type="password"'));
  assert.ok(!html.includes('animate-pulse'));
  assert.ok(!html.includes('border-l-4'));
  assert.ok(!html.includes('style="'));
});
