# RTO Guard — MVP Specification

> COD order confirmation and return-risk triage for small Pakistani e-commerce sellers.
> Owner: Ahmed Ali · Spec version: 1.0 · Date: 2026-12-02 · Build budget: 4–8 hours

---

## 0. How to use this spec (for the coding agent)

1. Read this whole file and `CLAUDE.md` before writing any code.
2. Build in the **phases in §12, in order**. Each phase ends with acceptance criteria. Do not start the next phase until the current one passes (tests green, `pnpm typecheck` and `pnpm lint` clean).
3. At every **🛑 CHECKPOINT**, stop and report: what you built, files changed, how to verify it, any deviations from this spec, and open questions. Wait for Ahmed's approval.
4. If this spec is ambiguous or seems wrong, **ask. Don't invent.** If a library API differs from what this spec assumes, follow the installed version's real API and note the deviation.
5. Never add a dependency that isn't listed in §4 without asking.

---

## 1. Problem

Cash on Delivery is the default payment method in Pakistani e-commerce. A large share of COD parcels come back as **RTO (return to origin)**: fake or prank orders, impulse buyers who change their minds, bad addresses, unreachable customers. The seller pays courier fees both ways and earns nothing.

Today, small sellers (Instagram and Shopify stores doing roughly 50–2,000 orders a month) handle this by hand. Someone copies each order into WhatsApp, asks "please confirm", tracks replies in their head or a spreadsheet, and ships whatever looks fine. Nothing is measured, risky orders aren't flagged, and repeat refusers keep getting parcels.

## 2. Solution (MVP scope)

A web app where a seller:

1. **Imports** orders from a CSV (Shopify export or a simple template).
2. Sees each order **scored for return risk**, with plain-language reasons.
3. Sends each customer a **one-tap confirmation link over WhatsApp** (a `wa.me` link with the message pre-filled; the seller presses send).
4. Gets the customer's decision (**Confirm / Cancel**, plus an optional address landmark) back in the dashboard automatically.
5. Marks orders **shipped / delivered / returned**, which builds per-customer history and a **repeat-refuser list** that feeds future scores.
6. **Exports confirmed orders** as CSV to book with their courier.
7. Sees **metrics**: confirmation rate, rupees at risk, RTO rate, estimated money saved.

### Explicitly out of scope (v1)
- WhatsApp Cloud API / automated sending (needs Meta business verification and approved templates; see ADR-004)
- Courier API integrations (TCS, Leopards, PostEx, Trax, etc.)
- Shopify app / webhooks (CSV import only)
- Payments, billing, cash reconciliation
- ML/LLM-based scoring
- Multiple users per store, roles, teams
- Email sending (password reset is out of scope; document it as a known gap)

## 3. Users

| Persona | Needs |
|---|---|
| **Seller** (store owner or ops person) | Fast import, clear risk flags, one-click WhatsApp sends, an honest list of what to ship |
| **Customer** (end buyer, on a phone, often low bandwidth, Roman Urdu/English) | Open the link, see their order, tap Confirm or Cancel, done. No login, no app install |

---

## 4. Tech stack (fixed)

| Concern | Choice | Notes |
|---|---|---|
| Language | TypeScript, `strict: true`, `noUncheckedIndexedAccess: true` | |
| Framework | Next.js (latest stable), App Router, Node.js runtime | Server Components + Server Actions; route handlers only where needed |
| Package manager | pnpm | |
| DB | PostgreSQL 16 (local: Docker; prod: Neon) | |
| ORM / migrations | Drizzle ORM + drizzle-kit | Driver: `postgres` (postgres.js). With a Neon **pooled** URL set `prepare: false` |
| Validation | Zod | All external input: forms, CSV rows, env vars, route params |
| Phone parsing | `libphonenumber-js` (use the `/max` metadata build so number type detection works) | |
| CSV | `papaparse` | |
| Password hashing | `@node-rs/argon2` (argon2id) | |
| UI | Tailwind CSS + shadcn/ui | |
| Logging | `pino` (JSON) | |
| Unit/integration tests | Vitest | Integration tests run against real Postgres (docker compose), not mocks |
| E2E | Playwright | One happy-path test |
| Deploy | Vercel + Neon | |

No other runtime dependencies without asking. (Small dev-only tooling, e.g. `tsx` or `dotenv-cli`, is fine; list it in the checkpoint report.)

---

## 5. Domain model

### 5.1 Entities

```
Store 1───* User
Store 1───* Customer      (unique per store by phone_e164)
Store 1───* ImportBatch
Store 1───* Order *───1 Customer (nullable: invalid phone ⇒ no customer)
Order 1───* OrderEvent    (append-only audit trail)
Session *───1 User
RateLimit                 (standalone)
```

### 5.2 Tables (Drizzle, Postgres)

