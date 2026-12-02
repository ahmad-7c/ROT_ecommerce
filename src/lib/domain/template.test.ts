import { describe, expect, it } from 'vitest';
import { DEFAULT_MESSAGE_TEMPLATE, renderTemplate, waMeUrl } from './template';
import { messageTemplateSchema } from './template-schema';

const values = {
  customer_name: 'Ayesha',
  store_name: 'Kapra Co',
  order_id: '#1042',
  amount: '2,499',
  link: 'https://example.test/c/abc',
};

describe('renderTemplate', () => {
  it('fills every placeholder in the default template', () => {
    const out = renderTemplate(DEFAULT_MESSAGE_TEMPLATE, values);
    expect(out).toContain('Assalam o Alaikum Ayesha!');
    expect(out).toContain('Kapra Co se aap ka order #1042 (Rs 2,499, Cash on Delivery)');
    expect(out).toContain('https://example.test/c/abc');
    expect(out).not.toMatch(/\{(customer_name|store_name|order_id|amount|link)\}/);
  });

  it('replaces repeated placeholders', () => {
    expect(renderTemplate('{order_id}/{order_id}', values)).toBe('#1042/#1042');
  });

  it('leaves unknown placeholders untouched', () => {
    expect(renderTemplate('Hi {first_name} {link} {}', values)).toBe('Hi {first_name} https://example.test/c/abc {}');
  });

  it('inserts values literally (no $-patterns, no nested evaluation)', () => {
    const out = renderTemplate('{customer_name}', { ...values, customer_name: "$& {link} ${'x'}" });
    expect(out).toBe("$& {link} ${'x'}");
  });
});

describe('messageTemplateSchema', () => {
  it('accepts the default template', () => {
    expect(messageTemplateSchema.safeParse(DEFAULT_MESSAGE_TEMPLATE).success).toBe(true);
  });
  it('rejects a template without {link}', () => {
    const r = messageTemplateSchema.safeParse('Hello {customer_name}');
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.message).toBe('Template must contain {link}');
  });
  it('rejects empty and overlong templates', () => {
    expect(messageTemplateSchema.safeParse('   ').success).toBe(false);
    expect(messageTemplateSchema.safeParse('{link}' + 'x'.repeat(1000)).success).toBe(false);
  });
});

describe('waMeUrl', () => {
  it('builds a wa.me URL with an encoded message', () => {
    expect(waMeUrl('+923001234567', 'Hi & bye\n#1')).toBe('https://wa.me/923001234567?text=Hi%20%26%20bye%0A%231');
  });
});
