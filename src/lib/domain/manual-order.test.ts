import { describe, expect, it } from 'vitest';
import { buildManualOrder } from './manual-order';

const ok = { externalOrderId: 'IG-1', customerName: 'Ayesha', phone: '0300 1234567', address: 'House 1, Street 2, Gulberg', city: 'lhr', codAmount: '2,499', itemsSummary: 'Kurta' };

describe('buildManualOrder', () => {
  it('builds a one-order import', () => {
    const r = buildManualOrder(ok);
    expect(r).toMatchObject({ ok: true, data: { totalOrders: 1, candidates: [{ phoneE164: '+923001234567', codAmountPaisa: 249900 }] } });
  });
  it('maps CSV messages to form fields', () => {
    const r = buildManualOrder({ ...ok, customerName: ' ', codAmount: 'abc', city: '' });
    expect(r).toEqual({
      ok: false,
      errors: {
        customerName: 'Customer name is required',
        city: 'City is required',
        codAmount: 'Amount must be a number like 2499 or "Rs 2,499.50"',
      },
    });
  });
  it('rejects a phone WhatsApp cannot reach', () => {
    expect(buildManualOrder({ ...ok, phone: '12345' })).toMatchObject({ ok: false, errors: { phone: expect.any(String) } });
  });
});
