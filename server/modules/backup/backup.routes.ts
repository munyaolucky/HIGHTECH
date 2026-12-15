import { Router, type Request, type Response, type NextFunction } from 'express';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { getDb, saveDb, type BackupRunRecord, type PortalDatabase } from '../../data/store.ts';
import { requirePortalAuth } from '../../middleware/auth.ts';
import { resolveActorIdentity } from '../../lib/accessScope.ts';
import { isCloudSqlConfigured, isPostgresConfigured } from '../../../src/db/index.ts';

const execFileAsync = promisify(execFile);

const DATA_DIR = path.resolve(process.cwd(), '.data');
const DB_FILE = path.join(DATA_DIR, 'hitech-portal-db.json');

function backupDir(): string {
  const configured = process.env.HI_TECH_BACKUP_DIR?.trim();
  return configured ? path.resolve(process.cwd(), configured) : path.join(DATA_DIR, 'backups');
}

function runs(): BackupRunRecord[] {
  const db = getDb();
  db.backupRuns ??= [];
  return db.backupRuns;
}

function persistRuns(): void {
  saveDb(getDb());
}

function sha256File(filePath: string): string {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

function retentionDays(): number {
  const parsed = Number(process.env.BACKUP_RETENTION_DAYS || 30);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 30;
}

function actorOf(req: Request): { id: string; name: string; role: string } {
  const identity = resolveActorIdentity(req);
  return {
    id: identity?.id ?? req.staffUser?.id ?? req.portalUser?.uid ?? 'unknown',
    name: identity?.name ?? req.staffUser?.fullName ?? req.portalUser?.fullName ?? 'Unknown',
    role: (identity?.role ?? req.staffUser?.role ?? req.portalUser?.primaryRole ?? '').toUpperCase(),
  };
}

function requireBackupAdmin(req: Request, res: Response): boolean {
  const actor = actorOf(req);
  if (actor.role === 'ADMIN' || actor.role === 'SUPER_ADMIN') return true;
  res.status(403).json({ success: false, error: 'Database backup operations require an Administrator account.' });
  return false;
}

async function createBackup(actor: { id: string; name: string }): Promise<BackupRunRecord> {
  const dir = backupDir();
  fs.mkdirSync(dir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const record: BackupRunRecord = {
    id: `BKP-${Date.now()}`,
    kind: 'JSON_STORE',
    fileName: '',
    filePath: '',
    sizeBytes: 0,
    checksumSha256: '',
    status: 'FAILED',
    verificationStatus: 'UNVERIFIED',
    triggeredBy: actor.id,
    triggeredAt: new Date().toISOString(),
  };

  try {
    if (isPostgresConfigured() && !isCloudSqlConfigured()) {
      record.kind = 'POSTGRES';
      record.fileName = `hitech-${stamp}.dump`;
      record.filePath = path.join(dir, record.fileName);
      await execFileAsync('pg_dump', [
        '--host', process.env.SQL_HOST!,
        '--port', String(process.env.SQL_PORT || 5432),
        '--username', process.env.SQL_USER!,
        '--dbname', process.env.SQL_DB_NAME!,
        '--format=custom',
        '--no-owner',
        '--no-acl',
        '--file', record.filePath,
      ], {
        timeout: 10 * 60 * 1000,
        env: { ...process.env, PGPASSWORD: process.env.SQL_PASSWORD || '' },
      });
    } else if (isCloudSqlConfigured()) {
      record.kind = 'POSTGRES';
      record.fileName = `hitech-${stamp}.dump`;
      record.filePath = path.join(dir, record.fileName);
      record.notes = 'Cloud SQL backup must be produced through the Cloud SQL Auth Proxy using scripts/database/backup.sh.';
      runs().unshift(record);
      persistRuns();
      return record;
    } else {
      record.kind = 'JSON_STORE';
      record.fileName = `hitech-store-${stamp}.json`;
      record.filePath = path.join(dir, record.fileName);
      saveDb(getDb());
      fs.copyFileSync(DB_FILE, record.filePath);
    }
    record.sizeBytes = fs.statSync(record.filePath).size;
    record.checksumSha256 = sha256File(record.filePath);
    record.status = 'COMPLETED';
    record.verificationStatus = 'VERIFIED';
  } catch (err) {
    record.notes = err instanceof Error ? err.message.slice(0, 500) : 'Backup failed.';
  }
  runs().unshift(record);
  persistRuns();
  return record;
}

function verifyRun(record: BackupRunRecord): BackupRunRecord {
  if (record.status !== 'COMPLETED') return record;
  try {
    if (!fs.existsSync(record.filePath)) {
      record.verificationStatus = 'FAILED';
      record.notes = 'Backup artifact is missing from disk.';
      return record;
    }
    const digest = sha256File(record.filePath);
    record.verificationStatus = digest === record.checksumSha256 ? 'VERIFIED' : 'FAILED';
    if (record.verificationStatus === 'FAILED') record.notes = 'Checksum mismatch — backup artifact may be corrupted.';
    record.sizeBytes = fs.statSync(record.filePath).size;
  } catch (err) {
    record.verificationStatus = 'FAILED';
    record.notes = err instanceof Error ? err.message.slice(0, 500) : 'Verification failed.';
  }
  return record;
}

type Handler = (req: Request, res: Response) => Promise<unknown>;
function wrap(fn: Handler) {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res)).catch(next);
  };
}

