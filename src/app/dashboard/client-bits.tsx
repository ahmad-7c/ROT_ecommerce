'use client';
/**
 * Small progressive-enhancement helpers. Every form still submits without
 * JS; these only add confirm dialogs and clipboard/new-tab behaviour.
 */
import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { linkAction } from './actions';

/** A submit button that asks for confirmation first (e.g. shipping unconfirmed orders). */
export function ConfirmSubmit(props: {
  children: React.ReactNode;
  message: string | null;
  name?: string;
  value?: string;
  variant?: 'default' | 'outline' | 'secondary' | 'destructive' | 'ghost';
  size?: 'sm' | 'default';
}) {
  return (
    <Button
      type="submit"
      name={props.name}
      value={props.value}
      variant={props.variant ?? 'outline'}
      size={props.size ?? 'sm'}
      onClick={(e) => {
        if (props.message && !window.confirm(props.message)) e.preventDefault();
      }}
    >
      {props.children}
    </Button>
  );
}

/** Ship button for the bulk bar: warns when any selected row is unconfirmed. */
export function BulkShipButton() {
  return (
    <Button
      type="submit"
      name="kind"
      value="shipped"
      variant="outline"
      size="sm"
      onClick={(e) => {
        const form = e.currentTarget.form;
        const unconfirmed = form?.querySelectorAll('input[name="ids"]:checked[data-unconfirmed="true"]').length ?? 0;
        if (unconfirmed > 0 && !window.confirm(`${unconfirmed} selected order(s) are not confirmed by the customer. Ship anyway?`)) {
          e.preventDefault();
        }
      }}
    >
      Mark shipped
    </Button>
  );
}

export function SelectAll() {
  return (
    <input
      type="checkbox"
      aria-label="Select all orders on this page"
      onChange={(e) => {
        e.currentTarget.form?.querySelectorAll<HTMLInputElement>('input[name="ids"]').forEach((i) => {
          i.checked = e.currentTarget.checked;
        });
      }}
    />
  );
}

/** Send on WhatsApp / Copy link / Regenerate link (SPEC §8.3). */
export function LinkActions({ orderId, canSend }: { orderId: string; canSend: boolean }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);

  const run = (mode: 'issue' | 'regenerate', then: (r: { link: string; waUrl: string }) => void | Promise<void>) =>
    start(async () => {
      setMsg(null);
      const res = await linkAction(orderId, mode);
      if (!res.ok) return setMsg(res.message);
      await then(res);
    });

  if (!canSend) return null;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          disabled={pending}
          onClick={() => {
            // Open the tab synchronously (popup blockers), then point it at wa.me.
            const tab = window.open('about:blank', '_blank');
            run('issue', ({ waUrl }) => {
              if (tab) {
                tab.opener = null;
                tab.location.href = waUrl;
              } else window.location.href = waUrl;
            });
          }}
        >
          Send on WhatsApp
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={pending}
          onClick={() =>
            run('issue', async ({ link }) => {
              try {
                await navigator.clipboard.writeText(link);
                setMsg('Link copied.');
              } catch {
                window.prompt('Copy this link:', link);
              }
            })
          }
        >
          Copy link
        </Button>
        <Button
          type="button"
          variant="ghost"
          disabled={pending}
          onClick={() => {
            if (!window.confirm('Regenerate the link? The old link will stop working.')) return;
            run('regenerate', () => setMsg('New link generated. The old link no longer works.'));
          }}
        >
          Regenerate link
        </Button>
      </div>
      {msg && (
        <p role="status" className="text-sm text-muted-foreground" data-testid="link-status">
          {msg}
        </p>
      )}
    </div>
  );
}
