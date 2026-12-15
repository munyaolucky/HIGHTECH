# HI-TECH Portal API

Base: portal session cookie auth (`requirePortalAuth`) unless noted public. Responses use `{ success, data }` / `{ success:false, code?, error }`.

## College Events & Annual Celebrations — `/api/college-events`
Mounted with its router-scoped error handler (`events.api.errors`) before the global handler. Auth adapter maps the real portal session (`req.portalUser`/`req.staffUser`) to the module actor and populates `req.user` for permission middleware; permissions fail closed.

| Method & path | Permission | Purpose |
|---|---|---|
| `GET /active` | `events.view` | Active events today (Africa/Nairobi), primary event + theme, next event |
| `GET /calendar` | `events.view` | Active published events |
| `GET /annual-calendar?year=` | `events.view` | Generated annual calendar (Kenya 13, International 22, Religious 12, Academic 12, College 10 definitions; MANUAL dates only from authority registry) |
| `GET /published` | `events.view` | All published events |
| `GET /welcome` | `events.view` | Time-of-day greeting for the signed-in user + daily motivation |
| `GET /motivation/daily` | `events.view` | Deterministic daily motivation |
| `GET /preferences` | `events.view` | Own branding preferences |
| `PATCH /preferences` | `events.manage_preferences` | Update own preferences (animations/snow/music/decorations/themeOverride) |
| `POST /` | `events.create` | Create draft event |
| `GET /` | `events.view` | List all events (incl. drafts) |
| `GET /:id` | `events.view` | Event by id |
| `PATCH /:id` | `events.update` | Update event |
| `DELETE /:id` | `events.delete` | Delete event |
| `POST /:id/approve` | `events.approve` | DRAFT/PENDING_APPROVAL → APPROVED |
| `POST /:id/publish` | `events.publish` | APPROVED → PUBLISHED |
| `POST /:id/pause` | `events.publish` | PUBLISHED/APPROVED → PAUSED |
| `POST /:id/cancel` | `events.update` | → CANCELLED |

Named routes are registered before `/:id`. Annual calendar generation is in-memory only (no timetable sync); Kenya Christmas Day deduplicates the Religious Christmas entry.

## Unified Calendar — `/api/calendar`
`createConfiguredCalendarRouter()`: institutional events plus timetable sessions (`timetableState`) and published exam runs; supports month/week/day/agenda listing, create/update/cancel with audit to `registrationAuditLogs`.

## Academic Calendar — `/api/academic-calendar`
`GET /overview` (current/upcoming year, periods, current period, next holiday), academic years/periods/weeks/holidays CRUD. Starts empty — no seeded academic dates.

## Timetable — `/api/timetable`, Scheduling — `/api/scheduling`
Sessions list/create/cancel/reschedule/substitute, rooms, class groups, `GET /conflicts?from&to`; `POST /api/scheduling/conflicts`, `GET /api/scheduling/permissions`.

## Attendance — `/api/attendance`
Student: `GET /me/summary` (`percentage` numeric-or-null, `warning` NONE|WARNING|CRITICAL), `GET /me/sessions`, QR check-in, `POST /leave`. Staff: registers, QR issue (503 when `ATTENDANCE_QR_SECRET`/`SESSION_SECRET` < 32 chars), leave review.

## E-Learning — `/api/learning`
Courses seeded from programmes; lessons (students see PUBLISHED only; HTTPS video URLs), materials (≤5 MB base64 + checksum), assignments/submissions with late flags, virtual classes (Jitsi fallback), physical classes, progress + attendance check-in.

## Academic Catalogue — `/api/academic-catalogue`
Faculties (from campuses), departments, programmes, intakes; enrolment provisions a PROVISIONAL student account with `HCA/STU/{year}/{seq:04}`.

## Careers — `/api/careers`, public `/api/public/careers`
Pathways, mentorships, portfolios, jobs/applications, alumni. Public feed is unauthenticated and returns only open jobs/active pathways/placements.

## Competency — `/api/competency` · Digital Library — `/api/digital-library` · Assessments — `/api/assessments`
Frameworks/evidence/logbooks/placements; resources/copies/loans/research; blueprints with weighting, auto-marked attempts.

## AI Learning — `/api/ai-learning` · Lecturer Studio — `/api/lecturer-studio` · AI Marking — `/api/exams/ai-marking`
Tutor, pathways, practice, lessons, practicals, analytics, interventions (voice returns 503). Lesson/note/presentation generation writes drafts to `lecturerStudioState`. AI marking `POST /suggest` returns `requiresHumanApproval:true` and never writes results. All AI endpoints return 503 when `GEMINI_API_KEY` is unset.

## Finance callbacks
`POST /api/finance/mpesa/c2b/validation|confirmation`, `POST /api/finance/card/callback`, `POST /api/finance/airtel/callback` (HMAC-SHA256 via `CARD_GATEWAY_SECRET`/`MPESA_CALLBACK_SECRET`; 503 when unconfigured). Staff: `POST /api/finance/mpesa/c2b/register-urls`. Refunds: DISBURSE requires `payoutReference`; B2C requires `MPESA_B2C_INITIATOR_NAME` + `MPESA_B2C_SECURITY_CREDENTIAL`. Dual-control (cashier vs approver) preserved.

## Backup — `/api/backup`
ADMIN/SUPER_ADMIN. `GET /status`, `POST /trigger` (pg_dump custom or JSON snapshot to `HI_TECH_BACKUP_DIR`, sha256 recorded), `GET /history`, `GET /verify/:backupId`, `POST /restore` requires `{ "confirm": "RESTORE" }`.

## Notifications & tasks
Broadcast dispatch supports EMAIL/SMS with per-recipient delivery status; `GET /api/notifications/admin/channels/status`. Mail (`SMTP_HOST`) and SMS (`SMS_PROVIDER`) fail closed/no-op when unconfigured.

## Auth federation
Google + Microsoft (`microsoft.com` Firebase provider) sign-in; backend maps `sign_in_provider` to GOOGLE/MICROSOFT.

See `docs/DISASTER-RECOVERY.md` for backup/restore procedures.
