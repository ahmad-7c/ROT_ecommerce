import 'server-only';
import { hash, verify } from '@node-rs/argon2';

// OWASP argon2id minimums: m=19 MiB, t=2, p=1.
// `Algorithm` is a const enum, which isolatedModules can't import; 2 = Argon2id.
const ARGON2ID = 2;
const OPTIONS = { algorithm: ARGON2ID, memoryCost: 19456, timeCost: 2, parallelism: 1 } as const;

export function hashPassword(password: string): Promise<string> {
  return hash(password, OPTIONS);
}

let dummyHash: Promise<string> | undefined;

/**
 * Verifies a password. When the user doesn't exist, pass `null`: we still run
 * a full argon2 verify against a dummy hash so timing doesn't reveal which
 * emails are registered (SPEC §10.1).
 */
export async function verifyPassword(storedHash: string | null, password: string): Promise<boolean> {
  if (storedHash === null) {
    dummyHash ??= hashPassword('dummy-password-for-timing-equalisation');
    await verify(await dummyHash, password).catch(() => false);
    return false;
  }
  try {
    return await verify(storedHash, password);
  } catch {
    return false;
  }
}
