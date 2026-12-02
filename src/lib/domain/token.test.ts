import { describe, expect, it } from 'vitest';
import { checkConfirmLink, createConfirmToken, isLinkReusable, linkExpiry, parseConfirmToken } from './token';

const SECRET = 'test-secret-that-is-at-least-32-bytes-long!!';
const ORDER_ID = '0b9c1f8e-3c2d-4a5b-9e6f-112233445566';
const NONCE = 'AAECAwQFBgcICQoLDA0ODw';
const NOW = new Date('2026-12-02T10:00:00Z');
const LATER = new Date('2026-12-05T10:00:00Z');

function order(overrides: Partial<{ linkNonce: string | null; linkExpiresAt: Date | null }> = {}) {
  return { id: ORDER_ID, linkNonce: NONCE, linkExpiresAt: LATER, ...overrides };
}

function verify(token: string, o = order(), now = NOW) {
  const parsed = parseConfirmToken(token);
  if (!parsed.ok) return parsed;
  if (parsed.orderId !== o.id) return { ok: false as const, error: 'WRONG_ORDER' as const };
  return checkConfirmLink({ parsedMac: parsed.mac, order: o, secret: SECRET, now });
}

describe('confirm token', () => {
  it('is 64 base64url chars and round-trips', () => {
    const t = createConfirmToken({ orderId: ORDER_ID, nonce: NONCE, secret: SECRET });
    expect(t).toMatch(/^[A-Za-z0-9_-]{64}$/);
    const parsed = parseConfirmToken(t);
    expect(parsed.ok && parsed.orderId).toBe(ORDER_ID);
    expect(verify(t)).toEqual({ ok: true });
  });

  it('is reproducible from the same nonce (resend) and case-insensitive on the id', () => {
    const a = createConfirmToken({ orderId: ORDER_ID, nonce: NONCE, secret: SECRET });
    const b = createConfirmToken({ orderId: ORDER_ID.toUpperCase(), nonce: NONCE, secret: SECRET });
    expect(a).toBe(b);
  });

  it('fails when the MAC is tampered', () => {
    const t = createConfirmToken({ orderId: ORDER_ID, nonce: NONCE, secret: SECRET });
    const last = t.at(-1) === 'A' ? 'B' : 'A';
    expect(verify(t.slice(0, -1) + last)).toEqual({ ok: false, error: 'BAD_MAC' });
  });

  it('fails with a different secret', () => {
    const t = createConfirmToken({ orderId: ORDER_ID, nonce: NONCE, secret: 'another-secret-also-32-bytes-long-xxxxx' });
    expect(verify(t)).toEqual({ ok: false, error: 'BAD_MAC' });
  });

  it('fails after the nonce is rotated (revocation)', () => {
    const t = createConfirmToken({ orderId: ORDER_ID, nonce: NONCE, secret: SECRET });
    expect(verify(t, order({ linkNonce: 'rotated-nonce-value-xyz' }))).toEqual({ ok: false, error: 'BAD_MAC' });
  });

  it('fails when the order has no nonce', () => {
    const t = createConfirmToken({ orderId: ORDER_ID, nonce: NONCE, secret: SECRET });
    expect(verify(t, order({ linkNonce: null }))).toEqual({ ok: false, error: 'NO_NONCE' });
  });

  it('fails when expired (and exactly at expiry)', () => {
    const t = createConfirmToken({ orderId: ORDER_ID, nonce: NONCE, secret: SECRET });
    expect(verify(t, order(), new Date('2026-12-06T00:00:00Z'))).toEqual({ ok: false, error: 'EXPIRED' });
    expect(verify(t, order(), LATER)).toEqual({ ok: false, error: 'EXPIRED' });
    expect(verify(t, order({ linkExpiresAt: null }))).toEqual({ ok: false, error: 'EXPIRED' });
  });

  it('fails on wrong length', () => {
    const t = createConfirmToken({ orderId: ORDER_ID, nonce: NONCE, secret: SECRET });
    expect(parseConfirmToken(t.slice(0, 63))).toEqual({ ok: false, error: 'MALFORMED' });
    expect(parseConfirmToken(t + 'A')).toEqual({ ok: false, error: 'MALFORMED' });
    expect(parseConfirmToken('')).toEqual({ ok: false, error: 'MALFORMED' });
  });

  it('fails on non-base64url input without throwing', () => {
    expect(() => parseConfirmToken('!'.repeat(64))).not.toThrow();
    expect(parseConfirmToken('!'.repeat(64))).toEqual({ ok: false, error: 'MALFORMED' });
    expect(parseConfirmToken('+/'.repeat(32))).toEqual({ ok: false, error: 'MALFORMED' });
    expect(parseConfirmToken(undefined)).toEqual({ ok: false, error: 'MALFORMED' });
    expect(parseConfirmToken(12345)).toEqual({ ok: false, error: 'MALFORMED' });
  });

  it('rejects a MAC of the wrong length without throwing', () => {
    expect(
      checkConfirmLink({ parsedMac: Buffer.alloc(5), order: order(), secret: SECRET, now: NOW }),
    ).toEqual({ ok: false, error: 'BAD_MAC' });
  });

  it('createConfirmToken throws for a non-UUID id (programming error)', () => {
    expect(() => createConfirmToken({ orderId: 'not-a-uuid', nonce: NONCE, secret: SECRET })).toThrow();
  });
});

describe('link helpers', () => {
  it('computes expiry from TTL hours', () => {
    expect(linkExpiry(NOW, 72).toISOString()).toBe('2026-12-05T10:00:00.000Z');
  });
  it('knows when a link can be reused', () => {
    expect(isLinkReusable(order(), NOW)).toBe(true);
    expect(isLinkReusable(order(), LATER)).toBe(false);
    expect(isLinkReusable(order({ linkNonce: null }), NOW)).toBe(false);
  });
});
