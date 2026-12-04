#!/usr/bin/env bash
set -euo pipefail

DUMP_FILE="${1:?Usage: scripts/database/restore.sh <backup.dump>}"
: "${SQL_HOST:?Set SQL_HOST (use the Cloud SQL Auth Proxy for Cloud SQL restores)}"
: "${SQL_DB_NAME:?Set SQL_DB_NAME}"
: "${SQL_USER:?Set SQL_USER}"
: "${SQL_PASSWORD:?Set SQL_PASSWORD}"

if [[ -z "${PGSSLMODE:-}" && "${SQL_SSL:-false}" == "true" ]]; then
  export PGSSLMODE=require
fi

if [[ ! -f "$DUMP_FILE" ]]; then
  echo "Backup file not found: $DUMP_FILE" >&2
  exit 1
fi

if [[ "${CONFIRM_RESTORE:-}" != "YES" ]]; then
  echo "Restore replaces database objects in ${SQL_DB_NAME}. Set CONFIRM_RESTORE=YES to proceed." >&2
  exit 2
fi

if [[ "${NODE_ENV:-}" == "production" && "${CONFIRM_PRODUCTION_RESTORE:-}" != "YES" ]]; then
  echo "Production restore also requires CONFIRM_PRODUCTION_RESTORE=YES." >&2
  exit 2
fi

PGPASSWORD="$SQL_PASSWORD" pg_restore \
  --host "$SQL_HOST" \
  --port "${SQL_PORT:-5432}" \
  --username "$SQL_USER" \
  --dbname "$SQL_DB_NAME" \
  --clean \
  --if-exists \
  --no-owner \
  --no-acl \
  "$DUMP_FILE"

echo "Restore completed from: $DUMP_FILE"
