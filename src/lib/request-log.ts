import 'server-only';
import { randomUUID } from 'node:crypto';
import { headers } from 'next/headers';
import { logger } from './logger';

/**
 * Logger for the current request, carrying `requestId` (SPEC §10.7). On Vercel
 * it is the platform's x-vercel-id, so our lines match Vercel's request logs.
 * Call from pages, Server Actions and route handlers only (it reads headers()).
 */
export async function requestLogger() {
  const requestId = (await headers()).get('x-vercel-id') ?? randomUUID();
  const started = performance.now();
  return { log: logger.child({ requestId }), elapsed: () => Math.round(performance.now() - started) };
}
