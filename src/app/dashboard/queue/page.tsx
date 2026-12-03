import type { Metadata } from 'next';
import Link from 'next/link';
import { PageHeader } from '@/components/page-header';
import { requireSession } from '@/lib/auth/session';
import { FOLLOW_UP_AFTER_HOURS, listQueue, type QueueKind } from '@/lib/db/repo/queue';
import { formatRupees } from '@/lib/domain/money';
import { formatPkt } from '@/lib/ui/format';
import { QueueRunner } from './queue-runner';

export const metadata: Metadata = { title: 'Send queue' };

export default async function QueuePage({ searchParams }: PageProps<'/dashboard/queue'>) {
  const { storeId } = await requireSession();
  const kind: QueueKind = (await searchParams).tab === 'followup' ? 'followup' : 'send';
  const now = new Date();
  const [send, followup] = await Promise.all([listQueue(storeId, 'send', now), listQueue(storeId, 'followup', now)]);
  const current = kind === 'send' ? send : followup;
  const tabs = [
    { kind: 'send', href: '/dashboard/queue', label: 'To send', n: send.total },
    { kind: 'followup', href: '/dashboard/queue?tab=followup', label: 'Follow up', n: followup.total },
  ];

  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <PageHeader
        title="Send queue"
        description={
          kind === 'send'
            ? 'One order at a time, riskiest first. Send, then the next one appears.'
            : `Customers who have not answered ${FOLLOW_UP_AFTER_HOURS} hours after your last message. Sends a short reminder.`
        }
      />
      <nav aria-label="Queues" className="grid grid-cols-2 gap-1 rounded-xl bg-secondary p-1">
        {tabs.map((t) => (
          <Link
            key={t.kind}
            href={t.href}
            aria-current={t.kind === kind ? 'page' : undefined}
            className="rounded-lg py-2.5 text-center text-sm font-medium text-muted-foreground aria-[current=page]:bg-card aria-[current=page]:text-foreground aria-[current=page]:shadow-sm"
          >
            {t.label} <span className="tabular-nums">({t.n})</span>
          </Link>
        ))}
      </nav>
      {/* key: switching tabs starts a fresh run */}
      <QueueRunner
        key={kind}
        kind={kind}
        remaining={current.total}
        items={current.rows.map((r) => ({
          id: r.id,
          orderNo: r.externalOrderId,
          name: r.customerName,
          phone: r.phoneE164 ?? '',
          city: r.city,
          items: r.itemsSummary,
          amount: formatRupees(r.codAmountPaisa),
          level: r.riskLevel,
          score: r.riskScore,
          reasons: r.riskReasons.filter((x) => x.points > 0).map((x) => x.message),
          lastSent: r.lastSentAt ? formatPkt(r.lastSentAt) : null,
          sendCount: r.sendCount ?? 0,
        }))}
      />
    </div>
  );
}
