# ADR-005: Postgres-backed rate limiting

**Status:** Accepted · 2026-12-02

## Context
Login, signup, the public confirmation page and imports need rate limits. On serverless there's no shared memory between instances, and adding Redis means another service and account.

## Decision
A fixed-window counter in the `rate_limits` table, keyed by `<rule>:<subject>` (IPs are salted SHA-256 hashes; emails are hashed too). One atomic statement per hit:

```sql
insert into rate_limits (key, window_start, count) values ($1, $2, 1)
on conflict (key, window_start) do update set count = rate_limits.count + 1
returning count
```

Windows older than a day are deleted opportunistically on ~1% of calls. Limits: login 5/min per IP and per email; signup 3/hour per IP; `/c/*` 30/min per IP; import 10/hour per store.

## Consequences
- No extra infrastructure; correct under concurrency (the increment happens in the upsert).
- Every limited request costs one DB write; fine at MVP scale, a hot spot beyond roughly 50 req/s → move to Redis/Upstash.
- Fixed windows allow up to 2× the limit across a window boundary; acceptable for these limits.
