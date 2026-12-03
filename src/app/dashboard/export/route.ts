/**
 * GET /dashboard/export?status=confirmed&fulfillment=pending (SPEC §9.5).
 * Auth required, store-scoped, formula-escaped CSV attachment.
 */
import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { getSession } from '@/lib/auth/session';
import { exportOrders } from '@/lib/db/repo/orders';
import { EXPORT_HEADERS, toCsv, toNationalPk } from '@/lib/domain/csv/export';
import { formatAmount } from '@/lib/domain/money';
import { requestLogger } from '@/lib/request-log';

const query = z.object({
  status: z.enum(['unsent', 'sent', 'confirmed', 'cancelled']).default('confirmed'),
  fulfillment: z.enum(['pending', 'shipped', 'delivered', 'returned']).default('pending'),
});

export async function GET(req: NextRequest) {
  const { log, elapsed } = await requestLogger();
  const session = await getSession();
  if (!session) return new Response('Unauthorized', { status: 401 });
  const q = query.safeParse({
    status: req.nextUrl.searchParams.get('status') ?? undefined,
    fulfillment: req.nextUrl.searchParams.get('fulfillment') ?? undefined,
  });
  if (!q.success) return new Response('Bad request', { status: 400 });

  const rows = await exportOrders(session.storeId, { confirmation: q.data.status, fulfillment: q.data.fulfillment });
  const csv = toCsv(
    EXPORT_HEADERS,
    rows.map((o) => [
      o.externalOrderId,
      o.customerName,
      o.phoneE164 ? toNationalPk(o.phoneE164) : o.phoneRaw,
      o.address,
      o.customerNote ?? '',
      o.city,
      formatAmount(o.codAmountPaisa).replace(/,/g, ''),
      o.itemsSummary,
    ]),
  );
  log.info({ event: 'export.csv', storeId: session.storeId, durationMs: elapsed(), rows: rows.length }, 'export');
  const date = new Date().toISOString().slice(0, 10);
  return new Response('﻿' + csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="rto-guard-${q.data.status}-${date}.csv"`,
      'Cache-Control': 'no-store',
    },
  });
}
