import Papa from 'papaparse';

export type CsvTable = { headers: string[]; rows: Record<string, string>[] };

/** Parses CSV text: strips a BOM, trims headers and cells, skips blank lines. */
export function readCsv(text: string): { ok: true; table: CsvTable } | { ok: false; message: string } {
  const src = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  const res = Papa.parse<Record<string, string>>(src, {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: (h) => h.trim(),
    transform: (v) => v.trim(),
  });
  // Only structural errors are fatal; per-row field-count mismatches are tolerated
  // (missing cells simply come through as undefined and are validated later).
  const fatal = res.errors.find((e) => e.type === 'Quotes');
  if (fatal) return { ok: false, message: `CSV is malformed near row ${(fatal.row ?? 0) + 2}: ${fatal.message}` };
  const headers = (res.meta.fields ?? []).filter((h) => h !== '');
  return { ok: true, table: { headers, rows: res.data } };
}

/** Row value as a trimmed string ('' when absent). */
export function cell(row: Record<string, string>, key: string): string {
  const v = row[key];
  return typeof v === 'string' ? v.trim() : '';
}
