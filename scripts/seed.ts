/**
 * Demo seed (SPEC §12 Phase 7): store "demo@rtoguard.local" with ~200
 * realistic orders across every status, for screenshots and demos.
 * Re-runnable: the demo store is deleted (cascade) and recreated.
 *
 *   pnpm db:seed      (needs SEED_DEMO_PASSWORD in .env.local)
 *
 * Runs with --conditions=react-server so `import 'server-only'` resolves to
 * its no-op build outside Next.js.
 */
import { eq } from 'drizzle-orm';
import { hashPassword } from '../src/lib/auth/password';
import { sellerLink, submitCustomerDecision } from '../src/lib/confirm/service';
import { db, sqlClient } from '../src/lib/db/client';
import { createStoreWithUser } from '../src/lib/db/repo/auth';
import { importOrders } from '../src/lib/db/repo/imports';
import { markDelivered, markReturned, markShipped, sellerCancel, sellerConfirm } from '../src/lib/db/repo/orders';
import { stores, users } from '../src/lib/db/schema';
import { parseImportCsv } from '../src/lib/domain/csv/import';

const EMAIL = 'demo@rtoguard.local';
const N = 200;

// Deterministic PRNG so the demo looks the same every time.
let seed = 42;
const rand = () => ((seed = (seed * 1664525 + 1013904223) % 2 ** 32) / 2 ** 32);
const pick = <T,>(xs: readonly T[]): T => xs[Math.floor(rand() * xs.length)]!;

const FIRST = ['Ayesha', 'Bilal', 'Sana', 'Usman', 'Hira', 'Kamran', 'Fatima', 'Zain', 'Maryam', 'Hamza', 'Nadia', 'Ali', 'Saad', 'Amna', 'Omer', 'Rabia', 'Junaid', 'Mehwish', 'Tariq', 'Saima', 'Faisal', 'Iqra', 'Waqas', 'Rimsha', 'Adeel', 'Kiran'];
const LAST = ['Khan', 'Ahmed', 'Malik', 'Tariq', 'Shah', 'Ali', 'Noor', 'Abbas', 'Iqbal', 'Butt', 'Hussain', 'Raza', 'Javed', 'Riaz', 'Farooq', 'Anwar', 'Akhtar', 'Baig', 'Qureshi', 'Siddiqui'];
const CITIES = ['Lahore', 'Karachi', 'Islamabad', 'Rawalpindi', 'Faisalabad', 'Multan', 'Peshawar', 'Sialkot', 'Gujranwala', 'khi', 'lhr', 'Hyderabad', 'Quetta', 'Skardu', 'Hunza'];
const AREAS = ['Gulberg III', 'DHA Phase 5', 'Johar Town', 'Clifton Block 2', 'F-10/2', 'Satellite Town', 'Model Town', 'Bahria Town', 'Gulshan-e-Iqbal', 'Cantt'];
const ITEMS = ['Lawn Suit 3pc', 'Kurta (M)', 'Black Hoodie (L)', 'Sneakers (42)', 'Hijab', 'Leather Wallet', 'Perfume 50ml', 'Smart Watch', 'Bedsheet Set', 'Abaya', 'Phone Case', 'Backpack'];

function csvRow(i: number): string {
  const name = rand() < 0.03 ? 'test' : `${pick(FIRST)} ${pick(LAST)}`;
  // A pool of ~150 phones so some customers repeat; a few invalid numbers.
  const phone = rand() < 0.04 ? pick(['12345', 'n/a', '042-35761234']) : `03${String(Math.floor(rand() * 4))}${String(1000000 + Math.floor(rand() * 150)).padStart(8, '0')}`;
  const address =
    rand() < 0.08 ? pick(['Gulshan', 'DHA Lahore', 'near market']) : `House ${1 + Math.floor(rand() * 200)}, Street ${1 + Math.floor(rand() * 30)}, ${pick(AREAS)}`;
  const amount = rand() < 0.05 ? 15000 + Math.floor(rand() * 30000) : 900 + Math.floor(rand() * 5000);
  const qty = 1 + Math.floor(rand() * 2);
  return [`#D${1000 + i}`, name, phone, `"${address}"`, pick(CITIES), amount, `${pick(ITEMS)} ×${qty}`, ''].join(',');
}

async function main() {
  const password = process.env.SEED_DEMO_PASSWORD;
  if (!password || password.length < 10) throw new Error('Set SEED_DEMO_PASSWORD (>= 10 chars) in .env.local');

  const [existing] = await db.select({ storeId: users.storeId }).from(users).where(eq(users.email, EMAIL));
  if (existing) await db.delete(stores).where(eq(stores.id, existing.storeId));

  const acct = await createStoreWithUser({ storeName: 'Demo Kapra Co', email: EMAIL, passwordHash: await hashPassword(password) });
  if (!acct.ok) throw new Error('could not create demo account');
  const { storeId, userId } = acct;

  const csv = 'order_id,customer_name,phone,address,city,cod_amount,items,order_date\n' + Array.from({ length: N }, (_, i) => csvRow(i)).join('\n');
  const parsed = parseImportCsv(csv);
  if (!parsed.ok) throw new Error(parsed.message);
  const summary = await importOrders(storeId, { userId, filename: 'demo-seed.csv', parsed: parsed.data, now: new Date() });

  const orderRows = await db.query.orders.findMany({ where: (o, { eq: e }) => e(o.storeId, storeId), columns: { id: true, phoneE164: true } });
  const u = { userId, now: new Date() };
  const shipped: string[] = [];
  for (const o of orderRows) {
    const r = rand();
    if (r < 0.15) continue; // unsent
    if (r < 0.75 && o.phoneE164) {
      const link = await sellerLink(storeId, userId, o.id, 'issue');
      if (!link.ok) continue;
      if (r < 0.3) continue; // sent, awaiting customer
      const token = link.link.split('/c/')[1]!;
      if (r < 0.65) {
        await submitCustomerDecision(token, { kind: 'confirm', note: rand() < 0.4 ? pick(['Near the masjid', 'Green gate, 2nd floor', 'Opposite Bank Alfalah']) : '' });
        if (rand() < 0.7) shipped.push(o.id);
      } else {
        await submitCustomerDecision(token, { kind: 'cancel', reason: pick(['ordered_by_mistake', 'found_cheaper', 'delivery_too_slow', 'did_not_place_order', 'other']) });
      }
    } else if (r < 0.85) {
      await sellerConfirm(storeId, o.id, u);
      shipped.push(o.id);
    } else {
      await sellerCancel(storeId, o.id, u);
    }
  }
  await markShipped(storeId, shipped, u);
  const delivered = shipped.filter(() => rand() < 0.75);
  const rest = shipped.filter((id) => !delivered.includes(id));
  const returned = rest.filter(() => rand() < 0.6);
  await markDelivered(storeId, delivered, u);
  await markReturned(storeId, returned, u);

  console.log(
    `Seeded ${EMAIL}: ${summary.imported} orders (${summary.rejected} rejected), ${shipped.length} shipped, ${delivered.length} delivered, ${returned.length} returned.`,
  );
}

main()
  .catch((err: unknown) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => sqlClient.end({ timeout: 5 }));
