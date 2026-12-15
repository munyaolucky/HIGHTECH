# Disaster Recovery Runbook

## Backup triggers
- Manual: `POST /api/backup/trigger` (ADMIN/SUPER_ADMIN session).
- What is captured: PostgreSQL via `pg_dump --format=custom` when `DATABASE_URL`/PG vars are configured, otherwise a JSON snapshot of the portal store (`.data/hitech-portal-db.json` + module state collections). Every run records file name, size, sha256 (`checksumSha256`), status and triggerer in `backupRuns`.
- Location: `$HI_TECH_BACKUP_DIR` or `.data/backups/` (gitignored). Copy off-host regularly; this runbook assumes at least one off-host copy.

## Verification
- `GET /api/backup/status` — last run + capability flags.
- `GET /api/backup/history` — runs with checksum/size.
- `GET /api/backup/verify/:backupId` — recomputes sha256 and compares; `verificationStatus` becomes `VERIFIED`/`FAILED`.

## Restore (destructive — requires confirm token)
1. Announce maintenance window; stop writers if possible.
2. Verify the target backup: `GET /api/backup/verify/:backupId` must be `VERIFIED`.
3. `POST /api/backup/restore` with `{ "confirm": "RESTORE", "backupId": "<id>" }` (ADMIN/SUPER_ADMIN only; missing/wrong confirm → 400).
4. For PostgreSQL backups, restore with `pg_restore --clean --if-exists` against the target DB, then restart the portal and run `npm run db:check`.
5. For JSON-store backups, replace `.data/hitech-portal-db.json` with the snapshot, restart, and confirm `/api/health` (if mounted) plus login works.

## Post-restore checks
- Staff + student login smoke, finance ledger spot-check, document storage path resolution (`.data/private-dms-storage/` is NOT part of the DB backup — back it up separately).
- Re-run `npm test` (Postgres-gated tests skip when PG is unavailable).

## Notes
- `.data/hitech-portal-db.json` is the dev/singleton store and is gitignored; never commit it.
- Keep `SESSION_SECRET` stable across restores or sessions/QR tokens invalidate.
