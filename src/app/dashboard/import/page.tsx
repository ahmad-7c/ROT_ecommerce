import type { Metadata } from 'next';
import Link from 'next/link';
import { PageHeader } from '@/components/page-header';
import { buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { requireSession } from '@/lib/auth/session';
import { listImportBatches } from '@/lib/db/repo/imports';
import { formatPkt } from '@/lib/ui/format';
import { ImportForm } from './import-form';

export const metadata: Metadata = { title: 'Import' };

export default async function ImportPage() {
  const { storeId } = await requireSession();
  const batches = await listImportBatches(storeId, 10);
  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <PageHeader title="Import orders">
        <Link href="/dashboard/orders/new" className={buttonVariants({ variant: 'outline' })}>
          Add one by hand
        </Link>
      </PageHeader>
      <Card>
        <CardHeader>
          <CardTitle>Upload a CSV</CardTitle>
          <CardDescription>
            Upload a Shopify orders export (non-COD orders are skipped automatically) or the RTO Guard template. Up to
            5 MB and 2,000 orders per file. Re-uploading is safe: existing order numbers are never overwritten.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <ImportForm />
          <a href="/dashboard/import/template" className="text-sm underline" download>
            Download template (rto-guard-template.csv)
          </a>
        </CardContent>
      </Card>

      {batches.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Recent imports</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="flex flex-col gap-1 text-sm">
              {batches.map((b) => (
                <li key={b.id}>
                  <Link href={`/dashboard/import/${b.id}`} className="underline">
                    {b.filename}
                  </Link>{' '}
                  <span className="text-muted-foreground">
                    · {formatPkt(b.createdAt)} · {b.acceptedCount} imported
                  </span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
