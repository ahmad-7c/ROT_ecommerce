# ADR-002: Reproducible HMAC confirmation tokens with a per-order nonce

**Status:** Accepted · 2026-12-02

## Context
Customers confirm orders through a link sent over WhatsApp. The link is the only authorization (no login). Sellers must be able to resend the same link, and revoke a link (e.g. sent to the wrong number). We don't want to store bearer tokens in the database.

## Decision
```
token = base64url( orderId(16 bytes) ‖ HMAC-SHA256(CONFIRM_TOKEN_SECRET, "confirm:v1:" + orderId + ":" + link_nonce) )
      = 48 bytes = 64 characters
```
- `orders.link_nonce` (16 random bytes) is created on first send; `link_expires_at = now + TTL`.
- **Verify:** strict regex → decode → load order by the embedded id → nonce present → recompute MAC → `crypto.timingSafeEqual` → expiry. Every failure shows the same generic page; the reason is logged.
- **Resend:** recompute from the stored nonce → identical link.
- **Revoke/regenerate:** rotate the nonce → every older token fails the MAC check.
- The decision `UPDATE` also requires `link_nonce = <verified nonce> AND link_expires_at > now`, closing the gap between verification and write.
- GET never changes confirmation state (link-preview bots fetch URLs); decisions are POST-only Server Actions.

## Consequences
- No raw token is stored; a DB leak alone can't mint links (the secret is needed).
- Tokens are deterministic per (order, nonce), so the dashboard can show/copy the link any time.
- Rotating `CONFIRM_TOKEN_SECRET` invalidates all outstanding links (accepted v1 limitation; a key id in the token would allow rotation).
- The order id is visible inside the token. It's a random UUID and gives nothing without the MAC.
