# HI-TECH College Workflow Automation & Task Management Engine

This patch adds a configurable institutional workflow engine to the uploaded `HIGHTECH-main` source tree. It reuses the existing React/Vite, Express, Drizzle ORM and PostgreSQL stack. It does not add another database, authentication provider or task system.

## Included

- Workflow definition and versioned stage configuration.
- 250 built-in workflow templates across admissions, registration, academic operations, teaching, attendance, examinations, marking, moderation, certification, finance, payments, refunds, HR, leave, recruitment, procurement, inventory, ICT, assets, library, hostel, welfare, events, quality assurance and website content.
- Workflow instance submission and lifecycle tracking.
- Task assignment by active user role and campus/department scope.
- ANY, ALL and QUORUM approval modes.
- Approval, rejection, request-changes, comment, reassignment and escalation actions.
- Self-approval prevention for maker-checker operations.
- Role permission checks and campus/department visibility filtering.
- Temporary permission delegation with expiry and revocation.
- Overdue task processing service method.
- Workflow action and audit history.
- Staff workflow inbox and request dashboard.
- SQL migration and validation/policy tests.

## Files

- `server/modules/workflows/` — workflow types, validation, policy, service, routes and template catalogue.
- `src/db/schema.ts` — integrated Drizzle table definitions.
- `server/modules/staff/staff.permissions.ts` — canonical workflow permissions and selected role grants.
- `server.ts` — API route registration.
- `src/modules/workflows/WorkflowAutomationPage.tsx` — staff UI.
- `src/modules/staff/StaffDashboardRouter.tsx` — dashboard route.
- `src/config/staff-navigation.ts` — permission-filtered navigation entry.
- `migrations/20261203_workflow_automation.sql` — PostgreSQL migration.
- `tests/` — unit tests.

## Apply

1. Back up the repository and create a feature branch.
2. Copy the patch files into the repository, preserving paths. Files such as `server.ts`, `src/db/schema.ts`, `src/config/staff-navigation.ts`, `src/modules/staff/StaffDashboardRouter.tsx` and `server/modules/staff/staff.permissions.ts` are complete updated versions from the uploaded archive; compare/merge them rather than blindly overwriting any newer local work.
3. Apply `migrations/20261203_workflow_automation.sql` to the configured PostgreSQL database.
4. Ensure the staff role records have the new permissions. The updated `ROLE_TO_STAFF_PERMISSIONS` mapping grants baseline workflow inbox access to staff and broader definition/report/delegation grants to selected management roles. Review actual local custom roles before deployment.
5. Start the application and sign in as an administrator with `workflow.definitions.manage`.
6. Call `POST /api/workflows/templates/install` once to install 250 workflow templates as DRAFT definitions.
7. Review each template's stages, assigned roles, stage permissions, campus and department policy. Activate only the templates that match the institution's approved delegation matrix.
8. Open `/staff/workflows` from the staff navigation.
9. Run `npm test` and `npm run lint`; resolve any project-specific compiler/test failures before deployment.

## API

- `GET /api/workflows/permissions`
- `GET /api/workflows/definitions`
- `POST /api/workflows/definitions`
- `POST /api/workflows/templates/install`
- `POST /api/workflows/definitions/:id/activate`
- `GET /api/workflows/instances`
- `POST /api/workflows/instances`
- `GET /api/workflows/instances/:publicId`
- `POST /api/workflows/instances/:publicId/cancel`
- `POST /api/workflows/instances/:publicId/resubmit`
- `GET /api/workflows/tasks/mine`
- `POST /api/workflows/tasks/:taskPublicId/actions`
- `POST /api/workflows/delegations`
- `DELETE /api/workflows/delegations/:id`
- `GET /api/workflows/reports/summary`
- `GET /api/workflows/audit?publicId=WF-...`
- `GET /api/workflows/scheduler/status` — overdue scheduler state and last run (needs `workflow.definitions.manage` and `workflow.tasks.escalate`)
- `POST /api/workflows/scheduler/run` — run one overdue sweep now (same permissions)

## Security and deployment notes

- Every API route requires the existing staff authentication middleware.
- Task actions require both `workflow.tasks.act`, the stage's required permission, and direct task assignment.
- Record visibility is restricted to initiators, assignees, watchers, authorised department viewers or users with explicit all-scope permission.
- Cross-campus records are hidden unless the actor has the all-scope grant.
- Initiators cannot approve their own request.
- Rejections and change requests require a meaningful comment.
- Delegation can only include permissions the delegator currently holds; date range and target account are validated.
- Templates install as DRAFT. They must be reviewed and activated individually; the code intentionally does not silently enable a college-wide approval policy.
- The overdue processor is exposed as a service method. Connect it to the institution's approved scheduler/worker; do not invoke it from a public unauthenticated endpoint.
- Workflow notifications (assignment, overdue, approved, rejected, changes requested) are delivered through the Task Centre notification pipeline (`workflow.notifications.ts`), honouring each user's in-app/email preferences. A delivery failure never fails a workflow action.
- The overdue processor runs on an in-process scheduler (`workflow.scheduler.ts`, default every 15 minutes; `WORKFLOW_OVERDUE_INTERVAL_MS`, `WORKFLOW_SCHEDULER_ENABLED=false` to disable on secondary replicas). With several app replicas, enable it on one only.
- Confirm that the `users.uid` values match the existing staff account IDs used by `req.staffUser.id` in this deployment. The uploaded project auth adapter uses that identifier relationship, but custom identity migrations should be tested.
- This patch has not been applied to GitHub or the user's live database. Build and tests must be run in the target environment.

## Validation performed in the build workspace

- 250 template definitions were checked for unique codes.
- All 250 built-in definitions passed the definition validator.
- Workflow validation and access-policy tests passed: **17 tests, 0 failures**, executed with Node.js 22.16 using `node --experimental-strip-types --test tests/workflow.*.test.ts`.
- A full project TypeScript build and the repository's `npm test` script were not run because dependencies (`node_modules`, including React, Express, Drizzle and Vite type declarations) were not installed in the build workspace. Run the normal project checks after installing the repository dependencies.
