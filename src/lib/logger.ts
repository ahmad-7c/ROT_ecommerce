import 'server-only';
/**
 * pino JSON logger (SPEC §10.7). Never pass phone numbers, addresses, names,
 * tokens, session ids, passwords or CSV rows. Use maskPhone() if a phone hint
 * is really needed. The redact list is a safety net, not a licence.
 */
import pino from 'pino';
import { randomBytes } from 'node:crypto';

export const logger = pino({
  level: process.env.LOG_LEVEL ?? 'info',
  base: { app: 'rto-guard' },
  timestamp: pino.stdTimeFunctions.isoTime,
  redact: {
    paths: [
      'password', '*.password', 'token', '*.token', 'sessionId', '*.sessionId',
      'phone', '*.phone', 'phoneE164', '*.phoneE164', 'phone_raw', '*.phoneRaw',
      'address', '*.address', 'name', '*.customerName', 'email', '*.email',
      'cookie', 'req.headers.cookie',
    ],
    censor: '[redacted]',
  },
});

/** Short id shown to users next to a generic error so logs can be correlated. */
export function newErrorId(): string {
  return randomBytes(4).toString('hex');
}

export function logError(event: string, err: unknown, ctx: Record<string, unknown> = {}, log: pino.Logger = logger): string {
  const errorId = newErrorId();
  log.error({ ...ctx, event, errorId, err }, event);
  return errorId;
}
