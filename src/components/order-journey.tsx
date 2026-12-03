/**
 * Landing page illustrations, drawn in HTML so they stay sharp, light and in
 * step with the real UI (they reuse the dashboard's own badges). All data is
 * made up. Each picture is aria-hidden; the text beside it tells the same story.
 */
import { Check } from 'lucide-react';
import { ConfirmationBadge, FulfillmentBadge, RiskBadge } from '@/components/status-badges';

const SLIP = 'w-full max-w-sm rounded-lg border bg-card p-4 text-sm';

const JOURNEY = [
  {
    time: '11:02',
    title: 'An order comes in',
    text: 'Upload your Shopify file or our simple sheet, or type the order in.',
    picture: (
      <div className={`${SLIP} flex items-baseline justify-between gap-4`}>
        <div>
          <p className="font-semibold">#1042 Black Hoodie</p>
          <p className="text-muted-foreground">Ayesha, Lahore</p>
        </div>
        <p className="font-semibold tabular-nums">Rs 2,499</p>
      </div>
    ),
  },
  {
    time: '11:02',
    title: 'RTO Guard checks the risk',
    text: 'It looks at the address, the city and this customer’s past orders with you, then tells you why.',
    picture: (
      <div className={SLIP}>
        <RiskBadge level="medium" score={35} />
        <p className="mt-2">Short address</p>
        <p>First order from this customer</p>
      </div>
    ),
  },
  {
    time: '11:05',
    title: 'You send one WhatsApp message',
    text: 'The message is already written. You press send from your own WhatsApp.',
    picture: (
      <div className="w-full max-w-sm rounded-lg rounded-tr-none bg-[#d9fdd3] p-4 text-sm text-[#111b21]">
        <p>Assalam o Alaikum Ayesha! Aap ka order #1042 (Rs 2,499, Cash on Delivery) receive hua hai. Please is link par confirm karein.</p>
        <p className="mt-1 text-right text-xs opacity-70">11:05</p>
      </div>
    ),
  },
  {
    time: '11:09',
    title: 'Your customer taps one button',
    text: 'Confirm or Cancel. No app and no login. They can add a landmark for the rider.',
    picture: (
      <div className={`${SLIP} text-center font-semibold`}>
        <p className="rounded-md bg-confirm py-2.5 text-white">Confirm order</p>
        <p className="mt-2 rounded-md border py-2.5">Cancel order</p>
      </div>
    ),
  },
  {
    time: '11:09',
    title: 'Your dashboard shows the answer',
    text: 'The order’s status changes by itself. Ship the confirmed ones and skip the cancelled ones.',
    picture: (
      <div className={`${SLIP} flex items-center justify-between gap-4`}>
        <div>
          <p className="font-semibold">#1042 Black Hoodie</p>
          <p className="text-muted-foreground">Landmark: near the green gate</p>
        </div>
        <ConfirmationBadge view="confirmed" />
      </div>
    ),
  },
];

/** Laid out like a courier tracking page, which every seller already reads daily. */
export function OrderJourney() {
  return (
    <ol className="mt-12">
      {JOURNEY.map(({ time, title, text, picture }, i) => (
        <li key={title} className="grid grid-cols-[1.25rem_1fr] gap-x-5 sm:grid-cols-[3.5rem_1.25rem_1fr] sm:gap-x-6">
          <span aria-hidden className="hidden pt-0.5 text-right font-medium text-muted-foreground tabular-nums sm:block">
            {time}
          </span>
          <span aria-hidden className="relative flex justify-center">
            {i < JOURNEY.length - 1 && <span className="absolute top-3 bottom-[-0.75rem] w-0.5 bg-border" />}
            <span
              className={`relative mt-1.5 size-4 rounded-full border-[3px] ${i === JOURNEY.length - 1 ? 'border-confirm bg-confirm' : 'border-primary bg-card'}`}
            />
          </span>
          <div className="grid gap-x-12 gap-y-4 pb-12 lg:grid-cols-2">
            <div>
              <h3 className="text-xl font-semibold">{title}</h3>
              <p className="mt-1.5 max-w-md text-muted-foreground">{text}</p>
            </div>
            <div aria-hidden>{picture}</div>
          </div>
        </li>
      ))}
    </ol>
  );
}

