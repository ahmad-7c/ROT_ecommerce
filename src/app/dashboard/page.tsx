import type { Metadata } from 'next';
import Link from 'next/link';
import { z } from 'zod';
import { ConfirmationBadge, DidNotOrderBadge, FulfillmentBadge, RiskBadge } from '@/components/status-badges';
import { buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { requireSession } from '@/lib/auth/session';
import { listImportBatches } from '@/lib/db/repo/imports';
import { metricCounts } from '@/lib/db/repo/metrics';
import { listOrders } from '@/lib/db/repo/orders';
import { computeMetrics, formatPercent } from '@/lib/domain/metrics';
import { formatRupees } from '@/lib/domain/money';
import { maskPhone } from '@/lib/domain/phone';
import { confirmationView, formatPktDate } from '@/lib/ui/format';
import { fulfillmentAction } from './actions';
import { BulkShipButton, SelectAll } from './client-bits';
import { Notice } from './notice';

export const metadata: Metadata = { title: 'Orders' };

const filtersSchema = z.object({
  confirmation: z.enum(['unsent', 'sent', 'expired', 'confirmed', 'cancelled']).optional().catch(undefined),
  risk: z.enum(['low', 'medium', 'high']).optional().catch(undefined),
  fulfillment: z.enum(['pending', 'shipped', 'delivered', 'returned']).optional().catch(undefined),
  q: z.string().trim().max(64).optional().catch(undefined),
  batch: z.uuid().optional().catch(undefined),
  page: z.coerce.number().int().min(1).max(10_000).optional().catch(undefined),
});

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || undefined;

export default async function OrdersPage({ searchParams }: PageProps<'/dashboard'>) {
  const { storeId } = await requireSession();
  const sp = await searchParams;
  const filters = filtersSchema.parse({
    confirmation: one(sp.confirmation),
    risk: one(sp.risk),
    fulfillment: one(sp.fulfillment),
    q: one(sp.q),
    batch: one(sp.batch),
    page: one(sp.page),
  });
  const now = new Date();
  const [list, counts, batches] = await Promise.all([
    listOrders(storeId, filters, now),
    metricCounts(storeId, now),
    listImportBatches(storeId),
  ]);
  const m = computeMetrics(counts);
  const totalPages = Math.max(1, Math.ceil(list.total / list.pageSize));

  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(filters)) if (v !== undefined && k !== 'page') qs.set(k, String(v));
  const pageHref = (p: number) => `/dashboard?${new URLSearchParams({ ...Object.fromEntries(qs), page: String(p) })}`;

  return (
    <div className="flex flex-col gap-6">
      <Notice sp={sp} />

      <section className="grid grid-cols-2 gap-3 md:grid-cols-4" aria-label="Last 30 days">
        <Metric title="Confirmation rate" value={formatPercent(m.confirmationRate)} hint="confirmed ÷ (confirmed + cancelled + awaiting)" />
        <Metric title="Rs at risk" value={formatRupees(m.atRiskPaisa)} hint="high-risk orders not cancelled or shipped" />
        <Metric title="RTO rate" value={formatPercent(m.rtoRate)} hint="returned ÷ (delivered + returned)" />
        <Metric title="Estimated saved" value={formatRupees(m.estimatedSavedPaisa)} hint="estimate: cancelled before ship × shipping × 2" />
      </section>

      <form method="get" className="flex flex-wrap items-end gap-2 text-sm" aria-label="Filters">
        <Select name="confirmation" value={filters.confirmation} options={['unsent', 'sent', 'expired', 'confirmed', 'cancelled']} label="Confirmation" />
        <Select name="risk" value={filters.risk} options={['low', 'medium', 'high']} label="Risk" />
        <Select name="fulfillment" value={filters.fulfillment} options={['pending', 'shipped', 'delivered', 'returned']} label="Fulfillment" />
        <label className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground">Import</span>
          <select name="batch" defaultValue={filters.batch ?? ''} className="h-8 rounded-lg border bg-background px-2">
            <option value="">All</option>
            {batches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.filename} ({formatPktDate(b.createdAt)})
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground">Search</span>
          <Input name="q" defaultValue={filters.q} placeholder="Order # or last 4 digits" className="w-48" />
        </label>
        <button type="submit" className={buttonVariants({ size: 'sm' })}>
          Filter
        </button>
        <Link href="/dashboard" className={buttonVariants({ size: 'sm', variant: 'ghost' })}>
          Reset
        </Link>
        <a href="/dashboard/export?status=confirmed&fulfillment=pending" className={buttonVariants({ size: 'sm', variant: 'outline' }) + ' ml-auto'}>
          Export confirmed CSV
        </a>
      </form>

      {list.total === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-muted-foreground">
            No orders yet. <Link href="/dashboard/import" className="underline">Import a CSV</Link> to get started.
          </CardContent>
        </Card>
      ) : (
        <form action={fulfillmentAction} className="flex flex-col gap-3">
          <input type="hidden" name="qs" value={qs.toString()} />
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-muted-foreground">With selected:</span>
            <BulkShipButton />
            <button type="submit" name="kind" value="delivered" className={buttonVariants({ size: 'sm', variant: 'outline' })}>
              Mark delivered
            </button>
            <button type="submit" name="kind" value="returned" className={buttonVariants({ size: 'sm', variant: 'outline' })}>
              Mark returned
            </button>
            <span className="ml-auto text-muted-foreground">
              {list.total} order{list.total === 1 ? '' : 's'}
            </span>
          </div>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-8">
                  <SelectAll />
                </TableHead>
                <TableHead>Order</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead>City</TableHead>
                <TableHead className="text-right">COD</TableHead>
                <TableHead>Risk</TableHead>
                <TableHead>Confirmation</TableHead>
                <TableHead>Fulfillment</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {list.rows.map((o) => {
                const view = confirmationView(o.confirmationStatus, o.linkExpiresAt, now);
                return (
                  <TableRow key={o.id}>
                    <TableCell>
                      <input
                        type="checkbox"
                        name="ids"
                        value={o.id}
                        aria-label={`Select order ${o.externalOrderId}`}
                        data-unconfirmed={o.confirmationStatus === 'unsent' || o.confirmationStatus === 'sent' ? 'true' : 'false'}
                      />
                    </TableCell>
                    <TableCell>
                      <Link href={`/dashboard/orders/${o.id}`} className="font-medium underline-offset-4 hover:underline">
                        {o.externalOrderId}
                      </Link>
                    </TableCell>
                    <TableCell>
                      <div>{o.customerName}</div>
                      <div className="text-xs text-muted-foreground">{o.phoneE164 ? maskPhone(o.phoneE164) : 'Invalid phone'}</div>
                    </TableCell>
                    <TableCell>{o.city}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatRupees(o.codAmountPaisa)}</TableCell>
                    <TableCell>
                      <RiskBadge level={o.riskLevel} score={o.riskScore} />
                    </TableCell>
                    <TableCell className="space-y-1">
                      <ConfirmationBadge view={view} />
                      {o.cancelReason === 'did_not_place_order' && <DidNotOrderBadge />}
                      {o.customerNote && <div className="max-w-48 truncate text-xs text-muted-foreground">📍 {o.customerNote}</div>}
                    </TableCell>
                    <TableCell>
                      <FulfillmentBadge status={o.fulfillmentStatus} />
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </form>
      )}

      {totalPages > 1 && (
        <nav className="flex items-center justify-center gap-3 text-sm" aria-label="Pagination">
          {list.page > 1 && (
            <Link href={pageHref(list.page - 1)} className={buttonVariants({ size: 'sm', variant: 'outline' })}>
              Previous
            </Link>
          )}
          <span>
            Page {list.page} of {totalPages}
          </span>
          {list.page < totalPages && (
            <Link href={pageHref(list.page + 1)} className={buttonVariants({ size: 'sm', variant: 'outline' })}>
              Next
            </Link>
          )}
        </nav>
      )}
    </div>
  );
}

function Metric({ title, value, hint }: { title: string; value: string; hint: string }) {
  return (
    <Card size="sm">
      <CardHeader>
        <CardDescription>{title}</CardDescription>
        <CardTitle className="text-2xl tabular-nums">{value}</CardTitle>
        <p className="text-xs text-muted-foreground">{hint}</p>
      </CardHeader>
    </Card>
  );
}

function Select({ name, value, options, label }: { name: string; value?: string; options: string[]; label: string }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-xs text-muted-foreground">{label}</span>
      <select name={name} defaultValue={value ?? ''} className="h-8 rounded-lg border bg-background px-2">
        <option value="">All</option>
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    </label>
  );
}
