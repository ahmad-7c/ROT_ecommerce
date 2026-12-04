import 'server-only';
/**
 * Accounts and sessions. These are the only queries that can't be scoped by
 * storeId up front: login looks a user up by email, and a session cookie is
 * resolved to its storeId here. Everything downstream is store-scoped.
 */
import { and, eq, gt } from 'drizzle-orm';
import { db } from '../client';
import { isUniqueViolation } from '../errors';
import { sessions, stores, users } from '../schema';
import { DEFAULT_MESSAGE_TEMPLATE } from '../../domain/template';

export type CreateAccountResult = { ok: true; storeId: string; userId: string } | { ok: false; error: 'EMAIL_TAKEN' };

/** Store + user in one transaction (SPEC §10.1). */
export async function createStoreWithUser(input: {
  storeName: string;
  email: string;
  passwordHash: string;
}): Promise<CreateAccountResult> {
  try {
    return await db.transaction(async (tx) => {
      const [store] = await tx
        .insert(stores)
        .values({ name: input.storeName, messageTemplate: DEFAULT_MESSAGE_TEMPLATE })
        .returning({ id: stores.id });
      if (!store) throw new Error('store insert returned no row');
      const [user] = await tx
        .insert(users)
        .values({ storeId: store.id, email: input.email, passwordHash: input.passwordHash })
        .returning({ id: users.id });
      if (!user) throw new Error('user insert returned no row');
      return { ok: true as const, storeId: store.id, userId: user.id };
    });
  } catch (err) {
    if (isUniqueViolation(err)) return { ok: false, error: 'EMAIL_TAKEN' };
    throw err;
  }
}

export async function findUserByEmail(email: string) {
  const [row] = await db
    .select({ id: users.id, storeId: users.storeId, passwordHash: users.passwordHash })
    .from(users)
    .where(eq(users.email, email))
    .limit(1);
  return row ?? null;
}

export async function insertSession(idHash: string, userId: string, expiresAt: Date): Promise<void> {
  await db.insert(sessions).values({ id: idHash, userId, expiresAt });
}

/** Resolves a (hashed) session id to its user and store, if not expired. */
export async function findActiveSession(idHash: string, now: Date) {
  const [row] = await db
    .select({ userId: users.id, storeId: users.storeId, expiresAt: sessions.expiresAt })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.id, idHash), gt(sessions.expiresAt, now)))
    .limit(1);
  return row ?? null;
}

export async function extendSession(idHash: string, expiresAt: Date): Promise<void> {
  await db.update(sessions).set({ expiresAt }).where(eq(sessions.id, idHash));
}

export async function deleteSession(idHash: string): Promise<void> {
  await db.delete(sessions).where(eq(sessions.id, idHash));
}

/** The signed-in user's email, for the admin check. */
export async function findUserEmail(userId: string): Promise<string | null> {
  const [row] = await db.select({ email: users.email }).from(users).where(eq(users.id, userId)).limit(1);
  return row?.email ?? null;
}
