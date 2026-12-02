/** Free-text sanitising for customer input (SPEC §10.3). */

// C0/C1 control characters plus bidi overrides; keep normal whitespace as spaces.
const CONTROL = /[\u0000-\u001F\u007F-\u009F‪-‮⁦-⁩]/g;

export const NOTE_MAX = 200;

/** Strips control characters, collapses whitespace, trims, caps at 200 chars. Empty → null. */
export function sanitizeNote(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const s = raw.replace(/[\r\n\t]+/g, ' ').replace(CONTROL, '').replace(/\s+/g, ' ').trim();
  if (s === '') return null;
  return Array.from(s).slice(0, NOTE_MAX).join('');
}

export const CANCEL_REASONS = ['ordered_by_mistake', 'found_cheaper', 'delivery_too_slow', 'did_not_place_order', 'other'] as const;
export type CancelReasonCode = (typeof CANCEL_REASONS)[number];

export const CANCEL_REASON_LABELS: Record<CancelReasonCode, { en: string; ur: string }> = {
  ordered_by_mistake: { en: 'Ordered by mistake', ur: 'Ghalti se order ho gaya' },
  found_cheaper: { en: 'Found it cheaper elsewhere', ur: 'Kahin aur sasta mil gaya' },
  delivery_too_slow: { en: 'Delivery takes too long', ur: 'Delivery mein bohat der hai' },
  did_not_place_order: { en: 'I did not place this order', ur: 'Maine yeh order nahi kiya' },
  other: { en: 'Other reason', ur: 'Koi aur wajah' },
};

export function parseCancelReason(raw: unknown): CancelReasonCode | null {
  return typeof raw === 'string' && (CANCEL_REASONS as readonly string[]).includes(raw) ? (raw as CancelReasonCode) : null;
}
