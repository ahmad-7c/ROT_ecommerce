/**
 * Password rules (SPEC §10.1): 10–128 chars, not in a small list of the
 * most common passwords. Pure; hashing lives in src/lib/auth/password.ts.
 */
import { z } from 'zod';

// A short, local list of the most-breached passwords that are >= 10 chars
// (shorter ones are already rejected by the length rule).
const COMMON = new Set([
  '1234567890', '0123456789', '12345678910', '1q2w3e4r5t', 'qwertyuiop', 'password1', 'password12',
  'password123', 'password1234', 'passw0rd123', 'iloveyou123', 'qwerty1234', 'qwerty12345', 'qwerty123456',
  '1qaz2wsx3edc', 'asdfghjkl1', 'zxcvbnm123', 'abcdefghij', 'abc1234567', 'abcd123456', 'aa12345678',
  'pakistan123', 'pakistan1947', 'pakistan786', 'pakistani123', 'karachi123', 'lahore1234', 'islamabad123',
  'muhammad123', 'mohammad123', 'allahuakbar', 'bismillah123', 'bismillah786', '786786786786', '1111111111',
  '0000000000', '9876543210', 'superman123', 'football123', 'baseball123', 'welcome123', 'welcome1234',
  'letmein123', 'admin12345', 'administrator', 'changeme123', 'trustno1234', 'monkey12345', 'dragon12345',
  'sunshine123', 'princess123', 'iloveyou12', 'starwars123', 'computer123', 'whatever123', 'qwertyqwerty',
]);

export function isCommonPassword(pw: string): boolean {
  return COMMON.has(pw.toLowerCase());
}

export const passwordSchema = z
  .string()
  .min(10, 'Password must be at least 10 characters')
  .max(128, 'Password must be at most 128 characters')
  .refine((pw) => !isCommonPassword(pw), { message: 'This password is too common. Choose another.' });

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email('Enter a valid email').max(254));

export const signupSchema = z.object({
  storeName: z.string().trim().min(2, 'Store name is too short').max(80, 'Store name is too long'),
  email: emailSchema,
  password: passwordSchema,
});

export const loginSchema = z.object({
  email: emailSchema,
  // Don't apply the full policy at login: just bound the size before hashing.
  password: z.string().min(1, 'Password is required').max(128),
});
