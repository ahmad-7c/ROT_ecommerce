import { and, eq, inArray } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { loadConfirmPage, sellerLink, submitCustomerDecision } from '@/lib/confirm/service';
import { db } from '@/lib/db/client';
import { orderEvents, orders } from '@/lib/db/schema';
import { eventsOf, HEADER, importText, makeStore, orderByExternalId, row } from './helpers';

async function setup() {
  const s = await makeStore('Kapra Co');
  await importText(s, HEADER + row('#1', '03001234567', 2499));
  const o = await orderByExternalId(s.storeId, '#1');
  const link = await sellerLink(s.storeId, s.userId, o.id, 'issue');
  if (!link.ok) throw new Error(link.error);
  const token = link.link.split('/c/')[1]!;
  return { s, o, link, token };
}

const decisionEvents = async (orderId: string) =>
  db
    .select()
    .from(orderEvents)
    .where(and(eq(orderEvents.orderId, orderId), inArray(orderEvents.type, ['confirmed', 'cancelled'])));

describe('confirmation link flow (SPEC §8)', () => {
  it('issuing a link sets status sent and builds a wa.me URL', async () => {
    const { s, o, link } = await setup();
    expect(link.waUrl).toMatch(/^https:\/\/wa\.me\/923001234567\?text=/);
    expect(decodeURIComponent(link.waUrl)).toContain('Kapra Co se aap ka order #1 (Rs 2,499');
    expect((await orderByExternalId(s.storeId, '#1')).confirmationStatus).toBe('sent');
    expect((await eventsOf(o.id)).map((e) => e.type)).toContain('link_generated');
  });

  it('resend reproduces the same link; regenerate revokes the old one', async () => {
    const { s, o, link, token } = await setup();
    const again = await sellerLink(s.storeId, s.userId, o.id, 'issue');
    expect(again.ok && again.link).toBe(link.link);

    const regen = await sellerLink(s.storeId, s.userId, o.id, 'regenerate');
    expect(regen.ok && regen.link).not.toBe(link.link);
    expect((await loadConfirmPage(token)).ok).toBe(false);
    expect((await submitCustomerDecision(token, { kind: 'confirm', note: '' })).ok).toBe(false);
  });

  it('GET loader never changes confirmation_status (link-preview bots)', async () => {
    const { s, token } = await setup();
    for (let i = 0; i < 3; i++) expect((await loadConfirmPage(token)).ok).toBe(true);
    const after = await orderByExternalId(s.storeId, '#1');
    expect(after.confirmationStatus).toBe('sent');
    expect(after.linkFirstViewedAt).not.toBeNull();
    // exactly one link_viewed event despite several GETs
    expect((await eventsOf(after.id)).filter((e) => e.type === 'link_viewed')).toHaveLength(1);
  });

  it('confirm stores the sanitised landmark note', async () => {
    const { s, token } = await setup();
    const r = await submitCustomerDecision(token, { kind: 'confirm', note: '  Near\u0000 the masjid gate ' });
    expect(r).toEqual({ ok: true, status: 'confirmed' });
    expect(await orderByExternalId(s.storeId, '#1')).toMatchObject({
      confirmationStatus: 'confirmed',
      confirmationSource: 'customer_link',
      customerNote: 'Near the masjid gate',
    });
  });

  it('double confirm is idempotent: second call says already confirmed, one event', async () => {
    const { o, token } = await setup();
    expect(await submitCustomerDecision(token, { kind: 'confirm', note: null })).toEqual({ ok: true, status: 'confirmed' });
    expect(await submitCustomerDecision(token, { kind: 'confirm', note: null })).toEqual({
      ok: false,
      error: 'ALREADY_SAME',
      status: 'confirmed',
    });
    expect(await submitCustomerDecision(token, { kind: 'cancel', reason: 'other' })).toEqual({
      ok: false,
      error: 'ALREADY_OTHER',
      status: 'confirmed',
    });
    expect(await decisionEvents(o.id)).toHaveLength(1);
  });

  it('concurrent confirm + cancel: exactly one wins, state and events consistent', async () => {
    for (let i = 0; i < 5; i++) {
      const { s, o, token } = await setup();
      const results = await Promise.all([
        submitCustomerDecision(token, { kind: 'confirm', note: null }),
        submitCustomerDecision(token, { kind: 'cancel', reason: 'found_cheaper' }),
      ]);
      const winners = results.filter((r) => r.ok);
      expect(winners).toHaveLength(1);
      const final = await orderByExternalId(s.storeId, '#1');
      expect(winners[0]).toMatchObject({ status: final.confirmationStatus });
      const evs = await decisionEvents(o.id);
      expect(evs).toHaveLength(1);
      expect(evs[0]?.type).toBe(final.confirmationStatus);
      await db.delete(orders).where(eq(orders.storeId, s.storeId));
    }
  });

  it('expired links are rejected on GET and POST', async () => {
    const { s, token } = await setup();
    const later = new Date(Date.now() + 73 * 3_600_000);
    expect((await loadConfirmPage(token, later)).ok).toBe(false);
    expect(await submitCustomerDecision(token, { kind: 'confirm', note: null }, later)).toEqual({ ok: false, error: 'LINK_INVALID' });
    expect((await orderByExternalId(s.storeId, '#1')).confirmationStatus).toBe('sent');
  });

  it('malformed and tampered tokens fail generically', async () => {
    const { token } = await setup();
    expect((await loadConfirmPage('nope')).ok).toBe(false);
    expect((await loadConfirmPage(token.slice(0, -1) + (token.endsWith('A') ? 'B' : 'A'))).ok).toBe(false);
  });

  it('orders without a valid phone get no link', async () => {
    const s = await makeStore();
    await importText(s, HEADER + row('#X', '12345'));
    const o = await orderByExternalId(s.storeId, '#X');
    expect(await sellerLink(s.storeId, s.userId, o.id, 'issue')).toEqual({ ok: false, error: 'NO_PHONE' });
  });
});
