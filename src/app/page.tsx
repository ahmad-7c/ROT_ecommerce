import { ArrowRight, ChartColumn, MapPin, MessageCircle, ShieldAlert, ShieldCheck, Truck, UserX } from 'lucide-react';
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

/** What sellers hear too late, and what the product does about it (cancel reasons come from /c). */
const EXCUSES = [
  { door: 'Maine yeh order nahi kiya.', before: 'They tap “I did not place this order”. You never pack it.' },
  { door: 'Ghalti se order ho gaya.', before: 'They cancel from the link, with no awkward call for either of you.' },
  { door: 'Kahin aur sasta mil gaya.', before: 'You learn it while the item is still on your shelf, ready for the next buyer.' },
  { door: 'Address nahi mil raha.', before: 'They check the address themselves and add a landmark for the rider.' },
];

const FEATURES = [
  { icon: ShieldAlert, title: 'Know who to call first', text: 'Every order gets a risk score with the reasons: short address, repeat order, past returns.' },
  { icon: MessageCircle, title: 'Stop chasing replies', text: 'See who has not answered after 12 hours and send a polite reminder that is already written.' },
  { icon: UserX, title: 'Never forget a refuser', text: 'Customers who sent your parcels back are flagged the next time they order from you.' },
  { icon: ChartColumn, title: 'See where money leaks', text: 'Compare returns by city and risk, and read why customers cancel.' },
  { icon: MapPin, title: 'Give riders better addresses', text: 'Customers check their address and can add a landmark before the parcel leaves.' },
  { icon: Truck, title: 'Book couriers from one list', text: 'Download confirmed orders in one file instead of searching through chats.' },
];

const QUESTIONS = [
  { q: 'Will it stop every return?', a: 'No, and be careful of anyone who says so. Some people confirm and still refuse. RTO Guard catches the ones who would cancel if you asked, and shows you the risky ones so you can call before you ship.' },
  { q: 'I only sell on Instagram or WhatsApp. Is it for me?', a: 'Yes. Type in an order in one short form, or fill our ready-made sheet and upload it.' },
  { q: 'Do my customers need an app?', a: 'No. They open a link, check the order and tap Confirm or Cancel.' },
  { q: 'Does it send messages from my WhatsApp by itself?', a: 'No. It writes the message and opens WhatsApp. You press send, so you stay in control.' },
];

const PROMISES = [
  'We never use your brand’s or your customers’ data for any wrong purpose. We never sell it.',
  'We have no access to your store admin, passwords, bank, stock or other internal details.',
  'We only hold the orders you upload or type in, and other stores cannot see them.',
];

const H2 = 'font-display text-3xl leading-[1.1] font-extrabold [word-spacing:0.08em] text-balance font-stretch-[88%] sm:text-4xl';
const WRAP = 'mx-auto max-w-6xl px-4 lg:px-8';

