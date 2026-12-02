import 'server-only';
/**
 * Cookie sessions (SPEC §10.1).
 * - Token: 32 random bytes, base64url, only ever in the cookie.
 * - DB: sessions.id = sha256(token). A DB leak doesn't yield usable cookies.
 * - 30-day lifetime; sliding renewal when < 15 days remain.
 */
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import { env } from '../env';
import { deleteSession, extendSession, findActiveSession, insertSession } from '../db/repo/auth';
import { newSessionToken, sha256Hex } from '../security/random';

export const SESSION_COOKIE = 'rg_session';
const DAY_MS = 86_400_000;
export const SESSION_TTL_MS = 30 * DAY_MS;
const RENEW_BELOW_MS = 15 * DAY_MS;

export type SessionInfo = { userId: string; storeId: string };

export function sessionCookieOptions(maxAgeSec: number) {
  return {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/',
    maxAge: maxAgeSec,
  };
}

/** Call only from a Server Action or Route Handler (it sets a cookie). */
export async function startSession(userId: string, now = new Date()): Promise<void> {
  const token = newSessionToken();
  await insertSession(sha256Hex(token), userId, new Date(now.getTime() + SESSION_TTL_MS));
  (await cookies()).set(SESSION_COOKIE, token, sessionCookieOptions(SESSION_TTL_MS / 1000));
}

/** Call only from a Server Action or Route Handler. */
export async function endSession(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await deleteSession(sha256Hex(token));
  jar.delete(SESSION_COOKIE);
}

/**
 * Resolves the current session or null. Memoised per request with React
 * `cache` so a page plus its components hit the DB once.
 * Sliding renewal: extends the DB expiry here; the cookie's Max-Age is
 * refreshed by src/proxy.ts (Server Components can't set cookies).
 */
export const getSession = cache(async (): Promise<SessionInfo | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token || token.length > 100) return null;
  const idHash = sha256Hex(token);
  const now = new Date();
  const row = await findActiveSession(idHash, now);
  if (!row) return null;
  if (row.expiresAt.getTime() - now.getTime() < RENEW_BELOW_MS) {
    await extendSession(idHash, new Date(now.getTime() + SESSION_TTL_MS));
  }
  return { userId: row.userId, storeId: row.storeId };
});

/** For pages and Server Actions: redirects to /login when signed out. */
export async function requireSession(): Promise<SessionInfo> {
  const s = await getSession();
  if (!s) redirect('/login');
  return s;
}
