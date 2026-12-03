import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { z } from 'zod';
import { ConfirmationBadge, DidNotOrderBadge, FulfillmentBadge, RiskBadge } from '@/components/status-badges';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { requireSession } from '@/lib/auth/session';
import { customerHistory, getOrder, getOrderEvents } from '@/lib/db/repo/orders';
import { formatRupees } from '@/lib/domain/money';
import { CANCEL_REASON_LABELS, parseCancelReason } from '@/lib/domain/text';
import { confirmationView, formatPkt } from '@/lib/ui/format';
import { fixPhoneAction, fulfillmentAction, sellerCancelAction, sellerConfirmAction } from '../../actions';
import { ConfirmSubmit, LinkActions } from '../../client-bits';
import { Notice } from '../../notice';

export const metadata: Metadata = { title: 'Order' };

const EVENT_LABELS: Record<string, string> = {
  imported: 'Imported',
  scored: 'Risk scored',
  link_generated: 'Confirmation link generated',
  link_viewed: 'Link opened (may be a link preview)',
  confirmed: 'Customer confirmed',
  cancelled: 'Customer cancelled',
  seller_confirmed: 'Marked confirmed by seller',
  seller_cancelled: 'Cancelled by seller',
  shipped: 'Shipped',
  delivered: 'Delivered',
  returned: 'Returned',
  rescored: 'Risk rescored',
};

