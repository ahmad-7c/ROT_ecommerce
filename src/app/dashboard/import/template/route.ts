import { getSession } from '@/lib/auth/session';
import { GENERIC_TEMPLATE_CSV } from '@/lib/domain/csv/generic';

export async function GET() {
  if (!(await getSession())) return new Response('Unauthorized', { status: 401 });
  return new Response('﻿' + GENERIC_TEMPLATE_CSV, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="rto-guard-template.csv"',
      'Cache-Control': 'no-store',
    },
  });
}
