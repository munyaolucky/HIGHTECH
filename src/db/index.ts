import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.ts';

declare global {
  var _postgresPool: Pool | undefined;
  var _cloudSqlConnector: any | undefined;
  var _poolInitPromise: Promise<Pool> | undefined;
}

export const isCloudSqlConfigured = (): boolean =>
  Boolean(process.env.CLOUD_SQL_CONNECTION_NAME && process.env.SQL_USER && process.env.SQL_DB_NAME);

export const isPostgresConfigured = (): boolean =>
  isCloudSqlConfigured() ||
  Boolean(process.env.SQL_HOST && process.env.SQL_USER && process.env.SQL_DB_NAME);

async function createCloudSqlPool(): Promise<Pool> {
  const { Connector } = await import('@google-cloud/cloud-sql-connector');
  
  if (!global._cloudSqlConnector) {
    global._cloudSqlConnector = new Connector();
  }

  const connector = global._cloudSqlConnector;
  
  const clientOpts = await connector.getOptions({
    instanceConnectionName: process.env.CLOUD_SQL_CONNECTION_NAME!,
    ipType: process.env.CLOUD_SQL_IP_TYPE || 'PRIVATE',
  });

  return new Pool({
    ...clientOpts,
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
}

async function initPool(): Promise<Pool> {
  if (isCloudSqlConfigured()) {
    return createCloudSqlPool();
  }
  return new Pool({
    host: process.env.SQL_HOST,
    port: Number(process.env.SQL_PORT || 5432),
    user: process.env.SQL_USER,
    password: process.env.SQL_PASSWORD,
    database: process.env.SQL_DB_NAME,
    ssl: process.env.SQL_SSL === 'true',
    max: 10,
    idleTimeoutMillis: 20000,
    connectionTimeoutMillis: 25000,
    keepAlive: true,
    keepAliveInitialDelayMillis: 10000,
    allowExitOnIdle: true,
  });
}

export async function initializeDatabase(): Promise<void> {
  if (!global._postgresPool && !global._poolInitPromise) {
    global._poolInitPromise = initPool()
      .then((pool) => {
        global._postgresPool = pool;
        pool.on('error', (err) => {
          console.error('Idle SQL pool client notice:', err instanceof Error ? err.message : err);
        });
        return pool;
      })
      .catch((error: unknown) => {
        global._poolInitPromise = undefined;
        throw error;
      });
  }

  const activePool = global._postgresPool ?? await global._poolInitPromise;
  if (!activePool) throw new Error('PostgreSQL pool initialization did not produce a pool.');
  await activePool.query('SELECT 1');
}

function getPoolSync(): Pool {
  if (!global._postgresPool) {
    if (isCloudSqlConfigured()) {
      throw new Error('Cloud SQL pool not initialized. Call initializeDatabase() first.');
    }
    global._postgresPool = new Pool({
      host: process.env.SQL_HOST,
      port: Number(process.env.SQL_PORT || 5432),
      user: process.env.SQL_USER,
      password: process.env.SQL_PASSWORD,
      database: process.env.SQL_DB_NAME,
      ssl: process.env.SQL_SSL === 'true',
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
}

const pool = isCloudSqlConfigured() 
  ? new Proxy({} as Pool, {
      get(_target, prop) {
        if (prop === 'then') return undefined;
        return async (...args: any[]) => {
          if (!global._postgresPool) {
            await initializeDatabase();
          }
          return (global._postgresPool as any)[prop](...args);
        };
      },
    })
  : getPoolSync();

export const db = drizzle(pool, { schema });

export async function pingDatabase(): Promise<{ latencyMs: number }> {
  if (isCloudSqlConfigured() && !global._postgresPool) {
    await initializeDatabase();
  }
  const startedAt = Date.now();
  await pool.query('SELECT 1');
  return { latencyMs: Date.now() - startedAt };
}

const TRANSIENT_PG_CODES = new Set([
  '57P01',
  '57P02',
  '57P03',
  '08000',
  '08001',
  '08003',
  '08004',
  '08006',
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