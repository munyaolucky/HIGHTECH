# Task Centre and academic referrals

The Task Centre and academic intervention APIs extend the existing portal
identity, task records, referral records, and document-management service.
Tasks and referrals are separate records; a referral may link follow-up tasks.
These workflows must not contain counselling notes, medical notes, or
confidential welfare case identifiers.

## Task states

| State | Allowed next states |
|---|---|
| `PENDING` | `IN_PROGRESS`, `URGENT`, `CANCELLED` |
| `URGENT` | `IN_PROGRESS`, `CANCELLED` |
| `IN_PROGRESS` | `SUBMITTED`, `URGENT`, `CANCELLED` |
| `SUBMITTED` | `UNDER_REVIEW`, `IN_PROGRESS` |
| `UNDER_REVIEW` | `COMPLETED`, `REJECTED` |
| `REJECTED` | `IN_PROGRESS`, `CANCELLED` |
| `COMPLETED` | None |
| `CANCELLED` | None |

Assignees submit work for review; they cannot approve their own completion.
Status transitions and decision notes are validated by the service.

## Task API

Base URL: `/api/task-centre`. All routes require the existing portal
authentication middleware. Staff actions are checked against assigned task
permissions and the actor's department/campus scope.

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/dashboard` | Visible task counts |
| `GET` | `/directory` | Eligible assignee directory |
| `GET` | `/` | List tasks visible to the actor |
| `GET` | `/:taskId` | Read a task in permitted scope |
| `POST` | `/` | Create a task |
| `PATCH` | `/:taskId` | Edit task details |
| `POST` | `/:taskId/status` | Apply a validated status transition |
| `POST` | `/:taskId/comments` | Add a comment |
| `POST` | `/:taskId/evidence` | Link an existing DMS document |
| `POST` | `/:taskId/subtasks` | Create a child task |
| `POST` | `/escalate-overdue` | Escalate eligible overdue tasks |
| `DELETE` | `/:taskId` | Delete a task where policy permits |
| `GET` | `/parent/:studentRegNo` | Read a consent-scoped guardian task summary |
| `GET` | `/reports/summary` | Read scoped task reporting |
| `GET` | `/reports/export.csv` | Export scoped task data |
| `GET` | `/notifications` | List task notifications |
| `POST` | `/notifications/:notificationId/read` | Mark a notification read |
| `POST` | `/reminders/run` | Run an authorised reminder pass |
| `GET` | `/jobs/status` | Inspect background-job status |
| `POST` | `/jobs/run` | Run an authorised task job |

Task listing supports status, priority, search, assignee/creator filters, and
referral filtering. The server validates assignee identity and applicable
department/campus boundaries; caller-supplied names are not proof of identity.
Evidence links reference existing DMS document IDs, never raw filesystem paths
or arbitrary URLs.

Parent access is limited to the guardian relationship and active consent
recorded by the application. Parent accounts cannot use staff-wide task views.

## Academic referral states

| State | Allowed next states |
|---|---|
| `SUBMITTED` | `UNDER_HOD_REVIEW`, `ASSIGNED`, `REJECTED` |
| `UNDER_HOD_REVIEW` | `ACCEPTED`, `ASSIGNED`, `REJECTED` |
| `ACCEPTED` | `ASSIGNED`, `IN_PROGRESS`, `ESCALATED` |
| `ASSIGNED` | `IN_PROGRESS`, `ESCALATED` |
| `IN_PROGRESS` | `AWAITING_STUDENT`, `COMPLETED`, `ESCALATED` |
| `AWAITING_STUDENT` | `IN_PROGRESS`, `ESCALATED` |
| `ESCALATED` | `IN_PROGRESS`, `COMPLETED` |
| `COMPLETED` | `CLOSED` |
| `CLOSED` | None |
| `REJECTED` | None |

## Referral API

Base URL: `/api/interventions`.

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/me` | Student's own plan and activity summary |
| `GET` | `/dashboard` | Scoped intervention dashboard |
| `POST` | `/warnings/evaluate` | Evaluate configured academic warning rules |
| `POST` | `/referrals` | Create a referral |
| `GET` | `/referrals/:referralId` | Read a referral in permitted scope |
| `GET` | `/referrals/:referralId/history` | Read referral review history |
| `POST` | `/referrals/:referralId/review` | Review and transition a referral |
| `POST` | `/referrals/:referralId/tasks` | Create a linked follow-up task |
| `POST` | `/referrals/:referralId/escalate` | Escalate an eligible referral |
| `POST` | `/referrals/:referralId/close` | Close a completed referral with a note |
| `POST` | `/plans` | Create an intervention plan |
| `POST` | `/plans/:planId/reviews` | Record a plan review |
| `POST` | `/activities/:activityId/complete` | Submit completion for a student activity |

Staff referral and plan operations require their assigned intervention
permissions. Students receive their own progress information, not internal
reviewer notes. Department/campus visibility is enforced in the service, and
referral transitions are validated independently of frontend navigation.
