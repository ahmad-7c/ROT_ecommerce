/**
 * Where to get the file, per place the seller takes orders. Shopify's steps were
 * checked against its help page in December 2026; recheck if sellers report
 * different buttons. Native <details name>: only one opens at a time, no JS.
 */
import { ChevronDown, Download } from 'lucide-react';
import Link from 'next/link';
import { buttonVariants } from '@/components/ui/button';
import { GENERIC_HEADERS } from '@/lib/domain/csv/generic';

const COLUMNS: Record<(typeof GENERIC_HEADERS)[number], { example: string; optional?: true }> = {
  order_id: { example: '#1001' },
  customer_name: { example: 'Ayesha Khan' },
  phone: { example: '0300-1234567' },
  address: { example: 'House 12, Street 5, Gulberg III' },
  city: { example: 'Lahore' },
  cod_amount: { example: '2499' },
  items: { example: 'Black Hoodie (L)', optional: true },
  order_date: { example: '02/12/2026', optional: true },
};

export function ImportGuide() {
  return (
    <section aria-labelledby="guide-title" className="rounded-2xl border bg-card p-5">
      <h2 id="guide-title" className="text-lg font-semibold">
        Where do your orders come in?
      </h2>
      <p className="mt-1 text-muted-foreground">
        Get the order file from that place, then upload it here. One file brings in both your orders and your customers’ details.
      </p>
      <div className="mt-4 divide-y border-y">
        <Source title="Shopify" open>
          <Steps
            items={[
              <>Open your Shopify admin and go to <b>Orders</b>.</>,
              <>Click <b>Export</b>, then choose which orders you want, for example <b>Orders by date</b>.</>,
              <>Under <b>Export as</b>, choose a CSV option, then click <b>Export orders</b>.</>,
              <>The file downloads to your device. For larger exports or exports by date, Shopify emails it to you, so download it from that email.</>,
              <>Upload the file here without changing it. Orders that are not Cash on Delivery are skipped for you.</>,
            ]}
          />
        </Source>
        <Source title="Instagram, Facebook or WhatsApp">
          <p>These apps have no order file to download. You have two easy choices:</p>
          <Steps
            items={[
              <>
                <b>A few orders:</b>{' '}
                <Link href="/dashboard/orders/new" className="underline underline-offset-4">
                  add them one by one
                </Link>
                .
              </>,
              <>
                <b>Many orders:</b> download our sheet below, write one order on each row, and upload it here.
              </>,
            ]}
          />
        </Source>
        <Source title="Excel or Google Sheets">
          <Steps
            items={[
              <>Download our sheet below and open it.</>,
              <>Copy your orders under the matching columns. Keep the first row as it is, and delete the example row.</>,
              <>
                <b>In Excel:</b> File, Save As, then choose <b>CSV UTF-8</b>. <b>In Google Sheets:</b> File, Download, then{' '}
                <b>Comma Separated Values (.csv)</b>.
              </>,
              <>Upload the saved file here. Excel files ending in .xlsx will not work.</>,
            ]}
          />
        </Source>
        <Source title="WooCommerce or another website">
          <Steps
            items={[
              <>Export your orders from your website’s admin as a CSV or Excel file.</>,
              <>Copy the order number, name, phone, address, city and amount into our sheet below. Other layouts are not recognised yet.</>,
              <>Include Cash on Delivery orders only, save it as CSV, then upload it here.</>,
            ]}
          />
        </Source>
      </div>

      <h3 className="mt-6 font-semibold">Our ready-made sheet</h3>
      <div className="mt-3 overflow-x-auto rounded-lg border" tabIndex={0} role="region" aria-label="Example of the sheet">
        <table className="w-max min-w-full text-left text-sm">
          <thead className="bg-muted">
            <tr>
              {GENERIC_HEADERS.map((h) => (
                <th key={h} scope="col" className="border-r px-3 py-2 font-medium last:border-r-0">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              {GENERIC_HEADERS.map((h) => (
                <td key={h} className="border-r px-3 py-2 last:border-r-0">
                  {COLUMNS[h].example}
                  {COLUMNS[h].optional && <span className="text-muted-foreground"> (optional)</span>}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
      <a href="/dashboard/import/template" download className={buttonVariants({ variant: 'outline', className: 'mt-4' })}>
        <Download aria-hidden /> Download the sheet
      </a>
    </section>
  );
}

function Source({ title, open, children }: { title: string; open?: boolean; children: React.ReactNode }) {
  return (
    <details name="import-source" open={open} className="group">
      <summary className="flex cursor-pointer list-none items-center justify-between py-3.5 font-medium [&::-webkit-details-marker]:hidden">
        {title}
        <ChevronDown aria-hidden className="size-5 text-muted-foreground transition-transform group-open:rotate-180" />
      </summary>
      <div className="space-y-3 pb-5">{children}</div>
    </details>
  );
}

function Steps({ items }: { items: React.ReactNode[] }) {
  return (
    <ol className="list-decimal space-y-2 pl-5 marker:font-semibold marker:text-primary">
      {items.map((s, i) => (
        <li key={i} className="pl-1">
          {s}
        </li>
      ))}
    </ol>
  );
}
