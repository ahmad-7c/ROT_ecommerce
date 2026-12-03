import type { Metadata } from 'next';
import { PageHeader } from '@/components/page-header';
import { requireSession } from '@/lib/auth/session';
import { INSIGHT_DAYS, storeInsights } from '@/lib/db/repo/insights';
import { CANCEL_REASON_LABELS, parseCancelReason } from '@/lib/domain/text';

export const metadata: Metadata = { title: 'Insights' };

type Outcome = { label: string; delivered: number; returned: number };

export default async function InsightsPage() {
  const { storeId } = await requireSession();
  const d = await storeInsights(storeId, new Date());
  const risk: Outcome[] = (['high', 'medium', 'low'] as const).flatMap((level) => {
    const r = d.byRisk.find((x) => x.level === level);
    return r ? [{ label: { high: 'High risk', medium: 'Medium risk', low: 'Low risk' }[level], delivered: r.delivered, returned: r.returned }] : [];
  });
  const confirmation: Outcome[] = [...d.byConfirmation]
    .sort((a, b) => Number(b.confirmed) - Number(a.confirmed))
    .map((r) => ({ label: r.confirmed ? 'Confirmed first' : 'Not confirmed', delivered: r.delivered, returned: r.returned }));
  const maxReason = Math.max(1, ...d.byReason.map((r) => r.count));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Insights"
        description={`Orders added in the last ${INSIGHT_DAYS} days. Return rates count only parcels marked delivered or returned.`}
      />
      <div className="grid gap-6 lg:grid-cols-2">
        <Outcomes title="Does confirming help?" hint="Return rate of parcels shipped with and without a confirmation." rows={confirmation} />
        <Outcomes title="Is the risk score right?" hint="High risk should come back more often than low risk." rows={risk} />
        <Outcomes
          title="Cities with most returns"
          hint="Consider a phone call before shipping to the worst ones."
          rows={d.byCity.map((c) => ({ label: c.city.replace(/(^|\s)\p{Ll}/gu, (ch) => ch.toUpperCase()), delivered: c.delivered, returned: c.returned }))}
        />
        <Panel title="Why customers cancel" hint="Reasons picked on the confirmation page.">
          {d.byReason.length === 0 ? (
            <Empty>No cancel reasons yet.</Empty>
          ) : (
            <ul className="flex flex-col gap-3">
              {d.byReason.map((r) => {
                const code = parseCancelReason(r.reason);
                return <Bar key={r.reason} label={code ? CANCEL_REASON_LABELS[code].en : 'Other reason'} value={String(r.count)} width={r.count / maxReason} />;
              })}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}

function Outcomes({ title, hint, rows }: { title: string; hint: string; rows: Outcome[] }) {
  const shown = rows.filter((r) => r.delivered + r.returned > 0);
  return (
    <Panel title={title} hint={hint}>
      {shown.length === 0 ? (
        <Empty>Mark orders delivered or returned to see this.</Empty>
      ) : (
        <ul className="flex flex-col gap-3">
          {shown.map((r) => {
            const total = r.delivered + r.returned;
            return <Bar key={r.label} label={r.label} value={`${Math.round((r.returned / total) * 100)}% (${r.returned} of ${total})`} width={r.returned / total} />;
          })}
        </ul>
      )}
    </Panel>
  );
}

function Panel({ title, hint, children }: { title: string; hint: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border bg-card p-5">
      <h2 className="font-semibold">{title}</h2>
      <p className="mt-0.5 mb-4 text-sm text-muted-foreground">{hint}</p>
      {children}
    </section>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="py-6 text-center text-sm text-muted-foreground">{children}</p>;
}

/** The number is always written out; the bar only helps comparison. */
function Bar({ label, value, width }: { label: string; value: string; width: number }) {
  return (
    <li>
      <div className="flex justify-between gap-3 text-sm">
        <span>{label}</span>
        <span className="font-medium tabular-nums">{value}</span>
      </div>
      <div aria-hidden className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted">
        <div className="h-full rounded-full bg-primary" style={{ width: `${Math.round(width * 100)}%` }} />
      </div>
    </li>
  );
}
