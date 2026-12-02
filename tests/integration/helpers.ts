import { readFileSync } from 'node:fs';
import { and, eq } from 'drizzle-orm';
import { db } from '@/lib/db/client';
import { createStoreWithUser } from '@/lib/db/repo/auth';
import { importOrders } from '@/lib/db/repo/imports';
import { orderEvents, orders } from '@/lib/db/schema';
import { parseImportCsv } from '@/lib/domain/csv/import';

let n = 0;

/** A store + user without paying for argon2 in every test. */
export async function makeStore(name = 'Test Store') {
  n++;
  const res = await createStoreWithUser({ storeName: name, email: `owner${n}-${Date.now()}@example.test`, passwordHash: 'x' });
  if (!res.ok) throw new Error('store creation failed');
  return res;
}

export function sampleText(file: string): string {
  return readFileSync(new URL(`../../samples/${file}`, import.meta.url), 'utf8');
}

export async function importText(store: { storeId: string; userId: string }, text: string, now = new Date(), filename = 'test.csv') {
  const parsed = parseImportCsv(text);
  if (!parsed.ok) throw new Error(parsed.message);
  return importOrders(store.storeId, { userId: store.userId, filename, parsed: parsed.data, now });
}

export async function orderByExternalId(storeId: string, externalOrderId: string) {
  const [o] = await db
    .select()
    .from(orders)
    .where(and(eq(orders.storeId, storeId), eq(orders.externalOrderId, externalOrderId)));
  if (!o) throw new Error(`order ${externalOrderId} not found`);
  return o;
}

export async function eventsOf(orderId: string) {
  return db.select().from(orderEvents).where(eq(orderEvents.orderId, orderId)).orderBy(orderEvents.createdAt);
}

export const HEADER = 'order_id,customer_name,phone,address,city,cod_amount,items,order_date\n';
export const row = (id: string, phone: string, amount = 1500, name = 'Ayesha Khan') =>
  `${id},${name},${phone},"House 12, Street 5, Gulberg",Lahore,${amount},Mug ×1,\n`;
