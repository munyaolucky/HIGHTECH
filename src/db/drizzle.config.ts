import { defineConfig } from 'drizzle-kit';
import * as dotenv from 'dotenv';

dotenv.config();

const sqlHost = process.env.SQL_HOST;
const sqlDbName = process.env.SQL_DB_NAME;
const user = process.env.SQL_ADMIN_USER || process.env.SQL_USER;
const password = process.env.SQL_ADMIN_PASSWORD || process.env.SQL_PASSWORD;
const cloudSqlConnectionName = process.env.CLOUD_SQL_CONNECTION_NAME;

if (!sqlHost && !cloudSqlConnectionName) {
  throw new Error('Either SQL_HOST or CLOUD_SQL_CONNECTION_NAME must be set in environment variables.');
}
if (!sqlDbName) {
  throw new Error('SQL_DB_NAME must be set in environment variables.');
}
if (!user) {
  throw new Error('SQL_ADMIN_USER (or SQL_USER) must be set in environment variables.');
}
if (!password) {
  throw new Error('SQL_ADMIN_PASSWORD (or SQL_PASSWORD) must be set in environment variables.');
}

const config = defineConfig({
  schema: './src/db/schema.ts',
  out: './drizzle',
  dialect: 'postgresql',
  schemaFilter: ['public'],
  verbose: true,
});

if (cloudSqlConnectionName) {
  // Cloud SQL configuration - use the connector for migrations
  config.dbCredentials = {
    host: 'localhost', // Placeholder, actual connection via connector
    user,
    password,
    database: sqlDbName,
    ssl: false,
  };
  config.driver = 'pg';
} else {
  config.dbCredentials = {
    host: sqlHost!,
    user,
    password,
    database: sqlDbName,
    ssl: process.env.SQL_SSL === 'true',
  };
}

export default config;