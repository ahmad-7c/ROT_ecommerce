import { ArrowRight, Check, ChevronDown, X } from 'lucide-react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Brand } from '@/components/brand';
import { ContactCards } from '@/components/contact-cards';
import { LossCalculator } from '@/components/loss-calculator';
import { CostCompare, OrderJourney, StatusBoard } from '@/components/order-journey';
import { ReturnedLabel } from '@/components/returned-label';
import { SiteFooter } from '@/components/site-shell';
import { buttonVariants } from '@/components/ui/button';
import { getSession } from '@/lib/auth/session';
import { display } from '@/lib/ui/fonts';

// Selling copy rule: no invented reviews, customer counts or results. Every
// claim must be something the product does; every amount is marked as an example.
//
// Colour rule: navy and white carry the page, yellow marks the main action on
// navy, green means confirmed and red means money lost. Nothing else is coloured.

/** What sellers hear too late, and what the product does about it (cancel reasons come from /c). */
const EXCUSES = [
  { door: 'Maine yeh order nahi kiya.', before: 'They tap “I did not place this order”. You never pack it.' },
  { door: 'Ghalti se order ho gaya.', before: 'They cancel from the link, with no awkward call for either of you.' },
  { door: 'Kahin aur sasta mil gaya.', before: 'You learn it while the item is still on your shelf, ready for the next buyer.' },
  { door: 'Address nahi mil raha.', before: 'They check the address themselves and add a landmark for the rider.' },
];

const FEATURES = [
  { title: 'Know who to call first', text: 'Every order gets a risk score with the reasons: short address, repeat order, past returns.' },
  { title: 'Stop chasing replies', text: 'See who has not answered after 12 hours and send a polite reminder that is already written.' },
  { title: 'Never forget a refuser', text: 'Customers who sent your parcels back are flagged the next time they order from you.' },
  { title: 'See where money leaks', text: 'Compare returns by city and risk, and read why customers cancel.' },
  { title: 'Give riders better addresses', text: 'Customers check their address and can add a landmark before the parcel leaves.' },
  { title: 'Book couriers from one list', text: 'Download confirmed orders in one file instead of searching through chats.' },
];

const QUESTIONS = [
  { q: 'Will it stop every return?', a: 'No, and be careful of anyone who says so. Some people confirm and still refuse. RTO Guard catches the ones who would cancel if you asked, and shows you the risky ones so you can call before you ship.' },
  { q: 'I only sell on Instagram or WhatsApp. Is it for me?', a: 'Yes. Type in an order in one short form, or fill our ready-made sheet and upload it.' },
  { q: 'Do my customers need an app?', a: 'No. They open a link, check the order and tap Confirm or Cancel.' },
  { q: 'Does it send messages from my WhatsApp by itself?', a: 'No. It writes the message and opens WhatsApp. You press send, so you stay in control.' },
];

// Keep both lists in step with /privacy.
const WE_HOLD = ['Your store name, email and settings', 'The orders you upload or type in', 'What happened to each order'];
const NO_ACCESS = ['Your store admin or its password', 'Your bank, payment or courier accounts', 'Your stock, suppliers or profit', 'Your WhatsApp account or chats'];

const H2 = 'max-w-3xl text-3xl leading-[1.12] font-bold tracking-tight text-balance sm:text-[2.75rem]';
const WRAP = 'mx-auto max-w-6xl px-4 lg:px-8';
const BAND = 'py-20 lg:py-28';
const CTA = buttonVariants({ size: 'lg', className: 'bg-tape text-tape-foreground hover:bg-tape/85' });