All PKs are `uuid` with `defaultRandom()`. All timestamps are `timestamptz` in UTC; display in `Asia/Karachi`. Every tenant-owned table has `store_id uuid not null references stores(id) on delete cascade`.

**stores**
| column | type | notes |
|---|---|---|
| id | uuid pk | |
| name | text not null | shown to customers |
| message_template | text not null | default in §8.3 |
| confirm_link_ttl_hours | int not null default 72 | check 1–720 |
| avg_shipping_cost_rs | int not null default 250 | per direction, used for the "saved" estimate |
| created_at, updated_at | timestamptz | |

**users**
| column | type | notes |
|---|---|---|
| id | uuid pk | |
| store_id | uuid fk | MVP: one user per store |
| email | text not null | stored lowercased + trimmed; **unique index** |
| password_hash | text not null | argon2id |
| created_at | timestamptz | |

**sessions**
| column | type | notes |
|---|---|---|
| id | text pk | **SHA-256 hex of the session token**, never the raw token |
| user_id | uuid fk on delete cascade | |
| expires_at | timestamptz not null | |
| created_at | timestamptz | |

**customers**
| column | type | notes |
|---|---|---|
| id | uuid pk | |
| store_id | uuid fk | |
| phone_e164 | text not null | e.g. `+923001234567` |
| last_name_seen | text | latest name from an order |
| created_at, updated_at | timestamptz | |
| | | **unique (store_id, phone_e164)** |

Customer history counts (delivered / returned / cancelled) are **computed by aggregate query**, not stored as counters. That avoids counters drifting out of sync. Revisit at scale (§14).

**import_batches**
| column | type | notes |
|---|---|---|
| id | uuid pk | |
| store_id | uuid fk | |
| filename | text not null | |
| format | enum `shopify` \| `generic` | |
| total_rows | int, accepted_count int, duplicate_count int, rejected_count int | |
| errors | jsonb not null default `[]` | `[{row: number, externalOrderId?: string, messages: string[]}]`, capped at 500 entries |
| created_by | uuid fk users | |
| created_at | timestamptz | |

**orders**
| column | type | notes |
|---|---|---|
| id | uuid pk | |
| store_id | uuid fk | |
| customer_id | uuid fk nullable | null when the phone is invalid |
| import_batch_id | uuid fk nullable | |
| external_order_id | text not null | seller's order number, e.g. `#1042` |
| customer_name | text not null | |
| phone_raw | text not null | exactly as imported |
| phone_e164 | text nullable | null if invalid |
| address | text not null | |
| city | text not null | as imported |
| city_normalized | text nullable | lowercased, trimmed, aliases resolved (§7.4) |
| cod_amount_paisa | bigint not null | integer minor units; check ≥ 0 |
| items_summary | text not null default '' | e.g. "Black Hoodie (L) ×1, Cap ×2" |
| order_placed_at | timestamptz nullable | |
| confirmation_status | enum `unsent` \| `sent` \| `confirmed` \| `cancelled` | see §6.1 |
| confirmation_source | enum `customer_link` \| `seller_manual` nullable | |
| fulfillment_status | enum `pending` \| `shipped` \| `delivered` \| `returned` | see §6.2 |
| risk_score | int not null | 0–100 |
| risk_level | enum `low` \| `medium` \| `high` | |
| risk_reasons | jsonb not null | `RiskReason[]` (§7) |
| scoring_version | text not null | e.g. `v1` |
| scored_at | timestamptz not null | |
| link_nonce | text nullable | base64url random 16 bytes; rotating it revokes the link (§8) |
| link_expires_at | timestamptz nullable | |
| link_first_viewed_at | timestamptz nullable | unreliable (WhatsApp link previews hit GET); informational only |
| customer_note | text nullable | landmark / address note from the customer, max 200 chars |
| cancel_reason | text nullable | enum-like string (§8.4) |
| decided_at | timestamptz nullable | when confirmed/cancelled |
| shipped_at, delivered_at, returned_at | timestamptz nullable | |
| created_at, updated_at | timestamptz | |
| | | **unique (store_id, external_order_id)** |

Indexes on `orders`:
- `(store_id, created_at desc)`: default list
- `(store_id, confirmation_status)`
- `(store_id, risk_level)`
- `(store_id, customer_id)`: history lookups
- `(store_id, phone_e164, created_at)`: duplicate detection

**order_events** (append-only, never updated or deleted by app code)
| column | type | notes |
|---|---|---|
| id | uuid pk | |
| store_id | uuid fk | |
| order_id | uuid fk on delete cascade | |
| type | enum: `imported`, `scored`, `link_generated`, `link_viewed`, `confirmed`, `cancelled`, `seller_confirmed`, `seller_cancelled`, `shipped`, `delivered`, `returned`, `rescored` | |
| actor | enum `seller` \| `customer` \| `system` | |
| actor_user_id | uuid nullable | |
| metadata | jsonb not null default `{}` | **no raw phone/address** |
| created_at | timestamptz | |
| | | index `(order_id, created_at)` |

