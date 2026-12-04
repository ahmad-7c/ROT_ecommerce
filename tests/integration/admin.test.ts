/** Admin counts: across stores, by Karachi day windows, counts only. */
import { eq } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { db } from '@/lib/db/client';
import { adminDailyCounts, adminStoreStats } from '@/lib/db/repo/admin';
import { orders, stores } from '@/lib/db/schema';
import { adminTotals, adminWindows } from '@/lib/domain/admin';
import { HEADER, importText, makeStore, orderByExternalId, row } from './helpers';

const now = new Date();
const daysAgo = (d: number) => new Date(now.getTime() - d * 86_400_000);

async function setCreated(storeId: string, ext: string, at: Date) {
  const o = await orderByExternalId(storeId, ext);
  await db.update(orders).set({ createdAt: at }).where(eq(orders.id, o.id));
}

describe('admin store stats', () => {
  it('counts each store’s orders by window and sorts busiest first', async () => {
    const quiet = await makeStore('Quiet Store');
    const busy = await makeStore('Busy Store');
    const empty = await makeStore('Empty Store');
    await db.update(stores).set({ createdAt: daysAgo(40) }).where(eq(stores.id, quiet.storeId));

    await importText(busy, HEADER + row('#1', '03001234567') + row('#2', '03007654321') + row('#3', '03011234567') + row('#4', '03021234567'));
    await setCreated(busy.storeId, '#3', daysAgo(10)); // in 30 days only
    await setCreated(busy.storeId, '#4', daysAgo(60)); // all time only
    await db
      .update(orders)
      .set({ confirmationStatus: 'confirmed' })
      .where(eq(orders.id, (await orderByExternalId(busy.storeId, '#1')).id));

    await importText(quiet, HEADER + row('#9', '03001234567'));
    await setCreated(quiet.storeId, '#9', daysAgo(20));

    const w = adminWindows(now);
    const rows = await adminStoreStats(w);
    expect(rows.map((r) => r.storeName)).toEqual(['Busy Store', 'Empty Store', 'Quiet Store']);

    const b = rows[0]!;
    expect(b).toMatchObject({ ordersToday: 2, ordersWeek: 2, confirmedWeek: 1, ordersMonth: 3, ordersTotal: 4 });
    expect(b.ownerEmail).toMatch(/@example\.test$/);
    expect(b.lastOrderAt).toBeInstanceOf(Date);

    const e = rows.find((r) => r.storeId === empty.storeId)!;
    expect(e).toMatchObject({ ordersToday: 0, ordersWeek: 0, ordersMonth: 0, ordersTotal: 0, lastOrderAt: null });

    const t = adminTotals(rows, w);
    expect(t).toMatchObject({ stores: 3, newStoresWeek: 2, activeStoresWeek: 1, ordersToday: 2, ordersWeek: 2, ordersMonth: 4, ordersTotal: 5 });
  });

  it('returns no customer fields', async () => {
    const s = await makeStore();
    await importText(s, HEADER + row('#1', '03001234567', 1500, 'Secret Name'));
    const [r] = await adminStoreStats(adminWindows(now));
    expect(JSON.stringify(r)).not.toMatch(/Secret Name|03001234567|Gulberg/);
  });
});

describe('admin daily counts', () => {
  it('groups orders and sign-ups by Karachi day, newest first', async () => {
    const s = await makeStore();
    await importText(s, HEADER + row('#1', '03001234567') + row('#2', '03007654321') + row('#3', '03011234567'));
    await setCreated(s.storeId, '#3', daysAgo(2));
    const w = adminWindows(now);
    const daily = await adminDailyCounts(w.week);
    expect(daily[0]).toMatchObject({ orders: 2, signups: 1 });
    expect(daily.reduce((n, d) => n + d.orders, 0)).toBe(3);
    expect(daily.map((d) => d.day)).toEqual([...daily.map((d) => d.day)].sort().reverse());
  });
});
