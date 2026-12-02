# HI-TECH College Integrated Digital Academic & Certification Platform
## Master implementation document: architecture, modules, permissions, APIs, workflows, database contracts and code

**Project baseline inspected:** uploaded `HIGHTECH-main (1).zip`  
**Backend:** Express 4 + TypeScript + Drizzle ORM + PostgreSQL  
**Frontend:** React 19 + TypeScript + Vite  
**Runtime:** `tsx`  
**Existing database schema:** `src/db/schema.ts`  
**Existing API composition:** `server.ts`  
**Existing portal capability API:** `server/modules/portal/capabilities.routes.ts`

> **Implementation status and safety:** This document is a comprehensive implementation master and code foundation for the college platform. It is not a claim that every listed module is already implemented, migrated, tested, deployed, or connected to production credentials. The uploaded project already has substantial modules. Extend those modules instead of replacing them. Before applying any migration or replacing any file, inspect the current file and preserve its existing exports, route contracts, and data. Do not introduce Prisma: this project uses Drizzle and PostgreSQL.

---

# 1. Project-wide engineering rules

1. PostgreSQL is the source of truth for institutional records.
2. Drizzle ORM is the database access layer. Do not introduce Prisma or a second ORM.
3. Express routes authenticate requests and enforce permissions on the server.
4. React route guards and hidden navigation are user-experience controls, not security controls.
5. Student records are scoped to the authenticated student.
6. Parent access is scoped to verified, active, consent-authorised student relationships.
7. Super Admin access is restricted to platform configuration, identity/security policy, integrations, tenant/campus configuration, system health and audit. Super Admin does not automatically receive unrestricted access to student counselling, HR, finance or academic records.
8. Every sensitive read and write must be authorised, scoped, validated and audited.
9. Money is stored as integer minor units or integer KES where the existing schema specifies KES. Never use floating-point arithmetic for financial balances.
10. Examination results are not published until the configured human approval and moderation workflow is complete.
11. AI-generated questions, feedback or marks are proposals. They must be traceable and subject to the configured human review policy.
12. Documents require owner, purpose, category, visibility, retention, version and audit metadata.
13. M-Pesa credentials and AI provider credentials are environment secrets. Never commit them.
14. All asynchronous jobs must be idempotent or protected against duplicate processing.
15. Use transactions for workflows that update multiple related records.
16. Store timestamps in UTC. Render them in the user's local timezone.
17. Use explicit status enums and validate every state transition.
18. Log correlation IDs, actor IDs and event types. Do not log passwords, OTPs, bearer tokens, payment secrets or document contents.
19. Use pagination for potentially large collections.
20. Include tests for permission denial, cross-user access, invalid state transitions and duplicate requests.

## 1.1 Existing package scripts

```json
{
  "scripts": {
    "dev": "tsx server.ts",
    "start": "tsx server.ts",
    "build": "vite build",
    "preview": "vite preview",
    "clean": "rm -rf dist server.js",
    "lint": "tsc --noEmit",
    "test": "tsx --test tests/*.test.ts"
  }
}
```

## 1.2 Recommended environment variables

```dotenv
NODE_ENV=development
PORT=3000
DATABASE_URL=postgresql://USER:PASSWORD@HOST:5432/hitech
SESSION_SECRET=replace-with-long-random-secret
APP_BASE_URL=http://localhost:5173
API_BASE_URL=http://localhost:3000
UPLOAD_ROOT=./storage/uploads
MAX_UPLOAD_BYTES=26214400

# Optional providers: configure only when actually enabled.
FIREBASE_PROJECT_ID=
FIREBASE_CLIENT_EMAIL=
FIREBASE_PRIVATE_KEY=
GOOGLE_GENAI_API_KEY=
AI_PROVIDER=
AI_MODEL=

# M-Pesa Daraja: use sandbox credentials until approved for production.
MPESA_ENVIRONMENT=sandbox
MPESA_CONSUMER_KEY=
MPESA_CONSUMER_SECRET=
MPESA_SHORTCODE=
MPESA_PASSKEY=
MPESA_CALLBACK_BASE_URL=

# Email/SMS providers
MAIL_HOST=
MAIL_PORT=
MAIL_USER=
MAIL_PASSWORD=
MAIL_FROM=
SMS_PROVIDER=
SMS_API_KEY=
```

Never place actual secrets in this document, source code, frontend environment variables, Git history, screenshots or issue trackers.

---

# 2. Existing source map and extension strategy

The inspected project already includes these backend module families:

- `server/modules/account`
- `server/modules/admissions`
- `server/modules/analytics`
- `server/modules/auth`
- `server/modules/certification`
- `server/modules/documents`
- `server/modules/events`
- `server/modules/exams`
- `server/modules/finance`
- `server/modules/interventions`
- `server/modules/mfa`
- `server/modules/notifications`
- `server/modules/platform`
- `server/modules/portal`
- `server/modules/qr`
- `server/modules/registration`
- `server/modules/signatures`
- `server/modules/sis`
- `server/modules/staff`
- `server/modules/student`
- `server/modules/teaching`
- `server/modules/users`
- `server/modules/website`

The frontend already has modules for admissions, AI governance, AI support, analytics, campus services, catalogue, certification, chatbot, communications, community, documents, engagement, examination, finance, hostels, HR, lecturer, library, notifications, QR, quality, registrar, registration, security, signatures, SIS, staff, student, users and website.

**Do not create duplicate modules** if an equivalent module exists. Inspect the current module and extend it.

## 2.1 Existing route composition

`server.ts` currently mounts routes for authentication, MFA, account, notifications, staff, users, portal capabilities, documents, signatures, registrations, SIS, platform, teaching, absence, management, student academic services, exams, finance, QR, awarding bodies, qualifications, learning, certification, skills, AI assessment, analytics and interventions.

When adding a new router:
1. Confirm no equivalent route is already mounted.
2. Export the router using the style used by its neighbouring module.
3. Import it into `server.ts`.
4. Mount it under one stable prefix.
5. Add authentication and permission middleware inside the router or at the mount point.
6. Add route tests.
7. Check for path collisions with existing routers.

---

# 3. Institution-wide role catalogue

The role catalogue is a starting point. Map these names to the exact role identifiers already present in `src/config/roleDutyCatalog.ts` and the existing staff permission system. Do not silently rename existing roles.

| Role | Main authority | Explicit restrictions |
|---|---|---|
| SUPER_ADMIN | Platform configuration, security, integrations, tenant and campus settings | No automatic unrestricted access to student, HR, finance or counselling data |
| ADMIN | Institutional operational administration | No bypass of approvals, audit or least-privilege rules |
| PRINCIPAL | Institutional oversight, strategic approvals, performance | Sensitive records only where a documented permission applies |
| DEPUTY_PRINCIPAL | Delegated academic/operations oversight | Scope follows assigned delegation |
| ACADEMIC_DEAN | Academic policy, programme and progression oversight | No direct finance or HR payroll access by default |
| REGISTRAR | Admissions, registration, academic records and transcripts | No payment reversal or payroll authority by default |
| FINANCE_OFFICER | Fees, receipts, reconciliation, budgets and finance reports | No editing academic marks |
| HR_OFFICER | Staff records, recruitment, leave and HR workflows | No unrestricted student records |
| HOD | Departmental staff, timetable, teaching quality and department reports | Department scope only |
| LECTURER | Assigned classes, teaching, attendance, assessment and feedback | Assigned units/classes only |
| EXAMINATIONS_OFFICER | Examination administration, moderation and results workflow | No unapproved result publication |
| INVIGILATOR | Assigned exam session monitoring | Candidate data limited to assigned sessions |
| ADMISSIONS_OFFICER | Applications and admission workflow | No unrelated finance or HR records |
| LIBRARIAN | Library catalogue, circulation and digital resources | Borrower data limited to library purpose |
| IT_SUPPORT | Devices, support tickets and approved technical administration | No academic/financial record access by default |
| STUDENT_AFFAIRS | Welfare, activities and authorised referrals | Counselling records require separate restricted access |
| QUALITY_ASSURANCE | Quality documents, audits, compliance and action plans | Access limited to approved quality scope |
| HOSTEL_OFFICER | Hostel allocation and accommodation operations | Only assigned accommodation records |
| PROCUREMENT_OFFICER | Requisitions, sourcing and purchase workflows | No payment release unless separately authorised |
| STORES_OFFICER | Inventory, stock movements and issue notes | No financial approval by default |
| STUDENT | Own profile, learning, fees, attendance, exams and services | Own records only |
| PARENT | Linked learner information where consent and policy allow | No independent access to confidential student notes |
| ALUMNI | Own alumni profile, events and services | No current-student records |
| PARTNER | Explicitly shared partnership records | No internal staff/student data outside agreement |
| GUEST | Public website and explicitly public services | No protected portal records |

## 3.1 Permission naming convention

Use stable dot-separated permission keys.

```ts
export const PERMISSIONS = {
  platform: {
    settingsRead: 'platform.settings.read',
    settingsUpdate: 'platform.settings.update',
    integrationsRead: 'platform.integrations.read',
    integrationsManage: 'platform.integrations.manage',
    securityPolicyRead: 'platform.security-policy.read',
    securityPolicyManage: 'platform.security-policy.manage',
    auditRead: 'platform.audit.read',
    systemHealthRead: 'platform.health.read',
  },
  users: {
    read: 'users.read',
    invite: 'users.invite',
    update: 'users.update',
    suspend: 'users.suspend',
    roleAssign: 'users.role.assign',
  },
  admissions: {
    read: 'admissions.application.read',
    create: 'admissions.application.create',
    review: 'admissions.application.review',
    approve: 'admissions.application.approve',
    reject: 'admissions.application.reject',
    convert: 'admissions.application.convert',
  },
  sis: {
    studentRead: 'sis.student.read',
    studentCreate: 'sis.student.create',
    studentUpdate: 'sis.student.update',
    registrationRead: 'sis.registration.read',
    registrationSubmit: 'sis.registration.submit',
    registrationApprove: 'sis.registration.approve',
    progressionRead: 'sis.progression.read',
    transcriptIssue: 'sis.transcript.issue',
  },
  finance: {
    feeReadOwn: 'finance.fees.read-own',
    feeReadDepartment: 'finance.fees.read-department',
    feeReadAll: 'finance.fees.read-all',
    invoiceCreate: 'finance.invoice.create',
    receiptIssue: 'finance.receipt.issue',
    reconciliationRead: 'finance.reconciliation.read',
    paymentAllocate: 'finance.payment.allocate',
    refundRequest: 'finance.refund.request',
    refundApprove: 'finance.refund.approve',
    budgetRead: 'finance.budget.read',
    budgetApprove: 'finance.budget.approve',
  },
  teaching: {
    assignedClassRead: 'teaching.class.read-assigned',
    attendanceCreate: 'teaching.attendance.create',
    lessonPlanManage: 'teaching.lesson-plan.manage',
    schemeManage: 'teaching.scheme.manage',
    recordOfWorkManage: 'teaching.record-of-work.manage',
    assignmentCreate: 'teaching.assignment.create',
    submissionRead: 'teaching.submission.read-assigned',
  },
  exams: {
    bankRead: 'exams.question-bank.read',
    bankManage: 'exams.question-bank.manage',
    sessionCreate: 'exams.session.create',
    sessionManage: 'exams.session.manage',
    supervise: 'exams.session.supervise-assigned',
    mark: 'exams.mark.assigned',
    moderate: 'exams.result.moderate',
    approve: 'exams.result.approve',
    publish: 'exams.result.publish',
  },
  documents: {
    uploadOwn: 'documents.upload.own',
    readOwn: 'documents.read.own',
    readDepartment: 'documents.read.department',
    readRestricted: 'documents.read.restricted',
    approve: 'documents.approve',
    archive: 'documents.archive',
  },
  hr: {
    staffRead: 'hr.staff.read',
    staffUpdate: 'hr.staff.update',
    recruitmentManage: 'hr.recruitment.manage',
    leaveRead: 'hr.leave.read',
    leaveApprove: 'hr.leave.approve',
    payrollRead: 'hr.payroll.read',
  },
  library: {
    catalogueRead: 'library.catalogue.read',
    catalogueManage: 'library.catalogue.manage',
    circulationManage: 'library.circulation.manage',
  },
  support: {
    ticketCreate: 'support.ticket.create',
    ticketReadOwn: 'support.ticket.read-own',
    ticketReadAssigned: 'support.ticket.read-assigned',
    ticketAssign: 'support.ticket.assign',
    ticketResolve: 'support.ticket.resolve',
  },
} as const;
```

## 3.2 Role-to-permission mapping policy

A role is not a permission. Assign permissions to users through the existing role and permission mechanism. A user's effective permissions must be calculated server-side and should include:
- active role assignments;
- campus scope;
- department scope;
- explicit temporary delegations;
- account status;
- policy restrictions;
- resource ownership;
- consent scope where relevant.

Never trust a role, permission array, user ID, student ID or campus ID supplied by the browser.

---

# 4. Backend foundation code

The following patterns are intended to be adapted to the existing middleware and database exports. Check the actual `server/middleware/auth.ts`, `server/data/store.ts` and `src/db/index.ts` before using them.

## 4.1 Standard API response

```ts
// server/lib/apiResponse.ts
import type { Response } from 'express';

export function sendSuccess<T>(
  res: Response,
  data: T,
  status = 200
) {
  return res.status(status).json({
    success: true,
    data,
  });
}

export function sendFailure(
  res: Response,
  status: number,
  code: string,
  message: string
) {
  return res.status(status).json({
    success: false,
    code,
    error: message,
  });
}
```

## 4.2 Pagination parser

```ts
// server/lib/pagination.ts
export interface Pagination {
  page: number;
  pageSize: number;
  offset: number;
}

export function parsePagination(
  pageValue: unknown,
  sizeValue: unknown,
  maximum = 100
): Pagination {
  const page = Math.max(1, Number(pageValue) || 1);
  const pageSize = Math.min(
    maximum,
    Math.max(1, Number(sizeValue) || 20)
  );

  return {
    page,
    pageSize,
    offset: (page - 1) * pageSize,
  };
}
```

## 4.3 Safe async route wrapper

```ts
// server/lib/asyncRoute.ts
import type {
  Request,
  Response,
  NextFunction,
  RequestHandler,
} from 'express';

type AsyncHandler = (
  req: Request,
  res: Response,
  next: NextFunction
) => Promise<unknown>;

export function asyncRoute(handler: AsyncHandler): RequestHandler {
  return (req, res, next) => {
    Promise.resolve(handler(req, res, next)).catch(next);
  };
}
```

## 4.4 Permission guard pattern

The actual project already has authentication and permission helpers. Reuse them. This is a reference contract, not a replacement for the existing auth middleware.

```ts
// server/middleware/permissionContract.ts
import type {
  Request,
  Response,
  NextFunction,
  RequestHandler,
} from 'express';

export interface AuthenticatedActor {
  uid: string;
  role: string;
  permissions: string[];
  campusIds: string[];
  departmentIds: string[];
}

declare global {
  namespace Express {
    interface Request {
      actor?: AuthenticatedActor;
    }
  }
}

export function requirePermissionContract(
  permission: string
): RequestHandler {
  return (
    req: Request,
    res: Response,
    next: NextFunction
  ) => {
    const actor = req.actor;

    if (!actor) {
      return res.status(401).json({
        success: false,
        code: 'AUTH_REQUIRED',
        error: 'Authentication is required.',
      });
    }

    if (!actor.permissions.includes(permission)) {
      return res.status(403).json({
        success: false,
        code: 'PERMISSION_DENIED',
        error: 'You do not have permission to perform this action.',
      });
    }

    next();
  };
}
```

Do not add a second `Request.actor` identity source if the existing project already uses `req.portalUser` or `req.staffUser`. Consolidate around the established authenticated principal.

## 4.5 Resource scope helper

```ts
// server/lib/accessScope.ts
export interface AccessScope {
  actorUid: string;
  role: string;
  campusIds: string[];
  departmentIds: string[];
}

export function canAccessCampus(
  scope: AccessScope,
  resourceCampusId: string
): boolean {
  return scope.campusIds.includes(resourceCampusId);
}

export function canAccessDepartment(
  scope: AccessScope,
  resourceDepartmentId: string
): boolean {
  return scope.departmentIds.includes(resourceDepartmentId);
}

export function isSelf(
  scope: AccessScope,
  ownerUid: string
): boolean {
  return scope.actorUid === ownerUid;
}
```

## 4.6 Audit event contract

```ts
// server/lib/auditContract.ts
export type AuditOutcome =
  | 'SUCCESS'
  | 'DENIED'
  | 'FAILED';

export interface AuditEventInput {
  actorUid: string;
  action: string;
  resourceType: string;
  resourceId?: string;
  outcome: AuditOutcome;
  reason?: string;
  correlationId?: string;
  metadata?: Record<string, string | number | boolean | null>;
}

export interface AuditWriter {
  write(input: AuditEventInput): Promise<void>;
}

export function safeAuditMetadata(
  input: Record<string, unknown> | undefined
): Record<string, string | number | boolean | null> {
  const blocked = new Set([
    'password',
    'passwordHash',
    'token',
    'accessToken',
    'refreshToken',
    'otp',
    'secret',
    'passkey',
    'documentContents',
  ]);

  const output: Record<string, string | number | boolean | null> = {};

  for (const [key, value] of Object.entries(input ?? {})) {
    if (blocked.has(key)) continue;

    if (
      value === null ||
      typeof value === 'string' ||
      typeof value === 'number' ||
      typeof value === 'boolean'
    ) {
      output[key] = value;
    }
  }

  return output;
}
```

---

# 5. Database design and migration policy

The uploaded `src/db/schema.ts` is already extensive and includes identity, sessions, MFA, SIS and other platform records. Do not replace it with a smaller schema. Add new `pgTable` declarations only after searching for equivalent existing tables.

## 5.1 Schema extension checklist

For each proposed table:
- use stable primary keys;
- add foreign keys with deliberate delete behaviour;
- add unique constraints for natural business keys;
- add indexes for foreign keys and frequent filters;
- include `createdAt` and `updatedAt` where appropriate;
- include `createdByUid` and `updatedByUid` for controlled workflows;
- represent lifecycle with a status column;
- use transactions for multi-table operations;
- avoid storing computed balances without a reconciliation strategy;
- add a migration and test the migration against a disposable database.

## 5.2 Suggested entity catalogue

| Domain | Core entities |
|---|---|
| Identity | User, UserRole, Role, Permission, RolePermission, UserSession, MFASetting |
| Organisation | Campus, Department, Programme, AcademicYear, Term, Cohort |
| Admissions | Application, ApplicationDocument, ApplicationReview, AdmissionOffer |
| SIS | StudentProfile, GuardianLink, ProgrammeEnrollment, AcademicRegistration, AcademicUnit |
| Finance | FeeStructure, FeeItem, Invoice, InvoiceLine, Payment, PaymentAllocation, Receipt, Refund |
| Teaching | TeachingAssignment, TimetableSlot, LessonPlan, SchemeOfWork, RecordOfWork |
| Attendance | AttendanceSession, AttendanceRecord, AbsenceExplanation |
| Learning | CourseResource, LearningActivity, Assignment, Submission, Feedback |
| Exams | QuestionBank, Question, ExamBlueprint, ExamSession, ExamCandidate, Attempt, Answer, Mark, Moderation |
| Documents | Document, DocumentVersion, DocumentPermission, DocumentApproval, DocumentAudit |
| HR | StaffProfile, EmploymentContract, LeaveRequest, Recruitment, PayrollRun |
| Library | LibraryItem, LibraryCopy, Loan, Reservation, Fine |
| Hostel | Hostel, Room, Bed, Allocation, MaintenanceRequest |
| Student affairs | WelfareCase, Referral, SupportPlan, Activity, Election |
| IT | Device, AssetAssignment, SupportTicket, Incident, MaintenanceLog |
| Quality | AuditPlan, AuditFinding, CorrectiveAction, EvidenceRecord |
| Communication | Announcement, Message, Notification, Event, Registration |
| Certification | AwardingBody, Qualification, CandidateQualification, Certificate, Verification |
| Platform | Integration, FeatureFlag, SystemSetting, AuditLog, JobExecution |

## 5.3 Example Drizzle schema addition

Only add this if no equivalent student-parent link table already exists.

```ts
// Example only: src/db/schema.guardian-links.ts
import {
  boolean,
  index,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const guardianLinks = pgTable(
  'guardian_links',
  {
    id: serial('id').primaryKey(),
    studentUid: text('student_uid').notNull(),
    guardianUid: text('guardian_uid').notNull(),
    relationship: text('relationship').notNull(),
    consentStatus: text('consent_status').notNull().default('PENDING'),
    canViewAttendance: boolean('can_view_attendance').notNull().default(false),
    canViewFees: boolean('can_view_fees').notNull().default(false),
    canViewResults: boolean('can_view_results').notNull().default(false),
    canReceiveNotices: boolean('can_receive_notices').notNull().default(true),
    verifiedAt: timestamp('verified_at'),
    revokedAt: timestamp('revoked_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('guardian_student_unique')
      .on(table.studentUid, table.guardianUid),
    index('guardian_links_student_idx').on(table.studentUid),
    index('guardian_links_guardian_idx').on(table.guardianUid),
  ]
);
```

---

# 6. Portal architecture

Every portal uses:
- authenticated account identity;
- server-derived effective role;
- permission-checked navigation;
- resource-level access checks;
- dashboard summary endpoints;
- task/action centre;
- notifications;
- documents;
- audit history where permitted;
- accessible responsive UI.

Do not make a different login system for every role. Use one identity and session system with role-aware landing pages.

## 6.1 Portal landing flow

1. User signs in.
2. Server validates identity and session.
3. Server checks account status.
4. Mandatory password change and email verification gates are enforced.
5. MFA challenge is enforced if policy requires it.
6. Server loads role assignments and effective permissions.
7. Server loads campus and department scope.
8. Server returns the authenticated user's portal capabilities.
9. Frontend displays the correct portal landing page.
10. Every subsequent API independently checks access.

## 6.2 Portal route catalogue

| Role | Suggested landing route |
|---|---|
| Super Admin | `/platform/overview` |
| Administrator | `/portal/admin` |
| Principal | `/portal/principal` |
| Deputy Principal | `/portal/deputy-principal` |
| Academic Dean | `/portal/academic-dean` |
| Registrar | `/portal/registrar` |
| Finance Officer | `/portal/finance` |
| HR Officer | `/portal/hr` |
| HOD | `/portal/hod` |
| Lecturer | `/portal/lecturer` |
| Examinations Officer | `/portal/examinations` |
| Invigilator | `/portal/invigilator` |
| Admissions Officer | `/portal/admissions` |
| Librarian | `/portal/library` |
| IT Support | `/portal/it-support` |
| Student Affairs | `/portal/student-affairs` |
| Quality Assurance | `/portal/quality` |
| Hostel Officer | `/portal/hostels` |
| Student | `/portal/student` |
| Parent | `/portal/parent` |
| Alumni | `/portal/alumni` |

## 6.3 Navigation security contract

The portal capabilities endpoint may return only navigation entries that the current user is allowed to see. The frontend must still treat all paths as untrusted destinations and all APIs as protected.

