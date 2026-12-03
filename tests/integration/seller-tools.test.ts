import { describe, expect, it } from 'vitest';
import { sellerLink, submitCustomerDecision } from '@/lib/confirm/service';
import { listImportBatches, importOrders } from '@/lib/db/repo/imports';
import { storeInsights } from '@/lib/db/repo/insights';
import { findOrderId, fixPhone, getOrder, markReturned, markShipped, sellerConfirm } from '@/lib/db/repo/orders';
import { storeOverview } from '@/lib/db/repo/overview';
import { listQueue } from '@/lib/db/repo/queue';
import { buildManualOrder, MANUAL_BATCH } from '@/lib/domain/manual-order';
import { HEADER, importText, makeStore, orderByExternalId, row } from './helpers';

const HOUR = 3_600_000;

describe('send and follow-up queues', () => {
  it('moves an order from send to follow-up after 12 hours, then out once decided', async () => {
    const s = await makeStore();
    const other = await makeStore();
    await importText(s, HEADER + row('#1', '03001234567', 1000) + row('#2', '03007654321', 9000) + row('#bad', '12345'));
    const now = new Date();
    const q = await listQueue(s.storeId, 'send', now);
    expect(q.total).toBe(2); // the invalid phone can't be messaged
    expect(q.rows.map((r) => r.externalOrderId)).toEqual(['#2', '#1']); // same score: more cash first
    expect((await listQueue(other.storeId, 'send', now)).total).toBe(0);

    const id = q.rows[0]!.id;
    const link = await sellerLink(s.storeId, s.userId, id, 'issue');
    if (!link.ok) throw new Error('link');
    expect((await listQueue(s.storeId, 'send', new Date())).total).toBe(1);
    expect((await listQueue(s.storeId, 'followup', new Date())).total).toBe(0);
    const later = new Date(Date.now() + 13 * HOUR);
    expect((await listQueue(s.storeId, 'followup', later)).rows).toMatchObject([{ id, sendCount: 1 }]);
    expect((await listQueue(other.storeId, 'followup', later)).total).toBe(0);

    // A reminder reuses the valid link and uses the reminder text.
    const reminder = await sellerLink(s.storeId, s.userId, id, 'remind');
    if (!reminder.ok) throw new Error('remind');
    expect(reminder.link).toBe(link.link);
    expect(decodeURIComponent(reminder.waUrl)).toContain('yaad dehani');

    await submitCustomerDecision(link.link.split('/c/')[1], { kind: 'cancel', reason: 'found_cheaper' });
    expect((await listQueue(s.storeId, 'followup', later)).total).toBe(0);
    expect(await storeOverview(s.storeId)).toMatchObject({ total: 3, toSend: 1, awaiting: 0, invalidPhone: 1, everSent: 1, customerReplies: 1, everShipped: 0 });
  });
});

describe('fix phone', () => {
  it('only fixes invalid phones, links the customer history and stays tenant-scoped', async () => {
    const s = await makeStore();
    const b = await makeStore();
    await importText(s, HEADER + row('#old', '03001234567') + row('#bad', '12345'));
    const old = await orderByExternalId(s.storeId, '#old');
    const bad = await orderByExternalId(s.storeId, '#bad');
    const now = new Date();
    await markShipped(s.storeId, [old.id], { userId: s.userId, now });
    await markReturned(s.storeId, [old.id], { userId: s.userId, now });

    const args = { phoneRaw: '0300 1234567', phoneE164: '+923001234567', now };
    expect(await fixPhone(b.storeId, bad.id, args)).toEqual({ ok: false, error: 'NOT_FOUND' });
    expect(await fixPhone(s.storeId, old.id, args)).toEqual({ ok: false, error: 'INVALID_STATE' });
    expect(await fixPhone(s.storeId, bad.id, args)).toEqual({ ok: true });
    const fixed = await getOrder(s.storeId, bad.id);
    expect(fixed).toMatchObject({ phoneE164: '+923001234567', customerId: old.customerId });
    expect(fixed!.riskReasons.map((r) => r.code)).toContain('PRIOR_RETURNS_1');
    expect(await fixPhone(s.storeId, bad.id, args)).toEqual({ ok: false, error: 'INVALID_STATE' });
  });
});

describe('orders added by hand', () => {
  it('imports one order, refuses a duplicate number and stays out of the import list', async () => {
    const s = await makeStore();
    const built = buildManualOrder({ externalOrderId: 'IG-1', customerName: 'Ayesha', phone: '03001234567', address: 'House 1, Street 2, Gulberg', city: 'Lahore', codAmount: '2499', itemsSummary: '' });
    if (!built.ok) throw new Error('invalid');
    const input = { userId: s.userId, filename: MANUAL_BATCH, parsed: built.data, now: new Date() };
    expect((await importOrders(s.storeId, input)).imported).toBe(1);
    expect((await importOrders(s.storeId, input)).imported).toBe(0);
    expect(await findOrderId(s.storeId, 'IG-1')).not.toBeNull();
    expect(await listImportBatches(s.storeId)).toEqual([]);
  });
});

describe('insights', () => {
  it('counts outcomes by city, risk and confirmation for this store only', async () => {
    const s = await makeStore();
    const b = await makeStore();
    await importText(s, HEADER + row('#1', '03001234567') + row('#2', '03007654321'));
    const [o1, o2] = [await orderByExternalId(s.storeId, '#1'), await orderByExternalId(s.storeId, '#2')];
    const a = { userId: s.userId, now: new Date() };
    await sellerConfirm(s.storeId, o1.id, a);
    await markShipped(s.storeId, [o1.id, o2.id], a);
    await markReturned(s.storeId, [o2.id], a);
    const i = await storeInsights(s.storeId, new Date());
    expect(i.byCity).toMatchObject([{ delivered: 0, returned: 1 }]);
    expect(i.byConfirmation.find((r) => !r.confirmed)).toMatchObject({ returned: 1 });
    expect((await storeInsights(b.storeId, new Date())).byCity).toEqual([]);
  });
});
