import { describe, expect, it } from 'vitest';
import { attemptLogin, registerAccount } from '@/lib/auth/service';

const PW = 'a sturdy passphrase 42';

describe('auth (SPEC §10.1, §10.4)', () => {
  it('signs up, logs in, rejects a bad password generically', async () => {
    const reg = await registerAccount({ storeName: 'Kapra Co', email: '  Owner@Example.test ', password: PW, ipHash: 'ip-a' });
    expect(reg.ok).toBe(true);
    expect(await attemptLogin({ email: 'owner@example.test', password: PW, ipHash: 'ip-a' })).toMatchObject({ ok: true });
    expect(await attemptLogin({ email: 'owner@example.test', password: 'wrong password!', ipHash: 'ip-a' })).toEqual({
      ok: false,
      error: 'INVALID_CREDENTIALS',
    });
    expect(await attemptLogin({ email: 'nobody@example.test', password: PW, ipHash: 'ip-a' })).toEqual({
      ok: false,
      error: 'INVALID_CREDENTIALS',
    });
  });

  it('rejects duplicate emails and weak passwords', async () => {
    await registerAccount({ storeName: 'One', email: 'dup@example.test', password: PW, ipHash: 'ip-b' });
    expect(await registerAccount({ storeName: 'Two', email: 'DUP@example.test', password: PW, ipHash: 'ip-c' })).toEqual({
      ok: false,
      error: 'EMAIL_TAKEN',
    });
    const weak = await registerAccount({ storeName: 'Three', email: 'w@example.test', password: 'pakistan123', ipHash: 'ip-d' });
    expect(weak).toMatchObject({ ok: false, error: 'VALIDATION' });
  });

  it('6th login attempt within a minute is rate-limited (per IP)', async () => {
    await registerAccount({ storeName: 'Kapra Co', email: 'rl@example.test', password: PW, ipHash: 'setup' });
    const results = [];
    for (let i = 0; i < 6; i++) {
      results.push(await attemptLogin({ email: `someone${i}@example.test`, password: 'wrong', ipHash: 'ip-attacker' }));
    }
    expect(results.slice(0, 5).every((r) => !r.ok && r.error === 'INVALID_CREDENTIALS')).toBe(true);
    expect(results[5]).toEqual({ ok: false, error: 'RATE_LIMITED' });
  });

  it('per-email limit applies across IPs, and blocks even the right password', async () => {
    await registerAccount({ storeName: 'Kapra Co', email: 'target@example.test', password: PW, ipHash: 'setup' });
    for (let i = 0; i < 5; i++) await attemptLogin({ email: 'target@example.test', password: 'wrong', ipHash: `ip-${i}` });
    expect(await attemptLogin({ email: 'target@example.test', password: PW, ipHash: 'ip-fresh' })).toEqual({
      ok: false,
      error: 'RATE_LIMITED',
    });
  });

  it('signup is limited to 3 per hour per IP', async () => {
    for (let i = 0; i < 3; i++) {
      expect((await registerAccount({ storeName: `S${i}`, email: `s${i}@example.test`, password: PW, ipHash: 'ip-signup' })).ok).toBe(true);
    }
    expect(await registerAccount({ storeName: 'S4', email: 's4@example.test', password: PW, ipHash: 'ip-signup' })).toEqual({
      ok: false,
      error: 'RATE_LIMITED',
    });
  });
});
