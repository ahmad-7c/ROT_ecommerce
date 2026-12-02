import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { z } from 'zod';
import { buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { requireSession } from '@/lib/auth/session';
import { getImportBatch } from '@/lib/db/repo/imports';
import { formatPkt } from '@/lib/ui/format';

export const metadata: Metadata = { title: 'Import result' };

export default async function ImportResultPage({ params }: PageProps<'/dashboard/import/[batchId]'>) {
  const { storeId } = await requireSession();
  const { batchId } = await params;
  if (!z.uuid().safeParse(batchId).success) notFound();
  const b = await getImportBatch(storeId, batchId);
  if (!b) notFound();

  const stats = [
    { label: 'Orders in file', value: b.totalRows },
    { label: 'Imported', value: b.acceptedCount },
    { label: 'Duplicates', value: b.duplicateCount },
    { label: 'Non-COD skipped', value: b.skippedNonCodCount },
    { label: 'Rejected', value: b.rejectedCount },
  ];

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold">Import result</h1>
        <p className="text-sm text-muted-foreground">
          {b.filename} · {b.format} · {formatPkt(b.createdAt)}
        </p>
      </div>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-5" data-testid="import-summary">
        {stats.map((s) => (
          <Card key={s.label} size="sm">
            <CardHeader>
              <dt className="text-xs text-muted-foreground">{s.label}</dt>
              <dd className="text-2xl font-semibold tabular-nums">{s.value}</dd>
            </CardHeader>
          </Card>
        ))}
      </dl>
      <div className="flex gap-2">
        <Link href={`/dashboard?batch=${b.id}`} className={buttonVariants()}>
          View imported orders
        </Link>
        <Link href="/dashboard/import" className={buttonVariants({ variant: 'outline' })}>
          Import another file
        </Link>
      </div>

      {b.errors.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>
              Rejected rows {b.rejectedCount > b.errors.length && `(first ${b.errors.length} of ${b.rejectedCount})`}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-20">Row</TableHead>
                  <TableHead className="w-32">Order</TableHead>
                  <TableHead>Problems</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {b.errors.map((e) => (
                  <TableRow key={`${e.row}-${e.externalOrderId ?? ''}`}>
                    <TableCell className="tabular-nums">{e.row}</TableCell>
                    <TableCell>{e.externalOrderId ?? '—'}</TableCell>
                    <TableCell className="whitespace-normal">{e.messages.join('; ')}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
