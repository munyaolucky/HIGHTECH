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

## 2. Run the complete stack with Docker Compose

For a local or single-server installation, Docker Compose manages PostgreSQL, the app, schema setup, and persistent volumes:

```sh
bash scripts/docker-setup.sh
```

The script creates `.env` from `.env.example` if needed, generates values for blank local secrets without printing them, applies the Drizzle schema, starts the services, and waits for health checks. The React/Vite production frontend is served by Express, so one web container handles both the frontend and API; PostgreSQL runs separately.

- Portal: `http://localhost:8080` (set `APP_PORT` in `.env` to change the host port).
- Database: private to the Compose network; it is not exposed on a host port.
- Persistent data: Compose volumes `postgres-data` and `app-data`.
- Optional database UI: `docker compose --profile tools up -d db-admin`, then open `http://127.0.0.1:8081`. Sign in with the SQL settings from `.env` and server `db`.

Useful commands:

```sh
docker compose logs -f app
docker compose ps
docker compose down                 # stop services; preserve database and app volumes
docker compose up -d --build        # rebuild after code changes
```

To remove all stored database and app data as well as containers, use `docker compose down --volumes`. This is destructive.

Back up the database:

```sh
mkdir -p backups
docker compose exec -T db pg_dump -U hitech hitech_college > "backups/hitech-$(date +%F).sql"
```

Generated secrets and the initial administrator password are stored in the ignored `.env` file. Keep that file private and back it up securely. Do not change the database password after the PostgreSQL volume has been initialized unless you also rotate it inside PostgreSQL.

## 3. Run a single container without Compose

```
docker build -t hitech-portal .
docker run -p 8080:8080 --env-file .env hitech-portal
```
No Docker: `npm ci && npm run build && NODE_ENV=production npx tsx server.ts` (install dev dependencies — `tsx` is one).

Health: `GET /api/health` (liveness), `GET /api/ready` (database readiness).

## 4. Run on ONE instance
The portal keeps working state in memory and in the database snapshot, and runs background schedulers (task escalation, workflow overdue sweep, exam expiry). Run a single instance, or set `WORKFLOW_SCHEDULER_ENABLED=false` on extra replicas and expect cross-instance state differences until state is moved fully into relational tables.

## 5. After launch
Back up the database daily, watch logs for `[config:warning]` lines, and rotate `SESSION_SECRET` only with a planned MFA re-enrolment.
