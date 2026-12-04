import type { Metadata } from 'next';
import Link from 'next/link';
import { SiteShell } from '@/components/site-shell';
import { CONTACT, mailto } from '@/lib/ui/contact';

export const metadata: Metadata = { title: 'Privacy policy' };

// Every statement here must stay true of the code. Update it together with
// any change to what is stored, logged or shared.
export default function PrivacyPage() {
  return (
    <SiteShell>
      <h1 className="text-4xl font-bold tracking-tight">Privacy policy</h1>
      <p className="mt-2 text-sm text-muted-foreground">Last updated 4 December 2026</p>

      <div className="mt-8 rounded-2xl bg-accent p-5 text-accent-foreground">
        <h2 className="text-lg font-semibold">Our guarantee</h2>
        <p className="mt-2">
          We will never use your brand’s data or your customers’ data for any wrong purpose. We do not sell it, rent it, use it for
          advertising, or message your customers ourselves. It is used only to run RTO Guard for your store.
        </p>
      </div>

      <div className="mt-10 space-y-10 [&_h2]:text-xl [&_h2]:font-semibold [&_li]:mt-2 [&_p]:mt-2 [&_ul]:mt-2 [&_ul]:list-disc [&_ul]:pl-5">
        <section>
          <h2>What we cannot see</h2>
          <p>RTO Guard does not connect to your store. We have no access to:</p>
          <ul>
            <li>your Shopify or website admin, or its password</li>
            <li>your bank, payment or courier accounts</li>
            <li>your stock, suppliers, profit or other internal store details</li>
            <li>your WhatsApp account or chats. Messages are sent by you, from your own WhatsApp</li>
          </ul>
        </section>
        <section>
          <h2>What we store</h2>
          <p>Only what you give us, and what is needed to show your orders:</p>
          <ul>
            <li>
              <strong>Your account:</strong> store name, email and settings. Your password is stored only as a one-way hash, so nobody can read it.
            </li>
            <li>
              <strong>Orders you upload or type in:</strong> order number, customer name, phone, address, city, items and amount.
            </li>
            <li>
              <strong>What happens to each order:</strong> risk score, the customer’s answer, landmark, corrected address or cancel reason, and delivery status.
            </li>
          </ul>
        </section>
        <section>
          <h2>Who can see it</h2>
          <ul>
            <li>
              <strong>You.</strong> Each store sees only its own orders. Customer history is never shared between stores.
            </li>
            <li>
              <strong>Your customer.</strong> Anyone with an order’s confirmation link can see that order’s details, with most of the phone
              number hidden. Links expire, and you can replace one at any time.
            </li>
            <li>
              <strong>The companies that host the service.</strong> The website runs on Vercel and the database on Neon. They store and process
              data for us.
            </li>
            <li>
              <strong>Us, as account counts.</strong> Our admin page shows each store’s name, sign-up email, sign-up date and how many orders
              it has added and confirmed. It does not show the orders themselves or any customer’s details.
            </li>
            <li>
              <strong>Us, only when needed.</strong> Whoever runs the service can technically reach the database. We open it only to fix a
              problem, keep the service safe, or answer your request.
            </li>
          </ul>
        </section>
        <section>
          <h2>How we protect it</h2>
          <ul>
            <li>The live site uses an encrypted connection (HTTPS).</li>
            <li>Confirmation links are signed, so they cannot be guessed or changed.</li>
            <li>Our application logs are built to leave out names, phone numbers and addresses.</li>
            <li>
              To stop abuse we count requests using a scrambled (hashed) form of the visitor’s IP address. Our host’s own logs may also record
              IP addresses and the pages visited.
            </li>
            <li>We use one cookie, to keep you logged in. There are no advertising or tracking cookies.</li>
          </ul>
          <p>No online service can promise that nothing will ever go wrong. If your data is affected by a security problem, we will tell you.</p>
        </section>
        <section>
          <h2>Delete or get your data</h2>
          <p>
            Email{' '}
            <a className="underline underline-offset-4" href={mailto('RTO Guard: data request')}>
              {CONTACT.email}
            </a>{' '}
            from the address you signed up with to get a copy of your store’s data or have it deleted. If you are a customer of a store, please
            contact that store first.
          </p>
        </section>
        <section>
          <h2>Questions</h2>
          <p>
            See{' '}
            <Link className="underline underline-offset-4" href="/contact">
              Contact us
            </Link>
            . If this policy changes, the date at the top changes too.
          </p>
        </section>
      </div>
    </SiteShell>
  );
}
