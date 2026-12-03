/**
 * Landing page illustrations, drawn in HTML so they stay sharp, light and in
 * step with the real UI (they reuse the dashboard's own badges). All data is
 * made up. Each picture is aria-hidden; the text beside it tells the same story.
 */
import { ArrowRight, Check, MessageCircle, Package, RotateCcw, Truck, X } from 'lucide-react';
import { ConfirmationBadge, FulfillmentBadge, RiskBadge } from '@/components/status-badges';

const JOURNEY = [
  {
    title: 'An order comes in',
    text: 'Upload your Shopify file or our simple sheet, or type the order in.',
    picture: (
      <div className="w-full rounded-xl border bg-card p-3">
        <p className="text-xs text-muted-foreground">New order #1042</p>
        <p className="font-semibold">Ayesha, Lahore</p>
        <p className="text-sm">Black Hoodie, Rs 2,499</p>
      </div>
    ),
  },
  {
    title: 'RTO Guard checks the risk',
    text: 'It looks at the address, the city and this customer’s past orders with you, then tells you why.',
    picture: (
      <div className="w-full rounded-xl border bg-card p-3 text-sm">
        <RiskBadge level="medium" score={35} />
        <ul className="mt-2 list-disc space-y-0.5 pl-4">
          <li>Short address</li>
          <li>First order from this customer</li>
        </ul>
      </div>
    ),
  },
  {
    title: 'You send one WhatsApp message',
    text: 'The message is already written. You press send from your own WhatsApp.',
    picture: (
      <div className="w-full rounded-2xl rounded-tr-sm bg-primary p-3 text-sm text-primary-foreground">
        <MessageCircle className="mb-1 size-4" />
        Aap ka order #1042 receive hua hai. Is link par confirm karein.
      </div>
    ),
  },
  {
    title: 'Your customer taps one button',
    text: 'Confirm or Cancel. No app and no login. They can add a landmark for the rider.',
    picture: (
      <div className="w-36 rounded-3xl border-4 border-sidebar bg-card p-3 text-center text-xs font-semibold">
        <p className="mb-2 text-muted-foreground">Order #1042</p>
        <p className="rounded-lg bg-primary py-2 text-primary-foreground">Confirm</p>
        <p className="mt-1.5 rounded-lg border py-2">Cancel</p>
      </div>
    ),
  },
  {
    title: 'Your dashboard shows the answer',
    text: 'The order’s status changes by itself. Ship the confirmed ones and skip the cancelled ones.',
    picture: (
      <div className="w-full space-y-2 rounded-xl border bg-card p-3 text-sm">
        <p className="flex items-center justify-between">
          #1042 <ConfirmationBadge view="confirmed" />
        </p>
        <p className="flex items-center justify-between">
          #1043 <ConfirmationBadge view="cancelled" />
        </p>
      </div>
    ),
  },
];

export function OrderJourney() {
  return (
    <ol className="mt-8 grid gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-5">
      {JOURNEY.map(({ title, text, picture }, i) => (
        <li key={title} className="flex flex-col">
          <div aria-hidden className="grid min-h-44 place-items-center rounded-2xl bg-accent p-4">
            {picture}
          </div>
          <h3 className="mt-4 font-semibold">
            {i + 1}. {title}
          </h3>
          <p className="mt-1 text-sm text-muted-foreground">{text}</p>
        </li>
      ))}
    </ol>
  );
}

const ROWS = [
  { no: '#1042', name: 'Ayesha', view: 'confirmed', delivery: 'shipped' },
  { no: '#1043', name: 'Bilal', view: 'cancelled', delivery: 'pending' },
  { no: '#1044', name: 'Sana', view: 'sent', delivery: 'pending' },
  { no: '#1045', name: 'Hamza', view: 'confirmed', delivery: 'delivered' },
  { no: '#1046', name: 'Hira', view: 'unsent', delivery: 'pending' },
] as const;

const HISTORY = ['Order added', 'Risk checked', 'WhatsApp link created', 'Customer confirmed', 'Marked shipped'];

export function StatusBoard() {
  return (
    <div aria-hidden className="grid gap-4 text-sm text-foreground sm:grid-cols-[1.5fr_1fr]">
      <ul className="divide-y rounded-2xl bg-card px-4">
        {ROWS.map((r) => (
          <li key={r.no} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-3">
            <span className="font-semibold">{r.no}</span>
            <span className="flex-1 text-muted-foreground">{r.name}</span>
            <ConfirmationBadge view={r.view} />
            <FulfillmentBadge status={r.delivery} />
          </li>
        ))}
      </ul>
      <div className="rounded-2xl bg-card p-4">
        <p className="font-semibold">History of #1042</p>
        <ol className="mt-3 space-y-3">
          {HISTORY.map((h) => (
            <li key={h} className="flex items-center gap-2">
              <span className="grid size-5 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground">
                <Check className="size-3" />
              </span>
              {h}
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

/** Same parcel with and without a confirmation. The amounts are an example and say so. */
export function CostCompare() {
  return (
    <div className="mt-8 grid gap-5 md:grid-cols-2">
      <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-red-950">
        <h3 className="font-semibold">Shipping without asking</h3>
        <Route steps={[{ icon: Package, label: 'Packed' }, { icon: Truck, label: 'Shipped' }, { icon: X, label: 'Refused' }, { icon: RotateCcw, label: 'Returned' }]} />
        <p>
          You pay delivery there and back. <strong>Rs 500 gone on delivery alone</strong>, and your stock is stuck on the road.
        </p>
      </div>
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-emerald-950">
        <h3 className="font-semibold">Asking first with RTO Guard</h3>
        <Route steps={[{ icon: MessageCircle, label: 'Asked' }, { icon: X, label: 'Cancelled' }, { icon: Package, label: 'Not shipped' }]} />
        <p>
          The customer cancels before you book the courier. <strong>Rs 0 spent on delivery</strong> and the item is free to sell.
        </p>
      </div>
      <p className="text-sm text-muted-foreground md:col-span-2">
        Example with Rs 250 delivery each way. At that price, 20 refused parcels a month cost Rs 10,000. Put your own courier rate in Settings
        and the dashboard estimates your savings.
      </p>
    </div>
  );
}

function Route({ steps }: { steps: { icon: typeof Package; label: string }[] }) {
  return (
    <div aria-hidden className="my-5 flex items-start gap-1 sm:gap-2">
      {steps.map(({ icon: Icon, label }, i) => (
        <div key={label} className="contents">
          {i > 0 && <ArrowRight className="mt-3 size-4 shrink-0 opacity-50" />}
          <div className="flex w-16 flex-col items-center gap-1.5 text-center text-xs font-medium">
            <span className="grid size-10 place-items-center rounded-full bg-white">
              <Icon className="size-5" />
            </span>
            {label}
          </div>
        </div>
      ))}
    </div>
  );
}