const ROWS = [
  { no: '#1042', name: 'Ayesha', city: 'Lahore', cod: 'Rs 2,499', view: 'confirmed', delivery: 'shipped' },
  { no: '#1043', name: 'Bilal', city: 'Karachi', cod: 'Rs 1,850', view: 'cancelled', delivery: 'pending' },
  { no: '#1044', name: 'Sana', city: 'Multan', cod: 'Rs 3,200', view: 'sent', delivery: 'pending' },
  { no: '#1045', name: 'Hamza', city: 'Islamabad', cod: 'Rs 1,499', view: 'confirmed', delivery: 'delivered' },
  { no: '#1046', name: 'Hira', city: 'Faisalabad', cod: 'Rs 2,750', view: 'unsent', delivery: 'pending' },
] as const;

const HISTORY = ['Order added', 'Risk checked', 'WhatsApp link created', 'Customer confirmed', 'Marked shipped'];

export function StatusBoard() {
  return (
    <div aria-hidden className="mt-12 overflow-hidden rounded-lg bg-card text-sm text-foreground lg:grid lg:grid-cols-[1fr_17rem]">
      <div>
        <p className="border-b px-5 py-4 text-base font-semibold">Orders</p>
        <ul className="divide-y">
          {ROWS.map((r) => (
            <li key={r.no} className="grid grid-cols-[3.5rem_1fr_auto] items-center gap-x-3 px-5 py-3.5 sm:grid-cols-[3.5rem_1fr_1fr_5rem_9rem_6.5rem]">
              <span className="font-semibold">{r.no}</span>
              <span>{r.name}</span>
              <span className="hidden text-muted-foreground sm:block">{r.city}</span>
              <span className="hidden text-right tabular-nums sm:block">{r.cod}</span>
              <span className="text-right sm:pl-4 sm:text-left">
                <ConfirmationBadge view={r.view} />
              </span>
              <span className="hidden sm:block">
                <FulfillmentBadge status={r.delivery} />
              </span>
            </li>
          ))}
        </ul>
      </div>
      <div className="border-t bg-muted p-5 lg:border-t-0 lg:border-l">
        <p className="text-base font-semibold">History of #1042</p>
        <ol className="mt-4 space-y-4">
          {HISTORY.map((h) => (
            <li key={h} className="flex items-center gap-2.5">
              <Check className="size-4 shrink-0 text-confirm" strokeWidth={3} />
              {h}
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

const COMPARE = [
  ['Delivery to the customer', 'Rs 250', 'Rs 0'],
  ['Delivery back to you', 'Rs 250', 'Rs 0'],
  ['Your stock', 'Stuck on the road', 'On your shelf, ready to sell'],
  ['When you find out', 'When the parcel returns', 'Before you book the courier'],
] as const;

/** Same order with and without asking. The amounts are an example and say so. */
export function CostCompare() {
  return (
    <div className="mt-10">
      <table className="w-full table-fixed border-collapse text-left text-sm sm:text-base">
        <caption className="sr-only">One order the customer does not want</caption>
        <thead>
          <tr className="border-b-2 border-foreground align-bottom">
            <td className="py-3 pr-3 text-muted-foreground">One order the customer does not want</td>
            <th scope="col" className="px-3 py-3 font-semibold text-loss sm:px-5">
              You ship without asking
            </th>
            <th scope="col" className="px-3 py-3 font-semibold text-confirm sm:px-5">
              You ask first and they cancel
            </th>
          </tr>
        </thead>
        <tbody>
          {COMPARE.map(([label, without, withIt]) => (
            <tr key={label} className="border-b">
              <th scope="row" className="py-4 pr-3 font-medium">
                {label}
              </th>
              <td className="px-3 py-4 sm:px-5">{without}</td>
              <td className="px-3 py-4 sm:px-5">{withIt}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-4 text-sm text-muted-foreground">
        Example with Rs 250 delivery each way. Put your own courier rate in Settings and the dashboard estimates your savings.
      </p>
    </div>
  );
}