---

# 7. Role-specific portal specifications


## 7.1 SUPER ADMIN portal — Platform governance

### Responsibilities
- Manage platform-wide configuration and feature flags.
- Manage identity provider settings and approved integrations.
- Manage security policies, MFA requirements and session policies.
- View system health, deployment status and operational audit events.
- Manage campus/tenant configuration where institution policy permits.
- Review platform-level errors and background job failures.

### Access restrictions
- Cannot automatically open confidential student counselling notes.
- Cannot edit academic marks merely because the account is Super Admin.
- Cannot approve its own high-risk integration or financial changes.
- Cannot bypass audit logging, dual approval or account security gates.

## 7.2 ADMINISTRATOR portal — Institutional operations

### Responsibilities
- Manage approved institutional user accounts and invitations.
- Coordinate campus, department and service configuration.
- View operational dashboards within assigned campus scope.
- Track unresolved institutional tasks and service requests.
- Coordinate institutional events and announcements.
- Review approved operational reports.

### Access restrictions
- Cannot change examination marks without examination permission.
- Cannot issue or reverse payments without finance permissions.
- Cannot view restricted HR or counselling records by default.

## 7.3 PRINCIPAL portal — Institutional leadership

### Responsibilities
- Review enrolment, retention, progression and completion dashboards.
- Review approved financial and operational summaries.
- Approve institutional workflows assigned to the principal.
- Monitor quality assurance findings and corrective actions.
- Review escalated student support cases using minimum necessary information.
- Review departmental performance and institutional risk.

### Access restrictions
- Read access to sensitive records must be explicitly scoped.
- Cannot bypass finance segregation of duties.
- Cannot publish examination results without the configured approval path.

## 7.4 DEPUTY PRINCIPAL portal — Delegated leadership

### Responsibilities
- Review assigned academic or operations dashboards.
- Monitor timetable, teaching delivery and attendance exceptions.
- Approve delegated academic workflows.
- Track departmental escalations and corrective actions.
- Review reports delegated by the principal.

### Access restrictions
- Authority expires when the delegation expires.
- Delegation must identify scope, start date, end date and authoriser.

## 7.5 ACADEMIC DEAN portal — Academic oversight

### Responsibilities
- Manage academic calendar and academic policy workflows.
- Review programme delivery, progression and academic quality.
- Coordinate HODs and academic committees.
- Review curriculum and unit approval requests.
- Monitor assessment completion and moderation status.

### Access restrictions
- Cannot modify finance ledgers.
- Cannot alter final marks outside the authorised moderation workflow.

## 7.6 REGISTRAR portal — Student records

### Responsibilities
- Process admissions conversion and student registration.
- Maintain student academic identity and programme records.
- Manage unit registration and approved unit changes.
- Manage deferment, transfer, reinstatement and withdrawal workflows.
- Prepare transcripts and completion checks.
- Maintain academic record correction requests and audit trails.

### Access restrictions
- Cannot allocate or reverse payments without finance authority.
- Cannot delete historical academic records to conceal changes.

## 7.7 FINANCE OFFICER portal — Financial operations

### Responsibilities
- Manage fee structures and student invoices.
- Record and allocate approved payments.
- Reconcile M-Pesa and bank transactions.
- Issue receipts and statements.
- Manage approved credit notes and refund requests.
- Produce finance reports and debt follow-up lists.

### Access restrictions
- Cannot change academic marks.
- Refund approval must be separated from refund initiation.
- Never store raw payment credentials or card data.

## 7.8 HR OFFICER portal — Human resources

### Responsibilities
- Maintain staff profiles and employment records.
- Manage recruitment, onboarding and staff exits.
- Process leave requests and approvals.
- Manage staff document expiry and compliance reminders.
- Prepare payroll inputs for authorised payroll processing.
- Manage performance review cycles.

### Access restrictions
- Payroll and sensitive HR data must be separately permissioned.
- Lecturers must not view other staff confidential HR files.

## 7.9 HOD portal — Department leadership

### Responsibilities
- View department staff and assigned teaching workload.
- Review lesson plans, schemes of work and records of work.
- Monitor departmental attendance and lesson coverage.
- Review unit registration and teaching allocation exceptions.
- Track departmental student interventions.
- Submit department reports and quality actions.

### Access restrictions
- Department scope only unless an explicit cross-department assignment exists.
- Cannot modify another department's records.

## 7.10 LECTURER portal — Teaching and assessment

### Responsibilities
- View assigned units, classes and students.
- Create lesson plans and schemes of work.
- Record actual topics taught in the record of work.
- Record class attendance and submit corrections for approval.
- Create assignments and receive student submissions.
- Mark assessments and provide feedback.
- Refer students for academic support.

### Access restrictions
- Cannot view students outside assigned teaching scope.
- Cannot publish final examination results unless separately authorised.
- Cannot erase attendance history; corrections must be audited.

## 7.11 EXAMINATIONS OFFICER portal — Examination administration

### Responsibilities
- Create examination sessions and schedules.
- Manage exam venues, candidate lists and access arrangements.
- Manage invigilator assignments.
- Monitor session readiness and incident reports.
- Coordinate marking, moderation and result approval.
- Prepare examination statistics and reports.

### Access restrictions
- Cannot unilaterally approve marks they entered where dual control applies.
- Cannot release results before required approvals.

## 7.12 INVIGILATOR portal — Exam supervision

### Responsibilities
- View assigned sessions and candidate lists.
- Record candidate attendance and identity checks.
- Record incidents and attach evidence.
- Monitor candidate session status.
- Escalate suspected malpractice.

### Access restrictions
- Cannot view unrelated candidate records or alter examination content.
- Cannot change marks.

## 7.13 ADMISSIONS OFFICER portal — Admissions processing

### Responsibilities
- Review submitted applications.
- Verify application documents.
- Record application assessment outcomes.
- Prepare offers and acceptance workflows.
- Escalate incomplete or suspected fraudulent documents.
- Convert accepted applicants through the approved SIS workflow.

### Access restrictions
- Cannot manually fabricate payment confirmation.
- Cannot activate a student account without the required approval checks.

## 7.14 LIBRARIAN portal — Library operations

### Responsibilities
- Manage catalogue metadata and item copies.
- Manage loans, returns, renewals and reservations.
- Manage overdue notices and authorised fines.
- Curate digital library resources.
- Prepare circulation and collection reports.

### Access restrictions
- Borrower data is limited to library operational purpose.
- Cannot access unrelated student counselling or finance records.

## 7.15 IT SUPPORT portal — Technical support

### Responsibilities
- Manage support tickets and device inventory.
- Diagnose approved hardware and software issues.
- Manage authorised account recovery workflows.
- Monitor network and system incidents.
- Track asset assignment and maintenance.
- Escalate security incidents to the security owner.

### Access restrictions
- Support access must not expose user passwords or MFA secrets.
- Production data access must be controlled, logged and time-limited.

## 7.16 STUDENT AFFAIRS portal — Student support

### Responsibilities
- Coordinate student activities and welfare services.
- Receive and triage referrals.
- Assign authorised support staff.
- Track intervention plans and follow-up dates.
- Manage student clubs and elections.

### Access restrictions
- Counselling notes require restricted access and confidentiality controls.
- Only minimum necessary case details should appear in general dashboards.

## 7.17 QUALITY ASSURANCE portal — Quality and compliance

### Responsibilities
- Manage audit schedules and quality evidence.
- Record findings and non-conformities.
- Assign corrective and preventive actions.
- Track action owners and due dates.
- Prepare compliance reports and evidence packs.

### Access restrictions
- Quality evidence access follows document classification and department scope.

## 7.18 HOSTEL OFFICER portal — Accommodation

### Responsibilities
- Manage hostel buildings, rooms and bed capacity.
- Process applications and allocations.
- Record check-in and check-out.
- Track maintenance requests and room inspections.
- Manage approved accommodation notices.

### Access restrictions
- Only authorised accommodation data is accessible.
- Medical or counselling information is not included in hostel records.

## 7.19 STUDENT portal — Learner self-service

### Responsibilities
- View own profile and programme.
- Submit and track academic registration.
- View own timetable, attendance and approved results.
- View fee statements, invoices and receipts.
- Access learning resources and assignments.
- Submit assignment files and practical evidence.
- Access a separate Exam and Assessment area.
- Submit absence explanations with text or supporting files.
- Track own support requests and notifications.

### Access restrictions
- Student can only access their own protected records.
- Student cannot edit approved marks, attendance or payment records.
- Student cannot access another student's files by changing an ID in the URL.

## 7.20 PARENT / GUARDIAN portal — Authorised learner support

### Responsibilities
- View linked student information only after relationship verification.
- View attendance, fees or results only where consent permits.
- Receive notices where communication consent is active.
- Submit guardian contact updates and authorised requests.
- Track requests submitted by the guardian.

### Access restrictions
- Parent cannot access confidential counselling notes.
- Parent cannot access student records after consent is revoked.
- Parent cannot assume access merely by knowing a registration number.

## 7.21 ALUMNI portal — Graduate services

### Responsibilities
- Maintain alumni contact information.
- Access approved alumni events and announcements.
- Request authorised transcripts or certificates.
- Participate in graduate surveys and career services.

### Access restrictions
- Alumni access does not include current student records.

## 7.22 PARTNER portal — External partner

### Responsibilities
- View records explicitly shared under an approved agreement.
- Submit partner reports or placement confirmations.
- Register approved partner events.
- Access shared certification or training information.

### Access restrictions
- Partner access is limited by agreement, purpose and expiry.

## 7.23 GUEST portal — Public access

### Responsibilities
- Browse public website pages and course catalogue.
- View public events and contact details.
- Submit public enquiries and application interest forms.

### Access restrictions
- No access to protected student, staff, finance or examination records.


---

# 8. Admissions module

## 8.1 Admissions workflow

`DRAFT → SUBMITTED → DOCUMENT_REVIEW → ACADEMIC_REVIEW → APPROVED → OFFER_ISSUED → ACCEPTED → CONVERTED_TO_STUDENT`

Alternative terminal states:
- `REJECTED`
- `WITHDRAWN`
- `EXPIRED`

A rejected or withdrawn application must not be converted into a student account. Reopening an application requires a recorded reason and an authorised permission.

## 8.2 Admissions API contract

| Method | Endpoint | Permission | Purpose |
|---|---|---|---|
| POST | `/api/admissions/applications` | public/application.create | Submit application |
| GET | `/api/admissions/applications` | admissions.application.read | Paginated application list |
| GET | `/api/admissions/applications/:id` | admissions.application.read | Application details |
| PATCH | `/api/admissions/applications/:id` | admissions.application.update | Update permitted fields |
| POST | `/api/admissions/applications/:id/documents` | admissions.document.upload | Attach evidence |
| POST | `/api/admissions/applications/:id/reviews` | admissions.application.review | Record review |
| POST | `/api/admissions/applications/:id/decision` | admissions.application.approve/reject | Decision |
| POST | `/api/admissions/applications/:id/offer` | admissions.offer.issue | Issue offer |
| POST | `/api/admissions/applications/:id/accept` | applicant/offer.accept | Accept offer |
| POST | `/api/admissions/applications/:id/convert` | admissions.application.convert | Create SIS record |

## 8.3 Admissions service contract

```ts
export type ApplicationStatus =
  | 'DRAFT'
  | 'SUBMITTED'
  | 'DOCUMENT_REVIEW'
  | 'ACADEMIC_REVIEW'
  | 'APPROVED'
  | 'OFFER_ISSUED'
  | 'ACCEPTED'
  | 'CONVERTED'
  | 'REJECTED'
  | 'WITHDRAWN'
  | 'EXPIRED';

export interface ApplicationDecisionInput {
  decision: 'APPROVE' | 'REJECT' | 'REQUEST_INFORMATION';
  reason: string;
  missingDocuments?: string[];
}

const allowedTransitions: Record<ApplicationStatus, ApplicationStatus[]> = {
  DRAFT: ['SUBMITTED', 'WITHDRAWN'],
  SUBMITTED: ['DOCUMENT_REVIEW', 'WITHDRAWN'],
  DOCUMENT_REVIEW: ['ACADEMIC_REVIEW', 'SUBMITTED', 'REJECTED'],
  ACADEMIC_REVIEW: ['APPROVED', 'REJECTED', 'SUBMITTED'],
  APPROVED: ['OFFER_ISSUED', 'WITHDRAWN'],
  OFFER_ISSUED: ['ACCEPTED', 'EXPIRED', 'WITHDRAWN'],
  ACCEPTED: ['CONVERTED'],
  CONVERTED: [],
  REJECTED: [],
  WITHDRAWN: [],
  EXPIRED: [],
};

export function assertApplicationTransition(
  from: ApplicationStatus,
  to: ApplicationStatus
) {
  if (!allowedTransitions[from].includes(to)) {
    throw new Error(`Invalid application transition: ${from} -> ${to}`);
  }
}
```

## 8.4 Admissions validation requirements

- Validate applicant identity and contact details.
- Validate programme and intake are open for applications.
- Validate required documents by programme.
- Store document metadata and checksums.
- Prevent duplicate active applications for the same intake unless policy allows.
- Record every reviewer, decision and reason.
- Do not store unsupported claims such as “document verified” without a verification record.
- Conversion to SIS must be transactional and idempotent.

---

# 9. Student Information System (SIS)

## 9.1 SIS functional areas

1. Student identity and demographics.
2. Guardian relationships and consent.
3. Programme enrolment.
4. Cohort and intake assignment.
5. Academic year and term.
6. Unit/course registration.
7. Unit add/drop and change requests.
8. Deferment, transfer, reinstatement and withdrawal.
9. Academic progression and repeat units.
10. Completion audit.
11. Transcript generation and approval.
12. Student status history.
13. QR identity and verification.
14. Student document checklist.
15. Student account activation.

## 9.2 SIS API contract

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/sis/students/me` | Own student profile |
| GET | `/api/sis/students/:id` | Authorised student record |
| PATCH | `/api/sis/students/me` | Self-service permitted profile fields |
| GET | `/api/sis/programmes` | Programme catalogue |
| GET | `/api/sis/academic-periods` | Active periods |
| GET | `/api/sis/registrations/me` | Own academic registrations |
| POST | `/api/sis/registrations` | Submit registration |
| POST | `/api/sis/registrations/:id/submit` | Submit for review |
| POST | `/api/sis/registrations/:id/approve` | Approve registration |
| POST | `/api/sis/unit-change-requests` | Request unit change |
| POST | `/api/sis/deferments` | Request deferment |
| POST | `/api/sis/transcripts/requests` | Request transcript |
| GET | `/api/sis/transcripts/:id` | Authorised transcript |
| POST | `/api/sis/transcripts/:id/approve` | Approve transcript |

## 9.3 Registration workflow

`DRAFT → SUBMITTED → HOD_REVIEW → REGISTRAR_REVIEW → APPROVED`

Alternative states:
- `RETURNED_FOR_CORRECTION`
- `REJECTED`
- `CANCELLED`

Checks before approval:
- student is active;
- programme and intake are valid;
- term is open;
- selected units belong to the programme or approved electives;
- prerequisites are met;
- unit capacity is not exceeded;
- outstanding holds are resolved or waived by authorised staff;
- duplicate registration is prevented;
- approval is recorded.

## 9.4 Student data ownership

The server must resolve the authenticated student profile from the authenticated UID. Do not accept a `studentUid` supplied by the browser for self-service endpoints.

Example policy:

```ts
export function assertOwnStudent(
  authenticatedUid: string,
  requestedOwnerUid: string
) {
  if (authenticatedUid !== requestedOwnerUid) {
    const error = new Error('Student record access denied.');
    Object.assign(error, { status: 403, code: 'STUDENT_SCOPE_DENIED' });
    throw error;
  }
}
```

---

# 10. Finance and M-Pesa module

## 10.1 Finance features

- Fee structures by programme, intake and academic period.
- Fee items and optional charges.
- Student invoices and invoice lines.
- Payment channels: M-Pesa, bank, card provider if enabled, cash with controlled receipt.
- Payment allocation.
- Receipts and statements.
- Scholarships, bursaries and approved waivers.
- Credit notes and adjustments.
- Refund requests and dual approval.
- Reconciliation dashboard.
- Unallocated payments queue.
- Ageing/debtors reports.
- Finance audit log.

## 10.2 Financial invariants

1. A payment callback is not trusted until validated against the provider response and transaction identity.
2. A callback can be delivered more than once; process it idempotently.
3. Do not create duplicate receipts for the same provider transaction.
4. Do not mark an invoice paid merely because a client says payment succeeded.
5. A refund must reference the original payment and have a reason.
6. Payment reversal must never delete the original payment.
7. Financial adjustments must be append-only ledger entries or fully audited transactions.
8. Student portal displays only that student's financial information.
9. Finance staff permissions are separated between capture, allocation, approval and refund.
10. Reconciliation mismatches remain visible until resolved.

## 10.3 Finance API contract

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/student/fees/statement` | Student's own statement |
| GET | `/api/student/fees/invoices` | Student's invoices |
| GET | `/api/student/fees/receipts` | Student's receipts |
| POST | `/api/student/fees/payment-intents` | Start payment |
| POST | `/api/payments/mpesa/callback` | Provider callback |
| GET | `/api/finance/payments` | Finance payment list |
| POST | `/api/finance/payments/:id/allocate` | Allocate payment |
| GET | `/api/finance/reconciliation` | Reconciliation queue |
| POST | `/api/finance/reconciliation/:id/resolve` | Resolve mismatch |
| POST | `/api/finance/refunds` | Create refund request |
| POST | `/api/finance/refunds/:id/approve` | Approve refund |
| GET | `/api/finance/reports/ageing` | Debtors ageing |

The uploaded project already has finance routes and M-Pesa webhook route mounting. Extend those modules; do not add a competing payment implementation.

## 10.4 Payment state machine

`INITIATED → PENDING_PROVIDER → CONFIRMED → ALLOCATED`

Alternative states:
- `FAILED`
- `CANCELLED`
- `EXPIRED`
- `REVERSED`
- `UNALLOCATED_REVIEW`

Never move a payment from `FAILED` to `CONFIRMED` based solely on a browser request.

---

# 11. Teaching and lecturer module

## 11.1 Teaching features

- Lecturer profile and workload.
- Teaching assignment by department, unit, class and term.
- Timetable and room assignment.
- Lesson plans.
- Schemes of work.
- Records of work.
- Teaching notes and resource uploads.
- Class attendance.
- Student absence explanations.
- Assignment creation.
- Practical work submission.
- Feedback and marking.
- Lecturer communication.
- HOD review and approval.
- Teaching coverage reports.

## 11.2 Teaching record requirements

Every teaching record should include:
- lecturer UID;
- unit ID;
- class/cohort ID;
- teaching date;
- scheduled timetable slot;
- topic planned;
- topic actually taught;
- learning outcomes;
- resources used;
- lesson duration;
- attendance session reference;
- supporting document IDs;
- submission timestamp;
- review status;
- reviewer UID and review timestamp where applicable.

A lecturer must not be able to submit a teaching record for a class they are not assigned to unless a valid substitution/delegation exists.

