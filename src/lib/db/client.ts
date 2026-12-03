import 'server-only';
import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { env } from '../env';
import { installSafeDbErrors } from './safe-errors';
import * as schema from './schema';

installSafeDbErrors();

export type Db = PostgresJsDatabase<typeof schema>;
export type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];
/** Either the pool or an open transaction; repo helpers accept both. */
export type DbOrTx = Db | Tx;

export function createDb(url: string, opts: { prepare: boolean; max?: number }) {
  const client = postgres(url, {
    // Neon's pooled (PgBouncer, transaction mode) URL can't use prepared statements.
    prepare: opts.prepare,
    max: opts.max ?? 10,
    idle_timeout: 20,
    onnotice: () => {},
  });
  return { client, db: drizzle(client, { schema }) };
}

// Reuse one pool across hot reloads in dev.
const g = globalThis as unknown as { __rtoDb?: ReturnType<typeof createDb> };
const conn = g.__rtoDb ?? createDb(env.DATABASE_URL, { prepare: env.DATABASE_PREPARE });
if (env.NODE_ENV !== 'production') g.__rtoDb = conn;

export const db: Db = conn.db;
export const sqlClient = conn.client;
