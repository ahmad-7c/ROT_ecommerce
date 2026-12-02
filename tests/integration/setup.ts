import { sql } from 'drizzle-orm';
import { afterAll, beforeEach } from 'vitest';
import { db, sqlClient } from '@/lib/db/client';

// Fresh state for every test.
beforeEach(async () => {
  await db.execute(
    sql`truncate table order_events, orders, import_batches, customers, sessions, users, stores, rate_limits restart identity cascade`,
  );
});

afterAll(async () => {
  await sqlClient.end({ timeout: 5 });
});
