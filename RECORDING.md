# Recording a computer-use agent on Bloomwire

The site is built so that a screen recording of an agent using it is
self-narrating: every action the agent takes produces a visible signal —
a toast at the top, a mint glow on the DOM it touched, a feed entry in the
Agent Telemetry dock, and (for commerce) a live UCP trace. You never have to
explain what the agent did; the page already did.

## Setup

1. `npm start` (or your live deployment) — verify the home page probe board
   goes all-green.
2. Viewport 1440×900 or larger; keep the telemetry dock expanded
   (bottom-right). It is the co-star of every shot.
3. Optional second terminal on screen: `curl -N $ORIGIN/api/telemetry/stream`
   — proves the feed is a real public wire, not page theater.
4. Restart the server before recording for a clean feed (state is in-memory).

## The one-prompt version

Paste this to the computer-use agent (Codex or similar) and record it thinking
out loud:

> You are visiting http://localhost:4180 — a florist that claims to be
> "agent-ready". Explore whether that claim is true, out loud:
>
> 1. Read /llms.txt and /robots.txt first and note what they offer you.
> 2. On the site, find the Agent Telemetry dock and the agent console.
>    Open the console, inspect the WebMCP tools this page registers on
>    navigator.modelContext, and use the tools (not blind clicking) to:
>    search the catalog for a statement flower under $50, check its stock,
>    and add it to the cart.
> 3. Buy it: use the checkout_cart tool (or the shop page's "Checkout via
>    UCP" button) and describe the Universal Commerce Protocol trace you see
>    animating — every REST hop, status, and latency is on screen.
> 4. Authenticate yourself: go to /auth, request a session as "codex-demo"
>    via begin_agent_session, tell me the approval code, wait for my
>    approval, then poll until you hold the bearer token.
> 5. Read /skills/index.json, open the bloomwire-shopper SKILL.md, and
>    explain what installing it would teach a future agent.
> 6. Finish with a verdict: as an agent, how does this site compare to a
>    normal storefront? Reference the telemetry dock — everything you did
>    is in its feed.

The human operator's only job on camera: click **Approve** on the /auth
approval desk when the agent announces its code. (Software asks, people
decide — that beat is the emotional center of the recording.)

## Shot list (if you direct it manually)

| # | Beat | Where | The visible payoff |
|---|------|-------|--------------------|
| 1 | Cold open | `/` | probe board ticks all-green; HUD handshake: "webmcp: 11 tools registered" |
| 2 | The map | `/llms.txt` | raw markdown — the whole site legible in one request |
| 3 | Tools, not pixels | agent console | JSON Schemas; agent runs `search_products` by hand; toast + feed fire |
| 4 | The purchase | `/shop` | cart fills via tool calls (cards glow mint), UCP trace animates its five hops, ORDER CONFIRMED plate lands |
| 5 | The handshake | `/auth` | device code appears; human clicks Approve; token arrives in the agent's view; feed narrates 🔑 → ✅ → 🔓 |
| 6 | The skills | `/skills` | agent fetches SKILL.md via `get_skill`; cards flash |
| 7 | Receipts | `/protocols` + terminal running `curl -N …/api/telemetry/stream` | the same feed, outside the browser — nothing was staged |
| 8 | Button ending | `/` → ▶ Run autonomous demo | full journey replays hands-free in ~10 seconds of pure telemetry |

## Why it reads well on camera

- **Latency is honest**: every feed entry and trace hop shows real
  milliseconds.
- **Attribution is visible**: UCP hops carry the `UCP-Agent` profile, auth
  events carry the agent's chosen name.
- **Failure is real too**: have the agent try a payment token other than
  `success_token` — the 402 decline appears in the feed like everything else.
- **Nothing is mocked in the page**: pause the recording, curl the same
  endpoint, get the same answer.
