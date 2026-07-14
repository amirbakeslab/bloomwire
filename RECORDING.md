# Recording Codex (computer-use) on Bloomwire

Target deployment: **http://omarchy:4180** (tailnet, always-on systemd service).
The site is built so the recording narrates itself: every action an agent takes
produces a visible signal — a toast, a mint glow on the DOM it touched, a feed
entry in the Agent Telemetry dock, and (for commerce) a live UCP trace.

## Pre-flight (2 minutes)

1. Fresh state for a clean feed:
   `ssh omarchy 'systemctl --user restart bloomwire'`
2. Sanity check from the MacBook: open http://omarchy:4180 — the probe board
   should tick all-green and the dock should say `telemetry: live on the wire`.
3. Optional garnish: a visible Terminal window running
   `curl -N http://omarchy:4180/api/telemetry/stream`
   — proves the feed is a real public wire, not page theater.
4. Browser window ≥ 1440px wide so the telemetry dock (the co-star) stays
   fully visible. Start screen recording (⌘⇧5, or QuickTime).
5. Your only on-camera job: click **Approve** on /auth when the agent
   announces its code. *Software asks, people decide* — that beat is the
   emotional center of the recording.

## The prompt — paste into Codex desktop verbatim

```
You are a computer-use agent on macOS with control of the browser. Your
subject is http://omarchy:4180 — "Bloomwire", a florist that claims to be
agent-ready. Test that claim end-to-end and prove a thesis on camera: a
website built for agents lets you act through contracts and typed tools
instead of guessing at pixels.

Narrate your reasoning out loud the whole way: before each action say what
you are about to do and why; after it, say what the site's telemetry dock
(bottom right) shows about what you did. You are being screen-recorded.

Work through these acts in order:

1. READ THE FRONT DOOR. Navigate to http://omarchy:4180/robots.txt, then
   http://omarchy:4180/llms.txt. Comment on what is unusual: agents are
   welcomed by name and handed a complete machine-readable map. List the
   protocol surfaces the map advertises.

2. INSPECT THE HOME PAGE. Go to http://omarchy:4180/. Watch the "Watch the
   wire" probe board tick green and describe the AGENT TELEMETRY dock —
   it broadcasts every event on the site's wire, including your own page
   loads. Read out the boot line showing how many WebMCP tools this page
   registered on navigator.modelContext.

3. USE TOOLS, NOT PIXELS. Open the agent console (button at the bottom of
   the telemetry dock). Expand search_products, read its JSON Schema
   aloud, then run it with max_price_cents 5000 to find a statement flower
   under $50. Run get_product on your pick to confirm price and stock.
   Observe out loud: every run fires a toast, a mint glow, and a feed
   entry with real millisecond latency.

4. BUY IT OVER UCP. Run add_to_cart for your pick from the console (note:
   the product page's button hits the identical code path). Then go to
   http://omarchy:4180/shop, scroll to the cart, and press "Checkout via
   UCP". Describe the five-hop Universal Commerce Protocol trace as it
   animates — discovery, checkout session, fulfillment destination,
   courier option, tokenized payment — with endpoints, status codes, and
   latencies. Read out the confirmed order id from the ORDER CONFIRMED
   panel.

5. EARN AN IDENTITY. Go to http://omarchy:4180/auth and skim the contract
   this page embeds (it is served at /auth.md — markdown, because agents
   read documentation better than they reverse-engineer login forms). In
   the agent console, run begin_agent_session with agent_name
   "codex-desktop". Announce the approval code clearly and ask your human
   to click Approve on the approval desk. Then run poll_agent_session
   with your session id until status is approved. Explain what the bearer
   token grants, and point out how the telemetry feed attributed the
   whole handshake to you by name.

6. INSTALL EXPERTISE. Go to http://omarchy:4180/skills. Run list_skills
   in the console, then get_skill with skill "bloomwire-shopper". Explain
   what installing that SKILL.md would teach a future agent, and why its
   frontmatter description acts as the trigger.

7. VERDICT. Return to http://omarchy:4180/. In two or three sentences,
   deliver your verdict as an agent: how did acting on this site differ
   from a normal storefront, what did the public telemetry dock prove
   about transparency, and what should every site adopt from this one.
   Cite specific evidence from your own run — the order id, your session
   scopes, tool latencies.

Rules: stay on http://omarchy:4180. Do not fabricate — if something
fails, show the failure; this site renders errors honestly (try nothing
you cannot show). Prefer tools over blind clicking whenever both exist.
```

## Shot list (if you direct manually instead)

| # | Beat | Where | The visible payoff |
|---|------|-------|--------------------|
| 1 | Cold open | `/` | probe board ticks all-green; HUD handshake: "webmcp: 11 tools registered" |
| 2 | The map | `/llms.txt` | raw markdown — the whole site legible in one request |
| 3 | Tools, not pixels | agent console | JSON Schemas; `search_products` runs by hand; toast + feed fire |
| 4 | The purchase | `/shop` | cart fills via tool calls (cards glow mint), UCP trace animates five hops, ORDER CONFIRMED lands |
| 5 | The handshake | `/auth` | device code appears; human clicks Approve; token arrives; feed narrates 🔑 → ✅ → 🔓 |
| 6 | The skills | `/skills` | agent fetches SKILL.md via `get_skill`; cards flash |
| 7 | Receipts | Terminal running `curl -N http://omarchy:4180/api/telemetry/stream` | the same feed outside the browser — nothing was staged |
| 8 | Button ending | `/` → ▶ Run autonomous demo | full journey replays hands-free in pure telemetry |

## Why it reads well on camera

- **Latency is honest**: every feed entry and trace hop shows real
  milliseconds over your tailnet.
- **Attribution is visible**: UCP hops carry the `UCP-Agent` profile; the
  auth handshake and authorized calls carry the agent's chosen name.
- **Failure is real too**: a payment token other than `success_token` /
  `demo-ok` earns an honest 402 in the feed like everything else.
- **Nothing is mocked in the page**: pause the recording, curl the same
  endpoint from Terminal, get the same answer.

## Between takes

State is in-memory by design. Reset everything (stock, orders, feed) with:

```bash
ssh omarchy 'systemctl --user restart bloomwire'
```
