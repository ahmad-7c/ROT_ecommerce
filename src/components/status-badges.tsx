import { Badge } from '@/components/ui/badge';
import { CONFIRMATION_LABELS, FULFILLMENT_LABELS, type ConfirmationView } from '@/lib/ui/format';

const RISK_CLASS = {
  low: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200',
  medium: 'bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-200',
  high: 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-200',
} as const;

export function RiskBadge({ level, score }: { level: 'low' | 'medium' | 'high'; score: number }) {
  return (
    <Badge className={RISK_CLASS[level]}>
      {level} · {score}
    </Badge>
  );
}

const CONF_CLASS: Record<ConfirmationView, string> = {
  unsent: 'bg-secondary text-secondary-foreground',
  sent: 'bg-sky-100 text-sky-900 dark:bg-sky-900/40 dark:text-sky-200',
  expired: 'bg-orange-100 text-orange-900 dark:bg-orange-900/40 dark:text-orange-200',
  confirmed: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200',
  cancelled: 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-200',
};

export function ConfirmationBadge({ view }: { view: ConfirmationView }) {
  return <Badge className={CONF_CLASS[view]}>{CONFIRMATION_LABELS[view]}</Badge>;
}

export function FulfillmentBadge({ status }: { status: string }) {
  return <Badge variant="outline">{FULFILLMENT_LABELS[status] ?? status}</Badge>;
}

export function DidNotOrderBadge() {
  return <Badge variant="destructive">Customer says they didn&apos;t place this order</Badge>;
}
