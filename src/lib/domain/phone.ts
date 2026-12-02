/**
 * Pakistani mobile number normalization (SPEC §7.3).
 * Uses the /max metadata build so getType() can tell MOBILE from FIXED_LINE.
 */
import { parsePhoneNumberFromString } from 'libphonenumber-js/max';

export type NormalizePhoneResult = { e164: string } | { error: 'EMPTY' | 'INVALID' | 'NOT_MOBILE' };

export function normalizePkMobile(raw: string): NormalizePhoneResult {
  let s = raw.trim();
  if (s === '') return { error: 'EMPTY' };

  // Drop formatting characters; keep digits and a leading +.
  s = s.replace(/[\s\-().]/g, '');
  // International dialling prefix "00" → "+".
  if (s.startsWith('00')) s = '+' + s.slice(2);
  // "923001234567" without + is an international number, not a national one.
  if (/^92\d{10}$/.test(s)) s = '+' + s;
  if (s === '' || !/^\+?\d+$/.test(s)) return { error: 'INVALID' };

  const parsed = parsePhoneNumberFromString(s, 'PK');
  if (!parsed || parsed.country !== 'PK' || !parsed.isValid()) return { error: 'INVALID' };

  const type = parsed.getType();
  if (type !== 'MOBILE') return { error: 'NOT_MOBILE' };
  return { e164: parsed.number };
}

/** "+923001234567" → "923001234567" for wa.me links. */
export function toWaMeDigits(e164: string): string {
  return e164.replace(/^\+/, '');
}

/** Last 4 digits only, for logs and the customer page: "•••• 4567". */
export function maskPhone(phone: string | null | undefined): string {
  if (!phone) return '••••';
  const digits = phone.replace(/\D/g, '');
  return '•••• ' + digits.slice(-4);
}
