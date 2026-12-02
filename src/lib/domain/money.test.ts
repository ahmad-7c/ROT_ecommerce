import { describe, expect, it } from 'vitest';
import { formatAmount, formatRupees, parseRupeesToPaisa, rupeesToPaisa } from './money';

describe('parseRupeesToPaisa', () => {
  it.each([
    ['2499', 249900],
    ['Rs 2,499', 249900],
    ['Rs. 2,499', 249900],
    ['PKR 1,000', 100000],
    ['2499.50', 249950],
    ['2499.5', 249950],
    ['2,499/-', 249900],
    ['0', 0],
    ['0.01', 1],
    ['007', 700],
    ['1,250,000', 125000000],
  ])('%s → %i paisa', (input, paisa) => {
    expect(parseRupeesToPaisa(input)).toEqual({ ok: true, paisa });
  });

  it('avoids float error (0.29 would be 28.999… with floats)', () => {
    expect(parseRupeesToPaisa('0.29')).toEqual({ ok: true, paisa: 29 });
    expect(parseRupeesToPaisa('1.10')).toEqual({ ok: true, paisa: 110 });
  });

  it('rejects negatives', () => {
    expect(parseRupeesToPaisa('-5')).toEqual({ ok: false, error: 'NEGATIVE' });
    expect(parseRupeesToPaisa('Rs -2,499')).toEqual({ ok: false, error: 'NEGATIVE' });
  });

  it.each(['abc', '12abc', '2499.555', '1.2.3', 'Rs', '.5', '-', '1e5'])('rejects %s as INVALID', (input) => {
    expect(parseRupeesToPaisa(input)).toEqual({ ok: false, error: 'INVALID' });
  });

  it('rejects empty and huge values', () => {
    expect(parseRupeesToPaisa('  ')).toEqual({ ok: false, error: 'EMPTY' });
    expect(parseRupeesToPaisa('9999999999999')).toEqual({ ok: false, error: 'TOO_LARGE' });
  });
});

describe('formatting', () => {
  it('formats whole and fractional rupees', () => {
    expect(formatAmount(249900)).toBe('2,499');
    expect(formatAmount(249950)).toBe('2,499.50');
    expect(formatAmount(5)).toBe('0.05');
    expect(formatAmount(-100000)).toBe('-1,000');
    expect(formatRupees(125000000)).toBe('Rs 1,250,000');
  });
  it('throws on non-integers (a bug, not input)', () => {
    expect(() => formatAmount(1.5)).toThrow();
    expect(() => rupeesToPaisa(1.5)).toThrow();
  });
  it('converts rupees to paisa', () => expect(rupeesToPaisa(250)).toBe(25000));
});
