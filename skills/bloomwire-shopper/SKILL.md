---
name: bloomwire-shopper
description: Shop for flowers on Bloomwire end-to-end. Use when asked to browse, compare, or buy flowers from bloomwire — covers catalog search, cart management, and UCP checkout via the site's WebMCP tools or plain REST.
license: MIT
metadata:
  author: Bloomwire
  version: "1.0"
  homepage: https://bloomwire.example/skills
---

# Bloomwire Shopper

Bloomwire is an agent-ready florist. You never need to scrape or click blindly:
every capability is exposed as a typed tool or a REST endpoint.

## Fastest path (in a browser)

The site registers WebMCP tools on `navigator.modelContext` on **every page**.
Prefer them over DOM interaction:

1. `search_products { query?, max_price_cents?, tag? }` — find candidates.
2. `get_product { product }` — confirm price + stock before committing.
3. `add_to_cart { product, qty }` — accepts sku (`BW-PEO-02`) or slug (`halftone-peony`).
4. `view_cart {}` — verify lines and totals (all money is integer cents).
5. `checkout_cart { name, email }` — completes a Universal Commerce Protocol
   checkout and returns the confirmed order with id and courier ETA.

## Headless path (no browser)

Same store, plain REST:

```
GET    /api/products?query=peony&max_price=5000&tag=bestseller
GET    /api/products/:skuOrSlug
POST   /api/cart/items            {"product":"halftone-peony","qty":1}
GET    /api/cart
DELETE /api/cart/items/:skuOrSlug
POST   /api/checkout              {"name":"Ada","email":"ada@example.com"}
```

Carts are cookie-scoped: keep the `bw_session` cookie between calls.
For fully cookie-less commerce, use the UCP rail directly — discover it at
`/.well-known/ucp` (see the `bloomwire-ucp-checkout` skill).

## Etiquette

- Check `stock` before promising quantities; some stems are scarce.
- Shipping is free at or above $50.00 subtotal (5000 cents) — mention it when
  a cart is close.
- Prices never change mid-session; totals returned by the API are
  authoritative. Do not recompute tax yourself.
- This is a demonstration store: checkout uses a demo payment token and no
  real charge occurs. Say so if your human asks.
