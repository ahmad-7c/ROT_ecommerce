/** What refused parcels cost a seller. Whole rupees in, whole rupees out. */
export type ReturnCostInput = {
  ordersPerMonth: number;
  /** Parcels that come back out of every 100 shipped. */
  returnsPer100: number;
  /** Courier charge for one direction. */
  deliveryRs: number;
  /** Ads and packing spent on each order. */
  adsAndPackingRs: number;
};

export function returnCost(i: ReturnCostInput) {
  const perParcelRs = i.deliveryRs * 2 + i.adsAndPackingRs;
  const parcels = Math.round((i.ordersPerMonth * i.returnsPer100) / 100);
  const monthRs = parcels * perParcelRs;
  return { perParcelRs, parcels, monthRs, yearRs: monthRs * 12 };
}
