import 'server-only';
import { createHash } from 'node:crypto';
import { env } from '../env';

/**
 * Client IP (SPEC §10.4): on Vercel the first entry of x-forwarded-for is the
 * client (Vercel overwrites the header, so it can't be spoofed there).
 * Locally there's no proxy, so fall back to 127.0.0.1.
 */
export function clientIpFrom(headers: Headers): string {
  const xff = headers.get('x-forwarded-for');
  const first = xff?.split(',')[0]?.trim();
  return first || headers.get('x-real-ip')?.trim() || '127.0.0.1';
}

/** IPs are personal data: only a salted hash is ever used as a key or logged. */
export function hashIp(ip: string): string {
  return createHash('sha256').update(env.IP_HASH_SALT).update(':').update(ip).digest('hex').slice(0, 32);
}

export function clientIpHash(headers: Headers): string {
  return hashIp(clientIpFrom(headers));
}
