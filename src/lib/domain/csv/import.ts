/**
 * Entry point for CSV import parsing (SPEC §9). Pure: text in, validated
 * candidates + per-row errors out. Invalid rows never fail the batch.
 */
import { validateRawOrder, type RawOrder } from './fields';
import { isGeneric, mapGenericRows } from './generic';
import { readCsv } from './read';
import { groupShopifyOrders, isShopify } from './shopify';
import {
  MAX_ERRORS,
  MAX_FILE_BYTES,
  MAX_ORDERS,
  type CandidateOrder,
  type ImportFormat,
  type ImportRowError,
  type ParseImportResult,
} from './types';

export function parseImportCsv(text: string, byteLength = Buffer.byteLength(text, 'utf8')): ParseImportResult {
  if (byteLength > MAX_FILE_BYTES) {
    return { ok: false, error: 'TOO_LARGE', message: 'File is larger than 5 MB. Split it into smaller files.' };
  }
  const read = readCsv(text);
  if (!read.ok) return { ok: false, error: 'MALFORMED', message: read.message };
  const { table } = read;
  if (table.headers.length === 0 || table.rows.length === 0) {
    return { ok: false, error: 'EMPTY', message: 'The file has no orders.' };
  }

  let format: ImportFormat;
  let entries: { row: number; isCod: boolean; raw: RawOrder }[];
  if (isShopify(table.headers)) {
    format = 'shopify';
    entries = groupShopifyOrders(table);
  } else if (isGeneric(table.headers)) {
    format = 'generic';
    entries = mapGenericRows(table).map((e) => ({ ...e, isCod: true }));
  } else {
    return {
      ok: false,
      error: 'UNKNOWN_FORMAT',
      message: 'Unrecognised columns. Use the RTO Guard template or a Shopify orders export.',
    };
  }

  if (entries.length > MAX_ORDERS) {
    return { ok: false, error: 'TOO_MANY_ORDERS', message: `The file has ${entries.length} orders; the limit is ${MAX_ORDERS} per import.` };
  }

  const candidates: CandidateOrder[] = [];
  const errors: ImportRowError[] = [];
  const seen = new Set<string>();
  let skippedNonCod = 0;
  let rejected = 0;
  let duplicateInFile = 0;

  for (const e of entries) {
    if (!e.isCod) {
      skippedNonCod++;
      continue;
    }
    const v = validateRawOrder(e.row, e.raw);
    if (!v.ok) {
      rejected++;
      if (errors.length < MAX_ERRORS) {
        errors.push({ row: e.row, ...(e.raw.externalOrderId ? { externalOrderId: e.raw.externalOrderId } : {}), messages: v.messages });
      }
      continue;
    }
    if (seen.has(v.order.externalOrderId)) {
      duplicateInFile++;
      continue;
    }
    seen.add(v.order.externalOrderId);
    candidates.push(v.order);
  }

  return {
    ok: true,
    data: { format, totalOrders: entries.length, candidates, duplicateInFile, skippedNonCod, rejected, errors },
  };
}
