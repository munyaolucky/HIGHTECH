# SQL operations

Use an approved DBA-managed role and database. Grant the runtime account only
the privileges required by the reviewed Drizzle migrations; use a separate
migration account where the deployment supports it.

Maintain application schema changes in `src/db/schema.ts` and generate
migrations with Drizzle Kit. Do not create a second hand-maintained schema or
place real credentials in checked-in SQL.
