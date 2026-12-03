/**
 * One order typed in by the seller. Reuses the CSV row validation, so both
 * paths accept exactly the same data, then produces a one-order ParsedImport.
 */
import { validateRawOrder, type RawOrder } from './csv/fields';
import type { ParsedImport } from './csv/types';

/** Batch name for hand-typed orders. Uploads always end in .csv, so it can't clash. */
export const MANUAL_BATCH = 'Added by hand';

export type ManualField = 'externalOrderId' | 'customerName' | 'phone' | 'address' | 'city' | 'codAmount' | 'itemsSummary';
export type ManualOrderResult =
  | { ok: true; data: ParsedImport }
  | { ok: false; errors: Partial<Record<ManualField | 'form', string>> };

/** CSV messages start with the column name; point them at the form field. */
const COLUMNS: [prefix: string, field: ManualField, label: string][] = [
  ['order_id', 'externalOrderId', 'Order number'],
  ['customer_name', 'customerName', 'Customer name'],
  ['phone', 'phone', 'Phone'],
  ['address', 'address', 'Address'],
  ['city', 'city', 'City'],
  ['cod_amount', 'codAmount', 'Amount'],
  ['items', 'itemsSummary', 'Items'],
];

export function buildManualOrder(raw: Omit<RawOrder, 'orderDate'>): ManualOrderResult {
  const res = validateRawOrder(1, { ...raw, orderDate: '' });
  const errors: Partial<Record<ManualField | 'form', string>> = {};
  if (!res.ok) {
    for (const m of res.messages) {
      const col = COLUMNS.find(([p]) => m.startsWith(`${p} `));
      if (col) errors[col[1]] ??= col[2] + m.slice(col[0].length);
      else errors.form ??= m;
    }
    return { ok: false, errors };
  }
  // A CSV may contain bad phones; someone typing one can fix it right away.
  if (!res.order.phoneE164) return { ok: false, errors: { phone: 'Enter a Pakistani mobile number, e.g. 0300 1234567' } };
  return {
    ok: true,
    data: { format: 'generic', totalOrders: 1, candidates: [res.order], duplicateInFile: 0, skippedNonCod: 0, rejected: 0, errors: [] },
  };
}
