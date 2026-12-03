/**
 * Applies SQL migrations from ./drizzle. Run as a separate deploy step
 * (`pnpm db:migrate`), never at app startup (SPEC §12 Phase 8).
 * Usage: DATABASE_URL=... tsx scripts/migrate.ts
 */
import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';

async function main() {
  // Vercel build step (vercel.json): preview builds must not touch the production DB.
  if (process.argv.includes('--vercel-production-only') && process.env.VERCEL_ENV !== 'production') {
    console.log('not a production deployment: migrations skipped');
    return;
  }
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is required');
  const client = postgres(url, { max: 1, prepare: process.env.DATABASE_PREPARE !== 'false', onnotice: () => {} });
  try {
    await migrate(drizzle(client), { migrationsFolder: './drizzle' });
    console.log('migrations applied');
  } finally {
    await client.end();
  }
}

main().catch((err: unknown) => {
  console.error(err);
  process.exit(1);
});
