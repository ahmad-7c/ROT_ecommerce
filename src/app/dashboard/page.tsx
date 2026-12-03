import { Download, Plus, Send } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { z } from 'zod';
import { PageHeader } from '@/components/page-header';
import { ConfirmationBadge, DidNotOrderBadge, FulfillmentBadge, RiskBadge } from '@/components/status-badges';
import { buttonVariants } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { requireSession } from '@/lib/auth/session';
import { listImportBatches } from '@/lib/db/repo/imports';
import { metricCounts } from '@/lib/db/repo/metrics';
import { listOrders } from '@/lib/db/repo/orders';
import { storeOverview } from '@/lib/db/repo/overview';
import { computeMetrics, formatPercent } from '@/lib/domain/metrics';
import { formatRupees } from '@/lib/domain/money';
import { maskPhone } from '@/lib/domain/phone';
import { CONFIRMATION_LABELS, confirmationView, formatPktDate, FULFILLMENT_LABELS } from '@/lib/ui/format';
import { fulfillmentAction } from './actions';
import { BulkShipButton, SelectAll } from './client-bits';
import { Notice } from './notice';
import { Onboarding } from './onboarding';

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
  const [list, counts, batches, overview] = await Promise.all([
    listOrders(storeId, filters, now),
    metricCounts(storeId, now),
    listImportBatches(storeId),
    storeOverview(storeId),
  ]);
  const m = computeMetrics(counts);
  const totalPages = Math.max(1, Math.ceil(list.total / list.pageSize));

  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(filters)) if (v !== undefined && k !== 'page') qs.set(k, String(v));
  const pageHref = (p: number) => `/dashboard?${new URLSearchParams({ ...Object.fromEntries(qs), page: String(p) })}`;

  const isTab = (status: string) => qs.size === 2 && filters.confirmation === status && filters.fulfillment === 'pending';

  return (
    <div className="flex flex-col gap-6">
      <Notice sp={sp} />

      <PageHeader title="Orders">
        <a href="/dashboard/export?status=confirmed&fulfillment=pending" className={buttonVariants({ variant: 'outline' })}>
          <Download aria-hidden /> Export confirmed CSV
        </a>
        <Link href="/dashboard/orders/new" className={buttonVariants({ variant: 'outline' })}>
          <Plus aria-hidden /> Add order
        </Link>
      </PageHeader>

      <Onboarding o={overview} />

      {overview.total > 0 && (
        <>
          {overview.toSend > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-sidebar p-5 text-sidebar-foreground">
              <div>
                <p className="text-lg font-semibold text-white">
                  {overview.toSend} order{overview.toSend === 1 ? '' : 's'} to confirm
                </p>
                <p className="text-sm text-sidebar-foreground/80">Go one by one, riskiest first.</p>
              </div>
              <Link href="/dashboard/queue" className={buttonVariants({ size: 'lg', className: 'bg-emerald-400 text-emerald-950 hover:bg-emerald-300' })}>
                <Send aria-hidden /> Start sending
              </Link>
            </div>
          )}

          <section className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border bg-border md:grid-cols-4" aria-label="Last 30 days">
            <Metric title="Confirmation rate" value={formatPercent(m.confirmationRate)} hint="Confirmed out of confirmed, cancelled and waiting" />
            <Metric title="Cash at risk" value={formatRupees(m.atRiskPaisa)} hint="High-risk orders not cancelled or shipped" />
            <Metric title="Return rate" value={formatPercent(m.rtoRate)} hint="Returned out of delivered and returned" />
            <Metric title="Shipping saved" value={formatRupees(m.estimatedSavedPaisa)} hint="Estimate: cancelled before shipping × cost both ways" />
          </section>

          <nav aria-label="Quick filters" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:mx-0 lg:px-0">
            <Tab href="/dashboard" active={qs.size === 0} label="All" n={overview.total} />
            <Tab href="/dashboard?confirmation=unsent&fulfillment=pending" active={isTab('unsent')} label="Not sent" n={overview.toSend + overview.invalidPhone} />
            <Tab href="/dashboard?confirmation=sent&fulfillment=pending" active={isTab('sent')} label="Waiting for customer" n={overview.awaiting} />
            <Tab href="/dashboard?confirmation=confirmed&fulfillment=pending" active={isTab('confirmed')} label="Ready to ship" n={overview.readyToShip} />
          </nav>

          <form method="get" className="flex flex-wrap items-end gap-2 text-sm" aria-label="Filters">
            <label className="flex min-w-48 flex-1 flex-col gap-1">
              <span className="text-xs text-muted-foreground">Search</span>
              <Input name="q" defaultValue={filters.q} placeholder="Order # or last 4 digits" className="bg-card" />
            </label>
            <Select name="confirmation" value={filters.confirmation} options={CONFIRMATION_LABELS} label="Confirmation" />
            <Select name="risk" value={filters.risk} options={{ low: 'Low', medium: 'Medium', high: 'High' }} label="Risk" />
            <Select name="fulfillment" value={filters.fulfillment} options={FULFILLMENT_LABELS} label="Delivery" />
            {batches.length > 0 && (
              <Select
                name="batch"
                value={filters.batch}
                options={Object.fromEntries(batches.map((x) => [x.id, `${x.filename} (${formatPktDate(x.createdAt)})`]))}
                label="Import"
              />
            )}
            <button type="submit" className={buttonVariants({ className: 'h-10' })}>
              Filter
            </button>
            {qs.size > 0 && (
              <Link href="/dashboard" className={buttonVariants({ variant: 'ghost', className: 'h-10' })}>
                Reset
              </Link>
            )}
          </form>
        </>
      )}

      {overview.total === 0 ? null : list.total === 0 ? (
        <p className="rounded-2xl border border-dashed px-4 py-12 text-center text-muted-foreground">
          No orders match.{' '}
          <Link href="/dashboard" className="font-medium text-primary underline">
            Show all orders
          </Link>
        </p>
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
          <div className="overflow-hidden rounded-2xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-8">
                  <SelectAll />
                </TableHead>
                <TableHead>Order</TableHead>
                <TableHead className="hidden md:table-cell">Customer</TableHead>
                <TableHead className="hidden md:table-cell">City</TableHead>
                <TableHead className="hidden text-right md:table-cell">COD</TableHead>
                <TableHead className="hidden sm:table-cell">Risk</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="hidden md:table-cell">Delivery</TableHead>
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
                        className="size-4.5 accent-primary"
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
                      <div className="md:hidden">
                        <div className="max-w-36 truncate text-xs text-muted-foreground">
                          {o.customerName}, {o.city}
                        </div>
                        <div className="font-medium tabular-nums">{formatRupees(o.codAmountPaisa)}</div>
                      </div>
                    </TableCell>
                    <TableCell className="hidden md:table-cell">
                      <div>{o.customerName}</div>
                      <div className="text-xs text-muted-foreground">{o.phoneE164 ? maskPhone(o.phoneE164) : 'Invalid phone'}</div>
                    </TableCell>
                    <TableCell className="hidden md:table-cell">{o.city}</TableCell>
                    <TableCell className="hidden text-right tabular-nums md:table-cell">{formatRupees(o.codAmountPaisa)}</TableCell>
                    <TableCell className="hidden sm:table-cell">
                      <RiskBadge level={o.riskLevel} score={o.riskScore} />
                    </TableCell>
                    <TableCell className="space-y-1">
                      <div className="sm:hidden">
                        <RiskBadge level={o.riskLevel} score={o.riskScore} />
                      </div>
                      <ConfirmationBadge view={view} />
                      <div className="md:hidden">
                        <FulfillmentBadge status={o.fulfillmentStatus} />
                      </div>
                      {o.cancelReason === 'did_not_place_order' && <DidNotOrderBadge />}
                      {o.customerNote && <div className="max-w-48 truncate text-xs text-muted-foreground">Landmark: {o.customerNote}</div>}
                    </TableCell>
                    <TableCell className="hidden md:table-cell">
                      <FulfillmentBadge status={o.fulfillmentStatus} />
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
          </div>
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
    <div className="bg-card p-4">
      <p className="text-sm text-muted-foreground">{title}</p>
      <p className="mt-1 text-xl font-semibold tabular-nums sm:text-2xl">{value}</p>
      <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
    </div>
  );
}

function Tab({ href, active, label, n }: { href: string; active: boolean; label: string; n: number }) {
  return (
    <Link
      href={href}
      aria-current={active ? 'page' : undefined}
      className="flex shrink-0 items-center gap-2 rounded-full border bg-card px-4 py-2 text-sm font-medium hover:bg-accent aria-[current=page]:border-primary aria-[current=page]:bg-primary aria-[current=page]:text-primary-foreground"
    >
      {label} <span className="tabular-nums">{n}</span>
    </Link>
  );
}

function Select({ name, value, options, label }: { name: string; value?: string; options: Record<string, string>; label: string }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-xs text-muted-foreground">{label}</span>
      <select name={name} defaultValue={value ?? ''} className="h-10 max-w-44 rounded-lg border border-input bg-card px-2">
        <option value="">All</option>
        {Object.entries(options).map(([k, v]) => (
          <option key={k} value={k}>
            {v}
          </option>
        ))}
      </select>
    </label>
  );
}