**rate_limits**
| column | type | notes |
|---|---|---|
| key | text | e.g. `login:ip:1.2.3.4` |
| window_start | timestamptz | |
| count | int not null | |
| | | **pk (key, window_start)** |

---

## 6. State machines

### 6.1 Confirmation status

```
unsent ──(seller generates/sends link)──▶ sent
sent   ──(customer confirms)────────────▶ confirmed   [source=customer_link]
sent   ──(customer cancels)─────────────▶ cancelled   [source=customer_link]
unsent|sent ──(seller marks confirmed)──▶ confirmed   [source=seller_manual]
unsent|sent ──(seller cancels)──────────▶ cancelled   [source=seller_manual]
confirmed ──(seller cancels)────────────▶ cancelled   [source=seller_manual]  (allowed only if fulfillment=pending)
```

- **"Expired" is derived, not stored**: `status = 'sent' AND link_expires_at < now()`. The UI shows it as "Link expired". The seller can resend, which rotates the nonce, resets the expiry and keeps status `sent`.
- **The first customer decision wins.** Once `confirmed` or `cancelled`, the customer link can't change it. Only the seller can.
- Each transition must be one **conditional UPDATE** (`... WHERE id = $1 AND store_id = $2 AND confirmation_status IN (...) RETURNING *`) inside a transaction that also inserts the `order_events` row. Zero rows updated means the transition is invalid or lost a race: re-read and return the current state. Never read-then-write without a condition.

### 6.2 Fulfillment status (seller only)

```
pending ──▶ shipped ──▶ delivered
                  └───▶ returned
```
- Can't ship an order whose confirmation status is `cancelled` (blocked, with a clear error).
- Shipping an `unsent`/`sent` (unconfirmed) order is allowed, but the UI must show a warning confirm dialog.
- `delivered` and `returned` are terminal in v1.
- Marking `returned` triggers a **rescore of that customer's other open orders** (fulfillment `pending`, confirmation not `cancelled`), with a `rescored` event.

---

## 7. Risk scoring v1

A **pure, deterministic function** in `src/lib/domain/scoring.ts` with no I/O, no `Date.now()` (take `now` as input) and no DB access.

```ts
type RiskReason = { code: RiskCode; points: number; message: string };
type RiskResult = { score: number; level: 'low'|'medium'|'high'; reasons: RiskReason[]; version: 'v1' };

function scoreOrder(input: {
  order: { customerName: string; phoneE164: string | null; address: string;
           cityNormalized: string | null; codAmountPaisa: number; };
  history: { delivered: number; returned: number; cancelled: number; };   // this customer, this store, excluding this order
  recentOpenOrdersSamePhone: number;  // other non-cancelled orders, same phone, placed within 24h of this one (incl. same import batch)
  storeMedianCodPaisa: number | null; // median of last 90 days; null if < 20 orders
  now: Date;
}): RiskResult
```

### 7.1 Signals (weights live in one exported `const WEIGHTS` object)

| Code | Condition | Points |
|---|---|---|
| `INVALID_PHONE` | `phoneE164` is null (not a valid PK mobile) | +40 |
| `PRIOR_RETURNS_1` | history.returned == 1 | +30 |
| `PRIOR_RETURNS_2PLUS` | history.returned ≥ 2 (replaces the rule above) | +50 |
| `PRIOR_CANCELS` | history.cancelled ≥ 1 | +15 |
| `DUPLICATE_RECENT` | recentOpenOrdersSamePhone ≥ 1 | +20 |
| `ADDRESS_TOO_SHORT` | trimmed address < 15 chars or < 3 words | +20 |
| `ADDRESS_NO_LOCATOR` | no digit and none of: `house, h#, h no, street, st, gali, block, sector, phase, mohalla, mohallah, colony, town, plot, flat, apartment, near, opposite, opp, road, rd, chowk, #` (case-insensitive, word-boundary) | +10 |
| `UNKNOWN_CITY` | cityNormalized is null or not in the known city list (§7.4) | +10 |
| `HIGH_VALUE` | storeMedian present and amount > 2.5 × median; **else** amount > Rs 10,000 | +15 |
| `SUSPICIOUS_NAME` | trimmed name < 3 chars, contains digits, or matches `/^(test|abc|xyz|asdf|qwe|aaa+)$/i` | +15 |
| `NEW_CUSTOMER` | delivered == 0 and returned == 0 | +5 |
| `TRUSTED_CUSTOMER` | delivered ≥ 1 and returned == 0 | −25 |

- Score = sum, **clamped to 0–100**.
- Level: `low` < 30 ≤ `medium` < 60 ≤ `high`.
- Messages are short plain English for sellers, e.g. "Customer returned 2 previous orders", "Address has no house/street/landmark".
- Reasons are sorted by points, highest first. Negative-point reasons are included so the seller sees why a score is low.

