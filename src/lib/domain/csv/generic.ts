/** Generic template format (SPEC §9.1). One row = one order. */
import { cell, type CsvTable } from './read';
import type { RawOrder } from './fields';

export const GENERIC_HEADERS = [
  'order_id',
  'customer_name',
  'phone',
  'address',
  'city',
  'cod_amount',
  'items',
  'order_date',
] as const;

export const GENERIC_TEMPLATE_CSV =
  GENERIC_HEADERS.join(',') +
  '\n' +
  '#1001,Ayesha Khan,0300-1234567,"House 12, Street 5, Gulberg III",Lahore,"Rs 2,499","Black Hoodie (L) ×1",02/12/2026\n';

export function isGeneric(headers: string[]): boolean {
  const h = new Set(headers.map((x) => x.toLowerCase()));
  return ['order_id', 'customer_name', 'phone', 'address', 'city', 'cod_amount'].every((k) => h.has(k));
}

export type GenericRow = { row: number; raw: RawOrder };

export function mapGenericRows(table: CsvTable): GenericRow[] {
  // Header matching is case-insensitive.
  const key = (name: string) => table.headers.find((h) => h.toLowerCase() === name) ?? name;
  const k = Object.fromEntries(GENERIC_HEADERS.map((h) => [h, key(h)])) as Record<(typeof GENERIC_HEADERS)[number], string>;
  return table.rows.map((r, i) => ({
    row: i + 2, // header is line 1
    raw: {
      externalOrderId: cell(r, k.order_id),
      customerName: cell(r, k.customer_name),
      phone: cell(r, k.phone),
      address: cell(r, k.address),
      city: cell(r, k.city),
      codAmount: cell(r, k.cod_amount),
      itemsSummary: cell(r, k.items),
      orderDate: cell(r, k.order_date),
    },
  }));
}
