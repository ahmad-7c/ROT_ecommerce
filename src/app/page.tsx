import { ArrowRight, ChartColumn, MapPin, MessageCircle, ShieldAlert, ShieldCheck, Truck, UserX } from 'lucide-react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Brand } from '@/components/brand';
import { ContactCards } from '@/components/contact-cards';
import { CostCompare, OrderJourney, StatusBoard } from '@/components/order-journey';
import { SiteFooter } from '@/components/site-shell';
import { buttonVariants } from '@/components/ui/button';
import { getSession } from '@/lib/auth/session';

const FEATURES = [
  { icon: ShieldAlert, title: 'Risk with reasons', text: 'Every order is scored and tells you why: short address, repeat order, past returns.' },
  { icon: MessageCircle, title: 'Reminders that stay polite', text: 'See who has not answered after 12 hours and send a ready-made follow-up.' },
  { icon: UserX, title: 'A memory for refusers', text: 'Customers who sent parcels back are flagged the next time they order from you.' },
  { icon: ChartColumn, title: 'See where returns happen', text: 'Compare cities, cancel reasons, and confirmed against unconfirmed parcels.' },
  { icon: MapPin, title: 'Better addresses', text: 'Customers check their address and can add a landmark before the parcel leaves.' },
  { icon: Truck, title: 'A clean list for your courier', text: 'Download confirmed orders in one file instead of searching through chats.' },
];

const PROMISES = [
  'We never use your brand’s or your customers’ data for any wrong purpose. We never sell it.',
  'We have no access to your store admin, passwords, bank, stock or other internal details.',
  'We only hold the orders you upload or type in, and other stores cannot see them.',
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

      <main>
        <section id="how" className="mx-auto max-w-6xl px-4 py-16 lg:px-8">
          <h2 className="text-2xl font-semibold tracking-tight">How it works: follow one order</h2>
          <OrderJourney />
        </section>

        <section className="bg-sidebar text-sidebar-foreground">
          <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-16 lg:grid-cols-[1fr_1.5fr] lg:px-8">
            <div>
              <h2 className="text-3xl leading-tight font-semibold tracking-tight text-balance text-white">
                Every order is recorded. Its current status is always on your dashboard.
              </h2>
              <p className="mt-4 text-sidebar-foreground/80">
                No more worrying about which order is where. Open the dashboard any time to see who confirmed, who cancelled, who has not
                answered, and what has shipped.
              </p>
              <p className="mt-3 text-sidebar-foreground/80">
                Customer answers appear by themselves. You mark orders shipped, delivered or returned, and each order keeps its full history.
              </p>
            </div>
            <StatusBoard />
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-16 lg:px-8">
          <h2 className="text-2xl font-semibold tracking-tight">How it helps your brand</h2>
          <CostCompare />
          <ul className="mt-12 grid gap-x-12 gap-y-8 sm:grid-cols-2">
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
        </section>

        <section className="bg-accent text-accent-foreground">
          <div className="mx-auto max-w-6xl px-4 py-14 lg:px-8">
            <h2 className="text-2xl font-semibold tracking-tight">Your data stays yours. That is our guarantee.</h2>
            <ul className="mt-6 grid gap-6 md:grid-cols-3">
              {PROMISES.map((p) => (
                <li key={p} className="flex gap-3">
                  <ShieldCheck className="mt-0.5 size-5 shrink-0" aria-hidden />
                  {p}
                </li>
              ))}
            </ul>
            <Link href="/privacy" className="mt-6 inline-block font-medium underline underline-offset-4">
              Read the privacy policy
            </Link>
          </div>
        </section>

        <section id="contact" className="mx-auto max-w-6xl px-4 py-16 lg:px-8">
          <h2 className="text-2xl font-semibold tracking-tight">Contact us</h2>
          <p className="mt-2 text-muted-foreground">Ask a question, report a problem, or tell us what to build next.</p>
          <ContactCards />
        </section>
      </main>
      <SiteFooter />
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