export default async function Home() {
  if (await getSession()) redirect('/dashboard');
  return (
    <div className={`${display.variable} flex flex-1 flex-col bg-card font-display`}>
      <div className="bg-sidebar text-sidebar-foreground">
        <header className={`${WRAP} flex items-center justify-between gap-6 py-5`}>
          <span className="text-white">
            <Brand />
          </span>
          <nav aria-label="Page" className="ml-auto hidden gap-7 text-sm font-medium md:flex">
            <a href="#cost" className="hover:text-white">
              What returns cost
            </a>
            <a href="#how" className="hover:text-white">
              How it works
            </a>
            <a href="#data" className="hover:text-white">
              Your data
            </a>
            <a href="#contact" className="hover:text-white">
              Contact
            </a>
          </nav>
          <Link href="/login" className="rounded-md border border-sidebar-border px-4 py-2 text-sm font-semibold text-white hover:bg-sidebar-accent">
            Log in
          </Link>
        </header>
        <section className={`${WRAP} grid items-center gap-14 pt-12 pb-20 lg:grid-cols-[1.25fr_1fr] lg:pt-20 lg:pb-28`}>
          <div>
            <h1 className="text-[2.75rem] leading-[1.04] font-bold tracking-[-0.03em] text-balance text-white sm:text-7xl">
              The parcel came back. You paid both ways.
            </h1>
            <p className="mt-7 max-w-xl text-lg leading-relaxed">
              You paid for the ad, the packing, the delivery there and the delivery back, all for an order nobody accepted. RTO Guard helps you
              ask the customer on WhatsApp <strong className="text-white">before</strong> you ship.
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-x-7 gap-y-4">
              <Link href="/signup" className={CTA}>
                Create your store <ArrowRight aria-hidden />
              </Link>
              <a href="#cost" className="font-semibold text-white underline underline-offset-4">
                See what returns cost you
              </a>
            </div>
          </div>
          <ReturnedLabel />
        </section>
      </div>

      <main>
        <section className={`${WRAP} ${BAND}`}>
          <h2 className={H2}>You hear it from the rider. You could have heard it before you packed the box.</h2>
          <div className="mt-12 hidden grid-cols-2 gap-x-12 border-b-2 border-foreground pb-3 font-semibold md:grid">
            <p className="text-loss">At the door, too late</p>
            <p className="text-confirm">With RTO Guard, before you ship</p>
          </div>
          <ul className="mt-8 divide-y border-b max-md:border-t md:mt-0">
            {EXCUSES.map((e) => (
              <li key={e.door} className="grid gap-x-12 gap-y-3 py-6 md:grid-cols-2 md:py-7">
                <p lang="ur-Latn" className="flex gap-3 text-xl font-semibold">
                  <X className="mt-1 size-5 shrink-0 text-loss" strokeWidth={3} aria-hidden />“{e.door}”
                </p>
                <p className="flex gap-3 text-lg text-muted-foreground">
                  <Check className="mt-1 size-5 shrink-0 text-confirm" strokeWidth={3} aria-hidden />
                  {e.before}
                </p>
              </li>
            ))}
          </ul>
        </section>

        <section id="cost" className="border-y bg-muted">
          <div className={`${WRAP} ${BAND}`}>
            <h2 className={H2}>What are returns taking from you?</h2>
            <p className="mt-4 mb-10 max-w-2xl text-lg text-muted-foreground">
              We filled in example numbers. Move them to match your store. Nothing you enter here is saved.
            </p>
            <LossCalculator />
          </div>
        </section>

        <section id="how" className={`${WRAP} pt-20 pb-10 lg:pt-28 lg:pb-16`}>
          <h2 className={H2}>One message changes the story. Track one order.</h2>
          <OrderJourney />
        </section>

        <section className="bg-sidebar text-sidebar-foreground">
          <div className={`${WRAP} ${BAND}`}>
            <h2 className={`${H2} text-white`}>Every order is recorded. Its current status is always on your dashboard.</h2>
            <div className="mt-6 grid max-w-4xl gap-x-12 gap-y-3 text-lg md:grid-cols-2">
              <p>No more worrying about which order is where, and no more scrolling through chats at night.</p>
              <p>Customer answers appear by themselves. You mark orders shipped, delivered or returned, and each order keeps its full history.</p>
            </div>
            <StatusBoard />
          </div>
        </section>

        <section className={`${WRAP} ${BAND}`}>
          <h2 className={H2}>How it helps your brand</h2>
          <CostCompare />
          <dl className="mt-20 grid gap-x-12 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ title, text }) => (
              <div key={title}>
                <dt className="text-lg font-semibold">{title}</dt>
                <dd className="mt-2 text-muted-foreground">{text}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section id="data" className="border-y bg-muted">
          <div className={`${WRAP} ${BAND}`}>
            <h2 className={H2}>Your data stays yours. That is our guarantee.</h2>
            <p className="mt-4 max-w-2xl text-lg text-muted-foreground">
              We never use your brand’s or your customers’ data for any wrong purpose. We never sell it, and other stores cannot see your orders.
            </p>
            <div className="mt-10 grid rounded-lg border bg-card md:grid-cols-2 md:divide-x">
              <DataList title="What we hold" items={WE_HOLD} />
              <DataList title="What we have no access to" items={NO_ACCESS} crossed />
            </div>
            <Link href="/privacy" className="mt-6 inline-block font-semibold underline underline-offset-4">
              Read the privacy policy
            </Link>
          </div>
        </section>

        <section className={`${WRAP} ${BAND} grid gap-10 lg:grid-cols-[1fr_1.6fr]`}>
          <h2 className={H2}>Fair questions before you start</h2>
          <div className="divide-y border-y">
            {QUESTIONS.map(({ q, a }, i) => (
              <details key={q} open={i === 0} className="group py-2">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-3 text-lg font-semibold [&::-webkit-details-marker]:hidden">
                  {q}
                  <ChevronDown className="size-5 shrink-0 text-muted-foreground group-open:rotate-180" aria-hidden />
                </summary>
                <p className="max-w-2xl pb-4 text-muted-foreground">{a}</p>
              </details>
            ))}
          </div>
        </section>

        <section id="contact" className="border-t">
          <div className={`${WRAP} ${BAND}`}>
            <h2 className={H2}>Contact us</h2>
            <p className="mt-4 text-lg text-muted-foreground">Ask a question, report a problem, or tell us what to build next.</p>
            <ContactCards />
          </div>
        </section>

        <section className="bg-sidebar text-sidebar-foreground">
          <div className={`${WRAP} ${BAND}`}>
            <h2 className={`${H2} text-white`}>Your next order is on its way. Ask before you ship it.</h2>
            <p className="mt-4 mb-8 max-w-xl text-lg">Start with one order and your own phone number, and see exactly what your customer sees.</p>
            <Link href="/signup" className={CTA}>
              Create your store <ArrowRight aria-hidden />
            </Link>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}

function DataList({ title, items, crossed }: { title: string; items: string[]; crossed?: boolean }) {
  const Icon = crossed ? X : Check;
  return (
    <div className="p-6 max-md:not-first:border-t sm:p-8">
      <h3 className="text-lg font-semibold">{title}</h3>
      <ul className="mt-4 space-y-3">
        {items.map((t) => (
          <li key={t} className="flex gap-3">
            <Icon className="mt-1 size-4 shrink-0 text-muted-foreground" strokeWidth={3} aria-hidden />
            {t}
          </li>
        ))}
      </ul>
    </div>
  );
}
