import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Real database backups: pg_dump (custom format) -> checksum -> verification -> retention.
 * Requires the PostgreSQL client tools (pg_dump / pg_restore) on the host or container image.
 * Cloud SQL deployments should also keep the managed automated backups enabled.
 */

export const BACKUP_DIR = path.resolve(process.env.BACKUP_DIR || path.join(process.cwd(), '.data', 'backups'));

export interface BackupManifest {
  id: string;
  fileName: string;
  sizeBytes: number;
  sha256: string;
  status: 'COMPLETED' | 'FAILED' | 'VERIFIED' | 'VERIFY_FAILED';
  trigger: 'MANUAL' | 'SCHEDULED';
  createdAt: string;
  verifiedAt?: string;
  actor?: string;
  error?: string;
}

let running = false;

function pgEnv(): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = { ...process.env };
  env.PGHOST = process.env.SQL_HOST || process.env.PGHOST || 'localhost';
  env.PGPORT = process.env.SQL_PORT || process.env.PGPORT || '5432';
  env.PGUSER = process.env.SQL_USER || process.env.PGUSER || '';
  env.PGPASSWORD = process.env.SQL_PASSWORD || process.env.PGPASSWORD || '';
  env.PGDATABASE = process.env.SQL_DB_NAME || process.env.PGDATABASE || '';
  if (process.env.SQL_SSL === 'true') env.PGSSLMODE = 'require';
  return env;
}

export function isBackupConfigured(): boolean {
  return Boolean(process.env.SQL_HOST && process.env.SQL_USER && process.env.SQL_DB_NAME);
}

function run(cmd: string, args: string[], opts: { stdoutFile?: string } = {}): Promise<{ code: number; stderr: string }> {
  return new Promise((resolve) => {
    const out = opts.stdoutFile ? fs.createWriteStream(opts.stdoutFile) : null;
    const child = spawn(cmd, args, { env: pgEnv(), stdio: ['ignore', out ? 'pipe' : 'ignore', 'pipe'] });
    if (out && child.stdout) child.stdout.pipe(out);
    let stderr = '';
    child.stderr?.on('data', (d) => (stderr += d.toString()));
    child.on('error', (e) => resolve({ code: -1, stderr: e.message }));
    child.on('close', (code) => resolve({ code: code ?? -1, stderr }));
  });
}

function sha256File(file: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const h = crypto.createHash('sha256');
    fs.createReadStream(file).on('data', (d) => h.update(d)).on('end', () => resolve(h.digest('hex'))).on('error', reject);
  });
}

function manifestPath(id: string) {
  return path.join(BACKUP_DIR, `${id}.json`);
}

function writeManifest(m: BackupManifest) {
  fs.writeFileSync(manifestPath(m.id), JSON.stringify(m, null, 2));
}

export function listBackups(): BackupManifest[] {
  if (!fs.existsSync(BACKUP_DIR)) return [];
  return fs
    .readdirSync(BACKUP_DIR)
    .filter((f) => f.endsWith('.json'))
    .map((f) => JSON.parse(fs.readFileSync(path.join(BACKUP_DIR, f), 'utf8')) as BackupManifest)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

function pruneOldBackups() {
  const keep = Math.max(3, Number(process.env.BACKUP_RETENTION_COUNT || 14));
  for (const old of listBackups().slice(keep)) {
    try {
      fs.rmSync(path.join(BACKUP_DIR, old.fileName), { force: true });
      fs.rmSync(manifestPath(old.id), { force: true });
    } catch {
      /* best effort */
    }
  }
}

export async function createBackup(trigger: 'MANUAL' | 'SCHEDULED', actor?: string): Promise<BackupManifest> {
  if (!isBackupConfigured()) throw new Error('Database backups need SQL_HOST, SQL_USER and SQL_DB_NAME to be configured.');
  if (running) throw new Error('A backup is already in progress.');
  running = true;
  fs.mkdirSync(BACKUP_DIR, { recursive: true, mode: 0o700 });
  const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);
  const id = `BKP-${stamp}-${crypto.randomBytes(2).toString('hex')}`;
  const fileName = `${id}.dump`;
  const file = path.join(BACKUP_DIR, fileName);
  const manifest: BackupManifest = {
    id, fileName, sizeBytes: 0, sha256: '', status: 'FAILED', trigger, createdAt: new Date().toISOString(), actor,
  };
  try {
    const r = await run('pg_dump', ['--format=custom', '--no-owner', '--no-privileges'], { stdoutFile: file });
    if (r.code !== 0) throw new Error(`pg_dump failed: ${r.stderr.trim().slice(0, 300) || 'unknown error'}`);
    manifest.sizeBytes = fs.statSync(file).size;
    if (manifest.sizeBytes === 0) throw new Error('pg_dump produced an empty file.');
    manifest.sha256 = await sha256File(file);
    manifest.status = 'COMPLETED';
    fs.chmodSync(file, 0o600);
    writeManifest(manifest);
    // Verify immediately: the archive's table of contents must be readable.
    return await verifyBackup(id);
  } catch (e) {
    manifest.status = 'FAILED';
    manifest.error = e instanceof Error ? e.message : 'Backup failed.';
    fs.rmSync(file, { force: true });
    writeManifest(manifest);
    return manifest;
  } finally {
    running = false;
    pruneOldBackups();
  }
}

