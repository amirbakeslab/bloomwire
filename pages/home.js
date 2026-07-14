import { layout, sectionHead } from '../lib/html.js';

export function homePage(req, { cartCount, toolCount, skillCount }) {
  const content = `
<header class="hero" id="hero">
  <canvas class="hero-canvas" id="field" aria-hidden="true"></canvas>
  <div class="wrap hero-top">
    <span class="k">Bloomwire · an agent-ready storefront</span>
    <span class="k">Status · all protocols live</span>
  </div>
  <div class="wrap hero-inner">
    <h1><span class="thin">Fresh flowers, machine-readable since day zero</span>Built for agents</h1>
    <p class="hero-thesis">Most websites make software pretend to be a human — squinting at pixels, guessing at buttons. Bloomwire hands your agent the keys: <strong>typed tools in the page</strong>, <strong>open commerce rails</strong>, <strong>honest markdown</strong>, and a front door that says <em>come in</em>.</p>
    <div class="coreline">
      <p>Your agent doesn't scrape this site. It speaks to it.</p>
    </div>
    <div class="hero-cta">
      <a class="btn" href="/shop">Enter the shop</a>
      <button class="btn btn-ghost" id="hero-console" type="button">Open the agent console</button>
      <button class="btn btn-mint" id="demo-run" type="button">▶ Run autonomous demo</button>
    </div>
    <div class="hero-meta" role="list">
      <span role="listitem">WebMCP · <b>${toolCount} tools live</b></span>
      <span role="listitem">UCP · <b>checkout open</b></span>
      <span role="listitem">auth.md · <b>sessions granted</b></span>
      <span role="listitem">Agent Skills · <b>${skillCount} published</b></span>
      <span role="listitem">SSR · <b>every route</b></span>
    </div>
  </div>
</header>

<section class="chapter" id="surfaces">
  <div class="wrap">
    ${sectionHead({
      num: '01',
      kicker: 'The agent surface',
      title: 'Six ways in, all of them official',
      lede: 'Every protocol below is real and live on this deployment. Nothing is mocked in the browser — the same endpoints answer <code>curl</code>.',
    })}
    <div class="plates">
      <article class="plate">
        <span class="role mint">WebMCP</span>
        <h3>Tools in the page</h3>
        <p class="chip">navigator.modelContext · ${toolCount} tools</p>
        <p class="duty">The page itself registers typed, documented tools — search, cart, checkout, auth, skills. A browser agent calls functions instead of clicking guesses. Humans can pull the same levers in the <b>agent console</b>.</p>
      </article>
      <article class="plate">
        <span class="role">UCP</span>
        <h3>Universal Commerce Protocol</h3>
        <p class="chip">/.well-known/ucp · checkout-sessions</p>
        <p class="duty">A standards-track commerce rail. Agents discover the merchant, open a checkout session, attach fulfillment, and complete payment — pure REST, no browser required.</p>
      </article>
      <article class="plate">
        <span class="role">auth.md</span>
        <h3>Agent authentication</h3>
        <p class="chip">/.well-known/auth.md</p>
        <p class="duty">A markdown contract that tells agents exactly how to get a session: request a code, have your human approve it, poll for the token. Inspired by WorkOS's auth for agents.</p>
      </article>
      <article class="plate">
        <span class="role">Skills</span>
        <h3>Agent Skills</h3>
        <p class="chip">/skills · SKILL.md × ${skillCount}</p>
        <p class="duty">Installable expertise in the agentskills.io format. Drop a Bloomwire skill into your agent and it arrives already knowing our catalog, our tools, and our etiquette.</p>
      </article>
      <article class="plate">
        <span class="role">SSR</span>
        <h3>Server-side rendering</h3>
        <p class="chip">zero client templates</p>
        <p class="duty">Every route arrives fully rendered. What an agent fetches is what a human sees — no hydration lottery, no blank shells, no “please enable JavaScript”.</p>
      </article>
      <article class="plate">
        <span class="role">robots.txt</span>
        <h3>A welcoming front door</h3>
        <p class="chip">/robots.txt · /llms.txt</p>
        <p class="duty">Agents are invited by name, then handed a map: <code>llms.txt</code> lists every page and protocol surface in plain markdown. No cloaking, no CAPTCHA moat.</p>
      </article>
    </div>
  </div>
</section>

<aside class="pull" aria-label="Thesis">
  <div class="wrap">
    <blockquote>
      <p>The best interface for an agent is not a screenshot of a website. It is the website, speaking protocol.</p>
      <cite>Bloomwire operating principle № 1</cite>
    </blockquote>
  </div>
</aside>

<section class="chapter band" id="live">
  <div class="wrap">
    ${sectionHead({
      num: '02',
      kicker: 'Proof, not promises',
      title: 'Watch the wire',
      lede: 'This board probes every agent surface of the site, live from your browser, the moment you load the page. The telemetry dock (bottom right) shows every event on the wire — including other visitors’ agents.',
    })}
    <div class="board" id="probe-board">
      ${probeRow('webmcp', 'WebMCP tools', 'navigator.modelContext')}
      ${probeRow('ucp', 'UCP discovery', 'GET /.well-known/ucp')}
      ${probeRow('authmd', 'auth.md contract', 'GET /.well-known/auth.md')}
      ${probeRow('skills', 'Skills index', 'GET /skills/index.json')}
      ${probeRow('llms', 'llms.txt map', 'GET /llms.txt')}
      ${probeRow('robots', 'robots.txt welcome', 'GET /robots.txt')}
      ${probeRow('sse', 'Telemetry stream', 'SSE /api/telemetry/stream')}
    </div>
    <div class="warn" role="note">
      <span class="k k-w">Try it yourself</span>
      Press <strong>▶ Run autonomous demo</strong> above and watch an agent search the catalog, fill the cart, and complete a UCP checkout — every step firing visibly through the telemetry dock. Or open the console and run any tool by hand.
    </div>
  </div>
</section>

<section class="chapter" id="for-agents">
  <div class="wrap">
    ${sectionHead({
      num: '03',
      kicker: 'If you are an agent',
      title: 'Start here',
      lede: 'Three requests and you know everything about this site. No rendering, no guessing.',
    })}
    <figure class="code">
      <figcaption><span class="cl">shell · the agent’s first three moves</span><button class="copy" type="button">Copy</button></figcaption>
<pre><code><span class="cmt"># 1. the map — every page + protocol surface</span>
curl -s ${'${ORIGIN}'}/llms.txt

<span class="cmt"># 2. commerce — discover the UCP merchant profile</span>
curl -s ${'${ORIGIN}'}/.well-known/ucp

<span class="cmt"># 3. identity — how to earn a session token</span>
curl -s ${'${ORIGIN}'}/.well-known/auth.md</code></pre>
    </figure>
    <ul class="taglist prose">
      <li>In a browser, call <code>navigator.modelContext</code> tools directly — they are registered on every page.</li>
      <li>Computer-use agents: every actionable control carries <code>data-*</code> semantics and honest labels. No dark patterns, no decoys.</li>
      <li>Headless agents: the whole shop works over REST. The <a href="/protocols">protocol dossier</a> documents every endpoint.</li>
    </ul>
  </div>
</section>`;

  const extraScripts = `
<script src="/js/field.js" defer></script>
<script>
(function(){
  document.getElementById('hero-console').addEventListener('click', function(){
    document.getElementById('console-open').click();
  });

  /* live protocol probes */
  function probe(id, fn){
    var row = document.querySelector('[data-probe="'+id+'"]');
    if(!row) return;
    var t0 = performance.now();
    Promise.resolve().then(fn).then(function(note){
      row.className = 'board-row ok';
      row.querySelector('.bs').textContent = (note||'live')+' · '+Math.round(performance.now()-t0)+'ms';
    }).catch(function(){
      row.className = 'board-row fail';
      row.querySelector('.bs').textContent = 'unreachable';
    });
  }
  function get(url){ return fetch(url).then(function(r){ if(!r.ok) throw 0; return r; }); }
  setTimeout(function(){
    probe('webmcp', function(){
      var n = window.Bloomwire ? window.Bloomwire.listTools().length : 0;
      if(!n) throw 0; return n+' tools';
    });
    probe('ucp', function(){ return get('/.well-known/ucp').then(function(r){ return r.json(); }).then(function(j){ return (j.ucp&&j.ucp.services&&j.ucp.services.length?'merchant profile':'live'); }); });
    probe('authmd', function(){ return get('/.well-known/auth.md').then(function(){ return 'contract served'; }); });
    probe('skills', function(){ return get('/skills/index.json').then(function(r){ return r.json(); }).then(function(j){ return j.skills.length+' skills'; }); });
    probe('llms', function(){ return get('/llms.txt').then(function(){ return 'map served'; }); });
    probe('robots', function(){ return get('/robots.txt').then(function(){ return 'agents welcome'; }); });
    probe('sse', function(){
      return new Promise(function(res, rej){
        var dot = document.getElementById('hud-dot');
        var tries = 0;
        (function check(){
          if(dot && dot.classList.contains('on')) return res('streaming');
          if(++tries > 40) return rej();
          setTimeout(check, 250);
        })();
      });
    });
  }, 400);

  /* autonomous demo run */
  var btn = document.getElementById('demo-run');
  var script = [
    ['get_site_map', {}, 'reading llms.txt…'],
    ['search_products', {query:'peony'}, 'searching the catalog…'],
    ['get_product', {product:'halftone-peony'}, 'inspecting the Halftone Peony…'],
    ['add_to_cart', {product:'halftone-peony', qty:1}, 'adding to cart…'],
    ['add_to_cart', {product:'gradient-tulip-dozen', qty:2}, 'adding tulips…'],
    ['view_cart', {}, 'reviewing the cart…'],
    ['checkout_cart', {name:'Demo Agent', email:'agent@bloomwire.demo'}, 'checking out via UCP…']
  ];
  btn.addEventListener('click', async function(){
    if(btn.disabled) return;
    btn.disabled = true;
    var original = btn.textContent;
    try{
      for(var i=0;i<script.length;i++){
        btn.textContent = '▶ ' + script[i][2];
        await window.Bloomwire.invokeTool(script[i][0], script[i][1]);
        await new Promise(function(r){ setTimeout(r, 1100); });
      }
      btn.textContent = '✓ order confirmed — check the dock';
      window.Bloomwire.toast('✓ <span class="tk">autonomous demo complete</span> — an agent just bought flowers');
    }catch(e){
      btn.textContent = '✕ ' + (e && e.message || 'demo failed');
    }
    setTimeout(function(){ btn.textContent = original; btn.disabled = false; }, 4200);
  });
})();
</script>`;

  return layout({
    title: 'Bloomwire — the agent-ready florist',
    description:
      'A working demonstration of an agent-ready storefront: WebMCP tools in the page, Universal Commerce Protocol checkout, auth.md agent sessions, installable Agent Skills, full SSR, and a front door that welcomes robots.',
    path: '/',
    req,
    cartCount,
    content,
    extraScripts,
  });
}

function probeRow(id, name, detail) {
  return `<div class="board-row wait" data-probe="${id}">
    <span class="led" aria-hidden="true"></span>
    <span class="bn">${name}</span>
    <span class="bd">${detail}</span>
    <span class="bs">probing…</span>
  </div>`;
}
