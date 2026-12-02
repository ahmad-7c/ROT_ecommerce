import 'server-only';
import { and, desc, eq, max, sql } from 'drizzle-orm';
import { db } from '../client';
import { customers, orders } from '../schema';

/**
 * Repeat refusers (SPEC §12 Phase 5): customers with >= 1 returned order,
 * sorted by returned desc, then cancelled desc. Counts are aggregated live.
 */
export async function listRepeatRefusers(storeId: string, limit = 200) {
  const returned = sql<number>`count(*) filter (where ${orders.fulfillmentStatus} = 'returned')`.mapWith(Number);
  const cancelled = sql<number>`count(*) filter (where ${orders.confirmationStatus} = 'cancelled')`.mapWith(Number);
  const delivered = sql<number>`count(*) filter (where ${orders.fulfillmentStatus} = 'delivered')`.mapWith(Number);
  return db
    .select({
      id: customers.id,
      phoneE164: customers.phoneE164,
      name: customers.lastNameSeen,
      delivered,
      returned,
      cancelled,
      lastOrderAt: max(orders.createdAt),
    })
    .from(customers)
    .innerJoin(orders, and(eq(orders.customerId, customers.id), eq(orders.storeId, storeId)))
    .where(eq(customers.storeId, storeId))
    .groupBy(customers.id)
    .having(sql`count(*) filter (where ${orders.fulfillmentStatus} = 'returned') >= 1`)
    .orderBy(desc(returned), desc(cancelled))
    .limit(limit);
}
