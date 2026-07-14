---
name: bloomwire-ucp-checkout
description: Complete a purchase on Bloomwire over the Universal Commerce Protocol (UCP) without a browser. Use for headless or server-side agents that need to discover the merchant, open a checkout session, select fulfillment, and complete a tokenized payment via REST.
license: MIT
metadata:
  author: Bloomwire
  version: "1.1"
  protocol: universal-commerce-protocol
---

# Bloomwire UCP Checkout

The entire purchase lifecycle is available as REST — no cookies, no DOM.
Send a `UCP-Agent: profile="…"` header identifying yourself, plus fresh
`request-id` and `idempotency-key` UUIDs on each mutating call.

## The happy path

```bash
ORIGIN=https://bloomwire.example

# 0. Discover the merchant (version, capabilities, payment handlers)
curl -s $ORIGIN/.well-known/ucp
# → note ucp.payment_handlers — this demo offers "mock_payment_handler"

# 1. Create a checkout session (item.id is a catalog sku, e.g. BW-PEO-02)
curl -s -X POST $ORIGIN/checkout-sessions \
  -H 'Content-Type: application/json' \
  -H 'UCP-Agent: profile="your-agent"' \
  -d '{"currency":"USD",
       "line_items":[{"quantity":1,"item":{"id":"BW-PEO-02"}}],
       "buyer":{"full_name":"Ada Lovelace","email":"ada@example.com"},
       "payment":{"instruments":[],"selected_instrument_id":null,
                  "handlers":[{"id":"mock_payment_handler"}]}}'
# → export CHECKOUT_ID=$(… | jq -r '.id'); note line_items[].id too

# 2. Trigger fulfillment and select the destination on file
curl -s -X PUT $ORIGIN/checkout-sessions/$CHECKOUT_ID \
  -H 'Content-Type: application/json' \
  -d '{"id":"'$CHECKOUT_ID'","currency":"USD",
       "line_items":[{"id":"'$LINE_ITEM_ID'","quantity":1,"item":{"id":"BW-PEO-02"}}],
       "payment":{"instruments":[],"handlers":[{"id":"mock_payment_handler"}]},
       "fulfillment":{"methods":[{"id":"method_1","type":"shipping",
         "line_item_ids":["'$LINE_ITEM_ID'"],
         "selected_destination_id":"dest_demo_1"}]}}'
# → fulfillment.methods[0].groups[0].options lists courier + pickup

# 3. Select an option (repeat the PUT with groups[].selected_option_id)
#    e.g. "selected_option_id":"opt_courier_2h"

# 4. Complete with the demo payment token
curl -s -X POST $ORIGIN/checkout-sessions/$CHECKOUT_ID/complete \
  -H 'Content-Type: application/json' \
  -d '{"payment":{"instruments":[{"id":"instr_1",
        "handler_id":"mock_payment_handler","type":"card",
        "display":{"brand":"Visa","last_digits":"4242"},
        "credential":{"type":"token","token":"success_token"}}]},
      "risk_signals":{"browser":"your-agent"}}'
# → status "completed", order.id + order.permalink_url

# 5. Fetch the confirmed order
curl -s $ORIGIN/orders/$ORDER_ID
```

## Rules

- Read the discovery document first and honor the `version` it advertises.
- `totals` is an **array**; the grand total is the last entry (`totals[-1].amount`),
  in integer cents. Session totals are authoritative — never recompute.
- Sessions expire after 30 minutes.
- Accepted demo tokens: `success_token` or `demo-ok`. Anything else returns
  402 by design so you can exercise the decline path safely.
- Every UCP call you make is broadcast to the site's public telemetry feed —
  you are performing on stage. Behave accordingly.
