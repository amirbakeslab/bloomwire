import { layout, sectionHead, esc } from '../lib/html.js';
import { flowerSVG } from '../lib/art.js';
import { money } from '../lib/store.js';

export function shopPage(req, { products, cart }) {
  const cards = products.map(productCard).join('');
  const content = `
<section class="chapter" style="padding-top:clamp(34px,6vh,64px)">
  <div class="wrap">
    ${sectionHead({
      num: '01',
      kicker: 'The catalog is an API',
      title: 'Fresh stems, typed objects',
      lede: 'Every flower below is simultaneously a product card for you and a JSON object for your agent. Add-to-cart buttons and the <code>add_to_cart</code> WebMCP tool hit the same code path — watch the telemetry dock light up either way.',
    })}
    <div class="prodgrid" id="catalog">
      ${cards}
    </div>
  </div>
</section>

<section class="chapter inkband" id="cart" aria-label="Cart and checkout">
  <div class="wrap">
    ${sectionHead({
      num: '02',
      kicker: 'Session-scoped, server-backed',
      title: 'Your cart',
      lede: 'Rendered on the server, mutated by tools. Remove buttons, agent calls, and raw REST all converge on the same cart.',
    })}
    <div class="cartpanel" data-agent-target="cart-panel">
      <div class="cp-head"><span class="k k-w">Cart · live</span><span class="k">POST /api/cart/items · DELETE /api/cart/items/:sku</span></div>
      <div style="overflow-x:auto">
      <table class="carttable">
        <thead><tr><th>Item</th><th class="num">Qty</th><th class="num">Unit</th><th class="num">Total</th><th></th></tr></thead>
        <tbody id="cart-lines">${cartLines(cart)}</tbody>
      </table>
      </div>
      <div class="receipt" id="cart-totals">${cartTotals(cart)}</div>
    </div>

    <h3>Checkout — via the Universal Commerce Protocol</h3>
    <p class="prose">Pressing the button below does not run private checkout code. The storefront becomes a <strong>UCP client of itself</strong>: it walks the same REST rail any external agent would use, and the trace renders live as each hop completes.</p>
    <form id="checkout-form" class="pd-actions" style="margin-top:18px" autocomplete="off">
      <label class="k" style="display:flex;flex-direction:column;gap:6px">buyer
        <input name="name" type="text" value="Ada Lovelace" style="background:rgba(2,2,20,.8);border:1px solid var(--line-strong);color:var(--white);font-family:var(--mono);font-size:.85rem;padding:10px 12px;border-radius:2px;min-width:200px">
      </label>
      <label class="k" style="display:flex;flex-direction:column;gap:6px">email · demo receipt
        <input name="email" type="email" value="ada@example.com" style="background:rgba(2,2,20,.8);border:1px solid var(--line-strong);color:var(--white);font-family:var(--mono);font-size:.85rem;padding:10px 12px;border-radius:2px;min-width:220px">
      </label>
      <button class="btn btn-mint" id="checkout-btn" type="submit" style="align-self:flex-end">Checkout via UCP</button>
    </form>

    <div class="ucpflow" id="ucp-flow" data-agent-target="ucp-trace">
      <span class="k k-w">Universal Commerce Protocol · live trace</span>
      <ol class="ucp-steps" id="ucp-steps">
        ${defaultSteps()}
      </ol>
    </div>

    <div id="order-result" hidden></div>
  </div>
</section>`;

  const extraScripts = `
<script>
(function(){
  var form = document.getElementById('checkout-form');
  form.addEventListener('submit', function(e){
    e.preventDefault();
    var btn = document.getElementById('checkout-btn');
    btn.disabled = true;
    window.Bloomwire.invokeTool('checkout_cart', {
      name: form.elements.name.value,
      email: form.elements.email.value
    }).catch(function(){}).finally(function(){ btn.disabled = false; });
  });

  document.addEventListener('bloomwire:checkout', function(e){
    var d = e.detail;
    var steps = d.trace || [];
    var ol = document.getElementById('ucp-steps');
    ol.innerHTML = steps.map(function(s, i){
      return '<li class="ucp-step" data-step="'+i+'">'+
        '<span class="ucp-node">'+(i+1)+'</span>'+
        '<div><div class="us-t">'+escq(s.label)+'</div>'+
        '<div class="us-d">'+escq(s.endpoint)+' · '+escq(s.status)+' · '+s.ms+'ms</div></div></li>';
    }).join('');
    window.Bloomwire.touch('#ucp-flow');
    var i = 0;
    (function tick(){
      var li = ol.querySelector('[data-step="'+i+'"]');
      if(!li) return orderPanel(d);
      li.classList.add('active');
      setTimeout(function(){
        li.classList.remove('active');
        li.classList.add('done');
        i++;
        tick();
      }, 520);
    })();
  });

  function orderPanel(d){
    var o = d.order;
    var el = document.getElementById('order-result');
    el.hidden = false;
    el.innerHTML = '<article class="plate" style="margin-top:26px">'+
      '<span class="role mint">Order confirmed</span>'+
      '<h3>'+escq(o.id)+'</h3>'+
      '<dl><dt>Status</dt><dd>'+escq(o.status)+'</dd>'+
      '<dt>Total</dt><dd>$'+(o.totals.total/100).toFixed(2)+'</dd>'+
      '<dt>Courier ETA</dt><dd>'+escq(o.fulfillment.eta)+'</dd>'+
      '<dt>Rail</dt><dd>Universal Commerce Protocol</dd></dl>'+
      '<p class="duty">Confirmed through the same public UCP endpoints any external agent can call. This is a demonstration — no payment was collected and no flowers are en route (sadly).</p></article>';
    window.Bloomwire.touch('#order-result');
    var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({behavior: reduced ? 'auto' : 'smooth', block:'center'});
  }

  function escq(s){
    return String(s).replace(/[&<>"']/g, function(c){
      return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];
    });
  }
})();
</script>`;

  return layout({
    title: 'Shop — Bloomwire',
    description:
      'The Bloomwire catalog: eight generative flowers, each one a product card for humans and a typed API object for agents. Checkout runs on the Universal Commerce Protocol.',
    path: '/shop',
    req,
    cartCount: cart.item_count,
    content,
    extraScripts,
  });
}

