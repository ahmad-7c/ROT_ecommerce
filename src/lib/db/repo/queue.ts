import 'server-only';
/**
 * Work queues for the seller (read-only; sending goes through issueLink).
 * - send:     never sent, has a phone, still to ship
 * - followup: sent, no answer, and the last send was at least 12 hours ago
 * Riskiest first, then most cash at stake: the orders where a message pays most.
 */
import { and, count, desc, eq, isNotNull, max, sql, type SQL } from 'drizzle-orm';
import { db } from '../client';
import { orderEvents, orders } from '../schema';

export type QueueKind = 'send' | 'followup';
export const FOLLOW_UP_AFTER_HOURS = 12;
export const QUEUE_SIZE = 50;

export async function listQueue(storeId: string, kind: QueueKind, now: Date) {
  // A join, not a correlated subquery: one aggregate over this store's sends.
  const sends = db
    .select({ orderId: orderEvents.orderId, last: max(orderEvents.createdAt).as('last_sent'), n: count().as('send_count') })
    .from(orderEvents)
    .where(and(eq(orderEvents.storeId, storeId), eq(orderEvents.type, 'link_generated')))
    .groupBy(orderEvents.orderId)
    .as('sends');

  const conds: (SQL | undefined)[] = [
    eq(orders.storeId, storeId),
    eq(orders.fulfillmentStatus, 'pending'),
    isNotNull(orders.phoneE164),
    eq(orders.confirmationStatus, kind === 'send' ? 'unsent' : 'sent'),
  ];
  if (kind === 'followup') {
    const before = new Date(now.getTime() - FOLLOW_UP_AFTER_HOURS * 3_600_000).toISOString();
    conds.push(sql`${sends.last} <= ${before}::timestamptz`);
  }
  const where = and(...conds);

  const [rows, [total]] = await Promise.all([
    db
      .select({
        id: orders.id,
        externalOrderId: orders.externalOrderId,
        customerName: orders.customerName,
        phoneE164: orders.phoneE164,
        city: orders.city,
        itemsSummary: orders.itemsSummary,
        codAmountPaisa: orders.codAmountPaisa,
        riskScore: orders.riskScore,
        riskLevel: orders.riskLevel,
        riskReasons: orders.riskReasons,
        lastSentAt: sends.last,
        sendCount: sends.n,
      })
      .from(orders)
      .leftJoin(sends, eq(sends.orderId, orders.id))
      .where(where)
      .orderBy(desc(orders.riskScore), desc(orders.codAmountPaisa), desc(orders.id))
      .limit(QUEUE_SIZE),
    db.select({ n: count() }).from(orders).leftJoin(sends, eq(sends.orderId, orders.id)).where(where),
  ]);
  // Aggregates lose the column's Date mapping; make it explicit.
  return { rows: rows.map((r) => ({ ...r, lastSentAt: r.lastSentAt ? new Date(r.lastSentAt) : null })), total: total?.n ?? 0 };
}
