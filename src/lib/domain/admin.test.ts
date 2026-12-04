import { describe, expect, it } from 'vitest';
import { adminTotals, adminWindows, isAdminEmail, karachiDayStart, parseAdminEmails } from './admin';

describe('parseAdminEmails', () => {
  it('splits, trims, lowercases and drops blanks', () => {
    expect(parseAdminEmails(' A@X.com, ,b@y.com ,')).toEqual(['a@x.com', 'b@y.com']);
  });
  it('is empty when unset', () => {
    expect(parseAdminEmails(undefined)).toEqual([]);
    expect(parseAdminEmails('')).toEqual([]);
  });
});

describe('isAdminEmail', () => {
  const admins = ['owner@x.com'];
  it('matches case-insensitively', () => {
    expect(isAdminEmail('Owner@X.com', admins)).toBe(true);
  });
  it('rejects others, empty and missing', () => {
    expect(isAdminEmail('other@x.com', admins)).toBe(false);
    expect(isAdminEmail('', admins)).toBe(false);
    expect(isAdminEmail(null, admins)).toBe(false);
    expect(isAdminEmail('owner@x.com', [])).toBe(false);
  });
});

describe('karachiDayStart', () => {
  it('is 19:00 UTC the previous day', () => {
    // 10:00 PKT on 4 Dec = 05:00 UTC.
    expect(karachiDayStart(new Date('2026-12-04T05:00:00Z')).toISOString()).toBe('2026-12-03T19:00:00.000Z');
  });
  it('rolls over at Karachi midnight, not UTC midnight', () => {
    // 23:59 UTC on 3 Dec = 04:59 PKT on 4 Dec.
    expect(karachiDayStart(new Date('2026-12-03T23:59:00Z')).toISOString()).toBe('2026-12-03T19:00:00.000Z');
    // 18:59 UTC on 3 Dec = 23:59 PKT on 3 Dec.
    expect(karachiDayStart(new Date('2026-12-03T18:59:00Z')).toISOString()).toBe('2026-12-02T19:00:00.000Z');
  });
  it('keeps an exact midnight', () => {
    expect(karachiDayStart(new Date('2026-12-03T19:00:00Z')).toISOString()).toBe('2026-12-03T19:00:00.000Z');
  });
});

describe('adminWindows', () => {
  it('week covers 7 Karachi days, month 30', () => {
    const w = adminWindows(new Date('2026-12-04T05:00:00Z'));
    expect(w.week.toISOString()).toBe('2026-11-27T19:00:00.000Z');
    expect(w.month.toISOString()).toBe('2026-11-04T19:00:00.000Z');
  });
});

describe('adminTotals', () => {
  const w = adminWindows(new Date('2026-12-04T05:00:00Z'));
  it('sums orders and counts new and active stores', () => {
    const t = adminTotals(
      [
        { createdAt: new Date('2026-12-01T00:00:00Z'), ordersToday: 2, ordersWeek: 5, ordersMonth: 9, ordersTotal: 20 },
        { createdAt: new Date('2026-10-01T00:00:00Z'), ordersToday: 0, ordersWeek: 0, ordersMonth: 3, ordersTotal: 3 },
      ],
      w,
    );
    expect(t).toEqual({ stores: 2, newStoresWeek: 1, activeStoresWeek: 1, ordersToday: 2, ordersWeek: 5, ordersMonth: 12, ordersTotal: 23 });
  });
  it('is all zeros with no stores', () => {
    expect(adminTotals([], w).stores).toBe(0);
  });
});
