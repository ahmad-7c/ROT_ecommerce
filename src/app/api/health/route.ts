import { sql } from 'drizzle-orm';
import { db } from '@/lib/db/client';
import { logError } from '@/lib/logger';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await db.execute(sql`select 1`);
    return Response.json({ status: 'ok' }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    const errorId = logError('health.db_failed', err);
    return Response.json({ status: 'error', errorId }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }
}
