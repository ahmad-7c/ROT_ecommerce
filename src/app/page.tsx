import { ArrowRight, ChartColumn, FileSpreadsheet, MessageCircle, ShieldAlert, Truck, UserX } from 'lucide-react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Brand } from '@/components/brand';
import { buttonVariants } from '@/components/ui/button';
import { getSession } from '@/lib/auth/session';

const STEPS = [
  { icon: FileSpreadsheet, title: 'Add your orders', text: 'Upload a Shopify export, use our CSV template, or type in an order from Instagram or WhatsApp.' },
  { icon: MessageCircle, title: 'Send one WhatsApp message', text: 'The message is already written. Your customer taps Confirm or Cancel. No app, no login.' },
  { icon: Truck, title: 'Ship what is confirmed', text: 'Export confirmed orders, with landmarks your customers added, and book them with your courier.' },
];

const FEATURES = [
  { icon: ShieldAlert, title: 'Risk with reasons', text: 'Every order is scored and tells you why: short address, repeat order, past returns.' },
  { icon: MessageCircle, title: 'Reminders that stay polite', text: 'See who has not answered after 12 hours and send a ready-made follow-up.' },
  { icon: UserX, title: 'A memory for refusers', text: 'Customers who sent parcels back are flagged the next time they order from you.' },
  { icon: ChartColumn, title: 'See where returns happen', text: 'Compare cities, cancel reasons, and confirmed against unconfirmed parcels.' },
];

export default async function Home() {
  if (await getSession()) redirect('/dashboard');
  return (
    <div className="flex flex-1 flex-col">
      <div className="bg-sidebar text-sidebar-foreground">
        <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 lg:px-8">
          <Brand />
          <Link href="/login" className="rounded-lg px-3 py-2 text-sm font-medium hover:bg-sidebar-accent">
            Log in
          </Link>
        </header>
        <section className="mx-auto grid max-w-6xl items-center gap-12 px-4 pt-10 pb-16 lg:grid-cols-[1.15fr_1fr] lg:px-8 lg:pt-16 lg:pb-24">
          <div>
            <h1 className="text-4xl leading-tight font-semibold tracking-tight text-balance text-white sm:text-5xl">
              Confirm COD orders before you pay to ship them.
            </h1>
            <p className="mt-5 max-w-xl text-lg text-sidebar-foreground/80">
              RTO Guard helps Pakistani sellers confirm every Cash on Delivery order on WhatsApp, spot the risky ones,
              and stop shipping parcels that come straight back.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link href="/signup" className={buttonVariants({ size: 'lg', className: 'bg-emerald-400 text-emerald-950 hover:bg-emerald-300' })}>
                Create your store <ArrowRight aria-hidden />
              </Link>
              <span className="text-sm text-sidebar-foreground/70">Works with the WhatsApp you already use.</span>
            </div>
          </div>
          <Preview />
        </section>
      </div>

      <main className="mx-auto w-full max-w-6xl px-4 py-16 lg:px-8">
        <h2 className="text-2xl font-semibold tracking-tight">How it works</h2>
        <ol className="mt-8 grid gap-8 md:grid-cols-3">
          {STEPS.map(({ icon: Icon, title, text }, i) => (
            <li key={title} className="border-t-2 border-primary pt-5">
              <div className="flex items-center gap-2 text-primary">
                <Icon className="size-5" aria-hidden />
                <span className="text-sm font-medium">Step {i + 1}</span>
              </div>
              <h3 className="mt-3 text-lg font-semibold">{title}</h3>
              <p className="mt-1 text-muted-foreground">{text}</p>
            </li>
          ))}
        </ol>

        <h2 className="mt-20 text-2xl font-semibold tracking-tight">Built for the problem, not just the order list</h2>
        <ul className="mt-8 grid gap-x-12 gap-y-8 sm:grid-cols-2">
          {FEATURES.map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex gap-4">
              <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-accent text-accent-foreground">
                <Icon className="size-5" aria-hidden />
              </span>
              <div>
                <h3 className="font-semibold">{title}</h3>
                <p className="mt-1 text-muted-foreground">{text}</p>
              </div>
            </li>
          ))}
        </ul>
      </main>
      <footer className="border-t px-4 py-6 text-center text-sm text-muted-foreground">RTO Guard · COD confirmation for Pakistani sellers</footer>
    </div>
  );
}

/** Illustration of the real message and answer, with example data. */
function Preview() {
  return (
    <div aria-hidden className="mx-auto w-full max-w-sm space-y-3 text-sm">
      <div className="ml-8 rounded-2xl rounded-tr-sm bg-emerald-100 p-4 text-emerald-950">
        <p>Assalam o Alaikum Ayesha!</p>
        <p className="mt-1">Aap ka order #1042 (Rs 2,499, Cash on Delivery) receive hua hai. Please is link par confirm karein.</p>
      </div>
      <div className="mr-8 rounded-2xl bg-white p-4 text-foreground">
        <p className="text-muted-foreground">Order #1042</p>
        <p className="text-lg font-semibold">Black Hoodie (L)</p>
        <p className="mt-1">House 12, Street 5, Gulberg III, Lahore</p>
        <div className="mt-4 rounded-lg bg-primary py-2.5 text-center font-semibold text-primary-foreground">Order confirm karein</div>
      </div>
      <div className="ml-8 flex items-center justify-between rounded-2xl bg-sidebar-accent p-4 text-white">
        <span>Confirmed. Landmark: near the green gate</span>
      </div>
    </div>
  );
}
