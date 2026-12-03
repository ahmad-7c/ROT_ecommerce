/** Hero illustration: a courier label stamped RETURNED, with the bill the seller is left with. Example data. */
const BILL = [
  ['Ad that brought the order', 'Rs 240'],
  ['Box, tape and flyer', 'Rs 60'],
  ['Delivery to the customer', 'Rs 250'],
  ['Delivery back to you', 'Rs 250'],
  ['Cash received', 'Rs 0'],
] as const;

export function ReturnedLabel() {
  return (
    <figure className="relative mx-auto w-full max-w-md lg:rotate-2">
      <div className="rounded-md bg-white p-5 text-foreground shadow-[0_18px_40px_-18px_rgb(0_0_0/0.45)] sm:p-6">
        <div aria-hidden className="flex items-start justify-between gap-4 border-b-2 border-foreground pb-4">
          <div>
            <p className="text-sm">Cash on Delivery</p>
            <p className="font-display text-3xl font-extrabold font-stretch-[80%]">Rs 2,499</p>
          </div>
          <div
            className="h-12 w-32"
            style={{
              backgroundImage:
                'repeating-linear-gradient(90deg, currentColor 0 2px, transparent 2px 5px, currentColor 5px 6px, transparent 6px 10px, currentColor 10px 13px, transparent 13px 15px)',
            }}
          />
        </div>
        <div aria-hidden className="border-b border-dashed py-4 text-sm">
          <p className="font-semibold">#1042 Black Hoodie</p>
          <p className="text-muted-foreground">Gulberg III, Lahore</p>
          <p className="mt-2">Rider: customer refused</p>
        </div>
        <dl className="space-y-2 py-4 text-sm">
          {BILL.map(([k, v]) => (
            <div key={k} className="flex justify-between gap-4">
              <dt>{k}</dt>
              <dd className="tabular-nums">{v}</dd>
            </div>
          ))}
        </dl>
        <div className="flex items-baseline justify-between border-t-2 border-foreground pt-4">
          <span className="font-semibold">You lost</span>
          <span className="font-display text-3xl font-extrabold font-stretch-[80%] text-loss">Rs 800</span>
        </div>
      </div>
      <p
        aria-hidden
        className="absolute top-24 right-3 -rotate-12 rounded-md border-4 border-loss bg-white/80 px-3 py-1 font-display text-2xl font-black font-stretch-[80%] text-loss sm:right-5 sm:text-3xl"
      >
        RETURNED
      </p>
      <figcaption className="mt-3 text-sm">Example of one refused order</figcaption>
    </figure>
  );
}