### 7.2 Why rules, not ML (goes in ADR-003)
There's no labeled data on day one. Rules can be explained to sellers, tested deterministically, and tuned. Each order keeps its `scoring_version`, so a future model can be compared against v1 on the same orders.

### 7.3 Phone normalization (`src/lib/domain/phone.ts`)
- `normalizePkMobile(raw: string): { e164: string } | { error: 'EMPTY'|'INVALID'|'NOT_MOBILE' }`
- Parse with default country `PK`. Accept `03001234567`, `0300-1234567`, `+92 300 1234567`, `923001234567`, `0092 300 1234567`, and numbers with spaces/dashes/brackets.
- Must be valid **and** of type `MOBILE`. Landlines are rejected (`NOT_MOBILE`); they can't receive WhatsApp in this flow.
- `toWaMeDigits(e164)` → `923001234567` (no `+`).

### 7.4 City normalization (`src/lib/domain/city.ts`)
- Lowercase, trim, collapse whitespace, strip trailing punctuation.
- Aliases → canonical: `khi→karachi`, `lhr→lahore`, `isb→islamabad`, `rwp|pindi→rawalpindi`, `fsd|lyallpur→faisalabad`, `mux→multan`, `pesh→peshawar`, `wah|wah cantonment→wah cantt`.
- Known list: at least the 40 largest Pakistani cities (Karachi, Lahore, Faisalabad, Rawalpindi, Gujranwala, Peshawar, Multan, Hyderabad, Islamabad, Quetta, Bahawalpur, Sargodha, Sialkot, Sukkur, Larkana, Sheikhupura, Rahim Yar Khan, Jhang, Dera Ghazi Khan, Gujrat, Sahiwal, Wah Cantt, Mardan, Kasur, Okara, Mingora, Nawabshah, Chiniot, Kotri, Kamoke, Hafizabad, Sadiqabad, Mirpur Khas, Burewala, Kohat, Khanewal, Dera Ismail Khan, Turbat, Muzaffargarh, Abbottabad, Mandi Bahauddin, Jhelum, Attock, Chakwal, Mirpur, Muzaffarabad, Gilgit). Unknown cities aren't rejected; they only add the `UNKNOWN_CITY` signal.

---

## 8. Confirmation link (security-critical)

### 8.1 Token design: HMAC, reproducible, revocable (ADR-002)
- On first link generation, set `orders.link_nonce = base64url(randomBytes(16))` and `link_expires_at = now + store.confirm_link_ttl_hours`.
- `token = base64url( orderIdBytes(16) ‖ HMAC-SHA256(CONFIRM_TOKEN_SECRET, "confirm:v1:" + orderId + ":" + link_nonce) )`, giving 48 bytes → 64 base64url chars.
- **Verify**: decode → check length is exactly 48 → take the order id → load the order (no store scoping is possible here, since the token *is* the authorization) → if `link_nonce` is null, invalid → recompute the MAC → compare with `crypto.timingSafeEqual` → then check expiry.
- **Resend** (same link): recompute from the stored nonce, so the token is reproducible with no raw token stored.
- **Regenerate** (revoke the old link): rotate `link_nonce` and reset the expiry.
- All verification failures return the same generic "This link is invalid or has expired" page. Don't reveal which check failed. Log the reason server-side.
- `CONFIRM_TOKEN_SECRET` must be ≥ 32 random bytes (validated at startup). Rotating it invalidates every outstanding link; this is a known, accepted v1 limitation.

### 8.2 Public page `/c/[token]`
- **GET renders only. It must never change confirmation state.** WhatsApp and other link-preview bots fetch GET URLs; a GET that confirmed would auto-confirm every order.
- GET may set `link_first_viewed_at` if null (best-effort, one conditional update) and insert one `link_viewed` event. It must not fail the page if this write fails.
- Page shows: store name, order number, items summary, amount (`Rs 2,499`), city, **full address** (so the customer can catch mistakes), phone masked to the last 4 digits (`•••• 4567`).
- Actions are **POST via Server Action** with the token re-verified server-side:
  - **Confirm**: optional "Landmark / address note" (max 200 chars, trimmed, control characters stripped).
  - **Cancel**: optional reason radio (§8.4).
- After a decision, show a result page. If the order was already decided:
  - Same decision again → show the same success page (idempotent).
  - Different decision → "This order is already {confirmed/cancelled}. To change it, contact {store name}."
- Copy is bilingual: English plus Roman Urdu, e.g. "Confirm order / Order confirm karein".
- Headers for `/c/*`: `Cache-Control: no-store`, `Referrer-Policy: no-referrer`, `X-Robots-Tag: noindex, nofollow`.
- Mobile-first, works at 360px width, no client JS needed for the core flow (progressive enhancement), page weight under 100 KB excluding fonts.
- Rate limit: 30 requests/min per IP for GET and POST combined (§10.4).

