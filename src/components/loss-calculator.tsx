'use client';
import { useId, useState } from 'react';
import { returnCost, type ReturnCostInput } from '@/lib/domain/return-cost';

const FIELDS: { key: keyof ReturnCostInput; label: string; min: number; max: number; step: number; unit: (n: number) => string }[] = [
  { key: 'ordersPerMonth', label: 'Parcels you ship in a month', min: 10, max: 2000, step: 10, unit: (n) => rs(n) },
  { key: 'returnsPer100', label: 'How many come back out of 100', min: 0, max: 60, step: 1, unit: (n) => String(n) },
  { key: 'deliveryRs', label: 'Courier charge, one way', min: 100, max: 600, step: 10, unit: (n) => `Rs ${rs(n)}` },
  { key: 'adsAndPackingRs', label: 'Ads and packing per order', min: 0, max: 1000, step: 10, unit: (n) => `Rs ${rs(n)}` },
];

const rs = (n: number) => n.toLocaleString('en-US');

/** Runs in the visitor's browser only; nothing typed here is sent or stored. */
export function LossCalculator() {
  const id = useId();
  const [v, setV] = useState<ReturnCostInput>({ ordersPerMonth: 200, returnsPer100: 20, deliveryRs: 250, adsAndPackingRs: 300 });
  const r = returnCost(v);
  return (
    <div className="grid overflow-hidden rounded-lg border bg-card lg:grid-cols-[1.2fr_1fr]">
      <div className="space-y-6 p-6 sm:p-10">
        {FIELDS.map((f) => (
          <div key={f.key}>
            <div className="flex items-baseline justify-between gap-4">
              <label htmlFor={id + f.key}>{f.label}</label>
              <output htmlFor={id + f.key} className="text-xl font-bold tabular-nums">
                {f.unit(v[f.key])}
              </output>
            </div>
            <input
              id={id + f.key}
              type="range"
              min={f.min}
              max={f.max}
              step={f.step}
              value={v[f.key]}
              aria-valuetext={f.unit(v[f.key])}
              onChange={(e) => setV({ ...v, [f.key]: Number(e.target.value) })}
              className="mt-2 h-8 w-full cursor-pointer accent-primary"
            />
          </div>
        ))}
      </div>
      <div className="flex flex-col justify-center bg-sidebar p-6 text-sidebar-foreground sm:p-10">
        <p>Gone every month</p>
        <p className="mt-1 text-5xl font-bold tracking-tight text-white tabular-nums sm:text-6xl" data-testid="month-loss">
          Rs {rs(r.monthRs)}
        </p>
        <p className="mt-4">
          {rs(r.parcels)} parcels came back, at Rs&nbsp;{rs(r.perParcelRs)} each. In a year that is{' '}
          <strong className="text-white">Rs&nbsp;{rs(r.yearRs)}</strong>.
        </p>
        <p className="mt-6 border-t border-sidebar-border pt-6 text-lg font-semibold text-tape">
          Every 10 returns you stop keeps Rs&nbsp;{rs(r.perParcelRs * 10)} in your pocket.
        </p>
      </div>
    </div>
  );
}