## 11.3 Teaching API contract

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/teaching/my-assignments` | Lecturer assignments |
| GET | `/api/teaching/timetable` | Assigned timetable |
| POST | `/api/teaching/lesson-plans` | Create lesson plan |
| GET | `/api/teaching/lesson-plans` | List scoped plans |
| POST | `/api/teaching/schemes-of-work` | Create scheme |
| POST | `/api/teaching/records-of-work` | Record actual teaching |
| POST | `/api/teaching/attendance/sessions` | Start attendance |
| POST | `/api/teaching/attendance/sessions/:id/records` | Submit attendance |
| POST | `/api/absence/explanations` | Submit student explanation |
| POST | `/api/teaching/assignments` | Create assignment |
| POST | `/api/teaching/assignments/:id/submissions` | Submit work |
| POST | `/api/teaching/reviews/:id/approve` | HOD review |

## 11.4 Absence explanation workflow

`ABSENT_RECORDED → EXPLANATION_REQUIRED → EXPLANATION_SUBMITTED → REVIEW_PENDING → ACCEPTED / REJECTED`

Requirements:
- Student may submit text and/or supporting document.
- Lecturer can see explanations for assigned class sessions where policy permits.
- HOD receives escalation when an explanation remains unresolved past configured SLA.
- Principal receives summary/escalation, not unrestricted sensitive evidence by default.
- A document upload must use the central document service.
- Changes to attendance are recorded as corrections, never silent overwrites.

---

# 12. Attendance module

## 12.1 Attendance capabilities

- Class attendance.
- Exam attendance.
- Event attendance.
- QR attendance with anti-replay controls.
- Manual attendance with reason.
- Approved biometric integration only where lawful and approved.
- Late arrival and early departure.
- Excused and unexcused absence.
- Attendance correction requests.
- Attendance percentage and trend.
- Parent notifications subject to consent.

## 12.2 Attendance status values

`PRESENT`, `LATE`, `ABSENT`, `EXCUSED`, `LEFT_EARLY`, `PENDING_VERIFICATION`.

Attendance should be tied to a session with:
- session owner;
- class/unit;
- date and start/end;
- valid enrolment list;
- allowed capture method;
- location or QR challenge metadata where appropriate;
- closed timestamp;
- audit trail.

## 12.3 QR security

- Generate short-lived signed challenges.
- Bind the challenge to a session and expiry.
- Reject repeated nonce use.
- Do not rely only on a static QR code printed on a wall.
- Do not expose signing secrets to the browser.
- Record manual overrides and reasons.
- Do not use GPS as the only proof of attendance.

---

# 13. Learning management module

## 13.1 LMS features

- Course/unit workspace.
- Learning materials and folders.
- Lesson pages.
- Video and external resource links.
- Downloadable files.
- Weekly learning plans.
- Assignments.
- Quizzes.
- Discussion forums.
- Announcements.
- Learning progress.
- Submission receipts.
- Feedback.
- Accessibility support.
- Offline-friendly resource listing where supported.

## 13.2 LMS permissions

Lecturer:
- manage learning spaces for assigned units;
- publish materials;
- create assignments;
- review submissions.

Student:
- access enrolled units;
- submit own work;
- view own feedback;
- participate where enabled.

HOD:
- review departmental teaching spaces where authorised.

---

# 14. Examination and assessment module

## 14.1 Separate student examination area

The student dashboard must expose a distinct **Exam and Assessment** navigation item. It should not be mixed into general applications or ordinary learning resources.

Suggested student routes:
- `/portal/student/exams`
- `/portal/student/exams/upcoming`
- `/portal/student/exams/instructions`
- `/portal/student/exams/:sessionId/check-in`
- `/portal/student/exams/:sessionId/attempt`
- `/portal/student/exams/history`
- `/portal/student/assessments`
- `/portal/student/results`

## 14.2 Question types

- Single-choice MCQ.
- Multiple-select.
- True/false.
- Short answer.
- Long answer/essay.
- Numeric answer with tolerance.
- Fill in the blank.
- Matching.
- Ordering/sequencing.
- Hotspot/image interaction.
- File upload.
- Practical task.
- Code submission.
- Pronunciation/speaking.
- Spelling.
- Listening comprehension.
- Language writing.
- Oral assessment.
- Demonstration checklist.

## 14.3 Practical assessments

Practical assessments can test competency using common desktop software and approved learning tools, such as:
- word processing;
- spreadsheets;
- presentations;
- databases;
- file management;
- operating system tasks;
- networking simulators;
- graphics tools;
- programming environments.

The college may model competency-based digital skills assessments, but must not claim an external awarding body's accreditation unless a formal agreement and authorisation exist.

## 14.4 Marking model

Automatic marking can be used for:
- single choice;
- multiple select;
- true/false;
- numeric tolerance;
- matching;
- ordering;
- fill in the blank;
- accepted text variants.

Human marking or rubric-assisted marking is required for:
- essays;
- open-ended explanations;
- practical evidence;
- code quality;
- oral/pronunciation;
- uploaded artefacts;
- complex language responses.

AI-assisted marking:
1. records model/provider/version;
2. records the marking prompt/template version;
3. stores proposed mark and rationale;
4. stores confidence and evidence references where supported;
5. does not publish the mark;
6. requires authorised human review;
7. records changes between AI suggestion and final mark.

## 14.5 Examination session states

`DRAFT → SCHEDULED → READY → OPEN → IN_PROGRESS → SUBMISSION_REVIEW → MARKING → MODERATION → APPROVED → PUBLISHED → ARCHIVED`

Exceptional states:
- `CANCELLED`
- `SUSPENDED`
- `RECOVERY_REQUIRED`

## 14.6 Candidate attempt states

`NOT_STARTED → CHECKED_IN → ACTIVE → PAUSED → SUBMITTED`

Exceptional states:
- `DISCONNECTED`
- `EXPIRED`
- `TERMINATED`
- `RECOVERY_PENDING`

## 14.7 Exam security controls

- Candidate identity verification.
- Session-bound access tokens.
- Server-side start/end time.
- Autosave and server acknowledgements.
- Resume/recovery rules.
- Question and option randomisation where configured.
- Attempt limits.
- Audit log for navigation and submission.
- Supervisor intervention with reason.
- Manual submission with reason and audit record.
- Incident management.
- Accessibility accommodations.
- Result moderation and approval.

Never claim that browser lockdown, webcam monitoring or AI proctoring is foolproof. Provide transparent policy, lawful consent, accessible alternatives and human review.

---

# 15. Central Document Management System

## 15.1 Document categories

- Admission documents.
- Identity documents.
- Academic certificates.
- Student profile documents.
- Registration forms.
- Fee evidence and receipts.
- Absence explanations.
- Assignments and practical submissions.
- Lesson plans.
- Schemes of work.
- Records of work.
- Teaching notes.
- Examination evidence.
- HR documents.
- Finance documents.
- Procurement documents.
- Quality assurance evidence.
- Library resources.
- Event documents.
- Policies and institutional forms.
- Certificates and transcripts.

## 15.2 Document metadata

Each document should track:
- document ID;
- owner UID;
- related entity type and ID;
- category;
- display name;
- original filename;
- MIME type;
- byte size;
- storage key;
- checksum;
- version number;
- classification;
- status;
- retention policy;
- created timestamp;
- uploaded by;
- approval state;
- visibility scope;
- malware scan state;
- audit history.

## 15.3 Document access classes

`PRIVATE_OWNER`, `ASSIGNED_STAFF`, `DEPARTMENT`, `CAMPUS`, `INSTITUTIONAL`, `RESTRICTED`, `PUBLIC`.

The default must be the narrowest reasonable access class.

## 15.4 Upload security

- Enforce file size limits.
- Allowlist MIME types and extensions.
- Verify file signatures; do not trust browser MIME values.
- Rename stored files using generated identifiers.
- Store files outside the public web root.
- Scan uploads for malware where supported.
- Prevent path traversal.
- Use short-lived authorised download URLs or authenticated streaming.
- Check permissions on every download.
- Keep version history.
- Record document access events for restricted categories.
- Never expose internal storage paths to users.

## 15.5 Document API contract

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/documents` | Upload document |
| GET | `/api/documents/mine` | Own documents |
| GET | `/api/documents/:id` | Metadata with access check |
| GET | `/api/documents/:id/download` | Authorised download |
| POST | `/api/documents/:id/versions` | Add version |
| POST | `/api/documents/:id/share` | Create scoped share |
| POST | `/api/documents/:id/approve` | Approve document |
| POST | `/api/documents/:id/reject` | Reject document |
| POST | `/api/documents/:id/archive` | Archive |
| GET | `/api/documents/:id/audit` | Restricted audit history |

The existing project already has `server/modules/documents`. Extend its routes, permissions and service rather than adding a duplicate document API.

---

# 16. Human resources module

## 16.1 HR functional areas

- Staff profile.
- Staff registration number.
- Recruitment and applicant tracking.
- Interview scheduling.
- Offer and contract management.
- Onboarding checklist.
- Department and job title.
- Staff workload.
- Leave requests and balances.
- Attendance and timesheets.
- Performance review.
- Training and professional development.
- Disciplinary case workflow with restricted access.
- Payroll inputs and approvals.
- Staff exit and clearance.
- Document expiry reminders.

## 16.2 HR workflow rules

- Recruitment decisions must record decision-makers.
- Staff contracts must be versioned.
- Leave approval must enforce supervisor and HR policy.
- Payroll data must have stricter permissions than ordinary staff profile data.
- Disciplinary and medical documents must be restricted.
- A user cannot approve their own leave request where segregation policy prohibits it.
- Staff offboarding must revoke sessions and remove role assignments according to policy.

---

# 17. Library module

## 17.1 Library features

- Catalogue.
- ISBN and classification.
- Physical copies.
- Digital resources.
- Borrowing.
- Returns.
- Renewals.
- Reservations.
- Overdue notices.
- Fines where institution policy allows.
- Lost/damaged item management.
- Collection development.
- Circulation reports.

## 17.2 Library state values

Item copy:
`AVAILABLE`, `ON_LOAN`, `RESERVED`, `LOST`, `DAMAGED`, `WITHDRAWN`.

Loan:
`ACTIVE`, `RETURNED`, `OVERDUE`, `LOST`, `CANCELLED`.

A user must not borrow beyond configured limits or while a policy hold is active.

---

# 18. Hostel and campus services

## 18.1 Hostel features

- Hostel buildings.
- Room and bed inventory.
- Capacity management.
- Applications.
- Allocation and waiting list.
- Check-in/check-out.
- Room inspection.
- Maintenance requests.
- Incident reporting.
- Accommodation fee reference.
- Hostel announcements.

## 18.2 Campus services

- Student welfare requests.
- Counselling referral intake.
- Medical service referral metadata, where approved.
- Clubs and societies.
- Student elections.
- Events.
- Career services.
- Lost and found.
- Accessibility support requests.
- Campus facility booking.

Confidential counselling notes must be isolated from ordinary Student Affairs dashboards. General referral tracking should expose only the minimum necessary information.

---

# 19. Tasks, referrals and workflow centre

## 19.1 Task entity contract

A task should include:
- title;
- description;
- task type;
- priority;
- status;
- owner;
- assignee;
- creator;
- due date;
- related module;
- related entity;
- evidence document IDs;
- comments;
- checklist items;
- escalation policy;
- completion timestamp;
- audit history.

## 19.2 Task status

`OPEN`, `ASSIGNED`, `IN_PROGRESS`, `BLOCKED`, `SUBMITTED_FOR_REVIEW`, `RETURNED`, `COMPLETED`, `CANCELLED`.

## 19.3 Referral workflow

`DRAFT → SUBMITTED → TRIAGED → ASSIGNED → ACTION_PLAN → FOLLOW_UP → RESOLVED`

Alternative:
- `REJECTED`
- `WITHDRAWN`
- `ESCALATED`
- `REOPENED`

## 19.4 Referral categories

- Academic performance.
- Attendance.
- Fees hardship referral.
- Learning support.
- Digital literacy support.
- Safeguarding.
- Welfare.
- Career guidance.
- Disability/accessibility support.
- Technical support.
- Accommodation support.

Sensitive categories require restricted permissions, access logging, confidentiality labels and retention policies.

## 19.5 Workflow API contract

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/tasks` | Create task |
| GET | `/api/tasks/mine` | Tasks assigned to current user |
| GET | `/api/tasks/:id` | Scoped task detail |
| PATCH | `/api/tasks/:id` | Update permitted fields |
| POST | `/api/tasks/:id/assign` | Assign task |
| POST | `/api/tasks/:id/comments` | Add comment |
| POST | `/api/tasks/:id/evidence` | Attach evidence |
| POST | `/api/tasks/:id/complete` | Complete task |
| POST | `/api/referrals` | Submit referral |
| GET | `/api/referrals/mine` | Own submitted referrals |
| POST | `/api/referrals/:id/triage` | Triage |
| POST | `/api/referrals/:id/assign` | Assign support owner |
| POST | `/api/referrals/:id/follow-ups` | Add follow-up |
| POST | `/api/referrals/:id/resolve` | Resolve |

Before adding these routes, check whether the current working branch already contains the task/referral module from the earlier implementation package.

---

# 20. Quality assurance and compliance

Features:
- Quality standards register.
- Internal audit plans.
- Audit schedule.
- Audit checklists.
- Evidence register.
- Findings and non-conformities.
- Root cause analysis.
- Corrective and preventive action.
- Action owner and deadline.
- Effectiveness review.
- Compliance report export.
- Document retention and version history.

Finding lifecycle:
`DRAFT → OPEN → ACTION_ASSIGNED → ACTION_IN_PROGRESS → EVIDENCE_SUBMITTED → EFFECTIVENESS_REVIEW → CLOSED`

A finding cannot be closed without evidence and an authorised reviewer.

---

# 21. Events, communications and notifications

## 21.1 Events

- Public events.
- Academic calendar events.
- Examination events.
- Staff events.
- Student activities.
- Registration and capacity.
- Attendance.
- Waitlist.
- Event documents.
- Post-event report.

## 21.2 Communications

- Announcements.
- Role-targeted messages.
- Campus notices.
- Department notices.
- Unit/class announcements.
- Parent notices subject to consent.
- Email and SMS integration.
- In-app notifications.
- Delivery and read status.

## 21.3 Notification design

Notifications should include:
- recipient;
- channel;
- template;
- subject;
- message;
- related entity;
- delivery status;
- retry count;
- provider response code;
- created and delivered timestamps.

Do not send duplicate notices when a job retries. Use a stable idempotency key.

---

# 22. Certification and awarding bodies

Features:
- Awarding body directory.
- Qualification catalogue.
- Unit/competency framework.
- Candidate registration.
- Assessment blueprint.
- Exam credits where applicable.
- Assessment attempts.
- Competency mastery.
- Moderation.
- Certificate issue.
- QR verification.
- Revocation and replacement.
- Public verification page.

The platform must distinguish:
1. internally issued college certificates;
2. certificates issued under a formal awarding-body agreement;
3. external certificates uploaded by a learner;
4. certificates merely prepared for review.

Never represent a college certificate as an external awarding-body certificate without verified authority.

---

# 23. Analytics and reports

## 23.1 Institutional dashboards

- Admissions funnel.
- Enrolment by programme and intake.
- Student retention.
- Attendance trends.
- Academic progression.
- Completion rates.
- Assessment outcomes.
- Fee collection and arrears.
- Teaching coverage.
- Staff workload.
- Library usage.
- Hostel occupancy.
- Support ticket SLA.
- Referral resolution.
- Quality action completion.
- System uptime and security events.

## 23.2 Report controls

- Apply role scope before aggregation.
- Avoid exposing small groups where individuals can be inferred.
- Record export actions.
- Watermark sensitive exports.
- Expire generated download links.
- Include report generation timestamp and filter criteria.
- Prevent formula injection in CSV exports.
- Use server-side pagination and aggregation.

---

# 24. IT asset management and support

## 24.1 Asset types

- Desktop computers.
- Laptops.
- Tablets.
- Printers.
- Projectors.
- Network switches.
- Routers.
- Access points.
- Servers.
- UPS devices.
- Laboratory equipment.
- Software licences.

## 24.2 Asset lifecycle

`REQUESTED → APPROVED → PURCHASED → RECEIVED → TAGGED → ASSIGNED → IN_MAINTENANCE → RETURNED → DISPOSED`

## 24.3 Support ticket lifecycle

`OPEN → TRIAGED → ASSIGNED → IN_PROGRESS → WAITING_FOR_USER → RESOLVED → CLOSED`

Ticket priorities:
`LOW`, `NORMAL`, `HIGH`, `URGENT`.

A support technician must not see a user's password, OTP or private key. Remote support must be consented to, time-limited and audited.

---

# 25. Public website and content management

Public pages:
- Home.
- About.
- Academics.
- Departments.
- Admissions.
- Campus.
- Student life.
- Digital library public catalogue.
- Careers.
- Gallery.
- Downloads.
- FAQs.
- Contact.
- Events.
- Policies.
- Public course catalogue.

CMS features:
- Draft/published states.
- Content versioning.
- Scheduled publication.
- Author and reviewer.
- SEO metadata.
- Accessible image alt text.
- Media library.
- Audit history.

Public endpoints must not leak internal user data or unpublished content.

---

# 26. API standards

## 26.1 HTTP status codes

- `200` successful read/update.
- `201` resource created.
- `202` accepted asynchronous operation.
- `204` successful no-content operation.
- `400` invalid request.
- `401` unauthenticated.
- `403` authenticated but forbidden.
- `404` missing or intentionally concealed resource.
- `409` state conflict or duplicate.
- `422` business validation failure.
- `429` rate limited.
- `500` unexpected server error.

## 26.2 API response shape

```json
{
  "success": true,
  "data": {
    "id": "resource-id"
  },
  "meta": {
    "requestId": "correlation-id"
  }
}
```

Error response:

```json
{
  "success": false,
  "code": "VALIDATION_ERROR",
  "error": "The request could not be processed.",
  "details": [
    {
      "field": "programmeId",
      "message": "Select a valid programme."
    }
  ]
}
```

## 26.3 Validation

Validate:
- path parameters;
- query parameters;
- request body;
- uploaded file metadata;
- state transitions;
- IDs against actor scope;
- numeric ranges;
- date ranges;
- text lengths;
- enum values.

Never use `as SomeType` as a substitute for runtime validation.

---

# 27. Frontend standards

- React 19 and TypeScript.
- Reuse the existing routing approach.
- Reuse the existing component and theme system.
- College palette: blue, red and cream.
- Responsive mobile, tablet and desktop.
- Keyboard-accessible navigation.
- Visible focus states.
- Semantic HTML.
- Form labels and field errors.
- Loading, empty, success and error states.
- Confirm destructive actions.
- Optimistic updates only where rollback is reliable.
- Do not display data outside the API-authorised scope.
- Do not store access tokens in localStorage if the existing auth system uses secure cookies.

## 27.1 Reusable UI state contract

Every data-driven page should implement:
- initial loading;
- refresh loading;
- empty state;
- error state;
- permission denied state;
- stale data state;
- success feedback;
- form validation;
- retry behaviour.

## 27.2 Example typed API client

```ts
// src/services/apiClient.ts
export interface ApiEnvelope<T> {
  success: boolean;
  data?: T;
  error?: string;
  code?: string;
}

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code?: string
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export async function apiRequest<T>(
  path: string,
  init: RequestInit = {}
): Promise<T> {
  const response = await fetch(path, {
    ...init,
    credentials: 'include',
    headers: {
      Accept: 'application/json',
      ...(init.body instanceof FormData
        ? {}
        : { 'Content-Type': 'application/json' }),
      ...init.headers,
    },
  });

  const payload = (await response.json()) as ApiEnvelope<T>;

  if (!response.ok || !payload.success || payload.data === undefined) {
    throw new ApiError(
      payload.error ?? 'The request failed.',
      response.status,
      payload.code
    );
  }

  return payload.data;
}
```

---

# 28. Testing strategy

## 28.1 Unit tests

Test:
- status transitions;
- fee calculations;
- payment allocation;
- registration prerequisite checks;
- role permission evaluation;
- document classification;
- attendance percentage;
- exam scoring;
- result publication requirements;
- guardian consent rules;
- task escalation rules.

## 28.2 Integration tests

Test:
- authenticated route access;
- forbidden route access;
- cross-student access attempts;
- cross-campus access attempts;
- parent consent revoked;
- duplicate M-Pesa callback;
- duplicate admission conversion;
- duplicate receipt prevention;
- exam session expiry;
- result publication blocked before approval;
- document download permission;
- role assignment audit.

## 28.3 Example test using Node test runner

```ts
// tests/accessScope.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  canAccessCampus,
  canAccessDepartment,
  isSelf,
} from '../server/lib/accessScope.ts';

test('actor can access an assigned campus', () => {
  assert.equal(
    canAccessCampus(
      {
        actorUid: 'staff-1',
        role: 'HOD',
        campusIds: ['kitengela'],
        departmentIds: ['ict'],
      },
      'kitengela'
    ),
    true
  );
});

test('actor cannot access an unassigned campus', () => {
  assert.equal(
    canAccessCampus(
      {
        actorUid: 'staff-1',
        role: 'HOD',
        campusIds: ['kitengela'],
        departmentIds: ['ict'],
      },
      'mombasa'
    ),
    false
  );
});

test('student ownership is exact UID equality', () => {
  assert.equal(isSelf({
    actorUid: 'student-1',
    role: 'STUDENT',
    campusIds: [],
    departmentIds: [],
  }, 'student-1'), true);
});
```

## 28.4 Minimum acceptance gate

Before calling a slice complete:
1. TypeScript passes.
2. Existing tests pass.
3. New tests pass.
4. API routes are mounted exactly once.
5. Migration applies to a disposable database.
6. Permission-denied cases are tested.
7. Cross-user access is tested.
8. UI loading/error/empty states are tested.
9. No secrets are present in the diff.
10. No existing module was silently removed.
11. Manual smoke test is documented.
12. The implementation status is reported accurately.

---

# 29. Security and privacy controls

- Secure cookies with HttpOnly, Secure in production and appropriate SameSite.
- CSRF protection for cookie-authenticated state-changing requests.
- Rate limits for login, OTP, password reset and public forms.
- MFA for privileged roles according to policy.
- Password hashing using a modern password hash.
- Session rotation and revocation.
- Short-lived recovery tokens.
- Least privilege and campus/department scoping.
- Document download authorisation.
- Audit logging for sensitive operations.
- Input validation and output encoding.
- SQL injection protection through parameterised ORM queries.
- Content Security Policy.
- HTTPS in production.
- Backups and restore tests.
- Retention and deletion policy.
- Incident response plan.
- No production personal data in test fixtures.
- No public exposure of private storage buckets.
- No secrets in logs.

---

# 30. Operational deployment

## 30.1 Development

- Node version compatible with the repository and lockfile.
- PostgreSQL development database.
- `.env` local only.
- `npm run dev`.
- Frontend Vite middleware is already integrated with `server.ts` in development.

## 30.2 Build and verification

```bash
npm install
npm run lint
npm test
npm run build
```

Run the database migration command defined by the repository's existing Drizzle configuration. Inspect `drizzle.config.*` and the package scripts first; do not invent a migration command if the project uses a different setup.

## 30.3 Production checklist

- Production PostgreSQL with backups.
- TLS.
- Secure cookie configuration.
- Secrets managed by deployment secret store.
- Upload storage private and backed up.
- Error monitoring.
- Structured logs.
- Health checks.
- Database migration plan.
- Rollback plan.
- Admin MFA.
- Rate limits.
- Restore drill.
- Incident contact.
- Data protection and retention review.

---

# 31. Implementation sequence

The project should be delivered in controlled slices rather than one unreviewable code dump.

| Phase | Deliverable | Exit condition |
|---|---|---|
| 0 | Repository audit and baseline | Existing routes, schema and tests documented |
| 1 | Identity, roles and permissions | Permission matrix and denial tests pass |
| 2 | Role-aware portals | Every portal has scoped navigation and dashboard |
| 3 | Admissions | Application lifecycle and conversion tests pass |
| 4 | SIS | Student records and registration workflow pass |
| 5 | Finance | Ledger, allocation and reconciliation tests pass |
| 6 | Teaching and attendance | Assigned-class scope and absence workflow pass |
| 7 | LMS | Enrolled-student access and submissions pass |
| 8 | Exams | Candidate session, marking and moderation pass |
| 9 | Documents | Secure upload, version and download pass |
| 10 | HR | Staff workflows and restricted records pass |
| 11 | Library and hostels | Circulation and allocation workflows pass |
| 12 | Student affairs | Consent and restricted referral access pass |
| 13 | Tasks and referrals | Escalation and audit workflows pass |
| 14 | Certification | Awarding-body boundaries and verification pass |
| 15 | Quality and analytics | Scoped reports and corrective actions pass |
| 16 | Website and communications | Public/private separation passes |
| 17 | Integration and deployment | Backup, security and production smoke tests pass |

---

# 32. Module implementation contract

For every module, create or extend the following layers only where the current project does not already provide them:

```text
server/modules/<module>/
  <module>.routes.ts
  <module>.service.ts
  <module>.schemas.ts
  <module>.permissions.ts
  <module>.types.ts
  <module>.test.ts

src/modules/<module>/
  <Module>Page.tsx
  <Module>Dashboard.tsx
  components/
  hooks/
  types.ts
  <module>.css

src/services/
  <module>Service.ts

src/db/
  schema.ts
  migrations/
```

Layer responsibilities:
- Routes: HTTP contract, middleware, status codes.
- Service: business rules and transactions.
- Schemas: runtime validation.
- Permissions: permission keys and resource scope.
- Types: shared TypeScript contracts.
- Tests: unit and integration tests.
- UI: presentation and user interaction.
- API service: typed HTTP calls.
- Database: Drizzle schema and migrations.

Do not put business rules directly in React components or route handlers.

---

# 33. Example service pattern

```ts
// server/modules/example/example.service.ts
export interface ExampleRepository {
  findById(id: string): Promise<{ id: string; status: string } | null>;
  updateStatus(
    id: string,
    status: string,
    actorUid: string
  ): Promise<void>;
}

export class ExampleService {
  constructor(private readonly repository: ExampleRepository) {}

  async changeStatus(
    id: string,
    nextStatus: string,
    actorUid: string
  ) {
    const record = await this.repository.findById(id);

    if (!record) {
      throw Object.assign(new Error('Record not found.'), {
        status: 404,
        code: 'NOT_FOUND',
      });
    }

    if (!actorUid) {
      throw Object.assign(new Error('Actor is required.'), {
        status: 401,
        code: 'AUTH_REQUIRED',
      });
    }

    // Replace with the module's explicit transition matrix.
    if (record.status === nextStatus) {
      return record;
    }

    await this.repository.updateStatus(
      id,
      nextStatus,
      actorUid
    );

    return {
      ...record,
      status: nextStatus,
    };
  }
}
```

This is a pattern only. Production services must use the actual Drizzle database transaction and audit implementation.

---

# 34. Example route pattern

```ts
// server/modules/example/example.routes.ts
import { Router } from 'express';
import type { Request, Response, NextFunction } from 'express';

