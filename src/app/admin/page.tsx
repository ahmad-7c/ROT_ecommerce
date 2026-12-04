import type { Metadata } from 'next';
import { PageHeader } from '@/components/page-header';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { requireAdmin } from '@/lib/auth/admin';
import { adminDailyCounts, adminStoreStats } from '@/lib/db/repo/admin';
import { adminTotals, adminWindows } from '@/lib/domain/admin';
import { formatPkt, formatPktDate } from '@/lib/ui/format';

export const metadata: Metadata = { title: 'Admin' };

const dayLabel = new Intl.DateTimeFormat('en-PK', { timeZone: 'UTC', weekday: 'short', day: '2-digit', month: 'short' });

export default async function AdminPage() {
  // The layout checks too, but pages render in parallel with layouts: check here as well.
  await requireAdmin();
  const now = new Date();
  const w = adminWindows(now);
  const [rows, daily] = await Promise.all([adminStoreStats(w), adminDailyCounts(w.week)]);
  const t = adminTotals(rows, w);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Accounts" description="Who signed up and how many orders each store adds. Counts only: orders and customer details stay private to each store." />

      <section className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border bg-border md:grid-cols-4" aria-label="Totals">
        <Tile title="Accounts" value={t.stores} hint={`${t.newStoresWeek} new in the last 7 days`} />
        <Tile title="Active stores" value={t.activeStoresWeek} hint="Added orders in the last 7 days" />
        <Tile title="Orders today" value={t.ordersToday} hint="Since midnight, Pakistan time" />
        <Tile title="Orders this week" value={t.ordersWeek} hint={`Last 7 days · ${t.ordersMonth} in 30 days`} />
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-semibold">Stores</h2>
        {rows.length === 0 ? (
          <p className="rounded-2xl border bg-card p-5 text-sm text-muted-foreground">No accounts yet.</p>
        ) : (
          <div className="overflow-hidden rounded-2xl border bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Store</TableHead>
                  <TableHead>Signed up</TableHead>
                  <TableHead className="text-right">Today</TableHead>
                  <TableHead className="text-right">7 days</TableHead>
                  <TableHead className="text-right">Confirmed (7 days)</TableHead>
                  <TableHead className="text-right">30 days</TableHead>
                  <TableHead className="text-right">All time</TableHead>
                  <TableHead>Last order added</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((r) => (
                  <TableRow key={r.storeId}>
                    <TableCell>
                      <p className="font-medium">{r.storeName}</p>
                      <p className="text-xs text-muted-foreground">{r.ownerEmail ?? '—'}</p>
                    </TableCell>
                    <TableCell className="whitespace-nowrap">{formatPktDate(r.createdAt)}</TableCell>
                    <TableCell className="text-right tabular-nums">{r.ordersToday}</TableCell>
                    <TableCell className="text-right font-semibold tabular-nums">{r.ordersWeek}</TableCell>
                    <TableCell className="text-right tabular-nums">{r.confirmedWeek}</TableCell>
                    <TableCell className="text-right tabular-nums">{r.ordersMonth}</TableCell>
                    <TableCell className="text-right tabular-nums">{r.ordersTotal}</TableCell>
                    <TableCell className="whitespace-nowrap text-muted-foreground">{r.lastOrderAt ? formatPkt(r.lastOrderAt) : 'No orders yet'}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-semibold">Last 7 days</h2>
        {daily.length === 0 ? (
          <p className="rounded-2xl border bg-card p-5 text-sm text-muted-foreground">No orders or sign-ups in the last 7 days.</p>
        ) : (
          <div className="overflow-hidden rounded-2xl border bg-card md:max-w-md">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Day</TableHead>
                  <TableHead className="text-right">Orders added</TableHead>
                  <TableHead className="text-right">Sign-ups</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {daily.map((d) => (
                  <TableRow key={d.day}>
                    <TableCell>{dayLabel.format(new Date(`${d.day}T00:00:00Z`))}</TableCell>
                    <TableCell className="text-right tabular-nums">{d.orders}</TableCell>
                    <TableCell className="text-right tabular-nums">{d.signups}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </section>
    </div>
  );
}

function Tile({ title, value, hint }: { title: string; value: number; hint: string }) {
  return (
    <div className="bg-card p-4">
      <p className="text-sm text-muted-foreground">{title}</p>
      <p className="mt-1 text-2xl font-bold tracking-tight tabular-nums sm:text-3xl">{value.toLocaleString('en-PK')}</p>
      <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
    </div>
  );
}