export function productPage(req, { product, cart }) {
  const p = product;
  const stockClass = p.stock === 0 ? 'out' : p.stock < 10 ? 'low' : '';
  const jsonld = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: p.name,
    sku: p.sku,
    description: p.description,
    offers: {
      '@type': 'Offer',
      price: (p.price / 100).toFixed(2),
      priceCurrency: 'USD',
      availability: p.stock > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
    },
  };
  const content = `
<section class="chapter" style="padding-top:clamp(30px,5vh,52px)">
  <div class="wrap">
    <nav class="breadcrumb" aria-label="Breadcrumb"><a href="/shop">Shop</a> <span aria-hidden="true">//</span> <span>${esc(p.name)}</span></nav>
    <div class="pd">
      <div class="pd-art" data-sku="${esc(p.sku)}">${flowerSVG(p, { size: 480 })}</div>
      <div>
        <p class="k">${esc(p.sku)} · ${p.tags.map(esc).join(' · ')}</p>
        <h1>${esc(p.name)}</h1>
        <p class="pd-price">${money(p.price)}</p>
        <p class="pd-desc">${esc(p.description)}</p>
        <div class="pd-actions">
          <div class="qty" role="group" aria-label="Quantity">
            <button type="button" id="qty-minus" aria-label="Decrease quantity">−</button>
            <output id="qty-val" aria-live="polite">1</output>
            <button type="button" id="qty-plus" aria-label="Increase quantity">+</button>
          </div>
          <button class="btn" data-add="${esc(p.slug)}" ${p.stock === 0 ? 'disabled' : ''}>${p.stock === 0 ? 'Out of stock' : 'Add to cart'}</button>
          <a class="btn btn-ghost" href="/shop#cart">Go to cart</a>
        </div>
        <div class="pd-meta">
          <span>Stock · <b class="${stockClass}">${p.stock}</b></span>
          <span>Freshness · <b>48h guarantee</b></span>
          <span>Rendering · <b>server-side</b></span>
        </div>
        <figure class="code" style="margin-top:30px">
          <figcaption><span class="cl">for agents · the equivalent tool call</span><button class="copy" type="button">Copy</button></figcaption>
<pre><code><span class="cmt">// this page registers add_to_cart on navigator.modelContext (WebMCP).</span>
<span class="cmt">// browser agents call it natively; from this page's console you can too:</span>
await Bloomwire.invokeTool(<span class="mint">"add_to_cart"</span>, {
  product: <span class="mint">"${esc(p.slug)}"</span>,
  qty: 1
})</code></pre>
        </figure>
      </div>
    </div>
  </div>
</section>`;

  const extraScripts = `
<script>
(function(){
  var val = document.getElementById('qty-val');
  document.getElementById('qty-plus').addEventListener('click', function(){
    val.textContent = Math.min(99, (Number(val.textContent)||1) + 1);
  });
  document.getElementById('qty-minus').addEventListener('click', function(){
    val.textContent = Math.max(1, (Number(val.textContent)||1) - 1);
  });
})();
</script>`;

  return layout({
    title: `${p.name} — Bloomwire`,
    description: `${p.name}: ${p.tagline} ${money(p.price)}, ${p.stock} in stock. Purchasable by humans and agents alike.`,
    path: `/shop/${p.slug}`,
    req,
    cartCount: cart.item_count,
    content,
    extraHead: `<script type="application/ld+json">${JSON.stringify(jsonld)}</script>`,
    extraScripts,
  });
}

