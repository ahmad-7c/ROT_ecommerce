'use client';
import { Check, MessageCircle, Phone, SkipForward, X } from 'lucide-react';
import Link from 'next/link';
import { useState, useTransition } from 'react';
import { RiskBadge } from '@/components/status-badges';
import { Button, buttonVariants } from '@/components/ui/button';
import { linkAction, queueDecisionAction } from '../actions';

type Item = {
  id: string;
  orderNo: string;
  name: string;
  phone: string;
  city: string;
  items: string;
  amount: string;
  level: 'low' | 'medium' | 'high';
  score: number;
  reasons: string[];
  lastSent: string | null;
  sendCount: number;
};

const CALL_AFTER_SENDS = 3;

export function QueueRunner({ kind, remaining, items: initial }: { kind: 'send' | 'followup'; remaining: number; items: Item[] }) {
  // Frozen for this run: each action revalidates the page and drops the order
  // from the server's list, which would otherwise shift our position.
  const [items] = useState(initial);
  const [i, setI] = useState(0);
  const [handled, setHandled] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const o = items[i];

  if (!o) {
    const empty = items.length === 0;
    return (
      <div className="rounded-2xl border bg-card px-6 py-14 text-center">
        <p className="text-lg font-semibold">
          {!empty ? 'That’s everyone in this round' : kind === 'send' ? 'Nothing to send' : 'No one to remind'}
        </p>
        <p className="mt-1 text-muted-foreground">
          {!empty
            ? `${handled} handled, ${items.length - handled} skipped.`
            : kind === 'send'
              ? 'New orders appear here as soon as you add them.'
              : 'Orders show up here when a customer has not answered.'}
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          {remaining > 0 && (
            <Button type="button" onClick={() => window.location.reload()}>
              Load remaining orders
            </Button>
          )}
          <Link href="/dashboard" className={buttonVariants({ variant: 'outline' })}>
            Back to orders
          </Link>
        </div>
      </div>
    );
  }

  const next = (done: boolean) => {
    setError(null);
    if (done) setHandled((n) => n + 1);
    setI((n) => n + 1);
  };

  const send = () => {
    // Open the tab synchronously (popup blockers), then point it at wa.me.
    const tab = window.open('about:blank', '_blank');
    start(async () => {
      const res = await linkAction(o.id, kind === 'send' ? 'issue' : 'remind');
      if (!res.ok) {
        tab?.close();
        setError(res.message);
        return;
      }
      if (tab) {
        tab.opener = null;
        tab.location.href = res.waUrl;
        next(true);
      } else window.location.href = res.waUrl;
    });
  };

  const decide = (decision: 'confirm' | 'cancel') => {
    if (decision === 'cancel' && !window.confirm(`Cancel order ${o.orderNo}?`)) return;
    start(async () => {
      const res = await queueDecisionAction(o.id, decision);
      if (res.ok) next(true);
      else setError(res.message ?? 'Something went wrong.');
    });
  };

  return (
    <section aria-label="Current order" className="rounded-2xl border bg-card p-5 sm:p-6">
      <p className="text-sm text-muted-foreground tabular-nums" aria-live="polite">
        {i + 1} of {items.length}
      </p>
      <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-xl font-semibold">{o.name}</h2>
          <p className="text-muted-foreground">
            <Link href={`/dashboard/orders/${o.id}`} className="underline underline-offset-4">
              {o.orderNo}
            </Link>
            , {o.city}
          </p>
        </div>
        <p className="text-xl font-semibold tabular-nums">{o.amount}</p>
      </div>
      {o.items && <p className="mt-2 text-sm">{o.items}</p>}

      <div className="mt-4 rounded-xl bg-muted p-4 text-sm">
        <RiskBadge level={o.level} score={o.score} />
        {o.reasons.length > 0 && (
          <ul className="mt-2 list-disc space-y-1 pl-5">
            {o.reasons.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        )}
        {o.lastSent && (
          <p className="mt-2 text-muted-foreground">
            Messaged {o.sendCount === 1 ? 'once' : `${o.sendCount} times`}, last on {o.lastSent}.
          </p>
        )}
        {o.sendCount >= CALL_AFTER_SENDS && <p className="mt-1 font-medium">No answer after {o.sendCount} messages. Try a call instead.</p>}
      </div>

      {error && (
        <p role="alert" className="mt-4 text-sm text-destructive">
          {error}
        </p>
      )}

      <Button type="button" size="lg" disabled={pending} onClick={send} className="mt-5 h-12 w-full">
        <MessageCircle aria-hidden /> {kind === 'send' ? 'Send on WhatsApp' : 'Send reminder on WhatsApp'}
      </Button>
      <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <a href={`tel:${o.phone}`} className={buttonVariants({ variant: 'outline', className: 'h-11' })}>
          <Phone aria-hidden /> Call
        </a>
        <Button type="button" variant="outline" disabled={pending} onClick={() => decide('confirm')} className="h-11">
          <Check aria-hidden /> Mark confirmed
        </Button>
        <Button type="button" variant="outline" disabled={pending} onClick={() => decide('cancel')} className="h-11">
          <X aria-hidden /> Cancel order
        </Button>
        <Button type="button" variant="ghost" disabled={pending} onClick={() => next(false)} className="h-11">
          <SkipForward aria-hidden /> Skip
        </Button>
      </div>
    </section>
  );
}
