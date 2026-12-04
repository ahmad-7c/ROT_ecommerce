import 'server-only';
/**
 * Admin access. An admin is a normal signed-in user whose email is listed in
 * ADMIN_EMAILS. Anyone else gets a 404, so /admin doesn't advertise itself.
 */
import { notFound } from 'next/navigation';
import { env } from '../env';
import { findUserEmail } from '../db/repo/auth';
import { isAdminEmail } from '../domain/admin';
import { requireSession, type SessionInfo } from './session';

export async function isAdmin(session: SessionInfo): Promise<boolean> {
  if (env.ADMIN_EMAILS.length === 0) return false;
  return isAdminEmail(await findUserEmail(session.userId), env.ADMIN_EMAILS);
}

/** For admin pages: signed out → /login; signed in but not admin → 404. */
export async function requireAdmin(): Promise<SessionInfo> {
  const s = await requireSession();
  if (!(await isAdmin(s))) notFound();
  return s;
}