const router = Router();

function asyncHandler(
  fn: (req: Request, res: Response) => Promise<unknown>
) {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res)).catch(next);
  };
}

router.get(
  '/health',
  asyncHandler(async (_req, res) => {
    res.json({
      success: true,
      data: {
        module: 'example',
        status: 'available',
      },
    });
  })
);

export default router;
```

Do not mount a production data route without the existing authentication and permission middleware.

---

# 35. Example React page pattern

```tsx
// src/modules/example/ExamplePage.tsx
import React, { useEffect, useState } from 'react';
import { apiRequest } from '../../services/apiClient';

interface ExampleItem {
  id: string;
  title: string;
  status: string;
}

export default function ExamplePage() {
  const [items, setItems] = useState<ExampleItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function load() {
    setLoading(true);
    setError('');

    try {
      const result = await apiRequest<ExampleItem[]>(
        '/api/example'
      );
      setItems(result);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to load records.'
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  if (loading) {
    return <p role="status">Loading records...</p>;
  }

  if (error) {
    return (
      <section>
        <p role="alert">{error}</p>
        <button type="button" onClick={() => void load()}>
          Retry
        </button>
      </section>
    );
  }

  if (!items.length) {
    return <p>No records available.</p>;
  }

  return (
    <main>
      <h1>Example workspace</h1>
      <ul>
        {items.map((item) => (
          <li key={item.id}>
            <strong>{item.title}</strong>
            <span>{item.status}</span>
          </li>
        ))}
      </ul>
    </main>
  );
}
```

---

# 36. Detailed acceptance criteria by domain

## 36.1 Admissions acceptance criteria

- Applicant can save a draft.
- Applicant can submit required fields.
- Applicant can upload permitted file types.
- Staff can verify documents.
- Review history is immutable.
- Approval and rejection require reasons.
- Offer has expiry date.
- Acceptance is recorded.
- Conversion is idempotent.
- Converted student receives the correct programme and intake.
- Duplicate active admission is prevented.

## 36.2 SIS acceptance criteria

- Student has a unique institutional registration number.
- Student belongs to an approved programme and intake.
- Academic registration is tied to a term.
- Unit selection validates prerequisites.
- Registration approval is recorded.
- Changes require an approved request.
- Deferment and withdrawal update status history.
- Transcript uses approved results only.
- Student cannot view another student's record.
- Parent access respects verified consent.

## 36.3 Finance acceptance criteria

- Fee structure can be versioned.
- Invoice line totals are reproducible.
- Payment callback is verified and idempotent.
- Payment allocation is traceable.
- Receipt number is unique.
- Reconciliation mismatch is visible.
- Refund uses dual control where policy requires.
- Student sees own statement only.
- Finance report matches ledger totals.

## 36.4 Teaching acceptance criteria

- Lecturer sees assigned classes only.
- Lesson plan identifies unit and date.
- Record of work records actual topic taught.
- Attendance is linked to session and class.
- Student can submit absence explanation.
- HOD sees department-level exceptions.
- Corrections are audited.
- Assignments support configured submission types.
- Student sees own feedback.

## 36.5 Examination acceptance criteria

- Candidate can access only assigned session.
- Session timing is server controlled.
- Autosave is acknowledged by server.
- Reconnection follows configured recovery policy.
- Supervisor action requires reason.
- Marking is versioned.
- Moderation is recorded.
- Human approval is required before publication where configured.
- Student sees only released results.
- Every attempt and result change is auditable.

## 36.6 Document acceptance criteria

- Upload validates file size and type.
- Document has owner and classification.
- Download checks current permission.
- Version history is preserved.
- Approval is recorded.
- Revoked shares stop working.
- Restricted access is audited.
- Files are not publicly addressable.

---

# 37. Feature catalogue

The following catalogue is a planning and acceptance register. A feature is not considered implemented merely because it appears here.


## 37.1 Identity and access

- [ ] Single institutional sign-on
- [ ] Secure session management
- [ ] Session revocation
- [ ] Password change on first login
- [ ] Password recovery
- [ ] Email verification
- [ ] MFA enrollment
- [ ] MFA recovery codes
- [ ] Role assignment
- [ ] Permission assignment
- [ ] Temporary delegation
- [ ] Campus scope
- [ ] Department scope
- [ ] Account suspension
- [ ] Account reactivation
- [ ] Login history
- [ ] Security audit log
- [ ] Trusted device management
- [ ] Account activation invitation
- [ ] Profile completion
- [ ] Privacy preferences

## 37.2 Admissions

- [ ] Public application form
- [ ] Draft application
- [ ] Application submission
- [ ] Application status tracking
- [ ] Application document upload
- [ ] Document verification
- [ ] Academic review
- [ ] Application scoring
- [ ] Interview scheduling
- [ ] Interview outcome
- [ ] Offer generation
- [ ] Offer expiry
- [ ] Offer acceptance
- [ ] Offer rejection
- [ ] Applicant withdrawal
- [ ] Application conversion
- [ ] Duplicate application detection
- [ ] Admission reports
- [ ] Admission communication
- [ ] Admission audit history

## 37.3 Student information

- [ ] Student profile
- [ ] Registration number generation
- [ ] Programme catalogue
- [ ] Programme enrolment
- [ ] Intake management
- [ ] Cohort management
- [ ] Academic year
- [ ] Term management
- [ ] Unit catalogue
- [ ] Academic registration
- [ ] Unit add/drop
- [ ] Unit change approval
- [ ] Prerequisite checking
- [ ] Progression rules
- [ ] Repeat unit handling
- [ ] Deferment
- [ ] Transfer
- [ ] Reinstatement
- [ ] Withdrawal
- [ ] Completion audit
- [ ] Transcript request
- [ ] Transcript approval
- [ ] Student status history
- [ ] Guardian relationship
- [ ] Guardian consent

## 37.4 Finance

- [ ] Fee structure
- [ ] Fee item
- [ ] Invoice
- [ ] Invoice line
- [ ] Payment intent
- [ ] M-Pesa STK integration
- [ ] M-Pesa callback
- [ ] Bank payment capture
- [ ] Cash receipt control
- [ ] Payment allocation
- [ ] Receipt generation
- [ ] Student statement
- [ ] Scholarship
- [ ] Bursary
- [ ] Fee waiver
- [ ] Credit note
- [ ] Refund request
- [ ] Refund approval
- [ ] Payment reversal
- [ ] Reconciliation queue
- [ ] Unallocated payments
- [ ] Debtors ageing
- [ ] Finance dashboard
- [ ] Budget management
- [ ] Financial audit

## 37.5 Teaching and learning

- [ ] Lecturer profile
- [ ] Teaching assignment
- [ ] Workload
- [ ] Timetable
- [ ] Lesson plan
- [ ] Scheme of work
- [ ] Record of work
- [ ] Teaching notes
- [ ] Class attendance
- [ ] Attendance correction
- [ ] Absence explanation
- [ ] Assignment creation
- [ ] Assignment submission
- [ ] Practical evidence
- [ ] Feedback
- [ ] Learning resource
- [ ] Course workspace
- [ ] Discussion forum
- [ ] Learning progress
- [ ] Class announcement
- [ ] Teaching coverage report

## 37.6 Examinations

- [ ] Question bank
- [ ] Question authoring
- [ ] Question review
- [ ] Exam blueprint
- [ ] Exam schedule
- [ ] Exam venue
- [ ] Candidate list
- [ ] Candidate eligibility
- [ ] Candidate check-in
- [ ] Exam session
- [ ] Attempt management
- [ ] Autosave
- [ ] Reconnect recovery
- [ ] Supervisor dashboard
- [ ] Invigilator assignment
- [ ] Incident report
- [ ] Manual submission
- [ ] Automatic marking
- [ ] Human marking
- [ ] Rubric marking
- [ ] AI-assisted marking
- [ ] Moderation
- [ ] Second marking
- [ ] Result approval
- [ ] Result publication
- [ ] Result appeal
- [ ] Exam analytics

## 37.7 Documents

- [ ] Central repository
- [ ] Document categories
- [ ] Secure upload
- [ ] File validation
- [ ] Malware scanning integration
- [ ] Document metadata
- [ ] Document versioning
- [ ] Document preview
- [ ] Secure download
- [ ] Scoped sharing
- [ ] Document approval
- [ ] Document rejection
- [ ] Document archive
- [ ] Retention policy
- [ ] Document audit
- [ ] Admission documents
- [ ] Student documents
- [ ] Finance evidence
- [ ] Absence evidence
- [ ] Teaching documents
- [ ] Examination evidence
- [ ] HR documents
- [ ] Quality evidence
- [ ] Library resources

## 37.8 Human resources

- [ ] Staff profile
- [ ] Staff registration number
- [ ] Recruitment vacancy
- [ ] Applicant tracking
- [ ] Interview
- [ ] Employment offer
- [ ] Contract management
- [ ] Onboarding
- [ ] Department assignment
- [ ] Leave request
- [ ] Leave approval
- [ ] Staff attendance
- [ ] Timesheet
- [ ] Performance review
- [ ] Training record
- [ ] Payroll input
- [ ] Payroll approval
- [ ] Staff exit
- [ ] Clearance
- [ ] Restricted HR document

## 37.9 Library

- [ ] Catalogue
- [ ] ISBN
- [ ] Classification
- [ ] Item copies
- [ ] Borrowing
- [ ] Return
- [ ] Renewal
- [ ] Reservation
- [ ] Overdue management
- [ ] Fine policy
- [ ] Digital resources
- [ ] Library announcements
- [ ] Circulation report
- [ ] Lost item
- [ ] Damaged item
- [ ] Collection management

## 37.10 Campus and welfare

- [ ] Hostel catalogue
- [ ] Room inventory
- [ ] Bed allocation
- [ ] Hostel application
- [ ] Check-in
- [ ] Check-out
- [ ] Room inspection
- [ ] Maintenance request
- [ ] Campus service request
- [ ] Welfare referral
- [ ] Counselling referral
- [ ] Support plan
- [ ] Follow-up
- [ ] Student club
- [ ] Student election
- [ ] Event registration
- [ ] Career service
- [ ] Accessibility request
- [ ] Lost and found
- [ ] Safeguarding escalation

## 37.11 Operations and quality

- [ ] Task centre
- [ ] Task assignment
- [ ] Task due dates
- [ ] Task comments
- [ ] Task evidence
- [ ] Task escalation
- [ ] Referral triage
- [ ] Referral assignment
- [ ] Referral resolution
- [ ] Quality audit plan
- [ ] Audit checklist
- [ ] Audit finding
- [ ] Corrective action
- [ ] Preventive action
- [ ] Evidence register
- [ ] Compliance report
- [ ] Asset register
- [ ] Asset assignment
- [ ] Asset maintenance
- [ ] Support ticket
- [ ] IT incident
- [ ] Procurement request
- [ ] Purchase approval
- [ ] Stores inventory
- [ ] Stock issue
- [ ] Stock return

## 37.12 Communication and website

- [ ] Public website
- [ ] CMS page
- [ ] CMS versioning
- [ ] Public course catalogue
- [ ] Public events
- [ ] Announcements
- [ ] In-app notifications
- [ ] Email notification
- [ ] SMS notification
- [ ] Delivery status
- [ ] Message templates
- [ ] FAQ
- [ ] Contact enquiry
- [ ] Gallery
- [ ] Downloads
- [ ] Careers
- [ ] News
- [ ] Event attendance
- [ ] Parent notices
- [ ] Alumni communication

## 37.13 Certification and analytics

- [ ] Awarding body catalogue
- [ ] Qualification framework
- [ ] Competency framework
- [ ] Candidate registration
- [ ] Certification assessment
- [ ] Competency mastery
- [ ] Certificate issue
- [ ] QR verification
- [ ] Certificate revocation
- [ ] Transcript verification
- [ ] Institutional dashboard
- [ ] Admissions analytics
- [ ] Attendance analytics
- [ ] Academic analytics
- [ ] Finance analytics
- [ ] Teaching analytics
- [ ] Examination analytics
- [ ] Quality analytics
- [ ] Export controls
- [ ] Report scheduling


---

# 38. Required implementation files and ownership

This section is a proposed work map, not a command to create every file regardless of existing equivalents.

| Concern | Existing baseline / preferred location |
|---|---|
| Database schema | `src/db/schema.ts` |
| Database connection | `src/db/index.ts` |
| Server entry | `server.ts` |
| Auth middleware | `server/middleware/auth.ts` |
| Portal capabilities | `server/modules/portal/capabilities.routes.ts` |
| Staff permissions | `server/modules/staff/staff.permissions.ts` |
| Role duty catalogue | `src/config/roleDutyCatalog.ts` |
| Admissions backend | `server/modules/admissions/` |
| SIS backend | `server/modules/sis/` |
| Finance backend | `server/modules/finance/` |
| Teaching backend | `server/modules/teaching/` |
| Documents backend | `server/modules/documents/` |
| Exams backend | `server/modules/exams/` and `server/modules/certification/` |
| Interventions backend | `server/modules/interventions/` |
| Student frontend | `src/modules/student/` |
| Lecturer frontend | `src/modules/lecturer/` |
| Staff frontend | `src/modules/staff/` |
| Finance frontend | `src/modules/finance/` |
| HR frontend | `src/modules/hr/` |
| Examination frontend | `src/modules/examination/` |
| Documents frontend | `src/modules/documents/` |
| API services | `src/services/` |
| Tests | `tests/` |

---

# 39. Safe development workflow

Use this workflow for each slice:

```bash
# 1. Inspect the repository
git status --short
git branch --show-current

# 2. Inspect the target module before editing
find server/modules -maxdepth 3 -type f | sort
find src/modules -maxdepth 3 -type f | sort

# 3. Create a focused branch
git switch -c feature/<module>-<slice>

# 4. Implement one coherent slice
# 5. Review diff
git diff --check
git diff --stat
git diff

# 6. Verify
npm run lint
npm test
npm run build

# 7. Commit only after verification
git add <reviewed-files>
git commit -m "feat(<module>): implement <slice>"
```

Do not run a destructive migration against production as part of a code-generation step. Use a disposable development database first.

---

# 40. Completion reporting format

Every implementation report should use this format:

```text
Slice:
Files inspected:
Files added:
Files modified:
Database changes:
API changes:
Frontend changes:
Permissions added or reused:
Tests added:
Commands executed:
Test results:
Known limitations:
Manual verification still required:
Production credentials required:
Migration/rollback notes:
```

Use the following status labels:
- `IMPLEMENTED_AND_TESTED`
- `IMPLEMENTED_NOT_TESTED`
- `PARTIALLY_IMPLEMENTED`
- `BLOCKED_BY_CREDENTIALS`
- `PLANNED`
- `NOT_IMPLEMENTED`

Do not report a feature as complete merely because a component or route exists.

---

# 41. Final implementation boundary

This master document defines the target scope and reusable implementation contracts for the HI-TECH College platform. The uploaded project already contains substantial working source. The next engineering task is to map each section against the actual existing code, identify gaps, implement the highest-priority slice, add migrations and tests, and verify the result.

**Do not replace the entire application with a generated monolith.** Implement incrementally, preserve the Drizzle/PostgreSQL architecture, keep permission enforcement server-side, and verify every change.

# 42.1 Admissions implementation worksheet

**Core entities:** Application, ApplicationDocument, ApplicationReview, AdmissionOffer.

**Primary workflow:** Application status transitions; reviewer decisions; offer expiry; idempotent SIS conversion.

**Permission examples:** `admissions.application.read; admissions.application.review; admissions.application.approve; admissions.application.convert`.

### Required route behaviour

- Authenticate the request using the existing middleware.
- Resolve the actor from the authenticated request, not from request body identity fields.
- Validate route parameters, query parameters and request body.
- Apply permission checks before accessing protected data.
- Apply resource ownership, campus, department, cohort or assignment scope.
- Use a transaction for multi-record state changes.
- Write an audit event for sensitive changes.
- Return a stable response envelope.
- Paginate list endpoints.
- Return a safe error without exposing SQL, filesystem paths or secrets.

### Required service behaviour

- Keep business rules in the service layer.
- Define allowed status transitions.
- Reject invalid transitions with a conflict response.
- Make retryable operations idempotent.
- Preserve history rather than silently overwriting critical records.
- Validate referenced entities and their status.
- Keep all time comparisons server-side.
- Use the database transaction boundary for atomic operations.

### Required UI behaviour

- Display only API-authorised actions.
- Show loading, empty, error and permission-denied states.
- Validate fields before submission and validate again on the server.
- Confirm irreversible operations.
- Show the resulting reference number and status.
- Do not expose internal database IDs where a public reference is appropriate.
- Refresh data after successful mutations.
- Support keyboard navigation and mobile layouts.

### Required tests

- Valid operation by an authorised user.
- Unauthenticated request.
- Authenticated user without permission.
- Cross-campus or cross-department access.
- Cross-user record access.
- Invalid payload.
- Invalid state transition.
- Duplicate request.
- Concurrent update conflict.
- Audit event created.
- Sensitive fields excluded from response.
- Pagination boundary conditions.

### Module-specific acceptance notes

- Confirm that `Admissions` has one canonical API prefix and no duplicate router mounts.
- Confirm that `Admissions` reuses the existing Drizzle schema and repository conventions.
- Confirm that `Admissions` has a documented rollback or correction process for critical state changes.
- Confirm that `Admissions` has an owner responsible for policy, support and audit review.

# 42.2 SIS implementation worksheet

**Core entities:** StudentProfile, ProgrammeEnrollment, AcademicRegistration, AcademicUnit, UnitChangeRequest.

**Primary workflow:** Registration, approval, unit change, progression, deferment, transfer and completion.

**Permission examples:** `sis.student.read; sis.registration.submit; sis.registration.approve; sis.transcript.issue`.

### Required route behaviour

- Authenticate the request using the existing middleware.
- Resolve the actor from the authenticated request, not from request body identity fields.
- Validate route parameters, query parameters and request body.
- Apply permission checks before accessing protected data.
- Apply resource ownership, campus, department, cohort or assignment scope.
- Use a transaction for multi-record state changes.
- Write an audit event for sensitive changes.
- Return a stable response envelope.
- Paginate list endpoints.
- Return a safe error without exposing SQL, filesystem paths or secrets.

### Required service behaviour

- Keep business rules in the service layer.
- Define allowed status transitions.
- Reject invalid transitions with a conflict response.
- Make retryable operations idempotent.
- Preserve history rather than silently overwriting critical records.
- Validate referenced entities and their status.
- Keep all time comparisons server-side.
- Use the database transaction boundary for atomic operations.

### Required UI behaviour

- Display only API-authorised actions.
- Show loading, empty, error and permission-denied states.
- Validate fields before submission and validate again on the server.
- Confirm irreversible operations.
- Show the resulting reference number and status.
- Do not expose internal database IDs where a public reference is appropriate.
- Refresh data after successful mutations.
- Support keyboard navigation and mobile layouts.

### Required tests

- Valid operation by an authorised user.
- Unauthenticated request.
- Authenticated user without permission.
- Cross-campus or cross-department access.
- Cross-user record access.
- Invalid payload.
- Invalid state transition.
- Duplicate request.
- Concurrent update conflict.
- Audit event created.
- Sensitive fields excluded from response.
- Pagination boundary conditions.

### Module-specific acceptance notes

- Confirm that `SIS` has one canonical API prefix and no duplicate router mounts.
- Confirm that `SIS` reuses the existing Drizzle schema and repository conventions.
- Confirm that `SIS` has a documented rollback or correction process for critical state changes.
- Confirm that `SIS` has an owner responsible for policy, support and audit review.

# 42.3 Finance implementation worksheet

**Core entities:** FeeStructure, Invoice, InvoiceLine, Payment, PaymentAllocation, Receipt, Refund.

**Primary workflow:** Invoice issue, payment initiation, provider confirmation, allocation, reconciliation and refund.

**Permission examples:** `finance.fees.read-own; finance.payment.allocate; finance.refund.request; finance.refund.approve`.

### Required route behaviour

- Authenticate the request using the existing middleware.
- Resolve the actor from the authenticated request, not from request body identity fields.
- Validate route parameters, query parameters and request body.
- Apply permission checks before accessing protected data.
- Apply resource ownership, campus, department, cohort or assignment scope.
- Use a transaction for multi-record state changes.
- Write an audit event for sensitive changes.
- Return a stable response envelope.
- Paginate list endpoints.
- Return a safe error without exposing SQL, filesystem paths or secrets.

### Required service behaviour

- Keep business rules in the service layer.
- Define allowed status transitions.
- Reject invalid transitions with a conflict response.
- Make retryable operations idempotent.
- Preserve history rather than silently overwriting critical records.
- Validate referenced entities and their status.
- Keep all time comparisons server-side.
- Use the database transaction boundary for atomic operations.

### Required UI behaviour

- Display only API-authorised actions.
- Show loading, empty, error and permission-denied states.
- Validate fields before submission and validate again on the server.
- Confirm irreversible operations.
- Show the resulting reference number and status.
- Do not expose internal database IDs where a public reference is appropriate.
- Refresh data after successful mutations.
- Support keyboard navigation and mobile layouts.

### Required tests

- Valid operation by an authorised user.
- Unauthenticated request.
- Authenticated user without permission.
- Cross-campus or cross-department access.
- Cross-user record access.
- Invalid payload.
- Invalid state transition.
- Duplicate request.
- Concurrent update conflict.
- Audit event created.
- Sensitive fields excluded from response.
- Pagination boundary conditions.

### Module-specific acceptance notes

- Confirm that `Finance` has one canonical API prefix and no duplicate router mounts.
- Confirm that `Finance` reuses the existing Drizzle schema and repository conventions.
- Confirm that `Finance` has a documented rollback or correction process for critical state changes.
- Confirm that `Finance` has an owner responsible for policy, support and audit review.

# 42.4 Teaching implementation worksheet

**Core entities:** TeachingAssignment, LessonPlan, SchemeOfWork, RecordOfWork, Assignment, Submission.

**Primary workflow:** Assigned teaching, preparation, actual teaching record, assignment and feedback.

**Permission examples:** `teaching.class.read-assigned; teaching.lesson-plan.manage; teaching.attendance.create`.

### Required route behaviour

- Authenticate the request using the existing middleware.
- Resolve the actor from the authenticated request, not from request body identity fields.
- Validate route parameters, query parameters and request body.
- Apply permission checks before accessing protected data.
- Apply resource ownership, campus, department, cohort or assignment scope.
- Use a transaction for multi-record state changes.
- Write an audit event for sensitive changes.
- Return a stable response envelope.
- Paginate list endpoints.
- Return a safe error without exposing SQL, filesystem paths or secrets.

### Required service behaviour

- Keep business rules in the service layer.
- Define allowed status transitions.
- Reject invalid transitions with a conflict response.
- Make retryable operations idempotent.
- Preserve history rather than silently overwriting critical records.
- Validate referenced entities and their status.
- Keep all time comparisons server-side.
- Use the database transaction boundary for atomic operations.

### Required UI behaviour

- Display only API-authorised actions.
- Show loading, empty, error and permission-denied states.
- Validate fields before submission and validate again on the server.
- Confirm irreversible operations.
- Show the resulting reference number and status.
- Do not expose internal database IDs where a public reference is appropriate.
- Refresh data after successful mutations.
- Support keyboard navigation and mobile layouts.

### Required tests

- Valid operation by an authorised user.
- Unauthenticated request.
- Authenticated user without permission.
- Cross-campus or cross-department access.
- Cross-user record access.
- Invalid payload.
- Invalid state transition.
- Duplicate request.
- Concurrent update conflict.
- Audit event created.
- Sensitive fields excluded from response.
- Pagination boundary conditions.

### Module-specific acceptance notes

- Confirm that `Teaching` has one canonical API prefix and no duplicate router mounts.
- Confirm that `Teaching` reuses the existing Drizzle schema and repository conventions.
- Confirm that `Teaching` has a documented rollback or correction process for critical state changes.
- Confirm that `Teaching` has an owner responsible for policy, support and audit review.

# 42.5 Attendance implementation worksheet

**Core entities:** AttendanceSession, AttendanceRecord, AbsenceExplanation.

**Primary workflow:** Session opening, capture, closure, explanation and correction.

**Permission examples:** `attendance.session.create; attendance.record.create; attendance.correction.approve`.

### Required route behaviour

- Authenticate the request using the existing middleware.
- Resolve the actor from the authenticated request, not from request body identity fields.
- Validate route parameters, query parameters and request body.
- Apply permission checks before accessing protected data.
- Apply resource ownership, campus, department, cohort or assignment scope.
- Use a transaction for multi-record state changes.
- Write an audit event for sensitive changes.
- Return a stable response envelope.
- Paginate list endpoints.
- Return a safe error without exposing SQL, filesystem paths or secrets.

### Required service behaviour

- Keep business rules in the service layer.
- Define allowed status transitions.
- Reject invalid transitions with a conflict response.
- Make retryable operations idempotent.
- Preserve history rather than silently overwriting critical records.
- Validate referenced entities and their status.
- Keep all time comparisons server-side.
- Use the database transaction boundary for atomic operations.

### Required UI behaviour

- Display only API-authorised actions.
- Show loading, empty, error and permission-denied states.
- Validate fields before submission and validate again on the server.
- Confirm irreversible operations.
- Show the resulting reference number and status.
- Do not expose internal database IDs where a public reference is appropriate.
- Refresh data after successful mutations.
- Support keyboard navigation and mobile layouts.

### Required tests

- Valid operation by an authorised user.
- Unauthenticated request.
- Authenticated user without permission.
- Cross-campus or cross-department access.
- Cross-user record access.
- Invalid payload.
- Invalid state transition.
- Duplicate request.
- Concurrent update conflict.
- Audit event created.
- Sensitive fields excluded from response.
- Pagination boundary conditions.

### Module-specific acceptance notes

- Confirm that `Attendance` has one canonical API prefix and no duplicate router mounts.
- Confirm that `Attendance` reuses the existing Drizzle schema and repository conventions.
- Confirm that `Attendance` has a documented rollback or correction process for critical state changes.
- Confirm that `Attendance` has an owner responsible for policy, support and audit review.

# 42.6 LMS implementation worksheet

**Core entities:** LearningSpace, LearningResource, LearningActivity, LearningProgress.

**Primary workflow:** Publish, enrolment access, resource view, assignment submission and feedback.

**Permission examples:** `learning.space.manage; learning.resource.read-enrolled; learning.submission.create`.

### Required route behaviour

- Authenticate the request using the existing middleware.
- Resolve the actor from the authenticated request, not from request body identity fields.
- Validate route parameters, query parameters and request body.
- Apply permission checks before accessing protected data.
- Apply resource ownership, campus, department, cohort or assignment scope.
- Use a transaction for multi-record state changes.
- Write an audit event for sensitive changes.
- Return a stable response envelope.
- Paginate list endpoints.
- Return a safe error without exposing SQL, filesystem paths or secrets.

### Required service behaviour

- Keep business rules in the service layer.
- Define allowed status transitions.
- Reject invalid transitions with a conflict response.
- Make retryable operations idempotent.
- Preserve history rather than silently overwriting critical records.
- Validate referenced entities and their status.
- Keep all time comparisons server-side.
- Use the database transaction boundary for atomic operations.

### Required UI behaviour

- Display only API-authorised actions.
- Show loading, empty, error and permission-denied states.
- Validate fields before submission and validate again on the server.
- Confirm irreversible operations.
- Show the resulting reference number and status.
- Do not expose internal database IDs where a public reference is appropriate.
- Refresh data after successful mutations.
- Support keyboard navigation and mobile layouts.

### Required tests

- Valid operation by an authorised user.
- Unauthenticated request.
- Authenticated user without permission.
- Cross-campus or cross-department access.
- Cross-user record access.
- Invalid payload.
- Invalid state transition.
- Duplicate request.
- Concurrent update conflict.
- Audit event created.
- Sensitive fields excluded from response.
- Pagination boundary conditions.

### Module-specific acceptance notes

- Confirm that `LMS` has one canonical API prefix and no duplicate router mounts.
- Confirm that `LMS` reuses the existing Drizzle schema and repository conventions.
- Confirm that `LMS` has a documented rollback or correction process for critical state changes.
- Confirm that `LMS` has an owner responsible for policy, support and audit review.

# 42.7 Examinations implementation worksheet

**Core entities:** Question, Blueprint, ExamSession, Candidate, Attempt, Answer, Mark, Moderation.

**Primary workflow:** Schedule, eligibility, check-in, attempt, marking, moderation and publication.

**Permission examples:** `exams.session.manage; exams.session.supervise-assigned; exams.result.moderate; exams.result.publish`.

### Required route behaviour

- Authenticate the request using the existing middleware.
- Resolve the actor from the authenticated request, not from request body identity fields.
- Validate route parameters, query parameters and request body.
- Apply permission checks before accessing protected data.
- Apply resource ownership, campus, department, cohort or assignment scope.
- Use a transaction for multi-record state changes.
- Write an audit event for sensitive changes.
- Return a stable response envelope.
- Paginate list endpoints.
- Return a safe error without exposing SQL, filesystem paths or secrets.

### Required service behaviour

- Keep business rules in the service layer.
- Define allowed status transitions.
- Reject invalid transitions with a conflict response.
- Make retryable operations idempotent.
- Preserve history rather than silently overwriting critical records.
- Validate referenced entities and their status.
- Keep all time comparisons server-side.
- Use the database transaction boundary for atomic operations.

### Required UI behaviour

- Display only API-authorised actions.
- Show loading, empty, error and permission-denied states.
- Validate fields before submission and validate again on the server.
- Confirm irreversible operations.
- Show the resulting reference number and status.
- Do not expose internal database IDs where a public reference is appropriate.
- Refresh data after successful mutations.
- Support keyboard navigation and mobile layouts.

### Required tests

- Valid operation by an authorised user.
- Unauthenticated request.
- Authenticated user without permission.
- Cross-campus or cross-department access.
- Cross-user record access.
- Invalid payload.
- Invalid state transition.
- Duplicate request.
- Concurrent update conflict.
- Audit event created.
- Sensitive fields excluded from response.
- Pagination boundary conditions.

### Module-specific acceptance notes

- Confirm that `Examinations` has one canonical API prefix and no duplicate router mounts.
- Confirm that `Examinations` reuses the existing Drizzle schema and repository conventions.
- Confirm that `Examinations` has a documented rollback or correction process for critical state changes.
- Confirm that `Examinations` has an owner responsible for policy, support and audit review.

# 42.8 Documents implementation worksheet

**Core entities:** Document, DocumentVersion, DocumentPermission, DocumentApproval, DocumentAudit.

**Primary workflow:** Upload, classify, scan, review, version, share, download and archive.

**Permission examples:** `documents.upload.own; documents.read.own; documents.read.restricted; documents.approve`.

### Required route behaviour

- Authenticate the request using the existing middleware.
- Resolve the actor from the authenticated request, not from request body identity fields.
- Validate route parameters, query parameters and request body.
- Apply permission checks before accessing protected data.
- Apply resource ownership, campus, department, cohort or assignment scope.
- Use a transaction for multi-record state changes.
- Write an audit event for sensitive changes.
- Return a stable response envelope.
- Paginate list endpoints.
- Return a safe error without exposing SQL, filesystem paths or secrets.

### Required service behaviour

- Keep business rules in the service layer.
- Define allowed status transitions.
- Reject invalid transitions with a conflict response.
- Make retryable operations idempotent.
- Preserve history rather than silently overwriting critical records.
- Validate referenced entities and their status.
- Keep all time comparisons server-side.
- Use the database transaction boundary for atomic operations.

### Required UI behaviour

- Display only API-authorised actions.
- Show loading, empty, error and permission-denied states.
- Validate fields before submission and validate again on the server.
- Confirm irreversible operations.
- Show the resulting reference number and status.
- Do not expose internal database IDs where a public reference is appropriate.
- Refresh data after successful mutations.
- Support keyboard navigation and mobile layouts.

### Required tests

- Valid operation by an authorised user.
- Unauthenticated request.
- Authenticated user without permission.
- Cross-campus or cross-department access.
- Cross-user record access.
- Invalid payload.
- Invalid state transition.
- Duplicate request.
- Concurrent update conflict.
- Audit event created.
- Sensitive fields excluded from response.
- Pagination boundary conditions.

### Module-specific acceptance notes

- Confirm that `Documents` has one canonical API prefix and no duplicate router mounts.
- Confirm that `Documents` reuses the existing Drizzle schema and repository conventions.
- Confirm that `Documents` has a documented rollback or correction process for critical state changes.
- Confirm that `Documents` has an owner responsible for policy, support and audit review.

# 42.9 HR implementation worksheet

**Core entities:** StaffProfile, Contract, LeaveRequest, Recruitment, PerformanceReview.

**Primary workflow:** Recruit, onboard, maintain records, leave, review, payroll input and exit.

**Permission examples:** `hr.staff.read; hr.staff.update; hr.leave.approve; hr.payroll.read`.

### Required route behaviour

- Authenticate the request using the existing middleware.
- Resolve the actor from the authenticated request, not from request body identity fields.
- Validate route parameters, query parameters and request body.
- Apply permission checks before accessing protected data.
- Apply resource ownership, campus, department, cohort or assignment scope.
- Use a transaction for multi-record state changes.
- Write an audit event for sensitive changes.
- Return a stable response envelope.
- Paginate list endpoints.
- Return a safe error without exposing SQL, filesystem paths or secrets.

### Required service behaviour

- Keep business rules in the service layer.
- Define allowed status transitions.
- Reject invalid transitions with a conflict response.
- Make retryable operations idempotent.
- Preserve history rather than silently overwriting critical records.
- Validate referenced entities and their status.
- Keep all time comparisons server-side.
- Use the database transaction boundary for atomic operations.

### Required UI behaviour

- Display only API-authorised actions.
- Show loading, empty, error and permission-denied states.
- Validate fields before submission and validate again on the server.
- Confirm irreversible operations.
- Show the resulting reference number and status.
- Do not expose internal database IDs where a public reference is appropriate.
- Refresh data after successful mutations.
- Support keyboard navigation and mobile layouts.

### Required tests

- Valid operation by an authorised user.
- Unauthenticated request.
- Authenticated user without permission.
- Cross-campus or cross-department access.
- Cross-user record access.
- Invalid payload.
- Invalid state transition.
- Duplicate request.
- Concurrent update conflict.
- Audit event created.
- Sensitive fields excluded from response.
- Pagination boundary conditions.

### Module-specific acceptance notes

- Confirm that `HR` has one canonical API prefix and no duplicate router mounts.
- Confirm that `HR` reuses the existing Drizzle schema and repository conventions.
- Confirm that `HR` has a documented rollback or correction process for critical state changes.
- Confirm that `HR` has an owner responsible for policy, support and audit review.

# 42.10 Library implementation worksheet

**Core entities:** LibraryItem, LibraryCopy, Loan, Reservation, Fine.

**Primary workflow:** Catalogue, circulate, renew, reserve, return and report.

**Permission examples:** `library.catalogue.read; library.catalogue.manage; library.circulation.manage`.

### Required route behaviour

- Authenticate the request using the existing middleware.
- Resolve the actor from the authenticated request, not from request body identity fields.
- Validate route parameters, query parameters and request body.
- Apply permission checks before accessing protected data.
- Apply resource ownership, campus, department, cohort or assignment scope.
- Use a transaction for multi-record state changes.
- Write an audit event for sensitive changes.
- Return a stable response envelope.
- Paginate list endpoints.
- Return a safe error without exposing SQL, filesystem paths or secrets.

### Required service behaviour

- Keep business rules in the service layer.
- Define allowed status transitions.
- Reject invalid transitions with a conflict response.
- Make retryable operations idempotent.
- Preserve history rather than silently overwriting critical records.
- Validate referenced entities and their status.
- Keep all time comparisons server-side.
- Use the database transaction boundary for atomic operations.

### Required UI behaviour

- Display only API-authorised actions.
- Show loading, empty, error and permission-denied states.
- Validate fields before submission and validate again on the server.
- Confirm irreversible operations.
- Show the resulting reference number and status.
- Do not expose internal database IDs where a public reference is appropriate.
- Refresh data after successful mutations.
- Support keyboard navigation and mobile layouts.

### Required tests

- Valid operation by an authorised user.
- Unauthenticated request.
- Authenticated user without permission.
- Cross-campus or cross-department access.
- Cross-user record access.
- Invalid payload.
- Invalid state transition.
- Duplicate request.
- Concurrent update conflict.
- Audit event created.
- Sensitive fields excluded from response.
- Pagination boundary conditions.

### Module-specific acceptance notes

- Confirm that `Library` has one canonical API prefix and no duplicate router mounts.
- Confirm that `Library` reuses the existing Drizzle schema and repository conventions.
- Confirm that `Library` has a documented rollback or correction process for critical state changes.
- Confirm that `Library` has an owner responsible for policy, support and audit review.

# 42.11 Hostels implementation worksheet

**Core entities:** Hostel, Room, Bed, HostelApplication, Allocation, MaintenanceRequest.

**Primary workflow:** Apply, waitlist, allocate, check in, inspect, maintain and check out.

**Permission examples:** `hostel.application.read; hostel.allocation.manage; hostel.maintenance.manage`.

### Required route behaviour

- Authenticate the request using the existing middleware.
- Resolve the actor from the authenticated request, not from request body identity fields.
- Validate route parameters, query parameters and request body.
- Apply permission checks before accessing protected data.
- Apply resource ownership, campus, department, cohort or assignment scope.
- Use a transaction for multi-record state changes.
- Write an audit event for sensitive changes.
- Return a stable response envelope.
- Paginate list endpoints.
- Return a safe error without exposing SQL, filesystem paths or secrets.

### Required service behaviour

- Keep business rules in the service layer.
- Define allowed status transitions.
- Reject invalid transitions with a conflict response.
- Make retryable operations idempotent.
- Preserve history rather than silently overwriting critical records.
- Validate referenced entities and their status.
- Keep all time comparisons server-side.
- Use the database transaction boundary for atomic operations.

### Required UI behaviour

- Display only API-authorised actions.
- Show loading, empty, error and permission-denied states.
- Validate fields before submission and validate again on the server.
- Confirm irreversible operations.
- Show the resulting reference number and status.
- Do not expose internal database IDs where a public reference is appropriate.
- Refresh data after successful mutations.
- Support keyboard navigation and mobile layouts.

### Required tests

- Valid operation by an authorised user.
- Unauthenticated request.
- Authenticated user without permission.
- Cross-campus or cross-department access.
- Cross-user record access.
- Invalid payload.
- Invalid state transition.
- Duplicate request.
- Concurrent update conflict.
- Audit event created.
- Sensitive fields excluded from response.
- Pagination boundary conditions.

### Module-specific acceptance notes

- Confirm that `Hostels` has one canonical API prefix and no duplicate router mounts.
- Confirm that `Hostels` reuses the existing Drizzle schema and repository conventions.
- Confirm that `Hostels` has a documented rollback or correction process for critical state changes.
- Confirm that `Hostels` has an owner responsible for policy, support and audit review.

# 42.12 Student Affairs implementation worksheet

**Core entities:** WelfareCase, Referral, SupportPlan, FollowUp, StudentActivity.

**Primary workflow:** Receive, triage, assign, support, follow up and resolve.

**Permission examples:** `student-affairs.referral.create; student-affairs.case.read-assigned`.

### Required route behaviour

- Authenticate the request using the existing middleware.
- Resolve the actor from the authenticated request, not from request body identity fields.
- Validate route parameters, query parameters and request body.
- Apply permission checks before accessing protected data.
- Apply resource ownership, campus, department, cohort or assignment scope.
- Use a transaction for multi-record state changes.
- Write an audit event for sensitive changes.
- Return a stable response envelope.
- Paginate list endpoints.
- Return a safe error without exposing SQL, filesystem paths or secrets.

### Required service behaviour

- Keep business rules in the service layer.
- Define allowed status transitions.
- Reject invalid transitions with a conflict response.
- Make retryable operations idempotent.
- Preserve history rather than silently overwriting critical records.
- Validate referenced entities and their status.
- Keep all time comparisons server-side.
- Use the database transaction boundary for atomic operations.

### Required UI behaviour

- Display only API-authorised actions.
- Show loading, empty, error and permission-denied states.
- Validate fields before submission and validate again on the server.
- Confirm irreversible operations.
- Show the resulting reference number and status.
- Do not expose internal database IDs where a public reference is appropriate.
- Refresh data after successful mutations.
- Support keyboard navigation and mobile layouts.

### Required tests

- Valid operation by an authorised user.
- Unauthenticated request.
- Authenticated user without permission.
- Cross-campus or cross-department access.
- Cross-user record access.
- Invalid payload.
- Invalid state transition.
- Duplicate request.
- Concurrent update conflict.
- Audit event created.
- Sensitive fields excluded from response.
- Pagination boundary conditions.

### Module-specific acceptance notes

- Confirm that `Student Affairs` has one canonical API prefix and no duplicate router mounts.
- Confirm that `Student Affairs` reuses the existing Drizzle schema and repository conventions.
- Confirm that `Student Affairs` has a documented rollback or correction process for critical state changes.
- Confirm that `Student Affairs` has an owner responsible for policy, support and audit review.

# 42.13 Tasks implementation worksheet

**Core entities:** Task, TaskAssignee, TaskComment, TaskEvidence, TaskHistory.

**Primary workflow:** Create, assign, progress, block, submit for review, complete and escalate.

**Permission examples:** `tasks.create; tasks.read-assigned; tasks.assign; tasks.complete`.

### Required route behaviour

- Authenticate the request using the existing middleware.
- Resolve the actor from the authenticated request, not from request body identity fields.
- Validate route parameters, query parameters and request body.
- Apply permission checks before accessing protected data.
- Apply resource ownership, campus, department, cohort or assignment scope.
- Use a transaction for multi-record state changes.
- Write an audit event for sensitive changes.
- Return a stable response envelope.
- Paginate list endpoints.
- Return a safe error without exposing SQL, filesystem paths or secrets.

### Required service behaviour

- Keep business rules in the service layer.
- Define allowed status transitions.
- Reject invalid transitions with a conflict response.
- Make retryable operations idempotent.
- Preserve history rather than silently overwriting critical records.
- Validate referenced entities and their status.
- Keep all time comparisons server-side.
- Use the database transaction boundary for atomic operations.

### Required UI behaviour

- Display only API-authorised actions.
- Show loading, empty, error and permission-denied states.
- Validate fields before submission and validate again on the server.
- Confirm irreversible operations.
- Show the resulting reference number and status.
- Do not expose internal database IDs where a public reference is appropriate.
- Refresh data after successful mutations.
- Support keyboard navigation and mobile layouts.

### Required tests

- Valid operation by an authorised user.
- Unauthenticated request.
- Authenticated user without permission.
- Cross-campus or cross-department access.
- Cross-user record access.
- Invalid payload.
- Invalid state transition.
- Duplicate request.
- Concurrent update conflict.
- Audit event created.
- Sensitive fields excluded from response.
- Pagination boundary conditions.

### Module-specific acceptance notes

- Confirm that `Tasks` has one canonical API prefix and no duplicate router mounts.
- Confirm that `Tasks` reuses the existing Drizzle schema and repository conventions.
- Confirm that `Tasks` has a documented rollback or correction process for critical state changes.
- Confirm that `Tasks` has an owner responsible for policy, support and audit review.

# 42.14 Quality implementation worksheet

**Core entities:** AuditPlan, AuditFinding, CorrectiveAction, EvidenceRecord.

**Primary workflow:** Plan audit, capture finding, assign action, submit evidence and close.

**Permission examples:** `quality.audit.manage; quality.finding.read; quality.action.review`.

### Required route behaviour

- Authenticate the request using the existing middleware.
- Resolve the actor from the authenticated request, not from request body identity fields.
- Validate route parameters, query parameters and request body.
- Apply permission checks before accessing protected data.
- Apply resource ownership, campus, department, cohort or assignment scope.
- Use a transaction for multi-record state changes.
- Write an audit event for sensitive changes.
- Return a stable response envelope.
- Paginate list endpoints.
- Return a safe error without exposing SQL, filesystem paths or secrets.

### Required service behaviour

- Keep business rules in the service layer.
- Define allowed status transitions.
- Reject invalid transitions with a conflict response.
- Make retryable operations idempotent.
- Preserve history rather than silently overwriting critical records.
- Validate referenced entities and their status.
- Keep all time comparisons server-side.
- Use the database transaction boundary for atomic operations.

### Required UI behaviour

- Display only API-authorised actions.
- Show loading, empty, error and permission-denied states.
- Validate fields before submission and validate again on the server.
- Confirm irreversible operations.
- Show the resulting reference number and status.
- Do not expose internal database IDs where a public reference is appropriate.
- Refresh data after successful mutations.
- Support keyboard navigation and mobile layouts.

### Required tests

- Valid operation by an authorised user.
- Unauthenticated request.
- Authenticated user without permission.
- Cross-campus or cross-department access.
- Cross-user record access.
- Invalid payload.
- Invalid state transition.
- Duplicate request.
- Concurrent update conflict.
- Audit event created.
- Sensitive fields excluded from response.
- Pagination boundary conditions.

### Module-specific acceptance notes

- Confirm that `Quality` has one canonical API prefix and no duplicate router mounts.
- Confirm that `Quality` reuses the existing Drizzle schema and repository conventions.
- Confirm that `Quality` has a documented rollback or correction process for critical state changes.
- Confirm that `Quality` has an owner responsible for policy, support and audit review.

# 42.15 IT Support implementation worksheet

**Core entities:** Device, AssetAssignment, SupportTicket, Incident, MaintenanceLog.

**Primary workflow:** Register asset, assign, support, maintain and retire.

**Permission examples:** `it.assets.read; it.assets.manage; support.ticket.assign; support.ticket.resolve`.

### Required route behaviour

- Authenticate the request using the existing middleware.
- Resolve the actor from the authenticated request, not from request body identity fields.
- Validate route parameters, query parameters and request body.
- Apply permission checks before accessing protected data.
- Apply resource ownership, campus, department, cohort or assignment scope.
- Use a transaction for multi-record state changes.
- Write an audit event for sensitive changes.
- Return a stable response envelope.
- Paginate list endpoints.
- Return a safe error without exposing SQL, filesystem paths or secrets.

### Required service behaviour

- Keep business rules in the service layer.
- Define allowed status transitions.
- Reject invalid transitions with a conflict response.
- Make retryable operations idempotent.
- Preserve history rather than silently overwriting critical records.
- Validate referenced entities and their status.
- Keep all time comparisons server-side.
- Use the database transaction boundary for atomic operations.

### Required UI behaviour

- Display only API-authorised actions.
- Show loading, empty, error and permission-denied states.
- Validate fields before submission and validate again on the server.
- Confirm irreversible operations.
- Show the resulting reference number and status.
- Do not expose internal database IDs where a public reference is appropriate.
- Refresh data after successful mutations.
- Support keyboard navigation and mobile layouts.

### Required tests

- Valid operation by an authorised user.
- Unauthenticated request.
- Authenticated user without permission.
- Cross-campus or cross-department access.
- Cross-user record access.
- Invalid payload.
- Invalid state transition.
- Duplicate request.
- Concurrent update conflict.
- Audit event created.
- Sensitive fields excluded from response.
- Pagination boundary conditions.

### Module-specific acceptance notes

- Confirm that `IT Support` has one canonical API prefix and no duplicate router mounts.
- Confirm that `IT Support` reuses the existing Drizzle schema and repository conventions.
- Confirm that `IT Support` has a documented rollback or correction process for critical state changes.
- Confirm that `IT Support` has an owner responsible for policy, support and audit review.

# 42.16 Communications implementation worksheet

**Core entities:** Announcement, Message, Notification, DeliveryAttempt, Event.

**Primary workflow:** Draft, review, publish, target audience, deliver, retry and report.

**Permission examples:** `communications.announcement.create; communications.announcement.publish`.

### Required route behaviour

- Authenticate the request using the existing middleware.
- Resolve the actor from the authenticated request, not from request body identity fields.
- Validate route parameters, query parameters and request body.
- Apply permission checks before accessing protected data.
- Apply resource ownership, campus, department, cohort or assignment scope.
- Use a transaction for multi-record state changes.
- Write an audit event for sensitive changes.
- Return a stable response envelope.
- Paginate list endpoints.
- Return a safe error without exposing SQL, filesystem paths or secrets.

### Required service behaviour

- Keep business rules in the service layer.
- Define allowed status transitions.
- Reject invalid transitions with a conflict response.
- Make retryable operations idempotent.
- Preserve history rather than silently overwriting critical records.
- Validate referenced entities and their status.
- Keep all time comparisons server-side.
- Use the database transaction boundary for atomic operations.

### Required UI behaviour

- Display only API-authorised actions.
- Show loading, empty, error and permission-denied states.
- Validate fields before submission and validate again on the server.
- Confirm irreversible operations.
- Show the resulting reference number and status.
- Do not expose internal database IDs where a public reference is appropriate.
- Refresh data after successful mutations.
- Support keyboard navigation and mobile layouts.

### Required tests

- Valid operation by an authorised user.
- Unauthenticated request.
- Authenticated user without permission.
- Cross-campus or cross-department access.
- Cross-user record access.
- Invalid payload.
- Invalid state transition.
- Duplicate request.
- Concurrent update conflict.
- Audit event created.
- Sensitive fields excluded from response.
- Pagination boundary conditions.

### Module-specific acceptance notes

- Confirm that `Communications` has one canonical API prefix and no duplicate router mounts.
- Confirm that `Communications` reuses the existing Drizzle schema and repository conventions.
- Confirm that `Communications` has a documented rollback or correction process for critical state changes.
- Confirm that `Communications` has an owner responsible for policy, support and audit review.

# 42.17 Certification implementation worksheet

**Core entities:** AwardingBody, Qualification, CandidateQualification, Certificate, Verification.

**Primary workflow:** Register candidate, assess, moderate, issue, verify, revoke and replace.

**Permission examples:** `certification.candidate.manage; certification.certificate.issue; certification.verify`.

### Required route behaviour

- Authenticate the request using the existing middleware.
- Resolve the actor from the authenticated request, not from request body identity fields.
- Validate route parameters, query parameters and request body.
- Apply permission checks before accessing protected data.
- Apply resource ownership, campus, department, cohort or assignment scope.
- Use a transaction for multi-record state changes.
- Write an audit event for sensitive changes.
- Return a stable response envelope.
- Paginate list endpoints.
- Return a safe error without exposing SQL, filesystem paths or secrets.

### Required service behaviour

- Keep business rules in the service layer.
- Define allowed status transitions.
- Reject invalid transitions with a conflict response.
- Make retryable operations idempotent.
- Preserve history rather than silently overwriting critical records.
- Validate referenced entities and their status.
- Keep all time comparisons server-side.
- Use the database transaction boundary for atomic operations.

### Required UI behaviour

- Display only API-authorised actions.
- Show loading, empty, error and permission-denied states.
- Validate fields before submission and validate again on the server.
- Confirm irreversible operations.
- Show the resulting reference number and status.
- Do not expose internal database IDs where a public reference is appropriate.
- Refresh data after successful mutations.
- Support keyboard navigation and mobile layouts.

### Required tests

- Valid operation by an authorised user.
- Unauthenticated request.
- Authenticated user without permission.
- Cross-campus or cross-department access.
- Cross-user record access.
- Invalid payload.
- Invalid state transition.
- Duplicate request.
- Concurrent update conflict.
- Audit event created.
- Sensitive fields excluded from response.
- Pagination boundary conditions.

### Module-specific acceptance notes

- Confirm that `Certification` has one canonical API prefix and no duplicate router mounts.
- Confirm that `Certification` reuses the existing Drizzle schema and repository conventions.
- Confirm that `Certification` has a documented rollback or correction process for critical state changes.
- Confirm that `Certification` has an owner responsible for policy, support and audit review.

# 42.18 Analytics implementation worksheet

**Core entities:** ReportDefinition, ReportRun, DashboardSnapshot, ExportAudit.

**Primary workflow:** Authorised aggregation, schedule, generate, export and audit.

**Permission examples:** `analytics.dashboard.read; analytics.export`.

### Required route behaviour

- Authenticate the request using the existing middleware.
- Resolve the actor from the authenticated request, not from request body identity fields.
- Validate route parameters, query parameters and request body.
- Apply permission checks before accessing protected data.
- Apply resource ownership, campus, department, cohort or assignment scope.
- Use a transaction for multi-record state changes.
- Write an audit event for sensitive changes.
- Return a stable response envelope.
- Paginate list endpoints.
- Return a safe error without exposing SQL, filesystem paths or secrets.

### Required service behaviour

- Keep business rules in the service layer.
- Define allowed status transitions.
- Reject invalid transitions with a conflict response.
- Make retryable operations idempotent.
- Preserve history rather than silently overwriting critical records.
- Validate referenced entities and their status.
- Keep all time comparisons server-side.
- Use the database transaction boundary for atomic operations.

### Required UI behaviour

- Display only API-authorised actions.
- Show loading, empty, error and permission-denied states.
- Validate fields before submission and validate again on the server.
- Confirm irreversible operations.
- Show the resulting reference number and status.
- Do not expose internal database IDs where a public reference is appropriate.
- Refresh data after successful mutations.
- Support keyboard navigation and mobile layouts.

### Required tests

- Valid operation by an authorised user.
- Unauthenticated request.
- Authenticated user without permission.
- Cross-campus or cross-department access.
- Cross-user record access.
- Invalid payload.
- Invalid state transition.
- Duplicate request.
- Concurrent update conflict.
- Audit event created.
- Sensitive fields excluded from response.
- Pagination boundary conditions.

### Module-specific acceptance notes

- Confirm that `Analytics` has one canonical API prefix and no duplicate router mounts.
- Confirm that `Analytics` reuses the existing Drizzle schema and repository conventions.
- Confirm that `Analytics` has a documented rollback or correction process for critical state changes.
- Confirm that `Analytics` has an owner responsible for policy, support and audit review.

# 42.19 Website CMS implementation worksheet

**Core entities:** CmsPage, CmsVersion, MediaAsset, Publication.

**Primary workflow:** Draft, review, schedule, publish, revise and archive.

**Permission examples:** `website.content.read; website.content.manage; website.content.publish`.

### Required route behaviour

- Authenticate the request using the existing middleware.
- Resolve the actor from the authenticated request, not from request body identity fields.
- Validate route parameters, query parameters and request body.
- Apply permission checks before accessing protected data.
- Apply resource ownership, campus, department, cohort or assignment scope.
- Use a transaction for multi-record state changes.
- Write an audit event for sensitive changes.
- Return a stable response envelope.
- Paginate list endpoints.
- Return a safe error without exposing SQL, filesystem paths or secrets.

### Required service behaviour

- Keep business rules in the service layer.
- Define allowed status transitions.
- Reject invalid transitions with a conflict response.
- Make retryable operations idempotent.
- Preserve history rather than silently overwriting critical records.
- Validate referenced entities and their status.
- Keep all time comparisons server-side.
- Use the database transaction boundary for atomic operations.

### Required UI behaviour

- Display only API-authorised actions.
- Show loading, empty, error and permission-denied states.
- Validate fields before submission and validate again on the server.
- Confirm irreversible operations.
- Show the resulting reference number and status.
- Do not expose internal database IDs where a public reference is appropriate.
- Refresh data after successful mutations.
- Support keyboard navigation and mobile layouts.

### Required tests

- Valid operation by an authorised user.
- Unauthenticated request.
- Authenticated user without permission.
- Cross-campus or cross-department access.
- Cross-user record access.
- Invalid payload.
- Invalid state transition.
- Duplicate request.
- Concurrent update conflict.
- Audit event created.
- Sensitive fields excluded from response.
- Pagination boundary conditions.

### Module-specific acceptance notes

- Confirm that `Website CMS` has one canonical API prefix and no duplicate router mounts.
- Confirm that `Website CMS` reuses the existing Drizzle schema and repository conventions.
- Confirm that `Website CMS` has a documented rollback or correction process for critical state changes.
- Confirm that `Website CMS` has an owner responsible for policy, support and audit review.

# 42.20 Platform implementation worksheet

**Core entities:** FeatureFlag, SystemSetting, Integration, SecurityPolicy, AuditLog.

**Primary workflow:** Configure, review, approve, deploy, monitor and audit.

**Permission examples:** `platform.settings.read; platform.settings.update; platform.integrations.manage`.

### Required route behaviour

- Authenticate the request using the existing middleware.
- Resolve the actor from the authenticated request, not from request body identity fields.
- Validate route parameters, query parameters and request body.
- Apply permission checks before accessing protected data.
- Apply resource ownership, campus, department, cohort or assignment scope.
- Use a transaction for multi-record state changes.
- Write an audit event for sensitive changes.
- Return a stable response envelope.
- Paginate list endpoints.
- Return a safe error without exposing SQL, filesystem paths or secrets.

### Required service behaviour

- Keep business rules in the service layer.
- Define allowed status transitions.
- Reject invalid transitions with a conflict response.
- Make retryable operations idempotent.
- Preserve history rather than silently overwriting critical records.
- Validate referenced entities and their status.
- Keep all time comparisons server-side.
- Use the database transaction boundary for atomic operations.

### Required UI behaviour

- Display only API-authorised actions.
- Show loading, empty, error and permission-denied states.
- Validate fields before submission and validate again on the server.
- Confirm irreversible operations.
- Show the resulting reference number and status.
- Do not expose internal database IDs where a public reference is appropriate.
- Refresh data after successful mutations.
- Support keyboard navigation and mobile layouts.

### Required tests

- Valid operation by an authorised user.
- Unauthenticated request.
- Authenticated user without permission.
- Cross-campus or cross-department access.
- Cross-user record access.
- Invalid payload.
- Invalid state transition.
- Duplicate request.
- Concurrent update conflict.
- Audit event created.
- Sensitive fields excluded from response.
- Pagination boundary conditions.

### Module-specific acceptance notes

- Confirm that `Platform` has one canonical API prefix and no duplicate router mounts.
- Confirm that `Platform` reuses the existing Drizzle schema and repository conventions.
- Confirm that `Platform` has a documented rollback or correction process for critical state changes.
- Confirm that `Platform` has an owner responsible for policy, support and audit review.

## 43. Extended workflow reference — Admissions

Workflow summary: Application status transitions; reviewer decisions; offer expiry; idempotent SIS conversion.

| Operation | Expected behaviour | Control |
|---|---|---|
| Create | Create a draft or pending record with actor attribution. | Permission + schema validation |
| Read | Return only records in the actor's permitted scope. | Ownership and organisational scope |
| Update | Update allowed fields while preserving history. | Field allowlist + version check |
| Submit | Move the record into the review workflow. | State transition + audit |
| Approve | Record the authorised reviewer and decision. | Segregation of duties |
| Reject | Require a reason and preserve submitted evidence. | Reason + audit |
| Cancel | Cancel only where the state machine allows it. | Cancellation policy |
| Export | Generate a scoped report or file. | Export permission + audit |

### Suggested endpoint set

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/admissions` | List scoped records |
| POST | `/api/admissions` | Create draft |
| GET | `/api/admissions/:id` | Read one scoped record |
| PATCH | `/api/admissions/:id` | Update allowed fields |
| POST | `/api/admissions/:id/submit` | Submit for review |
| POST | `/api/admissions/:id/approve` | Approve |
| POST | `/api/admissions/:id/reject` | Reject with reason |
| GET | `/api/admissions/:id/audit` | Read audit history |

### Data integrity rules

- Every record has a stable primary key and creation timestamp.
- Every sensitive write records the actor UID and action.
- Foreign keys are validated before state transitions.
- List endpoints use bounded pagination.
- Critical transitions run in database transactions.
- Duplicate requests use idempotency keys or unique constraints.
- Historical evidence is not silently deleted.
- Private fields are excluded from general-purpose API responses.
- Access is checked again when a resource is downloaded or exported.
- All background processing records success, failure and retry state.

## 43. Extended workflow reference — SIS

Workflow summary: Registration, approval, unit change, progression, deferment, transfer and completion.

| Operation | Expected behaviour | Control |
|---|---|---|
| Create | Create a draft or pending record with actor attribution. | Permission + schema validation |
| Read | Return only records in the actor's permitted scope. | Ownership and organisational scope |
| Update | Update allowed fields while preserving history. | Field allowlist + version check |
| Submit | Move the record into the review workflow. | State transition + audit |
| Approve | Record the authorised reviewer and decision. | Segregation of duties |
| Reject | Require a reason and preserve submitted evidence. | Reason + audit |
| Cancel | Cancel only where the state machine allows it. | Cancellation policy |
| Export | Generate a scoped report or file. | Export permission + audit |

### Suggested endpoint set

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/sis` | List scoped records |
| POST | `/api/sis` | Create draft |
| GET | `/api/sis/:id` | Read one scoped record |
| PATCH | `/api/sis/:id` | Update allowed fields |
| POST | `/api/sis/:id/submit` | Submit for review |
| POST | `/api/sis/:id/approve` | Approve |
| POST | `/api/sis/:id/reject` | Reject with reason |
| GET | `/api/sis/:id/audit` | Read audit history |

### Data integrity rules

- Every record has a stable primary key and creation timestamp.
- Every sensitive write records the actor UID and action.
- Foreign keys are validated before state transitions.
- List endpoints use bounded pagination.
- Critical transitions run in database transactions.
- Duplicate requests use idempotency keys or unique constraints.
- Historical evidence is not silently deleted.
- Private fields are excluded from general-purpose API responses.
- Access is checked again when a resource is downloaded or exported.
- All background processing records success, failure and retry state.

## 43. Extended workflow reference — Finance

Workflow summary: Invoice issue, payment initiation, provider confirmation, allocation, reconciliation and refund.

| Operation | Expected behaviour | Control |
|---|---|---|
| Create | Create a draft or pending record with actor attribution. | Permission + schema validation |
| Read | Return only records in the actor's permitted scope. | Ownership and organisational scope |
| Update | Update allowed fields while preserving history. | Field allowlist + version check |
| Submit | Move the record into the review workflow. | State transition + audit |
| Approve | Record the authorised reviewer and decision. | Segregation of duties |
| Reject | Require a reason and preserve submitted evidence. | Reason + audit |
| Cancel | Cancel only where the state machine allows it. | Cancellation policy |
| Export | Generate a scoped report or file. | Export permission + audit |

### Suggested endpoint set

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/finance` | List scoped records |
| POST | `/api/finance` | Create draft |
| GET | `/api/finance/:id` | Read one scoped record |
| PATCH | `/api/finance/:id` | Update allowed fields |
| POST | `/api/finance/:id/submit` | Submit for review |
| POST | `/api/finance/:id/approve` | Approve |
| POST | `/api/finance/:id/reject` | Reject with reason |
| GET | `/api/finance/:id/audit` | Read audit history |

### Data integrity rules

- Every record has a stable primary key and creation timestamp.
- Every sensitive write records the actor UID and action.
- Foreign keys are validated before state transitions.
- List endpoints use bounded pagination.
- Critical transitions run in database transactions.
- Duplicate requests use idempotency keys or unique constraints.
- Historical evidence is not silently deleted.
- Private fields are excluded from general-purpose API responses.
- Access is checked again when a resource is downloaded or exported.
- All background processing records success, failure and retry state.

## 43. Extended workflow reference — Teaching

Workflow summary: Assigned teaching, preparation, actual teaching record, assignment and feedback.

| Operation | Expected behaviour | Control |
|---|---|---|
| Create | Create a draft or pending record with actor attribution. | Permission + schema validation |
| Read | Return only records in the actor's permitted scope. | Ownership and organisational scope |
| Update | Update allowed fields while preserving history. | Field allowlist + version check |
| Submit | Move the record into the review workflow. | State transition + audit |
| Approve | Record the authorised reviewer and decision. | Segregation of duties |
| Reject | Require a reason and preserve submitted evidence. | Reason + audit |
| Cancel | Cancel only where the state machine allows it. | Cancellation policy |
| Export | Generate a scoped report or file. | Export permission + audit |

### Suggested endpoint set

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/teaching` | List scoped records |
| POST | `/api/teaching` | Create draft |
| GET | `/api/teaching/:id` | Read one scoped record |
| PATCH | `/api/teaching/:id` | Update allowed fields |
| POST | `/api/teaching/:id/submit` | Submit for review |
| POST | `/api/teaching/:id/approve` | Approve |
| POST | `/api/teaching/:id/reject` | Reject with reason |
| GET | `/api/teaching/:id/audit` | Read audit history |

### Data integrity rules

- Every record has a stable primary key and creation timestamp.
- Every sensitive write records the actor UID and action.
- Foreign keys are validated before state transitions.
- List endpoints use bounded pagination.
- Critical transitions run in database transactions.
- Duplicate requests use idempotency keys or unique constraints.
- Historical evidence is not silently deleted.
- Private fields are excluded from general-purpose API responses.
- Access is checked again when a resource is downloaded or exported.
- All background processing records success, failure and retry state.

## 43. Extended workflow reference — Attendance

Workflow summary: Session opening, capture, closure, explanation and correction.

| Operation | Expected behaviour | Control |
|---|---|---|
| Create | Create a draft or pending record with actor attribution. | Permission + schema validation |
| Read | Return only records in the actor's permitted scope. | Ownership and organisational scope |
| Update | Update allowed fields while preserving history. | Field allowlist + version check |
| Submit | Move the record into the review workflow. | State transition + audit |
| Approve | Record the authorised reviewer and decision. | Segregation of duties |
| Reject | Require a reason and preserve submitted evidence. | Reason + audit |
| Cancel | Cancel only where the state machine allows it. | Cancellation policy |
| Export | Generate a scoped report or file. | Export permission + audit |

### Suggested endpoint set

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/attendance` | List scoped records |
| POST | `/api/attendance` | Create draft |
| GET | `/api/attendance/:id` | Read one scoped record |
| PATCH | `/api/attendance/:id` | Update allowed fields |
| POST | `/api/attendance/:id/submit` | Submit for review |
| POST | `/api/attendance/:id/approve` | Approve |
| POST | `/api/attendance/:id/reject` | Reject with reason |
| GET | `/api/attendance/:id/audit` | Read audit history |

### Data integrity rules

- Every record has a stable primary key and creation timestamp.
- Every sensitive write records the actor UID and action.
- Foreign keys are validated before state transitions.
- List endpoints use bounded pagination.
- Critical transitions run in database transactions.
- Duplicate requests use idempotency keys or unique constraints.
- Historical evidence is not silently deleted.
- Private fields are excluded from general-purpose API responses.
- Access is checked again when a resource is downloaded or exported.
- All background processing records success, failure and retry state.

## 43. Extended workflow reference — LMS

Workflow summary: Publish, enrolment access, resource view, assignment submission and feedback.

| Operation | Expected behaviour | Control |
|---|---|---|
| Create | Create a draft or pending record with actor attribution. | Permission + schema validation |
| Read | Return only records in the actor's permitted scope. | Ownership and organisational scope |
| Update | Update allowed fields while preserving history. | Field allowlist + version check |
| Submit | Move the record into the review workflow. | State transition + audit |
| Approve | Record the authorised reviewer and decision. | Segregation of duties |
| Reject | Require a reason and preserve submitted evidence. | Reason + audit |
| Cancel | Cancel only where the state machine allows it. | Cancellation policy |
| Export | Generate a scoped report or file. | Export permission + audit |

### Suggested endpoint set

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/lms` | List scoped records |
| POST | `/api/lms` | Create draft |
| GET | `/api/lms/:id` | Read one scoped record |
| PATCH | `/api/lms/:id` | Update allowed fields |
| POST | `/api/lms/:id/submit` | Submit for review |
| POST | `/api/lms/:id/approve` | Approve |
| POST | `/api/lms/:id/reject` | Reject with reason |
| GET | `/api/lms/:id/audit` | Read audit history |

### Data integrity rules

- Every record has a stable primary key and creation timestamp.
- Every sensitive write records the actor UID and action.
- Foreign keys are validated before state transitions.
- List endpoints use bounded pagination.
- Critical transitions run in database transactions.
- Duplicate requests use idempotency keys or unique constraints.
- Historical evidence is not silently deleted.
- Private fields are excluded from general-purpose API responses.
- Access is checked again when a resource is downloaded or exported.
- All background processing records success, failure and retry state.

## 43. Extended workflow reference — Examinations

Workflow summary: Schedule, eligibility, check-in, attempt, marking, moderation and publication.

| Operation | Expected behaviour | Control |
|---|---|---|
| Create | Create a draft or pending record with actor attribution. | Permission + schema validation |
| Read | Return only records in the actor's permitted scope. | Ownership and organisational scope |
| Update | Update allowed fields while preserving history. | Field allowlist + version check |
| Submit | Move the record into the review workflow. | State transition + audit |
| Approve | Record the authorised reviewer and decision. | Segregation of duties |
| Reject | Require a reason and preserve submitted evidence. | Reason + audit |
| Cancel | Cancel only where the state machine allows it. | Cancellation policy |
| Export | Generate a scoped report or file. | Export permission + audit |

### Suggested endpoint set

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/examinations` | List scoped records |
| POST | `/api/examinations` | Create draft |
| GET | `/api/examinations/:id` | Read one scoped record |
| PATCH | `/api/examinations/:id` | Update allowed fields |
| POST | `/api/examinations/:id/submit` | Submit for review |
| POST | `/api/examinations/:id/approve` | Approve |
| POST | `/api/examinations/:id/reject` | Reject with reason |
| GET | `/api/examinations/:id/audit` | Read audit history |

### Data integrity rules

- Every record has a stable primary key and creation timestamp.
- Every sensitive write records the actor UID and action.
- Foreign keys are validated before state transitions.
- List endpoints use bounded pagination.
- Critical transitions run in database transactions.
- Duplicate requests use idempotency keys or unique constraints.
- Historical evidence is not silently deleted.
- Private fields are excluded from general-purpose API responses.
- Access is checked again when a resource is downloaded or exported.
- All background processing records success, failure and retry state.

## 43. Extended workflow reference — Documents

Workflow summary: Upload, classify, scan, review, version, share, download and archive.

| Operation | Expected behaviour | Control |
|---|---|---|
| Create | Create a draft or pending record with actor attribution. | Permission + schema validation |
| Read | Return only records in the actor's permitted scope. | Ownership and organisational scope |
| Update | Update allowed fields while preserving history. | Field allowlist + version check |
| Submit | Move the record into the review workflow. | State transition + audit |
| Approve | Record the authorised reviewer and decision. | Segregation of duties |
| Reject | Require a reason and preserve submitted evidence. | Reason + audit |
| Cancel | Cancel only where the state machine allows it. | Cancellation policy |
| Export | Generate a scoped report or file. | Export permission + audit |

### Suggested endpoint set

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/documents` | List scoped records |
| POST | `/api/documents` | Create draft |
| GET | `/api/documents/:id` | Read one scoped record |
| PATCH | `/api/documents/:id` | Update allowed fields |
| POST | `/api/documents/:id/submit` | Submit for review |
| POST | `/api/documents/:id/approve` | Approve |
| POST | `/api/documents/:id/reject` | Reject with reason |
| GET | `/api/documents/:id/audit` | Read audit history |

### Data integrity rules

- Every record has a stable primary key and creation timestamp.
- Every sensitive write records the actor UID and action.
- Foreign keys are validated before state transitions.
- List endpoints use bounded pagination.
- Critical transitions run in database transactions.
- Duplicate requests use idempotency keys or unique constraints.
- Historical evidence is not silently deleted.
- Private fields are excluded from general-purpose API responses.
- Access is checked again when a resource is downloaded or exported.
- All background processing records success, failure and retry state.

## 43. Extended workflow reference — HR

Workflow summary: Recruit, onboard, maintain records, leave, review, payroll input and exit.

| Operation | Expected behaviour | Control |
|---|---|---|
| Create | Create a draft or pending record with actor attribution. | Permission + schema validation |
| Read | Return only records in the actor's permitted scope. | Ownership and organisational scope |
| Update | Update allowed fields while preserving history. | Field allowlist + version check |
| Submit | Move the record into the review workflow. | State transition + audit |
| Approve | Record the authorised reviewer and decision. | Segregation of duties |
| Reject | Require a reason and preserve submitted evidence. | Reason + audit |
| Cancel | Cancel only where the state machine allows it. | Cancellation policy |
| Export | Generate a scoped report or file. | Export permission + audit |

### Suggested endpoint set

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/hr` | List scoped records |
| POST | `/api/hr` | Create draft |
| GET | `/api/hr/:id` | Read one scoped record |
| PATCH | `/api/hr/:id` | Update allowed fields |
| POST | `/api/hr/:id/submit` | Submit for review |
| POST | `/api/hr/:id/approve` | Approve |
| POST | `/api/hr/:id/reject` | Reject with reason |
| GET | `/api/hr/:id/audit` | Read audit history |

### Data integrity rules

- Every record has a stable primary key and creation timestamp.
- Every sensitive write records the actor UID and action.
- Foreign keys are validated before state transitions.
- List endpoints use bounded pagination.
- Critical transitions run in database transactions.
- Duplicate requests use idempotency keys or unique constraints.
- Historical evidence is not silently deleted.
- Private fields are excluded from general-purpose API responses.
- Access is checked again when a resource is downloaded or exported.
- All background processing records success, failure and retry state.

## 43. Extended workflow reference — Library

Workflow summary: Catalogue, circulate, renew, reserve, return and report.

| Operation | Expected behaviour | Control |
|---|---|---|
| Create | Create a draft or pending record with actor attribution. | Permission + schema validation |
| Read | Return only records in the actor's permitted scope. | Ownership and organisational scope |
| Update | Update allowed fields while preserving history. | Field allowlist + version check |
| Submit | Move the record into the review workflow. | State transition + audit |
| Approve | Record the authorised reviewer and decision. | Segregation of duties |
| Reject | Require a reason and preserve submitted evidence. | Reason + audit |
| Cancel | Cancel only where the state machine allows it. | Cancellation policy |
| Export | Generate a scoped report or file. | Export permission + audit |

### Suggested endpoint set

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/library` | List scoped records |
| POST | `/api/library` | Create draft |
| GET | `/api/library/:id` | Read one scoped record |
| PATCH | `/api/library/:id` | Update allowed fields |
| POST | `/api/library/:id/submit` | Submit for review |
| POST | `/api/library/:id/approve` | Approve |
| POST | `/api/library/:id/reject` | Reject with reason |
| GET | `/api/library/:id/audit` | Read audit history |

### Data integrity rules

- Every record has a stable primary key and creation timestamp.
- Every sensitive write records the actor UID and action.
- Foreign keys are validated before state transitions.
- List endpoints use bounded pagination.
- Critical transitions run in database transactions.
- Duplicate requests use idempotency keys or unique constraints.
- Historical evidence is not silently deleted.
- Private fields are excluded from general-purpose API responses.
- Access is checked again when a resource is downloaded or exported.
- All background processing records success, failure and retry state.

## 43. Extended workflow reference — Hostels

Workflow summary: Apply, waitlist, allocate, check in, inspect, maintain and check out.

| Operation | Expected behaviour | Control |
|---|---|---|
| Create | Create a draft or pending record with actor attribution. | Permission + schema validation |
| Read | Return only records in the actor's permitted scope. | Ownership and organisational scope |
| Update | Update allowed fields while preserving history. | Field allowlist + version check |
| Submit | Move the record into the review workflow. | State transition + audit |
| Approve | Record the authorised reviewer and decision. | Segregation of duties |
| Reject | Require a reason and preserve submitted evidence. | Reason + audit |
| Cancel | Cancel only where the state machine allows it. | Cancellation policy |
| Export | Generate a scoped report or file. | Export permission + audit |

### Suggested endpoint set

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/hostels` | List scoped records |
| POST | `/api/hostels` | Create draft |
| GET | `/api/hostels/:id` | Read one scoped record |
| PATCH | `/api/hostels/:id` | Update allowed fields |
| POST | `/api/hostels/:id/submit` | Submit for review |
| POST | `/api/hostels/:id/approve` | Approve |
| POST | `/api/hostels/:id/reject` | Reject with reason |
| GET | `/api/hostels/:id/audit` | Read audit history |

### Data integrity rules

- Every record has a stable primary key and creation timestamp.
- Every sensitive write records the actor UID and action.
- Foreign keys are validated before state transitions.
- List endpoints use bounded pagination.
- Critical transitions run in database transactions.
- Duplicate requests use idempotency keys or unique constraints.
- Historical evidence is not silently deleted.
- Private fields are excluded from general-purpose API responses.
- Access is checked again when a resource is downloaded or exported.
- All background processing records success, failure and retry state.

## 43. Extended workflow reference — Student Affairs

Workflow summary: Receive, triage, assign, support, follow up and resolve.

| Operation | Expected behaviour | Control |
|---|---|---|
| Create | Create a draft or pending record with actor attribution. | Permission + schema validation |
| Read | Return only records in the actor's permitted scope. | Ownership and organisational scope |
| Update | Update allowed fields while preserving history. | Field allowlist + version check |
| Submit | Move the record into the review workflow. | State transition + audit |
| Approve | Record the authorised reviewer and decision. | Segregation of duties |
| Reject | Require a reason and preserve submitted evidence. | Reason + audit |
| Cancel | Cancel only where the state machine allows it. | Cancellation policy |
| Export | Generate a scoped report or file. | Export permission + audit |

### Suggested endpoint set

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/student-affairs` | List scoped records |
| POST | `/api/student-affairs` | Create draft |
| GET | `/api/student-affairs/:id` | Read one scoped record |
| PATCH | `/api/student-affairs/:id` | Update allowed fields |
| POST | `/api/student-affairs/:id/submit` | Submit for review |
| POST | `/api/student-affairs/:id/approve` | Approve |
| POST | `/api/student-affairs/:id/reject` | Reject with reason |
| GET | `/api/student-affairs/:id/audit` | Read audit history |

### Data integrity rules

- Every record has a stable primary key and creation timestamp.
- Every sensitive write records the actor UID and action.
- Foreign keys are validated before state transitions.
- List endpoints use bounded pagination.
- Critical transitions run in database transactions.
- Duplicate requests use idempotency keys or unique constraints.
- Historical evidence is not silently deleted.
- Private fields are excluded from general-purpose API responses.
- Access is checked again when a resource is downloaded or exported.
- All background processing records success, failure and retry state.

## 43. Extended workflow reference — Tasks

Workflow summary: Create, assign, progress, block, submit for review, complete and escalate.

| Operation | Expected behaviour | Control |
|---|---|---|
| Create | Create a draft or pending record with actor attribution. | Permission + schema validation |
| Read | Return only records in the actor's permitted scope. | Ownership and organisational scope |
| Update | Update allowed fields while preserving history. | Field allowlist + version check |
| Submit | Move the record into the review workflow. | State transition + audit |
| Approve | Record the authorised reviewer and decision. | Segregation of duties |
| Reject | Require a reason and preserve submitted evidence. | Reason + audit |
| Cancel | Cancel only where the state machine allows it. | Cancellation policy |
| Export | Generate a scoped report or file. | Export permission + audit |

### Suggested endpoint set

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/tasks` | List scoped records |
| POST | `/api/tasks` | Create draft |
| GET | `/api/tasks/:id` | Read one scoped record |
| PATCH | `/api/tasks/:id` | Update allowed fields |
| POST | `/api/tasks/:id/submit` | Submit for review |
| POST | `/api/tasks/:id/approve` | Approve |
| POST | `/api/tasks/:id/reject` | Reject with reason |
| GET | `/api/tasks/:id/audit` | Read audit history |

### Data integrity rules

- Every record has a stable primary key and creation timestamp.
- Every sensitive write records the actor UID and action.
- Foreign keys are validated before state transitions.
- List endpoints use bounded pagination.
- Critical transitions run in database transactions.
- Duplicate requests use idempotency keys or unique constraints.
- Historical evidence is not silently deleted.
- Private fields are excluded from general-purpose API responses.
- Access is checked again when a resource is downloaded or exported.
- All background processing records success, failure and retry state.

## 43. Extended workflow reference — Quality

Workflow summary: Plan audit, capture finding, assign action, submit evidence and close.

| Operation | Expected behaviour | Control |
|---|---|---|
| Create | Create a draft or pending record with actor attribution. | Permission + schema validation |
| Read | Return only records in the actor's permitted scope. | Ownership and organisational scope |
| Update | Update allowed fields while preserving history. | Field allowlist + version check |
| Submit | Move the record into the review workflow. | State transition + audit |
| Approve | Record the authorised reviewer and decision. | Segregation of duties |
| Reject | Require a reason and preserve submitted evidence. | Reason + audit |
| Cancel | Cancel only where the state machine allows it. | Cancellation policy |
| Export | Generate a scoped report or file. | Export permission + audit |

### Suggested endpoint set

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/quality` | List scoped records |
| POST | `/api/quality` | Create draft |
| GET | `/api/quality/:id` | Read one scoped record |
| PATCH | `/api/quality/:id` | Update allowed fields |
| POST | `/api/quality/:id/submit` | Submit for review |
| POST | `/api/quality/:id/approve` | Approve |
| POST | `/api/quality/:id/reject` | Reject with reason |
| GET | `/api/quality/:id/audit` | Read audit history |

### Data integrity rules

- Every record has a stable primary key and creation timestamp.
- Every sensitive write records the actor UID and action.
- Foreign keys are validated before state transitions.
- List endpoints use bounded pagination.
- Critical transitions run in database transactions.
- Duplicate requests use idempotency keys or unique constraints.
- Historical evidence is not silently deleted.
- Private fields are excluded from general-purpose API responses.
- Access is checked again when a resource is downloaded or exported.
- All background processing records success, failure and retry state.

## 43. Extended workflow reference — IT Support

Workflow summary: Register asset, assign, support, maintain and retire.

| Operation | Expected behaviour | Control |
|---|---|---|
| Create | Create a draft or pending record with actor attribution. | Permission + schema validation |
| Read | Return only records in the actor's permitted scope. | Ownership and organisational scope |
| Update | Update allowed fields while preserving history. | Field allowlist + version check |
| Submit | Move the record into the review workflow. | State transition + audit |
| Approve | Record the authorised reviewer and decision. | Segregation of duties |
| Reject | Require a reason and preserve submitted evidence. | Reason + audit |
| Cancel | Cancel only where the state machine allows it. | Cancellation policy |
| Export | Generate a scoped report or file. | Export permission + audit |

### Suggested endpoint set

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/it-support` | List scoped records |
| POST | `/api/it-support` | Create draft |
| GET | `/api/it-support/:id` | Read one scoped record |
| PATCH | `/api/it-support/:id` | Update allowed fields |
| POST | `/api/it-support/:id/submit` | Submit for review |
| POST | `/api/it-support/:id/approve` | Approve |
| POST | `/api/it-support/:id/reject` | Reject with reason |
| GET | `/api/it-support/:id/audit` | Read audit history |

### Data integrity rules

- Every record has a stable primary key and creation timestamp.
- Every sensitive write records the actor UID and action.
- Foreign keys are validated before state transitions.
- List endpoints use bounded pagination.
- Critical transitions run in database transactions.
- Duplicate requests use idempotency keys or unique constraints.
- Historical evidence is not silently deleted.
- Private fields are excluded from general-purpose API responses.
- Access is checked again when a resource is downloaded or exported.
- All background processing records success, failure and retry state.

## 43. Extended workflow reference — Communications

Workflow summary: Draft, review, publish, target audience, deliver, retry and report.

| Operation | Expected behaviour | Control |
|---|---|---|
| Create | Create a draft or pending record with actor attribution. | Permission + schema validation |
| Read | Return only records in the actor's permitted scope. | Ownership and organisational scope |
| Update | Update allowed fields while preserving history. | Field allowlist + version check |
| Submit | Move the record into the review workflow. | State transition + audit |
| Approve | Record the authorised reviewer and decision. | Segregation of duties |
| Reject | Require a reason and preserve submitted evidence. | Reason + audit |
| Cancel | Cancel only where the state machine allows it. | Cancellation policy |
| Export | Generate a scoped report or file. | Export permission + audit |

### Suggested endpoint set

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/communications` | List scoped records |
| POST | `/api/communications` | Create draft |
| GET | `/api/communications/:id` | Read one scoped record |
| PATCH | `/api/communications/:id` | Update allowed fields |
| POST | `/api/communications/:id/submit` | Submit for review |
| POST | `/api/communications/:id/approve` | Approve |
| POST | `/api/communications/:id/reject` | Reject with reason |
| GET | `/api/communications/:id/audit` | Read audit history |

### Data integrity rules

- Every record has a stable primary key and creation timestamp.
- Every sensitive write records the actor UID and action.
- Foreign keys are validated before state transitions.
- List endpoints use bounded pagination.
- Critical transitions run in database transactions.
- Duplicate requests use idempotency keys or unique constraints.
- Historical evidence is not silently deleted.
- Private fields are excluded from general-purpose API responses.
- Access is checked again when a resource is downloaded or exported.
- All background processing records success, failure and retry state.

## 43. Extended workflow reference — Certification

Workflow summary: Register candidate, assess, moderate, issue, verify, revoke and replace.

| Operation | Expected behaviour | Control |
|---|---|---|
| Create | Create a draft or pending record with actor attribution. | Permission + schema validation |
| Read | Return only records in the actor's permitted scope. | Ownership and organisational scope |
| Update | Update allowed fields while preserving history. | Field allowlist + version check |
| Submit | Move the record into the review workflow. | State transition + audit |
| Approve | Record the authorised reviewer and decision. | Segregation of duties |
| Reject | Require a reason and preserve submitted evidence. | Reason + audit |
| Cancel | Cancel only where the state machine allows it. | Cancellation policy |
| Export | Generate a scoped report or file. | Export permission + audit |

### Suggested endpoint set

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/certification` | List scoped records |
| POST | `/api/certification` | Create draft |
| GET | `/api/certification/:id` | Read one scoped record |
| PATCH | `/api/certification/:id` | Update allowed fields |
| POST | `/api/certification/:id/submit` | Submit for review |
| POST | `/api/certification/:id/approve` | Approve |
| POST | `/api/certification/:id/reject` | Reject with reason |
| GET | `/api/certification/:id/audit` | Read audit history |

### Data integrity rules

- Every record has a stable primary key and creation timestamp.
- Every sensitive write records the actor UID and action.
- Foreign keys are validated before state transitions.
- List endpoints use bounded pagination.
- Critical transitions run in database transactions.
- Duplicate requests use idempotency keys or unique constraints.
- Historical evidence is not silently deleted.
- Private fields are excluded from general-purpose API responses.
- Access is checked again when a resource is downloaded or exported.
- All background processing records success, failure and retry state.

## 43. Extended workflow reference — Analytics

Workflow summary: Authorised aggregation, schedule, generate, export and audit.

| Operation | Expected behaviour | Control |
|---|---|---|
| Create | Create a draft or pending record with actor attribution. | Permission + schema validation |
| Read | Return only records in the actor's permitted scope. | Ownership and organisational scope |
| Update | Update allowed fields while preserving history. | Field allowlist + version check |
| Submit | Move the record into the review workflow. | State transition + audit |
| Approve | Record the authorised reviewer and decision. | Segregation of duties |
| Reject | Require a reason and preserve submitted evidence. | Reason + audit |
| Cancel | Cancel only where the state machine allows it. | Cancellation policy |
| Export | Generate a scoped report or file. | Export permission + audit |

### Suggested endpoint set

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/analytics` | List scoped records |
| POST | `/api/analytics` | Create draft |
| GET | `/api/analytics/:id` | Read one scoped record |
| PATCH | `/api/analytics/:id` | Update allowed fields |
| POST | `/api/analytics/:id/submit` | Submit for review |
| POST | `/api/analytics/:id/approve` | Approve |
| POST | `/api/analytics/:id/reject` | Reject with reason |
| GET | `/api/analytics/:id/audit` | Read audit history |

### Data integrity rules

- Every record has a stable primary key and creation timestamp.
- Every sensitive write records the actor UID and action.
- Foreign keys are validated before state transitions.
- List endpoints use bounded pagination.
- Critical transitions run in database transactions.
- Duplicate requests use idempotency keys or unique constraints.
- Historical evidence is not silently deleted.
- Private fields are excluded from general-purpose API responses.
- Access is checked again when a resource is downloaded or exported.
- All background processing records success, failure and retry state.

## 43. Extended workflow reference — Website CMS

Workflow summary: Draft, review, schedule, publish, revise and archive.

| Operation | Expected behaviour | Control |
|---|---|---|
| Create | Create a draft or pending record with actor attribution. | Permission + schema validation |
| Read | Return only records in the actor's permitted scope. | Ownership and organisational scope |
| Update | Update allowed fields while preserving history. | Field allowlist + version check |
| Submit | Move the record into the review workflow. | State transition + audit |
| Approve | Record the authorised reviewer and decision. | Segregation of duties |
| Reject | Require a reason and preserve submitted evidence. | Reason + audit |
| Cancel | Cancel only where the state machine allows it. | Cancellation policy |
| Export | Generate a scoped report or file. | Export permission + audit |

### Suggested endpoint set

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/website-cms` | List scoped records |
| POST | `/api/website-cms` | Create draft |
| GET | `/api/website-cms/:id` | Read one scoped record |
| PATCH | `/api/website-cms/:id` | Update allowed fields |
| POST | `/api/website-cms/:id/submit` | Submit for review |
| POST | `/api/website-cms/:id/approve` | Approve |
| POST | `/api/website-cms/:id/reject` | Reject with reason |
| GET | `/api/website-cms/:id/audit` | Read audit history |

### Data integrity rules

- Every record has a stable primary key and creation timestamp.
- Every sensitive write records the actor UID and action.
- Foreign keys are validated before state transitions.
- List endpoints use bounded pagination.
- Critical transitions run in database transactions.
- Duplicate requests use idempotency keys or unique constraints.
- Historical evidence is not silently deleted.
- Private fields are excluded from general-purpose API responses.
- Access is checked again when a resource is downloaded or exported.
- All background processing records success, failure and retry state.

## 43. Extended workflow reference — Platform

Workflow summary: Configure, review, approve, deploy, monitor and audit.

| Operation | Expected behaviour | Control |
|---|---|---|
| Create | Create a draft or pending record with actor attribution. | Permission + schema validation |
| Read | Return only records in the actor's permitted scope. | Ownership and organisational scope |
| Update | Update allowed fields while preserving history. | Field allowlist + version check |
| Submit | Move the record into the review workflow. | State transition + audit |
| Approve | Record the authorised reviewer and decision. | Segregation of duties |
| Reject | Require a reason and preserve submitted evidence. | Reason + audit |
| Cancel | Cancel only where the state machine allows it. | Cancellation policy |
| Export | Generate a scoped report or file. | Export permission + audit |

### Suggested endpoint set

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/platform` | List scoped records |
| POST | `/api/platform` | Create draft |
| GET | `/api/platform/:id` | Read one scoped record |
| PATCH | `/api/platform/:id` | Update allowed fields |
| POST | `/api/platform/:id/submit` | Submit for review |
| POST | `/api/platform/:id/approve` | Approve |
| POST | `/api/platform/:id/reject` | Reject with reason |
| GET | `/api/platform/:id/audit` | Read audit history |

### Data integrity rules

- Every record has a stable primary key and creation timestamp.
- Every sensitive write records the actor UID and action.
- Foreign keys are validated before state transitions.
- List endpoints use bounded pagination.
- Critical transitions run in database transactions.
- Duplicate requests use idempotency keys or unique constraints.
- Historical evidence is not silently deleted.
- Private fields are excluded from general-purpose API responses.
- Access is checked again when a resource is downloaded or exported.
- All background processing records success, failure and retry state.


---

# 44. Cross-module event catalogue

| Event key | Trigger | Typical recipients | Required audit |
|---|---|---|---|
| `ADMISSION_SUBMITTED` | Applicant submits application | Admissions queue | Applicant, application ID |
| `ADMISSION_DOCUMENT_MISSING` | Required evidence missing | Applicant, admissions | Missing document codes |
| `ADMISSION_OFFER_ISSUED` | Offer issued | Applicant | Offer reference and expiry |
| `STUDENT_CONVERTED` | Accepted applicant converted | Registrar, student | Application and student references |
| `REGISTRATION_SUBMITTED` | Student submits units | HOD/Registrar | Term and unit references |
| `REGISTRATION_RETURNED` | Reviewer returns request | Student | Reason |
| `REGISTRATION_APPROVED` | Registration approved | Student, lecturer workflows | Approver |
| `PAYMENT_CONFIRMED` | Provider payment verified | Finance, student | Provider transaction reference |
| `PAYMENT_UNALLOCATED` | Confirmed payment lacks allocation | Finance queue | Amount and reference |
| `PAYMENT_ALLOCATED` | Payment allocated | Student, finance | Invoice/payment references |
| `ATTENDANCE_ABSENT` | Student marked absent | Student, lecturer | Session and student |
| `ABSENCE_EXPLANATION_SUBMITTED` | Student submits explanation | Lecturer/HOD | Document references |
| `ABSENCE_ESCALATED` | SLA breached | HOD/Principal summary | Escalation reason |
| `ASSIGNMENT_PUBLISHED` | Lecturer publishes assignment | Enrolled students | Assignment and due date |
| `SUBMISSION_RECEIVED` | Student submits work | Lecturer | Submission reference |
| `EXAM_SESSION_OPENED` | Supervisor opens session | Candidates, invigilators | Session ID |
| `EXAM_INCIDENT_REPORTED` | Invigilator reports incident | Examination officer | Incident ID |
| `EXAM_ATTEMPT_SUBMITTED` | Candidate submits attempt | Examination workflow | Attempt reference |
| `MARKING_COMPLETED` | Marking submitted | Moderator | Marking version |
| `RESULT_APPROVED` | Result approved | Registrar/exam team | Approver |
| `RESULT_PUBLISHED` | Result released | Student | Publication batch |
| `DOCUMENT_APPROVAL_REQUIRED` | Document submitted | Assigned reviewer | Document ID |
| `DOCUMENT_APPROVED` | Reviewer approves | Owner/requester | Reviewer |
| `TASK_OVERDUE` | Due date exceeded | Assignee/supervisor | Task and escalation |
| `REFERRAL_ASSIGNED` | Referral assigned | Authorised support owner | Scope and assignment |
| `REFERRAL_FOLLOWUP_DUE` | Follow-up date reached | Assigned officer | Follow-up ID |
| `CERTIFICATE_ISSUED` | Certificate issued | Graduate | Certificate ID |
| `CERTIFICATE_REVOKED` | Certificate revoked | Authorised parties | Reason and approver |
| `STAFF_LEAVE_SUBMITTED` | Leave request submitted | Supervisor/HR | Request ID |
| `STAFF_LEAVE_DECIDED` | Leave request approved/rejected | Staff member | Decision |
| `SUPPORT_TICKET_ASSIGNED` | Ticket assigned | Technician/requester | Assignment |
| `QUALITY_FINDING_OPENED` | Audit finding recorded | Action owner | Finding |
| `QUALITY_ACTION_OVERDUE` | Corrective action overdue | QA/HOD | Action and deadline |

---

# 45. Data retention and lifecycle policy

Retention must be approved by institutional policy and applicable law. This document does not prescribe a legal retention period.

For each data class, define:
- business owner;
- purpose;
- lawful basis and notice;
- access roles;
- retention period;
- archive rules;
- deletion or anonymisation method;
- legal hold behaviour;
- backup expiry;
- export policy;
- breach response.

Data classes include:
- student identity;
- academic records;
- financial records;
- attendance;
- examination attempts;
- staff employment records;
- recruitment records;
- welfare and counselling;
- security logs;
- uploaded documents;
- website enquiries;
- alumni information.

Do not delete academic or financial history merely to remove a record from an active dashboard. Use archival and correction workflows.

---

# 46. Backup and disaster recovery

Required controls:
1. Automated PostgreSQL backups.
2. Encrypted backup storage.
3. Restricted backup access.
4. Document storage backup.
5. Backup integrity checks.
6. Scheduled restore tests.
7. Defined recovery point objective (RPO).
8. Defined recovery time objective (RTO).
9. Incident communication plan.
10. Record of restore drills.

A backup is not proven until it has been restored successfully in a controlled environment.

---

# 47. Accessibility and usability

- All inputs have labels.
- All buttons have accessible names.
- Keyboard navigation reaches every interactive control.
- Focus indicators are visible.
- Errors are associated with fields.
- Colour is not the only signal for status.
- Tables have headers.
- Dialogs trap and restore focus correctly.
- Text contrast meets the institution's adopted accessibility standard.
- Motion can be reduced.
- Responsive layout supports small screens.
- Uploaded learning resources can be identified by type and size.
- Assessment accommodations are configurable and auditable.

---

# 48. End-to-end user journeys

## 48.1 New student journey

1. Applicant opens public admissions page.
2. Applicant creates application draft.
3. Applicant completes personal and academic details.
4. Applicant uploads required evidence.
5. Applicant submits application.
6. Admissions verifies evidence.
7. Academic reviewer records decision.
8. Offer is issued.
9. Applicant accepts offer.
10. Registrar converts application to student.
11. System assigns registration number.
12. Student activates account.
13. Student completes profile and security steps.
14. Student views invoice and pays through approved channel.
15. Finance verifies and allocates payment.
16. Student submits academic registration.
17. Registrar approves registration.
18. Student sees timetable and learning spaces.
19. Lecturer records attendance and teaching.
20. Student submits assessments.
21. Examination team approves and publishes results.
22. Student requests transcript or completion audit.

## 48.2 Lecturer teaching journey

1. Lecturer signs in.
2. System loads assigned units and timetable.
3. Lecturer reviews scheme of work.
4. Lecturer prepares lesson plan.
5. Lecturer opens class attendance session.
6. Lecturer records attendance.
7. Lecturer records actual topic taught.
8. Student submits absence explanation where applicable.
9. Lecturer reviews assignment submissions.
10. Lecturer marks and gives feedback.
11. Lecturer raises academic referral where required.
12. HOD reviews departmental teaching coverage.
13. Principal sees authorised summary indicators.

## 48.3 Examination journey

1. Examination officer creates session.
2. Candidate eligibility is validated.
3. Invigilators are assigned.
4. Session readiness checks are completed.
5. Candidate checks in.
6. Candidate starts attempt.
7. Answers autosave to server.
8. Candidate submits or session expires.
9. Objective questions are auto-marked.
10. Subjective/practical work is assigned to markers.
11. Marker submits marks and evidence.
12. Moderator reviews selected or required scripts.
13. Authorised officer approves results.
14. Registrar/exam officer publishes results.
15. Student views released result.
16. Appeals are handled through a separate workflow.

## 48.4 Parent journey

1. Parent creates account or accepts invitation.
2. Relationship is verified.
3. Student/guardian consent is recorded.
4. Parent sees only permitted student information.
5. Parent receives permitted notices.
6. Parent submits an authorised request.
7. Student or institution can revoke consent.
8. Parent access is immediately recalculated.

---

# 49. Risk register

| Risk | Impact | Control |
|---|---|---|
| Frontend-only permission checks | Data breach | Server-side permission and resource scope |
| Parent relationship spoofing | Student privacy breach | Verified relationship and consent |
| Duplicate payment callback | Incorrect balances | Idempotency and unique provider reference |
| Silent mark changes | Academic integrity breach | Versioning, moderation and audit |
| Public document storage | Confidentiality breach | Private storage and authorised download |
| Overprivileged Super Admin | Excessive data exposure | Platform-only default permission set |
| Duplicate student conversion | Duplicate records | Transaction and unique application reference |
| Lost exam connection | Candidate disadvantage | Autosave and tested recovery workflow |
| Unreviewed AI marks | Incorrect result | Mandatory human approval policy |
| Untracked attendance correction | Integrity issue | Correction request and audit |
| Unbounded report export | Data exfiltration | Export permission, limits and audit |
| Unverified certificates | Fraud | Signed/verified certificate references |
| Failed backup restore | Extended outage | Scheduled restore drills |

---

# 50. Final handover checklist

- [ ] Repository baseline and active branch confirmed.
- [ ] Existing schema reviewed before adding tables.
- [ ] Existing permission catalogue reviewed before adding keys.
- [ ] Existing route modules reviewed before adding routers.
- [ ] Existing frontend routes reviewed before adding pages.
- [ ] Every portal has role-specific landing and navigation.
- [ ] Super Admin remains platform-scoped.
- [ ] Student access is owner-scoped.
- [ ] Parent access is consent-scoped.
- [ ] All sensitive routes are permission-checked.
- [ ] Every major workflow has a state machine.
- [ ] Every critical transition is audited.
- [ ] Finance is idempotent and reconciled.
- [ ] Exam results require the configured approvals.
- [ ] Document uploads and downloads are protected.
- [ ] Migrations are tested against a disposable database.
- [ ] TypeScript checks pass.
- [ ] Existing tests pass.
- [ ] New tests pass.
- [ ] Build passes.
- [ ] Production secrets are configured outside source control.
- [ ] Backup restore has been tested.
- [ ] Manual acceptance has been recorded.

**End of master implementation document.**

# 51. Role-to-module access planning matrix

| Role | Primary modules | Typical authority | Restricted by default |
|---|---|---|---|
| Super Admin | Platform, identity, integrations, security, health | Configure platform and security policy | Student counselling, HR case files, finance transactions, academic marks |
| Admin | Users, campus operations, events, reports | Operational administration | Payroll, marks, refund approval |
| Principal | Institutional dashboards, approvals, quality | Leadership oversight and delegated approvals | Raw confidential case notes |
| Deputy Principal | Academic operations, timetables, escalations | Delegated oversight | Unassigned departments |
| Academic Dean | Programmes, curriculum, progression | Academic policy and academic approvals | Finance ledger, HR payroll |
| Registrar | Admissions, SIS, registration, transcripts | Student record lifecycle | Payment reversal |
| Finance Officer | Fees, invoices, payments, reconciliation | Finance processing within assigned authority | Academic marks, HR case files |
| HR Officer | Staff, recruitment, leave, payroll workflows | HR operations | Student records |
| HOD | Department, staff workload, teaching quality | Department-level review | Other departments |
| Lecturer | Assigned units, attendance, assignments, teaching | Assigned class teaching and assessment | Unassigned classes |
| Examinations Officer | Exam sessions, candidates, moderation | Examination operations | Unapproved result release |
| Invigilator | Assigned exam sessions | Session monitoring and incident reporting | Question bank editing, marks |
| Admissions Officer | Applications, documents, offers | Admissions review | Unrelated student financial history |
| Librarian | Catalogue, circulation, digital library | Library operations | Unrelated student records |
| IT Support | Devices, tickets, technical incidents | Technical operations | Passwords, private academic/finance data |
| Student Affairs | Activities, authorised referrals | Student support coordination | Restricted counselling notes unless assigned |
| Quality Assurance | Audits, findings, evidence | Quality review | Unrelated sensitive records |
| Hostel Officer | Hostels, rooms, allocations | Accommodation operations | Counselling and unrelated finance |
| Student | Own SIS, fees, learning, exams, documents | Self-service | Other students |
| Parent | Consent-authorised linked learner views | Guardian support | Confidential student data and revoked scope |
| Alumni | Own alumni profile, events, certificate requests | Alumni self-service | Current student records |
| Partner | Explicitly shared records | Agreement-defined access | Internal institutional data |
| Guest | Public website, catalogue, public events | Public access | All protected records |

# 52. Security test scenario catalogue

1. Student A requests Student B's profile by changing a URL ID: deny and audit.
2. Parent requests a student after consent revocation: deny immediately.
3. Lecturer requests attendance for an unassigned class: deny.
4. HOD requests department data outside assigned department: deny.
5. Finance officer attempts to modify examination marks: deny.
6. Exam officer attempts to publish results before moderation: conflict and deny.
7. Super Admin attempts to open counselling notes without explicit assignment: deny.
8. Guest requests a private document download: deny.
9. Expired session attempts a payment allocation: deny.
10. Repeated M-Pesa callback arrives with the same provider reference: process once.
11. Admission conversion is retried after network timeout: return existing conversion result.
12. Two staff approve the same refund concurrently: only one valid state transition.
13. Student submits an absence explanation for another student: deny.
14. User uploads a file with executable content and misleading extension: reject/quarantine.
15. User attempts path traversal in download identifier: reject.
16. User exports more records than the configured limit: reject or queue controlled export.
17. User submits invalid status transition: return conflict.
18. Role is revoked while a session is active: recalculate access or revoke session according to policy.
19. Campus assignment is removed: deny subsequent campus-scoped requests.
20. Audit writer fails during a critical transaction: follow the institution's fail-closed policy for that operation.

# 53. Cross-functional implementation notes

## Identity and access

This workstream contains 21 planned capabilities. Each capability must have an owner, permission key, API contract, data model, UI state, audit policy and acceptance test.

For every feature in this workstream:
- [ ] Confirm whether equivalent functionality already exists in the uploaded source.
- [ ] Identify the authoritative database table or service.
- [ ] Define actor, owner and scope rules.
- [ ] Define allowed status transitions.
- [ ] Define notifications and escalation events.
- [ ] Define document/evidence requirements.
- [ ] Define report and export rules.
- [ ] Add positive and negative tests.

## Admissions

This workstream contains 20 planned capabilities. Each capability must have an owner, permission key, API contract, data model, UI state, audit policy and acceptance test.

For every feature in this workstream:
- [ ] Confirm whether equivalent functionality already exists in the uploaded source.
- [ ] Identify the authoritative database table or service.
- [ ] Define actor, owner and scope rules.
- [ ] Define allowed status transitions.
- [ ] Define notifications and escalation events.
- [ ] Define document/evidence requirements.
- [ ] Define report and export rules.
- [ ] Add positive and negative tests.

## Student information

This workstream contains 25 planned capabilities. Each capability must have an owner, permission key, API contract, data model, UI state, audit policy and acceptance test.

For every feature in this workstream:
- [ ] Confirm whether equivalent functionality already exists in the uploaded source.
- [ ] Identify the authoritative database table or service.
- [ ] Define actor, owner and scope rules.
- [ ] Define allowed status transitions.
- [ ] Define notifications and escalation events.
- [ ] Define document/evidence requirements.
- [ ] Define report and export rules.
- [ ] Add positive and negative tests.

## Finance

This workstream contains 25 planned capabilities. Each capability must have an owner, permission key, API contract, data model, UI state, audit policy and acceptance test.

For every feature in this workstream:
- [ ] Confirm whether equivalent functionality already exists in the uploaded source.
- [ ] Identify the authoritative database table or service.
- [ ] Define actor, owner and scope rules.
- [ ] Define allowed status transitions.
- [ ] Define notifications and escalation events.
- [ ] Define document/evidence requirements.
- [ ] Define report and export rules.
- [ ] Add positive and negative tests.

## Teaching and learning

This workstream contains 21 planned capabilities. Each capability must have an owner, permission key, API contract, data model, UI state, audit policy and acceptance test.

For every feature in this workstream:
- [ ] Confirm whether equivalent functionality already exists in the uploaded source.
- [ ] Identify the authoritative database table or service.
- [ ] Define actor, owner and scope rules.
- [ ] Define allowed status transitions.
- [ ] Define notifications and escalation events.
- [ ] Define document/evidence requirements.
- [ ] Define report and export rules.
- [ ] Add positive and negative tests.

## Examinations

This workstream contains 27 planned capabilities. Each capability must have an owner, permission key, API contract, data model, UI state, audit policy and acceptance test.

For every feature in this workstream:
- [ ] Confirm whether equivalent functionality already exists in the uploaded source.
- [ ] Identify the authoritative database table or service.
- [ ] Define actor, owner and scope rules.
- [ ] Define allowed status transitions.
- [ ] Define notifications and escalation events.
- [ ] Define document/evidence requirements.
- [ ] Define report and export rules.
- [ ] Add positive and negative tests.

## Documents

This workstream contains 24 planned capabilities. Each capability must have an owner, permission key, API contract, data model, UI state, audit policy and acceptance test.

For every feature in this workstream:
- [ ] Confirm whether equivalent functionality already exists in the uploaded source.
- [ ] Identify the authoritative database table or service.
- [ ] Define actor, owner and scope rules.
- [ ] Define allowed status transitions.
- [ ] Define notifications and escalation events.
- [ ] Define document/evidence requirements.
- [ ] Define report and export rules.
- [ ] Add positive and negative tests.

## Human resources

This workstream contains 20 planned capabilities. Each capability must have an owner, permission key, API contract, data model, UI state, audit policy and acceptance test.

For every feature in this workstream:
- [ ] Confirm whether equivalent functionality already exists in the uploaded source.
- [ ] Identify the authoritative database table or service.
- [ ] Define actor, owner and scope rules.
- [ ] Define allowed status transitions.
- [ ] Define notifications and escalation events.
- [ ] Define document/evidence requirements.
- [ ] Define report and export rules.
- [ ] Add positive and negative tests.

## Library

This workstream contains 16 planned capabilities. Each capability must have an owner, permission key, API contract, data model, UI state, audit policy and acceptance test.

For every feature in this workstream:
- [ ] Confirm whether equivalent functionality already exists in the uploaded source.
- [ ] Identify the authoritative database table or service.
- [ ] Define actor, owner and scope rules.
- [ ] Define allowed status transitions.
- [ ] Define notifications and escalation events.
- [ ] Define document/evidence requirements.
- [ ] Define report and export rules.
- [ ] Add positive and negative tests.

## Campus and welfare

This workstream contains 20 planned capabilities. Each capability must have an owner, permission key, API contract, data model, UI state, audit policy and acceptance test.

For every feature in this workstream:
- [ ] Confirm whether equivalent functionality already exists in the uploaded source.
- [ ] Identify the authoritative database table or service.
- [ ] Define actor, owner and scope rules.
- [ ] Define allowed status transitions.
- [ ] Define notifications and escalation events.
- [ ] Define document/evidence requirements.
- [ ] Define report and export rules.
- [ ] Add positive and negative tests.

## Operations and quality

This workstream contains 26 planned capabilities. Each capability must have an owner, permission key, API contract, data model, UI state, audit policy and acceptance test.

For every feature in this workstream:
- [ ] Confirm whether equivalent functionality already exists in the uploaded source.
- [ ] Identify the authoritative database table or service.
- [ ] Define actor, owner and scope rules.
- [ ] Define allowed status transitions.
- [ ] Define notifications and escalation events.
- [ ] Define document/evidence requirements.
- [ ] Define report and export rules.
- [ ] Add positive and negative tests.

## Communication and website

This workstream contains 20 planned capabilities. Each capability must have an owner, permission key, API contract, data model, UI state, audit policy and acceptance test.

For every feature in this workstream:
- [ ] Confirm whether equivalent functionality already exists in the uploaded source.
- [ ] Identify the authoritative database table or service.
- [ ] Define actor, owner and scope rules.
- [ ] Define allowed status transitions.
- [ ] Define notifications and escalation events.
- [ ] Define document/evidence requirements.
- [ ] Define report and export rules.
- [ ] Add positive and negative tests.

## Certification and analytics

This workstream contains 20 planned capabilities. Each capability must have an owner, permission key, API contract, data model, UI state, audit policy and acceptance test.

For every feature in this workstream:
- [ ] Confirm whether equivalent functionality already exists in the uploaded source.
- [ ] Identify the authoritative database table or service.
- [ ] Define actor, owner and scope rules.
- [ ] Define allowed status transitions.
- [ ] Define notifications and escalation events.
- [ ] Define document/evidence requirements.
- [ ] Define report and export rules.
- [ ] Add positive and negative tests.


# 54. Domain glossary

| Term | Meaning |
|---|---|
| Actor | Authenticated user or system identity performing an operation |
| Owner | Person or organisational entity that owns a resource |
| Scope | Set of campuses, departments, classes, students or resources an actor may access |
| Permission | Named authorisation to perform an action |
| Role | Named job or user category that receives a set of permissions |
| Delegation | Time-limited authority granted by an authorised person |
| Consent | Recorded permission for a defined data access or communication purpose |
| Idempotency | Property that repeated identical requests do not create duplicate effects |
| Moderation | Independent review of marks or decisions |
| Reconciliation | Comparison of institutional ledger records with provider/bank records |
| Evidence | Document or structured data supporting a workflow decision |
| Retention | Approved period for keeping a data class |
| Publication | Making approved content or results visible to intended recipients |
| Correction | Audited change to an existing record |
| Archive | Retaining a record outside normal active workflows |
| RPO | Maximum acceptable data loss measured in time |
| RTO | Target time to restore a service after disruption |

# 55. Architecture decision records

## ADR-001: Keep Drizzle and PostgreSQL

**Decision:** Continue using the existing Drizzle ORM and PostgreSQL architecture.

**Reason:** The uploaded project already has a large Drizzle schema and existing services. Introducing Prisma or a second database access layer would create duplicated migrations, competing models and operational complexity.

## ADR-002: Keep Express route modules

**Decision:** Extend the existing Express route modules and mount them through `server.ts`.

**Reason:** The server already composes multiple domain routers. New routers must be mounted once and tested.

## ADR-003: One identity system, multiple role-aware portals

**Decision:** Use one authentication/session foundation and role-aware portal destinations.

**Reason:** Separate logins create duplicated identities and inconsistent security controls.

## ADR-004: Server-authoritative permissions

**Decision:** Enforce access at API and resource level.

**Reason:** Frontend route hiding is not an access control boundary.

## ADR-005: Human approval for consequential AI assessment decisions

**Decision:** AI suggestions do not independently publish final examination results.

**Reason:** Academic decisions require accountability, review and an auditable final decision.

## ADR-006: Central document service

**Decision:** Domain modules reference centrally managed document IDs rather than implementing independent upload stores.

**Reason:** Central controls enable classification, versioning, scanning, retention, permissions and audit.

## ADR-007: Financial event idempotency

**Decision:** Payment provider callbacks are processed idempotently.

**Reason:** Provider retries and network failures must not duplicate payments or receipts.

---

# 56. Suggested next coding slices

1. Audit `src/config/roleDutyCatalog.ts`, `server/modules/staff/staff.permissions.ts` and `server/modules/portal/capabilities.routes.ts`.
2. Reconcile role identifiers and permission keys without changing established identifiers.
3. Implement missing server-side permission tests.
4. Complete role-aware portal navigation using the existing capability response.
5. Complete student/guardian ownership and consent tests.
6. Audit admissions conversion and SIS registration transactions.
7. Audit finance callback idempotency and payment allocation.
8. Complete teaching record-of-work and absence explanation workflow.
9. Complete exam result moderation and publication gates.
10. Complete central document classification and download controls.
11. Implement task/referral workflows if they are not present on the active branch.
12. Complete remaining modules in small tested slices.

The next slice must be selected from the actual active branch and current test results, not from this planning document alone.
