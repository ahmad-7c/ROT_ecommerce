# CLAUDE.md — RTO Guard

COD order confirmation + return-risk triage for Pakistani e-commerce sellers.
**The source of truth is `SPEC.md`.** Read it fully before any work. If this file and SPEC.md conflict, SPEC.md wins. Ask if unsure.

## Who you're working with
Ahmed, a backend/AI engineer building this as a portfolio-grade MVP. He must be able to explain every important line. Work in small, reviewable steps. Stop at every 🛑 CHECKPOINT in SPEC.md §12 and wait for approval.

## Stack (fixed; see SPEC §4)
Next.js (latest stable, App Router, Node runtime) · TypeScript strict · pnpm · Postgres 16 · Drizzle ORM (postgres.js driver) · Zod · libphonenumber-js · papaparse · @node-rs/argon2 · Tailwind + shadcn/ui · pino · Vitest · Playwright.
Don't add runtime dependencies without asking.

## Commands
```
docker compose up -d        # dev db :5432, test db :5433
pnpm dev
pnpm db:generate            # after schema changes
pnpm db:migrate
pnpm db:seed
pnpm lint && pnpm typecheck
pnpm test:unit
pnpm test:int               # needs test db
pnpm test:e2e
```

## Architecture rules
- `src/lib/domain/**`: **pure TypeScript.** No I/O, no DB, no `Date.now()` (pass `now`), no Next.js imports. 100% unit-testable. Scoring, phone, city, token, template, money, CSV parsing live here.
- `src/lib/db/schema.ts`: Drizzle schema. `src/lib/db/repo/*.ts`: **the only place that queries tenant tables.** Every repo function takes `storeId` as its first parameter and filters by it.
- `src/lib/auth/**`: sessions, `requireSession()`. `src/lib/security/**`: rate limiting, IP hashing, headers helpers.
- `src/app/**`: thin. Validate input with Zod → `requireSession()` → call repo/domain → return. No business logic in components or route handlers.
- Files that touch DB, secrets or crypto start with `import 'server-only'`.
- State transitions = one conditional `UPDATE ... WHERE <expected state> RETURNING` + event insert, in one transaction. Never read-then-write.

## Non-negotiables (security)
- GET `/c/[token]` **never** changes confirmation state (link-preview bots fetch it).
- Compare MACs with `crypto.timingSafeEqual`. Store only hashes of session tokens.
- Cross-tenant access returns 404.
- Never log phone, address, name, tokens, session ids, passwords or raw CSV rows.
- No `dangerouslySetInnerHTML`. Validate every external input with Zod.
- Escape CSV formula characters on export.
- Money is integer paisa. No floating-point arithmetic on money.

## Conventions
- Named exports; no default exports except Next.js pages/layouts.
- Errors: domain functions return discriminated unions (`{ ok: true, ... } | { ok: false, error: 'CODE' }`) for expected failures; throw only for bugs.
- Timestamps UTC in the DB; format in `Asia/Karachi` at the UI edge.
- Next.js APIs change between versions (e.g. async `params`/`cookies()`, `middleware.ts` vs `proxy.ts`). **Check the installed version's actual API; don't assume.**
- Tests sit next to the code (`*.test.ts`) for unit tests; `tests/integration/**` and `tests/e2e/**` for the rest.

## Git
- Small commits, one logical change each, conventional messages (`feat:`, `fix:`, `test:`, `chore:`, `docs:`).
- Work on a feature branch per phase (`phase-2-domain`); don't push or merge without Ahmed's go-ahead.

## Checkpoint report format
```
## Phase N report
Built: …
Files: …
How to verify: (exact commands / clicks)
Tests: (pass counts, coverage for domain)
Deviations from SPEC: … (and why)
Open questions / risks: …
```
