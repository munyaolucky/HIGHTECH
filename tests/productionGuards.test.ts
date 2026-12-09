import test from 'node:test';
import assert from 'node:assert/strict';
import {
  checkProductionConfig, isMpesaCallbackAuthorised, isMpesaSimulatorAllowed,
  publicErrorMessage, resolveTrustProxy, securityHeaders,
} from '../server/lib/productionGuards.ts';

const prodBase = { NODE_ENV: 'production', BOOTSTRAP_ADMIN_EMAIL: 'admin@college.ac.ke', SESSION_SECRET: 'x'.repeat(40), SEED_DEFAULT_PASSWORD: 'Str0ng!Passw0rd#1', SQL_HOST: 'db', SQL_USER: 'u', SQL_DB_NAME: 'd', APP_URL: 'https://portal.example.ke', SMTP_HOST: 'smtp' };

test('M-Pesa simulator is blocked in production unless explicitly allowed', () => {
  assert.equal(isMpesaSimulatorAllowed({ NODE_ENV: 'development' }), true);
  assert.equal(isMpesaSimulatorAllowed({ NODE_ENV: 'production' }), false);
  assert.equal(isMpesaSimulatorAllowed({ NODE_ENV: 'production', ALLOW_MPESA_SIMULATOR: 'true' }), true);
});

test('callback token: open when unset, strict constant-time match when set', () => {
  assert.equal(isMpesaCallbackAuthorised(undefined, {}), true);
  const env = { MPESA_CALLBACK_SECRET: 'abc123' };
  assert.equal(isMpesaCallbackAuthorised('abc123', env), true);
  assert.equal(isMpesaCallbackAuthorised('abc124', env), false);
  assert.equal(isMpesaCallbackAuthorised('abc', env), false);
  assert.equal(isMpesaCallbackAuthorised(undefined, env), false);
  assert.equal(isMpesaCallbackAuthorised(['abc123'], env), false);
});

test('production config: weak session secret is an error; non-production is never checked', () => {
  assert.deepEqual(checkProductionConfig({ NODE_ENV: 'development' }), []);
  const issues = checkProductionConfig({ ...prodBase, SESSION_SECRET: 'short' });
  assert.ok(issues.some((i) => i.level === 'error' && i.message.includes('SESSION_SECRET')));
});

test('production config: missing Postgres warns, and errors when REQUIRE_POSTGRES=true', () => {
  const { SQL_HOST, ...noDb } = prodBase; void SQL_HOST;
  assert.ok(checkProductionConfig(noDb).some((i) => i.level === 'warning' && i.message.includes('PostgreSQL')));
  assert.ok(checkProductionConfig({ ...noDb, REQUIRE_POSTGRES: 'true' }).some((i) => i.level === 'error'));
  assert.equal(checkProductionConfig(prodBase).some((i) => i.level === 'error'), false);
});

test('production config flags incomplete M-Pesa, simulator opt-in and missing callback secret', () => {
  assert.ok(checkProductionConfig(prodBase).some((i) => i.message.includes('M-Pesa is not fully configured')));
  const full = { ...prodBase, MPESA_CONSUMER_KEY: 'k', MPESA_CONSUMER_SECRET: 's', MPESA_SHORTCODE: '1', MPESA_PASSKEY: 'p', MPESA_CALLBACK_URL: 'https://x/cb', MPESA_ENVIRONMENT: 'production' };
  assert.ok(checkProductionConfig(full).some((i) => i.message.includes('MPESA_CALLBACK_SECRET')));
  assert.equal(checkProductionConfig({ ...full, MPESA_CALLBACK_SECRET: 't' }).some((i) => i.message.includes('MPESA_CALLBACK_SECRET')), false);
  assert.ok(checkProductionConfig({ ...prodBase, ALLOW_MPESA_SIMULATOR: 'true' }).some((i) => i.message.includes('ALLOW_MPESA_SIMULATOR')));
});

test('errors are generic in production and detailed elsewhere', () => {
  assert.equal(publicErrorMessage(new Error('secret db detail'), { NODE_ENV: 'production' }).includes('secret'), false);
  assert.equal(publicErrorMessage(new Error('boom'), { NODE_ENV: 'development' }), 'boom');
});

test('trust proxy parsing', () => {
  assert.equal(resolveTrustProxy(undefined), false);
  assert.equal(resolveTrustProxy('true'), 1);
  assert.equal(resolveTrustProxy('2'), 2);
  assert.equal(resolveTrustProxy('loopback'), 'loopback');
});

test('security headers are set; HSTS only in production', () => {
  const run = (env: Record<string, string>) => {
    const headers: Record<string, string> = {}; let nexted = false;
    securityHeaders(env)({} as never, { setHeader: (k: string, v: string) => { headers[k] = v; }, removeHeader: () => {} } as never, () => { nexted = true; });
    return { headers, nexted };
  };
  const dev = run({ NODE_ENV: 'development' });
  assert.equal(dev.nexted, true);
  assert.equal(dev.headers['X-Content-Type-Options'], 'nosniff');
  assert.equal(dev.headers['Strict-Transport-Security'], undefined);
  assert.ok(run({ NODE_ENV: 'production' }).headers['Strict-Transport-Security']);
});
