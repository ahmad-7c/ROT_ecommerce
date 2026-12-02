import 'server-only';
/**
 * Queries for the public /c/[token] page. These are the only order queries
 * not scoped by a session storeId: the verified token IS the authorization
 * (SPEC §8.1). Callers must verify the token before using anything here,
 * and every write re-checks the nonce/expiry in its WHERE clause.
 */
import { and, eq, gt, isNull, sql } from 'drizzle-orm';
import { db } from '../client';
import { orderEvents, orders, stores } from '../schema';
import type { CancelReasonCode } from '../../domain/text';

export async function getOrderForLink(orderId: string) {
  const [row] = await db
    .select({
      id: orders.id,
      storeId: orders.storeId,
      storeName: stores.name,
      externalOrderId: orders.externalOrderId,
      customerName: orders.customerName,
      phoneE164: orders.phoneE164,
      address: orders.address,
      city: orders.city,
      codAmountPaisa: orders.codAmountPaisa,
      itemsSummary: orders.itemsSummary,
      confirmationStatus: orders.confirmationStatus,
      linkNonce: orders.linkNonce,
      linkExpiresAt: orders.linkExpiresAt,
      customerNote: orders.customerNote,
    })
    .from(orders)
    .innerJoin(stores, eq(stores.id, orders.storeId))
    .where(eq(orders.id, orderId))
    .limit(1);
  return row ?? null;
}

export type LinkOrder = NonNullable<Awaited<ReturnType<typeof getOrderForLink>>>;

/**
 * Best-effort, GET-safe: records the first view only. Touches nothing but
 * link_first_viewed_at, never confirmation state.
 */
export async function recordFirstView(orderId: string, storeId: string, now: Date): Promise<void> {
  await db.transaction(async (tx) => {
    const [row] = await tx
      .update(orders)
      .set({ linkFirstViewedAt: now })
      .where(and(eq(orders.id, orderId), eq(orders.storeId, storeId), isNull(orders.linkFirstViewedAt)))
      .returning({ id: orders.id });
    if (row) await tx.insert(orderEvents).values({ storeId, orderId, type: 'link_viewed', actor: 'customer' });
  });
}


export type DecisionResult =
  | { ok: true; status: 'confirmed' | 'cancelled' }
  | { ok: false; error: 'ALREADY_SAME'; status: 'confirmed' | 'cancelled' }
  | { ok: false; error: 'ALREADY_OTHER'; status: 'confirmed' | 'cancelled' }
  | { ok: false; error: 'LINK_INVALID' };

/**
 * The customer's decision. First decision wins: the UPDATE only matches while
 * status = 'sent' AND the nonce we verified is still current AND unexpired.
 * Two concurrent requests (confirm + cancel) serialize on the row lock; the
 * loser re-evaluates the WHERE, matches 0 rows, and reports the winner's state.
 */
export async function decideAsCustomer(
  order: Pick<LinkOrder, 'id' | 'storeId' | 'linkNonce'>,
  decision: { kind: 'confirm'; note: string | null } | { kind: 'cancel'; reason: CancelReasonCode | null },
  now: Date,
): Promise<DecisionResult> {
  const status = decision.kind === 'confirm' ? ('confirmed' as const) : ('cancelled' as const);
  const result = await db.transaction(async (tx) => {
    const [row] = await tx
      .update(orders)
      .set({
        confirmationStatus: status,
        confirmationSource: 'customer_link',
        decidedAt: now,
        updatedAt: now,
        ...(decision.kind === 'confirm' ? { customerNote: decision.note } : { cancelReason: decision.reason }),
      })
      .where(
        and(
          eq(orders.id, order.id),
          eq(orders.storeId, order.storeId),
          eq(orders.confirmationStatus, 'sent'),
          eq(orders.linkNonce, order.linkNonce ?? sql`null`),
          gt(orders.linkExpiresAt, now),
        ),
      )
      .returning({ id: orders.id });
    if (!row) return null;
    await tx.insert(orderEvents).values({
      storeId: order.storeId,
      orderId: order.id,
      type: status,
      actor: 'customer',
      metadata: decision.kind === 'confirm' ? { hasNote: decision.note !== null } : { reason: decision.reason },
    });
    return { ok: true as const, status };
  });
  if (result) return result;

  // Lost the race or already decided: report the current state.
  const [cur] = await db
    .select({ status: orders.confirmationStatus })
    .from(orders)
    .where(eq(orders.id, order.id))
    .limit(1);
  if (cur?.status === 'confirmed' || cur?.status === 'cancelled') {
    return cur.status === status
      ? { ok: false, error: 'ALREADY_SAME', status: cur.status }
      : { ok: false, error: 'ALREADY_OTHER', status: cur.status };
  }
  return { ok: false, error: 'LINK_INVALID' };
}
