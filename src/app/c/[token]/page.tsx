/**
 * Public confirmation page (SPEC §8.2).
 * GET renders only — it must never change confirmation state, because
 * WhatsApp and other link-preview bots fetch it. Decisions are POSTed via the
 * Server Actions in ./actions.ts. No client JS is needed: plain <form>s.
 */
import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { loadConfirmPage } from '@/lib/confirm/service';
import { formatRupees } from '@/lib/domain/money';
import { maskPhone } from '@/lib/domain/phone';
import { CANCEL_REASONS, CANCEL_REASON_LABELS, NOTE_MAX } from '@/lib/domain/text';
import { requestLogger } from '@/lib/request-log';
import { clientIpHash } from '@/lib/security/ip';
import { hitRateLimit, RATE_LIMITS } from '@/lib/security/rate-limit';
import { cancelOrderAction, confirmOrderAction } from './actions';

export const metadata: Metadata = {
  title: 'Confirm your order',
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
};

export default async function ConfirmPage({ params, searchParams }: PageProps<'/c/[token]'>) {
  const { token } = await params;
  const sp = await searchParams;
  const attempted = sp.d === 'confirm' || sp.d === 'cancel' ? sp.d : null;

  const rl = await hitRateLimit(RATE_LIMITS.confirmPageIp, clientIpHash(await headers()));
  if (!rl.ok || sp.d === 'limited') {
    return (
      <Shell>
        <h1 className="text-xl font-semibold">Too many requests</h1>
        <p>Please wait a minute and try again.</p>
        <p className="text-muted-foreground">Thori dair baad dobara koshish karein.</p>
      </Shell>
    );
  }

  const { log } = await requestLogger();
  const v = await loadConfirmPage(token, new Date(), log);
  if (!v.ok) {
    return (
      <Shell>
        <h1 className="text-xl font-semibold">This link is invalid or has expired</h1>
        <p className="text-muted-foreground">Yeh link ghalat hai ya expire ho chuka hai. Please contact the store.</p>
      </Shell>
    );
  }
  const o = v.order;

  const summary = (
    <section className="rounded-xl border bg-card p-4" aria-label="Order details">
      <p className="font-semibold">{o.storeName}</p>
      <h1 className="text-2xl font-bold tracking-tight">Order {o.externalOrderId}</h1>
      <dl className="mt-3 grid grid-cols-[6.5rem_1fr] gap-x-3 gap-y-1.5 text-sm">
        <dt className="text-muted-foreground">Items</dt>
        <dd>{o.itemsSummary || '—'}</dd>
        <dt className="text-muted-foreground">Amount (COD)</dt>
        <dd className="font-semibold">{formatRupees(o.codAmountPaisa)}</dd>
        <dt className="text-muted-foreground">City</dt>
        <dd>{o.city}</dd>
        <dt className="text-muted-foreground">Address</dt>
        <dd className="whitespace-pre-wrap">{o.address}</dd>
        <dt className="text-muted-foreground">Phone</dt>
        <dd>{maskPhone(o.phoneE164)}</dd>
      </dl>
    </section>
  );

  if (o.confirmationStatus === 'confirmed' || o.confirmationStatus === 'cancelled') {
    const conflict = attempted !== null && (attempted === 'confirm') !== (o.confirmationStatus === 'confirmed');
    return (
      <Shell>
        {conflict ? (
          <div role="status" className="rounded-xl bg-amber-50 p-4 text-amber-950">
            <h2 className="font-semibold">This order is already {o.confirmationStatus}.</h2>
            <p>To change it, contact {o.storeName}.</p>
            <p className="text-sm">Yeh order pehle hi {o.confirmationStatus === 'confirmed' ? 'confirm' : 'cancel'} ho chuka hai. Tabdeeli ke liye {o.storeName} se rabta karein.</p>
          </div>
        ) : o.confirmationStatus === 'confirmed' ? (
          <div role="status" className="rounded-xl bg-emerald-50 p-4 text-emerald-950" data-testid="result-confirmed">
            <h2 className="text-lg font-semibold">Order confirmed. Thank you!</h2>
            <p>Order confirm ho gaya. Shukriya! {o.storeName} will ship it in 1 to 2 working days.</p>
            {o.customerNote && <p className="mt-2 text-sm">Your note: {o.customerNote}</p>}
          </div>
        ) : (
          <div role="status" className="rounded-xl bg-muted p-4" data-testid="result-cancelled">
            <h2 className="text-lg font-semibold">Order cancelled</h2>
            <p>Order cancel ho gaya. Aap ko kuch pay nahi karna.</p>
          </div>
        )}
        {summary}
      </Shell>
    );
  }

  const confirm = confirmOrderAction.bind(null, token);
  const cancel = cancelOrderAction.bind(null, token);
  return (
    <Shell>
      {summary}
      <p className="text-sm">
        Do you want this order? Check the address above, then confirm or cancel. After you confirm, your parcel ships in 1 to 2 working days.
      </p>
      <p className="-mt-2 text-sm text-muted-foreground">
        Kya aap ko yeh order chahiye? Upar address check karein, phir confirm ya cancel karein. Confirm karne ke baad parcel 1 se 2 working days
        mein ship hoga.
      </p>

      <form action={confirm} className="flex flex-col gap-2">
        <label htmlFor="note" className="text-sm font-medium">
          Address wrong? Write the correct address or a landmark (optional) · Address ghalat hai? Sahi address ya qareebi nishani likhein
        </label>
        <textarea
          id="note"
          name="note"
          maxLength={NOTE_MAX}
          rows={2}
          placeholder="e.g. House 12, Street 5, near the green gate"
          className="rounded-lg border bg-card p-2 text-base"
        />
        <button type="submit" className="h-12 rounded-lg bg-confirm text-base font-semibold text-white hover:bg-confirm/90">
          Confirm order / Order confirm karein
        </button>
      </form>

      <details className="rounded-xl border bg-card p-3">
        <summary className="cursor-pointer text-sm font-medium">Cancel order / Order cancel karein</summary>
        <form action={cancel} className="mt-3 flex flex-col gap-2">
          <fieldset className="flex flex-col gap-1.5 text-sm">
            <legend className="mb-1 text-muted-foreground">Reason (optional) · Wajah</legend>
            {CANCEL_REASONS.map((r) => (
              <label key={r} className="flex items-center gap-2">
                <input type="radio" name="reason" value={r} />
                {CANCEL_REASON_LABELS[r].en} · <span className="text-muted-foreground">{CANCEL_REASON_LABELS[r].ur}</span>
              </label>
            ))}
          </fieldset>
          <button type="submit" className="h-11 rounded-lg border border-red-300 text-base font-semibold text-red-700 hover:bg-red-50">
            Cancel order
          </button>
        </form>
      </details>
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return <main className="mx-auto flex w-full max-w-md flex-col gap-4 p-4">{children}</main>;
}
