'use server';
/**
 * Seller Server Actions. Each one: validate input with Zod → requireSession()
 * → call the repo/service with session.storeId → redirect or return.
 */
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { requireSession } from '@/lib/auth/session';
import { sellerLink } from '@/lib/confirm/service';
import { importOrders } from '@/lib/db/repo/imports';
import { markDelivered, markReturned, markShipped, sellerCancel, sellerConfirm } from '@/lib/db/repo/orders';
import { updateStoreSettings } from '@/lib/db/repo/stores';
import { parseImportCsv } from '@/lib/domain/csv/import';
import { MAX_FILE_BYTES } from '@/lib/domain/csv/types';
import { messageTemplateSchema } from '@/lib/domain/template-schema';
import { logError } from '@/lib/logger';
import { requestLogger } from '@/lib/request-log';
import { hitRateLimit, RATE_LIMITS } from '@/lib/security/rate-limit';

const uuid = z.uuid();

// ───────────── confirmation link (called from a client component) ─────────────

export type LinkActionResult =
  | { ok: true; link: string; waUrl: string }
  | { ok: false; message: string };

const LINK_ERRORS = {
  NOT_FOUND: 'Order not found.',
  NO_PHONE: 'Invalid phone. Call or fix manually.',
  ALREADY_DECIDED: 'This order is already confirmed or cancelled.',
} as const;

export async function linkAction(orderId: unknown, mode: unknown): Promise<LinkActionResult> {
  const input = z.object({ orderId: uuid, mode: z.enum(['issue', 'regenerate']) }).safeParse({ orderId, mode });
  if (!input.success) return { ok: false, message: 'Invalid request.' };
  const s = await requireSession();
  const { log } = await requestLogger();
  const res = await sellerLink(s.storeId, s.userId, input.data.orderId, input.data.mode, new Date(), log);
  revalidatePath(`/dashboard/orders/${input.data.orderId}`);
  revalidatePath('/dashboard');
  if (!res.ok) return { ok: false, message: LINK_ERRORS[res.error] };
  return { ok: true, link: res.link, waUrl: res.waUrl };
}

// ─────────────────────── manual confirm / cancel ───────────────────────

const orderForm = z.object({ orderId: uuid });

export async function sellerConfirmAction(form: FormData): Promise<void> {
  const input = orderForm.safeParse({ orderId: form.get('orderId') });
  if (!input.success) redirect('/dashboard');
  const s = await requireSession();
  const res = await sellerConfirm(s.storeId, input.data.orderId, { userId: s.userId, now: new Date() });
  backToOrder(input.data.orderId, res.ok ? 'confirmed' : res.error === 'NOT_FOUND' ? null : 'invalid_state');
}

export async function sellerCancelAction(form: FormData): Promise<void> {
  const input = orderForm.safeParse({ orderId: form.get('orderId') });
  if (!input.success) redirect('/dashboard');
  const s = await requireSession();
  const res = await sellerCancel(s.storeId, input.data.orderId, { userId: s.userId, now: new Date() });
  backToOrder(input.data.orderId, res.ok ? 'cancelled' : res.error === 'NOT_FOUND' ? null : 'invalid_state');
}

function backToOrder(orderId: string, notice: string | null): never {
  if (notice === null) redirect('/dashboard'); // not ours → same as not found
  revalidatePath('/dashboard');
  redirect(`/dashboard/orders/${orderId}?notice=${notice}`);
}

// ─────────────────────── fulfillment (single + bulk) ───────────────────────

const fulfillmentForm = z.object({
  kind: z.enum(['shipped', 'delivered', 'returned']),
  ids: z.array(uuid).min(1).max(500),
  back: z.enum(['list', 'order']).default('list'),
  qs: z.string().max(500).default(''),
});

