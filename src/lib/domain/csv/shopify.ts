/**
 * Shopify order export (SPEC §9.1). Shopify writes one row per line item;
 * rows sharing `Name` are one order. The first row carries the customer
 * fields, later rows mostly just the line item.
 */
import { cell, type CsvTable } from './read';
import type { RawOrder } from './fields';

export function isShopify(headers: string[]): boolean {
  const h = new Set(headers);
  return h.has('Name') && h.has('Financial Status') && h.has('Lineitem name');
}

export type ShopifyOrder = { row: number; isCod: boolean; raw: RawOrder };

const COD_RE = /cash on delivery|\bcod\b/i;

function firstNonEmpty(...values: string[]): string {
  return values.find((v) => v !== '') ?? '';
}

export function groupShopifyOrders(table: CsvTable): ShopifyOrder[] {
  const hasPaymentMethod = table.headers.includes('Payment Method');
  const groups = new Map<string, { row: number; rows: Record<string, string>[] }>();
  const orderless: number[] = [];

  table.rows.forEach((r, i) => {
    const name = cell(r, 'Name');
    if (name === '') {
      orderless.push(i + 2);
      return;
    }
    const g = groups.get(name);
    if (g) g.rows.push(r);
    else groups.set(name, { row: i + 2, rows: [r] });
  });

  const out: ShopifyOrder[] = [];
  for (const [name, { row, rows }] of groups) {
    // Customer fields: prefer the first row, but tolerate exports where it's blank.
    const pick = (col: string) => firstNonEmpty(...rows.map((r) => cell(r, col)));

    const isCod = hasPaymentMethod
      ? rows.some((r) => COD_RE.test(cell(r, 'Payment Method')))
      : pick('Financial Status').toLowerCase() === 'pending';

    const items = rows
      .filter((r) => cell(r, 'Lineitem name') !== '')
      .map((r) => `${cell(r, 'Lineitem name')} ×${cell(r, 'Lineitem quantity') || '1'}`)
      .join(', ');

    const address1 = pick('Shipping Address1');
    const address2 = pick('Shipping Address2');

    out.push({
      row,
      isCod,
      raw: {
        externalOrderId: name,
        customerName: firstNonEmpty(pick('Shipping Name'), pick('Billing Name')),
        phone: firstNonEmpty(pick('Shipping Phone'), pick('Phone'), pick('Billing Phone')),
        address: address2 ? `${address1}, ${address2}` : address1,
        city: pick('Shipping City'),
        codAmount: pick('Total'),
        itemsSummary: items,
        orderDate: pick('Created at'),
      },
    });
  }

  // Rows with no order Name can't be grouped: surface them as rejects.
  for (const row of orderless) {
    out.push({
      row,
      isCod: true,
      raw: { externalOrderId: '', customerName: '', phone: '', address: '', city: '', codAmount: '', itemsSummary: '', orderDate: '' },
    });
  }
  return out.sort((a, b) => a.row - b.row);
}
