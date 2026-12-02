# ADR-004: wa.me deep links instead of the WhatsApp Cloud API

**Status:** Accepted · 2026-12-02

## Context
Customers in Pakistan expect order confirmation on WhatsApp. The WhatsApp Cloud API needs Meta business verification, approved message templates and per-conversation fees — weeks of lead time for a small seller.

## Decision
The dashboard builds `https://wa.me/<digits>?text=<encoded message>` from the store's template. The seller presses "Send on WhatsApp", WhatsApp opens with the message pre-filled, and the seller presses send. The customer's reply comes back through the confirmation link, not through WhatsApp.

## Consequences
- Zero setup and zero per-message cost; matches how sellers already work.
- Sending is manual (one tap per order) and there are no delivery/read receipts.
- `link_first_viewed_at` is unreliable because WhatsApp's link preview fetches the URL; it's informational only.
- Moving to the Cloud API later (roadmap #1) only changes how the message is sent; tokens and the confirmation page stay the same.
