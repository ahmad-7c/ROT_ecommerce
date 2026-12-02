# ADR-003: Rule-based, versioned risk scoring

**Status:** Accepted · 2026-12-02

## Context
Sellers need to know which COD orders are likely to be refused before they pay for shipping. On day one there is no labelled outcome data.

## Decision
A pure, deterministic `scoreOrder()` (`src/lib/domain/scoring.ts`) that sums weighted signals (invalid phone, prior returns/cancels, recent duplicate orders, weak address, unknown city, high value, suspicious name, new vs trusted customer), clamps to 0–100 and maps to low/medium/high. All weights live in one `WEIGHTS` object. Each reason carries a plain-English message shown to the seller. Every order stores `scoring_version` (`v1`) and `scored_at`. Marking an order returned rescores that customer's other open orders.

## Consequences
- Explainable: the seller sees exactly why an order is risky.
- Fully unit-testable (one test per signal, boundaries, clamping, ordering).
- Weights are guesses until outcome data accumulates; delivered/returned history is collected from day one so a learned model can later be compared against `v1` on the same orders.
- Customer history is aggregated on read (no counters), trading some query cost for correctness.
