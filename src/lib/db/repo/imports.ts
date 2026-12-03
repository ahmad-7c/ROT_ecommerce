import 'server-only';
/**
 * CSV import persistence (SPEC §9.3). A fixed number of queries no matter
 * how many rows: no N+1. Existing orders are never overwritten.
 */
import { and, desc, eq, inArray, ne, sql } from 'drizzle-orm';
import { db, type Tx } from '../client';
import { customers, importBatches, orderEvents, orders, type NewOrder } from '../schema';
import type { CandidateOrder, ParsedImport } from '../../domain/csv/types';
import { MANUAL_BATCH } from '../../domain/manual-order';
import { scoreOrder } from '../../domain/scoring';
import { EMPTY_HISTORY, historyByCustomer, openOrdersForPhones, storeMedianCodPaisa, within24h } from './scoring-inputs';

const CHUNK = 500;

function chunks<T>(xs: T[], n = CHUNK): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < xs.length; i += n) out.push(xs.slice(i, i + n));
  return out;
}

export type ImportSummary = {
  batchId: string;
  total: number;
  imported: number;
  duplicates: number;
  skippedNonCod: number;
  rejected: number;
};

export async function importOrders(
  storeId: string,
  input: { userId: string; filename: string; parsed: ParsedImport; now: Date },
): Promise<ImportSummary> {
  const { parsed, now } = input;

  // 2. One query: which external ids already exist in this store?
  const ids = parsed.candidates.map((c) => c.externalOrderId);
  const existing = new Set<string>();
  for (const part of chunks(ids, 1000)) {
    const rows = await db
      .select({ id: orders.externalOrderId })
      .from(orders)
      .where(and(eq(orders.storeId, storeId), inArray(orders.externalOrderId, part)));
    for (const r of rows) existing.add(r.id);
  }
  const fresh = parsed.candidates.filter((c) => !existing.has(c.externalOrderId));

  return db.transaction(async (tx) => {
    const [batch] = await tx
      .insert(importBatches)
      .values({ storeId, filename: input.filename.slice(0, 200), format: parsed.format, createdBy: input.userId })
      .returning({ id: importBatches.id });
    if (!batch) throw new Error('batch insert returned no row');

    const scored = await scoreCandidates(tx, storeId, fresh, now);

    // 8. Insert orders in chunks. ON CONFLICT DO NOTHING covers a concurrent
    // import of the same file: those rows count as duplicates, never overwritten.
    let imported = 0;
    for (const part of chunks(scored)) {
      const inserted = await tx
        .insert(orders)
        .values(part.map((p) => ({ ...p.row, importBatchId: batch.id })))
        .onConflictDoNothing({ target: [orders.storeId, orders.externalOrderId] })
        .returning({ id: orders.id, score: orders.riskScore, level: orders.riskLevel });
      imported += inserted.length;
      const events = inserted.flatMap((o) => [
        // Explicit times keep the timeline order stable (now() is the same for the whole transaction).
        { storeId, orderId: o.id, type: 'imported' as const, actor: 'seller' as const, actorUserId: input.userId, metadata: { batchId: batch.id }, createdAt: now },
        { storeId, orderId: o.id, type: 'scored' as const, actor: 'system' as const, metadata: { score: o.score, level: o.level, version: 'v1' }, createdAt: new Date(now.getTime() + 1) },
      ]);
      for (const ev of chunks(events)) await tx.insert(orderEvents).values(ev);
    }

    const duplicates = parsed.duplicateInFile + existing.size + (fresh.length - imported);
    await tx
      .update(importBatches)
      .set({
        totalRows: parsed.totalOrders,
        acceptedCount: imported,
        duplicateCount: duplicates,
        rejectedCount: parsed.rejected,
        skippedNonCodCount: parsed.skippedNonCod,
        errors: parsed.errors,
      })
      .where(and(eq(importBatches.id, batch.id), eq(importBatches.storeId, storeId)));

    return {
      batchId: batch.id,
      total: parsed.totalOrders,
      imported,
      duplicates,
      skippedNonCod: parsed.skippedNonCod,
      rejected: parsed.rejected,
    };
  });
}

