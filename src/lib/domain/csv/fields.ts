/**
 * Validation shared by both formats: a format-specific mapper produces a
 * RawOrder of strings, and this turns it into a CandidateOrder or messages.
 * An invalid phone is NOT a rejection (SPEC §9.2) — it imports with phoneE164 = null.
 */
import { z } from 'zod';
import { normalizeCity } from '../city';
import { parseRupeesToPaisa } from '../money';
import { normalizePkMobile } from '../phone';
import { parseOrderDate } from './dates';
import type { CandidateOrder } from './types';

export type RawOrder = {
  externalOrderId: string;
  customerName: string;
  phone: string;
  address: string;
  city: string;
  codAmount: string;
  itemsSummary: string;
  orderDate: string;
};

const required = (label: string, max: number) =>
  z.string().trim().min(1, `${label} is required`).max(max, `${label} is too long (max ${max})`);

const rawOrderSchema = z.object({
  externalOrderId: required('order_id', 64),
  customerName: required('customer_name', 120),
  phone: z.string().trim().max(40, 'phone is too long'),
  address: required('address', 500),
  city: required('city', 80),
  codAmount: z.string(),
  itemsSummary: z.string().trim().max(500, 'items is too long (max 500)'),
  orderDate: z.string(),
});

const MONEY_MESSAGES = {
  EMPTY: 'cod_amount is required',
  INVALID: 'cod_amount must be a number like 2499 or "Rs 2,499.50"',
  NEGATIVE: 'cod_amount cannot be negative',
  TOO_LARGE: 'cod_amount is too large',
} as const;

export type ValidateResult = { ok: true; order: CandidateOrder } | { ok: false; messages: string[] };

export function validateRawOrder(row: number, raw: RawOrder): ValidateResult {
  const messages: string[] = [];
  const parsed = rawOrderSchema.safeParse(raw);
  if (!parsed.success) messages.push(...parsed.error.issues.map((i) => i.message));

  const money = parseRupeesToPaisa(raw.codAmount);
  if (!money.ok) messages.push(MONEY_MESSAGES[money.error]);

  const date = parseOrderDate(raw.orderDate);
  if (!date.ok) messages.push('order_date must be ISO 8601 (2026-12-02) or DD/MM/YYYY');

  if (!parsed.success || !money.ok || !date.ok) return { ok: false, messages };

  const d = parsed.data;
  const phone = normalizePkMobile(d.phone);
  return {
    ok: true,
    order: {
      row,
      externalOrderId: d.externalOrderId,
      customerName: d.customerName,
      phoneRaw: d.phone,
      phoneE164: 'e164' in phone ? phone.e164 : null,
      address: d.address,
      city: d.city,
      cityNormalized: normalizeCity(d.city),
      codAmountPaisa: money.paisa,
      itemsSummary: d.itemsSummary,
      orderPlacedAt: date.date,
    },
  };
}
