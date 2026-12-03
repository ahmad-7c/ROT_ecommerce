import { inspect } from 'node:util';
import { sql } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { db } from '@/lib/db/client';
import { createStoreWithUser } from '@/lib/db/repo/auth';
import { isUniqueViolation } from '@/lib/db/errors';
import { stores, users } from '@/lib/db/schema';

const PHONE = '+923001234567';

async function failure(p: Promise<unknown>): Promise<unknown> {
  return p.then(
    () => {
      throw new Error('expected the query to fail');
    },
    (e: unknown) => e,
  );
}

/** Everything console.error or pino could print. */
const dump = (e: unknown) => inspect(e, { depth: 10, showHidden: true }) + String((e as Error).stack);

describe('database errors never carry values (SPEC §10.7)', () => {
  it('drops bound parameters but keeps the SQL', async () => {
    const e = await failure(db.execute(sql`select * from no_such_table where phone = ${PHONE}`));
    expect(dump(e)).not.toContain(PHONE);
    expect(dump(e)).toContain('no_such_table');
  });

  it('drops values that Postgres quotes in its own message', async () => {
    const e = await failure(db.execute(sql`select ${PHONE}::text::uuid`));
    expect(dump(e)).not.toContain(PHONE);
    expect(dump(e)).toContain('22P02');
  });

  it('works inside transactions and keeps unique violations detectable', async () => {
    const email = `dup-${Date.now()}@example.test`;
    const first = await createStoreWithUser({ storeName: 'A', email, passwordHash: 'x' });
    expect(first.ok).toBe(true);
    const e = await failure(
      db.transaction(async (tx) => {
        const [s] = await tx.insert(stores).values({ name: 'B', messageTemplate: 'x' }).returning({ id: stores.id });
        await tx.insert(users).values({ storeId: s!.id, email, passwordHash: 'secret-hash' });
      }),
    );
    expect(dump(e)).not.toContain(email);
    expect(dump(e)).not.toContain('secret-hash');
    expect(isUniqueViolation(e)).toBe(true);
    expect(await createStoreWithUser({ storeName: 'C', email, passwordHash: 'x' })).toEqual({ ok: false, error: 'EMAIL_TAKEN' });
  });
});
