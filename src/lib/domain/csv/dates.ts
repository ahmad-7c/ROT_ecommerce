/**
 * Deterministic date parsing for imports. Times without an explicit offset
 * are read as Pakistan time (UTC+5, no DST) — never the server's local zone.
 */
const PKT_OFFSET_MIN = 5 * 60;

export type ParseDateResult = { ok: true; date: Date | null } | { ok: false };

function utcFromPkt(y: number, mo: number, d: number, h = 0, mi = 0, s = 0): Date | null {
  const ms = Date.UTC(y, mo - 1, d, h, mi, s) - PKT_OFFSET_MIN * 60_000;
  const date = new Date(ms);
  // Reject roll-overs like 31/02/2026.
  const back = new Date(ms + PKT_OFFSET_MIN * 60_000);
  if (back.getUTCFullYear() !== y || back.getUTCMonth() !== mo - 1 || back.getUTCDate() !== d) return null;
  if (h > 23 || mi > 59 || s > 59) return null;
  return date;
}

const DMY = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/;
// 2026-12-02 | 2026-12-02T14:05 | 2026-12-02 14:05:09 +0500 | 2026-12-02T14:05:09.123Z | ...+05:00
const ISO =
  /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.\d{1,9})?)?\s*(Z|[+-]\d{2}:?\d{2})?)?$/i;

/** Empty → { ok: true, date: null }. Accepts ISO 8601 (and Shopify's variant) and DD/MM/YYYY. */
export function parseOrderDate(raw: string): ParseDateResult {
  const s = raw.trim();
  if (s === '') return { ok: true, date: null };

  const dmy = DMY.exec(s);
  if (dmy) {
    const date = utcFromPkt(Number(dmy[3]), Number(dmy[2]), Number(dmy[1]));
    return date ? { ok: true, date } : { ok: false };
  }

  const iso = ISO.exec(s);
  if (!iso) return { ok: false };
  const [, y, mo, d, h, mi, sec, tz] = iso;
  const local = utcFromPkt(Number(y), Number(mo), Number(d), Number(h ?? 0), Number(mi ?? 0), Number(sec ?? 0));
  if (!local) return { ok: false };
  if (!tz) return { ok: true, date: local };

  // Explicit offset: shift from the PKT interpretation to the stated offset.
  let offsetMin = 0;
  if (tz.toUpperCase() !== 'Z') {
    const m = /^([+-])(\d{2}):?(\d{2})$/.exec(tz);
    if (!m) return { ok: false };
    offsetMin = (m[1] === '-' ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3]));
  }
  return { ok: true, date: new Date(local.getTime() + (PKT_OFFSET_MIN - offsetMin) * 60_000) };
}
