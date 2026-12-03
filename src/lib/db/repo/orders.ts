import 'server-only';
/**
 * Orders: queries and state transitions (SPEC §6).
 *
 * Every transition is ONE conditional UPDATE ... WHERE <expected state>
 * RETURNING, plus the event insert, in one transaction. Zero rows updated
 * means the transition was invalid or lost a race; we then re-read only to
 * report why. We never read-then-write.
 */
import { and, asc, count, desc, eq, ilike, inArray, lt, ne, or, sql, type SQL } from 'drizzle-orm';
import { db, type Tx } from '../client';
import { customers, orderEvents, orders, type ConfirmationStatus, type Order, type OrderEventType } from '../schema';
import { scoreOrder } from '../../domain/scoring';
import { EMPTY_HISTORY, effectiveAt, historyByCustomer, storeMedianCodPaisa } from './scoring-inputs';

// ───────────────────────────── queries ─────────────────────────────

export const PAGE_SIZE = 50;

export type OrderFilters = {
  confirmation?: ConfirmationStatus | 'expired';
  risk?: 'low' | 'medium' | 'high';
  fulfillment?: 'pending' | 'shipped' | 'delivered' | 'returned';
  q?: string;
  batch?: string;
  page?: number;
};

function escapeLike(s: string): string {
  return s.replace(/[\\%_]/g, (c) => '\\' + c);
}

function filterSql(storeId: string, f: OrderFilters, now: Date): SQL | undefined {
  const conds: (SQL | undefined)[] = [eq(orders.storeId, storeId)];
  if (f.confirmation === 'expired') {
    conds.push(eq(orders.confirmationStatus, 'sent'), lt(orders.linkExpiresAt, now));
  } else if (f.confirmation) {
    conds.push(eq(orders.confirmationStatus, f.confirmation));
  }
  if (f.risk) conds.push(eq(orders.riskLevel, f.risk));
  if (f.fulfillment) conds.push(eq(orders.fulfillmentStatus, f.fulfillment));
  if (f.batch) conds.push(eq(orders.importBatchId, f.batch));
  const q = f.q?.trim();
  if (q) {
    const byId = ilike(orders.externalOrderId, `%${escapeLike(q)}%`);
    // Exactly 4 digits also searches the last 4 digits of the phone.
    conds.push(/^\d{4}$/.test(q) ? or(byId, sql`right(${orders.phoneE164}, 4) = ${q}`) : byId);
  }
  return and(...conds);
}

export async function listOrders(storeId: string, f: OrderFilters, now: Date) {
  const where = filterSql(storeId, f, now);
  const page = Math.max(1, f.page ?? 1);
  const [rows, [total]] = await Promise.all([
    db
      .select({
        id: orders.id,
        externalOrderId: orders.externalOrderId,
        customerName: orders.customerName,
        phoneE164: orders.phoneE164,
        city: orders.city,
        codAmountPaisa: orders.codAmountPaisa,
        confirmationStatus: orders.confirmationStatus,
        fulfillmentStatus: orders.fulfillmentStatus,
        riskScore: orders.riskScore,
        riskLevel: orders.riskLevel,
        linkExpiresAt: orders.linkExpiresAt,
        cancelReason: orders.cancelReason,
        customerNote: orders.customerNote,
        createdAt: orders.createdAt,
      })
      .from(orders)
      .where(where)
      .orderBy(desc(orders.createdAt), desc(orders.externalOrderId), desc(orders.id))
      .limit(PAGE_SIZE)
      .offset((page - 1) * PAGE_SIZE),
    db.select({ n: count() }).from(orders).where(where),
  ]);
  return { rows, total: total?.n ?? 0, page, pageSize: PAGE_SIZE };
}

/** Store-scoped: an order from another store is simply "not found" (→ 404). */
export async function getOrder(storeId: string, orderId: string): Promise<Order | null> {
  const [row] = await db
    .select()
    .from(orders)
    .where(and(eq(orders.storeId, storeId), eq(orders.id, orderId)))
    .limit(1);
  return row ?? null;
}

export async function findOrderId(storeId: string, externalOrderId: string): Promise<string | null> {
  const [row] = await db
    .select({ id: orders.id })
    .from(orders)
    .where(and(eq(orders.storeId, storeId), eq(orders.externalOrderId, externalOrderId)))
    .limit(1);
  return row?.id ?? null;
}

export async function getOrderEvents(storeId: string, orderId: string) {
  return db
    .select({ id: orderEvents.id, type: orderEvents.type, actor: orderEvents.actor, metadata: orderEvents.metadata, createdAt: orderEvents.createdAt })
    .from(orderEvents)
    .where(and(eq(orderEvents.storeId, storeId), eq(orderEvents.orderId, orderId)))
    .orderBy(asc(orderEvents.createdAt), asc(orderEvents.id));
}

