/**
 * WhatsApp message template (SPEC §8.3). A plain string substitution:
 * values are inserted as-is and never evaluated. No imports: this module is
 * also bundled into the settings page for the live preview.
 */

export const DEFAULT_MESSAGE_TEMPLATE = [
  'Assalam o Alaikum {customer_name}! 🙏',
  'Aap ne {store_name} se order {order_id} (Rs {amount}, Cash on Delivery) kiya hai. Kya aap ko yeh order chahiye?',
  'Is link par apna address check karein, ghalat ho to sahi likh dein, phir order confirm ya cancel karein:',
  '{link}',
  'Confirm karne ke baad parcel 1 se 2 working days mein ship hoga.',
  'Shukriya!',
].join('\n');

/** Follow-up for customers who haven't answered. Same placeholders; not editable in v1. */
export const REMINDER_TEMPLATE = [
  'Assalam o Alaikum {customer_name}!',
  '{store_name} se yaad dehani: aap ka order {order_id} (Rs {amount}) abhi confirm nahi hua. Kya aap ko yeh order chahiye?',
  'Address check karein, phir confirm ya cancel karein:',
  '{link}',
  'Confirm karne ke baad parcel 1 se 2 working days mein ship hoga.',
  'Shukriya!',
].join('\n');

export const PLACEHOLDERS = ['customer_name', 'store_name', 'order_id', 'amount', 'link'] as const;
export type TemplateValues = Record<(typeof PLACEHOLDERS)[number], string>;

const PLACEHOLDER_RE = /\{(customer_name|store_name|order_id|amount|link)\}/g;

export function renderTemplate(template: string, values: TemplateValues): string {
  // A replacer function (not a string) so "$&" etc. inside values stay literal.
  return template.replace(PLACEHOLDER_RE, (_m, key: keyof TemplateValues) => values[key]);
}

export function waMeUrl(e164: string, message: string): string {
  return 'https://wa.me/' + e164.replace(/^\+/, '') + '?text=' + encodeURIComponent(message);
}
