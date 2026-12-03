import 'server-only';
/** Where returns and cancellations come from: aggregates over the last 90 days. */
import { and, desc, eq, gte, isNotNull, sql, type SQL } from 'drizzle-orm';
import { db } from '../client';
import { orders } from '../schema';

const n = (cond: SQL) => sql<number>`count(*) filter (where ${cond})`.mapWith(Number);
const delivered = sql`${orders.fulfillmentStatus} = 'delivered'`;
const returned = sql`${orders.fulfillmentStatus} = 'returned'`;

export const INSIGHT_DAYS = 90;

export async function storeInsights(storeId: string, now: Date) {
  const scope = and(eq(orders.storeId, storeId), gte(orders.createdAt, new Date(now.getTime() - INSIGHT_DAYS * 86_400_000)));
  const city = sql<string>`coalesce(${orders.cityNormalized}, ${orders.city})`;
  const [byCity, byRisk, byConfirmation, byReason] = await Promise.all([
    db
      .select({ city, delivered: n(delivered), returned: n(returned) })
      .from(orders)
      .where(scope)
      .groupBy(city)
      .having(sql`count(*) filter (where ${delivered} or ${returned}) > 0`)
      .orderBy(desc(n(returned)), city)
      .limit(8),
    db.select({ level: orders.riskLevel, delivered: n(delivered), returned: n(returned) }).from(orders).where(scope).groupBy(orders.riskLevel),
    db
      .select({
        confirmed: sql<boolean>`(${orders.confirmationStatus} = 'confirmed')`,
        delivered: n(delivered),
        returned: n(returned),
      })
      .from(orders)
      .where(scope)
      .groupBy(sql`1`),
    db
      .select({ reason: orders.cancelReason, count: n(sql`true`) })
      .from(orders)
      .where(and(scope, isNotNull(orders.cancelReason)))
      .groupBy(orders.cancelReason)
      .orderBy(desc(n(sql`true`))),
  ]);
  return { byCity, byRisk, byConfirmation, byReason };
}