### 8.3 WhatsApp message (wa.me)
Default `stores.message_template`:
```
Assalam o Alaikum {customer_name}! 🙏
{store_name} se aap ka order {order_id} (Rs {amount}, Cash on Delivery) receive hua hai.
Please is link par confirm karein taake hum dispatch kar sakein:
{link}
Shukriya!
```
- Placeholders: `{customer_name}`, `{store_name}`, `{order_id}`, `{amount}`, `{link}`. Unknown placeholders are left untouched. `{link}` is **required**: settings validation rejects a template without it.
- The template renderer is a pure function. Values are inserted as-is; no template-engine evaluation of any kind.
- `waMeUrl = "https://wa.me/" + toWaMeDigits(e164) + "?text=" + encodeURIComponent(message)`.
- Orders with `phone_e164 = null` get no WhatsApp button (show "Invalid phone. Call or fix manually.").

**Flow in the dashboard:** the "Send on WhatsApp" button calls a server action that (1) generates the nonce if missing (or reuses it if the link is still valid), (2) sets status `unsent→sent` (conditional), (3) records `link_generated`, and (4) returns the wa.me URL, which the client opens in a new tab. There's also a "Copy link" action and a "Regenerate link" action (rotates the nonce, with a confirm dialog).

### 8.4 Cancel reasons
`ordered_by_mistake`, `found_cheaper`, `delivery_too_slow`, `did_not_place_order`, `other`. `did_not_place_order` is shown in the seller UI as a red "Customer says they didn't place this order" badge.

---

## 9. CSV import

### 9.1 Formats
**Generic template** (downloadable from the import page as `rto-guard-template.csv`):
`order_id,customer_name,phone,address,city,cod_amount,items,order_date`
- `cod_amount`: number, may contain commas or `Rs`. Parse to paisa exactly; no float math (parse the string into integer rupees and paisa).
- `order_date`: optional; accept ISO 8601 and `DD/MM/YYYY`; if missing, null.

**Shopify order export** (auto-detected by the presence of `Name`, `Financial Status` and `Lineitem name` headers):
- Shopify writes **one row per line item**. Rows sharing the same `Name` are one order. The first row holds the customer fields; later rows mostly hold the line item only. Group by `Name`.
- Mapping: `Name`→external_order_id; `Shipping Name` (fallback `Billing Name`)→customer_name; `Shipping Phone` → `Phone` → `Billing Phone` (first non-empty)→phone; `Shipping Address1` + `, ` + `Shipping Address2` (if present)→address; `Shipping City`→city; `Total`→cod_amount; `Lineitem name` + ` ×` + `Lineitem quantity` across the group (joined with `, `)→items_summary; `Created at`→order_placed_at.
- **COD filter**: include only orders whose `Payment Method` contains "Cash on Delivery" or "COD" (case-insensitive). If that column is absent, include orders with `Financial Status` = `pending`. Count skipped non-COD orders in the summary (not as errors).

### 9.2 Rules
- Max file size **5 MB**; max **2,000 orders** per import. Reject larger files with a clear message.
- Accept UTF-8 (strip a BOM if present). Trim all cells.
- Validate each row/order with Zod. **Invalid rows don't fail the batch**: collect `{row, externalOrderId, messages[]}` and continue.
- An invalid phone is **not** a rejection. Import the order with `phone_e164 = null` (it scores `INVALID_PHONE`). Missing `order_id`, `customer_name`, `address`, `city` or `cod_amount`, or a negative or non-numeric amount, **is** a rejection.
- **Idempotent re-upload**: an existing `(store_id, external_order_id)` is skipped and counted as a duplicate. **Never overwrite** an existing order (it may already be confirmed). Duplicates within one file: first wins, the rest count as duplicates.

### 9.3 Algorithm (no N+1 queries)
1. Parse and validate all rows in memory → candidate orders.
2. One query: existing `external_order_id`s for this store among the candidates → mark duplicates.
3. Upsert customers for all valid phones in one statement (`INSERT ... ON CONFLICT (store_id, phone_e164) DO UPDATE SET last_name_seen = EXCLUDED.last_name_seen, updated_at = now() RETURNING id, phone_e164`).
4. One aggregate query: history (delivered/returned/cancelled) for all those customer ids.
5. One query: recent open orders per phone (last 24h) already in the DB; plus count same-phone orders **within this batch**.
6. One query: store median COD over the last 90 days (`percentile_cont(0.5)`), or null if fewer than 20 orders.
7. Score each order in memory.
8. Insert orders + `imported` and `scored` events + finalize the `import_batches` row, **in one transaction**. Insert in chunks of 500.
- Target: 2,000 orders imported in under 10 s on Neon free tier.

### 9.4 Result screen
Shows total / imported / duplicates / non-COD skipped / rejected counts, a table of rejected rows with reasons (first 500), and a link "View imported orders" (orders list filtered by this batch).

