# Deploying the HI-TECH College portal

## 1. Before you go live (must do)
1. Create a PostgreSQL database (Cloud SQL or any managed Postgres) and set `SQL_*` / `CLOUD_SQL_*`. Without it, data lives in a local JSON file that most hosts wipe on restart. Then set `REQUIRE_POSTGRES=true`.
2. Set `SESSION_SECRET` (random, 32+ chars, never change it later — it also protects MFA secrets) and `SEED_DEFAULT_PASSWORD` (strong).
3. Set `BOOTSTRAP_ADMIN_EMAIL` (and `BOOTSTRAP_ADMIN_NAME`). **Production starts with no demo people or records**: only the institution structure (campuses, departments, programmes, intakes, document categories, curriculum content) and that one administrator, who signs in with `SEED_DEFAULT_PASSWORD` and must change it at first login. Set `ALLOW_DEMO_DATA=true` only on a staging site.
   Then, in the portal, enter your real programmes, intakes, fee structures, campuses, staff profiles and events: the public website reads them live (programmes, fees, news from events, leadership, enquiries).
4. M-Pesa: set all `MPESA_*` values, `MPESA_ENVIRONMENT=production`, and a `MPESA_CALLBACK_SECRET`; register the callback URL as `https://YOUR-DOMAIN/api/payments/mpesa/callback?token=<secret>`. Without Daraja credentials, online payments are refused in production (the simulator is disabled).
5. Email: set `SMTP_*` so verification, invitations and password resets are delivered.
6. Set `APP_URL` to the public https URL and `TRUST_PROXY=1` behind a single proxy.
7. Put the app behind HTTPS (Cloud Run, Render, Nginx + Let's Encrypt). Restrict the Firebase web API key and authorised domains to your domain in the Firebase/Google Cloud console.

## 2. Build and run
```
docker build -t hitech-portal .
docker run -p 8080:8080 --env-file .env hitech-portal
```
No Docker: `npm ci && npm run build && NODE_ENV=production npx tsx server.ts` (install dev dependencies — `tsx` is one).

Health: `GET /api/health` (liveness), `GET /api/ready` (database readiness).

## 3. Run on ONE instance
The portal keeps working state in memory and in the database snapshot, and runs background schedulers (task escalation, workflow overdue sweep, exam expiry). Run a single instance, or set `WORKFLOW_SCHEDULER_ENABLED=false` on extra replicas and expect cross-instance state differences until state is moved fully into relational tables.

## 4. After launch
Back up the database daily, watch logs for `[config:warning]` lines, and rotate `SESSION_SECRET` only with a planned MFA re-enrolment.
