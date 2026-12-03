import type { Metadata } from 'next';
import { PageHeader } from '@/components/page-header';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { requireSession } from '@/lib/auth/session';
import { listRepeatRefusers } from '@/lib/db/repo/customers';
import { maskPhone } from '@/lib/domain/phone';
import { formatPktDate } from '@/lib/ui/format';

export const metadata: Metadata = { title: 'Customers' };

export default async function CustomersPage() {
  const { storeId } = await requireSession();
  const rows = await listRepeatRefusers(storeId);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Repeat refusers"
        description="Customers who returned at least one parcel. Their new orders are scored higher automatically."
      />
      <Card>
      <CardContent>
        {rows.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">No returned orders yet.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Phone</TableHead>
                <TableHead>Name</TableHead>
                <TableHead className="text-right">Delivered</TableHead>
                <TableHead className="text-right">Returned</TableHead>
                <TableHead className="text-right">Cancelled</TableHead>
                <TableHead>Last order</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((c) => (
                <TableRow key={c.id}>
                  <TableCell className="tabular-nums">{maskPhone(c.phoneE164)}</TableCell>
                  <TableCell>{c.name ?? '—'}</TableCell>
                  <TableCell className="text-right tabular-nums">{c.delivered}</TableCell>
                  <TableCell className="text-right font-semibold tabular-nums text-red-700">{c.returned}</TableCell>
                  <TableCell className="text-right tabular-nums">{c.cancelled}</TableCell>
                  <TableCell>{formatPktDate(c.lastOrderAt)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
      </Card>
    </div>
  );
}
