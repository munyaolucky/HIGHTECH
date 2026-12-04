#!/usr/bin/env bash
set -euo pipefail
umask 077

: "${SQL_HOST:?Set SQL_HOST (use the Cloud SQL Auth Proxy for Cloud SQL backups)}"
: "${SQL_DB_NAME:?Set SQL_DB_NAME}"
: "${SQL_USER:?Set SQL_USER}"
: "${SQL_PASSWORD:?Set SQL_PASSWORD}"

if [[ -z "${PGSSLMODE:-}" && "${SQL_SSL:-false}" == "true" ]]; then
  export PGSSLMODE=require
fi

STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
OUT="${1:-backups/hitech_${STAMP}.dump}"

if [[ -e "$OUT" ]]; then
  echo "Backup destination already exists: $OUT" >&2
  exit 1
fi

mkdir -p "$(dirname "$OUT")"
PGPASSWORD="$SQL_PASSWORD" pg_dump \
  --host "$SQL_HOST" \
  --port "${SQL_PORT:-5432}" \
  --username "$SQL_USER" \
  --dbname "$SQL_DB_NAME" \
  --format=custom \
  --no-owner \
  --no-acl \
  --file "$OUT"

echo "Backup created: $OUT"
