import { describe, expect, it } from 'vitest';
import { computeMetrics, formatPercent } from './metrics';

const base = { confirmed: 0, cancelled: 0, sent: 0, delivered: 0, returned: 0, cancelledBeforeShip: 0, atRiskPaisa: 0, avgShippingCostRs: 250 };

describe('computeMetrics', () => {
  it('computes rates and savings', () => {
    const m = computeMetrics({ ...base, confirmed: 6, cancelled: 2, sent: 2, delivered: 3, returned: 1, cancelledBeforeShip: 2, atRiskPaisa: 4500000 });
    expect(m.confirmationRate).toBe(0.6);
    expect(m.rtoRate).toBe(0.25);
    expect(m.estimatedSavedPaisa).toBe(2 * 250 * 2 * 100);
    expect(m.atRiskPaisa).toBe(4500000);
  });
  it('returns null ratios for zero denominators', () => {
    const m = computeMetrics(base);
    expect(m.confirmationRate).toBeNull();
    expect(m.rtoRate).toBeNull();
    expect(formatPercent(null)).toBe('—');
    expect(formatPercent(0.4567)).toBe('45.7%');
  });
});
