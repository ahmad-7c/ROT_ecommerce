/** Display helpers for the UI edge. Timestamps are UTC in the DB, shown in Asia/Karachi. */
const dateTime = new Intl.DateTimeFormat('en-PK', {
  timeZone: 'Asia/Karachi',
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});
const dateOnly = new Intl.DateTimeFormat('en-PK', { timeZone: 'Asia/Karachi', day: '2-digit', month: 'short', year: 'numeric' });

export function formatPkt(d: Date | null | undefined): string {
  return d ? dateTime.format(d) : '—';
}

export function formatPktDate(d: Date | null | undefined): string {
  return d ? dateOnly.format(d) : '—';
}

export type ConfirmationView = 'unsent' | 'sent' | 'expired' | 'confirmed' | 'cancelled';

/** "Expired" is derived, not stored: sent + link past expiry (SPEC §6.1). */
export function confirmationView(status: string, linkExpiresAt: Date | null, now: Date): ConfirmationView {
  if (status === 'sent' && linkExpiresAt && linkExpiresAt.getTime() < now.getTime()) return 'expired';
  return status as ConfirmationView;
}

export const CONFIRMATION_LABELS: Record<ConfirmationView, string> = {
  unsent: 'Not sent',
  sent: 'Awaiting customer',
  expired: 'Link expired',
  confirmed: 'Confirmed',
  cancelled: 'Cancelled',
};

export const FULFILLMENT_LABELS: Record<string, string> = {
  pending: 'Not shipped',
  shipped: 'Shipped',
  delivered: 'Delivered',
  returned: 'Returned',
};