export async function fulfillmentAction(form: FormData): Promise<void> {
  const input = fulfillmentForm.safeParse({
    kind: form.get('kind'),
    ids: form.getAll('ids'),
    back: form.get('back') ?? undefined,
    qs: form.get('qs') ?? undefined,
  });
  if (!input.success) redirect('/dashboard?notice=none_selected');
  const s = await requireSession();
  const { log, elapsed } = await requestLogger();
  const { kind, ids } = input.data;
  const args = { userId: s.userId, now: new Date() };
  const res =
    kind === 'shipped'
      ? await markShipped(s.storeId, ids, args)
      : kind === 'delivered'
        ? await markDelivered(s.storeId, ids, args)
        : await markReturned(s.storeId, ids, args);
  log.info({ event: `orders.${kind}`, storeId: s.storeId, durationMs: elapsed(), updated: res.updated.length, skipped: res.skipped }, 'fulfillment');
  revalidatePath('/dashboard');

  const params = new URLSearchParams(input.data.back === 'list' ? input.data.qs : '');
  params.set('notice', kind);
  params.set('n', String(res.updated.length));
  params.set('skipped', String(res.skipped));
  if (input.data.back === 'order' && ids[0]) redirect(`/dashboard/orders/${ids[0]}?${params}`);
  redirect(`/dashboard?${params}`);
}

// ─────────────────────────── import ───────────────────────────

export type ImportState = { error?: string } | undefined;

export async function importAction(_prev: ImportState, form: FormData): Promise<ImportState> {
  const s = await requireSession();
  const file = form.get('file');
  if (!(file instanceof File) || file.size === 0) return { error: 'Choose a CSV file to upload.' };
  if (file.size > MAX_FILE_BYTES) return { error: 'File is larger than 5 MB. Split it into smaller files.' };
  if (!/\.csv$/i.test(file.name)) return { error: 'Upload a .csv file.' };

  const rl = await hitRateLimit(RATE_LIMITS.importStore, s.storeId);
  if (!rl.ok) return { error: 'Import limit reached (10 per hour). Try again later.' };

  const bytes = await file.arrayBuffer();
  let text: string;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return { error: 'The file is not valid UTF-8 text. Save it as "CSV UTF-8" and retry.' };
  }

  const { log, elapsed } = await requestLogger();
  let batchId: string;
  try {
    const parsed = parseImportCsv(text, file.size);
    if (!parsed.ok) return { error: parsed.message };
    const summary = await importOrders(s.storeId, { userId: s.userId, filename: file.name, parsed: parsed.data, now: new Date() });
    log.info(
      { event: 'import.done', storeId: s.storeId, durationMs: elapsed(), imported: summary.imported, rejected: summary.rejected },
      'import',
    );
    batchId = summary.batchId;
  } catch (err) {
    const errorId = logError('import.failed', err, { storeId: s.storeId, durationMs: elapsed() }, log);
    return { error: `Import failed. Please try again. (error ${errorId})` };
  }
  revalidatePath('/dashboard');
  redirect(`/dashboard/import/${batchId}`);
}

// ─────────────────────────── settings ───────────────────────────

export type SettingsState = { ok?: boolean; fieldErrors?: Record<string, string[]> } | undefined;

const settingsSchema = z.object({
  name: z.string().trim().min(2, 'Store name is too short').max(80, 'Store name is too long'),
  messageTemplate: messageTemplateSchema,
  confirmLinkTtlHours: z.coerce.number().int('Whole hours only').min(1, 'At least 1 hour').max(720, 'At most 720 hours (30 days)'),
  avgShippingCostRs: z.coerce.number().int('Whole rupees only').min(0, 'Cannot be negative').max(100_000, 'Too large'),
});

export async function settingsAction(_prev: SettingsState, form: FormData): Promise<SettingsState> {
  const s = await requireSession();
  const input = settingsSchema.safeParse(Object.fromEntries(form));
  if (!input.success) {
    const fieldErrors: Record<string, string[]> = {};
    for (const i of input.error.issues) (fieldErrors[String(i.path[0])] ??= []).push(i.message);
    return { fieldErrors };
  }
  await updateStoreSettings(s.storeId, input.data);
  revalidatePath('/dashboard', 'layout');
  return { ok: true };
}
