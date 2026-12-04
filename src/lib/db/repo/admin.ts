import 'server-only';
/**
 * Admin queries: the one deliberate exception to "every repo function takes
 * storeId first". They read across all stores, so only src/lib/auth/admin.ts
 * callers (behind requireAdmin) may use them.
 *
 * They return account details and order COUNTS only: never order rows,
 * customer names, phones or addresses. /privacy says so; keep it true.
 */
import { and, asc, count, eq, gte, sql, type SQL } from 'drizzle-orm';
import { db } from '../client';
import { orders, stores, users } from '../schema';
import type { AdminWindows } from '../../domain/admin';

export type AdminStoreRow = {
  storeId: string;
  storeName: string;
  ownerEmail: string | null;
  createdAt: Date;
  ordersToday: number;
  ordersWeek: number;
  ordersMonth: number;
  ordersTotal: number;
  confirmedWeek: number;
  lastOrderAt: Date | null;
};

export async function adminStoreStats(w: AdminWindows): Promise<AdminStoreRow[]> {
  const n = (cond: SQL | undefined) => sql<number>`count(*) filter (where ${cond})`.mapWith(Number);
  const perStore = db
    .select({
      storeId: orders.storeId,
      ordersToday: n(gte(orders.createdAt, w.today)).as('orders_today'),
      ordersWeek: n(gte(orders.createdAt, w.week)).as('orders_week'),
      ordersMonth: n(gte(orders.createdAt, w.month)).as('orders_month'),
      ordersTotal: sql<number>`count(*)`.mapWith(Number).as('orders_total'),
      confirmedWeek: n(and(gte(orders.createdAt, w.week), eq(orders.confirmationStatus, 'confirmed'))).as('confirmed_week'),
      lastOrderAt: sql<Date | null>`max(${orders.createdAt})`.as('last_order_at'),
    })
    .from(orders)
    .groupBy(orders.storeId)
    .as('per_store');

  // One user per store today; take the earliest in case that ever changes.
  const owner = db
    .selectDistinctOn([users.storeId], { storeId: users.storeId, email: users.email })
    .from(users)
    .orderBy(users.storeId, asc(users.createdAt))
    .as('owner');

  const rows = await db
    .select({
      storeId: stores.id,
      storeName: stores.name,
      ownerEmail: owner.email,
      createdAt: stores.createdAt,
      ordersToday: perStore.ordersToday,
      ordersWeek: perStore.ordersWeek,
      ordersMonth: perStore.ordersMonth,
      ordersTotal: perStore.ordersTotal,
      confirmedWeek: perStore.confirmedWeek,
      lastOrderAt: perStore.lastOrderAt,
    })
    .from(stores)
    .leftJoin(owner, eq(owner.storeId, stores.id))
    .leftJoin(perStore, eq(perStore.storeId, stores.id))
    .orderBy(sql`coalesce(${perStore.ordersWeek}, 0) desc`, sql`${stores.createdAt} desc`);

  return rows.map((r) => ({
    ...r,
    ordersToday: Number(r.ordersToday ?? 0),
    ordersWeek: Number(r.ordersWeek ?? 0),
    ordersMonth: Number(r.ordersMonth ?? 0),
    ordersTotal: Number(r.ordersTotal ?? 0),
    confirmedWeek: Number(r.confirmedWeek ?? 0),
    lastOrderAt: r.lastOrderAt ? new Date(r.lastOrderAt) : null,
  }));
}

export type DailyCount = { day: string; orders: number; signups: number };

/** Orders and sign-ups per Karachi day since `since`, newest first. Days with neither are left out. */
export async function adminDailyCounts(since: Date): Promise<DailyCount[]> {
  const day = (col: typeof orders.createdAt | typeof stores.createdAt) =>
    sql<string>`to_char(${col} at time zone 'Asia/Karachi', 'YYYY-MM-DD')`;
  const [o, s] = await Promise.all([
    db
      .select({ day: day(orders.createdAt), c: count() })
      .from(orders)
      .where(gte(orders.createdAt, since))
      .groupBy(sql`1`),
    db
      .select({ day: day(stores.createdAt), c: count() })
      .from(stores)
      .where(gte(stores.createdAt, since))
      .groupBy(sql`1`),
  ]);
  const map = new Map<string, DailyCount>();
  for (const r of o) map.set(r.day, { day: r.day, orders: Number(r.c), signups: 0 });
  for (const r of s) {
    const e = map.get(r.day) ?? { day: r.day, orders: 0, signups: 0 };
    e.signups = Number(r.c);
    map.set(r.day, e);
  }
  return [...map.values()].sort((a, b) => (a.day < b.day ? 1 : -1));
}