const router = Router();
router.use(requirePortalAuth);

router.get('/status', wrap(async (req, res) => {
  if (!requireBackupAdmin(req, res)) return;
  const all = runs();
  let diskBytes = 0;
  for (const run of all) {
    try {
      if (run.filePath && fs.existsSync(run.filePath)) diskBytes += fs.statSync(run.filePath).size;
    } catch { /* ignore */ }
  }
  const last = all[0] ? verifyRun(all[0]) : null;
  return res.json({
    success: true,
    data: {
      status: last?.verificationStatus === 'FAILED' ? 'ATTENTION_REQUIRED' : 'HEALTHY',
      mode: isCloudSqlConfigured() ? 'CLOUDSQL' : isPostgresConfigured() ? 'POSTGRES' : 'JSON_STORE',
      postgresConfigured: isPostgresConfigured(),
      backupDir: backupDir(),
      retentionDays: retentionDays(),
      totalBackups: all.length,
      diskUsageBytes: diskBytes,
      lastBackup: last,
      nextScheduled: null,
    },
  });
}));

router.post('/trigger', wrap(async (req, res) => {
  if (!requireBackupAdmin(req, res)) return;
  const record = await createBackup(actorOf(req));
  return res.status(record.status === 'COMPLETED' ? 201 : 500).json({
    success: record.status === 'COMPLETED',
    data: record,
    ...(record.status !== 'COMPLETED' ? { error: record.notes || 'Backup failed.' } : {}),
  });
}));

router.get('/history', wrap(async (req, res) => {
  if (!requireBackupAdmin(req, res)) return;
  const history = runs().map((run) => verifyRun(run));
  persistRuns();
  return res.json({ success: true, data: history });
}));

router.get('/verify/:backupId', wrap(async (req, res) => {
  if (!requireBackupAdmin(req, res)) return;
  const record = runs().find((r) => r.id === req.params.backupId);
  if (!record) return res.status(404).json({ success: false, error: 'Backup not found.' });
  verifyRun(record);
  persistRuns();
  return res.json({ success: true, data: record });
}));

router.post('/restore', wrap(async (req, res) => {
  if (!requireBackupAdmin(req, res)) return;
  const backupId = String(req.body?.backupId ?? '');
  if (String(req.body?.confirm ?? '') !== 'RESTORE') {
    return res.status(400).json({ success: false, error: 'Restore requires { confirm: "RESTORE" }.' });
  }
  const record = runs().find((r) => r.id === backupId);
  if (!record) return res.status(404).json({ success: false, error: 'Backup not found.' });
  verifyRun(record);
  if (record.verificationStatus !== 'VERIFIED') {
    return res.status(409).json({ success: false, error: 'Backup artifact failed verification and cannot be restored.' });
  }
  if (record.kind === 'POSTGRES') {
    return res.status(409).json({
      success: false,
      error: 'PostgreSQL restores must be performed with scripts/database/restore.sh against the target database to avoid corrupting live connections.',
      data: { backupId: record.id, fileName: record.fileName },
    });
  }
  // JSON-store restore: snapshot the current DB first, then swap contents.
  fs.mkdirSync(backupDir(), { recursive: true });
  const safetyPath = path.join(backupDir(), `pre-restore-${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
  if (fs.existsSync(DB_FILE)) fs.copyFileSync(DB_FILE, safetyPath);
  const restored = JSON.parse(fs.readFileSync(record.filePath, 'utf8')) as PortalDatabase;
  saveDb(restored);
  return res.json({
    success: true,
    data: {
      restoredFrom: record.id,
      safetySnapshot: path.basename(safetyPath),
      note: 'Local JSON store restored. Restart the server to clear any in-memory caches tied to the previous state.',
    },
  });
}));

router.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
  const message = error instanceof Error ? error.message : 'Backup request failed.';
  return res.status(500).json({ success: false, error: message });
});

export default router;
export { router as backupRouter };
