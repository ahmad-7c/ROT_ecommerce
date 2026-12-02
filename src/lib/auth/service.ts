import 'server-only';
/**
 * Sign-up / login logic without any Next.js request APIs, so it can be
 * integration-tested directly. Server Actions wrap these and set the cookie.
 */
import { createStoreWithUser, findUserByEmail } from '../db/repo/auth';
import { loginSchema, signupSchema } from '../domain/password-policy';
import { sha256Hex } from '../security/random';
import { hitRateLimit, RATE_LIMITS } from '../security/rate-limit';
import { hashPassword, verifyPassword } from './password';

export type LoginResult = { ok: true; userId: string } | { ok: false; error: 'INVALID_CREDENTIALS' | 'RATE_LIMITED' };

export async function attemptLogin(input: { email: unknown; password: unknown; ipHash: string }): Promise<LoginResult> {
  const parsed = loginSchema.safeParse({ email: input.email, password: input.password });
  // Rate-limit even malformed attempts, keyed by IP and (hashed) email.
  const emailKey = sha256Hex(typeof input.email === 'string' ? input.email.trim().toLowerCase() : '').slice(0, 32);
  const [byIp, byEmail] = await Promise.all([
    hitRateLimit(RATE_LIMITS.loginIp, input.ipHash),
    hitRateLimit(RATE_LIMITS.loginEmail, emailKey),
  ]);
  if (!byIp.ok || !byEmail.ok) return { ok: false, error: 'RATE_LIMITED' };
  if (!parsed.success) return { ok: false, error: 'INVALID_CREDENTIALS' };

  const user = await findUserByEmail(parsed.data.email);
  const valid = await verifyPassword(user?.passwordHash ?? null, parsed.data.password);
  if (!user || !valid) return { ok: false, error: 'INVALID_CREDENTIALS' };
  return { ok: true, userId: user.id };
}

export type SignupResult =
  | { ok: true; userId: string; storeId: string }
  | { ok: false; error: 'VALIDATION'; fieldErrors: Record<string, string[]> }
  | { ok: false; error: 'EMAIL_TAKEN' | 'RATE_LIMITED' };

export async function registerAccount(input: {
  storeName: unknown;
  email: unknown;
  password: unknown;
  ipHash: string;
}): Promise<SignupResult> {
  const parsed = signupSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, string[]> = {};
    for (const issue of parsed.error.issues) {
      const k = String(issue.path[0] ?? 'form');
      (fieldErrors[k] ??= []).push(issue.message);
    }
    return { ok: false, error: 'VALIDATION', fieldErrors };
  }
  const rl = await hitRateLimit(RATE_LIMITS.signupIp, input.ipHash);
  if (!rl.ok) return { ok: false, error: 'RATE_LIMITED' };

  const passwordHash = await hashPassword(parsed.data.password);
  const res = await createStoreWithUser({ storeName: parsed.data.storeName, email: parsed.data.email, passwordHash });
  if (!res.ok) return res;
  return { ok: true, userId: res.userId, storeId: res.storeId };
}
