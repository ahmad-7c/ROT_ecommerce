import { describe, expect, it } from 'vitest';
import {
  hasAddressLocator,
  isAddressTooShort,
  levelFor,
  scoreOrder,
  WEIGHTS,
  type RiskCode,
  type ScoreInput,
} from './scoring';

const NOW = new Date('2026-12-02T10:00:00Z');

/** A baseline order that triggers nothing except NEW_CUSTOMER (+5). */
function input(overrides: {
  order?: Partial<ScoreInput['order']>;
  history?: Partial<ScoreInput['history']>;
  recentOpenOrdersSamePhone?: number;
  storeMedianCodPaisa?: number | null;
} = {}): ScoreInput {
  return {
    order: {
      customerName: 'Ayesha Khan',
      phoneE164: '+923001234567',
      address: 'House 12, Street 5, Gulberg III',
      cityNormalized: 'lahore',
      codAmountPaisa: 249900,
      ...overrides.order,
    },
    history: { delivered: 0, returned: 0, cancelled: 0, ...overrides.history },
    recentOpenOrdersSamePhone: overrides.recentOpenOrdersSamePhone ?? 0,
    storeMedianCodPaisa: overrides.storeMedianCodPaisa === undefined ? null : overrides.storeMedianCodPaisa,
    now: NOW,
  };
}

const codes = (i: ScoreInput): RiskCode[] => scoreOrder(i).reasons.map((r) => r.code);

describe('scoreOrder baseline', () => {
  it('a clean first-time order only gets NEW_CUSTOMER', () => {
    const r = scoreOrder(input());
    expect(r).toMatchObject({ score: 5, level: 'low', version: 'v1' });
    expect(codes(input())).toEqual(['NEW_CUSTOMER']);
  });

  it('is deterministic', () => {
    expect(scoreOrder(input())).toEqual(scoreOrder(input()));
  });
});

describe('one test per signal', () => {
  it('INVALID_PHONE', () => {
    expect(codes(input({ order: { phoneE164: null } }))).toContain('INVALID_PHONE');
  });

  it('PRIOR_RETURNS_1', () => {
    const c = codes(input({ history: { returned: 1 } }));
    expect(c).toContain('PRIOR_RETURNS_1');
    expect(c).not.toContain('PRIOR_RETURNS_2PLUS');
  });

  it('PRIOR_RETURNS_2PLUS replaces PRIOR_RETURNS_1', () => {
    const r = scoreOrder(input({ history: { returned: 3 } }));
    expect(r.reasons.map((x) => x.code)).toContain('PRIOR_RETURNS_2PLUS');
    expect(r.reasons.map((x) => x.code)).not.toContain('PRIOR_RETURNS_1');
    expect(r.reasons.find((x) => x.code === 'PRIOR_RETURNS_2PLUS')?.message).toBe('Customer returned 3 previous orders');
  });

  it('PRIOR_CANCELS', () => {
    expect(codes(input({ history: { cancelled: 1 } }))).toContain('PRIOR_CANCELS');
    expect(codes(input())).not.toContain('PRIOR_CANCELS');
  });

  it('DUPLICATE_RECENT', () => {
    expect(codes(input({ recentOpenOrdersSamePhone: 1 }))).toContain('DUPLICATE_RECENT');
    expect(codes(input({ recentOpenOrdersSamePhone: 0 }))).not.toContain('DUPLICATE_RECENT');
  });

  it('ADDRESS_TOO_SHORT: < 15 chars or < 3 words', () => {
    expect(isAddressTooShort('House 12 G-9')).toBe(true); // 12 chars
    expect(isAddressTooShort('Housenumber12, Gulberg')).toBe(true); // 2 words
    expect(isAddressTooShort('House 12, Street 5')).toBe(false);
    expect(codes(input({ order: { address: 'Gulberg' } }))).toContain('ADDRESS_TOO_SHORT');
  });

  it('ADDRESS_NO_LOCATOR: no digit, no #, no locator word', () => {
    expect(hasAddressLocator('Near Liberty Market, Gulberg')).toBe(true);
    expect(hasAddressLocator('Opp. Jinnah Hospital')).toBe(true);
    expect(hasAddressLocator('Gali Qasaban wali, Androon Shehr')).toBe(true);
    expect(hasAddressLocator('h# B, Model Town')).toBe(true);
    expect(hasAddressLocator('Flat B, Clifton')).toBe(true);
    expect(hasAddressLocator('Plot 7')).toBe(true);
    expect(hasAddressLocator('H No A, Askari')).toBe(true);
    expect(hasAddressLocator('Gulberg Lahore Pakistan')).toBe(false);
    // word boundary: "st" inside "Westridge" does not count
    expect(hasAddressLocator('Westridge Rawalpindi Cantt area')).toBe(false);
    expect(codes(input({ order: { address: 'Gulberg Lahore Pakistan area' } }))).toContain('ADDRESS_NO_LOCATOR');
  });

  it('UNKNOWN_CITY: unknown or null', () => {
    expect(codes(input({ order: { cityNormalized: 'timbuktu' } }))).toContain('UNKNOWN_CITY');
    expect(codes(input({ order: { cityNormalized: null } }))).toContain('UNKNOWN_CITY');
  });

  it('HIGH_VALUE: > 2.5 × median when median exists', () => {
    // median Rs 2,000 → threshold Rs 5,000 (strictly greater)
    expect(codes(input({ order: { codAmountPaisa: 500000 }, storeMedianCodPaisa: 200000 }))).not.toContain('HIGH_VALUE');
    expect(codes(input({ order: { codAmountPaisa: 500001 }, storeMedianCodPaisa: 200000 }))).toContain('HIGH_VALUE');
    // with a median, Rs 12,000 below 2.5× median is not high value
    expect(codes(input({ order: { codAmountPaisa: 1200000 }, storeMedianCodPaisa: 1000000 }))).not.toContain('HIGH_VALUE');
  });

  it('HIGH_VALUE: > Rs 10,000 when no median', () => {
    expect(codes(input({ order: { codAmountPaisa: 1000000 } }))).not.toContain('HIGH_VALUE');
    expect(codes(input({ order: { codAmountPaisa: 1000001 } }))).toContain('HIGH_VALUE');
  });

  it.each(['Al', 'Ali123', 'test', 'TEST', 'asdf', 'aaaa', ' xyz '])('SUSPICIOUS_NAME for %j', (name) => {
    expect(codes(input({ order: { customerName: name } }))).toContain('SUSPICIOUS_NAME');
  });

  it.each(['Ali', 'Testa Begum', 'Abc Khan'])('not SUSPICIOUS_NAME for %j', (name) => {
    expect(codes(input({ order: { customerName: name } }))).not.toContain('SUSPICIOUS_NAME');
  });

  it('NEW_CUSTOMER only with no deliveries and no returns', () => {
    expect(codes(input({ history: { cancelled: 2 } }))).toContain('NEW_CUSTOMER');
    expect(codes(input({ history: { returned: 1 } }))).not.toContain('NEW_CUSTOMER');
    expect(codes(input({ history: { delivered: 1 } }))).not.toContain('NEW_CUSTOMER');
  });

  it('TRUSTED_CUSTOMER lowers the score', () => {
    const risky = input({ order: { address: 'Gulberg Lahore Pakistan area' }, history: { delivered: 2 } });
    const r = scoreOrder(risky);
    expect(r.reasons.map((x) => x.code)).toContain('TRUSTED_CUSTOMER');
    expect(r.score).toBe(0); // 10 - 25 → clamped to 0
    // trusted needs zero returns
    expect(codes(input({ history: { delivered: 3, returned: 1 } }))).not.toContain('TRUSTED_CUSTOMER');
  });
});

