import { describe, expect, it } from 'vitest';
import { isCommonPassword, loginSchema, passwordSchema, signupSchema } from './password-policy';

describe('passwordSchema', () => {
  it('enforces 10–128 chars', () => {
    expect(passwordSchema.safeParse('short1234').success).toBe(false);
    expect(passwordSchema.safeParse('a-good-long-passphrase').success).toBe(true);
    expect(passwordSchema.safeParse('x'.repeat(129)).success).toBe(false);
  });
  it('rejects common passwords case-insensitively', () => {
    expect(isCommonPassword('Pakistan123')).toBe(true);
    expect(passwordSchema.safeParse('1234567890').success).toBe(false);
  });
});

describe('signup/login schemas', () => {
  it('normalises email to trimmed lowercase', () => {
    const r = signupSchema.parse({ storeName: ' Kapra Co ', email: '  Ahmed@Example.COM ', password: 'correct horse battery' });
    expect(r).toEqual({ storeName: 'Kapra Co', email: 'ahmed@example.com', password: 'correct horse battery' });
  });
  it('rejects bad emails and short store names', () => {
    expect(signupSchema.safeParse({ storeName: 'K', email: 'nope', password: 'correct horse battery' }).success).toBe(false);
  });
  it('login only bounds the password, it does not apply policy', () => {
    expect(loginSchema.safeParse({ email: 'a@b.co', password: 'short' }).success).toBe(true);
    expect(loginSchema.safeParse({ email: 'a@b.co', password: '' }).success).toBe(false);
  });
});
