/** Pure metric formulas (SPEC §12 Phase 5). Ratios are null when the denominator is 0. */
export type MetricInputs = {
  confirmed: number;
  cancelled: number;
  sent: number;
  delivered: number;
  returned: number;
  cancelledBeforeShip: number;
  atRiskPaisa: number;
  avgShippingCostRs: number;
};

export type Metrics = {
  /** confirmed / (confirmed + cancelled + sent) */
  confirmationRate: number | null;
  /** Sum COD of high-risk orders not cancelled and not shipped. */
  atRiskPaisa: number;
  /** returned / (delivered + returned) */
  rtoRate: number | null;
  /** cancelled-before-ship × avg shipping × 2 (both directions), in paisa. Labelled "estimate". */
  estimatedSavedPaisa: number;
};

function ratio(num: number, den: number): number | null {
  return den === 0 ? null : num / den;
}

export function computeMetrics(c: MetricInputs): Metrics {
  return {
    confirmationRate: ratio(c.confirmed, c.confirmed + c.cancelled + c.sent),
    atRiskPaisa: c.atRiskPaisa,
    rtoRate: ratio(c.returned, c.delivered + c.returned),
    estimatedSavedPaisa: c.cancelledBeforeShip * c.avgShippingCostRs * 2 * 100,
  };
}

/** 0.4567 → "45.7%"; null → "—". Display only. */
export function formatPercent(r: number | null): string {
  return r === null ? '—' : `${(Math.round(r * 1000) / 10).toFixed(1)}%`;
}
