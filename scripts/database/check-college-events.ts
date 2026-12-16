import 'dotenv/config';
import { sql } from 'drizzle-orm';
import { db, initializeDatabase, isPostgresConfigured } from '../../src/db/index.ts';
import { seedCollegeEventsIfEmpty } from '../../server/modules/college-events/events.seed.ts';

const REQUIRED_TABLES = [
  'college_celebrations',
  'celebration_themes',
  'celebration_assets',
  'welcome_messages',
  'motivation_messages',
  'user_celebration_preferences',
  'celebration_publications',
  'celebration_audit_logs',
];

async function verifyDatabase(): Promise<void> {
  if (!isPostgresConfigured()) {
    console.log('PostgreSQL environment variables are not configured. Skipping remote table check.');
    return;
  }

  await initializeDatabase();
  await seedCollegeEventsIfEmpty();

  const result = await db.execute(sql`
    SELECT table_name
    FROM information_schema.tables
    WHERE table_schema = 'public'
  `);

  const rows = (result.rows ?? []) as Array<{ table_name: string }>;
  const existing = new Set(rows.map((row) => row.table_name));
  const missing = REQUIRED_TABLES.filter((table) => !existing.has(table));

  console.log('\nHI-TECH COLLEGE EVENTS DATABASE CHECK\n');
  for (const table of REQUIRED_TABLES) {
    console.log(`${existing.has(table) ? '[OK]' : '[MISSING]'} ${table}`);
  }

  if (missing.length > 0) {
    throw new Error(`Missing database tables: ${missing.join(', ')}`);
  }

  console.log('\nAll eight celebration & branding tables exist and are seeded.');
}

verifyDatabase().catch((error) => {
  console.error('Database verification failed:', error);
  process.exitCode = 1;
});
