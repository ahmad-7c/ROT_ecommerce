/**
 * CSV export with formula-injection protection (SPEC §9.5). A cell starting
 * with = + - @ TAB or CR could be executed by Excel/Sheets, so it gets a
 * leading single quote.
 */
const FORMULA_START = /^[=+\-@\t\r]/;

export function escapeFormula(value: string): string {
  return FORMULA_START.test(value) ? `'${value}` : value;
}

/** RFC 4180 quoting after formula escaping. */
export function csvCell(value: string | number | null | undefined): string {
  const s = escapeFormula(value === null || value === undefined ? '' : String(value));
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(headers: readonly string[], rows: readonly (readonly (string | number | null | undefined)[])[]): string {
  const lines = [headers.map(csvCell).join(','), ...rows.map((r) => r.map(csvCell).join(','))];
  return lines.join('\r\n') + '\r\n';
}

export const EXPORT_HEADERS = [
  'order_id',
  'customer_name',
  'phone',
  'address',
  'landmark_note',
  'city',
  'cod_amount',
  'items',
] as const;

/** "+923001234567" → "03001234567", the national format couriers expect. */
export function toNationalPk(e164: string): string {
  return e164.startsWith('+92') ? '0' + e164.slice(3) : e164;
}
