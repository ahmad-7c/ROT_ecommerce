/** Settings validation for the message template (SPEC §8.3): {link} is required. */
import { z } from 'zod';

export const MESSAGE_TEMPLATE_MAX = 1000;

export const messageTemplateSchema = z
  .string()
  .trim()
  .min(1, 'Template is required')
  .max(MESSAGE_TEMPLATE_MAX, `Template must be at most ${MESSAGE_TEMPLATE_MAX} characters`)
  .refine((t) => t.includes('{link}'), { message: 'Template must contain {link}' });