export async function verifyBackup(id: string): Promise<BackupManifest> {
  const mp = manifestPath(path.basename(id));
  if (!fs.existsSync(mp)) throw new Error('Backup not found.');
  const m = JSON.parse(fs.readFileSync(mp, 'utf8')) as BackupManifest;
  const file = path.join(BACKUP_DIR, m.fileName);
  if (!fs.existsSync(file)) {
    m.status = 'VERIFY_FAILED';
    m.error = 'Backup file is missing.';
  } else if ((await sha256File(file)) !== m.sha256) {
    m.status = 'VERIFY_FAILED';
    m.error = 'Checksum mismatch: the backup file was altered or corrupted.';
  } else {
    const r = await run('pg_restore', ['--list', file]);
    if (r.code !== 0) {
      m.status = 'VERIFY_FAILED';
      m.error = `pg_restore could not read the archive: ${r.stderr.trim().slice(0, 200)}`;
    } else {
      m.status = 'VERIFIED';
      m.verifiedAt = new Date().toISOString();
      delete m.error;
    }
  }
  writeManifest(m);
  return m;
}

/** Destructive. Only runs when BACKUP_ALLOW_RESTORE=true and the caller typed the confirmation phrase. */
export async function restoreBackup(id: string): Promise<{ ok: boolean; message: string }> {
  if (process.env.BACKUP_ALLOW_RESTORE !== 'true') {
    return { ok: false, message: 'Restore is disabled. Set BACKUP_ALLOW_RESTORE=true on the server to enable it.' };
  }
  const m = await verifyBackup(id);
  if (m.status !== 'VERIFIED') return { ok: false, message: m.error || 'Backup failed verification.' };
  const r = await run('pg_restore', ['--clean', '--if-exists', '--no-owner', '--dbname', pgEnv().PGDATABASE || '', path.join(BACKUP_DIR, m.fileName)]);
  return r.code === 0
    ? { ok: true, message: 'Database restored from backup.' }
    : { ok: false, message: `Restore finished with errors: ${r.stderr.trim().slice(0, 300)}` };
}

let timer: NodeJS.Timeout | null = null;
export function startBackupScheduler() {
  if (timer || process.env.BACKUP_SCHEDULER_ENABLED !== 'true' || !isBackupConfigured()) return;
  const every = Math.max(3_600_000, Number(process.env.BACKUP_INTERVAL_MS || 86_400_000));
  timer = setInterval(() => {
    createBackup('SCHEDULED', 'scheduler').catch((e) => console.error('[BACKUP]', e instanceof Error ? e.message : e));
  }, every);
  timer.unref();
}

export function backupStatus() {
  const all = listBackups();
  const last = all.find((b) => b.status === 'VERIFIED');
  return {
    configured: isBackupConfigured(),
    schedulerEnabled: process.env.BACKUP_SCHEDULER_ENABLED === 'true',
    restoreEnabled: process.env.BACKUP_ALLOW_RESTORE === 'true',
    inProgress: running,
    lastVerifiedBackup: last?.createdAt ?? null,
    status: !isBackupConfigured() ? 'NOT_CONFIGURED' : last ? 'HEALTHY' : 'NO_VERIFIED_BACKUP',
    totalBackups: all.length,
  };
}
