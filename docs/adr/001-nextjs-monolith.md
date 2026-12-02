# ADR-001: Next.js monolith on Vercel + Neon

**Status:** Accepted · 2026-12-02

## Context
One engineer, a 4–8 hour build budget, and a product that is mostly CRUD plus one public page. We need auth, server-rendered pages, form handling and a Postgres database, deployed somewhere free.

## Decision
A single Next.js (App Router, Node runtime) app deployed to Vercel, with Postgres on Neon. Server Components render pages; Server Actions handle mutations; route handlers only where a raw HTTP response is needed (CSV export, template download, health).

Business rules live outside the framework:
- `src/lib/domain/**` — pure TypeScript (scoring, tokens, phone/city, money, CSV parsing). No I/O, no clock.
- `src/lib/db/repo/**` — the only code that queries tenant tables; every function takes `storeId` first.
- `src/app/**` — thin: validate (Zod) → `requireSession()` → repo/domain → render/redirect.

## Consequences
- One deployable, one language, fast iteration.
- The domain layer can move to a separate service (or a background worker for big imports) without rewriting rules.
- Serverless limits apply: imports above ~2k rows need a job queue (see README "What breaks at scale").
- `cacheComponents` (Next 16 default) is turned off: every page is per-user or per-token, so prerendering brings no benefit and adds Suspense constraints.
