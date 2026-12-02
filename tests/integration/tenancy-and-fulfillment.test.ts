import { describe, expect, it } from 'vitest';
import { sellerLink } from '@/lib/confirm/service';
import { listRepeatRefusers } from '@/lib/db/repo/customers';
import { metricCounts } from '@/lib/db/repo/metrics';
import {
  exportOrders,
  getOrder,
  getOrderEvents,
  listOrders,
  markReturned,
  markShipped,
  sellerCancel,
  sellerConfirm,
} from '@/lib/db/repo/orders';
import { computeMetrics } from '@/lib/domain/metrics';
import { eventsOf, HEADER, importText, makeStore, orderByExternalId, row, sampleText } from './helpers';

describe('tenant isolation (SPEC §10.2)', () => {
  it("store B can't read, update or export store A's orders", async () => {
    const a = await makeStore('A');
    const b = await makeStore('B');
    await importText(a, HEADER + row('#1', '03001234567'));
    const o = await orderByExternalId(a.storeId, '#1');
    await sellerConfirm(a.storeId, o.id, { userId: a.userId, now: new Date() });

    const now = new Date();
    expect(await getOrder(b.storeId, o.id)).toBeNull();
    expect(await getOrderEvents(b.storeId, o.id)).toEqual([]);
    expect((await listOrders(b.storeId, {}, now)).rows).toEqual([]);
    expect(await sellerCancel(b.storeId, o.id, { userId: b.userId, now })).toEqual({ ok: false, error: 'NOT_FOUND' });
    expect(await markShipped(b.storeId, [o.id], { userId: b.userId, now })).toEqual({ updated: [], skipped: 1 });
    expect(await sellerLink(b.storeId, b.userId, o.id, 'issue')).toEqual({ ok: false, error: 'NOT_FOUND' });
    expect(await exportOrders(b.storeId, { confirmation: 'confirmed', fulfillment: 'pending' })).toEqual([]);

    // A's order untouched
    expect(await getOrder(a.storeId, o.id)).toMatchObject({ confirmationStatus: 'confirmed', fulfillmentStatus: 'pending' });
    expect(await exportOrders(a.storeId, { confirmation: 'confirmed', fulfillment: 'pending' })).toHaveLength(1);
  });
});

describe('fulfillment state machine (SPEC §6.2)', () => {
  it("can't ship a cancelled order; can't cancel a shipped one", async () => {
    const s = await makeStore();
    await importText(s, HEADER + row('#1', '03001234567') + row('#2', '03007654321'));
    const o1 = await orderByExternalId(s.storeId, '#1');
    const o2 = await orderByExternalId(s.storeId, '#2');
    const now = new Date();
    await sellerCancel(s.storeId, o1.id, { userId: s.userId, now });
    expect(await markShipped(s.storeId, [o1.id], { userId: s.userId, now })).toEqual({ updated: [], skipped: 1 });

    await sellerConfirm(s.storeId, o2.id, { userId: s.userId, now });
    expect((await markShipped(s.storeId, [o2.id], { userId: s.userId, now })).updated).toEqual([o2.id]);
    expect(await sellerCancel(s.storeId, o2.id, { userId: s.userId, now })).toEqual({ ok: false, error: 'INVALID_STATE' });
  });

  it('marking returned rescores the customer\'s other open orders', async () => {
    const s = await makeStore();
    const t0 = new Date('2026-11-01T10:00:00Z');
    await importText(s, HEADER + row('#old', '03001234567'), t0);
    const t1 = new Date('2026-11-10T10:00:00Z');
    await importText(s, HEADER + row('#open', '0300-1234567') + row('#other', '03009998887'), t1);
    const old = await orderByExternalId(s.storeId, '#old');
    const open = await orderByExternalId(s.storeId, '#open');
    const other = await orderByExternalId(s.storeId, '#other');
    expect(open.riskReasons.map((r) => r.code)).not.toContain('PRIOR_RETURNS_1');

    const t2 = new Date('2026-11-12T10:00:00Z');
    await markShipped(s.storeId, [old.id], { userId: s.userId, now: t2 });
    const res = await markReturned(s.storeId, [old.id], { userId: s.userId, now: t2 });
    expect(res).toMatchObject({ updated: [old.id], rescored: 1 });

    const after = await orderByExternalId(s.storeId, '#open');
    expect(after.riskReasons.map((r) => r.code)).toContain('PRIOR_RETURNS_1');
    expect(after.riskScore).toBeGreaterThan(open.riskScore);
    expect((await eventsOf(open.id)).map((e) => e.type)).toContain('rescored');
    // a different customer's order is not touched
    expect((await orderByExternalId(s.storeId, '#other')).scoredAt).toEqual(other.scoredAt);
  });
});

describe('customers & metrics (SPEC §12 Phase 5)', () => {
  it('lists repeat refusers and metrics match hand-calculated values', async () => {
    const s = await makeStore();
    await importText(s, sampleText('generic_orders.csv'));
    const id = async (x: string) => (await orderByExternalId(s.storeId, x)).id;
    const u = { userId: s.userId, now: new Date() };

    // #1001..#1005 confirmed, #1006 #1007 cancelled before ship, #1021 #1022 sent (links issued)
    for (const x of ['#1001', '#1002', '#1003', '#1004', '#1005']) await sellerConfirm(s.storeId, await id(x), u);
    for (const x of ['#1006', '#1007']) await sellerCancel(s.storeId, await id(x), u);
    for (const x of ['#1021', '#1022']) await sellerLink(s.storeId, s.userId, await id(x), 'issue');
    // ship #1001..#1004; deliver #1001 #1002 #1003; return #1004
    await markShipped(s.storeId, [await id('#1001'), await id('#1002'), await id('#1003'), await id('#1004')], u);
    const { markDelivered } = await import('@/lib/db/repo/orders');
    await markDelivered(s.storeId, [await id('#1001'), await id('#1002'), await id('#1003')], u);
    await markReturned(s.storeId, [await id('#1004')], u);

    const counts = await metricCounts(s.storeId, new Date());
    expect(counts).toMatchObject({ confirmed: 5, cancelled: 2, sent: 2, delivered: 3, returned: 1, cancelledBeforeShip: 2 });

    const m = computeMetrics(counts);
    expect(m.confirmationRate).toBeCloseTo(5 / 9);
    expect(m.rtoRate).toBe(0.25);
    expect(m.estimatedSavedPaisa).toBe(2 * 250 * 2 * 100); // Rs 1,000

    // Rs at risk = high-risk, not cancelled, not shipped. Computed independently:
    const { rows } = await listOrders(s.storeId, { risk: 'high' }, new Date());
    const expected = rows
      .filter((r) => r.confirmationStatus !== 'cancelled' && r.fulfillmentStatus === 'pending')
      .reduce((sum, r) => sum + r.codAmountPaisa, 0);
    expect(rows.length).toBeGreaterThan(0);
    expect(m.atRiskPaisa).toBe(expected);

    const refusers = await listRepeatRefusers(s.storeId);
    expect(refusers).toHaveLength(1);
    expect(refusers[0]).toMatchObject({ phoneE164: '+923451234570', returned: 1, delivered: 0 });
  });
});
