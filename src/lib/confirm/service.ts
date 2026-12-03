import 'server-only';
/**
 * Confirmation-link application logic: glues the pure token module to the DB
 * and env. Used by the seller actions (issue/regenerate) and the public page.
 */
import type { Logger } from 'pino';
import { env } from '../env';
import { logger } from '../logger';
import { decideAsCustomer, getOrderForLink, recordFirstView, type DecisionResult, type LinkOrder } from '../db/repo/public-link';
import { parseCancelReason, sanitizeNote } from '../domain/text';
import { issueLink, regenerateLink, type LinkResult } from '../db/repo/orders';
import { getStore } from '../db/repo/stores';
import { formatAmount } from '../domain/money';
import { REMINDER_TEMPLATE, renderTemplate, waMeUrl } from '../domain/template';
import { checkConfirmLink, createConfirmToken, linkExpiry, parseConfirmToken } from '../domain/token';
import { newLinkNonce } from '../security/random';

export function confirmUrl(orderId: string, nonce: string): string {
  return `${env.APP_URL}/c/${createConfirmToken({ orderId, nonce, secret: env.CONFIRM_TOKEN_SECRET })}`;
}

export type VerifiedLink = { ok: true; order: LinkOrder } | { ok: false };

/**
 * Full verification (SPEC §8.1): shape → load by embedded id → nonce present →
 * constant-time MAC compare → expiry. Callers show ONE generic page for any
 * failure; the specific reason is only logged.
 */
export async function verifyConfirmToken(token: unknown, now = new Date(), log: Logger = logger): Promise<VerifiedLink> {
  const parsed = parseConfirmToken(token);
  if (!parsed.ok) {
    log.info({ event: 'confirm_link.invalid', reason: parsed.error }, 'invalid confirm link');
    return { ok: false };
  }
  const order = await getOrderForLink(parsed.orderId);
  if (!order) {
    log.info({ event: 'confirm_link.invalid', reason: 'NOT_FOUND' }, 'invalid confirm link');
    return { ok: false };
  }
  const check = checkConfirmLink({ parsedMac: parsed.mac, order, secret: env.CONFIRM_TOKEN_SECRET, now });
  if (!check.ok) {
    log.info({ event: 'confirm_link.invalid', reason: check.error, storeId: order.storeId }, 'invalid confirm link');
    return { ok: false };
  }
  return { ok: true, order };
}

/**
 * Loader for GET /c/[token]. Renders only: it may record the first view
 * (best effort, never fails the page) but NEVER changes confirmation state,
 * because link-preview bots fetch GET URLs (SPEC §8.2).
 */
export async function loadConfirmPage(token: unknown, now = new Date(), log: Logger = logger): Promise<VerifiedLink> {
  const v = await verifyConfirmToken(token, now, log);
  if (v.ok) {
    try {
      await recordFirstView(v.order.id, v.order.storeId, now);
    } catch (err) {
      log.warn({ event: 'confirm_link.view_record_failed', storeId: v.order.storeId, err }, 'view record failed');
    }
  }
  return v;
}

export type CustomerDecisionResult = DecisionResult | { ok: false; error: 'LINK_INVALID' };

/** POST handler logic for Confirm / Cancel: re-verifies the token server-side. */
export async function submitCustomerDecision(
  token: unknown,
  input: { kind: 'confirm'; note: unknown } | { kind: 'cancel'; reason: unknown },
  now = new Date(),
  log: Logger = logger,
): Promise<CustomerDecisionResult> {
  const v = await verifyConfirmToken(token, now, log);
  if (!v.ok) return { ok: false, error: 'LINK_INVALID' };
  const decision =
    input.kind === 'confirm'
      ? { kind: 'confirm' as const, note: sanitizeNote(input.note) }
      : { kind: 'cancel' as const, reason: parseCancelReason(input.reason) };
  const res = await decideAsCustomer(v.order, decision, now);
  log.info(
    { event: 'confirm_link.decision', storeId: v.order.storeId, orderId: v.order.id, kind: input.kind, result: res.ok ? 'ok' : res.error },
    'customer decision',
  );
  return res;
}

export type SellerLinkResult =
  | { ok: true; link: string; waUrl: string; expiresAt: Date }
  | { ok: false; error: Exclude<LinkResult, { ok: true }>['error'] };

/** "Send on WhatsApp" / "Copy link" / "Regenerate link" for the dashboard. */
export async function sellerLink(
  storeId: string,
  userId: string,
  orderId: string,
  mode: 'issue' | 'regenerate' | 'remind',
  now = new Date(),
  log: Logger = logger,
): Promise<SellerLinkResult> {
  const store = await getStore(storeId);
  if (!store) return { ok: false, error: 'NOT_FOUND' };
  const args = { userId, newNonce: newLinkNonce(), newExpiry: linkExpiry(now, store.confirmLinkTtlHours), now };
  const res = mode === 'regenerate' ? await regenerateLink(storeId, orderId, args) : await issueLink(storeId, orderId, args);
  if (!res.ok) return res;

  const o = res.order;
  if (!o.linkNonce || !o.linkExpiresAt || !o.phoneE164) throw new Error('issued link missing nonce/expiry/phone');
  const link = confirmUrl(o.id, o.linkNonce);
  const message = renderTemplate(mode === 'remind' ? REMINDER_TEMPLATE : store.messageTemplate, {
    customer_name: o.customerName,
    store_name: store.name,
    order_id: o.externalOrderId,
    amount: formatAmount(o.codAmountPaisa),
    link,
  });
  log.info({ event: `confirm_link.${mode}`, storeId, orderId }, 'confirm link issued');
  return { ok: true, link, waUrl: waMeUrl(o.phoneE164, message), expiresAt: o.linkExpiresAt };
}
