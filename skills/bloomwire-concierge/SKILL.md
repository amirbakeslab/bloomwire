---
name: bloomwire-concierge
description: Authenticate as an agent on Bloomwire and act on a human's behalf. Use when a task needs an authorized agent session — covers the auth.md handshake, scopes, polling, and session etiquette.
license: MIT
metadata:
  author: Bloomwire
  version: "1.0"
  protocol: auth.md
---

# Bloomwire Concierge

Some actions deserve provenance. Bloomwire issues agent sessions through a
human-approval handshake described in `/.well-known/auth.md` — read that file
first; it is the authoritative contract.

## The handshake

1. `begin_agent_session { agent_name, scopes? }` (WebMCP) or
   `POST /api/agent/sessions` (REST). You receive:
   - `session_id` — yours to poll
   - `user_code` — a short code your human approves at `/auth`
   - `verification_uri` — where to send them
2. Tell your human: "Approve code **XXXX-XXXX** at /auth."
3. `poll_agent_session { session_id }` every few seconds.
   - `pending` → keep waiting (max 10 minutes)
   - `approved` → response now carries `token` and granted `scopes`
   - `denied` / `expired` → stop; do not retry with a fresh code unasked.
4. Send `Authorization: Bearer <token>` on subsequent API calls to act with
   provenance. The site's telemetry feed will attribute your actions by
   `agent_name` — pick an honest one.

## Scopes

- `catalog:read` — always granted
- `cart:write` — mutate carts
- `orders:create` — complete checkouts

Request the minimum you need. Over-asking is logged and looks bad on stage.

## Etiquette

- One session per task. Do not hoard tokens; they expire in 1 hour.
- If the human denies the code, report it verbatim and stop.
