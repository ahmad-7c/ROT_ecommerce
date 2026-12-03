import type { Metadata } from 'next';
import Link from 'next/link';
import { PageHeader } from '@/components/page-header';
import { buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { requireSession } from '@/lib/auth/session';
import { listImportBatches } from '@/lib/db/repo/imports';
import { formatPkt } from '@/lib/ui/format';
import { ImportForm } from './import-form';
import { ImportGuide } from './import-guide';

export const metadata: Metadata = { title: 'Import' };

export default async function ImportPage() {
  const { storeId } = await requireSession();
  const batches = await listImportBatches(storeId, 10);
  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <PageHeader title="Import orders">
        <Link href="/dashboard/orders/new" className={buttonVariants({ variant: 'outline' })}>
          Add one by hand
        </Link>
      </PageHeader>
      {/* First-time sellers read the steps first; returning sellers get the upload box first. */}
      {batches.length === 0 && <ImportGuide />}
      <Card>
        <CardHeader>
          <CardTitle>Upload your order file</CardTitle>
          <CardDescription>
            CSV file, up to 5 MB and 2,000 orders. Uploading the same file twice is safe: orders you already have are never changed.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ImportForm />
        </CardContent>
      </Card>
      {batches.length > 0 && <ImportGuide />}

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
