/**
 * Runs once before integration tests: wipes the test database and applies
 * migrations fresh, so tests always run against the current schema.
 */
import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';

export default async function setup() {
  const url = process.env.DATABASE_URL;
  if (!url || !/_test\b|5433/.test(url)) {
    throw new Error('Integration tests must run against the TEST database (pnpm test:int loads .env.test).');
  }
  const client = postgres(url, { max: 1, onnotice: () => {} });
  try {
    await client.unsafe('drop schema if exists public cascade; drop schema if exists drizzle cascade; create schema public;');
    await migrate(drizzle(client), { migrationsFolder: './drizzle' });
  } finally {
    await client.end();
  }
}