describe('clamping, levels and ordering', () => {
  it('clamps at 0', () => {
    expect(scoreOrder(input({ history: { delivered: 5 } })).score).toBe(0);
  });

  it('clamps at 100', () => {
    const r = scoreOrder(
      input({
        order: { phoneE164: null, address: 'xx', cityNormalized: null, customerName: 'test', codAmountPaisa: 9_999_999 },
        history: { returned: 2, cancelled: 1 },
        recentOpenOrdersSamePhone: 2,
      }),
    );
    expect(r.reasons.reduce((s, x) => s + x.points, 0)).toBeGreaterThan(100);
    expect(r.score).toBe(100);
    expect(r.level).toBe('high');
  });

  it('level boundaries 29/30/59/60', () => {
    expect(levelFor(0)).toBe('low');
    expect(levelFor(29)).toBe('low');
    expect(levelFor(30)).toBe('medium');
    expect(levelFor(59)).toBe('medium');
    expect(levelFor(60)).toBe('high');
    expect(levelFor(100)).toBe('high');
  });

  it('level boundaries hold through scoreOrder', () => {
    // NEW_CUSTOMER 5 + PRIOR_CANCELS 15 + UNKNOWN_CITY 10 = 30 → medium
    expect(scoreOrder(input({ history: { cancelled: 1 }, order: { cityNormalized: null } }))).toMatchObject({
      score: 30,
      level: 'medium',
    });
    // 5 + 20 (DUPLICATE) = 25 → low
    expect(scoreOrder(input({ recentOpenOrdersSamePhone: 1 })).level).toBe('low');
    // INVALID_PHONE 40 + NEW 5 + PRIOR_CANCELS 15 = 60 → high
    expect(scoreOrder(input({ order: { phoneE164: null }, history: { cancelled: 1 } }))).toMatchObject({
      score: 60,
      level: 'high',
    });
  });

  it('sorts reasons by points desc, ties in a fixed order, negatives last', () => {
    const r = scoreOrder(
      input({
        order: { cityNormalized: null, address: 'Gulberg Lahore Pakistan area', customerName: 'test' },
        history: { delivered: 1, cancelled: 1 },
      }),
    );
    const pts = r.reasons.map((x) => x.points);
    expect(pts).toEqual([...pts].sort((a, b) => b - a));
    expect(r.reasons.map((x) => x.code)).toEqual([
      'PRIOR_CANCELS', // 15
      'SUSPICIOUS_NAME', // 15
      'ADDRESS_NO_LOCATOR', // 10
      'UNKNOWN_CITY', // 10
      'TRUSTED_CUSTOMER', // -25
    ]);
  });

  it('every reason carries the configured weight', () => {
    const r = scoreOrder(input({ order: { phoneE164: null }, history: { returned: 1 } }));
    for (const reason of r.reasons) expect(reason.points).toBe(WEIGHTS[reason.code]);
  });
});
