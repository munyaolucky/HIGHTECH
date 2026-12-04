# PostgreSQL operations

The application uses PostgreSQL, Drizzle ORM, and the existing portal-state
store. `src/db/schema.ts` is the authoritative relational schema; do not add a
second ORM or maintain parallel hand-written DDL.

## Connection setup

Copy `.env.example` to `.env` and set credentials outside version control.
Configure either:

- `SQL_HOST`, `SQL_PORT`, `SQL_USER`, `SQL_PASSWORD`, and `SQL_DB_NAME` for a
  directly reachable PostgreSQL server. Set `SQL_SSL=true` when the provider
  requires TLS; or
- `CLOUD_SQL_CONNECTION_NAME`, `SQL_USER`, `SQL_PASSWORD`, and `SQL_DB_NAME`
  for the application’s Google Cloud SQL Connector.

For Drizzle Kit commands and native backup/restore utilities, use a reachable
`SQL_HOST`. For Cloud SQL, run the Cloud SQL Auth Proxy and set `SQL_HOST` to
its local listener. The application’s Cloud SQL Connector does not configure
`pg_dump`, `pg_restore`, or Drizzle Kit. The backup scripts honor `SQL_SSL=true`
by requiring TLS; set `PGSSLMODE=verify-full` and provide the appropriate CA
configuration when the server certificate must also be verified. The shell
backup and restore scripts read environment variables from the calling process;
they do not source `.env` automatically.

The application accepts `CLOUD_SQL_CONNECTION_NAME` with the database user and
name even when `SQL_HOST` is unset. At startup, a configured PostgreSQL
connection is checked with a live query; production startup fails if that
check fails. Use `/api/health` as a liveness probe and `/api/ready` as a
readiness probe. The readiness endpoint returns `503` while PostgreSQL is
unavailable.

## Schema changes

```bash
npm run db:check
npm run db:generate
# Review generated SQL before applying it.
npm run db:migrate
```

Use `npm run db:push` only against disposable development databases. Never use
it to apply unreviewed schema changes to production. Keep generated migration
files under review and validate migrations against a non-production database
before deployment.

## Backups and restores

```bash
bash scripts/database/backup.sh
CONFIRM_RESTORE=YES bash scripts/database/restore.sh backups/your-backup.dump
```

Backups are written with owner-only permissions and excluded from Git. Store
them encrypted with access restricted to authorised operators. Restore replaces
database objects; in production it also requires
`CONFIRM_PRODUCTION_RESTORE=YES`. Test recovery on a non-production instance
before relying on a backup.

Database backups do not include files in the document store. Back up uploaded
documents using the institution’s approved storage procedure and verify both
sets during recovery.

Never commit `.env`, passwords, production dumps, or real student records.
