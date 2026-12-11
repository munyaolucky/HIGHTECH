import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyCleanRuntimePolicy,
  applyProductionDataPolicy,
  readBootstrapAdmin,
  shouldStripDemoData,
} from '../server/lib/productionDataPolicy.ts';
import { checkProductionConfig } from '../server/lib/productionGuards.ts';

const makeDb = () => ({
  campuses: [{ id: 'c1' }], departments: [{ id: 'd1' }], programmes: [{ id: 'p1' }],
  staffAccounts: [
    { id: 'usr-admin-001', role: 'ADMIN', fullName: 'Demo Admin', email: 'admin@hitech.ac.ke', permissions: ['x'] },
    { id: 'usr-reg-001', role: 'REGISTRAR', fullName: 'Demo Reg', email: 'registrar@hitech.ac.ke' },
  ],
  studentAccounts: [{ id: 's1' }], admissionApplications: [{ id: 'a1' }], collegeEvents: [{ id: 'e1' }], collegeEventRegistrations: [{ id: 'r1' }],
  financePayments: [{ id: 'f1' }], financeFeeStructures: [{ id: 'fs1' }],
  hrState: { staff: [{ id: 1 }], contracts: [{ id: 2 }] },
  libraryState: { books: [{ id: 1 }], loans: [{ id: 1 }], categories: ['a'] },
  supportState: { articles: [{ id: 1 }], tickets: [{ id: 1 }], quota: { n: 1 } },
  certificationState: { qualifications: [{ id: 1 }], wallets: [{ id: 1 }], awardingBodies: [{ id: 1 }] },
  sequences: { studentSeq: 145, staffSeq: 22, eventRegSeq: 12, registrationSeq: { STUDENT: 2 } },
});
const env = { NODE_ENV: 'production', BOOTSTRAP_ADMIN_EMAIL: 'Ict@College.ac.ke', BOOTSTRAP_ADMIN_NAME: 'J Otieno' };

test('demo stripping only applies to production without ALLOW_DEMO_DATA, and never under the test runner', () => {
  assert.equal(shouldStripDemoData({ NODE_ENV: 'development' }), false);
  assert.equal(shouldStripDemoData({ NODE_ENV: 'production' }), true);
  assert.equal(shouldStripDemoData({ NODE_ENV: 'production', ALLOW_DEMO_DATA: 'true' }), false);
  assert.equal(shouldStripDemoData({ NODE_ENV: 'production', NODE_TEST_CONTEXT: 'child' }), false);
});

test('structure is kept; people and transactions are removed', () => {
  const db = applyProductionDataPolicy(makeDb(), env);
  assert.equal(db.campuses.length, 1); assert.equal(db.departments.length, 1); assert.equal(db.programmes.length, 1);
  for (const k of ['studentAccounts', 'admissionApplications', 'collegeEvents', 'collegeEventRegistrations', 'financePayments', 'financeFeeStructures'] as const) assert.equal(db[k].length, 0, k);
  assert.deepEqual(db.hrState, { staff: [], contracts: [] });
});

test('partial domain states keep reference content but drop transactions', () => {
  const db = applyProductionDataPolicy(makeDb(), env);
  assert.equal(db.supportState.articles.length, 1); assert.equal(db.supportState.tickets.length, 0); assert.deepEqual(db.supportState.quota, { n: 1 });
  assert.equal(db.certificationState.qualifications.length, 1); assert.equal(db.certificationState.awardingBodies.length, 1); assert.equal(db.certificationState.wallets.length, 0);
  assert.deepEqual(db.libraryState.categories, ['a']); assert.equal(db.libraryState.loans.length, 0);
});

test('exactly one administrator remains, identified from the environment, with permissions preserved', () => {
  const db = applyProductionDataPolicy(makeDb(), env);
  assert.equal(db.staffAccounts.length, 1);
  const [admin] = db.staffAccounts as Array<Record<string, unknown>>;
  assert.equal(admin.role, 'ADMIN'); assert.equal(admin.email, 'ict@college.ac.ke'); assert.equal(admin.fullName, 'J Otieno'); assert.deepEqual(admin.permissions, ['x']);
});

test('counters restart so the first real student is number 1', () => {
  const { sequences } = applyProductionDataPolicy(makeDb(), env);
  assert.equal(sequences.studentSeq, 0); assert.equal(sequences.eventRegSeq, 0); assert.equal(sequences.staffSeq, 1); assert.deepEqual(sequences.registrationSeq, {});
});

test('missing or invalid bootstrap email is refused; config check reports it', () => {
  assert.equal(readBootstrapAdmin({ BOOTSTRAP_ADMIN_EMAIL: 'not-an-email' }), null);
  assert.throws(() => applyProductionDataPolicy(makeDb(), { NODE_ENV: 'production' }), /BOOTSTRAP_ADMIN_EMAIL/);
  assert.ok(checkProductionConfig({ NODE_ENV: 'production', SESSION_SECRET: 'x'.repeat(40) }).some((i) => i.level === 'error' && i.message.includes('BOOTSTRAP_ADMIN_EMAIL')));
  assert.equal(checkProductionConfig({ NODE_ENV: 'production', SESSION_SECRET: 'x'.repeat(40), BOOTSTRAP_ADMIN_EMAIL: 'a@b.ke' }).some((i) => i.message.includes('BOOTSTRAP_ADMIN_EMAIL')), false);
});

test('clean zero-demo runtime removes unhashed demo staff and does not require SEED_DEFAULT_PASSWORD', () => {
  const db = applyCleanRuntimePolicy(makeDb(), { NODE_ENV: 'development' });
  assert.equal(db.staffAccounts.length, 0);
  assert.equal(db.studentAccounts.length, 0);
  assert.equal(db.campuses.length, 1);
  const prodIssues = checkProductionConfig({
    NODE_ENV: 'production',
    SESSION_SECRET: 'x'.repeat(40),
    BOOTSTRAP_ADMIN_EMAIL: 'admin@college.ac.ke',
  });
  assert.equal(prodIssues.some((i) => i.message.includes('SEED_DEFAULT_PASSWORD')), false);
});
