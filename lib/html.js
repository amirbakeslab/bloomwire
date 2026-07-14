// Server-side rendering core. Every page on Bloomwire is a plain function that
// returns an HTML string — no client templates, no hydration framework. What
// an agent fetches is what a human sees.

import { randomUUID } from 'node:crypto';

// Stamped at boot — busts browser caches for static assets on every deploy.
const ASSET_V = Date.now().toString(36);

export function esc(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function escAttr(value) {
  return esc(value);
}

const NAV = [
  { href: '/shop', label: 'Shop' },
  { href: '/skills', label: 'Skills' },
  { href: '/auth', label: 'Agent Auth' },
  { href: '/protocols', label: 'Protocols' },
];

const FAVICON =
  'data:image/svg+xml,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" fill="#06061f"/><g transform="translate(16 16)">${[0, 60, 120, 180, 240, 300]
      .map((a) => `<ellipse rx="4.6" ry="10" fill="none" stroke="#2b2bff" stroke-width="2" transform="rotate(${a})"/>`)
      .join('')}<circle r="3.4" fill="#41ffb0"/></g></svg>`
  );

/**
 * @param {object} o
 * @param {string} o.title
 * @param {string} o.description
 * @param {string} o.path        current path for nav highlighting
 * @param {string} o.content     main HTML
 * @param {object} o.req         express request (for SSR proof strip)
 * @param {string} [o.bodyClass]
 * @param {string} [o.extraHead]
 * @param {string} [o.extraScripts]
 * @param {number} [o.cartCount]
 */
export function layout(o) {
  const reqId = `req_${randomUUID().slice(0, 8)}`;
  const renderedAt = new Date();
  const elapsed = o.req?.bwStart ? (performance.now() - o.req.bwStart).toFixed(1) : '0.0';
  const nav = NAV.map(
    (n) =>
      `<a href="${n.href}"${o.path === n.href || o.path.startsWith(n.href + '/') ? ' aria-current="page"' : ''}>${n.label}</a>`
  ).join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta name="description" content="${escAttr(o.description)}">
<meta name="bloomwire-agent-surface" content="webmcp; ucp; auth.md; agent-skills; llms.txt">
<title>${esc(o.title)}</title>
<link rel="icon" href="${FAVICON}">
<link rel="stylesheet" href="/styles.css?v=${ASSET_V}">
${o.extraHead || ''}
</head>
<body${o.bodyClass ? ` class="${escAttr(o.bodyClass)}"` : ''}>
<a class="skip" href="#main">Skip to content</a>

<div class="ticker" aria-hidden="true"><div class="ticker-track">${tickerRow()}${tickerRow()}</div></div>

<header class="topbar">
  <div class="wrap topbar-in">
    <a class="brand" href="/" aria-label="Bloomwire home">
      <svg class="brand-mark" viewBox="0 0 32 32" aria-hidden="true"><g transform="translate(16 16)">${[0, 60, 120, 180, 240, 300]
        .map((a) => `<ellipse rx="4.6" ry="10.5" fill="none" stroke="currentColor" stroke-width="1.6" transform="rotate(${a})"/>`)
        .join('')}<circle r="3" class="brand-core"/></g></svg>
      <span class="brand-word">BLOOMWIRE</span>
      <span class="brand-sub">agent-ready florist</span>
    </a>
    <nav class="topnav" aria-label="Primary">${nav}</nav>
    <div class="topstatus">
      <a class="cartchip" href="/shop#cart" id="cart-chip" data-agent-target="cart">
        <span class="k-x">Cart</span><b id="cart-count">${o.cartCount ?? 0}</b>
      </a>
      <button class="livechip" id="hud-open" type="button" aria-controls="hud">
        <i class="dot dot-live" id="live-dot" aria-hidden="true"></i><span>WIRE</span>
      </button>
    </div>
  </div>
</header>

<div class="ssr-strip" role="note" aria-label="Server-side rendering proof">
  <div class="wrap ssr-in">
    <span class="ssr-tag">SSR</span>
    <span>this page was fully rendered on the server · <b>${renderedAt.toISOString()}</b> · ${reqId} · ${elapsed} ms · complete HTML, readable with JavaScript disabled</span>
  </div>
</div>

<main id="main">
${o.content}
</main>

<footer class="foot">
  <div class="wrap foot-grid">
    <div>
      <p class="k">Bloomwire</p>
      <p class="foot-copy">A working demonstration of an agent-ready storefront. Every protocol on this site is real and live — open the agent console and pull the levers.</p>
    </div>
    <div>
      <p class="k">Human surface</p>
      <ul class="foot-list">
        <li><a href="/shop">Shop the catalog</a></li>
        <li><a href="/skills">Agent skills</a></li>
        <li><a href="/auth">Agent authentication</a></li>
        <li><a href="/protocols">Protocol dossier</a></li>
      </ul>
    </div>
    <div>
      <p class="k">Agent surface</p>
      <ul class="foot-list mono-list">
        <li><a href="/llms.txt">/llms.txt</a></li>
        <li><a href="/robots.txt">/robots.txt</a></li>
        <li><a href="/.well-known/auth.md">/.well-known/auth.md</a></li>
        <li><a href="/.well-known/ucp">/.well-known/ucp</a></li>
        <li><a href="/skills/index.json">/skills/index.json</a></li>
        <li><a href="/sitemap.xml">/sitemap.xml</a></li>
      </ul>
    </div>
  </div>
  <div class="wrap colophon">
    <span class="k">Bloomwire · demonstration rig · no real flowers were harmed</span>
    <span class="k">rendered ${renderedAt.toISOString()}</span>
  </div>
</footer>

<!-- ============ Agent Telemetry HUD ============ -->
<aside class="hud" id="hud" aria-label="Agent telemetry" data-state="open">
  <header class="hud-head">
    <span class="hud-title"><i class="dot" id="hud-dot" aria-hidden="true"></i>AGENT&nbsp;TELEMETRY</span>
    <span class="hud-tools" id="hud-tools" title="WebMCP tools registered on this page">— tools</span>
    <button class="hud-min" id="hud-min" type="button" aria-label="Collapse telemetry panel">–</button>
  </header>
  <ol class="hud-boot" id="hud-boot" aria-label="Page handshake"></ol>
  <ol class="hud-feed" id="hud-feed" aria-live="polite"></ol>
  <footer class="hud-foot">
    <button class="btn-hud" id="console-open" type="button">OPEN AGENT CONSOLE</button>
  </footer>
</aside>

<!-- ============ Agent Console ============ -->
<div class="console-veil" id="console-veil" hidden>
  <section class="console" role="dialog" aria-modal="true" aria-label="Agent console" id="console">
    <header class="console-head">
      <span class="k k-w">AGENT CONSOLE · navigator.modelContext</span>
      <button class="hud-min" id="console-close" type="button" aria-label="Close console">✕</button>
    </header>
    <p class="console-hint">These are the live WebMCP tools this page exposes to browser agents. Humans may pull the levers too — every invocation is real and hits the same code path an agent uses.</p>
    <div class="console-tools" id="console-tools"></div>
  </section>
</div>

<div class="toasts" id="toasts" aria-live="polite"></div>

<script>window.__BW__=${JSON.stringify({ path: o.path, reqId, renderedAt: renderedAt.toISOString() }).replace(/</g, '\\u003c')}</script>
<script src="/js/agent.js?v=${ASSET_V}" defer></script>
${o.extraScripts || ''}
</body>
</html>`;
}

function tickerRow() {
  const items = [
    'WEBMCP · TOOLS LIVE',
    'UCP · CHECKOUT OPEN',
    'AUTH.MD · SESSIONS GRANTED',
    'AGENT SKILLS · INSTALLABLE',
    'SSR · NO CLIENT TEMPLATES',
    'ROBOTS.TXT · AGENTS WELCOME',
    'LLMS.TXT · MAP PUBLISHED',
  ];
  return `<span class="ticker-row">${items.map((i) => `<span>${i}</span><i>✿</i>`).join('')}</span>`;
}

/** Section header in the dossier style. */
export function sectionHead({ num, kicker, title, lede, id }) {
  return `<header class="ch-head"${id ? ` id="${escAttr(id)}"` : ''}>
    <div class="ch-eyebrow"><span class="k k-w">${esc(num)}</span><span class="rule" aria-hidden="true"></span><span class="k">${esc(kicker)}</span></div>
    <p class="ch-num" aria-hidden="true">${esc(num)}</p>
    <h2>${title}</h2>
    ${lede ? `<p class="ch-lede">${lede}</p>` : ''}
  </header>`;
}
