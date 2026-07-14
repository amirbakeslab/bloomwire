/* ============================================================
   BLOOMWIRE agent layer
   - Registers WebMCP tools on navigator.modelContext (native or
     spec-shaped polyfill), so browser agents can drive the site.
   - Every tool call is instrumented: telemetry beacon to the
     server, live HUD feed entry, toast, and a mint glow on the
     DOM the tool touched.
   - The Agent Console exposes the same tools to humans.
   ============================================================ */
(function () {
  'use strict';
  var BW = window.__BW__ || { path: location.pathname };
  var mirror = new Map(); // name -> descriptor (native API hides tools, keep our own)
  var seenCids = new Set();
  var bootState = {};

  /* ---------------- WebMCP surface ---------------- */
  var isNative = 'modelContext' in navigator;
  if (!isNative) {
    var polyRegistry = new Map();
    var mc = {
      registerTool: function (tool) {
        if (!tool || typeof tool.name !== 'string' || !tool.name) {
          throw new TypeError('registerTool requires a named tool descriptor');
        }
        if (polyRegistry.has(tool.name)) return;
        polyRegistry.set(tool.name, tool);
      },
      unregisterTool: function (name) {
        polyRegistry.delete(name);
      },
      provideContext: function (ctx) {
        polyRegistry.clear();
        ((ctx && ctx.tools) || []).forEach(function (t) { mc.registerTool(t); });
      },
    };
    try {
      Object.defineProperty(navigator, 'modelContext', {
        value: mc, configurable: true, enumerable: true,
      });
    } catch (e) { /* locked down — mirror still powers the console */ }
  }

  function toolResult(data) {
    return { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] };
  }

  async function api(method, url, body) {
    var headers = { 'X-BW-Source': 'webmcp' };
    if (body) headers['Content-Type'] = 'application/json';
    var res = await fetch(url, {
      method: method,
      headers: headers,
      body: body ? JSON.stringify(body) : undefined,
      credentials: 'same-origin',
    });
    var text = await res.text();
    var data;
    try { data = JSON.parse(text); } catch (e) { data = { raw: text }; }
    if (!res.ok) {
      var err = new Error((data && data.error) || res.status + ' ' + res.statusText);
      err.data = data;
      throw err;
    }
    return data;
  }

  /* Register a tool with full instrumentation. */
  function defineTool(desc) {
    var wrapped = {
      name: desc.name,
      description: desc.description,
      inputSchema: desc.inputSchema || { type: 'object', properties: {} },
      execute: async function (args) {
        args = args || {};
        var t0 = performance.now();
        var cid = 'c' + Math.random().toString(36).slice(2, 10);
        seenCids.add(cid);
        try {
          var data = await desc.run(args);
          var ms = Math.round(performance.now() - t0);
          var summary = desc.summarize ? desc.summarize(args, data) : desc.name + ' ok';
          feed({ source: 'webmcp', tone: 'agent', title: '⚡ ' + desc.name, detail: summary + ' · ' + ms + 'ms', ts: new Date().toISOString() });
          toast('⚡ <span class="tk">' + esc(desc.name) + '</span> executed · ' + ms + 'ms');
          if (desc.fx) { try { desc.fx(args, data); } catch (e) { /* fx must never break tools */ } }
          document.dispatchEvent(new CustomEvent('bloomwire:tool', { detail: { tool: desc.name, args: args, data: data, ms: ms } }));
          beacon({ cid: cid, tool: desc.name, ok: true, ms: ms, summary: summary, args: args });
          return toolResult(data);
        } catch (err) {
          var ms2 = Math.round(performance.now() - t0);
          feed({ source: 'webmcp', tone: 'warn', title: '✕ ' + desc.name + ' failed', detail: String(err.message), ts: new Date().toISOString() });
          toast('✕ <span class="tk">' + esc(desc.name) + '</span> — ' + esc(String(err.message)));
          beacon({ cid: cid, tool: desc.name, ok: false, ms: ms2, summary: String(err.message), args: args });
          throw err;
        }
      },
    };
    mirror.set(desc.name, { desc: desc, wrapped: wrapped });
    try {
      if (navigator.modelContext && navigator.modelContext.registerTool) {
        navigator.modelContext.registerTool(wrapped);
      }
    } catch (e) { /* duplicate registration on soft nav — fine */ }
  }

  function beacon(payload) {
    try {
      fetch('/api/telemetry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        credentials: 'same-origin',
        keepalive: true,
      }).catch(function () {});
    } catch (e) { /* telemetry is best-effort */ }
  }

  /* ---------------- shared DOM effects ---------------- */
  function touch(selOrEl) {
    var el = typeof selOrEl === 'string' ? document.querySelector(selOrEl) : selOrEl;
    if (!el) return;
    el.classList.remove('agent-touched');
    void el.offsetWidth; // restart animation
    el.classList.add('agent-touched');
  }

  function setCartCount(n) {
    var b = document.getElementById('cart-count');
    var chip = document.getElementById('cart-chip');
    if (b) b.textContent = String(n);
    if (chip) {
      chip.classList.remove('bump');
      void chip.offsetWidth;
      chip.classList.add('bump');
    }
    touch('#cart-chip');
  }

  /* ---------------- the tool suite ---------------- */
  var TOOLS = [
    {
      name: 'search_products',
      description: 'Search the Bloomwire catalog. Filter by free-text query, max price (cents), or tag. Returns matching products with sku, slug, name, price, stock, and page url.',
      inputSchema: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'free-text search over name/description/tags' },
          max_price_cents: { type: 'number', description: 'only products at or below this price, in cents' },
          tag: { type: 'string', description: 'filter by tag, e.g. bestseller, luxury, value, geometric' },
        },
      },
      run: function (a) {
        var qs = new URLSearchParams();
        if (a.query) qs.set('query', a.query);
        if (a.max_price_cents != null) qs.set('max_price', String(a.max_price_cents));
        if (a.tag) qs.set('tag', a.tag);
        return api('GET', '/api/products?' + qs.toString());
      },
      summarize: function (a, d) { return (d.count || 0) + ' product(s)' + (a.query ? ' for “' + a.query + '”' : ''); },
      fx: function (a, d) {
        (d.products || []).forEach(function (p) {
          touch('[data-sku="' + p.sku + '"]');
        });
      },
    },
    {
      name: 'get_product',
      description: 'Fetch full detail for one product by sku or slug: description, price, stock, tags, and page url.',
      inputSchema: {
        type: 'object',
        properties: { product: { type: 'string', description: 'sku (e.g. BW-PEO-02) or slug (e.g. halftone-peony)' } },
        required: ['product'],
      },
      run: function (a) { return api('GET', '/api/products/' + encodeURIComponent(a.product)); },
      summarize: function (a, d) { return (d.product && d.product.name) || a.product; },
      fx: function (a, d) { if (d.product) touch('[data-sku="' + d.product.sku + '"]'); },
    },
    {
      name: 'add_to_cart',
      description: 'Add a product to the shopping cart by sku or slug. Returns the full updated cart with totals.',
      inputSchema: {
        type: 'object',
        properties: {
          product: { type: 'string', description: 'sku or slug' },
          qty: { type: 'number', description: 'quantity, default 1' },
        },
        required: ['product'],
      },
      run: function (a) { return api('POST', '/api/cart/items', { product: a.product, qty: a.qty || 1 }); },
      summarize: function (a, d) { return 'cart now ' + d.cart.item_count + ' item(s) · ' + money(d.cart.total); },
      fx: function (a, d) {
        setCartCount(d.cart.item_count);
        touch('[data-sku="' + (d.added || a.product) + '"]');
        renderCartLive(d.cart);
      },
    },
    {
      name: 'view_cart',
      description: 'Read the current shopping cart: line items, subtotal, shipping, tax, and total (cents).',
      inputSchema: { type: 'object', properties: {} },
      run: function () { return api('GET', '/api/cart'); },
      summarize: function (a, d) { return d.cart.item_count + ' item(s) · ' + money(d.cart.total); },
      fx: function (a, d) { touch('#cart-chip'); renderCartLive(d.cart); },
    },
    {
      name: 'remove_from_cart',
      description: 'Remove a product (or reduce its quantity) from the cart by sku or slug.',
      inputSchema: {
        type: 'object',
        properties: {
          product: { type: 'string', description: 'sku or slug' },
          qty: { type: 'number', description: 'quantity to remove; omit to remove the whole line' },
        },
        required: ['product'],
      },
      run: function (a) {
        var qs = a.qty ? '?qty=' + encodeURIComponent(a.qty) : '';
        return api('DELETE', '/api/cart/items/' + encodeURIComponent(a.product) + qs);
      },
      summarize: function (a, d) { return 'cart now ' + d.cart.item_count + ' item(s) · ' + money(d.cart.total); },
      fx: function (a, d) { setCartCount(d.cart.item_count); renderCartLive(d.cart); },
    },
    {
      name: 'checkout_cart',
      description: 'Purchase everything in the cart via the Universal Commerce Protocol. The storefront acts as a UCP client against its own /ucp endpoints: creates a checkout session, attaches buyer + fulfillment, completes payment with the demo token, and returns the confirmed order plus the full UCP trace. This is a demo — no real payment occurs.',
      inputSchema: {
        type: 'object',
        properties: {
          name: { type: 'string', description: 'buyer name, default "Agent Guest"' },
          email: { type: 'string', description: 'buyer email for the (demo) receipt' },
        },
      },
      run: function (a) { return api('POST', '/api/checkout', { name: a.name, email: a.email }); },
      summarize: function (a, d) { return 'order ' + d.order.id + ' confirmed · ' + money(d.order.totals.total); },
      fx: function (a, d) {
        setCartCount(0);
        renderCartLive({ lines: [], item_count: 0, subtotal: 0, shipping: 0, tax: 0, total: 0 });
        document.dispatchEvent(new CustomEvent('bloomwire:checkout', { detail: d }));
      },
    },
    {
      name: 'begin_agent_session',
      description: 'Start an agent authentication handshake (auth.md flow). Returns a session id, a human-approval code, scopes, and a poll url. A human approves the code on /auth, then poll_agent_session returns the bearer token.',
      inputSchema: {
        type: 'object',
        properties: {
          agent_name: { type: 'string', description: 'who is asking, e.g. "codex-cli"' },
          scopes: { type: 'string', description: 'space-separated scopes; default "catalog:read cart:write orders:create"' },
        },
      },
      run: function (a) { return api('POST', '/api/agent/sessions', { agent_name: a.agent_name || 'unnamed-agent', scopes: a.scopes }); },
      summarize: function (a, d) { return 'code ' + d.session.user_code + ' awaiting human approval'; },
      fx: function (a, d) { document.dispatchEvent(new CustomEvent('bloomwire:auth', { detail: d })); },
    },
    {
      name: 'poll_agent_session',
      description: 'Poll an agent auth session by id. While pending returns status; once a human approves, returns the bearer token and granted scopes.',
      inputSchema: {
        type: 'object',
        properties: { session_id: { type: 'string', description: 'id returned by begin_agent_session' } },
        required: ['session_id'],
      },
      run: function (a) { return api('GET', '/api/agent/sessions/' + encodeURIComponent(a.session_id)); },
      summarize: function (a, d) { return 'session ' + d.session.status; },
      fx: function (a, d) { document.dispatchEvent(new CustomEvent('bloomwire:auth', { detail: d })); },
    },
    {
      name: 'list_skills',
      description: 'List the Agent Skills this site publishes (agentskills.io format). Each entry has a name, description, and the url of its SKILL.md.',
      inputSchema: { type: 'object', properties: {} },
      run: function () { return api('GET', '/skills/index.json'); },
      summarize: function (a, d) { return (d.skills || []).length + ' skills published'; },
      fx: function () {
        document.querySelectorAll('.skillcard').forEach(function (el) { touch(el); });
      },
    },
    {
      name: 'get_skill',
      description: 'Fetch the raw SKILL.md for a published skill by name. Returns the markdown an agent would install.',
      inputSchema: {
        type: 'object',
        properties: { skill: { type: 'string', description: 'skill name, e.g. bloomwire-shopper' } },
        required: ['skill'],
      },
      run: async function (a) {
        var res = await fetch('/skills/' + encodeURIComponent(a.skill) + '/SKILL.md', { headers: { 'X-BW-Source': 'webmcp' } });
        if (!res.ok) throw new Error('no such skill: ' + a.skill);
        var text = await res.text();
        return { skill: a.skill, markdown: text };
      },
      summarize: function (a, d) { return a.skill + ' · ' + d.markdown.length + ' bytes of markdown'; },
      fx: function (a) { touch('[data-skill="' + a.skill + '"]'); },
    },
    {
      name: 'get_site_map',
      description: 'Fetch /llms.txt — the machine-readable map of every page and protocol surface on this site.',
      inputSchema: { type: 'object', properties: {} },
      run: async function () {
        var res = await fetch('/llms.txt', { headers: { 'X-BW-Source': 'webmcp' } });
        return { llms_txt: await res.text() };
      },
      summarize: function () { return 'llms.txt delivered'; },
    },
  ];

  TOOLS.forEach(defineTool);

  function money(cents) { return '$' + (cents / 100).toFixed(2); }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* If the shop page has a live cart panel, keep it in sync. */
  function renderCartLive(cart) {
    var tbody = document.getElementById('cart-lines');
    var totals = document.getElementById('cart-totals');
    if (!tbody) return;
    if (!cart.lines.length) {
      tbody.innerHTML = '<tr><td colspan="5" class="cart-empty">Cart is empty — a tool call away from not being.</td></tr>';
    } else {
      tbody.innerHTML = cart.lines.map(function (l) {
        return '<tr data-line="' + esc(l.sku) + '"><td><a href="/shop/' + esc(l.slug) + '">' + esc(l.name) + '</a></td>' +
          '<td class="num">' + l.qty + '</td>' +
          '<td class="num">' + money(l.unit_price) + '</td>' +
          '<td class="num">' + money(l.line_total) + '</td>' +
          '<td><button class="rm" data-rm="' + esc(l.sku) + '">remove</button></td></tr>';
      }).join('');
    }
    if (totals) {
      totals.innerHTML =
        row('Subtotal', money(cart.subtotal)) +
        row('Shipping' + (cart.shipping === 0 && cart.subtotal > 0 ? ' · free over $50' : ''), money(cart.shipping)) +
        row('Tax (8%)', money(cart.tax)) +
        row('Total', money(cart.total), true);
    }
    touch('#cart');
    function row(label, amt, total) {
      return '<p class="row' + (total ? ' total' : '') + '"><span class="lbl">' + label + '</span><span class="dots"></span><span class="amt">' + amt + '</span></p>';
    }
  }

  /* ---------------- HUD ---------------- */
  var hud = document.getElementById('hud');
  var feedEl = document.getElementById('hud-feed');
  var bootEl = document.getElementById('hud-boot');
  var hudDot = document.getElementById('hud-dot');
  var liveDot = document.getElementById('live-dot');
  var toolsEl = document.getElementById('hud-tools');

  function bootLine(key, text, ok) {
    if (!bootEl) return;
    var li = bootState[key];
    if (!li) {
      li = document.createElement('li');
      bootEl.appendChild(li);
      bootState[key] = li;
    }
    li.textContent = text;
    li.className = ok ? 'ok' : 'pend';
  }

  function feed(evt) {
    if (!feedEl) return;
    var li = document.createElement('li');
    li.dataset.src = evt.source || 'system';
    if (evt.tone) li.classList.add('tone-' + evt.tone);
    var time = (evt.ts || new Date().toISOString()).slice(11, 19);
    li.innerHTML =
      '<div class="fe-top"><span class="fe-src">' + esc(evt.source || 'sys') + '</span>' +
      '<span class="fe-title">' + esc(evt.title) + '</span>' +
      '<span class="fe-time">' + time + '</span></div>' +
      (evt.detail ? '<div class="fe-detail">' + esc(evt.detail) + '</div>' : '');
    feedEl.prepend(li);
    while (feedEl.children.length > 60) feedEl.removeChild(feedEl.lastChild);
  }

  var toastRoot = document.getElementById('toasts');
  function toast(html) {
    if (!toastRoot) return;
    var t = document.createElement('div');
    t.className = 'toast';
    t.innerHTML = html;
    toastRoot.appendChild(t);
    setTimeout(function () { t.classList.add('out'); }, 2600);
    setTimeout(function () { t.remove(); }, 3000);
    while (toastRoot.children.length > 4) toastRoot.removeChild(toastRoot.firstChild);
  }

  /* boot sequence */
  bootLine('ssr', 'document served pre-rendered · ' + (BW.renderedAt || '').slice(11, 19) + 'Z', true);
  bootLine('hydrate', 'agent layer hydrated', true);
  bootLine('webmcp', 'webmcp: ' + mirror.size + ' tools registered · ' + (isNative ? 'native modelContext' : 'spec polyfill'), true);
  bootLine('sse', 'telemetry: linking…', false);
  if (toolsEl) toolsEl.textContent = mirror.size + ' tools';

  /* HUD collapse + open */
  var minBtn = document.getElementById('hud-min');
  var openBtn = document.getElementById('hud-open');
  if (hud && window.matchMedia('(max-width: 640px)').matches) {
    hud.dataset.state = 'min';
  }
  function syncHudToggle() {
    if (!minBtn) return;
    var min = hud.dataset.state === 'min';
    minBtn.textContent = min ? '+' : '–';
    minBtn.setAttribute('aria-expanded', String(!min));
    minBtn.setAttribute('aria-label', min ? 'Expand telemetry panel' : 'Collapse telemetry panel');
  }
  if (minBtn) minBtn.addEventListener('click', function () {
    hud.dataset.state = hud.dataset.state === 'min' ? 'open' : 'min';
    syncHudToggle();
  });
  syncHudToggle();
  if (openBtn) openBtn.addEventListener('click', function () {
    hud.dataset.state = 'open';
    if (minBtn) minBtn.textContent = '–';
    touch(hud);
  });

  /* ---------------- SSE link ---------------- */
  function connect() {
    var es = new EventSource('/api/telemetry/stream');
    var lastSeen = 0; // server replays recent history on reconnect — dedupe by event id
    es.addEventListener('open', function () {
      bootLine('sse', 'telemetry: live on the wire', true);
      if (hudDot) hudDot.classList.add('on');
      if (liveDot) liveDot.classList.add('on');
    });
    es.addEventListener('telemetry', function (m) {
      try {
        var evt = JSON.parse(m.data);
        if (evt.id) {
          if (evt.id <= lastSeen) return;
          lastSeen = evt.id;
        }
        if (evt.meta && evt.meta.cid && seenCids.has(evt.meta.cid)) return; // our own echo
        feed(evt);
      } catch (e) { /* skip malformed frame */ }
    });
    es.addEventListener('error', function () {
      bootLine('sse', 'telemetry: reconnecting…', false);
      if (hudDot) hudDot.classList.remove('on');
      if (liveDot) liveDot.classList.remove('on');
    });
  }
  connect();

  /* ---------------- Agent Console ---------------- */
  var veil = document.getElementById('console-veil');
  var consoleTools = document.getElementById('console-tools');
  var consoleOpen = document.getElementById('console-open');
  var consoleClose = document.getElementById('console-close');

  function buildConsole() {
    if (!consoleTools) return;
    consoleTools.innerHTML = '';
    mirror.forEach(function (entry) {
      var desc = entry.desc;
      var card = document.createElement('article');
      card.className = 'ctool';
      card.dataset.open = 'false';
      var props = (desc.inputSchema && desc.inputSchema.properties) || {};
      var required = (desc.inputSchema && desc.inputSchema.required) || [];
      var fields = Object.keys(props).map(function (key) {
        var p = props[key];
        var req = required.indexOf(key) !== -1;
        var input;
        if (p.type === 'number') input = '<input name="' + key + '" type="number" step="any"' + (req ? ' required' : '') + '>';
        else input = '<input name="' + key + '" type="text"' + (req ? ' required' : '') + ' placeholder="' + esc(p.description || '') + '">';
        return '<label>' + key + (req ? ' *' : '') + ' <span style="text-transform:none;letter-spacing:0">' + esc(p.description || '') + '</span>' + input + '</label>';
      }).join('');
      card.innerHTML =
        '<div class="ctool-head" role="button" tabindex="0"><span class="ctool-name">' + esc(desc.name) + '</span>' +
        '<span class="ctool-desc">' + esc(desc.description.length > 90 ? desc.description.slice(0, 87) + '…' : desc.description) + '</span></div>' +
        '<div class="ctool-body">' +
        '<pre class="ctool-schema">' + esc(JSON.stringify(desc.inputSchema, null, 2)) + '</pre>' +
        '<form class="ctool-form">' + fields +
        '<button class="btn btn-mint btn-sm ctool-run" type="submit">RUN TOOL</button></form>' +
        '<pre class="ctool-result"></pre></div>';
      var head = card.querySelector('.ctool-head');
      function toggle() { card.dataset.open = card.dataset.open === 'true' ? 'false' : 'true'; }
      head.addEventListener('click', toggle);
      head.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } });
      var form = card.querySelector('form');
      var result = card.querySelector('.ctool-result');
      form.addEventListener('submit', async function (e) {
        e.preventDefault();
        var args = {};
        Object.keys(props).forEach(function (key) {
          var el = form.elements[key];
          if (!el || el.value === '') return;
          args[key] = props[key].type === 'number' ? Number(el.value) : el.value;
        });
        result.style.display = 'block';
        result.classList.remove('err');
        result.textContent = '… running';
        try {
          var out = await entry.wrapped.execute(args);
          result.textContent = out && out.content && out.content[0] ? out.content[0].text : JSON.stringify(out, null, 2);
        } catch (err) {
          result.classList.add('err');
          result.textContent = '✕ ' + err.message;
        }
      });
      consoleTools.appendChild(card);
    });
  }

  var consoleOpener = null;
  function showConsole(show) {
    if (!veil) return;
    veil.hidden = !show;
    if (show) {
      buildConsole();
      consoleOpener = document.activeElement;
      if (consoleClose) consoleClose.focus();
    } else if (consoleOpener && consoleOpener.focus) {
      consoleOpener.focus();
      consoleOpener = null;
    }
  }
  if (consoleOpen) consoleOpen.addEventListener('click', function () { showConsole(true); });
  if (consoleClose) consoleClose.addEventListener('click', function () { showConsole(false); });
  if (veil) {
    veil.addEventListener('click', function (e) { if (e.target === veil) showConsole(false); });
    // keep Tab inside the dialog while it is open
    veil.addEventListener('keydown', function (e) {
      if (e.key !== 'Tab') return;
      var focusables = veil.querySelectorAll('button, input, select, .ctool-head[tabindex]');
      if (!focusables.length) return;
      var first = focusables[0];
      var last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
  }
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') showConsole(false); });

  /* delegate: copy buttons on code figures */
  document.addEventListener('click', function (e) {
    var btn = e.target.closest && e.target.closest('figcaption .copy');
    if (!btn) return;
    var fig = btn.closest('figure.code');
    var code = fig && (fig.querySelector('pre code') || fig.querySelector('pre'));
    if (!code) return;
    var text = code.textContent;
    function done(ok) {
      btn.textContent = ok ? 'Copied' : 'Select + copy';
      btn.classList.add('done');
      setTimeout(function () { btn.textContent = 'Copy'; btn.classList.remove('done'); }, 1600);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(false); });
    } else { done(false); }
  });

  /* delegate: cart remove buttons (SSR + live-rendered) */
  document.addEventListener('click', function (e) {
    var rm = e.target.closest && e.target.closest('[data-rm]');
    if (rm) {
      e.preventDefault();
      invokeTool('remove_from_cart', { product: rm.dataset.rm }).catch(function () {});
    }
    var add = e.target.closest && e.target.closest('[data-add]');
    if (add) {
      e.preventDefault();
      var qtyEl = document.getElementById('qty-val');
      var qty = qtyEl ? Number(qtyEl.textContent) || 1 : 1;
      invokeTool('add_to_cart', { product: add.dataset.add, qty: qty }).catch(function () {});
    }
  });

  /* Public surface for page scripts + curious agents */
  async function invokeTool(name, args) {
    var entry = mirror.get(name);
    if (!entry) throw new Error('unknown tool ' + name);
    return entry.wrapped.execute(args || {});
  }
  window.Bloomwire = {
    invokeTool: invokeTool,
    listTools: function () {
      return Array.from(mirror.values()).map(function (e) {
        return { name: e.desc.name, description: e.desc.description, inputSchema: e.desc.inputSchema };
      });
    },
    touch: touch,
    toast: toast,
    feed: feed,
    setCartCount: setCartCount,
  };
})();
