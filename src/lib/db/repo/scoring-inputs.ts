import 'server-only';
/**
 * Set-based queries that gather the inputs for scoreOrder() (SPEC §7, §9.3).
 * Each helper is one query regardless of how many orders are scored.
 */
import { and, count, eq, gte, inArray, ne, sql } from 'drizzle-orm';
import type { DbOrTx } from '../client';
import { orders } from '../schema';

export type History = { delivered: number; returned: number; cancelled: number };
export const EMPTY_HISTORY: History = { delivered: 0, returned: 0, cancelled: 0 };

/** Delivered / returned / cancelled counts per customer (computed, never stored). */
export async function historyByCustomer(
  q: DbOrTx,
  storeId: string,
  customerIds: string[],
  excludeOrderId?: string,
): Promise<Map<string, History>> {
  const out = new Map<string, History>();
  if (customerIds.length === 0) return out;
  const rows = await q
    .select({
      customerId: orders.customerId,
      delivered: sql<number>`count(*) filter (where ${orders.fulfillmentStatus} = 'delivered')`.mapWith(Number),
      returned: sql<number>`count(*) filter (where ${orders.fulfillmentStatus} = 'returned')`.mapWith(Number),
      cancelled: sql<number>`count(*) filter (where ${orders.confirmationStatus} = 'cancelled')`.mapWith(Number),
    })
    .from(orders)
    .where(
      and(
        eq(orders.storeId, storeId),
        inArray(orders.customerId, customerIds),
        excludeOrderId ? ne(orders.id, excludeOrderId) : undefined,
      ),
    )
    .groupBy(orders.customerId);
  for (const r of rows) if (r.customerId) out.set(r.customerId, { delivered: r.delivered, returned: r.returned, cancelled: r.cancelled });
  return out;
}

// Raw sql`` params bypass column mapping: pass Dates as ISO strings + ::timestamptz.
/** The time an order "happened": when it was placed, else when we imported it. */
export const effectiveAt = sql<Date>`coalesce(${orders.orderPlacedAt}, ${orders.createdAt})`;

const DAY_MS = 86_400_000;

/** Existing non-cancelled orders for these phones whose effective time is within [from - 24h, to + 24h]. */
export async function openOrdersForPhones(
  q: DbOrTx,
  storeId: string,
  phones: string[],
  from: Date,
  to: Date,
): Promise<{ id: string; phoneE164: string; at: Date }[]> {
  if (phones.length === 0) return [];
  const rows = await q
    .select({ id: orders.id, phoneE164: orders.phoneE164, at: effectiveAt.mapWith((v: string | Date) => new Date(v)) })
    .from(orders)
    .where(
      and(
        eq(orders.storeId, storeId),
        inArray(orders.phoneE164, phones),
        ne(orders.confirmationStatus, 'cancelled'),
        sql`${effectiveAt} between ${new Date(from.getTime() - DAY_MS).toISOString()}::timestamptz and ${new Date(to.getTime() + DAY_MS).toISOString()}::timestamptz`,
      ),
    );
  return rows.filter((r): r is { id: string; phoneE164: string; at: Date } => r.phoneE164 !== null);
}

export function within24h(a: Date, b: Date): boolean {
  return Math.abs(a.getTime() - b.getTime()) <= DAY_MS;
}

export const MEDIAN_MIN_ORDERS = 20;

/** Median COD over the last 90 days, or null when the store has fewer than 20 orders in that window. */
export async function storeMedianCodPaisa(q: DbOrTx, storeId: string, now: Date): Promise<number | null> {
  const [row] = await q
    .select({
      n: count(),
      median: sql<string | null>`percentile_cont(0.5) within group (order by ${orders.codAmountPaisa})`,
    })
    .from(orders)
    .where(and(eq(orders.storeId, storeId), gte(orders.createdAt, new Date(now.getTime() - 90 * DAY_MS))));
  if (!row || row.n < MEDIAN_MIN_ORDERS || row.median === null) return null;
  // percentile_cont can return x.5 between two values; round to whole paisa.
  return Math.round(Number(row.median));
}
