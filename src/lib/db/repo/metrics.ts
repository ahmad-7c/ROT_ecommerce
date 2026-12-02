import 'server-only';
/**
 * Dashboard metrics (SPEC §12 Phase 5) over orders created in the last 30 days.
 * One aggregate query; ratios are computed by the pure function below.
 */
import { and, eq, gte, sql } from 'drizzle-orm';
import { db } from '../client';
import { orders, stores } from '../schema';
import type { MetricInputs } from '../../domain/metrics';

export type MetricCounts = MetricInputs;

export async function metricCounts(storeId: string, now: Date): Promise<MetricCounts> {
  const since = new Date(now.getTime() - 30 * 86_400_000);
  const n = (cond: ReturnType<typeof sql>) => sql<number>`count(*) filter (where ${cond})`.mapWith(Number);
  const [row] = await db
    .select({
      confirmed: n(sql`${orders.confirmationStatus} = 'confirmed'`),
      cancelled: n(sql`${orders.confirmationStatus} = 'cancelled'`),
      sent: n(sql`${orders.confirmationStatus} = 'sent'`),
      delivered: n(sql`${orders.fulfillmentStatus} = 'delivered'`),
      returned: n(sql`${orders.fulfillmentStatus} = 'returned'`),
      cancelledBeforeShip: n(sql`${orders.confirmationStatus} = 'cancelled' and ${orders.shippedAt} is null`),
      atRiskPaisa: sql<number>`coalesce(sum(${orders.codAmountPaisa}) filter (where ${orders.riskLevel} = 'high'
        and ${orders.confirmationStatus} <> 'cancelled' and ${orders.fulfillmentStatus} = 'pending'), 0)`.mapWith(Number),
    })
    .from(orders)
    .where(and(eq(orders.storeId, storeId), gte(orders.createdAt, since)));
  const [store] = await db.select({ avg: stores.avgShippingCostRs }).from(stores).where(eq(stores.id, storeId));
  return {
    confirmed: row?.confirmed ?? 0,
    cancelled: row?.cancelled ?? 0,
    sent: row?.sent ?? 0,
    delivered: row?.delivered ?? 0,
    returned: row?.returned ?? 0,
    cancelledBeforeShip: row?.cancelledBeforeShip ?? 0,
    atRiskPaisa: row?.atRiskPaisa ?? 0,
    avgShippingCostRs: store?.avg ?? 0,
  };
}
