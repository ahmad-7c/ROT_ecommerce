# RTO Guard

COD order confirmation and return-risk triage for small Pakistani e-commerce sellers.
See [SPEC.md](SPEC.md) for the full specification.

> Full README (architecture diagram, security notes, limitations, roadmap) lands in Phase 8.

## Local setup

```bash
corepack enable pnpm            # or: npm i -g pnpm
pnpm install
cp .env.example .env.local      # fill CONFIRM_TOKEN_SECRET and IP_HASH_SALT (see comments)
docker compose up -d            # dev db :5432, test db :5433
pnpm db:migrate
pnpm dev                        # http://localhost:3000 — health: /api/health
```

## Tests

```bash
pnpm test:unit                  # pure domain tests
pnpm test:unit:coverage         # with coverage (>= 90% lines on src/lib/domain)
cp .env.example .env.test       # point DATABASE_URL at :5433/rto_guard_test, LOG_LEVEL=silent
pnpm test:int                   # integration tests against the real test Postgres
pnpm test:e2e                   # Playwright happy path
```