### 9.5 Export confirmed orders
`GET /dashboard/export?status=confirmed&fulfillment=pending` → CSV download:
`order_id,customer_name,phone,address,landmark_note,city,cod_amount,items`
- **CSV formula-injection protection**: prefix any cell starting with `=`, `+`, `-`, `@`, tab or carriage return with a single quote `'`.
- Auth required; store-scoped; `Content-Disposition: attachment`.

---

## 10. Security requirements

### 10.1 Authentication
- Sign up: store name, email, password (min 10 chars, max 128; check against a small local list of the most common passwords). Creates store + user in one transaction.
- Passwords: argon2id via `@node-rs/argon2` (memoryCost ≥ 19456 KiB, timeCost ≥ 2, parallelism 1, per OWASP guidance).
- Sessions: token = 32 random bytes, base64url. DB stores `sha256(token)`. Cookie `rg_session`: `HttpOnly; Secure` (in prod); `SameSite=Lax; Path=/`; Max-Age 30 days. Sliding renewal: if under 15 days remain, extend to 30 days.
- Login errors are always the generic "Invalid email or password". Run an argon2 verify even when the user doesn't exist (against a dummy hash) so response timing doesn't reveal which emails are registered.
- Logout deletes the session row and clears the cookie.
- Every dashboard page, server action and route handler calls `requireSession()`, which returns `{ userId, storeId }` or redirects / returns 401. **Don't rely on middleware/proxy alone for auth**; checking there is optional and only for redirects.

### 10.2 Tenant isolation
- **Every** query on tenant tables includes `store_id = session.storeId`. Implement this through a repository layer (`src/lib/db/repo/*.ts`) whose functions take `storeId` as the first parameter. Route handlers and actions never build raw queries.
- An order id from the URL that belongs to another store must return **404**, not 403.
- Integration test required: user from store A can't read, update or export store B's orders (§11).

### 10.3 Input & output
- Zod-validate every server action input, form, CSV row, query param and env var.
- React escapes output by default. Never use `dangerouslySetInnerHTML`.
- Customer note: strip control characters, max 200 chars.

### 10.4 Rate limiting (Postgres-backed fixed window, `src/lib/security/rate-limit.ts`)
- `INSERT ... ON CONFLICT (key, window_start) DO UPDATE SET count = rate_limits.count + 1 RETURNING count`, done atomically in one statement.
- Limits: login 5/min per IP and 5/min per email; signup 3/hour per IP; `/c/*` 30/min per IP; import 10/hour per store.
- Client IP: on Vercel use the first entry of `x-forwarded-for`; locally fall back to `127.0.0.1`. Hash IPs (SHA-256 with a server-side salt) before using them as keys.
- Exceeded → 429 / friendly message. Old windows cleaned up opportunistically (delete windows older than 1 day, about 1% of calls).

### 10.5 Headers (set in `next.config` `headers()`)
- `Content-Security-Policy`: `default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'`. Tighten with nonces later if time allows, and note it in the README.
- `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin` (overridden to `no-referrer` on `/c/*`), `Permissions-Policy: camera=(), microphone=(), geolocation=()`, `Strict-Transport-Security: max-age=63072000; includeSubDomains` (prod only).
- Dashboard and `/c/*` responses: `Cache-Control: no-store`.

### 10.6 Secrets & server boundaries
- `src/lib/env.ts` validates env with Zod at import; the app fails fast on startup if anything is missing or weak.
- Files touching the DB, secrets, or crypto start with `import 'server-only'`.
- `.env*` in `.gitignore`; commit `.env.example` only.

### 10.7 Logging & privacy
- pino JSON logs with `requestId`, `storeId`, `event`, `durationMs`.
- **Never log** raw phone numbers, addresses, names, tokens, session ids, passwords or full CSV rows. Use `maskPhone()` (last 4 digits) when needed.
- Errors: log the full error server-side; show users a generic message plus a short `errorId`.

---

## 11. Testing requirements

**Unit (Vitest, pure functions; must reach ≥ 90% line coverage for `src/lib/domain/**`):**
- `phone.ts`: all accepted formats from §7.3 → same E.164; landline rejected; garbage rejected; empty rejected.
- `scoring.ts`: one test per signal; clamping at 0 and 100; level boundaries 29/30/59/60; `PRIOR_RETURNS_2PLUS` replaces `_1`; trusted customer lowers the score; reasons sorted.
- `token.ts`: round-trip; tampered MAC fails; wrong length fails; rotated nonce invalidates; expired fails; non-base64 input fails without throwing.
- `csv/shopify.ts`: multi-line-item grouping; COD filtering; phone fallback order; address1+address2 join.
- `csv/generic.ts`: amount parsing (`"Rs 2,499"`, `"2499.50"`, `"-5"` rejected); BOM stripping; date formats.
- `template.ts`: placeholder substitution; unknown placeholders untouched; missing `{link}` rejected by the settings validator.
- `csv/export.ts`: formula-injection escaping.

