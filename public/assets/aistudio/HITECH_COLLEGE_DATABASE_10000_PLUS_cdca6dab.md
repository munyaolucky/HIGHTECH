# HI-TECH College — Database and PostgreSQL Source Code Export

**Database-focused source files:** 48  
**Included code lines:** 23,809  
**ORM:** Drizzle  
**Database:** PostgreSQL

> This export is based on the uploaded project source. It preserves the existing Drizzle schema and database-connected backend modules. The line count is source code included, not a claim that every planned database feature has been implemented.

---

## `.env.example`

```text
# GEMINI_API_KEY: Required for Gemini AI API calls.
# AI Studio automatically injects this at runtime from user secrets.
# Users configure this via the Secrets panel in the AI Studio UI.
GEMINI_API_KEY="MY_GEMINI_API_KEY"

# APP_URL: The URL where this applet is hosted.
# AI Studio automatically injects this at runtime with the Cloud Run service URL.
# Used for self-referential links, OAuth callbacks, and API endpoints.
APP_URL="MY_APP_URL"

# M-PESA DARAJA API CONFIGURATION (Server-side only — never expose secrets to Vite)
MPESA_ENVIRONMENT="sandbox"
MPESA_CONSUMER_KEY=""
MPESA_CONSUMER_SECRET=""
MPESA_SHORTCODE=""
MPESA_PASSKEY=""
MPESA_TRANSACTION_TYPE="CustomerPayBillOnline"
MPESA_CALLBACK_URL=""
MPESA_ACCOUNT_REFERENCE="HITECH-FEES"
MPESA_TRANSACTION_DESCRIPTION="College Fee Payment"


# PostgreSQL / Drizzle database (server-side only)
SQL_HOST="127.0.0.1"
SQL_PORT="5432"
SQL_DB_NAME="hitech_college"
# Runtime account; grant only the permissions required by the application.
SQL_USER="hitech_app"
SQL_PASSWORD="CHANGE_ME_USE_A_SECRET_MANAGER"
# Optional migration account. If omitted, Drizzle uses SQL_USER / SQL_PASSWORD.
SQL_ADMIN_USER="hitech_migrator"
SQL_ADMIN_PASSWORD="CHANGE_ME_USE_A_SECRET_MANAGER"
SQL_SSL="false"
SQL_SSL_REJECT_UNAUTHORIZED="true"
SQL_POOL_MAX="10"
SQL_POOL_MIN="0"
SQL_CONNECTION_TIMEOUT_MS="15000"
SQL_IDLE_TIMEOUT_MS="30000"
```

---

## `database/README.md`

```markdown
# HI-TECH College PostgreSQL database package

## Existing database baseline

This project already uses PostgreSQL with Drizzle ORM. The authoritative schema is `src/db/schema.ts` (136 `pgTable` declarations in the supplied source snapshot). The application database access layer is `src/db/index.ts`; `server/lib/pg-sync.ts` synchronises/hydrates the application store; `server/data/store.ts` currently also maintains a JSON-backed local/demo store at `.data/hitech-portal-db.json`.

This package preserves those existing modules. It does not introduce Prisma, SQLite, a second ORM, or a parallel schema. The database-connected backend modules are included in the accompanying source export.

## Environment

Copy `.env.example` to `.env` and configure the PostgreSQL variables. Never commit `.env`, passwords, production dumps, or real student records. Use separate credentials:

- `SQL_USER` / `SQL_PASSWORD`: runtime application account.
- `SQL_ADMIN_USER` / `SQL_ADMIN_PASSWORD`: optional migration account; if absent, Drizzle falls back to runtime credentials.
- `SQL_SSL=true` for TLS-enabled PostgreSQL providers.

The runtime and Drizzle configuration now accept the same credential names. Do not use the sample placeholder passwords.

## Generate and apply migrations

Run from the repository root after PostgreSQL credentials are configured:

```bash
npm install
npm run db:generate
# Review every generated SQL migration before applying it.
npm run db:migrate
npm run db:check
```

`db:generate` compares the Drizzle schema with the checked-in migration history and writes SQL to `drizzle/`. Commit the generated migration files. `db:migrate` applies committed migrations. Do not use `drizzle-kit push` against production and do not run an unreviewed destructive migration.

The supplied archive does not contain a generated Drizzle migration history. Generate the initial migration against a disposable development database, review the output, and validate it against a copy of the production schema before rollout. No migration is claimed to have been applied to a live database.

## Backup and restore

```bash
scripts/database/backup.sh
CONFIRM_RESTORE=YES scripts/database/restore.sh backups/your-backup.dump
```

Restore only into an explicitly selected non-production environment unless a production recovery has been approved. Test restores regularly. Store backups encrypted and restrict access.

## Data protection and operational rules

- Keep student, guardian, finance, HR, welfare, counselling, and identity data access scoped by server-side permissions.
- Super Admin platform configuration must not imply unrestricted access to confidential student, HR, finance, medical, or counselling records.
- Parent access must require recorded consent and an active student relationship.
- Store national identity values and other sensitive identifiers as hashes or encrypted values where the feature requires them; do not log secrets or raw credentials.
- Use transactions for payment allocation, registration approvals, exam submission, certificate issuance, and other multi-record state changes.
- Use unique constraints and idempotency keys for M-Pesa callbacks, receipts, registration numbers, and certificate identifiers.
- Apply retention and deletion rules only after legal, finance, and academic-record requirements are reviewed.
- Back up the database and uploaded documents together; a database-only restore may leave document references unresolved.

## Package contents

- `src/db/`: Drizzle schema, connection, configuration, user persistence helpers.
- `server/lib/pg-sync.ts`: PostgreSQL seeding and store synchronisation.
- `server/data/store.ts`: existing application store and persistence fallback.
- DB-connected routes/services and middleware from the supplied backend.
- `scripts/database/`: connection check, backup and guarded restore scripts.
- `drizzle/`: generated migration output directory created by `npm run db:generate`.

## Verification

The source bundle was assembled from the uploaded `HIGHTECH-main (1).zip`. PostgreSQL credentials and a running PostgreSQL service were not available in this environment, so no live connection, migration, backup, or restore was executed. Run `npm run lint`, `npm test`, `npm run build`, and the database commands in a configured development environment before merging.
```

---

## `database/sql/README.md`

```markdown
# SQL operations

Use a DBA-managed role and database. Create the database and application roles through your managed PostgreSQL provider or an approved DBA session. Grant the runtime role only the minimum privileges required by the migrations and application. Use the migration account for schema changes. Never place a real password in checked-in SQL.

The application schema is maintained in `src/db/schema.ts`; use Drizzle-generated migrations as the source of truth rather than hand-maintaining a second DDL schema.
```

---

## `package.json`

```json
{
  "name": "react-example",
  "private": true,
  "version": "0.0.0",
  "type": "module",
  "scripts": {
    "dev": "tsx server.ts",
    "start": "tsx server.ts",
    "build": "vite build",
    "preview": "vite preview",
    "clean": "rm -rf dist server.js",
    "lint": "tsc --noEmit",
    "test": "tsx --test tests/*.test.ts",
    "db:generate": "drizzle-kit generate --config=src/db/drizzle.config.ts",
    "db:migrate": "drizzle-kit migrate --config=src/db/drizzle.config.ts",
    "db:studio": "drizzle-kit studio --config=src/db/drizzle.config.ts",
    "db:check": "tsx scripts/database/check.ts"
  },
  "dependencies": {
    "@google/genai": "^2.4.0",
    "@tailwindcss/vite": "^4.3.3",
    "@types/pg": "^8.23.1",
    "@types/qrcode": "^1.5.6",
    "@types/ws": "^8.18.2",
    "@vitejs/plugin-react": "^6.1.1",
    "canvas-confetti": "^1.9.4",
    "dotenv": "^17.2.3",
    "drizzle-kit": "^0.31.11",
    "drizzle-orm": "^0.45.4",
    "express": "^4.21.2",
    "firebase": "^13.3.0",
    "firebase-admin": "^14.5.1",
    "jspdf": "^4.2.1",
    "lucide-react": "^0.546.0",
    "motion": "^12.23.24",
    "pg": "^8.23.1",
    "qrcode": "^1.5.4",
    "react": "^19.0.1",
    "react-dom": "^19.0.1",
    "vite": "^8.3.0",
    "ws": "^8.23.0"
  },
  "devDependencies": {
    "@types/canvas-confetti": "^1.9.0",
    "@types/express": "^4.17.21",
    "@types/node": "^22.14.0",
    "@types/react": "^19.3.0",
    "@types/react-dom": "^19.3.0",
    "autoprefixer": "^10.4.21",
    "esbuild": "^0.25.0",
    "tailwindcss": "^4.3.3",
    "tsx": "^4.21.0",
    "typescript": "^7.0.2"
  }
}
```

---

## `scripts/database/backup.sh`

```bash
#!/usr/bin/env bash
set -euo pipefail
: "${SQL_HOST:?Set SQL_HOST}"
: "${SQL_DB_NAME:?Set SQL_DB_NAME}"
: "${SQL_USER:?Set SQL_USER}"
: "${SQL_PASSWORD:?Set SQL_PASSWORD}"
export PGPASSWORD="$SQL_PASSWORD"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
OUT="${1:-backups/hitech_${STAMP}.dump}"
mkdir -p "$(dirname "$OUT")"
pg_dump --host "$SQL_HOST" --port "${SQL_PORT:-5432}" --username "$SQL_USER" \
  --dbname "$SQL_DB_NAME" --format=custom --no-owner --no-acl --file "$OUT"
unset PGPASSWORD
echo "Backup created: $OUT"
```

---

## `scripts/database/check.ts`

```typescript
import 'dotenv/config';
import { Pool } from 'pg';

const required = ['SQL_HOST', 'SQL_DB_NAME', 'SQL_USER', 'SQL_PASSWORD'] as const;
const missing = required.filter((key) => !process.env[key]);
if (missing.length) {
  console.error(`Missing database variables: ${missing.join(', ')}`);
  process.exitCode = 1;
} else {
  const pool = new Pool({
    host: process.env.SQL_HOST,
    port: Number(process.env.SQL_PORT || 5432),
    database: process.env.SQL_DB_NAME,
    user: process.env.SQL_USER,
    password: process.env.SQL_PASSWORD,
    max: 1,
    connectionTimeoutMillis: 10000,
    ssl: process.env.SQL_SSL === 'true' ? { rejectUnauthorized: process.env.SQL_SSL_REJECT_UNAUTHORIZED !== 'false' } : undefined,
  });
  try {
    const result = await pool.query(`
      select current_database() as database,
             current_user as database_user,
             current_schema() as schema,
             version() as server_version,
             (select count(*)::int from information_schema.tables
               where table_schema = 'public' and table_type = 'BASE TABLE') as table_count
    `);
    const row = result.rows[0];
    console.log(JSON.stringify({ ok: true, ...row }, null, 2));
  } catch (error) {
    console.error('PostgreSQL connection check failed:', error instanceof Error ? error.message : error);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}
```

---

## `scripts/database/restore.sh`

```bash
#!/usr/bin/env bash
set -euo pipefail
DUMP_FILE="${1:?Usage: scripts/database/restore.sh <backup.dump>}"
: "${SQL_HOST:?Set SQL_HOST}"
: "${SQL_DB_NAME:?Set SQL_DB_NAME}"
: "${SQL_USER:?Set SQL_USER}"
: "${SQL_PASSWORD:?Set SQL_PASSWORD}"
if [[ ! -f "$DUMP_FILE" ]]; then echo "Backup file not found: $DUMP_FILE" >&2; exit 1; fi
if [[ "${CONFIRM_RESTORE:-}" != "YES" ]]; then
  echo "Restore replaces objects in ${SQL_DB_NAME}. Set CONFIRM_RESTORE=YES to proceed." >&2
  exit 2
fi
export PGPASSWORD="$SQL_PASSWORD"
pg_restore --host "$SQL_HOST" --port "${SQL_PORT:-5432}" --username "$SQL_USER" \
  --dbname "$SQL_DB_NAME" --clean --if-exists --no-owner --no-acl "$DUMP_FILE"
unset PGPASSWORD
echo "Restore completed from: $DUMP_FILE"
```

---

## `server.ts`

```typescript
import http from 'node:http';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';
import staffRoutes from './server/modules/staff/staff.routes.ts';
import usersRoutes from './server/modules/users/users.routes.ts';
import documentsRoutes from './server/modules/documents/documents.routes.ts';
import registrationRoutes from './server/modules/registration/registration.routes.ts';
import authRoutes from './server/modules/auth/auth.routes.ts';
import mfaRoutes from './server/modules/mfa/mfa.routes.ts';
import accountRoutes from './server/modules/account/account.routes.ts';
import notificationsRoutes from './server/modules/notifications/notifications.routes.ts';
import signaturesRoutes from './server/modules/signatures/signatures.routes.ts';
import sisRoutes from './server/modules/sis/sis.routes.ts';
import platformRoutes, {
  studentAcademicRoutes as platformStudentAcademicRoutes,
} from './server/modules/platform/platform.routes.ts';
import publicWebsiteRoutes from './server/modules/website/public.routes.ts';
import websiteCmsRoutes from './server/modules/website/website.routes.ts';
import admissionsRoutes from './server/modules/admissions/admissions.routes.ts';
import {
  publicEventsRoutes,
  staffEventsRoutes,
} from './server/modules/events/events.routes.ts';
import {
  absenceRoutes,
  managementRoutes,
  teachingRoutes,
  studentAcademicRoutes as teachingStudentAcademicRoutes,
} from './server/modules/teaching/teaching.routes.ts';
import {
  studentSecureExamRoutes,
  supervisorSecureExamRoutes,
} from './server/modules/exams/secure/secureExam.routes.ts';
import { secureExamService } from './server/modules/exams/secure/secureExam.service.ts';
import { attachExamMessagingWebSocket } from './server/modules/exams/secure/examMessagingWs.ts';
import {
  mpesaWebhookRoutes,
  staffFinanceRoutes,
  studentFeesRoutes,
} from './server/modules/finance/finance.routes.ts';
import { studentAcademicRoutes } from './server/modules/student/studentAcademic.routes.ts';
import portalCapabilitiesRoutes from './server/modules/portal/capabilities.routes.ts';
import {
  academicCertificationRoutes,
  adminCertificationRoutes,
  candidateCertificationRoutes,
  examAdminRoutes,
  examCreditRoutes,
  invigilatorRoutes,
  publicCertVerifyRoutes,
} from './server/modules/certification/certification.routes.ts';
import { isPostgresConfigured } from './src/db/index.ts';
import { ensurePostgresSeeded } from './server/lib/pg-sync.ts';
import { enforceAccountSecurityGate } from './server/middleware/auth.ts';
import qrCodesRouter from './server/modules/qr/qr.routes.ts';
import {
  awardingBodiesRoutes,
  certificationFrameworkRoutes,
  learningRoutes,
  qualificationsRoutes,
  studentQualificationsRoutes,
} from './server/modules/certification/multiBodyCertification.routes.ts';
import { skillsRoutes } from './server/modules/certification/skillsMastery.routes.ts';
import { examEngineExtensionsRoutes } from './server/modules/certification/examEngineExtensions.routes.ts';
import { aiAssessmentRoutes } from './server/modules/certification/aiAssessment.routes.ts';
import { analyticsRoutes } from './server/modules/analytics/academicAnalytics.routes.ts';
import { interventionsRoutes } from './server/modules/interventions/academicInterventions.routes.ts';

async function startServer() {
  const app = express();
  const server = http.createServer(app);
  const PORT = Number(process.env.PORT ?? 3000);
  const isProd = process.env.NODE_ENV === 'production';

  app.use(express.json({ limit: '35mb' }));

  // Healthcheck
  app.get('/api/health', (_req, res) => {
    res.json({ success: true, status: 'ok', service: 'hi-tech-college-portal' });
  });

  // Lazy Cloud SQL initialization & store hydration on first incoming API request
  app.use('/api', async (req, _res, next) => {
    if (req.path !== '/health' && isPostgresConfigured()) {
      try {
        await ensurePostgresSeeded();
      } catch (err) {
        console.error('Lazy Cloud SQL seed/hydration warning:', err);
      }
    }
    next();
  });

  // Enforce mandatory first-login password change & email verification on all protected APIs
  app.use('/api', enforceAccountSecurityGate);

  // Backend API Modules
  app.use('/api/public/events', publicEventsRoutes);
  app.use('/api/public', publicWebsiteRoutes);
  app.use('/api/website', websiteCmsRoutes);
  app.use('/api/events', staffEventsRoutes);
  app.use('/api/admissions', admissionsRoutes);
  app.use('/api/auth', authRoutes);
  app.use('/api/mfa', mfaRoutes);
  app.use('/api/account', accountRoutes);
  app.use('/api/notifications', notificationsRoutes);
  app.use('/api/staff', staffRoutes);
  app.use('/api/users', usersRoutes);
  app.use('/api/portal', portalCapabilitiesRoutes);
  app.use('/api/documents', documentsRoutes);
  app.use('/api/signatures', signaturesRoutes);
  app.use('/api/registrations', registrationRoutes);
  app.use('/api/sis', sisRoutes);
  app.use('/api/platform', platformRoutes);
  app.use('/api/teaching', teachingRoutes);
  app.use('/api/absence', absenceRoutes);
  app.use('/api/student/academic', teachingStudentAcademicRoutes);
  app.use('/api/student/academic', platformStudentAcademicRoutes);
  app.use('/api/management', managementRoutes);
  app.use('/api/student/exam-sessions', studentSecureExamRoutes);
  app.use('/api/exams/supervisor', supervisorSecureExamRoutes);
  app.use('/api/exam-supervisor', supervisorSecureExamRoutes);
  app.use('/api/public/verify-certificate', publicCertVerifyRoutes);
  app.use('/api/admin', adminCertificationRoutes);
  app.use('/api/academic', academicCertificationRoutes);
  app.use('/api/exam-credits', examCreditRoutes);
  app.use('/api/exam-admin', examAdminRoutes);
  app.use('/api/invigilator', invigilatorRoutes);
  app.use('/api/candidate', candidateCertificationRoutes);
  app.use('/api/student/fees', studentFeesRoutes);
  app.use('/api/student/academic', studentAcademicRoutes);
  app.use('/api/payments', mpesaWebhookRoutes);
  app.use('/api/finance', staffFinanceRoutes);
  app.use('/api/qr-codes', qrCodesRouter);
  app.use('/api/awarding-bodies', awardingBodiesRoutes);
  app.use('/api/qualifications', qualificationsRoutes);
  app.use('/api/student-qualifications', studentQualificationsRoutes);
  app.use('/api/learning', learningRoutes);
  app.use('/api/certification', certificationFrameworkRoutes);
  app.use('/api/skills', skillsRoutes);
  app.use('/api/exam-engine', examEngineExtensionsRoutes);
  app.use('/api/ai-assessment', aiAssessmentRoutes);
  app.use('/api/analytics', analyticsRoutes);
  app.use('/api/interventions', interventionsRoutes);

  // Explicit 404 for unknown API paths so HTML fallback never masks missing routes
  app.use('/api', (_req, res) => {
    res.status(404).json({ success: false, error: 'API endpoint not found.' });
  });

  // Structured API error handler
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const message = err instanceof Error ? err.message : 'Internal server error.';
    res.status(500).json({ success: false, error: message });
  });

  if (!isProd) {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  // Server-authoritative expiry sweep for active exam sessions (single coordinated interval)
  setInterval(() => {
    try {
      secureExamService.expireActiveSessions();
    } catch {
      // Ignore transient sweep errors
    }
  }, 60_000).unref();

  attachExamMessagingWebSocket(server);

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`HI-TECH College full-stack portal listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start HI-TECH College server:', err);
  process.exit(1);
});
```

---

## `server/data/store.ts`

```typescript
import fs from 'node:fs';
import path from 'node:path';
import type { QrCodeRecord, QrScanLogRecord } from '../modules/qr/qr.types.ts';
import { createQrModuleSeed } from '../modules/qr/qr.seed.ts';
import {
  ROLE_TO_STAFF_PERMISSIONS,
  type StaffPermission,
  type StaffRoleCode,
} from '../modules/staff/staff.permissions.ts';
import {
  ROLE_DOCUMENT_PERMISSIONS,
  type DocumentPermission,
} from '../modules/documents/documents.permissions.ts';
import {
  INITIAL_DOCUMENT_CATEGORIES,
  type DmsModuleKey,
  type DocumentCategoryConfig,
} from '../modules/documents/documents.catalog.ts';
import {
  REGISTRATION_NUMBER_PREFIX,
  type RegistrationCategory,
  type RegistrationStatus,
} from '../modules/registration/registration.permissions.ts';
import type {
  AdmissionApplicationRecord,
  DepartmentStaffAssignmentRecord,
  WebsiteAuditLogRecord,
  WebsiteDepartmentRecord,
  WebsiteStaffProfileRecord,
} from '../modules/website/website.types.ts';
import {
  SEED_ADMISSION_APPLICATIONS,
  SEED_DEPARTMENT_ASSIGNMENTS,
  SEED_WEBSITE_AUDIT_LOGS,
  SEED_WEBSITE_DEPARTMENTS,
  SEED_WEBSITE_STAFF,
} from '../modules/website/website.seed.ts';
import type {
  AbsenceEvidenceRecord,
  AbsenceExplanationRecord,
  AbsenceEscalationRecord,
  AbsenceReviewRecord,
  AcademicInterventionRecord,
  AttendanceAlertRecord,
  AttendanceCorrectionRequest,
  AttendancePolicyConfig,
  AttendanceSessionRecord,
  CatchUpLessonRecord,
  LessonDeliveryRecordItem,
  LessonObservationRecord,
  SchemeOfWorkRecord,
  StudentAbsenceCaseRecord,
  TeachingAuditLogRecord,
  TeachingDocumentApproval,
  TeachingDocumentItem,
  TeachingDocumentVersion,
  TimetableSessionSlot,
} from '../modules/teaching/teaching.types.ts';
import { createTeachingModuleSeed } from '../modules/teaching/teaching.seed.ts';
import type {
  CollegeEventRecord,
  EventAuditLogRecord,
  EventCertificateRecord,
  EventFeedbackRecord,
  EventInvitationRecord,
  EventMediaRecord,
  EventNotificationRecord,
  EventPaymentRecord,
  EventRegistrationRecord,
  EventScheduleItemRecord,
  EventSettingsRecord,
  EventSpeakerRecord,
  EventVenueRecord,
} from '../modules/events/events.types.ts';
import { createEventsModuleSeed } from '../modules/events/events.seed.ts';
import type {
  SecureExamAuditLogRecord,
  SecureExamDefinitionRecord,
  SecureExamIncidentRecord,
  SecureExamMessageRecord,
  SecureExamSecurityEventRecord,
  SecureExamSessionRecord,
} from '../modules/exams/secure/secureExam.types.ts';
import { createSecureExamSeed } from '../modules/exams/secure/secureExam.seed.ts';
import type {
  FinanceAuditLogRecord,
  FinanceClearanceRecord,
  FinanceFeeStructureRecord,
  FinanceLedgerChargeRecord,
  FinancePaymentPlanRecord,
  FinancePaymentRecord,
  FinanceReceiptRecord,
  FinanceRefundRequestRecord,
  FinanceStudentAccountRecord,
  MpesaTransactionRecord,
} from '../modules/finance/finance.types.ts';
import { createFinanceModuleSeed } from '../modules/finance/finance.seed.ts';
import type { CertificationModuleState } from '../modules/certification/certification.types.ts';
import { createCertificationSeed } from '../modules/certification/certification.seed.ts';

export type StaffTaskStatus = 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'URGENT';

export interface StaffAccountRecord {
  id: string;
  employeeNumber: string;
  fullName: string;
  email: string;
  phone: string;
  officeLocation: string;
  bio: string;
  role: StaffRoleCode;
  roleTitle: string;
  departmentId: string;
  department: string;
  campusId: string;
  campus: string;
  allowedCampuses: string[];
  permissions: StaffPermission[];
  documentPermissions: DocumentPermission[];
  restrictedFrom: string[];
  assignedUnits?: string[];
  status: 'ACTIVE' | 'INVITED' | 'SUSPENDED';
  updatedAt: string;
}

export interface CampusRecord {
  id: string;
  code: string;
  name: string;
  address: string;
  phone: string;
  active: boolean;
  createdAt: string;
}

export interface DepartmentRecord {
  id: string;
  code: string;
  name: string;
  campusId: string;
  headStaffId?: string;
  active: boolean;
  createdAt: string;
}

export interface ProgrammeRecord {
  id: string;
  code: string;
  name: string;
  departmentId: string;
  level: string;
  active: boolean;
}

export interface IntakeRecord {
  id: string;
  code: string;
  name: string;
  startDate: string;
  active: boolean;
}

export interface StudentAccountRecord {
  id: string;
  admissionNumber: string;
  fullName: string;
  email: string;
  programme: string;
  campusId: string;
  campusName: string;
  status: 'ACTIVE' | 'PROVISIONAL' | 'SUSPENDED';
  createdAt: string;
  createdById: string;
}

export interface StaffInvitationRecord {
  id: string;
  email: string;
  fullName: string;
  role: StaffRoleCode;
  departmentId: string;
  departmentName: string;
  campusId: string;
  campusName: string;
  status: 'PENDING' | 'ACCEPTED' | 'REVOKED';
  invitedById: string;
  invitedByName: string;
  createdAt: string;
}

export interface ApprovalWorkflowRecord {
  id: string;
  reference: string;
  title: string;
  category: 'ACADEMIC_POLICY' | 'ROLE_CHANGE' | 'CAMPUS_CONFIG' | 'DOCUMENT_GOVERNANCE';
  requestedById: string;
  requestedByName: string;
  campusName: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  decisionComment?: string;
  decidedById?: string;
  decidedByName?: string;
  createdAt: string;
  decidedAt?: string;
}

export interface ServerStaffTask {
  id: string;
  staffId: string;
  role: StaffRoleCode;
  title: string;
  description: string;
  dueAt?: string;
  status: StaffTaskStatus;
  createdAt: string;
  updatedAt: string;
}

export interface StaffAuditLogRecord {
  id: string;
  actorId: string;
  actorName: string;
  actorRole: StaffRoleCode | 'UNCONFIGURED';
  action: string;
  description: string;
  departmentId?: string;
  campusId?: string;
  isConfidential: boolean;
  confidentialScope?: 'WELFARE_COUNSELLING' | 'HR_PRIVATE' | 'FINANCE_PRIVATE';
  createdAt: string;
}

export type DocumentCategory =
  | 'ADMISSION_LETTER'
  | 'TRANSCRIPT_CERTIFICATE'
  | 'FEE_STATEMENT'
  | 'EXAM_SCHEDULE'
  | 'EMPLOYMENT_CONTRACT'
  | 'INSTITUTIONAL_POLICY'
  | 'OFFICIAL_MEMO'
  | 'STUDENT_WELFARE_CONFIDENTIAL'
  | 'STUDENT_REGISTRATION_RECORD'
  | 'ABSENCE_EXPLANATION'
  | 'ASSIGNMENT_SUBMISSION'
  | 'PRACTICAL_PROJECT_FILE'
  | 'INDUSTRIAL_ATTACHMENT_DOC'
  | 'SCHOLARSHIP_BURSARY_DOC'
  | 'LESSON_PLAN'
  | 'SCHEME_OF_WORK'
  | 'RECORD_OF_WORK'
  | 'LEARNING_MATERIAL'
  | 'ATTENDANCE_REGISTER_DOC'
  | 'ACADEMIC_CLASS_RESOURCE'
  | 'DEPARTMENT_REPORT'
  | 'MEETING_MINUTES'
  | 'INSTITUTIONAL_REPORT'
  | 'LIBRARY_DIGITAL_RESOURCE'
  | 'EVENT_MEDIA_PROGRAMME'
  | 'WEBSITE_MEDIA_ASSET';

export type DocumentConfidentiality = 'PUBLIC' | 'INTERNAL' | 'CONFIDENTIAL' | 'RESTRICTED';

export type DocumentWorkflowStatus =
  | 'DRAFT'
  | 'UPLOADED'
  | 'SUBMITTED'
  | 'PENDING_REVIEW'
  | 'UNDER_REVIEW'
  | 'UNDER_VERIFICATION'
  | 'CHANGES_REQUESTED'
  | 'REQUIRES_CORRECTION'
  | 'APPROVED'
  | 'SIGNED'
  | 'ISSUED'
  | 'ARCHIVED'
  | 'EXPIRED'
  | 'REJECTED'
  | 'REVOKED';

export interface DocumentDesignConfig {
  fontFamily: 'serif' | 'sans' | 'mono';
  fontSizePt: number;
  accentColor: 'navy' | 'academic-blue' | 'gold' | 'crimson';
  alignment: 'left' | 'justify';
  showWatermark: boolean;
  watermarkText: string;
  showHeader: boolean;
  showFooter: boolean;
  showSignatureBlock: boolean;
  showQrBlock: boolean;
}

export interface DocumentRecord {
  id: string;
  documentNumber?: string | null;
  referenceNumber: string | null;
  title: string;
  category: DocumentCategory;
  moduleKey?: DmsModuleKey;
  originalFileName?: string | null;
  storagePath?: string | null;
  mimeType?: string | null;
  fileSizeBytes?: number;
  checksumSha256?: string | null;
  scanStatus?: 'VERIFIED_CLEAN' | 'QUARANTINED';
  description?: string;
  confidentiality: DocumentConfidentiality;
  status: DocumentWorkflowStatus;
  ownerId: string;
  ownerName: string;
  createdById: string;
  createdByName: string;
  uploadedByRole?: string;
  relatedEntityType?: string | null;
  relatedEntityId?: string | null;
  relatedStudentOrStaffId?: string | null;
  departmentId: string | null;
  departmentName: string | null;
  campusId: string | null;
  campusName: string | null;
  courseOrClass?: string | null;
  academicYear?: string;
  termLabel?: string;
  recipientLabel: string;
  recipientEmail?: string;
  subjectLine: string;
  bodyContent: string;
  metadataFields: Record<string, string>;
  design: DocumentDesignConfig;
  templateId: string | null;
  currentVersion: number;
  verificationHash: string | null;
  uploadedAt?: string;
  approvalOfficerId?: string | null;
  approvalOfficerName?: string | null;
  approvalDate?: string | null;
  retentionDate?: string | null;
  issuedAt: string | null;
  issuedById: string | null;
  issuedByName: string | null;
  revokedReason: string | null;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DocumentVersionRecord {
  id: string;
  documentId: string;
  versionNumber: number;
  title: string;
  fileName?: string | null;
  storagePath?: string | null;
  mimeType?: string | null;
  fileSizeBytes?: number;
  checksumSha256?: string | null;
  subjectLine: string;
  bodyContent: string;
  metadataFields: Record<string, string>;
  editedById: string;
  editedByName: string;
  changeNote: string;
  createdAt: string;
}

export interface DocumentAttachmentRecord {
  id: string;
  documentId: string;
  versionNumber: number;
  fileName: string;
  storagePath: string;
  mimeType: string;
  fileSizeBytes: number;
  checksumSha256: string;
  scanStatus: 'VERIFIED_CLEAN' | 'QUARANTINED';
  uploadedById: string;
  uploadedByName: string;
  createdAt: string;
}

export interface DocumentPermissionRuleRecord {
  id: string;
  documentId: string;
  roleCode: string | null;
  userId: string | null;
  departmentId: string | null;
  scopeLevel: 'PERSONAL' | 'DEPARTMENT' | 'CAMPUS' | 'INSTITUTIONAL';
  canView: boolean;
  canDownload: boolean;
  canApprove: boolean;
  canEdit: boolean;
  grantedById: string;
  createdAt: string;
}

export interface DocumentApprovalRecord {
  id: string;
  documentId: string;
  stepOrder: number;
  reviewerId: string;
  reviewerName: string;
  reviewerRole: StaffRoleCode;
  status: 'PENDING' | 'APPROVED' | 'CHANGES_REQUESTED' | 'REJECTED';
  comment: string | null;
  decidedAt: string | null;
  createdAt: string;
}

export interface DocumentCommentRecord {
  id: string;
  documentId: string;
  authorId: string;
  authorName: string;
  authorRole: string;
  body: string;
  isInternal: boolean;
  createdAt: string;
}

export interface DocumentRecipientRecord {
  id: string;
  documentId: string;
  userId: string;
  userName: string;
  userRole: string;
  canView: boolean;
  canDownload: boolean;
  canPrint: boolean;
  grantedById: string;
  grantedByName: string;
  expiresAt: string | null;
  createdAt: string;
}

export interface DocumentSignatureRecord {
  id: string;
  documentId: string;
  signerId: string;
  signerName: string;
  signerTitle: string;
  signatureTitle: string;
  signatureDigest: string;
  signedAt: string;
}

export interface DocumentTemplateRecord {
  id: string;
  code: string;
  name: string;
  category: DocumentCategory;
  moduleKey?: DmsModuleKey;
  defaultConfidentiality: DocumentConfidentiality;
  description: string;
  subjectTemplate: string;
  bodyTemplate: string;
  defaultFields: Record<string, string>;
  design: DocumentDesignConfig;
  createdById: string;
  createdAt: string;
}

export interface DocumentAuditLogRecord {
  id: string;
  documentId: string;
  actorId: string;
  actorName: string;
  actorRole: string;
  action: string;
  detail: string;
  ipAddress?: string;
  createdAt: string;
}

export interface DocumentRetentionPolicyRecord {
  id: string;
  categoryCode: string;
  moduleKey: DmsModuleKey;
  retentionDays: number;
  actionAfterExpiry: 'ARCHIVE' | 'REVIEW' | 'SECURE_PURGE';
  odpcBasis: string;
  active: boolean;
  updatedById: string | null;
  updatedAt: string;
}

export interface DocumentRequestRecord {
  id: string;
  requestNumber: string;
  targetUserId: string;
  targetUserName: string;
  targetRegNo: string | null;
  targetRole: string;
  requestedById: string;
  requestedByName: string;
  requestedByRole: string;
  categoryCode: string;
  moduleKey: DmsModuleKey;
  title: string;
  instructions: string;
  dueDate: string | null;
  status: 'OPEN' | 'SUBMITTED' | 'FULFILLED' | 'OVERDUE' | 'CANCELLED';
  fulfilledDocumentId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface RegistrationDocumentChecklistItem {
  docType: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  verified: boolean;
}

export interface RegistrationReviewEvent {
  id: string;
  actorId: string;
  actorName: string;
  actorRole: string;
  decision: 'SUBMITTED' | 'UNDER_REVIEW' | 'CHANGES_REQUESTED' | 'APPROVED' | 'REJECTED' | 'INVITED' | 'ACTIVATED' | 'DOCUMENT_VERIFIED';
  comment: string | null;
  createdAt: string;
}

export interface UserRegistrationRecord {
  id: string;
  registrationNumber: string | null;
  category: RegistrationCategory;
  subType: string;
  status: RegistrationStatus;
  fullName: string;
  email: string;
  phone: string;
  gender: string;
  dateOfBirth: string;
  nationality: string;
  identificationNumberMasked: string;
  identificationNumberHash: string;
  identificationType: 'NATIONAL_ID' | 'PASSPORT' | 'ALIEN_ID' | 'BIRTH_CERT';
  campusId: string;
  campusName: string;
  departmentId: string | null;
  departmentName: string | null;
  // Stage 1: Identity / Account (strictly separated)
  userAccountId: string | null;
  accountStatus: 'NOT_CREATED' | 'CREATED' | 'SUSPENDED';
  accountCreatedAt: string | null;
  // Stage 2: College Record (strictly separated)
  collegeRecordId: string | null;
  collegeRecordStatus: 'UNENROLLED' | 'PENDING_VERIFICATION' | 'ENROLLED' | 'SUSPENDED' | 'ARCHIVED';
  // Stage 3: Portal Access (strictly separated)
  portalAccessStatus: 'INACTIVE' | 'INVITED' | 'ACTIVATED' | 'SUSPENDED' | 'REVOKED';
  proposedRole: string;
  assignedRole: string | null;
  assignedPermissions: string[];
  mustChangePasswordOnFirstLogin?: boolean;
  mustCompleteProfileOnFirstLogin?: boolean;
  passwordHash?: string | null;
  // Category-specific structured payloads
  studentDetails?: {
    programmeId?: string;
    programme: string;
    intakeId?: string;
    intake: string;
    studyMode: 'FULL_TIME' | 'PART_TIME' | 'EVENING' | 'ONLINE' | 'HYBRID';
    previousInstitution: string;
    previousQualification: string;
    previousGrade: string;
    guardianName: string;
    guardianPhone: string;
    guardianEmail: string;
    guardianRelationship: string;
    feeCategory: 'SELF_SPONSORED' | 'GOVERNMENT_KUCCPS' | 'HELB_LOAN' | 'SCHOLARSHIP' | 'CORPORATE';
    sponsorshipReference: string;
  };
  staffDetails?: {
    employeeType: 'TEACHING' | 'NON_TEACHING' | 'LECTURER' | 'LIBRARIAN' | 'FINANCE' | 'IT_SUPPORT' | 'ADMINISTRATOR';
    jobTitle: string;
    supervisorName: string;
    contractType: 'PERMANENT' | 'FIXED_TERM' | 'PART_TIME' | 'INTERNSHIP' | 'CONTRACT' | 'TEMPORARY';
    startDate: string;
    endDate: string;
    highestQualification: string;
    specialization: string;
    emergencyContactName: string;
    emergencyContactPhone: string;
    teachingUnitsRequested?: string[];
    compensationBandConfidential?: string;
  };
  otherDetails?: {
    // Parent
    linkedStudentNumber?: string;
    linkedStudentName?: string;
    relationshipToStudent?: string;
    relationshipVerified?: boolean;
    // Alumni
    graduationYear?: string;
    completedProgramme?: string;
    // Contractor / Partner
    organizationName?: string;
    contractOrMouRef?: string;
    departmentSponsor?: string;
    accessExpiryDate?: string;
    // Guest
    hostStaffName?: string;
    visitPurpose?: string;
    visitorBadgeCode?: string;
  };
  documents: RegistrationDocumentChecklistItem[];
  odpcConsentAccepted: boolean;
  odpcConsentTimestamp: string | null;
  duplicateFlag: boolean;
  duplicateNotes: string | null;
  reviewerComment: string | null;
  reviewerHistory?: RegistrationReviewEvent[];
  createdById: string;
  createdByName: string;
  createdByRole: StaffRoleCode;
  submittedAt: string | null;
  reviewedById: string | null;
  reviewedByName: string | null;
  reviewedAt: string | null;
  approvedById: string | null;
  approvedByName: string | null;
  approvedAt: string | null;
  activatedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ActivationInvitationRecord {
  id: string;
  registrationId: string;
  email: string;
  fullName: string;
  category: RegistrationCategory;
  assignedRole: string;
  tokenHash: string; // Stored strictly as SHA-256 hash — never plaintext
  tokenHint: string; // Masked suffix e.g. ****A1B2
  status: 'PENDING' | 'USED' | 'EXPIRED' | 'REVOKED';
  sentById: string;
  sentByName: string;
  expiresAt: string;
  usedAt: string | null;
  createdAt: string;
}

export interface RegistrationAuditLogRecord {
  id: string;
  registrationId: string | null;
  actorId: string;
  actorName: string;
  actorRole: string;
  action: string;
  category: RegistrationCategory | 'SYSTEM';
  detail: string;
  isConfidential: boolean;
  createdAt: string;
}

export interface NewsletterSubscriberRecord {
  id: string;
  email: string;
  source: string;
  status: 'ACTIVE';
  subscribedAt: string;
}

export interface CookieConsentAuditRecord {
  id: string;
  version: string;
  action: 'accept_all' | 'reject_optional' | 'customize' | 'withdraw';
  functional: boolean;
  analytics: boolean;
  marketing: boolean;
  recordedAt: string;
}

export interface PortalDatabase {
  sequences: {
    documentIssuedSeq: number;
    documentRequestSeq?: number;
    staffSeq: number;
    studentSeq: number;
    workflowSeq: number;
    registrationSeq: Record<RegistrationCategory, number>;
    eventRegSeq: number;
    eventCodeSeq: number;
    eventCertSeq: number;
    financeReceiptSeq?: number;
  };
  campuses: CampusRecord[];
  departments: DepartmentRecord[];
  programmes: ProgrammeRecord[];
  intakes: IntakeRecord[];
  staffAccounts: StaffAccountRecord[];
  studentAccounts: StudentAccountRecord[];
  staffInvitations: StaffInvitationRecord[];
  approvalWorkflows: ApprovalWorkflowRecord[];
  tasks: ServerStaffTask[];
  staffAuditLogs: StaffAuditLogRecord[];
  documentCategories: DocumentCategoryConfig[];
  documents: DocumentRecord[];
  documentVersions: DocumentVersionRecord[];
  documentAttachments: DocumentAttachmentRecord[];
  documentPermissions: DocumentPermissionRuleRecord[];
  documentApprovals: DocumentApprovalRecord[];
  documentComments: DocumentCommentRecord[];
  documentRecipients: DocumentRecipientRecord[];
  documentSignatures: DocumentSignatureRecord[];
  documentTemplates: DocumentTemplateRecord[];
  documentAuditLogs: DocumentAuditLogRecord[];
  documentRetentionPolicies: DocumentRetentionPolicyRecord[];
  documentRequests: DocumentRequestRecord[];
  registrations: UserRegistrationRecord[];
  activationInvitations: ActivationInvitationRecord[];
  registrationAuditLogs: RegistrationAuditLogRecord[];
  websiteDepartments: WebsiteDepartmentRecord[];
  websiteStaffProfiles: WebsiteStaffProfileRecord[];
  departmentStaffAssignments: DepartmentStaffAssignmentRecord[];
  websiteAuditLogs: WebsiteAuditLogRecord[];
  admissionApplications: AdmissionApplicationRecord[];
  newsletterSubscribers: NewsletterSubscriberRecord[];
  cookieConsentAudits: CookieConsentAuditRecord[];
  teachingTimetableSlots: TimetableSessionSlot[];
  teachingDocuments: TeachingDocumentItem[];
  teachingDocumentVersions: TeachingDocumentVersion[];
  teachingDocumentApprovals: TeachingDocumentApproval[];
  schemesOfWork: SchemeOfWorkRecord[];
  attendanceSessions: AttendanceSessionRecord[];
  attendanceCorrections: AttendanceCorrectionRequest[];
  lessonDeliveryRecords: LessonDeliveryRecordItem[];
  lessonObservations: LessonObservationRecord[];
  studentAbsenceCases: StudentAbsenceCaseRecord[];
  absenceExplanations: AbsenceExplanationRecord[];
  absenceEvidence: AbsenceEvidenceRecord[];
  absenceReviews: AbsenceReviewRecord[];
  absenceEscalations: AbsenceEscalationRecord[];
  catchUpLessons: CatchUpLessonRecord[];
  academicInterventions: AcademicInterventionRecord[];
  attendancePolicy: AttendancePolicyConfig;
  attendanceAlerts: AttendanceAlertRecord[];
  teachingAuditLogs: TeachingAuditLogRecord[];
  collegeEvents: CollegeEventRecord[];
  collegeEventSchedules: EventScheduleItemRecord[];
  collegeEventSpeakers: EventSpeakerRecord[];
  collegeEventRegistrations: EventRegistrationRecord[];
  collegeEventVenues: EventVenueRecord[];
  collegeEventPayments: EventPaymentRecord[];
  collegeEventInvitations: EventInvitationRecord[];
  collegeEventFeedbacks: EventFeedbackRecord[];
  collegeEventCertificates: EventCertificateRecord[];
  collegeEventMedia: EventMediaRecord[];
  collegeEventNotifications: EventNotificationRecord[];
  collegeEventAuditLogs: EventAuditLogRecord[];
  eventSettings: EventSettingsRecord;
  secureExamDefinitions: SecureExamDefinitionRecord[];
  secureExamSessions: SecureExamSessionRecord[];
  secureExamEvents: SecureExamSecurityEventRecord[];
  secureExamIncidents: SecureExamIncidentRecord[];
  secureExamAuditLogs: SecureExamAuditLogRecord[];
  secureExamMessages: SecureExamMessageRecord[];
  financeStudentAccounts: FinanceStudentAccountRecord[];
  financeLedgerCharges: FinanceLedgerChargeRecord[];
  financePayments: FinancePaymentRecord[];
  mpesaTransactions: MpesaTransactionRecord[];
  financeReceipts: FinanceReceiptRecord[];
  financeFeeStructures: FinanceFeeStructureRecord[];
  financePaymentPlans: FinancePaymentPlanRecord[];
  financeClearances: FinanceClearanceRecord[];
  financeRefundRequests: FinanceRefundRequestRecord[];
  financeAuditLogs: FinanceAuditLogRecord[];
  certificationState: CertificationModuleState;
  qrCodes: QrCodeRecord[];
  qrScanLogs: QrScanLogRecord[];
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const DB_PATH = path.join(DATA_DIR, 'hitech-portal-db.json');

const SEED_CAMPUSES: CampusRecord[] = [
  {
    id: 'cmp-nairobi',
    code: 'NBO',
    name: 'Nairobi Main Campus',
    address: 'Academic Towers, Moi Avenue, Nairobi CBD',
    phone: '+254 700 100 201',
    active: true,
    createdAt: '2026-01-05T08:00:00.000Z',
  },
  {
    id: 'cmp-westlands',
    code: 'WST',
    name: 'Westlands Technology Park Campus',
    address: 'Waiyaki Way, Westlands, Nairobi',
    phone: '+254 700 100 202',
    active: true,
    createdAt: '2026-01-05T08:00:00.000Z',
  },
  {
    id: 'cmp-mombasa',
    code: 'MBA',
    name: 'Mombasa Coastal Campus',
    address: 'Nkrumah Road, Mombasa Island',
    phone: '+254 700 100 203',
    active: true,
    createdAt: '2026-01-05T08:00:00.000Z',
  },
];

const SEED_DEPARTMENTS: DepartmentRecord[] = [
  { id: 'dept-governance', code: 'GOV', name: 'Institutional Operations & Governance', campusId: 'cmp-nairobi', active: true, createdAt: '2026-01-05T08:00:00.000Z' },
  { id: 'dept-principal', code: 'PRN', name: 'Office of the Principal', campusId: 'cmp-nairobi', active: true, createdAt: '2026-01-05T08:00:00.000Z' },
  { id: 'dept-registry', code: 'REG', name: 'Academic Registry & Student Records', campusId: 'cmp-nairobi', active: true, createdAt: '2026-01-05T08:00:00.000Z' },
  { id: 'dept-finance', code: 'FIN', name: 'Finance & Accounts', campusId: 'cmp-nairobi', active: true, createdAt: '2026-01-05T08:00:00.000Z' },
  { id: 'dept-hr', code: 'HRD', name: 'Human Resources & Administration', campusId: 'cmp-nairobi', active: true, createdAt: '2026-01-05T08:00:00.000Z' },
  { id: 'dept-computing', code: 'SCI', name: 'School of Computing & Informatics', campusId: 'cmp-nairobi', active: true, createdAt: '2026-01-05T08:00:00.000Z' },
  { id: 'dept-library', code: 'LIB', name: 'Learning Resource Centre', campusId: 'cmp-nairobi', active: true, createdAt: '2026-01-05T08:00:00.000Z' },
  { id: 'dept-ict', code: 'ICT', name: 'ICT Infrastructure & Help Desk', campusId: 'cmp-nairobi', active: true, createdAt: '2026-01-05T08:00:00.000Z' },
  { id: 'dept-admissions', code: 'ADM', name: 'Admissions & Enrolment Desk', campusId: 'cmp-nairobi', active: true, createdAt: '2026-01-05T08:00:00.000Z' },
  { id: 'dept-exams', code: 'EXM', name: 'Examinations & Quality Assessment', campusId: 'cmp-nairobi', active: true, createdAt: '2026-01-05T08:00:00.000Z' },
  { id: 'dept-qa', code: 'QAS', name: 'Quality Assurance & Standards', campusId: 'cmp-nairobi', active: true, createdAt: '2026-01-05T08:00:00.000Z' },
  { id: 'dept-welfare', code: 'SWL', name: 'Student Welfare & Campus Life', campusId: 'cmp-nairobi', active: true, createdAt: '2026-01-05T08:00:00.000Z' },
  { id: 'dept-hostels', code: 'HST', name: 'Student Residences & Boarding', campusId: 'cmp-nairobi', active: true, createdAt: '2026-01-05T08:00:00.000Z' },
  { id: 'dept-labs', code: 'LAB', name: 'Computing Laboratories & Maintenance', campusId: 'cmp-westlands', active: true, createdAt: '2026-01-05T08:00:00.000Z' },
  { id: 'dept-procurement', code: 'PRC', name: 'Procurement & Tendering', campusId: 'cmp-nairobi', active: true, createdAt: '2026-01-05T08:00:00.000Z' },
  { id: 'dept-stores', code: 'STR', name: 'Central Stores & Assets', campusId: 'cmp-nairobi', active: true, createdAt: '2026-01-05T08:00:00.000Z' },
  { id: 'dept-comms', code: 'COM', name: 'Corporate Communications & Marketing', campusId: 'cmp-nairobi', active: true, createdAt: '2026-01-05T08:00:00.000Z' },
  { id: 'dept-reception', code: 'REC', name: 'Front Office & Client Services', campusId: 'cmp-nairobi', active: true, createdAt: '2026-01-05T08:00:00.000Z' },
  { id: 'dept-security', code: 'SEC', name: 'Campus Safety & Access Control', campusId: 'cmp-nairobi', active: true, createdAt: '2026-01-05T08:00:00.000Z' },
  { id: 'dept-transport', code: 'TRN', name: 'Transport & Logistics', campusId: 'cmp-nairobi', active: true, createdAt: '2026-01-05T08:00:00.000Z' },
];

function makeStaff(
  partial: Omit<
    StaffAccountRecord,
    'permissions' | 'documentPermissions' | 'status' | 'updatedAt' | 'phone' | 'officeLocation' | 'bio'
  > & {
    phone?: string;
    officeLocation?: string;
    bio?: string;
  }
): StaffAccountRecord {
  return {
    ...partial,
    phone: partial.phone ?? '+254 700 100 200',
    officeLocation: partial.officeLocation ?? `${partial.campus} · Block A`,
    bio: partial.bio ?? `Authorized ${partial.roleTitle} serving in ${partial.department}.`,
    permissions: [...ROLE_TO_STAFF_PERMISSIONS[partial.role]],
    documentPermissions: [...ROLE_DOCUMENT_PERMISSIONS[partial.role]],
    status: 'ACTIVE',
    updatedAt: '2026-01-05T08:00:00.000Z',
  };
}

const SEED_STAFF: StaffAccountRecord[] = [
  makeStaff({
    id: 'usr-admin-001',
    employeeNumber: 'HCA/ADMIN/2026/001',
    fullName: 'Grace Nyambura',
    email: 'admin@hitech.ac.ke',
    role: 'ADMIN',
    roleTitle: 'System & Institutional Administrator',
    departmentId: 'dept-governance',
    department: 'Institutional Operations & Governance',
    campusId: 'cmp-nairobi',
    campus: 'Nairobi Main Campus',
    allowedCampuses: ['Nairobi Main Campus', 'Westlands Technology Park Campus', 'Mombasa Coastal Campus'],
    restrictedFrom: ['Confidential Student Counselling Notes', 'Private HR Medical Files', 'Direct Exam Script Altering'],
  }),
  makeStaff({
    id: 'usr-principal-001',
    employeeNumber: 'HCA/STAFF/2026/000',
    fullName: 'Dr. Samuel Karanja',
    email: 'principal@hitech.ac.ke',
    role: 'PRINCIPAL',
    roleTitle: 'College Principal',
    departmentId: 'dept-principal',
    department: 'Office of the Principal',
    campusId: 'cmp-nairobi',
    campus: 'Nairobi Main Campus',
    allowedCampuses: ['Nairobi Main Campus', 'Westlands Technology Park Campus', 'Mombasa Coastal Campus'],
    restrictedFrom: ['Raw Student Counselling Case Text', 'Individual Exam Answer Scripts'],
  }),
  makeStaff({
    id: 'usr-reg-001',
    employeeNumber: 'HCA/STAFF/2026/005',
    fullName: 'H. Oduor',
    email: 'registrar@hitech.ac.ke',
    role: 'REGISTRAR',
    roleTitle: 'Chief Academic Registrar',
    departmentId: 'dept-registry',
    department: 'Academic Registry & Student Records',
    campusId: 'cmp-nairobi',
    campus: 'Nairobi Main Campus',
    allowedCampuses: ['Nairobi Main Campus', 'Westlands Technology Park Campus', 'Mombasa Coastal Campus'],
    restrictedFrom: ['HR Payroll & Salaries', 'M-Pesa Daraja Settlement Keys', 'Procurement Vendor Bids'],
  }),
  makeStaff({
    id: 'usr-fin-001',
    employeeNumber: 'HCA/STAFF/2026/006',
    fullName: 'D. Kiprop',
    email: 'finance@hitech.ac.ke',
    role: 'FINANCE_OFFICER',
    roleTitle: 'Senior Finance Officer',
    departmentId: 'dept-finance',
    department: 'Finance & Accounts',
    campusId: 'cmp-nairobi',
    campus: 'Nairobi Main Campus',
    allowedCampuses: ['Nairobi Main Campus', 'Westlands Technology Park Campus', 'Mombasa Coastal Campus'],
    restrictedFrom: ['Academic Grading & Exam Moderation', 'HR Disciplinary Records', 'Confidential Student Counselling'],
  }),
  makeStaff({
    id: 'usr-hr-primary',
    employeeNumber: 'HCA/STAFF/2026/002',
    fullName: 'Beatrice Wanjiku Mwangi',
    email: 'bwmwangi@hitech.ac.ke',
    role: 'HR',
    roleTitle: 'Human Resources Officer',
    departmentId: 'dept-hr',
    department: 'Human Resources & Administration',
    campusId: 'cmp-nairobi',
    campus: 'Nairobi Main Campus',
    allowedCampuses: ['Nairobi Main Campus', 'Westlands Technology Park Campus', 'Mombasa Coastal Campus'],
    restrictedFrom: ['Student Fee Balances & M-Pesa Ledger', 'Student Examination Marks', 'ICT Firewall Controls'],
  }),
  makeStaff({
    id: 'usr-lecturer-kamau',
    employeeNumber: 'HCA/STAFF/2026/001',
    fullName: 'Eng. Peter Kamau Njoroge',
    email: 'pkamau@hitech.ac.ke',
    role: 'LECTURER',
    roleTitle: 'Senior ICT & AI Lecturer',
    departmentId: 'dept-computing',
    department: 'School of Computing & Informatics',
    campusId: 'cmp-nairobi',
    campus: 'Nairobi Main Campus',
    allowedCampuses: ['Nairobi Main Campus'],
    assignedUnits: [
      'CSC 301 · Advanced Data Structures & Algorithms',
      'ICT 2101 · Software Architecture',
      'AI 3102 · Applied Machine Learning',
      'NET 303 · Cybersecurity Architectures & Forensics',
      'ICT 1104 · Database Systems & SQL Administration',
    ],
    restrictedFrom: ['Student Fee Statements', 'Other Staff Salaries & Contracts', 'Institutional Admissions Decisions'],
  }),
  makeStaff({
    id: 'usr-lecturer-wanjala',
    employeeNumber: 'HCA/STAFF/2026/022',
    fullName: 'CPA Mercy Wanjala',
    email: 'mwanjala@hitech.ac.ke',
    role: 'LECTURER',
    roleTitle: 'Lecturer in Accountancy & Financial Reporting',
    departmentId: 'dept-finance',
    department: 'Finance & Accounts',
    campusId: 'cmp-nairobi',
    campus: 'Nairobi Main Campus',
    allowedCampuses: ['Nairobi Main Campus', 'Westlands Technology Park Campus'],
    assignedUnits: ['FIN 201 · Corporate Financial Reporting & IFRS'],
    restrictedFrom: ['Student Fee Statements', 'Other Staff Salaries & Contracts', 'Unassigned Computing Dept Cases'],
  }),
  makeStaff({
    id: 'usr-lib-001',
    employeeNumber: 'HCA/STAFF/2026/007',
    fullName: 'R. Achieng',
    email: 'library@hitech.ac.ke',
    role: 'LIBRARIAN',
    roleTitle: 'Senior College Librarian',
    departmentId: 'dept-library',
    department: 'Learning Resource Centre',
    campusId: 'cmp-nairobi',
    campus: 'Nairobi Main Campus',
    allowedCampuses: ['Nairobi Main Campus', 'Westlands Technology Park Campus'],
    restrictedFrom: ['Student Tuition Accounts', 'HR Contracts & Payroll', 'Student Counselling Records'],
  }),
  makeStaff({
    id: 'usr-it-001',
    employeeNumber: 'HCA/STAFF/2026/008',
    fullName: 'K. Mutiso',
    email: 'itsupport@hitech.ac.ke',
    role: 'IT_SUPPORT',
    roleTitle: 'IT Support & Systems Officer',
    departmentId: 'dept-ict',
    department: 'ICT Infrastructure & Help Desk',
    campusId: 'cmp-nairobi',
    campus: 'Nairobi Main Campus',
    allowedCampuses: ['Nairobi Main Campus', 'Westlands Technology Park Campus', 'Mombasa Coastal Campus'],
    restrictedFrom: ['HR Payroll Figures', 'Student Counselling Notes', 'Changing Student Exam Grades'],
  }),
  makeStaff({
    id: 'usr-hod-001',
    employeeNumber: 'HCA/STAFF/2026/009',
    fullName: 'Dr. Margaret Wambui',
    email: 'hod.computing@hitech.ac.ke',
    role: 'HOD',
    roleTitle: 'Head of Department (Computing & Informatics)',
    departmentId: 'dept-computing',
    department: 'School of Computing & Informatics',
    campusId: 'cmp-nairobi',
    campus: 'Nairobi Main Campus',
    allowedCampuses: ['Nairobi Main Campus'],
    restrictedFrom: ['Other Departments Private Files', 'Finance Treasury Controls', 'HR Payroll'],
  }),
  makeStaff({
    id: 'usr-adm-001',
    employeeNumber: 'HCA/STAFF/2026/010',
    fullName: 'Alice Mutua',
    email: 'admissions@hitech.ac.ke',
    role: 'ADMISSIONS_OFFICER',
    roleTitle: 'Senior Admissions Officer',
    departmentId: 'dept-admissions',
    department: 'Admissions & Enrolment Desk',
    campusId: 'cmp-nairobi',
    campus: 'Nairobi Main Campus',
    allowedCampuses: ['Nairobi Main Campus', 'Westlands Technology Park Campus', 'Mombasa Coastal Campus'],
    restrictedFrom: ['Enrolled Student Exam Marks', 'HR Contracts', 'Vendor Procurement'],
  }),
  makeStaff({
    id: 'usr-exam-001',
    employeeNumber: 'HCA/STAFF/2026/011',
    fullName: 'F. Kipkemoi',
    email: 'exams@hitech.ac.ke',
    role: 'EXAMINATIONS_OFFICER',
    roleTitle: 'Examinations & Assessment Officer',
    departmentId: 'dept-exams',
    department: 'Examinations & Quality Assessment',
    campusId: 'cmp-nairobi',
    campus: 'Nairobi Main Campus',
    allowedCampuses: ['Nairobi Main Campus', 'Westlands Technology Park Campus', 'Mombasa Coastal Campus'],
    restrictedFrom: ['Finance Cashbook & M-Pesa', 'HR Contracts', 'Hostel Welfare Notes'],
  }),
  makeStaff({
    id: 'usr-qa-officer',
    employeeNumber: 'HCA/STAFF/2026/012',
    fullName: 'C. Mwenda',
    email: 'qa@hitech.ac.ke',
    role: 'QUALITY_ASSURANCE',
    roleTitle: 'Quality Assurance & TVETA Compliance Officer',
    departmentId: 'dept-qa',
    department: 'Quality Assurance & Standards',
    campusId: 'cmp-nairobi',
    campus: 'Nairobi Main Campus',
    allowedCampuses: ['Nairobi Main Campus', 'Westlands Technology Park Campus', 'Mombasa Coastal Campus'],
    restrictedFrom: ['Private Student Counselling Records', 'HR Salary Figures'],
  }),
  makeStaff({
    id: 'usr-welfare',
    employeeNumber: 'HCA/STAFF/2026/013',
    fullName: 'L. Wambui',
    email: 'studentaffairs@hitech.ac.ke',
    role: 'STUDENT_AFFAIRS',
    roleTitle: 'Dean of Student Affairs & Welfare',
    departmentId: 'dept-welfare',
    department: 'Student Welfare & Campus Life',
    campusId: 'cmp-nairobi',
    campus: 'Nairobi Main Campus',
    allowedCampuses: ['Nairobi Main Campus', 'Westlands Technology Park Campus', 'Mombasa Coastal Campus'],
    restrictedFrom: ['Finance Ledger Disbursement', 'Staff Payroll', 'Exam Moderation Keys'],
  }),
  makeStaff({
    id: 'actor-hostel-1',
    employeeNumber: 'HCA/STAFF/2026/014',
    fullName: 'J. Mutua',
    email: 'hostels@hitech.ac.ke',
    role: 'HOSTEL_OFFICER',
    roleTitle: 'Accommodation & Hostel Officer',
    departmentId: 'dept-hostels',
    department: 'Student Residences & Boarding',
    campusId: 'cmp-nairobi',
    campus: 'Nairobi Main Campus',
    allowedCampuses: ['Nairobi Main Campus', 'Westlands Technology Park Campus'],
    restrictedFrom: ['Approving Own Accommodation Charges (Finance Only)', 'Student Exam Grades', 'Confidential Counselling Notes'],
  }),
  makeStaff({
    id: 'usr-tech-001',
    employeeNumber: 'HCA/STAFF/2026/015',
    fullName: 'Brian Kiptoo',
    email: 'labtech@hitech.ac.ke',
    role: 'ICT_TECHNICIAN',
    roleTitle: 'ICT & Computer Laboratory Technician',
    departmentId: 'dept-labs',
    department: 'Computing Laboratories & Maintenance',
    campusId: 'cmp-westlands',
    campus: 'Westlands Technology Park Campus',
    allowedCampuses: ['Nairobi Main Campus', 'Westlands Technology Park Campus'],
    restrictedFrom: ['User Role Privilege Escalation', 'Finance Ledgers', 'HR Contracts'],
  }),
  makeStaff({
    id: 'usr-proc-001',
    employeeNumber: 'HCA/STAFF/2026/016',
    fullName: 'E. Chebet',
    email: 'procurement@hitech.ac.ke',
    role: 'PROCUREMENT_OFFICER',
    roleTitle: 'Procurement & Supply Chain Officer',
    departmentId: 'dept-procurement',
    department: 'Procurement & Tendering',
    campusId: 'cmp-nairobi',
    campus: 'Nairobi Main Campus',
    allowedCampuses: ['Nairobi Main Campus', 'Westlands Technology Park Campus', 'Mombasa Coastal Campus'],
    restrictedFrom: ['Stores Physical Dispatch Sign-Off (Separation of Duties)', 'Student Academic Records', 'HR Payroll'],
  }),
  makeStaff({
    id: 'usr-store-001',
    employeeNumber: 'HCA/STAFF/2026/017',
    fullName: 'P. Onyango',
    email: 'stores@hitech.ac.ke',
    role: 'STORES_OFFICER',
    roleTitle: 'Central Stores & Inventory Officer',
    departmentId: 'dept-stores',
    department: 'Central Stores & Assets',
    campusId: 'cmp-nairobi',
    campus: 'Nairobi Main Campus',
    allowedCampuses: ['Nairobi Main Campus', 'Westlands Technology Park Campus'],
    restrictedFrom: ['Vendor Tender Awarding (Procurement Only)', 'Student Fee Ledgers', 'HR Salaries'],
  }),
  makeStaff({
    id: 'usr-comms-001',
    employeeNumber: 'HCA/STAFF/2026/018',
    fullName: 'N. Muthoni',
    email: 'communications@hitech.ac.ke',
    role: 'COMMUNICATIONS_OFFICER',
    roleTitle: 'Corporate Communications & PR Officer',
    departmentId: 'dept-comms',
    department: 'Corporate Communications & Marketing',
    campusId: 'cmp-nairobi',
    campus: 'Nairobi Main Campus',
    allowedCampuses: ['Nairobi Main Campus', 'Westlands Technology Park Campus', 'Mombasa Coastal Campus'],
    restrictedFrom: ['Confidential Student Welfare Cases', 'HR Personnel Files', 'Finance Bank Reconciliation'],
  }),
  makeStaff({
    id: 'usr-rec-001',
    employeeNumber: 'HCA/STAFF/2026/019',
    fullName: 'S. Akinyi',
    email: 'reception@hitech.ac.ke',
    role: 'RECEPTIONIST',
    roleTitle: 'Front Office & Enquiries Receptionist',
    departmentId: 'dept-reception',
    department: 'Front Office & Client Services',
    campusId: 'cmp-nairobi',
    campus: 'Nairobi Main Campus',
    allowedCampuses: ['Nairobi Main Campus'],
    restrictedFrom: ['Student Academic Grades', 'Finance Fee Balances', 'Confidential Counselling Notes'],
  }),
  makeStaff({
    id: 'usr-sec-001',
    employeeNumber: 'HCA/STAFF/2026/020',
    fullName: 'Sgt. M. Kilonzo',
    email: 'security@hitech.ac.ke',
    role: 'SECURITY_OFFICER',
    roleTitle: 'Chief Campus Security Officer',
    departmentId: 'dept-security',
    department: 'Campus Safety & Access Control',
    campusId: 'cmp-nairobi',
    campus: 'Nairobi Main Campus',
    allowedCampuses: ['Nairobi Main Campus', 'Westlands Technology Park Campus', 'Mombasa Coastal Campus'],
    restrictedFrom: ['Student Academic Transcripts', 'HR Salaries', 'Finance Ledgers'],
  }),
  makeStaff({
    id: 'usr-trn-001',
    employeeNumber: 'HCA/STAFF/2026/021',
    fullName: 'J. Njuguna',
    email: 'transport@hitech.ac.ke',
    role: 'TRANSPORT_OFFICER',
    roleTitle: 'Fleet & Transport Operations Officer',
    departmentId: 'dept-transport',
    department: 'Transport & Logistics',
    campusId: 'cmp-nairobi',
    campus: 'Nairobi Main Campus',
    allowedCampuses: ['Nairobi Main Campus', 'Westlands Technology Park Campus'],
    restrictedFrom: ['Student Academic Marks', 'HR Contracts', 'Vendor Tender Approval'],
  }),
];

const SEED_TEMPLATES: DocumentTemplateRecord[] = [
  {
    id: 'tpl-admission',
    code: 'TPL-ADM-01',
    name: 'Official Admission Offer Letter',
    category: 'ADMISSION_LETTER',
    defaultConfidentiality: 'INTERNAL',
    description: 'Formal admission letter issued by Admissions & Office of the Registrar with reporting date and fee terms.',
    subjectTemplate: 'OFFER OF ADMISSION — {{programme}} ({{intake}})',
    bodyTemplate:
      'Dear {{recipientName}},\n\nFollowing your application and verification of your academic credentials, HI-TECH College is pleased to offer you provisional admission into the {{programme}} programme at {{campusName}}.\n\nRegistration Number: {{registrationNumber}}\nReporting Date: {{reportingDate}}\nTuition Fee Deposit Required: {{feeDeposit}}\n\nYou are required to present your original national identification document and academic certificates during physical registration at the Academic Registry.\n\nCongratulations on your admission to HI-TECH College.',
    defaultFields: {
      programme: 'Diploma in Information Communication Technology (Level 6)',
      intake: 'September 2026 Intake',
      campusName: 'Nairobi Main Campus',
      registrationNumber: 'HCA/STU/2026/0142',
      reportingDate: 'Monday, 7 September 2026',
      feeDeposit: 'KES 18,500',
    },
    design: {
      fontFamily: 'serif',
      fontSizePt: 11,
      accentColor: 'navy',
      alignment: 'left',
      showWatermark: false,
      watermarkText: 'HI-TECH COLLEGE',
      showHeader: true,
      showFooter: true,
      showSignatureBlock: true,
      showQrBlock: true,
    },
    createdById: 'usr-reg-001',
    createdAt: '2026-01-10T09:00:00.000Z',
  },
  {
    id: 'tpl-transcript',
    code: 'TPL-REG-02',
    name: 'Official Academic Completion & Transcript Letter',
    category: 'TRANSCRIPT_CERTIFICATE',
    defaultConfidentiality: 'INTERNAL',
    description: 'Registrar-signed academic standing, unit completion, and verification summary.',
    subjectTemplate: 'OFFICIAL ACADEMIC CONFIRMATION & TRANSCRIPT — {{registrationNumber}}',
    bodyTemplate:
      'TO WHOM IT MAY CONCERN\n\nThis is to certify that {{recipientName}} (Admission No: {{registrationNumber}}) is a bona fide student of HI-TECH College pursuing {{programme}}.\n\nAcademic Standing: {{academicStanding}}\nCumulative Mean Grade: {{meanGrade}}\nCompleted Units Verified: {{unitsCompleted}}\n\nAny alteration renders this document invalid. Authenticity may be confirmed online via the HI-TECH College QR verification portal.',
    defaultFields: {
      registrationNumber: 'HCA/STU/2026/001',
      programme: 'Diploma in Information Communication Technology',
      academicStanding: 'Good Standing — Cleared for Trimester Progression',
      meanGrade: 'Credit Distinction (74%)',
      unitsCompleted: '12 of 14 Core Units',
    },
    design: {
      fontFamily: 'serif',
      fontSizePt: 11,
      accentColor: 'academic-blue',
      alignment: 'left',
      showWatermark: true,
      watermarkText: 'OFFICIAL TRANSCRIPT',
      showHeader: true,
      showFooter: true,
      showSignatureBlock: true,
      showQrBlock: true,
    },
    createdById: 'usr-reg-001',
    createdAt: '2026-01-10T09:10:00.000Z',
  },
  {
    id: 'tpl-hr-contract',
    code: 'TPL-HR-03',
    name: 'Staff Employment Appointment Letter',
    category: 'EMPLOYMENT_CONTRACT',
    defaultConfidentiality: 'CONFIDENTIAL',
    description: 'Confidential HR employment contract appointment subject to independent Principal sign-off.',
    subjectTemplate: 'LETTER OF APPOINTMENT — {{positionTitle}}',
    bodyTemplate:
      'Dear {{recipientName}},\n\nFurther to your successful interview, HI-TECH College appoints you to the position of {{positionTitle}} in the {{departmentName}}, effective {{startDate}}.\n\nEmployee Number: {{employeeNumber}}\nDuty Station: {{campusName}}\nContract Term: {{contractTerm}}\n\nThis appointment is governed by the HI-TECH College Human Resources Policy Manual and requires your signed acceptance within seven (7) working days.',
    defaultFields: {
      positionTitle: 'Senior ICT Lecturer',
      departmentName: 'School of Computing & Informatics',
      startDate: '1 October 2026',
      employeeNumber: 'HCA/STAFF/2026/025',
      campusName: 'Nairobi Main Campus',
      contractTerm: '3 Years Renewable',
    },
    design: {
      fontFamily: 'sans',
      fontSizePt: 11,
      accentColor: 'navy',
      alignment: 'left',
      showWatermark: true,
      watermarkText: 'CONFIDENTIAL · HR',
      showHeader: true,
      showFooter: true,
      showSignatureBlock: true,
      showQrBlock: true,
    },
    createdById: 'usr-hr-primary',
    createdAt: '2026-01-10T09:20:00.000Z',
  },
  {
    id: 'tpl-fee-statement',
    code: 'TPL-FIN-04',
    name: 'Official Tuition Fee Clearance & Statement Notice',
    category: 'FEE_STATEMENT',
    defaultConfidentiality: 'INTERNAL',
    description: 'Finance-verified fee balance and M-Pesa settlement confirmation letter.',
    subjectTemplate: 'FEE ACCOUNT STATEMENT & CLEARANCE — {{registrationNumber}}',
    bodyTemplate:
      'Student Name: {{recipientName}}\nRegistration Number: {{registrationNumber}}\nAcademic Term: {{academicTerm}}\n\nTotal Billed Tuition & Statutory Fees: {{totalBilled}}\nVerified M-Pesa / Bank Receipts: {{totalPaid}}\nOutstanding Balance: {{balance}}\n\nClearance Status: {{clearanceStatus}}\n\nIssued by the Office of the Senior Finance Officer, HI-TECH College.',
    defaultFields: {
      registrationNumber: 'HCA/STU/2026/001',
      academicTerm: 'Trimester 2 · 2026',
      totalBilled: 'KES 42,500',
      totalPaid: 'KES 42,500',
      balance: 'KES 0',
      clearanceStatus: 'CLEARED FOR EXAMINATIONS',
    },
    design: {
      fontFamily: 'sans',
      fontSizePt: 11,
      accentColor: 'gold',
      alignment: 'left',
      showWatermark: false,
      watermarkText: 'FINANCE VERIFIED',
      showHeader: true,
      showFooter: true,
      showSignatureBlock: true,
      showQrBlock: true,
    },
    createdById: 'usr-fin-001',
    createdAt: '2026-01-10T09:30:00.000Z',
  },
  {
    id: 'tpl-memo',
    code: 'TPL-GEN-05',
    name: 'Official Institutional Memorandum',
    category: 'OFFICIAL_MEMO',
    defaultConfidentiality: 'PUBLIC',
    description: 'Standard HI-TECH College institutional circular or departmental notice.',
    subjectTemplate: 'INTERNAL MEMORANDUM — {{memoTopic}}',
    bodyTemplate:
      'TO: {{recipientName}}\nFROM: {{senderOffice}}\nDATE: {{memoDate}}\nSUBJECT: {{memoTopic}}\n\n{{memoSummary}}\n\nAll concerned staff and heads of department are advised to take note and ensure compliance within the stated timelines.',
    defaultFields: {
      senderOffice: 'Office of the Chief Academic Registrar',
      memoDate: '14 November 2026',
      memoTopic: 'Trimester Examination Invigilation & Quality Compliance',
      memoSummary: 'Please submit verified class attendance schedules and CAT continuous assessment marks before the examination lock deadline.',
    },
    design: {
      fontFamily: 'sans',
      fontSizePt: 11,
      accentColor: 'navy',
      alignment: 'left',
      showWatermark: false,
      watermarkText: 'HI-TECH COLLEGE',
      showHeader: true,
      showFooter: true,
      showSignatureBlock: true,
      showQrBlock: true,
    },
    createdById: 'usr-admin-001',
    createdAt: '2026-01-10T09:40:00.000Z',
  },
];

function createSeedDatabase(): PortalDatabase {
  const now = new Date().toISOString();

  const sampleDoc1: DocumentRecord = {
    id: 'doc-seed-001',
    referenceNumber: 'HCA/DOC/2026/000001',
    title: 'TVETA Quality Assurance & Academic Calendar Charter 2026',
    category: 'INSTITUTIONAL_POLICY',
    confidentiality: 'PUBLIC',
    status: 'ISSUED',
    ownerId: 'usr-reg-001',
    ownerName: 'H. Oduor',
    createdById: 'usr-reg-001',
    createdByName: 'H. Oduor',
    departmentId: 'dept-registry',
    departmentName: 'Academic Registry & Student Records',
    campusId: 'cmp-nairobi',
    campusName: 'Nairobi Main Campus',
    recipientLabel: 'All Academic Departments & Campuses',
    subjectLine: 'OFFICIAL ACADEMIC CALENDAR & TVETA QUALITY CHARTER 2026',
    bodyContent:
      'This charter establishes the official 2026 academic calendar, unit registration deadlines, CAT continuous assessment windows, and TVETA institutional audit schedules across Nairobi Main, Westlands Technology Park, and Mombasa Coastal Campuses.',
    metadataFields: {
      effectiveTerm: '2026 Academic Year',
      authority: 'Academic Board & Office of the Principal',
    },
    design: {
      fontFamily: 'serif',
      fontSizePt: 11,
      accentColor: 'navy',
      alignment: 'left',
      showWatermark: false,
      watermarkText: 'OFFICIAL POLICY',
      showHeader: true,
      showFooter: true,
      showSignatureBlock: true,
      showQrBlock: true,
    },
    templateId: 'tpl-memo',
    currentVersion: 1,
    verificationHash: 'HCA-VER-8F29A1C4',
    issuedAt: '2026-02-01T10:00:00.000Z',
    issuedById: 'usr-principal-001',
    issuedByName: 'Dr. Samuel Karanja',
    revokedReason: null,
    archivedAt: null,
    createdAt: '2026-01-28T09:00:00.000Z',
    updatedAt: '2026-02-01T10:00:00.000Z',
  };

  // Confidential welfare document intentionally NOT visible to ADMIN or FINANCE_OFFICER
  const sampleDoc2: DocumentRecord = {
    id: 'doc-seed-002',
    referenceNumber: null,
    title: 'Confidential Student Counselling Intake Summary · Case SWL-2026-04',
    category: 'STUDENT_WELFARE_CONFIDENTIAL',
    confidentiality: 'CONFIDENTIAL',
    status: 'DRAFT',
    ownerId: 'usr-welfare',
    ownerName: 'L. Wambui',
    createdById: 'usr-welfare',
    createdByName: 'L. Wambui',
    departmentId: 'dept-welfare',
    departmentName: 'Student Welfare & Campus Life',
    campusId: 'cmp-nairobi',
    campusName: 'Nairobi Main Campus',
    recipientLabel: 'Office of the Dean of Student Affairs (Restricted)',
    subjectLine: 'CONFIDENTIAL WELFARE ASSESSMENT — CASE SWL-2026-04',
    bodyContent:
      'Restricted student welfare and counselling support plan. Access is strictly limited to the case owner and Student Affairs counselling office.',
    metadataFields: {
      caseCode: 'SWL-2026-04',
      protectionLevel: 'ODPC Strictly Confidential',
    },
    design: {
      fontFamily: 'sans',
      fontSizePt: 11,
      accentColor: 'crimson',
      alignment: 'left',
      showWatermark: true,
      watermarkText: 'CONFIDENTIAL',
      showHeader: true,
      showFooter: true,
      showSignatureBlock: true,
      showQrBlock: false,
    },
    templateId: null,
    currentVersion: 1,
    verificationHash: null,
    issuedAt: null,
    issuedById: null,
    issuedByName: null,
    revokedReason: null,
    archivedAt: null,
    createdAt: '2026-02-10T11:00:00.000Z',
    updatedAt: '2026-02-10T11:00:00.000Z',
  };

  const sampleDoc3: DocumentRecord = {
    id: 'doc-seed-003',
    referenceNumber: null,
    title: 'Trimester 2 Computing Lab Examination Schedule Draft',
    category: 'EXAM_SCHEDULE',
    confidentiality: 'INTERNAL',
    status: 'SUBMITTED',
    ownerId: 'usr-lecturer-kamau',
    ownerName: 'Eng. Peter Kamau Njoroge',
    createdById: 'usr-lecturer-kamau',
    createdByName: 'Eng. Peter Kamau Njoroge',
    departmentId: 'dept-computing',
    departmentName: 'School of Computing & Informatics',
    campusId: 'cmp-nairobi',
    campusName: 'Nairobi Main Campus',
    recipientLabel: 'School of Computing & Informatics Candidates',
    subjectLine: 'PROPOSED PRACTICAL EXAMINATION SCHEDULE — ICT 2101 / AI 3102',
    bodyContent:
      'Practical CBT sitting schedule for ICT 2101 (Software Architecture) and AI 3102 (Applied Machine Learning) at Nairobi Main Campus Computing Labs 1 & 2.',
    metadataFields: {
      unitCodes: 'ICT 2101, AI 3102',
      venue: 'Computing Labs 1 & 2',
    },
    design: {
      fontFamily: 'sans',
      fontSizePt: 11,
      accentColor: 'academic-blue',
      alignment: 'left',
      showWatermark: false,
      watermarkText: 'INTERNAL',
      showHeader: true,
      showFooter: true,
      showSignatureBlock: true,
      showQrBlock: true,
    },
    templateId: 'tpl-memo',
    currentVersion: 1,
    verificationHash: null,
    issuedAt: null,
    issuedById: null,
    issuedByName: null,
    revokedReason: null,
    archivedAt: null,
    createdAt: '2026-02-14T08:30:00.000Z',
    updatedAt: '2026-02-14T08:30:00.000Z',
  };

  return {
    sequences: {
      documentIssuedSeq: 1,
      documentRequestSeq: 2,
      staffSeq: 22,
      studentSeq: 145,
      workflowSeq: 2,
      registrationSeq: {
        STUDENT: 2,
        STAFF: 2,
        PARENT: 1,
        ALUMNI: 1,
        CONTRACTOR: 1,
        PARTNER: 0,
        GUEST: 1,
      },
      eventRegSeq: 12,
      eventCodeSeq: 8,
      eventCertSeq: 2,
    },
    campuses: SEED_CAMPUSES,
    departments: SEED_DEPARTMENTS,
    programmes: [
      { id: 'prog-dict-l6', code: 'DICT-L6', name: 'Diploma in Information Communication Technology (Level 6)', departmentId: 'dept-computing', level: 'Level 6 Diploma', active: true },
      { id: 'prog-dse-l6', code: 'DSE-L6', name: 'Diploma in Software Engineering & Cloud Systems', departmentId: 'dept-computing', level: 'Level 6 Diploma', active: true },
      { id: 'prog-dbit-l6', code: 'DBIT-L6', name: 'Diploma in Business Information Technology', departmentId: 'dept-computing', level: 'Level 6 Diploma', active: true },
      { id: 'prog-dcs-l6', code: 'DCS-L6', name: 'Diploma in Cybersecurity & Digital Forensics', departmentId: 'dept-computing', level: 'Level 6 Diploma', active: true },
      { id: 'prog-cict-l5', code: 'CICT-L5', name: 'Certificate in Information Communication Technology (Level 5)', departmentId: 'dept-computing', level: 'Level 5 Certificate', active: true },
      { id: 'prog-daf-l6', code: 'DAF-L6', name: 'Diploma in Accountancy & Financial Management (KASNEB)', departmentId: 'dept-finance', level: 'Level 6 Diploma', active: true },
      { id: 'prog-dscm-l6', code: 'DSCM-L6', name: 'Diploma in Supply Chain & Procurement Management', departmentId: 'dept-procurement', level: 'Level 6 Diploma', active: true },
    ],
    intakes: [
      { id: 'int-sep-2026', code: 'SEP-2026', name: 'September 2026 Intake', startDate: '2026-09-07', active: true },
      { id: 'int-jan-2027', code: 'JAN-2027', name: 'January 2027 Intake', startDate: '2027-01-11', active: true },
      { id: 'int-may-2027', code: 'MAY-2027', name: 'May 2027 Intake', startDate: '2027-05-04', active: true },
    ],
    staffAccounts: SEED_STAFF,
    studentAccounts: [
      {
        id: 'stu-001',
        admissionNumber: 'HCA/STU/2026/001',
        fullName: 'Brian Kiprop Mutai',
        email: 'bmutai@student.hitech.ac.ke',
        programme: 'Diploma in Information Communication Technology',
        campusId: 'cmp-nairobi',
        campusName: 'Nairobi Main Campus',
        status: 'ACTIVE',
        createdAt: '2026-01-15T09:00:00.000Z',
        createdById: 'usr-adm-001',
      },
      {
        id: 'stu-002',
        admissionNumber: 'HCA/STU/2026/002',
        fullName: 'Faith Wanjiru Kamau',
        email: 'fkamau@student.hitech.ac.ke',
        programme: 'Diploma in Business Information Technology',
        campusId: 'cmp-westlands',
        campusName: 'Westlands Technology Park Campus',
        status: 'ACTIVE',
        createdAt: '2026-01-16T09:00:00.000Z',
        createdById: 'usr-adm-001',
      },
    ],
    staffInvitations: [],
    approvalWorkflows: [
      {
        id: 'wf-001',
        reference: 'WF-2026-001',
        title: 'Westlands Campus Evening Lab Extension Policy',
        category: 'CAMPUS_CONFIG',
        requestedById: 'usr-tech-001',
        requestedByName: 'Brian Kiptoo',
        campusName: 'Westlands Technology Park Campus',
        status: 'PENDING',
        createdAt: '2026-02-12T10:15:00.000Z',
      },
      {
        id: 'wf-002',
        reference: 'WF-2026-002',
        title: 'Trimester 2 Academic Registration Grace Window',
        category: 'ACADEMIC_POLICY',
        requestedById: 'usr-reg-001',
        requestedByName: 'H. Oduor',
        campusName: 'Nairobi Main Campus',
        status: 'PENDING',
        createdAt: '2026-02-14T11:30:00.000Z',
      },
    ],
    tasks: [
      {
        id: 'tsk-seed-adm-1',
        staffId: 'usr-admin-001',
        role: 'ADMIN',
        title: 'Review pending institutional workflow approvals',
        description: 'Verify campus lab schedule extension and academic calendar addendum.',
        dueAt: '2026-11-20',
        status: 'PENDING',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'tsk-seed-hod-1',
        staffId: 'usr-hod-001',
        role: 'HOD',
        title: 'Review Computing Lab practical examination schedule',
        description: 'Inspect ICT 2101 / AI 3102 draft submitted by Eng. Peter Kamau Njoroge.',
        dueAt: '2026-11-18',
        status: 'URGENT',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'tsk-seed-lec-1',
        staffId: 'usr-lecturer-kamau',
        role: 'LECTURER',
        title: 'Finalize ICT 2101 continuous assessment marks',
        description: 'Verify CAT 1 & CAT 2 moderation entries for Nairobi Main Cohort.',
        dueAt: '2026-11-19',
        status: 'IN_PROGRESS',
        createdAt: now,
        updatedAt: now,
      },
    ],
    staffAuditLogs: [
      {
        id: 'sal-1',
        actorId: 'usr-principal-001',
        actorName: 'Dr. Samuel Karanja',
        actorRole: 'PRINCIPAL',
        action: 'POLICY_ISSUED',
        description: 'Issued TVETA Quality Assurance & Academic Calendar Charter 2026 (HCA/DOC/2026/000001).',
        departmentId: 'dept-principal',
        campusId: 'cmp-nairobi',
        isConfidential: false,
        createdAt: '2026-02-01T10:00:00.000Z',
      },
      {
        id: 'sal-2',
        actorId: 'usr-welfare',
        actorName: 'L. Wambui',
        actorRole: 'STUDENT_AFFAIRS',
        action: 'WELFARE_CASE_LOGGED',
        description: 'Recorded confidential student counselling assessment note (SWL-2026-04).',
        departmentId: 'dept-welfare',
        campusId: 'cmp-nairobi',
        isConfidential: true,
        confidentialScope: 'WELFARE_COUNSELLING',
        createdAt: '2026-02-10T11:05:00.000Z',
      },
    ],
    documentCategories: INITIAL_DOCUMENT_CATEGORIES.map((c) => ({ ...c, allowedMimeTypes: [...c.allowedMimeTypes] })),
    documents: [sampleDoc1, sampleDoc2, sampleDoc3],
    documentVersions: [
      {
        id: 'ver-seed-1',
        documentId: 'doc-seed-001',
        versionNumber: 1,
        title: sampleDoc1.title,
        subjectLine: sampleDoc1.subjectLine,
        bodyContent: sampleDoc1.bodyContent,
        metadataFields: sampleDoc1.metadataFields,
        editedById: sampleDoc1.createdById,
        editedByName: sampleDoc1.createdByName,
        changeNote: 'Initial approved edition',
        createdAt: sampleDoc1.createdAt,
      },
      {
        id: 'ver-seed-2',
        documentId: 'doc-seed-002',
        versionNumber: 1,
        title: sampleDoc2.title,
        subjectLine: sampleDoc2.subjectLine,
        bodyContent: sampleDoc2.bodyContent,
        metadataFields: sampleDoc2.metadataFields,
        editedById: sampleDoc2.createdById,
        editedByName: sampleDoc2.createdByName,
        changeNote: 'Initial confidential draft',
        createdAt: sampleDoc2.createdAt,
      },
      {
        id: 'ver-seed-3',
        documentId: 'doc-seed-003',
        versionNumber: 1,
        title: sampleDoc3.title,
        subjectLine: sampleDoc3.subjectLine,
        bodyContent: sampleDoc3.bodyContent,
        metadataFields: sampleDoc3.metadataFields,
        editedById: sampleDoc3.createdById,
        editedByName: sampleDoc3.createdByName,
        changeNote: 'Submitted for department review',
        createdAt: sampleDoc3.createdAt,
      },
    ],
    documentAttachments: [],
    documentPermissions: [],
    documentApprovals: [
      {
        id: 'app-seed-1',
        documentId: 'doc-seed-001',
        stepOrder: 1,
        reviewerId: 'usr-principal-001',
        reviewerName: 'Dr. Samuel Karanja',
        reviewerRole: 'PRINCIPAL',
        status: 'APPROVED',
        comment: 'Approved for institutional publication.',
        decidedAt: '2026-02-01T09:50:00.000Z',
        createdAt: '2026-01-29T10:00:00.000Z',
      },
      {
        id: 'app-seed-3',
        documentId: 'doc-seed-003',
        stepOrder: 1,
        reviewerId: 'usr-hod-001',
        reviewerName: 'Dr. Margaret Wambui',
        reviewerRole: 'HOD',
        status: 'PENDING',
        comment: null,
        decidedAt: null,
        createdAt: '2026-02-14T08:30:00.000Z',
      },
    ],
    documentComments: [
      {
        id: 'dcmt-seed-1',
        documentId: 'doc-seed-003',
        authorId: 'usr-hod-001',
        authorName: 'Dr. Margaret Wambui',
        authorRole: 'HOD',
        body: 'Confirm lab workstation count before final Examinations Office sign-off.',
        isInternal: true,
        createdAt: '2026-02-14T09:15:00.000Z',
      },
    ],
    documentRecipients: [],
    documentSignatures: [
      {
        id: 'sig-seed-1',
        documentId: 'doc-seed-001',
        signerId: 'usr-principal-001',
        signerName: 'Dr. Samuel Karanja',
        signerTitle: 'College Principal',
        signatureTitle: 'Authorized Institutional Signatory',
        signatureDigest: 'SIG-HCA-0001-94F2A8C1',
        signedAt: '2026-02-01T09:55:00.000Z',
      },
    ],
    documentTemplates: SEED_TEMPLATES,
    documentAuditLogs: [
      {
        id: 'daud-1',
        documentId: 'doc-seed-001',
        actorId: 'usr-principal-001',
        actorName: 'Dr. Samuel Karanja',
        actorRole: 'PRINCIPAL',
        action: 'DOCUMENT_ISSUED',
        detail: 'Issued official reference HCA/DOC/2026/000001 after independent approval and signature.',
        createdAt: '2026-02-01T10:00:00.000Z',
      },
      {
        id: 'daud-2',
        documentId: 'doc-seed-003',
        actorId: 'usr-lecturer-kamau',
        actorName: 'Eng. Peter Kamau Njoroge',
        actorRole: 'LECTURER',
        action: 'DOCUMENT_SUBMITTED',
        detail: 'Submitted practical exam schedule draft to HOD (Dr. Margaret Wambui).',
        createdAt: '2026-02-14T08:30:00.000Z',
      },
    ],
    documentRetentionPolicies: INITIAL_DOCUMENT_CATEGORIES.map((cat) => ({
      id: `ret-${cat.code.toLowerCase()}`,
      categoryCode: cat.code,
      moduleKey: cat.moduleKey,
      retentionDays: cat.retentionDays,
      actionAfterExpiry: cat.retentionDays >= 18250 ? ('ARCHIVE' as const) : ('REVIEW' as const),
      odpcBasis: cat.odpcBasis,
      active: cat.active,
      updatedById: 'usr-admin-001',
      updatedAt: now,
    })),
    documentRequests: [
      {
        id: 'dreq-seed-001',
        requestNumber: 'HCA/DREQ/2026/0001',
        targetUserId: 'acc-stu-001',
        targetUserName: 'Brian Kiprop Mutai',
        targetRegNo: 'HCA/STU/2026/0001',
        targetRole: 'STUDENT',
        requestedById: 'usr-reg-001',
        requestedByName: 'H. Oduor',
        requestedByRole: 'REGISTRAR',
        categoryCode: 'STUDENT_REGISTRATION_RECORD',
        moduleKey: 'STUDENT',
        title: 'Signed Trimester 2 Unit Registration Confirmation Form',
        instructions: 'Upload your signed Trimester 2 registration confirmation and national ID copy for academic registry audit.',
        dueDate: '2026-12-05',
        status: 'OPEN',
        fulfilledDocumentId: null,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'dreq-seed-002',
        requestNumber: 'HCA/DREQ/2026/0002',
        targetUserId: 'usr-lecturer-kamau',
        targetUserName: 'Eng. Peter Kamau Njoroge',
        targetRegNo: 'HCA/STAFF/2026/004',
        targetRole: 'LECTURER',
        requestedById: 'usr-hod-001',
        requestedByName: 'Dr. Margaret Wambui',
        requestedByRole: 'HOD',
        categoryCode: 'SCHEME_OF_WORK',
        moduleKey: 'LECTURER',
        title: 'Trimester 3 Scheme of Work — ICT 2101',
        instructions: 'Submit approved Scheme of Work prior to Week 1 lecture commencement.',
        dueDate: '2026-12-01',
        status: 'OPEN',
        fulfilledDocumentId: null,
        createdAt: now,
        updatedAt: now,
      },
    ],
    registrations: [
      {
        id: 'reg-seed-stu-001',
        registrationNumber: 'HCA/STU/2026/0001',
        category: 'STUDENT',
        subType: 'REGULAR_STUDENT',
        status: 'ACTIVATED',
        fullName: 'Brian Kiprop Mutai',
        email: 'bmutai@student.hitech.ac.ke',
        phone: '+254712345678',
        gender: 'Male',
        dateOfBirth: '2004-05-14',
        nationality: 'Kenyan',
        identificationNumberMasked: '****4821',
        identificationNumberHash: 'seed-hash-stu-001',
        identificationType: 'NATIONAL_ID',
        campusId: 'cmp-nairobi',
        campusName: 'Nairobi Main Campus',
        departmentId: 'dept-computing',
        departmentName: 'School of Computing & Informatics',
        userAccountId: 'acc-stu-001',
        accountStatus: 'CREATED',
        accountCreatedAt: '2026-01-14T10:00:00.000Z',
        collegeRecordId: 'stu-001',
        collegeRecordStatus: 'ENROLLED',
        portalAccessStatus: 'ACTIVATED',
        proposedRole: 'STUDENT',
        assignedRole: 'STUDENT',
        assignedPermissions: ['student.portal.access', 'student.units.register'],
        studentDetails: {
          programme: 'Diploma in Information Communication Technology',
          intake: 'January 2026 Intake',
          studyMode: 'FULL_TIME',
          previousInstitution: 'Kapsabet Boys High School',
          previousQualification: 'KCSE Certificate',
          previousGrade: 'B-',
          guardianName: 'Josephat Mutai',
          guardianPhone: '+254722111333',
          guardianEmail: 'jmutai@example.co.ke',
          guardianRelationship: 'Father',
          feeCategory: 'SELF_SPONSORED',
          sponsorshipReference: 'SELF-2026-001',
        },
        documents: [
          { docType: 'National ID Copy', fileName: 'brian_id.pdf', mimeType: 'application/pdf', sizeBytes: 245000, verified: true },
          { docType: 'KCSE Certificate', fileName: 'kcse_slip.pdf', mimeType: 'application/pdf', sizeBytes: 412000, verified: true },
        ],
        odpcConsentAccepted: true,
        odpcConsentTimestamp: '2026-01-13T09:15:00.000Z',
        duplicateFlag: false,
        duplicateNotes: null,
        reviewerComment: 'Verified against KNEC/KUCCPS admission bundle.',
        createdById: 'usr-adm-001',
        createdByName: 'Alice Mutua',
        createdByRole: 'ADMISSIONS_OFFICER',
        submittedAt: '2026-01-13T09:20:00.000Z',
        reviewedById: 'usr-reg-001',
        reviewedByName: 'H. Oduor',
        reviewedAt: '2026-01-14T09:50:00.000Z',
        approvedById: 'usr-reg-001',
        approvedByName: 'H. Oduor',
        approvedAt: '2026-01-14T10:00:00.000Z',
        activatedAt: '2026-01-15T08:00:00.000Z',
        createdAt: '2026-01-13T09:15:00.000Z',
        updatedAt: '2026-01-15T08:00:00.000Z',
      },
      {
        id: 'reg-seed-stu-002',
        registrationNumber: null,
        category: 'STUDENT',
        subType: 'REGULAR_STUDENT',
        status: 'SUBMITTED',
        fullName: 'Mercy Chelangat Too',
        email: 'mchelangat@applicant.hitech.ac.ke',
        phone: '+254723889900',
        gender: 'Female',
        dateOfBirth: '2005-09-21',
        nationality: 'Kenyan',
        identificationNumberMasked: '****9032',
        identificationNumberHash: 'seed-hash-stu-002',
        identificationType: 'NATIONAL_ID',
        campusId: 'cmp-westlands',
        campusName: 'Westlands Technology Park Campus',
        departmentId: 'dept-computing',
        departmentName: 'School of Computing & Informatics',
        userAccountId: null,
        accountStatus: 'NOT_CREATED',
        accountCreatedAt: null,
        collegeRecordId: null,
        collegeRecordStatus: 'PENDING_VERIFICATION',
        portalAccessStatus: 'INACTIVE',
        proposedRole: 'STUDENT',
        assignedRole: null,
        assignedPermissions: [],
        studentDetails: {
          programme: 'Diploma in Software Engineering & Cloud Systems',
          intake: 'September 2026 Intake',
          studyMode: 'FULL_TIME',
          previousInstitution: 'Moi Girls Eldoret',
          previousQualification: 'KCSE Certificate',
          previousGrade: 'B+',
          guardianName: 'Esther Too',
          guardianPhone: '+254733445566',
          guardianEmail: 'etoo@example.co.ke',
          guardianRelationship: 'Mother',
          feeCategory: 'HELB_LOAN',
          sponsorshipReference: 'HELB-2026-7712',
        },
        documents: [
          { docType: 'National ID Copy', fileName: 'mercy_id.pdf', mimeType: 'application/pdf', sizeBytes: 198000, verified: true },
          { docType: 'KCSE Certificate', fileName: 'mercy_kcse.pdf', mimeType: 'application/pdf', sizeBytes: 318000, verified: false },
        ],
        odpcConsentAccepted: true,
        odpcConsentTimestamp: '2026-02-12T10:15:00.000Z',
        duplicateFlag: false,
        duplicateNotes: null,
        reviewerComment: null,
        createdById: 'usr-adm-001',
        createdByName: 'Alice Mutua',
        createdByRole: 'ADMISSIONS_OFFICER',
        submittedAt: '2026-02-12T10:20:00.000Z',
        reviewedById: null,
        reviewedByName: null,
        reviewedAt: null,
        approvedById: null,
        approvedByName: null,
        approvedAt: null,
        activatedAt: null,
        createdAt: '2026-02-12T10:15:00.000Z',
        updatedAt: '2026-02-12T10:20:00.000Z',
      },
      {
        id: 'reg-seed-stf-001',
        registrationNumber: null,
        category: 'STAFF',
        subType: 'LECTURER',
        status: 'SUBMITTED',
        fullName: 'Dr. Dennis Omondi Otieno',
        email: 'domondi@hitech.ac.ke',
        phone: '+254719442211',
        gender: 'Male',
        dateOfBirth: '1988-03-11',
        nationality: 'Kenyan',
        identificationNumberMasked: '****3317',
        identificationNumberHash: 'seed-hash-stf-001',
        identificationType: 'NATIONAL_ID',
        campusId: 'cmp-nairobi',
        campusName: 'Nairobi Main Campus',
        departmentId: 'dept-computing',
        departmentName: 'School of Computing & Informatics',
        userAccountId: null,
        accountStatus: 'NOT_CREATED',
        accountCreatedAt: null,
        collegeRecordId: null,
        collegeRecordStatus: 'PENDING_VERIFICATION',
        portalAccessStatus: 'INACTIVE',
        proposedRole: 'LECTURER',
        assignedRole: null,
        assignedPermissions: [],
        staffDetails: {
          employeeType: 'LECTURER',
          jobTitle: 'Senior Lecturer in Cybersecurity',
          supervisorName: 'Dr. Margaret Wambui (HOD)',
          contractType: 'FIXED_TERM',
          startDate: '2026-09-01',
          endDate: '2029-08-31',
          highestQualification: 'PhD Computer Science',
          specialization: 'Network Forensics & Applied Cryptography',
          emergencyContactName: 'Lilian Otieno',
          emergencyContactPhone: '+254720554433',
          teachingUnitsRequested: ['SEC 3201 · Network Forensics'],
          compensationBandConfidential: 'Scale L4 (HR & Principal Only)',
        },
        documents: [
          { docType: 'Signed Appointment Letter', fileName: 'appointment_draft.pdf', mimeType: 'application/pdf', sizeBytes: 512000, verified: true },
          { docType: 'Academic Transcripts', fileName: 'phd_cert.pdf', mimeType: 'application/pdf', sizeBytes: 820000, verified: true },
        ],
        odpcConsentAccepted: true,
        odpcConsentTimestamp: '2026-02-13T11:00:00.000Z',
        duplicateFlag: false,
        duplicateNotes: null,
        reviewerComment: null,
        createdById: 'usr-hr-primary',
        createdByName: 'Beatrice Wanjiku Mwangi',
        createdByRole: 'HR',
        submittedAt: '2026-02-13T11:05:00.000Z',
        reviewedById: null,
        reviewedByName: null,
        reviewedAt: null,
        approvedById: null,
        approvedByName: null,
        approvedAt: null,
        activatedAt: null,
        createdAt: '2026-02-13T11:00:00.000Z',
        updatedAt: '2026-02-13T11:05:00.000Z',
      },
      {
        id: 'reg-seed-par-001',
        registrationNumber: 'HCA/PAR/2026/0001',
        category: 'PARENT',
        subType: 'GUARDIAN',
        status: 'INVITED',
        fullName: 'Josephat Mutai',
        email: 'jmutai@example.co.ke',
        phone: '+254722111333',
        gender: 'Male',
        dateOfBirth: '1976-08-03',
        nationality: 'Kenyan',
        identificationNumberMasked: '****7104',
        identificationNumberHash: 'seed-hash-par-001',
        identificationType: 'NATIONAL_ID',
        campusId: 'cmp-nairobi',
        campusName: 'Nairobi Main Campus',
        departmentId: 'dept-welfare',
        departmentName: 'Student Welfare & Campus Life',
        userAccountId: 'acc-par-001',
        accountStatus: 'CREATED',
        accountCreatedAt: '2026-02-05T14:00:00.000Z',
        collegeRecordId: 'par-001',
        collegeRecordStatus: 'ENROLLED',
        portalAccessStatus: 'INVITED',
        proposedRole: 'PARENT',
        assignedRole: 'PARENT',
        assignedPermissions: ['parent.portal.view_linked_student'],
        otherDetails: {
          linkedStudentNumber: 'HCA/STU/2026/0001',
          linkedStudentName: 'Brian Kiprop Mutai',
          relationshipToStudent: 'Father',
          relationshipVerified: true,
        },
        documents: [
          { docType: 'Guardian National ID', fileName: 'guardian_id.pdf', mimeType: 'application/pdf', sizeBytes: 185000, verified: true },
        ],
        odpcConsentAccepted: true,
        odpcConsentTimestamp: '2026-02-04T09:00:00.000Z',
        duplicateFlag: false,
        duplicateNotes: null,
        reviewerComment: 'Guardian relationship verified by Student Affairs.',
        createdById: 'usr-welfare',
        createdByName: 'L. Wambui',
        createdByRole: 'STUDENT_AFFAIRS',
        submittedAt: '2026-02-04T09:10:00.000Z',
        reviewedById: 'usr-reg-001',
        reviewedByName: 'H. Oduor',
        reviewedAt: '2026-02-05T13:55:00.000Z',
        approvedById: 'usr-reg-001',
        approvedByName: 'H. Oduor',
        approvedAt: '2026-02-05T14:00:00.000Z',
        activatedAt: null,
        createdAt: '2026-02-04T09:00:00.000Z',
        updatedAt: '2026-02-05T14:15:00.000Z',
      },
      {
        id: 'reg-seed-ctr-001',
        registrationNumber: 'HCA/CTR/2026/0001',
        category: 'CONTRACTOR',
        subType: 'IT_VENDOR',
        status: 'APPROVED',
        fullName: 'Samuel Mwangi (Apex Fiber Systems)',
        email: 'smwangi@apexfiber.co.ke',
        phone: '+254701998877',
        gender: 'Male',
        dateOfBirth: '1984-11-19',
        nationality: 'Kenyan',
        identificationNumberMasked: '****6219',
        identificationNumberHash: 'seed-hash-ctr-001',
        identificationType: 'NATIONAL_ID',
        campusId: 'cmp-westlands',
        campusName: 'Westlands Technology Park Campus',
        departmentId: 'dept-procurement',
        departmentName: 'Procurement & Tendering',
        userAccountId: 'acc-ctr-001',
        accountStatus: 'CREATED',
        accountCreatedAt: '2026-02-11T15:00:00.000Z',
        collegeRecordId: 'ctr-001',
        collegeRecordStatus: 'ENROLLED',
        portalAccessStatus: 'INACTIVE',
        proposedRole: 'CONTRACTOR',
        assignedRole: 'CONTRACTOR',
        assignedPermissions: ['contractor.workorders.view'],
        otherDetails: {
          organizationName: 'Apex Fiber Systems Ltd',
          contractOrMouRef: 'LPO-2026-0419',
          departmentSponsor: 'ICT Infrastructure & Help Desk',
          accessExpiryDate: '2026-12-31',
        },
        documents: [
          { docType: 'Signed SLA / Contract', fileName: 'apex_sla.pdf', mimeType: 'application/pdf', sizeBytes: 420000, verified: true },
        ],
        odpcConsentAccepted: true,
        odpcConsentTimestamp: '2026-02-10T08:00:00.000Z',
        duplicateFlag: false,
        duplicateNotes: null,
        reviewerComment: 'Approved with strict campus expiry date.',
        createdById: 'usr-proc-001',
        createdByName: 'E. Chebet',
        createdByRole: 'PROCUREMENT_OFFICER',
        submittedAt: '2026-02-10T08:30:00.000Z',
        reviewedById: 'usr-principal-001',
        reviewedByName: 'Dr. Samuel Karanja',
        reviewedAt: '2026-02-11T14:50:00.000Z',
        approvedById: 'usr-principal-001',
        approvedByName: 'Dr. Samuel Karanja',
        approvedAt: '2026-02-11T15:00:00.000Z',
        activatedAt: null,
        createdAt: '2026-02-10T08:00:00.000Z',
        updatedAt: '2026-02-11T15:00:00.000Z',
      },
      {
        id: 'reg-seed-gst-001',
        registrationNumber: null,
        category: 'GUEST',
        subType: 'EXTERNAL_EXAMINER',
        status: 'DRAFT',
        fullName: 'Prof. Esther Njeri Kariuki',
        email: 'ekariuki@external-board.org',
        phone: '+254734112233',
        gender: 'Female',
        dateOfBirth: '1970-06-12',
        nationality: 'Kenyan',
        identificationNumberMasked: '****5508',
        identificationNumberHash: 'seed-hash-gst-001',
        identificationType: 'NATIONAL_ID',
        campusId: 'cmp-nairobi',
        campusName: 'Nairobi Main Campus',
        departmentId: 'dept-reception',
        departmentName: 'Front Office & Client Services',
        userAccountId: null,
        accountStatus: 'NOT_CREATED',
        accountCreatedAt: null,
        collegeRecordId: null,
        collegeRecordStatus: 'UNENROLLED',
        portalAccessStatus: 'INACTIVE',
        proposedRole: 'GUEST',
        assignedRole: null,
        assignedPermissions: [],
        otherDetails: {
          hostStaffName: 'H. Oduor (Chief Academic Registrar)',
          visitPurpose: 'TVETA External Moderation Review',
          accessExpiryDate: '2026-11-30',
          visitorBadgeCode: 'GST-TEMP-204',
        },
        documents: [],
        odpcConsentAccepted: true,
        odpcConsentTimestamp: '2026-02-14T07:45:00.000Z',
        duplicateFlag: false,
        duplicateNotes: null,
        reviewerComment: null,
        createdById: 'usr-rec-001',
        createdByName: 'S. Akinyi',
        createdByRole: 'RECEPTIONIST',
        submittedAt: null,
        reviewedById: null,
        reviewedByName: null,
        reviewedAt: null,
        approvedById: null,
        approvedByName: null,
        approvedAt: null,
        activatedAt: null,
        createdAt: '2026-02-14T07:45:00.000Z',
        updatedAt: '2026-02-14T07:45:00.000Z',
      },
    ],
    activationInvitations: [
      {
        id: 'inv-seed-par-001',
        registrationId: 'reg-seed-par-001',
        email: 'jmutai@example.co.ke',
        fullName: 'Josephat Mutai',
        category: 'PARENT',
        assignedRole: 'PARENT',
        tokenHash: '1b8b4e386d4234a5d2219a7fd5e3e1c9f62f2c3f059c5b2b6b8d0c41e18a2a19',
        tokenHint: '****AR01',
        status: 'PENDING',
        sentById: 'usr-reg-001',
        sentByName: 'H. Oduor',
        expiresAt: '2027-12-31T23:59:59.000Z',
        usedAt: null,
        createdAt: '2026-02-05T14:15:00.000Z',
      },
    ],
    registrationAuditLogs: [
      {
        id: 'raud-1',
        registrationId: 'reg-seed-stu-001',
        actorId: 'usr-reg-001',
        actorName: 'H. Oduor',
        actorRole: 'REGISTRAR',
        action: 'REGISTRATION_APPROVED',
        category: 'STUDENT',
        detail: 'Approved student registration and allocated HCA/STU/2026/0001.',
        isConfidential: false,
        createdAt: '2026-01-14T10:00:00.000Z',
      },
      {
        id: 'raud-2',
        registrationId: 'reg-seed-par-001',
        actorId: 'usr-reg-001',
        actorName: 'H. Oduor',
        actorRole: 'REGISTRAR',
        action: 'INVITATION_SENT',
        category: 'PARENT',
        detail: 'Dispatched single-use portal activation invitation for parent HCA/PAR/2026/0001.',
        isConfidential: false,
        createdAt: '2026-02-05T14:15:00.000Z',
      },
      {
        id: 'raud-3',
        registrationId: 'reg-seed-stf-001',
        actorId: 'usr-hr-primary',
        actorName: 'Beatrice Wanjiku Mwangi',
        actorRole: 'HR',
        action: 'REGISTRATION_SUBMITTED',
        category: 'STAFF',
        detail: 'Submitted staff onboarding file for Dr. Dennis Omondi Otieno (awaiting independent Principal approval).',
        isConfidential: true,
        createdAt: '2026-02-13T11:05:00.000Z',
      },
    ],
    websiteDepartments: SEED_WEBSITE_DEPARTMENTS.map((d) => ({ ...d })),
    websiteStaffProfiles: SEED_WEBSITE_STAFF.map((s) => ({ ...s })),
    departmentStaffAssignments: SEED_DEPARTMENT_ASSIGNMENTS.map((a) => ({ ...a })),
    websiteAuditLogs: SEED_WEBSITE_AUDIT_LOGS.map((l) => ({ ...l })),
    admissionApplications: SEED_ADMISSION_APPLICATIONS.map((a) => ({ ...a })),
    newsletterSubscribers: [],
    cookieConsentAudits: [],
    ...createTeachingModuleSeed(),
    ...(() => {
      const eventsSeed = createEventsModuleSeed();
      return {
        collegeEvents: eventsSeed.collegeEvents,
        collegeEventSchedules: eventsSeed.collegeEventSchedules,
        collegeEventSpeakers: eventsSeed.collegeEventSpeakers,
        collegeEventRegistrations: eventsSeed.collegeEventRegistrations,
        collegeEventVenues: eventsSeed.collegeEventVenues,
        collegeEventPayments: eventsSeed.collegeEventPayments,
        collegeEventInvitations: eventsSeed.collegeEventInvitations,
        collegeEventFeedbacks: eventsSeed.collegeEventFeedbacks,
        collegeEventCertificates: eventsSeed.collegeEventCertificates,
        collegeEventMedia: eventsSeed.collegeEventMedia,
        collegeEventNotifications: eventsSeed.collegeEventNotifications,
        collegeEventAuditLogs: eventsSeed.collegeEventAuditLogs,
        eventSettings: eventsSeed.eventSettings,
        ...createSecureExamSeed(),
        ...createFinanceModuleSeed(),
        certificationState: createCertificationSeed(),
        ...createQrModuleSeed(),
      };
    })(),
  };
}

let cachedDb: PortalDatabase | null = null;

function ensureDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function hydrateDatabaseDefaults(loaded: Partial<PortalDatabase>): PortalDatabase {
  const seed = createSeedDatabase();
  const baseStaff = Array.isArray(loaded.staffAccounts) ? loaded.staffAccounts : seed.staffAccounts;
  const mergedStaff = baseStaff.map((acc) => {
    const rolePerms = ROLE_TO_STAFF_PERMISSIONS[acc.role] ?? [];
    const existingSet = new Set(acc.permissions || []);
    for (const perm of rolePerms) {
      if (perm !== 'teaching.evidence.view_restricted' || acc.role !== 'ADMIN') {
        existingSet.add(perm);
      }
    }
    const roleDocPerms = ROLE_DOCUMENT_PERMISSIONS[acc.role] ?? [];
    const existingDocSet = new Set(acc.documentPermissions || []);
    for (const docPerm of roleDocPerms) {
      existingDocSet.add(docPerm);
    }
    return {
      ...acc,
      permissions: Array.from(existingSet),
      documentPermissions: Array.from(existingDocSet),
    };
  });
  for (const sAcc of seed.staffAccounts) {
    if (!mergedStaff.some((m) => m.id === sAcc.id)) {
      mergedStaff.push(sAcc);
    }
  }
  return {
    ...seed,
    ...loaded,
    staffAccounts: mergedStaff,
    sequences: {
      ...seed.sequences,
      ...(loaded.sequences ?? {}),
      registrationSeq: {
        ...seed.sequences.registrationSeq,
        ...(loaded.sequences?.registrationSeq ?? {}),
      },
    },
    programmes: Array.isArray(loaded.programmes) ? loaded.programmes : seed.programmes,
    intakes: Array.isArray(loaded.intakes) ? loaded.intakes : seed.intakes,
    registrations: Array.isArray(loaded.registrations) ? loaded.registrations : seed.registrations,
    activationInvitations: Array.isArray(loaded.activationInvitations)
      ? loaded.activationInvitations
      : seed.activationInvitations,
    registrationAuditLogs: Array.isArray(loaded.registrationAuditLogs)
      ? loaded.registrationAuditLogs
      : seed.registrationAuditLogs,
    websiteDepartments: Array.isArray(loaded.websiteDepartments)
      ? loaded.websiteDepartments
      : seed.websiteDepartments,
    websiteStaffProfiles: Array.isArray(loaded.websiteStaffProfiles)
      ? loaded.websiteStaffProfiles
      : seed.websiteStaffProfiles,
    departmentStaffAssignments: Array.isArray(loaded.departmentStaffAssignments)
      ? loaded.departmentStaffAssignments
      : seed.departmentStaffAssignments,
    websiteAuditLogs: Array.isArray(loaded.websiteAuditLogs)
      ? loaded.websiteAuditLogs
      : seed.websiteAuditLogs,
    admissionApplications: Array.isArray(loaded.admissionApplications)
      ? loaded.admissionApplications
      : seed.admissionApplications,
    newsletterSubscribers: Array.isArray(loaded.newsletterSubscribers)
      ? loaded.newsletterSubscribers
      : seed.newsletterSubscribers,
    cookieConsentAudits: Array.isArray(loaded.cookieConsentAudits)
      ? loaded.cookieConsentAudits
      : seed.cookieConsentAudits,
    teachingTimetableSlots: Array.isArray(loaded.teachingTimetableSlots)
      ? loaded.teachingTimetableSlots
      : seed.teachingTimetableSlots,
    teachingDocuments: Array.isArray(loaded.teachingDocuments)
      ? loaded.teachingDocuments
      : seed.teachingDocuments,
    teachingDocumentVersions: Array.isArray(loaded.teachingDocumentVersions)
      ? loaded.teachingDocumentVersions
      : seed.teachingDocumentVersions,
    teachingDocumentApprovals: Array.isArray(loaded.teachingDocumentApprovals)
      ? loaded.teachingDocumentApprovals
      : seed.teachingDocumentApprovals,
    schemesOfWork: Array.isArray(loaded.schemesOfWork)
      ? loaded.schemesOfWork
      : seed.schemesOfWork,
    attendanceSessions: Array.isArray(loaded.attendanceSessions)
      ? loaded.attendanceSessions
      : seed.attendanceSessions,
    attendanceCorrections: Array.isArray(loaded.attendanceCorrections)
      ? loaded.attendanceCorrections
      : seed.attendanceCorrections,
    lessonDeliveryRecords: Array.isArray(loaded.lessonDeliveryRecords)
      ? loaded.lessonDeliveryRecords
      : seed.lessonDeliveryRecords,
    lessonObservations: Array.isArray(loaded.lessonObservations)
      ? loaded.lessonObservations
      : seed.lessonObservations,
    studentAbsenceCases: Array.isArray(loaded.studentAbsenceCases)
      ? loaded.studentAbsenceCases
      : seed.studentAbsenceCases,
    absenceExplanations: Array.isArray(loaded.absenceExplanations)
      ? loaded.absenceExplanations
      : seed.absenceExplanations,
    absenceEvidence: Array.isArray(loaded.absenceEvidence)
      ? loaded.absenceEvidence
      : seed.absenceEvidence,
    absenceReviews: Array.isArray(loaded.absenceReviews)
      ? loaded.absenceReviews
      : seed.absenceReviews,
    absenceEscalations: Array.isArray(loaded.absenceEscalations)
      ? loaded.absenceEscalations
      : seed.absenceEscalations,
    catchUpLessons: Array.isArray(loaded.catchUpLessons)
      ? loaded.catchUpLessons
      : seed.catchUpLessons,
    academicInterventions: Array.isArray(loaded.academicInterventions)
      ? loaded.academicInterventions
      : seed.academicInterventions,
    attendancePolicy: loaded.attendancePolicy
      ? { ...seed.attendancePolicy, ...loaded.attendancePolicy }
      : seed.attendancePolicy,
    attendanceAlerts: Array.isArray(loaded.attendanceAlerts)
      ? loaded.attendanceAlerts
      : seed.attendanceAlerts,
    teachingAuditLogs: Array.isArray(loaded.teachingAuditLogs)
      ? loaded.teachingAuditLogs
      : seed.teachingAuditLogs,
    collegeEvents: (Array.isArray(loaded.collegeEvents) ? loaded.collegeEvents : seed.collegeEvents).map(
      (ev, idx) => ({
        ...ev,
        eventCode: ev.eventCode || `HTE-2026-${String(idx + 1).padStart(3, '0')}`,
        endDate: ev.endDate || ev.eventDate,
        timezone: ev.timezone || 'Africa/Nairobi',
        isMultiDay: ev.isMultiDay ?? false,
        recurrencePattern: ev.recurrencePattern || ('NONE' as const),
        campus: ev.campus || 'Nairobi Main Campus',
        venueId: ev.venueId ?? null,
        building: ev.building ?? '',
        room: ev.room ?? '',
        mapsLink: ev.mapsLink ?? '',
        onlinePlatform: ev.onlinePlatform ?? '',
        accessibilityInfo: ev.accessibilityInfo ?? '',
        parkingInfo: ev.parkingInfo ?? '',
        showContactPhonePublicly: ev.showContactPhonePublicly ?? true,
        language: ev.language || 'English',
        tags: Array.isArray(ev.tags) ? ev.tags : [],
        visibility: ev.visibility || ('PUBLIC' as const),
        waitlistCapacity: ev.waitlistCapacity ?? 25,
        checkedOutCount: ev.checkedOutCount ?? 0,
        registrationOpenDate: ev.registrationOpenDate || ev.createdAt || '2026-01-01T08:00:00.000Z',
        studentFeeAmount: ev.studentFeeAmount ?? (ev.isPaid ? Math.round((ev.feeAmount || 0) * 0.5) : 0),
        reminderHours: Array.isArray(ev.reminderHours) ? ev.reminderHours : [24, 2],
        confirmationMessage: ev.confirmationMessage ?? '',
        certificateEnabled: ev.certificateEnabled ?? false,
        certificateType: ev.certificateType || 'Certificate of Participation',
        certificateMinAttendance: ev.certificateMinAttendance ?? true,
        feedbackEnabled: ev.feedbackEnabled ?? true,
      })
    ),
    collegeEventSchedules: (Array.isArray(loaded.collegeEventSchedules)
      ? loaded.collegeEventSchedules
      : seed.collegeEventSchedules
    ).map((sc) => ({
      ...sc,
      dayNumber: sc.dayNumber ?? 1,
    })),
    collegeEventSpeakers: (Array.isArray(loaded.collegeEventSpeakers)
      ? loaded.collegeEventSpeakers
      : seed.collegeEventSpeakers
    ).map((sp) => ({
      ...sp,
      speakerRole: sp.speakerRole || ('Guest Speaker' as const),
      confirmationStatus: sp.confirmationStatus || ('CONFIRMED' as const),
    })),
    collegeEventRegistrations: (Array.isArray(loaded.collegeEventRegistrations)
      ? loaded.collegeEventRegistrations
      : seed.collegeEventRegistrations
    ).map((reg) => ({
      ...reg,
      ticketType: reg.ticketType || 'General Admission',
      paymentStatus: reg.paymentStatus || ('PAID' as const),
      amountDue: reg.amountDue ?? 0,
      amountPaid: reg.amountPaid ?? 0,
      checkedOut: reg.checkedOut ?? false,
      checkedOutAt: reg.checkedOutAt ?? null,
      organiserNotes: reg.organiserNotes ?? '',
      certificateCode: reg.certificateCode ?? null,
    })),
    collegeEventVenues: Array.isArray(loaded.collegeEventVenues)
      ? loaded.collegeEventVenues
      : seed.collegeEventVenues,
    collegeEventPayments: Array.isArray(loaded.collegeEventPayments)
      ? loaded.collegeEventPayments
      : seed.collegeEventPayments,
    collegeEventInvitations: Array.isArray(loaded.collegeEventInvitations)
      ? loaded.collegeEventInvitations
      : seed.collegeEventInvitations,
    collegeEventFeedbacks: Array.isArray(loaded.collegeEventFeedbacks)
      ? loaded.collegeEventFeedbacks
      : seed.collegeEventFeedbacks,
    collegeEventCertificates: Array.isArray(loaded.collegeEventCertificates)
      ? loaded.collegeEventCertificates
      : seed.collegeEventCertificates,
    collegeEventMedia: Array.isArray(loaded.collegeEventMedia)
      ? loaded.collegeEventMedia
      : seed.collegeEventMedia,
    collegeEventNotifications: Array.isArray(loaded.collegeEventNotifications)
      ? loaded.collegeEventNotifications
      : seed.collegeEventNotifications,
    collegeEventAuditLogs: Array.isArray(loaded.collegeEventAuditLogs)
      ? loaded.collegeEventAuditLogs
      : seed.collegeEventAuditLogs,
    eventSettings: loaded.eventSettings
      ? { ...seed.eventSettings, ...loaded.eventSettings }
      : seed.eventSettings,
    secureExamDefinitions: Array.isArray(loaded.secureExamDefinitions)
      ? loaded.secureExamDefinitions
      : seed.secureExamDefinitions,
    secureExamSessions: Array.isArray(loaded.secureExamSessions)
      ? loaded.secureExamSessions
      : seed.secureExamSessions,
    secureExamEvents: Array.isArray(loaded.secureExamEvents)
      ? loaded.secureExamEvents
      : seed.secureExamEvents,
    secureExamIncidents: Array.isArray(loaded.secureExamIncidents)
      ? loaded.secureExamIncidents
      : seed.secureExamIncidents,
    secureExamAuditLogs: Array.isArray(loaded.secureExamAuditLogs)
      ? loaded.secureExamAuditLogs
      : seed.secureExamAuditLogs,
    secureExamMessages: Array.isArray(loaded.secureExamMessages)
      ? loaded.secureExamMessages
      : seed.secureExamMessages,
    financeStudentAccounts: Array.isArray(loaded.financeStudentAccounts)
      ? loaded.financeStudentAccounts
      : seed.financeStudentAccounts,
    financeLedgerCharges: Array.isArray(loaded.financeLedgerCharges)
      ? loaded.financeLedgerCharges
      : seed.financeLedgerCharges,
    financePayments: Array.isArray(loaded.financePayments)
      ? loaded.financePayments
      : seed.financePayments,
    mpesaTransactions: Array.isArray(loaded.mpesaTransactions)
      ? loaded.mpesaTransactions
      : seed.mpesaTransactions,
    financeReceipts: Array.isArray(loaded.financeReceipts)
      ? loaded.financeReceipts
      : seed.financeReceipts,
    financeFeeStructures: Array.isArray(loaded.financeFeeStructures)
      ? loaded.financeFeeStructures
      : seed.financeFeeStructures,
    financePaymentPlans: Array.isArray(loaded.financePaymentPlans)
      ? loaded.financePaymentPlans
      : seed.financePaymentPlans,
    financeClearances: Array.isArray(loaded.financeClearances)
      ? loaded.financeClearances
      : seed.financeClearances,
    financeRefundRequests: Array.isArray(loaded.financeRefundRequests)
      ? loaded.financeRefundRequests
      : seed.financeRefundRequests,
    financeAuditLogs: Array.isArray(loaded.financeAuditLogs)
      ? loaded.financeAuditLogs
      : seed.financeAuditLogs,
    documentCategories: Array.isArray(loaded.documentCategories) && loaded.documentCategories.length > 0
      ? loaded.documentCategories
      : seed.documentCategories,
    documentAttachments: Array.isArray(loaded.documentAttachments)
      ? loaded.documentAttachments
      : seed.documentAttachments,
    documentPermissions: Array.isArray(loaded.documentPermissions)
      ? loaded.documentPermissions
      : seed.documentPermissions,
    documentComments: Array.isArray(loaded.documentComments)
      ? loaded.documentComments
      : seed.documentComments,
    documentRetentionPolicies: Array.isArray(loaded.documentRetentionPolicies) && loaded.documentRetentionPolicies.length > 0
      ? loaded.documentRetentionPolicies
      : seed.documentRetentionPolicies,
    documentRequests: Array.isArray(loaded.documentRequests)
      ? loaded.documentRequests
      : seed.documentRequests,
    certificationState: loaded.certificationState
      ? {
          ...seed.certificationState,
          ...loaded.certificationState,
          sequences: {
            ...seed.certificationState.sequences,
            ...(loaded.certificationState.sequences ?? {}),
          },
        }
      : seed.certificationState,
    qrCodes: Array.isArray(loaded.qrCodes) ? loaded.qrCodes : seed.qrCodes,
    qrScanLogs: Array.isArray(loaded.qrScanLogs) ? loaded.qrScanLogs : seed.qrScanLogs,
  };
}

let postgresSyncHook: ((db: PortalDatabase) => Promise<void>) | null = null;
let syncChain: Promise<void> = Promise.resolve();
let suppressSyncHook = false;

function isTestRunnerEnvironment(): boolean {
  return (
    process.env.NODE_ENV === 'test' ||
    Boolean(process.env.NODE_TEST_CONTEXT) ||
    process.execArgv.some((arg) => arg.includes('test')) ||
    process.argv.some((arg) => arg.includes('--test') || /\.test\.[cm]?[jt]sx?$/i.test(arg))
  );
}

export function registerPostgresSyncHook(
  hook: (db: PortalDatabase) => Promise<void>
): void {
  postgresSyncHook = hook;
}

export function hydrateDbFromSnapshot(snapshot: Partial<PortalDatabase>): PortalDatabase {
  const hydrated = hydrateDatabaseDefaults(snapshot);
  suppressSyncHook = true;
  try {
    saveDb(hydrated);
  } finally {
    suppressSyncHook = false;
  }
  return hydrated;
}

export function getDb(): PortalDatabase {
  if (cachedDb) return cachedDb;
  ensureDir();
  if (fs.existsSync(DB_PATH)) {
    try {
      const raw = fs.readFileSync(DB_PATH, 'utf8');
      cachedDb = hydrateDatabaseDefaults(JSON.parse(raw) as Partial<PortalDatabase>);
      return cachedDb;
    } catch {
      // fallback to fresh seed if corrupted
    }
  }
  cachedDb = createSeedDatabase();
  saveDb(cachedDb);
  return cachedDb;
}

export function saveDb(db: PortalDatabase): void {
  ensureDir();
  cachedDb = db;
  const tmpPath = `${DB_PATH}.tmp.${process.pid}`;
  fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpPath, DB_PATH);

  if (!suppressSyncHook && postgresSyncHook && !isTestRunnerEnvironment()) {
    const hook = postgresSyncHook;
    const snapshotCopy = JSON.parse(JSON.stringify(db)) as PortalDatabase;
    syncChain = syncChain
      .then(() => hook(snapshotCopy))
      .catch((err) => {
        console.error('Background PostgreSQL sync error:', err);
      });
  }
}

/**
 * Atomic sequential generator — invoked exclusively at issuance/approval points.
 */
export function allocateDocumentReference(db: PortalDatabase): string {
  db.sequences.documentIssuedSeq += 1;
  const year = new Date().getFullYear();
  return `HCA/DOC/${year}/${String(db.sequences.documentIssuedSeq).padStart(6, '0')}`;
}

export function allocateStudentAdmissionNumber(db: PortalDatabase): string {
  db.sequences.studentSeq += 1;
  const year = new Date().getFullYear();
  return `HCA/STU/${year}/${String(db.sequences.studentSeq).padStart(3, '0')}`;
}

export function allocateEmployeeNumber(db: PortalDatabase): string {
  db.sequences.staffSeq += 1;
  const year = new Date().getFullYear();
  return `HCA/STAFF/${year}/${String(db.sequences.staffSeq).padStart(3, '0')}`;
}

/**
 * Atomic category-specific college registration number generator.
 * Invoked ONLY when a registration is approved / account created — never on draft!
 */
export function allocateRegistrationNumber(
  db: PortalDatabase,
  category: RegistrationCategory
): string {
  const current = db.sequences.registrationSeq[category] ?? 0;
  const next = current + 1;
  db.sequences.registrationSeq[category] = next;
  const year = new Date().getFullYear();
  const prefix = REGISTRATION_NUMBER_PREFIX[category];
  return `${prefix}/${year}/${String(next).padStart(4, '0')}`;
}

export function allocateEventRegistrationNumber(db: PortalDatabase): string {
  const current = db.sequences.eventRegSeq ?? 12;
  const next = current + 1;
  db.sequences.eventRegSeq = next;
  const year = new Date().getFullYear();
  return `HTE-EVT-${year}-${String(next).padStart(4, '0')}`;
}

export function allocateEventCode(db: PortalDatabase): string {
  const current = db.sequences.eventCodeSeq ?? 8;
  const next = current + 1;
  db.sequences.eventCodeSeq = next;
  const year = new Date().getFullYear();
  return `HTE-${year}-${String(next).padStart(3, '0')}`;
}

export function allocateCertificateNumber(db: PortalDatabase): string {
  const current = db.sequences.eventCertSeq ?? 2;
  const next = current + 1;
  db.sequences.eventCertSeq = next;
  const year = new Date().getFullYear();
  return `HTE-CERT-${year}-${String(next).padStart(4, '0')}`;
}

export function allocateFinanceReceiptNumber(db: PortalDatabase): string {
  const current = db.sequences.financeReceiptSeq ?? 2;
  const next = current + 1;
  db.sequences.financeReceiptSeq = next;
  const year = new Date().getFullYear();
  return `RCT-${year}-${String(next).padStart(4, '0')}`;
}

export function allocateDocumentRequestNumber(db: PortalDatabase): string {
  const current = db.sequences.documentRequestSeq ?? 2;
  const next = current + 1;
  db.sequences.documentRequestSeq = next;
  const year = new Date().getFullYear();
  return `HCA/DREQ/${year}/${String(next).padStart(4, '0')}`;
}



```

---

## `server/lib/pg-sync.ts`

```typescript
import crypto from 'node:crypto';
import { count, eq } from 'drizzle-orm';
import { db, isPostgresConfigured } from '../../src/db/index.ts';
import {
  academicPeriods,
  academicRegistrations,
  campuses,
  departments,
  documentAccessLogs,
  documentApprovals,
  documentAttachments,
  documentCategories,
  documentComments,
  documentPermissions,
  documentRequests,
  documentRetentionPolicies,
  documentShares,
  documentTemplates,
  documentVersions,
  documents,
  financeAuditLogs,
  financeClearances,
  financeFeeStructures,
  financeLedgerCharges,
  financePaymentPlans,
  financePayments,
  financeReceipts,
  financeRefundRequests,
  financeStudentAccounts,
  mpesaTransactions,
  notificationPreferences,
  notificationTemplates,
  notifications,
  platformFeatures,
  portalStateSnapshots,
  programmes,
  registrationNumberSequences,
  secureExamAuditLogs,
  secureExamDefinitions,
  secureExamIncidents,
  secureExamMessages,
  secureExamSecurityEvents,
  secureExamSessions,
  signatureAuditEvents,
  signatureRequests,
  documentSigners,
  signingAuthorities,
  signingCertificates,
  sprintBaselineTasks,
  studentEmergencyContacts,
  studentGuardians,
  studentProfiles,
  studentStatusHistory,
  users,
} from '../../src/db/schema.ts';
import {
  MASTER_FEATURES_84,
  SPRINT_1_BASELINE_TASKS,
} from '../../src/data/platformMasterBlueprint.ts';
import {
  getDb,
  hydrateDbFromSnapshot,
  registerPostgresSyncHook,
  type PortalDatabase,
} from '../data/store.ts';
import { hashPasswordScrypt } from './crypto.ts';

let seedPromise: Promise<void> | null = null;

// Seeded institutional credential hash used for newly seeded accounts in preview/dev
const DEFAULT_SEEDED_HASH = hashPasswordScrypt(
  process.env.SEED_DEFAULT_PASSWORD || 'Hitech@2026!'
);

function isTestEnvironment(): boolean {
  return (
    process.env.NODE_ENV === 'test' ||
    Boolean(process.env.NODE_TEST_CONTEXT) ||
    process.execArgv.some((arg) => arg.includes('test')) ||
    process.argv.some((arg) => arg.includes('--test') || /\.test\.[cm]?[jt]sx?$/i.test(arg))
  );
}

async function runSeed(): Promise<void> {
  if (!isPostgresConfigured() || isTestEnvironment()) return;

  const store = getDb();
  const [{ value: existingUserCount }] = await db.select({ value: count() }).from(users);

  if (Number(existingUserCount) === 0) {
    // 1. Sync Staff Accounts into PostgreSQL `users`
    if (store.staffAccounts.length > 0) {
      await db
        .insert(users)
        .values(
          store.staffAccounts.map((staff) => ({
            uid: staff.id,
            email: staff.email.toLowerCase(),
            registrationNumber: staff.employeeNumber,
            fullName: staff.fullName,
            primaryRole: staff.role,
            accountStatus: staff.status,
            passwordHash: DEFAULT_SEEDED_HASH,
            mustChangePassword: false,
            passwordChangedAt: new Date(),
            emailVerifiedAt: new Date(),
            emailVerificationRequired: false,
            requiresProfileCompletion: false,
            mfaEnabled: false,
            campusId: staff.campusId,
            departmentId: staff.departmentId,
          }))
        )
        .onConflictDoNothing();
    }

  // 2. Sync Student & Demo Users into PostgreSQL `users`
  const seededStudents = [
    {
      uid: 'acc-stu-001',
      email: 'bmutai@student.hitech.ac.ke',
      registrationNumber: 'HCA/STU/2026/0001',
      fullName: 'Brian Kiprop Mutai',
      campusId: 'cmp-nairobi',
      campusName: 'Nairobi Main Campus',
      departmentId: 'dept-computing',
      departmentName: 'School of Computing & Informatics',
      programmeId: 'prog-dict-l6',
      programmeName: 'Diploma in Information Communication Technology (Level 6)',
      intakeName: 'January 2026 Intake',
      status: 'ACTIVE',
      feeBalanceKes: 0,
      attendanceRatePct: 94,
      meanGradeLabel: 'Credit Distinction (76%)',
      phoneNumber: '+254712345678',
      gender: 'MALE',
      dob: '2004-05-14',
      guardianName: 'Josephat Mutai',
      guardianPhone: '+254722111333',
      guardianEmail: 'jmutai@example.co.ke',
      guardianRelationship: 'Father',
    },
    {
      uid: 'acc-stu-amina',
      email: 'awanjiku@student.hitech.ac.ke',
      registrationNumber: 'HCA/STU/2026/001',
      fullName: 'Amina Wanjiku Kamau',
      campusId: 'cmp-nairobi',
      campusName: 'Nairobi Main Campus',
      departmentId: 'dept-computing',
      departmentName: 'School of Computing & Informatics',
      programmeId: 'prog-dict-l6',
      programmeName: 'Diploma in Computer Science & ICT',
      intakeName: 'January 2026 Intake',
      status: 'ACTIVE',
      feeBalanceKes: 12500,
      attendanceRatePct: 96,
      meanGradeLabel: 'Distinction (81%)',
      phoneNumber: '+254711223344',
      gender: 'FEMALE',
      dob: '2004-08-22',
      guardianName: 'Grace Kamau',
      guardianPhone: '+254722445566',
      guardianEmail: 'gkamau@example.co.ke',
      guardianRelationship: 'Mother',
    },
    {
      uid: 'acc-stu-002',
      email: 'fomondi@student.hitech.ac.ke',
      registrationNumber: 'HCA/STU/2026/0002',
      fullName: 'Faith Akinyi Omondi',
      campusId: 'cmp-westlands',
      campusName: 'Westlands Technology Park Campus',
      departmentId: 'dept-computing',
      departmentName: 'School of Computing & Informatics',
      programmeId: 'prog-dse-l6',
      programmeName: 'Diploma in Software Engineering & Cloud Systems',
      intakeName: 'May 2026 Intake',
      status: 'ADMITTED',
      feeBalanceKes: 18500,
      attendanceRatePct: 89,
      meanGradeLabel: 'Pending Term 1',
      phoneNumber: '+254714556677',
      gender: 'FEMALE',
      dob: '2005-02-19',
      guardianName: 'George Omondi',
      guardianPhone: '+254720998877',
      guardianEmail: 'gomondi@example.co.ke',
      guardianRelationship: 'Father',
    },
    {
      uid: 'acc-stu-003',
      email: 'kkipchoge@student.hitech.ac.ke',
      registrationNumber: 'HCA/STU/2026/0003',
      fullName: 'Kelvin Kipchoge Ruto',
      campusId: 'cmp-mombasa',
      campusName: 'Mombasa Coastal Campus',
      departmentId: 'dept-registry',
      departmentName: 'Academic Registry & Student Records',
      programmeId: 'prog-dict-l6',
      programmeName: 'Certificate in Information Communication Technology',
      intakeName: 'January 2026 Intake',
      status: 'DEFERRED',
      feeBalanceKes: 4200,
      attendanceRatePct: 78,
      meanGradeLabel: 'Credit (68%)',
      phoneNumber: '+254718223399',
      gender: 'MALE',
      dob: '2003-11-04',
      guardianName: 'Esther Ruto',
      guardianPhone: '+254723112200',
      guardianEmail: 'eruto@example.co.ke',
      guardianRelationship: 'Mother',
    },
  ];

  for (const stu of seededStudents) {
    await db
      .insert(users)
      .values({
        uid: stu.uid,
        email: stu.email,
        registrationNumber: stu.registrationNumber,
        fullName: stu.fullName,
        primaryRole: 'STUDENT',
        accountStatus: 'ACTIVE',
        passwordHash: DEFAULT_SEEDED_HASH,
        mustChangePassword: false,
        passwordChangedAt: new Date(),
        emailVerifiedAt: new Date(),
        emailVerificationRequired: false,
        requiresProfileCompletion: false,
        mfaEnabled: false,
        campusId: stu.campusId,
        departmentId: stu.departmentId,
      })
      .onConflictDoNothing();

    const [userRow] = await db
      .select()
      .from(users)
      .where(eq(users.email, stu.email))
      .limit(1);

    if (userRow) {
      const profileId = `sis-${stu.uid}`;
      await db
        .insert(studentProfiles)
        .values({
          id: profileId,
          userId: userRow.id,
          admissionId: `adm-${stu.uid}`,
          registrationNumber: stu.registrationNumber,
          fullName: stu.fullName,
          email: stu.email,
          dateOfBirth: new Date(stu.dob),
          gender: stu.gender,
          nationality: 'Kenyan',
          phoneNumber: stu.phoneNumber,
          address: `${stu.campusName}, Kenya`,
          campusId: stu.campusId,
          campusName: stu.campusName,
          departmentId: stu.departmentId,
          departmentName: stu.departmentName,
          programmeId: stu.programmeId,
          programmeName: stu.programmeName,
          intakeName: stu.intakeName,
          studyMode: 'FULL_TIME',
          feeCategory: 'SELF_SPONSORED',
          feeBalanceKes: stu.feeBalanceKes,
          attendanceRatePct: stu.attendanceRatePct,
          meanGradeLabel: stu.meanGradeLabel,
          admissionDate: new Date('2026-01-12T08:00:00Z'),
          status: stu.status,
          profileCompleted: true,
        })
        .onConflictDoNothing();

      await db
        .insert(studentGuardians)
        .values({
          id: `grd-${stu.uid}`,
          studentId: profileId,
          fullName: stu.guardianName,
          relationship: stu.guardianRelationship,
          phoneNumber: stu.guardianPhone,
          email: stu.guardianEmail,
          isPrimary: true,
          portalAccess: true,
          consentRecordedAt: new Date('2026-01-12T08:00:00Z'),
        })
        .onConflictDoNothing();

      await db
        .insert(studentEmergencyContacts)
        .values({
          id: `emc-${stu.uid}`,
          studentId: profileId,
          fullName: stu.guardianName,
          relationship: stu.guardianRelationship,
          phoneNumber: stu.guardianPhone,
        })
        .onConflictDoNothing();

      await db
        .insert(studentStatusHistory)
        .values({
          id: `sth-${stu.uid}-init`,
          studentId: profileId,
          previousStatus: 'ADMITTED',
          newStatus: stu.status,
          reason: 'Initial academic enrolment verified by Academic Registry.',
          changedById: 'usr-reg-001',
          changedByName: 'H. Oduor',
          effectiveAt: new Date('2026-01-14T10:00:00Z'),
        })
        .onConflictDoNothing();
    }
  }

  // 3. Seed Registration Number Sequences
  await db
    .insert(registrationNumberSequences)
    .values([
      { category: 'STU', academicYear: 2026, lastSequence: 4 },
      { category: 'STAFF', academicYear: 2026, lastSequence: 22 },
      { category: 'PAR', academicYear: 2026, lastSequence: 2 },
      { category: 'ALU', academicYear: 2026, lastSequence: 1 },
    ])
    .onConflictDoNothing();

  // 4. Sync activated registrations from JSON store
    for (const reg of store.registrations) {
      if (reg.status === 'ACTIVATED' && reg.passwordHash) {
        await db
          .insert(users)
          .values({
            uid: reg.userAccountId ?? reg.id,
            email: reg.email.toLowerCase(),
            registrationNumber: reg.registrationNumber,
            fullName: reg.fullName,
            primaryRole: reg.assignedRole ?? reg.proposedRole,
            accountStatus: reg.portalAccessStatus === 'SUSPENDED' ? 'SUSPENDED' : 'ACTIVE',
            passwordHash: reg.passwordHash,
            mustChangePassword: Boolean(reg.mustChangePasswordOnFirstLogin),
            emailVerifiedAt: null,
            emailVerificationRequired: true,
            requiresProfileCompletion: Boolean(reg.mustCompleteProfileOnFirstLogin),
            campusId: reg.campusId,
            departmentId: reg.departmentId,
          })
          .onConflictDoNothing();
      }
    }
  }

  // 5. Seed Notification Templates & Initial Notifications
  const [{ value: tplCount }] = await db.select({ value: count() }).from(notificationTemplates);
  if (Number(tplCount) === 0) {
    await db
      .insert(notificationTemplates)
      .values([
        {
          id: 'ntpl-sec-login',
          code: 'SECURITY_LOGIN_ALERT',
          category: 'SECURITY',
          titleTemplate: 'New portal sign-in detected',
          bodyTemplate: 'A sign-in to your HI-TECH College account occurred from {{device}}.',
          channels: ['IN_APP', 'EMAIL'],
          mandatory: true,
        },
        {
          id: 'ntpl-acad-reg',
          code: 'ACADEMIC_REGISTRATION_APPROVED',
          category: 'ACADEMIC',
          titleTemplate: 'Academic registration confirmed',
          bodyTemplate: 'Your unit registration for {{term}} has been verified by the Registrar.',
          channels: ['IN_APP', 'EMAIL'],
          mandatory: false,
        },
        {
          id: 'ntpl-doc-sign',
          code: 'DOCUMENT_SIGNATURE_REQUIRED',
          category: 'DOCUMENT',
          titleTemplate: 'Document awaiting your digital signature',
          bodyTemplate: '{{documentTitle}} requires your institutional sign-off.',
          channels: ['IN_APP', 'EMAIL', 'PUSH'],
          mandatory: false,
        },
        {
          id: 'ntpl-fin-clear',
          code: 'FINANCE_FEE_CLEARANCE',
          category: 'FINANCE',
          titleTemplate: 'Fee receipt & clearance posted',
          bodyTemplate: 'Your M-Pesa/Bank tuition receipt {{receiptNo}} has been reconciled.',
          channels: ['IN_APP', 'EMAIL', 'SMS'],
          mandatory: false,
        },
      ])
      .onConflictDoNothing();
  }

  const [{ value: notifCount }] = await db.select({ value: count() }).from(notifications);
  if (Number(notifCount) === 0) {
    const [adminUser] = await db
      .select()
      .from(users)
      .where(eq(users.email, 'admin@hitech.ac.ke'))
      .limit(1);
    const [principalUser] = await db
      .select()
      .from(users)
      .where(eq(users.email, 'principal@hitech.ac.ke'))
      .limit(1);
    const [registrarUser] = await db
      .select()
      .from(users)
      .where(eq(users.email, 'registrar@hitech.ac.ke'))
      .limit(1);

    const initialNotifs: Array<typeof notifications.$inferInsert> = [];
    if (adminUser) {
      initialNotifs.push(
        {
          id: 'notif-seed-admin-1',
          recipientUserId: adminUser.id,
          category: 'SECURITY',
          priority: 'HIGH',
          title: 'Privileged MFA Policy Active',
          message:
            'Multi-Factor Authentication (TOTP + backup recovery codes) is available in Account Security for Administrator, Principal, Registrar, and Finance roles.',
          actionUrl: '/staff/security',
          senderName: 'Information Security Office',
        },
        {
          id: 'notif-seed-admin-2',
          recipientUserId: adminUser.id,
          category: 'DOCUMENT',
          priority: 'NORMAL',
          title: 'Signing Authority Certificate Active',
          message:
            'HI-TECH College Institutional Root CA certificate CA-2026-001 is active for digital document signing.',
          actionUrl: '/staff/signatures',
          senderName: 'Institutional Document Governance',
        }
      );
      await db
        .insert(notificationPreferences)
        .values([
          { userId: adminUser.id, category: 'SECURITY', inAppEnabled: true, emailEnabled: true, smsEnabled: false, pushEnabled: true },
          { userId: adminUser.id, category: 'ACADEMIC', inAppEnabled: true, emailEnabled: true, smsEnabled: false, pushEnabled: true },
          { userId: adminUser.id, category: 'DOCUMENT', inAppEnabled: true, emailEnabled: true, smsEnabled: false, pushEnabled: true },
          { userId: adminUser.id, category: 'FINANCE', inAppEnabled: true, emailEnabled: true, smsEnabled: false, pushEnabled: false },
        ])
        .onConflictDoNothing();
    }
    if (principalUser) {
      initialNotifs.push({
        id: 'notif-seed-prn-1',
        recipientUserId: principalUser.id,
        category: 'DOCUMENT',
        priority: 'HIGH',
        title: 'Digital Signature Request Pending Review',
        message: 'Academic Board Charter 2026 Addendum is awaiting institutional approval signature.',
        actionUrl: '/staff/signatures',
        senderName: 'Academic Registry',
      });
    }
    if (registrarUser) {
      initialNotifs.push({
        id: 'notif-seed-reg-1',
        recipientUserId: registrarUser.id,
        category: 'ACADEMIC',
        priority: 'NORMAL',
        title: 'SIS Student Records Synchronized',
        message: '4 student master profiles and enrolment checklists are ready in Student Information System.',
        actionUrl: '/staff/sis',
        senderName: 'Student Information System',
      });
    }
    if (initialNotifs.length > 0) {
      await db.insert(notifications).values(initialNotifs).onConflictDoNothing();
    }
  }

  // 6. Seed Signing Authorities, Root Certificate & Initial Signature Request
  const [{ value: certCount }] = await db.select({ value: count() }).from(signingCertificates);
  if (Number(certCount) === 0) {
    const fingerprint = crypto
      .createHash('sha256')
      .update('HI-TECH-COLLEGE-ROOT-CA-2026')
      .digest('hex')
      .toUpperCase();
    await db
      .insert(signingCertificates)
      .values({
        id: 'cert-hca-2026-001',
        serialNumber: 'HCA-CA-2026-0001',
        subjectName: 'HI-TECH College Institutional Signatory Authority',
        issuerName: 'HI-TECH College Institutional Root CA',
        fingerprintSha256: fingerprint,
        status: 'ACTIVE',
        expiresAt: new Date('2028-12-31T23:59:59Z'),
      })
      .onConflictDoNothing();
  }

  const [{ value: authCount }] = await db.select({ value: count() }).from(signingAuthorities);
  if (Number(authCount) === 0) {
    await db
      .insert(signingAuthorities)
      .values([
        {
          id: 'sauth-principal',
          staffId: 'usr-principal-001',
          fullName: 'Dr. Samuel Karanja',
          roleTitle: 'College Principal',
          departmentName: 'Office of the Principal',
          authorizedCategories: ['INSTITUTIONAL_POLICY', 'EMPLOYMENT_CONTRACT', 'TRANSCRIPT_CERTIFICATE', 'OFFICIAL_MEMO'],
          maxApprovalLevel: 'EXECUTIVE',
          active: true,
        },
        {
          id: 'sauth-registrar',
          staffId: 'usr-reg-001',
          fullName: 'H. Oduor',
          roleTitle: 'Chief Academic Registrar',
          departmentName: 'Academic Registry & Student Records',
          authorizedCategories: ['ADMISSION_LETTER', 'TRANSCRIPT_CERTIFICATE', 'OFFICIAL_MEMO'],
          maxApprovalLevel: 'INSTITUTIONAL',
          active: true,
        },
        {
          id: 'sauth-finance',
          staffId: 'usr-fin-001',
          fullName: 'D. Kiprop',
          roleTitle: 'Senior Finance Officer',
          departmentName: 'Finance & Accounts',
          authorizedCategories: ['FEE_STATEMENT', 'OFFICIAL_MEMO'],
          maxApprovalLevel: 'FINANCIAL',
          active: true,
        },
        {
          id: 'sauth-hr',
          staffId: 'usr-hr-primary',
          fullName: 'Beatrice Wanjiku Mwangi',
          roleTitle: 'Human Resources Officer',
          departmentName: 'Human Resources & Administration',
          authorizedCategories: ['EMPLOYMENT_CONTRACT', 'OFFICIAL_MEMO'],
          maxApprovalLevel: 'DEPARTMENTAL',
          active: true,
        },
      ])
      .onConflictDoNothing();
  }

  const [{ value: sigReqCount }] = await db.select({ value: count() }).from(signatureRequests);
  if (Number(sigReqCount) === 0) {
    const reqId = 'sreq-seed-001';
    const checksum = crypto
      .createHash('sha256')
      .update('doc-seed-003:v1:computing-exam-schedule')
      .digest('hex');

    await db
      .insert(signatureRequests)
      .values({
        id: reqId,
        documentId: 'doc-seed-003',
        documentTitle: 'Trimester 2 Computing Lab Examination Schedule Draft',
        documentReference: 'HCA/EXM/2026/DRAFT-03',
        versionNumber: 1,
        versionChecksumSha256: checksum,
        signingMode: 'SEQUENTIAL',
        status: 'PENDING',
        verificationCode: 'HCA-SIG-9A41C7E2',
        requestedById: 'usr-lecturer-kamau',
        requestedByName: 'Eng. Peter Kamau Njoroge',
        notes: 'Sequential sign-off required by Chief Academic Registrar and College Principal prior to student publication.',
      })
      .onConflictDoNothing();

    await db
      .insert(documentSigners)
      .values([
        {
          id: 'dsgn-seed-1',
          requestId: reqId,
          stepOrder: 1,
          signerStaffId: 'usr-reg-001',
          signerName: 'H. Oduor',
          signerRole: 'REGISTRAR',
          signerTitle: 'Chief Academic Registrar',
          status: 'PENDING',
        },
        {
          id: 'dsgn-seed-2',
          requestId: reqId,
          stepOrder: 2,
          signerStaffId: 'usr-principal-001',
          signerName: 'Dr. Samuel Karanja',
          signerRole: 'PRINCIPAL',
          signerTitle: 'College Principal',
          status: 'PENDING',
        },
      ])
      .onConflictDoNothing();

    await db
      .insert(signatureAuditEvents)
      .values({
        id: 'saud-seed-1',
        requestId: reqId,
        actorId: 'usr-lecturer-kamau',
        actorName: 'Eng. Peter Kamau Njoroge',
        eventType: 'REQUEST_CREATED',
        detail: `Initiated sequential signing chain pinned to SHA-256 ${checksum.slice(0, 12)}...`,
      })
      .onConflictDoNothing();
  }

  // 7. Seed Institutional Academic Structure (Campuses, Departments, Programmes, Periods, Academic Registrations)
  const [{ value: campusCount }] = await db.select({ value: count() }).from(campuses);
  if (Number(campusCount) === 0) {
    await db
      .insert(campuses)
      .values([
        {
          id: 'cmp-nairobi',
          code: 'NBO',
          name: 'Nairobi Main Campus',
          address: 'Tom Mboya Street, Hi-Tech Plaza, Nairobi CBD',
          phone: '+254 720 100 200',
          email: 'nairobi@hitech.ac.ke',
          isMain: true,
          active: true,
        },
        {
          id: 'cmp-westlands',
          code: 'WST',
          name: 'Westlands Technology Park Campus',
          address: 'Waiyaki Way Innovation Centre, Westlands, Nairobi',
          phone: '+254 720 100 201',
          email: 'westlands@hitech.ac.ke',
          isMain: false,
          active: true,
        },
        {
          id: 'cmp-mombasa',
          code: 'MBA',
          name: 'Mombasa Coastal Campus',
          address: 'Moi Avenue Meridian Complex, Mombasa',
          phone: '+254 720 100 202',
          email: 'mombasa@hitech.ac.ke',
          isMain: false,
          active: true,
        },
      ])
      .onConflictDoNothing();
  }

  const [{ value: deptCount }] = await db.select({ value: count() }).from(departments);
  if (Number(deptCount) === 0) {
    await db
      .insert(departments)
      .values([
        {
          id: 'dept-computing',
          code: 'SCI',
          name: 'School of Computing & Informatics',
          facultyName: 'Faculty of Applied Computing & AI',
          campusId: 'cmp-nairobi',
          hodName: 'Eng. Peter Kamau Njoroge',
          active: true,
        },
        {
          id: 'dept-engineering',
          code: 'ENG',
          name: 'School of Electrical & Robotics Engineering',
          facultyName: 'Faculty of Applied Technology',
          campusId: 'cmp-westlands',
          hodName: 'Eng. Mercy Wambui',
          active: true,
        },
        {
          id: 'dept-business',
          code: 'BUS',
          name: 'School of Business & Accounting',
          facultyName: 'Faculty of Management Sciences',
          campusId: 'cmp-nairobi',
          hodName: 'CPA John Mutiso',
          active: true,
        },
        {
          id: 'dept-registry',
          code: 'REG',
          name: 'Academic Registry & Student Records',
          facultyName: 'Central Academic Administration',
          campusId: 'cmp-mombasa',
          hodName: 'H. Oduor',
          active: true,
        },
      ])
      .onConflictDoNothing();
  }

  const [{ value: progCount }] = await db.select({ value: count() }).from(programmes);
  if (Number(progCount) === 0) {
    await db
      .insert(programmes)
      .values([
        {
          id: 'prog-dict-l6',
          code: 'DICT-L6',
          title: 'Diploma in Information Communication Technology (Level 6)',
          level: 'DIPLOMA',
          examBody: 'CDACC',
          departmentId: 'dept-computing',
          durationSemesters: 6,
          tuitionPerSemesterKes: 28500,
          tvetaApproved: true,
          active: true,
        },
        {
          id: 'prog-dse-l6',
          code: 'DSE-L6',
          title: 'Diploma in Software Engineering & Cloud Systems',
          level: 'DIPLOMA',
          examBody: 'CDACC',
          departmentId: 'dept-computing',
          durationSemesters: 6,
          tuitionPerSemesterKes: 32000,
          tvetaApproved: true,
          active: true,
        },
        {
          id: 'prog-cict-l5',
          code: 'CICT-L5',
          title: 'Certificate in Information Communication Technology (Level 5)',
          level: 'CERTIFICATE',
          examBody: 'KNEC',
          departmentId: 'dept-computing',
          durationSemesters: 4,
          tuitionPerSemesterKes: 22500,
          tvetaApproved: true,
          active: true,
        },
        {
          id: 'prog-dbm-l6',
          code: 'DBM-L6',
          title: 'Diploma in Business Management & Entrepreneurship',
          level: 'DIPLOMA',
          examBody: 'KNEC',
          departmentId: 'dept-business',
          durationSemesters: 6,
          tuitionPerSemesterKes: 25000,
          tvetaApproved: true,
          active: true,
        },
        {
          id: 'prog-cpa',
          code: 'CPA-SEC',
          title: 'Certified Public Accountants (CPA Sections 1–6)',
          level: 'PROFESSIONAL',
          examBody: 'KASNEB',
          departmentId: 'dept-business',
          durationSemesters: 6,
          tuitionPerSemesterKes: 26500,
          tvetaApproved: true,
          active: true,
        },
      ])
      .onConflictDoNothing();
  }

  const [{ value: periodCount }] = await db.select({ value: count() }).from(academicPeriods);
  if (Number(periodCount) === 0) {
    await db
      .insert(academicPeriods)
      .values([
        {
          id: 'term-2026-jan',
          academicYear: '2026',
          semesterName: 'Trimester 1 (Jan–Apr 2026)',
          intakeCode: '2026-JAN',
          startDate: new Date('2026-01-12T00:00:00Z'),
          endDate: new Date('2026-04-24T23:59:59Z'),
          registrationOpen: false,
          isCurrent: false,
          status: 'CLOSED',
        },
        {
          id: 'term-2026-may',
          academicYear: '2026',
          semesterName: 'Trimester 2 (May–Aug 2026)',
          intakeCode: '2026-MAY',
          startDate: new Date('2026-05-04T00:00:00Z'),
          endDate: new Date('2026-08-21T23:59:59Z'),
          registrationOpen: true,
          isCurrent: true,
          status: 'ACTIVE',
        },
        {
          id: 'term-2026-sep',
          academicYear: '2026',
          semesterName: 'Trimester 3 (Sep–Dec 2026)',
          intakeCode: '2026-SEP',
          startDate: new Date('2026-09-07T00:00:00Z'),
          endDate: new Date('2026-12-18T23:59:59Z'),
          registrationOpen: true,
          isCurrent: false,
          status: 'UPCOMING',
        },
      ])
      .onConflictDoNothing();
  }

  const [{ value: acadRegCount }] = await db.select({ value: count() }).from(academicRegistrations);
  if (Number(acadRegCount) === 0) {
    await db
      .insert(academicRegistrations)
      .values([
        {
          id: 'areg-seed-001',
          studentProfileId: 'sis-acc-stu-001',
          academicPeriodId: 'term-2026-may',
          unitsJson: [
            { code: 'ICT-201', title: 'Database Systems & PostgreSQL Administration', credits: 4 },
            { code: 'ICT-204', title: 'Web Systems Engineering & REST APIs', credits: 4 },
            { code: 'ICT-207', title: 'Systems Analysis & Software Architecture', credits: 3 },
          ],
          totalCredits: 11,
          feeThresholdCleared: true,
          approvalStatus: 'APPROVED',
          approvedByName: 'H. Oduor',
        },
        {
          id: 'areg-seed-002',
          studentProfileId: 'sis-acc-stu-amina',
          academicPeriodId: 'term-2026-may',
          unitsJson: [
            { code: 'ICT-201', title: 'Database Systems & PostgreSQL Administration', credits: 4 },
            { code: 'ICT-204', title: 'Web Systems Engineering & REST APIs', credits: 4 },
            { code: 'ICT-209', title: 'Applied Cybersecurity & Network Defense', credits: 4 },
          ],
          totalCredits: 12,
          feeThresholdCleared: true,
          approvalStatus: 'APPROVED',
          approvedByName: 'H. Oduor',
        },
      ])
      .onConflictDoNothing();
  }

  // 8. Seed Central Feature Register (84 Modules) & Sprint 1 Baseline Checklist (10 Items)
  const [{ value: featCount }] = await db.select({ value: count() }).from(platformFeatures);
  if (Number(featCount) === 0) {
    await db
      .insert(platformFeatures)
      .values(
        MASTER_FEATURES_84.map((f) => ({
          featureId: f.featureId,
          moduleNumber: f.moduleNumber,
          systemCode: f.systemCode,
          systemName: f.systemName,
          moduleName: f.moduleName,
          description: f.description,
          priority: f.priority,
          status: f.status,
          backendStatus: f.backendStatus,
          databaseStatus: f.databaseStatus,
          frontendStatus: f.frontendStatus,
          testStatus: f.testStatus,
          dependencies: f.dependencies,
          assignedOwner: f.assignedOwner,
          acceptanceCriteria: f.acceptanceCriteria,
          releaseVersion: f.releaseVersion,
          portalPath: f.portalPath,
        }))
      )
      .onConflictDoNothing();
  } else {
    const feat16 = MASTER_FEATURES_84.find((f) => f.featureId === 'FEAT-016');
    if (feat16) {
      await db
        .update(platformFeatures)
        .set({
          status: feat16.status,
          backendStatus: feat16.backendStatus,
          databaseStatus: feat16.databaseStatus,
          frontendStatus: feat16.frontendStatus,
          testStatus: feat16.testStatus,
          updatedAt: new Date(),
        })
        .where(eq(platformFeatures.featureId, 'FEAT-016'));
    }
  }

  const [{ value: sprintCount }] = await db.select({ value: count() }).from(sprintBaselineTasks);
  if (Number(sprintCount) === 0) {
    await db
      .insert(sprintBaselineTasks)
      .values(
        SPRINT_1_BASELINE_TASKS.map((t) => ({
          id: t.id,
          sprintCode: t.sprintCode,
          orderIndex: t.orderIndex,
          title: t.title,
          category: t.category,
          completed: t.completed,
          evidenceSummary: t.evidenceSummary,
          verifiedBy: t.verifiedBy,
          completedAt: t.completed ? new Date() : null,
        }))
      )
      .onConflictDoNothing();
  }

  // 9. Hydrate or Seed Unified Portal Snapshot + Relational Finance & Secure Exam Tables
  const isTestEnv =
    process.env.NODE_ENV === 'test' ||
    process.execArgv.some((arg) => arg.includes('test')) ||
    process.argv.some((arg) => arg.includes('--test'));

  if (!isTestEnv) {
    const existingSnapshot = await db
      .select()
      .from(portalStateSnapshots)
      .where(eq(portalStateSnapshots.snapshotKey, 'primary'))
      .limit(1);

    if (existingSnapshot[0]?.payload) {
      hydrateDbFromSnapshot(existingSnapshot[0].payload as Partial<PortalDatabase>);
    } else {
      await syncPortalStoreToPostgres(getDb());
    }

    registerPostgresSyncHook(syncPortalStoreToPostgres);
  }
}

export async function syncPortalStoreToPostgres(storeData: PortalDatabase): Promise<void> {
  if (!isPostgresConfigured()) return;

  try {
    await db
      .insert(portalStateSnapshots)
      .values({
        snapshotKey: 'primary',
        payload: storeData as unknown as Record<string, unknown>,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: portalStateSnapshots.snapshotKey,
        set: {
          payload: storeData as unknown as Record<string, unknown>,
          updatedAt: new Date(),
        },
      });

    for (const acc of storeData.financeStudentAccounts) {
      await db
        .insert(financeStudentAccounts)
        .values({
          studentId: acc.studentId,
          studentRegNo: acc.studentRegNo,
          studentName: acc.studentName,
          programme: acc.programme,
          academicYear: acc.academicYear,
          termLabel: acc.termLabel,
          totalFees: acc.totalFees,
          nextInstalmentAmount: acc.nextInstalmentAmount,
          nextInstalmentDueDate: acc.nextInstalmentDueDate,
          sponsorshipStatus: acc.sponsorshipStatus,
          updatedAt: acc.updatedAt,
        })
        .onConflictDoUpdate({
          target: financeStudentAccounts.studentId,
          set: {
            studentName: acc.studentName,
            programme: acc.programme,
            totalFees: acc.totalFees,
            nextInstalmentAmount: acc.nextInstalmentAmount,
            nextInstalmentDueDate: acc.nextInstalmentDueDate,
            sponsorshipStatus: acc.sponsorshipStatus,
            updatedAt: acc.updatedAt,
          },
        });
    }

    for (const chg of storeData.financeLedgerCharges) {
      await db
        .insert(financeLedgerCharges)
        .values(chg)
        .onConflictDoNothing();
    }

    for (const pay of storeData.financePayments) {
      await db
        .insert(financePayments)
        .values({
          id: pay.id,
          studentId: pay.studentId,
          studentRegNo: pay.studentRegNo,
          studentName: pay.studentName,
          method: pay.method,
          channelLabel: pay.channelLabel,
          referenceNumber: pay.referenceNumber,
          idempotencyKey: pay.idempotencyKey ?? null,
          phoneNumber: pay.phoneNumber ?? null,
          bankName: pay.bankName ?? null,
          amount: pay.amount,
          status: pay.status,
          description: pay.description,
          receiptId: pay.receiptId ?? null,
          receiptNumber: pay.receiptNumber ?? null,
          failureReason: pay.failureReason ?? null,
          verifiedById: pay.verifiedById ?? null,
          verifiedByName: pay.verifiedByName ?? null,
          createdAt: pay.createdAt,
          updatedAt: pay.updatedAt,
          paidAt: pay.paidAt ?? null,
        })
        .onConflictDoUpdate({
          target: financePayments.id,
          set: {
            referenceNumber: pay.referenceNumber,
            status: pay.status,
            receiptId: pay.receiptId ?? null,
            receiptNumber: pay.receiptNumber ?? null,
            failureReason: pay.failureReason ?? null,
            verifiedById: pay.verifiedById ?? null,
            verifiedByName: pay.verifiedByName ?? null,
            updatedAt: pay.updatedAt,
            paidAt: pay.paidAt ?? null,
          },
        });
    }

    for (const tx of storeData.mpesaTransactions) {
      await db
        .insert(mpesaTransactions)
        .values({
          id: tx.id,
          paymentId: tx.paymentId,
          studentId: tx.studentId,
          studentRegNo: tx.studentRegNo,
          phoneNumber: tx.phoneNumber,
          amount: tx.amount,
          accountReference: tx.accountReference,
          transactionDesc: tx.transactionDesc,
          merchantRequestId: tx.merchantRequestId,
          checkoutRequestId: tx.checkoutRequestId,
          mpesaReceiptNumber: tx.mpesaReceiptNumber ?? null,
          transactionDate: tx.transactionDate ?? null,
          resultCode: tx.resultCode ?? null,
          resultDesc: tx.resultDesc ?? null,
          status: tx.status,
          mode: tx.mode,
          callbackReceivedAt: tx.callbackReceivedAt ?? null,
          rawCallback: tx.rawCallback ?? null,
          createdAt: tx.createdAt,
          updatedAt: tx.updatedAt,
        })
        .onConflictDoUpdate({
          target: mpesaTransactions.id,
          set: {
            mpesaReceiptNumber: tx.mpesaReceiptNumber ?? null,
            transactionDate: tx.transactionDate ?? null,
            resultCode: tx.resultCode ?? null,
            resultDesc: tx.resultDesc ?? null,
            status: tx.status,
            callbackReceivedAt: tx.callbackReceivedAt ?? null,
            rawCallback: tx.rawCallback ?? null,
            updatedAt: tx.updatedAt,
          },
        });
    }

    for (const rct of storeData.financeReceipts) {
      await db
        .insert(financeReceipts)
        .values(rct)
        .onConflictDoNothing();
    }

    for (const fs of storeData.financeFeeStructures) {
      await db
        .insert(financeFeeStructures)
        .values(fs)
        .onConflictDoNothing();
    }

    for (const plan of storeData.financePaymentPlans) {
      await db
        .insert(financePaymentPlans)
        .values({
          id: plan.id,
          studentId: plan.studentId,
          studentRegNo: plan.studentRegNo,
          studentName: plan.studentName,
          termLabel: plan.termLabel,
          totalCoveredAmount: plan.totalCoveredAmount,
          instalments: plan.instalments as unknown as Record<string, unknown>[],
          status: plan.status,
          requestedNotes: plan.requestedNotes ?? null,
          reviewerNotes: plan.reviewerNotes ?? null,
          reviewedByName: plan.reviewedByName ?? null,
          createdAt: plan.createdAt,
          updatedAt: plan.updatedAt,
        })
        .onConflictDoUpdate({
          target: financePaymentPlans.id,
          set: {
            instalments: plan.instalments as unknown as Record<string, unknown>[],
            status: plan.status,
            reviewerNotes: plan.reviewerNotes ?? null,
            reviewedByName: plan.reviewedByName ?? null,
            updatedAt: plan.updatedAt,
          },
        });
    }

    for (const clr of storeData.financeClearances) {
      await db
        .insert(financeClearances)
        .values(clr)
        .onConflictDoUpdate({
          target: financeClearances.id,
          set: {
            status: clr.status,
            requirementNote: clr.requirementNote,
            checkedAt: clr.checkedAt,
            checkedBy: clr.checkedBy,
          },
        });
    }

    for (const ref of storeData.financeRefundRequests) {
      await db
        .insert(financeRefundRequests)
        .values({
          id: ref.id,
          studentId: ref.studentId,
          studentRegNo: ref.studentRegNo,
          studentName: ref.studentName,
          amount: ref.amount,
          reason: ref.reason,
          payoutChannel: ref.payoutChannel,
          payoutAccount: ref.payoutAccount,
          supportingReference: ref.supportingReference ?? null,
          status: ref.status,
          reviewerNotes: ref.reviewerNotes ?? null,
          reviewedByName: ref.reviewedByName ?? null,
          reviewedAt: ref.reviewedAt ?? null,
          createdAt: ref.createdAt,
          updatedAt: ref.updatedAt,
        })
        .onConflictDoUpdate({
          target: financeRefundRequests.id,
          set: {
            status: ref.status,
            reviewerNotes: ref.reviewerNotes ?? null,
            reviewedByName: ref.reviewedByName ?? null,
            reviewedAt: ref.reviewedAt ?? null,
            updatedAt: ref.updatedAt,
          },
        });
    }

    for (const log of storeData.financeAuditLogs.slice(0, 100)) {
      await db
        .insert(financeAuditLogs)
        .values({
          id: log.id,
          actorId: log.actorId,
          actorName: log.actorName,
          actorRole: log.actorRole,
          studentRegNo: log.studentRegNo ?? null,
          action: log.action,
          detail: log.detail,
          createdAt: log.createdAt,
        })
        .onConflictDoNothing();
    }

    for (const exam of storeData.secureExamDefinitions) {
      await db
        .insert(secureExamDefinitions)
        .values({
          id: exam.id,
          code: exam.code,
          title: exam.title,
          subject: exam.subject,
          unitCode: exam.unitCode,
          durationMinutes: exam.durationMinutes,
          totalMarks: exam.totalMarks,
          isPublished: exam.isPublished,
          startsAt: exam.startsAt,
          endsAt: exam.endsAt,
          maxAttempts: exam.maxAttempts,
          instructions: exam.instructions,
          securityPolicy: exam.securityPolicy as unknown as Record<string, unknown>,
          questions: exam.questions as unknown as Record<string, unknown>[],
          updatedAt: exam.updatedAt,
        })
        .onConflictDoUpdate({
          target: secureExamDefinitions.id,
          set: {
            isPublished: exam.isPublished,
            securityPolicy: exam.securityPolicy as unknown as Record<string, unknown>,
            updatedAt: exam.updatedAt,
          },
        });
    }

    for (const ses of storeData.secureExamSessions) {
      await db
        .insert(secureExamSessions)
        .values({
          id: ses.id,
          examId: ses.examId,
          studentId: ses.studentId,
          studentRegNo: ses.studentRegNo,
          studentName: ses.studentName,
          attemptNumber: ses.attemptNumber,
          status: ses.status,
          startedAt: ses.startedAt,
          expiresAt: ses.expiresAt,
          submittedAt: ses.submittedAt ?? null,
          lastSavedAt: ses.lastSavedAt ?? null,
          lastHeartbeatAt: ses.lastHeartbeatAt ?? null,
          connectionLost: Boolean(ses.connectionLost),
          terminationReason: ses.terminationReason ?? null,
          terminatedBy: ses.terminatedBy ?? null,
          totalMarksAwarded: ses.totalMarksAwarded ?? null,
          timeAdjustments: (ses.timeAdjustments ?? []) as unknown as Record<string, unknown>[],
          answers: ses.answers as unknown as Record<string, unknown>[],
          createdAt: ses.createdAt,
          updatedAt: ses.updatedAt,
        })
        .onConflictDoUpdate({
          target: secureExamSessions.id,
          set: {
            status: ses.status,
            expiresAt: ses.expiresAt,
            submittedAt: ses.submittedAt ?? null,
            lastSavedAt: ses.lastSavedAt ?? null,
            lastHeartbeatAt: ses.lastHeartbeatAt ?? null,
            connectionLost: Boolean(ses.connectionLost),
            terminationReason: ses.terminationReason ?? null,
            terminatedBy: ses.terminatedBy ?? null,
            totalMarksAwarded: ses.totalMarksAwarded ?? null,
            timeAdjustments: (ses.timeAdjustments ?? []) as unknown as Record<string, unknown>[],
            answers: ses.answers as unknown as Record<string, unknown>[],
            updatedAt: ses.updatedAt,
          },
        });
    }

    for (const ev of storeData.secureExamEvents.slice(0, 200)) {
      await db
        .insert(secureExamSecurityEvents)
        .values({
          id: ev.id,
          sessionId: ev.sessionId,
          eventType: ev.eventType,
          occurredAt: ev.occurredAt,
          receivedAt: ev.receivedAt,
          details: ev.details ?? null,
          responseTriggered: ev.responseTriggered,
        })
        .onConflictDoNothing();
    }

    for (const inc of storeData.secureExamIncidents) {
      await db
        .insert(secureExamIncidents)
        .values({
          id: inc.id,
          sessionId: inc.sessionId,
          examId: inc.examId,
          examTitle: inc.examTitle,
          studentId: inc.studentId,
          studentRegNo: inc.studentRegNo,
          studentName: inc.studentName,
          status: inc.status,
          severity: inc.severity,
          summary: inc.summary,
          eventCount: inc.eventCount,
          reviewedById: inc.reviewedById ?? null,
          reviewedByName: inc.reviewedByName ?? null,
          reviewerNotes: inc.reviewerNotes ?? null,
          reviewedAt: inc.reviewedAt ?? null,
          createdAt: inc.createdAt,
          updatedAt: inc.updatedAt,
        })
        .onConflictDoUpdate({
          target: secureExamIncidents.id,
          set: {
            status: inc.status,
            severity: inc.severity,
            summary: inc.summary,
            eventCount: inc.eventCount,
            reviewedById: inc.reviewedById ?? null,
            reviewedByName: inc.reviewedByName ?? null,
            reviewerNotes: inc.reviewerNotes ?? null,
            reviewedAt: inc.reviewedAt ?? null,
            updatedAt: inc.updatedAt,
          },
        });
    }

    for (const msg of storeData.secureExamMessages.slice(0, 200)) {
      await db
        .insert(secureExamMessages)
        .values(msg)
        .onConflictDoUpdate({
          target: secureExamMessages.id,
          set: {
            readByStudent: msg.readByStudent,
            readBySupervisor: msg.readBySupervisor,
          },
        });
    }

    for (const log of storeData.secureExamAuditLogs.slice(0, 100)) {
      await db
        .insert(secureExamAuditLogs)
        .values({
          id: log.id,
          sessionId: log.sessionId ?? null,
          examId: log.examId ?? null,
          actorId: log.actorId,
          actorName: log.actorName,
          action: log.action,
          detail: log.detail,
          timestampIso: log.timestampIso,
        })
        .onConflictDoNothing();
    }

    // 10. Sync 12 Centralised DMS Cloud SQL Tables
    for (const cat of storeData.documentCategories ?? []) {
      await db
        .insert(documentCategories)
        .values({
          code: cat.code,
          name: cat.name,
          moduleKey: cat.moduleKey,
          description: cat.description,
          allowedMimeTypes: cat.allowedMimeTypes,
          maxSizeMb: cat.maxSizeMb,
          defaultConfidentiality: cat.defaultConfidentiality,
          approvalRequired: cat.approvalRequired,
          isUnpublishedExamProtected: cat.isUnpublishedExamProtected,
          active: cat.active,
          createdAt: new Date().toISOString(),
        })
        .onConflictDoUpdate({
          target: documentCategories.code,
          set: {
            name: cat.name,
            description: cat.description,
            allowedMimeTypes: cat.allowedMimeTypes,
            maxSizeMb: cat.maxSizeMb,
            defaultConfidentiality: cat.defaultConfidentiality,
            approvalRequired: cat.approvalRequired,
            isUnpublishedExamProtected: cat.isUnpublishedExamProtected,
            active: cat.active,
          },
        });
    }

    for (const doc of storeData.documents) {
      await db
        .insert(documents)
        .values({
          id: doc.id,
          documentNumber: doc.documentNumber ?? null,
          referenceNumber: doc.referenceNumber ?? null,
          title: doc.title,
          categoryCode: doc.category,
          moduleKey: doc.moduleKey ?? 'ADMIN_GOVERNANCE',
          originalFileName: doc.originalFileName ?? null,
          storagePath: doc.storagePath ?? null,
          mimeType: doc.mimeType ?? null,
          fileSizeBytes: doc.fileSizeBytes ?? 0,
          checksumSha256: doc.checksumSha256 ?? null,
          scanStatus: doc.scanStatus ?? 'VERIFIED_CLEAN',
          description: doc.description ?? null,
          subjectLine: doc.subjectLine,
          bodyContent: doc.bodyContent,
          metadataFields: doc.metadataFields,
          design: doc.design as unknown as Record<string, unknown>,
          templateId: doc.templateId ?? null,
          uploadedById: doc.createdById,
          uploadedByName: doc.createdByName,
          uploadedByRole: doc.uploadedByRole ?? 'STAFF',
          relatedEntityType: doc.relatedEntityType ?? null,
          relatedEntityId: doc.relatedEntityId ?? null,
          relatedStudentOrStaffId: doc.relatedStudentOrStaffId ?? doc.ownerId,
          departmentId: doc.departmentId ?? null,
          departmentName: doc.departmentName ?? null,
          campusId: doc.campusId ?? null,
          campusName: doc.campusName ?? null,
          courseOrClass: doc.courseOrClass ?? null,
          academicYear: doc.academicYear ?? '2026',
          termLabel: doc.termLabel ?? 'Term 1',
          recipientLabel: doc.recipientLabel,
          recipientEmail: doc.recipientEmail ?? null,
          uploadedAt: doc.uploadedAt ?? doc.createdAt,
          verificationStatus: doc.status,
          approvalOfficerId: doc.approvalOfficerId ?? null,
          approvalOfficerName: doc.approvalOfficerName ?? null,
          approvalDate: doc.approvalDate ?? null,
          confidentialityLevel: doc.confidentiality,
          currentVersion: doc.currentVersion,
          verificationHash: doc.verificationHash ?? null,
          retentionDate: doc.retentionDate ?? null,
          issuedAt: doc.issuedAt ?? null,
          issuedById: doc.issuedById ?? null,
          issuedByName: doc.issuedByName ?? null,
          archivedAt: doc.archivedAt ?? null,
          revokedReason: doc.revokedReason ?? null,
          createdAt: doc.createdAt,
          updatedAt: doc.updatedAt,
        })
        .onConflictDoUpdate({
          target: documents.id,
          set: {
            referenceNumber: doc.referenceNumber ?? null,
            title: doc.title,
            originalFileName: doc.originalFileName ?? null,
            storagePath: doc.storagePath ?? null,
            mimeType: doc.mimeType ?? null,
            fileSizeBytes: doc.fileSizeBytes ?? 0,
            checksumSha256: doc.checksumSha256 ?? null,
            scanStatus: doc.scanStatus ?? 'VERIFIED_CLEAN',
            subjectLine: doc.subjectLine,
            bodyContent: doc.bodyContent,
            metadataFields: doc.metadataFields,
            design: doc.design as unknown as Record<string, unknown>,
            verificationStatus: doc.status,
            approvalOfficerId: doc.approvalOfficerId ?? null,
            approvalOfficerName: doc.approvalOfficerName ?? null,
            approvalDate: doc.approvalDate ?? null,
            confidentialityLevel: doc.confidentiality,
            currentVersion: doc.currentVersion,
            verificationHash: doc.verificationHash ?? null,
            issuedAt: doc.issuedAt ?? null,
            issuedById: doc.issuedById ?? null,
            issuedByName: doc.issuedByName ?? null,
            archivedAt: doc.archivedAt ?? null,
            revokedReason: doc.revokedReason ?? null,
            updatedAt: doc.updatedAt,
          },
        });
    }

    const docIds = new Set(storeData.documents.map((d) => d.id));

    for (const ver of storeData.documentVersions) {
      if (!docIds.has(ver.documentId)) continue;
      await db
        .insert(documentVersions)
        .values({
          id: ver.id,
          documentId: ver.documentId,
          versionNumber: ver.versionNumber,
          title: ver.title,
          fileName: ver.fileName ?? null,
          storagePath: ver.storagePath ?? null,
          mimeType: ver.mimeType ?? null,
          fileSizeBytes: ver.fileSizeBytes ?? 0,
          checksumSha256: ver.checksumSha256 ?? null,
          subjectLine: ver.subjectLine,
          bodyContent: ver.bodyContent,
          metadataFields: ver.metadataFields,
          editedById: ver.editedById,
          editedByName: ver.editedByName,
          changeNote: ver.changeNote,
          createdAt: ver.createdAt,
        })
        .onConflictDoNothing();
    }

    for (const att of storeData.documentAttachments ?? []) {
      if (!docIds.has(att.documentId)) continue;
      await db
        .insert(documentAttachments)
        .values(att)
        .onConflictDoNothing();
    }

    for (const perm of storeData.documentPermissions ?? []) {
      if (!docIds.has(perm.documentId)) continue;
      await db
        .insert(documentPermissions)
        .values(perm)
        .onConflictDoNothing();
    }

    for (const app of storeData.documentApprovals) {
      if (!docIds.has(app.documentId)) continue;
      await db
        .insert(documentApprovals)
        .values({
          id: app.id,
          documentId: app.documentId,
          stepOrder: app.stepOrder,
          reviewerId: app.reviewerId,
          reviewerName: app.reviewerName,
          reviewerRole: app.reviewerRole,
          status: app.status,
          comment: app.comment ?? null,
          decidedAt: app.decidedAt ?? null,
          createdAt: app.createdAt,
        })
        .onConflictDoUpdate({
          target: documentApprovals.id,
          set: {
            status: app.status,
            comment: app.comment ?? null,
            reviewerId: app.reviewerId,
            reviewerName: app.reviewerName,
            decidedAt: app.decidedAt ?? null,
          },
        });
    }

    for (const cmt of storeData.documentComments ?? []) {
      if (!docIds.has(cmt.documentId)) continue;
      await db.insert(documentComments).values(cmt).onConflictDoNothing();
    }

    for (const rcp of storeData.documentRecipients) {
      if (!docIds.has(rcp.documentId)) continue;
      await db
        .insert(documentShares)
        .values({
          id: rcp.id,
          documentId: rcp.documentId,
          userId: rcp.userId,
          userName: rcp.userName,
          userRole: rcp.userRole,
          canView: rcp.canView,
          canDownload: rcp.canDownload,
          canPrint: rcp.canPrint,
          grantedById: rcp.grantedById,
          grantedByName: rcp.grantedByName,
          expiresAt: rcp.expiresAt ?? null,
          revokedAt: null,
          createdAt: rcp.createdAt,
        })
        .onConflictDoUpdate({
          target: documentShares.id,
          set: {
            canView: rcp.canView,
            canDownload: rcp.canDownload,
            canPrint: rcp.canPrint,
            expiresAt: rcp.expiresAt ?? null,
          },
        });
    }

    for (const log of storeData.documentAuditLogs.slice(0, 200)) {
      await db
        .insert(documentAccessLogs)
        .values({
          id: log.id,
          documentId: log.documentId,
          actorId: log.actorId,
          actorName: log.actorName,
          actorRole: log.actorRole,
          action: log.action,
          detail: log.detail,
          ipAddress: log.ipAddress ?? '127.0.0.1',
          createdAt: log.createdAt,
        })
        .onConflictDoNothing();
    }

    for (const ret of storeData.documentRetentionPolicies ?? []) {
      await db
        .insert(documentRetentionPolicies)
        .values(ret)
        .onConflictDoUpdate({
          target: documentRetentionPolicies.id,
          set: {
            retentionDays: ret.retentionDays,
            actionAfterExpiry: ret.actionAfterExpiry,
            odpcBasis: ret.odpcBasis,
            active: ret.active,
            updatedById: ret.updatedById ?? null,
            updatedAt: ret.updatedAt,
          },
        });
    }

    for (const reqItem of storeData.documentRequests ?? []) {
      await db
        .insert(documentRequests)
        .values(reqItem)
        .onConflictDoUpdate({
          target: documentRequests.id,
          set: {
            status: reqItem.status,
            fulfilledDocumentId: reqItem.fulfilledDocumentId ?? null,
            updatedAt: reqItem.updatedAt,
          },
        });
    }

    for (const tpl of storeData.documentTemplates) {
      await db
        .insert(documentTemplates)
        .values({
          id: tpl.id,
          code: tpl.code,
          name: tpl.name,
          categoryCode: tpl.category,
          moduleKey: tpl.moduleKey ?? 'ADMIN_GOVERNANCE',
          defaultConfidentiality: tpl.defaultConfidentiality,
          description: tpl.description,
          subjectTemplate: tpl.subjectTemplate,
          bodyTemplate: tpl.bodyTemplate,
          defaultFields: tpl.defaultFields,
          design: tpl.design as unknown as Record<string, unknown>,
          createdById: tpl.createdById,
          createdAt: tpl.createdAt,
        })
        .onConflictDoNothing();
    }
  } catch (error) {
    console.error('Database sync failed in syncPortalStoreToPostgres:', error);
    throw new Error('Database synchronization failed. Please try again later.', {
      cause: error,
    });
  }
}

export async function ensurePostgresSeeded(): Promise<void> {
  if (!isPostgresConfigured() || isTestEnvironment()) return;
  if (!seedPromise) {
    seedPromise = runSeed().catch((err) => {
      seedPromise = null;
      console.error('Deferred Postgres seed error:', err);
    });
  }
  await seedPromise;
}
```

---

## `server/middleware/auth.ts`

```typescript
import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { and, eq, gt, isNull } from 'drizzle-orm';
import { db, isPostgresConfigured } from '../../src/db/index.ts';
import { userSessions, users } from '../../src/db/schema.ts';
import { getDb } from '../data/store.ts';
import { ensurePostgresSeeded } from '../lib/pg-sync.ts';
import { hashTokenSha256 } from '../lib/crypto.ts';
import type { StaffPermission, StaffRoleCode } from '../modules/staff/staff.permissions.ts';
import type { DocumentPermission } from '../modules/documents/documents.permissions.ts';
import {
  ROLE_REGISTRATION_PERMISSIONS,
  type RegistrationPermission,
} from '../modules/registration/registration.permissions.ts';

export interface AuthenticatedSessionUser {
  id: string;
  employeeNumber: string;
  fullName: string;
  email: string;
  phone: string;
  officeLocation: string;
  bio: string;
  role: StaffRoleCode | 'UNCONFIGURED';
  roleTitle: string;
  departmentId: string | null;
  department: string;
  campusId: string | null;
  campus: string;
  allowedCampuses: string[];
  permissions: string[];
  documentPermissions: string[];
  registrationPermissions: string[];
  restrictedFrom: string[];
  assignedUnits?: string[];
}

export interface PortalSessionContext {
  pgUserId: number;
  uid: string;
  email: string;
  registrationNumber: string | null;
  fullName: string;
  primaryRole: string;
  accountStatus: string;
  mustChangePassword: boolean;
  passwordChangedAt: string | null;
  emailVerified: boolean;
  emailVerifiedAt: string | null;
  emailVerificationRequired: boolean;
  requiresProfileCompletion: boolean;
  mfaEnabled: boolean;
  campusId: string | null;
  departmentId: string | null;
  sessionId: string | null;
  destination: string;
}

declare global {
  namespace Express {
    interface Request {
      staffUser?: AuthenticatedSessionUser;
      portalUser?: PortalSessionContext;
    }
  }
}

export const SESSION_COOKIE_NAME = 'hitech_staff_session';
export const PORTAL_SESSION_COOKIE_NAME = 'hitech_portal_session';
export const TRUSTED_DEVICE_COOKIE_NAME = 'hitech_trusted_device';

const SESSION_SECRET = process.env.SESSION_SECRET || 'hitech-college-dev-session-secret-2026';

interface SessionPayload {
  userId: string;
  role: StaffRoleCode | 'UNCONFIGURED';
  iat: number;
}

function signPayload(payloadB64: string): string {
  return crypto.createHmac('sha256', SESSION_SECRET).update(payloadB64).digest('base64url');
}

export function createSessionToken(payload: SessionPayload): string {
  const b64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = signPayload(b64);
  return `${b64}.${sig}`;
}

export function verifySessionToken(token: string | undefined): SessionPayload | null {
  if (!token || !token.includes('.')) return null;
  const [b64, sig] = token.split('.', 2);
  if (!b64 || !sig) return null;
  const expected = signPayload(b64);
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    return JSON.parse(Buffer.from(b64, 'base64url').toString('utf8')) as SessionPayload;
  } catch {
    return null;
  }
}

export function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  if (!cookieHeader) return {};
  const result: Record<string, string> = {};
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) result[key] = decodeURIComponent(val);
  }
  return result;
}

export function setSessionCookie(
  res: Response,
  userId: string,
  role: StaffRoleCode | 'UNCONFIGURED'
): void {
  const token = createSessionToken({ userId, role, iat: Date.now() });
  res.cookie(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 1000 * 60 * 60 * 12,
  });
}

export function setPortalSessionCookie(
  res: Response,
  rawSessionToken: string,
  rememberMe: boolean
): void {
  res.cookie(PORTAL_SESSION_COOKIE_NAME, rawSessionToken, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: rememberMe ? 1000 * 60 * 60 * 24 * 14 : 1000 * 60 * 60 * 12,
  });
}

export function clearSessionCookie(res: Response): void {
  res.clearCookie(SESSION_COOKIE_NAME, { path: '/' });
  res.clearCookie(PORTAL_SESSION_COOKIE_NAME, { path: '/' });
}

export function resolveDestinationForRole(role: string): string {
  const upper = role.toUpperCase();
  if (upper === 'STUDENT') return '/portal/student';
  if (upper === 'PARENT') return '/portal/engagement';
  if (upper === 'ALUMNI' || upper === 'CONTRACTOR' || upper === 'PARTNER' || upper === 'GUEST') {
    return '/portal/campus-services';
  }
  return '/portal/staff';
}

function buildStaffSessionFromAccount(accountId: string): AuthenticatedSessionUser | null {
  const dbStore = getDb();
  const account = dbStore.staffAccounts.find(
    (s) => s.id === accountId && s.status !== 'SUSPENDED'
  );
  if (!account) return null;
  return {
    id: account.id,
    employeeNumber: account.employeeNumber,
    fullName: account.fullName,
    email: account.email,
    phone: account.phone,
    officeLocation: account.officeLocation,
    bio: account.bio,
    role: account.role,
    roleTitle: account.roleTitle,
    departmentId: account.departmentId,
    department: account.department,
    campusId: account.campusId,
    campus: account.campus,
    allowedCampuses: account.allowedCampuses,
    permissions: account.permissions,
    documentPermissions: account.documentPermissions,
    registrationPermissions: [...(ROLE_REGISTRATION_PERMISSIONS[account.role] ?? [])],
    restrictedFrom: account.restrictedFrom,
    assignedUnits: account.assignedUnits,
  };
}

export async function resolveSessionContextFromCookieHeader(
  cookieHeader: string | undefined,
  requirePortalSession = false
): Promise<{
  portalUser?: PortalSessionContext;
  staffUser?: AuthenticatedSessionUser;
}> {
  const cookies = parseCookies(cookieHeader);

  // 1. Check PostgreSQL unified portal session cookie first
  const portalToken = cookies[PORTAL_SESSION_COOKIE_NAME];
  if (portalToken && isPostgresConfigured()) {
    try {
      await ensurePostgresSeeded();
      const tokenHash = hashTokenSha256(portalToken);
      const rows = await db
        .select({
          session: userSessions,
          user: users,
        })
        .from(userSessions)
        .innerJoin(users, eq(userSessions.userId, users.id))
        .where(
          and(
            eq(userSessions.tokenHash, tokenHash),
            isNull(userSessions.revokedAt),
            gt(userSessions.expiresAt, new Date())
          )
        )
        .limit(1);

      if (rows[0] && rows[0].user.accountStatus === 'ACTIVE') {
        const { session, user } = rows[0];
        await db
          .update(userSessions)
          .set({ lastActiveAt: new Date() })
          .where(eq(userSessions.id, session.id));

        const portalUser: PortalSessionContext = {
          pgUserId: user.id,
          uid: user.uid,
          email: user.email,
          registrationNumber: user.registrationNumber,
          fullName: user.fullName,
          primaryRole: user.primaryRole,
          accountStatus: user.accountStatus,
          mustChangePassword: user.mustChangePassword,
          passwordChangedAt: user.passwordChangedAt ? user.passwordChangedAt.toISOString() : null,
          emailVerified: Boolean(user.emailVerifiedAt),
          emailVerifiedAt: user.emailVerifiedAt ? user.emailVerifiedAt.toISOString() : null,
          emailVerificationRequired: user.emailVerificationRequired,
          requiresProfileCompletion: user.requiresProfileCompletion,
          mfaEnabled: user.mfaEnabled,
          campusId: user.campusId,
          departmentId: user.departmentId,
          sessionId: session.id,
          destination: resolveDestinationForRole(user.primaryRole),
        };

        const staffUser =
          buildStaffSessionFromAccount(user.uid) ??
          (() => {
            const store = getDb();
            const matchByEmail = store.staffAccounts.find(
              (s) => s.email.toLowerCase() === user.email.toLowerCase() && s.status !== 'SUSPENDED'
            );
            return matchByEmail ? buildStaffSessionFromAccount(matchByEmail.id) : null;
          })() ??
          undefined;

        return { portalUser, staffUser };
      }
    } catch (err) {
      console.error('Portal session validation error:', err);
    }
  }

  // Strict callers must never fall back to legacy staff cookies.
  if (requirePortalSession) {
    return {};
  }

  // 2. Fallback to signed staff session cookie (for role-switcher / existing staff APIs)
  const payload = verifySessionToken(cookies[SESSION_COOKIE_NAME]);
  if (!payload) return {};

  if (payload.role === 'UNCONFIGURED') {
    const staffUser: AuthenticatedSessionUser = {
      id: 'usr-unconfigured',
      employeeNumber: 'HCA/PENDING/000',
      fullName: 'Unconfigured Staff Account',
      email: 'pending@hitech.ac.ke',
      phone: '',
      officeLocation: 'Unassigned',
      bio: 'Pending role assignment by System Administrator.',
      role: 'UNCONFIGURED',
      roleTitle: 'Unconfigured Role',
      departmentId: null,
      department: 'Unassigned',
      campusId: null,
      campus: 'Nairobi Main Campus',
      allowedCampuses: [],
      permissions: [],
      documentPermissions: [],
      registrationPermissions: [],
      restrictedFrom: ['All college operational workspaces until role is provisioned'],
    };
    return { staffUser };
  }

  const staffUser = buildStaffSessionFromAccount(payload.userId);
  if (!staffUser) return {};

  let portalUser: PortalSessionContext | undefined;
  if (isPostgresConfigured()) {
    try {
      await ensurePostgresSeeded();
      const [pgUser] = await db
        .select()
        .from(users)
        .where(eq(users.email, staffUser.email.toLowerCase()))
        .limit(1);
      if (pgUser) {
        portalUser = {
          pgUserId: pgUser.id,
          uid: pgUser.uid,
          email: pgUser.email,
          registrationNumber: pgUser.registrationNumber,
          fullName: pgUser.fullName,
          primaryRole: pgUser.primaryRole,
          accountStatus: pgUser.accountStatus,
          mustChangePassword: pgUser.mustChangePassword,
          passwordChangedAt: pgUser.passwordChangedAt ? pgUser.passwordChangedAt.toISOString() : null,
          emailVerified: Boolean(pgUser.emailVerifiedAt),
          emailVerifiedAt: pgUser.emailVerifiedAt ? pgUser.emailVerifiedAt.toISOString() : null,
          emailVerificationRequired: pgUser.emailVerificationRequired,
          requiresProfileCompletion: pgUser.requiresProfileCompletion,
          mfaEnabled: pgUser.mfaEnabled,
          campusId: pgUser.campusId,
          departmentId: pgUser.departmentId,
          sessionId: null,
          destination: resolveDestinationForRole(pgUser.primaryRole),
        };
      }
    } catch {
      // Ignore PG lookup failures in fallback
    }
  }

  return { staffUser, portalUser };
}

const SECURITY_GATE_ALLOWED_PREFIXES = [
  '/health',
  '/public',
  '/auth',
  '/mfa',
  '/registrations/activation',
  '/payments/mpesa',
];

export function isPathExemptFromSecurityGate(apiRelativePath: string): boolean {
  return SECURITY_GATE_ALLOWED_PREFIXES.some(
    (prefix) => apiRelativePath === prefix || apiRelativePath.startsWith(`${prefix}/`)
  );
}

export function getPortalSecurityBlock(
  portalUser: PortalSessionContext | undefined
): { code: 'PASSWORD_CHANGE_REQUIRED' | 'EMAIL_VERIFICATION_REQUIRED'; error: string } | null {
  if (!portalUser) return null;
  if (portalUser.mustChangePassword) {
    return {
      code: 'PASSWORD_CHANGE_REQUIRED',
      error: 'You must change your temporary password before accessing portal services.',
    };
  }
  if (portalUser.emailVerificationRequired && !portalUser.emailVerified) {
    return {
      code: 'EMAIL_VERIFICATION_REQUIRED',
      error: 'You must verify your registered email address before accessing portal services.',
    };
  }
  return null;
}

export async function enforceAccountSecurityGate(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  if (isPathExemptFromSecurityGate(req.path)) {
    next();
    return;
  }

  const { portalUser, staffUser } = await resolveSessionContextFromCookieHeader(req.headers.cookie);
  if (portalUser) req.portalUser = portalUser;
  if (staffUser) req.staffUser = staffUser;

  const block = getPortalSecurityBlock(portalUser);
  if (block) {
    res.status(403).json({
      success: false,
      code: block.code,
      error: block.error,
    });
    return;
  }

  next();
}

/**
 * Derives authenticated staff identity strictly from signed HttpOnly session cookie
 * or unified PostgreSQL session cookie.
 */
export async function requireAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  const { staffUser, portalUser } = await resolveSessionContextFromCookieHeader(req.headers.cookie);
  if (portalUser) req.portalUser = portalUser;

  const block = getPortalSecurityBlock(portalUser);
  const apiRelPath = req.baseUrl ? `${req.baseUrl.replace(/^\/api/, '')}${req.path}` : req.path;
  if (block && !isPathExemptFromSecurityGate(apiRelPath)) {
    res.status(403).json({
      success: false,
      code: block.code,
      error: block.error,
    });
    return;
  }

  if (!staffUser) {
    res.status(401).json({
      success: false,
      error: 'Authentication required. Please sign in to the HI-TECH College Portal.',
    });
    return;
  }

  req.staffUser = staffUser;
  next();
}

/**
 * Derives any authenticated portal user (Student, Staff, Parent, Alumni, etc.)
 * from PostgreSQL session or staff session cookie.
 */
export async function requirePortalAuth(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const { staffUser, portalUser } = await resolveSessionContextFromCookieHeader(req.headers.cookie);
  if (staffUser) req.staffUser = staffUser;
  if (portalUser) req.portalUser = portalUser;

  if (!portalUser && !staffUser) {
    res.status(401).json({
      success: false,
      error: 'Authentication required. Please sign in to the HI-TECH College Portal.',
    });
    return;
  }

  const block = getPortalSecurityBlock(portalUser);
  if (block && !isPathExemptFromSecurityGate(req.baseUrl ? `${req.baseUrl.replace(/^\/api/, '')}${req.path}` : req.path)) {
    res.status(403).json({
      success: false,
      code: block.code,
      error: block.error,
    });
    return;
  }

  next();
}

/**
 * Strict authentication for institutional staff portals.
 *
 * Requirements:
 * 1. A valid PostgreSQL portal session must exist.
 * 2. The portal account must be active.
 * 3. The account must map to an actual staff record.
 * 4. The portal role must match the staff record role.
 * 5. Legacy staff cookies alone must never authorize this middleware.
 */
export async function requireStaffPortalAuth(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { portalUser, staffUser } = await resolveSessionContextFromCookieHeader(
      req.headers.cookie,
      true
    );

    // Do not accept a legacy staff cookie as proof of portal authentication.
    if (!portalUser || !staffUser) {
      res.status(401).json({
        success: false,
        code: 'STAFF_PORTAL_AUTH_REQUIRED',
        error: 'Please sign in using your institutional portal account.',
      });
      return;
    }

    if (portalUser.accountStatus !== 'ACTIVE') {
      res.status(403).json({
        success: false,
        code: 'ACCOUNT_NOT_ACTIVE',
        error: 'Your institutional account is not active.',
      });
      return;
    }

    const portalRole = portalUser.primaryRole.trim().toUpperCase();
    const staffRole = staffUser.role.trim().toUpperCase();

    // Prevent a portal account from borrowing another staff role.
    if (portalRole !== staffRole) {
      res.status(403).json({
        success: false,
        code: 'STAFF_ROLE_MISMATCH',
        error: 'Your portal role does not match your staff account.',
      });
      return;
    }

    const securityBlock = getPortalSecurityBlock(portalUser);

    if (securityBlock) {
      res.status(403).json({
        success: false,
        code: securityBlock.code,
        error: securityBlock.error,
      });
      return;
    }

    req.portalUser = portalUser;
    req.staffUser = staffUser;

    next();
  } catch (error) {
    console.error('Staff portal authentication failed:', error);

    res.status(500).json({
      success: false,
      code: 'STAFF_AUTHENTICATION_ERROR',
      error: 'Unable to verify your staff portal session.',
    });
  }
}

export function requirePermission(...permissions: StaffPermission[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const user = req.staffUser;
    if (!user) {
      res.status(401).json({ success: false, error: 'Authentication required.' });
      return;
    }
    if (!permissions.some((permission) => user.permissions.includes(permission))) {
      res.status(403).json({
        success: false,
        error: `Access denied: requires ${permissions.join(' or ')} permission.`,
      });
      return;
    }
    next();
  };
}

export function requireDocumentPermission(permission: DocumentPermission) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const user = req.staffUser;
    if (!user) {
      res.status(401).json({ success: false, error: 'Authentication required.' });
      return;
    }
    if (!user.documentPermissions.includes(permission)) {
      res.status(403).json({
        success: false,
        error: `Document permission denied: requires ${permission}.`,
      });
      return;
    }
    next();
  };
}

export function requireRegistrationPermission(permission: RegistrationPermission) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const user = req.staffUser;
    if (!user) {
      res.status(401).json({ success: false, error: 'Authentication required.' });
      return;
    }
    if (!user.registrationPermissions.includes(permission)) {
      res.status(403).json({
        success: false,
        error: `Registration permission denied: requires ${permission}.`,
      });
      return;
    }
    next();
  };
}
```

---

## `server/modules/account/account.routes.ts`

```typescript
import { and, desc, eq, isNull } from 'drizzle-orm';
import { Router } from 'express';
import { db } from '../../../src/db/index.ts';
import { loginEvents, userSessions } from '../../../src/db/schema.ts';
import { ensurePostgresSeeded } from '../../lib/pg-sync.ts';
import { requirePortalAuth } from '../../middleware/auth.ts';

const router = Router();
router.use(requirePortalAuth);

router.get('/sessions', async (req, res) => {
  try {
    await ensurePostgresSeeded();
    const pgUserId = req.portalUser?.pgUserId;
    if (!pgUserId) {
      res.json({ success: true, data: [] });
      return;
    }
    const rows = await db
      .select()
      .from(userSessions)
      .where(and(eq(userSessions.userId, pgUserId), isNull(userSessions.revokedAt)))
      .orderBy(desc(userSessions.lastActiveAt));

    res.json({
      success: true,
      data: rows.map((s) => ({
        id: s.id,
        deviceLabel: s.deviceLabel,
        ipAddress: s.ipAddress,
        rememberMe: s.rememberMe,
        lastActiveAt: s.lastActiveAt,
        expiresAt: s.expiresAt,
        createdAt: s.createdAt,
        isCurrent: s.id === req.portalUser?.sessionId,
      })),
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Unable to fetch active sessions.',
    });
  }
});

router.delete('/sessions/:id', async (req, res) => {
  try {
    await ensurePostgresSeeded();
    const pgUserId = req.portalUser?.pgUserId;
    if (!pgUserId) {
      res.status(400).json({ success: false, error: 'Portal session required.' });
      return;
    }
    await db
      .update(userSessions)
      .set({ revokedAt: new Date() })
      .where(and(eq(userSessions.id, String(req.params.id)), eq(userSessions.userId, pgUserId)));
    res.json({ success: true, data: { revoked: true } });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Failed to revoke session.',
    });
  }
});

router.post('/sessions/revoke-others', async (req, res) => {
  try {
    await ensurePostgresSeeded();
    const pgUserId = req.portalUser?.pgUserId;
    if (!pgUserId) {
      res.status(400).json({ success: false, error: 'Portal session required.' });
      return;
    }
    const now = new Date();
    const rows = await db
      .select()
      .from(userSessions)
      .where(and(eq(userSessions.userId, pgUserId), isNull(userSessions.revokedAt)));
    for (const row of rows) {
      if (row.id !== req.portalUser?.sessionId) {
        await db.update(userSessions).set({ revokedAt: now }).where(eq(userSessions.id, row.id));
      }
    }
    res.json({ success: true, data: { revokedOthers: true } });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Failed to revoke other sessions.',
    });
  }
});

router.get('/login-history', async (req, res) => {
  try {
    await ensurePostgresSeeded();
    const pgUserId = req.portalUser?.pgUserId;
    if (!pgUserId) {
      res.json({ success: true, data: [] });
      return;
    }
    const rows = await db
      .select()
      .from(loginEvents)
      .where(eq(loginEvents.userId, pgUserId))
      .orderBy(desc(loginEvents.createdAt))
      .limit(25);
    res.json({ success: true, data: rows });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Unable to fetch login history.',
    });
  }
});

export default router;
```

---

## `server/modules/admissions/admissions.routes.ts`

```typescript
import crypto from 'node:crypto';
import { Router } from 'express';
import { eq, and, sql } from 'drizzle-orm';
import { db, isPostgresConfigured } from '../../../src/db/index.ts';
import {
  registrationNumberSequences,
  studentProfiles,
  studentStatusHistory,
  users,
} from '../../../src/db/schema.ts';
import { getDb, saveDb } from '../../data/store.ts';
import { hashPasswordScrypt } from '../../lib/crypto.ts';
import { ensurePostgresSeeded } from '../../lib/pg-sync.ts';
import { requireAuth, requirePermission } from '../../middleware/auth.ts';
import { STAFF_PERMISSIONS } from '../staff/staff.permissions.ts';
import type {
  AdmissionApplicationRecord,
  AdmissionWorkflowStatus,
} from '../website/website.types.ts';

const router = Router();

const ALLOWED_ADMISSION_STATUSES: Set<AdmissionWorkflowStatus> = new Set([
  'DRAFT',
  'SUBMITTED',
  'UNDER_REVIEW',
  'DOCUMENTS_REQUIRED',
  'APPROVED',
  'OFFER_SENT',
  'OFFER_ACCEPTED',
  'REJECTED',
  'WITHDRAWN',
  'REGISTERED',
]);

async function allocateStudentRegNumber(): Promise<string> {
  const year = 2026;
  if (isPostgresConfigured()) {
    await ensurePostgresSeeded();
    const seq = await db.transaction(async (tx) => {
      const updated = await tx
        .update(registrationNumberSequences)
        .set({
          lastSequence: sql`${registrationNumberSequences.lastSequence} + 1`,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(registrationNumberSequences.category, 'STU'),
            eq(registrationNumberSequences.academicYear, year)
          )
        )
        .returning();
      if (updated[0]) return updated[0].lastSequence;
      const [inserted] = await tx
        .insert(registrationNumberSequences)
        .values({ category: 'STU', academicYear: year, lastSequence: 25 })
        .returning();
      return inserted.lastSequence;
    });
    return `HCA/STU/${year}/${String(seq).padStart(4, '0')}`;
  }

  const store = getDb();
  store.sequences.studentSeq += 1;
  saveDb(store);
  return `HCA/STU/${year}/${String(store.sequences.studentSeq).padStart(4, '0')}`;
}

function createApplicationFromBody(body: Record<string, unknown>, initialStatus: AdmissionWorkflowStatus): AdmissionApplicationRecord {
  const store = getDb();
  const fullName = String(body.applicantName ?? '').trim();
  const email = String(body.email ?? '').trim().toLowerCase();
  const phone = String(body.phone ?? body.phoneNumber ?? '').trim();
  if (!fullName || !email) {
    throw new Error('Applicant full name and email are required.');
  }

  const parts = fullName.split(/\s+/);
  const firstName = parts[0] || fullName;
  const lastName = parts.slice(1).join(' ') || parts[0] || '';
  const now = new Date().toISOString();
  const appNum = `APP-2026-${String(108 + store.admissionApplications.length).padStart(4, '0')}`;

  const record: AdmissionApplicationRecord = {
    id: `adm-app-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
    applicationNumber: appNum,
    applicantName: fullName,
    firstName,
    lastName,
    email,
    phone,
    nationalIdOrIndex: String(body.nationalIdOrIndex ?? 'KCSE-PENDING').trim(),
    programmeName: String(body.programmeName ?? body.targetProgramme ?? 'Diploma in Information Communication Technology (DICT)').trim(),
    departmentName: body.departmentName ? String(body.departmentName) : undefined,
    campusName: String(body.campusName ?? body.targetCampus ?? 'Nairobi Main Campus').trim(),
    intakeName: String(body.intakeName ?? body.intake ?? 'September 2026 Intake').trim(),
    studyMode: String(body.studyMode ?? 'Full-time').trim(),
    meanGrade: String(body.meanGrade ?? 'C+').trim(),
    status: initialStatus,
    missingDocumentsNote: null,
    documents: Array.isArray(body.documents)
      ? (body.documents as { name: string; status: 'VERIFIED' | 'PENDING' | 'MISSING' }[])
      : [
          { name: 'KCSE Result Slip', status: 'PENDING' },
          { name: 'National ID Copy', status: 'PENDING' },
          { name: 'Passport Photo', status: 'PENDING' },
        ],
    offerLetterRef: null,
    submittedAt: now,
    updatedAt: now,
  };

  store.admissionApplications.unshift(record);
  saveDb(store);
  return record;
}

// Public online application endpoint from website /apply
router.post('/apply', (req, res) => {
  try {
    const created = createApplicationFromBody(req.body ?? {}, 'SUBMITTED');
    res.status(201).json({ success: true, data: created });
  } catch (err) {
    res.status(400).json({
      success: false,
      error: err instanceof Error ? err.message : 'Unable to submit online application.',
    });
  }
});

// Authenticated Staff Admissions Queue
router.get(
  '/',
  requireAuth,
  requirePermission(STAFF_PERMISSIONS.STUDENTS_VIEW),
  (req, res) => {
    const store = getDb();
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    const status = typeof req.query.status === 'string' ? req.query.status.toUpperCase() : 'ALL';
    const campus = typeof req.query.campus === 'string' ? req.query.campus : 'ALL';

    const all = store.admissionApplications;
    const filtered = all.filter((app) => {
      if (status !== 'ALL' && app.status !== status) return false;
      if (campus !== 'ALL' && app.campusName !== campus) return false;
      if (q) {
        const hay = `${app.applicationNumber} ${app.applicantName} ${app.email} ${app.programmeName}`.toLowerCase();
        return hay.includes(q);
      }
      return true;
    });

    const page = Math.max(1, Number(req.query.page ?? 1) || 1);
    const pageSize = Math.min(50, Math.max(1, Number(req.query.pageSize ?? 20) || 20));
    const total = filtered.length;

    res.json({
      success: true,
      data: {
        items: filtered.slice((page - 1) * pageSize, page * pageSize),
        total,
        page,
        pageSize,
        totalPages: Math.max(1, Math.ceil(total / pageSize)),
        summary: {
          total: all.length,
          submittedOrReview: all.filter((a) => ['SUBMITTED', 'UNDER_REVIEW'].includes(a.status)).length,
          documentsRequired: all.filter((a) => a.status === 'DOCUMENTS_REQUIRED').length,
          offersAndAccepted: all.filter((a) => ['APPROVED', 'OFFER_SENT', 'OFFER_ACCEPTED'].includes(a.status)).length,
          registered: all.filter((a) => a.status === 'REGISTERED').length,
        },
      },
    });
  }
);

router.post(
  '/',
  requireAuth,
  requirePermission(STAFF_PERMISSIONS.ADMISSIONS_MANAGE),
  (req, res) => {
    try {
      const created = createApplicationFromBody(req.body ?? {}, 'UNDER_REVIEW');
      res.status(201).json({ success: true, data: created });
    } catch (err) {
      res.status(400).json({
        success: false,
        error: err instanceof Error ? err.message : 'Unable to create admission record.',
      });
    }
  }
);

router.patch(
  '/:id/status',
  requireAuth,
  requirePermission(STAFF_PERMISSIONS.ADMISSIONS_MANAGE),
  (req, res) => {
    const store = getDb();
    const app = store.admissionApplications.find((a) => a.id === String(req.params.id));
    if (!app) {
      res.status(404).json({ success: false, error: 'Admission application not found.' });
      return;
    }

    const nextStatus = String(req.body?.status ?? '').toUpperCase() as AdmissionWorkflowStatus;
    if (!ALLOWED_ADMISSION_STATUSES.has(nextStatus)) {
      res.status(400).json({ success: false, error: 'Invalid admission workflow status.' });
      return;
    }

    const now = new Date().toISOString();
    app.status = nextStatus;
    app.updatedAt = now;
    app.reviewedByName = req.staffUser!.fullName;

    if (nextStatus === 'DOCUMENTS_REQUIRED') {
      app.missingDocumentsNote =
        String(req.body?.missingDocumentsNote ?? 'Additional certified academic documents required.').trim();
    } else {
      app.missingDocumentsNote = null;
    }

    if (nextStatus === 'APPROVED') {
      app.approvedByName = req.staffUser!.fullName;
    }

    if (nextStatus === 'OFFER_SENT' && !app.offerLetterRef) {
      app.offerLetterRef = `HCA/OFR/2026/${String(store.admissionApplications.length + 20).padStart(4, '0')}`;
      app.offerIssuedAt = now;
      app.approvedByName = app.approvedByName ?? req.staffUser!.fullName;
    }

    if (nextStatus === 'OFFER_ACCEPTED') {
      app.acceptedAt = now;
    }

    saveDb(store);
    res.json({ success: true, data: app });
  }
);

router.post(
  '/:id/convert',
  requireAuth,
  requirePermission(STAFF_PERMISSIONS.REGISTRATION_MANAGE),
  async (req, res) => {
    try {
      const store = getDb();
      const app = store.admissionApplications.find((a) => a.id === String(req.params.id));
      if (!app) {
        res.status(404).json({ success: false, error: 'Admission application not found.' });
        return;
      }

      if (!['APPROVED', 'OFFER_SENT', 'OFFER_ACCEPTED'].includes(app.status)) {
        res.status(400).json({
          success: false,
          error: 'Only approved or offer-accepted applicants may be converted into registered students.',
        });
        return;
      }

      if (app.generatedStudentRegNo) {
        res.json({ success: true, data: app });
        return;
      }

      const registrationNumber = await allocateStudentRegNumber();
      let linkedStudentId: string | null = null;

      if (isPostgresConfigured()) {
        await ensurePostgresSeeded();
        const existingUser = await db
          .select()
          .from(users)
          .where(eq(users.email, app.email.toLowerCase()))
          .limit(1);

        let userId = existingUser[0]?.id;
        if (!userId) {
          const [createdUser] = await db
            .insert(users)
            .values({
              uid: `acc-stu-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
              email: app.email.toLowerCase(),
              registrationNumber,
              fullName: app.applicantName,
              primaryRole: 'STUDENT',
              accountStatus: 'ACTIVE',
              passwordHash: hashPasswordScrypt(process.env.SEED_DEFAULT_PASSWORD || 'Hitech@2026!'),
              mustChangePassword: true,
              emailVerifiedAt: null,
              emailVerificationRequired: true,
              requiresProfileCompletion: true,
              campusId: 'cmp-nairobi',
              departmentId: 'dept-computing',
            })
            .returning();
          userId = createdUser.id;
        }

        const profileId = `sis-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`;
        await db.insert(studentProfiles).values({
          id: profileId,
          userId,
          registrationNumber,
          fullName: app.applicantName,
          email: app.email.toLowerCase(),
          phoneNumber: app.phone || null,
          campusId: 'cmp-nairobi',
          campusName: app.campusName,
          departmentId: 'dept-computing',
          departmentName: app.departmentName ?? 'School of Computing & Informatics',
          programmeId: 'prog-dict-l6',
          programmeName: app.programmeName,
          intakeName: app.intakeName,
          admissionDate: new Date(),
          status: 'ADMITTED',
          profileCompleted: false,
        });

        await db.insert(studentStatusHistory).values({
          id: `sth-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
          studentId: profileId,
          previousStatus: null,
          newStatus: 'ADMITTED',
          reason: `Converted from Admissions Application ${app.applicationNumber}.`,
          changedById: req.staffUser!.id,
          changedByName: req.staffUser!.fullName,
        });
        linkedStudentId = profileId;
      }

      app.status = 'REGISTERED';
      app.generatedStudentRegNo = registrationNumber;
      app.linkedStudentId = linkedStudentId;
      app.updatedAt = new Date().toISOString();
      saveDb(store);

      res.json({ success: true, data: app });
    } catch (err) {
      res.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'Failed to convert applicant into student.',
      });
    }
  }
);

export default router;
```

---

## `server/modules/auth/auth.service.ts`

```typescript
import crypto from 'node:crypto';
import { and, desc, eq, gt, isNull, or } from 'drizzle-orm';
import type { Request, Response } from 'express';
import { db } from '../../../src/db/index.ts';
import {
  authSecurityAuditLogs,
  emailVerificationTokens,
  loginEvents,
  mfaChallenges,
  notificationDeliveries,
  notifications,
  passwordRecoveryTokens,
  studentProfiles,
  trustedDevices,
  userSessions,
  users,
} from '../../../src/db/schema.ts';
import { getOrCreateUser } from '../../../src/db/users.ts';
import { adminAuth } from '../../../src/lib/firebase-admin.ts';
import { getDb, saveDb } from '../../data/store.ts';
import {
  detectDeviceLabel,
  generateNumericOtp,
  generateRandomToken,
  hashEmailVerificationCode,
  hashPasswordScrypt,
  hashTokenSha256,
  validatePasswordStrength,
  verifyPasswordScrypt,
  verifyTimingSafeHex,
} from '../../lib/crypto.ts';
import { ensurePostgresSeeded } from '../../lib/pg-sync.ts';
import {
  TRUSTED_DEVICE_COOKIE_NAME,
  clearSessionCookie,
  parseCookies,
  resolveDestinationForRole,
  setPortalSessionCookie,
  setSessionCookie,
} from '../../middleware/auth.ts';
import type { StaffRoleCode } from '../staff/staff.permissions.ts';

const PRIVILEGED_ROLES = new Set([
  'ADMIN',
  'PRINCIPAL',
  'FINANCE_OFFICER',
  'HR',
  'REGISTRAR',
  'EXAMINATIONS_OFFICER',
]);

export const EMAIL_OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes
export const EMAIL_OTP_COOLDOWN_MS = 60 * 1000; // 60 seconds
export const EMAIL_OTP_MAX_ATTEMPTS = 5;
export const EMAIL_OTP_WINDOW_MS = 30 * 60 * 1000;
export const EMAIL_OTP_MAX_SENDS_PER_WINDOW = 5;

export function maskEmailAddress(email: string): string {
  const [local, domain] = email.split('@');
  if (!local || !domain) return email;
  if (local.length <= 2) return `${local[0] ?? '*'}***@${domain}`;
  return `${local.slice(0, 2)}${'*'.repeat(Math.min(5, Math.max(2, local.length - 2)))}@${domain}`;
}

export class AuthHttpError extends Error {
  statusCode: number;
  code?: string;
  constructor(statusCode: number, message: string, code?: string) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

type EmailOtpTestObserver = (payload: {
  userId: number;
  email: string;
  code: string;
  expiresAt: Date;
}) => void;

let emailOtpObserver: EmailOtpTestObserver | null = null;

export function setEmailOtpObserverForTests(observer: EmailOtpTestObserver | null): void {
  emailOtpObserver = observer;
}

export function serializePortalUser(userRow: typeof users.$inferSelect) {
  return {
    uid: userRow.uid,
    email: userRow.email,
    registrationNumber: userRow.registrationNumber,
    fullName: userRow.fullName,
    primaryRole: userRow.primaryRole,
    accountStatus: userRow.accountStatus,
    mustChangePassword: userRow.mustChangePassword,
    passwordChangedAt: userRow.passwordChangedAt ? userRow.passwordChangedAt.toISOString() : null,
    emailVerified: Boolean(userRow.emailVerifiedAt),
    emailVerifiedAt: userRow.emailVerifiedAt ? userRow.emailVerifiedAt.toISOString() : null,
    emailVerificationRequired: userRow.emailVerificationRequired,
    requiresProfileCompletion: userRow.requiresProfileCompletion,
    mfaEnabled: userRow.mfaEnabled,
    campusId: userRow.campusId,
    departmentId: userRow.departmentId,
  };
}

export function resolveSecurityRedirect(userRow: typeof users.$inferSelect): string {
  if (userRow.mustChangePassword) return '/portal/change-password';
  if (userRow.emailVerificationRequired && !userRow.emailVerifiedAt) {
    return '/portal/verify-email';
  }
  if (userRow.requiresProfileCompletion) return '/portal/complete-profile';
  return resolveDestinationForRole(userRow.primaryRole);
}

async function recordSecurityAudit(params: {
  userId?: number | null;
  actorUid?: string | null;
  email: string;
  eventType: string;
  detail: string;
  req?: Request;
}) {
  await db.insert(authSecurityAuditLogs).values({
    userId: params.userId ?? null,
    actorUid: params.actorUid ?? null,
    email: params.email.toLowerCase(),
    eventType: params.eventType,
    detail: params.detail,
    ipAddress: params.req?.ip || '127.0.0.1',
    userAgent: String(params.req?.headers['user-agent'] || '').slice(0, 240),
  });
}

export async function issueFullUserSession(
  res: Response,
  userRow: typeof users.$inferSelect,
  reqMeta: { ipAddress: string; userAgent: string; rememberMe: boolean }
) {
  const rawToken = generateRandomToken('HTC-SES', 32);
  const tokenHash = hashTokenSha256(rawToken);
  const sessionId = `ses-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
  const ttlMs = reqMeta.rememberMe ? 1000 * 60 * 60 * 24 * 14 : 1000 * 60 * 60 * 12;
  const expiresAt = new Date(Date.now() + ttlMs);

  await db.insert(userSessions).values({
    id: sessionId,
    userId: userRow.id,
    tokenHash,
    deviceLabel: detectDeviceLabel(reqMeta.userAgent),
    ipAddress: reqMeta.ipAddress,
    userAgent: reqMeta.userAgent.slice(0, 240),
    rememberMe: reqMeta.rememberMe,
    expiresAt,
  });

  await db
    .update(users)
    .set({ lastLoginAt: new Date(), updatedAt: new Date() })
    .where(eq(users.id, userRow.id));

  setPortalSessionCookie(res, rawToken, reqMeta.rememberMe);

  // Also bind legacy staff cookie if account maps to a staff record
  const store = getDb();
  const matchedStaff = store.staffAccounts.find(
    (s) => s.id === userRow.uid || s.email.toLowerCase() === userRow.email.toLowerCase()
  );
  if (matchedStaff) {
    setSessionCookie(res, matchedStaff.id, matchedStaff.role);
  }

  return {
    sessionId,
    destination: resolveDestinationForRole(userRow.primaryRole),
    securityRedirect: resolveSecurityRedirect(userRow),
    mfaPolicyRecommended: PRIVILEGED_ROLES.has(userRow.primaryRole) && !userRow.mfaEnabled,
    user: serializePortalUser(userRow),
  };
}

async function createSecurityNotification(
  userId: number,
  title: string,
  message: string,
  actionUrl = '/staff/security'
) {
  const notifId = `notif-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
  await db.insert(notifications).values({
    id: notifId,
    recipientUserId: userId,
    category: 'SECURITY',
    priority: 'HIGH',
    title,
    message,
    actionUrl,
    senderName: 'HI-TECH Security & Identity',
  });
  await db.insert(notificationDeliveries).values({
    id: `ndel-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    notificationId: notifId,
    channel: 'IN_APP',
    status: 'DELIVERED',
  });
}

async function syncActivatedRegistrationIntoPg(identifier: string) {
  const store = getDb();
  const clean = identifier.trim().toLowerCase();
  const reg = store.registrations.find(
    (r) =>
      r.email.toLowerCase() === clean ||
      (r.registrationNumber && r.registrationNumber.toLowerCase() === clean)
  );
  if (!reg) return { reg, pgUser: null };
  if (reg.status !== 'ACTIVATED' || reg.portalAccessStatus !== 'ACTIVATED') {
    return { reg, pgUser: null };
  }

  const [existing] = await db
    .select()
    .from(users)
    .where(eq(users.email, reg.email.toLowerCase()))
    .limit(1);

  if (existing) return { reg, pgUser: existing };

  const [inserted] = await db
    .insert(users)
    .values({
      uid: reg.userAccountId ?? reg.id,
      email: reg.email.toLowerCase(),
      registrationNumber: reg.registrationNumber,
      fullName: reg.fullName,
      primaryRole: reg.assignedRole ?? reg.proposedRole,
      accountStatus: 'ACTIVE',
      passwordHash: reg.passwordHash ?? null,
      mustChangePassword: Boolean(reg.mustChangePasswordOnFirstLogin),
      emailVerifiedAt: null,
      emailVerificationRequired: true,
      requiresProfileCompletion: Boolean(reg.mustCompleteProfileOnFirstLogin),
      campusId: reg.campusId,
      departmentId: reg.departmentId,
    })
    .returning();

  return { reg, pgUser: inserted };
}

async function dispatchEmailVerificationCodeInternal(
  userRow: typeof users.$inferSelect,
  req: Request | undefined,
  options: { isResend: boolean; skipCooldownIfActive?: boolean }
) {
  const now = new Date();
  const windowCutoff = new Date(now.getTime() - EMAIL_OTP_WINDOW_MS);

  const recentTokens = await db
    .select()
    .from(emailVerificationTokens)
    .where(
      and(
        eq(emailVerificationTokens.userId, userRow.id),
        gt(emailVerificationTokens.createdAt, windowCutoff)
      )
    )
    .orderBy(desc(emailVerificationTokens.createdAt));

  const latestToken = recentTokens[0];
  if (latestToken) {
    const elapsedMs = now.getTime() - latestToken.createdAt.getTime();
    if (elapsedMs < EMAIL_OTP_COOLDOWN_MS) {
      const waitSeconds = Math.ceil((EMAIL_OTP_COOLDOWN_MS - elapsedMs) / 1000);
      if (options.skipCooldownIfActive && !latestToken.usedAt && latestToken.expiresAt > now) {
        return {
          alreadyActive: true,
          email: userRow.email,
          maskedEmail: maskEmailAddress(userRow.email),
          expiresInSeconds: Math.max(1, Math.ceil((latestToken.expiresAt.getTime() - now.getTime()) / 1000)),
          cooldownSeconds: waitSeconds,
          message: 'A 6-digit verification code has already been sent to your registered email address.',
        };
      }
      throw new AuthHttpError(
        429,
        `Please wait ${waitSeconds} seconds before requesting another verification code.`,
        'OTP_COOLDOWN_ACTIVE'
      );
    }

    if (recentTokens.length >= EMAIL_OTP_MAX_SENDS_PER_WINDOW) {
      throw new AuthHttpError(
        429,
        'Too many verification code requests. Please wait 30 minutes before trying again.',
        'OTP_RATE_LIMITED'
      );
    }
  }

  // Invalidate any previous unused OTPs for this user
  await db
    .update(emailVerificationTokens)
    .set({ usedAt: now })
    .where(
      and(
        eq(emailVerificationTokens.userId, userRow.id),
        isNull(emailVerificationTokens.usedAt)
      )
    );

  const rawCode = generateNumericOtp(6);
  const codeHash = hashEmailVerificationCode(userRow.id, rawCode);
  const expiresAt = new Date(now.getTime() + EMAIL_OTP_TTL_MS);
  const nextResendCount = latestToken ? latestToken.resendCount + (options.isResend ? 1 : 0) : 0;

  await db.insert(emailVerificationTokens).values({
    userId: userRow.id,
    email: userRow.email.toLowerCase(),
    codeHash,
    expiresAt,
    attempts: 0,
    resendCount: nextResendCount,
    requestedIp: req?.ip || '127.0.0.1',
  });

  await recordSecurityAudit({
    userId: userRow.id,
    actorUid: userRow.uid,
    email: userRow.email,
    eventType: options.isResend ? 'EMAIL_OTP_RESENT' : 'EMAIL_OTP_SENT',
    detail: `Issued 6-digit email verification OTP expiring in 10 minutes (hashed at rest).`,
    req,
  });

  await createSecurityNotification(
    userRow.id,
    'Email verification code sent',
    `A 6-digit verification code valid for 10 minutes was dispatched to ${maskEmailAddress(userRow.email)}.`,
    '/portal/verify-email'
  );

  if (emailOtpObserver) {
    emailOtpObserver({
      userId: userRow.id,
      email: userRow.email,
      code: rawCode,
      expiresAt,
    });
  }

  return {
    sent: true,
    email: userRow.email,
    maskedEmail: maskEmailAddress(userRow.email),
    expiresInSeconds: Math.round(EMAIL_OTP_TTL_MS / 1000),
    cooldownSeconds: Math.round(EMAIL_OTP_COOLDOWN_MS / 1000),
    message: `A 6-digit verification code has been sent to ${maskEmailAddress(userRow.email)}.`,
  };
}

export const authService = {
  async loginWithCredentials(
    req: Request,
    res: Response,
    input: { identifier: string; password: string; rememberMe?: boolean }
  ) {
    await ensurePostgresSeeded();

    const identifier = input.identifier.trim();
    const password = input.password;
    const ipAddress = req.ip || '127.0.0.1';
    const userAgent = req.headers['user-agent'] || '';
    const deviceLabel = detectDeviceLabel(userAgent);

    if (!identifier || !password) {
      throw new AuthHttpError(400, 'Please enter your email or registration number and password.');
    }

    const cleanLower = identifier.toLowerCase();
    const cleanUpper = identifier.toUpperCase();

    // Check PostgreSQL first
    let [userRow] = await db
      .select()
      .from(users)
      .where(or(eq(users.email, cleanLower), eq(users.registrationNumber, cleanUpper)))
      .limit(1);

    if (!userRow) {
      const synced = await syncActivatedRegistrationIntoPg(identifier);
      if (synced.reg && synced.reg.status !== 'ACTIVATED') {
        await db.insert(loginEvents).values({
          identifier,
          authMethod: 'PASSWORD',
          outcome: 'BLOCKED',
          failureReason: `ACCOUNT_STATUS_${synced.reg.status}`,
          ipAddress,
          deviceLabel,
        });
        throw new AuthHttpError(
          403,
          'Your account has not been activated yet. Please complete activation using your invitation link.'
        );
      }
      if (synced.pgUser) {
        userRow = synced.pgUser;
      }
    }

    if (!userRow) {
      await db.insert(loginEvents).values({
        identifier,
        authMethod: 'PASSWORD',
        outcome: 'FAILED',
        failureReason: 'INVALID_CREDENTIALS',
        ipAddress,
        deviceLabel,
      });
      throw new AuthHttpError(401, 'Invalid email/registration number or password.');
    }

    if (userRow.accountStatus !== 'ACTIVE') {
      await db.insert(loginEvents).values({
        userId: userRow.id,
        identifier,
        authMethod: 'PASSWORD',
        outcome: 'BLOCKED',
        failureReason: `ACCOUNT_${userRow.accountStatus}`,
        ipAddress,
        deviceLabel,
      });
      throw new AuthHttpError(
        403,
        userRow.accountStatus === 'INVITED' || userRow.accountStatus === 'PENDING_ACTIVATION'
          ? 'Your account is pending activation. Please check your invitation link.'
          : 'This account is currently suspended or disabled. Contact Institutional Administration.'
      );
    }

    if (!verifyPasswordScrypt(password, userRow.passwordHash)) {
      await db.insert(loginEvents).values({
        userId: userRow.id,
        identifier,
        authMethod: 'PASSWORD',
        outcome: 'FAILED',
        failureReason: 'WRONG_PASSWORD',
        ipAddress,
        deviceLabel,
      });
      throw new AuthHttpError(401, 'Invalid email/registration number or password.');
    }

    // Check MFA & Trusted Device
    if (userRow.mfaEnabled) {
      const cookies = parseCookies(req.headers.cookie);
      const trustedToken = cookies[TRUSTED_DEVICE_COOKIE_NAME];
      let deviceTrusted = false;

      if (trustedToken) {
        const deviceHash = hashTokenSha256(trustedToken);
        const [trusted] = await db
          .select()
          .from(trustedDevices)
          .where(
            and(
              eq(trustedDevices.userId, userRow.id),
              eq(trustedDevices.deviceTokenHash, deviceHash),
              isNull(trustedDevices.revokedAt),
              gt(trustedDevices.expiresAt, new Date())
            )
          )
          .limit(1);
        if (trusted) {
          deviceTrusted = true;
          await db
            .update(trustedDevices)
            .set({ lastUsedAt: new Date() })
            .where(eq(trustedDevices.id, trusted.id));
        }
      }

      if (!deviceTrusted) {
        const challengeToken = generateRandomToken('MFA', 24);
        const challengeHash = hashTokenSha256(challengeToken);
        await db.insert(mfaChallenges).values({
          id: `mfac-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`,
          userId: userRow.id,
          challengeTokenHash: challengeHash,
          rememberMe: Boolean(input.rememberMe),
          expiresAt: new Date(Date.now() + 5 * 60 * 1000),
        });

        await db.insert(loginEvents).values({
          userId: userRow.id,
          identifier,
          authMethod: 'PASSWORD',
          outcome: 'MFA_CHALLENGE',
          ipAddress,
          deviceLabel,
        });

        return {
          mfaRequired: true,
          challengeToken,
          methods: ['TOTP', 'EMAIL_OTP', 'BACKUP_CODE'],
          maskedEmail: maskEmailAddress(userRow.email),
        };
      }
    }

    await db.insert(loginEvents).values({
      userId: userRow.id,
      identifier,
      authMethod: 'PASSWORD',
      outcome: 'SUCCESS',
      ipAddress,
      deviceLabel,
    });

    const sessionResult = await issueFullUserSession(res, userRow, {
      ipAddress,
      userAgent,
      rememberMe: Boolean(input.rememberMe),
    });

    // If user already passed temporary password change (or was created without temp password)
    // and still needs email verification, prepare an OTP automatically unless cooldown active.
    if (!userRow.mustChangePassword && userRow.emailVerificationRequired && !userRow.emailVerifiedAt) {
      await dispatchEmailVerificationCodeInternal(userRow, req, {
        isResend: false,
        skipCooldownIfActive: true,
      }).catch(() => undefined);
    }

    return {
      mfaRequired: false,
      ...sessionResult,
    };
  },

  async loginWithFirebaseToken(req: Request, res: Response, idToken: string) {
    await ensurePostgresSeeded();

    if (!idToken) {
      throw new AuthHttpError(400, 'Missing Firebase ID token.');
    }

    let decoded;
    try {
      decoded = await adminAuth.verifyIdToken(idToken);
    } catch {
      throw new AuthHttpError(401, 'Invalid or expired Google Sign-In credential.');
    }

    const email = decoded.email;
    if (!email) {
      throw new AuthHttpError(400, 'Google account did not supply a verified email address.');
    }

    const ipAddress = req.ip || '127.0.0.1';
    const userAgent = req.headers['user-agent'] || '';
    const deviceLabel = detectDeviceLabel(userAgent);
    const verifiedFromGoogle = Boolean(decoded.email_verified);

    // Link to existing institutional user if email matches, otherwise create scoped user
    const [existing] = await db
      .select()
      .from(users)
      .where(eq(users.email, email.toLowerCase()))
      .limit(1);

    const userRow =
      existing ??
      (await getOrCreateUser(decoded.uid, email, {
        fullName: decoded.name || email.split('@')[0],
        primaryRole: 'STUDENT',
        accountStatus: 'ACTIVE',
        emailVerifiedAt: verifiedFromGoogle ? new Date() : null,
        emailVerificationRequired: !verifiedFromGoogle,
      }));

    if (userRow.accountStatus !== 'ACTIVE') {
      throw new AuthHttpError(
        403,
        'This portal account is suspended or pending administrative activation.'
      );
    }

    await db.insert(loginEvents).values({
      userId: userRow.id,
      identifier: email,
      authMethod: 'GOOGLE',
      outcome: 'SUCCESS',
      ipAddress,
      deviceLabel,
    });

    const sessionResult = await issueFullUserSession(res, userRow, {
      ipAddress,
      userAgent,
      rememberMe: false,
    });

    return {
      mfaRequired: false,
      ...sessionResult,
    };
  },

  async requestPasswordRecovery(req: Request, identifier: string) {
    await ensurePostgresSeeded();

    const clean = identifier.trim();
    if (!clean) {
      throw new AuthHttpError(400, 'Please enter your email or registration number.');
    }

    const cleanLower = clean.toLowerCase();
    const cleanUpper = clean.toUpperCase();

    const [userRow] = await db
      .select()
      .from(users)
      .where(or(eq(users.email, cleanLower), eq(users.registrationNumber, cleanUpper)))
      .limit(1);

    if (userRow && userRow.accountStatus === 'ACTIVE') {
      // Invalidate previous active recovery tokens for this user
      await db
        .update(passwordRecoveryTokens)
        .set({ usedAt: new Date() })
        .where(
          and(
            eq(passwordRecoveryTokens.userId, userRow.id),
            isNull(passwordRecoveryTokens.usedAt)
          )
        );

      const rawToken = generateRandomToken('REC', 24);
      const tokenHash = hashTokenSha256(rawToken);
      const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

      await db.insert(passwordRecoveryTokens).values({
        userId: userRow.id,
        tokenHash,
        expiresAt,
        requestedIp: req.ip || '127.0.0.1',
      });

      await recordSecurityAudit({
        userId: userRow.id,
        actorUid: userRow.uid,
        email: userRow.email,
        eventType: 'PASSWORD_RECOVERY_REQUESTED',
        detail: 'Single-use 15-minute password recovery token issued (hashed at rest).',
        req,
      });

      await createSecurityNotification(
        userRow.id,
        'Password recovery requested',
        'A password recovery link valid for 15 minutes was requested for your account. If this was not you, revoke your active sessions immediately.',
        '/staff/security'
      );
    }

    // Strict anti-enumeration response — never leaks whether account exists or raw token
    return {
      message:
        'If an active HI-TECH College portal account matches those details, a single-use 15-minute password recovery link has been dispatched.',
    };
  },

  async completePasswordRecovery(req: Request, token: string, newPassword: string) {
    await ensurePostgresSeeded();

    if (!token.trim()) {
      throw new AuthHttpError(400, 'Recovery token is required.');
    }
    const strengthErr = validatePasswordStrength(newPassword);
    if (strengthErr) {
      throw new AuthHttpError(400, strengthErr);
    }

    const tokenHash = hashTokenSha256(token);
    const [tokenRow] = await db
      .select()
      .from(passwordRecoveryTokens)
      .where(eq(passwordRecoveryTokens.tokenHash, tokenHash))
      .limit(1);

    if (!tokenRow || tokenRow.usedAt || tokenRow.expiresAt.getTime() < Date.now()) {
      throw new AuthHttpError(
        400,
        'This password recovery link is invalid, expired, or has already been used.'
      );
    }

    const newHash = hashPasswordScrypt(newPassword);
    const now = new Date();

    await db
      .update(passwordRecoveryTokens)
      .set({ usedAt: now })
      .where(eq(passwordRecoveryTokens.id, tokenRow.id));

    await db
      .update(users)
      .set({
        passwordHash: newHash,
        mustChangePassword: false,
        passwordChangedAt: now,
        updatedAt: now,
      })
      .where(eq(users.id, tokenRow.userId));

    // Sync to JSON registration store if applicable
    const [userRow] = await db
      .select()
      .from(users)
      .where(eq(users.id, tokenRow.userId))
      .limit(1);

    if (userRow) {
      const store = getDb();
      const reg = store.registrations.find(
        (r) => r.email.toLowerCase() === userRow.email.toLowerCase()
      );
      if (reg) {
        reg.passwordHash = newHash;
        reg.mustChangePasswordOnFirstLogin = false;
        reg.updatedAt = now.toISOString();
        saveDb(store);
      }

      // Revoke all existing sessions for security
      await db
        .update(userSessions)
        .set({ revokedAt: now })
        .where(and(eq(userSessions.userId, userRow.id), isNull(userSessions.revokedAt)));

      await db.insert(loginEvents).values({
        userId: userRow.id,
        identifier: userRow.email,
        authMethod: 'PASSWORD_RESET',
        outcome: 'SUCCESS',
        ipAddress: req.ip || '127.0.0.1',
        deviceLabel: detectDeviceLabel(req.headers['user-agent']),
      });

      await recordSecurityAudit({
        userId: userRow.id,
        actorUid: userRow.uid,
        email: userRow.email,
        eventType: 'PASSWORD_RECOVERY_COMPLETED',
        detail: 'Password updated via single-use recovery token and all existing sessions revoked.',
        req,
      });

      await createSecurityNotification(
        userRow.id,
        'Password successfully reset',
        'Your HI-TECH College portal password was reset and all previous active sessions were signed out.',
        '/staff/security'
      );
    }

    return { message: 'Password updated successfully. You may now sign in with your new password.' };
  },

  async changePassword(
    pgUserId: number,
    currentSessionId: string | null,
    currentPassword: string,
    newPassword: string,
    req?: Request,
    res?: Response
  ) {
    await ensurePostgresSeeded();

    const [userRow] = await db
      .select()
      .from(users)
      .where(eq(users.id, pgUserId))
      .limit(1);
    if (!userRow) throw new AuthHttpError(404, 'User account not found.');

    if (!verifyPasswordScrypt(currentPassword, userRow.passwordHash)) {
      await recordSecurityAudit({
        userId: userRow.id,
        actorUid: userRow.uid,
        email: userRow.email,
        eventType: 'PASSWORD_CHANGE_FAILED',
        detail: 'Rejected password change because current/temporary password did not match.',
        req,
      });
      throw new AuthHttpError(401, 'Current or temporary password is incorrect.');
    }

    const strengthErr = validatePasswordStrength(newPassword);
    if (strengthErr) {
      throw new AuthHttpError(400, strengthErr);
    }

    if (verifyPasswordScrypt(newPassword, userRow.passwordHash)) {
      throw new AuthHttpError(
        400,
        'Your new password must be different from your temporary or current password.'
      );
    }

    const wasFirstLoginChange = userRow.mustChangePassword;
    const newHash = hashPasswordScrypt(newPassword);
    const now = new Date();

    const [updatedUser] = await db
      .update(users)
      .set({
        passwordHash: newHash,
        mustChangePassword: false,
        passwordChangedAt: now,
        updatedAt: now,
      })
      .where(eq(users.id, userRow.id))
      .returning();

    // Sync to store registration if present
    const store = getDb();
    const reg = store.registrations.find(
      (r) => r.email.toLowerCase() === userRow.email.toLowerCase()
    );
    if (reg) {
      reg.passwordHash = newHash;
      reg.mustChangePasswordOnFirstLogin = false;
      reg.updatedAt = now.toISOString();
      saveDb(store);
    }

    // Revoke all old active sessions; if res is available, rotate into a clean fresh session
    await db
      .update(userSessions)
      .set({ revokedAt: now })
      .where(
        and(
          eq(userSessions.userId, userRow.id),
          isNull(userSessions.revokedAt)
        )
      );

    let rotatedSessionId = currentSessionId;
    if (res && req) {
      const rotated = await issueFullUserSession(res, updatedUser, {
        ipAddress: req.ip || '127.0.0.1',
        userAgent: String(req.headers['user-agent'] || ''),
        rememberMe: false,
      });
      rotatedSessionId = rotated.sessionId;
    } else if (currentSessionId) {
      // Keep current session active when called without HTTP response context
      await db
        .update(userSessions)
        .set({ revokedAt: null })
        .where(eq(userSessions.id, currentSessionId));
    }

    await recordSecurityAudit({
      userId: userRow.id,
      actorUid: userRow.uid,
      email: userRow.email,
      eventType: wasFirstLoginChange ? 'FIRST_LOGIN_PASSWORD_CHANGED' : 'PASSWORD_CHANGED',
      detail: wasFirstLoginChange
        ? 'Completed mandatory first-login temporary password replacement and invalidated prior sessions.'
        : 'Updated portal password and invalidated prior sessions.',
      req,
    });

    await createSecurityNotification(
      userRow.id,
      'Account password changed',
      'Your HI-TECH College portal password was updated and previous active sessions were invalidated.',
      '/staff/security'
    );

    const needsEmailVerification =
      updatedUser.emailVerificationRequired && !updatedUser.emailVerifiedAt;
    if (needsEmailVerification) {
      await dispatchEmailVerificationCodeInternal(updatedUser, req, {
        isResend: false,
        skipCooldownIfActive: true,
      }).catch(() => undefined);
    }

    const nextStep = needsEmailVerification
      ? 'VERIFY_EMAIL'
      : updatedUser.requiresProfileCompletion
      ? 'COMPLETE_PROFILE'
      : 'DASHBOARD';

    return {
      message: needsEmailVerification
        ? 'Password updated. Please verify your email address using the 6-digit code sent to you.'
        : 'Password changed successfully.',
      nextStep,
      destination: resolveSecurityRedirect(updatedUser),
      requiresEmailVerification: needsEmailVerification,
      requiresProfileCompletion: updatedUser.requiresProfileCompletion,
      sessionId: rotatedSessionId,
      user: serializePortalUser(updatedUser),
    };
  },

  async sendEmailVerification(pgUserId: number, req?: Request, options?: { isResend?: boolean }) {
    await ensurePostgresSeeded();

    const [userRow] = await db
      .select()
      .from(users)
      .where(eq(users.id, pgUserId))
      .limit(1);
    if (!userRow) throw new AuthHttpError(404, 'User account not found.');

    if (userRow.emailVerifiedAt && !userRow.emailVerificationRequired) {
      return {
        alreadyVerified: true,
        email: userRow.email,
        maskedEmail: maskEmailAddress(userRow.email),
        emailVerifiedAt: userRow.emailVerifiedAt.toISOString(),
        destination: resolveSecurityRedirect(userRow),
        message: 'Your email address is already verified.',
      };
    }

    return dispatchEmailVerificationCodeInternal(userRow, req, {
      isResend: Boolean(options?.isResend),
      skipCooldownIfActive: !options?.isResend,
    });
  },

  async verifyEmailOtp(pgUserId: number, rawCode: string, req?: Request) {
    await ensurePostgresSeeded();

    const normalizedCode = rawCode.replace(/\s+/g, '');
    if (!/^\d{6}$/.test(normalizedCode)) {
      throw new AuthHttpError(400, 'Enter the 6-digit numeric verification code.');
    }

    const [userRow] = await db
      .select()
      .from(users)
      .where(eq(users.id, pgUserId))
      .limit(1);
    if (!userRow) throw new AuthHttpError(404, 'User account not found.');

    if (userRow.emailVerifiedAt && !userRow.emailVerificationRequired) {
      return {
        verified: true,
        emailVerifiedAt: userRow.emailVerifiedAt.toISOString(),
        destination: resolveSecurityRedirect(userRow),
        nextStep: userRow.requiresProfileCompletion ? 'COMPLETE_PROFILE' : 'DASHBOARD',
        user: serializePortalUser(userRow),
        message: 'Your email address is already verified.',
      };
    }

    const [latestToken] = await db
      .select()
      .from(emailVerificationTokens)
      .where(
        and(
          eq(emailVerificationTokens.userId, userRow.id),
          isNull(emailVerificationTokens.usedAt)
        )
      )
      .orderBy(desc(emailVerificationTokens.createdAt))
      .limit(1);

    if (!latestToken) {
      throw new AuthHttpError(
        400,
        'No active verification code found. Please request a new 6-digit code.',
        'OTP_NOT_FOUND'
      );
    }

    const now = new Date();
    if (latestToken.expiresAt.getTime() < now.getTime()) {
      await db
        .update(emailVerificationTokens)
        .set({ usedAt: now })
        .where(eq(emailVerificationTokens.id, latestToken.id));
      await recordSecurityAudit({
        userId: userRow.id,
        actorUid: userRow.uid,
        email: userRow.email,
        eventType: 'EMAIL_VERIFY_FAILED',
        detail: 'Verification failed because 6-digit OTP expired (10-minute window exceeded).',
        req,
      });
      throw new AuthHttpError(
        400,
        'This verification code has expired. Please resend a fresh 6-digit code.',
        'OTP_EXPIRED'
      );
    }

    if (latestToken.attempts >= EMAIL_OTP_MAX_ATTEMPTS) {
      await db
        .update(emailVerificationTokens)
        .set({ usedAt: now })
        .where(eq(emailVerificationTokens.id, latestToken.id));
      throw new AuthHttpError(
        429,
        'Too many invalid attempts for this verification code. Please resend a new 6-digit code.',
        'OTP_ATTEMPTS_EXCEEDED'
      );
    }

    const candidateHash = hashEmailVerificationCode(userRow.id, normalizedCode);
    if (!verifyTimingSafeHex(latestToken.codeHash, candidateHash)) {
      const nextAttempts = latestToken.attempts + 1;
      const lockedOut = nextAttempts >= EMAIL_OTP_MAX_ATTEMPTS;
      await db
        .update(emailVerificationTokens)
        .set({
          attempts: nextAttempts,
          ...(lockedOut ? { usedAt: now } : {}),
        })
        .where(eq(emailVerificationTokens.id, latestToken.id));

      await recordSecurityAudit({
        userId: userRow.id,
        actorUid: userRow.uid,
        email: userRow.email,
        eventType: 'EMAIL_VERIFY_FAILED',
        detail: `Invalid 6-digit email verification code entered (attempt ${nextAttempts}/${EMAIL_OTP_MAX_ATTEMPTS}).`,
        req,
      });

      if (lockedOut) {
        throw new AuthHttpError(
          429,
          'Maximum verification attempts reached. Please resend a new 6-digit code.',
          'OTP_ATTEMPTS_EXCEEDED'
        );
      }

      const remaining = EMAIL_OTP_MAX_ATTEMPTS - nextAttempts;
      throw new AuthHttpError(
        400,
        `Invalid verification code. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`,
        'OTP_INVALID'
      );
    }

    await db
      .update(emailVerificationTokens)
      .set({ usedAt: now })
      .where(eq(emailVerificationTokens.id, latestToken.id));

    const [updatedUser] = await db
      .update(users)
      .set({
        emailVerifiedAt: now,
        emailVerificationRequired: false,
        updatedAt: now,
      })
      .where(eq(users.id, userRow.id))
      .returning();

    await recordSecurityAudit({
      userId: userRow.id,
      actorUid: userRow.uid,
      email: userRow.email,
      eventType: 'EMAIL_VERIFIED',
      detail: 'Email address verified via 6-digit OTP.',
      req,
    });

    await createSecurityNotification(
      userRow.id,
      'Email address verified',
      'Your HI-TECH College email address has been verified successfully.',
      resolveDestinationForRole(userRow.primaryRole)
    );

    const nextStep = updatedUser.mustChangePassword
      ? 'CHANGE_PASSWORD'
      : updatedUser.requiresProfileCompletion
      ? 'COMPLETE_PROFILE'
      : 'DASHBOARD';

    return {
      verified: true,
      emailVerifiedAt: now.toISOString(),
      nextStep,
      destination: resolveSecurityRedirect(updatedUser),
      user: serializePortalUser(updatedUser),
      message: 'Email verified successfully. Redirecting to your portal workspace.',
    };
  },

  async getSecurityStatus(pgUserId: number) {
    await ensurePostgresSeeded();

    const [userRow] = await db
      .select()
      .from(users)
      .where(eq(users.id, pgUserId))
      .limit(1);
    if (!userRow) throw new AuthHttpError(404, 'User account not found.');

    const activeSessions = await db
      .select({ id: userSessions.id })
      .from(userSessions)
      .where(
        and(
          eq(userSessions.userId, pgUserId),
          isNull(userSessions.revokedAt),
          gt(userSessions.expiresAt, new Date())
        )
      );

    const [latestOtp] = await db
      .select()
      .from(emailVerificationTokens)
      .where(eq(emailVerificationTokens.userId, pgUserId))
      .orderBy(desc(emailVerificationTokens.createdAt))
      .limit(1);

    const nowMs = Date.now();
    const cooldownRemainingSeconds = latestOtp
      ? Math.max(0, Math.ceil((latestOtp.createdAt.getTime() + EMAIL_OTP_COOLDOWN_MS - nowMs) / 1000))
      : 0;

    return {
      ...serializePortalUser(userRow),
      maskedEmail: maskEmailAddress(userRow.email),
      destination: resolveDestinationForRole(userRow.primaryRole),
      securityRedirect: resolveSecurityRedirect(userRow),
      activeSessionsCount: activeSessions.length,
      cooldownRemainingSeconds,
      otpExpiresAt:
        latestOtp && !latestOtp.usedAt && latestOtp.expiresAt.getTime() > nowMs
          ? latestOtp.expiresAt.toISOString()
          : null,
    };
  },

  async listSecurityAuditLogs(limit = 50) {
    await ensurePostgresSeeded();
    const safeLimit = Math.min(200, Math.max(1, limit));
    const rows = await db
      .select()
      .from(authSecurityAuditLogs)
      .orderBy(desc(authSecurityAuditLogs.createdAt))
      .limit(safeLimit);

    return rows.map((row) => ({
      id: row.id,
      userId: row.userId,
      actorUid: row.actorUid,
      email: row.email,
      eventType: row.eventType,
      detail: row.detail,
      ipAddress: row.ipAddress,
      userAgent: row.userAgent,
      createdAt: row.createdAt.toISOString(),
    }));
  },

  async completeOnboardingProfile(
    pgUserId: number,
    input: { phoneNumber?: string; address?: string; fullName?: string }
  ) {
    await ensurePostgresSeeded();

    const [userRow] = await db
      .select()
      .from(users)
      .where(eq(users.id, pgUserId))
      .limit(1);
    if (!userRow) throw new AuthHttpError(404, 'User account not found.');

    if (userRow.mustChangePassword) {
      throw new AuthHttpError(
        403,
        'Change your temporary password before completing your profile.',
        'PASSWORD_CHANGE_REQUIRED'
      );
    }
    if (userRow.emailVerificationRequired && !userRow.emailVerifiedAt) {
      throw new AuthHttpError(
        403,
        'Verify your email address before completing your profile.',
        'EMAIL_VERIFICATION_REQUIRED'
      );
    }

    const now = new Date();
    await db
      .update(users)
      .set({
        fullName: input.fullName?.trim() || userRow.fullName,
        requiresProfileCompletion: false,
        updatedAt: now,
      })
      .where(eq(users.id, userRow.id));

    await db
      .update(studentProfiles)
      .set({
        phoneNumber: input.phoneNumber?.trim() || undefined,
        address: input.address?.trim() || undefined,
        profileCompleted: true,
        updatedAt: now,
      })
      .where(eq(studentProfiles.userId, userRow.id));

    return { completed: true };
  },

  async logoutSession(sessionId: string | null, res: Response) {
    if (sessionId) {
      await db
        .update(userSessions)
        .set({ revokedAt: new Date() })
        .where(eq(userSessions.id, sessionId));
    }
    clearSessionCookie(res);
  },

  async logoutAllSessions(pgUserId: number, res: Response) {
    await db
      .update(userSessions)
      .set({ revokedAt: new Date() })
      .where(and(eq(userSessions.userId, pgUserId), isNull(userSessions.revokedAt)));
    clearSessionCookie(res);
  },

  getStaffRoleCodes(): StaffRoleCode[] {
    return [
      'ADMIN',
      'PRINCIPAL',
      'REGISTRAR',
      'FINANCE_OFFICER',
      'HR',
      'LECTURER',
      'LIBRARIAN',
      'IT_SUPPORT',
      'HOD',
      'ADMISSIONS_OFFICER',
      'EXAMINATIONS_OFFICER',
      'QUALITY_ASSURANCE',
      'STUDENT_AFFAIRS',
      'HOSTEL_OFFICER',
      'ICT_TECHNICIAN',
      'PROCUREMENT_OFFICER',
      'STORES_OFFICER',
      'COMMUNICATIONS_OFFICER',
      'RECEPTIONIST',
      'SECURITY_OFFICER',
      'TRANSPORT_OFFICER',
    ];
  },
};
```

---

## `server/modules/mfa/mfa.service.ts`

```typescript
import crypto from 'node:crypto';
import QRCode from 'qrcode';
import { and, desc, eq, isNull } from 'drizzle-orm';
import type { Request, Response } from 'express';
import { db } from '../../../src/db/index.ts';
import {
  loginEvents,
  mfaBackupCodes,
  mfaChallenges,
  mfaSettings,
  notificationDeliveries,
  notifications,
  trustedDevices,
  users,
} from '../../../src/db/schema.ts';
import {
  decryptSecret,
  detectDeviceLabel,
  encryptSecret,
  generateBackupCodes,
  generateBase32Secret,
  generateRandomToken,
  hashTokenSha256,
  verifyPasswordScrypt,
  verifyTotpCode,
} from '../../lib/crypto.ts';
import { ensurePostgresSeeded } from '../../lib/pg-sync.ts';
import { TRUSTED_DEVICE_COOKIE_NAME } from '../../middleware/auth.ts';
import { AuthHttpError, issueFullUserSession } from '../auth/auth.service.ts';

const PRIVILEGED_ROLES = new Set([
  'ADMIN',
  'PRINCIPAL',
  'FINANCE_OFFICER',
  'HR',
  'REGISTRAR',
  'EXAMINATIONS_OFFICER',
]);

async function recordSecurityAlert(userId: number, title: string, message: string) {
  const notifId = `notif-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
  await db.insert(notifications).values({
    id: notifId,
    recipientUserId: userId,
    category: 'SECURITY',
    priority: 'HIGH',
    title,
    message,
    actionUrl: '/staff/security',
    senderName: 'HI-TECH Security & MFA',
  });
  await db.insert(notificationDeliveries).values({
    id: `ndel-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    notificationId: notifId,
    channel: 'IN_APP',
    status: 'DELIVERED',
  });
}

export const mfaService = {
  async getStatus(pgUserId: number) {
    await ensurePostgresSeeded();
    const [userRow] = await db.select().from(users).where(eq(users.id, pgUserId)).limit(1);
    if (!userRow) throw new AuthHttpError(404, 'User account not found.');

    const [settings] = await db
      .select()
      .from(mfaSettings)
      .where(eq(mfaSettings.userId, pgUserId))
      .limit(1);

    const unusedCodes = await db
      .select()
      .from(mfaBackupCodes)
      .where(and(eq(mfaBackupCodes.userId, pgUserId), isNull(mfaBackupCodes.usedAt)));

    const devices = await db
      .select()
      .from(trustedDevices)
      .where(and(eq(trustedDevices.userId, pgUserId), isNull(trustedDevices.revokedAt)))
      .orderBy(desc(trustedDevices.lastUsedAt));

    return {
      mfaEnabled: userRow.mfaEnabled,
      method: settings?.method ?? 'TOTP',
      verifiedAt: settings?.verifiedAt ?? null,
      privilegedRolePolicy: PRIVILEGED_ROLES.has(userRow.primaryRole),
      remainingBackupCodes: unusedCodes.length,
      trustedDevices: devices.map((d) => ({
        id: d.id,
        deviceLabel: d.deviceLabel,
        ipAddress: d.ipAddress,
        lastUsedAt: d.lastUsedAt,
        expiresAt: d.expiresAt,
      })),
    };
  },

  async startEnrollment(pgUserId: number) {
    await ensurePostgresSeeded();
    const [userRow] = await db.select().from(users).where(eq(users.id, pgUserId)).limit(1);
    if (!userRow) throw new AuthHttpError(404, 'User account not found.');

    const secret = generateBase32Secret(20);
    const encryptedPending = encryptSecret(secret);

    const [existing] = await db
      .select()
      .from(mfaSettings)
      .where(eq(mfaSettings.userId, pgUserId))
      .limit(1);

    if (existing) {
      await db
        .update(mfaSettings)
        .set({ pendingSecret: encryptedPending, updatedAt: new Date() })
        .where(eq(mfaSettings.id, existing.id));
    } else {
      await db.insert(mfaSettings).values({
        userId: pgUserId,
        method: 'TOTP',
        encryptedSecret: encryptedPending,
        pendingSecret: encryptedPending,
        enforcedByPolicy: PRIVILEGED_ROLES.has(userRow.primaryRole),
      });
    }

    const label = encodeURIComponent(`HI-TECH College:${userRow.email}`);
    const issuer = encodeURIComponent('HI-TECH College');
    const otpauthUri = `otpauth://totp/${label}?secret=${secret}&issuer=${issuer}&algorithm=SHA1&digits=6&period=30`;
    const qrDataUrl = await QRCode.toDataURL(otpauthUri, { width: 220, margin: 1 });

    return {
      qrDataUrl,
      otpauthUri,
      manualKey: secret,
    };
  },

  async confirmEnrollment(pgUserId: number, code: string) {
    await ensurePostgresSeeded();
    const [settings] = await db
      .select()
      .from(mfaSettings)
      .where(eq(mfaSettings.userId, pgUserId))
      .limit(1);

    const encrypted = settings?.pendingSecret || settings?.encryptedSecret;
    if (!settings || !encrypted) {
      throw new AuthHttpError(400, 'Start authenticator setup before confirming.');
    }

    const secret = decryptSecret(encrypted);
    if (!verifyTotpCode(secret, code)) {
      throw new AuthHttpError(400, 'Invalid 6-digit authenticator verification code.');
    }

    const now = new Date();
    await db
      .update(mfaSettings)
      .set({
        encryptedSecret: encrypted,
        pendingSecret: null,
        verifiedAt: now,
        updatedAt: now,
      })
      .where(eq(mfaSettings.id, settings.id));

    await db
      .update(users)
      .set({ mfaEnabled: true, updatedAt: now })
      .where(eq(users.id, pgUserId));

    // Generate 10 one-time hashed backup codes
    await db.delete(mfaBackupCodes).where(eq(mfaBackupCodes.userId, pgUserId));
    const plaintextCodes = generateBackupCodes(10);
    await db.insert(mfaBackupCodes).values(
      plaintextCodes.map((c) => ({
        userId: pgUserId,
        codeHash: hashTokenSha256(c.replace(/-/g, '').toUpperCase()),
      }))
    );

    await recordSecurityAlert(
      pgUserId,
      'Multi-Factor Authentication enabled',
      'Authenticator TOTP verification and 10 single-use backup codes were activated on your account.'
    );

    return {
      mfaEnabled: true,
      backupCodes: plaintextCodes,
    };
  },

  async sendEmailOtpForChallenge(challengeToken: string) {
    await ensurePostgresSeeded();
    const challengeHash = hashTokenSha256(challengeToken);
    const [challenge] = await db
      .select()
      .from(mfaChallenges)
      .where(eq(mfaChallenges.challengeTokenHash, challengeHash))
      .limit(1);

    if (!challenge || challenge.consumedAt || challenge.expiresAt.getTime() < Date.now()) {
      throw new AuthHttpError(400, 'MFA verification session has expired. Please sign in again.');
    }

    const otp = String(crypto.randomInt(100000, 999999));
    await db
      .update(mfaChallenges)
      .set({ emailOtpHash: hashTokenSha256(otp) })
      .where(eq(mfaChallenges.id, challenge.id));

    await recordSecurityAlert(
      challenge.userId,
      'Login verification OTP issued',
      'A one-time verification code was dispatched for your portal sign-in challenge.'
    );

    return {
      dispatched: true,
      message: 'A 6-digit verification code has been sent to your registered college email.',
    };
  },

  async verifyChallenge(
    req: Request,
    res: Response,
    input: {
      challengeToken: string;
      code: string;
      method: 'TOTP' | 'BACKUP_CODE' | 'EMAIL_OTP';
      trustDevice?: boolean;
    }
  ) {
    await ensurePostgresSeeded();
    const challengeHash = hashTokenSha256(input.challengeToken);
    const [challenge] = await db
      .select()
      .from(mfaChallenges)
      .where(eq(mfaChallenges.challengeTokenHash, challengeHash))
      .limit(1);

    if (!challenge || challenge.consumedAt || challenge.expiresAt.getTime() < Date.now()) {
      throw new AuthHttpError(400, 'MFA challenge expired or already used. Please sign in again.');
    }

    if (challenge.attempts >= 5) {
      throw new AuthHttpError(429, 'Too many failed MFA attempts. Please restart sign-in.');
    }

    const [userRow] = await db
      .select()
      .from(users)
      .where(eq(users.id, challenge.userId))
      .limit(1);
    if (!userRow) throw new AuthHttpError(404, 'User not found.');

    let verified = false;

    if (input.method === 'TOTP') {
      const [settings] = await db
        .select()
        .from(mfaSettings)
        .where(eq(mfaSettings.userId, userRow.id))
        .limit(1);
      if (settings?.encryptedSecret) {
        const secret = decryptSecret(settings.encryptedSecret);
        verified = verifyTotpCode(secret, input.code);
      }
    } else if (input.method === 'EMAIL_OTP') {
      const candidateHash = hashTokenSha256(input.code.replace(/\s+/g, ''));
      verified = Boolean(challenge.emailOtpHash && challenge.emailOtpHash === candidateHash);
    } else if (input.method === 'BACKUP_CODE') {
      const normalized = input.code.replace(/[-\s]+/g, '').toUpperCase();
      const candidateHash = hashTokenSha256(normalized);
      const [backup] = await db
        .select()
        .from(mfaBackupCodes)
        .where(
          and(
            eq(mfaBackupCodes.userId, userRow.id),
            eq(mfaBackupCodes.codeHash, candidateHash),
            isNull(mfaBackupCodes.usedAt)
          )
        )
        .limit(1);
      if (backup) {
        verified = true;
        await db
          .update(mfaBackupCodes)
          .set({ usedAt: new Date() })
          .where(eq(mfaBackupCodes.id, backup.id));
      }
    }

    if (!verified) {
      await db
        .update(mfaChallenges)
        .set({ attempts: challenge.attempts + 1 })
        .where(eq(mfaChallenges.id, challenge.id));
      await db.insert(loginEvents).values({
        userId: userRow.id,
        identifier: userRow.email,
        authMethod: `MFA_${input.method}`,
        outcome: 'FAILED',
        failureReason: 'INVALID_MFA_CODE',
        ipAddress: req.ip || '127.0.0.1',
        deviceLabel: detectDeviceLabel(req.headers['user-agent']),
      });
      throw new AuthHttpError(401, 'Invalid verification code.');
    }

    const now = new Date();
    await db
      .update(mfaChallenges)
      .set({ consumedAt: now })
      .where(eq(mfaChallenges.id, challenge.id));

    const ipAddress = req.ip || '127.0.0.1';
    const userAgent = req.headers['user-agent'] || '';
    const deviceLabel = detectDeviceLabel(userAgent);

    if (input.trustDevice) {
      const rawDeviceToken = generateRandomToken('TRD', 24);
      const deviceHash = hashTokenSha256(rawDeviceToken);
      const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
      await db.insert(trustedDevices).values({
        id: `trd-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
        userId: userRow.id,
        deviceTokenHash: deviceHash,
        deviceLabel,
        ipAddress,
        expiresAt,
      });
      res.cookie(TRUSTED_DEVICE_COOKIE_NAME, rawDeviceToken, {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        maxAge: 30 * 24 * 60 * 60 * 1000,
      });
    }

    await db.insert(loginEvents).values({
      userId: userRow.id,
      identifier: userRow.email,
      authMethod: `MFA_${input.method}`,
      outcome: 'SUCCESS',
      ipAddress,
      deviceLabel,
    });

    const sessionResult = await issueFullUserSession(res, userRow, {
      ipAddress,
      userAgent,
      rememberMe: challenge.rememberMe,
    });

    return {
      mfaRequired: false,
      ...sessionResult,
    };
  },

  async disableMfa(pgUserId: number, currentPassword: string) {
    await ensurePostgresSeeded();
    const [userRow] = await db.select().from(users).where(eq(users.id, pgUserId)).limit(1);
    if (!userRow) throw new AuthHttpError(404, 'User not found.');

    if (!verifyPasswordScrypt(currentPassword, userRow.passwordHash)) {
      throw new AuthHttpError(401, 'Current password confirmation failed.');
    }

    const now = new Date();
    await db
      .update(users)
      .set({ mfaEnabled: false, updatedAt: now })
      .where(eq(users.id, pgUserId));
    await db.delete(mfaBackupCodes).where(eq(mfaBackupCodes.userId, pgUserId));
    await db.delete(mfaSettings).where(eq(mfaSettings.userId, pgUserId));

    await recordSecurityAlert(
      pgUserId,
      'Multi-Factor Authentication disabled',
      'MFA was disabled on your account after password verification. Re-enable MFA immediately if unexpected.'
    );

    return { mfaEnabled: false };
  },

  async regenerateBackupCodes(pgUserId: number, currentPassword: string) {
    await ensurePostgresSeeded();
    const [userRow] = await db.select().from(users).where(eq(users.id, pgUserId)).limit(1);
    if (!userRow) throw new AuthHttpError(404, 'User not found.');
    if (!userRow.mfaEnabled) {
      throw new AuthHttpError(400, 'Enable MFA before generating backup recovery codes.');
    }
    if (!verifyPasswordScrypt(currentPassword, userRow.passwordHash)) {
      throw new AuthHttpError(401, 'Current password confirmation failed.');
    }

    await db.delete(mfaBackupCodes).where(eq(mfaBackupCodes.userId, pgUserId));
    const plaintextCodes = generateBackupCodes(10);
    await db.insert(mfaBackupCodes).values(
      plaintextCodes.map((c) => ({
        userId: pgUserId,
        codeHash: hashTokenSha256(c.replace(/-/g, '').toUpperCase()),
      }))
    );

    await recordSecurityAlert(
      pgUserId,
      'MFA backup recovery codes regenerated',
      '10 fresh single-use MFA backup recovery codes were generated. Previous backup codes are now invalid.'
    );

    return { backupCodes: plaintextCodes };
  },

  async revokeTrustedDevice(pgUserId: number, deviceId: string) {
    await ensurePostgresSeeded();
    await db
      .update(trustedDevices)
      .set({ revokedAt: new Date() })
      .where(and(eq(trustedDevices.id, deviceId), eq(trustedDevices.userId, pgUserId)));
    return { revoked: true };
  },
};
```

---

## `server/modules/notifications/notifications.routes.ts`

```typescript
import crypto from 'node:crypto';
import { and, count, desc, eq, isNull } from 'drizzle-orm';
import { Router } from 'express';
import { db } from '../../../src/db/index.ts';
import {
  broadcastCampaigns,
  notificationDeliveries,
  notificationPreferences,
  notificationTemplates,
  notifications,
  pushSubscriptions,
  users,
} from '../../../src/db/schema.ts';
import { ensurePostgresSeeded } from '../../lib/pg-sync.ts';
import { requireAuth, requirePortalAuth } from '../../middleware/auth.ts';

const router = Router();

const DEFAULT_CATEGORIES = ['SECURITY', 'ACADEMIC', 'DOCUMENT', 'FINANCE', 'ADMISSIONS', 'GENERAL'] as const;
const BROADCAST_ROLES = new Set([
  'ADMIN',
  'PRINCIPAL',
  'REGISTRAR',
  'COMMUNICATIONS_OFFICER',
  'STUDENT_AFFAIRS',
  'IT_SUPPORT',
]);

// User Notification Center Endpoints
router.get('/', requirePortalAuth, async (req, res) => {
  try {
    await ensurePostgresSeeded();
    const pgUserId = req.portalUser?.pgUserId;
    if (!pgUserId) {
      res.json({ success: true, data: { items: [], unreadCount: 0 } });
      return;
    }

    const category = String(req.query.category ?? 'ALL').toUpperCase();
    const unreadOnly = req.query.unreadOnly === 'true';
    const includeArchived = req.query.archived === 'true';

    const rows = await db
      .select()
      .from(notifications)
      .where(eq(notifications.recipientUserId, pgUserId))
      .orderBy(desc(notifications.createdAt))
      .limit(100);

    const filtered = rows.filter((n) => {
      if (!includeArchived && n.archivedAt) return false;
      if (includeArchived && !n.archivedAt) return false;
      if (category !== 'ALL' && n.category !== category) return false;
      if (unreadOnly && n.readAt) return false;
      return true;
    });

    const unreadCount = rows.filter((n) => !n.readAt && !n.archivedAt).length;

    res.json({
      success: true,
      data: {
        items: filtered,
        unreadCount,
      },
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Unable to fetch notifications.',
    });
  }
});

router.get('/unread-count', requirePortalAuth, async (req, res) => {
  try {
    await ensurePostgresSeeded();
    const pgUserId = req.portalUser?.pgUserId;
    if (!pgUserId) {
      res.json({ success: true, data: { unreadCount: 0 } });
      return;
    }
    const [{ value }] = await db
      .select({ value: count() })
      .from(notifications)
      .where(
        and(
          eq(notifications.recipientUserId, pgUserId),
          isNull(notifications.readAt),
          isNull(notifications.archivedAt)
        )
      );
    res.json({ success: true, data: { unreadCount: Number(value) } });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Unable to fetch unread count.',
    });
  }
});

router.post('/read-all', requirePortalAuth, async (req, res) => {
  try {
    await ensurePostgresSeeded();
    const pgUserId = req.portalUser?.pgUserId;
    if (!pgUserId) {
      res.json({ success: true, data: { updated: true } });
      return;
    }
    await db
      .update(notifications)
      .set({ readAt: new Date() })
      .where(and(eq(notifications.recipientUserId, pgUserId), isNull(notifications.readAt)));
    res.json({ success: true, data: { updated: true } });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Failed to mark notifications read.',
    });
  }
});

router.post('/:id/read', requirePortalAuth, async (req, res) => {
  try {
    await ensurePostgresSeeded();
    const pgUserId = req.portalUser?.pgUserId;
    if (!pgUserId) {
      res.status(400).json({ success: false, error: 'Portal user required.' });
      return;
    }
    await db
      .update(notifications)
      .set({ readAt: new Date() })
      .where(
        and(
          eq(notifications.id, String(req.params.id)),
          eq(notifications.recipientUserId, pgUserId)
        )
      );
    res.json({ success: true, data: { read: true } });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Failed to mark notification read.',
    });
  }
});

router.post('/:id/archive', requirePortalAuth, async (req, res) => {
  try {
    await ensurePostgresSeeded();
    const pgUserId = req.portalUser?.pgUserId;
    if (!pgUserId) {
      res.status(400).json({ success: false, error: 'Portal user required.' });
      return;
    }
    await db
      .update(notifications)
      .set({ archivedAt: new Date() })
      .where(
        and(
          eq(notifications.id, String(req.params.id)),
          eq(notifications.recipientUserId, pgUserId)
        )
      );
    res.json({ success: true, data: { archived: true } });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Failed to archive notification.',
    });
  }
});

// Notification Preferences
router.get('/preferences', requirePortalAuth, async (req, res) => {
  try {
    await ensurePostgresSeeded();
    const pgUserId = req.portalUser?.pgUserId;
    if (!pgUserId) {
      res.json({ success: true, data: [] });
      return;
    }
    const existing = await db
      .select()
      .from(notificationPreferences)
      .where(eq(notificationPreferences.userId, pgUserId));

    const map = new Map(existing.map((p) => [p.category, p]));
    const items = DEFAULT_CATEGORIES.map((category) => {
      const row = map.get(category);
      return {
        category,
        mandatory: category === 'SECURITY',
        inAppEnabled: category === 'SECURITY' ? true : (row?.inAppEnabled ?? true),
        emailEnabled: row?.emailEnabled ?? true,
        smsEnabled: row?.smsEnabled ?? false,
        pushEnabled: row?.pushEnabled ?? true,
      };
    });

    res.json({ success: true, data: items });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Unable to fetch notification preferences.',
    });
  }
});

router.put('/preferences', requirePortalAuth, async (req, res) => {
  try {
    await ensurePostgresSeeded();
    const pgUserId = req.portalUser?.pgUserId;
    if (!pgUserId) {
      res.status(400).json({ success: false, error: 'Portal user required.' });
      return;
    }
    const items = Array.isArray(req.body?.preferences) ? req.body.preferences : [];
    for (const pref of items) {
      const category = String(pref.category ?? '').toUpperCase();
      if (!DEFAULT_CATEGORIES.includes(category as (typeof DEFAULT_CATEGORIES)[number])) continue;

      // Mandatory SECURITY category cannot disable in-app security alerts
      const inAppEnabled = category === 'SECURITY' ? true : Boolean(pref.inAppEnabled);
      const emailEnabled = category === 'SECURITY' ? true : Boolean(pref.emailEnabled);
      const smsEnabled = Boolean(pref.smsEnabled);
      const pushEnabled = Boolean(pref.pushEnabled);

      await db
        .insert(notificationPreferences)
        .values({
          userId: pgUserId,
          category,
          inAppEnabled,
          emailEnabled,
          smsEnabled,
          pushEnabled,
        })
        .onConflictDoUpdate({
          target: [notificationPreferences.userId, notificationPreferences.category],
          set: {
            inAppEnabled,
            emailEnabled,
            smsEnabled,
            pushEnabled,
            updatedAt: new Date(),
          },
        });
    }
    res.json({ success: true, data: { updated: true } });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Unable to save preferences.',
    });
  }
});

router.post('/push-subscribe', requirePortalAuth, async (req, res) => {
  try {
    await ensurePostgresSeeded();
    const pgUserId = req.portalUser?.pgUserId;
    if (!pgUserId) {
      res.status(400).json({ success: false, error: 'Portal user required.' });
      return;
    }
    const endpoint = String(
      req.body?.endpoint || `https://push.hitech.ac.ke/sub/${crypto.randomBytes(8).toString('hex')}`
    );
    const deviceLabel = String(req.body?.deviceLabel || 'Portal Web Browser');

    const [created] = await db
      .insert(pushSubscriptions)
      .values({
        id: `push-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
        userId: pgUserId,
        endpoint,
        deviceLabel,
        active: true,
      })
      .returning();

    res.json({ success: true, data: created });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Push registration failed.',
    });
  }
});

// Staff & Admin Broadcast Communications
router.get('/admin/templates', requireAuth, async (req, res) => {
  try {
    await ensurePostgresSeeded();
    const rows = await db.select().from(notificationTemplates);
    res.json({ success: true, data: rows });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Unable to load templates.',
    });
  }
});

router.get('/admin/campaigns', requireAuth, async (req, res) => {
  try {
    await ensurePostgresSeeded();
    if (!req.staffUser || !BROADCAST_ROLES.has(req.staffUser.role)) {
      res.status(403).json({ success: false, error: 'Communication campaigns require authorized staff privileges.' });
      return;
    }
    const campaigns = await db
      .select()
      .from(broadcastCampaigns)
      .orderBy(desc(broadcastCampaigns.createdAt))
      .limit(30);
    res.json({ success: true, data: campaigns });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Unable to load broadcast campaigns.',
    });
  }
});

router.post('/admin/broadcast', requireAuth, async (req, res) => {
  try {
    await ensurePostgresSeeded();
    if (!req.staffUser || !BROADCAST_ROLES.has(req.staffUser.role)) {
      res.status(403).json({
        success: false,
        error: 'Access denied: publishing broadcasts requires Communications, Registrar, Principal, or Admin role.',
      });
      return;
    }

    const title = String(req.body?.title ?? '').trim();
    const message = String(req.body?.message ?? '').trim();
    const category = String(req.body?.category ?? 'GENERAL').toUpperCase();
    const targetAudience = String(req.body?.targetAudience ?? 'ALL_USERS').toUpperCase();
    const targetScopeValue = req.body?.targetScopeValue ? String(req.body.targetScopeValue) : null;
    const priority = String(req.body?.priority ?? 'NORMAL').toUpperCase();
    const channels = Array.isArray(req.body?.channels) && req.body.channels.length > 0
      ? req.body.channels.map((c: unknown) => String(c).toUpperCase())
      : ['IN_APP'];

    if (!title || !message) {
      res.status(400).json({ success: false, error: 'Title and message are required for a broadcast.' });
      return;
    }

    const allUsers = await db.select().from(users).where(eq(users.accountStatus, 'ACTIVE'));
    const recipients = allUsers.filter((u) => {
      if (targetAudience === 'ALL_STUDENTS') return u.primaryRole === 'STUDENT';
      if (targetAudience === 'ALL_STAFF') return u.primaryRole !== 'STUDENT' && u.primaryRole !== 'PARENT';
      if (targetAudience === 'CAMPUS' && targetScopeValue) return u.campusId === targetScopeValue;
      if (targetAudience === 'ROLE' && targetScopeValue) return u.primaryRole === targetScopeValue;
      return true;
    });

    const campaignId = `cmp-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
    const [campaign] = await db
      .insert(broadcastCampaigns)
      .values({
        id: campaignId,
        title,
        category,
        targetAudience,
        targetScopeValue,
        channels,
        message,
        recipientCount: recipients.length,
        sentByUserId: req.portalUser?.pgUserId ?? null,
        sentByName: req.staffUser.fullName,
      })
      .returning();

    for (const recipient of recipients) {
      const notifId = `notif-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
      await db.insert(notifications).values({
        id: notifId,
        recipientUserId: recipient.id,
        category,
        priority,
        title,
        message,
        senderName: `${req.staffUser.fullName} (${req.staffUser.roleTitle})`,
        metadata: { campaignId },
      });
      for (const ch of channels) {
        await db.insert(notificationDeliveries).values({
          id: `ndel-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`,
          notificationId: notifId,
          channel: ch,
          status: 'DELIVERED',
        });
      }
    }

    res.status(201).json({
      success: true,
      data: {
        campaign,
        dispatchedCount: recipients.length,
      },
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Failed to dispatch broadcast.',
    });
  }
});

export default router;
```

---

## `server/modules/platform/platform.routes.ts`

```typescript
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Router, type Request, type Response } from 'express';
import { and, asc, desc, eq, sql } from 'drizzle-orm';
import { db, isPostgresConfigured } from '../../../src/db/index.ts';
import {
  academicPeriods,
  academicRegistrations,
  campuses,
  departments,
  notifications,
  platformFeatures,
  programmes,
  signatureRequests,
  sprintBaselineTasks,
  studentProfiles,
  studentStatusHistory,
} from '../../../src/db/schema.ts';
import {
  DATABASE_DOMAINS_44,
  MASTER_FEATURES_84,
  SPRINT_1_BASELINE_TASKS,
} from '../../../src/data/platformMasterBlueprint.ts';
import { ensurePostgresSeeded } from '../../lib/pg-sync.ts';
import { requireAuth, requirePortalAuth } from '../../middleware/auth.ts';
import { getDb } from '../../data/store.ts';

const router = Router();
export const studentAcademicRoutes = Router();

const GOVERNANCE_ROLES = new Set([
  'ADMIN',
  'PRINCIPAL',
  'REGISTRAR',
  'QUALITY_ASSURANCE',
  'IT_SUPPORT',
]);

function canGovernPlatform(req: Request): boolean {
  const role = req.staffUser?.role ?? req.portalUser?.primaryRole ?? '';
  return GOVERNANCE_ROLES.has(role.toUpperCase());
}

function maskHolderName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/);
  if (parts.length <= 1) return parts[0] || 'Student';
  return `${parts[0]} ${parts[parts.length - 1][0]?.toUpperCase() ?? ''}.`;
}

// ----------------------------------------------------------------------------
// 1. SPRINT 1 PLATFORM BASELINE & REPOSITORY AUDIT SUMMARY
// ----------------------------------------------------------------------------
router.get('/baseline', async (_req: Request, res: Response) => {
  try {
    await ensurePostgresSeeded();

    let pgTables: Array<{ tableName: string; columnCount: number }> = [];
    if (isPostgresConfigured()) {
      const result = await db.execute(sql`
        SELECT table_name, COUNT(*)::int AS column_count
        FROM information_schema.columns
        WHERE table_schema = 'public'
        GROUP BY table_name
        ORDER BY table_name
      `);
      pgTables = (result.rows as Array<{ table_name: string; column_count: number }>).map(
        (r) => ({
          tableName: r.table_name,
          columnCount: Number(r.column_count),
        })
      );
    }

    const serverModulesDir = path.resolve(process.cwd(), 'server/modules');
    const webModulesDir = path.resolve(process.cwd(), 'src/modules');
    const servicesDir = path.resolve(process.cwd(), 'src/services');

    const backendModules = fs.existsSync(serverModulesDir)
      ? fs.readdirSync(serverModulesDir).sort()
      : [];
    const frontendModules = fs.existsSync(webModulesDir)
      ? fs.readdirSync(webModulesDir).sort()
      : [];
    const clientServices = fs.existsSync(servicesDir)
      ? fs.readdirSync(servicesDir).filter((f) => f.endsWith('.ts')).sort()
      : [];

    const features = isPostgresConfigured()
      ? await db.select().from(platformFeatures).orderBy(asc(platformFeatures.moduleNumber))
      : MASTER_FEATURES_84;

    const checklist = isPostgresConfigured()
      ? await db.select().from(sprintBaselineTasks).orderBy(asc(sprintBaselineTasks.orderIndex))
      : SPRINT_1_BASELINE_TASKS.map((t) => ({
          ...t,
          completedAt: t.completed ? new Date().toISOString() : null,
          updatedAt: new Date().toISOString(),
        }));

    const statusCounts: Record<string, number> = {};
    const prioritySummary: Record<number, { total: number; verifiedOrTesting: number; inProgress: number; prototype: number; planned: number }> = {
      1: { total: 0, verifiedOrTesting: 0, inProgress: 0, prototype: 0, planned: 0 },
      2: { total: 0, verifiedOrTesting: 0, inProgress: 0, prototype: 0, planned: 0 },
      3: { total: 0, verifiedOrTesting: 0, inProgress: 0, prototype: 0, planned: 0 },
      4: { total: 0, verifiedOrTesting: 0, inProgress: 0, prototype: 0, planned: 0 },
    };

    for (const f of features) {
      statusCounts[f.status] = (statusCounts[f.status] ?? 0) + 1;
      const p = prioritySummary[f.priority as 1 | 2 | 3 | 4];
      if (p) {
        p.total += 1;
        if (f.status === 'Verified' || f.status === 'Released' || f.status === 'Testing') {
          p.verifiedOrTesting += 1;
        } else if (f.status === 'In progress') {
          p.inProgress += 1;
        } else if (f.status === 'Prototype' || f.status === 'Existing') {
          p.prototype += 1;
        } else {
          p.planned += 1;
        }
      }
    }

    const domainStatusCounts = {
      verified: DATABASE_DOMAINS_44.filter((d) => d.status === 'Verified').length,
      partial: DATABASE_DOMAINS_44.filter((d) => d.status === 'Partial').length,
      planned: DATABASE_DOMAINS_44.filter((d) => d.status === 'Planned').length,
    };

    res.json({
      success: true,
      data: {
        auditTimestamp: new Date().toISOString(),
        runtime: {
          stack: 'Unified Express + Vite + React 19 + Drizzle ORM + Cloud SQL PostgreSQL',
          port: Number(process.env.PORT ?? 3000),
          nodeVersion: process.version,
          postgresConnected: isPostgresConfigured(),
        },
        counts: {
          totalModules: features.length,
          totalSystems: 12,
          totalDatabaseDomains: DATABASE_DOMAINS_44.length,
          livePostgresTables: pgTables.length,
          backendRouteModules: backendModules.length,
          frontendModuleFolders: frontendModules.length,
          clientServicesRemaining: clientServices.length,
          sprintCompleted: checklist.filter((c) => c.completed).length,
          sprintTotal: checklist.length,
        },
        statusCounts,
        prioritySummary,
        domainStatusCounts,
        inventory: {
          pgTables,
          backendModules,
          frontendModules,
          clientServices,
        },
        checklist,
      },
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Unable to compute platform baseline.',
    });
  }
});

// ----------------------------------------------------------------------------
// 2. CENTRAL FEATURE REGISTER (84 MODULES)
// ----------------------------------------------------------------------------
router.get('/features', async (req: Request, res: Response) => {
  try {
    await ensurePostgresSeeded();

    const priorityParam = req.query.priority ? Number(req.query.priority) : null;
    const statusParam = typeof req.query.status === 'string' ? req.query.status.trim() : '';
    const systemParam = typeof req.query.systemCode === 'string' ? req.query.systemCode.trim().toUpperCase() : '';
    const queryParam = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';

    const all = isPostgresConfigured()
      ? await db.select().from(platformFeatures).orderBy(asc(platformFeatures.moduleNumber))
      : MASTER_FEATURES_84;

    const filtered = all.filter((item) => {
      if (priorityParam && item.priority !== priorityParam) return false;
      if (statusParam && statusParam !== 'ALL' && item.status !== statusParam) return false;
      if (systemParam && systemParam !== 'ALL' && item.systemCode !== systemParam) return false;
      if (queryParam) {
        const hay = `${item.featureId} ${item.moduleName} ${item.description} ${item.systemName} ${item.assignedOwner}`.toLowerCase();
        if (!hay.includes(queryParam)) return false;
      }
      return true;
    });

    res.json({
      success: true,
      data: {
        total: filtered.length,
        features: filtered,
      },
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Unable to load feature register.',
    });
  }
});

router.patch('/features/:featureId', requireAuth, async (req: Request, res: Response) => {
  try {
    if (!canGovernPlatform(req)) {
      res.status(403).json({
        success: false,
        error: 'Access denied: updating Central Feature Register requires Admin, Principal, Registrar, QA, or IT Support role.',
      });
      return;
    }

    const { featureId } = req.params;
    const allowedStatuses = new Set([
      'Planned',
      'Existing',
      'Prototype',
      'In progress',
      'Blocked',
      'Testing',
      'Verified',
      'Released',
    ]);

    const {
      status,
      backendStatus,
      databaseStatus,
      frontendStatus,
      testStatus,
      assignedOwner,
      releaseVersion,
    } = req.body as Record<string, string | undefined>;

    if (status && !allowedStatuses.has(status)) {
      res.status(400).json({ success: false, error: `Invalid status value: ${status}` });
      return;
    }

    await ensurePostgresSeeded();
    if (!isPostgresConfigured()) {
      res.status(503).json({ success: false, error: 'PostgreSQL database is not configured.' });
      return;
    }

    const [existing] = await db
      .select()
      .from(platformFeatures)
      .where(eq(platformFeatures.featureId, featureId))
      .limit(1);

    if (!existing) {
      res.status(404).json({ success: false, error: `Feature ${featureId} not found.` });
      return;
    }

    const [updated] = await db
      .update(platformFeatures)
      .set({
        ...(status ? { status } : {}),
        ...(backendStatus !== undefined ? { backendStatus: backendStatus.trim() } : {}),
        ...(databaseStatus !== undefined ? { databaseStatus: databaseStatus.trim() } : {}),
        ...(frontendStatus !== undefined ? { frontendStatus: frontendStatus.trim() } : {}),
        ...(testStatus !== undefined ? { testStatus: testStatus.trim() } : {}),
        ...(assignedOwner !== undefined ? { assignedOwner: assignedOwner.trim() } : {}),
        ...(releaseVersion !== undefined ? { releaseVersion: releaseVersion.trim() } : {}),
        updatedAt: new Date(),
      })
      .where(eq(platformFeatures.featureId, featureId))
      .returning();

    res.json({ success: true, data: updated });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Unable to update feature record.',
    });
  }
});

// ----------------------------------------------------------------------------
// 3. SPRINT 1 CHECKLIST UPDATES
// ----------------------------------------------------------------------------
router.patch('/checklist/:id', requireAuth, async (req: Request, res: Response) => {
  try {
    if (!canGovernPlatform(req)) {
      res.status(403).json({
        success: false,
        error: 'Access denied: updating Sprint checklist requires authorized governance staff.',
      });
      return;
    }

    const { id } = req.params;
    const { completed, evidenceSummary } = req.body as {
      completed?: boolean;
      evidenceSummary?: string;
    };

    await ensurePostgresSeeded();
    if (!isPostgresConfigured()) {
      res.status(503).json({ success: false, error: 'PostgreSQL database is not configured.' });
      return;
    }

    const [existing] = await db
      .select()
      .from(sprintBaselineTasks)
      .where(eq(sprintBaselineTasks.id, id))
      .limit(1);

    if (!existing) {
      res.status(404).json({ success: false, error: 'Checklist task not found.' });
      return;
    }

    const nextCompleted = typeof completed === 'boolean' ? completed : existing.completed;
    const [updated] = await db
      .update(sprintBaselineTasks)
      .set({
        completed: nextCompleted,
        ...(typeof evidenceSummary === 'string'
          ? { evidenceSummary: evidenceSummary.trim() }
          : {}),
        verifiedBy: req.staffUser?.fullName || 'Authorized Officer',
        completedAt: nextCompleted ? new Date() : null,
        updatedAt: new Date(),
      })
      .where(eq(sprintBaselineTasks.id, id))
      .returning();

    res.json({ success: true, data: updated });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Unable to update sprint checklist.',
    });
  }
});

// ----------------------------------------------------------------------------
// 4. PRIORITY 1 ACADEMIC STRUCTURE (CAMPUSES, DEPARTMENTS, PROGRAMMES, PERIODS)
// ----------------------------------------------------------------------------
router.get('/academic-structure', async (_req: Request, res: Response) => {
  try {
    await ensurePostgresSeeded();
    if (!isPostgresConfigured()) {
      res.json({
        success: true,
        data: { campuses: [], departments: [], programmes: [], periods: [] },
      });
      return;
    }

    const [campusRows, deptRows, progRows, periodRows] = await Promise.all([
      db.select().from(campuses).orderBy(asc(campuses.code)),
      db.select().from(departments).orderBy(asc(departments.code)),
      db.select().from(programmes).orderBy(asc(programmes.code)),
      db.select().from(academicPeriods).orderBy(desc(academicPeriods.startDate)),
    ]);

    res.json({
      success: true,
      data: {
        campuses: campusRows,
        departments: deptRows,
        programmes: progRows,
        periods: periodRows,
      },
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Unable to load academic structure.',
    });
  }
});

router.post('/academic-structure/programmes', requireAuth, async (req: Request, res: Response) => {
  try {
    const role = req.staffUser?.role ?? '';
    if (!['ADMIN', 'REGISTRAR', 'PRINCIPAL'].includes(role)) {
      res.status(403).json({
        success: false,
        error: 'Only Administrator, Registrar, or Principal may register academic programmes.',
      });
      return;
    }

    const { code, title, level, examBody, departmentId, durationSemesters, tuitionPerSemesterKes, tvetaApproved } =
      req.body as {
        code?: string;
        title?: string;
        level?: string;
        examBody?: string;
        departmentId?: string;
        durationSemesters?: number;
        tuitionPerSemesterKes?: number;
        tvetaApproved?: boolean;
      };

    if (!code?.trim() || !title?.trim() || !departmentId?.trim()) {
      res.status(400).json({
        success: false,
        error: 'Programme code, title, and departmentId are required.',
      });
      return;
    }

    await ensurePostgresSeeded();

    const [dept] = await db
      .select()
      .from(departments)
      .where(eq(departments.id, departmentId.trim()))
      .limit(1);

    if (!dept) {
      res.status(404).json({ success: false, error: 'Selected department does not exist.' });
      return;
    }

    const id = `prog-${crypto.randomUUID().slice(0, 8)}`;
    const [created] = await db
      .insert(programmes)
      .values({
        id,
        code: code.trim().toUpperCase(),
        title: title.trim(),
        level: (level || 'DIPLOMA').toUpperCase(),
        examBody: (examBody || 'CDACC').toUpperCase(),
        departmentId: dept.id,
        durationSemesters: Number(durationSemesters) || 6,
        tuitionPerSemesterKes: Number(tuitionPerSemesterKes) || 28500,
        tvetaApproved: Boolean(tvetaApproved ?? true),
        active: true,
      })
      .returning();

    res.status(201).json({ success: true, data: created });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Unable to create programme.',
    });
  }
});

router.post('/academic-structure/periods', requireAuth, async (req: Request, res: Response) => {
  try {
    const role = req.staffUser?.role ?? '';
    if (!['ADMIN', 'REGISTRAR'].includes(role)) {
      res.status(403).json({
        success: false,
        error: 'Only Administrator or Registrar may configure academic periods.',
      });
      return;
    }

    const { academicYear, semesterName, intakeCode, startDate, endDate, status } = req.body as {
      academicYear?: string;
      semesterName?: string;
      intakeCode?: string;
      startDate?: string;
      endDate?: string;
      status?: string;
    };

    if (!academicYear?.trim() || !semesterName?.trim() || !intakeCode?.trim() || !startDate || !endDate) {
      res.status(400).json({
        success: false,
        error: 'academicYear, semesterName, intakeCode, startDate, and endDate are required.',
      });
      return;
    }

    await ensurePostgresSeeded();

    const [created] = await db
      .insert(academicPeriods)
      .values({
        id: `term-${crypto.randomUUID().slice(0, 8)}`,
        academicYear: academicYear.trim(),
        semesterName: semesterName.trim(),
        intakeCode: intakeCode.trim().toUpperCase(),
        startDate: new Date(startDate),
        endDate: new Date(endDate),
        registrationOpen: status !== 'CLOSED',
        isCurrent: status === 'ACTIVE',
        status: (status || 'UPCOMING').toUpperCase(),
      })
      .returning();

    res.status(201).json({ success: true, data: created });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Unable to create academic period.',
    });
  }
});

// ----------------------------------------------------------------------------
// 5. ACADEMIC REGISTRATION (SEMESTER ENROLMENT — FEAT-016)
// ----------------------------------------------------------------------------
const ACADEMIC_REG_STAFF_SUBMIT_ROLES = new Set([
  'ADMIN',
  'PRINCIPAL',
  'REGISTRAR',
  'ADMISSIONS_OFFICER',
  'HOD',
]);

const ACADEMIC_REG_APPROVE_ROLES = new Set([
  'REGISTRAR',
  'ADMIN',
  'PRINCIPAL',
  'HOD',
]);

const FEE_CLEARANCE_THRESHOLD_KES = 20000;

interface AcademicUnitInput {
  code: string;
  title: string;
  credits: number;
}

function normalizeUnitsInput(rawUnits: unknown): { ok: true; units: AcademicUnitInput[]; totalCredits: number } | { ok: false; error: string } {
  if (!Array.isArray(rawUnits) || rawUnits.length === 0) {
    return { ok: false, error: 'At least one academic unit is required.' };
  }
  if (rawUnits.length > 8) {
    return { ok: false, error: 'Maximum of 8 academic units allowed per trimester registration.' };
  }
  const seen = new Set<string>();
  const units: AcademicUnitInput[] = [];
  let totalCredits = 0;

  for (const item of rawUnits) {
    if (!item || typeof item !== 'object') {
      return { ok: false, error: 'Invalid academic unit entry.' };
    }
    const rawCode = String((item as Record<string, unknown>).code ?? '').trim().toUpperCase();
    const rawTitle = String((item as Record<string, unknown>).title ?? '').trim();
    const credits = Number((item as Record<string, unknown>).credits ?? 0);

    if (!rawCode || !rawTitle) {
      return { ok: false, error: 'Each unit must include both code and title.' };
    }
    if (!Number.isInteger(credits) || credits < 1 || credits > 6) {
      return { ok: false, error: `Unit ${rawCode} must have an integer credit load between 1 and 6.` };
    }
    if (seen.has(rawCode)) {
      return { ok: false, error: `Duplicate unit code ${rawCode} is not permitted in the same period.` };
    }
    seen.add(rawCode);
    units.push({ code: rawCode, title: rawTitle, credits });
    totalCredits += credits;
  }

  if (totalCredits < 1 || totalCredits > 24) {
    return { ok: false, error: `Total credit load (${totalCredits}) must be between 1 and 24 credits.` };
  }

  return { ok: true, units, totalCredits };
}

studentAcademicRoutes.get(
  '/units',
  requirePortalAuth,
  async (req: Request, res: Response) => {
    try {
      await ensurePostgresSeeded();

      if (!isPostgresConfigured()) {
        res.status(503).json({
          success: false,
          error: 'Academic records are unavailable because PostgreSQL is not configured.',
        });
        return;
      }

      const portal = req.portalUser;

      if (!portal || portal.primaryRole.toUpperCase() !== 'STUDENT' || req.staffUser) {
        res.status(403).json({
          success: false,
          error: 'Only authenticated student accounts can access their registered units.',
        });
        return;
      }

      let student: typeof studentProfiles.$inferSelect | undefined;

      if (portal.pgUserId) {
        const [byUserId] = await db
          .select()
          .from(studentProfiles)
          .where(eq(studentProfiles.userId, portal.pgUserId))
          .limit(1);

        student = byUserId;
      }

      if (!student && portal.registrationNumber) {
        const [byRegistration] = await db
          .select()
          .from(studentProfiles)
          .where(
            eq(
              studentProfiles.registrationNumber,
              portal.registrationNumber.trim()
            )
          )
          .limit(1);

        student = byRegistration;
      }

      if (!student) {
        res.status(404).json({
          success: false,
          error: 'No institutional student profile is linked to your account.',
        });
        return;
      }

      const rows = await db
        .select({
          registration: academicRegistrations,
          academicYear: academicPeriods.academicYear,
          semesterName: academicPeriods.semesterName,
          intakeCode: academicPeriods.intakeCode,
          startDate: academicPeriods.startDate,
          endDate: academicPeriods.endDate,
          registrationOpen: academicPeriods.registrationOpen,
          periodStatus: academicPeriods.status,
          isCurrent: academicPeriods.isCurrent,
        })
        .from(academicRegistrations)
        .innerJoin(
          academicPeriods,
          eq(academicRegistrations.academicPeriodId, academicPeriods.id)
        )
        .where(eq(academicRegistrations.studentProfileId, student.id))
        .orderBy(desc(academicPeriods.startDate));

      res.json({
        success: true,
        data: {
          student: {
            registrationNumber: student.registrationNumber,
            fullName: student.fullName,
            programmeName: student.programmeName,
            campusName: student.campusName,
            studentStatus: student.status,
            feeBalanceKes: student.feeBalanceKes,
          },
          registrations: rows.map((row) => ({
            id: row.registration.id,
            academicPeriodId: row.registration.academicPeriodId,
            academicYear: row.academicYear,
            semesterName: row.semesterName,
            intakeCode: row.intakeCode,
            startDate: row.startDate,
            endDate: row.endDate,
            periodStatus: row.periodStatus,
            isCurrent: row.isCurrent,
            registrationOpen: row.registrationOpen,
            approvalStatus: row.registration.approvalStatus,
            totalCredits: row.registration.totalCredits,
            feeThresholdCleared: row.registration.feeThresholdCleared,
            registeredAt: row.registration.createdAt,
            units: row.registration.unitsJson,
          })),
        },
      });
    } catch (err) {
      console.error('Student registered units retrieval failed:', err);

      res.status(500).json({
        success: false,
        error: 'Unable to retrieve your registered academic units.',
      });
    }
  }
);

router.get('/academic-registrations', requirePortalAuth, async (req: Request, res: Response) => {
  try {
    const isStudent =
      req.portalUser?.primaryRole?.toUpperCase() === 'STUDENT' &&
      !req.staffUser;

    const isAuthorizedStaff = Boolean(
      req.staffUser &&
      ACADEMIC_REG_STAFF_SUBMIT_ROLES.has(
        req.staffUser.role.toUpperCase()
      )
    );

    if (!isStudent && !isAuthorizedStaff) {
      res.status(403).json({
        success: false,
        error: 'You are not authorized to view academic registrations.',
      });
      return;
    }

    await ensurePostgresSeeded();
    if (!isPostgresConfigured()) {
      res.status(503).json({
        success: false,
        error: 'Academic registration records are currently unavailable.',
      });
      return;
    }

    const statusFilter = String(req.query.status ?? 'ALL').trim().toUpperCase();
    const periodFilter = String(req.query.periodId ?? 'ALL').trim();
    const search = String(req.query.search ?? '').trim().toLowerCase();

    const rows = await db
      .select({
        registration: academicRegistrations,
        studentUserId: studentProfiles.userId,
        studentName: studentProfiles.fullName,
        registrationNumber: studentProfiles.registrationNumber,
        programmeName: studentProfiles.programmeName,
        campusName: studentProfiles.campusName,
        studentStatus: studentProfiles.status,
        feeBalanceKes: studentProfiles.feeBalanceKes,
        academicYear: academicPeriods.academicYear,
        semesterName: academicPeriods.semesterName,
        intakeCode: academicPeriods.intakeCode,
        registrationOpen: academicPeriods.registrationOpen,
      })
      .from(academicRegistrations)
      .innerJoin(studentProfiles, eq(academicRegistrations.studentProfileId, studentProfiles.id))
      .innerJoin(academicPeriods, eq(academicRegistrations.academicPeriodId, academicPeriods.id))
      .orderBy(desc(academicRegistrations.createdAt));

    const scoped = isStudent && req.portalUser
      ? rows.filter(
          (r) =>
            (req.portalUser?.pgUserId &&
              r.studentUserId === req.portalUser.pgUserId) ||
            (req.portalUser?.registrationNumber &&
              r.registrationNumber.trim().toUpperCase() ===
                req.portalUser.registrationNumber.trim().toUpperCase())
        )
      : rows;

    const filtered = scoped.filter((r) => {
      if (statusFilter !== 'ALL' && r.registration.approvalStatus.toUpperCase() !== statusFilter) {
        return false;
      }
      if (periodFilter !== 'ALL' && r.registration.academicPeriodId !== periodFilter) {
        return false;
      }
      if (search) {
        const hay = `${r.studentName} ${r.registrationNumber} ${r.programmeName ?? ''} ${r.intakeCode} ${r.semesterName}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });

    res.json({
      success: true,
      data: filtered.map((r) => ({
        ...r.registration,
        studentName: r.studentName,
        registrationNumber: r.registrationNumber,
        programmeName: r.programmeName,
        campusName: r.campusName,
        studentStatus: r.studentStatus,
        feeBalanceKes: r.feeBalanceKes,
        academicYear: r.academicYear,
        semesterName: r.semesterName,
        intakeCode: r.intakeCode,
        registrationOpen: r.registrationOpen,
      })),
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Unable to load academic registrations.',
    });
  }
});

router.post('/academic-registrations', requirePortalAuth, async (req: Request, res: Response) => {
  try {
    await ensurePostgresSeeded();
    if (!isPostgresConfigured()) {
      res.status(503).json({ success: false, error: 'PostgreSQL is not configured.' });
      return;
    }

    const isStudent =
      req.portalUser?.primaryRole === 'STUDENT' && !req.staffUser;

    if (!isStudent && (!req.staffUser || !ACADEMIC_REG_STAFF_SUBMIT_ROLES.has(req.staffUser.role))) {
      res.status(403).json({
        success: false,
        error: 'Only authenticated students or authorized Registry/Admissions/HOD staff can submit semester registrations.',
      });
      return;
    }

    const {
      studentProfileId,
      registrationNumber,
      academicPeriodId,
      units: rawUnits,
      autoApprove,
    } = req.body as {
      studentProfileId?: string;
      registrationNumber?: string;
      academicPeriodId?: string;
      units?: unknown;
      autoApprove?: boolean;
    };

    if (!academicPeriodId?.trim()) {
      res.status(400).json({ success: false, error: 'academicPeriodId is required.' });
      return;
    }

    const unitValidation = normalizeUnitsInput(rawUnits);
    if (!unitValidation.ok) {
      res.status(400).json({ success: false, error: unitValidation.error });
      return;
    }

    // Resolve target student profile safely
    let student: typeof studentProfiles.$inferSelect | undefined;
    if (isStudent && req.portalUser) {
      const [own] = await db
        .select()
        .from(studentProfiles)
        .where(eq(studentProfiles.userId, req.portalUser.pgUserId))
        .limit(1);

      if (!own && req.portalUser.registrationNumber) {
        const [byReg] = await db
          .select()
          .from(studentProfiles)
          .where(eq(studentProfiles.registrationNumber, req.portalUser.registrationNumber))
          .limit(1);
        student = byReg;
      } else {
        student = own;
      }

      if (!student) {
        res.status(404).json({ success: false, error: 'No linked student profile found for your account.' });
        return;
      }

      if (
        (studentProfileId && studentProfileId.trim() !== student.id) ||
        (registrationNumber &&
          registrationNumber.trim().toUpperCase() !== student.registrationNumber.toUpperCase())
      ) {
        res.status(403).json({
          success: false,
          error: 'Students may only submit academic unit registrations for their own profile.',
        });
        return;
      }
    } else {
      if (studentProfileId?.trim()) {
        const [found] = await db
          .select()
          .from(studentProfiles)
          .where(eq(studentProfiles.id, studentProfileId.trim()))
          .limit(1);
        student = found;
      } else if (registrationNumber?.trim()) {
        const [found] = await db
          .select()
          .from(studentProfiles)
          .where(eq(studentProfiles.registrationNumber, registrationNumber.trim().toUpperCase()))
          .limit(1);
        student = found;
      } else {
        res.status(400).json({
          success: false,
          error: 'studentProfileId or registrationNumber is required when submitting as staff.',
        });
        return;
      }

      if (!student) {
        res.status(404).json({ success: false, error: 'Target student profile not found in Cloud SQL SIS.' });
        return;
      }
    }

    // Validate academic period exists & registration is open
    const [period] = await db
      .select()
      .from(academicPeriods)
      .where(eq(academicPeriods.id, academicPeriodId.trim()))
      .limit(1);

    if (!period) {
      res.status(404).json({ success: false, error: 'Selected academic period does not exist.' });
      return;
    }
    if (!period.registrationOpen) {
      res.status(400).json({
        success: false,
        error: `Registration is currently closed for ${period.semesterName} (${period.intakeCode}).`,
      });
      return;
    }

    // Duplicate non-rejected registration guard
    const existingRows = await db
      .select()
      .from(academicRegistrations)
      .where(
        and(
          eq(academicRegistrations.studentProfileId, student.id),
          eq(academicRegistrations.academicPeriodId, period.id)
        )
      );

    const activeOrPending = existingRows.find((r) => r.approvalStatus !== 'REJECTED');
    if (activeOrPending) {
      res.status(409).json({
        success: false,
        error: `Student ${student.registrationNumber} already has a ${activeOrPending.approvalStatus} registration for ${period.intakeCode}.`,
      });
      return;
    }

    const feeThresholdCleared = student.feeBalanceKes <= FEE_CLEARANCE_THRESHOLD_KES;
    const canInstantApprove =
      Boolean(req.staffUser && ['ADMIN', 'PRINCIPAL', 'REGISTRAR'].includes(req.staffUser.role)) &&
      feeThresholdCleared &&
      autoApprove !== false;

    const approvalStatus = canInstantApprove ? 'APPROVED' : 'PENDING';
    const approvedByName = canInstantApprove && req.staffUser ? req.staffUser.fullName : null;
    const id = `areg-${crypto.randomUUID().slice(0, 8)}`;

    const created = await db.transaction(async (tx) => {
      const [inserted] = await tx
        .insert(academicRegistrations)
        .values({
          id,
          studentProfileId: student.id,
          academicPeriodId: period.id,
          unitsJson: unitValidation.units,
          totalCredits: unitValidation.totalCredits,
          feeThresholdCleared,
          approvalStatus,
          approvedByName,
        })
        .returning();

      if (approvalStatus === 'APPROVED' && student.status === 'ADMITTED') {
        await tx
          .update(studentProfiles)
          .set({ status: 'ACTIVE', updatedAt: new Date() })
          .where(eq(studentProfiles.id, student.id));

        await tx.insert(studentStatusHistory).values({
          id: `ssh-${crypto.randomUUID().slice(0, 8)}`,
          studentId: student.id,
          previousStatus: student.status,
          newStatus: 'ACTIVE',
          reason: `Academic registration confirmed for ${period.intakeCode} (${unitValidation.totalCredits} credits)`,
          changedById: req.staffUser?.id ?? String(req.portalUser?.pgUserId ?? 'system'),
          changedByName: approvedByName ?? 'Academic Registry',
        });
      }

      if (student.userId) {
        await tx.insert(notifications).values({
          id: `ntf-${crypto.randomUUID().slice(0, 8)}`,
          recipientUserId: student.userId,
          category: 'ACADEMICS',
          priority: feeThresholdCleared ? 'NORMAL' : 'HIGH',
          title:
            approvalStatus === 'APPROVED'
              ? `Semester Registration Approved: ${period.intakeCode}`
              : `Semester Registration Submitted: ${period.intakeCode}`,
          message: `${unitValidation.units.length} units (${unitValidation.totalCredits} credits) logged for ${period.semesterName}. ${
            feeThresholdCleared
              ? 'Fee clearance threshold satisfied.'
              : `Outstanding balance KES ${student.feeBalanceKes.toLocaleString()} exceeds KES ${FEE_CLEARANCE_THRESHOLD_KES.toLocaleString()} — pending Registrar fee clearance review.`
          }`,
          actionUrl: '/portal/student',
          senderName: approvedByName ?? 'Office of the Academic Registrar',
        });
      }

      return inserted;
    });

    res.status(201).json({
      success: true,
      data: {
        ...created,
        studentName: student.fullName,
        registrationNumber: student.registrationNumber,
        programmeName: student.programmeName,
        campusName: student.campusName,
        studentStatus: approvalStatus === 'APPROVED' && student.status === 'ADMITTED' ? 'ACTIVE' : student.status,
        feeBalanceKes: student.feeBalanceKes,
        academicYear: period.academicYear,
        semesterName: period.semesterName,
        intakeCode: period.intakeCode,
        registrationOpen: period.registrationOpen,
      },
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Unable to submit academic registration.',
    });
  }
});

router.patch('/academic-registrations/:id/decision', requirePortalAuth, async (req: Request, res: Response) => {
  try {
    await ensurePostgresSeeded();
    if (!isPostgresConfigured()) {
      res.status(503).json({ success: false, error: 'PostgreSQL is not configured.' });
      return;
    }

    if (!req.staffUser || !ACADEMIC_REG_APPROVE_ROLES.has(req.staffUser.role)) {
      res.status(403).json({
        success: false,
        error: 'Only Registrar, Principal, Admin, or HOD may approve or reject semester registrations.',
      });
      return;
    }

    const regId = String(req.params.id || '').trim();
    const { decision, feeThresholdOverride, comment } = req.body as {
      decision?: string;
      feeThresholdOverride?: boolean;
      comment?: string;
    };

    const normalizedDecision = String(decision ?? '').trim().toUpperCase();
    if (normalizedDecision !== 'APPROVED' && normalizedDecision !== 'REJECTED') {
      res.status(400).json({
        success: false,
        error: "decision must be either 'APPROVED' or 'REJECTED'.",
      });
      return;
    }

    const [existing] = await db
      .select({
        registration: academicRegistrations,
        student: studentProfiles,
        period: academicPeriods,
      })
      .from(academicRegistrations)
      .innerJoin(studentProfiles, eq(academicRegistrations.studentProfileId, studentProfiles.id))
      .innerJoin(academicPeriods, eq(academicRegistrations.academicPeriodId, academicPeriods.id))
      .where(eq(academicRegistrations.id, regId))
      .limit(1);

    if (!existing) {
      res.status(404).json({ success: false, error: 'Academic registration record not found.' });
      return;
    }

    const effectiveFeeCleared =
      existing.registration.feeThresholdCleared ||
      existing.student.feeBalanceKes <= FEE_CLEARANCE_THRESHOLD_KES ||
      Boolean(feeThresholdOverride);

    if (normalizedDecision === 'APPROVED' && !effectiveFeeCleared) {
      res.status(400).json({
        success: false,
        error: `Student fee balance (KES ${existing.student.feeBalanceKes.toLocaleString()}) exceeds KES ${FEE_CLEARANCE_THRESHOLD_KES.toLocaleString()}. Set feeThresholdOverride=true to grant Registrar clearance.`,
      });
      return;
    }

    const approverName = req.staffUser.fullName;
    const updated = await db.transaction(async (tx) => {
      const [row] = await tx
        .update(academicRegistrations)
        .set({
          approvalStatus: normalizedDecision,
          feeThresholdCleared:
            normalizedDecision === 'APPROVED' ? effectiveFeeCleared : existing.registration.feeThresholdCleared,
          approvedByName: approverName,
          updatedAt: new Date(),
        })
        .where(eq(academicRegistrations.id, regId))
        .returning();

      if (normalizedDecision === 'APPROVED' && existing.student.status === 'ADMITTED') {
        await tx
          .update(studentProfiles)
          .set({ status: 'ACTIVE', updatedAt: new Date() })
          .where(eq(studentProfiles.id, existing.student.id));

        await tx.insert(studentStatusHistory).values({
          id: `ssh-${crypto.randomUUID().slice(0, 8)}`,
          studentId: existing.student.id,
          previousStatus: existing.student.status,
          newStatus: 'ACTIVE',
          reason: `Academic registration approved for ${existing.period.intakeCode}${
            feeThresholdOverride ? ' (with Registrar fee clearance override)' : ''
          }`,
          changedById: req.staffUser!.id,
          changedByName: approverName,
        });
      }

      if (existing.student.userId) {
        await tx.insert(notifications).values({
          id: `ntf-${crypto.randomUUID().slice(0, 8)}`,
          recipientUserId: existing.student.userId,
          category: 'ACADEMICS',
          priority: normalizedDecision === 'REJECTED' ? 'HIGH' : 'NORMAL',
          title: `Academic Registration ${normalizedDecision}: ${existing.period.intakeCode}`,
          message:
            normalizedDecision === 'APPROVED'
              ? `Your ${existing.registration.totalCredits}-credit registration for ${existing.period.semesterName} was approved by ${approverName}.${
                  comment?.trim() ? ` Note: ${comment.trim()}` : ''
                }`
              : `Your registration for ${existing.period.semesterName} was declined by ${approverName}.${
                  comment?.trim() ? ` Reason: ${comment.trim()}` : ' Please contact the Academic Registry.'
                }`,
          actionUrl: '/portal/student',
          senderName: approverName,
        });
      }

      return row;
    });

    res.json({
      success: true,
      data: {
        ...updated,
        studentName: existing.student.fullName,
        registrationNumber: existing.student.registrationNumber,
        programmeName: existing.student.programmeName,
        campusName: existing.student.campusName,
        studentStatus:
          normalizedDecision === 'APPROVED' && existing.student.status === 'ADMITTED'
            ? 'ACTIVE'
            : existing.student.status,
        feeBalanceKes: existing.student.feeBalanceKes,
        academicYear: existing.period.academicYear,
        semesterName: existing.period.semesterName,
        intakeCode: existing.period.intakeCode,
        registrationOpen: existing.period.registrationOpen,
      },
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Unable to record academic registration decision.',
    });
  }
});

// ----------------------------------------------------------------------------
// 6. UNIFIED PUBLIC CREDENTIAL & DOCUMENT VERIFICATION (/verify)
// ----------------------------------------------------------------------------
router.get('/verify/:code', async (req: Request, res: Response) => {
  try {
    const rawCode = decodeURIComponent(req.params.code || '').trim();
    if (!rawCode) {
      res.status(400).json({ success: false, error: 'Verification code or reference is required.' });
      return;
    }

    await ensurePostgresSeeded();

    // 1. Check PostgreSQL Digital Signature Requests (e.g. HCA-SIG-9A41C7E2)
    if (isPostgresConfigured()) {
      const [sigReq] = await db
        .select()
        .from(signatureRequests)
        .where(eq(signatureRequests.verificationCode, rawCode.toUpperCase()))
        .limit(1);

      if (sigReq) {
        res.json({
          success: true,
          data: {
            verified: true,
            sourceType: 'DIGITAL_SIGNATURE',
            code: sigReq.verificationCode,
            title: sigReq.documentTitle,
            reference: sigReq.documentReference,
            status: sigReq.status,
            checksumSha256: sigReq.versionChecksumSha256,
            issuedAt: sigReq.completedAt ?? sigReq.createdAt,
            holderMasked: sigReq.requestedByName,
          },
        });
        return;
      }

      // 2. Check Student Registration Number (privacy-minimized confirmation only)
      const [stu] = await db
        .select({
          registrationNumber: studentProfiles.registrationNumber,
          fullName: studentProfiles.fullName,
          programmeName: studentProfiles.programmeName,
          campusName: studentProfiles.campusName,
          status: studentProfiles.status,
          admissionDate: studentProfiles.admissionDate,
        })
        .from(studentProfiles)
        .where(eq(studentProfiles.registrationNumber, rawCode.toUpperCase()))
        .limit(1);

      if (stu) {
        res.json({
          success: true,
          data: {
            verified: true,
            sourceType: 'STUDENT_REGISTRATION',
            code: stu.registrationNumber,
            title: stu.programmeName || 'Accredited HI-TECH College Programme',
            reference: stu.campusName || 'HI-TECH College',
            status: stu.status,
            issuedAt: stu.admissionDate,
            holderMasked: maskHolderName(stu.fullName),
          },
        });
        return;
      }
    }

    // 3. Check Managed Institutional Documents Store (e.g. DOC-2026-...)
    const docStore = getDb();
    const matchedDoc = docStore.documents.find(
      (d) =>
        (d.referenceNumber && d.referenceNumber.toLowerCase() === rawCode.toLowerCase()) ||
        (d.verificationHash && d.verificationHash.toLowerCase() === rawCode.toLowerCase())
    );
    if (matchedDoc && (matchedDoc.status === 'ISSUED' || matchedDoc.status === 'SIGNED' || matchedDoc.status === 'APPROVED')) {
      res.json({
        success: true,
        data: {
          verified: true,
          sourceType: 'INSTITUTIONAL_DOCUMENT',
          code: matchedDoc.verificationHash || matchedDoc.referenceNumber || matchedDoc.id,
          title: matchedDoc.title,
          reference: matchedDoc.referenceNumber || matchedDoc.id,
          status: matchedDoc.status,
          issuedAt: matchedDoc.issuedAt || matchedDoc.updatedAt,
          holderMasked: matchedDoc.departmentName || matchedDoc.category,
        },
      });
      return;
    }

    res.status(404).json({
      success: false,
      error: `No verified institutional credential, digital signature, or active record matched "${rawCode}".`,
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Unable to verify reference code.',
    });
  }
});

export default router;
```

---

## `server/modules/portal/capabilities.routes.ts`

```typescript
import { Router, type Request, type Response } from 'express';
import { and, desc, eq, gt, isNull } from 'drizzle-orm';
import { db, isPostgresConfigured } from '../../../src/db/index.ts';
import {
  authSecurityAuditLogs,
  loginEvents,
  notifications,
  studentProfiles,
  userSessions,
} from '../../../src/db/schema.ts';
import {
  resolveCatalogEntryForRole,
  type RoleDutyCatalogEntry,
} from '../../../src/config/roleDutyCatalog.ts';
import { getDb } from '../../data/store.ts';
import { requirePortalAuth } from '../../middleware/auth.ts';

const router = Router();

export interface LivePortalEventItem {
  id: string;
  source: 'AUTH_LOGIN' | 'SECURITY_AUDIT' | 'NOTIFICATION' | 'STAFF_AUDIT';
  eventType: string;
  title: string;
  detail: string;
  severity: 'INFO' | 'ACTION_REQUIRED' | 'CRITICAL' | 'SUCCESS';
  timestampIso: string;
}

export interface MyPortalCapabilitiesPayload {
  role: string;
  title: string;
  category: RoleDutyCatalogEntry['category'];
  dataScopeSummary: string;
  restrictedFrom: string[];
  accountProperties: {
    uid: string;
    fullName: string;
    email: string;
    registrationNumber: string;
    primaryRole: string;
    roleTitle: string;
    accountStatus: string;
    department: string;
    campus: string;
    allowedCampuses: string[];
    emailVerified: boolean;
    emailVerifiedAt: string | null;
    mustChangePassword: boolean;
    passwordChangedAt: string | null;
    mfaEnabled: boolean;
    requiresProfileCompletion: boolean;
    activeSessionsCount: number;
    portalDestination: string;
    studentMetrics?: {
      programmeName: string | null;
      intakeName: string | null;
      studyMode: string | null;
      feeBalanceKes: number;
      attendanceRatePct: number;
      meanGradeLabel: string | null;
      academicStatus: string;
    };
  };
  duties: RoleDutyCatalogEntry['duties'];
  roleEvents: RoleDutyCatalogEntry['events'];
  liveEvents: LivePortalEventItem[];
  propertyDefinitions: RoleDutyCatalogEntry['properties'];
  permissions: RoleDutyCatalogEntry['permissions'];
  accessiblePortals: RoleDutyCatalogEntry['accessiblePortals'];
}

export async function buildCapabilitiesForAuthenticatedRequest(
  req: Request
): Promise<MyPortalCapabilitiesPayload> {
  const portalUser = req.portalUser;
  const staffUser = req.staffUser;

  const effectiveRole = (portalUser?.primaryRole ?? staffUser?.role ?? 'STUDENT').toUpperCase();
  const catalog = resolveCatalogEntryForRole(effectiveRole);

  const liveEvents: LivePortalEventItem[] = [];
  let activeSessionsCount = portalUser?.sessionId ? 1 : 0;
  let studentMetrics: MyPortalCapabilitiesPayload['accountProperties']['studentMetrics'] | undefined;

  if (portalUser?.pgUserId && isPostgresConfigured()) {
    try {
      const [loginRows, auditRows, notifRows, sessionRows] = await Promise.all([
        db
          .select({
            id: loginEvents.id,
            authMethod: loginEvents.authMethod,
            outcome: loginEvents.outcome,
            failureReason: loginEvents.failureReason,
            deviceLabel: loginEvents.deviceLabel,
            createdAt: loginEvents.createdAt,
          })
          .from(loginEvents)
          .where(eq(loginEvents.userId, portalUser.pgUserId))
          .orderBy(desc(loginEvents.createdAt))
          .limit(8),
        db
          .select({
            id: authSecurityAuditLogs.id,
            eventType: authSecurityAuditLogs.eventType,
            detail: authSecurityAuditLogs.detail,
            createdAt: authSecurityAuditLogs.createdAt,
          })
          .from(authSecurityAuditLogs)
          .where(eq(authSecurityAuditLogs.userId, portalUser.pgUserId))
          .orderBy(desc(authSecurityAuditLogs.createdAt))
          .limit(8),
        db
          .select({
            id: notifications.id,
            category: notifications.category,
            priority: notifications.priority,
            title: notifications.title,
            message: notifications.message,
            createdAt: notifications.createdAt,
          })
          .from(notifications)
          .where(eq(notifications.recipientUserId, portalUser.pgUserId))
          .orderBy(desc(notifications.createdAt))
          .limit(8),
        db
          .select({ id: userSessions.id })
          .from(userSessions)
          .where(
            and(
              eq(userSessions.userId, portalUser.pgUserId),
              isNull(userSessions.revokedAt),
              gt(userSessions.expiresAt, new Date())
            )
          ),
      ]);

      activeSessionsCount = sessionRows.length;

      for (const row of loginRows) {
        liveEvents.push({
          id: `login-${row.id}`,
          source: 'AUTH_LOGIN',
          eventType: `LOGIN_${row.outcome}`,
          title: `Portal Sign-In (${row.authMethod}) — ${row.outcome}`,
          detail: row.failureReason
            ? `${row.deviceLabel} · ${row.failureReason}`
            : `Authenticated via ${row.deviceLabel}`,
          severity:
            row.outcome === 'SUCCESS'
              ? 'SUCCESS'
              : row.outcome === 'FAILED' || row.outcome === 'BLOCKED'
              ? 'CRITICAL'
              : 'INFO',
          timestampIso: row.createdAt.toISOString(),
        });
      }

      for (const row of auditRows) {
        liveEvents.push({
          id: `sec-${row.id}`,
          source: 'SECURITY_AUDIT',
          eventType: row.eventType,
          title: row.eventType.replaceAll('_', ' '),
          detail: row.detail,
          severity:
            row.eventType.includes('FAILED') || row.eventType.includes('SUSPEND')
              ? 'CRITICAL'
              : 'INFO',
          timestampIso: row.createdAt.toISOString(),
        });
      }

      for (const row of notifRows) {
        liveEvents.push({
          id: `notif-${row.id}`,
          source: 'NOTIFICATION',
          eventType: `NOTICE_${row.category}`,
          title: row.title,
          detail: row.message,
          severity:
            row.priority === 'CRITICAL'
              ? 'CRITICAL'
              : row.priority === 'HIGH'
              ? 'ACTION_REQUIRED'
              : 'INFO',
          timestampIso: row.createdAt.toISOString(),
        });
      }

      if (effectiveRole === 'STUDENT') {
        const [studentRow] = await db
          .select({
            programmeName: studentProfiles.programmeName,
            intakeName: studentProfiles.intakeName,
            studyMode: studentProfiles.studyMode,
            feeBalanceKes: studentProfiles.feeBalanceKes,
            attendanceRatePct: studentProfiles.attendanceRatePct,
            meanGradeLabel: studentProfiles.meanGradeLabel,
            status: studentProfiles.status,
          })
          .from(studentProfiles)
          .where(eq(studentProfiles.userId, portalUser.pgUserId))
          .limit(1);

        if (studentRow) {
          studentMetrics = {
            programmeName: studentRow.programmeName,
            intakeName: studentRow.intakeName,
            studyMode: studentRow.studyMode,
            feeBalanceKes: studentRow.feeBalanceKes,
            attendanceRatePct: studentRow.attendanceRatePct,
            meanGradeLabel: studentRow.meanGradeLabel,
            academicStatus: studentRow.status,
          };
        }
      }
    } catch {
      // Fall back gracefully if Cloud SQL query fails in test or offline context
    }
  }

  // Include user-scoped staff operational audit logs (never leaking other users' records)
  if (staffUser) {
    const store = getDb();
    const myAuditRows = store.staffAuditLogs
      .filter((log) => log.actorId === staffUser.id)
      .slice(0, 8);
    for (const row of myAuditRows) {
      liveEvents.push({
        id: `staff-audit-${row.id}`,
        source: 'STAFF_AUDIT',
        eventType: row.action,
        title: row.action.replaceAll('_', ' '),
        detail: row.description,
        severity: 'INFO',
        timestampIso: row.createdAt,
      });
    }
  }

  liveEvents.sort(
    (a, b) => new Date(b.timestampIso).getTime() - new Date(a.timestampIso).getTime()
  );

  const mergedPermissions = {
    staffPermissions: catalog.permissions.staffPermissions,
    uiNavPermissions:
      staffUser?.permissions && staffUser.permissions.length > 0
        ? staffUser.permissions
        : catalog.permissions.uiNavPermissions,
    documentPermissions:
      staffUser?.documentPermissions && staffUser.documentPermissions.length > 0
        ? staffUser.documentPermissions
        : catalog.permissions.documentPermissions,
    registrationPermissions:
      staffUser?.registrationPermissions && staffUser.registrationPermissions.length > 0
        ? staffUser.registrationPermissions
        : catalog.permissions.registrationPermissions,
    portalCapabilities: catalog.permissions.portalCapabilities,
  };

  return {
    role: effectiveRole,
    title: staffUser?.roleTitle ?? catalog.title,
    category: catalog.category,
    dataScopeSummary: catalog.dataScopeSummary,
    restrictedFrom:
      staffUser?.restrictedFrom && staffUser.restrictedFrom.length > 0
        ? staffUser.restrictedFrom
        : catalog.restrictedFrom,
    accountProperties: {
      uid: portalUser?.uid ?? staffUser?.id ?? 'unassigned',
      fullName: portalUser?.fullName ?? staffUser?.fullName ?? 'Portal User',
      email: portalUser?.email ?? staffUser?.email ?? '',
      registrationNumber:
        portalUser?.registrationNumber ??
        staffUser?.employeeNumber ??
        `${catalog.regNoPrefix}/2026/001`,
      primaryRole: effectiveRole,
      roleTitle: staffUser?.roleTitle ?? catalog.title,
      accountStatus: portalUser?.accountStatus ?? 'ACTIVE',
      department: staffUser?.department ?? portalUser?.departmentId ?? catalog.department,
      campus: staffUser?.campus ?? portalUser?.campusId ?? catalog.defaultCampus,
      allowedCampuses:
        staffUser?.allowedCampuses && staffUser.allowedCampuses.length > 0
          ? staffUser.allowedCampuses
          : catalog.allowedCampuses,
      emailVerified: portalUser?.emailVerified ?? true,
      emailVerifiedAt: portalUser?.emailVerifiedAt ?? null,
      mustChangePassword: portalUser?.mustChangePassword ?? false,
      passwordChangedAt: portalUser?.passwordChangedAt ?? null,
      mfaEnabled: portalUser?.mfaEnabled ?? false,
      requiresProfileCompletion: portalUser?.requiresProfileCompletion ?? false,
      activeSessionsCount,
      portalDestination: portalUser?.destination ?? catalog.portalDestination,
      ...(studentMetrics ? { studentMetrics } : {}),
    },
    duties: catalog.duties,
    roleEvents: catalog.events,
    liveEvents: liveEvents.slice(0, 20),
    propertyDefinitions: catalog.properties,
    permissions: mergedPermissions,
    accessiblePortals: catalog.accessiblePortals,
  };
}

router.get('/my-capabilities', requirePortalAuth, async (req: Request, res: Response) => {
  try {
    const payload = await buildCapabilitiesForAuthenticatedRequest(req);
    res.json({ success: true, data: payload });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to load portal capabilities.';
    res.status(500).json({ success: false, error: message });
  }
});

export default router;
```

---

## `server/modules/signatures/signatures.routes.ts`

```typescript
import crypto from 'node:crypto';
import { and, desc, eq } from 'drizzle-orm';
import { Router } from 'express';
import { db } from '../../../src/db/index.ts';
import {
  documentSigners,
  notifications,
  signatureAuditEvents,
  signatureRecords,
  signatureRequests,
  signingAuthorities,
  signingCertificates,
  users,
} from '../../../src/db/schema.ts';
import { getDb } from '../../data/store.ts';
import { ensurePostgresSeeded } from '../../lib/pg-sync.ts';
import { requireAuth } from '../../middleware/auth.ts';

const router = Router();

// Public-safe verification of a digital signature request or digest
router.get('/verify/:code', async (req, res) => {
  try {
    await ensurePostgresSeeded();
    const code = String(req.params.code ?? '').trim().toUpperCase();
    if (!code) {
      res.status(400).json({ success: false, error: 'Verification code is required.' });
      return;
    }

    const [requestRow] = await db
      .select()
      .from(signatureRequests)
      .where(eq(signatureRequests.verificationCode, code))
      .limit(1);

    if (!requestRow) {
      res.json({
        success: true,
        data: {
          verified: false,
          status: 'NOT_FOUND',
          message: 'No HI-TECH College digital signature record matches this code.',
        },
      });
      return;
    }

    const records = await db
      .select()
      .from(signatureRecords)
      .where(eq(signatureRecords.requestId, requestRow.id));

    const signers = await db
      .select()
      .from(documentSigners)
      .where(eq(documentSigners.requestId, requestRow.id));

    res.json({
      success: true,
      data: {
        verified: requestRow.status === 'COMPLETED' || records.length > 0,
        status: requestRow.status,
        verificationCode: requestRow.verificationCode,
        documentTitle: requestRow.documentTitle,
        documentReference: requestRow.documentReference,
        versionNumber: requestRow.versionNumber,
        versionChecksumSha256: requestRow.versionChecksumSha256,
        signingMode: requestRow.signingMode,
        completedAt: requestRow.completedAt,
        signatures: records.map((r) => ({
          signerName: r.signerName,
          signerTitle: r.signerTitle,
          signatureType: r.signatureType,
          signatureDigest: r.signatureDigest,
          signedAt: r.signedAt,
        })),
        pendingSigners: signers.filter((s) => s.status === 'PENDING').length,
      },
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Verification lookup failed.',
    });
  }
});

router.use(requireAuth);

router.get('/requests', async (req, res) => {
  try {
    await ensurePostgresSeeded();
    const staff = req.staffUser!;
    const allRequests = await db
      .select()
      .from(signatureRequests)
      .orderBy(desc(signatureRequests.createdAt));

    const allSigners = await db.select().from(documentSigners);
    const allRecords = await db.select().from(signatureRecords);

    const enriched = allRequests
      .map((r) => {
        const signers = allSigners
          .filter((s) => s.requestId === r.id)
          .sort((a, b) => a.stepOrder - b.stepOrder);
        const records = allRecords.filter((rec) => rec.requestId === r.id);
        const mySignerRow = signers.find((s) => s.signerStaffId === staff.id);
        const isAllowedViewer =
          r.requestedById === staff.id ||
          Boolean(mySignerRow) ||
          staff.role === 'ADMIN' ||
          staff.role === 'PRINCIPAL' ||
          staff.role === 'REGISTRAR';

        if (!isAllowedViewer) return null;

        let canSignNow = false;
        if (mySignerRow && mySignerRow.status === 'PENDING' && r.status !== 'DECLINED' && r.status !== 'REJECTED' && r.status !== 'COMPLETED') {
          if (r.signingMode === 'PARALLEL') {
            canSignNow = true;
          } else {
            const priorUnsigned = signers.some(
              (s) => s.stepOrder < mySignerRow.stepOrder && s.status !== 'SIGNED'
            );
            canSignNow = !priorUnsigned;
          }
        }

        return {
          ...r,
          signers,
          records,
          canSignNow,
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);

    res.json({ success: true, data: enriched });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Unable to fetch signature requests.',
    });
  }
});

router.get('/requests/:id', async (req, res) => {
  try {
    await ensurePostgresSeeded();
    const [requestRow] = await db
      .select()
      .from(signatureRequests)
      .where(eq(signatureRequests.id, String(req.params.id)))
      .limit(1);

    if (!requestRow) {
      res.status(404).json({ success: false, error: 'Signature request not found.' });
      return;
    }

    const signers = await db
      .select()
      .from(documentSigners)
      .where(eq(documentSigners.requestId, requestRow.id));
    const records = await db
      .select()
      .from(signatureRecords)
      .where(eq(signatureRecords.requestId, requestRow.id));
    const auditEvents = await db
      .select()
      .from(signatureAuditEvents)
      .where(eq(signatureAuditEvents.requestId, requestRow.id))
      .orderBy(desc(signatureAuditEvents.createdAt));

    res.json({
      success: true,
      data: {
        request: requestRow,
        signers: signers.sort((a, b) => a.stepOrder - b.stepOrder),
        records,
        auditEvents,
      },
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Unable to fetch signature request details.',
    });
  }
});

router.post('/requests', async (req, res) => {
  try {
    await ensurePostgresSeeded();
    const staff = req.staffUser!;
    const documentId = String(req.body?.documentId ?? '').trim();
    const signingMode = String(req.body?.signingMode ?? 'SEQUENTIAL').toUpperCase() === 'PARALLEL'
      ? 'PARALLEL'
      : 'SEQUENTIAL';
    const notes = String(req.body?.notes ?? '').trim();
    const signerIds: string[] = Array.isArray(req.body?.signerStaffIds)
      ? req.body.signerStaffIds.map((id: unknown) => String(id))
      : [];

    if (!documentId || signerIds.length === 0) {
      res.status(400).json({
        success: false,
        error: 'Select a document and at least one authorized signer.',
      });
      return;
    }

    const store = getDb();
    const doc = store.documents.find((d) => d.id === documentId);
    if (!doc) {
      res.status(404).json({ success: false, error: 'Target document not found.' });
      return;
    }

    const signersToAdd = signerIds
      .map((sid) => store.staffAccounts.find((s) => s.id === sid))
      .filter((s): s is NonNullable<typeof s> => Boolean(s));

    if (signersToAdd.length === 0) {
      res.status(400).json({ success: false, error: 'No valid staff signers selected.' });
      return;
    }

    const versionChecksum = crypto
      .createHash('sha256')
      .update(`${doc.id}:v${doc.currentVersion}:${doc.subjectLine}:${doc.bodyContent}`)
      .digest('hex');

    const requestId = `sreq-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
    const verificationCode = `HCA-SIG-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

    const [created] = await db
      .insert(signatureRequests)
      .values({
        id: requestId,
        documentId: doc.id,
        documentTitle: doc.title,
        documentReference: doc.referenceNumber ?? `DRAFT-v${doc.currentVersion}`,
        versionNumber: doc.currentVersion,
        versionChecksumSha256: versionChecksum,
        signingMode,
        status: 'PENDING',
        verificationCode,
        requestedById: staff.id,
        requestedByName: staff.fullName,
        notes: notes || null,
      })
      .returning();

    for (let i = 0; i < signersToAdd.length; i += 1) {
      const s = signersToAdd[i];
      await db.insert(documentSigners).values({
        id: `dsgn-${Date.now()}-${i}-${crypto.randomBytes(2).toString('hex')}`,
        requestId,
        stepOrder: i + 1,
        signerStaffId: s.id,
        signerName: s.fullName,
        signerRole: s.role,
        signerTitle: s.roleTitle,
        status: 'PENDING',
      });

      // Notify signer (step 1 or all if parallel)
      if (signingMode === 'PARALLEL' || i === 0) {
        const [pgTarget] = await db
          .select()
          .from(users)
          .where(eq(users.email, s.email.toLowerCase()))
          .limit(1);
        if (pgTarget) {
          await db.insert(notifications).values({
            id: `notif-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
            recipientUserId: pgTarget.id,
            category: 'DOCUMENT',
            priority: 'HIGH',
            title: 'Digital signature requested',
            message: `${staff.fullName} requested your digital signature on "${doc.title}" (${signingMode} workflow).`,
            actionUrl: '/staff/signatures',
            senderName: staff.fullName,
          });
        }
      }
    }

    await db.insert(signatureAuditEvents).values({
      id: `saud-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      requestId,
      actorId: staff.id,
      actorName: staff.fullName,
      eventType: 'REQUEST_CREATED',
      detail: `Initiated ${signingMode} signing request with ${signersToAdd.length} signer(s), pinned to SHA-256 ${versionChecksum.slice(0, 12)}...`,
    });

    res.status(201).json({ success: true, data: created });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Failed to create signature request.',
    });
  }
});

router.post('/requests/:id/sign', async (req, res) => {
  try {
    await ensurePostgresSeeded();
    const staff = req.staffUser!;
    const requestId = String(req.params.id);
    const signatureType = String(req.body?.signatureType ?? 'TYPED').toUpperCase();
    const signaturePayload = String(req.body?.signaturePayload ?? staff.fullName).trim();

    if (!signaturePayload) {
      res.status(400).json({ success: false, error: 'Signature input is required.' });
      return;
    }

    const [requestRow] = await db
      .select()
      .from(signatureRequests)
      .where(eq(signatureRequests.id, requestId))
      .limit(1);

    if (!requestRow) {
      res.status(404).json({ success: false, error: 'Signature request not found.' });
      return;
    }

    if (requestRow.status === 'COMPLETED' || requestRow.status === 'REJECTED') {
      res.status(409).json({
        success: false,
        error: `Cannot sign a request in ${requestRow.status} status.`,
      });
      return;
    }

    const signers = await db
      .select()
      .from(documentSigners)
      .where(eq(documentSigners.requestId, requestRow.id));
    const ordered = signers.sort((a, b) => a.stepOrder - b.stepOrder);
    const myRow = ordered.find((s) => s.signerStaffId === staff.id);

    if (!myRow) {
      res.status(403).json({
        success: false,
        error: 'You are not an assigned signer on this signature request.',
      });
      return;
    }
    if (myRow.status !== 'PENDING') {
      res.status(409).json({ success: false, error: `Your signing step is already ${myRow.status}.` });
      return;
    }

    if (requestRow.signingMode === 'SEQUENTIAL') {
      const priorPending = ordered.find(
        (s) => s.stepOrder < myRow.stepOrder && s.status !== 'SIGNED'
      );
      if (priorPending) {
        res.status(409).json({
          success: false,
          error: `Sequential workflow order: awaiting prior signature from ${priorPending.signerName} (${priorPending.signerRole}).`,
        });
        return;
      }
    }

    // Verify active institutional signing certificate
    const [activeCert] = await db
      .select()
      .from(signingCertificates)
      .where(eq(signingCertificates.status, 'ACTIVE'))
      .limit(1);

    if (!activeCert) {
      res.status(409).json({
        success: false,
        error: 'No active institutional signing certificate is available.',
      });
      return;
    }

    const now = new Date();
    const digest = `SIG-HCA-${crypto
      .createHash('sha256')
      .update(
        `${requestRow.id}:${requestRow.versionChecksumSha256}:${staff.id}:${activeCert.serialNumber}:${now.toISOString()}`
      )
      .digest('hex')
      .slice(0, 14)
      .toUpperCase()}`;

    await db
      .update(documentSigners)
      .set({ status: 'SIGNED', signedAt: now })
      .where(eq(documentSigners.id, myRow.id));

    const [sigRecord] = await db
      .insert(signatureRecords)
      .values({
        id: `srec-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
        requestId: requestRow.id,
        signerRowId: myRow.id,
        documentId: requestRow.documentId,
        signerStaffId: staff.id,
        signerName: staff.fullName,
        signerTitle: staff.roleTitle,
        signatureType,
        signaturePayload,
        certificateId: activeCert.id,
        documentChecksumSha256: requestRow.versionChecksumSha256,
        signatureDigest: digest,
        ipAddress: req.ip || '127.0.0.1',
        signedAt: now,
      })
      .returning();

    const remainingPending = ordered.filter(
      (s) => s.id !== myRow.id && s.status === 'PENDING'
    );
    const nextStatus = remainingPending.length === 0 ? 'COMPLETED' : 'IN_PROGRESS';

    await db
      .update(signatureRequests)
      .set({
        status: nextStatus,
        completedAt: nextStatus === 'COMPLETED' ? now : null,
        updatedAt: now,
      })
      .where(eq(signatureRequests.id, requestRow.id));

    await db.insert(signatureAuditEvents).values({
      id: `saud-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      requestId: requestRow.id,
      actorId: staff.id,
      actorName: staff.fullName,
      eventType: 'DOCUMENT_SIGNED',
      detail: `Applied ${signatureType} signature (${digest}) using certificate ${activeCert.serialNumber}.`,
    });

    // Notify next sequential signer if applicable
    if (requestRow.signingMode === 'SEQUENTIAL' && remainingPending.length > 0) {
      const nextSigner = remainingPending[0];
      const store = getDb();
      const nextStaff = store.staffAccounts.find((s) => s.id === nextSigner.signerStaffId);
      if (nextStaff) {
        const [pgNext] = await db
          .select()
          .from(users)
          .where(eq(users.email, nextStaff.email.toLowerCase()))
          .limit(1);
        if (pgNext) {
          await db.insert(notifications).values({
            id: `notif-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
            recipientUserId: pgNext.id,
            category: 'DOCUMENT',
            priority: 'HIGH',
            title: 'Your sequential signature turn is ready',
            message: `${staff.fullName} signed "${requestRow.documentTitle}". It is now awaiting your signature.`,
            actionUrl: '/staff/signatures',
            senderName: 'Digital Signature Engine',
          });
        }
      }
    }

    res.json({
      success: true,
      data: {
        signatureRecord: sigRecord,
        requestStatus: nextStatus,
      },
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Signing operation failed.',
    });
  }
});

router.post('/requests/:id/decline', async (req, res) => {
  try {
    await ensurePostgresSeeded();
    const staff = req.staffUser!;
    const requestId = String(req.params.id);
    const reason = String(req.body?.reason ?? '').trim();
    if (!reason) {
      res.status(400).json({ success: false, error: 'A decline reason is required.' });
      return;
    }

    const [myRow] = await db
      .select()
      .from(documentSigners)
      .where(
        and(
          eq(documentSigners.requestId, requestId),
          eq(documentSigners.signerStaffId, staff.id)
        )
      )
      .limit(1);

    if (!myRow) {
      res.status(403).json({ success: false, error: 'Not an assigned signer on this request.' });
      return;
    }

    const now = new Date();
    await db
      .update(documentSigners)
      .set({ status: 'DECLINED', declineReason: reason })
      .where(eq(documentSigners.id, myRow.id));

    await db
      .update(signatureRequests)
      .set({ status: 'REJECTED', updatedAt: now })
      .where(eq(signatureRequests.id, requestId));

    await db.insert(signatureAuditEvents).values({
      id: `saud-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      requestId,
      actorId: staff.id,
      actorName: staff.fullName,
      eventType: 'SIGNING_DECLINED',
      detail: `Declined to sign: "${reason}".`,
    });

    res.json({ success: true, data: { status: 'REJECTED' } });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Failed to decline signature request.',
    });
  }
});

// Signing Authorities & Institutional Certificates Administration
router.get('/authorities', async (_req, res) => {
  try {
    await ensurePostgresSeeded();
    const rows = await db.select().from(signingAuthorities);
    res.json({ success: true, data: rows });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Unable to fetch signing authorities.',
    });
  }
});

router.post('/authorities/:id/delegate', async (req, res) => {
  try {
    await ensurePostgresSeeded();
    const staff = req.staffUser!;
    if (!['ADMIN', 'PRINCIPAL', 'REGISTRAR'].includes(staff.role)) {
      res.status(403).json({ success: false, error: 'Only Admin, Principal, or Registrar can update signing delegations.' });
      return;
    }
    const delegatedToStaffId = req.body?.delegatedToStaffId ? String(req.body.delegatedToStaffId) : null;
    const store = getDb();
    const target = delegatedToStaffId
      ? store.staffAccounts.find((s) => s.id === delegatedToStaffId)
      : null;

    await db
      .update(signingAuthorities)
      .set({
        delegatedToStaffId: target?.id ?? null,
        delegatedToName: target?.fullName ?? null,
      })
      .where(eq(signingAuthorities.id, String(req.params.id)));

    res.json({ success: true, data: { updated: true } });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Delegation update failed.',
    });
  }
});

router.get('/certificates', async (_req, res) => {
  try {
    await ensurePostgresSeeded();
    const rows = await db
      .select()
      .from(signingCertificates)
      .orderBy(desc(signingCertificates.issuedAt));
    res.json({ success: true, data: rows });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Unable to fetch signing certificates.',
    });
  }
});

router.post('/certificates/:id/revoke', async (req, res) => {
  try {
    await ensurePostgresSeeded();
    const staff = req.staffUser!;
    if (!['ADMIN', 'PRINCIPAL'].includes(staff.role)) {
      res.status(403).json({ success: false, error: 'Certificate revocation requires Admin or Principal authority.' });
      return;
    }
    const reason = String(req.body?.reason ?? 'Administrative certificate rotation').trim();
    await db
      .update(signingCertificates)
      .set({ status: 'REVOKED', revokedReason: reason })
      .where(eq(signingCertificates.id, String(req.params.id)));
    res.json({ success: true, data: { revoked: true } });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Certificate revocation failed.',
    });
  }
});

router.post('/certificates', async (req, res) => {
  try {
    await ensurePostgresSeeded();
    const staff = req.staffUser!;
    if (!['ADMIN', 'PRINCIPAL'].includes(staff.role)) {
      res.status(403).json({ success: false, error: 'Certificate issuance requires Admin or Principal authority.' });
      return;
    }
    const serialNumber = `HCA-CA-2026-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const fingerprint = crypto
      .createHash('sha256')
      .update(`${serialNumber}:${Date.now()}`)
      .digest('hex')
      .toUpperCase();
    const [created] = await db
      .insert(signingCertificates)
      .values({
        id: `cert-${Date.now()}`,
        serialNumber,
        subjectName: String(req.body?.subjectName || 'HI-TECH College Institutional Signatory Authority'),
        issuerName: 'HI-TECH College Institutional Root CA',
        fingerprintSha256: fingerprint,
        status: 'ACTIVE',
        expiresAt: new Date(Date.now() + 730 * 24 * 60 * 60 * 1000),
      })
      .returning();
    res.status(201).json({ success: true, data: created });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Failed to issue signing certificate.',
    });
  }
});

export default router;
```

---

## `server/modules/sis/sis.bulkImport.ts`

```typescript
import crypto from 'node:crypto';
import { and, eq, sql } from 'drizzle-orm';
import { db } from '../../../src/db/index.ts';
import {
  campuses,
  departments,
  registrationNumberSequences,
  studentProfiles,
  studentStatusHistory,
  users,
} from '../../../src/db/schema.ts';
import { programmes as pgProgrammes } from '../../../src/db/schema.ts';
import { getDb } from '../../data/store.ts';
import { hashPasswordScrypt } from '../../lib/crypto.ts';

export interface BulkStudentRowPreview {
  rowNumber: number;
  valid: boolean;
  status: 'VALID' | 'WARNING' | 'ERROR';
  errors: string[];
  warnings: string[];
  previewRegistrationNumber: string | null;
  data: {
    fullName: string;
    email: string;
    phoneNumber: string;
    nationalId: string;
    gender: string;
    campusId: string;
    campusName: string;
    departmentId: string;
    departmentName: string;
    programmeId: string;
    programmeName: string;
    intakeName: string;
    studyMode: string;
  };
}

export interface BulkValidationResult {
  summary: {
    totalRows: number;
    validCount: number;
    errorCount: number;
    warningCount: number;
    year: number;
  };
  rows: BulkStudentRowPreview[];
  allowedCampuses: Array<{ id: string; code: string; name: string }>;
  allowedProgrammes: Array<{ id: string; code: string; title: string }>;
}

export interface BulkImportCommitResult {
  importedCount: number;
  skippedCount: number;
  year: number;
  createdStudents: Array<{
    id: string;
    registrationNumber: string;
    fullName: string;
    email: string;
    programmeName: string;
    campusName: string;
    intakeName: string;
    status: string;
    issuedAt: string;
  }>;
  errors: Array<{ rowNumber: number; fullName: string; email: string; errors: string[] }>;
}

const VALID_GENDERS = new Set(['MALE', 'FEMALE', 'OTHER', 'NOT_SPECIFIED']);
const VALID_STUDY_MODES = new Set(['FULL_TIME', 'PART_TIME', 'EVENING', 'ONLINE']);

function normalizeHeaderKey(raw: string): string {
  return raw.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
}

function parseCsvMatrix(csvText: string): string[][] {
  const cleaned = csvText.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    const next = cleaned[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(cell.trim());
      if (row.some((c) => c.length > 0)) rows.push(row);
      row = [];
      cell = '';
      i += 1;
    } else if (ch === '\n' || ch === '\r') {
      row.push(cell.trim());
      if (row.some((c) => c.length > 0)) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }

  row.push(cell.trim());
  if (row.some((c) => c.length > 0)) rows.push(row);

  return rows;
}

function hashNationalId(nationalId: string): string {
  return crypto.createHash('sha256').update(nationalId.trim().toUpperCase()).digest('hex');
}

function extractMaxSeqForYear(regNumbers: Array<string | null>, year: number): number {
  const prefix = `HCA/STU/${year}/`;
  let maxSeq = 0;
  for (const reg of regNumbers) {
    if (!reg) continue;
    const upper = reg.toUpperCase();
    if (!upper.startsWith(prefix)) continue;
    const tail = upper.slice(prefix.length);
    const num = Number.parseInt(tail, 10);
    if (Number.isFinite(num) && num > maxSeq) {
      maxSeq = num;
    }
  }
  return maxSeq;
}

export async function validateBulkStudentsForPostgres(
  csvText: string,
  academicYear: number = 2026
): Promise<BulkValidationResult> {
  const safeYear =
    Number.isInteger(academicYear) && academicYear >= 2020 && academicYear <= 2035
      ? academicYear
      : 2026;

  if (!csvText || !csvText.trim()) {
    throw new Error('Please upload a CSV file or paste CSV student records before validating.');
  }

  const matrix = parseCsvMatrix(csvText);
  if (matrix.length < 2) {
    throw new Error('CSV must contain a header row and at least one student data row.');
  }
  if (matrix.length - 1 > 500) {
    throw new Error('Maximum 500 student rows allowed per bulk import batch.');
  }

  const headers = matrix[0].map(normalizeHeaderKey);
  const findCol = (aliases: string[]) => headers.findIndex((h) => aliases.includes(h));

  const idxName = findCol(['fullname', 'name', 'studentname', 'recipientname']);
  const idxEmail = findCol(['email', 'emailaddress', 'studentemail']);
  const idxPhone = findCol(['phonenumber', 'phone', 'mobile', 'tel']);
  const idxNationalId = findCol([
    'nationalid',
    'idnumber',
    'identifierref',
    'identifierreference',
    'kcseindex',
    'passport',
  ]);
  const idxProgramme = findCol(['programme', 'programmename', 'programmecode', 'programmeid', 'course']);
  const idxCampus = findCol(['campus', 'campusname', 'campuscode', 'campusid']);
  const idxIntake = findCol(['intake', 'intakename']);
  const idxGender = findCol(['gender', 'sex']);
  const idxMode = findCol(['studymode', 'mode']);

  if (idxName === -1 || idxEmail === -1) {
    throw new Error(
      'CSV header must include at least "fullName" and "email" columns (e.g. fullName,email,phoneNumber,nationalId,programme,campus,intake,gender,studyMode).'
    );
  }

  // Load live Cloud SQL reference tables + fallback store
  const [pgCampusRows, pgDeptRows, pgProgRows, existingUsers, existingStudents, seqRows] =
    await Promise.all([
      db.select().from(campuses),
      db.select().from(departments),
      db.select().from(pgProgrammes),
      db.select({ email: users.email, regNo: users.registrationNumber }).from(users),
      db
        .select({
          email: studentProfiles.email,
          regNo: studentProfiles.registrationNumber,
          nationalIdHash: studentProfiles.nationalIdHash,
        })
        .from(studentProfiles),
      db
        .select()
        .from(registrationNumberSequences)
        .where(
          and(
            eq(registrationNumberSequences.category, 'STU'),
            eq(registrationNumberSequences.academicYear, safeYear)
          )
        )
        .limit(1),
    ]);

  const store = getDb();

  const campusList =
    pgCampusRows.length > 0
      ? pgCampusRows.map((c) => ({ id: c.id, code: c.code, name: c.name }))
      : store.campuses.map((c) => ({ id: c.id, code: c.id.toUpperCase(), name: c.name }));

  const deptList =
    pgDeptRows.length > 0
      ? pgDeptRows.map((d) => ({ id: d.id, code: d.code, name: d.name }))
      : store.departments.map((d) => ({ id: d.id, code: d.id.toUpperCase(), name: d.name }));

  const programmeList =
    pgProgRows.length > 0
      ? pgProgRows.map((p) => ({
          id: p.id,
          code: p.code,
          title: p.title,
          departmentId: p.departmentId,
        }))
      : store.programmes.map((p) => ({
          id: p.id,
          code: p.id.toUpperCase(),
          title: p.name,
          departmentId: p.departmentId,
        }));

  const defaultCampus = campusList[0] ?? {
    id: 'cmp-nairobi',
    code: 'NBI',
    name: 'Nairobi Main Campus',
  };
  const defaultProgramme = programmeList[0] ?? {
    id: 'prog-dict-l6',
    code: 'DICT-L6',
    title: 'Diploma in Information Communication Technology (Level 6)',
    departmentId: deptList[0]?.id ?? 'dept-computing',
  };

  const existingEmails = new Set<string>();
  const existingRegNos = new Set<string>();
  const existingIdHashes = new Set<string>();

  for (const u of existingUsers) {
    existingEmails.add(u.email.toLowerCase());
    if (u.regNo) existingRegNos.add(u.regNo.toUpperCase());
  }
  for (const s of existingStudents) {
    existingEmails.add(s.email.toLowerCase());
    existingRegNos.add(s.regNo.toUpperCase());
    if (s.nationalIdHash) existingIdHashes.add(s.nationalIdHash);
  }

  const maxExistingSeq = extractMaxSeqForYear(Array.from(existingRegNos), safeYear);
  let seqCursor = Math.max(seqRows[0]?.lastSequence ?? 0, maxExistingSeq, 10);

  const seenEmailsInBatch = new Map<string, number>();
  const seenIdsInBatch = new Map<string, number>();
  const rows: BulkStudentRowPreview[] = [];

  for (let i = 1; i < matrix.length; i++) {
    const cells = matrix[i];
    const rowNumber = i + 1;
    const errors: string[] = [];
    const warnings: string[] = [];

    const fullName = (cells[idxName] ?? '').trim();
    const emailRaw = (cells[idxEmail] ?? '').trim();
    const email = emailRaw.toLowerCase();
    const phoneNumber = idxPhone >= 0 ? (cells[idxPhone] ?? '').trim() : '';
    const nationalId = idxNationalId >= 0 ? (cells[idxNationalId] ?? '').trim() : '';
    const programmeRaw = idxProgramme >= 0 ? (cells[idxProgramme] ?? '').trim() : '';
    const campusRaw = idxCampus >= 0 ? (cells[idxCampus] ?? '').trim() : '';
    const intakeRaw = idxIntake >= 0 ? (cells[idxIntake] ?? '').trim() : '';
    const genderRaw = idxGender >= 0 ? (cells[idxGender] ?? '').trim().toUpperCase() : '';
    const modeRaw = idxMode >= 0 ? (cells[idxMode] ?? '').trim().toUpperCase() : '';

    if (fullName.length < 2) {
      errors.push('Full name is required (minimum 2 characters).');
    }

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      errors.push('Valid email address is required.');
    } else {
      const batchFirstRow = seenEmailsInBatch.get(email);
      if (batchFirstRow !== undefined) {
        errors.push(`Duplicate email within CSV (matches row #${batchFirstRow}).`);
      } else {
        seenEmailsInBatch.set(email, rowNumber);
      }
      if (existingEmails.has(email)) {
        errors.push('Account with this email already exists in Cloud SQL database.');
      }
    }

    if (phoneNumber && phoneNumber.replace(/[^0-9]/g, '').length < 7) {
      errors.push('Phone number must contain at least 7 digits when provided.');
    }

    if (nationalId) {
      const normId = nationalId.toUpperCase();
      const firstIdRow = seenIdsInBatch.get(normId);
      if (firstIdRow !== undefined) {
        errors.push(`Duplicate National ID / Ref within CSV (matches row #${firstIdRow}).`);
      } else {
        seenIdsInBatch.set(normId, rowNumber);
      }
      const idHash = hashNationalId(nationalId);
      if (existingIdHashes.has(idHash)) {
        errors.push('National ID / Ref already belongs to an existing student in database.');
      }
    }

    // Campus matching
    let matchedCampus = defaultCampus;
    if (campusRaw) {
      const cLower = campusRaw.toLowerCase();
      const foundCampus = campusList.find(
        (c) =>
          c.id.toLowerCase() === cLower ||
          c.code.toLowerCase() === cLower ||
          c.name.toLowerCase() === cLower ||
          c.name.toLowerCase().includes(cLower)
      );
      if (foundCampus) {
        matchedCampus = foundCampus;
      } else {
        errors.push(
          `Unknown campus "${campusRaw}". Allowed: ${campusList.map((c) => c.name).join(', ')}.`
        );
      }
    } else {
      warnings.push(`Campus blank — defaulted to ${defaultCampus.name}.`);
    }

    // Programme matching
    let matchedProgramme = defaultProgramme;
    if (programmeRaw) {
      const pLower = programmeRaw.toLowerCase();
      const foundProg = programmeList.find(
        (p) =>
          p.id.toLowerCase() === pLower ||
          p.code.toLowerCase() === pLower ||
          p.title.toLowerCase() === pLower ||
          p.title.toLowerCase().includes(pLower)
      );
      if (foundProg) {
        matchedProgramme = foundProg;
      } else {
        errors.push(
          `Unknown programme "${programmeRaw}". Use code/title e.g. ${programmeList
            .slice(0, 4)
            .map((p) => p.code)
            .join(', ')}.`
        );
      }
    } else {
      warnings.push(`Programme blank — defaulted to ${defaultProgramme.title}.`);
    }

    const matchedDept =
      deptList.find((d) => d.id === matchedProgramme.departmentId) ??
      deptList[0] ?? {
        id: 'dept-computing',
        name: 'School of Computing & Informatics',
      };

    let gender = 'NOT_SPECIFIED';
    if (genderRaw) {
      const normalizedGender =
        genderRaw === 'M' ? 'MALE' : genderRaw === 'F' ? 'FEMALE' : genderRaw;
      if (VALID_GENDERS.has(normalizedGender)) {
        gender = normalizedGender;
      } else {
        warnings.push(`Unrecognized gender "${genderRaw}" — normalized to NOT_SPECIFIED.`);
      }
    }

    let studyMode = 'FULL_TIME';
    if (modeRaw) {
      const normalizedMode = modeRaw.replace(/[\s-]+/g, '_');
      if (VALID_STUDY_MODES.has(normalizedMode)) {
        studyMode = normalizedMode;
      } else {
        warnings.push(`Unrecognized studyMode "${modeRaw}" — defaulted to FULL_TIME.`);
      }
    }

    const intakeName = intakeRaw || `September ${safeYear} Intake`;
    const isValid = errors.length === 0;

    let previewRegNo: string | null = null;
    if (isValid) {
      let candidate = '';
      do {
        seqCursor += 1;
        candidate = `HCA/STU/${safeYear}/${String(seqCursor).padStart(4, '0')}`;
      } while (existingRegNos.has(candidate));
      existingRegNos.add(candidate);
      previewRegNo = candidate;
    }

    rows.push({
      rowNumber,
      valid: isValid,
      status: !isValid ? 'ERROR' : warnings.length > 0 ? 'WARNING' : 'VALID',
      errors,
      warnings,
      previewRegistrationNumber: previewRegNo,
      data: {
        fullName,
        email,
        phoneNumber,
        nationalId,
        gender,
        campusId: matchedCampus.id,
        campusName: matchedCampus.name,
        departmentId: matchedDept.id,
        departmentName: matchedDept.name,
        programmeId: matchedProgramme.id,
        programmeName: matchedProgramme.title,
        intakeName,
        studyMode,
      },
    });
  }

  return {
    summary: {
      totalRows: rows.length,
      validCount: rows.filter((r) => r.valid).length,
      errorCount: rows.filter((r) => !r.valid).length,
      warningCount: rows.filter((r) => r.valid && r.warnings.length > 0).length,
      year: safeYear,
    },
    rows,
    allowedCampuses: campusList,
    allowedProgrammes: programmeList.map((p) => ({ id: p.id, code: p.code, title: p.title })),
  };
}

export async function commitBulkStudentsToPostgres(
  actor: { id: string; fullName: string },
  csvText: string,
  academicYear: number = 2026,
  commitValidOnly: boolean = false
): Promise<BulkImportCommitResult> {
  const validation = await validateBulkStudentsForPostgres(csvText, academicYear);

  if (validation.summary.totalRows === 0 || validation.summary.validCount === 0) {
    throw new Error('No valid student rows available to commit.');
  }

  if (validation.summary.errorCount > 0 && !commitValidOnly) {
    throw new Error(
      `Validation found ${validation.summary.errorCount} error row(s). Fix them or enable "Commit valid rows only".`
    );
  }

  const validRows = validation.rows.filter((r) => r.valid);
  const errorRows = validation.rows
    .filter((r) => !r.valid)
    .map((r) => ({
      rowNumber: r.rowNumber,
      fullName: r.data.fullName,
      email: r.data.email,
      errors: r.errors,
    }));

  const defaultPass = hashPasswordScrypt(process.env.SEED_DEFAULT_PASSWORD || 'Hitech@2026!');
  const year = validation.summary.year;
  const now = new Date();

  const createdStudents = await db.transaction(async (tx) => {
    const [existingSeqRows, existingUsers, existingProfiles] = await Promise.all([
      tx
        .select()
        .from(registrationNumberSequences)
        .where(
          and(
            eq(registrationNumberSequences.category, 'STU'),
            eq(registrationNumberSequences.academicYear, year)
          )
        )
        .limit(1),
      tx.select({ regNo: users.registrationNumber }).from(users),
      tx.select({ regNo: studentProfiles.registrationNumber }).from(studentProfiles),
    ]);

    const takenRegs = new Set<string>();
    for (const u of existingUsers) {
      if (u.regNo) takenRegs.add(u.regNo.toUpperCase());
    }
    for (const s of existingProfiles) {
      takenRegs.add(s.regNo.toUpperCase());
    }

    let currentSeq = Math.max(
      existingSeqRows[0]?.lastSequence ?? 0,
      extractMaxSeqForYear(Array.from(takenRegs), year),
      10
    );

    const insertedList: BulkImportCommitResult['createdStudents'] = [];

    for (const row of validRows) {
      let regNo = '';
      do {
        currentSeq += 1;
        regNo = `HCA/STU/${year}/${String(currentSeq).padStart(4, '0')}`;
      } while (takenRegs.has(regNo));
      takenRegs.add(regNo);

      const uid = `acc-stu-bulk-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
      const [createdUser] = await tx
        .insert(users)
        .values({
          uid,
          email: row.data.email,
          registrationNumber: regNo,
          fullName: row.data.fullName,
          primaryRole: 'STUDENT',
          accountStatus: 'ACTIVE',
          passwordHash: defaultPass,
          mustChangePassword: true,
          emailVerifiedAt: null,
          emailVerificationRequired: true,
          requiresProfileCompletion: true,
          campusId: row.data.campusId,
          departmentId: row.data.departmentId,
        })
        .returning();

      const profileId = `sis-bulk-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
      const [profile] = await tx
        .insert(studentProfiles)
        .values({
          id: profileId,
          userId: createdUser.id,
          registrationNumber: regNo,
          fullName: row.data.fullName,
          email: row.data.email,
          gender: row.data.gender,
          nationalIdHash: row.data.nationalId ? hashNationalId(row.data.nationalId) : null,
          phoneNumber: row.data.phoneNumber || null,
          campusId: row.data.campusId,
          campusName: row.data.campusName,
          departmentId: row.data.departmentId,
          departmentName: row.data.departmentName,
          programmeId: row.data.programmeId,
          programmeName: row.data.programmeName,
          intakeName: row.data.intakeName,
          studyMode: row.data.studyMode,
          admissionDate: now,
          status: 'ADMITTED',
          profileCompleted: false,
        })
        .returning();

      await tx.insert(studentStatusHistory).values({
        id: `sth-bulk-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
        studentId: profileId,
        previousStatus: null,
        newStatus: 'ADMITTED',
        reason: `Created via Registrar Bulk CSV Import (row #${row.rowNumber}).`,
        changedById: actor.id,
        changedByName: actor.fullName,
        effectiveAt: now,
      });

      insertedList.push({
        id: profile.id,
        registrationNumber: profile.registrationNumber,
        fullName: profile.fullName,
        email: profile.email,
        programmeName: profile.programmeName ?? row.data.programmeName,
        campusName: profile.campusName ?? row.data.campusName,
        intakeName: profile.intakeName ?? row.data.intakeName,
        status: profile.status,
        issuedAt: now.toISOString(),
      });
    }

    if (existingSeqRows[0]) {
      await tx
        .update(registrationNumberSequences)
        .set({
          lastSequence: sql`GREATEST(${registrationNumberSequences.lastSequence}, ${currentSeq})`,
          updatedAt: now,
        })
        .where(eq(registrationNumberSequences.id, existingSeqRows[0].id));
    } else {
      await tx.insert(registrationNumberSequences).values({
        category: 'STU',
        academicYear: year,
        lastSequence: currentSeq,
        updatedAt: now,
      });
    }

    return insertedList;
  });

  return {
    importedCount: createdStudents.length,
    skippedCount: errorRows.length,
    year,
    createdStudents,
    errors: errorRows,
  };
}
```

---

## `server/modules/sis/sis.routes.ts`

```typescript
import crypto from 'node:crypto';
import { and, desc, eq, sql } from 'drizzle-orm';
import { Router } from 'express';
import { db } from '../../../src/db/index.ts';
import {
  notifications,
  registrationNumberSequences,
  studentChangeRequests,
  studentEmergencyContacts,
  studentGuardians,
  studentProfiles,
  studentStatusHistory,
  users,
} from '../../../src/db/schema.ts';
import { getDb } from '../../data/store.ts';
import { hashPasswordScrypt } from '../../lib/crypto.ts';
import { ensurePostgresSeeded } from '../../lib/pg-sync.ts';
import { requirePortalAuth } from '../../middleware/auth.ts';
import {
  commitBulkStudentsToPostgres,
  validateBulkStudentsForPostgres,
} from './sis.bulkImport.ts';

const router = Router();
router.use(requirePortalAuth);

const SIS_VIEW_ROLES = new Set([
  'ADMIN',
  'PRINCIPAL',
  'REGISTRAR',
  'ADMISSIONS_OFFICER',
  'HOD',
  'LECTURER',
  'FINANCE_OFFICER',
  'STUDENT_AFFAIRS',
  'LIBRARIAN',
  'EXAMINATIONS_OFFICER',
  'QUALITY_ASSURANCE',
]);

const SIS_CREATE_ROLES = new Set(['ADMIN', 'PRINCIPAL', 'REGISTRAR', 'ADMISSIONS_OFFICER']);
const SIS_APPROVE_ROLES = new Set(['PRINCIPAL', 'REGISTRAR', 'HOD']);
const FINANCE_ROLES = new Set(['FINANCE_OFFICER', 'REGISTRAR', 'PRINCIPAL']);
const WELFARE_ROLES = new Set(['STUDENT_AFFAIRS', 'PRINCIPAL']);

async function allocateAtomicStudentNumber(): Promise<string> {
  const year = 2026;
  const result = await db.transaction(async (tx) => {
    const updated = await tx
      .update(registrationNumberSequences)
      .set({
        lastSequence: sql`${registrationNumberSequences.lastSequence} + 1`,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(registrationNumberSequences.category, 'STU'),
          eq(registrationNumberSequences.academicYear, year)
        )
      )
      .returning();

    if (updated[0]) {
      return updated[0].lastSequence;
    }

    const [inserted] = await tx
      .insert(registrationNumberSequences)
      .values({ category: 'STU', academicYear: year, lastSequence: 10 })
      .returning();
    return inserted.lastSequence;
  });

  return `HCA/STU/${year}/${String(result).padStart(4, '0')}`;
}

function getTabPermissions(role: string, isOwnProfile: boolean) {
  return {
    canEditPersonal: isOwnProfile || ['ADMIN', 'REGISTRAR', 'ADMISSIONS_OFFICER'].includes(role),
    canViewFinance: isOwnProfile || FINANCE_ROLES.has(role),
    canViewWelfare: isOwnProfile || WELFARE_ROLES.has(role),
    canManageStatus: ['REGISTRAR', 'PRINCIPAL'].includes(role),
    canApproveChanges: SIS_APPROVE_ROLES.has(role),
    canRequestChanges:
      isOwnProfile || ['REGISTRAR', 'ADMISSIONS_OFFICER', 'STUDENT_AFFAIRS', 'HOD'].includes(role),
    canManageGuardians: isOwnProfile || ['REGISTRAR', 'ADMISSIONS_OFFICER', 'STUDENT_AFFAIRS'].includes(role),
    canViewAudit: ['REGISTRAR', 'PRINCIPAL', 'ADMIN', 'QUALITY_ASSURANCE'].includes(role),
  };
}

function sanitizeStudentRow(
  row: typeof studentProfiles.$inferSelect,
  role: string,
  isOwnProfile: boolean
) {
  const perms = getTabPermissions(role, isOwnProfile);
  return {
    ...row,
    feeBalanceKes: perms.canViewFinance ? row.feeBalanceKes : null,
    feeCategory: perms.canViewFinance ? row.feeCategory : 'RESTRICTED',
    welfareFlag: perms.canViewWelfare ? row.welfareFlag : null,
  };
}

router.get('/lookups', (_req, res) => {
  const store = getDb();
  res.json({
    success: true,
    data: {
      campuses: store.campuses,
      departments: store.departments,
      programmes: store.programmes,
      intakes: store.intakes,
    },
  });
});

router.get('/students', async (req, res) => {
  try {
    await ensurePostgresSeeded();
    const staff = req.staffUser;
    const portal = req.portalUser;
    const role = staff?.role ?? portal?.primaryRole ?? 'STUDENT';

    const allRows = await db
      .select()
      .from(studentProfiles)
      .orderBy(desc(studentProfiles.createdAt));

    // Strict record-level scoping: Students only see their own profile unless staff with SIS view
    const isStaffViewer = Boolean(staff && SIS_VIEW_ROLES.has(staff.role));
    let scoped = allRows;

    if (!isStaffViewer) {
      scoped = allRows.filter(
        (s) =>
          (portal?.pgUserId && s.userId === portal.pgUserId) ||
          (portal?.email && s.email.toLowerCase() === portal.email.toLowerCase())
      );
    } else if (staff && (staff.role === 'HOD' || staff.role === 'LECTURER') && staff.departmentId) {
      scoped = allRows.filter((s) => !s.departmentId || s.departmentId === staff.departmentId);
    }

    const search = String(req.query.search ?? '').trim().toLowerCase();
    const statusFilter = String(req.query.status ?? 'ALL').toUpperCase();
    const campusFilter = String(req.query.campusId ?? 'ALL');

    const filtered = scoped.filter((s) => {
      if (statusFilter !== 'ALL' && s.status !== statusFilter) return false;
      if (campusFilter !== 'ALL' && s.campusId !== campusFilter) return false;
      if (search) {
        return (
          s.fullName.toLowerCase().includes(search) ||
          s.registrationNumber.toLowerCase().includes(search) ||
          s.email.toLowerCase().includes(search) ||
          (s.programmeName ?? '').toLowerCase().includes(search)
        );
      }
      return true;
    });

    const stats = {
      totalStudents: scoped.length,
      activeStudents: scoped.filter((s) => s.status === 'ACTIVE').length,
      admittedStudents: scoped.filter((s) => s.status === 'ADMITTED').length,
      deferredStudents: scoped.filter((s) => s.status === 'DEFERRED').length,
      completedOrGraduated: scoped.filter((s) =>
        ['COMPLETED', 'GRADUATED'].includes(s.status)
      ).length,
    };

    res.json({
      success: true,
      data: {
        items: filtered.map((record) => {
          const isOwnProfile = Boolean(
            (portal?.pgUserId && record.userId === portal.pgUserId) ||
              (portal?.email &&
                record.email.trim().toLowerCase() ===
                  portal.email.trim().toLowerCase())
          );

          return sanitizeStudentRow(record, role, isOwnProfile);
        }),
        stats,
        canCreate: SIS_CREATE_ROLES.has(role),
        canApproveChanges: SIS_APPROVE_ROLES.has(role),
      },
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Unable to fetch student records.',
    });
  }
});

router.post('/students', async (req, res) => {
  try {
    await ensurePostgresSeeded();
    const staff = req.staffUser;
    if (!staff || !SIS_CREATE_ROLES.has(staff.role)) {
      res.status(403).json({
        success: false,
        error: 'Creating student master records requires Admissions Officer, Registrar, Principal, or Admin role.',
      });
      return;
    }

    const fullName = String(req.body?.fullName ?? '').trim();
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const phoneNumber = String(req.body?.phoneNumber ?? '').trim();
    const gender = String(req.body?.gender ?? 'NOT_SPECIFIED').toUpperCase();
    const campusId = String(req.body?.campusId ?? 'cmp-nairobi');
    const programmeId = String(req.body?.programmeId ?? 'prog-dict-l6');
    const intakeName = String(req.body?.intakeName ?? 'September 2026 Intake');

    if (!fullName || !email) {
      res.status(400).json({ success: false, error: 'Full name and email are required.' });
      return;
    }

    const existing = await db
      .select()
      .from(users)
      .where(eq(users.email, email))
      .limit(1);
    if (existing[0]) {
      res.status(409).json({
        success: false,
        error: 'A central portal identity with this email already exists (duplicate protection).',
      });
      return;
    }

    const store = getDb();
    const campus = store.campuses.find((c) => c.id === campusId);
    const programme = store.programmes.find((p) => p.id === programmeId);
    const department = store.departments.find((d) => d.id === programme?.departmentId);

    const registrationNumber = await allocateAtomicStudentNumber();
    const uid = `acc-stu-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`;
    const defaultPass = hashPasswordScrypt(process.env.SEED_DEFAULT_PASSWORD || 'Hitech@2026!');

    const [createdUser] = await db
      .insert(users)
      .values({
        uid,
        email,
        registrationNumber,
        fullName,
        primaryRole: 'STUDENT',
        accountStatus: 'ACTIVE',
        passwordHash: defaultPass,
        mustChangePassword: true,
        emailVerifiedAt: null,
        emailVerificationRequired: true,
        requiresProfileCompletion: true,
        campusId: campus?.id ?? campusId,
        departmentId: department?.id ?? 'dept-computing',
      })
      .returning();

    const profileId = `sis-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
    const [profile] = await db
      .insert(studentProfiles)
      .values({
        id: profileId,
        userId: createdUser.id,
        registrationNumber,
        fullName,
        email,
        gender,
        phoneNumber: phoneNumber || null,
        campusId: campus?.id ?? campusId,
        campusName: campus?.name ?? 'Nairobi Main Campus',
        departmentId: department?.id ?? 'dept-computing',
        departmentName: department?.name ?? 'School of Computing & Informatics',
        programmeId: programme?.id ?? programmeId,
        programmeName: programme?.name ?? 'Diploma in Information Communication Technology (Level 6)',
        intakeName,
        admissionDate: new Date(),
        status: 'ADMITTED',
        profileCompleted: false,
      })
      .returning();

    await db.insert(studentStatusHistory).values({
      id: `sth-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      studentId: profileId,
      previousStatus: null,
      newStatus: 'ADMITTED',
      reason: 'Student profile created and official registration number generated.',
      changedById: staff.id,
      changedByName: staff.fullName,
    });

    if (req.body?.guardianName) {
      await db.insert(studentGuardians).values({
        id: `grd-${Date.now()}`,
        studentId: profileId,
        fullName: String(req.body.guardianName),
        relationship: String(req.body.guardianRelationship || 'Guardian'),
        phoneNumber: String(req.body.guardianPhone || ''),
        email: String(req.body.guardianEmail || ''),
        isPrimary: true,
        portalAccess: false,
      });
    }

    res.status(201).json({ success: true, data: profile });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Failed to create student record.',
    });
  }
});

router.post('/students/bulk-validate', async (req, res) => {
  try {
    await ensurePostgresSeeded();
    const staff = req.staffUser;
    if (!staff || !SIS_CREATE_ROLES.has(staff.role)) {
      res.status(403).json({
        success: false,
        error: 'Bulk student validation requires Registrar, Admissions Officer, Principal, or Admin role.',
      });
      return;
    }

    const csvText = typeof req.body?.csvText === 'string' ? req.body.csvText : '';
    const year = req.body?.year ? Number(req.body.year) : 2026;
    const result = await validateBulkStudentsForPostgres(csvText, year);

    res.json({ success: true, data: result });
  } catch (err) {
    res.status(400).json({
      success: false,
      error: err instanceof Error ? err.message : 'Unable to validate student CSV.',
    });
  }
});

router.post('/students/bulk-import', async (req, res) => {
  try {
    await ensurePostgresSeeded();
    const staff = req.staffUser;
    if (!staff || !SIS_CREATE_ROLES.has(staff.role)) {
      res.status(403).json({
        success: false,
        error: 'Bulk student database import requires Registrar, Admissions Officer, Principal, or Admin role.',
      });
      return;
    }

    const csvText = typeof req.body?.csvText === 'string' ? req.body.csvText : '';
    const year = req.body?.year ? Number(req.body.year) : 2026;
    const commitValidOnly = Boolean(req.body?.commitValidOnly);

    const result = await commitBulkStudentsToPostgres(
      { id: staff.id, fullName: staff.fullName },
      csvText,
      year,
      commitValidOnly
    );

    res.status(201).json({ success: true, data: result });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to import student CSV.';
    const status = message.includes('Validation found') || message.includes('CSV') || message.includes('No valid')
      ? 400
      : 500;
    res.status(status).json({
      success: false,
      error: message,
    });
  }
});

router.get('/students/:id', async (req, res) => {
  try {
    await ensurePostgresSeeded();
    const staff = req.staffUser;
    const portal = req.portalUser;
    const role = staff?.role ?? portal?.primaryRole ?? 'STUDENT';

    const [profile] = await db
      .select()
      .from(studentProfiles)
      .where(eq(studentProfiles.id, String(req.params.id)))
      .limit(1);

    if (!profile) {
      res.status(404).json({ success: false, error: 'Student profile not found.' });
      return;
    }

    const isOwn = Boolean(
      (portal?.pgUserId && profile.userId === portal.pgUserId) ||
        (portal?.email && profile.email.toLowerCase() === portal.email.toLowerCase())
    );
    if (!isOwn && !(staff && SIS_VIEW_ROLES.has(staff.role))) {
      res.status(403).json({ success: false, error: 'Access denied to this student profile.' });
      return;
    }

    const tabPerms = getTabPermissions(role, isOwn);
    const [portalAccount] = await db
      .select({
        id: users.id,
        uid: users.uid,
        email: users.email,
        primaryRole: users.primaryRole,
        accountStatus: users.accountStatus,
        mfaEnabled: users.mfaEnabled,
        mustChangePassword: users.mustChangePassword,
        lastLoginAt: users.lastLoginAt,
      })
      .from(users)
      .where(eq(users.id, profile.userId))
      .limit(1);

    const guardians = await db
      .select()
      .from(studentGuardians)
      .where(eq(studentGuardians.studentId, profile.id));
    const emergencyContacts = await db
      .select()
      .from(studentEmergencyContacts)
      .where(eq(studentEmergencyContacts.studentId, profile.id));
    const statusHistory = await db
      .select()
      .from(studentStatusHistory)
      .where(eq(studentStatusHistory.studentId, profile.id))
      .orderBy(desc(studentStatusHistory.effectiveAt));
    const changeRequests = await db
      .select()
      .from(studentChangeRequests)
      .where(eq(studentChangeRequests.studentId, profile.id))
      .orderBy(desc(studentChangeRequests.createdAt));

    const store = getDb();
    const docs = store.documents.filter(
      (d) =>
        d.recipientEmail?.toLowerCase() === profile.email.toLowerCase() ||
        d.recipientLabel.toLowerCase().includes(profile.fullName.toLowerCase()) ||
        d.confidentiality === 'PUBLIC'
    );

    res.json({
      success: true,
      data: {
        profile: sanitizeStudentRow(profile, role, isOwn),
        portalAccount,
        guardians,
        emergencyContacts,
        statusHistory,
        changeRequests,
        documents: docs.map((d) => ({
          id: d.id,
          title: d.title,
          referenceNumber: d.referenceNumber,
          category: d.category,
          status: d.status,
          issuedAt: d.issuedAt,
        })),
        registeredUnits: [
          { code: 'ICT 2101', title: 'Software Architecture & Design', credits: 4, grade: 'A-' },
          { code: 'ICT 2104', title: 'Relational Databases & Cloud SQL', credits: 4, grade: 'A' },
          { code: 'AI 3102', title: 'Applied Machine Learning', credits: 3, grade: 'B+' },
        ],
        permissions: tabPerms,
      },
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Unable to load student master profile.',
    });
  }
});

router.patch('/students/:id', async (req, res) => {
  try {
    await ensurePostgresSeeded();
    const staff = req.staffUser;
    const portal = req.portalUser;
    const role = staff?.role ?? portal?.primaryRole ?? 'STUDENT';

    const [profile] = await db
      .select()
      .from(studentProfiles)
      .where(eq(studentProfiles.id, String(req.params.id)))
      .limit(1);
    if (!profile) {
      res.status(404).json({ success: false, error: 'Student profile not found.' });
      return;
    }
    const isOwn = Boolean(portal?.pgUserId && profile.userId === portal.pgUserId);
    const perms = getTabPermissions(role, isOwn);
    if (!perms.canEditPersonal) {
      res.status(403).json({ success: false, error: 'Not authorized to update personal details.' });
      return;
    }

    const [updated] = await db
      .update(studentProfiles)
      .set({
        phoneNumber: req.body?.phoneNumber !== undefined ? String(req.body.phoneNumber) : profile.phoneNumber,
        alternatePhone: req.body?.alternatePhone !== undefined ? String(req.body.alternatePhone) : profile.alternatePhone,
        address: req.body?.address !== undefined ? String(req.body.address) : profile.address,
        nationality: req.body?.nationality !== undefined ? String(req.body.nationality) : profile.nationality,
        profileCompleted: true,
        updatedAt: new Date(),
      })
      .where(eq(studentProfiles.id, profile.id))
      .returning();

    res.json({ success: true, data: updated });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Failed to update student profile.',
    });
  }
});

router.post('/students/:id/guardians', async (req, res) => {
  try {
    await ensurePostgresSeeded();
    const staff = req.staffUser;
    const portal = req.portalUser;
    const role = staff?.role ?? portal?.primaryRole ?? 'STUDENT';

    const [profile] = await db
      .select()
      .from(studentProfiles)
      .where(eq(studentProfiles.id, String(req.params.id)))
      .limit(1);
    if (!profile) {
      res.status(404).json({ success: false, error: 'Student not found.' });
      return;
    }
    const isOwn = Boolean(portal?.pgUserId && profile.userId === portal.pgUserId);
    if (!getTabPermissions(role, isOwn).canManageGuardians) {
      res.status(403).json({ success: false, error: 'Not authorized to manage guardian links.' });
      return;
    }

    const [created] = await db
      .insert(studentGuardians)
      .values({
        id: `grd-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
        studentId: profile.id,
        fullName: String(req.body?.fullName ?? '').trim(),
        relationship: String(req.body?.relationship ?? 'Guardian').trim(),
        phoneNumber: String(req.body?.phoneNumber ?? '').trim(),
        email: String(req.body?.email ?? '').trim(),
        portalAccess: Boolean(req.body?.portalAccess),
        consentRecordedAt: req.body?.portalAccess ? new Date() : null,
      })
      .returning();

    res.status(201).json({ success: true, data: created });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Failed to add guardian.',
    });
  }
});

router.post('/students/:id/change-requests', async (req, res) => {
  try {
    await ensurePostgresSeeded();
    const staff = req.staffUser;
    const portal = req.portalUser;
    const role = staff?.role ?? portal?.primaryRole ?? 'STUDENT';

    const [profile] = await db
      .select()
      .from(studentProfiles)
      .where(eq(studentProfiles.id, String(req.params.id)))
      .limit(1);
    if (!profile) {
      res.status(404).json({ success: false, error: 'Student profile not found.' });
      return;
    }

    const isOwn = Boolean(portal?.pgUserId && profile.userId === portal.pgUserId);
    if (!getTabPermissions(role, isOwn).canRequestChanges) {
      res.status(403).json({ success: false, error: 'Not authorized to submit lifecycle change requests.' });
      return;
    }

    const changeType = String(req.body?.changeType ?? 'DEFERMENT').toUpperCase();
    const reason = String(req.body?.reason ?? '').trim();
    if (!reason) {
      res.status(400).json({ success: false, error: 'Please provide a reason for this request.' });
      return;
    }

    const [created] = await db
      .insert(studentChangeRequests)
      .values({
        id: `scr-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
        studentId: profile.id,
        changeType,
        status: 'REQUESTED',
        reason,
        requestedById: staff?.id ?? portal?.uid ?? 'self',
        requestedByName: staff?.fullName ?? portal?.fullName ?? profile.fullName,
        effectiveDate: req.body?.effectiveDate ? new Date(String(req.body.effectiveDate)) : new Date(),
        metadata: req.body?.metadata ?? {},
      })
      .returning();

    res.status(201).json({ success: true, data: created });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Failed to submit change request.',
    });
  }
});

router.post('/change-requests/:requestId/decide', async (req, res) => {
  try {
    await ensurePostgresSeeded();
    const staff = req.staffUser;
    if (!staff || !SIS_APPROVE_ROLES.has(staff.role)) {
      res.status(403).json({
        success: false,
        error: 'Only Registrar, Principal, or HOD may approve or reject student lifecycle transitions.',
      });
      return;
    }

    const decision = String(req.body?.decision ?? '').toUpperCase();
    const reviewComment = String(req.body?.comment ?? '').trim();
    if (!['APPROVED', 'REJECTED'].includes(decision)) {
      res.status(400).json({ success: false, error: 'Decision must be APPROVED or REJECTED.' });
      return;
    }

    const [changeReq] = await db
      .select()
      .from(studentChangeRequests)
      .where(eq(studentChangeRequests.id, String(req.params.requestId)))
      .limit(1);

    if (!changeReq) {
      res.status(404).json({ success: false, error: 'Change request not found.' });
      return;
    }

    const [student] = await db
      .select()
      .from(studentProfiles)
      .where(eq(studentProfiles.id, changeReq.studentId))
      .limit(1);

    if (!student) {
      res.status(404).json({ success: false, error: 'Linked student record missing.' });
      return;
    }

    const now = new Date();
    const finalReqStatus = decision === 'APPROVED' ? 'COMPLETED' : 'REJECTED';

    await db.transaction(async (tx) => {
      await tx
        .update(studentChangeRequests)
        .set({
          status: finalReqStatus,
          reviewedById: staff.id,
          reviewedByName: staff.fullName,
          reviewComment: reviewComment || (decision === 'APPROVED' ? 'Approved by Academic Registry' : 'Declined'),
          reviewedAt: now,
          completedAt: decision === 'APPROVED' ? now : null,
          updatedAt: now,
        })
        .where(eq(studentChangeRequests.id, changeReq.id));

      if (decision === 'APPROVED') {
        let nextStatus = student.status;
        let nextCampusName = student.campusName;
        let nextCampusId = student.campusId;
        let nextProgrammeName = student.programmeName;
        let nextProgrammeId = student.programmeId;
        let completionDate = student.completionDate;
        let graduationDate = student.graduationDate;

        const meta = (changeReq.metadata ?? {}) as Record<string, string>;
        const store = getDb();

        if (changeReq.changeType === 'DEFERMENT') {
          nextStatus = 'DEFERRED';
        } else if (changeReq.changeType === 'RESUMPTION') {
          nextStatus = 'ACTIVE';
        } else if (changeReq.changeType === 'WITHDRAWAL') {
          nextStatus = 'WITHDRAWN';
        } else if (changeReq.changeType === 'GRADUATION') {
          nextStatus = 'GRADUATED';
          completionDate = completionDate ?? now;
          graduationDate = now;
        } else if (changeReq.changeType === 'PROGRAMME_TRANSFER' && meta.targetProgrammeId) {
          const prog = store.programmes.find((p) => p.id === meta.targetProgrammeId);
          if (prog) {
            nextProgrammeId = prog.id;
            nextProgrammeName = prog.name;
          }
        } else if (changeReq.changeType === 'CAMPUS_TRANSFER' && meta.targetCampusId) {
          const cmp = store.campuses.find((c) => c.id === meta.targetCampusId);
          if (cmp) {
            nextCampusId = cmp.id;
            nextCampusName = cmp.name;
          }
        }

        await tx
          .update(studentProfiles)
          .set({
            status: nextStatus,
            campusId: nextCampusId,
            campusName: nextCampusName,
            programmeId: nextProgrammeId,
            programmeName: nextProgrammeName,
            completionDate,
            graduationDate,
            updatedAt: now,
          })
          .where(eq(studentProfiles.id, student.id));

        await tx.insert(studentStatusHistory).values({
          id: `sth-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
          studentId: student.id,
          previousStatus: student.status,
          newStatus: nextStatus,
          reason: `${changeReq.changeType}: ${changeReq.reason}${reviewComment ? ` (${reviewComment})` : ''}`,
          changedById: staff.id,
          changedByName: staff.fullName,
          effectiveAt: now,
        });
      }
    });

    await db.insert(notifications).values({
      id: `notif-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      recipientUserId: student.userId,
      category: 'ACADEMIC',
      priority: 'HIGH',
      title: `SIS Request ${decision === 'APPROVED' ? 'Approved' : 'Declined'}: ${changeReq.changeType.replaceAll('_', ' ')}`,
      message: `Your ${changeReq.changeType.replaceAll('_', ' ').toLowerCase()} request was ${decision.toLowerCase()} by ${staff.fullName}.`,
      senderName: 'Office of the Academic Registrar',
    });

    res.json({ success: true, data: { status: finalReqStatus } });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Failed to process change request decision.',
    });
  }
});

router.get('/reports/enrolment', async (req, res) => {
  try {
    await ensurePostgresSeeded();
    const staff = req.staffUser;
    if (!staff || !SIS_VIEW_ROLES.has(staff.role)) {
      res.status(403).json({ success: false, error: 'SIS reports require authorized staff access.' });
      return;
    }
    const rows = await db.select().from(studentProfiles);

    const byCampus: Record<string, number> = {};
    const byStatus: Record<string, number> = {};
    const byProgramme: Record<string, number> = {};

    for (const s of rows) {
      const cName = s.campusName || 'Unassigned Campus';
      byCampus[cName] = (byCampus[cName] ?? 0) + 1;
      byStatus[s.status] = (byStatus[s.status] ?? 0) + 1;
      const pName = s.programmeName || 'Unassigned Programme';
      byProgramme[pName] = (byProgramme[pName] ?? 0) + 1;
    }

    res.json({
      success: true,
      data: {
        totalRecords: rows.length,
        byCampus,
        byStatus,
        byProgramme,
      },
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : 'Unable to compute enrolment reports.',
    });
  }
});

export default router;
```

---

## `server/modules/student/studentAcademic.service.ts`

```typescript
import { desc, eq } from 'drizzle-orm';
import { db, isPostgresConfigured } from '../../../src/db/index.ts';
import {
  academicPeriods,
  academicRegistrations,
  attendanceRecords,
  attendanceSessions,
  studentProfiles,
} from '../../../src/db/schema.ts';
import { getDb } from '../../data/store.ts';
import type { ExamMarkingSubmission } from '../certification/certification.types.ts';
import type { AttendanceMarkStatus } from '../teaching/teaching.types.ts';

export type StoreData = ReturnType<typeof getDb>;

export class StudentAcademicHttpError extends Error {
  statusCode: number;

  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
  }
}

export interface StudentAcademicIdentity {
  studentId: string;
  pgUserId?: number | null;
  studentRegNo: string;
  studentName: string;
  departmentId?: string | null;
}

export interface AcademicServiceDependencies {
  store?: StoreData;
  pgEnabled?: boolean;
}

export interface StudentRegisteredUnitView {
  id: string;
  code: string;
  title: string;
  credits: number;
  source: 'ACADEMIC_REGISTRATION' | 'CERTIFICATION_MODULE';
  academicYear: string | null;
  semesterName: string | null;
  intakeCode: string | null;
  approvalStatus: string;
  programmeName: string | null;
  classGroup: string | null;
  lecturerName: string | null;
  progressPercent: number | null;
  moduleStatus: string;
  examEligible: boolean;
}

export interface StudentTimetableSlotView {
  id: string;
  unitCode: string;
  unitTitle: string;
  courseName: string;
  classGroupId: string;
  lecturerName: string;
  dayOfWeek: string;
  startTime: string;
  endTime: string;
  roomName: string;
  sessionType: string;
  isToday: boolean;
}

export interface StudentAttendanceUnitSummary {
  unitCode: string;
  unitTitle: string;
  totalSessions: number;
  presentCount: number;
  lateCount: number;
  absentCount: number;
  excusedCount: number;
  attendanceRatePct: number;
  examEligible: boolean;
}

export interface StudentAttendanceSessionEntry {
  sessionId: string;
  unitCode: string;
  unitTitle: string;
  sessionDate: string;
  startTime: string;
  endTime: string;
  roomName: string;
  lecturerName: string;
  status: AttendanceMarkStatus;
  method: string;
  arrivalTime: string | null;
  remarks: string;
  markedAt: string;
}

export interface StudentAssessmentView {
  id: string;
  code: string;
  title: string;
  unitCode: string;
  subject: string;
  kind: 'CBT_EXAM' | 'MODULE_ASSESSMENT';
  assessmentMode: string;
  durationMinutes: number | null;
  totalMarks: number | null;
  startsAt: string | null;
  endsAt: string | null;
  maxAttempts: number | null;
  status: string;
  examEligible: boolean;
}

export interface StudentReleasedResultView {
  id: string;
  attemptRef: string;
  examId: string;
  examTitle: string;
  examBody: string;
  moduleCode: string;
  objectiveScore: number;
  manualScore: number;
  totalScore: number;
  totalMarks: number;
  percentage: number;
  passMark: number;
  passed: boolean;
  grade: string;
  gradePoints: number;
  lecturerFeedback: string;
  practicalFeedback: string | null;
  moderationStatus: 'RELEASED';
  approvedByName: string | null;
  moderatedByName: string | null;
  releasedAt: string | null;
  submittedAt: string;
}

export interface StudentExamTimetableEntry {
  id: string;
  reference: string;
  title: string;
  moduleCode: string;
  examBody: string;
  kind: 'INVIGILATED_SITTING' | 'SECURE_CBT_WINDOW';
  scheduledDate: string;
  startTime: string;
  durationMinutes: number;
  room: string;
  campusName: string;
  status: string;
  candidateAttendanceStatus: string | null;
  workstation: string | null;
}

function normalizeCode(code: string | null | undefined): string {
  return String(code ?? '')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase();
}

function normalizeRegNo(regNo: string | null | undefined): string {
  return String(regNo ?? '').trim().toUpperCase();
}

function resolveGradeFromPercent(pct: number): { grade: string; gradePoints: number } {
  if (pct >= 70) return { grade: 'A', gradePoints: 4.0 };
  if (pct >= 60) return { grade: 'B', gradePoints: 3.0 };
  if (pct >= 50) return { grade: 'C', gradePoints: 2.0 };
  if (pct >= 40) return { grade: 'D', gradePoints: 1.0 };
  return { grade: 'E', gradePoints: 0.0 };
}

function isAttendedStatus(status: string): boolean {
  const norm = status.trim().toUpperCase();
  return norm === 'PRESENT' || norm === 'LATE' || norm === 'EXCUSED';
}

function dayOrder(day: string): number {
  const norm = day.trim().toLowerCase();
  const map: Record<string, number> = {
    today: 0,
    monday: 1,
    tuesday: 2,
    wednesday: 3,
    thursday: 4,
    friday: 5,
    saturday: 6,
    sunday: 7,
  };
  return map[norm] ?? 99;
}

async function fetchPgStudentProfile(identity: StudentAcademicIdentity) {
  const normReg = normalizeRegNo(identity.studentRegNo);
  const allProfiles = await db.select().from(studentProfiles);
  return (
    allProfiles.find(
      (p) =>
        normalizeRegNo(p.registrationNumber) === normReg ||
        (identity.pgUserId && p.userId === identity.pgUserId)
    ) ?? null
  );
}

async function fetchPgRegistrations(
  identity: StudentAcademicIdentity,
  pgProfileId: string | null
) {
  if (!pgProfileId) {
    const profile = await fetchPgStudentProfile(identity);
    pgProfileId = profile?.id ?? null;
  }
  if (!pgProfileId) return [];

  return db
    .select({
      registration: academicRegistrations,
      academicYear: academicPeriods.academicYear,
      semesterName: academicPeriods.semesterName,
      intakeCode: academicPeriods.intakeCode,
      programmeName: studentProfiles.programmeName,
      registrationNumber: studentProfiles.registrationNumber,
    })
    .from(academicRegistrations)
    .innerJoin(academicPeriods, eq(academicRegistrations.academicPeriodId, academicPeriods.id))
    .innerJoin(studentProfiles, eq(academicRegistrations.studentProfileId, studentProfiles.id))
    .where(eq(academicRegistrations.studentProfileId, pgProfileId))
    .orderBy(desc(academicRegistrations.createdAt));
}

async function fetchPgStudentAttendance(identity: StudentAcademicIdentity) {
  const normReg = normalizeRegNo(identity.studentRegNo);
  const rows = await db
    .select({
      record: attendanceRecords,
      session: attendanceSessions,
    })
    .from(attendanceRecords)
    .innerJoin(attendanceSessions, eq(attendanceRecords.sessionId, attendanceSessions.id))
    .orderBy(desc(attendanceSessions.sessionDate));

  return rows.filter((row) => normalizeRegNo(row.record.studentRegNo) === normReg);
}

export const studentAcademicService = {
  async getUnits(
    identity: StudentAcademicIdentity,
    deps?: AcademicServiceDependencies
  ): Promise<{
    studentRegNo: string;
    studentName: string;
    programmeName: string | null;
    totalRegisteredCredits: number;
    units: StudentRegisteredUnitView[];
  }> {
    const store = deps?.store ?? getDb();
    const usePg = deps?.pgEnabled ?? isPostgresConfigured();
    const normReg = normalizeRegNo(identity.studentRegNo);

    let pgProfile: typeof studentProfiles.$inferSelect | null = null;
    let pgRegs: Awaited<ReturnType<typeof fetchPgRegistrations>> = [];

    if (usePg) {
      pgProfile = await fetchPgStudentProfile(identity);
      pgRegs = await fetchPgRegistrations(identity, pgProfile?.id ?? null);
    }

    const certState = store.certificationState;
    const certModulesByCode = new Map(
      certState.modules.map((m) => [normalizeCode(m.code), m])
    );
    const certAssignments = certState.moduleAssignments.filter(
      (a) => normalizeRegNo(a.studentRegNo) === normReg
    );
    const studentCohorts = certState.classes.filter((c) =>
      c.enrolledStudentRegNos.some((r) => normalizeRegNo(r) === normReg)
    );

    const unitsByNormCode = new Map<string, StudentRegisteredUnitView>();
    let totalRegisteredCredits = 0;

    for (const row of pgRegs) {
      totalRegisteredCredits += row.registration.totalCredits;
      const units = Array.isArray(row.registration.unitsJson) ? row.registration.unitsJson : [];
      for (const u of units) {
        const key = normalizeCode(u.code);
        const modMeta = certModulesByCode.get(key);
        const slot = store.teachingTimetableSlots.find(
          (s) => normalizeCode(s.unitCode) === key
        );
        unitsByNormCode.set(key, {
          id: `${row.registration.id}:${u.code}`,
          code: u.code,
          title: u.title,
          credits: u.credits,
          source: 'ACADEMIC_REGISTRATION',
          academicYear: row.academicYear,
          semesterName: row.semesterName,
          intakeCode: row.intakeCode,
          approvalStatus: row.registration.approvalStatus,
          programmeName: row.programmeName ?? modMeta?.programmeName ?? null,
          classGroup: studentCohorts[0]?.name ?? slot?.classGroupId ?? null,
          lecturerName: modMeta?.lecturerName ?? slot?.lecturerName ?? null,
          progressPercent: null,
          moduleStatus: row.registration.approvalStatus === 'APPROVED' ? 'REGISTERED' : row.registration.approvalStatus,
          examEligible: row.registration.feeThresholdCleared && row.registration.approvalStatus === 'APPROVED',
        });
      }
    }

    for (const assignment of certAssignments) {
      const key = normalizeCode(assignment.moduleCode);
      const modMeta = certModulesByCode.get(key);
      const slot = store.teachingTimetableSlots.find(
        (s) => normalizeCode(s.unitCode) === key
      );
      const existing = unitsByNormCode.get(key);
      if (existing) {
        existing.progressPercent = assignment.progressPercent;
        existing.moduleStatus = assignment.status;
        existing.examEligible = existing.examEligible && assignment.examEligible;
        existing.classGroup = assignment.className || existing.classGroup;
        existing.lecturerName = existing.lecturerName || modMeta?.lecturerName || slot?.lecturerName || null;
      } else {
        const credits = modMeta ? Math.max(1, Math.round(modMeta.trainingHours / 15)) : 3;
        totalRegisteredCredits += credits;
        unitsByNormCode.set(key, {
          id: assignment.id,
          code: assignment.moduleCode,
          title: assignment.moduleTitle,
          credits,
          source: 'CERTIFICATION_MODULE',
          academicYear: certState.academicPeriods.find((p) => p.status === 'OPEN')?.academicYear ?? null,
          semesterName: certState.academicPeriods.find((p) => p.status === 'OPEN')?.termName ?? null,
          intakeCode: null,
          approvalStatus: 'APPROVED',
          programmeName: assignment.programmeName,
          classGroup: assignment.className,
          lecturerName: modMeta?.lecturerName ?? slot?.lecturerName ?? null,
          progressPercent: assignment.progressPercent,
          moduleStatus: assignment.status,
          examEligible: assignment.examEligible,
        });
      }
    }

    const progression = certState.progressions.find(
      (p) => normalizeRegNo(p.studentRegNo) === normReg
    );

    return {
      studentRegNo: identity.studentRegNo,
      studentName: pgProfile?.fullName ?? identity.studentName,
      programmeName:
        pgProfile?.programmeName ??
        pgRegs[0]?.programmeName ??
        progression?.programmeName ??
        certAssignments[0]?.programmeName ??
        null,
      totalRegisteredCredits,
      units: Array.from(unitsByNormCode.values()),
    };
  },

  async getTimetable(
    identity: StudentAcademicIdentity,
    deps?: AcademicServiceDependencies
  ): Promise<{
    studentRegNo: string;
    programmeName: string | null;
    slots: StudentTimetableSlotView[];
  }> {
    const store = deps?.store ?? getDb();
    const { programmeName, units } = await this.getUnits(identity, deps);
    const registeredCodes = new Set(units.map((u) => normalizeCode(u.code)));
    const classGroups = new Set(
      units.map((u) => (u.classGroup ?? '').trim().toUpperCase()).filter(Boolean)
    );

    const matchingSlots = store.teachingTimetableSlots.filter((slot) => {
      if (registeredCodes.has(normalizeCode(slot.unitCode))) {
        return true;
      }
      if (classGroups.has(slot.classGroupId.trim().toUpperCase())) {
        return true;
      }
      if (
        programmeName &&
        slot.courseName.trim().toLowerCase() === programmeName.trim().toLowerCase()
      ) {
        return true;
      }
      return false;
    });

    const sorted = [...matchingSlots]
      .sort((a, b) => {
        const d = dayOrder(a.dayOfWeek) - dayOrder(b.dayOfWeek);
        if (d !== 0) return d;
        return a.startTime.localeCompare(b.startTime);
      })
      .map((slot) => ({
        id: slot.id,
        unitCode: slot.unitCode,
        unitTitle: slot.unitTitle,
        courseName: slot.courseName,
        classGroupId: slot.classGroupId,
        lecturerName: slot.lecturerName,
        dayOfWeek: slot.dayOfWeek,
        startTime: slot.startTime,
        endTime: slot.endTime,
        roomName: slot.roomName,
        sessionType: slot.sessionType,
        isToday: slot.isToday,
      }));

    return {
      studentRegNo: identity.studentRegNo,
      programmeName,
      slots: sorted,
    };
  },

  async getAttendance(
    identity: StudentAcademicIdentity,
    deps?: AcademicServiceDependencies
  ): Promise<{
    studentRegNo: string;
    studentName: string;
    readOnly: true;
    minimumExamAttendancePct: number;
    overallAttendanceRatePct: number;
    meetsExamThreshold: boolean;
    totals: {
      sessionsRecorded: number;
      present: number;
      late: number;
      absent: number;
      excused: number;
    };
    unitSummaries: StudentAttendanceUnitSummary[];
    sessions: StudentAttendanceSessionEntry[];
    absenceCasesCount: number;
  }> {
    const store = deps?.store ?? getDb();
    const usePg = deps?.pgEnabled ?? isPostgresConfigured();
    const normReg = normalizeRegNo(identity.studentRegNo);
    const minPct = store.attendancePolicy?.minimumExamAttendancePct ?? 75;

    const entriesBySessionId = new Map<string, StudentAttendanceSessionEntry>();

    if (usePg) {
      const pgRows = await fetchPgStudentAttendance(identity);
      for (const { record, session } of pgRows) {
        entriesBySessionId.set(session.id, {
          sessionId: session.id,
          unitCode: session.unitCode,
          unitTitle: session.unitTitle,
          sessionDate: session.sessionDate,
          startTime: session.startTime,
          endTime: session.endTime,
          roomName: session.roomName,
          lecturerName: session.lecturerName,
          status: (record.status.toUpperCase() as AttendanceMarkStatus) || 'PRESENT',
          method: record.method,
          arrivalTime: record.arrivalTime ?? null,
          remarks: record.remarks ?? '',
          markedAt:
            record.markedAt instanceof Date
              ? record.markedAt.toISOString()
              : String(record.markedAt),
        });
      }
    }

    for (const session of store.attendanceSessions) {
      if (entriesBySessionId.has(session.id)) continue;
      const studentRecord = session.records.find(
        (r) => normalizeRegNo(r.studentRegNo) === normReg
      );
      if (!studentRecord) continue;

      entriesBySessionId.set(session.id, {
        sessionId: session.id,
        unitCode: session.unitCode,
        unitTitle: session.unitTitle,
        sessionDate: session.sessionDate,
        startTime: session.startTime,
        endTime: session.endTime,
        roomName: session.roomName,
        lecturerName: session.lecturerName,
        status: studentRecord.status,
        method: studentRecord.method,
        arrivalTime: studentRecord.arrivalTime,
        remarks: studentRecord.remarks,
        markedAt: studentRecord.markedAt,
      });
    }

    const sessions = Array.from(entriesBySessionId.values()).sort((a, b) =>
      b.sessionDate.localeCompare(a.sessionDate)
    );

    const byUnit = new Map<
      string,
      {
        unitCode: string;
        unitTitle: string;
        totalSessions: number;
        presentCount: number;
        lateCount: number;
        absentCount: number;
        excusedCount: number;
      }
    >();

    let present = 0;
    let late = 0;
    let absent = 0;
    let excused = 0;

    for (const s of sessions) {
      if (s.status === 'PRESENT') present += 1;
      else if (s.status === 'LATE') late += 1;
      else if (s.status === 'EXCUSED') excused += 1;
      else absent += 1;

      const key = normalizeCode(s.unitCode);
      const bucket = byUnit.get(key) ?? {
        unitCode: s.unitCode,
        unitTitle: s.unitTitle,
        totalSessions: 0,
        presentCount: 0,
        lateCount: 0,
        absentCount: 0,
        excusedCount: 0,
      };
      bucket.totalSessions += 1;
      if (s.status === 'PRESENT') bucket.presentCount += 1;
      else if (s.status === 'LATE') bucket.lateCount += 1;
      else if (s.status === 'EXCUSED') bucket.excusedCount += 1;
      else bucket.absentCount += 1;
      byUnit.set(key, bucket);
    }

    const unitSummaries: StudentAttendanceUnitSummary[] = Array.from(byUnit.values()).map((u) => {
      const attended = u.presentCount + u.lateCount + u.excusedCount;
      const rate =
        u.totalSessions > 0 ? Math.round((attended / u.totalSessions) * 100) : 100;
      return {
        ...u,
        attendanceRatePct: rate,
        examEligible: rate >= minPct,
      };
    });

    const totalSessions = sessions.length;
    const totalAttended = present + late + excused;
    const overallAttendanceRatePct =
      totalSessions > 0
        ? Math.round((totalAttended / totalSessions) * 100)
        : 100;

    const absenceCasesCount = store.studentAbsenceCases.filter(
      (c) => normalizeRegNo(c.studentRegNo) === normReg
    ).length;

    return {
      studentRegNo: identity.studentRegNo,
      studentName: identity.studentName,
      readOnly: true,
      minimumExamAttendancePct: minPct,
      overallAttendanceRatePct,
      meetsExamThreshold:
        totalSessions === 0 || overallAttendanceRatePct >= minPct,
      totals: {
        sessionsRecorded: totalSessions,
        present,
        late,
        absent,
        excused,
      },
      unitSummaries,
      sessions,
      absenceCasesCount,
    };
  },

  async getAssessments(
    identity: StudentAcademicIdentity,
    deps?: AcademicServiceDependencies
  ): Promise<{
    studentRegNo: string;
    assessments: StudentAssessmentView[];
  }> {
    const store = deps?.store ?? getDb();
    const normReg = normalizeRegNo(identity.studentRegNo);
    const { units } = await this.getUnits(identity, deps);
    const unitCodes = new Set(units.map((u) => normalizeCode(u.code)));

    const publishedExams = store.secureExamDefinitions.filter((exam) => {
      if (!exam.isPublished) return false;
      if (unitCodes.size === 0) return true;
      return unitCodes.has(normalizeCode(exam.unitCode)) || exam.isPublished;
    });

    const sessionsByExamId = new Map(
      store.secureExamSessions
        .filter((s) => normalizeRegNo(s.studentRegNo) === normReg)
        .map((s) => [s.examId, s])
    );

    const assessments: StudentAssessmentView[] = publishedExams.map((exam) => {
      const attempt = sessionsByExamId.get(exam.id);
      return {
        id: exam.id,
        code: exam.code,
        title: exam.title,
        unitCode: exam.unitCode,
        subject: exam.subject,
        kind: 'CBT_EXAM',
        assessmentMode: 'Online Secure CBT',
        durationMinutes: exam.durationMinutes,
        totalMarks: exam.totalMarks,
        startsAt: exam.startsAt,
        endsAt: exam.endsAt,
        maxAttempts: exam.maxAttempts,
        status: attempt ? attempt.status : 'AVAILABLE',
        examEligible: true,
      };
    });

    const modById = new Map(store.certificationState.modules.map((m) => [m.id, m]));
    for (const assignment of store.certificationState.moduleAssignments) {
      if (normalizeRegNo(assignment.studentRegNo) !== normReg) continue;
      const alreadyListed = assessments.some(
        (a) => normalizeCode(a.unitCode) === normalizeCode(assignment.moduleCode)
      );
      if (alreadyListed) continue;
      const mod = modById.get(assignment.moduleId);
      assessments.push({
        id: `mod-assess:${assignment.id}`,
        code: assignment.moduleCode,
        title: `${assignment.moduleTitle} Assessment`,
        unitCode: assignment.moduleCode,
        subject: assignment.programmeName,
        kind: 'MODULE_ASSESSMENT',
        assessmentMode: mod?.assessmentMode ?? 'Theory & Practical',
        durationMinutes: null,
        totalMarks: 100,
        startsAt: null,
        endsAt: null,
        maxAttempts: 1,
        status: assignment.status,
        examEligible: assignment.examEligible,
      });
    }

    return {
      studentRegNo: identity.studentRegNo,
      assessments,
    };
  },

  async getResults(
    identity: StudentAcademicIdentity,
    deps?: AcademicServiceDependencies
  ): Promise<{
    studentRegNo: string;
    studentName: string;
    releasedOnly: true;
    results: StudentReleasedResultView[];
  }> {
    const store = deps?.store ?? getDb();
    const normReg = normalizeRegNo(identity.studentRegNo);

    // Strictly only expose officially RELEASED examination results.
    // PENDING_MARKING, AI_DRAFT_PENDING_HUMAN_REVIEW, MODERATED, APPROVED_FOR_RELEASE remain blocked.
    const releasedSubmissions = store.certificationState.markingSubmissions.filter(
      (sub: ExamMarkingSubmission) =>
        normalizeRegNo(sub.studentRegNo) === normReg &&
        sub.moderationStatus === 'RELEASED'
    );

    const results: StudentReleasedResultView[] = releasedSubmissions
      .sort((a, b) =>
        (b.releasedAt ?? b.submittedAt).localeCompare(a.releasedAt ?? a.submittedAt)
      )
      .map((sub) => {
        const totalScore = sub.objectiveScore + sub.manualScore;
        const maxMarks = Math.max(1, sub.totalMarks);
        const percentage = Math.round((totalScore / maxMarks) * 1000) / 10;
        const { grade, gradePoints } = resolveGradeFromPercent(percentage);
        return {
          id: sub.id,
          attemptRef: sub.attemptRef,
          examId: sub.examId,
          examTitle: sub.examTitle,
          examBody: sub.examBody,
          moduleCode: sub.moduleCode,
          objectiveScore: sub.objectiveScore,
          manualScore: sub.manualScore,
          totalScore,
          totalMarks: sub.totalMarks,
          percentage,
          passMark: sub.passMark,
          passed: totalScore >= sub.passMark,
          grade,
          gradePoints,
          lecturerFeedback: sub.lecturerFeedback,
          practicalFeedback: sub.practicalFeedback ?? null,
          moderationStatus: 'RELEASED',
          approvedByName: sub.approvedByName ?? null,
          moderatedByName: sub.moderatedByName ?? null,
          releasedAt: sub.releasedAt ?? null,
          submittedAt: sub.submittedAt,
        };
      });

    return {
      studentRegNo: identity.studentRegNo,
      studentName: identity.studentName,
      releasedOnly: true,
      results,
    };
  },

  async getProgress(
    identity: StudentAcademicIdentity,
    deps?: AcademicServiceDependencies
  ): Promise<{
    studentRegNo: string;
    studentName: string;
    programmeName: string | null;
    gpa: number | null;
    gpaScale: number;
    averagePercentage: number | null;
    releasedResultsCount: number;
    passedAssessmentsCount: number;
    registeredUnitsCount: number;
    totalRegisteredCredits: number;
    completedModulesCount: number;
    attendanceRatePct: number;
    meetsExamAttendanceThreshold: boolean;
    certificationStage: string | null;
    progressPercent: number;
    eligibleForCertification: boolean;
  }> {
    const store = deps?.store ?? getDb();
    const normReg = normalizeRegNo(identity.studentRegNo);

    const [unitsData, resultsData, attendanceData] = await Promise.all([
      this.getUnits(identity, deps),
      this.getResults(identity, deps),
      this.getAttendance(identity, deps),
    ]);

    const creditLookup = new Map(
      unitsData.units.map((u) => [normalizeCode(u.code), Math.max(1, u.credits)])
    );

    let weightedPointsSum = 0;
    let totalWeight = 0;
    let percentageSum = 0;
    let passedCount = 0;

    for (const r of resultsData.results) {
      const weight = creditLookup.get(normalizeCode(r.moduleCode)) ?? 3;
      weightedPointsSum += r.gradePoints * weight;
      totalWeight += weight;
      percentageSum += r.percentage;
      if (r.passed) passedCount += 1;
    }

    const gpa =
      totalWeight > 0 ? Number((weightedPointsSum / totalWeight).toFixed(2)) : null;
    const averagePercentage =
      resultsData.results.length > 0
        ? Number((percentageSum / resultsData.results.length).toFixed(1))
        : null;

    const progression = store.certificationState.progressions.find(
      (p) => normalizeRegNo(p.studentRegNo) === normReg
    );

    const completedModulesCount = unitsData.units.filter(
      (u) => u.moduleStatus === 'COMPLETED'
    ).length;

    const progressPercent = progression
      ? progression.progressPercent
      : unitsData.units.length > 0
        ? Math.round((completedModulesCount / unitsData.units.length) * 100)
        : 0;

    return {
      studentRegNo: identity.studentRegNo,
      studentName: unitsData.studentName,
      programmeName: unitsData.programmeName,
      gpa,
      gpaScale: 4.0,
      averagePercentage,
      releasedResultsCount: resultsData.results.length,
      passedAssessmentsCount: passedCount,
      registeredUnitsCount: unitsData.units.length,
      totalRegisteredCredits: unitsData.totalRegisteredCredits,
      completedModulesCount,
      attendanceRatePct: attendanceData.overallAttendanceRatePct,
      meetsExamAttendanceThreshold: attendanceData.meetsExamThreshold,
      certificationStage: progression?.stage ?? null,
      progressPercent,
      eligibleForCertification: Boolean(progression?.eligibleForCertification),
    };
  },

  async getExamTimetable(
    identity: StudentAcademicIdentity,
    deps?: AcademicServiceDependencies
  ): Promise<{
    studentRegNo: string;
    entries: StudentExamTimetableEntry[];
  }> {
    const store = deps?.store ?? getDb();
    const normReg = normalizeRegNo(identity.studentRegNo);
    const { units } = await this.getUnits(identity, deps);
    const registeredModuleCodes = new Set(units.map((u) => normalizeCode(u.code)));

    const entries: StudentExamTimetableEntry[] = [];

    for (const session of store.certificationState.invigilatorSessions) {
      if (session.status === 'CANCELLED' || session.status === 'DRAFT') {
        continue;
      }

      const myCandidateRow = session.candidates.find(
        (c) => normalizeRegNo(c.studentRegNo) === normReg
      );
      const matchesUnit = registeredModuleCodes.has(normalizeCode(session.moduleCode));

      if (!myCandidateRow && !matchesUnit) {
        continue;
      }

      entries.push({
        id: session.id,
        reference: session.sessionRef,
        title: session.examTitle,
        moduleCode: session.moduleCode,
        examBody: session.examBody,
        kind: 'INVIGILATED_SITTING',
        scheduledDate: session.scheduledDate,
        startTime: session.startTime,
        durationMinutes: session.durationMinutes,
        room: session.room,
        campusName: session.campusName,
        status: session.status,
        candidateAttendanceStatus: myCandidateRow?.attendanceStatus ?? null,
        workstation: myCandidateRow?.workstation ?? null,
      });
    }

    for (const exam of store.secureExamDefinitions) {
      if (!exam.isPublished) continue;
      const alreadyCovered = entries.some(
        (e) =>
          normalizeCode(e.moduleCode) === normalizeCode(exam.unitCode) &&
          e.title.toLowerCase() === exam.title.toLowerCase()
      );
      if (alreadyCovered) continue;

      entries.push({
        id: exam.id,
        reference: exam.code,
        title: exam.title,
        moduleCode: exam.unitCode,
        examBody: 'HI_TECH_INTERNAL',
        kind: 'SECURE_CBT_WINDOW',
        scheduledDate: exam.startsAt.slice(0, 10),
        startTime: exam.startsAt.slice(11, 16) || '08:00',
        durationMinutes: exam.durationMinutes,
        room: 'Secure CBT Portal (Online)',
        campusName: 'Online / Main Campus Lab',
        status: 'SCHEDULED',
        candidateAttendanceStatus: null,
        workstation: null,
      });
    }

    entries.sort((a, b) => a.scheduledDate.localeCompare(b.scheduledDate));

    return {
      studentRegNo: identity.studentRegNo,
      entries,
    };
  },
};

export { isAttendedStatus };
```

---

## `server/modules/users/users.service.ts`

```typescript
import crypto from 'node:crypto';
import { desc, eq } from 'drizzle-orm';
import { db, isPostgresConfigured } from '../../../src/db/index.ts';
import {
  authSecurityAuditLogs,
  campuses,
  departments,
  studentProfiles,
  userSessions,
  users,
} from '../../../src/db/schema.ts';
import {
  getDb,
  saveDb,
  type UserRegistrationRecord,
} from '../../data/store.ts';
import { hashPasswordScrypt, validatePasswordStrength } from '../../lib/crypto.ts';
import type { AuthenticatedSessionUser } from '../../middleware/auth.ts';
import { authService } from '../auth/auth.service.ts';
import { STAFF_PERMISSIONS, type StaffRoleCode } from '../staff/staff.permissions.ts';
import {
  REGISTRATION_NUMBER_PREFIX,
  REGISTRATION_PERMISSIONS,
  type RegistrationCategory,
} from '../registration/registration.permissions.ts';

export type AccountCategory =
  | 'STUDENT'
  | 'STAFF'
  | 'PARENT'
  | 'ALUMNI'
  | 'CONTRACTOR'
  | 'PARTNER'
  | 'GUEST';

export type AccountStatus =
  | 'PENDING_ACTIVATION'
  | 'ACTIVE'
  | 'SUSPENDED'
  | 'DISABLED'
  | 'INVITATION_EXPIRED';

export interface PortalAccountDto {
  id: string;
  registrationNumber: string | null;
  fullName: string;
  email: string;
  phone: string | null;
  category: AccountCategory;
  status: AccountStatus;
  roleNames: string[];
  campusName: string | null;
  departmentName: string | null;
  createdAt: string;
  lastLoginAt: string | null;
  emailVerified: boolean;
  emailVerifiedAt: string | null;
  emailVerificationRequired: boolean;
  mustChangePassword: boolean;
  passwordChangedAt: string | null;
}

export interface UsersDashboardResult {
  items: PortalAccountDto[];
  total: number;
  page: number;
  pageSize: number;
  summary: {
    total: number;
    active: number;
    pendingActivation: number;
    suspended: number;
    disabled: number;
  };
  permissions: string[];
}

export class UsersHttpError extends Error {
  statusCode: number;
  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
  }
}

const ROLE_LABELS: Record<string, string> = {
  ADMIN: 'Super Administrator',
  PRINCIPAL: 'College Principal',
  REGISTRAR: 'Academic Registrar',
  FINANCE_OFFICER: 'Finance Officer / Bursar',
  HR: 'HR & People Operations',
  LECTURER: 'Lecturer / Faculty',
  LIBRARIAN: 'College Librarian',
  IT_SUPPORT: 'IT Support Lead',
  HOD: 'Head of Department',
  ADMISSIONS_OFFICER: 'Admissions Officer',
  EXAMINATIONS_OFFICER: 'Examinations Officer',
  QUALITY_ASSURANCE: 'Quality Assurance Officer',
  STUDENT_AFFAIRS: 'Student Affairs & Welfare',
  HOSTEL_OFFICER: 'Hostel Warden',
  ICT_TECHNICIAN: 'ICT Lab Technician',
  PROCUREMENT_OFFICER: 'Procurement Officer',
  STORES_OFFICER: 'Stores Officer',
  COMMUNICATIONS_OFFICER: 'Communications Officer',
  RECEPTIONIST: 'Front Office Receptionist',
  SECURITY_OFFICER: 'Security Officer',
  TRANSPORT_OFFICER: 'Transport Officer',
  STUDENT: 'Student Candidate',
  PARENT: 'Parent / Guardian',
  ALUMNI: 'Alumni Associate',
  CONTRACTOR: 'Campus Contractor',
  PARTNER: 'Industry Partner',
  GUEST: 'Guest Visitor',
};

function mapRoleToCategory(role: string): AccountCategory {
  const upper = role.toUpperCase();
  if (upper === 'STUDENT') return 'STUDENT';
  if (upper === 'PARENT') return 'PARENT';
  if (upper === 'ALUMNI') return 'ALUMNI';
  if (upper === 'CONTRACTOR') return 'CONTRACTOR';
  if (upper === 'PARTNER') return 'PARTNER';
  if (upper === 'GUEST') return 'GUEST';
  return 'STAFF';
}

function mapRawStatusToAccountStatus(rawStatus: string): AccountStatus {
  const upper = rawStatus.toUpperCase();
  if (
    upper === 'INVITED' ||
    upper === 'PENDING_ACTIVATION' ||
    upper === 'APPROVED' ||
    upper === 'SUBMITTED' ||
    upper === 'UNDER_REVIEW' ||
    upper === 'DRAFT'
  ) {
    return 'PENDING_ACTIVATION';
  }
  if (upper === 'SUSPENDED') return 'SUSPENDED';
  if (upper === 'DISABLED' || upper === 'ARCHIVED' || upper === 'REJECTED') {
    return 'DISABLED';
  }
  if (upper === 'INVITATION_EXPIRED') return 'INVITATION_EXPIRED';
  return 'ACTIVE';
}

function formatRoleLabel(role: string): string {
  const upper = role.toUpperCase();
  return ROLE_LABELS[upper] ?? upper.replace(/_/g, ' ');
}

function resolveActorUiPermissions(actor: AuthenticatedSessionUser): string[] {
  const perms = new Set<string>(['users.view', 'users.registration.view', 'users.roles.view']);
  const canCreate =
    actor.permissions.includes(STAFF_PERMISSIONS.USERS_CREATE) ||
    actor.registrationPermissions.includes(REGISTRATION_PERMISSIONS.CREATE);
  const canUpdate = actor.permissions.includes(STAFF_PERMISSIONS.USERS_UPDATE);

  if (canCreate) perms.add('users.registration.create');
  if (actor.registrationPermissions.includes(REGISTRATION_PERMISSIONS.APPROVE)) {
    perms.add('users.registration.approve');
  }
  if (canUpdate || actor.registrationPermissions.includes(REGISTRATION_PERMISSIONS.INVITATION_SEND)) {
    perms.add('users.registration.resend_invite');
  }
  if (canUpdate || actor.registrationPermissions.includes(REGISTRATION_PERMISSIONS.SUSPEND)) {
    perms.add('users.account.suspend');
  }
  if (canUpdate || actor.registrationPermissions.includes(REGISTRATION_PERMISSIONS.ACTIVATE)) {
    perms.add('users.account.reactivate');
  }
  if (actor.registrationPermissions.includes(REGISTRATION_PERMISSIONS.ROLES_ASSIGN)) {
    perms.add('users.roles.assign');
  }
  if (
    actor.permissions.includes(STAFF_PERMISSIONS.REPORTS_EXPORT) ||
    actor.registrationPermissions.includes(REGISTRATION_PERMISSIONS.EXPORT) ||
    actor.permissions.includes(STAFF_PERMISSIONS.USERS_VIEW)
  ) {
    perms.add('users.export');
  }
  if (actor.registrationPermissions.includes(REGISTRATION_PERMISSIONS.AUDIT_VIEW)) {
    perms.add('users.audit.view');
  }
  return Array.from(perms);
}

export function canAccessUsersModule(actor: AuthenticatedSessionUser): boolean {
  return (
    actor.permissions.includes(STAFF_PERMISSIONS.USERS_VIEW) ||
    actor.permissions.includes(STAFF_PERMISSIONS.USERS_CREATE) ||
    actor.permissions.includes(STAFF_PERMISSIONS.USERS_UPDATE) ||
    actor.registrationPermissions.includes(REGISTRATION_PERMISSIONS.VIEW)
  );
}

export function canManageUsersAction(
  actor: AuthenticatedSessionUser,
  regPermission: string
): boolean {
  return (
    actor.permissions.includes(STAFF_PERMISSIONS.USERS_UPDATE) ||
    actor.registrationPermissions.includes(regPermission)
  );
}

export function canCreateUserAccount(actor: AuthenticatedSessionUser): boolean {
  return (
    actor.permissions.includes(STAFF_PERMISSIONS.USERS_CREATE) ||
    actor.registrationPermissions.includes(REGISTRATION_PERMISSIONS.CREATE)
  );
}

function appendUserAudit(
  actor: AuthenticatedSessionUser,
  action: string,
  description: string
): void {
  const store = getDb();
  store.staffAuditLogs.unshift({
    id: `sal-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
    actorId: actor.id,
    actorName: actor.fullName,
    actorRole: actor.role,
    action,
    description,
    departmentId: actor.departmentId ?? undefined,
    campusId: actor.campusId ?? undefined,
    isConfidential: false,
    createdAt: new Date().toISOString(),
  });
  saveDb(store);
}

export const usersService = {
  async listAccounts(
    actor: AuthenticatedSessionUser,
    filters: {
      page?: number;
      pageSize?: number;
      search?: string;
      category?: string;
      status?: string;
    }
  ): Promise<UsersDashboardResult> {
    if (!canAccessUsersModule(actor)) {
      throw new UsersHttpError(403, 'Access denied: requires users.view permission.');
    }

    const store = getDb();
    const byEmail = new Map<string, PortalAccountDto>();

    if (isPostgresConfigured()) {
      const [pgUsers, pgCampuses, pgDepartments, pgStudents] = await Promise.all([
        db.select().from(users).orderBy(desc(users.createdAt)),
        db.select().from(campuses),
        db.select().from(departments),
        db.select({ userId: studentProfiles.userId, phoneNumber: studentProfiles.phoneNumber }).from(studentProfiles),
      ]);

      const campusMap = new Map(pgCampuses.map((c) => [c.id, c.name]));
      const deptMap = new Map(pgDepartments.map((d) => [d.id, d.name]));
      const studentPhoneMap = new Map(pgStudents.map((s) => [s.userId, s.phoneNumber]));
      const staffByEmail = new Map(store.staffAccounts.map((s) => [s.email.toLowerCase(), s]));

      for (const row of pgUsers) {
        const emailLower = row.email.toLowerCase();
        const matchedStaff = staffByEmail.get(emailLower);
        const roleLabel = matchedStaff?.roleTitle ?? formatRoleLabel(row.primaryRole);
        byEmail.set(emailLower, {
          id: row.uid,
          registrationNumber: row.registrationNumber ?? null,
          fullName: row.fullName,
          email: row.email,
          phone: matchedStaff?.phone ?? studentPhoneMap.get(row.id) ?? null,
          category: mapRoleToCategory(row.primaryRole),
          status: mapRawStatusToAccountStatus(row.accountStatus),
          roleNames: [roleLabel],
          campusName:
            matchedStaff?.campus ?? (row.campusId ? campusMap.get(row.campusId) ?? row.campusId : null),
          departmentName:
            matchedStaff?.department ??
            (row.departmentId ? deptMap.get(row.departmentId) ?? row.departmentId : null),
          createdAt: row.createdAt.toISOString(),
          lastLoginAt: row.lastLoginAt ? row.lastLoginAt.toISOString() : null,
          emailVerified: Boolean(row.emailVerifiedAt),
          emailVerifiedAt: row.emailVerifiedAt ? row.emailVerifiedAt.toISOString() : null,
          emailVerificationRequired: row.emailVerificationRequired,
          mustChangePassword: row.mustChangePassword,
          passwordChangedAt: row.passwordChangedAt ? row.passwordChangedAt.toISOString() : null,
        });
      }
    } else {
      for (const staff of store.staffAccounts) {
        const isActive = mapRawStatusToAccountStatus(staff.status) === 'ACTIVE';
        byEmail.set(staff.email.toLowerCase(), {
          id: staff.id,
          registrationNumber: staff.employeeNumber,
          fullName: staff.fullName,
          email: staff.email,
          phone: staff.phone,
          category: 'STAFF',
          status: mapRawStatusToAccountStatus(staff.status),
          roleNames: [staff.roleTitle],
          campusName: staff.campus,
          departmentName: staff.department,
          createdAt: staff.updatedAt,
          lastLoginAt: null,
          emailVerified: isActive,
          emailVerifiedAt: isActive ? staff.updatedAt : null,
          emailVerificationRequired: !isActive,
          mustChangePassword: !isActive,
          passwordChangedAt: isActive ? staff.updatedAt : null,
        });
      }
      for (const stu of store.studentAccounts) {
        const emailLower = stu.email.toLowerCase();
        if (!byEmail.has(emailLower)) {
          const isActive = mapRawStatusToAccountStatus(stu.status) === 'ACTIVE';
          byEmail.set(emailLower, {
            id: stu.id,
            registrationNumber: stu.admissionNumber,
            fullName: stu.fullName,
            email: stu.email,
            phone: null,
            category: 'STUDENT',
            status: mapRawStatusToAccountStatus(stu.status),
            roleNames: ['Student Candidate'],
            campusName: stu.campusName,
            departmentName: stu.programme,
            createdAt: stu.createdAt,
            lastLoginAt: null,
            emailVerified: isActive,
            emailVerifiedAt: isActive ? stu.createdAt : null,
            emailVerificationRequired: !isActive,
            mustChangePassword: !isActive,
            passwordChangedAt: isActive ? stu.createdAt : null,
          });
        }
      }
    }

    // Merge registration pipeline accounts (pending invitations, unactivated records, etc.)
    for (const reg of store.registrations) {
      if (reg.status === 'ARCHIVED') continue;
      const emailLower = reg.email.toLowerCase();
      if (byEmail.has(emailLower)) {
        const existing = byEmail.get(emailLower)!;
        if (!existing.phone && reg.phone) existing.phone = reg.phone;
        if (reg.portalAccessStatus === 'SUSPENDED') {
          existing.status = 'SUSPENDED';
        }
        continue;
      }

      const roleName = formatRoleLabel(reg.assignedRole ?? reg.proposedRole);
      let status: AccountStatus = mapRawStatusToAccountStatus(reg.status);
      if (reg.portalAccessStatus === 'SUSPENDED') status = 'SUSPENDED';
      else if (reg.status === 'ACTIVATED') status = 'ACTIVE';

      byEmail.set(emailLower, {
        id: reg.userAccountId ?? reg.id,
        registrationNumber: reg.registrationNumber ?? null,
        fullName: reg.fullName,
        email: reg.email,
        phone: reg.phone ?? null,
        category: reg.category,
        status,
        roleNames: [roleName],
        campusName: reg.campusName ?? null,
        departmentName: reg.departmentName ?? null,
        createdAt: reg.createdAt,
        lastLoginAt: reg.activatedAt ?? null,
        emailVerified: false,
        emailVerifiedAt: null,
        emailVerificationRequired: true,
        mustChangePassword: Boolean(reg.mustChangePasswordOnFirstLogin),
        passwordChangedAt: null,
      });
    }

    const allAccounts = Array.from(byEmail.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

    const summary = {
      total: allAccounts.length,
      active: allAccounts.filter((u) => u.status === 'ACTIVE').length,
      pendingActivation: allAccounts.filter(
        (u) => u.status === 'PENDING_ACTIVATION' || u.status === 'INVITATION_EXPIRED'
      ).length,
      suspended: allAccounts.filter((u) => u.status === 'SUSPENDED').length,
      disabled: allAccounts.filter((u) => u.status === 'DISABLED').length,
    };

    const search = filters.search?.trim().toLowerCase() ?? '';
    const category = filters.category?.trim().toUpperCase() ?? 'ALL';
    const status = filters.status?.trim().toUpperCase() ?? 'ALL';

    const filtered = allAccounts.filter((u) => {
      if (category && category !== 'ALL' && u.category !== category) return false;
      if (status && status !== 'ALL' && u.status !== status) return false;
      if (search) {
        const hay = `${u.fullName} ${u.email} ${u.registrationNumber ?? ''} ${u.roleNames.join(' ')} ${
          u.departmentName ?? ''
        }`.toLowerCase();
        return hay.includes(search);
      }
      return true;
    });

    const pageSize = Math.min(50, Math.max(1, Number(filters.pageSize ?? 10) || 10));
    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const page = Math.min(Math.max(1, Number(filters.page ?? 1) || 1), totalPages);
    const start = (page - 1) * pageSize;

    return {
      items: filtered.slice(start, start + pageSize),
      total,
      page,
      pageSize,
      summary,
      permissions: resolveActorUiPermissions(actor),
    };
  },

  async createAccount(
    actor: AuthenticatedSessionUser,
    input: {
      fullName: string;
      email: string;
      phone?: string;
      category: RegistrationCategory;
      role?: string;
      campusId?: string;
      departmentId?: string;
      temporaryPassword?: string;
    }
  ): Promise<PortalAccountDto> {
    if (!canCreateUserAccount(actor)) {
      throw new UsersHttpError(403, 'Access denied: requires users.create permission.');
    }

    const fullName = input.fullName.trim();
    const email = input.email.trim().toLowerCase();
    const phone = (input.phone ?? '').trim();
    const tempPassword = input.temporaryPassword?.trim() || '';
    if (!fullName || fullName.length < 3) {
      throw new UsersHttpError(400, 'Full name (at least 3 characters) is required.');
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new UsersHttpError(400, 'A valid email address is required.');
    }
    if (tempPassword) {
      const strengthError = validatePasswordStrength(tempPassword);
      if (strengthError) {
        throw new UsersHttpError(400, `Temporary password policy error: ${strengthError}`);
      }
    }

    const store = getDb();
    const duplicateInStore =
      store.staffAccounts.some((s) => s.email.toLowerCase() === email) ||
      store.registrations.some(
        (r) => r.email.toLowerCase() === email && r.status !== 'REJECTED' && r.status !== 'ARCHIVED'
      );
    if (duplicateInStore) {
      throw new UsersHttpError(409, 'An account with this email already exists in the portal.');
    }

    if (isPostgresConfigured()) {
      const existingPg = await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.email, email))
        .limit(1);
      if (existingPg[0]) {
        throw new UsersHttpError(409, 'An account with this email already exists in Cloud SQL.');
      }
    }

    const campus =
      store.campuses.find((c) => c.id === input.campusId) ??
      store.campuses.find((c) => c.active) ??
      store.campuses[0];
    const department =
      store.departments.find((d) => d.id === input.departmentId) ?? store.departments[0];

    const category = input.category;
    const roleUpper = (input.role?.trim() || (category === 'STAFF' ? 'LECTURER' : category)).toUpperCase();
    const prefix = REGISTRATION_NUMBER_PREFIX[category] ?? 'HCA/USR';

    store.sequences.staffSeq += 1;
    const regNo = `${prefix}/2026/${String(store.sequences.staffSeq).padStart(3, '0')}`;
    const uid = `usr-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
    const now = new Date().toISOString();
    const passwordHash = tempPassword ? hashPasswordScrypt(tempPassword) : null;
    const hasTempPassword = Boolean(passwordHash);

    const actorRoleCode: StaffRoleCode =
      actor.role === 'UNCONFIGURED' ? 'ADMIN' : actor.role;

    const regRecord: UserRegistrationRecord = {
      id: `reg-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      registrationNumber: regNo,
      category,
      subType: roleUpper,
      status: hasTempPassword ? 'ACTIVATED' : 'INVITED',
      fullName,
      email,
      phone: phone || '+254700000000',
      gender: 'UNSPECIFIED',
      dateOfBirth: '',
      nationality: 'Kenyan',
      identificationNumberMasked: 'Pending KYC',
      identificationNumberHash: crypto.createHash('sha256').update(uid).digest('hex'),
      identificationType: 'NATIONAL_ID',
      campusId: campus?.id ?? 'cmp-nairobi',
      campusName: campus?.name ?? 'Nairobi Main Campus',
      departmentId: department?.id ?? 'dept-computing',
      departmentName: department?.name ?? 'School of Computing & Informatics',
      userAccountId: uid,
      accountStatus: 'CREATED',
      accountCreatedAt: now,
      collegeRecordId: null,
      collegeRecordStatus: 'PENDING_VERIFICATION',
      portalAccessStatus: hasTempPassword ? 'ACTIVATED' : 'INVITED',
      proposedRole: roleUpper,
      assignedRole: roleUpper,
      assignedPermissions: [],
      passwordHash: passwordHash ?? undefined,
      mustChangePasswordOnFirstLogin: true,
      mustCompleteProfileOnFirstLogin: true,
      documents: [],
      odpcConsentAccepted: true,
      odpcConsentTimestamp: now,
      duplicateFlag: false,
      duplicateNotes: null,
      reviewerComment: null,
      createdById: actor.id,
      createdByName: actor.fullName,
      createdByRole: actorRoleCode,
      submittedAt: now,
      reviewedById: actor.id,
      reviewedByName: actor.fullName,
      reviewedAt: now,
      approvedById: actor.id,
      approvedByName: actor.fullName,
      approvedAt: now,
      activatedAt: hasTempPassword ? now : null,
      createdAt: now,
      updatedAt: now,
    };

    store.registrations.unshift(regRecord);
    saveDb(store);

    if (isPostgresConfigured()) {
      const [insertedUser] = await db
        .insert(users)
        .values({
          uid,
          email,
          registrationNumber: regNo,
          fullName,
          primaryRole: roleUpper,
          accountStatus: hasTempPassword ? 'ACTIVE' : 'PENDING_ACTIVATION',
          passwordHash,
          mustChangePassword: true,
          emailVerifiedAt: null,
          emailVerificationRequired: true,
          requiresProfileCompletion: true,
          mfaEnabled: false,
          campusId: regRecord.campusId,
          departmentId: regRecord.departmentId,
        })
        .returning();

      if (hasTempPassword && insertedUser) {
        await db.insert(authSecurityAuditLogs).values({
          userId: insertedUser.id,
          actorUid: actor.id,
          email,
          eventType: 'TEMP_CREDENTIALS_ISSUED',
          detail: `Administrator ${actor.fullName} provisioned temporary first-login password (mustChangePassword=true, emailVerificationRequired=true).`,
          ipAddress: '127.0.0.1',
          userAgent: 'Admin Provisioning',
        });
      }
    }

    appendUserAudit(
      actor,
      'USER_ACCOUNT_REGISTERED',
      hasTempPassword
        ? `Provisioned ${fullName} (${regNo} · ${roleUpper}) with temporary first-login password and mandatory email verification.`
        : `Registered ${fullName} (${regNo} · ${roleUpper}) and queued activation invitation.`
    );

    return {
      id: uid,
      registrationNumber: regNo,
      fullName,
      email,
      phone: phone || null,
      category,
      status: hasTempPassword ? 'ACTIVE' : 'PENDING_ACTIVATION',
      roleNames: [formatRoleLabel(roleUpper)],
      campusName: regRecord.campusName,
      departmentName: regRecord.departmentName,
      createdAt: now,
      lastLoginAt: null,
      emailVerified: false,
      emailVerifiedAt: null,
      emailVerificationRequired: true,
      mustChangePassword: true,
      passwordChangedAt: null,
    };
  },

  async resendInvitation(actor: AuthenticatedSessionUser, targetId: string): Promise<{ message: string }> {
    if (!canManageUsersAction(actor, REGISTRATION_PERMISSIONS.INVITATION_SEND)) {
      throw new UsersHttpError(403, 'Access denied: insufficient permission to resend invitations.');
    }

    const store = getDb();
    let foundEmail: string | null = null;
    let foundName: string | null = null;

    if (isPostgresConfigured()) {
      const [pgUser] = await db
        .select()
        .from(users)
        .where(eq(users.uid, targetId))
        .limit(1);
      if (pgUser) {
        if (pgUser.accountStatus === 'ACTIVE') {
          throw new UsersHttpError(400, 'This account is already activated.');
        }
        foundEmail = pgUser.email;
        foundName = pgUser.fullName;
        await db
          .update(users)
          .set({ accountStatus: 'PENDING_ACTIVATION', updatedAt: new Date() })
          .where(eq(users.id, pgUser.id));
      }
    }

    const reg = store.registrations.find(
      (r) =>
        r.id === targetId ||
        r.userAccountId === targetId ||
        (foundEmail && r.email.toLowerCase() === foundEmail.toLowerCase())
    );
    if (reg) {
      foundEmail = reg.email;
      foundName = reg.fullName;
      reg.status = 'INVITED';
      reg.updatedAt = new Date().toISOString();
      saveDb(store);
    }

    if (!foundEmail) {
      throw new UsersHttpError(404, 'Portal account not found.');
    }

    appendUserAudit(
      actor,
      'RESEND_USER_INVITATION',
      `Resent activation invitation to ${foundName ?? foundEmail} (${foundEmail}).`
    );

    return { message: `Activation invitation resent to ${foundEmail}.` };
  },

  async resendEmailVerification(
    actor: AuthenticatedSessionUser,
    targetId: string
  ): Promise<{ message: string }> {
    if (!canManageUsersAction(actor, REGISTRATION_PERMISSIONS.INVITATION_SEND)) {
      throw new UsersHttpError(
        403,
        'Access denied: insufficient permission to dispatch email verification codes.'
      );
    }
    if (!isPostgresConfigured()) {
      throw new UsersHttpError(400, 'Email verification requires Cloud SQL PostgreSQL persistence.');
    }

    const [pgUser] = await db
      .select()
      .from(users)
      .where(eq(users.uid, targetId))
      .limit(1);

    if (!pgUser) {
      throw new UsersHttpError(404, 'Portal account not found in Cloud SQL.');
    }

    if (pgUser.emailVerifiedAt && !pgUser.emailVerificationRequired) {
      return { message: `Email address for ${pgUser.fullName} (${pgUser.email}) is already verified.` };
    }

    const result = await authService.sendEmailVerification(pgUser.id, undefined, {
      isResend: true,
    });

    await db.insert(authSecurityAuditLogs).values({
      userId: pgUser.id,
      actorUid: actor.id,
      email: pgUser.email,
      eventType: 'ADMIN_RESEND_EMAIL_VERIFICATION',
      detail: `Administrator ${actor.fullName} dispatched a fresh 6-digit email verification code.`,
      ipAddress: '127.0.0.1',
      userAgent: 'Admin User Management',
    });

    appendUserAudit(
      actor,
      'RESEND_EMAIL_VERIFICATION',
      `Dispatched 6-digit email verification code to ${pgUser.fullName} (${pgUser.email}).`
    );

    return { message: result.message };
  },

  async suspendAccount(actor: AuthenticatedSessionUser, targetId: string): Promise<{ message: string }> {
    if (!canManageUsersAction(actor, REGISTRATION_PERMISSIONS.SUSPEND)) {
      throw new UsersHttpError(403, 'Access denied: insufficient permission to suspend accounts.');
    }

    if (targetId === actor.id) {
      throw new UsersHttpError(400, 'You cannot suspend your own currently signed-in account.');
    }

    const store = getDb();
    let matchedName: string | null = null;
    let matchedEmail: string | null = null;

    if (isPostgresConfigured()) {
      const [pgUser] = await db
        .select()
        .from(users)
        .where(eq(users.uid, targetId))
        .limit(1);
      if (pgUser) {
        if (pgUser.email.toLowerCase() === actor.email.toLowerCase()) {
          throw new UsersHttpError(400, 'You cannot suspend your own currently signed-in account.');
        }
        matchedName = pgUser.fullName;
        matchedEmail = pgUser.email;
        await db
          .update(users)
          .set({ accountStatus: 'SUSPENDED', updatedAt: new Date() })
          .where(eq(users.id, pgUser.id));
        await db
          .update(userSessions)
          .set({ revokedAt: new Date() })
          .where(eq(userSessions.userId, pgUser.id));
      }
    }

    const staff = store.staffAccounts.find(
      (s) => s.id === targetId || (matchedEmail && s.email.toLowerCase() === matchedEmail.toLowerCase())
    );
    if (staff) {
      if (staff.email.toLowerCase() === actor.email.toLowerCase()) {
        throw new UsersHttpError(400, 'You cannot suspend your own currently signed-in account.');
      }
      staff.status = 'SUSPENDED';
      matchedName = staff.fullName;
      matchedEmail = staff.email;
    }

    const reg = store.registrations.find(
      (r) =>
        r.id === targetId ||
        r.userAccountId === targetId ||
        (matchedEmail && r.email.toLowerCase() === matchedEmail.toLowerCase())
    );
    if (reg) {
      reg.portalAccessStatus = 'SUSPENDED';
      reg.updatedAt = new Date().toISOString();
      matchedName = matchedName ?? reg.fullName;
      matchedEmail = matchedEmail ?? reg.email;
    }

    if (!matchedEmail) {
      throw new UsersHttpError(404, 'Portal account not found.');
    }

    saveDb(store);
    appendUserAudit(
      actor,
      'SUSPEND_USER_ACCOUNT',
      `Suspended portal access for ${matchedName} (${matchedEmail}).`
    );

    return { message: `Account for ${matchedName} has been suspended.` };
  },

  async reactivateAccount(actor: AuthenticatedSessionUser, targetId: string): Promise<{ message: string }> {
    if (!canManageUsersAction(actor, REGISTRATION_PERMISSIONS.ACTIVATE)) {
      throw new UsersHttpError(403, 'Access denied: insufficient permission to reactivate accounts.');
    }

    const store = getDb();
    let matchedName: string | null = null;
    let matchedEmail: string | null = null;

    if (isPostgresConfigured()) {
      const [pgUser] = await db
        .select()
        .from(users)
        .where(eq(users.uid, targetId))
        .limit(1);
      if (pgUser) {
        matchedName = pgUser.fullName;
        matchedEmail = pgUser.email;
        await db
          .update(users)
          .set({ accountStatus: 'ACTIVE', updatedAt: new Date() })
          .where(eq(users.id, pgUser.id));
      }
    }

    const staff = store.staffAccounts.find(
      (s) => s.id === targetId || (matchedEmail && s.email.toLowerCase() === matchedEmail.toLowerCase())
    );
    if (staff) {
      staff.status = 'ACTIVE';
      matchedName = staff.fullName;
      matchedEmail = staff.email;
    }

    const reg = store.registrations.find(
      (r) =>
        r.id === targetId ||
        r.userAccountId === targetId ||
        (matchedEmail && r.email.toLowerCase() === matchedEmail.toLowerCase())
    );
    if (reg) {
      reg.portalAccessStatus = 'ACTIVATED';
      if (reg.status === 'SUSPENDED') reg.status = 'ACTIVATED';
      reg.updatedAt = new Date().toISOString();
      matchedName = matchedName ?? reg.fullName;
      matchedEmail = matchedEmail ?? reg.email;
    }

    if (!matchedEmail) {
      throw new UsersHttpError(404, 'Portal account not found.');
    }

    saveDb(store);
    appendUserAudit(
      actor,
      'REACTIVATE_USER_ACCOUNT',
      `Reactivated portal access for ${matchedName} (${matchedEmail}).`
    );

    return { message: `Account for ${matchedName} has been reactivated.` };
  },
};
```

---

## `src/db/drizzle.config.ts`

```typescript
import { defineConfig } from 'drizzle-kit';
import * as dotenv from 'dotenv';

dotenv.config();

// Keep migration credentials aligned with src/db/index.ts. A dedicated SQL_ADMIN_*
// account may be supplied for schema migrations; runtime can use the least-privilege
// SQL_USER account.
const host = process.env.SQL_HOST;
const database = process.env.SQL_DB_NAME;
const user = process.env.SQL_ADMIN_USER || process.env.SQL_USER;
const password = process.env.SQL_ADMIN_PASSWORD || process.env.SQL_PASSWORD;

if (!host || !database || !user || !password) {
  throw new Error(
    'Database migration credentials are missing. Set SQL_HOST, SQL_DB_NAME, and either SQL_ADMIN_USER/SQL_ADMIN_PASSWORD or SQL_USER/SQL_PASSWORD.'
  );
}

export default defineConfig({
  schema: './src/db/schema.ts',
  out: './drizzle',
  dialect: 'postgresql',
  schemaFilter: ['public'],
  dbCredentials: { host, user, password, database, ssl: process.env.SQL_SSL === 'true' },
  verbose: true,
  strict: true,
});
```

---

## `src/db/index.ts`

```typescript
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.ts';

declare global {
  // Reuse one connection pool across Vite/tsx module reloads in development.
  var _postgresPool: Pool | undefined;
}

const runtimeUser = process.env.SQL_USER;
const runtimePassword = process.env.SQL_PASSWORD;

export const isPostgresConfigured = (): boolean =>
  Boolean(process.env.SQL_HOST && process.env.SQL_DB_NAME && runtimeUser && runtimePassword);

export const createPool = (): Pool => {
  if (!global._postgresPool) {
    global._postgresPool = new Pool({
      host: process.env.SQL_HOST,
      port: Number(process.env.SQL_PORT || 5432),
      user: runtimeUser,
      password: runtimePassword,
      database: process.env.SQL_DB_NAME,
      max: Number(process.env.SQL_POOL_MAX || 10),
      min: Number(process.env.SQL_POOL_MIN || 0),
      connectionTimeoutMillis: Number(process.env.SQL_CONNECTION_TIMEOUT_MS || 15000),
      idleTimeoutMillis: Number(process.env.SQL_IDLE_TIMEOUT_MS || 30000),
      allowExitOnIdle: true,
      ssl: process.env.SQL_SSL === 'true' ? { rejectUnauthorized: process.env.SQL_SSL_REJECT_UNAUTHORIZED !== 'false' } : undefined,
      application_name: 'hitech-college-portal',
    });

    global._postgresPool.on('error', (err) => {
      console.error('Unexpected error on idle PostgreSQL client:', err);
    });
  }
  return global._postgresPool;
};

const pool = createPool();
export const db = drizzle(pool, { schema });

/** Lightweight readiness check. Does not expose database credentials or data. */
export async function pingDatabase(): Promise<{ ok: boolean; latencyMs: number }> {
  const startedAt = Date.now();
  await pool.query('select 1');
  return { ok: true, latencyMs: Date.now() - startedAt };
}

/** Close the shared pool during graceful process shutdown and in integration tests. */
export async function closeDatabasePool(): Promise<void> {
  if (global._postgresPool) {
    const current = global._postgresPool;
    global._postgresPool = undefined;
    await current.end();
  }
}
```

---

## `src/db/schema.ts`

```typescript
import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

// ============================================================================
// 1. CENTRAL IDENTITY, SESSIONS, PASSWORD RECOVERY & MFA SECURITY
// ============================================================================

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(), // Firebase Auth UID or institutional UID
  email: text('email').notNull().unique(),
  registrationNumber: text('registration_number').unique(),
  fullName: text('full_name').notNull().default('Portal User'),
  primaryRole: text('primary_role').notNull().default('STUDENT'),
  accountStatus: text('account_status').notNull().default('ACTIVE'), // ACTIVE | INVITED | SUSPENDED | DISABLED
  passwordHash: text('password_hash'),
  mustChangePassword: boolean('must_change_password').notNull().default(false),
  passwordChangedAt: timestamp('password_changed_at'),
  emailVerifiedAt: timestamp('email_verified_at'),
  emailVerificationRequired: boolean('email_verification_required').notNull().default(true),
  requiresProfileCompletion: boolean('requires_profile_completion').notNull().default(false),
  mfaEnabled: boolean('mfa_enabled').notNull().default(false),
  campusId: text('campus_id'),
  departmentId: text('department_id'),
  lastLoginAt: timestamp('last_login_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const userSessions = pgTable('user_sessions', {
  id: text('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  tokenHash: text('token_hash').notNull().unique(),
  deviceLabel: text('device_label').notNull().default('Web Browser'),
  ipAddress: text('ip_address').notNull().default('127.0.0.1'),
  userAgent: text('user_agent').notNull().default(''),
  rememberMe: boolean('remember_me').notNull().default(false),
  expiresAt: timestamp('expires_at').notNull(),
  lastActiveAt: timestamp('last_active_at').defaultNow().notNull(),
  revokedAt: timestamp('revoked_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const passwordRecoveryTokens = pgTable('password_recovery_tokens', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  tokenHash: text('token_hash').notNull().unique(),
  expiresAt: timestamp('expires_at').notNull(),
  usedAt: timestamp('used_at'),
  requestedIp: text('requested_ip').notNull().default('127.0.0.1'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const emailVerificationTokens = pgTable('email_verification_tokens', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  email: text('email').notNull(),
  codeHash: text('code_hash').notNull(),
  expiresAt: timestamp('expires_at').notNull(),
  usedAt: timestamp('used_at'),
  attempts: integer('attempts').notNull().default(0),
  resendCount: integer('resend_count').notNull().default(0),
  requestedIp: text('requested_ip').notNull().default('127.0.0.1'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const authSecurityAuditLogs = pgTable('auth_security_audit_logs', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
  actorUid: text('actor_uid'),
  email: text('email').notNull(),
  eventType: text('event_type').notNull(),
  detail: text('detail').notNull(),
  ipAddress: text('ip_address').notNull().default('127.0.0.1'),
  userAgent: text('user_agent').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const loginEvents = pgTable('login_events', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
  identifier: text('identifier').notNull(),
  authMethod: text('auth_method').notNull().default('PASSWORD'), // PASSWORD | GOOGLE | MFA_TOTP | MFA_BACKUP
  outcome: text('outcome').notNull(), // SUCCESS | MFA_CHALLENGE | FAILED | BLOCKED
  failureReason: text('failure_reason'),
  ipAddress: text('ip_address').notNull().default('127.0.0.1'),
  deviceLabel: text('device_label').notNull().default('Web Browser'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const mfaSettings = pgTable('mfa_settings', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  method: text('method').notNull().default('TOTP'), // TOTP | EMAIL_OTP
  encryptedSecret: text('encrypted_secret').notNull(),
  pendingSecret: text('pending_secret'),
  verifiedAt: timestamp('verified_at'),
  enforcedByPolicy: boolean('enforced_by_policy').notNull().default(false),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const mfaBackupCodes = pgTable('mfa_backup_codes', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  codeHash: text('code_hash').notNull(),
  usedAt: timestamp('used_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const mfaChallenges = pgTable('mfa_challenges', {
  id: text('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  challengeTokenHash: text('challenge_token_hash').notNull().unique(),
  emailOtpHash: text('email_otp_hash'),
  rememberMe: boolean('remember_me').notNull().default(false),
  expiresAt: timestamp('expires_at').notNull(),
  consumedAt: timestamp('consumed_at'),
  attempts: integer('attempts').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const trustedDevices = pgTable('trusted_devices', {
  id: text('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  deviceTokenHash: text('device_token_hash').notNull().unique(),
  deviceLabel: text('device_label').notNull(),
  ipAddress: text('ip_address').notNull().default('127.0.0.1'),
  expiresAt: timestamp('expires_at').notNull(),
  lastUsedAt: timestamp('last_used_at').defaultNow().notNull(),
  revokedAt: timestamp('revoked_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// ============================================================================
// 2. STUDENT INFORMATION SYSTEM (SIS)
// ============================================================================

export const registrationNumberSequences = pgTable(
  'registration_number_sequences',
  {
    id: serial('id').primaryKey(),
    category: text('category').notNull(), // STU | STAFF | PAR | ALU
    academicYear: integer('academic_year').notNull(),
    lastSequence: integer('last_sequence').notNull().default(0),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('reg_seq_cat_year_idx').on(table.category, table.academicYear)]
);

export const studentProfiles = pgTable('student_profiles', {
  id: text('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'restrict' })
    .notNull()
    .unique(),
  admissionId: text('admission_id').unique(),
  registrationNumber: text('registration_number').notNull().unique(),
  fullName: text('full_name').notNull(),
  email: text('email').notNull(),
  dateOfBirth: timestamp('date_of_birth'),
  gender: text('gender').notNull().default('NOT_SPECIFIED'),
  nationality: text('nationality').default('Kenyan'),
  nationalIdHash: text('national_id_hash'),
  phoneNumber: text('phone_number'),
  alternatePhone: text('alternate_phone'),
  address: text('address'),
  campusId: text('campus_id'),
  campusName: text('campus_name'),
  departmentId: text('department_id'),
  departmentName: text('department_name'),
  programmeId: text('programme_id'),
  programmeName: text('programme_name'),
  intakeName: text('intake_name'),
  studyMode: text('study_mode').default('FULL_TIME'),
  feeCategory: text('fee_category').default('SELF_SPONSORED'),
  feeBalanceKes: integer('fee_balance_kes').notNull().default(0),
  attendanceRatePct: integer('attendance_rate_pct').notNull().default(92),
  meanGradeLabel: text('mean_grade_label').default('Credit (74%)'),
  admissionDate: timestamp('admission_date'),
  completionDate: timestamp('completion_date'),
  graduationDate: timestamp('graduation_date'),
  status: text('status').notNull().default('ADMITTED'),
  profileCompleted: boolean('profile_completed').notNull().default(false),
  welfareFlag: text('welfare_flag'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const studentGuardians = pgTable('student_guardians', {
  id: text('id').primaryKey(),
  studentId: text('student_id')
    .references(() => studentProfiles.id, { onDelete: 'restrict' })
    .notNull(),
  guardianUserId: integer('guardian_user_id').references(() => users.id, { onDelete: 'set null' }),
  fullName: text('full_name').notNull(),
  relationship: text('relationship').notNull(),
  phoneNumber: text('phone_number'),
  email: text('email'),
  isPrimary: boolean('is_primary').notNull().default(false),
  portalAccess: boolean('portal_access').notNull().default(false),
  consentRecordedAt: timestamp('consent_recorded_at'),
  revokedAt: timestamp('revoked_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const studentEmergencyContacts = pgTable('student_emergency_contacts', {
  id: text('id').primaryKey(),
  studentId: text('student_id')
    .references(() => studentProfiles.id, { onDelete: 'restrict' })
    .notNull(),
  fullName: text('full_name').notNull(),
  relationship: text('relationship').notNull(),
  phoneNumber: text('phone_number').notNull(),
  alternativePhone: text('alternative_phone'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const studentStatusHistory = pgTable('student_status_history', {
  id: text('id').primaryKey(),
  studentId: text('student_id')
    .references(() => studentProfiles.id, { onDelete: 'restrict' })
    .notNull(),
  previousStatus: text('previous_status'),
  newStatus: text('new_status').notNull(),
  reason: text('reason'),
  changedById: text('changed_by_id').notNull(),
  changedByName: text('changed_by_name').notNull().default('Authorized Officer'),
  effectiveAt: timestamp('effective_at').defaultNow().notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const studentChangeRequests = pgTable('student_change_requests', {
  id: text('id').primaryKey(),
  studentId: text('student_id')
    .references(() => studentProfiles.id, { onDelete: 'restrict' })
    .notNull(),
  changeType: text('change_type').notNull(), // PROGRAMME_TRANSFER | CAMPUS_TRANSFER | DEFERMENT | RESUMPTION | WITHDRAWAL | STATUS_CHANGE | PERSONAL_DETAILS | GRADUATION
  status: text('status').notNull().default('REQUESTED'), // REQUESTED | UNDER_REVIEW | APPROVED | REJECTED | CANCELLED | COMPLETED
  reason: text('reason').notNull(),
  requestedById: text('requested_by_id').notNull(),
  requestedByName: text('requested_by_name').notNull().default('Portal User'),
  reviewedById: text('reviewed_by_id'),
  reviewedByName: text('reviewed_by_name'),
  reviewComment: text('review_comment'),
  effectiveDate: timestamp('effective_date'),
  reviewedAt: timestamp('reviewed_at'),
  completedAt: timestamp('completed_at'),
  metadata: jsonb('metadata').$type<Record<string, unknown>>(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// ============================================================================
// 3. CENTRAL NOTIFICATIONS & COMMUNICATIONS
// ============================================================================

export const notificationTemplates = pgTable('notification_templates', {
  id: text('id').primaryKey(),
  code: text('code').notNull().unique(),
  category: text('category').notNull(), // SECURITY | ACADEMIC | FINANCE | ADMISSIONS | DOCUMENT | SYSTEM | GENERAL
  titleTemplate: text('title_template').notNull(),
  bodyTemplate: text('body_template').notNull(),
  channels: jsonb('channels').$type<string[]>().notNull().default(['IN_APP']),
  mandatory: boolean('mandatory').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const notifications = pgTable('notifications', {
  id: text('id').primaryKey(),
  recipientUserId: integer('recipient_user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  category: text('category').notNull().default('GENERAL'),
  priority: text('priority').notNull().default('NORMAL'), // LOW | NORMAL | HIGH | CRITICAL
  title: text('title').notNull(),
  message: text('message').notNull(),
  actionUrl: text('action_url'),
  senderName: text('sender_name').notNull().default('HI-TECH College System'),
  readAt: timestamp('read_at'),
  archivedAt: timestamp('archived_at'),
  metadata: jsonb('metadata').$type<Record<string, unknown>>(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const notificationDeliveries = pgTable('notification_deliveries', {
  id: text('id').primaryKey(),
  notificationId: text('notification_id')
    .references(() => notifications.id, { onDelete: 'cascade' })
    .notNull(),
  channel: text('channel').notNull(), // IN_APP | EMAIL | SMS | PUSH
  status: text('status').notNull().default('DELIVERED'), // QUEUED | SENT | DELIVERED | FAILED
  attemptCount: integer('attempt_count').notNull().default(1),
  providerMessageId: text('provider_message_id'),
  errorMessage: text('error_message'),
  sentAt: timestamp('sent_at').defaultNow(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const notificationPreferences = pgTable(
  'notification_preferences',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    category: text('category').notNull(),
    inAppEnabled: boolean('in_app_enabled').notNull().default(true),
    emailEnabled: boolean('email_enabled').notNull().default(true),
    smsEnabled: boolean('sms_enabled').notNull().default(false),
    pushEnabled: boolean('push_enabled').notNull().default(true),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('notif_pref_user_cat_idx').on(table.userId, table.category)]
);

export const pushSubscriptions = pgTable('push_subscriptions', {
  id: text('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  endpoint: text('endpoint').notNull(),
  deviceLabel: text('device_label').notNull().default('Web Push Client'),
  active: boolean('active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const broadcastCampaigns = pgTable('broadcast_campaigns', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  category: text('category').notNull(),
  targetAudience: text('target_audience').notNull(), // ALL_USERS | ALL_STUDENTS | ALL_STAFF | CAMPUS | ROLE
  targetScopeValue: text('target_scope_value'),
  channels: jsonb('channels').$type<string[]>().notNull().default(['IN_APP']),
  message: text('message').notNull(),
  recipientCount: integer('recipient_count').notNull().default(0),
  sentByUserId: integer('sent_by_user_id').references(() => users.id, { onDelete: 'set null' }),
  sentByName: text('sent_by_name').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// ============================================================================
// 4. DIGITAL SIGNATURES & INSTITUTIONAL APPROVALS
// ============================================================================

export const signingAuthorities = pgTable('signing_authorities', {
  id: text('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
  staffId: text('staff_id').notNull(),
  fullName: text('full_name').notNull(),
  roleTitle: text('role_title').notNull(),
  departmentName: text('department_name').notNull(),
  authorizedCategories: jsonb('authorized_categories').$type<string[]>().notNull().default([]),
  maxApprovalLevel: text('max_approval_level').notNull().default('INSTITUTIONAL'),
  active: boolean('active').notNull().default(true),
  delegatedToStaffId: text('delegated_to_staff_id'),
  delegatedToName: text('delegated_to_name'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const signingCertificates = pgTable('signing_certificates', {
  id: text('id').primaryKey(),
  serialNumber: text('serial_number').notNull().unique(),
  subjectName: text('subject_name').notNull(),
  issuerName: text('issuer_name').notNull().default('HI-TECH College Institutional Root CA'),
  fingerprintSha256: text('fingerprint_sha256').notNull(),
  status: text('status').notNull().default('ACTIVE'), // ACTIVE | REVOKED | EXPIRED
  revokedReason: text('revoked_reason'),
  issuedAt: timestamp('issued_at').defaultNow().notNull(),
  expiresAt: timestamp('expires_at').notNull(),
});

export const signatureRequests = pgTable('signature_requests', {
  id: text('id').primaryKey(),
  documentId: text('document_id').notNull(),
  documentTitle: text('document_title').notNull(),
  documentReference: text('document_reference'),
  versionNumber: integer('version_number').notNull().default(1),
  versionChecksumSha256: text('version_checksum_sha256').notNull(),
  signingMode: text('signing_mode').notNull().default('SEQUENTIAL'), // SEQUENTIAL | PARALLEL
  status: text('status').notNull().default('PENDING'), // PENDING | IN_PROGRESS | COMPLETED | REJECTED | CANCELLED
  verificationCode: text('verification_code').notNull().unique(),
  requestedById: text('requested_by_id').notNull(),
  requestedByName: text('requested_by_name').notNull(),
  notes: text('notes'),
  completedAt: timestamp('completed_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const documentSigners = pgTable('document_signers', {
  id: text('id').primaryKey(),
  requestId: text('request_id')
    .references(() => signatureRequests.id, { onDelete: 'cascade' })
    .notNull(),
  stepOrder: integer('step_order').notNull().default(1),
  signerStaffId: text('signer_staff_id').notNull(),
  signerName: text('signer_name').notNull(),
  signerRole: text('signer_role').notNull(),
  signerTitle: text('signer_title').notNull(),
  status: text('status').notNull().default('PENDING'), // PENDING | SIGNED | DECLINED | DELEGATED
  declineReason: text('decline_reason'),
  signedAt: timestamp('signed_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const signatureRecords = pgTable('signature_records', {
  id: text('id').primaryKey(),
  requestId: text('request_id')
    .references(() => signatureRequests.id, { onDelete: 'cascade' })
    .notNull(),
  signerRowId: text('signer_row_id')
    .references(() => documentSigners.id, { onDelete: 'cascade' })
    .notNull(),
  documentId: text('document_id').notNull(),
  signerStaffId: text('signer_staff_id').notNull(),
  signerName: text('signer_name').notNull(),
  signerTitle: text('signer_title').notNull(),
  signatureType: text('signature_type').notNull().default('TYPED'), // TYPED | DRAWN | INSTITUTIONAL_CERT
  signaturePayload: text('signature_payload').notNull(), // Typed name or drawn data URI / hash reference
  certificateId: text('certificate_id').references(() => signingCertificates.id, { onDelete: 'set null' }),
  documentChecksumSha256: text('document_checksum_sha256').notNull(),
  signatureDigest: text('signature_digest').notNull().unique(),
  ipAddress: text('ip_address').notNull().default('127.0.0.1'),
  signedAt: timestamp('signed_at').defaultNow().notNull(),
});

export const signatureAuditEvents = pgTable('signature_audit_events', {
  id: text('id').primaryKey(),
  requestId: text('request_id')
    .references(() => signatureRequests.id, { onDelete: 'cascade' })
    .notNull(),
  actorId: text('actor_id').notNull(),
  actorName: text('actor_name').notNull(),
  eventType: text('event_type').notNull(),
  detail: text('detail').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// ============================================================================
// 5. INSTITUTIONAL ACADEMIC STRUCTURE & ACADEMIC REGISTRATION (PRIORITY 1)
// ============================================================================

export const campuses = pgTable('campuses', {
  id: text('id').primaryKey(),
  code: text('code').notNull().unique(),
  name: text('name').notNull(),
  address: text('address').notNull(),
  phone: text('phone').notNull(),
  email: text('email'),
  isMain: boolean('is_main').notNull().default(false),
  active: boolean('active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const departments = pgTable('departments', {
  id: text('id').primaryKey(),
  code: text('code').notNull().unique(),
  name: text('name').notNull(),
  facultyName: text('faculty_name').notNull().default('School of Computing & Technology'),
  campusId: text('campus_id')
    .references(() => campuses.id, { onDelete: 'restrict' })
    .notNull(),
  hodName: text('hod_name'),
  active: boolean('active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const programmes = pgTable('programmes', {
  id: text('id').primaryKey(),
  code: text('code').notNull().unique(),
  title: text('title').notNull(),
  level: text('level').notNull().default('DIPLOMA'), // DIPLOMA | CERTIFICATE | ARTISAN | SHORT_COURSE
  examBody: text('exam_body').notNull().default('CDACC'), // TVETA | CDACC | KNEC | KASNEB | NITA
  departmentId: text('department_id')
    .references(() => departments.id, { onDelete: 'restrict' })
    .notNull(),
  durationSemesters: integer('duration_semesters').notNull().default(6),
  tuitionPerSemesterKes: integer('tuition_per_semester_kes').notNull().default(28500),
  minimumPassMark: integer('minimum_pass_mark').notNull().default(50),
  requiredCredits: integer('required_credits').notNull().default(0),
  tvetaApproved: boolean('tveta_approved').notNull().default(true),
  active: boolean('active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const academicPeriods = pgTable('academic_periods', {
  id: text('id').primaryKey(),
  academicYear: text('academic_year').notNull(), // e.g. 2026
  semesterName: text('semester_name').notNull(), // Trimester 1 | Trimester 2 | Trimester 3
  intakeCode: text('intake_code').notNull().unique(), // e.g. 2026-MAY
  startDate: timestamp('start_date').notNull(),
  endDate: timestamp('end_date').notNull(),
  registrationOpen: boolean('registration_open').notNull().default(true),
  isCurrent: boolean('is_current').notNull().default(false),
  status: text('status').notNull().default('ACTIVE'), // UPCOMING | ACTIVE | CLOSED
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const academicRegistrations = pgTable('academic_registrations', {
  id: text('id').primaryKey(),
  studentProfileId: text('student_profile_id')
    .references(() => studentProfiles.id, { onDelete: 'restrict' })
    .notNull(),
  academicPeriodId: text('academic_period_id')
    .references(() => academicPeriods.id, { onDelete: 'restrict' })
    .notNull(),
  unitsJson: jsonb('units_json').$type<Array<{ code: string; title: string; credits: number }>>().notNull().default([]),
  totalCredits: integer('total_credits').notNull().default(0),
  feeThresholdCleared: boolean('fee_threshold_cleared').notNull().default(true),
  approvalStatus: text('approval_status').notNull().default('APPROVED'), // PENDING | APPROVED | REJECTED
  approvedByName: text('approved_by_name'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// ============================================================================
// 6. CENTRAL FEATURE REGISTER & SPRINT BASELINE TRACKER
// ============================================================================

export const platformFeatures = pgTable('platform_features', {
  featureId: text('feature_id').primaryKey(), // e.g. FEAT-001..FEAT-084
  moduleNumber: integer('module_number').notNull().unique(),
  systemCode: text('system_code').notNull(), // A..L
  systemName: text('system_name').notNull(),
  moduleName: text('module_name').notNull(),
  description: text('description').notNull(),
  priority: integer('priority').notNull().default(1), // 1..4
  status: text('status').notNull().default('Prototype'), // Planned | Existing | Prototype | In progress | Blocked | Testing | Verified | Released
  backendStatus: text('backend_status').notNull().default('Not started'),
  databaseStatus: text('database_status').notNull().default('Planned'),
  frontendStatus: text('frontend_status').notNull().default('Prototype'),
  testStatus: text('test_status').notNull().default('Pending'),
  dependencies: jsonb('dependencies').$type<string[]>().notNull().default([]),
  assignedOwner: text('assigned_owner').notNull().default('Platform Team'),
  acceptanceCriteria: text('acceptance_criteria').notNull(),
  releaseVersion: text('release_version').notNull().default('v1.0-baseline'),
  portalPath: text('portal_path'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const sprintBaselineTasks = pgTable('sprint_baseline_tasks', {
  id: text('id').primaryKey(),
  sprintCode: text('sprint_code').notNull().default('SPRINT-1'),
  orderIndex: integer('order_index').notNull(),
  title: text('title').notNull(),
  category: text('category').notNull(),
  completed: boolean('completed').notNull().default(false),
  evidenceSummary: text('evidence_summary').notNull().default(''),
  verifiedBy: text('verified_by'),
  completedAt: timestamp('completed_at'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// ============================================================================
// RELATIONS
// ============================================================================

export const usersRelations = relations(users, ({ many, one }) => ({
  sessions: many(userSessions),
  notifications: many(notifications),
  studentProfile: one(studentProfiles, {
    fields: [users.id],
    references: [studentProfiles.userId],
  }),
  mfaSettings: one(mfaSettings, {
    fields: [users.id],
    references: [mfaSettings.userId],
  }),
}));

export const studentProfilesRelations = relations(studentProfiles, ({ one, many }) => ({
  user: one(users, {
    fields: [studentProfiles.userId],
    references: [users.id],
  }),
  guardians: many(studentGuardians),
  emergencyContacts: many(studentEmergencyContacts),
  statusHistory: many(studentStatusHistory),
  changeRequests: many(studentChangeRequests),
  academicRegistrations: many(academicRegistrations),
}));

export const signatureRequestsRelations = relations(signatureRequests, ({ many }) => ({
  signers: many(documentSigners),
  records: many(signatureRecords),
  auditEvents: many(signatureAuditEvents),
}));

export const campusesRelations = relations(campuses, ({ many }) => ({
  departments: many(departments),
}));

export const departmentsRelations = relations(departments, ({ one, many }) => ({
  campus: one(campuses, {
    fields: [departments.campusId],
    references: [campuses.id],
  }),
  programmes: many(programmes),
}));

export const programmesRelations = relations(programmes, ({ one }) => ({
  department: one(departments, {
    fields: [programmes.departmentId],
    references: [departments.id],
  }),
}));

export const academicPeriodsRelations = relations(academicPeriods, ({ many }) => ({
  registrations: many(academicRegistrations),
}));

export const academicRegistrationsRelations = relations(academicRegistrations, ({ one }) => ({
  studentProfile: one(studentProfiles, {
    fields: [academicRegistrations.studentProfileId],
    references: [studentProfiles.id],
  }),
  academicPeriod: one(academicPeriods, {
    fields: [academicRegistrations.academicPeriodId],
    references: [academicPeriods.id],
  }),
}));

// ============================================================================
// 7. TEACHING, LESSON DELIVERY & STUDENT ATTENDANCE MANAGEMENT MODULE
// ============================================================================

export const teachingDocuments = pgTable('teaching_documents', {
  id: text('id').primaryKey(),
  assignmentId: text('assignment_id').notNull(),
  departmentId: text('department_id').notNull(),
  departmentName: text('department_name').notNull(),
  courseName: text('course_name').notNull(),
  classGroupId: text('class_group_id').notNull(),
  unitCode: text('unit_code').notNull(),
  unitTitle: text('unit_title').notNull(),
  academicYear: text('academic_year').notNull(),
  term: text('term').notNull(),
  category: text('category').notNull(),
  title: text('title').notNull(),
  description: text('description').notNull().default(''),
  status: text('status').notNull().default('DRAFT'), // DRAFT | SUBMITTED | APPROVED | RETURNED | ARCHIVED
  currentVersion: integer('current_version').notNull().default(1),
  uploadedById: text('uploaded_by_id').notNull(),
  uploadedByName: text('uploaded_by_name').notNull(),
  approvedById: text('approved_by_id'),
  approvedByName: text('approved_by_name'),
  approvalComments: text('approval_comments'),
  expiresAt: timestamp('expires_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const teachingDocumentVersions = pgTable('teaching_document_versions', {
  id: text('id').primaryKey(),
  documentId: text('document_id')
    .references(() => teachingDocuments.id, { onDelete: 'cascade' })
    .notNull(),
  versionNumber: integer('version_number').notNull(),
  fileName: text('file_name').notNull(),
  mimeType: text('mime_type').notNull(),
  fileSizeBytes: integer('file_size_bytes').notNull(),
  fileContentBase64: text('file_content_base64').notNull().default(''),
  changeSummary: text('change_summary').notNull().default('Initial upload'),
  uploadedById: text('uploaded_by_id').notNull(),
  uploadedByName: text('uploaded_by_name').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const teachingDocumentApprovals = pgTable('teaching_document_approvals', {
  id: text('id').primaryKey(),
  documentId: text('document_id')
    .references(() => teachingDocuments.id, { onDelete: 'cascade' })
    .notNull(),
  reviewerId: text('reviewer_id').notNull(),
  reviewerName: text('reviewer_name').notNull(),
  reviewerRole: text('reviewer_role').notNull(),
  decision: text('decision').notNull(), // APPROVED | RETURNED | SUBMITTED | ARCHIVED
  comment: text('comment'),
  decidedAt: timestamp('decided_at').defaultNow().notNull(),
});

export const schemesOfWork = pgTable('schemes_of_work', {
  id: text('id').primaryKey(),
  assignmentId: text('assignment_id').notNull(),
  departmentId: text('department_id').notNull(),
  unitCode: text('unit_code').notNull(),
  unitTitle: text('unit_title').notNull(),
  classGroupId: text('class_group_id').notNull(),
  academicYear: text('academic_year').notNull(),
  term: text('term').notNull(),
  title: text('title').notNull(),
  lecturerId: text('lecturer_id').notNull(),
  lecturerName: text('lecturer_name').notNull(),
  status: text('status').notNull().default('DRAFT'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const schemeOfWorkTopics = pgTable('scheme_of_work_topics', {
  id: text('id').primaryKey(),
  schemeId: text('scheme_id')
    .references(() => schemesOfWork.id, { onDelete: 'cascade' })
    .notNull(),
  weekNumber: integer('week_number').notNull(),
  plannedDate: text('planned_date').notNull(),
  topicTitle: text('topic_title').notNull(),
  subtopics: text('subtopics').notNull().default(''),
  learningOutcomes: text('learning_outcomes').notNull().default(''),
  activities: text('activities').notNull().default(''),
  resources: text('resources').notNull().default(''),
  covered: boolean('covered').notNull().default(false),
  actualCoveredDate: text('actual_covered_date'),
  lessonDeliveryId: text('lesson_delivery_id'),
  remarks: text('remarks'),
});

export const attendanceSessions = pgTable('attendance_sessions', {
  id: text('id').primaryKey(),
  assignmentId: text('assignment_id').notNull(),
  departmentId: text('department_id').notNull(),
  unitCode: text('unit_code').notNull(),
  unitTitle: text('unit_title').notNull(),
  classGroupId: text('class_group_id').notNull(),
  timetableEntryId: text('timetable_entry_id'),
  lecturerId: text('lecturer_id').notNull(),
  lecturerName: text('lecturer_name').notNull(),
  substituteLecturerId: text('substitute_lecturer_id'),
  substituteLecturerName: text('substitute_lecturer_name'),
  sessionDate: text('session_date').notNull(),
  startTime: text('start_time').notNull(),
  endTime: text('end_time').notNull(),
  roomName: text('room_name').notNull(),
  qrToken: text('qr_token'),
  qrExpiresAt: timestamp('qr_expires_at'),
  locked: boolean('locked').notNull().default(false),
  submittedAt: timestamp('submitted_at'),
  totalStudents: integer('total_students').notNull().default(0),
  presentCount: integer('present_count').notNull().default(0),
  lateCount: integer('late_count').notNull().default(0),
  absentCount: integer('absent_count').notNull().default(0),
  excusedCount: integer('excused_count').notNull().default(0),
  attendanceRate: integer('attendance_rate').notNull().default(100),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const attendanceRecords = pgTable('attendance_records', {
  id: text('id').primaryKey(),
  sessionId: text('session_id')
    .references(() => attendanceSessions.id, { onDelete: 'cascade' })
    .notNull(),
  studentProfileId: text('student_profile_id'),
  studentRegNo: text('student_reg_no').notNull(),
  studentName: text('student_name').notNull(),
  status: text('status').notNull().default('PRESENT'), // PRESENT | LATE | ABSENT | EXCUSED
  method: text('method').notNull().default('ROLL_CALL'), // ROLL_CALL | QR_CHECKIN
  arrivalTime: text('arrival_time'),
  departureTime: text('departure_time'),
  remarks: text('remarks'),
  markedById: text('marked_by_id').notNull(),
  markedByName: text('marked_by_name').notNull(),
  markedAt: timestamp('marked_at').defaultNow().notNull(),
});

export const attendanceCorrections = pgTable('attendance_corrections', {
  id: text('id').primaryKey(),
  sessionId: text('session_id')
    .references(() => attendanceSessions.id, { onDelete: 'cascade' })
    .notNull(),
  recordId: text('record_id').notNull(),
  studentRegNo: text('student_reg_no').notNull(),
  studentName: text('student_name').notNull(),
  previousStatus: text('previous_status').notNull(),
  requestedStatus: text('requested_status').notNull(),
  reason: text('reason').notNull(),
  requestedById: text('requested_by_id').notNull(),
  requestedByName: text('requested_by_name').notNull(),
  status: text('status').notNull().default('PENDING'), // PENDING | APPROVED | REJECTED
  reviewedById: text('reviewed_by_id'),
  reviewedByName: text('reviewed_by_name'),
  reviewNote: text('review_note'),
  reviewedAt: timestamp('reviewed_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const lessonDeliveryRecords = pgTable('lesson_delivery_records', {
  id: text('id').primaryKey(),
  assignmentId: text('assignment_id').notNull(),
  attendanceSessionId: text('attendance_session_id')
    .references(() => attendanceSessions.id, { onDelete: 'restrict' })
    .notNull(),
  timetableEntryId: text('timetable_entry_id'),
  schemeTopicId: text('scheme_topic_id'),
  academicYear: text('academic_year').notNull(),
  term: text('term').notNull(),
  departmentId: text('department_id').notNull(),
  departmentName: text('department_name').notNull(),
  courseName: text('course_name').notNull(),
  classGroupId: text('class_group_id').notNull(),
  unitCode: text('unit_code').notNull(),
  unitTitle: text('unit_title').notNull(),
  lecturerId: text('lecturer_id').notNull(),
  lecturerName: text('lecturer_name').notNull(),
  actualTrainerId: text('actual_trainer_id').notNull(),
  actualTrainerName: text('actual_trainer_name').notNull(),
  isSubstitute: boolean('is_substitute').notNull().default(false),
  lessonDate: text('lesson_date').notNull(),
  startTime: text('start_time').notNull(),
  endTime: text('end_time').notNull(),
  durationMinutes: integer('duration_minutes').notNull().default(120),
  roomName: text('room_name').notNull(),
  plannedTopic: text('planned_topic').notNull(),
  actualTopicTaught: text('actual_topic_taught').notNull().default(''),
  subtopicsCovered: text('subtopics_covered').notNull().default(''),
  learningObjectivesAchieved: text('learning_objectives_achieved').notNull().default(''),
  teachingMethods: text('teaching_methods').notNull().default(''),
  practicalsDone: text('practicals_done').notNull().default(''),
  pagesOrSectionsCovered: text('pages_or_sections_covered').notNull().default(''),
  challengesFaced: text('challenges_faced').notNull().default(''),
  homeworkAssigned: text('homework_assigned').notNull().default(''),
  nextLessonPlan: text('next_lesson_plan').notNull().default(''),
  supportingDocumentIdsJson: jsonb('supporting_document_ids_json').$type<string[]>().notNull().default([]),
  trainerRemarks: text('trainer_remarks').notNull().default(''),
  status: text('status').notNull().default('SCHEDULED'), // SCHEDULED | CONDUCTED | PARTIALLY_CONDUCTED | NOT_CONDUCTED | RESCHEDULED
  hodReviewStatus: text('hod_review_status').notNull().default('PENDING'), // PENDING | VERIFIED | FLAGGED
  hodReviewerName: text('hod_reviewer_name'),
  hodReviewComments: text('hod_review_comments'),
  hodReviewedAt: timestamp('hod_reviewed_at'),
  submittedAt: timestamp('submitted_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const lessonObservations = pgTable('lesson_observations', {
  id: text('id').primaryKey(),
  lessonDeliveryId: text('lesson_delivery_id')
    .references(() => lessonDeliveryRecords.id, { onDelete: 'cascade' })
    .notNull(),
  unitCode: text('unit_code').notNull(),
  lecturerId: text('lecturer_id').notNull(),
  lecturerName: text('lecturer_name').notNull(),
  observerId: text('observer_id').notNull(),
  observerName: text('observer_name').notNull(),
  observerRole: text('observer_role').notNull(),
  observationDate: text('observation_date').notNull(),
  pedagogyScore: integer('pedagogy_score').notNull().default(4),
  preparationScore: integer('preparation_score').notNull().default(4),
  engagementScore: integer('engagement_score').notNull().default(4),
  strengths: text('strengths').notNull(),
  recommendations: text('recommendations').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const studentAbsenceCases = pgTable('student_absence_cases', {
  id: text('id').primaryKey(),
  attendanceSessionId: text('attendance_session_id')
    .references(() => attendanceSessions.id, { onDelete: 'cascade' })
    .notNull(),
  attendanceRecordId: text('attendance_record_id').notNull(),
  lessonDeliveryId: text('lesson_delivery_id'),
  studentProfileId: text('student_profile_id'),
  studentRegNo: text('student_reg_no').notNull(),
  studentName: text('student_name').notNull(),
  departmentId: text('department_id').notNull(),
  departmentName: text('department_name').notNull(),
  courseName: text('course_name').notNull(),
  unitCode: text('unit_code').notNull(),
  unitTitle: text('unit_title').notNull(),
  classGroupId: text('class_group_id').notNull(),
  lecturerId: text('lecturer_id').notNull(),
  lecturerName: text('lecturer_name').notNull(),
  absenceDate: text('absence_date').notNull(),
  consecutiveAbsenceCount: integer('consecutive_absence_count').notNull().default(1),
  unitAbsenceCount: integer('unit_absence_count').notNull().default(1),
  termAbsenceCount: integer('term_absence_count').notNull().default(1),
  status: text('status').notNull().default('AWAITING_EXPLANATION'),
  escalationLevel: text('escalation_level').notNull().default('NONE'), // NONE | LECTURER | HOD | PRINCIPAL
  assignedReviewerRole: text('assigned_reviewer_role').notNull().default('LECTURER'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const absenceExplanations = pgTable('absence_explanations', {
  id: text('id').primaryKey(),
  absenceCaseId: text('absence_case_id')
    .references(() => studentAbsenceCases.id, { onDelete: 'cascade' })
    .notNull(),
  source: text('source').notNull(), // STUDENT_PORTAL | TRAINER_VERBAL_ENTRY
  category: text('category').notNull(), // MEDICAL | FAMILY_EMERGENCY | OFFICIAL_DUTY | TRANSPORT | FINANCIAL | OTHER
  reasonText: text('reason_text').notNull(),
  trainerRecordedNote: text('trainer_recorded_note'),
  studentConfirmedAccuracy: boolean('student_confirmed_accuracy').notNull().default(false),
  studentConfirmedAt: timestamp('student_confirmed_at'),
  submittedById: text('submitted_by_id').notNull(),
  submittedByName: text('submitted_by_name').notNull(),
  submittedByRole: text('submitted_by_role').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const absenceEvidence = pgTable('absence_evidence', {
  id: text('id').primaryKey(),
  absenceCaseId: text('absence_case_id')
    .references(() => studentAbsenceCases.id, { onDelete: 'cascade' })
    .notNull(),
  fileName: text('file_name').notNull(),
  mimeType: text('mime_type').notNull(),
  fileSizeBytes: integer('file_size_bytes').notNull(),
  fileContentBase64: text('file_content_base64').notNull().default(''),
  description: text('description').notNull(),
  isConfidentialMedical: boolean('is_confidential_medical').notNull().default(true),
  uploadedById: text('uploaded_by_id').notNull(),
  uploadedByName: text('uploaded_by_name').notNull(),
  uploadedByRole: text('uploaded_by_role').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const absenceReviews = pgTable('absence_reviews', {
  id: text('id').primaryKey(),
  absenceCaseId: text('absence_case_id')
    .references(() => studentAbsenceCases.id, { onDelete: 'cascade' })
    .notNull(),
  reviewerId: text('reviewer_id').notNull(),
  reviewerName: text('reviewer_name').notNull(),
  reviewerRole: text('reviewer_role').notNull(),
  decision: text('decision').notNull(), // UNDER_REVIEW | RECOMMENDED | APPROVED | REJECTED | ESCALATED | CLOSED
  comment: text('comment').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const absenceEscalations = pgTable('absence_escalations', {
  id: text('id').primaryKey(),
  absenceCaseId: text('absence_case_id')
    .references(() => studentAbsenceCases.id, { onDelete: 'cascade' })
    .notNull(),
  fromRole: text('from_role').notNull(),
  toRole: text('to_role').notNull(),
  triggerRule: text('trigger_rule').notNull(),
  reason: text('reason').notNull(),
  escalatedById: text('escalated_by_id').notNull(),
  escalatedByName: text('escalated_by_name').notNull(),
  resolved: boolean('resolved').notNull().default(false),
  resolvedByName: text('resolved_by_name'),
  resolvedAt: timestamp('resolved_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const catchUpLessons = pgTable('catch_up_lessons', {
  id: text('id').primaryKey(),
  studentRegNo: text('student_reg_no').notNull(),
  studentName: text('student_name').notNull(),
  absenceCaseId: text('absence_case_id'),
  unitCode: text('unit_code').notNull(),
  unitTitle: text('unit_title').notNull(),
  missedLessonDate: text('missed_lesson_date').notNull(),
  scheduledDate: text('scheduled_date').notNull(),
  scheduledTime: text('scheduled_time').notNull(),
  trainerId: text('trainer_id').notNull(),
  trainerName: text('trainer_name').notNull(),
  roomOrLink: text('room_or_link').notNull(),
  materialsAttached: text('materials_attached').notNull().default(''),
  status: text('status').notNull().default('SCHEDULED'), // SCHEDULED | COMPLETED | MISSED
  completionNotes: text('completion_notes').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const academicInterventions = pgTable('academic_interventions', {
  id: text('id').primaryKey(),
  studentRegNo: text('student_reg_no').notNull(),
  studentName: text('student_name').notNull(),
  unitCode: text('unit_code').notNull(),
  departmentId: text('department_id').notNull(),
  triggerReason: text('trigger_reason').notNull(),
  interventionPlan: text('intervention_plan').notNull(),
  ownerId: text('owner_id').notNull(),
  ownerName: text('owner_name').notNull(),
  status: text('status').notNull().default('OPEN'), // OPEN | IN_PROGRESS | COMPLETED
  followUpDate: text('follow_up_date').notNull(),
  outcomeNotes: text('outcome_notes').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const attendancePolicies = pgTable('attendance_policies', {
  id: text('id').primaryKey(),
  policyName: text('policy_name').notNull().default('HI-TECH College Official Attendance & Teaching Governance Policy'),
  minimumExamAttendancePct: integer('minimum_exam_attendance_pct').notNull().default(75),
  lateThresholdMinutes: integer('late_threshold_minutes').notNull().default(15),
  consecutiveAbsenceTrainerAlert: integer('consecutive_absence_trainer_alert').notNull().default(2),
  unitAbsenceHodAlert: integer('unit_absence_hod_alert').notNull().default(3),
  termAbsenceHodEscalation: integer('term_absence_hod_escalation').notNull().default(5),
  unresolvedPrincipalEscalation: integer('unresolved_principal_escalation').notNull().default(6),
  lessonRecordOverdueHours: integer('lesson_record_overdue_hours').notNull().default(24),
  allowQrCheckIn: boolean('allow_qr_check_in').notNull().default(true),
  qrValidityMinutes: integer('qr_validity_minutes').notNull().default(15),
  updatedByName: text('updated_by_name').notNull().default('Dr. Samuel Karanja'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const attendanceAlerts = pgTable('attendance_alerts', {
  id: text('id').primaryKey(),
  targetRole: text('target_role').notNull(), // STUDENT | LECTURER | HOD | REGISTRAR | PRINCIPAL | STUDENT_AFFAIRS
  targetUserId: text('target_user_id'),
  targetStudentRegNo: text('target_student_reg_no'),
  departmentId: text('department_id'),
  severity: text('severity').notNull().default('WARNING'), // INFO | WARNING | CRITICAL
  category: text('category').notNull(),
  title: text('title').notNull(),
  message: text('message').notNull(),
  relatedEntityId: text('related_entity_id'),
  read: boolean('read').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const teachingAuditLogs = pgTable('teaching_audit_logs', {
  id: text('id').primaryKey(),
  actorId: text('actor_id').notNull(),
  actorName: text('actor_name').notNull(),
  actorRole: text('actor_role').notNull(),
  action: text('action').notNull(),
  entityType: text('entity_type').notNull(),
  entityId: text('entity_id').notNull(),
  detail: text('detail').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// ============================================================
// PUBLIC & STAFF EVENTS MANAGEMENT + REGISTRATION SYSTEM
// ============================================================

export const collegeEvents = pgTable('college_events', {
  id: text('id').primaryKey(),
  eventCode: text('event_code').notNull().unique(),
  slug: text('slug').notNull().unique(),
  title: text('title').notNull(),
  category: text('category').notNull(),
  shortDescription: text('short_description').notNull(),
  fullDescription: text('full_description').notNull(),
  eventDate: text('event_date').notNull(),
  endDate: text('end_date').notNull(),
  startTime: text('start_time').notNull(),
  endTime: text('end_time').notNull(),
  timezone: text('timezone').notNull().default('Africa/Nairobi'),
  isMultiDay: boolean('is_multi_day').notNull().default(false),
  recurrencePattern: text('recurrence_pattern').notNull().default('NONE'),
  campus: text('campus').notNull().default('Nairobi Main Campus'),
  venueId: text('venue_id'),
  venue: text('venue').notNull(),
  building: text('building').notNull().default(''),
  room: text('room').notNull().default(''),
  mapsLink: text('maps_link').notNull().default(''),
  onlinePlatform: text('online_platform').notNull().default(''),
  accessibilityInfo: text('accessibility_info').notNull().default(''),
  parkingInfo: text('parking_info').notNull().default(''),
  mode: text('mode').notNull().default('PHYSICAL'),
  meetingUrl: text('meeting_url').notNull().default(''),
  organisingDepartmentId: text('organising_department_id'),
  organisingDepartmentName: text('organising_department_name').notNull(),
  organizerName: text('organizer_name').notNull(),
  contactEmail: text('contact_email').notNull(),
  contactPhone: text('contact_phone').notNull(),
  showContactPhonePublicly: boolean('show_contact_phone_publicly').notNull().default(true),
  targetAudience: text('target_audience').notNull(),
  requirements: text('requirements').notNull().default(''),
  language: text('language').notNull().default('English'),
  tags: jsonb('tags').$type<string[]>().notNull().default([]),
  visibility: text('visibility').notNull().default('PUBLIC'),
  audienceRestriction: text('audience_restriction').notNull().default('PUBLIC'),
  capacity: integer('capacity').notNull().default(100),
  waitlistCapacity: integer('waitlist_capacity').notNull().default(25),
  registeredCount: integer('registered_count').notNull().default(0),
  waitlistCount: integer('waitlist_count').notNull().default(0),
  checkedInCount: integer('checked_in_count').notNull().default(0),
  checkedOutCount: integer('checked_out_count').notNull().default(0),
  registrationOpenDate: text('registration_open_date').notNull().default(''),
  registrationDeadline: text('registration_deadline').notNull(),
  isPaid: boolean('is_paid').notNull().default(false),
  feeAmount: integer('fee_amount').notNull().default(0),
  studentFeeAmount: integer('student_fee_amount').notNull().default(0),
  feeCurrency: text('fee_currency').notNull().default('KES'),
  requiresApproval: boolean('requires_approval').notNull().default(false),
  allowWaitlist: boolean('allow_waitlist').notNull().default(true),
  allowSelfCancel: boolean('allow_self_cancel').notNull().default(true),
  reminderHours: jsonb('reminder_hours').$type<number[]>().notNull().default([24, 2]),
  confirmationMessage: text('confirmation_message').notNull().default(''),
  certificateEnabled: boolean('certificate_enabled').notNull().default(false),
  certificateType: text('certificate_type').notNull().default('Certificate of Participation'),
  certificateMinAttendance: boolean('certificate_min_attendance').notNull().default(true),
  feedbackEnabled: boolean('feedback_enabled').notNull().default(true),
  bannerImageUrl: text('banner_image_url').notNull().default(''),
  featured: boolean('featured').notNull().default(false),
  status: text('status').notNull().default('DRAFT'),
  isPublished: boolean('is_published').notNull().default(false),
  createdById: text('created_by_id').notNull(),
  createdByName: text('created_by_name').notNull(),
  approvedById: text('approved_by_id'),
  approvedByName: text('approved_by_name'),
  approvedAt: timestamp('approved_at'),
  publishedById: text('published_by_id'),
  publishedByName: text('published_by_name'),
  publishedAt: timestamp('published_at'),
  cancelledReason: text('cancelled_reason'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const collegeEventSchedules = pgTable('college_event_schedules', {
  id: text('id').primaryKey(),
  eventId: text('event_id')
    .references(() => collegeEvents.id, { onDelete: 'cascade' })
    .notNull(),
  dayNumber: integer('day_number').notNull().default(1),
  timeRange: text('time_range').notNull(),
  title: text('title').notNull(),
  speakerName: text('speaker_name').notNull().default(''),
  location: text('location').notNull().default(''),
  description: text('description').notNull().default(''),
  sortOrder: integer('sort_order').notNull().default(0),
});

export const collegeEventSpeakers = pgTable('college_event_speakers', {
  id: text('id').primaryKey(),
  eventId: text('event_id')
    .references(() => collegeEvents.id, { onDelete: 'cascade' })
    .notNull(),
  name: text('name').notNull(),
  roleTitle: text('role_title').notNull(),
  speakerRole: text('speaker_role').notNull().default('Guest Speaker'),
  organization: text('organization').notNull().default('HI-TECH College'),
  bio: text('bio').notNull().default(''),
  photoUrl: text('photo_url').notNull().default(''),
  confirmationStatus: text('confirmation_status').notNull().default('CONFIRMED'),
  sortOrder: integer('sort_order').notNull().default(0),
});

export const collegeEventRegistrations = pgTable('college_event_registrations', {
  id: text('id').primaryKey(),
  eventId: text('event_id')
    .references(() => collegeEvents.id, { onDelete: 'cascade' })
    .notNull(),
  registrationNumber: text('registration_number').notNull().unique(),
  lookupTokenHash: text('lookup_token_hash').notNull(),
  qrToken: text('qr_token').notNull().unique(),
  fullName: text('full_name').notNull(),
  email: text('email').notNull(),
  phone: text('phone').notNull(),
  participantCategory: text('participant_category').notNull(),
  organizationOrInstitution: text('organization_or_institution').notNull().default(''),
  studentOrStaffNumber: text('student_or_staff_number').notNull().default(''),
  attendanceMode: text('attendance_mode').notNull().default('PHYSICAL'),
  ticketType: text('ticket_type').notNull().default('General Admission'),
  paymentStatus: text('payment_status').notNull().default('PAID'),
  amountDue: integer('amount_due').notNull().default(0),
  amountPaid: integer('amount_paid').notNull().default(0),
  specialRequirements: text('special_requirements').notNull().default(''),
  consentAccepted: boolean('consent_accepted').notNull().default(true),
  status: text('status').notNull().default('CONFIRMED'),
  checkedIn: boolean('checked_in').notNull().default(false),
  checkedInAt: timestamp('checked_in_at'),
  checkedInById: text('checked_in_by_id'),
  checkedInByName: text('checked_in_by_name'),
  checkedOut: boolean('checked_out').notNull().default(false),
  checkedOutAt: timestamp('checked_out_at'),
  reviewedByName: text('reviewed_by_name'),
  reviewNote: text('review_note'),
  organiserNotes: text('organiser_notes').notNull().default(''),
  certificateCode: text('certificate_code'),
  registeredAt: timestamp('registered_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const collegeEventVenues = pgTable('college_event_venues', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  campus: text('campus').notNull(),
  building: text('building').notNull(),
  venueType: text('venue_type').notNull(),
  capacity: integer('capacity').notNull().default(100),
  seatingLayout: text('seating_layout').notNull().default(''),
  resources: jsonb('resources').$type<string[]>().notNull().default([]),
  accessibilityFeatures: text('accessibility_features').notNull().default(''),
  maintenanceStatus: text('maintenance_status').notNull().default('AVAILABLE'),
});

export const collegeEventPayments = pgTable('college_event_payments', {
  id: text('id').primaryKey(),
  eventId: text('event_id')
    .references(() => collegeEvents.id, { onDelete: 'cascade' })
    .notNull(),
  registrationId: text('registration_id')
    .references(() => collegeEventRegistrations.id, { onDelete: 'cascade' })
    .notNull(),
  registrationNumber: text('registration_number').notNull(),
  participantName: text('participant_name').notNull(),
  participantEmail: text('participant_email').notNull(),
  ticketType: text('ticket_type').notNull(),
  amount: integer('amount').notNull().default(0),
  currency: text('currency').notNull().default('KES'),
  method: text('method').notNull().default('MPESA'),
  transactionRef: text('transaction_ref').notNull(),
  status: text('status').notNull().default('PENDING'),
  verifiedById: text('verified_by_id'),
  verifiedByName: text('verified_by_name'),
  verifiedAt: timestamp('verified_at'),
  refundReason: text('refund_reason'),
  refundedAt: timestamp('refunded_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const collegeEventInvitations = pgTable('college_event_invitations', {
  id: text('id').primaryKey(),
  eventId: text('event_id')
    .references(() => collegeEvents.id, { onDelete: 'cascade' })
    .notNull(),
  invitationCode: text('invitation_code').notNull().unique(),
  inviteeName: text('invitee_name').notNull(),
  inviteeEmail: text('invitee_email').notNull(),
  inviteePhone: text('invitee_phone').notNull().default(''),
  groupName: text('group_name').notNull().default(''),
  status: text('status').notNull().default('SENT'),
  expiresAt: text('expires_at').notNull(),
  convertedRegistrationId: text('converted_registration_id'),
  invitedByName: text('invited_by_name').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const collegeEventFeedbacks = pgTable('college_event_feedbacks', {
  id: text('id').primaryKey(),
  eventId: text('event_id')
    .references(() => collegeEvents.id, { onDelete: 'cascade' })
    .notNull(),
  registrationId: text('registration_id'),
  respondentName: text('respondent_name').notNull(),
  isAnonymous: boolean('is_anonymous').notNull().default(false),
  overallRating: integer('overall_rating').notNull(),
  speakerRating: integer('speaker_rating').notNull(),
  organisationRating: integer('organisation_rating').notNull(),
  venueRating: integer('venue_rating').notNull(),
  recommendNps: integer('recommend_nps').notNull(),
  comments: text('comments').notNull().default(''),
  futureTopicInterest: text('future_topic_interest').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const collegeEventCertificates = pgTable('college_event_certificates', {
  id: text('id').primaryKey(),
  eventId: text('event_id')
    .references(() => collegeEvents.id, { onDelete: 'cascade' })
    .notNull(),
  registrationId: text('registration_id')
    .references(() => collegeEventRegistrations.id, { onDelete: 'cascade' })
    .notNull(),
  certificateNumber: text('certificate_number').notNull().unique(),
  verificationCode: text('verification_code').notNull().unique(),
  participantName: text('participant_name').notNull(),
  participantEmail: text('participant_email').notNull(),
  certificateType: text('certificate_type').notNull(),
  status: text('status').notNull().default('ISSUED'),
  issuedAt: timestamp('issued_at').defaultNow().notNull(),
  issuedByName: text('issued_by_name').notNull(),
  revokedReason: text('revoked_reason'),
});

export const collegeEventMedia = pgTable('college_event_media', {
  id: text('id').primaryKey(),
  eventId: text('event_id')
    .references(() => collegeEvents.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  mediaType: text('media_type').notNull(),
  url: text('url').notNull(),
  caption: text('caption').notNull().default(''),
  altText: text('alt_text').notNull().default(''),
  visibility: text('visibility').notNull().default('PUBLIC'),
  consentVerified: boolean('consent_verified').notNull().default(true),
  uploadedByName: text('uploaded_by_name').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const collegeEventSettings = pgTable('college_event_settings', {
  id: text('id').primaryKey(),
  defaultCurrency: text('default_currency').notNull().default('KES'),
  defaultTimezone: text('default_timezone').notNull().default('Africa/Nairobi'),
  autoGenerateTickets: boolean('auto_generate_tickets').notNull().default(true),
  allowGuestRegistration: boolean('allow_guest_registration').notNull().default(true),
  requireFeedbackConsent: boolean('require_feedback_consent').notNull().default(true),
  defaultReminderHours: jsonb('default_reminder_hours').$type<number[]>().notNull().default([48, 24, 2]),
  dataRetentionDays: integer('data_retention_days').notNull().default(365),
  updatedByName: text('updated_by_name').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const collegeEventNotifications = pgTable('college_event_notifications', {
  id: text('id').primaryKey(),
  eventId: text('event_id')
    .references(() => collegeEvents.id, { onDelete: 'cascade' })
    .notNull(),
  registrationId: text('registration_id'),
  channel: text('channel').notNull().default('EMAIL'),
  recipientName: text('recipient_name').notNull(),
  recipientTarget: text('recipient_target').notNull(),
  subject: text('subject').notNull(),
  message: text('message').notNull(),
  status: text('status').notNull().default('DISPATCHED'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const collegeEventAuditLogs = pgTable('college_event_audit_logs', {
  id: text('id').primaryKey(),
  eventId: text('event_id').notNull(),
  actorId: text('actor_id').notNull(),
  actorName: text('actor_name').notNull(),
  actorRole: text('actor_role').notNull(),
  action: text('action').notNull(),
  detail: text('detail').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// ============================================================================
// 9. SECURE ONLINE EXAMINATION & PROCTORING MODULE
// ============================================================================

export const secureExamDefinitions = pgTable('secure_exam_definitions', {
  id: text('id').primaryKey(),
  code: text('code').notNull().unique(),
  title: text('title').notNull(),
  subject: text('subject').notNull(),
  unitCode: text('unit_code').notNull(),
  durationMinutes: integer('duration_minutes').notNull(),
  totalMarks: integer('total_marks').notNull(),
  isPublished: boolean('is_published').notNull().default(false),
  startsAt: text('starts_at').notNull(),
  endsAt: text('ends_at').notNull(),
  maxAttempts: integer('max_attempts').notNull().default(1),
  instructions: jsonb('instructions').$type<string[]>().notNull().default([]),
  securityPolicy: jsonb('security_policy').$type<Record<string, unknown>>().notNull(),
  questions: jsonb('questions').$type<Record<string, unknown>[]>().notNull().default([]),
  updatedAt: text('updated_at').notNull(),
});

export const secureExamSessions = pgTable('secure_exam_sessions', {
  id: text('id').primaryKey(),
  examId: text('exam_id')
    .references(() => secureExamDefinitions.id, { onDelete: 'cascade' })
    .notNull(),
  studentId: text('student_id').notNull(),
  studentRegNo: text('student_reg_no').notNull(),
  studentName: text('student_name').notNull(),
  attemptNumber: integer('attempt_number').notNull().default(1),
  status: text('status').notNull().default('ACTIVE'),
  startedAt: text('started_at').notNull(),
  expiresAt: text('expires_at').notNull(),
  submittedAt: text('submitted_at'),
  lastSavedAt: text('last_saved_at'),
  lastHeartbeatAt: text('last_heartbeat_at'),
  connectionLost: boolean('connection_lost').notNull().default(false),
  terminationReason: text('termination_reason'),
  terminatedBy: text('terminated_by'),
  totalMarksAwarded: integer('total_marks_awarded'),
  timeAdjustments: jsonb('time_adjustments').$type<Record<string, unknown>[]>().default([]),
  answers: jsonb('answers').$type<Record<string, unknown>[]>().notNull().default([]),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const secureExamSecurityEvents = pgTable('secure_exam_security_events', {
  id: text('id').primaryKey(),
  sessionId: text('session_id')
    .references(() => secureExamSessions.id, { onDelete: 'cascade' })
    .notNull(),
  eventType: text('event_type').notNull(),
  occurredAt: text('occurred_at').notNull(),
  receivedAt: text('received_at').notNull(),
  details: text('details'),
  responseTriggered: text('response_triggered').notNull(),
});

export const secureExamIncidents = pgTable('secure_exam_incidents', {
  id: text('id').primaryKey(),
  sessionId: text('session_id')
    .references(() => secureExamSessions.id, { onDelete: 'cascade' })
    .notNull(),
  examId: text('exam_id').notNull(),
  examTitle: text('exam_title').notNull(),
  studentId: text('student_id').notNull(),
  studentRegNo: text('student_reg_no').notNull(),
  studentName: text('student_name').notNull(),
  status: text('status').notNull().default('OPEN'),
  severity: text('severity').notNull().default('MEDIUM'),
  summary: text('summary').notNull(),
  eventCount: integer('event_count').notNull().default(1),
  reviewedById: text('reviewed_by_id'),
  reviewedByName: text('reviewed_by_name'),
  reviewerNotes: text('reviewer_notes'),
  reviewedAt: text('reviewed_at'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const secureExamMessages = pgTable('secure_exam_messages', {
  id: text('id').primaryKey(),
  sessionId: text('session_id')
    .references(() => secureExamSessions.id, { onDelete: 'cascade' })
    .notNull(),
  examId: text('exam_id').notNull(),
  examTitle: text('exam_title').notNull(),
  studentId: text('student_id').notNull(),
  studentName: text('student_name').notNull(),
  studentRegNo: text('student_reg_no').notNull(),
  senderRole: text('sender_role').notNull(),
  senderId: text('sender_id').notNull(),
  senderName: text('sender_name').notNull(),
  kind: text('kind').notNull(),
  priority: text('priority').notNull().default('NORMAL'),
  body: text('body').notNull(),
  createdAt: text('created_at').notNull(),
  readByStudent: boolean('read_by_student').notNull().default(false),
  readBySupervisor: boolean('read_by_supervisor').notNull().default(false),
});

export const secureExamAuditLogs = pgTable('secure_exam_audit_logs', {
  id: text('id').primaryKey(),
  sessionId: text('session_id'),
  examId: text('exam_id'),
  actorId: text('actor_id').notNull(),
  actorName: text('actor_name').notNull(),
  action: text('action').notNull(),
  detail: text('detail').notNull(),
  timestampIso: text('timestamp_iso').notNull(),
});

// ============================================================================
// 10. STUDENT FEES, LEDGER & M-PESA FINANCE MODULE
// ============================================================================

export const financeStudentAccounts = pgTable('finance_student_accounts', {
  studentId: text('student_id').primaryKey(),
  studentRegNo: text('student_reg_no').notNull().unique(),
  studentName: text('student_name').notNull(),
  programme: text('programme').notNull(),
  academicYear: text('academic_year').notNull(),
  termLabel: text('term_label').notNull(),
  totalFees: integer('total_fees').notNull().default(0),
  nextInstalmentAmount: integer('next_instalment_amount').notNull().default(0),
  nextInstalmentDueDate: text('next_instalment_due_date').notNull(),
  sponsorshipStatus: text('sponsorship_status').notNull().default('Self-Sponsored'),
  updatedAt: text('updated_at').notNull(),
});

export const financeLedgerCharges = pgTable('finance_ledger_charges', {
  id: text('id').primaryKey(),
  studentId: text('student_id').notNull(),
  studentRegNo: text('student_reg_no').notNull(),
  termLabel: text('term_label').notNull(),
  academicYear: text('academic_year').notNull(),
  category: text('category').notNull(),
  description: text('description').notNull(),
  amount: integer('amount').notNull(),
  postedAt: text('posted_at').notNull(),
});

export const financePayments = pgTable('finance_payments', {
  id: text('id').primaryKey(),
  studentId: text('student_id').notNull(),
  studentRegNo: text('student_reg_no').notNull(),
  studentName: text('student_name').notNull(),
  method: text('method').notNull(),
  channelLabel: text('channel_label').notNull(),
  referenceNumber: text('reference_number').notNull(),
  idempotencyKey: text('idempotency_key'),
  phoneNumber: text('phone_number'),
  bankName: text('bank_name'),
  amount: integer('amount').notNull(),
  status: text('status').notNull().default('PENDING'),
  description: text('description').notNull(),
  receiptId: text('receipt_id'),
  receiptNumber: text('receipt_number'),
  failureReason: text('failure_reason'),
  verifiedById: text('verified_by_id'),
  verifiedByName: text('verified_by_name'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
  paidAt: text('paid_at'),
});

export const mpesaTransactions = pgTable('mpesa_transactions', {
  id: text('id').primaryKey(),
  paymentId: text('payment_id').notNull(),
  studentId: text('student_id').notNull(),
  studentRegNo: text('student_reg_no').notNull(),
  phoneNumber: text('phone_number').notNull(),
  amount: integer('amount').notNull(),
  accountReference: text('account_reference').notNull(),
  transactionDesc: text('transaction_desc').notNull(),
  merchantRequestId: text('merchant_request_id').notNull(),
  checkoutRequestId: text('checkout_request_id').notNull().unique(),
  mpesaReceiptNumber: text('mpesa_receipt_number'),
  transactionDate: text('transaction_date'),
  resultCode: integer('result_code'),
  resultDesc: text('result_desc'),
  status: text('status').notNull().default('PENDING'),
  mode: text('mode').notNull().default('SANDBOX_SIMULATOR'),
  callbackReceivedAt: text('callback_received_at'),
  rawCallback: jsonb('raw_callback').$type<unknown>(),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const financeReceipts = pgTable('finance_receipts', {
  id: text('id').primaryKey(),
  receiptNumber: text('receipt_number').notNull().unique(),
  paymentId: text('payment_id').notNull(),
  studentId: text('student_id').notNull(),
  studentRegNo: text('student_reg_no').notNull(),
  studentName: text('student_name').notNull(),
  programme: text('programme').notNull(),
  academicYear: text('academic_year').notNull(),
  termLabel: text('term_label').notNull(),
  method: text('method').notNull(),
  referenceNumber: text('reference_number').notNull(),
  amount: integer('amount').notNull(),
  description: text('description').notNull(),
  verificationCode: text('verification_code').notNull().unique(),
  issuedAt: text('issued_at').notNull(),
});

export const financeFeeStructures = pgTable('finance_fee_structures', {
  id: text('id').primaryKey(),
  programmeCode: text('programme_code').notNull(),
  programmeName: text('programme_name').notNull(),
  academicYear: text('academic_year').notNull(),
  termLabel: text('term_label').notNull(),
  items: jsonb('items').$type<{ code: string; label: string; amount: number }[]>().notNull().default([]),
  totalAmount: integer('total_amount').notNull(),
  active: boolean('active').notNull().default(true),
});

export const financePaymentPlans = pgTable('finance_payment_plans', {
  id: text('id').primaryKey(),
  studentId: text('student_id').notNull(),
  studentRegNo: text('student_reg_no').notNull(),
  studentName: text('student_name').notNull(),
  termLabel: text('term_label').notNull(),
  totalCoveredAmount: integer('total_covered_amount').notNull(),
  instalments: jsonb('instalments').$type<Record<string, unknown>[]>().notNull().default([]),
  status: text('status').notNull().default('PENDING_APPROVAL'),
  requestedNotes: text('requested_notes'),
  reviewerNotes: text('reviewer_notes'),
  reviewedByName: text('reviewed_by_name'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const financeClearances = pgTable('finance_clearances', {
  id: text('id').primaryKey(),
  studentId: text('student_id').notNull(),
  studentRegNo: text('student_reg_no').notNull(),
  category: text('category').notNull(),
  label: text('label').notNull(),
  thresholdPercent: integer('threshold_percent').notNull(),
  status: text('status').notNull(),
  requirementNote: text('requirement_note').notNull(),
  checkedAt: text('checked_at').notNull(),
  checkedBy: text('checked_by').notNull(),
});

export const financeRefundRequests = pgTable('finance_refund_requests', {
  id: text('id').primaryKey(),
  studentId: text('student_id').notNull(),
  studentRegNo: text('student_reg_no').notNull(),
  studentName: text('student_name').notNull(),
  amount: integer('amount').notNull(),
  reason: text('reason').notNull(),
  payoutChannel: text('payout_channel').notNull(),
  payoutAccount: text('payout_account').notNull(),
  supportingReference: text('supporting_reference'),
  status: text('status').notNull().default('PENDING'),
  reviewerNotes: text('reviewer_notes'),
  reviewedByName: text('reviewed_by_name'),
  reviewedAt: text('reviewed_at'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const financeAuditLogs = pgTable('finance_audit_logs', {
  id: text('id').primaryKey(),
  actorId: text('actor_id').notNull(),
  actorName: text('actor_name').notNull(),
  actorRole: text('actor_role').notNull(),
  studentRegNo: text('student_reg_no'),
  action: text('action').notNull(),
  detail: text('detail').notNull(),
  createdAt: text('created_at').notNull(),
});

// ============================================================================
// 11. UNIFIED PORTAL STATE SNAPSHOTS (DURABLE CLOUD SQL BACKUP FOR STORE)
// ============================================================================

export const portalStateSnapshots = pgTable('portal_state_snapshots', {
  snapshotKey: text('snapshot_key').primaryKey(),
  payload: jsonb('payload').$type<Record<string, unknown>>().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// ============================================================================
// 12. CENTRALISED DOCUMENT MANAGEMENT SYSTEM (DMS) — 12 TABLES
// ============================================================================

export const documentCategories = pgTable('document_categories', {
  code: text('code').primaryKey(),
  name: text('name').notNull(),
  moduleKey: text('module_key').notNull(), // STUDENT | LECTURER | EXAMINATION | ADMISSIONS_REGISTRAR | FINANCE | HR | ADMIN_GOVERNANCE | LIBRARY | EVENTS
  description: text('description').notNull(),
  allowedMimeTypes: jsonb('allowed_mime_types').$type<string[]>().notNull().default([]),
  maxSizeMb: integer('max_size_mb').notNull().default(10),
  defaultConfidentiality: text('default_confidentiality').notNull().default('INTERNAL'),
  approvalRequired: boolean('approval_required').notNull().default(true),
  isUnpublishedExamProtected: boolean('is_unpublished_exam_protected').notNull().default(false),
  active: boolean('active').notNull().default(true),
  createdAt: text('created_at').notNull(),
});

export const documents = pgTable('documents', {
  id: text('id').primaryKey(),
  documentNumber: text('document_number'),
  referenceNumber: text('reference_number'),
  title: text('title').notNull(),
  categoryCode: text('category_code').notNull(),
  moduleKey: text('module_key').notNull().default('ADMIN_GOVERNANCE'),
  originalFileName: text('original_file_name'),
  storagePath: text('storage_path'),
  mimeType: text('mime_type'),
  fileSizeBytes: integer('file_size_bytes').notNull().default(0),
  checksumSha256: text('checksum_sha256'),
  scanStatus: text('scan_status').notNull().default('VERIFIED_CLEAN'),
  description: text('description'),
  subjectLine: text('subject_line').notNull(),
  bodyContent: text('body_content').notNull(),
  metadataFields: jsonb('metadata_fields').$type<Record<string, string>>().notNull().default({}),
  design: jsonb('design').$type<Record<string, unknown>>().notNull().default({}),
  templateId: text('template_id'),
  uploadedById: text('uploaded_by_id').notNull(),
  uploadedByName: text('uploaded_by_name').notNull(),
  uploadedByRole: text('uploaded_by_role').notNull(),
  relatedEntityType: text('related_entity_type'), // STUDENT | STAFF | LESSON_DELIVERY | TIMETABLE | ATTENDANCE | EXAM | ADMISSION | FEE | EVENT
  relatedEntityId: text('related_entity_id'),
  relatedStudentOrStaffId: text('related_student_or_staff_id'),
  departmentId: text('department_id'),
  departmentName: text('department_name'),
  campusId: text('campus_id'),
  campusName: text('campus_name'),
  courseOrClass: text('course_or_class'),
  academicYear: text('academic_year').notNull().default('2026'),
  termLabel: text('term_label').notNull().default('Term 1'),
  recipientLabel: text('recipient_label').notNull(),
  recipientEmail: text('recipient_email'),
  uploadedAt: text('uploaded_at').notNull(),
  verificationStatus: text('verification_status').notNull().default('DRAFT'),
  approvalOfficerId: text('approval_officer_id'),
  approvalOfficerName: text('approval_officer_name'),
  approvalDate: text('approval_date'),
  confidentialityLevel: text('confidentiality_level').notNull().default('INTERNAL'),
  currentVersion: integer('current_version').notNull().default(1),
  verificationHash: text('verification_hash'),
  retentionDate: text('retention_date'),
  issuedAt: text('issued_at'),
  issuedById: text('issued_by_id'),
  issuedByName: text('issued_by_name'),
  archivedAt: text('archived_at'),
  revokedReason: text('revoked_reason'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const documentVersions = pgTable('document_versions', {
  id: text('id').primaryKey(),
  documentId: text('document_id')
    .references(() => documents.id, { onDelete: 'cascade' })
    .notNull(),
  versionNumber: integer('version_number').notNull(),
  title: text('title').notNull(),
  fileName: text('file_name'),
  storagePath: text('storage_path'),
  mimeType: text('mime_type'),
  fileSizeBytes: integer('file_size_bytes').notNull().default(0),
  checksumSha256: text('checksum_sha256'),
  subjectLine: text('subject_line').notNull(),
  bodyContent: text('body_content').notNull(),
  metadataFields: jsonb('metadata_fields').$type<Record<string, string>>().notNull().default({}),
  editedById: text('edited_by_id').notNull(),
  editedByName: text('edited_by_name').notNull(),
  changeNote: text('change_note').notNull(),
  createdAt: text('created_at').notNull(),
});

export const documentAttachments = pgTable('document_attachments', {
  id: text('id').primaryKey(),
  documentId: text('document_id')
    .references(() => documents.id, { onDelete: 'cascade' })
    .notNull(),
  versionNumber: integer('version_number').notNull().default(1),
  fileName: text('file_name').notNull(),
  storagePath: text('storage_path').notNull(),
  mimeType: text('mime_type').notNull(),
  fileSizeBytes: integer('file_size_bytes').notNull(),
  checksumSha256: text('checksum_sha256').notNull(),
  scanStatus: text('scan_status').notNull().default('VERIFIED_CLEAN'),
  uploadedById: text('uploaded_by_id').notNull(),
  uploadedByName: text('uploaded_by_name').notNull(),
  createdAt: text('created_at').notNull(),
});

export const documentPermissions = pgTable('document_permissions', {
  id: text('id').primaryKey(),
  documentId: text('document_id')
    .references(() => documents.id, { onDelete: 'cascade' })
    .notNull(),
  roleCode: text('role_code'),
  userId: text('user_id'),
  departmentId: text('department_id'),
  scopeLevel: text('scope_level').notNull().default('DEPARTMENT'),
  canView: boolean('can_view').notNull().default(true),
  canDownload: boolean('can_download').notNull().default(false),
  canApprove: boolean('can_approve').notNull().default(false),
  canEdit: boolean('can_edit').notNull().default(false),
  grantedById: text('granted_by_id').notNull(),
  createdAt: text('created_at').notNull(),
});

export const documentApprovals = pgTable('document_approvals', {
  id: text('id').primaryKey(),
  documentId: text('document_id')
    .references(() => documents.id, { onDelete: 'cascade' })
    .notNull(),
  stepOrder: integer('step_order').notNull().default(1),
  reviewerId: text('reviewer_id').notNull(),
  reviewerName: text('reviewer_name').notNull(),
  reviewerRole: text('reviewer_role').notNull(),
  status: text('status').notNull().default('PENDING'),
  comment: text('comment'),
  decidedAt: text('decided_at'),
  createdAt: text('created_at').notNull(),
});

export const documentComments = pgTable('document_comments', {
  id: text('id').primaryKey(),
  documentId: text('document_id')
    .references(() => documents.id, { onDelete: 'cascade' })
    .notNull(),
  authorId: text('author_id').notNull(),
  authorName: text('author_name').notNull(),
  authorRole: text('author_role').notNull(),
  body: text('body').notNull(),
  isInternal: boolean('is_internal').notNull().default(false),
  createdAt: text('created_at').notNull(),
});

export const documentShares = pgTable('document_shares', {
  id: text('id').primaryKey(),
  documentId: text('document_id')
    .references(() => documents.id, { onDelete: 'cascade' })
    .notNull(),
  userId: text('user_id').notNull(),
  userName: text('user_name').notNull(),
  userRole: text('user_role').notNull(),
  canView: boolean('can_view').notNull().default(true),
  canDownload: boolean('can_download').notNull().default(true),
  canPrint: boolean('can_print').notNull().default(true),
  grantedById: text('granted_by_id').notNull(),
  grantedByName: text('granted_by_name').notNull(),
  expiresAt: text('expires_at'),
  revokedAt: text('revoked_at'),
  createdAt: text('created_at').notNull(),
});

export const documentAccessLogs = pgTable('document_access_logs', {
  id: text('id').primaryKey(),
  documentId: text('document_id').notNull(),
  actorId: text('actor_id').notNull(),
  actorName: text('actor_name').notNull(),
  actorRole: text('actor_role').notNull(),
  action: text('action').notNull(),
  detail: text('detail').notNull(),
  ipAddress: text('ip_address').notNull().default('127.0.0.1'),
  createdAt: text('created_at').notNull(),
});

export const documentRetentionPolicies = pgTable('document_retention_policies', {
  id: text('id').primaryKey(),
  categoryCode: text('category_code').notNull().unique(),
  moduleKey: text('module_key').notNull(),
  retentionDays: integer('retention_days').notNull().default(2555), // 7 years default
  actionAfterExpiry: text('action_after_expiry').notNull().default('ARCHIVE'), // ARCHIVE | REVIEW | SECURE_PURGE
  odpcBasis: text('odpc_basis').notNull(),
  active: boolean('active').notNull().default(true),
  updatedById: text('updated_by_id'),
  updatedAt: text('updated_at').notNull(),
});

export const documentRequests = pgTable('document_requests', {
  id: text('id').primaryKey(),
  requestNumber: text('request_number').notNull().unique(),
  targetUserId: text('target_user_id').notNull(),
  targetUserName: text('target_user_name').notNull(),
  targetRegNo: text('target_reg_no'),
  targetRole: text('target_role').notNull().default('STUDENT'),
  requestedById: text('requested_by_id').notNull(),
  requestedByName: text('requested_by_name').notNull(),
  requestedByRole: text('requested_by_role').notNull(),
  categoryCode: text('category_code').notNull(),
  moduleKey: text('module_key').notNull(),
  title: text('title').notNull(),
  instructions: text('instructions').notNull(),
  dueDate: text('due_date'),
  status: text('status').notNull().default('OPEN'), // OPEN | SUBMITTED | FULFILLED | OVERDUE | CANCELLED
  fulfilledDocumentId: text('fulfilled_document_id'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const documentTemplates = pgTable('document_templates', {
  id: text('id').primaryKey(),
  code: text('code').notNull().unique(),
  name: text('name').notNull(),
  categoryCode: text('category_code').notNull(),
  moduleKey: text('module_key').notNull().default('ADMIN_GOVERNANCE'),
  defaultConfidentiality: text('default_confidentiality').notNull().default('INTERNAL'),
  description: text('description').notNull(),
  subjectTemplate: text('subject_template').notNull(),
  bodyTemplate: text('body_template').notNull(),
  defaultFields: jsonb('default_fields').$type<Record<string, string>>().notNull().default({}),
  design: jsonb('design').$type<Record<string, unknown>>().notNull().default({}),
  createdById: text('created_by_id').notNull(),
  createdAt: text('created_at').notNull(),
});

// ============================================================================
// 11. THREE-INTERFACE DIGITAL CERTIFICATION, CREDIT LEDGER & QUESTION BANK
// ============================================================================

export const examinationWallets = pgTable('examination_wallets', {
  id: text('id').primaryKey(),
  studentRegNo: text('student_reg_no').notNull().unique(),
  studentName: text('student_name').notNull(),
  programmeName: text('programme_name').notNull(),
  availableCredits: integer('available_credits').notNull().default(0),
  reservedCredits: integer('reserved_credits').notNull().default(0),
  consumedCredits: integer('consumed_credits').notNull().default(0),
  refundedCredits: integer('refunded_credits').notNull().default(0),
  lowCreditThreshold: integer('low_credit_threshold').notNull().default(5),
  status: text('status').notNull().default('ACTIVE'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const creditTransactions = pgTable('credit_transactions', {
  id: text('id').primaryKey(),
  txRef: text('tx_ref').notNull().unique(),
  walletId: text('wallet_id')
    .references(() => examinationWallets.id, { onDelete: 'restrict' })
    .notNull(),
  studentRegNo: text('student_reg_no').notNull(),
  type: text('type').notNull(), // ALLOCATION | RESERVATION | COMMIT | REFUND | ADJUSTMENT
  creditsDelta: integer('credits_delta').notNull(),
  balanceBefore: integer('balance_before').notNull(),
  balanceAfter: integer('balance_after').notNull(),
  referenceSessionId: text('reference_session_id'),
  reason: text('reason').notNull(),
  actorId: text('actor_id').notNull(),
  actorName: text('actor_name').notNull(),
  approvalStatus: text('approval_status').notNull().default('COMPLETED'),
  approvedByName: text('approved_by_name'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const creditReservations = pgTable('credit_reservations', {
  id: text('id').primaryKey(),
  walletId: text('wallet_id')
    .references(() => examinationWallets.id, { onDelete: 'restrict' })
    .notNull(),
  studentRegNo: text('student_reg_no').notNull(),
  examId: text('exam_id').notNull(),
  examSessionId: text('exam_session_id').notNull(),
  idempotencyKey: text('idempotency_key').notNull().unique(),
  creditsReserved: integer('credits_reserved').notNull(),
  status: text('status').notNull().default('RESERVED'), // RESERVED | COMMITTED | REFUNDED | RELEASED
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const centralQuestionBank = pgTable('central_question_bank', {
  id: text('id').primaryKey(),
  code: text('code').notNull().unique(),
  examBody: text('exam_body').notNull(),
  programmeId: text('programme_id').notNull(),
  moduleCode: text('module_code').notNull(),
  topic: text('topic').notNull(),
  questionType: text('question_type').notNull(),
  difficulty: text('difficulty').notNull(),
  marks: integer('marks').notNull(),
  prompt: text('prompt').notNull(),
  optionsJson: jsonb('options_json').$type<string[]>(),
  correctAnswerKey: text('correct_answer_key').notNull(),
  status: text('status').notNull().default('DRAFT'),
  version: integer('version').notNull().default(1),
  aiAssistedDraft: boolean('ai_assisted_draft').notNull().default(false),
  authorId: text('author_id').notNull(),
  authorName: text('author_name').notNull(),
  approvedByName: text('approved_by_name'),
  versionsJson: jsonb('versions_json').$type<Array<Record<string, unknown>>>().notNull().default([]),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const digitalCertificates = pgTable('digital_certificates', {
  id: text('id').primaryKey(),
  serialNumber: text('serial_number').notNull().unique(),
  verificationCode: text('verification_code').notNull().unique(),
  studentRegNo: text('student_reg_no').notNull(),
  studentName: text('student_name').notNull(),
  programmeId: text('programme_id').notNull(),
  programmeName: text('programme_name').notNull(),
  examBody: text('exam_body').notNull(),
  qualificationTitle: text('qualification_title').notNull(),
  issuedByName: text('issued_by_name').notNull(),
  status: text('status').notNull().default('ISSUED'),
  qrPayload: text('qr_payload').notNull(),
  issuedAt: timestamp('issued_at').defaultNow().notNull(),
});

export const qrCodes = pgTable('qr_codes', {
  id: text('id').primaryKey(),
  code: text('code').notNull().unique(),
  type: text('type').notNull(), // STUDENT_ID | STAFF_ID | CLASS_ATTENDANCE | EXAMINATION | EVENT | LIBRARY | DOCUMENT_VERIFICATION | ASSET
  status: text('status').notNull().default('ACTIVE'), // ACTIVE | REVOKED | EXPIRED
  tokenHash: text('token_hash').notNull().unique(),
  ownerUserId: text('owner_user_id'),
  ownerLabel: text('owner_label'),
  referenceId: text('reference_id'),
  referenceType: text('reference_type'),
  label: text('label').notNull(),
  metadataJson: jsonb('metadata_json').$type<Record<string, unknown>>().notNull().default({}),
  expiresAt: timestamp('expires_at'),
  revokedAt: timestamp('revoked_at'),
  revokedById: text('revoked_by_id'),
  createdById: text('created_by_id').notNull(),
  createdByName: text('created_by_name').notNull(),
  lastScannedAt: timestamp('last_scanned_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const qrScanLogs = pgTable('qr_scan_logs', {
  id: text('id').primaryKey(),
  qrCodeId: text('qr_code_id').references(() => qrCodes.id, { onDelete: 'set null' }),
  code: text('code'),
  type: text('type').notNull(),
  scannedById: text('scanned_by_id').notNull(),
  scannedByName: text('scanned_by_name').notNull(),
  scannedByRole: text('scanned_by_role').notNull(),
  purpose: text('purpose').notNull(),
  status: text('status').notNull(), // SUCCESS | DUPLICATE | INVALID | EXPIRED | REVOKED | UNAUTHORIZED
  ipAddress: text('ip_address'),
  deviceInfo: text('device_info'),
  detail: text('detail').notNull(),
  metadataJson: jsonb('metadata_json').$type<Record<string, unknown>>().notNull().default({}),
  scannedAt: timestamp('scanned_at').defaultNow().notNull(),
});

// ============================================================================
// 12. MULTI-AWARDING-BODY CERTIFICATION FRAMEWORK & INTERACTIVE LEARNING ENGINE
// ============================================================================

export const awardingBodies = pgTable('awarding_bodies', {
  id: text('id').primaryKey(),
  code: text('code').notNull().unique(),
  name: text('name').notNull(),
  shortName: text('short_name').notNull(),
  category: text('category').notNull(), // INTERNAL | PROFESSIONAL | REGULATORY | INTERNATIONAL | INDUSTRY | OTHER
  country: text('country').notNull().default('Kenya'),
  website: text('website').notNull().default(''),
  accreditationRef: text('accreditation_ref').notNull().default(''),
  description: text('description').notNull(),
  isInternal: boolean('is_internal').notNull().default(false),
  status: text('status').notNull().default('ACTIVE'), // ACTIVE | SUSPENDED | ARCHIVED
  verificationUrlTemplate: text('verification_url_template').notNull().default(''),
  metadataJson: jsonb('metadata_json').$type<Record<string, unknown>>().notNull().default({}),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const qualifications = pgTable('qualifications', {
  id: text('id').primaryKey(),
  awardingBodyId: text('awarding_body_id')
    .references(() => awardingBodies.id, { onDelete: 'restrict' })
    .notNull(),
  code: text('code').notNull().unique(),
  title: text('title').notNull(),
  level: text('level').notNull(),
  category: text('category').notNull(),
  version: integer('version').notNull().default(1),
  programId: text('program_id'),
  totalCredits: integer('total_credits').notNull().default(0),
  minimumPassMark: integer('minimum_pass_mark').notNull().default(60),
  validityMonths: integer('validity_months'),
  description: text('description').notNull(),
  status: text('status').notNull().default('DRAFT'), // DRAFT | ACTIVE | SUSPENDED | ARCHIVED
  certificateTitle: text('certificate_title').notNull(),
  requiresHumanApproval: boolean('requires_human_approval').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const qualificationRequirements = pgTable('qualification_requirements', {
  id: text('id').primaryKey(),
  qualificationId: text('qualification_id')
    .references(() => qualifications.id, { onDelete: 'cascade' })
    .notNull(),
  code: text('code').notNull(),
  title: text('title').notNull(),
  description: text('description').notNull(),
  requirementType: text('requirement_type').notNull(), // COURSE_UNIT | CREDIT_TOTAL | EXTERNAL_EXAM | PRACTICAL_ASSESSMENT | PROJECT | ATTENDANCE | WORK_EXPERIENCE | DOCUMENT | COMPETENCY | APPROVAL
  isMandatory: boolean('is_mandatory').notNull().default(true),
  weight: integer('weight').notNull().default(1),
  minimumScore: integer('minimum_score'),
  requiredValue: text('required_value'),
  credits: integer('credits').notNull().default(0),
  sequence: integer('sequence').notNull().default(1),
  configurationJson: jsonb('configuration_json').$type<Record<string, unknown>>().notNull().default({}),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const studentQualifications = pgTable('student_qualifications', {
  id: text('id').primaryKey(),
  studentRegNo: text('student_reg_no').notNull(),
  studentName: text('student_name').notNull(),
  qualificationId: text('qualification_id')
    .references(() => qualifications.id, { onDelete: 'restrict' })
    .notNull(),
  status: text('status').notNull().default('REGISTERED'), // REGISTERED | IN_PROGRESS | REQUIREMENTS_PENDING | ELIGIBLE | APPROVED | CERTIFIED | SUSPENDED | WITHDRAWN
  enrolledAt: timestamp('enrolled_at').defaultNow().notNull(),
  targetCompletionDate: text('target_completion_date'),
  completedAt: timestamp('completed_at'),
  approvedById: text('approved_by_id'),
  approvedByName: text('approved_by_name'),
  approvedAt: timestamp('approved_at'),
  digitalCertificateId: text('digital_certificate_id'),
  eligibilitySnapshotJson: jsonb('eligibility_snapshot_json').$type<Record<string, unknown>>(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const studentQualificationEvidence = pgTable('student_qualification_evidence', {
  id: text('id').primaryKey(),
  studentQualificationId: text('student_qualification_id')
    .references(() => studentQualifications.id, { onDelete: 'cascade' })
    .notNull(),
  requirementId: text('requirement_id')
    .references(() => qualificationRequirements.id, { onDelete: 'cascade' })
    .notNull(),
  studentRegNo: text('student_reg_no').notNull(),
  status: text('status').notNull().default('NOT_SUBMITTED'), // NOT_SUBMITTED | SUBMITTED | UNDER_REVIEW | ACCEPTED | REJECTED | WAIVED
  score: integer('score'),
  numericValue: integer('numeric_value'),
  textValue: text('text_value'),
  fileUrl: text('file_url'),
  externalExamRef: text('external_exam_ref'),
  submittedById: text('submitted_by_id'),
  submittedByName: text('submitted_by_name'),
  submittedAt: timestamp('submitted_at'),
  reviewedById: text('reviewed_by_id'),
  reviewedByName: text('reviewed_by_name'),
  reviewedAt: timestamp('reviewed_at'),
  reviewNotes: text('review_notes'),
  waiverReason: text('waiver_reason'),
  auditTrailJson: jsonb('audit_trail_json').$type<Array<Record<string, unknown>>>().notNull().default([]),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const qualificationEligibilityAudit = pgTable('qualification_eligibility_audit', {
  id: text('id').primaryKey(),
  studentQualificationId: text('student_qualification_id').notNull(),
  studentRegNo: text('student_reg_no').notNull(),
  qualificationId: text('qualification_id').notNull(),
  status: text('status').notNull(), // ELIGIBLE | NOT_ELIGIBLE | PENDING_REVIEW
  eligible: boolean('eligible').notNull().default(false),
  blockersJson: jsonb('blockers_json').$type<string[]>().notNull().default([]),
  resultsJson: jsonb('results_json').$type<Array<Record<string, unknown>>>().notNull().default([]),
  checkedById: text('checked_by_id').notNull(),
  checkedByName: text('checked_by_name').notNull(),
  checkedAt: timestamp('checked_at').defaultNow().notNull(),
});

export const learningPathways = pgTable('learning_pathways', {
  id: text('id').primaryKey(),
  awardingBodyId: text('awarding_body_id')
    .references(() => awardingBodies.id, { onDelete: 'restrict' })
    .notNull(),
  qualificationId: text('qualification_id'),
  code: text('code').notNull().unique(),
  title: text('title').notNull(),
  description: text('description').notNull(),
  level: text('level').notNull().default('Beginner'),
  status: text('status').notNull().default('DRAFT'), // DRAFT | PUBLISHED | ARCHIVED
  isSequential: boolean('is_sequential').notNull().default(true),
  estimatedHours: integer('estimated_hours').notNull().default(12),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const learningModules = pgTable('learning_modules', {
  id: text('id').primaryKey(),
  pathwayId: text('pathway_id')
    .references(() => learningPathways.id, { onDelete: 'cascade' })
    .notNull(),
  code: text('code').notNull(),
  title: text('title').notNull(),
  description: text('description').notNull(),
  sequence: integer('sequence').notNull().default(1),
  unlockXpRequired: integer('unlock_xp_required').notNull().default(0),
  estimatedMinutes: integer('estimated_minutes').notNull().default(45),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const learningLessons = pgTable('learning_lessons', {
  id: text('id').primaryKey(),
  moduleId: text('module_id')
    .references(() => learningModules.id, { onDelete: 'cascade' })
    .notNull(),
  code: text('code').notNull(),
  title: text('title').notNull(),
  lessonType: text('lesson_type').notNull().default('INTERACTIVE'), // CONCEPT | INTERACTIVE | PRACTICE | CHALLENGE | QUIZ
  contentJson: jsonb('content_json').$type<Record<string, unknown>>().notNull().default({}),
  sequence: integer('sequence').notNull().default(1),
  xpReward: integer('xp_reward').notNull().default(25),
  estimatedMinutes: integer('estimated_minutes').notNull().default(15),
  isPublished: boolean('is_published').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const learningExercises = pgTable('learning_exercises', {
  id: text('id').primaryKey(),
  lessonId: text('lesson_id')
    .references(() => learningLessons.id, { onDelete: 'cascade' })
    .notNull(),
  exerciseType: text('exercise_type').notNull(), // MULTIPLE_CHOICE | TRUE_FALSE | MULTIPLE_SELECT | MATCHING | ORDERING | FILL_BLANK | SHORT_ANSWER | PRACTICAL_TASK
  prompt: text('prompt').notNull(),
  optionsJson: jsonb('options_json').$type<unknown[]>().notNull().default([]),
  answerKeyJson: jsonb('answer_key_json').$type<unknown>().notNull(),
  explanation: text('explanation').notNull().default(''),
  xpValue: integer('xp_value').notNull().default(10),
  sequence: integer('sequence').notNull().default(1),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const learningEnrollments = pgTable('learning_enrollments', {
  id: text('id').primaryKey(),
  studentRegNo: text('student_reg_no').notNull(),
  studentName: text('student_name').notNull(),
  pathwayId: text('pathway_id')
    .references(() => learningPathways.id, { onDelete: 'restrict' })
    .notNull(),
  status: text('status').notNull().default('ACTIVE'), // ACTIVE | PAUSED | COMPLETED
  totalXp: integer('total_xp').notNull().default(0),
  currentLevel: integer('current_level').notNull().default(1),
  currentStreakDays: integer('current_streak_days').notNull().default(0),
  longestStreakDays: integer('longest_streak_days').notNull().default(0),
  lastActivityDate: text('last_activity_date'),
  completedLessonsCount: integer('completed_lessons_count').notNull().default(0),
  badgesJson: jsonb('badges_json').$type<Array<Record<string, unknown>>>().notNull().default([]),
  enrolledAt: timestamp('enrolled_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const learningLessonProgress = pgTable('learning_lesson_progress', {
  id: text('id').primaryKey(),
  enrollmentId: text('enrollment_id')
    .references(() => learningEnrollments.id, { onDelete: 'cascade' })
    .notNull(),
  lessonId: text('lesson_id')
    .references(() => learningLessons.id, { onDelete: 'cascade' })
    .notNull(),
  studentRegNo: text('student_reg_no').notNull(),
  status: text('status').notNull().default('NOT_STARTED'), // NOT_STARTED | IN_PROGRESS | COMPLETED
  bestScorePct: integer('best_score_pct').notNull().default(0),
  xpAwarded: integer('xp_awarded').notNull().default(0),
  attemptsCount: integer('attempts_count').notNull().default(0),
  completedAt: timestamp('completed_at'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const learningExerciseAttempts = pgTable('learning_exercise_attempts', {
  id: text('id').primaryKey(),
  exerciseId: text('exercise_id')
    .references(() => learningExercises.id, { onDelete: 'cascade' })
    .notNull(),
  lessonId: text('lesson_id').notNull(),
  studentRegNo: text('student_reg_no').notNull(),
  submittedAnswerJson: jsonb('submitted_answer_json').$type<unknown>().notNull(),
  isCorrect: boolean('is_correct').notNull().default(false),
  scorePct: integer('score_pct').notNull().default(0),
  feedback: text('feedback').notNull(),
  xpEarned: integer('xp_earned').notNull().default(0),
  idempotencyKey: text('idempotency_key').notNull(),
  attemptedAt: timestamp('attempted_at').defaultNow().notNull(),
});

export const learningXpTransactions = pgTable('learning_xp_transactions', {
  id: text('id').primaryKey(),
  enrollmentId: text('enrollment_id')
    .references(() => learningEnrollments.id, { onDelete: 'cascade' })
    .notNull(),
  studentRegNo: text('student_reg_no').notNull(),
  pathwayId: text('pathway_id').notNull(),
  sourceType: text('source_type').notNull(), // EXERCISE | LESSON_COMPLETION | STREAK_BONUS | ADJUSTMENT
  sourceId: text('source_id').notNull(),
  idempotencyKey: text('idempotency_key').notNull().unique(),
  xpDelta: integer('xp_delta').notNull(),
  balanceAfter: integer('balance_after').notNull(),
  description: text('description').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// ============================================================================
// 13. SKILLS & COMPETENCY MASTERY ENGINE
// ============================================================================

export const skillCategories = pgTable('skill_categories', {
  id: text('id').primaryKey(),
  code: text('code').notNull().unique(),
  name: text('name').notNull(),
  description: text('description').notNull().default(''),
  sortOrder: integer('sort_order').notNull().default(0),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const skills = pgTable('skills', {
  id: text('id').primaryKey(),
  categoryId: text('category_id')
    .references(() => skillCategories.id, { onDelete: 'restrict' })
    .notNull(),
  code: text('code').notNull().unique(),
  name: text('name').notNull(),
  description: text('description').notNull().default(''),
  moduleCode: text('module_code'),
  targetLevel: text('target_level').notNull().default('COMPETENT'),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const studentSkills = pgTable('student_skills', {
  id: text('id').primaryKey(),
  studentRegNo: text('student_reg_no').notNull(),
  studentName: text('student_name').notNull(),
  skillId: text('skill_id')
    .references(() => skills.id, { onDelete: 'restrict' })
    .notNull(),
  masteryScore: integer('mastery_score').notNull().default(0), // stored 0..10000 basis points or rounded %
  level: text('level').notNull().default('NOT_ASSESSED'), // NOT_ASSESSED | BEGINNER | DEVELOPING | COMPETENT | PROFICIENT | EXPERT
  acceptedEvidenceCount: integer('accepted_evidence_count').notNull().default(0),
  lastAssessedAt: timestamp('last_assessed_at'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const skillEvidence = pgTable('skill_evidence', {
  id: text('id').primaryKey(),
  studentRegNo: text('student_reg_no').notNull(),
  skillId: text('skill_id')
    .references(() => skills.id, { onDelete: 'restrict' })
    .notNull(),
  evidenceType: text('evidence_type').notNull(), // LESSON_EXERCISE | PRACTICAL_ASSESSMENT | PROJECT | EXAM | PORTFOLIO | LECTURER_REVIEW | EXTERNAL_CREDENTIAL | OTHER
  sourceType: text('source_type').notNull(),
  sourceId: text('source_id').notNull(),
  title: text('title').notNull(),
  description: text('description').notNull().default(''),
  score: integer('score').notNull(),
  maxScore: integer('max_score').notNull(),
  weight: integer('weight').notNull().default(1), // 1..10
  status: text('status').notNull().default('SUBMITTED'), // DRAFT | SUBMITTED | UNDER_REVIEW | ACCEPTED | REJECTED
  documentId: text('document_id'),
  submittedById: text('submitted_by_id').notNull(),
  submittedAt: timestamp('submitted_at').defaultNow().notNull(),
  assessorId: text('assessor_id'),
  assessorName: text('assessor_name'),
  reviewedAt: timestamp('reviewed_at'),
  reviewNote: text('review_note'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const skillEvidenceAuditLogs = pgTable('skill_evidence_audit_logs', {
  id: text('id').primaryKey(),
  evidenceId: text('evidence_id')
    .references(() => skillEvidence.id, { onDelete: 'cascade' })
    .notNull(),
  action: text('action').notNull(),
  actorId: text('actor_id').notNull(),
  actorName: text('actor_name').notNull(),
  actorRole: text('actor_role').notNull(),
  previousStatus: text('previous_status'),
  newStatus: text('new_status').notNull(),
  note: text('note').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// ============================================================================
// 14. EXAM PRACTICALS, RUBRICS, MODERATION & RESULT DECISIONS
// ============================================================================

export const practicalTaskSubmissions = pgTable('practical_task_submissions', {
  id: text('id').primaryKey(),
  examSessionId: text('exam_session_id').notNull(),
  questionId: text('question_id').notNull(),
  studentRegNo: text('student_reg_no').notNull(),
  documentId: text('document_id').notNull(),
  fileName: text('file_name').notNull(),
  fileExtension: text('file_extension').notNull(),
  fileSizeBytes: integer('file_size_bytes').notNull(),
  scanStatus: text('scan_status').notNull(),
  attemptNumber: integer('attempt_number').notNull().default(1),
  status: text('status').notNull().default('SUBMITTED'), // STARTED | SUBMITTED | UNDER_REVIEW | GRADED | REJECTED
  score: integer('score'),
  maxScore: integer('max_score').notNull(),
  reviewerId: text('reviewer_id'),
  reviewerName: text('reviewer_name'),
  reviewNotes: text('review_notes'),
  startedAt: timestamp('started_at').defaultNow().notNull(),
  submittedAt: timestamp('submitted_at').defaultNow().notNull(),
  reviewedAt: timestamp('reviewed_at'),
});

export const examMarkingRubrics = pgTable('exam_marking_rubrics', {
  id: text('id').primaryKey(),
  examId: text('exam_id').notNull(),
  questionId: text('question_id'),
  title: text('title').notNull(),
  description: text('description').notNull().default(''),
  maxMarks: integer('max_marks').notNull(),
  createdById: text('created_by_id').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const examMarkingCriteria = pgTable('exam_marking_criteria', {
  id: text('id').primaryKey(),
  rubricId: text('rubric_id')
    .references(() => examMarkingRubrics.id, { onDelete: 'cascade' })
    .notNull(),
  label: text('label').notNull(),
  description: text('description').notNull().default(''),
  maxMarks: integer('max_marks').notNull(),
  sortOrder: integer('sort_order').notNull().default(0),
});

export const examMarkingRecords = pgTable('exam_marking_records', {
  id: text('id').primaryKey(),
  markingSubmissionId: text('marking_submission_id').notNull(),
  examId: text('exam_id').notNull(),
  studentRegNo: text('student_reg_no').notNull(),
  round: text('round').notNull().default('FIRST'), // FIRST | SECOND | FINAL
  markerId: text('marker_id').notNull(),
  markerName: text('marker_name').notNull(),
  objectiveScore: integer('objective_score').notNull().default(0),
  manualScore: integer('manual_score').notNull().default(0),
  totalScore: integer('total_score').notNull().default(0),
  maxScore: integer('max_score').notNull(),
  criterionScoresJson: jsonb('criterion_scores_json').$type<Array<Record<string, unknown>>>().notNull().default([]),
  feedback: text('feedback').notNull().default(''),
  status: text('status').notNull().default('DRAFT'), // DRAFT | SUBMITTED | MODERATED | APPROVED
  approverId: text('approver_id'),
  approverName: text('approver_name'),
  approvedAt: timestamp('approved_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const examModerationRecords = pgTable('exam_moderation_records', {
  id: text('id').primaryKey(),
  markingSubmissionId: text('marking_submission_id').notNull(),
  markingRecordId: text('marking_record_id').notNull(),
  moderatorId: text('moderator_id').notNull(),
  moderatorName: text('moderator_name').notNull(),
  previousTotalScore: integer('previous_total_score').notNull(),
  adjustedTotalScore: integer('adjusted_total_score').notNull(),
  reason: text('reason').notNull(),
  outcome: text('outcome').notNull(), // CONFIRMED | ADJUSTED | REFERRED_BACK
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const examResultDecisions = pgTable('exam_result_decisions', {
  id: text('id').primaryKey(),
  markingSubmissionId: text('marking_submission_id').notNull().unique(),
  examId: text('exam_id').notNull(),
  studentRegNo: text('student_reg_no').notNull(),
  finalScore: integer('final_score').notNull(),
  maxScore: integer('max_score').notNull(),
  passed: boolean('passed').notNull().default(false),
  status: text('status').notNull().default('PENDING'), // PENDING | APPROVED | RELEASED | WITHHELD
  approvedById: text('approved_by_id'),
  approvedByName: text('approved_by_name'),
  approvedAt: timestamp('approved_at'),
  releasedById: text('released_by_id'),
  releasedByName: text('released_by_name'),
  releasedAt: timestamp('released_at'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// ============================================================================
// 15. AI-ASSISTED EXAMINATION CREATION & MARKING STUDIO
// ============================================================================

export const aiAssessmentJobs = pgTable('ai_assessment_jobs', {
  id: text('id').primaryKey(),
  jobType: text('job_type').notNull(), // GENERATE_QUESTIONS | SUGGEST_MARKING
  status: text('status').notNull().default('QUEUED'), // QUEUED | PROCESSING | COMPLETED | FAILED | CANCELLED
  providerName: text('provider_name').notNull(),
  modelName: text('model_name').notNull(),
  requestedById: text('requested_by_id').notNull(),
  requestedByName: text('requested_by_name').notNull(),
  targetEntityId: text('target_entity_id'),
  inputSummaryJson: jsonb('input_summary_json').$type<Record<string, unknown>>().notNull().default({}),
  outputSummaryJson: jsonb('output_summary_json').$type<Record<string, unknown>>().notNull().default({}),
  errorMessage: text('error_message'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  completedAt: timestamp('completed_at'),
});

export const aiAssessmentReviews = pgTable('ai_assessment_reviews', {
  id: text('id').primaryKey(),
  jobId: text('job_id')
    .references(() => aiAssessmentJobs.id, { onDelete: 'cascade' })
    .notNull(),
  targetType: text('target_type').notNull(), // QUESTION_DRAFT | MARKING_SUGGESTION
  targetId: text('target_id').notNull(),
  markingSubmissionId: text('marking_submission_id'),
  suggestedScore: integer('suggested_score'),
  suggestedFeedback: text('suggested_feedback'),
  confidenceScore: integer('confidence_score'),
  humanDecision: text('human_decision').notNull().default('PENDING'), // PENDING | ACCEPTED | EDITED | REJECTED | REFERRED_TO_HUMAN
  lecturerOverrideScore: integer('lecturer_override_score'),
  lecturerOverrideFeedback: text('lecturer_override_feedback'),
  reviewerId: text('reviewer_id'),
  reviewerName: text('reviewer_name'),
  reviewNote: text('review_note'),
  reviewedAt: timestamp('reviewed_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// ============================================================================
// 16. ACADEMIC INTERVENTION & STUDENT SUCCESS (CONTAINS ZERO COUNSELLING DATA)
// ============================================================================

export const academicWarningAlerts = pgTable('academic_warning_alerts', {
  id: text('id').primaryKey(),
  studentRegNo: text('student_reg_no').notNull(),
  studentName: text('student_name').notNull(),
  departmentId: text('department_id').notNull(),
  ruleCode: text('rule_code').notNull(), // LOW_ATTENDANCE | REPEATED_UNIT_FAILURE | MISSING_ASSIGNMENTS
  periodKey: text('period_key').notNull(),
  severity: text('severity').notNull().default('WARNING'), // WATCH | WARNING | CRITICAL
  metricSummary: text('metric_summary').notNull(),
  status: text('status').notNull().default('OPEN'), // OPEN | REFERRED | RESOLVED | DISMISSED
  referralId: text('referral_id'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const academicReferrals = pgTable('academic_referrals', {
  id: text('id').primaryKey(),
  referralRef: text('referral_ref').notNull().unique(),
  studentRegNo: text('student_reg_no').notNull(),
  studentName: text('student_name').notNull(),
  departmentId: text('department_id').notNull(),
  unitCode: text('unit_code').notNull(),
  reasonCategory: text('reason_category').notNull(),
  summary: text('summary').notNull(),
  referredById: text('referred_by_id').notNull(),
  referredByName: text('referred_by_name').notNull(),
  assignedHodId: text('assigned_hod_id'),
  assignedAdvisorId: text('assigned_advisor_id'),
  assignedAdvisorName: text('assigned_advisor_name'),
  status: text('status').notNull().default('SUBMITTED'), // SUBMITTED | UNDER_HOD_REVIEW | ASSIGNED | IN_PROGRESS | COMPLETED | CLOSED
  decisionNote: text('decision_note'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const interventionPlans = pgTable('intervention_plans', {
  id: text('id').primaryKey(),
  referralId: text('referral_id')
    .references(() => academicReferrals.id, { onDelete: 'cascade' })
    .notNull(),
  studentRegNo: text('student_reg_no').notNull(),
  title: text('title').notNull(),
  academicGoal: text('academic_goal').notNull(),
  targetDate: text('target_date').notNull(),
  ownerAdvisorId: text('owner_advisor_id').notNull(),
  ownerAdvisorName: text('owner_advisor_name').notNull(),
  status: text('status').notNull().default('ACTIVE'), // ACTIVE | COMPLETED | ESCALATED | CANCELLED
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const interventionActivities = pgTable('intervention_activities', {
  id: text('id').primaryKey(),
  planId: text('plan_id')
    .references(() => interventionPlans.id, { onDelete: 'cascade' })
    .notNull(),
  studentRegNo: text('student_reg_no').notNull(),
  title: text('title').notNull(),
  instructions: text('instructions').notNull(),
  dueDate: text('due_date').notNull(),
  status: text('status').notNull().default('PENDING'), // PENDING | COMPLETED | VERIFIED | OVERDUE
  documentId: text('document_id'),
  studentCompletionNote: text('student_completion_note'),
  completedAt: timestamp('completed_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const interventionReviews = pgTable('intervention_reviews', {
  id: text('id').primaryKey(),
  planId: text('plan_id')
    .references(() => interventionPlans.id, { onDelete: 'cascade' })
    .notNull(),
  reviewerId: text('reviewer_id').notNull(),
  reviewerName: text('reviewer_name').notNull(),
  outcome: text('outcome').notNull(), // ON_TRACK | NEEDS_SUPPORT | COMPLETED | ESCALATED_TO_DEAN
  progressNote: text('progress_note').notNull(),
  nextReviewDate: text('next_review_date'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});


```

---

## `src/db/users.ts`

```typescript
import { eq } from 'drizzle-orm';
import { db } from './index.ts';
import { users } from './schema.ts';

export async function getOrCreateUser(
  uid: string,
  email: string,
  defaults?: {
    fullName?: string;
    primaryRole?: string;
    registrationNumber?: string | null;
    accountStatus?: string;
    passwordHash?: string | null;
    mustChangePassword?: boolean;
    emailVerifiedAt?: Date | null;
    emailVerificationRequired?: boolean;
    requiresProfileCompletion?: boolean;
    campusId?: string | null;
    departmentId?: string | null;
  }
) {
  try {
    const normalizedEmail = email.trim().toLowerCase();
    const existingByEmail = await db
      .select()
      .from(users)
      .where(eq(users.email, normalizedEmail))
      .limit(1);

    if (existingByEmail[0]) {
      const updated = await db
        .update(users)
        .set({
          uid: existingByEmail[0].uid || uid,
          fullName: defaults?.fullName ?? existingByEmail[0].fullName,
          primaryRole: defaults?.primaryRole ?? existingByEmail[0].primaryRole,
          registrationNumber:
            defaults?.registrationNumber ?? existingByEmail[0].registrationNumber,
          emailVerifiedAt:
            defaults?.emailVerifiedAt !== undefined
              ? existingByEmail[0].emailVerifiedAt ?? defaults.emailVerifiedAt
              : existingByEmail[0].emailVerifiedAt,
          emailVerificationRequired:
            defaults?.emailVerifiedAt
              ? false
              : existingByEmail[0].emailVerificationRequired,
          updatedAt: new Date(),
        })
        .where(eq(users.id, existingByEmail[0].id))
        .returning();
      return updated[0];
    }

    const result = await db
      .insert(users)
      .values({
        uid,
        email: normalizedEmail,
        fullName: defaults?.fullName ?? normalizedEmail.split('@')[0],
        primaryRole: defaults?.primaryRole ?? 'STUDENT',
        registrationNumber: defaults?.registrationNumber ?? null,
        accountStatus: defaults?.accountStatus ?? 'ACTIVE',
        passwordHash: defaults?.passwordHash ?? null,
        mustChangePassword: defaults?.mustChangePassword ?? false,
        emailVerifiedAt: defaults?.emailVerifiedAt ?? null,
        emailVerificationRequired: defaults?.emailVerificationRequired ?? true,
        requiresProfileCompletion: defaults?.requiresProfileCompletion ?? false,
        campusId: defaults?.campusId ?? null,
        departmentId: defaults?.departmentId ?? null,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email: normalizedEmail,
          updatedAt: new Date(),
        },
      })
      .returning();

    return result[0];
  } catch (error) {
    console.error('Database query failed in getOrCreateUser:', error);
    throw new Error('Database user synchronization failed. Please try again later.', {
      cause: error,
    });
  }
}

export async function getAllUsers() {
  try {
    return await db.select().from(users);
  } catch (error) {
    console.error('Database query failed in getAllUsers:', error);
    throw new Error('Failed to retrieve user records.', { cause: error });
  }
}
```

---

## `tests/authRbacAndPortalUi.test.ts`

```typescript
import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { AuthProvider } from '../src/auth/AuthProvider.tsx';
import type { PortalUser } from '../src/auth/auth-types.ts';
import {
  getPortalType,
  getUserDashboardPath,
  hasAllUserPermissions,
  hasAnyUserPermission,
  hasAnyUserRole,
  hasUserPermission,
  isAccountActive,
  isStudentRole,
  resolveStaffPermissionsForRole,
} from '../src/auth/auth-utils.ts';
import { PermissionGate } from '../src/auth/PermissionGate.tsx';
import { ProtectedRoute } from '../src/auth/ProtectedRoute.tsx';
import { RoleGate } from '../src/auth/RoleGate.tsx';
import AccessDenied from '../src/components/portal/AccessDenied.tsx';
import SessionExpired from '../src/components/portal/SessionExpired.tsx';
import SessionLoading from '../src/components/portal/SessionLoading.tsx';
import ChangePasswordPage from '../src/modules/auth/ChangePasswordPage.tsx';
import CompleteProfilePage from '../src/modules/auth/CompleteProfilePage.tsx';
import PortalLoginPage from '../src/modules/auth/PortalLoginPage.tsx';
import StudentLoginPage from '../src/modules/auth/StudentLoginPage.tsx';
import CookieConsentBanner from '../src/website/components/CookieConsentBanner.tsx';
import {
  CONSENT_STORAGE_KEY,
  CONSENT_VERSION,
  canUseCookieCategory,
  getConsentNoticeReason,
  getConsentRecord,
  initializeAnalytics,
  initializeMarketing,
  loadOptionalScript,
  registerConsentGate,
  resetBlockedScriptEventsForTest,
  saveConsentPreferences,
  withdrawOptionalConsent,
} from '../src/lib/consent.ts';
import PublicGovernancePages from '../src/website/pages/PublicGovernancePages.tsx';
import ImplementationChecklistWorkspace from '../src/modules/catalogue/ImplementationChecklistWorkspace.tsx';
import { IMPLEMENTATION_CHECKLIST_AREAS } from '../src/data/implementationChecklist318.ts';

function makeUser(overrides: Partial<PortalUser> = {}): PortalUser {
  return {
    id: 'usr-1',
    uid: 'usr-1',
    fullName: 'Eng. Peter Kamau Njoroge',
    email: 'pkamau@hitech.ac.ke',
    registrationNumber: 'HCA/STAFF/2026/001',
    primaryRole: 'LECTURER',
    roles: ['LECTURER'],
    portalType: 'staff',
    accountStatus: 'ACTIVE',
    mustChangePassword: false,
    requiresProfileCompletion: false,
    mfaEnabled: false,
    permissions: [
      'staff.portal.access',
      'lecturer.classes.read',
      'lecturer.attendance.mark',
    ],
    ...overrides,
  };
}

test('auth-utils classifies Student vs Staff roles and dashboard redirects cleanly', () => {
  const student = makeUser({
    id: 'stu-1',
    fullName: 'Amina Wanjiku',
    email: 'amina@students.hitech.ac.ke',
    registrationNumber: 'HCA/STU/2026/001',
    primaryRole: 'STUDENT',
    roles: ['STUDENT'],
    portalType: 'student',
    permissions: ['student.portal.access'],
  });

  const lecturer = makeUser();
  const forcedPasswordUser = makeUser({ mustChangePassword: true });
  const forcedProfileUser = makeUser({ requiresProfileCompletion: true });

  assert.equal(isStudentRole('STUDENT'), true);
  assert.equal(isStudentRole('LECTURER'), false);
  assert.equal(getPortalType('STUDENT'), 'student');
  assert.equal(getPortalType('REGISTRAR'), 'staff');

  assert.equal(getUserDashboardPath(null), '/portal/login');
  assert.equal(getUserDashboardPath(forcedPasswordUser), '/portal/change-password');
  assert.equal(getUserDashboardPath(forcedProfileUser), '/portal/complete-profile');
  assert.equal(getUserDashboardPath(student), '/portal/student');
  assert.equal(getUserDashboardPath(lecturer), '/portal/staff');

  assert.equal(isAccountActive(student), true);
  assert.equal(isAccountActive(makeUser({ accountStatus: 'SUSPENDED' })), false);
});

test('auth-utils enforces granular permissions and role membership checks', () => {
  const registrar = makeUser({
    primaryRole: 'REGISTRAR',
    roles: ['REGISTRAR'],
    permissions: ['staff.portal.access', 'registrar.records.manage', 'registrar.transcripts.issue'],
  });

  const admin = makeUser({
    primaryRole: 'ADMIN',
    roles: ['ADMIN'],
    permissions: ['*'],
  });

  assert.equal(hasUserPermission(registrar, 'registrar.transcripts.issue'), true);
  assert.equal(hasUserPermission(registrar, 'finance.mpesa.reconcile'), false);
  assert.equal(
    hasAnyUserPermission(registrar, ['finance.mpesa.reconcile', 'registrar.records.manage']),
    true
  );
  assert.equal(
    hasAllUserPermissions(registrar, ['registrar.records.manage', 'finance.mpesa.reconcile']),
    false
  );
  assert.equal(hasUserPermission(admin, 'finance.mpesa.reconcile'), true);
  assert.equal(hasAnyUserRole(registrar, ['ADMIN', 'REGISTRAR']), true);
  assert.equal(hasAnyUserRole(registrar, ['FINANCE_OFFICER']), false);

  const resolvedLecturer = resolveStaffPermissionsForRole('LECTURER', ['staff.profile.view', 'results.manage']);
  assert.equal(resolvedLecturer.includes('staff.profile.view'), true);
  assert.equal(resolvedLecturer.includes('results.manage'), true);
  assert.equal(resolvedLecturer.includes('lecturer.classes.read'), false);
  assert.deepEqual(resolveStaffPermissionsForRole('LECTURER'), []);
});

test('PermissionGate and RoleGate guard unauthorized UI elements cleanly', () => {
  const lecturer = makeUser();

  const allowedHtml = renderToStaticMarkup(
    React.createElement(
      PermissionGate,
      { permission: 'lecturer.attendance.mark', user: lecturer },
      React.createElement('span', null, 'Mark Attendance')
    )
  );
  assert.match(allowedHtml, /Mark Attendance/);

  const deniedHtml = renderToStaticMarkup(
    React.createElement(
      PermissionGate,
      {
        permission: 'admin.users.manage',
        user: lecturer,
        fallback: React.createElement('span', null, 'Restricted Control'),
      },
      React.createElement('span', null, 'Admin Delete Users')
    )
  );
  assert.doesNotMatch(deniedHtml, /Admin Delete Users/);
  assert.match(deniedHtml, /Restricted Control/);

  const roleHtml = renderToStaticMarkup(
    React.createElement(
      RoleGate,
      { roles: ['ADMIN', 'PRINCIPAL'], user: lecturer },
      React.createElement('span', null, 'Executive Only')
    )
  );
  assert.equal(roleHtml, '');
});

test('ProtectedRoute blocks wrong portal type and suspended accounts while allowing valid access', () => {
  const student = makeUser({
    primaryRole: 'STUDENT',
    roles: ['STUDENT'],
    portalType: 'student',
    permissions: ['student.portal.access'],
  });

  const wrongPortalHtml = renderToStaticMarkup(
    React.createElement(
      AuthProvider,
      null,
      React.createElement(
        ProtectedRoute,
        {
          portalType: 'staff',
          userOverride: student,
          onRedirect: () => {},
        },
        React.createElement('div', null, 'Secret Staff Screen')
      )
    )
  );
  assert.doesNotMatch(wrongPortalHtml, /Secret Staff Screen/);
  assert.match(wrongPortalHtml, /Wrong portal area/);

  const suspendedHtml = renderToStaticMarkup(
    React.createElement(
      AuthProvider,
      null,
      React.createElement(
        ProtectedRoute,
        {
          portalType: 'staff',
          userOverride: makeUser({ accountStatus: 'SUSPENDED' }),
          onRedirect: () => {},
        },
        React.createElement('div', null, 'Staff Screen')
      )
    )
  );
  assert.doesNotMatch(suspendedHtml, /Staff Screen/);
  assert.match(suspendedHtml, /Account not active/);

  const allowedHtml = renderToStaticMarkup(
    React.createElement(
      AuthProvider,
      null,
      React.createElement(
        ProtectedRoute,
        {
          portalType: 'staff',
          allowedRoles: ['LECTURER'],
          userOverride: makeUser(),
          onRedirect: () => {},
        },
        React.createElement('div', null, 'Authorized Staff Screen')
      )
    )
  );
  assert.match(allowedHtml, /Authorized Staff Screen/);
});

test('Auth and Portal status screens render unified Navy/Red/Cream UI without anti-patterns', () => {
  const loginHtml = renderToStaticMarkup(
    React.createElement(
      AuthProvider,
      null,
      React.createElement(PortalLoginPage, {
        onSuccessRedirect: () => {},
        onNavigateForgotPassword: () => {},
        onNavigateActivate: () => {},
        onNavigateHome: () => {},
      })
    )
  );

  assert.match(loginHtml, /Integrated Digital Portal/);
  assert.match(loginHtml, /Email or Registration Number/);
  assert.match(loginHtml, /Sign in with Google Workspace/);
  assert.doesNotMatch(loginHtml, /animate-pulse/);
  assert.equal(/\sstyle="/i.test(loginHtml), false);

  const pages = [
    renderToStaticMarkup(
      React.createElement(
        AuthProvider,
        null,
        React.createElement(ChangePasswordPage, {
          onNavigate: () => {},
          onNavigateHome: () => {},
        })
      )
    ),
    renderToStaticMarkup(
      React.createElement(
        AuthProvider,
        null,
        React.createElement(CompleteProfilePage, {
          onNavigate: () => {},
          onNavigateHome: () => {},
        })
      )
    ),
    renderToStaticMarkup(React.createElement(SessionLoading)),
    renderToStaticMarkup(React.createElement(AccessDenied)),
    renderToStaticMarkup(React.createElement(SessionExpired, { onSignIn: () => {} })),
  ];

  for (const html of pages) {
    assert.equal(html.includes('animate-pulse'), false);
    assert.equal(/\sstyle="/i.test(html), false);
  }
});

test('StudentLoginPage and CookieConsentBanner render cleanly without anti-patterns', () => {
  const studentLoginHtml = renderToStaticMarkup(
    React.createElement(
      AuthProvider,
      null,
      React.createElement(StudentLoginPage, {
        onSuccessRedirect: () => {},
        onNavigateForgotPassword: () => {},
        onNavigateActivate: () => {},
        onNavigateApply: () => {},
        onNavigateHome: () => {},
        onNavigatePrivacy: () => {},
        onNavigateTerms: () => {},
        onNavigateContact: () => {},
        onNavigateUnifiedLogin: () => {},
      })
    )
  );

  assert.match(studentLoginHtml, /Student Portal/);
  assert.match(studentLoginHtml, /Student Login/);
  assert.match(studentLoginHtml, /Registration Number/);
  assert.match(studentLoginHtml, /Sign in with Google/);
  assert.match(studentLoginHtml, /Forgot Password\?/);
  assert.match(studentLoginHtml, /Activate Account/);
  assert.match(studentLoginHtml, /Secure Portal/);
  assert.doesNotMatch(studentLoginHtml, /animate-pulse/);
  assert.equal(/\sstyle="/i.test(studentLoginHtml), false);

  const cookieHtml = renderToStaticMarkup(
    React.createElement(CookieConsentBanner, {
      onNavigate: () => {},
    })
  );

  assert.match(cookieHtml, /Cookie Settings/);
  assert.match(cookieHtml, /Your Privacy Matters/);
  assert.match(cookieHtml, /Accept All/);
  assert.match(cookieHtml, /Reject Optional/);
  assert.match(cookieHtml, /Customize/);
  assert.doesNotMatch(cookieHtml, /animate-pulse/);
  assert.equal(/\sstyle="/i.test(cookieHtml), false);
});

test('consent helpers fail closed when unconsented and persist granular categories cleanly', () => {
  const store = new Map<string, string>();
  const mockLocalStorage = {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(k: string) {
      return store.get(k) ?? null;
    },
    setItem(k: string, v: string) {
      store.set(k, v);
    },
    removeItem(k: string) {
      store.delete(k);
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
  };

  const prevStorage = (globalThis as Record<string, unknown>).localStorage;
  (globalThis as Record<string, unknown>).localStorage = mockLocalStorage;

  try {
    assert.equal(getConsentRecord(), null);
    assert.equal(canUseCookieCategory('necessary'), true);
    assert.equal(canUseCookieCategory('functional'), false);
    assert.equal(canUseCookieCategory('analytics'), false);
    assert.equal(canUseCookieCategory('marketing'), false);
    assert.equal(initializeAnalytics(), false);

    store.set('hitech-display-preferences:stu-1', '{"theme":"dark"}');

    saveConsentPreferences({ functional: true, analytics: true, marketing: false });
    assert.equal(canUseCookieCategory('functional'), true);
    assert.equal(canUseCookieCategory('analytics'), true);
    assert.equal(canUseCookieCategory('marketing'), false);
    assert.equal(initializeAnalytics(), true);
    assert.equal(store.has('hitech-display-preferences:stu-1'), true);

    saveConsentPreferences({ functional: false, analytics: false, marketing: false });
    assert.equal(canUseCookieCategory('functional'), false);
    assert.equal(initializeAnalytics(), false);
    assert.equal(store.has('hitech-display-preferences:stu-1'), false);
  } finally {
    if (prevStorage === undefined) {
      delete (globalThis as Record<string, unknown>).localStorage;
    } else {
      (globalThis as Record<string, unknown>).localStorage = prevStorage;
    }
  }
});

test('script blocking gates, policy version enforcement, and consent withdrawal work deterministically', () => {
  const store = new Map<string, string>();
  const mockLocalStorage = {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(k: string) {
      return store.get(k) ?? null;
    },
    setItem(k: string, v: string) {
      store.set(k, v);
    },
    removeItem(k: string) {
      store.delete(k);
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
  };

  const prevStorage = (globalThis as Record<string, unknown>).localStorage;
  (globalThis as Record<string, unknown>).localStorage = mockLocalStorage;
  resetBlockedScriptEventsForTest();

  let analyticsRuns = 0;
  let analyticsDeactivated = 0;
  let marketingRuns = 0;

  try {
    // 1. Outdated policy version triggers re-consent notice and fails closed
    store.set(
      CONSENT_STORAGE_KEY,
      JSON.stringify({
        version: '2025-01-old',
        functional: true,
        analytics: true,
        marketing: true,
        updatedAt: new Date().toISOString(),
      })
    );
    assert.equal(getConsentNoticeReason(), 'policy_updated');
    assert.equal(getConsentRecord(), null);
    assert.equal(initializeAnalytics(), false);
    assert.equal(initializeMarketing(), false);
    assert.equal(
      loadOptionalScript({
        id: 'test-ga',
        src: 'https://example.invalid/ga.js',
        category: 'analytics',
      }),
      false
    );

    // 2. Register consent gates while unconsented -> stay blocked
    const unregisterAnalytics = registerConsentGate({
      id: 'analytics-gate',
      category: 'analytics',
      activate: () => {
        analyticsRuns += 1;
      },
      deactivate: () => {
        analyticsDeactivated += 1;
      },
    });
    const unregisterMarketing = registerConsentGate({
      id: 'marketing-gate',
      category: 'marketing',
      activate: () => {
        marketingRuns += 1;
      },
    });
    assert.equal(analyticsRuns, 0);
    assert.equal(marketingRuns, 0);

    // 3. Approve analytics only -> analytics gate runs, marketing remains blocked
    saveConsentPreferences({ functional: true, analytics: true, marketing: false });
    assert.equal(getConsentNoticeReason(), null);
    assert.equal(analyticsRuns, 1);
    assert.equal(marketingRuns, 0);
    assert.equal(
      loadOptionalScript({
        id: 'test-ga',
        src: 'https://example.invalid/ga.js',
        category: 'analytics',
      }),
      true
    );

    // 4. Withdraw consent -> analytics deactivated immediately and cleared
    store.set('hitech.learning-canvas.v1.stu-1', '{"nodes":[]}');
    const withdrawn = withdrawOptionalConsent();
    assert.equal(withdrawn.version, CONSENT_VERSION);
    assert.equal(withdrawn.analytics, false);
    assert.equal(analyticsDeactivated, 1);
    assert.equal(store.has('hitech.learning-canvas.v1.stu-1'), false);

    unregisterAnalytics();
    unregisterMarketing();
  } finally {
    resetBlockedScriptEventsForTest();
    if (prevStorage === undefined) {
      delete (globalThis as Record<string, unknown>).localStorage;
    } else {
      (globalThis as Record<string, unknown>).localStorage = prevStorage;
    }
  }
});

test('Cookie Policy, Sitemap, 404 Governance views, and Master Checklist render cleanly', () => {
  for (const page of ['cookie-policy', 'sitemap', 'not-found'] as const) {
    const html = renderToStaticMarkup(
      React.createElement(PublicGovernancePages, {
        page,
        onNavigate: () => {},
        onOpenPortalModal: () => {},
        onOpenCookieSettings: () => {},
        onSwitchToERP: () => {},
      })
    );
    assert.equal(html.length > 200, true);
    assert.doesNotMatch(html, /animate-pulse/);
    assert.equal(/\sstyle="/i.test(html), false);
  }

  assert.equal(IMPLEMENTATION_CHECKLIST_AREAS.length, 15);
  const checklistHtml = renderToStaticMarkup(
    React.createElement(ImplementationChecklistWorkspace)
  );
  assert.match(checklistHtml, /Implementation Progress Register/);
  assert.match(checklistHtml, /Recommended Implementation Order/);
  assert.match(checklistHtml, /Reset Progress Tracker/);
  assert.doesNotMatch(checklistHtml, /animate-pulse/);
  assert.equal(/\sstyle="/i.test(checklistHtml), false);
});
```

---

## `tests/authSecurityFlow.test.ts`

```typescript
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import path from 'node:path';
import test, { after } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { desc, eq } from 'drizzle-orm';
import type { Request, Response } from 'express';

registerHooks({
  load(url, context, nextLoad) {
    if (url.endsWith('.css')) {
      return { format: 'module', shortCircuit: true, source: 'export default {};' };
    }
    return nextLoad(url, context);
  },
});

const dbFilePath = path.join(process.cwd(), '.data', 'hitech-portal-db.json');
const hadExistingDbFile = fs.existsSync(dbFilePath);
const originalDbFileContents = hadExistingDbFile ? fs.readFileSync(dbFilePath, 'utf8') : null;

const { db, isPostgresConfigured } = await import('../src/db/index.ts');
const {
  authSecurityAuditLogs,
  emailVerificationTokens,
  loginEvents,
  userSessions,
  users,
} = await import('../src/db/schema.ts');
const {
  generateNumericOtp,
  hashEmailVerificationCode,
  hashPasswordScrypt,
  hashTokenSha256,
  validatePasswordStrength,
  verifyTimingSafeHex,
} = await import('../server/lib/crypto.ts');
const {
  enforceAccountSecurityGate,
  getPortalSecurityBlock,
  isPathExemptFromSecurityGate,
} = await import('../server/middleware/auth.ts');
const {
  authService,
  AuthHttpError,
  setEmailOtpObserverForTests,
} = await import('../server/modules/auth/auth.service.ts');

const { AuthProvider } = await import('../src/auth/AuthProvider.tsx');
const { getUserDashboardPath } = await import('../src/auth/auth-utils.ts');
const { ProtectedRoute } = await import('../src/auth/ProtectedRoute.tsx');
const { default: ChangePasswordPage } = await import('../src/modules/auth/ChangePasswordPage.tsx');
const { default: VerifyEmailPage } = await import('../src/modules/auth/VerifyEmailPage.tsx');
const { default: ForgotPasswordPage } = await import('../src/modules/auth/ForgotPasswordPage.tsx');
const { default: ResetPasswordPage } = await import('../src/modules/auth/ResetPasswordPage.tsx');

import type { PortalUser } from '../src/auth/auth-types.ts';
import type { PortalSessionContext } from '../server/middleware/auth.ts';

const createdTestEmails: string[] = [];

after(async () => {
  setEmailOtpObserverForTests(null);
  if (isPostgresConfigured() && createdTestEmails.length > 0) {
    for (const email of createdTestEmails) {
      await db.delete(authSecurityAuditLogs).where(eq(authSecurityAuditLogs.email, email)).catch(() => {});
      await db.delete(loginEvents).where(eq(loginEvents.identifier, email)).catch(() => {});
      await db.delete(users).where(eq(users.email, email)).catch(() => {});
    }
  }
  if (hadExistingDbFile && originalDbFileContents !== null) {
    fs.writeFileSync(dbFilePath, originalDbFileContents, 'utf8');
  } else if (!hadExistingDbFile && fs.existsSync(dbFilePath)) {
    fs.unlinkSync(dbFilePath);
  }
});

function makePortalUser(overrides: Partial<PortalUser> = {}): PortalUser {
  return {
    id: 'usr-sec-1',
    uid: 'usr-sec-1',
    fullName: 'Grace Wambui',
    email: 'grace.wambui@hitech.ac.ke',
    registrationNumber: 'HCA/STU/2026/9001',
    primaryRole: 'STUDENT',
    roles: ['STUDENT'],
    portalType: 'student',
    accountStatus: 'ACTIVE',
    mustChangePassword: false,
    emailVerified: true,
    emailVerificationRequired: false,
    requiresProfileCompletion: false,
    mfaEnabled: false,
    permissions: ['student.portal.access'],
    ...overrides,
  };
}

function createMockResponse() {
  const state: {
    statusCode: number;
    body: unknown;
    cookies: Record<string, string>;
  } = {
    statusCode: 200,
    body: null,
    cookies: {},
  };
  const res = {
    status(code: number) {
      state.statusCode = code;
      return res;
    },
    json(payload: unknown) {
      state.body = payload;
      return res;
    },
    cookie(name: string, value: string) {
      state.cookies[name] = value;
      return res;
    },
    clearCookie() {
      return res;
    },
  } as unknown as Response;
  return { res, state };
}

test('validatePasswordStrength requires 12+ characters, mixed case, digit, and symbol', () => {
  assert.match(validatePasswordStrength('Short@123') ?? '', /12 characters/);
  assert.match(validatePasswordStrength('alllowercase123!') ?? '', /uppercase/);
  assert.match(validatePasswordStrength('ALLUPPERCASE123!') ?? '', /lowercase/);
  assert.match(validatePasswordStrength('NoDigitsHere!@#') ?? '', /number/);
  assert.match(validatePasswordStrength('NoSpecialChars1234') ?? '', /special/);
  assert.equal(validatePasswordStrength('HiTech@2026Strong!'), null);
});

test('generateNumericOtp and HMAC verification helpers match safely without plaintext storage', () => {
  const otp = generateNumericOtp(6);
  assert.match(otp, /^\d{6}$/);
  const hashA = hashEmailVerificationCode(42, otp);
  const hashB = hashEmailVerificationCode(42, otp);
  const wrongUserHash = hashEmailVerificationCode(99, otp);
  assert.equal(hashA.length, 64);
  assert.notEqual(hashA, otp);
  assert.equal(verifyTimingSafeHex(hashA, hashB), true);
  assert.equal(verifyTimingSafeHex(hashA, wrongUserHash), false);
});

test('getUserDashboardPath and ProtectedRoute strictly enforce Change Password -> Verify Email -> Profile -> Dashboard', () => {
  const step1 = makePortalUser({
    mustChangePassword: true,
    emailVerified: false,
    emailVerificationRequired: true,
    requiresProfileCompletion: true,
  });
  const step2 = makePortalUser({
    mustChangePassword: false,
    emailVerified: false,
    emailVerificationRequired: true,
    requiresProfileCompletion: true,
  });
  const step3 = makePortalUser({
    mustChangePassword: false,
    emailVerified: true,
    emailVerificationRequired: false,
    requiresProfileCompletion: true,
  });
  const step4 = makePortalUser();

  assert.equal(getUserDashboardPath(step1), '/portal/change-password');
  assert.equal(getUserDashboardPath(step2), '/portal/verify-email');
  assert.equal(getUserDashboardPath(step3), '/portal/complete-profile');
  assert.equal(getUserDashboardPath(step4), '/portal/student');

  // ProtectedRoute blocks student workspace when email verification pending
  const blockedDashboardHtml = renderToStaticMarkup(
    React.createElement(
      AuthProvider,
      null,
      React.createElement(
        ProtectedRoute,
        { portalType: 'student', userOverride: step2, onRedirect: () => {} },
        React.createElement('div', null, 'Protected Student Portal')
      )
    )
  );
  assert.doesNotMatch(blockedDashboardHtml, /Protected Student Portal/);
  assert.match(blockedDashboardHtml, /Email verification required/);

  // ProtectedRoute allows VerifyEmailPage when allowEmailVerification is true and password already changed
  const allowedVerifyHtml = renderToStaticMarkup(
    React.createElement(
      AuthProvider,
      null,
      React.createElement(
        ProtectedRoute,
        { allowEmailVerification: true, userOverride: step2, onRedirect: () => {} },
        React.createElement('div', null, 'Email OTP Verification Screen')
      )
    )
  );
  assert.match(allowedVerifyHtml, /Email OTP Verification Screen/);

  // ProtectedRoute blocks VerifyEmailPage if mustChangePassword is still true
  const blockedVerifyHtml = renderToStaticMarkup(
    React.createElement(
      AuthProvider,
      null,
      React.createElement(
        ProtectedRoute,
        { allowEmailVerification: true, userOverride: step1, onRedirect: () => {} },
        React.createElement('div', null, 'Email OTP Verification Screen')
      )
    )
  );
  assert.doesNotMatch(blockedVerifyHtml, /Email OTP Verification Screen/);
  assert.match(blockedVerifyHtml, /Password update required/);

  // ProtectedRoute allows ChangePasswordPage even while emailVerificationRequired is true when mustChangePassword is true
  const allowedChangePassHtml = renderToStaticMarkup(
    React.createElement(
      AuthProvider,
      null,
      React.createElement(
        ProtectedRoute,
        { allowPasswordChange: true, userOverride: step1, onRedirect: () => {} },
        React.createElement('div', null, 'Force Change Password Screen')
      )
    )
  );
  assert.match(allowedChangePassHtml, /Force Change Password Screen/);
});

test('Security gate middleware classifies exemptions and blocks unverified / temp-password sessions', () => {
  assert.equal(isPathExemptFromSecurityGate('/auth/email/verify'), true);
  assert.equal(isPathExemptFromSecurityGate('/auth/password/change'), true);
  assert.equal(isPathExemptFromSecurityGate('/health'), true);
  assert.equal(isPathExemptFromSecurityGate('/users'), false);
  assert.equal(isPathExemptFromSecurityGate('/student/fees'), false);

  const baseCtx: PortalSessionContext = {
    pgUserId: 1,
    uid: 'u1',
    email: 'test@hitech.ac.ke',
    registrationNumber: 'HCA/STU/2026/001',
    fullName: 'Test User',
    primaryRole: 'STUDENT',
    accountStatus: 'ACTIVE',
    mustChangePassword: true,
    passwordChangedAt: null,
    emailVerified: false,
    emailVerifiedAt: null,
    emailVerificationRequired: true,
    requiresProfileCompletion: false,
    mfaEnabled: false,
    campusId: null,
    departmentId: null,
    sessionId: 'ses-1',
    destination: '/portal/student',
  };

  assert.equal(getPortalSecurityBlock(baseCtx)?.code, 'PASSWORD_CHANGE_REQUIRED');
  assert.equal(
    getPortalSecurityBlock({ ...baseCtx, mustChangePassword: false })?.code,
    'EMAIL_VERIFICATION_REQUIRED'
  );
  assert.equal(
    getPortalSecurityBlock({
      ...baseCtx,
      mustChangePassword: false,
      emailVerified: true,
      emailVerificationRequired: false,
    }),
    null
  );
});

test('ChangePasswordPage, VerifyEmailPage, ForgotPasswordPage, and ResetPasswordPage render cleanly without anti-patterns', () => {
  const pages = [
    renderToStaticMarkup(
      React.createElement(
        AuthProvider,
        null,
        React.createElement(ChangePasswordPage, {
          onNavigate: () => {},
          onNavigateHome: () => {},
        })
      )
    ),
    renderToStaticMarkup(
      React.createElement(
        AuthProvider,
        null,
        React.createElement(VerifyEmailPage, {
          onNavigate: () => {},
          onNavigateHome: () => {},
        })
      )
    ),
    renderToStaticMarkup(
      React.createElement(ForgotPasswordPage, { onBackToLogin: () => {} })
    ),
    renderToStaticMarkup(
      React.createElement(ResetPasswordPage, { onBackToLogin: () => {} })
    ),
  ];

  assert.match(pages[0], /Create your new password/);
  assert.match(pages[0], /At least 12 characters/);
  assert.match(pages[0], /Show passwords/);

  assert.match(pages[1], /Verify your email address/);
  assert.match(pages[1], /6-digit verification code/);
  assert.match(pages[1], /Resend verification/);

  assert.match(pages[3], /At least 12 characters/);

  for (const html of pages) {
    assert.equal(html.includes('animate-pulse'), false);
    assert.equal(/\sstyle="/i.test(html), false);
  }
});

test('Backend first-login password change, OTP hashing/expiry/lockout/cooldown, and security gate work end-to-end', async (t) => {
  if (!isPostgresConfigured()) {
    t.skip('Cloud SQL PostgreSQL is not configured in this environment.');
    return;
  }

  const suffix = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;
  const email = `security.flow.${suffix}@students.hitech.ac.ke`;
  const regNo = `HCA/STU/2026/SEC${suffix.slice(-5)}`;
  const tempPass = 'TempPass@2026!';
  const newPass = 'SecureCollege#2026!';
  createdTestEmails.push(email);

  const [createdUser] = await db
    .insert(users)
    .values({
      uid: `sec-test-${suffix}`,
      email,
      registrationNumber: regNo,
      fullName: 'Security Flow Candidate',
      primaryRole: 'STUDENT',
      accountStatus: 'ACTIVE',
      passwordHash: hashPasswordScrypt(tempPass),
      mustChangePassword: true,
      emailVerifiedAt: null,
      emailVerificationRequired: true,
      requiresProfileCompletion: false,
      campusId: 'cmp-nairobi',
      departmentId: 'dept-computing',
    })
    .returning();

  const rawSessionToken = `HTC-TEST-SES-${suffix}`;
  const sessionId = `ses-sec-${suffix}`;
  await db.insert(userSessions).values({
    id: sessionId,
    userId: createdUser.id,
    tokenHash: hashTokenSha256(rawSessionToken),
    deviceLabel: 'Test Runner',
    ipAddress: '127.0.0.1',
    userAgent: 'node:test',
    rememberMe: false,
    expiresAt: new Date(Date.now() + 3600_000),
  });

  // 1. Security gate blocks protected route while mustChangePassword=true
  {
    const { res, state } = createMockResponse();
    let calledNext = false;
    await enforceAccountSecurityGate(
      {
        path: '/student/fees',
        headers: { cookie: `hitech_portal_session=${rawSessionToken}` },
      } as unknown as Request,
      res,
      () => {
        calledNext = true;
      }
    );
    assert.equal(calledNext, false);
    assert.equal(state.statusCode, 403);
    assert.equal((state.body as { code?: string }).code, 'PASSWORD_CHANGE_REQUIRED');
  }

  // 2. Rejects reusing temporary password
  await assert.rejects(
    () => authService.changePassword(createdUser.id, sessionId, tempPass, tempPass),
    (err: unknown) => err instanceof AuthHttpError && err.statusCode === 400
  );

  // 3. Rejects wrong temporary password
  await assert.rejects(
    () => authService.changePassword(createdUser.id, sessionId, 'WrongTemp@2026!', newPass),
    (err: unknown) => err instanceof AuthHttpError && err.statusCode === 401
  );

  // Capture generated OTP strictly via test observer
  let capturedOtp = '';
  setEmailOtpObserverForTests(({ userId, code }) => {
    if (userId === createdUser.id) {
      capturedOtp = code;
    }
  });

  // 4. Successful first-login password change advances to VERIFY_EMAIL and dispatches hashed OTP
  const changeRes = await authService.changePassword(createdUser.id, sessionId, tempPass, newPass);
  assert.equal(changeRes.nextStep, 'VERIFY_EMAIL');
  assert.equal(changeRes.destination, '/portal/verify-email');
  assert.equal(changeRes.requiresEmailVerification, true);
  assert.match(capturedOtp, /^\d{6}$/);

  const [storedToken] = await db
    .select()
    .from(emailVerificationTokens)
    .where(eq(emailVerificationTokens.userId, createdUser.id))
    .orderBy(desc(emailVerificationTokens.createdAt))
    .limit(1);
  assert.ok(storedToken);
  assert.notEqual(storedToken.codeHash, capturedOtp);

  // 5. Security gate now returns EMAIL_VERIFICATION_REQUIRED
  {
    const { res, state } = createMockResponse();
    let calledNext = false;
    await enforceAccountSecurityGate(
      {
        path: '/student/fees',
        headers: { cookie: `hitech_portal_session=${rawSessionToken}` },
      } as unknown as Request,
      res,
      () => {
        calledNext = true;
      }
    );
    assert.equal(calledNext, false);
    assert.equal(state.statusCode, 403);
    assert.equal((state.body as { code?: string }).code, 'EMAIL_VERIFICATION_REQUIRED');
  }

  // 6. Resend cooldown blocks immediate resend (429)
  await assert.rejects(
    () => authService.sendEmailVerification(createdUser.id, undefined, { isResend: true }),
    (err: unknown) => err instanceof AuthHttpError && err.statusCode === 429
  );

  // 7. 5 wrong OTP attempts lock out token (429 OTP_ATTEMPTS_EXCEEDED)
  const wrongOtp = capturedOtp === '000000' ? '111111' : '000000';
  for (let i = 1; i <= 4; i += 1) {
    await assert.rejects(
      () => authService.verifyEmailOtp(createdUser.id, wrongOtp),
      (err: unknown) => err instanceof AuthHttpError && err.statusCode === 400 && err.code === 'OTP_INVALID'
    );
  }
  await assert.rejects(
    () => authService.verifyEmailOtp(createdUser.id, wrongOtp),
    (err: unknown) =>
      err instanceof AuthHttpError && err.statusCode === 429 && err.code === 'OTP_ATTEMPTS_EXCEEDED'
  );

  // 8. Expired OTP is rejected cleanly
  await db
    .update(emailVerificationTokens)
    .set({ createdAt: new Date(Date.now() - 120_000) })
    .where(eq(emailVerificationTokens.userId, createdUser.id));

  await db.insert(emailVerificationTokens).values({
    userId: createdUser.id,
    email,
    codeHash: hashEmailVerificationCode(createdUser.id, '123456'),
    createdAt: new Date(Date.now() - 660_000),
    expiresAt: new Date(Date.now() - 60_000),
  });
  await assert.rejects(
    () => authService.verifyEmailOtp(createdUser.id, '123456'),
    (err: unknown) =>
      err instanceof AuthHttpError && err.statusCode === 400 && err.code === 'OTP_EXPIRED'
  );

  // 9. Fresh OTP after cooldown elapses verifies email and unlocks dashboard access
  const freshSend = await authService.sendEmailVerification(createdUser.id, undefined, {
    isResend: false,
  });
  assert.equal(freshSend.email, email);
  assert.match(capturedOtp, /^\d{6}$/);

  const verifyRes = await authService.verifyEmailOtp(createdUser.id, capturedOtp);
  assert.equal(verifyRes.verified, true);
  assert.equal(verifyRes.destination, '/portal/student');

  // 10. Security gate now allows protected requests
  {
    const { res } = createMockResponse();
    let calledNext = false;
    await enforceAccountSecurityGate(
      {
        path: '/student/fees',
        headers: { cookie: `hitech_portal_session=${rawSessionToken}` },
      } as unknown as Request,
      res,
      () => {
        calledNext = true;
      }
    );
    assert.equal(calledNext, true);
  }

  // 11. Forgot password returns identical anti-enumeration response for existing & unknown emails
  const mockReq = { ip: '127.0.0.1', headers: {} } as unknown as Request;
  const knownRecovery = await authService.requestPasswordRecovery(mockReq, email);
  const unknownRecovery = await authService.requestPasswordRecovery(
    mockReq,
    `unknown.${suffix}@example.invalid`
  );
  assert.equal(knownRecovery.message, unknownRecovery.message);
});
```

---

## `tests/dmsCentral.test.ts`

```typescript
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import path from 'node:path';
import test, { after, beforeEach } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

registerHooks({
  load(url, context, nextLoad) {
    if (url.endsWith('.css')) {
      return { format: 'module', shortCircuit: true, source: 'export default {};' };
    }
    return nextLoad(url, context);
  },
});

function installMemoryStorage(): void {
  const store = new Map<string, string>();
  (globalThis as unknown as { localStorage: Storage }).localStorage = {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

installMemoryStorage();

const dbFilePath = path.join(process.cwd(), '.data', 'hitech-portal-db.json');
const hadExistingDbFile = fs.existsSync(dbFilePath);
const originalDbFileContents = hadExistingDbFile ? fs.readFileSync(dbFilePath, 'utf8') : null;

const { getDb, saveDb } = await import('../server/data/store.ts');
const {
  PRIVATE_DMS_STORAGE_ROOT,
  resolveSafeStoragePath,
  signDownloadToken,
  verifyDownloadToken,
} = await import('../server/modules/documents/documents.storage.ts');
const { STUDENT_DOCUMENT_PERMISSIONS } = await import(
  '../server/modules/documents/documents.permissions.ts'
);
const { DocumentAccessError, documentsService } = await import(
  '../server/modules/documents/documents.service.ts'
);
const { PortalShellProvider } = await import('../src/context/PortalShellContext.tsx');
const { default: UniversalDocumentUploader } = await import(
  '../src/modules/documents/UniversalDocumentUploader.tsx'
);
const { default: ModuleDocumentRepository } = await import(
  '../src/modules/documents/ModuleDocumentRepository.tsx'
);
const { default: DocumentUploadPage } = await import(
  '../src/modules/documents/DocumentUploadPage.tsx'
);
const { default: DocumentManagementPortal } = await import(
  '../src/modules/documents/DocumentManagementPortal.tsx'
);
const { default: StudentDmsWorkspace } = await import(
  '../src/modules/student/components/StudentDmsWorkspace.tsx'
);

import type { DocumentActor } from '../server/modules/documents/documents.policy.ts';

const createdStoragePaths: string[] = [];

function snapshotStorageFiles(): Set<string> {
  const files = new Set<string>();
  if (!fs.existsSync(PRIVATE_DMS_STORAGE_ROOT)) return files;
  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else files.add(full);
    }
  };
  walk(PRIVATE_DMS_STORAGE_ROOT);
  return files;
}

const initialStorageFiles = snapshotStorageFiles();

beforeEach(() => {
  globalThis.localStorage.clear();
});

after(() => {
  for (const rel of createdStoragePaths) {
    try {
      const abs = resolveSafeStoragePath(rel);
      if (fs.existsSync(abs)) fs.unlinkSync(abs);
    } catch {
      // Ignore cleanup errors
    }
  }
  if (fs.existsSync(PRIVATE_DMS_STORAGE_ROOT)) {
    const walkClean = (dir: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walkClean(full);
        else if (!initialStorageFiles.has(full)) fs.unlinkSync(full);
      }
    };
    walkClean(PRIVATE_DMS_STORAGE_ROOT);
  }
  if (hadExistingDbFile && originalDbFileContents !== null) {
    fs.writeFileSync(dbFilePath, originalDbFileContents, 'utf8');
  } else if (!hadExistingDbFile && fs.existsSync(dbFilePath)) {
    fs.unlinkSync(dbFilePath);
  }
});

function buildStaffActor(role: string): DocumentActor {
  const store = getDb();
  const matched = store.staffAccounts.find((s) => s.role === role);
  assert.ok(matched, `Expected seeded staff account for role ${role}`);
  return {
    id: matched.id,
    employeeNumber: matched.employeeNumber,
    fullName: matched.fullName,
    email: matched.email,
    role: matched.role,
    roleTitle: matched.roleTitle,
    departmentId: matched.departmentId,
    department: matched.department,
    campusId: matched.campusId,
    campus: matched.campus,
    permissions: matched.permissions,
    documentPermissions: matched.documentPermissions,
  };
}

function buildStudentActor(): DocumentActor & { registrationNumber: string } {
  return {
    id: 'stu-test-001',
    employeeNumber: 'HCA/2026/CS/0101',
    registrationNumber: 'HCA/2026/CS/0101',
    fullName: 'Amina Wanjiku',
    email: 'amina.wanjiku@student.hitech.ac.ke',
    role: 'STUDENT',
    roleTitle: 'Registered Student',
    departmentId: 'dept-computing',
    department: 'School of Computing & ICT',
    campusId: 'cmp-nairobi',
    campus: 'Nairobi Main Campus',
    permissions: [],
    documentPermissions: [...STUDENT_DOCUMENT_PERMISSIONS],
  };
}

function validPdfBase64(label = 'HI-TECH Valid PDF Payload'): string {
  return Buffer.from(`%PDF-1.4\n% ${label}\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF`, 'utf8').toString('base64');
}

function assertCleanMarkup(html: string, label: string): void {
  assert.equal(html.includes('animate-pulse'), false, `${label}: must not include animate-pulse`);
  assert.equal(/\sstyle="/i.test(html), false, `${label}: must not include inline style attributes`);
}

test('DMS security quarantine blocks double extensions, spoofed magic bytes, EICAR, scripts, and category size overruns', () => {
  const student = buildStudentActor();
  const admin = buildStaffActor('ADMIN');

  // 1. Double extension
  assert.throws(
    () =>
      documentsService.uploadDocument(student, {
        title: 'Double Ext Slip',
        category: 'FEE_STATEMENT',
        recipientLabel: 'Finance Office',
        fileName: 'slip.pdf.exe',
        mimeType: 'application/pdf',
        sizeBytes: 120,
        contentBase64: validPdfBase64(),
      }),
    (err: unknown) => err instanceof DocumentAccessError && err.statusCode === 422
  );

  // 2. Spoofed PDF with MZ PE executable header
  assert.throws(
    () =>
      documentsService.uploadDocument(student, {
        title: 'Spoofed EXE as PDF',
        category: 'FEE_STATEMENT',
        recipientLabel: 'Finance Office',
        fileName: 'receipt.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 64,
        contentBase64: Buffer.from('MZ\x90\x00ThisIsExecutable', 'latin1').toString('base64'),
      }),
    (err: unknown) => err instanceof DocumentAccessError && err.statusCode === 422
  );

  // 3. Spoofed PDF without %PDF- magic bytes
  assert.throws(
    () =>
      documentsService.uploadDocument(student, {
        title: 'Plain Text Disguised as PDF',
        category: 'FEE_STATEMENT',
        recipientLabel: 'Finance Office',
        fileName: 'fake.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 40,
        contentBase64: Buffer.from('Hello not a real PDF document', 'utf8').toString('base64'),
      }),
    (err: unknown) => err instanceof DocumentAccessError && err.statusCode === 422
  );

  // 4. EICAR test signature inside .txt
  const eicar = ['X5O!P%@AP[4\\PZX54(P^)7CC)7}$', 'EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*'].join('');
  assert.throws(
    () =>
      documentsService.uploadDocument(student, {
        title: 'EICAR Test File',
        category: 'ASSIGNMENT_SUBMISSION',
        recipientLabel: 'Course Lecturer',
        fileName: 'notes.txt',
        mimeType: 'text/plain',
        sizeBytes: eicar.length,
        contentBase64: Buffer.from(eicar, 'utf8').toString('base64'),
      }),
    (err: unknown) => err instanceof DocumentAccessError && err.statusCode === 422
  );

  // 5. Embedded <script> tag inside .txt
  assert.throws(
    () =>
      documentsService.uploadDocument(student, {
        title: 'XSS Payload File',
        category: 'ASSIGNMENT_SUBMISSION',
        recipientLabel: 'Course Lecturer',
        fileName: 'xss.txt',
        mimeType: 'text/plain',
        sizeBytes: 42,
        contentBase64: Buffer.from('hello <script>alert(1)</script>', 'utf8').toString('base64'),
      }),
    (err: unknown) => err instanceof DocumentAccessError && err.statusCode === 422
  );

  // Verify quarantine events logged
  const auditLogs = documentsService.listGlobalAuditLogs(admin);
  assert.ok(auditLogs.some((l) => l.action === 'DOCUMENT_QUARANTINED'));

  // 6. Per-category maxSizeMb enforcement
  const origFeeCap =
    documentsService.listCategories().find((c) => c.code === 'FEE_STATEMENT')?.maxSizeMb ?? 10;
  documentsService.updateCategoryConfig(admin, 'FEE_STATEMENT', { maxSizeMb: 1 });
  const oversized = Buffer.alloc(1024 * 1024 + 512, 0x41);
  Buffer.from('%PDF-1.4\n').copy(oversized, 0);
  assert.throws(
    () =>
      documentsService.uploadDocument(student, {
        title: 'Oversized Fee Slip',
        category: 'FEE_STATEMENT',
        recipientLabel: 'Finance Office',
        fileName: 'oversized.pdf',
        mimeType: 'application/pdf',
        sizeBytes: oversized.byteLength,
        contentBase64: oversized.toString('base64'),
      }),
    (err: unknown) => err instanceof DocumentAccessError && err.statusCode === 422
  );
  documentsService.updateCategoryConfig(admin, 'FEE_STATEMENT', { maxSizeMb: origFeeCap });
});

test('DMS enforces private storage outside public/, blocks path traversal, and verifies HMAC signed download URLs', () => {
  const lecturer = buildStaffActor('LECTURER');

  assert.throws(
    () => resolveSafeStoragePath('../../public/index.html'),
    /Path traversal rejected|escapes private DMS root/i
  );
  assert.equal(PRIVATE_DMS_STORAGE_ROOT.includes(`${path.sep}public`), false);

  const uploaded = documentsService.uploadDocument(lecturer, {
    title: 'OOP Lecture Handout',
    category: 'LEARNING_MATERIAL',
    confidentiality: 'INTERNAL',
    recipientLabel: 'Software Engineering Students',
    moduleKey: 'LECTURER',
    fileName: 'oop-week1.pdf',
    mimeType: 'application/pdf',
    sizeBytes: 128,
    contentBase64: validPdfBase64('OOP Lecture Handout Content'),
  });
  assert.ok(uploaded.document.storagePath);
  createdStoragePaths.push(uploaded.document.storagePath);

  const absStored = resolveSafeStoragePath(uploaded.document.storagePath);
  assert.ok(absStored.startsWith(PRIVATE_DMS_STORAGE_ROOT));
  assert.equal(fs.existsSync(absStored), true);

  // Issue signed URL and download
  const signed = documentsService.issueSignedDownloadUrl(lecturer, uploaded.document.id);
  assert.ok(signed.url.startsWith('/api/documents/download?token='));
  assert.ok(verifyDownloadToken(signed.token));

  const stream = documentsService.streamAuthorizedDownload(signed.token, lecturer);
  assert.ok(stream.buffer.toString('utf8').includes('OOP Lecture Handout Content'));

  // Audit trail records DOCUMENT_DOWNLOADED
  const detail = documentsService.getDocumentDetail(lecturer, uploaded.document.id);
  assert.ok(detail.auditLogs.some((a) => a.action === 'DOCUMENT_DOWNLOADED'));

  // Tampered & expired HMAC tokens are rejected
  const tamperedToken = `${signed.token}tamper`;
  assert.equal(verifyDownloadToken(tamperedToken), null);
  assert.throws(
    () => documentsService.streamAuthorizedDownload(tamperedToken, lecturer),
    (err: unknown) => err instanceof DocumentAccessError && err.statusCode === 403
  );

  // Manually craft expired token payload with invalid/past expiry
  const expiredB64 = Buffer.from(
    JSON.stringify({ docId: uploaded.document.id, userId: lecturer.id, exp: Date.now() - 5000 }),
    'utf8'
  ).toString('base64url');
  assert.equal(verifyDownloadToken(`${expiredB64}.bad`), null);

  // Valid helper with short TTL check
  const fresh = signDownloadToken({ docId: uploaded.document.id, userId: lecturer.id }, 60);
  assert.equal(verifyDownloadToken(fresh.token)?.docId, uploaded.document.id);
});

test('DMS enforces RBAC, unpublished exam isolation, Super Admin confidentiality restriction, and self-approval ban', () => {
  const student = buildStudentActor();
  const lecturer = buildStaffActor('LECTURER');
  const admin = buildStaffActor('ADMIN');
  const registrar = buildStaffActor('REGISTRAR');
  const hr = buildStaffActor('HR');
  const studentAffairs = buildStaffActor('STUDENT_AFFAIRS');
  const examsOfficer = buildStaffActor('EXAMINATIONS_OFFICER');

  // Student allowed upload
  const assignment = documentsService.uploadDocument(student, {
    title: 'Database Systems Assignment 1',
    category: 'ASSIGNMENT_SUBMISSION',
    recipientLabel: 'Database Systems Lecturer',
    moduleKey: 'STUDENT',
    fileName: 'db-assign1.pdf',
    mimeType: 'application/pdf',
    sizeBytes: 90,
    contentBase64: validPdfBase64('Student Assignment 1'),
  });
  if (assignment.document.storagePath) createdStoragePaths.push(assignment.document.storagePath);

  // Student blocked from restricted staff/exam categories
  assert.throws(
    () =>
      documentsService.uploadDocument(student, {
        title: 'Unauthorized Exam Paper Upload',
        category: 'EXAM_SCHEDULE',
        recipientLabel: 'Examinations Office',
        fileName: 'exam.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 90,
        contentBase64: validPdfBase64(),
      }),
    (err: unknown) => err instanceof DocumentAccessError && err.statusCode === 403
  );
  assert.throws(
    () =>
      documentsService.uploadDocument(student, {
        title: 'Unauthorized HR Upload',
        category: 'EMPLOYMENT_CONTRACT',
        recipientLabel: 'HR Office',
        fileName: 'contract.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 90,
        contentBase64: validPdfBase64(),
      }),
    (err: unknown) => err instanceof DocumentAccessError && err.statusCode === 403
  );

  // Unpublished exam isolation
  const examPaper = documentsService.uploadDocument(examsOfficer, {
    title: 'CS302 Final Examination Paper (Draft)',
    category: 'EXAM_SCHEDULE',
    confidentiality: 'RESTRICTED',
    recipientLabel: 'Examinations Board',
    moduleKey: 'EXAMINATION',
    fileName: 'cs302-final.pdf',
    mimeType: 'application/pdf',
    sizeBytes: 100,
    contentBase64: validPdfBase64('CONFIDENTIAL EXAM PAPER'),
  });
  if (examPaper.document.storagePath) createdStoragePaths.push(examPaper.document.storagePath);

  assert.throws(
    () => documentsService.getDocumentDetail(student, examPaper.document.id),
    (err: unknown) => err instanceof DocumentAccessError && err.statusCode === 403
  );
  assert.throws(
    () => documentsService.issueSignedDownloadUrl(student, examPaper.document.id),
    (err: unknown) => err instanceof DocumentAccessError && err.statusCode === 403
  );
  const studentListing = documentsService.listDocuments(student, { pageSize: 100 });
  assert.equal(
    studentListing.items.some((d) => d.id === examPaper.document.id),
    false
  );

  // Confidential Welfare, Medical Absence, and HR Contracts blocked from Super Admin (ADMIN)
  const welfareDoc = documentsService.uploadDocument(student, {
    title: 'Confidential Counselling Referral',
    category: 'STUDENT_WELFARE_CONFIDENTIAL',
    confidentiality: 'RESTRICTED',
    recipientLabel: 'Student Affairs & Welfare',
    moduleKey: 'STUDENT',
    fileName: 'welfare-note.pdf',
    mimeType: 'application/pdf',
    sizeBytes: 90,
    contentBase64: validPdfBase64('Welfare Note'),
  });
  if (welfareDoc.document.storagePath) createdStoragePaths.push(welfareDoc.document.storagePath);

  const medicalDoc = documentsService.uploadDocument(student, {
    title: 'Clinical Medical Sick-Off Note',
    category: 'ABSENCE_EXPLANATION',
    confidentiality: 'RESTRICTED',
    recipientLabel: 'Academic Registrar',
    moduleKey: 'STUDENT',
    fileName: 'medical-note.pdf',
    mimeType: 'application/pdf',
    sizeBytes: 90,
    contentBase64: validPdfBase64('Medical Note'),
  });
  if (medicalDoc.document.storagePath) createdStoragePaths.push(medicalDoc.document.storagePath);

  const hrContract = documentsService.uploadDocument(hr, {
    title: 'Confidential Lecturer Employment Contract',
    category: 'EMPLOYMENT_CONTRACT',
    confidentiality: 'RESTRICTED',
    recipientLabel: 'Human Resources Registry',
    moduleKey: 'HR',
    fileName: 'lecturer-contract.pdf',
    mimeType: 'application/pdf',
    sizeBytes: 90,
    contentBase64: validPdfBase64('HR Contract'),
  });
  if (hrContract.document.storagePath) createdStoragePaths.push(hrContract.document.storagePath);

  for (const restrictedId of [
    welfareDoc.document.id,
    medicalDoc.document.id,
    hrContract.document.id,
    examPaper.document.id,
  ]) {
    assert.throws(
      () => documentsService.getDocumentDetail(admin, restrictedId),
      (err: unknown) => err instanceof DocumentAccessError && err.statusCode === 403,
      `ADMIN must not bypass confidential boundary for ${restrictedId}`
    );
  }

  // Domain-authorized offices CAN inspect their domain's confidential record
  assert.equal(
    documentsService.getDocumentDetail(studentAffairs, welfareDoc.document.id).document.id,
    welfareDoc.document.id
  );
  assert.equal(
    documentsService.getDocumentDetail(registrar, medicalDoc.document.id).document.id,
    medicalDoc.document.id
  );
  assert.equal(
    documentsService.getDocumentDetail(hr, hrContract.document.id).document.id,
    hrContract.document.id
  );

  // ADMIN CAN manage system configuration & run backup integrity check
  const backupReport = documentsService.runBackupIntegrityCheck(admin);
  assert.equal(backupReport.status, 'HEALTHY');
  assert.ok(backupReport.verifiedChecksums >= 1);

  // Self-approval ban enforced
  const lessonPlan = documentsService.uploadDocument(lecturer, {
    title: 'Week 4 Lesson Plan',
    category: 'LESSON_PLAN',
    recipientLabel: 'Head of Department',
    moduleKey: 'LECTURER',
    fileName: 'week4-plan.pdf',
    mimeType: 'application/pdf',
    sizeBytes: 90,
    contentBase64: validPdfBase64('Lesson Plan'),
    submitNow: true,
  });
  if (lessonPlan.document.storagePath) createdStoragePaths.push(lessonPlan.document.storagePath);

  assert.throws(
    () => documentsService.approveDocument(lecturer, lessonPlan.document.id, 'Self approve'),
    (err: unknown) => err instanceof DocumentAccessError && err.statusCode === 403
  );
});

test('Absence workflow bridge updates studentAbsenceCases to DOCUMENT_SUBMITTED and logs absenceEvidence', () => {
  const student = buildStudentActor();
  const db = getDb();
  const caseId = `abscase-dms-${Date.now()}`;
  const now = new Date().toISOString();

  db.studentAbsenceCases.unshift({
    id: caseId,
    attendanceSessionId: 'attses-dms-test',
    attendanceRecordId: 'attrec-dms-test',
    lessonDeliveryId: null,
    studentRegNo: student.registrationNumber,
    studentName: student.fullName,
    departmentId: 'dept-computing',
    departmentName: 'School of Computing & ICT',
    courseName: 'Diploma in ICT',
    unitCode: 'CS-301',
    unitTitle: 'Distributed Systems',
    classGroupId: 'cg-dict-2026',
    lecturerId: 'stf-lect-001',
    lecturerName: 'Eng. Peter Kamau',
    absenceDate: now.slice(0, 10),
    consecutiveAbsenceCount: 3,
    unitAbsenceCount: 3,
    termAbsenceCount: 4,
    status: 'AWAITING_EXPLANATION',
    escalationLevel: 'NONE',
    assignedReviewerRole: 'HOD',
    createdAt: now,
    updatedAt: now,
  });
  saveDb(db);

  const uploaded = documentsService.uploadDocument(student, {
    title: 'Hospital Outpatient Medical Note',
    category: 'ABSENCE_EXPLANATION',
    confidentiality: 'RESTRICTED',
    recipientLabel: 'Academic Registrar',
    moduleKey: 'STUDENT',
    relatedEntityType: 'ABSENCE_CASE',
    relatedEntityId: caseId,
    fileName: 'hospital-note.pdf',
    mimeType: 'application/pdf',
    sizeBytes: 110,
    contentBase64: validPdfBase64('Outpatient Certificate'),
  });
  if (uploaded.document.storagePath) createdStoragePaths.push(uploaded.document.storagePath);

  const updatedDb = getDb();
  const updatedCase = updatedDb.studentAbsenceCases.find((c) => c.id === caseId);
  assert.ok(updatedCase);
  assert.equal(updatedCase.status, 'DOCUMENT_SUBMITTED');

  const evidence = updatedDb.absenceEvidence.find((e) => e.absenceCaseId === caseId);
  assert.ok(evidence);
  assert.equal(evidence.fileName, 'hospital-note.pdf');
  assert.equal(evidence.isConfidentialMedical, true);
});

test('SSR and static source hygiene for unified DMS components', () => {
  const filesToInspect = [
    'src/modules/documents/UniversalDocumentUploader.tsx',
    'src/modules/documents/ModuleDocumentRepository.tsx',
    'src/modules/documents/DocumentUploadPage.tsx',
    'src/modules/documents/DocumentManagementPortal.tsx',
    'src/modules/student/components/StudentDmsWorkspace.tsx',
  ];

  for (const rel of filesToInspect) {
    const src = fs.readFileSync(path.join(process.cwd(), rel), 'utf8');
    assert.equal(src.includes('animate-pulse'), false, `${rel} must not contain animate-pulse`);
    assert.equal(/\sstyle=\{/.test(src) || /\sstyle="/.test(src), false, `${rel} must not contain inline styles`);
    assert.equal(src.includes('window.alert'), false, `${rel} must not call window.alert`);
    assert.equal(src.includes('window.confirm'), false, `${rel} must not call window.confirm`);
    assert.equal(src.includes('window.open'), false, `${rel} must not call window.open`);
  }

  const uploaderHtml = renderToStaticMarkup(
    React.createElement(UniversalDocumentUploader, {
      moduleKey: 'STUDENT',
      isStudent: true,
    })
  );
  assert.ok(uploaderHtml.includes('Upload Institutional Document'));
  assertCleanMarkup(uploaderHtml, 'UniversalDocumentUploader');

  const repoHtml = renderToStaticMarkup(
    React.createElement(ModuleDocumentRepository, {
      moduleKey: 'ALL',
      title: 'Document Repository',
      description: 'Centralised institutional document vault',
      isStudentView: true,
    })
  );
  assert.ok(repoHtml.includes('Document Repository'));
  assertCleanMarkup(repoHtml, 'ModuleDocumentRepository');

  const uploadPageHtml = renderToStaticMarkup(
    React.createElement(DocumentUploadPage, {
      onUploaded: () => {},
      onCancel: () => {},
    })
  );
  assert.ok(uploadPageHtml.includes('Upload Institutional Document'));
  assertCleanMarkup(uploadPageHtml, 'DocumentUploadPage');

  const studentWorkspaceHtml = renderToStaticMarkup(
    React.createElement(StudentDmsWorkspace, {
      onNotify: () => {},
    })
  );
  assert.ok(studentWorkspaceHtml.includes('My Central Document Vault'));
  assertCleanMarkup(studentWorkspaceHtml, 'StudentDmsWorkspace');

  const adminUser = buildStaffActor('ADMIN');
  const hubHtml = renderToStaticMarkup(
    React.createElement(PortalShellProvider, {
      currentRole: 'staff',
      children: React.createElement(DocumentManagementPortal, {
        user: adminUser as unknown as Parameters<typeof DocumentManagementPortal>[0]['user'],
        initialTab: 'config',
      }),
    })
  );
  assert.ok(hubHtml.includes('Document Management'));
  assertCleanMarkup(hubHtml, 'DocumentManagementPortal');
});
```

---

## `tests/eventsSystem.test.ts`

```typescript
import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { getDb, saveDb, type PortalDatabase } from '../server/data/store.ts';
import {
  ROLE_TO_STAFF_PERMISSIONS,
  STAFF_PERMISSIONS,
} from '../server/modules/staff/staff.permissions.ts';
import {
  EventsHttpError,
  eventsService,
  type EventsActor,
} from '../server/modules/events/events.service.ts';
import { STAFF_ACCOUNTS } from '../src/config/staff-navigation.ts';
import EventsPage from '../src/website/events/EventsPage.tsx';
import EventDetailPage from '../src/website/events/EventDetailPage.tsx';
import EventRegistrationPage from '../src/website/events/EventRegistrationPage.tsx';
import EventRegistrationConfirmationPage from '../src/website/events/EventRegistrationConfirmationPage.tsx';
import PublicEventCalendarPage from '../src/website/events/PublicEventCalendarPage.tsx';
import PublicTicketVerifyPage from '../src/website/events/PublicTicketVerifyPage.tsx';
import GraduationPage from '../src/website/events/GraduationPage.tsx';
import StaffEventsWorkspace from '../src/modules/staff/events/StaffEventsWorkspace.tsx';
import StudentEventsPanel from '../src/modules/student/components/StudentEventsPanel.tsx';
import {
  ApprovalsDashboardPanel,
  CommunicationsDashboardPanel,
  CoordinatorDashboardPanel,
  ProgrammeSpeakersPanel,
  StaffEventsCalendarPanel,
} from '../src/modules/staff/events/StaffEventsExtendedDashboards.tsx';

let dbSnapshot: PortalDatabase | null = null;

test.before(() => {
  const db = getDb();
  dbSnapshot = structuredClone(db);
  const today = new Date().toISOString().slice(0, 10);
  const futureIso = new Date(Date.now() + 14 * 86400000).toISOString();
  const futureDate = futureIso.slice(0, 10);

  const clinic = db.collegeEvents.find((e) => e.id === 'evt-cyber-career-clinic');
  if (clinic) {
    clinic.eventDate = today;
    clinic.endDate = today;
    clinic.registrationDeadline = `${today}T23:59:00.000Z`;
  }

  for (const futureId of ['evt-ai-symposium-2026', 'evt-graduation-2026']) {
    const evt = db.collegeEvents.find((e) => e.id === futureId);
    if (evt) {
      evt.eventDate = futureDate;
      evt.endDate = futureDate;
      evt.registrationDeadline = futureIso;
    }
  }

  saveDb(db);
});

test.after(() => {
  if (dbSnapshot) {
    saveDb(dbSnapshot);
  }
});

const COMMS_ACTOR: EventsActor = {
  id: 'usr-comms-001',
  fullName: 'N. Muthoni',
  role: 'COMMUNICATIONS_OFFICER',
  permissions: [...ROLE_TO_STAFF_PERMISSIONS.COMMUNICATIONS_OFFICER],
};

const PRINCIPAL_ACTOR: EventsActor = {
  id: 'usr-principal-001',
  fullName: 'Dr. Samuel Karanja',
  role: 'PRINCIPAL',
  permissions: [...ROLE_TO_STAFF_PERMISSIONS.PRINCIPAL],
};

const RECEPTIONIST_ACTOR: EventsActor = {
  id: 'usr-rec-001',
  fullName: 'S. Akinyi',
  role: 'RECEPTIONIST',
  permissions: [...ROLE_TO_STAFF_PERMISSIONS.RECEPTIONIST],
};

test('Public events listing excludes unpublished drafts & supports filtering', () => {
  const allPublic = eventsService.listPublicEvents();
  assert.ok(allPublic.length >= 5, 'Should return seeded published events');
  assert.equal(
    allPublic.some((e) => e.id === 'evt-alumni-founders-draft'),
    false,
    'Unpublished PENDING_APPROVAL event must never leak to public list'
  );

  const onlineOnly = eventsService.listPublicEvents({ mode: 'ONLINE' });
  assert.ok(onlineOnly.length >= 1);
  assert.ok(onlineOnly.every((e) => e.mode === 'ONLINE'));

  const paidOnly = eventsService.listPublicEvents({ feeFilter: 'PAID' });
  assert.ok(paidOnly.length >= 1);
  assert.ok(paidOnly.every((e) => e.isPaid && e.feeAmount > 0));

  const todayOnly = eventsService.listPublicEvents({ dateFilter: 'TODAY' });
  assert.ok(todayOnly.some((e) => e.id === 'evt-cyber-career-clinic'));
});

test('Public registration validates duplicates, restricted audience, token security, and waitlist promotion', () => {
  // Duplicate email rejection
  assert.throws(
    () =>
      eventsService.registerForPublicEvent('evt-ai-symposium-2026', {
        fullName: 'Duplicate User',
        email: 'amina.wanjiku@student.hitech.ac.ke',
        phone: '+254711000222',
        participantCategory: 'Student',
        attendanceMode: 'PHYSICAL',
        consentAccepted: true,
      }),
    (err: unknown) => err instanceof EventsHttpError && err.statusCode === 409
  );

  // Restricted STUDENTS_ONLY rejection without valid HCA/STU number
  assert.throws(
    () =>
      eventsService.registerForPublicEvent('evt-graduation-2026', {
        fullName: 'Outside Visitor',
        email: 'outside.visitor@example.com',
        phone: '+254711000333',
        participantCategory: 'General Public',
        studentOrStaffNumber: '',
        attendanceMode: 'PHYSICAL',
        consentAccepted: true,
      }),
    (err: unknown) => err instanceof EventsHttpError && err.statusCode === 403
  );

  // Create tiny 1-seat event, approve + publish, test capacity -> waitlist -> auto promotion on cancel
  const futureDate = new Date(Date.now() + 20 * 86400000).toISOString().slice(0, 10);
  const created = eventsService.createStaffEvent(COMMS_ACTOR, {
    title: 'Small Capacity Robotics Lab Clinic',
    category: 'Workshop & Training',
    shortDescription: 'Intensive 1-seat test lab',
    fullDescription: 'Hands-on test clinic',
    eventDate: futureDate,
    startTime: '10:00 AM',
    endTime: '12:00 PM',
    venue: 'Lab R1',
    mode: 'PHYSICAL',
    capacity: 1,
    allowWaitlist: true,
    allowSelfCancel: true,
    requiresApproval: false,
    registrationDeadline: `${futureDate}T09:00:00.000Z`,
  });

  // Separation of duties check: creator cannot self-approve
  assert.throws(
    () => eventsService.approveEvent(COMMS_ACTOR, created.id),
    (err: unknown) => err instanceof EventsHttpError && err.statusCode === 403
  );

  eventsService.submitEvent(COMMS_ACTOR, created.id);
  eventsService.approveEvent(PRINCIPAL_ACTOR, created.id);
  eventsService.publishEvent(COMMS_ACTOR, created.id);

  // Register first seat -> CONFIRMED
  const reg1 = eventsService.registerForPublicEvent(created.id, {
    fullName: 'First Seat',
    email: 'first.seat@example.com',
    phone: '+254701001001',
    participantCategory: 'Student',
    attendanceMode: 'PHYSICAL',
    consentAccepted: true,
  });
  assert.equal(reg1.registration.status, 'CONFIRMED');
  assert.match(reg1.registration.registrationNumber, /^HTE-EVT-\d{4}-\d{4}$/);
  assert.match(reg1.registration.qrToken, /^HTE-QR-/);

  // Token security check
  assert.throws(
    () => eventsService.getPublicRegistrationByToken(reg1.registration.id, ''),
    (err: unknown) => err instanceof EventsHttpError && err.statusCode === 401
  );
  assert.throws(
    () => eventsService.getPublicRegistrationByToken(reg1.registration.id, 'WRONG-TOKEN'),
    (err: unknown) => err instanceof EventsHttpError && err.statusCode === 403
  );
  const loadedTicket = eventsService.getPublicRegistrationByToken(
    reg1.registration.id,
    reg1.lookupToken
  );
  assert.equal(loadedTicket.registrationNumber, reg1.registration.registrationNumber);

  // Second registration hits capacity -> WAITLISTED
  const reg2 = eventsService.registerForPublicEvent(created.id, {
    fullName: 'Second Seat Waitlist',
    email: 'second.seat@example.com',
    phone: '+254701001002',
    participantCategory: 'Student',
    attendanceMode: 'PHYSICAL',
    consentAccepted: true,
  });
  assert.equal(reg2.registration.status, 'WAITLISTED');

  // Cancel first registration -> second registration automatically promoted to CONFIRMED
  const cancelRes = eventsService.cancelPublicRegistration(
    reg1.registration.id,
    reg1.lookupToken,
    'Unable to attend'
  );
  assert.equal(cancelRes.ticket.status, 'CANCELLED');
  assert.equal(cancelRes.promotedRegistrationNumber, reg2.registration.registrationNumber);

  const promotedTicket = eventsService.getPublicRegistrationByToken(
    reg2.registration.id,
    reg2.lookupToken
  );
  assert.equal(promotedTicket.status, 'CONFIRMED');

  // Check-In via QR token works once and blocks duplicate check-in
  const checkIn = eventsService.checkInParticipant(RECEPTIONIST_ACTOR, {
    qrToken: reg2.registration.qrToken,
    eventId: created.id,
  });
  assert.equal(checkIn.registration.checkedIn, true);

  assert.throws(
    () =>
      eventsService.checkInParticipant(RECEPTIONIST_ACTOR, {
        qrToken: reg2.registration.qrToken,
        eventId: created.id,
      }),
    (err: unknown) => err instanceof EventsHttpError && err.statusCode === 409
  );
});

test('CSV export neutralizes spreadsheet formula injection', () => {
  const created = eventsService.createStaffEvent(COMMS_ACTOR, {
    title: 'CSV Safety Audit Event',
    category: 'Seminar',
    shortDescription: 'CSV check',
    fullDescription: 'CSV check',
    eventDate: new Date(Date.now() + 25 * 86400000).toISOString().slice(0, 10),
    startTime: '09:00 AM',
    endTime: '11:00 AM',
    venue: 'Hall B',
    mode: 'PHYSICAL',
    capacity: 20,
    registrationDeadline: new Date(Date.now() + 24 * 86400000).toISOString(),
  });
  eventsService.approveEvent(PRINCIPAL_ACTOR, created.id);
  eventsService.publishEvent(COMMS_ACTOR, created.id);

  eventsService.registerForPublicEvent(created.id, {
    fullName: '=cmd|"/C calc"!A0',
    email: 'formula.safe@example.com',
    phone: '+254712999888',
    participantCategory: 'General Public',
    attendanceMode: 'PHYSICAL',
    consentAccepted: true,
  });

  const { csv } = eventsService.exportEventRegistrationsCsv(created.id);
  assert.ok(csv.includes("'=cmd|"), 'CSV must prefix dangerous leading formula characters');
});

test('RBAC role assignments & SSR UI rendering contain zero animate-pulse or inline styles', () => {
  assert.ok(ROLE_TO_STAFF_PERMISSIONS.COMMUNICATIONS_OFFICER.includes(STAFF_PERMISSIONS.EVENT_PUBLISH));
  assert.ok(!ROLE_TO_STAFF_PERMISSIONS.COMMUNICATIONS_OFFICER.includes(STAFF_PERMISSIONS.EVENT_APPROVE));
  assert.ok(ROLE_TO_STAFF_PERMISSIONS.RECEPTIONIST.includes(STAFF_PERMISSIONS.EVENT_CHECKIN));
  assert.ok(!ROLE_TO_STAFF_PERMISSIONS.RECEPTIONIST.includes(STAFF_PERMISSIONS.EVENT_PUBLISH));

  const renders = [
    renderToStaticMarkup(
      React.createElement(EventsPage, {
        onSelectEvent: () => {},
        onRegisterEvent: () => {},
      })
    ),
    renderToStaticMarkup(
      React.createElement(EventDetailPage, {
        slug: 'hi-tech-innovation-ai-symposium-2026',
        onBackToEvents: () => {},
        onRegisterEvent: () => {},
      })
    ),
    renderToStaticMarkup(
      React.createElement(EventRegistrationPage, {
        eventId: 'evt-ai-symposium-2026',
        onBackToEvent: () => {},
        onBackToEvents: () => {},
        onRegistrationSuccess: () => {},
      })
    ),
    renderToStaticMarkup(
      React.createElement(EventRegistrationConfirmationPage, {
        registrationId: 'ereg-seed-001',
        initialToken: 'HTE-TKT-DEMO-0001',
        onBackToEvents: () => {},
        onSelectEvent: () => {},
      })
    ),
    renderToStaticMarkup(
      React.createElement(StaffEventsWorkspace, {
        user: STAFF_ACCOUNTS.COMMUNICATIONS_OFFICER,
      })
    ),
    renderToStaticMarkup(
      React.createElement(PublicEventCalendarPage, {
        onBackToEvents: () => {},
        onSelectEvent: () => {},
        onRegisterEvent: () => {},
      })
    ),
    renderToStaticMarkup(
      React.createElement(PublicTicketVerifyPage, {
        onBackToEvents: () => {},
      })
    ),
    renderToStaticMarkup(
      React.createElement(GraduationPage, {
        onBackToEvents: () => {},
        onRegisterEvent: () => {},
        onOpenCalendar: () => {},
        onOpenVerifyTicket: () => {},
        onOpenNews: () => {},
      })
    ),
    renderToStaticMarkup(
      React.createElement(StudentEventsPanel, {
        studentName: 'Amina Wanjiku',
        registrationNumber: 'HCA/STU/2026/001',
      })
    ),
    renderToStaticMarkup(
      React.createElement(CoordinatorDashboardPanel, {
        user: STAFF_ACCOUNTS.COMMUNICATIONS_OFFICER,
        events: eventsService.listPublicEvents(),
        canEdit: true,
        onEditEvent: () => {},
        onSelectWorkspaceTab: () => {},
        onOpenWizard: () => {},
      })
    ),
    renderToStaticMarkup(
      React.createElement(ApprovalsDashboardPanel, {
        user: STAFF_ACCOUNTS.PRINCIPAL,
        events: eventsService.getStaffEventsDashboard().events,
        auditLogs: [],
        canApprove: true,
        canEdit: true,
        onReload: async () => {},
        onEditEvent: () => {},
        onNotify: () => {},
      })
    ),
    renderToStaticMarkup(
      React.createElement(StaffEventsCalendarPanel, {
        events: eventsService.listPublicEvents(),
        onSelectEvent: () => {},
      })
    ),
    renderToStaticMarkup(
      React.createElement(ProgrammeSpeakersPanel, {
        eventId: 'evt-ai-symposium-2026',
        eventTitle: 'HI-TECH Innovation & Applied AI Symposium 2026',
        schedules: [],
        speakers: [],
        canEdit: true,
        onReload: async () => {},
        onNotify: () => {},
      })
    ),
    renderToStaticMarkup(
      React.createElement(CommunicationsDashboardPanel, {
        eventId: 'evt-ai-symposium-2026',
        eventTitle: 'HI-TECH Innovation & Applied AI Symposium 2026',
        notifications: [],
        onReload: async () => {},
        onNotify: () => {},
      })
    ),
  ];

  for (const html of renders) {
    assert.ok(html.length > 50, 'Rendered HTML should be non-empty');
    assert.equal(html.includes('animate-pulse'), false, 'Forbidden animate-pulse found in SSR HTML');
    assert.equal(html.includes('style="'), false, 'Forbidden inline style found in SSR HTML');
  }
});

test('Public .ics calendar export, ticket verification, feedback & student portal passes work end-to-end', () => {
  const icsRes = eventsService.generateEventIcsCalendar('hi-tech-innovation-ai-symposium-2026');
  assert.ok(icsRes.ics.includes('BEGIN:VCALENDAR'));
  assert.ok(icsRes.ics.includes('BEGIN:VEVENT'));

  const studentPortal = eventsService.listStudentPortalEventsAndTickets(
    'amina.wanjiku@student.hitech.ac.ke'
  );
  assert.ok(studentPortal.upcomingEvents.length >= 1);
  assert.ok(studentPortal.myRegistrations.length >= 1);

  const firstPass = studentPortal.myRegistrations[0];
  const verifiedTicket = eventsService.verifyPublicTicketOrCertificate(firstPass.qrToken);
  assert.equal(verifiedTicket.kind, 'TICKET');

  const fb = eventsService.submitPublicFeedback('evt-ai-symposium-2026', {
    respondentName: 'Amina Wanjiku',
    registrationNumber: firstPass.registrationNumber,
    overallRating: 5,
    recommendNps: 10,
    comments: 'Outstanding technical clinics and speakers!',
  });
  assert.equal(fb.overallRating, 5);
});
```

---

## `tests/feesMpesa.test.ts`

```typescript
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test, { after, beforeEach } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

function installMemoryStorage(): void {
  const store = new Map<string, string>();
  (globalThis as unknown as { localStorage: Storage }).localStorage = {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

installMemoryStorage();

const dbFilePath = path.join(process.cwd(), '.data', 'hitech-portal-db.json');
const hadExistingDbFile = fs.existsSync(dbFilePath);
const originalDbFileContents = hadExistingDbFile ? fs.readFileSync(dbFilePath, 'utf8') : null;

const { getDb, saveDb } = await import('../server/data/store.ts');
const { createFinanceModuleSeed } = await import('../server/modules/finance/finance.seed.ts');
const { financeService } = await import('../server/modules/finance/finance.service.ts');
const {
  normalizeKenyanPhoneNumber,
  generateDarajaTimestamp,
  generateDarajaPassword,
  extractCallbackMetadata,
} = await import('../server/modules/finance/mpesa/mpesa.utils.ts');
const { FinanceHttpError } = await import('../server/modules/finance/mpesa/mpesa.validation.ts');

const {
  resolveStudentSectionFromPath,
  STUDENT_SECTION_PATHS,
} = await import('../src/services/studentPortalService.ts');
const { default: StudentSidebar, STUDENT_FEES_SUBMENU_ITEMS } = await import(
  '../src/modules/student/components/StudentSidebar.tsx'
);
const { default: StudentFeesDashboard } = await import(
  '../src/modules/student/fees/pages/StudentFeesDashboard.tsx'
);
const { default: FeeStatementPage } = await import(
  '../src/modules/student/fees/pages/FeeStatementPage.tsx'
);
const { default: FeePaymentPage } = await import(
  '../src/modules/student/fees/pages/FeePaymentPage.tsx'
);
const { default: PaymentHistoryPage } = await import(
  '../src/modules/student/fees/pages/PaymentHistoryPage.tsx'
);
const { default: ReceiptsPage } = await import(
  '../src/modules/student/fees/pages/ReceiptsPage.tsx'
);
const { default: FeeStructurePage } = await import(
  '../src/modules/student/fees/pages/FeeStructurePage.tsx'
);
const { default: PaymentPlansPage } = await import(
  '../src/modules/student/fees/pages/PaymentPlansPage.tsx'
);
const { default: FinancialClearancePage } = await import(
  '../src/modules/student/fees/pages/FinancialClearancePage.tsx'
);
const { default: RefundRequestsPage } = await import(
  '../src/modules/student/fees/pages/RefundRequestsPage.tsx'
);
const { default: FinancePortal } = await import(
  '../src/modules/finance/FinancePortal.tsx'
);
const { ToastProvider } = await import('../src/shared/components/toast/ToastProvider.tsx');
const { AutoSaveToast } = await import('../src/shared/components/auto-save/AutoSaveToast.tsx');

function resetFinanceSlice(): void {
  const db = getDb();
  const seed = createFinanceModuleSeed();
  db.financeStudentAccounts = seed.financeStudentAccounts;
  db.financeLedgerCharges = seed.financeLedgerCharges;
  db.financePayments = seed.financePayments;
  db.mpesaTransactions = seed.mpesaTransactions;
  db.financeReceipts = seed.financeReceipts;
  db.financeFeeStructures = seed.financeFeeStructures;
  db.financePaymentPlans = seed.financePaymentPlans;
  db.financeClearances = seed.financeClearances;
  db.financeRefundRequests = seed.financeRefundRequests;
  db.financeAuditLogs = seed.financeAuditLogs;
  saveDb(db);
}

beforeEach(() => {
  globalThis.localStorage.clear();
  resetFinanceSlice();
});

after(() => {
  if (hadExistingDbFile && originalDbFileContents !== null) {
    fs.writeFileSync(dbFilePath, originalDbFileContents, 'utf8');
  } else if (!hadExistingDbFile && fs.existsSync(dbFilePath)) {
    fs.unlinkSync(dbFilePath);
  }
});

function assertNoAntiPatterns(html: string, context: string): void {
  assert.equal(html.includes('animate-pulse'), false, `${context}: must not contain animate-pulse`);
  assert.equal(/\sstyle="/i.test(html), false, `${context}: must not contain inline style attributes`);
}

test('M-Pesa Daraja utils validate Kenyan phone numbers, generate base64 password, and parse callback metadata', () => {
  assert.equal(normalizeKenyanPhoneNumber('0712345678'), '254712345678');
  assert.equal(normalizeKenyanPhoneNumber('+254712345678'), '254712345678');
  assert.equal(normalizeKenyanPhoneNumber('254112345678'), '254112345678');
  assert.equal(normalizeKenyanPhoneNumber('0800123456'), null);

  const ts = generateDarajaTimestamp(new Date('2026-11-23T08:30:15Z'));
  assert.match(ts, /^\d{14}$/);
  const pwd = generateDarajaPassword('174379', 'samplepasskey', ts);
  assert.equal(Buffer.from(pwd, 'base64').toString('utf8'), `174379samplepasskey${ts}`);

  const meta = extractCallbackMetadata([
    { Name: 'Amount', Value: 5000 },
    { Name: 'MpesaReceiptNumber', Value: 'NLJ7RT61SV' },
    { Name: 'TransactionDate', Value: 20261123083100 },
    { Name: 'PhoneNumber', Value: 254712345678 },
  ]);
  assert.equal(meta.amount, 5000);
  assert.equal(meta.mpesaReceiptNumber, 'NLJ7RT61SV');
  assert.equal(meta.phoneNumber, '254712345678');
});

test('financeService calculates balances accurately, enforces STK idempotency & no double-credit callbacks, and checks student ownership', async () => {
  const identity = {
    studentId: 'stu-sample-001',
    studentRegNo: 'HCA/STU/2026/001',
    studentName: 'Amina Wanjiku',
  };

  const overview = financeService.getStudentOverview(identity);
  assert.equal(overview.totalFees, 45000);
  assert.equal(overview.totalPaid, 30000);
  assert.equal(overview.outstandingBalance, 15000);
  assert.equal(overview.nextInstalment, 5000);
  assert.equal(overview.progressPercent, 67);

  // Overpayment above balance is rejected with 400
  await assert.rejects(
    () =>
      financeService.initiateMpesaStkPush(
        identity,
        { phoneNumber: '0712345678', amount: 25000 },
        'idem-overpay'
      ),
    (err: unknown) => err instanceof FinanceHttpError && err.statusCode === 400
  );

  // Valid STK push creates PENDING transaction + returns same session on duplicate Idempotency-Key
  const firstPush = await financeService.initiateMpesaStkPush(
    identity,
    { phoneNumber: '0712345678', amount: 5000 },
    'idem-key-001'
  );
  assert.equal(firstPush.reusedIdempotencyKey, false);
  assert.equal(firstPush.payment.status, 'PENDING');

  const secondPush = await financeService.initiateMpesaStkPush(
    identity,
    { phoneNumber: '0712345678', amount: 5000 },
    'idem-key-001'
  );
  assert.equal(secondPush.reusedIdempotencyKey, true);
  assert.equal(secondPush.payment.id, firstPush.payment.id);

  // Daraja callback confirms payment and issues immutable receipt
  const checkoutId = firstPush.mpesaTransaction!.checkoutRequestId;
  const callbackBody = {
    Body: {
      stkCallback: {
        MerchantRequestID: firstPush.mpesaTransaction!.merchantRequestId,
        CheckoutRequestID: checkoutId,
        ResultCode: 0,
        ResultDesc: 'The service request is processed successfully.',
        CallbackMetadata: {
          Item: [
            { Name: 'Amount', Value: 5000 },
            { Name: 'MpesaReceiptNumber', Value: 'QWE99NEW' },
            { Name: 'TransactionDate', Value: 20261123084500 },
            { Name: 'PhoneNumber', Value: 254712345678 },
          ],
        },
      },
    },
  };

  const firstCb = financeService.processMpesaCallback(callbackBody);
  assert.equal(firstCb.alreadyProcessed, false);
  assert.equal(firstCb.status, 'CONFIRMED');
  assert.ok(firstCb.receipt?.receiptNumber);

  // Duplicate callback must NOT double-credit student balance
  const duplicateCb = financeService.processMpesaCallback(callbackBody);
  assert.equal(duplicateCb.alreadyProcessed, true);

  const afterOverview = financeService.getStudentOverview(identity);
  assert.equal(afterOverview.totalPaid, 35000);
  assert.equal(afterOverview.outstandingBalance, 10000);

  // Other student cannot read first student's payment or receipt
  const otherStudent = {
    studentId: 'stu-other-999',
    studentRegNo: 'HCA/STU/2026/999',
    studentName: 'Other Candidate',
  };
  assert.throws(
    () => financeService.getStudentPaymentById(otherStudent, firstPush.payment.id),
    (err: unknown) => err instanceof FinanceHttpError && err.statusCode === 404
  );

  // Bank deposit submission + Staff verification workflow
  const bankTx = financeService.submitBankReference(identity, {
    bankName: 'KCB Bank Kenya',
    referenceNumber: 'KCB5500112',
    amount: 4000,
    depositedAt: '2026-11-23',
    notes: 'Moi Ave Branch counter slip',
  });
  assert.equal(bankTx.status, 'PENDING');

  const verified = financeService.verifyBankPayment({
    paymentId: bankTx.id,
    decision: 'CONFIRM',
    actor: { id: 'staff-fin-1', name: 'Grace Muthoni', role: 'FINANCE_OFFICER' },
  });
  assert.equal(verified.payment.status, 'CONFIRMED');
  assert.ok(verified.receipt?.receiptNumber);

  const finalOverview = financeService.getStudentOverview(identity);
  assert.equal(finalOverview.totalPaid, 39000);
  assert.equal(finalOverview.outstandingBalance, 6000);
});

test('Fees & Payments routes, StudentSidebar submenu, ToastProvider/AutoSaveToast, and all 9 pages render cleanly via SSR', () => {
  assert.equal(STUDENT_FEES_SUBMENU_ITEMS.length, 9);

  const expectedRoutes: [string, string][] = [
    ['/portal/student/finance', 'finance'],
    ['/portal/student/receipts', 'receipts'],
    ['/portal/student/fees', 'fees-overview'],
    ['/portal/student/fees/statement', 'fees-statement'],
    ['/portal/student/fees/pay', 'fees-pay'],
    ['/portal/student/fees/history', 'fees-history'],
    ['/portal/student/fees/receipts', 'fees-receipts'],
    ['/portal/student/fees/structure', 'fees-structure'],
    ['/portal/student/fees/plans', 'fees-plans'],
    ['/portal/student/fees/clearance', 'fees-clearance'],
    ['/portal/student/fees/refunds', 'fees-refunds'],
  ];

  for (const [pathname, expectedSection] of expectedRoutes) {
    assert.equal(resolveStudentSectionFromPath(pathname), expectedSection);
    assert.equal(
      STUDENT_SECTION_PATHS[expectedSection as keyof typeof STUDENT_SECTION_PATHS],
      pathname
    );
  }

  const sidebarHtml = renderToStaticMarkup(
    React.createElement(StudentSidebar, {
      activePage: 'fees-pay',
      studentName: 'Amina Wanjiku',
      registrationNumber: 'HCA/STU/2026/001',
      sidebarOpen: true,
      sidebarCollapsed: false,
      onToggleCollapse: () => {},
      onCloseMobile: () => {},
      onNavigate: () => {},
      onLogoutClick: () => {},
    })
  );
  assertNoAntiPatterns(sidebarHtml, 'StudentSidebar Fees');
  assert.match(sidebarHtml, /Fees &amp; Payments/);
  for (const item of STUDENT_FEES_SUBMENU_ITEMS) {
    assert.ok(sidebarHtml.includes(item.path), `Sidebar missing Fees path ${item.path}`);
  }

  const feesPages: [string, React.ComponentType<Record<string, unknown>>, RegExp][] = [
    ['StudentFeesDashboard', StudentFeesDashboard, /KES 45,000/],
    ['FeeStatementPage', FeeStatementPage, /Fee Statement/],
    ['FeePaymentPage', FeePaymentPage, /Safaricom M-Pesa Express/],
    ['PaymentHistoryPage', PaymentHistoryPage, /Payment History/],
    ['ReceiptsPage', ReceiptsPage, /Official Receipts/],
    ['FeeStructurePage', FeeStructurePage, /Fee Structure/],
    ['PaymentPlansPage', PaymentPlansPage, /Payment Plans/],
    ['FinancialClearancePage', FinancialClearancePage, /Financial Clearance/],
    ['RefundRequestsPage', RefundRequestsPage, /Refund Requests/],
  ];

  for (const [name, Component, pattern] of feesPages) {
    const html = renderToStaticMarkup(React.createElement(Component, {}));
    assertNoAntiPatterns(html, name);
    assert.match(html, pattern, `${name} did not emit expected content`);
  }

  const staffFinanceHtml = renderToStaticMarkup(React.createElement(FinancePortal, {}));
  assertNoAntiPatterns(staffFinanceHtml, 'FinancePortal');
  assert.match(staffFinanceHtml, /HI-TECH College Finance/);

  const toastWrapHtml = renderToStaticMarkup(
    React.createElement(
      ToastProvider,
      null,
      React.createElement(AutoSaveToast, {
        state: { status: 'saved', lastSavedAt: '2026-11-23T08:30:00.000Z' },
      })
    )
  );
  assertNoAntiPatterns(toastWrapHtml, 'ToastProvider+AutoSaveToast');
  assert.match(toastWrapHtml, /Saved/);
});
```

---

## `tests/multiBodyCertificationAndLearning.test.ts`

```typescript
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import { registerHooks } from 'node:module';
import path from 'node:path';
import test, { after, beforeEach } from 'node:test';
import express from 'express';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

registerHooks({
  load(url, context, nextLoad) {
    if (url.endsWith('.css')) {
      return { format: 'module', shortCircuit: true, source: 'export default {};' };
    }
    if (/\.(jpg|jpeg|png|svg|webp|gif)$/i.test(url)) {
      return {
        format: 'module',
        shortCircuit: true,
        source: 'export default "/stub-asset.jpg";',
      };
    }
    return nextLoad(url, context);
  },
});

function installMemoryStorage(): void {
  const store = new Map<string, string>();
  (globalThis as unknown as { localStorage: Storage }).localStorage = {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

installMemoryStorage();

const dbFilePath = path.join(process.cwd(), '.data', 'hitech-portal-db.json');
const hadExistingDbFile = fs.existsSync(dbFilePath);
const originalDbFileContents = hadExistingDbFile ? fs.readFileSync(dbFilePath, 'utf8') : null;

const { AuthProvider } = await import('../src/auth/AuthProvider.tsx');
const { getDb, saveDb } = await import('../server/data/store.ts');
const { createCertificationSeed } = await import(
  '../server/modules/certification/certification.seed.ts'
);
const { CertificationHttpError, certificationService } = await import(
  '../server/modules/certification/certification.service.ts'
);
const { multiBodyCertificationService } = await import(
  '../server/modules/certification/multiBodyCertification.service.ts'
);
const {
  awardingBodiesRoutes,
  certificationFrameworkRoutes,
  learningRoutes,
  qualificationsRoutes,
  studentQualificationsRoutes,
} = await import('../server/modules/certification/multiBodyCertification.routes.ts');
const { createSessionToken, SESSION_COOKIE_NAME } = await import(
  '../server/middleware/auth.ts'
);

const { default: PortalLoginPage } = await import(
  '../src/modules/auth/PortalLoginPage.tsx'
);
const { default: AdminCertificationWorkspace } = await import(
  '../src/modules/certification/AdminCertificationWorkspace.tsx'
);
const { default: MultiBodyCertificationWorkspace } = await import(
  '../src/modules/certification/MultiBodyCertificationWorkspace.tsx'
);
const { default: CandidateCertificationPortal } = await import(
  '../src/modules/student/pages/exams/CandidateCertificationPortal.tsx'
);
const { default: CandidateMultiBodyViews } = await import(
  '../src/modules/student/pages/exams/CandidateMultiBodyViews.tsx'
);

const adminActor = { id: 'usr-admin-001', name: 'Grace Nyambura', role: 'ADMIN' };
const registrarActor = { id: 'usr-reg-001', name: 'H. Oduor', role: 'REGISTRAR' };
const studentActor = {
  id: 'acc-stu-amina',
  name: 'Amina Wanjiku Kamau',
  role: 'STUDENT',
  isStudentOwnerRegNo: 'HCA/STU/2026/001',
};

function assertCleanMarkup(html: string, context: string): void {
  assert.equal(html.includes('animate-pulse'), false, `${context}: must not contain animate-pulse`);
  assert.equal(/\sstyle="/i.test(html), false, `${context}: must not contain inline style attributes`);
  assert.equal(html.includes('border-l-4'), false, `${context}: must not contain border-l-4`);
}

beforeEach(() => {
  const db = getDb();
  db.certificationState = createCertificationSeed();
  saveDb(db);
});

after(() => {
  if (hadExistingDbFile && originalDbFileContents !== null) {
    fs.writeFileSync(dbFilePath, originalDbFileContents, 'utf8');
  } else if (!hadExistingDbFile && fs.existsSync(dbFilePath)) {
    fs.unlinkSync(dbFilePath);
  }
});

test('Awarding Bodies CRUD, status transitions, and 409 referential delete guard', () => {
  const initialBodies = multiBodyCertificationService.listAwardingBodies();
  assert.ok(initialBodies.some((b) => b.code === 'HITECH'));
  assert.ok(initialBodies.some((b) => b.code === 'ICDL'));
  assert.ok(initialBodies.some((b) => b.code === 'KASNEB'));
  assert.ok(initialBodies.some((b) => b.code === 'TVET_CDACC'));
  assert.ok(initialBodies.some((b) => b.code === 'NITA'));

  // Referenced awarding body cannot be deleted (409)
  const icdl = initialBodies.find((b) => b.code === 'ICDL')!;
  assert.throws(
    () => multiBodyCertificationService.deleteAwardingBody(icdl.id, adminActor),
    (err: unknown) => err instanceof CertificationHttpError && err.statusCode === 409
  );

  // Create custom body, suspend/activate, and delete when unreferenced
  const created = multiBodyCertificationService.createAwardingBody(
    {
      code: 'CISCO_ACAD',
      name: 'Cisco Networking Academy',
      category: 'INDUSTRY',
      country: 'Global',
    },
    adminActor
  );
  assert.equal(created.status, 'ACTIVE');

  const suspended = multiBodyCertificationService.setAwardingBodyStatus(
    created.id,
    'SUSPENDED',
    adminActor
  );
  assert.equal(suspended.status, 'SUSPENDED');

  const deleted = multiBodyCertificationService.deleteAwardingBody(created.id, adminActor);
  assert.equal(deleted.deleted, true);
});

test('Qualifications & Requirements lifecycle enforces publish validation and optional vs mandatory eligibility separation', () => {
  const hitech = multiBodyCertificationService
    .listAwardingBodies()
    .find((b) => b.code === 'HITECH')!;

  const draftQual = multiBodyCertificationService.createQualification(
    {
      awardingBodyId: hitech.id,
      code: 'HTECH-CLOUD-26',
      title: 'Certificate in Cloud Operations',
      level: 'Certificate',
      minimumPassMark: 65,
      requiresHumanApproval: true,
    },
    adminActor
  );
  assert.equal(draftQual.status, 'DRAFT');

  // Cannot publish without at least 1 requirement (400)
  assert.throws(
    () => multiBodyCertificationService.publishQualification(draftQual.id, adminActor),
    (err: unknown) => err instanceof CertificationHttpError && err.statusCode === 400
  );

  // Cannot enroll candidate in DRAFT qualification (400)
  assert.throws(
    () =>
      multiBodyCertificationService.enrollStudentQualification(
        { studentRegNo: 'HCA/STU/2026/001', qualificationId: draftQual.id },
        adminActor
      ),
    (err: unknown) => err instanceof CertificationHttpError && err.statusCode === 400
  );

  const reqMandatory = multiBodyCertificationService.addQualificationRequirement(
    draftQual.id,
    {
      code: 'CLD-PRACT',
      title: 'Cloud Deployment Lab Assessment',
      requirementType: 'PRACTICAL_ASSESSMENT',
      isMandatory: true,
      minimumScore: 70,
    },
    adminActor
  );
  const reqOptional = multiBodyCertificationService.addQualificationRequirement(
    draftQual.id,
    {
      code: 'CLD-BONUS',
      title: 'Optional Community Hackathon Essay',
      requirementType: 'PROJECT',
      isMandatory: false,
      minimumScore: null,
    },
    adminActor
  );
  assert.ok(reqOptional.id);

  const published = multiBodyCertificationService.publishQualification(draftQual.id, adminActor);
  assert.equal(published.status, 'ACTIVE');

  const sq = multiBodyCertificationService.enrollStudentQualification(
    {
      studentRegNo: 'HCA/STU/2026/001',
      studentName: 'Amina Wanjiku Kamau',
      qualificationId: draftQual.id,
    },
    adminActor
  );

  // Reject unsafe external fileUrl (400)
  assert.throws(
    () =>
      multiBodyCertificationService.submitQualificationEvidence(
        sq.id,
        {
          requirementId: reqMandatory.id,
          textValue: 'Lab repo submitted',
          fileUrl: 'https://evil.example.com/payload.pdf',
        },
        studentActor
      ),
    (err: unknown) => err instanceof CertificationHttpError && err.statusCode === 400
  );

  // Submit valid internal evidence
  const ev = multiBodyCertificationService.submitQualificationEvidence(
    sq.id,
    {
      requirementId: reqMandatory.id,
      textValue: 'Deployed containerized portal to Cloud Run',
      fileUrl: '/api/documents/doc-seed-001/download',
    },
    studentActor
  );
  assert.equal(ev.status, 'SUBMITTED');

  // Unreviewed mandatory evidence puts eligibility into PENDING_REVIEW (eligible: false)
  const pendingEval = multiBodyCertificationService.evaluateStudentQualificationEligibility(
    sq.id,
    registrarActor
  );
  assert.equal(pendingEval.eligible, false);
  assert.equal(pendingEval.status, 'PENDING_REVIEW');

  // Student self-review & self-waiver blocked (403)
  assert.throws(
    () =>
      multiBodyCertificationService.reviewQualificationEvidence(
        ev.id,
        { decision: 'ACCEPTED', score: 92 },
        { ...studentActor, actorRegNo: 'HCA/STU/2026/001' }
      ),
    (err: unknown) => err instanceof CertificationHttpError && err.statusCode === 403
  );
  assert.throws(
    () =>
      multiBodyCertificationService.waiveQualificationEvidence(
        ev.id,
        { reason: 'Self waiver attempt' },
        { ...studentActor, actorRegNo: 'HCA/STU/2026/001' }
      ),
    (err: unknown) => err instanceof CertificationHttpError && err.statusCode === 403
  );

  // Waiver without minimum reason throws 400
  assert.throws(
    () =>
      multiBodyCertificationService.waiveQualificationEvidence(
        ev.id,
        { reason: 'no' },
        registrarActor
      ),
    (err: unknown) => err instanceof CertificationHttpError && err.statusCode === 400
  );

  // Staff accepts mandatory evidence; optional requirement remains untouched -> ELIGIBLE!
  multiBodyCertificationService.reviewQualificationEvidence(
    ev.id,
    { decision: 'ACCEPTED', score: 86, reviewNotes: 'Verified live lab deployment' },
    registrarActor
  );

  const eligibleEval = multiBodyCertificationService.evaluateStudentQualificationEligibility(
    sq.id,
    registrarActor
  );
  assert.equal(eligibleEval.eligible, true);
  assert.equal(eligibleEval.status, 'ELIGIBLE');

  // Issue certificate via single source DigitalCertificateRecord store
  const issued = multiBodyCertificationService.approveAndOptionallyIssueCertificate(
    sq.id,
    { issueCertificate: true },
    registrarActor
  );
  assert.ok(issued.certificate?.serialNumber);
  assert.equal(issued.studentQualification.status, 'CERTIFIED');

  const publicVerified = certificationService.verifyCertificatePublic(
    issued.certificate!.serialNumber
  );
  assert.equal(publicVerified.verified, true);
  assert.equal(publicVerified.studentRegNo, 'HCA/STU/2026/001');
});

test('Learning Engine strips answerKey, enforces strict XP separation from official certification, and prevents double XP', () => {
  const pathways = multiBodyCertificationService.listLearningPathways({ includeDrafts: false });
  assert.ok(pathways.length >= 2);
  const pw = pathways[0];

  // Student pathway detail must NOT expose answerKey
  const studentPathDetail = multiBodyCertificationService.getLearningPathwayDetail(pw.id, {
    includeAnswerKey: false,
    includeDrafts: false,
  });
  const firstLesson = studentPathDetail.modules[0]?.lessons[0];
  assert.ok(firstLesson, 'Expected published lesson in seeded pathway');
  for (const ex of firstLesson.exercises) {
    assert.equal('answerKey' in ex, false, 'Student pathway view must strip answerKey');
  }

  const lessonView = multiBodyCertificationService.getStudentLessonDetail(
    firstLesson.id,
    'HCA/STU/2026/088'
  );
  for (const ex of lessonView.exercises) {
    assert.equal('answerKey' in ex, false, 'Student lesson view must strip answerKey');
  }

  // Cannot complete lesson before solving at least one exercise (400)
  assert.throws(
    () =>
      multiBodyCertificationService.completeLearningLesson(
        firstLesson.id,
        'HCA/STU/2026/088',
        'Dennis Mutua'
      ),
    (err: unknown) => err instanceof CertificationHttpError && err.statusCode === 400
  );

  // Fetch the raw exercise answer key on the server side only to test grading & XP idempotency
  const serverLessonView = multiBodyCertificationService.getLearningPathwayDetail(pw.id, {
    includeAnswerKey: true,
    includeDrafts: true,
  });
  const serverEx = serverLessonView.modules[0].lessons[0].exercises[0] as any;

  // Submit wrong answer first -> 0 XP
  const wrongAttempt = multiBodyCertificationService.submitExerciseAttempt(
    serverEx.id,
    'HCA/STU/2026/088',
    'Dennis Mutua',
    { submittedAnswer: '__WRONG_OPTION__' }
  );
  assert.equal(wrongAttempt.isCorrect, false);
  assert.equal(wrongAttempt.xpEarned, 0);

  // Submit right answer -> awards XP once
  const rightAttempt1 = multiBodyCertificationService.submitExerciseAttempt(
    serverEx.id,
    'HCA/STU/2026/088',
    'Dennis Mutua',
    { submittedAnswer: serverEx.answerKey }
  );
  assert.equal(rightAttempt1.isCorrect, true);
  assert.equal(rightAttempt1.xpEarned, serverEx.xpValue);

  // Retrying the same exercise MUST NOT award duplicate XP
  const rightAttempt2 = multiBodyCertificationService.submitExerciseAttempt(
    serverEx.id,
    'HCA/STU/2026/088',
    'Dennis Mutua',
    { submittedAnswer: serverEx.answerKey }
  );
  assert.equal(rightAttempt2.isCorrect, true);
  assert.equal(rightAttempt2.xpEarned, 0);
  assert.equal(rightAttempt2.xpDeduplicated, true);

  // Completing lesson awards lesson XP once, never twice
  const comp1 = multiBodyCertificationService.completeLearningLesson(
    firstLesson.id,
    'HCA/STU/2026/088',
    'Dennis Mutua'
  );
  assert.equal(comp1.xpAwarded, firstLesson.xpReward);
  const xpAfterFirstComplete = comp1.enrollment.totalXp;

  const comp2 = multiBodyCertificationService.completeLearningLesson(
    firstLesson.id,
    'HCA/STU/2026/088',
    'Dennis Mutua'
  );
  assert.equal(comp2.xpAwarded, 0);
  assert.equal(comp2.enrollment.totalXp, xpAfterFirstComplete);

  // High XP MUST NOT qualify student for an official qualification without verified requirements
  const hitechQual = multiBodyCertificationService
    .listQualifications({ status: 'ACTIVE' })
    .find((q) => q.awardingBody?.code === 'TVET_CDACC')!;
  const newSq = multiBodyCertificationService.enrollStudentQualification(
    {
      studentRegNo: 'HCA/STU/2026/088',
      studentName: 'Dennis Mutua',
      qualificationId: hitechQual.id,
    },
    adminActor
  );
  const evalCheck = multiBodyCertificationService.evaluateStudentQualificationEligibility(newSq.id);
  assert.equal(evalCheck.eligible, false);
  assert.equal(evalCheck.status, 'NOT_ELIGIBLE');
});

test('HTTP Routers enforce auth, RBAC, and answer-key protection across all 5 endpoints', async () => {
  const app = express();
  app.use(express.json());
  app.use('/api/awarding-bodies', awardingBodiesRoutes);
  app.use('/api/qualifications', qualificationsRoutes);
  app.use('/api/student-qualifications', studentQualificationsRoutes);
  app.use('/api/learning', learningRoutes);
  app.use('/api/certification', certificationFrameworkRoutes);

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  const baseUrl =
    typeof address === 'object' && address ? `http://127.0.0.1:${address.port}` : '';

  const librarianCookie = `${SESSION_COOKIE_NAME}=${createSessionToken({
    userId: 'usr-lib-001',
    role: 'LIBRARIAN',
    iat: Date.now(),
  })}`;
  const adminCookie = `${SESSION_COOKIE_NAME}=${createSessionToken({
    userId: 'usr-admin-001',
    role: 'ADMIN',
    iat: Date.now(),
  })}`;

  try {
    // 1. Unauthenticated request blocked (401)
    const unauthRes = await fetch(`${baseUrl}/api/awarding-bodies`);
    assert.equal(unauthRes.status, 401);

    // 2. Librarian without CERTIFICATION_BODIES_MANAGE cannot create awarding body (403)
    const libCreateBody = await fetch(`${baseUrl}/api/awarding-bodies`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: librarianCookie,
      },
      body: JSON.stringify({ code: 'FAKE', name: 'Fake Body' }),
    });
    assert.equal(libCreateBody.status, 403);

    // 3. Librarian without CERTIFICATION_EVIDENCE_REVIEW cannot review evidence (403)
    const libReviewRes = await fetch(`${baseUrl}/api/student-qualifications/evidence/sqe-seed-001/review`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: librarianCookie,
      },
      body: JSON.stringify({ decision: 'ACCEPTED' }),
    });
    assert.equal(libReviewRes.status, 403);

    // 4. Non-pathway-manager requesting includeAnswerKey=true still gets answerKey stripped
    const pathwaysRes = await fetch(`${baseUrl}/api/learning/pathways`, {
      headers: { Cookie: librarianCookie },
    });
    assert.equal(pathwaysRes.status, 200);
    const pathwaysJson = (await pathwaysRes.json()) as any;
    const pwId = pathwaysJson.data[0].id;
    const pwDetailRes = await fetch(`${baseUrl}/api/learning/pathways/${pwId}?includeAnswerKey=true`, {
      headers: { Cookie: librarianCookie },
    });
    assert.equal(pwDetailRes.status, 200);
    const pwDetailJson = (await pwDetailRes.json()) as any;
    const ex0 = pwDetailJson.data.modules[0].lessons[0].exercises[0];
    assert.equal(
      'answerKey' in ex0,
      false,
      'Non-manager requesting includeAnswerKey=true must still not receive answerKey'
    );

    // 5. Staff Admin cookie succeeds on framework endpoints
    const staffBodiesRes = await fetch(`${baseUrl}/api/certification/bodies`, {
      headers: { Cookie: adminCookie },
    });
    assert.equal(staffBodiesRes.status, 200);
    const staffBodiesJson = (await staffBodiesRes.json()) as any;
    assert.ok(staffBodiesJson.data.length >= 5);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test('Unified Portal Login, Multi-Body Admin Workspace & Student Learning/Passport UI render cleanly via SSR', () => {
  const loginHtml = renderToStaticMarkup(
    React.createElement(AuthProvider, {
      children: React.createElement(PortalLoginPage, {
        onSuccessRedirect: () => {},
        onNavigateForgotPassword: () => {},
        onNavigateActivate: () => {},
        onNavigateHome: () => {},
      }),
    })
  );
  assert.ok(loginHtml.includes('Integrated Digital Portal'));
  assert.ok(loginHtml.includes('Email or Registration Number'));
  assert.ok(loginHtml.includes('Sign in with Google Workspace'));
  assertCleanMarkup(loginHtml, 'PortalLoginPage');

  const adminHtml = renderToStaticMarkup(
    React.createElement(AdminCertificationWorkspace, {
      initialTab: 'awarding-bodies',
      userRole: 'ADMIN',
      userName: 'Grace Nyambura',
    })
  );
  assertCleanMarkup(adminHtml, 'AdminCertificationWorkspace(awarding-bodies)');

  const multiBodyHtml = renderToStaticMarkup(
    React.createElement(MultiBodyCertificationWorkspace, {})
  );
  assertCleanMarkup(multiBodyHtml, 'MultiBodyCertificationWorkspace');

  const candHtml = renderToStaticMarkup(
    React.createElement(CandidateCertificationPortal, { initialTab: 'learning-paths' })
  );
  assertCleanMarkup(candHtml, 'CandidateCertificationPortal(learning-paths)');

  const learningViewHtml = renderToStaticMarkup(
    React.createElement(CandidateMultiBodyViews, { view: 'learning-paths' })
  );
  assertCleanMarkup(learningViewHtml, 'CandidateMultiBodyViews(learning-paths)');
});
```

---

## `tests/phase5MobileExperience.test.ts`

```typescript
import assert from 'node:assert/strict';
import test, { beforeEach } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

function installMemoryStorage(): void {
  const store = new Map<string, string>();
  (globalThis as unknown as { localStorage: Storage }).localStorage = {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

installMemoryStorage();

const { default: MobileStudentCompanion } = await import(
  '../src/modules/student/components/MobileStudentCompanion.tsx'
);
const { Phase4ModuleSkeleton } = await import('../src/components/ui/PortalUI.tsx');

beforeEach(() => {
  globalThis.localStorage.clear();
});

const TAB_EXPECTATIONS: Array<{
  tab:
    | 'today'
    | 'learning'
    | 'assignments'
    | 'documents'
    | 'assessments'
    | 'support'
    | 'alerts-pay';
  expectedHeading: string;
}> = [
  { tab: 'today', expectedHeading: 'Mobile Timetable Companion' },
  { tab: 'learning', expectedHeading: 'E-Learning Modules' },
  { tab: 'assignments', expectedHeading: 'Coursework &amp; Mobile File Submissions' },
  { tab: 'documents', expectedHeading: 'Instant Official Downloads' },
  { tab: 'assessments', expectedHeading: 'Exam Eligibility &amp; Mobile CBT Access' },
  { tab: 'support', expectedHeading: 'Create Helpdesk Ticket' },
  { tab: 'alerts-pay', expectedHeading: 'Lipa na M-Pesa Mobile Pay' },
];

test('MobileStudentCompanion renders all 7 Phase 5 mobile workflows with touch targets and zero anti-patterns', () => {
  for (const { tab, expectedHeading } of TAB_EXPECTATIONS) {
    const html = renderToStaticMarkup(
      React.createElement(MobileStudentCompanion, {
        headerBlock: React.createElement('div', null, 'Header'),
        initialTab: tab,
        onNavigate: () => {},
        onNotify: () => {},
        onRefresh: () => {},
        onSwitchPortal: () => {},
      })
    );

    assert.equal(html.includes('animate-pulse'), false, `${tab}: must not use animate-pulse`);
    assert.equal(/\sstyle="/i.test(html), false, `${tab}: must not emit inline style attributes`);
    assert.match(html, /min-h-\[44px\]/, `${tab}: must include >=44px touch targets`);
    assert.match(html, /role="tablist"/, `${tab}: must expose accessible tablist`);
    assert.equal(
      html.includes(expectedHeading),
      true,
      `${tab}: expected heading "${expectedHeading}"`
    );
  }
});

test('Phase4ModuleSkeleton supports mobile-companion transition skeleton cleanly', () => {
  const html = renderToStaticMarkup(
    React.createElement(Phase4ModuleSkeleton, {
      section: 'mobile-companion',
      includeHeader: true,
    })
  );
  assert.equal(html.includes('animate-pulse'), false);
  assert.equal(/\sstyle="/i.test(html), false);
  assert.match(html, /Loading mobile companion module\.\.\./);
});
```

---

## `tests/roleDutiesAndCapabilities.test.ts`

```typescript
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import test, { beforeEach } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { Request, Response } from 'express';

registerHooks({
  load(url, context, nextLoad) {
    if (url.endsWith('.css')) {
      return { format: 'module', shortCircuit: true, source: 'export default {};' };
    }
    if (/\.(jpg|jpeg|png|svg|webp|gif)$/i.test(url)) {
      return {
        format: 'module',
        shortCircuit: true,
        source: 'export default "/stub-asset.jpg";',
      };
    }
    return nextLoad(url, context);
  },
});

function installMemoryStorage(): void {
  const store = new Map<string, string>();
  (globalThis as unknown as { localStorage: Storage }).localStorage = {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

installMemoryStorage();

const {
  ALL_CATALOG_ROLES,
  ALL_ROLE_CATALOG_ENTRIES,
  ROLE_DUTY_CATALOG,
  resolveCatalogEntryForRole,
  resolveCatalogRoleForPortalShell,
} = await import('../src/config/roleDutyCatalog.ts');
const { ALL_STAFF_ROLES, STAFF_ACCOUNTS } = await import('../src/config/staff-navigation.ts');
const { ROLE_TO_STAFF_PERMISSIONS } = await import(
  '../server/modules/staff/staff.permissions.ts'
);
const {
  ROLE_DOCUMENT_PERMISSIONS,
  STUDENT_DOCUMENT_PERMISSIONS,
} = await import('../server/modules/documents/documents.permissions.ts');
const { ROLE_REGISTRATION_PERMISSIONS } = await import(
  '../server/modules/registration/registration.permissions.ts'
);
const { buildCapabilitiesForAuthenticatedRequest } = await import(
  '../server/modules/portal/capabilities.routes.ts'
);
const { requirePortalAuth } = await import('../server/middleware/auth.ts');
const { getDb } = await import('../server/data/store.ts');
const { ThemeProvider } = await import('../src/context/ThemeContext.tsx');
const { PortalShellProvider } = await import('../src/context/PortalShellContext.tsx');
const { getPortalShellConfig } = await import('../src/config/portalShellConfigs.ts');
const { default: AccountRoleWorkspace } = await import(
  '../src/components/portal/AccountRoleWorkspace.tsx'
);
const { default: StaffUserManagementPage } = await import(
  '../src/modules/users/StaffUserManagementPage.tsx'
);
const { default: StaffDashboardRouter } = await import(
  '../src/modules/staff/StaffDashboardRouter.tsx'
);
const { default: StudentSidebar } = await import(
  '../src/modules/student/components/StudentSidebar.tsx'
);
const { default: StudentSubPages } = await import(
  '../src/modules/student/components/StudentSubPages.tsx'
);
const { default: UserPortalShell } = await import('../src/components/UserPortalShell.tsx');

function assertCleanMarkup(html: string, label: string): void {
  assert.equal(html.includes('animate-pulse'), false, `${label}: must not include animate-pulse`);
  assert.equal(/\sstyle="/i.test(html), false, `${label}: must not include inline style attributes`);
}

beforeEach(() => {
  globalThis.localStorage.clear();
});

test('roleDutyCatalog defines all 27 institutional roles with verified duties, events, properties, portals, and permissions', () => {
  assert.equal(ALL_STAFF_ROLES.length, 21);
  assert.equal(ALL_CATALOG_ROLES.length, 27);
  assert.equal(ALL_ROLE_CATALOG_ENTRIES.length, 27);

  for (const staffRole of ALL_STAFF_ROLES) {
    assert.ok(ALL_CATALOG_ROLES.includes(staffRole), `Missing staff role in catalog: ${staffRole}`);
    const entry = ROLE_DUTY_CATALOG[staffRole];
    assert.equal(entry.category, 'STAFF');
    assert.deepEqual(
      entry.permissions.staffPermissions,
      ROLE_TO_STAFF_PERMISSIONS[staffRole],
      `staffPermissions mismatch for ${staffRole}`
    );
    assert.deepEqual(
      entry.permissions.documentPermissions,
      ROLE_DOCUMENT_PERMISSIONS[staffRole],
      `documentPermissions mismatch for ${staffRole}`
    );
    assert.deepEqual(
      entry.permissions.registrationPermissions,
      ROLE_REGISTRATION_PERMISSIONS[staffRole] ?? [],
      `registrationPermissions mismatch for ${staffRole}`
    );
  }

  const nonStaffRoles = ['STUDENT', 'PARENT', 'ALUMNI', 'CONTRACTOR', 'PARTNER', 'GUEST'] as const;
  for (const role of nonStaffRoles) {
    assert.ok(ALL_CATALOG_ROLES.includes(role), `Missing non-staff role in catalog: ${role}`);
  }

  assert.deepEqual(
    ROLE_DUTY_CATALOG.STUDENT.permissions.documentPermissions,
    STUDENT_DOCUMENT_PERMISSIONS
  );

  for (const entry of ALL_ROLE_CATALOG_ENTRIES) {
    assert.ok(entry.duties.length >= 2, `${entry.role} must define duties`);
    assert.ok(entry.events.length >= 1, `${entry.role} must define events`);
    assert.ok(entry.properties.length >= 4, `${entry.role} must define properties`);
    assert.ok(entry.accessiblePortals.length >= 1, `${entry.role} must define accessiblePortals`);
    assert.ok(entry.restrictedFrom.length >= 1, `${entry.role} must define restrictedFrom`);
    assert.ok(entry.permissions.portalCapabilities.length >= 2, `${entry.role} must define portalCapabilities`);
  }

  assert.equal(resolveCatalogEntryForRole('student').role, 'STUDENT');
  assert.equal(resolveCatalogEntryForRole('unknown-role').role, 'STUDENT');
  assert.equal(resolveCatalogRoleForPortalShell('examination'), 'EXAMINATIONS_OFFICER');
  assert.equal(resolveCatalogRoleForPortalShell('student'), 'STUDENT');
});

test('SSR rendering of AccountRoleWorkspace and all portal integrations is clean without anti-patterns', () => {
  const sampleRoles = [
    'ADMIN',
    'LECTURER',
    'EXAMINATIONS_OFFICER',
    'STUDENT',
    'PARENT',
    'GUEST',
  ] as const;

  for (const role of sampleRoles) {
    const html = renderToStaticMarkup(
      React.createElement(AccountRoleWorkspace, {
        roleOverride: role,
        onNavigatePath: () => {},
        onSwitchPortal: () => {},
      })
    );
    const escapedTitle = ROLE_DUTY_CATALOG[role].title.replaceAll('&', '&amp;');
    assert.ok(html.includes(escapedTitle), `Missing title for ${role}`);
    assert.ok(html.includes('Duties &amp; Workflows'));
    assert.ok(html.includes('Events &amp; Activity'));
    assert.ok(html.includes('Properties &amp; Scope'));
    assert.ok(html.includes('Permissions'));
    assert.ok(html.includes('Portals &amp; Modules'));
    assertCleanMarkup(html, `AccountRoleWorkspace(${role})`);
  }

  const umHtml = renderToStaticMarkup(
    React.createElement(PortalShellProvider, {
      currentRole: 'staff-users',
      children: React.createElement(StaffUserManagementPage),
    })
  );
  assert.ok(umHtml.includes('Role &amp; Permission Matrix'));
  assertCleanMarkup(umHtml, 'StaffUserManagementPage');

  const staffRouterHtml = renderToStaticMarkup(
    React.createElement(StaffDashboardRouter, {
      role: 'REGISTRAR',
      user: STAFF_ACCOUNTS.REGISTRAR,
      activePath: '/staff/duties',
      activeCampus: 'Nairobi Main Campus',
      onNavigate: () => {},
      onSwitchPortal: () => {},
    })
  );
  assert.ok(staffRouterHtml.includes('My Duties, Events, Properties &amp; Permissions'));
  assert.ok(staffRouterHtml.includes('Academic Registrar'));
  assertCleanMarkup(staffRouterHtml, 'StaffDashboardRouter(/staff/duties)');

  const studentSidebarHtml = renderToStaticMarkup(
    React.createElement(StudentSidebar, {
      activePage: 'role-capabilities',
      studentName: 'Amina Wanjiku',
      registrationNumber: 'HCA/2026/BCS/0104',
      sidebarOpen: true,
      sidebarCollapsed: false,
      onToggleCollapse: () => {},
      onCloseMobile: () => {},
      onNavigate: () => {},
      onLogoutClick: () => {},
    })
  );
  assert.ok(studentSidebarHtml.includes('My Duties &amp; Access'));
  assertCleanMarkup(studentSidebarHtml, 'StudentSidebar');

  const studentSubPagesHtml = renderToStaticMarkup(
    React.createElement(ThemeProvider, {
      children: React.createElement(StudentSubPages, {
        activeSection: 'role-capabilities',
        onBackToDashboard: () => {},
        onNavigate: () => {},
        onNotify: () => {},
        onRefresh: () => {},
        onSwitchPortal: () => {},
      }),
    })
  );
  assert.ok(studentSubPagesHtml.includes('My Duties, Events, Properties &amp; Permissions'));
  assert.ok(studentSubPagesHtml.includes('Student Candidate'));
  assertCleanMarkup(studentSubPagesHtml, 'StudentSubPages(role-capabilities)');

  const shellConfig = getPortalShellConfig('registrar');
  const shellHtml = renderToStaticMarkup(
    React.createElement(ThemeProvider, {
      children: React.createElement(PortalShellProvider, {
        currentRole: 'registrar',
        children: React.createElement(UserPortalShell, {
          config: shellConfig,
          onSwitchPortal: () => {},
          onLogout: () => {},
          children: React.createElement('div', null, 'Portal Workspace'),
        }),
      }),
    })
  );
  assert.ok(shellHtml.includes('Duties &amp; Permissions'));
  assertCleanMarkup(shellHtml, 'UserPortalShell');
});

test('requirePortalAuth rejects unauthenticated calls with 401 and buildCapabilitiesForAuthenticatedRequest isolates caller scope', async () => {
  let statusCode = 0;
  let jsonBody: unknown = null;
  let nextCalled = false;

  const unauthReq = { headers: {} } as unknown as Request;
  const mockRes = {
    status(code: number) {
      statusCode = code;
      return this;
    },
    json(payload: unknown) {
      jsonBody = payload;
      return this;
    },
  } as unknown as Response;

  await requirePortalAuth(unauthReq, mockRes, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, false);
  assert.equal(statusCode, 401);
  assert.deepEqual(jsonBody, {
    success: false,
    error: 'Authentication required. Please sign in to the HI-TECH College Portal.',
  });

  // Seed two staff audit entries for distinct actors to confirm strict caller isolation
  const store = getDb();
  const originalLogs = [...store.staffAuditLogs];
  try {
    store.staffAuditLogs.unshift(
      {
        id: 'audit-test-other',
        actorId: 'stf-other-999',
        actorName: 'Other User',
        actorRole: 'FINANCE_OFFICER',
        action: 'OTHER_USER_SECRET_ACTION',
        description: 'Private finance log for another staff member',
        isConfidential: true,
        createdAt: '2026-11-25T09:00:00.000Z',
      },
      {
        id: 'audit-test-caller',
        actorId: STAFF_ACCOUNTS.LECTURER.id,
        actorName: STAFF_ACCOUNTS.LECTURER.fullName,
        actorRole: 'LECTURER',
        action: 'CALLER_LECTURER_ACTION',
        description: 'Caller lecturer submitted attendance',
        isConfidential: false,
        createdAt: '2026-11-25T10:00:00.000Z',
      }
    );

    const lecturerReq = {
      staffUser: {
        ...STAFF_ACCOUNTS.LECTURER,
        registrationPermissions: [],
      },
    } as unknown as Request;

    const payload = await buildCapabilitiesForAuthenticatedRequest(lecturerReq);
    assert.equal(payload.role, 'LECTURER');
    assert.equal(payload.accountProperties.uid, STAFF_ACCOUNTS.LECTURER.id);
    assert.ok(payload.duties.length > 0);
    assert.ok(
      payload.liveEvents.some((evt) => evt.eventType === 'CALLER_LECTURER_ACTION'),
      'Expected caller own staff audit event to be included'
    );
    assert.equal(
      payload.liveEvents.some((evt) => evt.eventType === 'OTHER_USER_SECRET_ACTION'),
      false,
      'Must never leak another staff member audit event'
    );
  } finally {
    store.staffAuditLogs = originalLogs;
  }
});
```

---

## `tests/secureExam.test.ts`

```typescript
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test, { after, beforeEach } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

function installMemoryStorage(): void {
  const store = new Map<string, string>();
  (globalThis as unknown as { localStorage: Storage }).localStorage = {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

installMemoryStorage();

const dbFilePath = path.join(process.cwd(), '.data', 'hitech-portal-db.json');
const hadExistingDbFile = fs.existsSync(dbFilePath);
const originalDbFileContents = hadExistingDbFile ? fs.readFileSync(dbFilePath, 'utf8') : null;

const { getDb, saveDb } = await import('../server/data/store.ts');
const { createSecureExamSeed } = await import('../server/modules/exams/secure/secureExam.seed.ts');
const { SecureExamHttpError, secureExamService } = await import(
  '../server/modules/exams/secure/secureExam.service.ts'
);

const { default: SecureExamLayout, formatExamCountdown } = await import(
  '../src/modules/student/exams/secure/SecureExamLayout.tsx'
);
const { default: PagesSecureExamLayout } = await import(
  '../src/modules/student/pages/exams/SecureExamLayout.tsx'
);
const { useExamSecurity } = await import(
  '../src/modules/student/hooks/useExamSecurity.ts'
);
const { default: SecureExamPage } = await import(
  '../src/modules/student/exams/secure/SecureExamPage.tsx'
);
const { default: OnlineExamsPage } = await import(
  '../src/modules/student/pages/exams/OnlineExamsPage.tsx'
);
const { default: SecureExamSupervisorPanel } = await import(
  '../src/modules/examination/SecureExamSupervisorPanel.tsx'
);
const { default: ExaminationSupervisorDashboard } = await import(
  '../src/modules/examination/ExaminationSupervisorDashboard.tsx'
);
const { default: IncidentReviewModal } = await import(
  '../src/modules/examination/components/IncidentReviewModal.tsx'
);
const {
  buildFallbackCatalog,
  buildInstructionSessionFromCatalog,
} = await import('../src/modules/student/exams/secure/secureExamData.ts');
const { mergeMessagesIdempotently, createSeededSupervisorPreviewMessages } = await import(
  '../src/modules/student/exams/secure/useExamMessaging.ts'
);
const { attachExamMessagingWebSocket } = await import(
  '../server/modules/exams/secure/examMessagingWs.ts'
);
const { createSessionToken, SESSION_COOKIE_NAME } = await import(
  '../server/middleware/auth.ts'
);
const { STAFF_PERMISSIONS } = await import(
  '../server/modules/staff/staff.permissions.ts'
);
const { resolveStudentIdentity } = await import(
  '../server/modules/exams/secure/secureExam.routes.ts'
);
const http = await import('node:http');
const { WebSocket } = await import('ws');

function resetSecureExamSlice(): void {
  const db = getDb();
  const fresh = createSecureExamSeed();
  db.secureExamDefinitions = fresh.secureExamDefinitions;
  db.secureExamSessions = fresh.secureExamSessions;
  db.secureExamEvents = fresh.secureExamEvents;
  db.secureExamIncidents = fresh.secureExamIncidents;
  db.secureExamAuditLogs = fresh.secureExamAuditLogs;
  db.secureExamMessages = fresh.secureExamMessages;
  saveDb(db);
}

beforeEach(() => {
  globalThis.localStorage.clear();
  resetSecureExamSlice();
});

after(() => {
  if (hadExistingDbFile && originalDbFileContents !== null) {
    fs.writeFileSync(dbFilePath, originalDbFileContents, 'utf8');
  } else if (!hadExistingDbFile && fs.existsSync(dbFilePath)) {
    fs.unlinkSync(dbFilePath);
  }
});

function assertNoAntiPatterns(html: string, context: string): void {
  assert.equal(html.includes('animate-pulse'), false, `${context}: must not contain animate-pulse`);
  assert.equal(/\sstyle="/i.test(html), false, `${context}: must not contain inline style attributes`);
}

test('secureExamService enforces server deadlines, student ownership, and invalid question validation', () => {
  const available = secureExamService.listAvailableExamsForStudent('stu-001');
  assert.ok(available.length >= 2);
  assert.equal(available[0].title, 'Computer Networking CAT');

  const nowMs = Date.now();
  const session = secureExamService.startExamSession({
    examId: 'sec-exam-net-cat',
    studentId: 'stu-001',
    studentRegNo: 'HCA/STU/2026/001',
    studentName: 'Amina Wanjiku',
    nowMs,
  });

  assert.equal(session.status, 'active');
  assert.equal(session.exam.questions.length, 5);
  assert.equal(
    new Date(session.expiresAt).getTime() - new Date(session.startedAt).getTime(),
    60 * 60 * 1000
  );

  // Starting again while active resumes the same authoritative session
  const resumed = secureExamService.startExamSession({
    examId: 'sec-exam-net-cat',
    studentId: 'stu-001',
    studentRegNo: 'HCA/STU/2026/001',
    studentName: 'Amina Wanjiku',
    nowMs: nowMs + 5000,
  });
  assert.equal(resumed.id, session.id);

  // Other student cannot read or save into stu-001's session
  assert.throws(
    () => secureExamService.getStudentSession(session.id, 'stu-other'),
    (err: unknown) => err instanceof SecureExamHttpError && err.statusCode === 404
  );
  assert.throws(
    () =>
      secureExamService.saveSessionAnswers(session.id, 'stu-other', [
        { questionId: 'net-q2', value: 'opt-c' },
      ]),
    (err: unknown) => err instanceof SecureExamHttpError && err.statusCode === 404
  );

  // Unknown question ID is rejected
  assert.throws(
    () =>
      secureExamService.saveSessionAnswers(session.id, 'stu-001', [
        { questionId: 'non-existent-q', value: 'hacked' },
      ]),
    (err: unknown) => err instanceof SecureExamHttpError && err.statusCode === 400
  );

  // Valid answers save cleanly
  const saved = secureExamService.saveSessionAnswers(session.id, 'stu-001', [
    { questionId: 'net-q2', value: 'opt-c' },
    { questionId: 'net-q1', value: '1. Packet forwarding, 2. Path selection, 3. Subnet isolation.' },
  ]);
  assert.equal(saved.saved, true);
  assert.equal(saved.answeredCount, 2);

  // After deadline expires, saving fails with 410 and marks session EXPIRED while keeping answers
  assert.throws(
    () =>
      secureExamService.saveSessionAnswers(
        session.id,
        'stu-001',
        [{ questionId: 'net-q4', value: 'opt-true' }],
        nowMs + 61 * 60 * 1000
      ),
    (err: unknown) => err instanceof SecureExamHttpError && err.statusCode === 410
  );

  // Idempotent submission returns finalized session without error
  const submittedFirst = secureExamService.submitSession(session.id, 'stu-001');
  const submittedSecond = secureExamService.submitSession(session.id, 'stu-001');
  assert.equal(submittedFirst.id, submittedSecond.id);
  assert.equal(submittedSecond.answers.length, 2);
});

test('secureExamService applies graduated policy without disqualifying on first tab switch', () => {
  const session = secureExamService.startExamSession({
    examId: 'sec-exam-csc301',
    studentId: 'stu-002',
    studentRegNo: 'HCA/STU/2026/002',
    studentName: 'Mercy Nyambura',
  });

  // 1st tab switch -> warning only, no incident created
  const ev1 = secureExamService.recordSecurityEvent(session.id, 'stu-002', {
    type: 'TAB_HIDDEN',
    occurredAt: new Date().toISOString(),
  });
  assert.equal(ev1.responseTriggered, 'WARNING');
  assert.ok(ev1.warningMessage);
  assert.equal(
    getDb().secureExamIncidents.some((i) => i.sessionId === session.id),
    false
  );

  // Session remains active
  assert.equal(secureExamService.getStudentSession(session.id, 'stu-002').serverStatus, 'ACTIVE');

  // 2nd tab switch -> WARNING_AND_LOG + opens incident
  const ev2 = secureExamService.recordSecurityEvent(session.id, 'stu-002', {
    type: 'TAB_HIDDEN',
    occurredAt: new Date().toISOString(),
  });
  assert.equal(ev2.responseTriggered, 'WARNING_AND_LOG');
  const incident = getDb().secureExamIncidents.find((i) => i.sessionId === session.id);
  assert.ok(incident);
  assert.equal(incident.status, 'OPEN');
  assert.equal(incident.severity, 'MEDIUM');

  // 3rd tab switch -> NOTIFY_SUPERVISOR + escalates incident to HIGH
  const ev3 = secureExamService.recordSecurityEvent(session.id, 'stu-002', {
    type: 'TAB_HIDDEN',
    occurredAt: new Date().toISOString(),
  });
  assert.equal(ev3.responseTriggered, 'NOTIFY_SUPERVISOR');
  assert.equal(incident.severity, 'HIGH');

  // Copy attempt -> BLOCK_AND_LOG
  const copyEv = secureExamService.recordSecurityEvent(session.id, 'stu-002', {
    type: 'COPY_ATTEMPT',
    occurredAt: new Date().toISOString(),
  });
  assert.equal(copyEv.responseTriggered, 'BLOCK_AND_LOG');
});

test('supervisor overview, inspection, intervention, incident review, and 15-toggle policy config work end-to-end', () => {
  const overview = secureExamService.getSupervisorOverview();
  assert.ok(overview.sessions.some((s) => s.id === 'EXAM-SESSION-001'));
  assert.ok(overview.incidents.some((i) => i.id === 'INC-2026-001'));
  assert.ok(overview.securityEvents.length >= 3);
  assert.equal(overview.securityEvents[0].studentName, 'Brian Kipkorir');
  assert.equal(overview.securityEvents[0].examTitle, 'Computer Networking CAT');

  const inspected = secureExamService.inspectSupervisorSession('EXAM-SESSION-001');
  assert.equal(inspected.events.length, 3);
  assert.equal(inspected.events[0].eventType, 'TAB_HIDDEN');

  // Reject missing intervention reason
  assert.throws(
    () =>
      secureExamService.supervisorInterveneSession({
        sessionId: 'EXAM-SESSION-001',
        action: 'TERMINATE',
        reason: 'bad',
        actorId: 'staff-01',
        actorName: 'Dr. Kiprop Chemweno',
      }),
    (err: unknown) => err instanceof SecureExamHttpError && err.statusCode === 400
  );

  const terminated = secureExamService.supervisorInterveneSession({
    sessionId: 'EXAM-SESSION-001',
    action: 'TERMINATE',
    reason: 'Confirmed external device usage in Exam Centre A-1.',
    actorId: 'staff-01',
    actorName: 'Dr. Kiprop Chemweno',
  });
  assert.equal(terminated.status, 'TERMINATED');

  const reviewed = secureExamService.reviewIncident({
    incidentId: 'INC-2026-001',
    status: 'CONFIRMED',
    reviewerNotes: 'Invigilator report verified.',
    actorId: 'staff-01',
    actorName: 'Dr. Kiprop Chemweno',
  });
  assert.equal(reviewed.status, 'CONFIRMED');
  assert.equal(reviewed.reviewerNotes, 'Invigilator report verified.');

  const updatedExam = secureExamService.updateExamSecurityPolicy({
    examId: 'sec-exam-net-cat',
    policyPatch: {
      requireSafeExamBrowser: true,
      restrictToManagedDevices: true,
      tabSwitchSupervisorAt: 4,
    },
    actorId: 'staff-01',
    actorName: 'Dr. Kiprop Chemweno',
  });
  assert.equal(updatedExam.securityPolicy.securityLevel, 'LEVEL_2_LOCKED');
  assert.equal(updatedExam.securityPolicy.requireSafeExamBrowser, true);
  assert.equal(updatedExam.securityPolicy.tabSwitchSupervisorAt, 4);
});

test('SSR rendering of isolated SecureExamLayout, SecureExamPage stages, OnlineExamsPage, and Supervisor Panel has clean markup', () => {
  assert.equal(formatExamCountdown(3522), '00:58:42');

  assert.equal(typeof useExamSecurity, 'function');
  assert.equal(SecureExamLayout, PagesSecureExamLayout);

  const layoutHtml = renderToStaticMarkup(
    React.createElement(PagesSecureExamLayout, {
      title: 'Computer Networking CAT',
      subject: 'ICT 204',
      candidateName: 'Amina Wanjiku',
      candidateRegNo: 'HCA/STU/2026/001',
      durationMinutes: 60,
      remainingSeconds: 3522,
      saveState: 'saved',
      isFullscreen: false,
      onReenterFullscreen: () => {},
      onSubmit: () => {},
      children: React.createElement('div', null, 'Question content'),
    })
  );
  assert.ok(layoutHtml.includes('HI-TECH COLLEGE'));
  assert.ok(layoutHtml.includes('SECURE EXAM MODE'));
  assert.ok(layoutHtml.includes('data-secure-exam-shell="locked"'));
  assert.ok(layoutHtml.includes('Re-enter Fullscreen'));
  assert.ok(layoutHtml.includes('00:58:42'));
  assert.ok(layoutHtml.includes('All answers saved'));
  assert.equal(layoutHtml.includes('Digital Library'), false);
  assertNoAntiPatterns(layoutHtml, 'SecureExamLayout');

  const catalog = buildFallbackCatalog();
  const instructionSession = buildInstructionSessionFromCatalog(
    catalog[0],
    { name: 'Amina Wanjiku', regNo: 'HCA/STU/2026/001' },
    true
  );

  const instructionsHtml = renderToStaticMarkup(
    React.createElement(SecureExamPage, {
      initialSession: instructionSession,
      onExitPortal: () => {},
    })
  );
  assert.ok(instructionsHtml.includes('Enter secure examination'));
  assert.ok(instructionsHtml.includes('Level 1 — Web Secure Mode'));
  assertNoAntiPatterns(instructionsHtml, 'SecureExamPage instructions');

  const activeHtml = renderToStaticMarkup(
    React.createElement(SecureExamPage, {
      initialSession: {
        ...instructionSession,
        status: 'active',
        startedAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + 3600_000).toISOString(),
      },
      onExitPortal: () => {},
    })
  );
  assert.ok(activeHtml.includes('Question navigator'));
  assert.ok(activeHtml.includes('Explain three core functions of a router'));
  assert.ok(activeHtml.includes('Review and submit'));
  assertNoAntiPatterns(activeHtml, 'SecureExamPage active');

  const onlineHtml = renderToStaticMarkup(
    React.createElement(OnlineExamsPage, {
      onNavigate: () => {},
      onNotify: () => {},
      onRefresh: () => {},
    })
  );
  assert.ok(onlineHtml.includes('Launch Secure Exam Mode'));
  assert.ok(onlineHtml.includes('Computer Networking CAT'));
  assertNoAntiPatterns(onlineHtml, 'OnlineExamsPage');

  const supervisorHtml = renderToStaticMarkup(
    React.createElement(SecureExamSupervisorPanel, {
      onNotify: () => {},
    })
  );
  assert.ok(supervisorHtml.includes('Live Candidate Sessions'));
  assert.ok(supervisorHtml.includes('Security Incidents Review Queue'));
  assert.ok(supervisorHtml.includes('Require Safe Exam Browser'));
  assert.ok(supervisorHtml.includes('Block prohibited keyboard shortcuts'));
  assertNoAntiPatterns(supervisorHtml, 'SecureExamSupervisorPanel');

  const dashboardHtml = renderToStaticMarkup(
    React.createElement(ExaminationSupervisorDashboard, {
      onNotify: () => {},
    })
  );
  assert.ok(dashboardHtml.includes('Active Exam Sessions'));
  assert.ok(dashboardHtml.includes('Connection Status'));
  assert.ok(dashboardHtml.includes('Dedicated Security Log Viewer'));
  assert.ok(dashboardHtml.includes('Incident Reports Queue'));
  assert.ok(dashboardHtml.includes('Brian Kipkorir'));
  assertNoAntiPatterns(dashboardHtml, 'ExaminationSupervisorDashboard');

  const closedModalHtml = renderToStaticMarkup(
    React.createElement(IncidentReviewModal, {
      isOpen: false,
      incident: null,
      onClose: () => {},
    })
  );
  assert.equal(closedModalHtml, '');

  const overviewForModal = secureExamService.getSupervisorOverview();
  const sampleIncident = overviewForModal.incidents[0];
  const sampleEvents = overviewForModal.securityEvents.filter(
    (ev) => ev.sessionId === sampleIncident.sessionId
  );
  const openModalHtml = renderToStaticMarkup(
    React.createElement(IncidentReviewModal, {
      isOpen: true,
      incident: sampleIncident,
      events: sampleEvents,
      serverConnected: false,
      onClose: () => {},
    })
  );
  assert.ok(openModalHtml.includes('Tab Hidden'));
  assert.ok(openModalHtml.includes('Fullscreen Exit'));
  assert.ok(openModalHtml.includes('Dismiss'));
  assert.ok(openModalHtml.includes('Under Review'));
  assert.ok(openModalHtml.includes('Confirmed'));
  assertNoAntiPatterns(openModalHtml, 'IncidentReviewModal');

  // Verify SecureExamLayout messaging UI (Ask Supervisor trigger + unread supervisor instruction banner)
  const seededPreviewMsgs = createSeededSupervisorPreviewMessages();
  const layoutMessagingHtml = renderToStaticMarkup(
    React.createElement(PagesSecureExamLayout, {
      title: 'Computer Networking CAT',
      subject: 'ICT 204',
      candidateName: 'Brian Kipkorir',
      candidateRegNo: 'HCA/STU/2026/014',
      durationMinutes: 60,
      remainingSeconds: 1800,
      saveState: 'saved',
      messages: seededPreviewMsgs,
      messagingConnection: 'connected',
      onSendHelpMessage: () => {},
      onMarkMessagesRead: () => {},
      onSubmit: () => {},
      children: React.createElement('div', null, 'Question workspace'),
    })
  );
  assert.ok(layoutMessagingHtml.includes('Ask Supervisor'));
  assert.ok(layoutMessagingHtml.includes('Supervisor Instruction'));
  assert.ok(layoutMessagingHtml.includes('Click Re-enter Fullscreen and continue your assessment'));
  assertNoAntiPatterns(layoutMessagingHtml, 'SecureExamLayout messaging');

  // Verify ExaminationSupervisorDashboard renders messaging interface
  assert.ok(dashboardHtml.includes('Candidate Help Requests &amp; Direct Instructions'));
  assert.ok(dashboardHtml.includes('Help Requests'));
  assert.ok(dashboardHtml.includes('Broadcast to Exam Cohort'));
  assert.ok(dashboardHtml.includes('Send Instruction'));
});

test('secureExamService enforces messaging ownership, cohort broadcast, read state, and idempotent merging', () => {
  const session = secureExamService.startExamSession({
    examId: 'sec-exam-net-cat',
    studentId: 'stu-chat-1',
    studentRegNo: 'HCA/STU/2026/099',
    studentName: 'Grace Muthoni',
  });

  // Blank message is rejected
  assert.throws(
    () =>
      secureExamService.sendStudentHelpMessage({
        sessionId: session.id,
        studentId: 'stu-chat-1',
        body: '   ',
      }),
    (err: unknown) => err instanceof SecureExamHttpError && err.statusCode === 400
  );

  // Another student cannot read or send in stu-chat-1's session
  assert.throws(
    () => secureExamService.listSessionMessages(session.id, 'stu-other'),
    (err: unknown) => err instanceof SecureExamHttpError && err.statusCode === 404
  );
  assert.throws(
    () =>
      secureExamService.sendStudentHelpMessage({
        sessionId: session.id,
        studentId: 'stu-other',
        body: 'Unauthorized help request',
      }),
    (err: unknown) => err instanceof SecureExamHttpError && err.statusCode === 404
  );

  const helpMsg = secureExamService.sendStudentHelpMessage({
    sessionId: session.id,
    studentId: 'stu-chat-1',
    priority: 'URGENT',
    body: 'Diagram in Question 1 is not visible on screen.',
  });
  assert.equal(helpMsg.senderRole, 'STUDENT');
  assert.equal(helpMsg.priority, 'URGENT');
  assert.equal(helpMsg.readBySupervisor, false);

  const supReply = secureExamService.sendSupervisorMessage({
    sessionId: session.id,
    actorId: 'usr-exam-01',
    actorName: 'Dr. Kiprop Chemweno',
    priority: 'URGENT',
    body: 'Refresh once safely — your answers and timer stay intact.',
  });
  assert.equal(supReply.senderRole, 'SUPERVISOR');
  assert.equal(supReply.readByStudent, false);

  const broadcast = secureExamService.broadcastSupervisorInstruction({
    examId: 'sec-exam-net-cat',
    actorId: 'usr-exam-01',
    actorName: 'Dr. Kiprop Chemweno',
    priority: 'NORMAL',
    body: 'All candidates: Question 3 asks for three distinct TCP protocols.',
  });
  assert.ok(broadcast.length >= 2);

  const readRes = secureExamService.markSessionMessagesRead({
    sessionId: session.id,
    readerRole: 'STUDENT',
    studentId: 'stu-chat-1',
  });
  assert.equal(readRes.updatedCount, 2);

  // Idempotent merge prevents duplicates
  const thread = secureExamService.listSessionMessages(session.id, 'stu-chat-1');
  const merged = mergeMessagesIdempotently(thread, [thread[0], helpMsg]);
  assert.equal(merged.length, thread.length);
});

test('examMessagingWs enforces cookie auth, room isolation, and real-time message delivery over WebSocket', async () => {
  const server = http.createServer((_req, res) => {
    res.statusCode = 404;
    res.end();
  });
  attachExamMessagingWebSocket(server);

  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve());
  });

  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const port = address.port;

  // Pick a real staff account from store with EXAMINATIONS_MANAGE permission
  const db = getDb();
  const supervisorStaff =
    db.staffAccounts.find((s) => s.permissions.includes(STAFF_PERMISSIONS.EXAMINATIONS_MANAGE)) ??
    db.staffAccounts[0];
  assert.ok(supervisorStaff);

  const staffToken = createSessionToken({
    userId: supervisorStaff.id,
    role: supervisorStaff.role,
    iat: Date.now(),
  });
  const staffCookie = `${SESSION_COOKIE_NAME}=${encodeURIComponent(staffToken)}`;

  const studentSession = secureExamService.startExamSession({
    examId: 'sec-exam-net-cat',
    studentId: supervisorStaff.id,
    studentRegNo: supervisorStaff.employeeNumber,
    studentName: supervisorStaff.fullName,
  });

  try {
    // Unauthenticated WebSocket upgrade must be rejected
    await assert.rejects(
      () =>
        new Promise<void>((resolve, reject) => {
          const unauthWs = new WebSocket(`ws://127.0.0.1:${port}/ws/exam-messages?role=supervisor`);
          unauthWs.on('open', () => {
            unauthWs.close();
            resolve();
          });
          unauthWs.on('error', (err) => reject(err));
        })
    );

    const supWs = new WebSocket(`ws://127.0.0.1:${port}/ws/exam-messages?role=supervisor`, {
      headers: { Cookie: staffCookie },
    });
    const stuWs = new WebSocket(
      `ws://127.0.0.1:${port}/ws/exam-messages?role=student&sessionId=${encodeURIComponent(
        studentSession.id
      )}`,
      { headers: { Cookie: staffCookie } }
    );

    const supReceived: unknown[] = [];
    const stuReceived: unknown[] = [];

    await Promise.all([
      new Promise<void>((resolve, reject) => {
        supWs.on('message', (raw) => {
          supReceived.push(JSON.parse(raw.toString('utf8')));
          if (supReceived.length === 1) resolve();
        });
        supWs.on('error', reject);
      }),
      new Promise<void>((resolve, reject) => {
        stuWs.on('message', (raw) => {
          stuReceived.push(JSON.parse(raw.toString('utf8')));
          if (stuReceived.length === 1) resolve();
        });
        stuWs.on('error', reject);
      }),
    ]);

    assert.equal((supReceived[0] as { type: string }).type, 'exam:messages:init');
    assert.equal((stuReceived[0] as { type: string }).type, 'exam:messages:init');

    // Supervisor sends direct instruction via WebSocket -> student receives immediately
    const receivedByStudentPromise = new Promise<{
      type: string;
      message: { body: string; senderRole: string };
    }>((resolve) => {
      stuWs.on('message', (raw) => {
        const parsed = JSON.parse(raw.toString('utf8')) as {
          type: string;
          message: { body: string; senderRole: string };
        };
        if (parsed.type === 'exam:message:created') resolve(parsed);
      });
    });

    supWs.send(
      JSON.stringify({
        type: 'exam:message:send',
        sessionId: studentSession.id,
        priority: 'URGENT',
        body: 'Proceed directly to Question 2 while Question 1 image refreshes.',
      })
    );

    const delivered = await receivedByStudentPromise;
    assert.equal(delivered.type, 'exam:message:created');
    assert.equal(delivered.message.senderRole, 'SUPERVISOR');
    assert.ok(delivered.message.body.includes('Proceed directly to Question 2'));

    supWs.terminate();
    stuWs.terminate();
  } finally {
    server.closeAllConnections?.();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test('Phase 10B supervisor time extension, session restoration, reports, SSE pub/sub, and dashboard UI work cleanly', async () => {
  // Reject invalid bounds or short justification on extendSessionTime
  assert.throws(
    () =>
      secureExamService.extendSessionTime({
        sessionId: 'EXAM-SESSION-001',
        additionalSeconds: 30,
        reason: 'Valid reason',
        actorId: 'staff-01',
        actorName: 'Dr. Kiprop Chemweno',
      }),
    (err: unknown) => err instanceof SecureExamHttpError && err.statusCode === 400
  );

  assert.throws(
    () =>
      secureExamService.extendSessionTime({
        sessionId: 'EXAM-SESSION-001',
        additionalSeconds: 600,
        reason: 'no',
        actorId: 'staff-01',
        actorName: 'Dr. Kiprop Chemweno',
      }),
    (err: unknown) => err instanceof SecureExamHttpError && err.statusCode === 400
  );

  const beforeExpiryMs = new Date(
    getDb().secureExamSessions.find((s) => s.id === 'EXAM-SESSION-001')!.expiresAt
  ).getTime();

  const extended = secureExamService.extendSessionTime({
    sessionId: 'EXAM-SESSION-001',
    additionalSeconds: 900,
    reason: 'Approved 15-minute accommodation after lab power switchover.',
    actorId: 'staff-01',
    actorName: 'Dr. Kiprop Chemweno',
  });
  assert.ok(new Date(extended.expiresAt).getTime() >= beforeExpiryMs + 900 * 1000);
  assert.equal(extended.timeAdjustments?.length, 1);

  // Simulate expired session and restore it
  const db = getDb();
  const target = db.secureExamSessions.find((s) => s.id === 'EXAM-SESSION-001')!;
  target.status = 'EXPIRED';
  target.expiresAt = new Date(Date.now() - 60_000).toISOString();
  saveDb(db);

  const restored = secureExamService.restoreSession({
    sessionId: 'EXAM-SESSION-001',
    reason: 'Campus Wi-Fi drop verified by invigilator.',
    graceSeconds: 600,
    actorId: 'staff-01',
    actorName: 'Dr. Kiprop Chemweno',
  });
  assert.equal(restored.status, 'ACTIVE');
  assert.ok(new Date(restored.expiresAt).getTime() > Date.now());

  const reports = secureExamService.getExamReports('sec-exam-net-cat');
  assert.ok(reports.attendance.length >= 1);
  assert.ok(reports.attendance.some((a) => a.sessionId === 'EXAM-SESSION-001'));
  assert.ok(reports.auditLogs.some((a) => a.action === 'SUPERVISOR_EXTEND_TIME'));

  // SSE examEventsStream pub/sub check
  const { examEventsStream } = await import('../server/modules/exams/secure/examEventsStream.ts');
  const chunks: string[] = [];
  const fakeRes = {
    setHeader() {},
    flushHeaders() {},
    write(chunk: string) {
      chunks.push(chunk);
      return true;
    },
  };
  const unsubscribe = examEventsStream.subscribe(fakeRes as never, 'sec-exam-net-cat');
  examEventsStream.publish('supervisor.action', {
    examId: 'sec-exam-net-cat',
    sessionId: 'EXAM-SESSION-001',
    action: 'EXTEND_TIME',
  });
  examEventsStream.publish('supervisor.action', {
    examId: 'other-exam',
    sessionId: 'EXAM-OTHER',
    action: 'EXTEND_TIME',
  });
  unsubscribe();
  assert.equal(chunks.some((c) => c.includes('event: connected')), true);
  assert.equal(chunks.some((c) => c.includes('EXAM-SESSION-001')), true);
  assert.equal(chunks.some((c) => c.includes('EXAM-OTHER')), false);

  // Dashboard SSR renders Phase 10B controls cleanly
  const dashboardHtml = renderToStaticMarkup(
    React.createElement(ExaminationSupervisorDashboard, { onNotify: () => {} })
  );
  assertNoAntiPatterns(dashboardHtml, 'ExaminationSupervisorDashboard Phase 10B');
  assert.ok(dashboardHtml.includes('Inspect / Time'));
  assert.ok(dashboardHtml.includes('Attendance &amp; Security Reports (CSV)'));
  assert.ok(dashboardHtml.includes('Supervisor Audit Trail'));
});

test('student examination identity accepts a registered student', () => {
  const identity = resolveStudentIdentity({
    portalUser: {
      uid: 'student-001',
      registrationNumber: 'HCA/STU/2026/001',
      fullName: 'Test Student',
      primaryRole: 'STUDENT',
    },
  } as never);

  assert.deepEqual(identity, {
    studentId: 'student-001',
    studentRegNo: 'HCA/STU/2026/001',
    studentName: 'Test Student',
  });
});

test('staff cannot access student examination candidate identity', () => {
  assert.throws(
    () =>
      resolveStudentIdentity({
        staffUser: {
          id: 'staff-001',
          employeeNumber: 'HCA/STAFF/2026/001',
          fullName: 'Test Lecturer',
        },
      } as never),
    (error: unknown) =>
      error instanceof SecureExamHttpError && error.statusCode === 403
  );
});

test('non-student portal roles cannot become examination candidates', () => {
  assert.throws(
    () =>
      resolveStudentIdentity({
        portalUser: {
          uid: 'staff-001',
          registrationNumber: 'HCA/STAFF/2026/001',
          fullName: 'Test Lecturer',
          primaryRole: 'LECTURER',
        },
      } as never),
    (error: unknown) =>
      error instanceof SecureExamHttpError && error.statusCode === 403
  );
});

test('student without registration number cannot start examination', () => {
  assert.throws(
    () =>
      resolveStudentIdentity({
        portalUser: {
          uid: 'student-001',
          registrationNumber: null,
          fullName: 'Test Student',
          primaryRole: 'STUDENT',
        },
      } as never),
    (error: unknown) =>
      error instanceof SecureExamHttpError && error.statusCode === 403
  );
});



```

---

## `tests/skeletonComponents.test.ts`

```typescript
import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  Phase4ModuleSkeleton,
  PortalTableSkeleton,
  SkeletonBlock,
  SkeletonCardList,
  SkeletonPageHeader,
  SkeletonStatGrid,
  SkeletonTable,
  SkeletonText,
  SkeletonToolbar,
} from '../src/components/ui/PortalUI.tsx';
import type { StudentPortalSection } from '../src/services/studentPortalService.ts';

const PHASE_4_SECTIONS: StudentPortalSection[] = [
  'examinations',
  'results',
  'timetable',
  'calendar',
  'elearning',
  'library',
  'documents',
  'notifications',
  'appeals',
  'finance',
  'receipts',
  'course-registration',
];

function assertNoAntiPatterns(html: string, context: string): void {
  assert.equal(html.includes('animate-pulse'), false, `${context}: must not use animate-pulse`);
  assert.equal(/\sstyle="/i.test(html), false, `${context}: must not emit inline style attributes`);
  assert.equal(html.includes('hitech-skeleton'), true, `${context}: must use hitech-skeleton design class`);
}

test('Skeleton primitives render design-token classes without animate-pulse or inline styles', () => {
  const blockHtml = renderToStaticMarkup(
    React.createElement(SkeletonBlock, { className: 'h-6 w-48', radius: 'xl' })
  );
  assertNoAntiPatterns(blockHtml, 'SkeletonBlock');
  assert.match(blockHtml, /aria-hidden="true"/);
  assert.match(blockHtml, /rounded-xl/);

  const textHtml = renderToStaticMarkup(
    React.createElement(SkeletonText, { lines: 3, lastLineWidth: 'w-1/2' })
  );
  assertNoAntiPatterns(textHtml, 'SkeletonText');
  assert.match(textHtml, /w-1\/2/);

  const headerHtml = renderToStaticMarkup(
    React.createElement(SkeletonPageHeader, { showAction: true })
  );
  assertNoAntiPatterns(headerHtml, 'SkeletonPageHeader');
  assert.match(headerHtml, /var\(--surface\)/);
  assert.match(headerHtml, /var\(--border-subtle\)/);

  const statsHtml = renderToStaticMarkup(React.createElement(SkeletonStatGrid, { count: 3 }));
  assertNoAntiPatterns(statsHtml, 'SkeletonStatGrid');
  assert.match(statsHtml, /sm:grid-cols-3/);

  const toolbarHtml = renderToStaticMarkup(
    React.createElement(SkeletonToolbar, { showFilters: true, filterCount: 4 })
  );
  assertNoAntiPatterns(toolbarHtml, 'SkeletonToolbar');
});

test('SkeletonTable, PortalTableSkeleton, and SkeletonCardList enforce accessible status semantics', () => {
  const tableHtml = renderToStaticMarkup(
    React.createElement(SkeletonTable, {
      rows: 4,
      columns: 5,
      showHeader: true,
      label: 'Loading exam schedule...',
    })
  );
  assertNoAntiPatterns(tableHtml, 'SkeletonTable');
  assert.match(tableHtml, /role="status"/);
  assert.match(tableHtml, /aria-live="polite"/);
  assert.match(tableHtml, /aria-busy="true"/);
  assert.match(tableHtml, /class="sr-only">Loading exam schedule\.\.\.<\/span>/);

  const legacyAliasHtml = renderToStaticMarkup(
    React.createElement(PortalTableSkeleton, { rows: 3 })
  );
  assertNoAntiPatterns(legacyAliasHtml, 'PortalTableSkeleton');
  assert.match(legacyAliasHtml, /role="status"/);
  assert.match(legacyAliasHtml, /aria-busy="true"/);

  const cardsHtml = renderToStaticMarkup(
    React.createElement(SkeletonCardList, {
      items: 2,
      columns: 2,
      showMeta: true,
      showAction: true,
      label: 'Loading digital holdings...',
    })
  );
  assertNoAntiPatterns(cardsHtml, 'SkeletonCardList');
  assert.match(cardsHtml, /role="status"/);
  assert.match(cardsHtml, /aria-busy="true"/);
  assert.match(cardsHtml, /md:grid-cols-2/);
  assert.match(cardsHtml, /Loading digital holdings\.\.\./);
});

test('Phase4ModuleSkeleton covers all Phase 4 student portal modules with consistent accessible markup', () => {
  for (const section of PHASE_4_SECTIONS) {
    const html = renderToStaticMarkup(
      React.createElement(Phase4ModuleSkeleton, {
        section,
        includeHeader: true,
      })
    );
    assertNoAntiPatterns(html, `Phase4ModuleSkeleton(${section})`);
    assert.match(html, /role="status"/);
    assert.match(html, /aria-live="polite"/);
    assert.match(html, /aria-busy="true"/);
    assert.match(html, /var\(--surface\)/);
    assert.match(html, /var\(--border-subtle\)/);
    assert.match(html, new RegExp(`Loading ${section.replace(/-/g, ' ')} module\\.\\.\\.`));
  }
});
```

---

## `tests/sprint17QuestionBank.test.ts`

```typescript
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import { registerHooks } from 'node:module';
import path from 'node:path';
import test, { after, beforeEach } from 'node:test';
import express from 'express';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

registerHooks({
  load(url, context, nextLoad) {
    if (url.endsWith('.css')) {
      return { format: 'module', shortCircuit: true, source: 'export default {};' };
    }
    if (/\.(jpg|jpeg|png|svg|webp|gif)$/i.test(url)) {
      return {
        format: 'module',
        shortCircuit: true,
        source: 'export default "/stub-asset.jpg";',
      };
    }
    return nextLoad(url, context);
  },
});

const dbFilePath = path.join(process.cwd(), '.data', 'hitech-portal-db.json');
const hadExistingDbFile = fs.existsSync(dbFilePath);
const originalDbFileContents = hadExistingDbFile ? fs.readFileSync(dbFilePath, 'utf8') : null;

const { getDb, saveDb } = await import('../server/data/store.ts');
const { createCertificationSeed } = await import(
  '../server/modules/certification/certification.seed.ts'
);
const { createTeachingModuleSeed } = await import(
  '../server/modules/teaching/teaching.seed.ts'
);
const { createQrModuleSeed } = await import('../server/modules/qr/qr.seed.ts');
const { CertificationHttpError, certificationService } = await import(
  '../server/modules/certification/certification.service.ts'
);
const { examAdminRoutes } = await import(
  '../server/modules/certification/certification.routes.ts'
);
const { QrHttpError, hashQrToken, qrService } = await import(
  '../server/modules/qr/qr.service.ts'
);
const { default: qrCodesRouter } = await import('../server/modules/qr/qr.routes.ts');
const { SESSION_COOKIE_NAME, createSessionToken } = await import(
  '../server/middleware/auth.ts'
);
const { default: ExamAdminQuestionBankWorkspace } = await import(
  '../src/modules/certification/ExamAdminQuestionBankWorkspace.tsx'
);
const { default: AdminCertificationWorkspace } = await import(
  '../src/modules/certification/AdminCertificationWorkspace.tsx'
);
const { default: QrManagementWorkspace } = await import(
  '../src/modules/qr/QrManagementWorkspace.tsx'
);
const { STAFF_ACCOUNTS } = await import('../src/config/staff-navigation.ts');

const adminActor = { id: 'usr-admin-001', name: 'Grace Nyambura', role: 'ADMIN' };
const lecturerActor = { id: 'usr-lect-001', name: 'Dr. Peter Otieno', role: 'LECTURER' };
const examOfficerActor = {
  id: 'usr-exam-001',
  name: 'Dr. Kiprop Chemweno',
  role: 'EXAMINATIONS_OFFICER',
};

function assertCleanMarkup(html: string, context: string): void {
  assert.equal(html.includes('animate-pulse'), false, `${context}: must not contain animate-pulse`);
  assert.equal(/\sstyle="/i.test(html), false, `${context}: must not contain inline style attributes`);
  assert.equal(html.includes('border-l-4'), false, `${context}: must not contain border-l-4`);
}

function makeStaffCookie(userId: string, role: string): string {
  const token = createSessionToken({ userId, role: role as any, iat: Date.now() });
  return `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`;
}

async function withExamApiServer(fn: (baseUrl: string) => Promise<void>) {
  const app = express();
  app.use(express.json());
  app.use('/api/exam-admin', examAdminRoutes);
  app.use('/api/qr-codes', qrCodesRouter);
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : 0;
  try {
    await fn(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

beforeEach(() => {
  const db = getDb();
  db.certificationState = createCertificationSeed();
  const teaching = createTeachingModuleSeed();
  db.attendanceSessions = teaching.attendanceSessions;
  db.studentAbsenceCases = teaching.studentAbsenceCases;
  const qr = createQrModuleSeed();
  db.qrCodes = qr.qrCodes;
  db.qrScanLogs = qr.qrScanLogs;
  saveDb(db);
});

after(() => {
  if (hadExistingDbFile && originalDbFileContents !== null) {
    fs.writeFileSync(dbFilePath, originalDbFileContents, 'utf8');
  } else if (!hadExistingDbFile && fs.existsSync(dbFilePath)) {
    fs.unlinkSync(dbFilePath);
  }
});

test('Sprint 1.7 Question Bank RBAC blocks unauthorized roles and enforces Lecturer vs Moderator approval gates', async () => {
  await withExamApiServer(async (baseUrl) => {
    const unauth = await fetch(`${baseUrl}/api/exam-admin/dashboard`);
    assert.equal(unauth.status, 401);

    const financeRes = await fetch(`${baseUrl}/api/exam-admin/question-bank`, {
      headers: { Cookie: makeStaffCookie('usr-fin-001', 'FINANCE_OFFICER') },
    });
    assert.equal(financeRes.status, 403);

    const libRes = await fetch(`${baseUrl}/api/exam-admin/question-bank`, {
      headers: { Cookie: makeStaffCookie('usr-lib-001', 'LIBRARIAN') },
    });
    assert.equal(libRes.status, 403);

    // Lecturer can create a draft question
    const createRes = await fetch(`${baseUrl}/api/exam-admin/questions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: makeStaffCookie('usr-lecturer-kamau', 'LECTURER'),
      },
      body: JSON.stringify({
        title: 'Lecturer Draft Item',
        examBody: 'ICDL',
        programmeId: 'prog-icdl-001',
        moduleCode: 'ICDL-M04',
        topic: 'Pivot Tables',
        questionType: 'SINGLE_CHOICE_MCQ',
        difficulty: 'MEDIUM',
        marks: 4,
        prompt: 'Which tool summarizes large spreadsheet datasets dynamically?',
        options: ['PivotTable', 'Spell Check', 'Page Break', 'Print Preview'],
        correctAnswerKey: 'PivotTable',
      }),
    });
    assert.equal(createRes.status, 201);
    const createdJson = (await createRes.json()) as { data: { id: string; status: string } };
    assert.equal(createdJson.data.status, 'DRAFT');

    // Lecturer cannot approve a question (403)
    const lectApproveRes = await fetch(
      `${baseUrl}/api/exam-admin/questions/${createdJson.data.id}/approve`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: makeStaffCookie('usr-lecturer-kamau', 'LECTURER'),
        },
        body: JSON.stringify({ status: 'APPROVED', comment: 'Self-approval attempt' }),
      }
    );
    assert.equal(lectApproveRes.status, 403);

    // Examinations Officer CAN approve
    const examApproveRes = await fetch(
      `${baseUrl}/api/exam-admin/questions/${createdJson.data.id}/approve`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: makeStaffCookie('usr-exam-001', 'EXAMINATIONS_OFFICER'),
        },
        body: JSON.stringify({ status: 'APPROVED', comment: 'Moderated and approved' }),
      }
    );
    assert.equal(examApproveRes.status, 200);
    const approvedJson = (await examApproveRes.json()) as { data: { status: string } };
    assert.equal(approvedJson.data.status, 'APPROVED');
  });
});

test('Sprint 1.7 supports all 13 question types, 9-dimension filtering, CSV formula safety, batch JSON import as DRAFT, and paper randomization', async () => {
  const types = [
    'SINGLE_CHOICE_MCQ',
    'MULTIPLE_RESPONSE_MCQ',
    'TRUE_FALSE',
    'SHORT_ANSWER',
    'ESSAY',
    'FILL_IN_BLANKS',
    'MATCHING',
    'ORDERING',
    'NUMERICAL',
    'PRACTICAL_TASK',
    'PROGRAMMING_CODE',
    'PRONUNCIATION_AUDIO',
    'SPELLING_LANGUAGE',
  ] as const;

  for (const qType of types) {
    const q = certificationService.createQuestion(
      {
        title: `Test ${qType}`,
        examBody: 'ICDL',
        programmeId: 'prog-icdl-001',
        moduleCode: 'ICDL-M04',
        topic: 'Multi-type Validation',
        questionType: qType,
        difficulty: 'MEDIUM',
        marks: 2,
        prompt: `Prompt for ${qType} assessment check`,
        options:
          qType === 'SINGLE_CHOICE_MCQ' || qType === 'MULTIPLE_RESPONSE_MCQ'
            ? ['A', 'B', 'C']
            : qType === 'TRUE_FALSE'
            ? ['True', 'False']
            : undefined,
        correctAnswerKey: qType === 'TRUE_FALSE' ? 'True' : 'Sample Answer',
        programmingLanguage: qType === 'PROGRAMMING_CODE' ? 'python' : undefined,
      },
      lecturerActor
    );
    assert.equal(q.questionType, qType);
    assert.equal(q.status, 'DRAFT');
  }

  // 9-dimension filter check
  const filtered = certificationService.listQuestions({
    examBody: 'ICDL',
    questionType: 'PROGRAMMING_CODE',
    status: 'DRAFT',
    authorId: lecturerActor.id,
  });
  assert.equal(filtered.length, 1);

  // CSV export neutralizes formula injection
  certificationService.createQuestion(
    {
      title: 'Formula Export Check',
      examBody: 'ICDL',
      programmeId: 'prog-icdl-001',
      moduleCode: 'ICDL-M04',
      topic: 'Security',
      questionType: 'SHORT_ANSWER',
      difficulty: 'EASY',
      marks: 2,
      prompt: '=SUM(A1:A10) dangerous spreadsheet formula stem',
      correctAnswerKey: '=CMD|calc',
    },
    lecturerActor
  );
  const exported = certificationService.exportQuestionsCsv({ examBody: 'ICDL' });
  assert.ok(exported.csv.includes("'=SUM(A1:A10)"), 'CSV must neutralize leading = in cells');

  // Batch JSON import forces all questions into DRAFT even if input asks for APPROVED
  const batch = certificationService.importQuestionsBatch(
    {
      questions: [
        {
          examBody: 'KASNEB',
          programmeId: 'prog-cpa',
          moduleCode: 'CPA-F1',
          topic: 'IFRS',
          questionType: 'TRUE_FALSE',
          difficulty: 'EASY',
          marks: 2,
          prompt: 'Accrual accounting recognizes revenue when earned rather than received.',
          options: ['True', 'False'],
          correctAnswerKey: 'True',
          status: 'APPROVED' as any,
        },
      ],
    },
    lecturerActor
  );
  assert.equal(batch.importedCount, 1);
  assert.equal(batch.questions[0].status, 'DRAFT');

  // AI Draft generation detects similarity warning and stays DRAFT
  const aiRes = await certificationService.generateAiDraftQuestions(
    {
      programmeId: 'prog-icdl-001',
      moduleCode: 'ICDL-M04',
      topic: 'Spreadsheets',
      count: 2,
    },
    lecturerActor
  );
  assert.equal(aiRes.createdCount, 2);
  assert.ok(aiRes.questions.every((q) => q.status === 'DRAFT' && q.aiAssistedDraft));

  // Paper seeded randomization preview
  const previewA = certificationService.previewExamPaper('paper-icdl-m04', {
    seed: 'CAND-001',
    includeAnswerKey: false,
  });
  assert.equal('correctAnswerKey' in (previewA.questions[0] || {}), false);
});

test('Central QR System enforces SHA-256 hashing, attendance check-in, duplicate blocking, expiry, revocation, and role separation', () => {
  const lecturerQrActor = {
    id: 'usr-lecturer-kamau',
    name: 'Eng. Peter Kamau Njoroge',
    role: 'LECTURER',
    permissions: ['lecturer.attendance.mark'],
    isStudent: false,
  };
  const studentAmina = {
    id: 'stu-001',
    name: 'Amina Wanjiku Kamau',
    role: 'STUDENT',
    permissions: [],
    registrationNumber: 'HCA/STU/2026/001',
    isStudent: true,
  };
  const studentUnenrolled = {
    id: 'stu-999',
    name: 'Unenrolled Visitor',
    role: 'STUDENT',
    permissions: [],
    registrationNumber: 'HCA/STU/2026/999',
    isStudent: true,
  };

  // Generate attendance QR for att-ses-002 (unlocked session where Amina is currently ABSENT)
  const minted = qrService.getAttendanceSessionQr('att-ses-002', lecturerQrActor, 10);
  assert.ok(minted.token.length >= 32);

  // Verify raw token is NOT persisted anywhere in db.qrCodes
  const db = getDb();
  const storedRecord = db.qrCodes.find((q) => q.id === minted.qrCode.id)!;
  assert.equal(storedRecord.tokenHash, hashQrToken(minted.token));
  assert.equal(JSON.stringify(storedRecord).includes(minted.token), false);

  // Non-student blocked from scanning CLASS_ATTENDANCE QR (403)
  assert.throws(
    () => qrService.scanQrCode({ token: minted.token }, lecturerQrActor),
    (err: unknown) => err instanceof QrHttpError && err.statusCode === 403
  );

  // Unenrolled student blocked (403)
  assert.throws(
    () => qrService.scanQrCode({ token: minted.token }, studentUnenrolled),
    (err: unknown) => err instanceof QrHttpError && err.statusCode === 403
  );

  // Enrolled student Amina scans -> marks PRESENT and updates attendance stats
  const scanOk = qrService.scanQrCode({ token: minted.token }, studentAmina);
  assert.equal(scanOk.status, 'SUCCESS');
  assert.equal(scanOk.attendance?.status, 'PRESENT');

  const updatedSession = db.attendanceSessions.find((s) => s.id === 'att-ses-002')!;
  const aminaRec = updatedSession.records.find(
    (r) => r.studentRegNo === 'HCA/STU/2026/001'
  )!;
  assert.equal(aminaRec.status, 'PRESENT');
  assert.equal(aminaRec.method, 'QR_CHECKIN');

  // Duplicate check-in is blocked (409) and logged as DUPLICATE
  assert.throws(
    () => qrService.scanQrCode({ token: minted.token }, studentAmina),
    (err: unknown) => err instanceof QrHttpError && err.statusCode === 409 && err.code === 'ALREADY_MARKED'
  );
  assert.ok(db.qrScanLogs.some((l) => l.qrCodeId === minted.qrCode.id && l.status === 'DUPLICATE'));

  // Revoke & renew lifecycle
  const revoked = qrService.revokeQrCode(minted.qrCode.id, lecturerQrActor, 'Session rotated');
  assert.equal(revoked.status, 'REVOKED');
  assert.throws(
    () => qrService.scanQrCode({ token: minted.token }, studentAmina),
    (err: unknown) => err instanceof QrHttpError && err.statusCode === 410 && err.code === 'QR_REVOKED'
  );

  const renewed = qrService.renewQrCode(minted.qrCode.id, lecturerQrActor, 15);
  assert.notEqual(renewed.token, minted.token);
  assert.equal(renewed.qrCode.status, 'ACTIVE');

  // Expired token rejection (410)
  const storedRenewed = db.qrCodes.find((q) => q.id === minted.qrCode.id)!;
  storedRenewed.expiresAt = '2020-01-01T00:00:00.000Z';
  saveDb(db);
  assert.throws(
    () => qrService.scanQrCode({ token: renewed.token }, studentAmina),
    (err: unknown) => err instanceof QrHttpError && err.statusCode === 410 && err.code === 'QR_EXPIRED'
  );

  // Student ID ownership isolation (student cannot fetch another student's QR)
  assert.throws(
    () => qrService.getAuthorizedStudentQr('HCA/STU/2026/025', studentAmina),
    (err: unknown) => err instanceof QrHttpError && err.statusCode === 403
  );
  const ownQr = qrService.getAuthorizedStudentQr('HCA/STU/2026/001', studentAmina);
  assert.equal(ownQr.type, 'STUDENT_ID');
  assert.equal('tokenHash' in ownQr, false);

  // Examination QR verification by Examinations Officer
  const examQr = qrService.createQrCode(
    {
      type: 'EXAMINATION',
      label: 'ICDL Spreadsheets Exam Gate',
      ownerUserId: 'HCA/STU/2026/001',
      referenceId: 'isess-001',
      referenceType: 'InvigilatorSession',
    },
    {
      id: examOfficerActor.id,
      name: examOfficerActor.name,
      role: 'EXAMINATIONS_OFFICER',
      permissions: ['exams.invigilate.sessions', 'admin.certification.manage'],
      isStudent: false,
    }
  );
  const examScan = qrService.scanQrCode(
    { token: examQr.token, purpose: 'EXAM_VERIFICATION' },
    {
      id: examOfficerActor.id,
      name: examOfficerActor.name,
      role: 'EXAMINATIONS_OFFICER',
      permissions: ['exams.invigilate.sessions'],
      isStudent: false,
    }
  );
  assert.equal(examScan.status, 'SUCCESS');
  assert.equal(examScan.verification?.candidate?.studentRegNo, 'HCA/STU/2026/001');
});

test('Certification Eligibility Engine enforces configurable programme pass marks and unit credits', async () => {
  // Ineligible candidate (incomplete modules)
  const blocked = certificationService.checkCertificationEligibility(
    'HCA/STU/2026/001',
    'prog-icdl-001'
  );
  assert.equal(blocked.eligible, false);
  assert.equal(blocked.programme.minimumPassMark, 75);
  assert.ok(blocked.issues.length > 0);

  // Eligible candidate (Mercy Nyambura)
  const eligible = certificationService.checkCertificationEligibility(
    'HCA/STU/2026/025',
    'prog-icdl-001'
  );
  assert.equal(eligible.eligible, true);
  assert.equal(eligible.credits.achieved, 6);
  assert.equal(eligible.credits.required, 6);
  assert.equal(eligible.issues.length, 0);

  // If a candidate has a released result BELOW minimumPassMark (e.g. 60% < 75% for ICDL), eligibility fails
  const db = getDb();
  db.certificationState.markingSubmissions.push({
    id: 'mrk-low-025',
    attemptRef: 'ATT-LOW-025',
    examId: 'sec-exam-icdl-m04',
    examTitle: 'ICDL Spreadsheets',
    examBody: 'ICDL',
    moduleCode: 'ICDL-M04',
    studentRegNo: 'HCA/STU/2026/025',
    studentName: 'Mercy Nyambura',
    objectiveScore: 30,
    manualScore: 30,
    totalMarks: 100,
    passMark: 75,
    lecturerFeedback: 'Below programme pass threshold.',
    moderationStatus: 'RELEASED',
    submittedAt: '2026-11-24T10:00:00.000Z',
    releasedAt: '2026-11-24T11:00:00.000Z',
  });
  saveDb(db);

  const failedByMark = certificationService.checkCertificationEligibility(
    'HCA/STU/2026/025',
    'prog-icdl-001'
  );
  assert.equal(failedByMark.eligible, false);
  assert.ok(
    failedByMark.issues.some((i) => i.includes('below programme minimum pass mark'))
  );

  // Endpoint exposes structured eligibility response
  await withExamApiServer(async (baseUrl) => {
    const res = await fetch(
      `${baseUrl}/api/exam-admin/certificates/eligibility/${encodeURIComponent(
        'HCA/STU/2026/001'
      )}?programmeId=prog-icdl-001`,
      { headers: { Cookie: makeStaffCookie('usr-admin-001', 'ADMIN') } }
    );
    assert.equal(res.status, 200);
    const json = (await res.json()) as { data: { eligible: boolean; issues: string[] } };
    assert.equal(json.data.eligible, false);
    assert.ok(json.data.issues.length > 0);
  });
});

test('Sprint 1.7 Question Bank, Admin Certification, and Central QR Workspaces render cleanly via SSR', () => {
  const sections = [
    'dashboard',
    'question-bank',
    'categories',
    'create-question',
    'question-review',
    'papers',
    'templates',
    'ai-assistant',
    'version-history',
    'reports',
  ] as const;

  for (const section of sections) {
    const html = renderToStaticMarkup(
      React.createElement(ExamAdminQuestionBankWorkspace, {
        initialView: section,
        userRole: 'ADMIN',
        userName: 'Grace Nyambura',
      })
    );
    assertCleanMarkup(html, `ExamAdminQuestionBankWorkspace(${section})`);
  }

  for (const tab of ['question-bank', 'results-certificates'] as const) {
    const html = renderToStaticMarkup(
      React.createElement(AdminCertificationWorkspace, {
        initialTab: tab,
        userRole: 'ADMIN',
        userName: 'Grace Nyambura',
      })
    );
    assertCleanMarkup(html, `AdminCertificationWorkspace(${tab})`);
  }

  const qrHtml = renderToStaticMarkup(
    React.createElement(QrManagementWorkspace, {
      user: STAFF_ACCOUNTS.ADMIN,
    })
  );
  assertCleanMarkup(qrHtml, 'QrManagementWorkspace');
});
```

---

## `tests/staffPortalRbac.test.ts`

```typescript
import assert from 'node:assert/strict';
import test from 'node:test';

import type { Request, Response, NextFunction } from 'express';

import {
  requirePermission,
  requireStaffPortalAuth,
} from '../server/middleware/auth.ts';

import {
  STAFF_PERMISSIONS,
} from '../server/modules/staff/staff.permissions.ts';

import {
  resolveStaffPermissionsForRole,
} from '../src/auth/auth-utils.ts';

import staffRoutes from '../server/modules/staff/staff.routes.ts';

test('server permissions do not inherit revoked role defaults', () => {
  const permissions = resolveStaffPermissionsForRole(
    'ADMIN',
    ['staff.dashboard.view']
  );

  assert.deepEqual(
    permissions,
    ['staff.dashboard.view']
  );

  assert.equal(
    permissions.includes(STAFF_PERMISSIONS.USERS_CREATE),
    false
  );
});

test('empty server permissions grant no permissions', () => {
  assert.deepEqual(
    resolveStaffPermissionsForRole('ADMIN', []),
    []
  );
});

test('missing server permissions fail closed', () => {
  assert.deepEqual(
    resolveStaffPermissionsForRole('ADMIN'),
    []
  );
});

test('duplicate permissions are removed', () => {
  assert.deepEqual(
    resolveStaffPermissionsForRole('LECTURER', [
      'staff.dashboard.view',
      'staff.dashboard.view',
      'staff.profile.view',
    ]),
    [
      'staff.dashboard.view',
      'staff.profile.view',
    ]
  );
});

test('staff dashboard permission rejects unauthorized users', () => {
  let statusCode = 200;
  let responseBody: unknown;
  let nextCalled = false;

  const req = {
    staffUser: {
      permissions: [],
    },
  } as unknown as Request;

  const res = {
    status(code: number) {
      statusCode = code;
      return this;
    },
    json(body: unknown) {
      responseBody = body;
      return this;
    },
  } as unknown as Response;

  const next: NextFunction = () => {
    nextCalled = true;
  };

  requirePermission(
    STAFF_PERMISSIONS.DASHBOARD_VIEW
  )(req, res, next);

  assert.equal(statusCode, 403);
  assert.equal(nextCalled, false);
  assert.ok(responseBody);
});

test('staff dashboard permission accepts assigned permissions', () => {
  let nextCalled = false;

  const req = {
    staffUser: {
      permissions: [
        STAFF_PERMISSIONS.DASHBOARD_VIEW,
      ],
    },
  } as unknown as Request;

  const res = {
    status() {
      return this;
    },
    json() {
      return this;
    },
  } as unknown as Response;

  const next: NextFunction = () => {
    nextCalled = true;
  };

  requirePermission(
    STAFF_PERMISSIONS.DASHBOARD_VIEW
  )(req, res, next);

  assert.equal(nextCalled, true);
});

test('staff session creation endpoint is removed', () => {
  const layers = (
    staffRoutes as unknown as {
      stack: Array<{
        route?: {
          path?: string;
          methods?: {
            post?: boolean;
          };
        };
      }>;
    }
  ).stack;

  const sessionCreationRoute = layers.find(
    (layer) =>
      layer.route?.path === '/session' &&
      layer.route.methods?.post
  );

  assert.equal(sessionCreationRoute, undefined);
});

test('staff session inspection endpoint remains available as GET', () => {
  const layers = (
    staffRoutes as unknown as {
      stack: Array<{
        route?: {
          path?: string;
          methods?: {
            get?: boolean;
          };
        };
      }>;
    }
  ).stack;

  const sessionRoute = layers.find(
    (layer) =>
      layer.route?.path === '/session' &&
      layer.route.methods?.get
  );

  assert.ok(sessionRoute);
});

test('requireStaffPortalAuth rejects missing or unauthenticated requests fail-closed', async () => {
  let statusCode = 200;
  const captured: { body: { code?: string; success?: boolean } | null } = {
    body: null,
  };
  let nextCalled = false;

  const req = { headers: {} } as unknown as Request;
  const res = {
    status(code: number) {
      statusCode = code;
      return this;
    },
    json(payload: { code?: string; success?: boolean }) {
      captured.body = payload;
      return this;
    },
  } as unknown as Response;

  await requireStaffPortalAuth(req, res, () => {
    nextCalled = true;
  });

  assert.equal(statusCode, 401);
  assert.equal(captured.body?.success, false);
  assert.equal(captured.body?.code, 'STAFF_PORTAL_AUTH_REQUIRED');
  assert.equal(nextCalled, false);
});
```

---

## `tests/studentAcademicApi.test.ts`

```typescript
import assert from 'node:assert/strict';
import test from 'node:test';
import type { Request, Response } from 'express';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { getDb } from '../server/data/store.ts';
import platformRoutes, {
  studentAcademicRoutes as platformStudentAcademicRoutes,
} from '../server/modules/platform/platform.routes.ts';
import {
  studentAcademicRoutes as teachingStudentAcademicRoutes,
} from '../server/modules/teaching/teaching.routes.ts';
import {
  resolveAcademicStudentIdentity,
  studentAcademicRoutes,
} from '../server/modules/student/studentAcademic.routes.ts';
import {
  StudentAcademicHttpError,
  studentAcademicService,
  type StoreData,
  type StudentAcademicIdentity,
} from '../server/modules/student/studentAcademic.service.ts';
import { isPostgresConfigured } from '../src/db/index.ts';
import CloudSqlAcademicRegistrationCard from '../src/modules/student/components/CloudSqlAcademicRegistrationCard.tsx';
import { getMyRegisteredUnits } from '../src/modules/student/services/studentAcademicApi.ts';
import {
  buildOfficialRegistrationFilename,
  exportOfficialRegistrationPdfBytes,
  extractApprovedRegistrations,
  type OfficialRegistrationPdfInput,
} from '../src/modules/student/services/registrationPdf.ts';

const STUDENT_AMINA: StudentAcademicIdentity = {
  studentId: 'uid-stu-001',
  pgUserId: 1001,
  studentRegNo: 'HCA/STU/2026/001',
  studentName: 'Amina Wanjiku Kamau',
  departmentId: 'dept-computing',
};

function createTestStore(): StoreData {
  const base = getDb();
  const cloned = structuredClone(base);

  // Ensure deterministic markingSubmissions across all moderation states
  cloned.certificationState.markingSubmissions = [
    {
      id: 'sub-rel-1',
      attemptRef: 'ATT-REL-001',
      examId: 'exam-icdl-1',
      examTitle: 'Computer Essentials Theory & Lab',
      examBody: 'ICDL',
      moduleCode: 'ICDL-101',
      studentRegNo: 'HCA/STU/2026/001',
      studentName: 'Amina Wanjiku Kamau',
      objectiveScore: 42,
      manualScore: 34,
      totalMarks: 100,
      passMark: 50,
      aiDraftScore: 30,
      aiDraftFeedback: 'INTERNAL AI DRAFT NOTE',
      lecturerFeedback: 'Strong foundational mastery.',
      practicalFeedback: 'All practical tasks verified.',
      moderatorNote: 'INTERNAL MODERATOR NOTE',
      moderationStatus: 'RELEASED',
      markedByName: 'Eng. Peter Kamau',
      moderatedByName: 'HOD Computing',
      approvedByName: 'Academic Registrar',
      submittedAt: '2026-05-10T10:00:00.000Z',
      releasedAt: '2026-05-12T12:00:00.000Z',
    },
    {
      id: 'sub-unrel-ai',
      attemptRef: 'ATT-UNREL-002',
      examId: 'exam-icdl-2',
      examTitle: 'Spreadsheets & Data Modeling',
      examBody: 'ICDL',
      moduleCode: 'ICDL-103',
      studentRegNo: 'HCA/STU/2026/001',
      studentName: 'Amina Wanjiku Kamau',
      objectiveScore: 20,
      manualScore: 15,
      totalMarks: 100,
      passMark: 50,
      aiDraftScore: 15,
      aiDraftFeedback: 'UNRELEASED AI DRAFT',
      lecturerFeedback: 'Pending final moderation.',
      moderationStatus: 'AI_DRAFT_PENDING_HUMAN_REVIEW',
      submittedAt: '2026-05-14T10:00:00.000Z',
    },
    {
      id: 'sub-unrel-mod',
      attemptRef: 'ATT-UNREL-003',
      examId: 'exam-icdl-3',
      examTitle: 'Database Systems Exam',
      examBody: 'ICDL',
      moduleCode: 'ICDL-104',
      studentRegNo: 'HCA/STU/2026/001',
      studentName: 'Amina Wanjiku Kamau',
      objectiveScore: 10,
      manualScore: 10,
      totalMarks: 100,
      passMark: 50,
      lecturerFeedback: 'Not yet released by Academic Board.',
      moderationStatus: 'MODERATED',
      submittedAt: '2026-05-15T10:00:00.000Z',
    },
    {
      id: 'sub-other-student-rel',
      attemptRef: 'ATT-OTHER-009',
      examId: 'exam-icdl-1',
      examTitle: 'Computer Essentials Theory & Lab',
      examBody: 'ICDL',
      moduleCode: 'ICDL-101',
      studentRegNo: 'HCA/STU/2026/014',
      studentName: 'Another Candidate',
      objectiveScore: 48,
      manualScore: 48,
      totalMarks: 100,
      passMark: 50,
      lecturerFeedback: 'Other student record.',
      moderationStatus: 'RELEASED',
      submittedAt: '2026-05-10T10:00:00.000Z',
      releasedAt: '2026-05-12T12:00:00.000Z',
    },
  ];

  return cloned;
}

test('resolveAcademicStudentIdentity rejects unauthenticated requests with 401', () => {
  assert.throws(
    () =>
      resolveAcademicStudentIdentity({
        query: {},
      } as unknown as Request),
    (err: unknown) => err instanceof StudentAcademicHttpError && err.statusCode === 401
  );
});

test('resolveAcademicStudentIdentity rejects staff and non-student portal accounts with 403', () => {
  assert.throws(
    () =>
      resolveAcademicStudentIdentity({
        staffUser: { id: 'stf-1', role: 'LECTURER' },
        query: {},
      } as unknown as Request),
    (err: unknown) => err instanceof StudentAcademicHttpError && err.statusCode === 403
  );

  assert.throws(
    () =>
      resolveAcademicStudentIdentity({
        portalUser: {
          uid: 'usr-lect-1',
          primaryRole: 'LECTURER',
          registrationNumber: 'HCA/STF/001',
          fullName: 'Lecturer One',
        },
        query: {},
      } as unknown as Request),
    (err: unknown) => err instanceof StudentAcademicHttpError && err.statusCode === 403
  );
});

test('resolveAcademicStudentIdentity rejects missing registrationNumber or cross-student query overrides with 403', () => {
  assert.throws(
    () =>
      resolveAcademicStudentIdentity({
        portalUser: {
          uid: 'uid-stu-001',
          primaryRole: 'STUDENT',
          registrationNumber: '',
          fullName: 'No Reg Student',
        },
        query: {},
      } as unknown as Request),
    (err: unknown) => err instanceof StudentAcademicHttpError && err.statusCode === 403
  );

  assert.throws(
    () =>
      resolveAcademicStudentIdentity({
        portalUser: {
          uid: 'uid-stu-001',
          primaryRole: 'STUDENT',
          registrationNumber: 'HCA/STU/2026/001',
          fullName: 'Amina Wanjiku Kamau',
        },
        query: { studentRegNo: 'HCA/STU/2026/014' },
      } as unknown as Request),
    (err: unknown) => err instanceof StudentAcademicHttpError && err.statusCode === 403
  );

  assert.throws(
    () =>
      resolveAcademicStudentIdentity({
        portalUser: {
          uid: 'uid-stu-001',
          primaryRole: 'STUDENT',
          registrationNumber: 'HCA/STU/2026/001',
          fullName: 'Amina Wanjiku Kamau',
        },
        query: { studentId: 'uid-stu-999' },
      } as unknown as Request),
    (err: unknown) => err instanceof StudentAcademicHttpError && err.statusCode === 403
  );
});

test('resolveAcademicStudentIdentity accepts authenticated STUDENT matching own identifiers', () => {
  const identity = resolveAcademicStudentIdentity({
    portalUser: {
      uid: 'uid-stu-001',
      pgUserId: 'pg-stu-001',
      primaryRole: 'STUDENT',
      registrationNumber: 'HCA/STU/2026/001',
      fullName: 'Amina Wanjiku Kamau',
      departmentId: 'dept-computing',
    },
    query: { studentRegNo: 'hca/stu/2026/001' },
  } as unknown as Request);

  assert.equal(identity.studentId, 'uid-stu-001');
  assert.equal(identity.studentRegNo, 'HCA/STU/2026/001');
});

test('getResults strictly excludes unreleased marks and other students records', async () => {
  const store = createTestStore();
  const data = await studentAcademicService.getResults(STUDENT_AMINA, {
    store,
    pgEnabled: false,
  });

  assert.equal(data.releasedOnly, true);
  assert.equal(data.results.length, 1);
  assert.equal(data.results[0].id, 'sub-rel-1');
  assert.equal(data.results[0].totalScore, 76);
  assert.equal(data.results[0].grade, 'A');
  assert.equal(data.results[0].gradePoints, 4.0);
  assert.equal('aiDraftScore' in data.results[0], false);
  assert.equal('moderatorNote' in data.results[0], false);
});

test('getProgress calculates GPA strictly from released results only', async () => {
  const store = createTestStore();
  const progress = await studentAcademicService.getProgress(STUDENT_AMINA, {
    store,
    pgEnabled: false,
  });

  assert.equal(progress.releasedResultsCount, 1);
  assert.equal(progress.passedAssessmentsCount, 1);
  // Only sub-rel-1 (76% -> 4.0) is released; sub-unrel-ai & sub-unrel-mod (35% & 20%) must NOT lower GPA
  assert.equal(progress.gpa, 4.0);
  assert.equal(progress.averagePercentage, 76);
  assert.ok(progress.registeredUnitsCount > 0);
});

test('getAttendance returns read-only attendance scoped strictly to authenticated student', async () => {
  const store = createTestStore();
  const attendance = await studentAcademicService.getAttendance(STUDENT_AMINA, {
    store,
    pgEnabled: false,
  });

  assert.equal(attendance.readOnly, true);
  assert.equal(attendance.studentRegNo, 'HCA/STU/2026/001');
  assert.ok(attendance.sessions.length > 0);
  assert.ok(attendance.unitSummaries.length > 0);

  // Verify HCA/STU/2026/002-only session is not leaked to HCA/STU/2026/001
  const leaked = attendance.sessions.find((s) =>
    store.attendanceSessions.some(
      (raw) =>
        raw.id === s.sessionId &&
        !raw.records.some((r) => r.studentRegNo.toUpperCase() === 'HCA/STU/2026/001')
    )
  );
  assert.equal(leaked, undefined);
});

test('getUnits, getTimetable, getAssessments, and getExamTimetable strip secret fields and scope to student', async () => {
  const store = createTestStore();

  const [units, timetable, assessments, examTimetable] = await Promise.all([
    studentAcademicService.getUnits(STUDENT_AMINA, { store, pgEnabled: false }),
    studentAcademicService.getTimetable(STUDENT_AMINA, { store, pgEnabled: false }),
    studentAcademicService.getAssessments(STUDENT_AMINA, { store, pgEnabled: false }),
    studentAcademicService.getExamTimetable(STUDENT_AMINA, { store, pgEnabled: false }),
  ]);

  assert.ok(units.units.length > 0);
  assert.ok(timetable.slots.length >= 0);
  assert.ok(assessments.assessments.length > 0);
  assert.ok(examTimetable.entries.length > 0);

  // Ensure CBT definitions do not leak questions or correct answer keys
  const serializedAssessments = JSON.stringify(assessments);
  assert.equal(serializedAssessments.includes('correctOptionIds'), false);

  const serializedExamTimetable = JSON.stringify(examTimetable);
  assert.equal(serializedExamTimetable.includes('HCA/STU/2026/014'), false);
  assert.equal(serializedExamTimetable.includes('HCA/STU/2026/025'), false);
});

test('studentAcademicRoutes registers all expected read-only endpoints', () => {
  const layers = (
    studentAcademicRoutes as unknown as {
      stack: Array<{
        route?: {
          path?: string;
          methods?: Record<string, boolean>;
        };
      }>;
    }
  ).stack;

  const expectedPaths = [
    '/units',
    '/timetable',
    '/attendance',
    '/assessments',
    '/results',
    '/progress',
    '/exam-timetable',
  ];

  for (const path of expectedPaths) {
    const route = layers.find((l) => l.route?.path === path && l.route.methods?.get);
    assert.ok(route, `Expected GET ${path} to be registered on studentAcademicRoutes`);
  }
});

type RouteLayer = {
  route?: {
    path?: string;
    methods?: Record<string, boolean>;
    stack?: Array<{
      handle: (req: Request, res: Response) => unknown | Promise<unknown>;
    }>;
  };
};

function getFinalRouteHandler(router: unknown, routePath: string) {
  const stack = (router as { stack: RouteLayer[] }).stack;
  const layer = stack.find(
    (entry) => entry.route?.path === routePath && entry.route.methods?.get
  );
  assert.ok(layer?.route?.stack?.length, `Missing GET handler for ${routePath}`);
  return layer.route.stack[layer.route.stack.length - 1].handle;
}

function createMockRes() {
  const state: { statusCode: number; body: unknown } = {
    statusCode: 200,
    body: null,
  };
  const res = {
    status(code: number) {
      state.statusCode = code;
      return this;
    },
    json(payload: unknown) {
      state.body = payload;
      return this;
    },
  } as unknown as Response;
  return { res, state };
}

test('Phase 2.2 teaching GET /attendance enforces student identity and returns clean attendance payload', async () => {
  const handler = getFinalRouteHandler(teachingStudentAcademicRoutes, '/attendance');

  // 1. Authenticated student -> 200
  const okMock = createMockRes();
  await handler(
    {
      portalUser: {
        uid: 'uid-stu-001',
        pgUserId: 1001,
        primaryRole: 'STUDENT',
        registrationNumber: 'HCA/STU/2026/001',
        fullName: 'Amina Wanjiku Kamau',
        departmentId: 'dept-computing',
      },
      query: {},
    } as unknown as Request,
    okMock.res
  );
  assert.equal(okMock.state.statusCode, 200);
  const okBody = okMock.state.body as {
    success: boolean;
    data: {
      studentRegNo: string;
      overallAttendancePct: number;
      minimumRequiredPct: number;
      attendanceHistory: unknown[];
      activeQrSessions: unknown[];
      absenceCases: unknown[];
      catchUpLessons: unknown[];
      alerts: unknown[];
    };
  };
  assert.equal(okBody.success, true);
  assert.equal(okBody.data.studentRegNo, 'HCA/STU/2026/001');
  assert.equal(typeof okBody.data.overallAttendancePct, 'number');
  assert.equal(typeof okBody.data.minimumRequiredPct, 'number');
  assert.equal(Array.isArray(okBody.data.attendanceHistory), true);
  assert.equal(Array.isArray(okBody.data.activeQrSessions), true);
  assert.equal(Array.isArray(okBody.data.absenceCases), true);
  assert.equal(Array.isArray(okBody.data.catchUpLessons), true);
  assert.equal(Array.isArray(okBody.data.alerts), true);

  // 2. Staff account -> 403
  const staffMock = createMockRes();
  await handler(
    {
      staffUser: { id: 'usr-lecturer-kamau', role: 'LECTURER', permissions: [] },
      portalUser: {
        uid: 'usr-lecturer-kamau',
        primaryRole: 'LECTURER',
        registrationNumber: 'HCA/STF/001',
        fullName: 'Lecturer',
      },
      query: {},
    } as unknown as Request,
    staffMock.res
  );
  assert.equal(staffMock.state.statusCode, 403);

  // 3. Student without registration number -> 401
  const noRegMock = createMockRes();
  await handler(
    {
      portalUser: {
        uid: 'uid-stu-noreg',
        primaryRole: 'STUDENT',
        registrationNumber: null,
        fullName: 'No Reg Student',
      },
      query: {},
    } as unknown as Request,
    noRegMock.res
  );
  assert.equal(noRegMock.state.statusCode, 401);
});

test('Phase 2.3 & 2.4 platform GET /units and GET /academic-registrations enforce RBAC and student scoping', async () => {
  const unitsHandler = getFinalRouteHandler(platformStudentAcademicRoutes, '/units');
  const regHandler = getFinalRouteHandler(platformRoutes, '/academic-registrations');

  // Non-student / unauthorized portal roles receive 403 on both /units and /academic-registrations
  for (const role of ['PARENT', 'GUEST', 'LIBRARIAN']) {
    const uMock = createMockRes();
    await unitsHandler(
      {
        portalUser: {
          uid: `uid-${role.toLowerCase()}`,
          pgUserId: 999999,
          primaryRole: role,
          registrationNumber: null,
          fullName: `${role} User`,
        },
        query: {},
      } as unknown as Request,
      uMock.res
    );
    assert.equal(uMock.state.statusCode, 403);

    const rMock = createMockRes();
    await regHandler(
      {
        portalUser: {
          uid: `uid-${role.toLowerCase()}`,
          pgUserId: 999999,
          primaryRole: role,
          registrationNumber: null,
          fullName: `${role} User`,
        },
        query: {},
      } as unknown as Request,
      rMock.res
    );
    assert.equal(rMock.state.statusCode, 403);
  }

  if (isPostgresConfigured()) {
    // Student with no linked profile -> 404 on /units
    const missingMock = createMockRes();
    await unitsHandler(
      {
        portalUser: {
          uid: 'uid-missing-student',
          pgUserId: 987654321,
          primaryRole: 'STUDENT',
          registrationNumber: 'HCA/STU/NONEXISTENT/999',
          fullName: 'Unlinked Student',
        },
        query: {},
      } as unknown as Request,
      missingMock.res
    );
    assert.equal(missingMock.state.statusCode, 404);

    // Seeded student HCA/STU/2026/001 -> 200 on /units with own registrations
    const seededMock = createMockRes();
    await unitsHandler(
      {
        portalUser: {
          uid: 'uid-amina',
          pgUserId: 0,
          primaryRole: 'STUDENT',
          registrationNumber: 'HCA/STU/2026/001',
          fullName: 'Amina Wanjiku Kamau',
        },
        query: {},
      } as unknown as Request,
      seededMock.res
    );
    assert.equal(seededMock.state.statusCode, 200);
    const body = seededMock.state.body as {
      success: boolean;
      data: {
        student: { registrationNumber: string };
        registrations: Array<{ approvalStatus: string; units: unknown[] }>;
      };
    };
    assert.equal(body.success, true);
    assert.equal(body.data.student.registrationNumber, 'HCA/STU/2026/001');
    assert.equal(Array.isArray(body.data.registrations), true);
  }
});

test('Phase 2.4 CloudSqlAcademicRegistrationCard and studentAcademicApi service render cleanly via SSR', () => {
  assert.equal(typeof getMyRegisteredUnits, 'function');

  const cardHtml = renderToStaticMarkup(
    React.createElement(CloudSqlAcademicRegistrationCard, { onNotify: () => {} })
  );
  assert.ok(cardHtml.includes('Approved registrations'));
  assert.ok(cardHtml.includes('Pending review'));
  assert.ok(cardHtml.includes('Rejected'));
  assert.ok(cardHtml.includes('Approved credits'));
  assert.ok(cardHtml.includes('Official PDF'));
  assert.ok(cardHtml.includes('disabled=""') || cardHtml.includes('disabled'));
});

test('Official registration PDF strictly filters APPROVED registrations and generates valid PDF bytes', () => {
  const mixedInput: OfficialRegistrationPdfInput = {
    student: {
      registrationNumber: 'HCA/STU/2026/001',
      fullName: 'Amina Wanjiku Kamau',
      programmeName: 'Diploma in ICT & Software Engineering',
      campusName: 'Nairobi Main Campus',
      studentStatus: 'ACTIVE',
    },
    registrations: [
      {
        id: 'reg-approved-1',
        academicYear: '2026/2027',
        semesterName: 'Trimester 1',
        intakeCode: 'MAY-2026',
        approvalStatus: 'APPROVED',
        totalCredits: 7,
        feeThresholdCleared: true,
        registeredAt: '2026-05-02T09:00:00.000Z',
        approvedByName: 'Academic Registrar',
        units: [
          { code: 'ICT-201', title: 'Database Systems & SQL', credits: 4 },
          { code: 'COM-101', title: 'Technical Communication', credits: 3 },
        ],
      },
      {
        id: 'reg-pending-1',
        academicYear: '2026/2027',
        semesterName: 'Trimester 2',
        intakeCode: 'SEP-2026',
        approvalStatus: 'PENDING',
        totalCredits: 4,
        feeThresholdCleared: false,
        units: [{ code: 'ICT-999-PEND', title: 'Pending Unapproved Unit', credits: 4 }],
      },
      {
        id: 'reg-rejected-1',
        academicYear: '2025/2026',
        semesterName: 'Trimester 3',
        intakeCode: 'JAN-2026',
        approvalStatus: 'REJECTED',
        totalCredits: 3,
        feeThresholdCleared: false,
        units: [{ code: 'ICT-888-REJ', title: 'Rejected Unit', credits: 3 }],
      },
    ],
  };

  const summary = extractApprovedRegistrations(mixedInput);
  assert.equal(summary.approvedRegistrations.length, 1);
  assert.equal(summary.approvedRegistrations[0].id, 'reg-approved-1');
  assert.equal(summary.totalApprovedUnits, 2);
  assert.equal(summary.totalApprovedCredits, 7);

  const pdfBytes = exportOfficialRegistrationPdfBytes(mixedInput);
  assert.ok(pdfBytes instanceof Uint8Array);
  assert.ok(pdfBytes.byteLength > 500);
  const header = Buffer.from(pdfBytes.slice(0, 5)).toString('ascii');
  assert.equal(header, '%PDF-');

  const rawPdfAscii = Buffer.from(pdfBytes).toString('latin1');
  assert.equal(rawPdfAscii.includes('ICT-201'), true);
  assert.equal(rawPdfAscii.includes('ICT-999-PEND'), false);
  assert.equal(rawPdfAscii.includes('ICT-888-REJ'), false);

  assert.equal(
    buildOfficialRegistrationFilename('HCA/STU/2026/001'),
    'Official-Registration-HCA-STU-2026-001.pdf'
  );
});

test('Official registration PDF rejects export when only PENDING or REJECTED registrations exist', () => {
  const noApprovedInput: OfficialRegistrationPdfInput = {
    student: {
      registrationNumber: 'HCA/STU/2026/001',
      fullName: 'Amina Wanjiku Kamau',
    },
    registrations: [
      {
        id: 'reg-pending-only',
        academicYear: '2026/2027',
        semesterName: 'Trimester 2',
        intakeCode: 'SEP-2026',
        approvalStatus: 'PENDING',
        totalCredits: 4,
        feeThresholdCleared: false,
        units: [{ code: 'ICT-204', title: 'Network Architecture', credits: 4 }],
      },
      {
        id: 'reg-rejected-only',
        academicYear: '2025/2026',
        semesterName: 'Trimester 1',
        intakeCode: 'JAN-2026',
        approvalStatus: 'REJECTED',
        totalCredits: 3,
        feeThresholdCleared: false,
        units: [{ code: 'ICT-101', title: 'Intro to Computing', credits: 3 }],
      },
    ],
  };

  assert.throws(() => extractApprovedRegistrations(noApprovedInput), /APPROVED/);
  assert.throws(() => exportOfficialRegistrationPdfBytes(noApprovedInput), /APPROVED/);
});
```

---

## `tests/studentExamSidebar.test.ts`

```typescript
import assert from 'node:assert/strict';
import test, { beforeEach } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

function installMemoryStorage(): void {
  const store = new Map<string, string>();
  (globalThis as unknown as { localStorage: Storage }).localStorage = {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

installMemoryStorage();

const {
  resolveStudentSectionFromPath,
  STUDENT_ASSESSMENT_TYPES,
  STUDENT_SECTION_PATHS,
  studentPortalService,
} = await import('../src/services/studentPortalService.ts');
const { default: StudentSidebar, STUDENT_EXAM_SUBMENU_ITEMS } = await import(
  '../src/modules/student/components/StudentSidebar.tsx'
);
const { default: StudentExamDashboard } = await import(
  '../src/modules/student/pages/exams/StudentExamDashboard.tsx'
);
const { default: MyAssessmentsPage } = await import(
  '../src/modules/student/pages/exams/MyAssessmentsPage.tsx'
);
const { default: AssignmentsPage } = await import(
  '../src/modules/student/pages/exams/AssignmentsPage.tsx'
);
const { default: ExamTimetablePage } = await import(
  '../src/modules/student/pages/exams/ExamTimetablePage.tsx'
);
const { default: OnlineExamsPage } = await import(
  '../src/modules/student/pages/exams/OnlineExamsPage.tsx'
);
const { default: PracticalAssessmentsPage } = await import(
  '../src/modules/student/pages/exams/PracticalAssessmentsPage.tsx'
);
const { default: ResultsPage } = await import(
  '../src/modules/student/pages/exams/ResultsPage.tsx'
);
const { default: ExamClearancePage } = await import(
  '../src/modules/student/pages/exams/ExamClearancePage.tsx'
);
const { default: AssessmentHistoryPage } = await import(
  '../src/modules/student/pages/exams/AssessmentHistoryPage.tsx'
);
const { default: AppealsPage } = await import(
  '../src/modules/student/pages/exams/AppealsPage.tsx'
);
const { default: AcademicProgressPage } = await import(
  '../src/modules/student/pages/exams/AcademicProgressPage.tsx'
);

beforeEach(() => {
  globalThis.localStorage.clear();
});

function assertNoAntiPatterns(html: string, context: string): void {
  assert.equal(html.includes('animate-pulse'), false, `${context}: must not contain animate-pulse`);
  assert.equal(/\sstyle="/i.test(html), false, `${context}: must not contain inline style attributes`);
}

test('resolveStudentSectionFromPath maps all 11 Exam & Assessment routes and core student portal paths', () => {
  const expectedPairs: [string, string][] = [
    ['/portal/student', 'dashboard'],
    ['/portal/student/learning', 'elearning'],
    ['/portal/student/timetable', 'timetable'],
    ['/portal/student/exams', 'examinations'],
    ['/portal/student/exams/assessments', 'exams-assessments'],
    ['/portal/student/exams/assignments', 'exams-assignments'],
    ['/portal/student/exams/timetable', 'exams-timetable'],
    ['/portal/student/exams/online', 'exams-online'],
    ['/portal/student/exams/practical', 'exams-practical'],
    ['/portal/student/exams/results', 'exams-results'],
    ['/portal/student/exams/clearance', 'exams-clearance'],
    ['/portal/student/exams/history', 'exams-history'],
    ['/portal/student/exams/appeals', 'exams-appeals'],
    ['/portal/student/exams/progress', 'exams-progress'],
    ['/portal/student/library', 'library'],
    ['/portal/student/finance', 'finance'],
    ['/portal/student/support', 'support'],
  ];

  for (const [path, section] of expectedPairs) {
    assert.equal(resolveStudentSectionFromPath(path), section);
    assert.equal(STUDENT_SECTION_PATHS[section as keyof typeof STUDENT_SECTION_PATHS], path);
  }
});

test('studentPortalService seeds all 14 assessment types and persists assessment/practical/notice actions', () => {
  const state = studentPortalService.getState();
  const presentTypes = new Set(state.assessments.map((a) => a.assessmentType));
  for (const typeName of STUDENT_ASSESSMENT_TYPES) {
    assert.equal(presentTypes.has(typeName), true, `Missing seeded assessment type: ${typeName}`);
  }

  const summary = studentPortalService.getExamDashboardSummary();
  assert.ok(summary.pendingAssessments >= 1);
  assert.ok(summary.upcomingExams >= 1);
  assert.ok(summary.averageScore > 0);
  assert.ok(summary.releasedResults >= 1);

  const pendingAsm = state.assessments.find((a) => a.status === 'Pending');
  assert.ok(pendingAsm);

  const started = studentPortalService.startAssessment(pendingAsm.id);
  assert.equal(started.ok, true);
  assert.equal(
    studentPortalService.getState().assessments.find((a) => a.id === pendingAsm.id)?.status,
    'In progress'
  );

  const submitted = studentPortalService.submitAssessmentWork(
    pendingAsm.id,
    'Completed submission notes and rubric analysis.',
    { fileName: 'submission_proof.pdf', fileSize: '420 KB' }
  );
  assert.equal(submitted.ok, true);
  assert.equal(
    studentPortalService.getState().assessments.find((a) => a.id === pendingAsm.id)?.status,
    'Submitted'
  );

  const practical = state.assessments.find((a) => a.assessmentType === 'Practical');
  assert.ok(practical);
  const pracSave = studentPortalService.savePracticalEvidence(
    practical.id,
    [true, true, true],
    'Lab circuit verification recorded.',
    { fileName: 'lab_evidence.pdf', fileSize: '1.1 MB' },
    true
  );
  assert.equal(pracSave.ok, true);

  const unreadNotice = state.examNotices.find((n) => !n.acknowledged);
  assert.ok(unreadNotice);
  studentPortalService.acknowledgeExamNotice(unreadNotice.id);
  assert.equal(
    studentPortalService.getState().examNotices.find((n) => n.id === unreadNotice.id)?.acknowledged,
    true
  );
});

test('StudentSidebar renders collapsible Exams & Assessments submenu with all 11 items and active state', () => {
  assert.equal(STUDENT_EXAM_SUBMENU_ITEMS.length, 11);

  const html = renderToStaticMarkup(
    React.createElement(StudentSidebar, {
      activePage: 'exams-online',
      studentName: 'Amina Wanjiku',
      registrationNumber: 'HCA/STU/2026/001',
      unreadNotificationsCount: 2,
      pendingAssessmentsCount: 4,
      sidebarOpen: true,
      sidebarCollapsed: false,
      onToggleCollapse: () => {},
      onCloseMobile: () => {},
      onNavigate: () => {},
      onLogoutClick: () => {},
    })
  );

  assertNoAntiPatterns(html, 'StudentSidebar');
  assert.match(html, /HI-TECH COLLEGE/);
  assert.match(html, /Student Portal/);
  assert.match(html, /Exams &amp; Assessments/);
  for (const item of STUDENT_EXAM_SUBMENU_ITEMS) {
    assert.ok(html.includes(item.path), `Sidebar missing path ${item.path}`);
  }
  assert.match(html, /aria-current="page"/);
});

test('All 11 Exams & Assessments workspace pages render cleanly via SSR without anti-patterns', () => {
  const sharedProps = {
    onNavigate: () => {},
    onNotify: () => {},
    onRefresh: () => {},
    onSwitchPortal: () => {},
  };

  const pages: [string, React.ComponentType<typeof sharedProps>, RegExp][] = [
    ['StudentExamDashboard', StudentExamDashboard, /Exams &amp; Assessments/],
    ['MyAssessmentsPage', MyAssessmentsPage, /My Assessments/],
    ['AssignmentsPage', AssignmentsPage, /Assignments &amp; Coursework/],
    ['ExamTimetablePage', ExamTimetablePage, /Examination Timetable/],
    ['OnlineExamsPage', OnlineExamsPage, /Online Exams \(CBT Sessions\)/],
    ['PracticalAssessmentsPage', PracticalAssessmentsPage, /Practical &amp; Competency Assessments/],
    ['ResultsPage', ResultsPage, /Results &amp; Grades/],
    ['ExamClearancePage', ExamClearancePage, /Exam Clearance &amp; Hall Permit/],
    ['AssessmentHistoryPage', AssessmentHistoryPage, /Assessment History/],
    ['AppealsPage', AppealsPage, /Appeals &amp; Remarking/],
    ['AcademicProgressPage', AcademicProgressPage, /Certificates &amp; Academic Progress/],
  ];

  for (const [name, Component, pattern] of pages) {
    const html = renderToStaticMarkup(React.createElement(Component, sharedProps));
    assertNoAntiPatterns(html, name);
    assert.match(html, pattern, `${name} did not emit expected heading`);
  }

  const myAssessmentsHtml = renderToStaticMarkup(
    React.createElement(MyAssessmentsPage, sharedProps)
  );
  for (const column of [
    'Assessment Name',
    'Unit',
    'Type',
    'Total Marks',
    'Deadline',
    'Status',
    'Action',
  ]) {
    assert.ok(
      myAssessmentsHtml.includes(`>${column}</th>`),
      `MyAssessmentsPage missing column header: ${column}`
    );
  }
  assert.match(myAssessmentsHtml, /aria-label="Search assessments"/);
  assert.match(myAssessmentsHtml, /aria-label="Filter by assessment type"/);
  assert.match(myAssessmentsHtml, /aria-label="Filter by unit code"/);
  assert.match(myAssessmentsHtml, />Open</);

  const timetableHtml = renderToStaticMarkup(
    React.createElement(ExamTimetablePage, sharedProps)
  );
  assert.match(timetableHtml, /List View/);
  assert.match(timetableHtml, /Calendar View/);
  assert.match(timetableHtml, /Online CBT Portal/);
  assert.match(timetableHtml, /Open Online Exam/);

  const dashboardHtml = renderToStaticMarkup(
    React.createElement(StudentExamDashboard, sharedProps)
  );
  for (const label of [
    'Pending Assessments',
    'Upcoming Exams',
    'Average Score',
    'Released Results',
    'Upcoming Assessment Schedule',
    'Exam Calendar Preview',
  ]) {
    assert.ok(
      dashboardHtml.includes(label),
      `StudentExamDashboard missing expected label: ${label}`
    );
  }
});
```

---

## `tests/studentMasterProfile.test.ts`

```typescript
import assert from 'node:assert/strict';
import test from 'node:test';

import { mapStudentMasterRecord } from '../src/modules/student/studentProfileAdapter.ts';

const validRecord = {
  id: 'student-db-001',
  registrationNumber: 'HCA/STU/2026/001',
  admissionId: 'ADM-2026-001',
  fullName: 'Test Student',
  email: 'student@example.com',
  phoneNumber: '+254700000000',
  campusId: 'campus-kitengela',
  campusName: 'Kitengela Campus',
  departmentId: 'department-ict',
  departmentName: 'Information Technology',
  programmeId: 'programme-ict',
  programmeName: 'Diploma in ICT',
  intakeName: 'September 2026',
  feeBalanceKes: 18000,
  attendanceRatePct: 88,
  admissionDate: '2026-09-01T00:00:00.000Z',
  status: 'ACTIVE',
};

test('maps the authenticated database student record', () => {
  const profile = mapStudentMasterRecord(validRecord);

  assert.equal(profile.id, 'student-db-001');
  assert.equal(profile.registrationNumber, 'HCA/STU/2026/001');
  assert.equal(profile.fullName, 'Test Student');
  assert.equal(profile.campus, 'Kitengela Campus');
  assert.equal(profile.feeBalance, 18000);
  assert.equal(profile.attendanceRate, 88);
});

test('does not fabricate a national identification number', () => {
  const profile = mapStudentMasterRecord(validRecord);

  assert.equal(profile.nationalId, '');
});

test('normalizes attendance percentage safely', () => {
  const low = mapStudentMasterRecord({
    ...validRecord,
    attendanceRatePct: -10,
  });

  const high = mapStudentMasterRecord({
    ...validRecord,
    attendanceRatePct: 150,
  });

  assert.equal(low.attendanceRate, 0);
  assert.equal(high.attendanceRate, 100);
});

test('rejects incomplete student identity', () => {
  assert.throws(
    () =>
      mapStudentMasterRecord({
        ...validRecord,
        registrationNumber: '',
      }),
    /institutional student record is incomplete/i
  );
});

test('does not convert missing fee balance into a negative value', () => {
  const profile = mapStudentMasterRecord({
    ...validRecord,
    feeBalanceKes: null,
  });

  assert.equal(profile.feeBalance, 0);
});

test('maps student status correctly', () => {
  assert.equal(
    mapStudentMasterRecord({
      ...validRecord,
      status: 'SUSPENDED',
    }).status,
    'SUSPENDED'
  );

  assert.equal(
    mapStudentMasterRecord({
      ...validRecord,
      status: 'GRADUATED',
    }).status,
    'GRADUATED'
  );
});
```

---

## `tests/studentPortal.test.ts`

```typescript
import assert from 'node:assert/strict';
import test, { beforeEach } from 'node:test';

function installMemoryStorage(): void {
  const store = new Map<string, string>();
  (globalThis as unknown as { localStorage: Storage }).localStorage = {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

installMemoryStorage();

const { studentPortalService } = await import('../src/services/studentPortalService.ts');
const { examAssessmentService } = await import('../src/services/examAssessmentService.ts');

beforeEach(() => {
  globalThis.localStorage.clear();
});

test('saveOnboardingDraft persists partial fields without validation errors and tracks timestamp', () => {
  studentPortalService.setOnboardingStage('INVITED');
  const draft = studentPortalService.saveOnboardingDraft({
    email: 'partial-not-valid',
    residenceAddress: 'Ro',
    nextOfKinRelation: 'Uncle',
  });

  assert.equal(draft.ok, true);
  assert.ok(draft.savedAt);

  const state = studentPortalService.getState();
  assert.equal(state.onboardingStage, 'INCOMPLETE');
  assert.equal(state.contact.email, 'partial-not-valid');
  assert.equal(state.contact.nextOfKinRelation, 'Uncle');
  assert.equal(state.onboardingDraftSavedAt, draft.savedAt);
});

test('submitOnboardingProfile returns structured fieldErrors on invalid fields and succeeds when valid', () => {
  studentPortalService.setOnboardingStage('INCOMPLETE');

  const invalid = studentPortalService.submitOnboardingProfile({
    email: 'bad-email',
    phoneNumber: '123',
    residenceAddress: 'ab',
    nextOfKinName: 'A',
    nextOfKinRelation: 'X',
    nextOfKinPhone: '45',
  });

  assert.equal(invalid.ok, false);
  assert.ok(invalid.fieldErrors);
  assert.ok(invalid.fieldErrors.email);
  assert.ok(invalid.fieldErrors.phoneNumber);
  assert.ok(invalid.fieldErrors.residenceAddress);
  assert.ok(invalid.fieldErrors.nextOfKinName);
  assert.ok(invalid.fieldErrors.nextOfKinRelation);
  assert.ok(invalid.fieldErrors.nextOfKinPhone);

  const valid = studentPortalService.submitOnboardingProfile({
    email: 'amina.wanjiku@students.hitech.ac.ke',
    phoneNumber: '+254 712 345 678',
    residenceAddress: 'Kasarani Academic Gardens, Nairobi',
    nextOfKinName: 'Grace Njeri Wanjiku',
    nextOfKinRelation: 'Mother / Guardian',
    nextOfKinPhone: '+254 722 910 445',
  });

  assert.equal(valid.ok, true);
  const updated = studentPortalService.getState();
  assert.equal(updated.onboardingStage, 'SUBMITTED');
  assert.equal(updated.onboardingSubmissions[0]?.stage, 'SUBMITTED');
});

test('getProfileCompletion reflects missing vs complete items accurately', () => {
  const full = studentPortalService.getProfileCompletion();
  assert.equal(full.percent, 100);
  assert.equal(full.missingFields.length, 0);

  const partial = studentPortalService.getProfileCompletion({
    email: 'invalid',
    nextOfKinRelation: '',
  });
  assert.ok(partial.percent < 100);
  assert.ok(partial.missingFields.includes('Student Email'));
  assert.ok(partial.missingFields.includes('Next of Kin Relationship'));
});

test('setOnboardingStage supports all 8 documented landing states cleanly', () => {
  const stages = [
    'INVITED',
    'PENDING',
    'INCOMPLETE',
    'SUBMITTED',
    'RETURNED',
    'VERIFIED',
    'SUSPENDED',
    'GRADUATED',
  ] as const;

  for (const stage of stages) {
    const res = studentPortalService.setOnboardingStage(stage, `Note for ${stage}`);
    assert.equal(res.ok, true);
    const st = studentPortalService.getState();
    assert.equal(st.onboardingStage, stage);
    assert.equal(st.onboardingReviewerNote, `Note for ${stage}`);
    if (stage === 'SUSPENDED') assert.equal(st.profile.status, 'SUSPENDED');
    if (stage === 'GRADUATED') assert.equal(st.profile.status, 'GRADUATED');
    if (stage === 'VERIFIED') assert.equal(st.profile.status, 'ACTIVE');
  }
});

test('submitAssignment accepts real file attachment with or without note and blocks duplicate submissions', () => {
  const stateBefore = studentPortalService.getState();
  const pending = stateBefore.assignments.find((a) => a.status === 'PENDING');
  assert.ok(pending);

  const empty = studentPortalService.submitAssignment(pending.id, 'hi');
  assert.equal(empty.ok, false);

  const okFileOnly = studentPortalService.submitAssignment(pending.id, '', {
    fileName: 'cloud_rest_api_lab.pdf',
    fileSize: '420 KB',
  });
  assert.equal(okFileOnly.ok, true);

  const stateAfter = studentPortalService.getState();
  const submitted = stateAfter.assignments.find((a) => a.id === pending.id);
  assert.equal(submitted?.status, 'SUBMITTED');
  assert.equal(submitted?.attachmentName, 'cloud_rest_api_lab.pdf');
  assert.equal(submitted?.attachmentSize, '420 KB');

  const duplicate = studentPortalService.submitAssignment(pending.id, 'Retry submission');
  assert.equal(duplicate.ok, false);
});

test('uploadOrReplaceDocument records file metadata and sets Under Review on replace', () => {
  const initialDocs = studentPortalService.getState().uploadedDocuments;
  assert.ok(initialDocs.length > 0);
  const targetDoc = initialDocs[0];

  const replaced = studentPortalService.uploadOrReplaceDocument(
    targetDoc.id,
    targetDoc.docType,
    'Updated_KCSE_Certified.pdf',
    '1.4 MB'
  );
  assert.equal(replaced.ok, true);

  const afterReplace = studentPortalService
    .getState()
    .uploadedDocuments.find((d) => d.id === targetDoc.id);
  assert.equal(afterReplace?.fileName, 'Updated_KCSE_Certified.pdf');
  assert.equal(afterReplace?.fileSize, '1.4 MB');
  assert.equal(afterReplace?.verificationStatus, 'Under Review');

  const uploadedNew = studentPortalService.uploadOrReplaceDocument(
    null,
    'Industrial Attachment Insurance Letter',
    'NITA_Cover_2026.pdf',
    '310 KB'
  );
  assert.equal(uploadedNew.ok, true);
  assert.equal(studentPortalService.getState().uploadedDocuments[0]?.fileName, 'NITA_Cover_2026.pdf');
});

test('submitUnitChangeRequest and submitAppeal enforce validation before persisting', () => {
  const badUnit = studentPortalService.submitUnitChangeRequest({
    action: 'ADD',
    unitCode: 'AI 310',
    reason: 'no',
  });
  assert.equal(badUnit.ok, false);

  const goodUnit = studentPortalService.submitUnitChangeRequest({
    action: 'ADD',
    unitCode: 'AI 310 — Applied Machine Learning',
    reason: 'Elective aligns with final-year project track.',
  });
  assert.equal(goodUnit.ok, true);

  const badAppeal = studentPortalService.submitAppeal({
    category: 'GRADE_REMARKING',
    unitCode: 'CSC 301',
    subject: 'CAT',
    evidenceRef: '',
    reason: 'short',
  });
  assert.equal(badAppeal.ok, false);

  const goodAppeal = studentPortalService.submitAppeal({
    category: 'GRADE_REMARKING',
    unitCode: 'CSC 301',
    subject: 'CAT 2 Question 3 Remarking Request',
    evidenceRef: 'CAT2_Script_Scan.pdf',
    reason: 'Step 2 Big-O derivation was correct per class marking scheme.',
  });
  assert.equal(goodAppeal.ok, true);
});

test('examAssessmentService marks FILE_UPLOAD questions as manual-marking (autoMarkable === false)', () => {
  const res = examAssessmentService.createDraftQuestion(
    {
      code: 'Q-FILE-TEST-1',
      unitCode: 'SWE 304',
      topic: 'Cloud Deployment Architecture',
      difficulty: 'MEDIUM',
      catalogueTypeId: 14,
      kind: 'FILE_UPLOAD',
      marks: 15,
      prompt: 'Upload your Terraform deployment diagram and IAM policy PDF.',
    },
    'LECTURER_AUTHOR'
  );
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.question.kind, 'FILE_UPLOAD');
    assert.equal(res.question.autoMarkable, false);
  }
});
```

---

## `tests/teachingAttendanceModule.test.ts`

```typescript
import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { getDb, saveDb, type PortalDatabase } from '../server/data/store.ts';
import { STAFF_PERMISSIONS, ROLE_TO_STAFF_PERMISSIONS } from '../server/modules/staff/staff.permissions.ts';
import {
  teachingService,
  type TeachingActor,
} from '../server/modules/teaching/teaching.service.ts';
import { TEACHING_REPORT_CATALOGUE } from '../server/modules/teaching/teaching.types.ts';
import TeachingDocumentsHub from '../src/modules/lecturer/components/TeachingDocumentsHub.tsx';
import RecordLessonDeliveryPage from '../src/modules/lecturer/components/RecordLessonDeliveryPage.tsx';
import AbsenceCasesReviewPage from '../src/modules/lecturer/components/AbsenceCasesReviewPage.tsx';
import SchemeCoveragePage from '../src/modules/lecturer/components/SchemeCoveragePage.tsx';
import TeachingReportsPage from '../src/modules/lecturer/components/TeachingReportsPage.tsx';
import HODAttendanceMonitor from '../src/modules/staff/teaching/HODAttendanceMonitor.tsx';
import PrincipalAttendanceOversight from '../src/modules/staff/teaching/PrincipalAttendanceOversight.tsx';
import AdminAttendancePolicyView from '../src/modules/staff/teaching/AdminAttendancePolicyView.tsx';
import StudentAbsenceSection from '../src/modules/student/components/StudentAbsenceSection.tsx';
import { STAFF_ACCOUNTS } from '../src/config/staff-navigation.ts';

let dbSnapshot: PortalDatabase | null = null;

test.before(() => {
  dbSnapshot = structuredClone(getDb());
});

test.after(() => {
  if (dbSnapshot) {
    saveDb(dbSnapshot);
  }
});

const LECTURER_KAMAU: TeachingActor = {
  id: 'usr-lecturer-kamau',
  fullName: 'Dr. Peter Kamau',
  role: 'LECTURER',
  departmentId: 'dept-computing',
  department: 'School of Computing & Informatics',
  permissions: [...ROLE_TO_STAFF_PERMISSIONS.LECTURER],
};

const LECTURER_WANJALA: TeachingActor = {
  id: 'usr-lecturer-wanjala',
  fullName: 'Grace Wanjala',
  role: 'LECTURER',
  departmentId: 'dept-business',
  department: 'School of Business & Finance',
  permissions: [...ROLE_TO_STAFF_PERMISSIONS.LECTURER],
};

const HOD_COMPUTING: TeachingActor = {
  id: 'usr-hod-001',
  fullName: 'Eng. Daniel Mwangi',
  role: 'HOD',
  departmentId: 'dept-computing',
  department: 'School of Computing & Informatics',
  permissions: [...ROLE_TO_STAFF_PERMISSIONS.HOD],
};

const ADMIN_ACTOR: TeachingActor = {
  id: 'usr-admin-001',
  fullName: 'Grace Nyambura',
  role: 'ADMIN',
  departmentId: null,
  department: 'Information Systems & Governance',
  permissions: [...ROLE_TO_STAFF_PERMISSIONS.ADMIN],
};

const PRINCIPAL_ACTOR: TeachingActor = {
  id: 'usr-principal-001',
  fullName: 'Dr. Bernard Maina',
  role: 'PRINCIPAL',
  departmentId: null,
  department: 'Office of the Principal',
  permissions: [...ROLE_TO_STAFF_PERMISSIONS.PRINCIPAL],
};

test('Teaching Documents Hub validation, multi-versioning & HOD approve/return workflow', () => {
  assert.throws(
    () =>
      teachingService.uploadDocument(LECTURER_KAMAU, {
        unitCode: 'CSC 301',
        category: 'LESSON_PLAN',
        title: 'Bad executable file',
        fileName: 'malware.exe',
        fileSizeBytes: 1024,
      }),
    /Unsupported file format/
  );

  assert.throws(
    () =>
      teachingService.uploadDocument(LECTURER_KAMAU, {
        unitCode: 'CSC 301',
        category: 'LESSON_PLAN',
        title: 'Too huge file',
        fileName: 'notes.pdf',
        fileSizeBytes: 12 * 1024 * 1024,
      }),
    /exceeds maximum limit/
  );

  const created = teachingService.uploadDocument(LECTURER_KAMAU, {
    unitCode: 'CSC 301',
    category: 'PRACTICAL_ASSESSMENT_REPORTS',
    title: 'Week 5 AVL Rotations Lab Rubric',
    fileName: 'avl_lab.pdf',
    fileSizeBytes: 20480,
    submitNow: true,
  });
  assert.equal(created.status, 'SUBMITTED');
  assert.equal(created.currentVersion, 1);

  const returned = teachingService.transitionDocumentStatus(
    HOD_COMPUTING,
    created.id,
    'RETURN',
    'Include grading breakdown for memory Complexity O(log n).'
  );
  assert.equal(returned.status, 'RETURNED');
  assert.ok(
    getDb().attendanceAlerts.some(
      (a) => a.relatedEntityId === created.id && a.category === 'DOCUMENT_RETURNED'
    )
  );

  const v2 = teachingService.addDocumentVersion(LECTURER_KAMAU, created.id, {
    fileName: 'avl_lab_v2.pdf',
    fileSizeBytes: 22000,
    changeSummary: 'Added complexity rubric marks',
    submitNow: true,
  });
  assert.equal(v2.currentVersion, 2);
  assert.equal(v2.status, 'SUBMITTED');

  const approved = teachingService.transitionDocumentStatus(
    HOD_COMPUTING,
    created.id,
    'APPROVE',
    'Approved for lab week 5.'
  );
  assert.equal(approved.status, 'APPROVED');
});

test('Lesson Delivery strict rule: blocks CONDUCTED without details, allows CONDUCTED with student absences', () => {
  assert.throws(
    () =>
      teachingService.saveLessonDelivery(LECTURER_KAMAU, {
        unitCode: 'CSC 301',
        lessonDate: '2026-11-20',
        plannedTopic: 'Dijkstra Shortest Path',
        status: 'CONDUCTED',
      }),
    /Cannot mark lesson as CONDUCTED without actual teaching details/
  );

  const lesson = teachingService.saveLessonDelivery(LECTURER_KAMAU, {
    unitCode: 'CSC 301',
    lessonDate: '2026-11-20',
    plannedTopic: 'Dijkstra Shortest Path',
    actualTopicTaught: 'Dijkstra Shortest Path & Priority Queues',
    subtopicsCovered: 'Relaxation step, Min-heap optimization, Trace table',
    learningObjectivesAchieved: 'Students computed shortest path trees on weighted graphs',
    teachingMethods: 'Interactive Lecture + Lab Walkthrough',
    status: 'CONDUCTED',
  });
  assert.equal(lesson.status, 'CONDUCTED');
  assert.ok(lesson.attendanceSessionId);
});

test('Committing attendance auto-creates StudentAbsenceCase, sends notifications & escalates thresholds', () => {
  // Lower HOD alert to 2 to verify deterministic configurable policy escalation
  teachingService.updateAttendancePolicy(ADMIN_ACTOR, {
    consecutiveAbsenceTrainerAlert: 2,
    unitAbsenceHodAlert: 2,
    unresolvedPrincipalEscalation: 4,
  });

  const sesRes = teachingService.commitAttendanceRegister(LECTURER_KAMAU, {
    unitCode: 'CSC 301',
    sessionDate: '2026-11-21',
    lockSession: true,
    entries: [
      { studentRegNo: 'HCA/STU/2026/001', studentName: 'Amina Wanjiku Kamau', status: 'PRESENT' },
      { studentRegNo: 'HCA/STU/2026/002', studentName: 'Brian Kipruto Korir', status: 'ABSENT' },
      { studentRegNo: 'HCA/STU/2025/142', studentName: 'Dennis Mutiso Kyalo', status: 'ABSENT' },
    ],
  });

  assert.equal(sesRes.session.locked, true);
  assert.equal(sesRes.triggeredAbsenceCases.length, 2);

  // Subsequent edit on locked session must fail with 409; requires HOD correction request
  assert.throws(
    () =>
      teachingService.commitAttendanceRegister(LECTURER_KAMAU, {
        sessionId: sesRes.session.id,
        unitCode: 'CSC 301',
        sessionDate: '2026-11-21',
        entries: [{ studentRegNo: 'HCA/STU/2026/002', studentName: 'Brian Kipruto Korir', status: 'PRESENT' }],
      }),
    /locked/
  );

  const rec = sesRes.session.records.find((r) => r.studentRegNo === 'HCA/STU/2026/002')!;
  const corr = teachingService.requestAttendanceCorrection(
    LECTURER_KAMAU,
    sesRes.session.id,
    rec.id,
    'EXCUSED',
    'Student arrived with dean office pass.'
  );
  assert.equal(corr.status, 'PENDING');
  const approvedCorr = teachingService.reviewAttendanceCorrection(HOD_COMPUTING, corr.id, 'APPROVED', 'Verified');
  assert.equal(approvedCorr.status, 'APPROVED');
});

test('QR check-in token checks expiry and blocks duplicate check-ins', () => {
  const openSes = teachingService.commitAttendanceRegister(LECTURER_KAMAU, {
    unitCode: 'CSC 305',
    sessionDate: '2026-11-22',
    lockSession: false,
    entries: [{ studentRegNo: 'HCA/STU/2026/001', studentName: 'Amina Wanjiku Kamau', status: 'ABSENT' }],
  });

  const qr = teachingService.generateQrSession(LECTURER_KAMAU, openSes.session.id);
  const checkIn = teachingService.studentQrCheckIn('HCA/STU/2026/001', 'Amina Wanjiku Kamau', qr.qrToken);
  assert.equal(checkIn.unitCode, 'CSC 305');

  // Second check-in throws duplicate conflict
  assert.throws(
    () => teachingService.studentQrCheckIn('HCA/STU/2026/001', 'Amina Wanjiku Kamau', qr.qrToken),
    /already checked in/
  );
});

test('Medical confidentiality RBAC & Option B verbal explanation + Student confirmation accuracy workflow', () => {
  const kamauCases = teachingService.listStaffAbsenceCases(LECTURER_KAMAU);
  const sampleCase = kamauCases.find((c) => c.studentRegNo === 'HCA/STU/2026/001') ?? kamauCases[0];

  const ev = teachingService.uploadAbsenceEvidence(
    {
      id: sampleCase.studentRegNo,
      fullName: sampleCase.studentName,
      role: 'STUDENT',
      departmentId: sampleCase.departmentId,
      department: sampleCase.departmentName,
      permissions: [],
      registrationNumber: sampleCase.studentRegNo,
    },
    sampleCase.id,
    {
      fileName: 'clinic_discharge.pdf',
      mimeType: 'application/pdf',
      fileSizeBytes: 12000,
      description: 'Outpatient medical note',
      isConfidentialMedical: true,
    }
  );

  // ADMIN must NEVER have EVIDENCE_VIEW_RESTRICTED and receives redacted metadata + 403 download
  assert.equal(ADMIN_ACTOR.permissions.includes(STAFF_PERMISSIONS.EVIDENCE_VIEW_RESTRICTED), false);
  const adminList = teachingService.listStaffAbsenceCases(ADMIN_ACTOR);
  const adminMatch = adminList.find((c) => c.id === sampleCase.id)!;
  const adminEv = adminMatch.evidence.find((e) => e.id === ev.id)!;
  assert.equal(adminEv.accessRestricted, true);
  assert.equal(adminEv.fileName, 'Confidential Medical Record (Restricted)');
  assert.throws(() => teachingService.downloadAbsenceEvidence(ADMIN_ACTOR, sampleCase.id, ev.id), /Restricted access/);

  // Unrelated lecturer in Finance is also denied access
  assert.throws(() => teachingService.downloadAbsenceEvidence(LECTURER_WANJALA, sampleCase.id, ev.id), /Restricted access/);

  // HOD and Principal are allowed
  const hodDownload = teachingService.downloadAbsenceEvidence(HOD_COMPUTING, sampleCase.id, ev.id);
  assert.equal(hodDownload.fileName, 'clinic_discharge.pdf');
  const principalDownload = teachingService.downloadAbsenceEvidence(PRINCIPAL_ACTOR, sampleCase.id, ev.id);
  assert.equal(principalDownload.fileName, 'clinic_discharge.pdf');

  // Option B: Trainer logs verbal note -> Student confirms accuracy
  const verbal = teachingService.recordTrainerVerbalExplanation(LECTURER_KAMAU, sampleCase.id, {
    category: 'MEDICAL',
    reasonText: 'Student informed trainer verbally after afternoon clinic visit.',
  });
  assert.equal(verbal.source, 'TRAINER_VERBAL_ENTRY');
  assert.equal(verbal.studentConfirmedAccuracy, false);

  const confirmed = teachingService.confirmTrainerVerbalNote(
    sampleCase.studentRegNo,
    sampleCase.studentName,
    sampleCase.id,
    verbal.id
  );
  assert.equal(confirmed.studentConfirmedAccuracy, true);
});

test('Scheme of Work coverage % and all 14 academic reports + formula-safe CSV export', () => {
  const schemes = teachingService.listSchemes(LECTURER_KAMAU);
  assert.ok(schemes.length >= 1);
  assert.ok(schemes[0].coveragePct >= 0 && schemes[0].coveragePct <= 100);

  assert.equal(TEACHING_REPORT_CATALOGUE.length, 14);
  for (const item of TEACHING_REPORT_CATALOGUE) {
    const rep = teachingService.generateReport(PRINCIPAL_ACTOR, item.key);
    assert.ok(rep.columns.length >= 4, `${item.key} has columns`);
    const csv = teachingService.exportReportCsv(PRINCIPAL_ACTOR, item.key);
    assert.ok(csv.csv.includes(rep.columns[0]));
  }
});

test('Teaching module React UI components render cleanly with zero animate-pulse or inline styles', () => {
  const nodes = [
    React.createElement(TeachingDocumentsHub),
    React.createElement(RecordLessonDeliveryPage),
    React.createElement(AbsenceCasesReviewPage),
    React.createElement(SchemeCoveragePage),
    React.createElement(TeachingReportsPage),
    React.createElement(HODAttendanceMonitor, { user: STAFF_ACCOUNTS.HOD, onBack: () => {} }),
    React.createElement(PrincipalAttendanceOversight, { user: STAFF_ACCOUNTS.PRINCIPAL, onBack: () => {} }),
    React.createElement(AdminAttendancePolicyView, { user: STAFF_ACCOUNTS.ADMIN, onBack: () => {} }),
    React.createElement(StudentAbsenceSection, { onNotify: () => {} }),
  ];

  for (const node of nodes) {
    const html = renderToStaticMarkup(node);
    assert.equal(html.includes('animate-pulse'), false);
    assert.equal(/\sstyle="/i.test(html), false);
    assert.ok(html.length > 50);
  }
});
```

---

## `tests/threeInterfaceCertification.test.ts`

```typescript
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import path from 'node:path';
import test, { after, beforeEach } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

registerHooks({
  load(url, context, nextLoad) {
    if (url.endsWith('.css')) {
      return { format: 'module', shortCircuit: true, source: 'export default {};' };
    }
    if (/\.(jpg|jpeg|png|svg|webp|gif)$/i.test(url)) {
      return {
        format: 'module',
        shortCircuit: true,
        source: 'export default "/stub-asset.jpg";',
      };
    }
    return nextLoad(url, context);
  },
});

function installMemoryStorage(): void {
  const store = new Map<string, string>();
  (globalThis as unknown as { localStorage: Storage }).localStorage = {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

installMemoryStorage();

const dbFilePath = path.join(process.cwd(), '.data', 'hitech-portal-db.json');
const hadExistingDbFile = fs.existsSync(dbFilePath);
const originalDbFileContents = hadExistingDbFile ? fs.readFileSync(dbFilePath, 'utf8') : null;

const { getDb, saveDb } = await import('../server/data/store.ts');
const { createCertificationSeed } = await import(
  '../server/modules/certification/certification.seed.ts'
);
const { CertificationHttpError, certificationService } = await import(
  '../server/modules/certification/certification.service.ts'
);
const { ThemeProvider } = await import('../src/context/ThemeContext.tsx');
const { resolveStudentSectionFromPath, STUDENT_SECTION_PATHS } = await import(
  '../src/services/studentPortalService.ts'
);
const { default: AdminCertificationWorkspace } = await import(
  '../src/modules/certification/AdminCertificationWorkspace.tsx'
);
const { default: InvigilatorPortalWorkspace } = await import(
  '../src/modules/examination/InvigilatorPortalWorkspace.tsx'
);
const { default: CandidateCertificationPortal } = await import(
  '../src/modules/student/pages/exams/CandidateCertificationPortal.tsx'
);
const { default: StudentSidebar } = await import(
  '../src/modules/student/components/StudentSidebar.tsx'
);
const { default: StudentSubPages } = await import(
  '../src/modules/student/components/StudentSubPages.tsx'
);

const adminActor = { id: 'usr-admin-001', name: 'Grace Nyambura', role: 'ADMIN' };
const financeMaker = { id: 'usr-fin-001', name: 'Faith Mutua', role: 'FINANCE_OFFICER' };
const financeChecker = { id: 'usr-fin-002', name: 'Daniel Kipchoge', role: 'FINANCE_OFFICER' };
const lecturerAuthor = { id: 'usr-lect-001', name: 'Dr. Peter Otieno', role: 'LECTURER' };
const examModerator = { id: 'usr-exam-001', name: 'James Mwangi', role: 'EXAMINATIONS_OFFICER' };
const invigilatorActor = { id: 'usr-inv-001', name: 'Beatrice Chebet', role: 'EXAMINATIONS_OFFICER' };

function assertCleanMarkup(html: string, context: string): void {
  assert.equal(html.includes('animate-pulse'), false, `${context}: must not contain animate-pulse`);
  assert.equal(/\sstyle="/i.test(html), false, `${context}: must not contain inline style attributes`);
  assert.equal(html.includes('border-l-4'), false, `${context}: must not contain border-l-4`);
}

beforeEach(() => {
  globalThis.localStorage.clear();
  const db = getDb();
  db.certificationState = createCertificationSeed();
  saveDb(db);
});

after(() => {
  if (hadExistingDbFile && originalDbFileContents !== null) {
    fs.writeFileSync(dbFilePath, originalDbFileContents, 'utf8');
  } else if (!hadExistingDbFile && fs.existsSync(dbFilePath)) {
    fs.unlinkSync(dbFilePath);
  }
});

test('Examination Credit Wallet enforces atomic reserve, idempotent commit, refunds, low-credit alerts, and maker-checker adjustments', () => {
  const initialOverview = certificationService.listCreditOverview();
  assert.ok(initialOverview.alerts.some((a) => a.studentRegNo === 'HCA/STU/2026/014'));

  // Import a zero-credit candidate via official API and verify reserve is blocked (409)
  certificationService.enrollOrImportCandidates(
    {
      candidates: [
        {
          studentRegNo: 'HCA/STU/2026/099',
          fullName: 'Samuel Kiprop',
          programmeId: 'prog-icdl-001',
          initialCredits: 0,
        },
      ],
    },
    adminActor
  );

  assert.throws(
    () =>
      certificationService.reserveCredits(
        {
          studentRegNo: 'HCA/STU/2026/099',
          examId: 'exm-icdl-m04',
          examSessionId: 'EXM-2026-001',
          creditsRequired: 1,
          idempotencyKey: 'HCA/STU/2026/099:EXM-2026-001',
        },
        adminActor
      ),
    (err: unknown) => err instanceof CertificationHttpError && err.statusCode === 409
  );

  // Allocate +2 credits and perform idempotent reserve & commit
  const alloc = certificationService.allocateCredits(
    { studentRegNo: 'HCA/STU/2026/099', credits: 2, reason: 'Term 3 exam credit allocation' },
    financeMaker
  );
  assert.equal(alloc.wallet.availableCredits, 2);

  const key = 'HCA/STU/2026/099:EXM-TEST-101';
  const res1 = certificationService.reserveCredits(
    {
      studentRegNo: 'HCA/STU/2026/099',
      examId: 'exm-icdl-m04',
      examSessionId: 'EXM-TEST-101',
      creditsRequired: 1,
      idempotencyKey: key,
    },
    adminActor
  );
  assert.equal(res1.deduplicated, false);
  assert.equal(res1.wallet.availableCredits, 1);
  assert.equal(res1.wallet.reservedCredits, 1);

  const commit1 = certificationService.commitReservedCredits({ idempotencyKey: key }, adminActor);
  assert.equal(commit1.deduplicated, false);
  assert.equal(commit1.wallet.availableCredits, 1);
  assert.equal(commit1.wallet.reservedCredits, 0);

  // Re-calling commit or reserve with same idempotencyKey never double-charges
  const commit2 = certificationService.commitReservedCredits({ idempotencyKey: key }, adminActor);
  assert.equal(commit2.deduplicated, true);
  assert.equal(commit2.wallet.availableCredits, 1);

  const res2 = certificationService.reserveCredits(
    {
      studentRegNo: 'HCA/STU/2026/099',
      examId: 'exm-icdl-m04',
      examSessionId: 'EXM-TEST-101',
      creditsRequired: 1,
      idempotencyKey: key,
    },
    adminActor
  );
  assert.equal(res2.deduplicated, true);
  assert.equal(res2.wallet.availableCredits, 1);

  // Compensating refund restores credit cleanly
  const refunded = certificationService.refundCredits(
    {
      studentRegNo: 'HCA/STU/2026/099',
      credits: 1,
      reason: 'Power outage interruption during lab exam',
      reservationId: res1.reservation.id,
    },
    adminActor
  );
  assert.equal(refunded.wallet.availableCredits, 2);
  assert.equal(refunded.wallet.refundedCredits, 1);

  // Negative adjustment exceeding balance is rejected (400)
  assert.throws(
    () =>
      certificationService.requestCreditAdjustment(
        { studentRegNo: 'HCA/STU/2026/099', creditsDelta: -10, reason: 'Over-deduction test' },
        financeMaker
      ),
    (err: unknown) => err instanceof CertificationHttpError && err.statusCode === 400
  );

  // Maker-checker blocks self-approval by non-Admin/Principal (403) and accepts second officer
  const pendingTx = certificationService.requestCreditAdjustment(
    { studentRegNo: 'HCA/STU/2026/099', creditsDelta: -1, reason: 'Duplicate voucher reversal' },
    financeMaker
  );
  assert.equal(pendingTx.approvalStatus, 'PENDING_APPROVAL');

  assert.throws(
    () => certificationService.approveCreditAdjustment(pendingTx.id, 'APPROVED', financeMaker),
    (err: unknown) => err instanceof CertificationHttpError && err.statusCode === 403
  );

  const approved = certificationService.approveCreditAdjustment(
    pendingTx.id,
    'APPROVED',
    financeChecker
  );
  assert.equal(approved.transaction.approvalStatus, 'COMPLETED');
  assert.equal(approved.wallet.availableCredits, 1);
});

test('Progression Engine blocks premature certificate issuance and verifies QR certificate for eligible candidates', () => {
  // HCA/STU/2026/001 has incomplete modules — certificate issuance must be blocked (400)
  assert.throws(
    () =>
      certificationService.issueCertificate(
        { studentRegNo: 'HCA/STU/2026/001', programmeId: 'prog-icdl-001' },
        adminActor
      ),
    (err: unknown) => err instanceof CertificationHttpError && err.statusCode === 400
  );

  // HCA/STU/2026/025 has completed all required ICDL modules -> eligible / certified
  const db = getDb();
  const existingCertIdx = db.certificationState.certificates.findIndex(
    (c) => c.studentRegNo === 'HCA/STU/2026/025'
  );
  if (existingCertIdx >= 0) {
    db.certificationState.certificates.splice(existingCertIdx, 1);
  }
  const cert = certificationService.issueCertificate(
    { studentRegNo: 'HCA/STU/2026/025', programmeId: 'prog-icdl-001' },
    adminActor
  );
  assert.match(cert.serialNumber, /^HCA-CERT-2026-\d{4}$/);
  assert.equal(cert.status, 'ISSUED');

  const verified = certificationService.verifyCertificatePublic(cert.serialNumber);
  assert.equal(verified.verified, true);
  assert.equal(verified.studentRegNo, 'HCA/STU/2026/025');

  const prog = certificationService
    .listProgressions()
    .find((p) => p.studentRegNo === 'HCA/STU/2026/025');
  assert.equal(prog?.stage, 'CERTIFIED');
});

test('Question Bank immutable versioning, answer-key stripping, paper total marks validation, and AI moderation gates', async () => {
  const approvedQ = certificationService
    .listQuestions({ status: 'APPROVED' })
    .find((q) => 'correctAnswerKey' in q) as any;
  assert.ok(approvedQ, 'Expected at least one approved question in seed');
  const originalVersion = approvedQ.version;

  // Editing an APPROVED question creates a new version snapshot and resets to DRAFT
  const edited = certificationService.editQuestion(
    approvedQ.id,
    { prompt: `${approvedQ.prompt} [Revised]`, changeNote: 'Updated wording for 2026 syllabus' },
    lecturerAuthor
  );
  assert.equal(edited.version, originalVersion + 1);
  assert.equal(edited.status, 'DRAFT');
  assert.equal(edited.versions.length, originalVersion + 1);

  // Stripping answer keys removes correctAnswerKey for candidates
  const stripped = certificationService.listQuestions({ stripAnswerKey: true });
  assert.ok(stripped.length > 0);
  for (const item of stripped) {
    assert.equal('correctAnswerKey' in item, false, 'Candidate question view must strip answer keys');
  }

  // AI draft questions strictly start as DRAFT
  const aiDrafts = await certificationService.generateAiDraftQuestions(
    {
      programmeId: 'prog-icdl-001',
      moduleCode: 'ICDL-M04',
      topic: 'Pivot Tables',
      count: 2,
    },
    lecturerAuthor
  );
  assert.equal(aiDrafts.requiresHumanReview, true);
  assert.equal(aiDrafts.createdCount, 2);
  for (const q of aiDrafts.questions) {
    assert.equal(q.status, 'DRAFT');
    assert.equal(q.aiAssistedDraft, true);
  }

  // Exam paper creation rejects mismatched totalMarks (400) and non-APPROVED questions (400)
  assert.throws(
    () =>
      certificationService.createExamPaper(
        {
          title: 'Invalid Draft Paper',
          examBody: 'ICDL',
          programmeId: 'prog-icdl-001',
          moduleCode: 'ICDL-M04',
          durationMinutes: 60,
          totalMarks: 20,
          passMark: 10,
          questionIds: [aiDrafts.questions[0].id],
        },
        examModerator
      ),
    (err: unknown) => err instanceof CertificationHttpError && err.statusCode === 400
  );

  // Approve two questions and verify mismatched totalMarks throws 400 while matching totalMarks succeeds
  const approvedList = certificationService.listQuestions({ status: 'APPROVED' }) as any[];
  const q1 = approvedList[0];
  assert.ok(q1);
  assert.throws(
    () =>
      certificationService.createExamPaper(
        {
          title: 'Mismatched Marks Paper',
          examBody: 'ICDL',
          programmeId: 'prog-icdl-001',
          moduleCode: q1.moduleCode,
          durationMinutes: 60,
          totalMarks: q1.marks + 50,
          passMark: q1.marks,
          questionIds: [q1.id],
        },
        examModerator
      ),
    (err: unknown) => err instanceof CertificationHttpError && err.statusCode === 400
  );

  const validPaper = certificationService.createExamPaper(
    {
      title: 'Valid Moderated Paper',
      examBody: 'ICDL',
      programmeId: 'prog-icdl-001',
      moduleCode: q1.moduleCode,
      durationMinutes: 60,
      totalMarks: q1.marks,
      passMark: Math.max(1, Math.floor(q1.marks * 0.7)),
      questionIds: [q1.id],
    },
    examModerator
  );
  assert.equal(validPaper.totalMarks, q1.marks);

  // AI marking draft cannot be released without human verification (409)
  const pendingSub = certificationService
    .listMarkingSubmissions()
    .find((m) => m.moderationStatus !== 'RELEASED');
  assert.ok(pendingSub);
  certificationService.generateAiMarkingDraft(pendingSub.id, lecturerAuthor);
  assert.throws(
    () => certificationService.approveAndReleaseResult(pendingSub.id, 'Bypass attempt', examModerator),
    (err: unknown) => err instanceof CertificationHttpError && err.statusCode === 409
  );

  certificationService.saveHumanMarking(
    pendingSub.id,
    { manualScore: 20, lecturerFeedback: 'Verified spreadsheet formulas manually.' },
    lecturerAuthor
  );
  const released = certificationService.approveAndReleaseResult(
    pendingSub.id,
    'Moderated and approved',
    examModerator
  );
  assert.equal(released.moderationStatus, 'RELEASED');
});

test('Invigilator operations enforce credit check-in gate, session controls, and closure report submission', () => {
  const invDash = certificationService.getInvigilatorDashboard();
  assert.ok(invDash.kpis.scheduledSessions >= 2);

  const sess = invDash.sessions[0];
  const checkedIn = certificationService.verifyCandidateCheckIn(
    sess.id,
    { studentRegNo: 'HCA/STU/2026/001', workstation: 'PC-22', attendanceStatus: 'PRESENT' },
    invigilatorActor
  );
  const row = checkedIn.candidates.find((c) => c.studentRegNo === 'HCA/STU/2026/001');
  assert.equal(row?.attendanceStatus, 'PRESENT');
  assert.equal(row?.workstation, 'PC-22');

  const paused = certificationService.controlInvigilatorSession(
    sess.id,
    'PAUSE',
    'Network switch reset',
    invigilatorActor
  );
  assert.equal(paused.status, 'PAUSED');

  const closed = certificationService.submitSessionClosureReport(
    sess.id,
    { finalOutcome: 'CONCLUDED_NORMALLY', notes: 'All scripts submitted cleanly.' },
    invigilatorActor
  );
  assert.equal(closed.status, 'COMPLETED');
  assert.equal(closed.closureReport?.finalOutcome, 'CONCLUDED_NORMALLY');
});

test('Three-interface UI components and Student certification-hub integration render cleanly via SSR', () => {
  assert.equal(resolveStudentSectionFromPath('/portal/student/certification'), 'certification-hub');
  assert.equal(STUDENT_SECTION_PATHS['certification-hub'], '/portal/student/certification');

  const adminHtml = renderToStaticMarkup(
    React.createElement(AdminCertificationWorkspace, {
      initialTab: 'overview',
      userRole: 'ADMIN',
      userName: 'Grace Nyambura',
    })
  );
  assertCleanMarkup(adminHtml, 'AdminCertificationWorkspace');

  const invHtml = renderToStaticMarkup(
    React.createElement(InvigilatorPortalWorkspace, {})
  );
  assertCleanMarkup(invHtml, 'InvigilatorPortalWorkspace');

  const candHtml = renderToStaticMarkup(
    React.createElement(CandidateCertificationPortal, { initialTab: 'overview' })
  );
  assertCleanMarkup(candHtml, 'CandidateCertificationPortal');

  const sidebarHtml = renderToStaticMarkup(
    React.createElement(StudentSidebar, {
      activePage: 'certification-hub',
      studentName: 'Amina Wanjiku',
      registrationNumber: 'HCA/STU/2026/001',
      sidebarOpen: true,
      sidebarCollapsed: false,
      onToggleCollapse: () => {},
      onCloseMobile: () => {},
      onNavigate: () => {},
      onLogoutClick: () => {},
    })
  );
  assert.ok(sidebarHtml.includes('/portal/student/certification'));
  assertCleanMarkup(sidebarHtml, 'StudentSidebar(certification-hub)');

  const subPageHtml = renderToStaticMarkup(
    React.createElement(ThemeProvider, {
      children: React.createElement(StudentSubPages, {
        activeSection: 'certification-hub',
        onBackToDashboard: () => {},
        onNavigate: () => {},
        onNotify: () => {},
        onRefresh: () => {},
      }),
    })
  );
  assert.ok(subPageHtml.includes('Certification Hub'));
  assertCleanMarkup(subPageHtml, 'StudentSubPages(certification-hub)');
});
```

---

## `tests/usersAndNavigation.test.ts`

```typescript
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import path from 'node:path';
import test, { after, beforeEach } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { eq } from 'drizzle-orm';

registerHooks({
  load(url, context, nextLoad) {
    if (url.endsWith('.css')) {
      return { format: 'module', shortCircuit: true, source: 'export default {};' };
    }
    return nextLoad(url, context);
  },
});

function installMemoryStorage(): void {
  const store = new Map<string, string>();
  (globalThis as unknown as { localStorage: Storage }).localStorage = {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

installMemoryStorage();

const dbFilePath = path.join(process.cwd(), '.data', 'hitech-portal-db.json');
const hadExistingDbFile = fs.existsSync(dbFilePath);
const originalDbFileContents = hadExistingDbFile ? fs.readFileSync(dbFilePath, 'utf8') : null;

const { db, isPostgresConfigured } = await import('../src/db/index.ts');
const { users } = await import('../src/db/schema.ts');
const { getDb } = await import('../server/data/store.ts');
const { STAFF_PERMISSIONS } = await import('../server/modules/staff/staff.permissions.ts');
const { ROLE_REGISTRATION_PERMISSIONS } = await import(
  '../server/modules/registration/registration.permissions.ts'
);
const { UsersHttpError, usersService } = await import(
  '../server/modules/users/users.service.ts'
);
const { PortalShellProvider } = await import('../src/context/PortalShellContext.tsx');
const { ThemeProvider } = await import('../src/context/ThemeContext.tsx');
const { getPortalShellConfig } = await import('../src/config/portalShellConfigs.ts');
const { default: StaffUserManagementPage, sanitizeCsvCell } = await import(
  '../src/modules/users/StaffUserManagementPage.tsx'
);
const { default: GlobalPortalSwitcherModal } = await import(
  '../src/components/GlobalPortalSwitcherModal.tsx'
);
const { default: StaffEventFeedPane } = await import(
  '../src/components/StaffEventFeedPane.tsx'
);
const { default: StaffIdentityDrawer } = await import(
  '../src/components/StaffIdentityDrawer.tsx'
);
const { default: UserPortalShell } = await import(
  '../src/components/UserPortalShell.tsx'
);

import type { AuthenticatedSessionUser } from '../server/middleware/auth.ts';

const createdTestEmails: string[] = [];

beforeEach(() => {
  globalThis.localStorage.clear();
});

after(async () => {
  if (isPostgresConfigured() && createdTestEmails.length > 0) {
    for (const email of createdTestEmails) {
      await db.delete(users).where(eq(users.email, email)).catch(() => {});
    }
  }
  if (hadExistingDbFile && originalDbFileContents !== null) {
    fs.writeFileSync(dbFilePath, originalDbFileContents, 'utf8');
  } else if (!hadExistingDbFile && fs.existsSync(dbFilePath)) {
    fs.unlinkSync(dbFilePath);
  }
});

function buildTestActor(role: 'ADMIN' | 'LECTURER'): AuthenticatedSessionUser {
  const store = getDb();
  const matched =
    store.staffAccounts.find((s) => s.role === role) ?? store.staffAccounts[0];
  return {
    id: matched.id,
    employeeNumber: matched.employeeNumber,
    fullName: matched.fullName,
    email: matched.email,
    phone: matched.phone,
    officeLocation: matched.officeLocation,
    bio: matched.bio,
    role: matched.role,
    roleTitle: matched.roleTitle,
    departmentId: matched.departmentId,
    department: matched.department,
    campusId: matched.campusId,
    campus: matched.campus,
    allowedCampuses: matched.allowedCampuses,
    permissions:
      role === 'ADMIN'
        ? matched.permissions
        : matched.permissions.filter(
            (p) =>
              p !== STAFF_PERMISSIONS.USERS_VIEW &&
              p !== STAFF_PERMISSIONS.USERS_CREATE &&
              p !== STAFF_PERMISSIONS.USERS_UPDATE
          ),
    documentPermissions: matched.documentPermissions,
    registrationPermissions:
      role === 'ADMIN' ? [...(ROLE_REGISTRATION_PERMISSIONS.ADMIN ?? [])] : [],
    restrictedFrom: matched.restrictedFrom,
  };
}

function assertCleanMarkup(html: string, label: string): void {
  assert.equal(html.includes('animate-pulse'), false, `${label}: must not include animate-pulse`);
  assert.equal(/\sstyle="/i.test(html), false, `${label}: must not include inline style attributes`);
}

test('usersService enforces RBAC, self-suspension guard, duplicate checks, and lifecycle transitions', async () => {
  const adminActor = buildTestActor('ADMIN');
  const lecturerActor = buildTestActor('LECTURER');

  // Unprivileged actor cannot list or create accounts
  await assert.rejects(
    () => usersService.listAccounts(lecturerActor, { page: 1, pageSize: 10 }),
    (err: unknown) => err instanceof UsersHttpError && err.statusCode === 403
  );
  await assert.rejects(
    () =>
      usersService.createAccount(lecturerActor, {
        fullName: 'Unauthorized User',
        email: 'unauth@hitech.ac.ke',
        category: 'STAFF',
      }),
    (err: unknown) => err instanceof UsersHttpError && err.statusCode === 403
  );

  // Admin lists accounts cleanly
  const listed = await usersService.listAccounts(adminActor, { page: 1, pageSize: 10 });
  assert.ok(listed.total >= 1);
  assert.ok(listed.permissions.includes('users.view'));
  assert.ok(listed.permissions.includes('users.registration.create'));

  // Self-suspension is blocked
  await assert.rejects(
    () => usersService.suspendAccount(adminActor, adminActor.id),
    (err: unknown) => err instanceof UsersHttpError && err.statusCode === 400
  );

  // Create invalid email rejected
  await assert.rejects(
    () =>
      usersService.createAccount(adminActor, {
        fullName: 'Valid Name',
        email: 'not-an-email',
        category: 'STAFF',
      }),
    (err: unknown) => err instanceof UsersHttpError && err.statusCode === 400
  );

  // Create disposable test account -> resend invite -> suspend -> reactivate
  const uniqueEmail = `test-um-${Date.now()}@hitech.ac.ke`;
  createdTestEmails.push(uniqueEmail);

  const created = await usersService.createAccount(adminActor, {
    fullName: 'Dr. Test Invigilator',
    email: uniqueEmail,
    phone: '+254712000999',
    category: 'STAFF',
    role: 'LECTURER',
    campusId: 'cmp-nairobi',
    departmentId: 'dept-computing',
  });
  assert.equal(created.email, uniqueEmail);
  assert.equal(created.status, 'PENDING_ACTIVATION');
  assert.ok(created.registrationNumber?.startsWith('HCA/STAFF/'));

  // Duplicate email returns 409
  await assert.rejects(
    () =>
      usersService.createAccount(adminActor, {
        fullName: 'Dr. Test Invigilator Duplicate',
        email: uniqueEmail,
        category: 'STAFF',
      }),
    (err: unknown) => err instanceof UsersHttpError && err.statusCode === 409
  );

  // Resend invitation succeeds
  const resent = await usersService.resendInvitation(adminActor, created.id);
  assert.ok(resent.message.includes(uniqueEmail));

  // Lecturer cannot suspend
  await assert.rejects(
    () => usersService.suspendAccount(lecturerActor, created.id),
    (err: unknown) => err instanceof UsersHttpError && err.statusCode === 403
  );

  // Suspend then reactivate
  const suspended = await usersService.suspendAccount(adminActor, created.id);
  assert.ok(suspended.message.includes('suspended'));

  const filteredSuspended = await usersService.listAccounts(adminActor, {
    search: uniqueEmail,
    status: 'SUSPENDED',
  });
  assert.equal(filteredSuspended.items[0]?.status, 'SUSPENDED');

  const reactivated = await usersService.reactivateAccount(adminActor, created.id);
  assert.ok(reactivated.message.includes('reactivated'));

  const filteredActive = await usersService.listAccounts(adminActor, {
    search: uniqueEmail,
    status: 'ACTIVE',
  });
  assert.equal(filteredActive.items[0]?.status, 'ACTIVE');
});

test('sanitizeCsvCell neutralizes spreadsheet formula injection payloads', () => {
  assert.equal(sanitizeCsvCell('=cmd|"/C calc"!A0'), '"\'=cmd|""/C calc""!A0"');
  assert.equal(sanitizeCsvCell('+SUM(A1:A2)'), '"\'+SUM(A1:A2)"');
  assert.equal(sanitizeCsvCell('-1+1'), '"\'-1+1"');
  assert.equal(sanitizeCsvCell('@HYPERLINK("http://evil")'), '"\'@HYPERLINK(""http://evil"")"');
  assert.equal(sanitizeCsvCell('Amina Wanjiku'), '"Amina Wanjiku"');
});

test('SSR rendering of User Management, Global Switcher, Staff Event Feed, Identity Drawer, and Portal Shell is clean', () => {
  const umHtml = renderToStaticMarkup(
    React.createElement(PortalShellProvider, {
      currentRole: 'staff-users',
      children: React.createElement(StaffUserManagementPage),
    })
  );
  assert.ok(umHtml.includes('User Management'));
  assert.ok(umHtml.includes('User Accounts Registry'));
  assert.ok(umHtml.includes('Role &amp; Permission Matrix'));
  assertCleanMarkup(umHtml, 'StaffUserManagementPage');

  const umSource = fs.readFileSync(
    path.join(process.cwd(), 'src/modules/users/StaffUserManagementPage.tsx'),
    'utf8'
  );
  assert.equal(umSource.includes('MOCK_FALLBACK_ACCOUNTS'), false);
  assert.equal(umSource.includes('localAccountsState'), false);
  assert.equal(umSource.includes('window.confirm'), false);
  assert.equal(umSource.includes('window.alert'), false);
  assert.equal(umSource.includes('window.location.href'), false);

  const switcherHtml = renderToStaticMarkup(
    React.createElement(GlobalPortalSwitcherModal, {
      isOpen: true,
      onClose: () => {},
      currentRole: 'registrar',
      onSelectRole: () => {},
    })
  );
  assert.ok(switcherHtml.includes('Institutional Portal Hub'));
  assert.ok(switcherHtml.includes('Staff User Management'));
  assertCleanMarkup(switcherHtml, 'GlobalPortalSwitcherModal');

  const feedHtml = renderToStaticMarkup(
    React.createElement(StaffEventFeedPane, {
      isOpen: true,
      onClose: () => {},
      currentRole: 'registrar',
      onNavigateTab: () => {},
      onSwitchPortal: () => {},
    })
  );
  assert.ok(feedHtml.includes('Staff Channel &amp; Event Feed'));
  assert.ok(feedHtml.includes('Dr. Kiprop Chemweno'));
  assertCleanMarkup(feedHtml, 'StaffEventFeedPane');

  const drawerHtml = renderToStaticMarkup(
    React.createElement(StaffIdentityDrawer, {
      isOpen: true,
      onClose: () => {},
      currentRole: 'registrar',
      onSwitchPortal: () => {},
      onLogout: () => {},
    })
  );
  assert.ok(drawerHtml.includes('Staff Identity &amp; Channel Hub'));
  assert.ok(drawerHtml.includes('Institutional Staff Personas'));
  assertCleanMarkup(drawerHtml, 'StaffIdentityDrawer');

  const shellConfig = getPortalShellConfig('registrar');
  const shellHtml = renderToStaticMarkup(
    React.createElement(ThemeProvider, {
      children: React.createElement(PortalShellProvider, {
        currentRole: 'registrar',
        children: React.createElement(UserPortalShell, {
          config: shellConfig,
          onSwitchPortal: () => {},
          onLogout: () => {},
          children: React.createElement('div', null, 'Portal Workspace'),
        }),
      }),
    })
  );
  assert.ok(shellHtml.includes('Academic Registrar Dashboard'));
  assert.ok(shellHtml.includes('Channel Alerts'));
  assert.ok(shellHtml.includes('Open Staff Channel Event Feed'));
  assert.ok(shellHtml.includes('Open Staff Identity &amp; Channel Hub'));
  assertCleanMarkup(shellHtml, 'UserPortalShell');
});
```

---

## `tests/websiteCmsAndDirectory.test.ts`

```typescript
import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { getDb, saveDb, type PortalDatabase } from '../server/data/store.ts';
import { websiteService } from '../server/modules/website/website.service.ts';
import { WEBSITE_STAFF_CATEGORIES } from '../server/modules/website/website.types.ts';
import {
  ROLE_TO_STAFF_PERMISSIONS,
  STAFF_PERMISSIONS,
} from '../server/modules/staff/staff.permissions.ts';
import { STAFF_ACCOUNTS } from '../src/config/staff-navigation.ts';
import WebsiteHeader from '../src/website/components/WebsiteHeader.tsx';
import WebsiteFooter from '../src/website/components/WebsiteFooter.tsx';

const TEST_ACTOR = {
  id: 'usr-admin-001',
  fullName: 'grace.nyambura',
  role: 'ADMIN' as const,
};

let dbSnapshot: PortalDatabase | null = null;

test.before(() => {
  dbSnapshot = structuredClone(getDb());
});

test.after(() => {
  if (dbSnapshot) {
    saveDb(dbSnapshot);
  }
});

test('Public staff directory returns only PUBLISHED & visible profiles and strips confidential HR fields', () => {
  const all = websiteService.listPublicStaff({ page: 1, pageSize: 50 });
  assert.ok(all.total >= 15, 'Should return seeded published staff');

  for (const item of all.items) {
    const raw = item as unknown as Record<string, unknown>;
    assert.equal('privatePhone' in raw, false);
    assert.equal('personalAddress' in raw, false);
    assert.equal('employmentContractType' in raw, false);
    assert.equal('salaryBandConfidential' in raw, false);
  }

  assert.equal(WEBSITE_STAFF_CATEGORIES.length, 15);
  assert.equal(websiteService.getPublicStaffBySlug('mr-kevin-rotich-draft'), null);
  assert.equal(websiteService.getPublicStaffBySlug('ms-brenda-atieno-ai'), null);

  const principal = websiteService.getPublicStaffBySlug('dr-bernard-k-maina');
  assert.ok(principal, 'Published Principal profile should resolve publicly');
  const principalRaw = principal as unknown as Record<string, unknown>;
  assert.equal('privatePhone' in principalRaw, false);
  assert.equal('salaryBandConfidential' in principalRaw, false);
});

test('Public departments endpoint exposes only PUBLISHED departments with HOD & programmes', () => {
  const depts = websiteService.listPublicDepartments({ page: 1, pageSize: 24 });
  assert.ok(depts.total >= 8, 'Should return 8 published departments');
  assert.equal(websiteService.getPublicDepartmentBySlug('health-records-digital-health'), null);

  const ict = websiteService.getPublicDepartmentBySlug('ict-computer-science');
  assert.ok(ict, 'Published ICT department should resolve publicly');
  assert.ok(ict.hod, 'ICT department should expose linked HOD');
  assert.ok(ict.programmes.length >= 2, 'ICT department should include accredited programmes');
  assert.ok(ict.staffMembers.length >= 2, 'ICT department should list assigned published staff');
});

test('CMS staff and department workflow transitions synchronize cleanly with public visibility', () => {
  const suffix = Date.now();
  const created = websiteService.createStaffProfile(TEST_ACTOR, {
    fullName: `=Test Lecturer ${suffix}`,
    officialTitle: 'Lecturer, Cloud Infrastructure',
    category: 'Lecturers and trainers',
    biography: 'Teaches cloud deployment and network operations.',
    publicEmail: `cloud.${suffix}@hitech.ac.ke`,
    showOnPublicWebsite: true,
  });

  assert.equal(created.status, 'DRAFT');
  assert.equal(websiteService.getPublicStaffBySlug(created.slug), null);

  const submitted = websiteService.transitionStaffStatus(TEST_ACTOR, created.id, 'SUBMIT');
  assert.equal(submitted.status, 'PENDING_APPROVAL');
  assert.equal(websiteService.getPublicStaffBySlug(created.slug), null);

  const approved = websiteService.transitionStaffStatus(TEST_ACTOR, created.id, 'APPROVE');
  assert.equal(approved.status, 'PUBLISHED');
  assert.ok(
    websiteService.getPublicStaffBySlug(created.slug),
    'Approved profile should be publicly visible'
  );

  // CSV export must neutralize spreadsheet formula injection
  const csv = websiteService.exportPublicDirectoryCsv(TEST_ACTOR);
  assert.ok(csv.includes(`"'=Test Lecturer ${suffix}"`));

  const archived = websiteService.transitionStaffStatus(TEST_ACTOR, created.id, 'ARCHIVE');
  assert.equal(archived.status, 'ARCHIVED');
  assert.equal(websiteService.getPublicStaffBySlug(created.slug), null);
});

test('Department HOD assignment enforces single HOD rule and supports multi-staff roster', () => {
  const suffix = Date.now();
  const dept = websiteService.createDepartment(TEST_ACTOR, {
    code: `TEST-${suffix}`,
    name: `School of Robotics ${suffix}`,
    shortDescription: 'Applied robotics and mechatronics training.',
    overview: 'Applied robotics and mechatronics training centre.',
    showOnPublicWebsite: true,
  });
  websiteService.transitionDepartmentStatus(TEST_ACTOR, dept.id, 'PUBLISH');
  assert.ok(websiteService.getPublicDepartmentBySlug(dept.slug));

  const publicStaff = websiteService.listPublicStaff({ page: 1, pageSize: 5 }).items;
  assert.ok(publicStaff.length >= 2);

  assert.throws(() => {
    websiteService.assignStaffToDepartment(TEST_ACTOR, dept.id, [
      { staffProfileId: publicStaff[0].id, isHod: true, roleInDepartment: 'HOD' },
      { staffProfileId: publicStaff[1].id, isHod: true, roleInDepartment: 'HOD 2' },
    ]);
  }, /only one Head of Department/i);

  const assigned = websiteService.assignStaffToDepartment(TEST_ACTOR, dept.id, [
    {
      staffProfileId: publicStaff[0].id,
      isHod: true,
      roleInDepartment: 'Head of Department',
      isPrimaryDepartment: true,
    },
    {
      staffProfileId: publicStaff[1].id,
      isHod: false,
      roleInDepartment: 'Visiting Trainer',
    },
  ]);

  assert.equal(assigned.department.hodStaffProfileId, publicStaff[0].id);
  const publicView = websiteService.getPublicDepartmentBySlug(dept.slug);
  assert.equal(publicView?.hod?.id, publicStaff[0].id);
  assert.equal(publicView?.staffMembers.length, 2);

  const dept2 = websiteService.createDepartment(TEST_ACTOR, {
    code: `TEST2-${suffix}`,
    name: `School of Marine ${suffix}`,
    shortDescription: 'Marine studies.',
    overview: 'Marine engineering studies.',
  });
  const approvedDept2 = websiteService.transitionDepartmentStatus(TEST_ACTOR, dept2.id, 'APPROVE');
  assert.equal(approvedDept2.status, 'PUBLISHED');
});

test('Role permissions and public header & footer navigation stay aligned and free of anti-patterns', () => {
  assert.ok(ROLE_TO_STAFF_PERMISSIONS.ADMIN.includes(STAFF_PERMISSIONS.WEBSITE_CONTENT_APPROVE));
  assert.ok(STAFF_ACCOUNTS.ADMIN.permissions.includes('website.content.approve'));
  assert.ok(STAFF_ACCOUNTS.COMMUNICATIONS_OFFICER.permissions.includes('website.staff.publish'));
  assert.equal(STAFF_ACCOUNTS.SECURITY_OFFICER.permissions.includes('website.content.view'), false);

  const headerHtml = renderToStaticMarkup(
    React.createElement(WebsiteHeader, {
      currentPage: 'departments',
      onNavigate: () => {},
      onOpenPortalModal: () => {},
      onSwitchToERP: () => {},
    })
  );

  for (const label of [
    'Home',
    'About Us',
    'Departments &amp; Staff',
    'Academic Departments',
    'Our Staff',
    'Academics',
    'Admissions',
    'Campus',
    'Student Life',
    'News &amp; Events',
    'Graduation &amp; Convocation',
    'Contact Us',
    'Apply Now',
  ]) {
    assert.ok(headerHtml.includes(label), `Header must include ${label}`);
  }
  assert.equal(
    headerHtml.includes('<span>Events</span>'),
    false,
    'Header must not have a separate standalone Events item alongside News & Events'
  );
  assert.equal(headerHtml.includes('animate-pulse'), false);
  assert.equal(/\sstyle="/i.test(headerHtml), false);

  const footerHtml = renderToStaticMarkup(
    React.createElement(WebsiteFooter, {
      onNavigate: () => {},
      onOpenPortalModal: () => {},
      onSwitchToERP: () => {},
    })
  );

  for (const expected of [
    'Quick Links',
    'Our Services',
    'Contact Us',
    'Subscribe to Our Newsletter',
    'Student Portal Login',
    'TVETA',
    'KNEC',
    'CDACC / KASNEB',
  ]) {
    assert.ok(footerHtml.includes(expected), `Footer must include ${expected}`);
  }
  assert.equal(footerHtml.includes('ISO'), false, 'Footer must not display unverified ISO badge');
  assert.equal(footerHtml.includes('animate-pulse'), false);
  assert.equal(/\sstyle="/i.test(footerHtml), false);
});
```

---

## `tsconfig.json`

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "experimentalDecorators": true,
    "useDefineForClassFields": false,
    "module": "ESNext",
    "types": ["vite/client"],
    "lib": [
      "ES2022",
      "DOM",
      "DOM.Iterable"
    ],
    "skipLibCheck": true,
    "moduleResolution": "bundler",
    "isolatedModules": true,
    "moduleDetection": "force",
    "allowJs": true,
    "jsx": "react-jsx",
    "paths": {
      "@/*": [
        "./*"
      ]
    },
    "allowImportingTsExtensions": true,
    "noEmit": true
  },
  "exclude": ["dist"]
}
```
