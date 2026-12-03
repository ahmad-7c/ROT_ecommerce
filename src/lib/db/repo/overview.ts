import 'server-only';
/** Counts for the dashboard: quick-filter tabs, next actions, onboarding steps. One query. */
import { eq, sql, type SQL } from 'drizzle-orm';
import { db } from '../client';
import { orders } from '../schema';

const n = (cond: SQL) => sql<number>`count(*) filter (where ${cond})`.mapWith(Number);

export async function storeOverview(storeId: string) {
  const pending = sql`${orders.fulfillmentStatus} = 'pending'`;
  const [row] = await db
    .select({
      total: n(sql`true`),
      toSend: n(sql`${orders.confirmationStatus} = 'unsent' and ${pending} and ${orders.phoneE164} is not null`),
      awaiting: n(sql`${orders.confirmationStatus} = 'sent' and ${pending}`),
      readyToShip: n(sql`${orders.confirmationStatus} = 'confirmed' and ${pending}`),
      invalidPhone: n(sql`${orders.phoneE164} is null and ${orders.confirmationStatus} = 'unsent' and ${pending}`),
      everSent: n(sql`${orders.linkNonce} is not null`),
      customerReplies: n(sql`${orders.confirmationSource} = 'customer_link'`),
      everShipped: n(sql`${orders.shippedAt} is not null`),
    })
    .from(orders)
    .where(eq(orders.storeId, storeId));
  if (!row) throw new Error('aggregate returned no row');
  return row;
}

export type StoreOverview = Awaited<ReturnType<typeof storeOverview>>;
