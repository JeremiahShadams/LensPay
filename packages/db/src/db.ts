import { Pool, type PoolClient } from 'pg';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import * as schema from './schema';

/**
 * @lenspay/db
 * PostgreSQL connection management for LensPay.
 *
 * Uses the `pg` Pool with Drizzle ORM. Connection parameters come from
 * the DATABASE_URL environment variable. All database access goes through
 * this module to keep connection handling centralized and observable.
 */

let pool: Pool | null = null;
let db: NodePgDatabase<typeof schema> | null = null;

export interface DbConfig {
  databaseUrl: string;
  max?: number;
  min?: number;
  idleTimeoutMillis?: number;
  connectionTimeoutMillis?: number;
}

export function createPool(config: DbConfig): Pool {
  return new Pool({
    connectionString: config.databaseUrl,
    max: config.max ?? 10,
    min: config.min ?? 2,
    idleTimeoutMillis: config.idleTimeoutMillis ?? 30000,
    connectionTimeoutMillis: config.connectionTimeoutMillis ?? 5000,
  });
}

export function initDb(databaseUrl: string): NodePgDatabase<typeof schema> {
  if (db) return db;

  pool = createPool({ databaseUrl });
  db = drizzle(pool, { schema });

  // Handle pool errors
  pool.on('error', (err) => {
    // eslint-disable-next-line no-console
    console.error('[lenspay-db] unexpected pool error', err);
  });

  return db;
}

export function getDb(): NodePgDatabase<typeof schema> {
  if (!db) {
    throw new Error(
      'Database not initialized. Call initDb(DATABASE_URL) before accessing the database.',
    );
  }
  return db;
}

export function getPool(): Pool {
  if (!pool) {
    throw new Error(
      'Database pool not initialized. Call initDb(DATABASE_URL) before accessing the pool.',
    );
  }
  return pool;
}

export async function getClient(): Promise<PoolClient> {
  const p = getPool();
  return p.connect();
}

export async function healthcheck(): Promise<{ ok: boolean; latencyMs: number; error?: string }> {
  const p = getPool();
  const start = Date.now();
  try {
    await p.query('SELECT 1');
    return { ok: true, latencyMs: Date.now() - start };
  } catch (err) {
    return {
      ok: false,
      latencyMs: Date.now() - start,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export async function closeDb(): Promise<void> {
  if (pool) {
    await pool.end();
    pool = null;
    db = null;
  }
}

export { schema };