export async function customerHistory(storeId: string, customerId: string, excludeOrderId: string) {
  const m = await historyByCustomer(db, storeId, [customerId], excludeOrderId);
  return m.get(customerId) ?? EMPTY_HISTORY;
}

// ─────────────────────────── transitions ───────────────────────────

type Actor = { userId: string };

async function addEvent(
  tx: Tx,
  storeId: string,
  orderIds: string[],
  type: OrderEventType,
  actor: 'seller' | 'customer' | 'system',
  actorUserId: string | null,
  metadata: Record<string, unknown> = {},
) {
  if (orderIds.length === 0) return;
  await tx.insert(orderEvents).values(orderIds.map((orderId) => ({ storeId, orderId, type, actor, actorUserId, metadata })));
}

export type LinkResult =
  | { ok: true; order: Pick<Order, 'id' | 'linkNonce' | 'linkExpiresAt' | 'externalOrderId' | 'customerName' | 'phoneE164' | 'codAmountPaisa'> }
  | { ok: false; error: 'NOT_FOUND' | 'NO_PHONE' | 'ALREADY_DECIDED' };

const linkReturning = {
  id: orders.id,
  linkNonce: orders.linkNonce,
  linkExpiresAt: orders.linkExpiresAt,
  externalOrderId: orders.externalOrderId,
  customerName: orders.customerName,
  phoneE164: orders.phoneE164,
  codAmountPaisa: orders.codAmountPaisa,
};

async function linkFailure(storeId: string, orderId: string): Promise<LinkResult> {
  const o = await getOrder(storeId, orderId);
  if (!o) return { ok: false, error: 'NOT_FOUND' };
  if (!o.phoneE164) return { ok: false, error: 'NO_PHONE' };
  return { ok: false, error: 'ALREADY_DECIDED' };
}

/**
 * "Send on WhatsApp" / "Copy link" (SPEC §8.3): reuse the nonce while the
 * link is still valid, otherwise mint a new one; unsent → sent.
 * Both CASE expressions read the row's OLD values, so they agree.
 */
export async function issueLink(
  storeId: string,
  orderId: string,
  args: Actor & { newNonce: string; newExpiry: Date; now: Date },
): Promise<LinkResult> {
  const valid = sql`(${orders.linkNonce} is not null and ${orders.linkExpiresAt} > ${args.now.toISOString()}::timestamptz)`;
  return db.transaction(async (tx) => {
    const [row] = await tx
      .update(orders)
      .set({
        linkNonce: sql`case when ${valid} then ${orders.linkNonce} else ${args.newNonce} end`,
        linkExpiresAt: sql`case when ${valid} then ${orders.linkExpiresAt} else ${args.newExpiry.toISOString()}::timestamptz end`,
        confirmationStatus: 'sent',
        updatedAt: args.now,
      })
      .where(
        and(
          eq(orders.id, orderId),
          eq(orders.storeId, storeId),
          inArray(orders.confirmationStatus, ['unsent', 'sent']),
          sql`${orders.phoneE164} is not null`,
        ),
      )
      .returning(linkReturning);
    if (!row) return linkFailure(storeId, orderId);
    await addEvent(tx, storeId, [row.id], 'link_generated', 'seller', args.userId, { reused: row.linkNonce !== args.newNonce });
    return { ok: true, order: row };
  });
}

/** "Regenerate link": always rotate the nonce (revokes the old link) and reset expiry. */
export async function regenerateLink(
  storeId: string,
  orderId: string,
  args: Actor & { newNonce: string; newExpiry: Date; now: Date },
): Promise<LinkResult> {
  return db.transaction(async (tx) => {
    const [row] = await tx
      .update(orders)
      .set({ linkNonce: args.newNonce, linkExpiresAt: args.newExpiry, confirmationStatus: 'sent', updatedAt: args.now })
      .where(
        and(
          eq(orders.id, orderId),
          eq(orders.storeId, storeId),
          inArray(orders.confirmationStatus, ['unsent', 'sent']),
          sql`${orders.phoneE164} is not null`,
        ),
      )
      .returning(linkReturning);
    if (!row) return linkFailure(storeId, orderId);
    await addEvent(tx, storeId, [row.id], 'link_generated', 'seller', args.userId, { regenerated: true });
    return { ok: true, order: row };
  });
}

export type TransitionResult = { ok: true } | { ok: false; error: 'NOT_FOUND' | 'INVALID_STATE' | 'CANCELLED' };

async function transitionFailure(storeId: string, orderId: string): Promise<TransitionResult> {
  const o = await getOrder(storeId, orderId);
  if (!o) return { ok: false, error: 'NOT_FOUND' };
  return { ok: false, error: 'INVALID_STATE' };
}

