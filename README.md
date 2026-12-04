# RTO Guard

**COD order confirmation and return-risk triage for small Pakistani e-commerce sellers.**

Cash on Delivery is the default in Pakistani e-commerce, and a large share of COD parcels come back (RTO: return to origin) — fake orders, changed minds, bad addresses. The seller pays shipping both ways and earns nothing. RTO Guard lets a seller:

1. **Import** orders from a Shopify export or a simple CSV template, or **add one by hand** (Instagram, WhatsApp and phone orders).
2. See each order **scored for return risk**, with plain-language reasons.
3. Send each customer a **one-tap WhatsApp confirmation link** (`wa.me`, pre-filled; the seller presses send), working through a **send queue** one order at a time, riskiest first, with **follow-up reminders** after 12 hours of silence.
4. Get the customer's **Confirm / Cancel** (plus an optional landmark) back in the dashboard automatically.
5. Mark orders **shipped / delivered / returned**, building a **repeat-refuser list** that feeds future scores.
6. **Export confirmed orders** to book with the courier.
7. Track **confirmation rate, Rs at risk, RTO rate and estimated savings**, plus **insights**: return rate by city, risk level and confirmation, and cancel reasons.

> 📸 _Screenshots / demo GIF: placeholder — run `pnpm db:seed` and log in as `demo@rtoguard.local`._

The send queue, follow-up reminders, manual orders, insights, phone fixing and guided onboarding were added after v1 and go beyond SPEC.md. They need no schema change and no new dependency.

Public pages: the landing page sells from the seller's own pain (a returned parcel, a loss calculator, the fix) with no invented reviews or results, `/privacy` holds the data policy, and `/contact` covers questions, issues and feature requests (email and WhatsApp links only; nothing is stored). Contact details live in `src/lib/ui/contact.ts`. Keep `/privacy` true whenever storage, logging or hosting changes.

The import page explains where to get the order file for Shopify, Instagram/WhatsApp, Excel/Google Sheets and other websites.

Theme: navy and white carry the product, yellow marks attention and opens and closes the landing page, green means confirmed and red means money lost. The colour tokens are in `src/app/globals.css`. The seller side uses Archivo for headlines and text, fetched from Google at build time and self-hosted; the customer page does not load it.

