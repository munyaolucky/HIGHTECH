import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.ts';

declare global {
  var _postgresPool: Pool | undefined;
}

export const isPostgresConfigured = (): boolean =>
  Boolean(process.env.SQL_HOST && process.env.SQL_USER && process.env.SQL_DB_NAME);

export const createPool = (): Pool => {
  if (!global._postgresPool) {
    global._postgresPool = new Pool({
      host: process.env.SQL_HOST,
      user: process.env.SQL_USER,
      password: process.env.SQL_PASSWORD,
      database: process.env.SQL_DB_NAME,
      max: 10,
      idleTimeoutMillis: 20000,
      connectionTimeoutMillis: 25000,
      keepAlive: true,
      keepAliveInitialDelayMillis: 10000,
      allowExitOnIdle: true,
    });

    global._postgresPool.on('error', (err) => {
      console.error('Idle SQL pool client notice:', err instanceof Error ? err.message : err);
    });
  }
  return global._postgresPool;
};

const pool = createPool();

export const db = drizzle(pool, { schema });

const TRANSIENT_PG_CODES = new Set([
  '57P01', // admin_shutdown
  '57P02', // crash_shutdown
  '57P03', // cannot_connect_now
  '08000', // connection_exception
  '08001', // sqlclient_unable_to_establish_sqlconnection
  '08003', // connection_does_not_exist
  '08004', // sqlserver_rejected_establishment_of_sqlconnection
  '08006', // connection_failure
  'ECONNRESET',
  'ECONNREFUSED',
  'ETIMEDOUT',
  'EPIPE',
]);

export function isTransientPostgresError(error: unknown): boolean {
  let current: unknown = error;
  for (let depth = 0; depth < 4 && current; depth += 1) {
    if (typeof current === 'object' && current !== null) {
      const errObj = current as { code?: unknown; message?: unknown; cause?: unknown };
      const code = typeof errObj.code === 'string' ? errObj.code.toUpperCase() : '';
      if (code && TRANSIENT_PG_CODES.has(code)) return true;

      const msg = typeof errObj.message === 'string' ? errObj.message.toLowerCase() : '';
      if (
        msg.includes('connection terminated unexpectedly') ||
        msg.includes('connection terminated') ||
        msg.includes('terminating connection') ||
        msg.includes('the database system is starting up') ||
        msg.includes('timeout exceeded when trying to connect') ||
        msg.includes('econnreset') ||
        msg.includes('etimedout') ||
        msg.includes('socket hang up')
      ) {
        return true;
      }
      current = errObj.cause;
    } else {
      break;
    }
  }
  return false;
}

export async function withPgRetry<T>(
  operation: () => Promise<T>,
  maxAttempts = 4,
  baseDelayMs = 450
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      if (!isTransientPostgresError(error) || attempt >= maxAttempts) {
        throw error;
      }
      const delayMs = baseDelayMs * Math.pow(2, attempt - 1) + Math.floor(Math.random() * 120);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  throw lastError;
}