/** Seller marks confirmed: unsent|sent → confirmed. */
export async function sellerConfirm(storeId: string, orderId: string, args: Actor & { now: Date }): Promise<TransitionResult> {
  return db.transaction(async (tx) => {
    const [row] = await tx
      .update(orders)
      .set({ confirmationStatus: 'confirmed', confirmationSource: 'seller_manual', decidedAt: args.now, updatedAt: args.now })
      .where(and(eq(orders.id, orderId), eq(orders.storeId, storeId), inArray(orders.confirmationStatus, ['unsent', 'sent'])))
      .returning({ id: orders.id });
    if (!row) return transitionFailure(storeId, orderId);
    await addEvent(tx, storeId, [row.id], 'seller_confirmed', 'seller', args.userId);
    return { ok: true };
  });
}

/** Seller cancels: unsent|sent → cancelled, or confirmed → cancelled while still pending fulfillment. */
export async function sellerCancel(storeId: string, orderId: string, args: Actor & { now: Date }): Promise<TransitionResult> {
  return db.transaction(async (tx) => {
    const [row] = await tx
      .update(orders)
      .set({ confirmationStatus: 'cancelled', confirmationSource: 'seller_manual', decidedAt: args.now, updatedAt: args.now })
      .where(
        and(
          eq(orders.id, orderId),
          eq(orders.storeId, storeId),
          or(
            inArray(orders.confirmationStatus, ['unsent', 'sent']),
            and(eq(orders.confirmationStatus, 'confirmed'), eq(orders.fulfillmentStatus, 'pending')),
          ),
        ),
      )
      .returning({ id: orders.id });
    if (!row) return transitionFailure(storeId, orderId);
    await addEvent(tx, storeId, [row.id], 'seller_cancelled', 'seller', args.userId);
    return { ok: true };
  });
}

/**
 * Replace an invalid phone (phone_e164 is null) on an order nobody has been
 * messaged about. Orders with a working phone are never edited: their link may
 * already be in someone's WhatsApp. Links the customer and rescores.
 */
export async function fixPhone(
  storeId: string,
  orderId: string,
  args: { phoneRaw: string; phoneE164: string; now: Date },
): Promise<TransitionResult> {
  return db.transaction(async (tx) => {
    const [row] = await tx
      .update(orders)
      .set({ phoneRaw: args.phoneRaw, phoneE164: args.phoneE164, updatedAt: args.now })
      .where(
        and(
          eq(orders.id, orderId),
          eq(orders.storeId, storeId),
          sql`${orders.phoneE164} is null`,
          eq(orders.confirmationStatus, 'unsent'),
          eq(orders.fulfillmentStatus, 'pending'),
        ),
      )
      .returning({ id: orders.id, name: orders.customerName });
    if (!row) return transitionFailure(storeId, orderId);
    const [c] = await tx
      .insert(customers)
      .values({ storeId, phoneE164: args.phoneE164, lastNameSeen: row.name })
      .onConflictDoUpdate({ target: [customers.storeId, customers.phoneE164], set: { lastNameSeen: row.name, updatedAt: args.now } })
      .returning({ id: customers.id });
    if (!c) throw new Error('customer upsert returned no row');
    await tx.update(orders).set({ customerId: c.id }).where(and(eq(orders.id, row.id), eq(orders.storeId, storeId)));
    await rescoreOpenOrders(tx, storeId, [c.id], args.now, { trigger: 'phone_fixed' });
    return { ok: true };
  });
}

export type BulkFulfillmentResult = { updated: string[]; skipped: number };

/**
 * pending → shipped (never a cancelled order). Set-based so bulk actions are
 * one statement; single-order actions pass one id.
 */
export async function markShipped(storeId: string, orderIds: string[], args: Actor & { now: Date }): Promise<BulkFulfillmentResult> {
  if (orderIds.length === 0) return { updated: [], skipped: 0 };
  return db.transaction(async (tx) => {
    const rows = await tx
      .update(orders)
      .set({ fulfillmentStatus: 'shipped', shippedAt: args.now, updatedAt: args.now })
      .where(
        and(
          eq(orders.storeId, storeId),
          inArray(orders.id, orderIds),
          eq(orders.fulfillmentStatus, 'pending'),
          ne(orders.confirmationStatus, 'cancelled'),
        ),
      )
      .returning({ id: orders.id });
    const updated = rows.map((r) => r.id);
    await addEvent(tx, storeId, updated, 'shipped', 'seller', args.userId);
    return { updated, skipped: orderIds.length - updated.length };
  });
}

