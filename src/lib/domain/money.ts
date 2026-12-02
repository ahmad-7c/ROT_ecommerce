/**
 * Money helpers. All amounts are integer paisa (1 rupee = 100 paisa).
 * We never parse money with parseFloat: the string is split into a rupee part
 * and a paisa part and each is parsed as an integer.
 */

export type ParseMoneyResult =
  | { ok: true; paisa: number }
  | { ok: false; error: 'EMPTY' | 'INVALID' | 'NEGATIVE' | 'TOO_LARGE' };

// 12 rupee digits keeps paisa well inside Number.MAX_SAFE_INTEGER (~9e15).
const MAX_RUPEE_DIGITS = 12;

/**
 * Parses "Rs 2,499", "2499.50", "PKR 1,000.5", "2,499/-" into paisa.
 * Rejects negatives, more than 2 decimals, and anything non-numeric.
 */
export function parseRupeesToPaisa(input: string): ParseMoneyResult {
  let s = input.trim();
  if (s === '') return { ok: false, error: 'EMPTY' };

  // Strip currency markers and common decorations.
  s = s.replace(/^(rs\.?|pkr|₨)\s*/i, '').replace(/\/-$/, '').replace(/[\s,]/g, '');
  if (s === '') return { ok: false, error: 'INVALID' };
  if (s.startsWith('-')) {
    return /^-\d/.test(s) ? { ok: false, error: 'NEGATIVE' } : { ok: false, error: 'INVALID' };
  }

  const m = /^(\d+)(?:\.(\d{1,2}))?$/.exec(s);
  if (!m) return { ok: false, error: 'INVALID' };

  const rupeeDigits = (m[1] ?? '').replace(/^0+(?=\d)/, '');
  if (rupeeDigits.length > MAX_RUPEE_DIGITS) return { ok: false, error: 'TOO_LARGE' };

  const rupees = Number.parseInt(rupeeDigits, 10);
  const paisa = Number.parseInt((m[2] ?? '').padEnd(2, '0'), 10);
  return { ok: true, paisa: rupees * 100 + paisa };
}

function groupThousands(digits: string): string {
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/** 249900 → "2,499"; 249950 → "2,499.50". No "Rs" prefix. */
export function formatAmount(paisa: number): string {
  if (!Number.isSafeInteger(paisa)) throw new Error('paisa must be a safe integer');
  const negative = paisa < 0;
  const abs = Math.abs(paisa);
  const rem = abs % 100;
  const rupees = (abs - rem) / 100; // exact: abs - rem is a multiple of 100
  const body = groupThousands(String(rupees)) + (rem === 0 ? '' : '.' + String(rem).padStart(2, '0'));
  return negative ? '-' + body : body;
}

/** 249900 → "Rs 2,499". */
export function formatRupees(paisa: number): string {
  return 'Rs ' + formatAmount(paisa);
}

/** Whole rupees → paisa (for settings values stored in rupees). */
export function rupeesToPaisa(rupees: number): number {
  if (!Number.isSafeInteger(rupees)) throw new Error('rupees must be a safe integer');
  return rupees * 100;
}
