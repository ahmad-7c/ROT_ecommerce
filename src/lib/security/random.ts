import 'server-only';
import { createHash, randomBytes } from 'node:crypto';

/** 16 random bytes, base64url — the per-order confirmation link nonce. */
export function newLinkNonce(): string {
  return randomBytes(16).toString('base64url');
}

/** 32 random bytes, base64url — the raw session token (sent only in the cookie). */
export function newSessionToken(): string {
  return randomBytes(32).toString('base64url');
}

export function sha256Hex(input: string): string {
  return createHash('sha256').update(input).digest('hex');
}
