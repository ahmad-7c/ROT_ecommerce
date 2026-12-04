/**
 * Admin helpers. Pure: who counts as an admin, and the time windows the admin
 * page counts orders in. Pakistan has no daylight saving, so Karachi is
 * always UTC+5.
 */
const KARACHI_OFFSET_MS = 5 * 3_600_000;
const DAY_MS = 86_400_000;

/** "a@x.com, B@y.com" → ['a@x.com', 'b@y.com']. Blank entries are dropped. */
export function parseAdminEmails(raw: string | undefined): string[] {
  if (!raw) return [];
  return raw
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter((e) => e.length > 0);
}

export function isAdminEmail(email: string | null | undefined, admins: readonly string[]): boolean {
  if (!email) return false;
  return admins.includes(email.trim().toLowerCase());
}

/** Midnight in Karachi at the start of `now`'s Karachi day, as a UTC instant. */
export function karachiDayStart(now: Date): Date {
  const local = now.getTime() + KARACHI_OFFSET_MS;
  return new Date(local - (((local % DAY_MS) + DAY_MS) % DAY_MS) - KARACHI_OFFSET_MS);
}

export type AdminWindows = { today: Date; week: Date; month: Date };

/** Today = since Karachi midnight; week = today plus the 6 days before; month = 30 days. */
export function adminWindows(now: Date): AdminWindows {
  const today = karachiDayStart(now);
  return {
    today,
    week: new Date(today.getTime() - 6 * DAY_MS),
    month: new Date(today.getTime() - 29 * DAY_MS),
  };
}

export type StoreStatRow = {
  createdAt: Date;
  ordersToday: number;
  ordersWeek: number;
  ordersMonth: number;
  ordersTotal: number;
};

export type AdminTotals = {
  stores: number;
  newStoresWeek: number;
  activeStoresWeek: number;
  ordersToday: number;
  ordersWeek: number;
  ordersMonth: number;
  ordersTotal: number;
};

export function adminTotals(rows: readonly StoreStatRow[], windows: AdminWindows): AdminTotals {
  const t: AdminTotals = { stores: rows.length, newStoresWeek: 0, activeStoresWeek: 0, ordersToday: 0, ordersWeek: 0, ordersMonth: 0, ordersTotal: 0 };
  for (const r of rows) {
    if (r.createdAt.getTime() >= windows.week.getTime()) t.newStoresWeek++;
    if (r.ordersWeek > 0) t.activeStoresWeek++;
    t.ordersToday += r.ordersToday;
    t.ordersWeek += r.ordersWeek;
    t.ordersMonth += r.ordersMonth;
    t.ordersTotal += r.ordersTotal;
  }
  return t;
}
