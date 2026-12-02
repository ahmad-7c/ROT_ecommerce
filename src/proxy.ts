/**
 * Proxy (formerly middleware). NOT an auth boundary: every page, action and
 * route handler calls requireSession()/getSession() itself (SPEC §10.1).
 *
 * Two convenience jobs only:
 * 1. Signed-out visitors to /dashboard are redirected to /login early.
 * 2. Sliding cookie renewal: re-issue the session cookie with a fresh 30-day
 *    Max-Age. The DB row's expiry is the real limit; it's extended in getSession().
 */
import { NextResponse, type NextRequest } from 'next/server';

const SESSION_COOKIE = 'rg_session';
const MAX_AGE_SEC = 30 * 86_400;

export function proxy(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  if (!token) {
    return NextResponse.redirect(new URL('/login', request.url));
  }
  const res = NextResponse.next();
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
  matcher: ['/dashboard', '/dashboard/:path*'],
};
