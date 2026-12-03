# Security review against SPEC §10 (Checkpoint C)

Reviewed 2026-12-03. ✅ = met, checked in code (and by a test or live response where noted).

| § | Requirement | Result |
|---|---|---|
| 10.1 | Password 10–128 chars, common list, store + user in one transaction | ✅ `password-policy.ts`, `repo/auth.ts` |
| 10.1 | argon2id m=19456, t=2, p=1 | ✅ `auth/password.ts` |
| 10.1 | 32-byte session token, only SHA-256 stored, cookie flags, 30 days, sliding renewal | ✅ `auth/session.ts`. The proxy refreshes the cookie on GET only, so it can't compete with logout |
| 10.1 | Generic login error, dummy verify for unknown emails | ✅ integration + E2E |
| 10.1 | Logout deletes the row and clears the cookie | ✅ E2E `seller-flows.spec.ts` |
| 10.1 | Every dashboard page, action and route checks the session | ✅ all 9 dashboard actions, 10 pages/layouts, 2 route handlers |
| 10.2 | Repository layer takes `storeId` first and filters by it | ✅ with exceptions: `repo/auth.ts` and `repo/public-link.ts` start from a credential, and internal helpers take the transaction first, then `storeId` |
| 10.2 | Other store's order → 404; isolation test | ✅ integration. `/api/health` is the only app file that imports the DB client (`select 1`) |
| 10.3 | Zod on inputs; no `dangerouslySetInnerHTML`; note sanitised, max 200 | ✅ `/c` form fields use pure sanitisers (`domain/text.ts`) instead of Zod |
| 10.4 | Atomic Postgres limits, hashed IPs, cleanup, friendly message | ✅ `/c/*` shows a friendly page with status 200, not 429 (the spec allows either) |
| 10.5 | Security headers, `no-store` | ✅ seen on live responses for `/login`, `/c/*`, `/dashboard` |
| 10.6 | Env validated, `server-only`, `.env*` ignored | ✅ `db/errors.ts` has no `server-only`: it touches no DB, secret or crypto. `domain/token.ts` uses crypto but stays pure (secret passed in), per the domain rule |
| 10.7 | `requestId`, `storeId`, `event`, `durationMs` | ✅ `request-log.ts`. `durationMs` is not on confirm-link events or successful logins |
| 10.7 | Never log personal data or secrets | ✅ for our logs. `db/safe-errors.ts` strips bound values from DB errors before Next.js or pino can print them (integration test). Platform access logs still record `/c/<token>` paths |
| 10.7 | Generic error + short `errorId` | ✅ `error.tsx`, `logError` |

Known gaps against other sections: `/c/[token]` is ~180 KB of framework JS against the 100 KB target (§8.2 also requires Server Actions, so it stays on the App Router), and the CSP allows `'unsafe-inline'` (as specified).

Measured locally (Docker Postgres, not Neon): 2,000-order import 3.5–4.3 s (target < 10 s); order list p95 29 ms at 10k orders (target < 500 ms).