/** shipped → delivered. */
export async function markDelivered(storeId: string, orderIds: string[], args: Actor & { now: Date }): Promise<BulkFulfillmentResult> {
  if (orderIds.length === 0) return { updated: [], skipped: 0 };
  return db.transaction(async (tx) => {
    const rows = await tx
      .update(orders)
      .set({ fulfillmentStatus: 'delivered', deliveredAt: args.now, updatedAt: args.now })
      .where(and(eq(orders.storeId, storeId), inArray(orders.id, orderIds), eq(orders.fulfillmentStatus, 'shipped')))
      .returning({ id: orders.id });
    const updated = rows.map((r) => r.id);
    await addEvent(tx, storeId, updated, 'delivered', 'seller', args.userId);
    return { updated, skipped: orderIds.length - updated.length };
  });
}

/**
 * shipped → returned, then rescore the affected customers' other open orders
 * (fulfillment pending, not cancelled) in the same transaction (SPEC §6.2).
 */
export async function markReturned(
  storeId: string,
  orderIds: string[],
  args: Actor & { now: Date },
): Promise<BulkFulfillmentResult & { rescored: number }> {
  if (orderIds.length === 0) return { updated: [], skipped: 0, rescored: 0 };
  return db.transaction(async (tx) => {
    const rows = await tx
      .update(orders)
      .set({ fulfillmentStatus: 'returned', returnedAt: args.now, updatedAt: args.now })
      .where(and(eq(orders.storeId, storeId), inArray(orders.id, orderIds), eq(orders.fulfillmentStatus, 'shipped')))
      .returning({ id: orders.id, customerId: orders.customerId });
    const updated = rows.map((r) => r.id);
    await addEvent(tx, storeId, updated, 'returned', 'seller', args.userId);
    const customerIds = [...new Set(rows.map((r) => r.customerId).filter((c): c is string => c !== null))];
    const rescored = await rescoreOpenOrders(tx, storeId, customerIds, args.now, { trigger: 'returned' });
    return { updated, skipped: orderIds.length - updated.length, rescored };
  });
}

/** Recompute risk for the customers' open orders; writes a `rescored` event (from → to) for each. */
export async function rescoreOpenOrders(
  tx: Tx,
  storeId: string,
  customerIds: string[],
  now: Date,
  meta: Record<string, unknown>,
): Promise<number> {
  if (customerIds.length === 0) return 0;
  const open = await tx
    .select()
    .from(orders)
    .where(
      and(
        eq(orders.storeId, storeId),
        inArray(orders.customerId, customerIds),
        eq(orders.fulfillmentStatus, 'pending'),
        ne(orders.confirmationStatus, 'cancelled'),
      ),
    );
  if (open.length === 0) return 0;
  const median = await storeMedianCodPaisa(tx, storeId, now);

  let n = 0;
  for (const o of open) {
    // Open orders never count as delivered/returned/cancelled, so excluding
    // "this order" from history is automatic; the query excludes it anyway.
    const history = (await historyByCustomer(tx, storeId, [o.customerId!], o.id)).get(o.customerId!) ?? EMPTY_HISTORY;
    const [recent] = await tx
      .select({ n: count() })
      .from(orders)
      .where(
        and(
          eq(orders.storeId, storeId),
          eq(orders.phoneE164, o.phoneE164 ?? ''),
          ne(orders.id, o.id),
          ne(orders.confirmationStatus, 'cancelled'),
          sql`abs(extract(epoch from (${effectiveAt} - ${(o.orderPlacedAt ?? o.createdAt).toISOString()}::timestamptz))) <= 86400`,
        ),
      );
    const r = scoreOrder({ order: o, history, recentOpenOrdersSamePhone: recent?.n ?? 0, storeMedianCodPaisa: median, now });
    await tx
      .update(orders)
      .set({ riskScore: r.score, riskLevel: r.level, riskReasons: r.reasons, scoringVersion: r.version, scoredAt: now, updatedAt: now })
      .where(and(eq(orders.id, o.id), eq(orders.storeId, storeId)));
    await addEvent(tx, storeId, [o.id], 'rescored', 'system', null, { ...meta, from: o.riskScore, to: r.score, level: r.level });
    n++;
  }
  return n;
}

// ─────────────────────────── export ───────────────────────────

export async function exportOrders(storeId: string, f: { confirmation: ConfirmationStatus; fulfillment: 'pending' | 'shipped' | 'delivered' | 'returned' }) {
  return db
    .select({
      externalOrderId: orders.externalOrderId,
      customerName: orders.customerName,
      phoneE164: orders.phoneE164,
      phoneRaw: orders.phoneRaw,
      address: orders.address,
      customerNote: orders.customerNote,
      city: orders.city,
      codAmountPaisa: orders.codAmountPaisa,
      itemsSummary: orders.itemsSummary,
    })
    .from(orders)
    .where(and(eq(orders.storeId, storeId), eq(orders.confirmationStatus, f.confirmation), eq(orders.fulfillmentStatus, f.fulfillment)))
    .orderBy(asc(orders.createdAt), asc(orders.id))
    .limit(10_000);
}