Full specification: [SPEC.md](SPEC.md) · Decisions: [docs/adr](docs/adr)

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    S[Seller dashboard]
    C[Customer phone<br/>/c/token]
  end
  WA[(WhatsApp<br/>wa.me link)]
  subgraph "Next.js app (Node runtime)"
    P[proxy.ts<br/>redirect + cookie refresh only]
    UI[Server Components<br/>+ Server Actions]
    RH[Route handlers<br/>export · template · health]
    subgraph lib
      AUTH[auth/<br/>sessions · argon2id]
      SEC[security/<br/>rate limit · IP hash]
      CONF[confirm/service<br/>token ↔ DB]
      REPO[db/repo/*<br/>storeId-scoped queries<br/>conditional UPDATEs]
      DOM[domain/*  pure TS<br/>scoring · token · phone · city<br/>money · CSV · template]
    end
  end
  DB[(Postgres 16<br/>Neon in prod)]

  S --> P --> UI
  S --> RH
  S -- "Send on WhatsApp" --> WA --> C
  C -- "GET renders only" --> UI
  C -- "POST confirm/cancel" --> UI
  UI --> AUTH & SEC & CONF & REPO
  RH --> AUTH & REPO
  CONF --> REPO
  REPO --> DOM
  CONF --> DOM
  REPO --> DB
  SEC --> DB
  AUTH --> DB
```

**Layering rules** (enforced by convention and review, see [CLAUDE.md](CLAUDE.md)):

| Layer | Path | Rule |
|---|---|---|
| Domain | `src/lib/domain/**` | Pure TypeScript. No I/O, no DB, no clock (`now` is passed in). 100% unit-tested. |
| Repositories | `src/lib/db/repo/**` | The **only** code that queries tenant tables. Every function takes `storeId` first. State changes are one conditional `UPDATE … WHERE <expected state> RETURNING` plus an event insert, in one transaction. |
| Auth / security | `src/lib/auth/**`, `src/lib/security/**` | Sessions, `requireSession()`, rate limiting, IP hashing. |
| App | `src/app/**` | Thin: Zod-validate → `requireSession()` → repo/domain → render or redirect. |

### Key flows

- **Import** (`repo/imports.ts`): parse + validate in memory → one query for existing order ids → one customer upsert → one history aggregate → one recent-orders query → one median query → score in memory → chunked inserts + events + batch row in **one transaction**. No N+1; re-uploads never overwrite.
- **Confirmation link** ([ADR-002](docs/adr/002-hmac-confirmation-tokens.md)): `token = base64url(orderId ‖ HMAC(secret, "confirm:v1:id:nonce"))`. Nothing secret is stored; rotating the per-order nonce revokes the link. GET `/c/[token]` never changes state; Confirm/Cancel are POSTs whose `UPDATE` re-checks `status='sent' AND nonce AND expiry`, so the first decision wins even under concurrent requests.
- **Scoring** ([ADR-003](docs/adr/003-rule-based-scoring.md)): weighted rules, clamped 0–100, low < 30 ≤ medium < 60 ≤ high, versioned `v1`. Marking an order returned rescores the customer's other open orders.

## Local setup

Requirements: Node ≥ 22, pnpm (via `corepack enable pnpm`), Docker.

```bash
pnpm install
cp .env.example .env.local      # then fill CONFIRM_TOKEN_SECRET, IP_HASH_SALT, SEED_DEMO_PASSWORD
docker compose up -d            # dev db :5432, test db :5433
pnpm db:migrate
pnpm db:seed                    # optional: demo@rtoguard.local with ~200 orders
pnpm dev                        # http://localhost:3000  (health: /api/health)
```

Generate a secret: `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"`

To test the customer page on a phone, set `APP_URL` to your LAN address (e.g. `http://192.168.1.20:3000`) or a tunnel URL, restart, and send yourself a link.

### Environment variables

| Name | Required | Notes |
|---|---|---|
| `DATABASE_URL` | ✅ | Postgres URL. Neon: use the **pooled** URL. |
| `DATABASE_PREPARE` | | `false` for Neon pooled (PgBouncer) connections. Default `true`. |
| `APP_URL` | ✅ | Public base URL for confirmation links, no trailing slash. |
| `CONFIRM_TOKEN_SECRET` | ✅ | ≥ 32 random bytes. Rotating it invalidates all outstanding links. |
| `IP_HASH_SALT` | ✅ | ≥ 32 random bytes. Salt for hashing client IPs. |
| `SEED_DEMO_PASSWORD` | seed only | Password for the demo account. |
| `ADMIN_EMAILS` | | Comma-separated emails that can open `/admin` (account list and order counts, no order or customer details). Sign up with the email first. Empty = no admin. |
| `LOG_LEVEL` | | `trace`…`error`, `silent`. Default `info`. |

The app validates these with Zod at startup and refuses to run if any is missing or too short.

## Tests

```bash
pnpm lint && pnpm typecheck
pnpm test:unit                  # domain unit tests
pnpm test:unit:coverage         # enforces >= 90% line coverage on src/lib/domain (currently 100%)
pnpm test:int                   # integration tests against the real test Postgres (.env.test)
pnpm test:e2e                   # Playwright: happy path, seller flows, seller tools at phone size (starts/reuses `pnpm dev`)
PW_CHANNEL=msedge pnpm test:e2e # use the installed Edge instead of downloading Chromium
```

`.env.test` mirrors `.env.example` but points `DATABASE_URL` at `localhost:5433/rto_guard_test` with `LOG_LEVEL=silent`. The integration setup drops and re-migrates that database, and refuses to run against any URL that isn't the test DB.

Integration tests cover: import counts for both samples, duplicate re-upload, never overwriting a confirmed order, history across batches, within-batch duplicate phones, **concurrent confirm + cancel (exactly one wins, one event)**, idempotent double confirm, GET never changing state, expired/tampered/revoked links, **tenant isolation** (read/update/export), cancelled-can't-ship, return → rescore, metrics against hand-calculated values, and login/signup rate limits.

CI (`.github/workflows/ci.yml`): install → lint → typecheck → unit (+coverage) → integration (Postgres service) → build.

## Deploy (Vercel + Neon)

1. Create a Neon project; copy the **pooled** connection string.
2. Migrations run as a build step (`vercel.json` → `pnpm db:migrate:deploy`), on **production** deployments only and never at app start. A failed migration fails the build, so the previous version stays live. Give preview deployments their own database.
3. Create a Vercel project from the repo; set the env vars above (`DATABASE_PREPARE=false`, `APP_URL=https://<your-domain>`).
4. Deploy, then open `/api/health`.

## Security notes

- **Passwords:** argon2id (m = 19 MiB, t = 2, p = 1). Login always runs a verify (dummy hash for unknown emails) and always says "Invalid email or password".
- **Sessions:** 32-byte random token in an `HttpOnly; SameSite=Lax; Secure` (prod) cookie; only its SHA-256 is stored. 30 days, sliding renewal under 15 days. Logout deletes the row.
- **Authorization:** every page, action and route handler calls `requireSession()`/`getSession()`; the proxy is only a convenience redirect. Repositories filter by `storeId`; another store's order id returns **404**.
- **Confirmation links:** HMAC with constant-time compare, revocable nonce, expiry, one generic error page, GET is read-only, `Cache-Control: no-store`, `Referrer-Policy: no-referrer`, `X-Robots-Tag: noindex`.
- **Rate limits** (Postgres, atomic upsert): login 5/min per IP and per email, signup 3/h per IP, `/c/*` 30/min per IP, import 10/h per store. IPs and emails are hashed before use as keys.
- **Input/output:** Zod on every action, form, CSV row, query param and env var. No `dangerouslySetInnerHTML`. Customer notes are stripped of control/bidi characters and capped at 200 chars. CSV export escapes formula prefixes (`= + - @ \t \r`).
- **Headers:** CSP (`default-src 'self'`, `frame-ancestors 'none'`, `form-action 'self'`…), `nosniff`, `Permissions-Policy`, HSTS in production, `no-store` on dashboard and `/c/*`.
- **Review:** item-by-item check against the spec in [docs/security-review.md](docs/security-review.md).
- **Logging:** pino JSON with `requestId`, `event`, `storeId`, `durationMs`; bound values are stripped from database errors (`db/safe-errors.ts`); never names, phones, addresses, tokens, session ids or CSV rows (plus a redact list as a safety net). Dev request logs skip `/c/*`.
- **Money:** integer paisa end to end; amounts are parsed from strings without floats.

## Known limitations

- **No password reset** (no email sending in v1).
- **`/c/[token]` page weight:** the HTML is ~5 KB, but the Next.js App Router ships ~180 KB (gzip) of framework JS on every page, above the 100 KB target. The page works without JS. Fix option: serve `/c` from a route handler as static HTML with plain form POSTs.
- **CSP uses `'unsafe-inline'`** for scripts (Next.js bootstrap). Tighten with per-request nonces.
- **Rotating `CONFIRM_TOKEN_SECRET`** invalidates every outstanding link (no key id in tokens).
- **`link_first_viewed_at`** is unreliable: WhatsApp's link preview fetches the URL.
- **Platform access logs** (e.g. Vercel) record request paths, which include confirmation tokens. Tokens expire (default 72 h) and are revocable.
- **One user per store**; no roles.
- **Only invalid phone numbers can be edited**, and only before anything is sent. Valid numbers are fixed because they identify the customer's history.
- **Follow-ups are not automatic:** the seller still presses send in WhatsApp for each reminder.

### What breaks at 10× / 100×

- Imports above ~2k rows exceed serverless time limits → background job queue (worker + queue table, Vercel Queues or Inngest).
- Aggregated customer history gets slow → transactional counters or a materialized view.
- Postgres rate-limit writes become hot → Redis/Upstash.
- Offset pagination degrades → keyset pagination on `(created_at, id)`.
- Single-user stores → memberships and roles.

## Roadmap

1. WhatsApp Cloud API: automated sends, delivery/read receipts, button replies.
2. Courier integrations (booking + status webhooks) → automatic delivered/returned and COD cash reconciliation.
3. Shopify app with order webhooks.
4. Opt-in cross-store refuser network (privacy-preserving hashed phones).
5. Learned risk model trained on accumulated outcomes, compared against `v1`.