/** Steps 3–7: upsert customers, gather history/duplicates/median, score in memory. */
async function scoreCandidates(tx: Tx, storeId: string, cands: CandidateOrder[], now: Date) {
  // 3. Upsert customers, one statement per 500 phones. Dedupe first: a single
  // INSERT ... ON CONFLICT can't touch the same row twice. Last name seen wins.
  const lastNameByPhone = new Map<string, string>();
  for (const c of cands) if (c.phoneE164) lastNameByPhone.set(c.phoneE164, c.customerName);
  const customerIdByPhone = new Map<string, string>();
  for (const part of chunks([...lastNameByPhone])) {
    const rows = await tx
      .insert(customers)
      .values(part.map(([phoneE164, lastNameSeen]) => ({ storeId, phoneE164, lastNameSeen })))
      .onConflictDoUpdate({
        target: [customers.storeId, customers.phoneE164],
        set: { lastNameSeen: sql`excluded.last_name_seen`, updatedAt: sql`now()` },
      })
      .returning({ id: customers.id, phoneE164: customers.phoneE164 });
    for (const r of rows) customerIdByPhone.set(r.phoneE164, r.id);
  }

  // 4. History for all those customers.
  const history = await historyByCustomer(tx, storeId, [...customerIdByPhone.values()]);

  // 5. Recent open orders per phone already in the DB, plus same-phone orders in this batch.
  const at = (c: CandidateOrder) => c.orderPlacedAt ?? now;
  const times = cands.map((c) => at(c).getTime());
  const minT = new Date(times.length ? Math.min(...times) : now.getTime());
  const maxT = new Date(times.length ? Math.max(...times) : now.getTime());
  const existingOpen = await openOrdersForPhones(tx, storeId, [...lastNameByPhone.keys()], minT, maxT);
  const byPhone = new Map<string, Date[]>();
  for (const o of existingOpen) byPhone.set(o.phoneE164, [...(byPhone.get(o.phoneE164) ?? []), o.at]);
  const batchByPhone = new Map<string, CandidateOrder[]>();
  for (const c of cands) if (c.phoneE164) batchByPhone.set(c.phoneE164, [...(batchByPhone.get(c.phoneE164) ?? []), c]);

  // 6. Store median over the last 90 days.
  const median = await storeMedianCodPaisa(tx, storeId, now);

  // 7. Score in memory.
  return cands.map((c) => {
    const customerId = c.phoneE164 ? (customerIdByPhone.get(c.phoneE164) ?? null) : null;
    const t = at(c);
    const recent = c.phoneE164
      ? (byPhone.get(c.phoneE164) ?? []).filter((d) => within24h(d, t)).length +
        (batchByPhone.get(c.phoneE164) ?? []).filter((o) => o !== c && within24h(at(o), t)).length
      : 0;
    const result = scoreOrder({
      order: c,
      history: (customerId && history.get(customerId)) || EMPTY_HISTORY,
      recentOpenOrdersSamePhone: recent,
      storeMedianCodPaisa: median,
      now,
    });
    const row: NewOrder = {
      storeId,
      customerId,
      externalOrderId: c.externalOrderId,
      customerName: c.customerName,
      phoneRaw: c.phoneRaw,
      phoneE164: c.phoneE164,
      address: c.address,
      city: c.city,
      cityNormalized: c.cityNormalized,
      codAmountPaisa: c.codAmountPaisa,
      itemsSummary: c.itemsSummary,
      orderPlacedAt: c.orderPlacedAt,
      riskScore: result.score,
      riskLevel: result.level,
      riskReasons: result.reasons,
      scoringVersion: result.version,
      scoredAt: now,
    };
    return { row };
  });
}

export async function getImportBatch(storeId: string, batchId: string) {
  const [row] = await db
    .select()
    .from(importBatches)
    .where(and(eq(importBatches.storeId, storeId), eq(importBatches.id, batchId)))
    .limit(1);
  return row ?? null;
}

export async function listImportBatches(storeId: string, limit = 20) {
  return db
    .select({
      id: importBatches.id,
      filename: importBatches.filename,
      createdAt: importBatches.createdAt,
      acceptedCount: importBatches.acceptedCount,
    })
    .from(importBatches)
    .where(and(eq(importBatches.storeId, storeId), ne(importBatches.filename, MANUAL_BATCH)))
    .orderBy(desc(importBatches.createdAt))
    .limit(limit);
}
