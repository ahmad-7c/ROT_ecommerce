'use server';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { attemptLogin, registerAccount } from '@/lib/auth/service';
import { endSession, startSession } from '@/lib/auth/session';
import { clientIpHash } from '@/lib/security/ip';
import { requestLogger } from '@/lib/request-log';

export type AuthFormState = { error?: string; fieldErrors?: Record<string, string[]> } | undefined;

export async function signupAction(_prev: AuthFormState, form: FormData): Promise<AuthFormState> {
  const { log, elapsed } = await requestLogger();
  const ipHash = clientIpHash(await headers());
  const res = await registerAccount({
    storeName: form.get('storeName'),
    email: form.get('email'),
    password: form.get('password'),
    ipHash,
  });
  if (!res.ok) {
    if (res.error === 'VALIDATION') return { fieldErrors: res.fieldErrors };
    if (res.error === 'RATE_LIMITED') return { error: 'Too many sign-ups from this network. Try again later.' };
    // Revealing "email taken" on signup is a deliberate UX trade-off; login stays generic.
    return { error: 'An account with this email already exists. Try logging in.' };
  }
  log.info({ event: 'auth.signup', storeId: res.storeId, durationMs: elapsed() }, 'signup');
  await startSession(res.userId);
  redirect('/dashboard');
}

export async function loginAction(_prev: AuthFormState, form: FormData): Promise<AuthFormState> {
  const { log, elapsed } = await requestLogger();
  const ipHash = clientIpHash(await headers());
  const res = await attemptLogin({ email: form.get('email'), password: form.get('password'), ipHash });
  if (!res.ok) {
    log.info({ event: 'auth.login_failed', reason: res.error, durationMs: elapsed() }, 'login failed');
    if (res.error === 'RATE_LIMITED') return { error: 'Too many attempts. Please wait a minute and try again.' };
    return { error: 'Invalid email or password' };
  }
  await startSession(res.userId);
  redirect('/dashboard');
}

export async function logoutAction(): Promise<void> {
  await endSession();
  redirect('/login');
}