export default async function OrderPage({ params, searchParams }: PageProps<'/dashboard/orders/[id]'>) {
  const { storeId } = await requireSession();
  const { id } = await params;
  // Bad ids and other stores' orders are indistinguishable: both 404.
  if (!z.uuid().safeParse(id).success) notFound();
  const order = await getOrder(storeId, id);
  if (!order) notFound();
  const [events, history] = await Promise.all([
    getOrderEvents(storeId, id),
    order.customerId ? customerHistory(storeId, order.customerId, order.id) : null,
  ]);
  const now = new Date();
  const view = confirmationView(order.confirmationStatus, order.linkExpiresAt, now);
  const reason = parseCancelReason(order.cancelReason);
  const undecided = order.confirmationStatus === 'unsent' || order.confirmationStatus === 'sent';
  const canCancel = undecided || (order.confirmationStatus === 'confirmed' && order.fulfillmentStatus === 'pending');
  const canShip = order.fulfillmentStatus === 'pending' && order.confirmationStatus !== 'cancelled';

  return (
    <div className="flex flex-col gap-6">
      <Notice sp={await searchParams} />
      <div className="flex flex-wrap items-center gap-3">
        <Link href="/dashboard" className="text-sm text-muted-foreground hover:underline">
          ← Orders
        </Link>
        <h1 className="text-3xl font-bold tracking-tight">Order {order.externalOrderId}</h1>
        <RiskBadge level={order.riskLevel} score={order.riskScore} />
        <ConfirmationBadge view={view} />
        <FulfillmentBadge status={order.fulfillmentStatus} />
        {reason === 'did_not_place_order' && <DidNotOrderBadge />}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Details</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid grid-cols-[8rem_1fr] gap-x-3 gap-y-2 text-sm">
              <dt className="text-muted-foreground">Customer</dt>
              <dd>{order.customerName}</dd>
              <dt className="text-muted-foreground">Phone</dt>
              <dd>
                {order.phoneE164 ?? (
                  <span className="text-destructive">
                    {order.phoneRaw || '(empty)'} (invalid)
                  </span>
                )}
              </dd>
              <dt className="text-muted-foreground">Address</dt>
              <dd className="whitespace-pre-wrap">{order.address}</dd>
              <dt className="text-muted-foreground">City</dt>
              <dd>{order.city}</dd>
              <dt className="text-muted-foreground">COD amount</dt>
              <dd className="tabular-nums">{formatRupees(order.codAmountPaisa)}</dd>
              <dt className="text-muted-foreground">Items</dt>
              <dd>{order.itemsSummary || '—'}</dd>
              <dt className="text-muted-foreground">Placed</dt>
              <dd>{formatPkt(order.orderPlacedAt)}</dd>
              {order.customerNote && (
                <>
                  <dt className="text-muted-foreground">Landmark note</dt>
                  <dd className="font-medium" data-testid="customer-note">
                    {order.customerNote}
                  </dd>
                </>
              )}
              {reason && (
                <>
                  <dt className="text-muted-foreground">Cancel reason</dt>
                  <dd>{CANCEL_REASON_LABELS[reason].en}</dd>
                </>
              )}
              {order.linkExpiresAt && (
                <>
                  <dt className="text-muted-foreground">Link expires</dt>
                  <dd>{formatPkt(order.linkExpiresAt)}</dd>
                </>
              )}
            </dl>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Why this risk score</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 text-sm">
            <ul className="flex flex-col gap-1.5">
              {order.riskReasons.map((r) => (
                <li key={r.code} className="flex justify-between gap-3">
                  <span>{r.message}</span>
                  <span className={`tabular-nums ${r.points < 0 ? 'text-emerald-700' : 'text-muted-foreground'}`}>
                    {r.points > 0 ? `+${r.points}` : r.points}
                  </span>
                </li>
              ))}
            </ul>
            {history && (
              <p className="text-muted-foreground">
                History with your store: {history.delivered} delivered · {history.returned} returned · {history.cancelled} cancelled
              </p>
            )}
            <p className="text-xs text-muted-foreground">
              Scoring {order.scoringVersion}, {formatPkt(order.scoredAt)}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Actions</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {undecided &&
            (order.phoneE164 ? (
              <LinkActions orderId={order.id} canSend />
            ) : (
              <form action={fixPhoneAction} className="flex flex-col gap-2 rounded-xl bg-muted p-4">
                <input type="hidden" name="orderId" value={order.id} />
                <label htmlFor="phone" className="font-medium">
                  This number can&apos;t receive WhatsApp. Enter the correct mobile number.
                </label>
                <div className="flex max-w-sm gap-2">
                  <Input id="phone" name="phone" type="tel" inputMode="tel" placeholder="0300 1234567" maxLength={40} required className="bg-card" />
                  <Button type="submit" className="h-10">
                    Save number
                  </Button>
                </div>
              </form>
            ))}
          <div className="flex flex-wrap gap-2">
            {undecided && (
              <form action={sellerConfirmAction}>
                <input type="hidden" name="orderId" value={order.id} />
                <ConfirmSubmit message={null}>Mark confirmed</ConfirmSubmit>
              </form>
            )}
            {canCancel && (
              <form action={sellerCancelAction}>
                <input type="hidden" name="orderId" value={order.id} />
                <ConfirmSubmit message="Cancel this order?" variant="destructive">
                  Cancel order
                </ConfirmSubmit>
              </form>
            )}
            <form action={fulfillmentAction} className="flex flex-wrap gap-2">
              <input type="hidden" name="ids" value={order.id} />
              <input type="hidden" name="back" value="order" />
              {canShip && (
                <ConfirmSubmit
                  name="kind"
                  value="shipped"
                  message={undecided ? 'The customer has not confirmed this order. Ship anyway?' : null}
                >
                  Mark shipped
                </ConfirmSubmit>
              )}
              {order.fulfillmentStatus === 'shipped' && (
                <>
                  <ConfirmSubmit name="kind" value="delivered" message={null}>
                    Mark delivered
                  </ConfirmSubmit>
                  <ConfirmSubmit name="kind" value="returned" message="Mark as returned? This customer's other open orders will be rescored.">
                    Mark returned
                  </ConfirmSubmit>
                </>
              )}
            </form>
          </div>
          {order.confirmationStatus === 'cancelled' && order.fulfillmentStatus === 'pending' && (
            <p className="text-sm text-muted-foreground">Cancelled orders can&apos;t be shipped.</p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Timeline</CardTitle>
        </CardHeader>
        <CardContent>
          <ol className="flex flex-col gap-2 text-sm">
            {events.map((e) => (
              <li key={e.id} className="flex gap-3">
                <span className="w-44 shrink-0 text-muted-foreground">{formatPkt(e.createdAt)}</span>
                <span>
                  {EVENT_LABELS[e.type] ?? e.type}
                  {e.type === 'rescored' && typeof e.metadata.from === 'number' && typeof e.metadata.to === 'number' && (
                    <span className="text-muted-foreground"> ({e.metadata.from} → {e.metadata.to})</span>
                  )}
                  <span className="text-muted-foreground"> · {e.actor}</span>
                </span>
              </li>
            ))}
          </ol>
        </CardContent>
      </Card>
    </div>
  );
}
