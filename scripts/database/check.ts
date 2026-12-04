import 'dotenv/config';
import {
  db,
  initializeDatabase,
  isCloudSqlConfigured,
  isPostgresConfigured,
} from '../../src/db/index.ts';

if (!isPostgresConfigured() && !isCloudSqlConfigured()) {
  console.error(
    'Database check failed: configure SQL_HOST or CLOUD_SQL_CONNECTION_NAME, SQL_USER, and SQL_DB_NAME.',
  );
  process.exitCode = 1;
} else {
  let initialized = false;

  try {
    await initializeDatabase();
    initialized = true;

    const result = await db.$client.query<{
      database: string;
      database_user: string;
      schema: string;
      server_version: string;
      table_count: number;
    }>(`
      select current_database() as database,
             current_user as database_user,
             current_schema() as schema,
             version() as server_version,
             (select count(*)::int from information_schema.tables
               where table_schema = 'public' and table_type = 'BASE TABLE') as table_count
    `);

    console.log(JSON.stringify({ ok: true, ...result.rows[0] }, null, 2));
  } catch (error) {
    console.error(
      'PostgreSQL connection check failed:',
      error instanceof Error ? error.message : error,
    );
    process.exitCode = 1;
  } finally {
    if (initialized) await db.$client.end();
  }
}