**Integration (Vitest + real Postgres from docker compose; separate test DB, migrated fresh, truncated between tests):**
- Import: duplicates skipped on re-upload; existing confirmed order untouched; history-based scoring works across two batches; within-batch duplicate phone triggers `DUPLICATE_RECENT`.
- Confirmation concurrency: fire confirm and cancel for the same order **concurrently** (`Promise.all`) → exactly one succeeds, the final state is consistent, and exactly one decision event exists.
- Idempotency: confirm twice → second call returns "already confirmed", one event.
- GET `/c/[token]` handler/loader does not change `confirmation_status`.
- Tenant isolation: store B can't fetch, update, or export store A's order (404 / empty).
- Marking returned triggers a rescore of the customer's other open orders.
- Rate limiter: 6th login attempt within a minute is blocked.

**E2E (Playwright, one spec):** sign up → import `samples/generic_orders.csv` → open an order → "Copy link" → visit link → add landmark → confirm → back in dashboard the order shows "Confirmed" with the landmark → export CSV contains it.

---

## 12. Build phases (in order, with checkpoints)

> **Time budget.** Phases 0–5 = the core MVP (target ≈ 4–5 h). Phases 6–8 = hardening and ship (≈ 2–3 h). If time runs out, cut from Phase 7's E2E first, never from Phase 6 security.

### Phase 0: Scaffold (≈ 30 min)
- Next.js (latest stable, App Router, TS strict, Tailwind, ESLint), pnpm, shadcn/ui init.
- `docker-compose.yml`: postgres:16 for dev (port 5432) and test (port 5433) databases.
- Drizzle config, `src/lib/env.ts`, `src/lib/logger.ts`, `.env.example`, `README.md` stub.
- Scripts: `dev`, `build`, `start`, `lint`, `typecheck`, `test`, `test:unit`, `test:int`, `test:e2e`, `db:generate`, `db:migrate`, `db:seed`.
- `/api/health` returns `{status:"ok"}` after a `select 1`.
- ✅ Accept: `pnpm dev` runs; `/api/health` is OK against local Postgres; `pnpm typecheck && pnpm lint` are clean.

### Phase 1: Schema + auth (≈ 60 min)
- All tables from §5 with migrations.
- Signup, login, logout, `requireSession()`, sessions, rate limiter (§10.4) applied to auth.
- Minimal dashboard shell (nav: Orders, Import, Customers, Settings, Logout).
- ✅ Accept: sign up, log out, log in works; bad login shows a generic error; 6th attempt is rate-limited; session cookie has the correct flags.

### Phase 2: Domain core, pure and tested (≈ 60 min)
- `phone.ts`, `city.ts`, `scoring.ts`, `token.ts`, `template.ts`, `money.ts` (paisa parsing/formatting) with full unit tests (§11).
- ✅ Accept: unit tests green, ≥ 90% coverage on `src/lib/domain`.
- 🛑 **CHECKPOINT A: Ahmed reviews `scoring.ts` and `token.ts` line by line and must be able to explain them before Phase 3.** Report: the design of each, which test covers which rule, and anything you weren't sure about.

### Phase 3: CSV import (≈ 60 min)
- `samples/generic_orders.csv` (≥ 25 rows including: 3 invalid phones, 1 landline, 2 same-phone orders, 2 short addresses, 1 "test" name, 1 high-value, 1 missing amount, 1 negative amount, 1 unknown city) and `samples/shopify_orders.csv` (≥ 10 orders, including multi-line-item orders and 2 prepaid non-COD orders).
- Import page (upload, format auto-detect, result screen §9.4), algorithm per §9.3, template download.
- ✅ Accept: both samples import with exactly the expected counts (put the expected counts in the test); re-uploading gives all duplicates and changes nothing.

### Phase 4: Confirmation flow (≈ 60 min)
- Orders list with filters (confirmation status incl. derived "expired", risk level, fulfillment, search by order id or last 4 phone digits, import batch), pagination of 50 per page.
- Order detail: fields, risk reasons, event timeline, actions.
- Send on WhatsApp / Copy link / Regenerate link (§8.3).
- Public `/c/[token]` page with Confirm / Cancel server actions (§8.2).
- ✅ Accept: full loop works by hand; GET never changes state; double confirm is idempotent; expired link shows the generic page.
- 🛑 **CHECKPOINT B: demo the end-to-end loop. Ahmed tests it on his phone (via the LAN URL or a tunnel).**

