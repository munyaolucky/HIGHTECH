import assert from 'node:assert/strict';
import test from 'node:test';

process.env.SQL_HOST = '127.0.0.1';
process.env.SQL_PORT = '5544';
process.env.SQL_USER = 'test-user';
process.env.SQL_PASSWORD = 'test-password';
process.env.SQL_DB_NAME = 'test-database';
process.env.SQL_SSL = 'true';
delete process.env.CLOUD_SQL_CONNECTION_NAME;

const { db } = await import('../src/db/index.ts');

test('standard PostgreSQL pool honors configured port and TLS', async () => {
  try {
    assert.equal(db.$client.options.port, 5544);
    assert.equal(db.$client.options.ssl, true);
  } finally {
    await db.$client.end();
  }
});
