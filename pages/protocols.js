import { layout, sectionHead } from '../lib/html.js';
import { UCP_VERSION } from '../lib/ucp.js';

export function protocolsPage(req, { cartCount, toolCount, skillCount }) {
  const content = `
<section class="chapter" style="padding-top:clamp(34px,6vh,64px)">
  <div class="wrap">
    ${sectionHead({
      num: '00',
      kicker: 'The dossier',
      title: 'Every protocol, documented',
      lede: 'This page is the engineering appendix: what each protocol is, where it lives on this deployment, and how to exercise it yourself. Everything here answers to <code>curl</code> — this page included, since it, like every route, is fully server-side rendered.',
    })}
    <div class="tablewrap">
      <table class="spec">
        <thead><tr><th>Protocol</th><th>Surface</th><th>Purpose</th><th>Try it</th></tr></thead>
        <tbody>
          <tr><td><span class="mname">WebMCP</span></td><td class="mono">navigator.modelContext</td><td>${toolCount} typed tools registered in the page for browser agents</td><td class="mono"><a href="#webmcp">§01</a></td></tr>
          <tr><td><span class="mname">UCP</span></td><td class="mono">/.well-known/ucp</td><td>full commerce lifecycle over REST</td><td class="mono"><a href="/.well-known/ucp">GET</a> · <a href="#ucp">§02</a></td></tr>
          <tr><td><span class="mname">auth.md</span></td><td class="mono">/auth.md</td><td>agent authentication contract</td><td class="mono"><a href="/auth.md">GET</a> · <a href="#authmd">§03</a></td></tr>
          <tr><td><span class="mname">Agent Skills</span></td><td class="mono">/skills/index.json</td><td>${skillCount} installable SKILL.md files</td><td class="mono"><a href="/skills/index.json">GET</a> · <a href="#skills">§04</a></td></tr>
          <tr><td><span class="mname">SSR</span></td><td class="mono">every route</td><td>full HTML without JavaScript</td><td class="mono"><a href="#ssr">§05</a></td></tr>
          <tr><td><span class="mname">Discovery</span></td><td class="mono">/robots.txt · /llms.txt</td><td>agents welcomed by name, then handed a map</td><td class="mono"><a href="/llms.txt">GET</a> · <a href="#ssr">§05</a></td></tr>
          <tr><td><span class="mname">Telemetry</span></td><td class="mono">/api/telemetry/stream</td><td>public SSE feed of all agent activity — the HUD you see bottom-right</td><td class="mono"><a href="#telemetry">§06</a></td></tr>
        </tbody>
      </table>
    </div>
  </div>
</section>

<section class="chapter band" id="webmcp">
  <div class="wrap">
    ${sectionHead({
      num: '01',
      kicker: 'W3C Web Machine Learning CG',
      title: 'WebMCP — tools in the page',
      lede: 'Instead of an agent guessing which pixel is the buy button, the page registers typed tools on <code>navigator.modelContext</code>. The contract is a JSON Schema; the call is a function; the result is structured data.',
    })}
    <figure class="code">
      <figcaption><span class="cl">javascript · how this very page registers a tool</span><button class="copy" type="button">Copy</button></figcaption>
<pre><code>navigator.modelContext.registerTool({
  name: <span class="mint">"add_to_cart"</span>,
  description: <span class="mint">"Add a product to the shopping cart by sku or slug. Returns the full updated cart with totals."</span>,
  inputSchema: {
    type: "object",
    properties: {
      product: { type: "string", description: "sku or slug" },
      qty:     { type: "number", description: "quantity, default 1" }
    },
    required: ["product"]
  },
  async execute({ product, qty }) {
    <span class="cmt">// same code path the human buttons use</span>
    const res = await fetch("/api/cart/items", { method: "POST", … });
    return { content: [{ type: "text", text: JSON.stringify(await res.json()) }] };
  }
});</code></pre>
    </figure>
    <ul class="taglist prose">
      <li>Where the browser ships a native <code>modelContext</code>, tools register natively; otherwise the site installs a spec-shaped polyfill — agents see the same surface either way.</li>
      <li>Every execution is instrumented: telemetry beacon, HUD feed entry, and a mint glow on the DOM it touched. Nothing an agent does here is invisible.</li>
      <li>Humans get the same levers — the <button class="copy" type="button" id="proto-console" style="display:inline">agent console</button> invokes the identical wrapped functions.</li>
    </ul>
  </div>
</section>

<section class="chapter" id="ucp">
  <div class="wrap">
    ${sectionHead({
      num: '02',
      kicker: `version ${UCP_VERSION}`,
      title: 'Universal Commerce Protocol',
      lede: 'The commerce rail. Merchant discovery, checkout sessions, fulfillment, and tokenized payment — pure REST, matching the UCP samples repo happy path.',
    })}
    <div class="tablewrap">
      <table class="spec">
        <thead><tr><th>Step</th><th>Call</th><th>Notes</th></tr></thead>
        <tbody>
          <tr><td>0 · Discover</td><td class="mono">GET /.well-known/ucp</td><td>version, capabilities, <code>payment_handlers</code></td></tr>
          <tr><td>1 · Create session</td><td class="mono">POST /checkout-sessions</td><td>line_items by catalog sku; totals[] returned, last entry is the grand total</td></tr>
          <tr><td>2 · Fulfillment</td><td class="mono">PUT /checkout-sessions/:id</td><td>select <code>dest_demo_1</code>, then an option (<code>opt_courier_2h</code> / <code>opt_pickup</code>)</td></tr>
          <tr><td>3 · Complete</td><td class="mono">POST /checkout-sessions/:id/complete</td><td>tokenized instrument; demo accepts <code>success_token</code> / <code>demo-ok</code></td></tr>
          <tr><td>4 · Order</td><td class="mono">GET /orders/:id</td><td>confirmed order with courier ETA</td></tr>
        </tbody>
      </table>
    </div>
    <div class="warn" role="note">
      <span class="k k-w">The neat part</span>
      The storefront's own checkout button is a <strong>UCP client of this same API</strong>. Press it on the <a href="/shop#cart">shop page</a> and watch the five hops trace live. Decline path is real too: pass any other payment token and receive an honest <code>402</code>.
    </div>
  </div>
</section>

<section class="chapter inkband" id="authmd">
  <div class="wrap">
    ${sectionHead({
      num: '03',
      kicker: 'WorkOS convention',
      title: 'auth.md — identity for software',
      lede: 'A markdown contract at the domain root tells agents how to earn a session: request, human-approve, poll, act. No password forms were harmed.',
    })}
    <div class="plates">
      <article class="plate">
        <span class="role">Step 1</span>
        <h3>Agent asks</h3>
        <p class="chip">POST /api/agent/sessions</p>
        <p class="duty">Returns a session id and a short <code>user_code</code> like <code>KXWM-4T2P</code>.</p>
      </article>
      <article class="plate">
        <span class="role mint">Step 2</span>
        <h3>Human decides</h3>
        <p class="chip">/auth · approval desk</p>
        <p class="duty">The code appears on the <a href="/auth">approval desk</a>. Approve or deny — software asks, people decide.</p>
      </article>
      <article class="plate">
        <span class="role">Step 3</span>
        <h3>Agent acts</h3>
        <p class="chip">Authorization: Bearer bwt_…</p>
        <p class="duty">Scoped, 1-hour token. Authorized calls are publicly attributed to the agent's name on the telemetry feed.</p>
      </article>
    </div>
  </div>
</section>

<section class="chapter" id="skills">
  <div class="wrap">
    ${sectionHead({
      num: '04',
      kicker: 'agentskills.io format',
      title: 'Agent Skills',
      lede: 'Expertise as files. YAML frontmatter says when to use a skill; the markdown body says how. Ours teach agents the shop, the UCP rail, bouquet taste, and auth etiquette.',
    })}
    <figure class="code">
      <figcaption><span class="cl">markdown · anatomy of a SKILL.md</span><button class="copy" type="button">Copy</button></figcaption>
<pre><code>---
name: bloomwire-shopper
description: Shop for flowers on Bloomwire end-to-end. Use when asked to
  browse, compare, or buy flowers — covers search, cart, and UCP checkout.
license: MIT
---

# Bloomwire Shopper
<span class="cmt">…instructions the agent loads only when the task matches…</span></code></pre>
    </figure>
    <p class="prose">Browse the <a href="/skills">gallery</a> or fetch <a href="/skills/index.json"><code>/skills/index.json</code></a>.</p>
  </div>
</section>

<section class="chapter band" id="ssr">
  <div class="wrap">
    ${sectionHead({
      num: '05',
      kicker: 'No hydration lottery',
      title: 'SSR + honest discovery',
      lede: 'Every route on this site is rendered on the server — the strip under the header shows the render timestamp of the very response you are reading. Disable JavaScript and every page still reads completely; the agent layer only adds live mutation (tools, cart, telemetry).',
    })}
    <ul class="taglist prose">
      <li><code>robots.txt</code> welcomes agents <em>by name</em> — GPTBot, ClaudeBot, PerplexityBot and friends — and points them at the map.</li>
      <li><code>llms.txt</code> is that map: pages, protocol surfaces, the whole catalog with prices, in plain markdown.</li>
      <li><code>sitemap.xml</code> for the classicists. JSON-LD <code>Product</code> schema on every product page for the structured-data crowd.</li>
    </ul>
  </div>
</section>

<section class="chapter" id="telemetry">
  <div class="wrap">
    ${sectionHead({
      num: '06',
      kicker: 'Server-sent events',
      title: 'The public wire',
      lede: 'Everything agents do here is visible. The server broadcasts every tool call, UCP hop, auth handshake, and skill fetch over SSE — the telemetry dock renders it live in every open tab.',
    })}
    <figure class="code">
      <figcaption><span class="cl">shell · watch the wire from a terminal</span><button class="copy" type="button">Copy</button></figcaption>
<pre><code>curl -N ${'${ORIGIN}'}/api/telemetry/stream
<span class="cmt"># then, in another terminal, make any UCP call — watch it appear</span></code></pre>
    </figure>
    <p class="prose">This inverts the usual asymmetry: instead of sites silently surveilling bots, an agent-ready site makes agent activity <strong>legible to everyone</strong> — the humans watching, the agents acting, and the site itself.</p>
  </div>
</section>`;

  const extraScripts = `
<script>
(function(){
  var b = document.getElementById('proto-console');
  if(b) b.addEventListener('click', function(){ document.getElementById('console-open').click(); });
})();
</script>`;

  return layout({
    title: 'Protocol Dossier — Bloomwire',
    description:
      'The engineering appendix: WebMCP, Universal Commerce Protocol, auth.md, Agent Skills, SSR, and discovery — every endpoint on Bloomwire, documented and curl-able.',
    path: '/protocols',
    req,
    cartCount,
    content,
    extraScripts,
  });
}
