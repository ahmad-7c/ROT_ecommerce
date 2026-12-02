/**
 * WhatsApp message template (SPEC §8.3). A plain string substitution:
 * values are inserted as-is and never evaluated.
 */
import { z } from 'zod';
import { toWaMeDigits } from './phone';

export const DEFAULT_MESSAGE_TEMPLATE = [
  'Assalam o Alaikum {customer_name}! 🙏',
  '{store_name} se aap ka order {order_id} (Rs {amount}, Cash on Delivery) receive hua hai.',
  'Please is link par confirm karein taake hum dispatch kar sakein:',
  '{link}',
  'Shukriya!',
].join('\n');

export const PLACEHOLDERS = ['customer_name', 'store_name', 'order_id', 'amount', 'link'] as const;
export type TemplateValues = Record<(typeof PLACEHOLDERS)[number], string>;

const PLACEHOLDER_RE = /\{(customer_name|store_name|order_id|amount|link)\}/g;

export function renderTemplate(template: string, values: TemplateValues): string {
  // A replacer function (not a string) so "$&" etc. inside values stay literal.
  return template.replace(PLACEHOLDER_RE, (_m, key: keyof TemplateValues) => values[key]);
}

export const MESSAGE_TEMPLATE_MAX = 1000;

export const messageTemplateSchema = z
  .string()
  .trim()
  .min(1, 'Template is required')
  .max(MESSAGE_TEMPLATE_MAX, `Template must be at most ${MESSAGE_TEMPLATE_MAX} characters`)
  .refine((t) => t.includes('{link}'), { message: 'Template must contain {link}' });

export function waMeUrl(e164: string, message: string): string {
  return 'https://wa.me/' + toWaMeDigits(e164) + '?text=' + encodeURIComponent(message);
}
