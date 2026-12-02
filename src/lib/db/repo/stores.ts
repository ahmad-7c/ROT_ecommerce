import 'server-only';
import { eq } from 'drizzle-orm';
import { db } from '../client';
import { stores, type Store } from '../schema';

export async function getStore(storeId: string): Promise<Store | null> {
  const [s] = await db.select().from(stores).where(eq(stores.id, storeId)).limit(1);
  return s ?? null;
}

export async function updateStoreSettings(
  storeId: string,
  patch: { name: string; messageTemplate: string; confirmLinkTtlHours: number; avgShippingCostRs: number },
): Promise<void> {
  await db
    .update(stores)
    .set({ ...patch, updatedAt: new Date() })
    .where(eq(stores.id, storeId));
}
