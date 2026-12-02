import 'server-only';
/**
 * Confirmation-link tokens (SPEC §8.1, ADR-002).
 *
 *   token = base64url( orderIdBytes(16) ‖ HMAC-SHA256(secret, "confirm:v1:<orderId>:<nonce>") )
 *         = 48 bytes → exactly 64 base64url characters.
 *
 * Nothing about the token is stored. The order row keeps `link_nonce`; the
 * same (orderId, nonce) always reproduces the same token (resend), and
 * rotating the nonce makes every older token fail the MAC check (revoke).
 *
 * Pure: the secret, nonce and `now` are passed in. Randomness for new
 * nonces lives in src/lib/security/random.ts.
 */
import { createHmac, timingSafeEqual } from 'node:crypto';

const ID_BYTES = 16;
const MAC_BYTES = 32;
export const TOKEN_BYTES = ID_BYTES + MAC_BYTES; // 48
export const TOKEN_CHARS = 64;
const TOKEN_RE = /^[A-Za-z0-9_-]{64}$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

function uuidToBytes(uuid: string): Buffer {
  const id = uuid.toLowerCase();
  if (!UUID_RE.test(id)) throw new Error('orderId must be a UUID');
  return Buffer.from(id.replace(/-/g, ''), 'hex');
}

function bytesToUuid(b: Buffer): string {
  const h = b.toString('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

function mac(secret: string, orderId: string, nonce: string): Buffer {
  return createHmac('sha256', secret).update(`confirm:v1:${orderId.toLowerCase()}:${nonce}`).digest();
}

export function createConfirmToken(args: { orderId: string; nonce: string; secret: string }): string {
  const idBytes = uuidToBytes(args.orderId);
  return Buffer.concat([idBytes, mac(args.secret, args.orderId, args.nonce)]).toString('base64url');
}

export type ParsedToken = { ok: true; orderId: string; mac: Buffer } | { ok: false; error: 'MALFORMED' };

/**
 * Step 1 of verification: shape only. Never throws on garbage input.
 * The regex runs first because Buffer.from(..., 'base64url') silently skips
 * invalid characters instead of failing.
 */
export function parseConfirmToken(token: unknown): ParsedToken {
  if (typeof token !== 'string' || !TOKEN_RE.test(token)) return { ok: false, error: 'MALFORMED' };
  const bytes = Buffer.from(token, 'base64url');
  if (bytes.length !== TOKEN_BYTES) return { ok: false, error: 'MALFORMED' };
  return { ok: true, orderId: bytesToUuid(bytes.subarray(0, ID_BYTES)), mac: bytes.subarray(ID_BYTES) };
}

export type LinkCheck =
  | { ok: true }
  | { ok: false; error: 'NO_NONCE' | 'BAD_MAC' | 'EXPIRED' };

/**
 * Step 2, after the caller loaded the order by `parsed.orderId`:
 * nonce present → MAC equal (constant time) → not expired. The caller must
 * show the same generic page for every failure; the code is for logs only.
 */
export function checkConfirmLink(args: {
  parsedMac: Buffer;
  order: { id: string; linkNonce: string | null; linkExpiresAt: Date | null };
  secret: string;
  now: Date;
}): LinkCheck {
  const { order } = args;
  if (!order.linkNonce) return { ok: false, error: 'NO_NONCE' };
  const expected = mac(args.secret, order.id, order.linkNonce);
  if (args.parsedMac.length !== expected.length || !timingSafeEqual(args.parsedMac, expected)) {
    return { ok: false, error: 'BAD_MAC' };
  }
  if (!order.linkExpiresAt || order.linkExpiresAt.getTime() <= args.now.getTime()) {
    return { ok: false, error: 'EXPIRED' };
  }
  return { ok: true };
}

/** now + ttlHours, used when (re)generating a link. */
export function linkExpiry(now: Date, ttlHours: number): Date {
  return new Date(now.getTime() + ttlHours * 3_600_000);
}

/** A still-usable link can be resent as-is; otherwise a fresh nonce is needed. */
export function isLinkReusable(order: { linkNonce: string | null; linkExpiresAt: Date | null }, now: Date): boolean {
  return order.linkNonce !== null && order.linkExpiresAt !== null && order.linkExpiresAt.getTime() > now.getTime();
}
