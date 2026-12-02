/**
 * Risk scoring v1 (SPEC §7). Pure and deterministic: no I/O, no clock, no DB.
 * Each signal is an independent rule; the score is the clamped sum of points.
 */
import { isKnownCity } from './city';

export const SCORING_VERSION = 'v1' as const;

/** All weights in one place so they can be tuned and reviewed together. */
export const WEIGHTS = {
  INVALID_PHONE: 40,
  PRIOR_RETURNS_1: 30,
  PRIOR_RETURNS_2PLUS: 50,
  PRIOR_CANCELS: 15,
  DUPLICATE_RECENT: 20,
  ADDRESS_TOO_SHORT: 20,
  ADDRESS_NO_LOCATOR: 10,
  UNKNOWN_CITY: 10,
  HIGH_VALUE: 15,
  SUSPICIOUS_NAME: 15,
  NEW_CUSTOMER: 5,
  TRUSTED_CUSTOMER: -25,
} as const;

export type RiskCode = keyof typeof WEIGHTS;
export type RiskLevel = 'low' | 'medium' | 'high';
export type RiskReason = { code: RiskCode; points: number; message: string };
export type RiskResult = { score: number; level: RiskLevel; reasons: RiskReason[]; version: typeof SCORING_VERSION };

export type ScoreInput = {
  order: {
    customerName: string;
    phoneE164: string | null;
    address: string;
    cityNormalized: string | null;
    codAmountPaisa: number;
  };
  /** This customer, this store, excluding this order. */
  history: { delivered: number; returned: number; cancelled: number };
  /** Other non-cancelled orders, same phone, within 24h of this one (incl. same batch). */
  recentOpenOrdersSamePhone: number;
  /** Median COD of the last 90 days; null if the store has < 20 orders. */
  storeMedianCodPaisa: number | null;
  /** Unused by v1 rules; part of the contract so time-based rules can be added purely. */
  now: Date;
};

/** Fixed fallback threshold when the store has no median yet: Rs 10,000. */
export const HIGH_VALUE_FALLBACK_PAISA = 10_000 * 100;
export const LEVEL_MEDIUM_AT = 30;
export const LEVEL_HIGH_AT = 60;

const LOCATOR_WORDS =
  /\b(house|h\s*no|street|st|gali|block|sector|phase|mohalla|mohallah|colony|town|plot|flat|apartment|near|opposite|opp|road|rd|chowk)\b/i;
const JUNK_NAME = /^(test|abc|xyz|asdf|qwe|aaa+)$/i;

/** Tie-break order for equal points, so output is fully deterministic. */
const CODE_ORDER = Object.keys(WEIGHTS) as RiskCode[];

export function isAddressTooShort(address: string): boolean {
  const t = address.trim();
  const words = t.split(/\s+/).filter(Boolean);
  return t.length < 15 || words.length < 3;
}

/** True when the address has a digit, a '#' (covers "#" and "h#"), or a locator word. */
export function hasAddressLocator(address: string): boolean {
  return /\d/.test(address) || address.includes('#') || LOCATOR_WORDS.test(address);
}

export function isSuspiciousName(name: string): boolean {
  const t = name.trim();
  return t.length < 3 || /\d/.test(t) || JUNK_NAME.test(t);
}

/**
 * amount > 2.5 × median, done in integers: 2·amount > 5·median.
 * Without a median, amount > Rs 10,000.
 */
export function isHighValue(amountPaisa: number, medianPaisa: number | null): boolean {
  if (medianPaisa !== null) return 2 * amountPaisa > 5 * medianPaisa;
  return amountPaisa > HIGH_VALUE_FALLBACK_PAISA;
}

export function levelFor(score: number): RiskLevel {
  if (score >= LEVEL_HIGH_AT) return 'high';
  if (score >= LEVEL_MEDIUM_AT) return 'medium';
  return 'low';
}

function plural(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? '' : 's'}`;
}

export function scoreOrder(input: ScoreInput): RiskResult {
  const { order, history, recentOpenOrdersSamePhone, storeMedianCodPaisa } = input;
  const reasons: RiskReason[] = [];
  const add = (code: RiskCode, message: string) => reasons.push({ code, points: WEIGHTS[code], message });

  if (order.phoneE164 === null) add('INVALID_PHONE', 'Phone number is not a valid Pakistani mobile');

  if (history.returned >= 2) add('PRIOR_RETURNS_2PLUS', `Customer returned ${plural(history.returned, 'previous order')}`);
  else if (history.returned === 1) add('PRIOR_RETURNS_1', 'Customer returned 1 previous order');

  if (history.cancelled >= 1) add('PRIOR_CANCELS', `Customer cancelled ${plural(history.cancelled, 'previous order')}`);

  if (recentOpenOrdersSamePhone >= 1) {
    add('DUPLICATE_RECENT', `${plural(recentOpenOrdersSamePhone, 'other open order')} from this phone in the last 24 hours`);
  }

  if (isAddressTooShort(order.address)) add('ADDRESS_TOO_SHORT', 'Address is very short');
  if (!hasAddressLocator(order.address)) add('ADDRESS_NO_LOCATOR', 'Address has no house/street/landmark');

  if (!isKnownCity(order.cityNormalized)) add('UNKNOWN_CITY', 'City not recognised');

  if (isHighValue(order.codAmountPaisa, storeMedianCodPaisa)) {
    add('HIGH_VALUE', storeMedianCodPaisa !== null ? 'Amount is well above your usual order' : 'Amount is above Rs 10,000');
  }

  if (isSuspiciousName(order.customerName)) add('SUSPICIOUS_NAME', 'Customer name looks fake or incomplete');

  if (history.delivered === 0 && history.returned === 0) add('NEW_CUSTOMER', 'First order from this customer');
  if (history.delivered >= 1 && history.returned === 0) {
    add('TRUSTED_CUSTOMER', `Customer accepted ${plural(history.delivered, 'previous delivery')}`);
  }

  reasons.sort((a, b) => b.points - a.points || CODE_ORDER.indexOf(a.code) - CODE_ORDER.indexOf(b.code));

  const raw = reasons.reduce((sum, r) => sum + r.points, 0);
  const score = Math.min(100, Math.max(0, raw));
  return { score, level: levelFor(score), reasons, version: SCORING_VERSION };
}