export default async function Home() {
  if (await getSession()) redirect('/dashboard');
  return (
    <div className={`${display.variable} flex flex-1 flex-col`}>
      <div className="bg-tape text-tape-foreground">
        <header className={`${WRAP} flex items-center justify-between py-4`}>
          <Brand onTape />
          <Link href="/login" className="rounded-lg px-3 py-2 text-sm font-semibold hover:bg-black/10">
            Log in
          </Link>
        </header>
        <section className={`${WRAP} grid items-center gap-12 pt-8 pb-16 lg:grid-cols-[1.2fr_1fr] lg:pt-12 lg:pb-24`}>
          <div>
            <h1 className="font-display text-5xl leading-[0.98] font-black [word-spacing:0.08em] text-balance font-stretch-[80%] sm:text-7xl">
              The parcel came back. You paid both ways.
            </h1>
            <p className="mt-6 max-w-xl text-lg">
              You paid for the ad, the packing, the delivery there and the delivery back, all for an order nobody accepted. RTO Guard helps you
              ask the customer on WhatsApp <strong>before</strong> you ship.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-4">
              <Link href="/signup" className={buttonVariants({ size: 'lg', className: 'bg-sidebar text-white hover:bg-sidebar-accent' })}>
                Create your store <ArrowRight aria-hidden />
              </Link>
              <a href="#cost" className="font-semibold underline underline-offset-4">
                See what returns cost you
              </a>
            </div>
          </div>
          <ReturnedLabel />
        </section>
      </div>

      <main>
        <section className={`${WRAP} py-16 lg:py-24`}>
          <h2 className={`${H2} max-w-3xl`}>You hear it from the rider. You could have heard it before you packed the box.</h2>
          <ul className="mt-10 divide-y border-y">
            {EXCUSES.map((e) => (
              <li key={e.door} className="grid gap-x-10 gap-y-2 py-6 md:grid-cols-2 md:items-center">
                <p>
                  <span className="block text-sm text-muted-foreground">At the door</span>
                  <span lang="ur-Latn" className="font-display text-2xl font-bold text-loss font-stretch-[88%]">
                    “{e.door}”
                  </span>
                </p>
                <p>
                  <span className="block text-sm text-muted-foreground">With RTO Guard</span>
                  <span className="text-lg font-medium text-primary">{e.before}</span>
                </p>
              </li>
            ))}
          </ul>
        </section>

        <section id="cost" className="bg-sidebar text-sidebar-foreground">
          <div className={`${WRAP} py-16 lg:py-24`}>
            <h2 className={`${H2} text-white`}>What are returns taking from you?</h2>
            <p className="mt-3 mb-10 max-w-2xl text-lg text-sidebar-foreground/80">
              We filled in example numbers. Move them to match your store. Nothing you enter here is saved.
            </p>
            <LossCalculator />
          </div>
        </section>

        <section id="how" className={`${WRAP} py-16 lg:py-24`}>
          <h2 className={H2}>One message changes the story. Follow one order.</h2>
          <OrderJourney />
        </section>

        <section className="bg-tape text-tape-foreground">
          <div className={`${WRAP} grid items-center gap-10 py-16 lg:grid-cols-[1fr_1.5fr] lg:py-20`}>
            <div>
              <h2 className={H2}>Every order is recorded. Its current status is always on your dashboard.</h2>
              <p className="mt-4">
                No more worrying about which order is where, and no more scrolling through chats at night. Open the dashboard to see who
                confirmed, who cancelled, who has not answered, and what has shipped.
              </p>
              <p className="mt-3">
                Customer answers appear by themselves. You mark orders shipped, delivered or returned, and each order keeps its full history.
              </p>
            </div>
            <StatusBoard />
          </div>
        </section>

        <section className={`${WRAP} py-16 lg:py-24`}>
          <h2 className={H2}>How it helps your brand</h2>
          <CostCompare />
          <ul className="mt-14 grid gap-x-12 gap-y-8 sm:grid-cols-2">
            {FEATURES.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex gap-4">
                <Icon className="mt-0.5 size-6 shrink-0 text-primary" aria-hidden />
                <div>
                  <h3 className="text-lg font-semibold">{title}</h3>
                  <p className="mt-1 text-muted-foreground">{text}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="border-y bg-card">
          <div className={`${WRAP} grid gap-10 py-16 lg:grid-cols-[1fr_1.5fr]`}>
            <h2 className={H2}>Fair questions before you start</h2>
            <div className="divide-y border-y">
              {QUESTIONS.map(({ q, a }) => (
                <details key={q} className="group py-1">
                  <summary className="cursor-pointer py-3 text-lg font-semibold">{q}</summary>
                  <p className="pb-4 text-muted-foreground">{a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className={`${WRAP} py-16`}>
          <h2 className={H2}>Your data stays yours. That is our guarantee.</h2>
          <ul className="mt-8 grid gap-6 md:grid-cols-3">
            {PROMISES.map((p) => (
              <li key={p} className="flex gap-3">
                <ShieldCheck className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
                {p}
              </li>
            ))}
          </ul>
          <Link href="/privacy" className="mt-6 inline-block font-medium text-primary underline underline-offset-4">
            Read the privacy policy
          </Link>
        </section>

        <section className="bg-sidebar text-white">
          <div className={`${WRAP} flex flex-wrap items-center justify-between gap-8 py-14 lg:py-20`}>
            <div className="max-w-2xl">
              <h2 className={H2}>Your next order is on its way. Ask before you ship it.</h2>
              <p className="mt-3 text-lg text-sidebar-foreground/80">Start with one order and your own phone number, and see exactly what your customer sees.</p>
            </div>
            <Link href="/signup" className={buttonVariants({ size: 'lg', className: 'bg-tape text-tape-foreground hover:bg-tape/85' })}>
              Create your store <ArrowRight aria-hidden />
            </Link>
          </div>
        </section>

        <section id="contact" className={`${WRAP} py-16`}>
          <h2 className={H2}>Contact us</h2>
          <p className="mt-2 text-muted-foreground">Ask a question, report a problem, or tell us what to build next.</p>
          <ContactCards />
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
