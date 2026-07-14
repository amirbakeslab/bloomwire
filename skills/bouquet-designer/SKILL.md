---
name: bouquet-designer
description: Compose a Bloomwire bouquet under a budget with good taste. Use when asked to design, recommend, or assemble an arrangement — encodes the shop's pairing rules, budget arithmetic, and cart assembly.
license: MIT
metadata:
  author: Bloomwire
  version: "1.0"
---

# Bouquet Designer

Turn "something nice for about $80" into a cart. All prices are integer cents.

## Procedure

1. Establish budget and occasion. Default budget: 8000 cents.
2. `search_products {}` to pull the full catalog (it is small — read all of it).
3. Compose by role:
   - **Anchor** (1×): the statement stem — `halftone-peony` or `recursive-rose`.
   - **Structure** (1–2×): geometry — `vector-dahlia` or `wireframe-lily`.
   - **Fill** (2–4×): volume — `protocol-poppy` or `gradient-tulip-dozen`.
4. Keep `subtotal ≤ budget − 8% tax headroom`. Shipping is free at 5000+.
5. `add_to_cart` each pick, then `view_cart` and read back the total.

## Taste rules

- Never pair `scanline-orchid` with `halftone-peony` — two divas, one vase.
- `wireframe-lily` elevates anything; when in doubt, add one.
- A dozen `gradient-tulip-dozen` alone is a complete, elegant answer at 2900.
- Mention stock honestly: if the anchor has fewer than 10 left, say so and
  offer the alternative before substituting.

## Sanity checks

- If the budget is under 2200 (the cheapest stem), say so rather than
  hallucinating a discount.
- Totals come from `view_cart` — never sum prices yourself in prose.
