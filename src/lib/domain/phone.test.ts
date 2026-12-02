import { describe, expect, it } from 'vitest';
import { maskPhone, normalizePkMobile, toWaMeDigits } from './phone';

describe('normalizePkMobile', () => {
  const E164 = { e164: '+923001234567' };

  it.each([
    '03001234567',
    '0300-1234567',
    '+92 300 1234567',
    '923001234567',
    '0092 300 1234567',
    '(0300) 123-4567',
    ' 0300 123 4567 ',
    '+92-300-1234567',
  ])('accepts %s', (raw) => {
    expect(normalizePkMobile(raw)).toEqual(E164);
  });

  it('accepts other mobile operators', () => {
    expect(normalizePkMobile('0345-7654321')).toEqual({ e164: '+923457654321' });
    expect(normalizePkMobile('03211234567')).toEqual({ e164: '+923211234567' });
  });

  it('rejects landlines as NOT_MOBILE', () => {
    expect(normalizePkMobile('021-34567890')).toEqual({ error: 'NOT_MOBILE' }); // Karachi
    expect(normalizePkMobile('042 35761234')).toEqual({ error: 'NOT_MOBILE' }); // Lahore
  });

  it('rejects empty input', () => {
    expect(normalizePkMobile('')).toEqual({ error: 'EMPTY' });
    expect(normalizePkMobile('   ')).toEqual({ error: 'EMPTY' });
  });

  it.each(['abc', '12345', '0300123', '030012345678901', '+1 415 555 2671', '0300-12x4567', '---'])(
    'rejects garbage %s',
    (raw) => {
      expect(normalizePkMobile(raw)).toEqual({ error: 'INVALID' });
    },
  );
});

describe('toWaMeDigits / maskPhone', () => {
  it('strips the plus', () => expect(toWaMeDigits('+923001234567')).toBe('923001234567'));
  it('masks to last 4', () => {
    expect(maskPhone('+923001234567')).toBe('•••• 4567');
    expect(maskPhone(null)).toBe('••••');
  });
});
