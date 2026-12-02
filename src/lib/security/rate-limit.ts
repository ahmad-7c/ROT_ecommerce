import 'server-only';
/**
 * Postgres-backed fixed-window rate limiter (SPEC §10.4, ADR-005).
 * One atomic statement per hit: concurrent requests can't both read "4"
 * and both write "5", because the increment happens inside the UPSERT.
 */
import { sql } from 'drizzle-orm';
import { db } from '../db/client';
import { logger } from '../logger';

export type RateLimitRule = { name: string; limit: number; windowSec: number };

export const RATE_LIMITS = {
  loginIp: { name: 'login:ip', limit: 5, windowSec: 60 },
  loginEmail: { name: 'login:email', limit: 5, windowSec: 60 },
  signupIp: { name: 'signup:ip', limit: 3, windowSec: 3600 },
  confirmPageIp: { name: 'c:ip', limit: 30, windowSec: 60 },
  importStore: { name: 'import:store', limit: 10, windowSec: 3600 },
} as const satisfies Record<string, RateLimitRule>;

export type RateLimitResult = { ok: boolean; count: number; retryAfterSec: number };

/** Start of the fixed window containing `now`. */
export function windowStart(now: Date, windowSec: number): Date {
  const ms = windowSec * 1000;
  return new Date(Math.floor(now.getTime() / ms) * ms);
}

export async function hitRateLimit(rule: RateLimitRule, subject: string, now = new Date()): Promise<RateLimitResult> {
  const key = `${rule.name}:${subject}`;
  const start = windowStart(now, rule.windowSec);

  const rows = await db.execute<{ count: number }>(sql`
    insert into rate_limits (key, window_start, count)
    values (${key}, ${start.toISOString()}::timestamptz, 1)
    on conflict (key, window_start) do update set count = rate_limits.count + 1
    returning count
  `);
  const count = Number(rows[0]?.count ?? 1);

  // Opportunistic cleanup on ~1% of calls; failures here must not block requests.
  if (Math.random() < 0.01) {
    db.execute(sql`delete from rate_limits where window_start < now() - interval '1 day'`).catch((err: unknown) =>
      logger.warn({ event: 'rate_limit.cleanup_failed', err }, 'rate limit cleanup failed'),
    );
  }

  const retryAfterSec = Math.max(1, Math.ceil((start.getTime() + rule.windowSec * 1000 - now.getTime()) / 1000));
  return { ok: count <= rule.limit, count, retryAfterSec };
}
