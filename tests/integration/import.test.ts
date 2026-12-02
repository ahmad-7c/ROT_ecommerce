import { count, eq } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { db } from '@/lib/db/client';
import { getImportBatch } from '@/lib/db/repo/imports';
import { markDelivered, markReturned, markShipped, sellerConfirm } from '@/lib/db/repo/orders';
import { customers, orderEvents, orders } from '@/lib/db/schema';
import { HEADER, importText, makeStore, orderByExternalId, row, sampleText } from './helpers';

const orderCount = async (storeId: string) =>
  (await db.select({ n: count() }).from(orders).where(eq(orders.storeId, storeId)))[0]?.n;

describe('CSV import (SPEC §9)', () => {
  it('imports the generic sample with the expected counts', async () => {
    const s = await makeStore();
    const res = await importText(s, sampleText('generic_orders.csv'));
    expect(res).toMatchObject({ total: 28, imported: 26, duplicates: 0, skippedNonCod: 0, rejected: 2 });
    expect(await orderCount(s.storeId)).toBe(26);

    const batch = await getImportBatch(s.storeId, res.batchId);
    expect(batch).toMatchObject({ format: 'generic', acceptedCount: 26, rejectedCount: 2, duplicateCount: 0 });
    expect(batch?.errors.map((e) => e.externalOrderId)).toEqual(['#1018', '#1019']);

    // invalid phone → imported without a customer and scored INVALID_PHONE
    const bad = await orderByExternalId(s.storeId, '#1008');
    expect(bad.phoneE164).toBeNull();
    expect(bad.customerId).toBeNull();
    expect(bad.riskReasons.map((r) => r.code)).toContain('INVALID_PHONE');

    // imported + scored events for each order
    const [ev] = await db.select({ n: count() }).from(orderEvents).where(eq(orderEvents.storeId, s.storeId));
    expect(ev?.n).toBe(52);
  });

  it('imports the Shopify sample with the expected counts', async () => {
    const s = await makeStore();
    const res = await importText(s, sampleText('shopify_orders.csv'));
    expect(res).toMatchObject({ total: 12, imported: 10, duplicates: 0, skippedNonCod: 2, rejected: 0 });
    const o = await orderByExternalId(s.storeId, '#2001');
    expect(o.itemsSummary).toBe('Lawn Suit 3pc ×1, Dupatta ×2, Clutch ×1');
  });

  it('re-upload: everything is a duplicate and nothing changes', async () => {
    const s = await makeStore();
    await importText(s, sampleText('generic_orders.csv'));
    const before = await db.select().from(orders).where(eq(orders.storeId, s.storeId)).orderBy(orders.id);

    const again = await importText(s, sampleText('generic_orders.csv'));
    expect(again).toMatchObject({ total: 28, imported: 0, duplicates: 26, rejected: 2 });
    const after = await db.select().from(orders).where(eq(orders.storeId, s.storeId)).orderBy(orders.id);
    expect(after).toEqual(before);
  });

  it('never overwrites an existing confirmed order', async () => {
    const s = await makeStore();
    await importText(s, HEADER + row('#1', '03001234567', 1000));
    const o = await orderByExternalId(s.storeId, '#1');
    await sellerConfirm(s.storeId, o.id, { userId: s.userId, now: new Date() });

    const res = await importText(s, HEADER + row('#1', '03007654321', 9999, 'Someone Else'));
    expect(res).toMatchObject({ imported: 0, duplicates: 1 });
    const after = await orderByExternalId(s.storeId, '#1');
    expect(after).toMatchObject({ confirmationStatus: 'confirmed', codAmountPaisa: 100000, customerName: 'Ayesha Khan' });
  });

  it('history-based scoring works across two batches', async () => {
    const s = await makeStore();
    const t0 = new Date('2026-11-01T10:00:00Z');
    await importText(s, HEADER + row('#A1', '03001112223') + row('#A2', '03004445556'), t0);
    const now = new Date('2026-11-05T10:00:00Z');
    const a1 = await orderByExternalId(s.storeId, '#A1');
    const a2 = await orderByExternalId(s.storeId, '#A2');
    await markShipped(s.storeId, [a1.id, a2.id], { userId: s.userId, now });
    await markReturned(s.storeId, [a1.id], { userId: s.userId, now });
    await markDelivered(s.storeId, [a2.id], { userId: s.userId, now });

    const later = new Date('2026-11-20T10:00:00Z');
    await importText(s, HEADER + row('#B1', '0300-1112223') + row('#B2', '+92 300 4445556'), later);
    const b1 = await orderByExternalId(s.storeId, '#B1');
    const b2 = await orderByExternalId(s.storeId, '#B2');
    expect(b1.customerId).toBe(a1.customerId);
    expect(b1.riskReasons.map((r) => r.code)).toContain('PRIOR_RETURNS_1');
    expect(b2.riskReasons.map((r) => r.code)).toContain('TRUSTED_CUSTOMER');
    expect(b2.riskScore).toBe(0);
  });

  it('within-batch duplicate phone triggers DUPLICATE_RECENT on both orders', async () => {
    const s = await makeStore();
    await importText(s, sampleText('generic_orders.csv'));
    for (const id of ['#1012', '#1013']) {
      const o = await orderByExternalId(s.storeId, id);
      expect(o.riskReasons.map((r) => r.code)).toContain('DUPLICATE_RECENT');
    }
    const other = await orderByExternalId(s.storeId, '#1001');
    expect(other.riskReasons.map((r) => r.code)).not.toContain('DUPLICATE_RECENT');
  });

  it('upserts one customer per phone and keeps the latest name', async () => {
    const s = await makeStore();
    await importText(s, HEADER + row('#1', '03001234567', 100, 'Old Name') + row('#2', '0300-1234567', 100, 'New Name'));
    const cs = await db.select().from(customers).where(eq(customers.storeId, s.storeId));
    expect(cs).toHaveLength(1);
    expect(cs[0]?.lastNameSeen).toBe('New Name');
  });
});
