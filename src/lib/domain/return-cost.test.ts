import { describe, expect, it } from 'vitest';
import { returnCost } from './return-cost';

describe('returnCost', () => {
  it('counts delivery both ways plus ads and packing', () => {
    expect(returnCost({ ordersPerMonth: 200, returnsPer100: 20, deliveryRs: 250, adsAndPackingRs: 300 })).toEqual({
      perParcelRs: 800,
      parcels: 40,
      monthRs: 32_000,
      yearRs: 384_000,
    });
  });

  it('counts whole parcels only', () => {
    expect(returnCost({ ordersPerMonth: 50, returnsPer100: 5, deliveryRs: 200, adsAndPackingRs: 0 }).parcels).toBe(3);
  });

  it('is zero when nothing comes back', () => {
    expect(returnCost({ ordersPerMonth: 500, returnsPer100: 0, deliveryRs: 250, adsAndPackingRs: 300 }).monthRs).toBe(0);
  });
});