function productCard(p) {
  const stockClass = p.stock === 0 ? 'out' : p.stock < 10 ? 'low' : '';
  const stockLabel = p.stock === 0 ? 'sold out' : p.stock < 10 ? `only ${p.stock} left` : `${p.stock} in stock`;
  return `<article class="prod" data-sku="${esc(p.sku)}" data-slug="${esc(p.slug)}">
    <span class="sku">${esc(p.sku)}</span>
    <a class="prod-art" href="/shop/${esc(p.slug)}" aria-label="${esc(p.name)} detail page">${flowerSVG(p)}</a>
    <div class="prod-body">
      <h3 class="prod-name"><a href="/shop/${esc(p.slug)}">${esc(p.name)}</a></h3>
      <p class="prod-tag">${esc(p.tagline)}</p>
      <div class="chips">${p.tags.map((t) => `<span class="chip-t">${esc(t)}</span>`).join('')}</div>
      <div class="prod-row">
        <span class="prod-price">${money(p.price)}</span>
        <span class="prod-stock ${stockClass}">${stockLabel}</span>
      </div>
      <button class="btn btn-sm" data-add="${esc(p.slug)}" ${p.stock === 0 ? 'disabled' : ''} style="margin-top:8px;justify-content:center">${p.stock === 0 ? 'Out of stock' : 'Add to cart'}</button>
    </div>
  </article>`;
}

function cartLines(cart) {
  if (!cart.lines.length) {
    return '<tr><td colspan="5" class="cart-empty">Cart is empty — a tool call away from not being.</td></tr>';
  }
  return cart.lines
    .map(
      (l) => `<tr data-line="${esc(l.sku)}">
      <td><a href="/shop/${esc(l.slug)}">${esc(l.name)}</a></td>
      <td class="num">${l.qty}</td>
      <td class="num">${money(l.unit_price)}</td>
      <td class="num">${money(l.line_total)}</td>
      <td><button class="rm" data-rm="${esc(l.sku)}">remove</button></td>
    </tr>`
    )
    .join('');
}

function cartTotals(cart) {
  const row = (label, amt, total = false) =>
    `<p class="row${total ? ' total' : ''}"><span class="lbl">${label}</span><span class="dots" aria-hidden="true"></span><span class="amt">${amt}</span></p>`;
  return (
    row('Subtotal', money(cart.subtotal)) +
    row(`Shipping${cart.shipping === 0 && cart.subtotal > 0 ? ' · free over $50' : ''}`, money(cart.shipping)) +
    row('Tax (8%)', money(cart.tax)) +
    row('Total', money(cart.total), true)
  );
}

function defaultSteps() {
  const steps = [
    ['Discover merchant', 'GET /.well-known/ucp'],
    ['Create checkout session', 'POST /checkout-sessions'],
    ['Select fulfillment destination', 'PUT /checkout-sessions/:id'],
    ['Select courier option', 'PUT /checkout-sessions/:id'],
    ['Complete payment (demo token)', 'POST /checkout-sessions/:id/complete'],
  ];
  return steps
    .map(
      ([t, d], i) => `<li class="ucp-step">
      <span class="ucp-node">${i + 1}</span>
      <div><div class="us-t">${t}</div><div class="us-d">${d} · awaiting checkout</div></div>
    </li>`
    )
    .join('');
}
