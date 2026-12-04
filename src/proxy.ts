/**
 * Proxy (formerly middleware). NOT an auth boundary: every page, action and
 * route handler calls requireSession()/getSession() itself (SPEC §10.1).
 *
 * Two convenience jobs only:
 * 1. Signed-out visitors to /dashboard and /admin are redirected to /login early.
 * 2. Sliding cookie renewal on page loads: re-issue the session cookie with a
 *    fresh 30-day Max-Age. Never on POST: logout is a Server Action that deletes
 *    this cookie, and re-issuing it in the same response would compete with that. The DB row's expiry is the real limit; it's extended in getSession().
 */
import { NextResponse, type NextRequest } from 'next/server';

const SESSION_COOKIE = 'rg_session';
/** 32 random bytes as base64url; anything else was not issued by us. */
const TOKEN_SHAPE = /^[A-Za-z0-9_-]{43}$/;
const MAX_AGE_SEC = 30 * 86_400;

export function proxy(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  if (!token || !TOKEN_SHAPE.test(token)) {
    return NextResponse.redirect(new URL('/login', request.url));
  }
  const res = NextResponse.next();
  if (request.method !== 'GET') return res;
  // Background fetches (link prefetches) can finish after logout and would bring
  // the deleted cookie back, so only full page loads renew it.
  const dest = request.headers.get('sec-fetch-dest');
  if (dest && dest !== 'document') return res;
  res.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: MAX_AGE_SEC,
  });
  return res;
}

export const config = {
  matcher: ['/dashboard', '/dashboard/:path*', '/admin', '/admin/:path*'],
};
