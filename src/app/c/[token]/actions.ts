'use server';
/**
 * Customer decisions. POST only (Server Actions), token re-verified server-side
 * inside submitCustomerDecision, rate-limited per IP.
 */
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { submitCustomerDecision } from '@/lib/confirm/service';
import { requestLogger } from '@/lib/request-log';
import { clientIpHash } from '@/lib/security/ip';
import { hitRateLimit, RATE_LIMITS } from '@/lib/security/rate-limit';

const tokenSchema = z.string().regex(/^[A-Za-z0-9_-]{64}$/);

async function guard(token: unknown): Promise<string> {
  const t = tokenSchema.safeParse(token);
  if (!t.success) redirect('/c/invalid');
  const rl = await hitRateLimit(RATE_LIMITS.confirmPageIp, clientIpHash(await headers()));
  if (!rl.ok) redirect(`/c/${t.data}?d=limited`);
  return t.data;
}

export async function confirmOrderAction(token: string, form: FormData): Promise<void> {
  const t = await guard(token);
  const { log } = await requestLogger();
  await submitCustomerDecision(t, { kind: 'confirm', note: form.get('note') }, new Date(), log);
  // The page reads the real state from the DB; `d` only says what was attempted.
  redirect(`/c/${t}?d=confirm`);
}

export async function cancelOrderAction(token: string, form: FormData): Promise<void> {
  const t = await guard(token);
  const { log } = await requestLogger();
  await submitCustomerDecision(t, { kind: 'cancel', reason: form.get('reason') }, new Date(), log);
  redirect(`/c/${t}?d=cancel`);
}
