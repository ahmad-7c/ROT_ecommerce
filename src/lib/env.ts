import 'server-only';
/**
 * Validated environment (SPEC §10.6). Importing this module fails fast if
 * anything is missing or weak.
 */
import { z } from 'zod';
import { parseAdminEmails } from './domain/admin';

/** Secrets must carry >= 32 bytes of entropy; we require >= 43 base64url chars (32 bytes). */
const secret = z
  .string()
  .min(43, 'must be at least 32 random bytes (43+ base64url characters)');

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  DATABASE_URL: z.url(),
  DATABASE_PREPARE: z
    .enum(['true', 'false'])
    .default('true')
    .transform((v) => v === 'true'),
  APP_URL: z
    .url()
    .transform((u) => u.replace(/\/+$/, '')),
  CONFIRM_TOKEN_SECRET: secret,
  IP_HASH_SALT: secret,
  /** Comma-separated emails that may open /admin. Empty = nobody. */
  ADMIN_EMAILS: z.string().optional().transform(parseAdminEmails),
  LOG_LEVEL: z.enum(['trace', 'debug', 'info', 'warn', 'error', 'silent']).default('info'),
});

export type Env = z.infer<typeof schema>;

function load(): Env {
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    // Names only — never print values.
    const problems = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('\n  ');
    throw new Error(`Invalid environment:\n  ${problems}`);
  }
  return parsed.data;
}

export const env: Env = load();