### Phase 5: Fulfillment, customers, metrics, export (≈ 60 min)
- Seller actions: mark confirmed / cancelled (manual), shipped (block cancelled, warn unconfirmed), delivered, returned (→ rescore); bulk actions on selected rows for shipped / delivered / returned.
- Customers page: repeat refusers (returned ≥ 1), sorted by returned desc, then cancelled desc; shows masked phone, name, delivered / returned / cancelled counts and the last order date.
- Dashboard metrics cards (last 30 days, store timezone Asia/Karachi):
  - Confirmation rate = confirmed / (confirmed + cancelled + sent)
  - **Rs at risk** = sum COD of high-risk orders not cancelled and not shipped
  - RTO rate = returned / (delivered + returned) (show "—" when the denominator is 0)
  - **Estimated saved** = cancelled-before-ship count × avg_shipping_cost_rs × 2, labeled "estimate"
- Export confirmed CSV (§9.5).
- Settings page: store name, message template (with live preview), link TTL, avg shipping cost.
- ✅ Accept: metrics match hand-calculated values from the sample data (assert in an integration test).

### Phase 6: Hardening (≈ 45 min)
- Security headers (§10.5), rate limits on `/c/*` and import, `server-only` imports, logging and redaction review, error boundaries plus `errorId`.
- Self-review against §10 as a checklist. Report each item as ✅ or with an explanation.
- 🛑 **CHECKPOINT C: security review report.**

### Phase 7: Tests complete (≈ 45 min)
- All integration tests from §11; Playwright E2E.
- Seed script: a demo store `demo@rtoguard.local` / password from env, ~200 realistic orders across all statuses for screenshots.

### Phase 8: Ship (≈ 45 min)
- Deploy to Vercel + Neon (pooled URL, `prepare: false`); run migrations as a separate step, **not** at app startup.
- GitHub Actions CI: install → lint → typecheck → unit → integration (Postgres service container) → build. Required on PRs to `main`.
- `README.md`: problem, demo GIF/screenshots placeholder, architecture diagram (Mermaid), local setup, env vars, test commands, security notes, known limitations, roadmap (§15).
- `docs/adr/` ADR-001…005 (§13).
- 🛑 **CHECKPOINT D: final demo + walkthrough of known limitations.**

---

## 13. ADRs to write (short: context → decision → consequences)

1. **ADR-001: Next.js monolith on Vercel + Neon.** One deployable for speed; domain logic kept in framework-free TS modules so it can move to a separate service later.
2. **ADR-002: Reproducible HMAC confirmation tokens with a per-order nonce.** No raw tokens stored, resend reproduces the same link, rotating the nonce revokes it. Trade-off: rotating the secret invalidates all links.
3. **ADR-003: Rule-based, versioned risk scoring.** No labeled data yet; rules are explainable and testable; `scoring_version` enables future A/B comparisons.
4. **ADR-004: wa.me deep links instead of the WhatsApp Cloud API.** No Meta verification or template approval needed and zero per-message cost; it matches sellers' current workflow. Trade-off: manual send, no delivery receipts.
5. **ADR-005: Postgres-backed rate limiting.** No extra infrastructure; enough at MVP scale. Move to Redis/Upstash past roughly 50 req/s.

---

## 14. Non-functional targets & scale notes

| Target | Value |
|---|---|
| Dashboard order list p95 | < 500 ms at 10k orders/store |
| Import | 2,000 orders < 10 s |
| `/c/[token]` page | < 100 KB, usable on slow 3G at 360px |
| Availability | Best effort (Vercel + Neon free tiers) |

**What breaks at 10× / 100× (document in the README; don't build now):**
- Imports above about 2k rows will exceed serverless time limits → move to a background job queue (e.g. a separate worker + queue table, or Vercel Queues / Inngest).
- Computed customer history aggregates get slow → maintain counters transactionally or use a materialized view.
- Postgres rate-limit writes become hot → Redis.
- Offset pagination degrades → keyset pagination on `(created_at, id)`.
- Single-user stores → memberships + roles.

---

## 15. Roadmap (post-MVP, not now)
1. WhatsApp Cloud API: automated sends, delivery and read receipts, button replies.
2. Courier integrations (booking + status webhooks) → automatic delivered/returned and **COD cash reconciliation** (the full post-purchase loop).
3. Shopify app with order webhooks.
4. A cross-store refuser network (privacy-preserving hashed phones, opt-in), which only becomes useful with many stores.
5. Learned risk model trained on accumulated outcomes, compared against `v1`.

---

## 16. Definition of Done (MVP)
- [ ] Phases 0–6 accepted; Phase 7 integration tests passing; E2E passing or explicitly deferred.
- [ ] `pnpm lint && pnpm typecheck && pnpm test` clean in CI.
- [ ] Deployed URL works end to end on a real phone via WhatsApp.
- [ ] README, Mermaid architecture diagram, 5 ADRs committed.
- [ ] No secrets in git; `.env.example` complete.
- [ ] Ahmed can explain `scoring.ts`, `token.ts`, the confirmation state machine, and the import algorithm without notes.
