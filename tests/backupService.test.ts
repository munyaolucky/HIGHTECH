import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.BACKUP_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'bkp-'));
const svc = await import('../server/modules/backup/backup.service.ts');

test('status reports NOT_CONFIGURED without database settings', () => {
  delete process.env.SQL_HOST;
  assert.equal(svc.backupStatus().status, 'NOT_CONFIGURED');
});

test('createBackup refuses when database is not configured', async () => {
  await assert.rejects(() => svc.createBackup('MANUAL'), /SQL_HOST/);
});

test('verifyBackup detects a tampered file via checksum', async () => {
  const id = 'BKP-TEST-0001';
  const file = path.join(svc.BACKUP_DIR, `${id}.dump`);
  fs.writeFileSync(file, 'original');
  fs.writeFileSync(
    path.join(svc.BACKUP_DIR, `${id}.json`),
    JSON.stringify({ id, fileName: `${id}.dump`, sizeBytes: 8, sha256: 'deadbeef', status: 'COMPLETED', trigger: 'MANUAL', createdAt: new Date().toISOString() })
  );
  const m = await svc.verifyBackup(id);
  assert.equal(m.status, 'VERIFY_FAILED');
  assert.match(m.error ?? '', /Checksum mismatch/);
});

test('restore is disabled by default', async () => {
  const r = await svc.restoreBackup('BKP-TEST-0001');
  assert.equal(r.ok, false);
  assert.match(r.message, /disabled/);
});
