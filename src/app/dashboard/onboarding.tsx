import { ArrowRight, Check, PencilLine, Upload } from 'lucide-react';
import Link from 'next/link';
import { buttonVariants } from '@/components/ui/button';
import type { StoreOverview } from '@/lib/db/repo/overview';

/**
 * First-run guide. Steps tick themselves off from real data, so there is no
 * "dismissed" flag to store; it disappears once the whole loop has run once.
 */
export function Onboarding({ o }: { o: StoreOverview }) {
  const steps = [
    { done: o.total > 0, title: 'Add your first orders', text: 'Get the order file from where you sell and upload it (we show you how), or type one in. Tip: add a test order with your own number to see what customers see.', href: '', cta: '' },
    { done: o.everSent > 0, title: 'Send a confirmation', text: 'The WhatsApp message is already written. You press send.', href: '/dashboard/queue', cta: 'Open send queue' },
    { done: o.customerReplies > 0, title: 'Get a customer reply', text: 'Confirm or Cancel shows up here by itself. Open your test link on a phone to try it.', href: '/dashboard?confirmation=sent&fulfillment=pending', cta: 'See waiting orders' },
    { done: o.everShipped > 0, title: 'Ship what is confirmed', text: 'Export confirmed orders for your courier, then mark them shipped.', href: '/dashboard?confirmation=confirmed&fulfillment=pending', cta: 'See confirmed orders' },
  ];
  const done = steps.filter((s) => s.done).length;
  if (done === steps.length) return null;
  const next = steps.findIndex((s) => !s.done);

  return (
    <section aria-labelledby="setup-title" className="rounded-2xl border bg-card p-5 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="setup-title" className="text-lg font-semibold">
          {done === 0 ? 'Welcome. Let’s confirm your first order.' : 'Finish setting up'}
        </h2>
        <p className="text-sm text-muted-foreground">
          {done} of {steps.length} done
        </p>
      </div>
      <ol className="mt-4 divide-y">
        {steps.map((s, i) => (
          <li key={s.title} className="flex gap-4 py-3.5">
            <span
              className={`grid size-7 shrink-0 place-items-center rounded-full text-sm font-semibold ${
                s.done
                  ? 'bg-primary text-primary-foreground'
                  : i === next
                    ? 'bg-accent text-accent-foreground ring-2 ring-primary'
                    : 'bg-muted text-muted-foreground'
              }`}
            >
              {s.done ? <Check className="size-4" aria-label="Done" /> : i + 1}
            </span>
            <div className="min-w-0 flex-1">
              <p className={`font-medium ${s.done ? 'text-muted-foreground' : ''}`}>{s.title}</p>
              {i === next && (
                <>
                  <p className="mt-0.5 text-sm text-muted-foreground">{s.text}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {i === 0 ? (
                      <>
                        <Link href="/dashboard/import" className={buttonVariants()}>
                          <Upload aria-hidden /> Upload order file
                        </Link>
                        <Link href="/dashboard/orders/new" className={buttonVariants({ variant: 'outline' })}>
                          <PencilLine aria-hidden /> Add one by hand
                        </Link>
                      </>
                    ) : (
                      <Link href={s.href} className={buttonVariants()}>
                        {s.cta} <ArrowRight aria-hidden />
                      </Link>
                    )}
                  </div>
                </>
              )}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
