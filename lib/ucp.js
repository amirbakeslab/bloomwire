// Universal Commerce Protocol merchant endpoints, shaped to match the
// UCP samples repo happy path (flower_shop):
//
//   GET  /.well-known/ucp                      discovery
//   POST /checkout-sessions                    create session
//   GET  /checkout-sessions/:id                read session
//   PUT  /checkout-sessions/:id                update (items, discounts, fulfillment)
//   POST /checkout-sessions/:id/complete       tokenized payment → order
//   GET  /orders/:id                           confirmed order
//
// Totals are an array whose last entry is the grand total (the sample client
// reads totals[-1].amount). The demo payment handler accepts the tokens
// "success_token" and "demo-ok"; everything else is declined by design.

import { randomUUID } from 'node:crypto';
import express from 'express';
import { getProduct, createOrder, getOrder, httpError } from './store.js';
import { publish } from './bus.js';

export const UCP_VERSION = '2026-01-11';
const PAYMENT_HANDLER = {
  id: 'mock_payment_handler',
  name: 'Bloomwire Demo Payments',
  version: UCP_VERSION,
  accepted_credentials: ['token'],
  note: 'Demo handler. Tokens "success_token" and "demo-ok" succeed; all others decline.',
};
const SESSION_TTL_MS = 30 * 60 * 1000;
const DISCOUNTS = { '10OFF': { type: 'percent', value: 10, display_text: '10% off (10OFF)' } };

const sessions = new Map();

export function ucpDiscovery(origin = '') {
  return {
    ucp: {
      version: UCP_VERSION,
      name: 'Bloomwire',
      description: 'Agent-ready florist. Demonstration merchant — no real charges.',
      services: [
        { type: 'shopping', rest_endpoint: `${origin}/checkout-sessions`, schema_version: UCP_VERSION },
      ],
      capabilities: ['checkout_sessions', 'discount_codes', 'fulfillment_options', 'order_permalinks'],
      payment_handlers: {
        mock: [PAYMENT_HANDLER],
      },
      links: {
        catalog: `${origin}/api/products`,
        auth: `${origin}/auth.md`,
        site_map: `${origin}/llms.txt`,
        skills: `${origin}/skills/index.json`,
      },
    },
  };
}

export function ucpRouter() {
  const router = express.Router();
  router.use(express.json({ limit: '128kb' }));

  router.post('/checkout-sessions', (req, res) => {
    const body = req.body || {};
    evictSessions();
    const session = {
      id: `chk_${randomUUID().slice(0, 10)}`,
      status: 'incomplete',
      currency: body.currency || 'USD',
      line_items: [],
      buyer: sanitizeBuyer(body.buyer),
      payment: {
        instruments: body.payment?.instruments || [],
        selected_instrument_id: body.payment?.selected_instrument_id ?? null,
        handlers: [PAYMENT_HANDLER],
      },
      discounts: { codes: [], applied: [] },
      fulfillment: null,
      created_at: new Date().toISOString(),
      expires_at: new Date(Date.now() + SESSION_TTL_MS).toISOString(),
      messages: [],
    };
    try {
      session.line_items = buildLineItems(body.line_items);
    } catch (err) {
      return fail(req, res, err.status || 400, err.message, 'create checkout session');
    }
    recompute(session);
    sessions.set(session.id, session);
    emit(req, 'ok', `checkout session ${session.id} opened`, `${session.line_items.length} line item(s) · total ${cents(total(session))}`);
    res.status(201).json(view(session));
  });

  router.get('/checkout-sessions/:id', (req, res) => {
    const session = live(req.params.id);
    if (!session) return fail(req, res, 404, `no such checkout session "${req.params.id}"`, 'read checkout session');
    emit(req, 'info', `checkout session ${session.id} read`, `status ${session.status}`);
    res.json(view(session));
  });

  router.put('/checkout-sessions/:id', (req, res) => {
    const session = live(req.params.id);
    if (!session) return fail(req, res, 404, `no such checkout session "${req.params.id}"`, 'update checkout session');
    if (session.status === 'completed') {
      return fail(req, res, 409, 'session already completed', 'update checkout session');
    }
    const body = req.body || {};
    // Updates are atomic: a rejected PUT must not half-mutate the session,
    // or complete() would charge totals that never passed validation.
    const backup = {
      line_items: session.line_items,
      buyer: session.buyer,
      discounts: session.discounts,
      fulfillment: session.fulfillment,
      messages: session.messages,
    };
    try {
      session.discounts = { codes: [...session.discounts.codes], applied: [...session.discounts.applied] };
      if (body.line_items) session.line_items = buildLineItems(body.line_items, { allowIds: true });
      if (body.buyer) session.buyer = sanitizeBuyer(body.buyer);
      applyDiscounts(session, body.discounts);
      applyFulfillment(session, body.fulfillment);
    } catch (err) {
      Object.assign(session, backup);
      return fail(req, res, err.status || 400, err.message, 'update checkout session');
    }
    recompute(session);
    emit(req, 'ok', `checkout session ${session.id} updated`, updateSummary(session, body));
    res.json(view(session));
  });

  router.post('/checkout-sessions/:id/complete', (req, res) => {
    const session = live(req.params.id);
    if (!session) return fail(req, res, 404, `no such checkout session "${req.params.id}"`, 'complete checkout');
    if (session.status === 'completed') {
      return fail(req, res, 409, 'session already completed', 'complete checkout');
    }
    if (!session.line_items.length) {
      return fail(req, res, 400, 'cannot complete an empty checkout session', 'complete checkout');
    }
    // Re-validate stock at completion — another session may have bought it out.
    const wantedBySku = new Map();
    for (const li of session.line_items) {
      wantedBySku.set(li.item.id, (wantedBySku.get(li.item.id) || 0) + li.quantity);
    }
    for (const [sku, wanted] of wantedBySku) {
      const p = getProduct(sku);
      if (!p || wanted > p.stock) {
        return fail(req, res, 409, `insufficient stock for ${sku} (wanted ${wanted}, have ${p ? p.stock : 0})`, 'complete checkout');
      }
    }
    const instruments = req.body?.payment?.instruments || [];
    const instrument = instruments[0];
    const token = instrument?.credential?.token;
    if (!token || !['success_token', 'demo-ok'].includes(token)) {
      emit(req, 'warn', `payment declined on ${session.id}`, `credential token ${token ? `"${token}"` : 'missing'} — demo accepts "success_token" or "demo-ok"`);
      return res.status(402).json({
        error: 'payment_declined',
        message: 'The demo payment handler accepts only the tokens "success_token" and "demo-ok".',
      });
    }
    const order = createOrder({
      via: 'ucp',
      buyer: session.buyer || { full_name: 'UCP Guest' },
      lines: session.line_items.map((li) => ({
        sku: li.item.id,
        name: li.item.title,
        qty: li.quantity,
        unit_price: li.item.price,
        line_total: li.item.price * li.quantity,
      })),
      totals: totalsObject(session),
    });
    session.status = 'completed';
    session.order = {
      id: order.id,
      permalink_url: `/orders/${order.id}`,
    };
    emit(req, 'agent', `💳 order ${order.id} confirmed via UCP`, `${session.line_items.length} line(s) · ${cents(total(session))} · handler ${instrument.handler_id || PAYMENT_HANDLER.id}`);
    res.json(view(session));
  });

  router.get('/orders/:id', (req, res) => {
    const order = getOrder(req.params.id);
    if (!order) return fail(req, res, 404, `no such order "${req.params.id}"`, 'read order');
    emit(req, 'info', `order ${order.id} read`, `status ${order.status} · via ${order.via}`);
    res.json({ order });
  });

  return router;
}

/* ------------------------------------------------------------------ */

function buildLineItems(input, { allowIds = false } = {}) {
  if (!Array.isArray(input) || input.length === 0) {
    throw httpError(400, 'line_items must be a non-empty array of { quantity, item: { id } }');
  }
  const perSku = new Map(); // stock is checked across ALL lines of the same sku
  return input.map((li, i) => {
    const itemId = li?.item?.id;
    const product = itemId && getProduct(itemId);
    if (!product) throw httpError(400, `line_items[${i}].item.id "${itemId}" is not in the catalog`);
    const quantity = Math.floor(Number(li.quantity ?? 1));
    if (!Number.isFinite(quantity) || quantity < 1) throw httpError(400, `line_items[${i}].quantity must be >= 1`);
    const wanted = (perSku.get(product.sku) || 0) + quantity;
    if (wanted > product.stock) throw httpError(409, `only ${product.stock} × ${product.name} in stock`);
    perSku.set(product.sku, wanted);
    return {
      id: allowIds && li.id ? String(li.id) : `li_${randomUUID().slice(0, 8)}`,
      quantity,
      item: {
        id: product.sku,
        title: product.name,
        price: product.price,
        url: `/shop/${product.slug}`,
      },
    };
  });
}

function sanitizeBuyer(buyer) {
  if (!buyer || typeof buyer !== 'object') return null;
  const out = {};
  for (const key of ['full_name', 'first_name', 'last_name', 'email', 'phone']) {
    if (typeof buyer[key] === 'string') out[key] = buyer[key].slice(0, 120);
  }
  return Object.keys(out).length ? out : null;
}

function applyDiscounts(session, discounts) {
  if (!discounts) return;
  const codes = Array.isArray(discounts.codes) ? discounts.codes : [];
  session.discounts.codes = codes;
  session.discounts.applied = codes
    .filter((c) => Object.hasOwn(DISCOUNTS, c))
    .map((c) => ({ code: c, ...DISCOUNTS[c] }));
  const unknown = codes.filter((c) => !Object.hasOwn(DISCOUNTS, c));
  session.messages = unknown.map((c) => ({
    type: 'warning',
    code: 'unknown_discount',
    text: `discount code "${c}" not recognized`,
  }));
}

function applyFulfillment(session, fulfillment) {
  if (!fulfillment || !Array.isArray(fulfillment.methods)) return;
  const lineIds = session.line_items.map((li) => li.id);
  const subtotal = session.line_items.reduce((s, li) => s + li.item.price * li.quantity, 0);
  const courierPrice = subtotal >= 5000 ? 0 : 900; // free courier over $50, same as the storefront cart
  session.fulfillment = {
    methods: fulfillment.methods.map((m) => {
      const method = {
        id: m.id || 'method_1',
        type: m.type || 'shipping',
        line_item_ids: m.line_item_ids || lineIds,
        destinations: [
          {
            id: 'dest_demo_1',
            display_text: 'Buyer address on file (demo)',
            address: {
              street_address: '1 Analytical Way',
              address_locality: 'London',
              address_country: 'GB',
              postal_code: 'N1 9GU',
            },
          },
        ],
      };
      if (m.selected_destination_id) {
        method.selected_destination_id = m.selected_destination_id;
        method.groups = [
          {
            id: 'group_1',
            line_item_ids: method.line_item_ids,
            options: [
              { id: 'opt_courier_2h', title: `Bloomwire courier · 2 hours${courierPrice === 0 ? ' · free over $50' : ''}`, price: courierPrice },
              { id: 'opt_pickup', title: 'Studio pickup · free', price: 0 },
            ],
          },
        ];
        const requested = m.groups?.[0]?.selected_option_id;
        if (requested) {
          const option = method.groups[0].options.find((o) => o.id === requested);
          if (!option) throw httpError(400, `unknown fulfillment option "${requested}"`);
          method.groups[0].selected_option_id = requested;
        }
      }
      return method;
    }),
  };
}

function selectedFulfillmentPrice(session) {
  const group = session.fulfillment?.methods?.[0]?.groups?.[0];
  if (!group?.selected_option_id) return null;
  return group.options.find((o) => o.id === group.selected_option_id)?.price ?? null;
}

function recompute(session) {
  const subtotal = session.line_items.reduce((s, li) => s + li.item.price * li.quantity, 0);
  // keep the courier option priced against the CURRENT subtotal — line-item
  // changes after fulfillment selection must reprice, not charge stale rates
  const group = session.fulfillment?.methods?.[0]?.groups?.[0];
  const courier = group?.options?.find((o) => o.id === 'opt_courier_2h');
  if (courier) {
    courier.price = subtotal >= 5000 ? 0 : 900;
    courier.title = `Bloomwire courier · 2 hours${courier.price === 0 ? ' · free over $50' : ''}`;
  }
  const totals = [{ type: 'subtotal', display_text: 'Subtotal', amount: subtotal }];
  let discounted = subtotal;
  for (const d of session.discounts.applied) {
    const amount = Math.round((subtotal * d.value) / 100);
    discounted -= amount;
    totals.push({ type: 'discount', display_text: d.display_text, amount: -amount });
  }
  const fulfillment = selectedFulfillmentPrice(session);
  if (fulfillment != null) {
    totals.push({ type: 'fulfillment', display_text: 'Fulfillment', amount: fulfillment });
  }
  const tax = Math.round(discounted * 0.08);
  totals.push({ type: 'tax', display_text: 'Tax (8%)', amount: tax });
  totals.push({
    type: 'total',
    display_text: 'Total',
    amount: discounted + tax + (fulfillment ?? 0),
  });
  session.totals = totals;
}

function total(session) {
  return session.totals[session.totals.length - 1].amount;
}

function totalsObject(session) {
  const find = (t) => session.totals.find((x) => x.type === t)?.amount ?? 0;
  return {
    subtotal: find('subtotal'),
    discount: find('discount'),
    shipping: find('fulfillment'),
    tax: find('tax'),
    total: find('total'),
  };
}

function view(session) {
  const out = { ...session };
  delete out.messages;
  if (session.messages?.length) out.messages = session.messages;
  return out;
}

const MAX_SESSIONS = 500;

function evictSessions() {
  if (sessions.size < MAX_SESSIONS) return;
  const now = Date.now();
  for (const [id, s] of sessions) {
    if (sessions.size < MAX_SESSIONS) break;
    if (s.status === 'completed' || s.status === 'expired' || Date.parse(s.expires_at) < now) {
      sessions.delete(id);
    }
  }
  while (sessions.size >= MAX_SESSIONS) {
    sessions.delete(sessions.keys().next().value); // oldest first — Map keeps insertion order
  }
}

function live(id) {
  const s = sessions.get(id);
  if (!s) return null;
  if (s.status !== 'completed' && Date.parse(s.expires_at) < Date.now()) {
    s.status = 'expired';
  }
  return s.status === 'expired' ? null : s;
}

function updateSummary(session, body) {
  const bits = [];
  if (body.line_items) bits.push(`${session.line_items.length} line(s)`);
  if (session.discounts.applied.length) bits.push(`discounts ${session.discounts.applied.map((d) => d.code).join(',')}`);
  const m = session.fulfillment?.methods?.[0];
  if (m?.groups?.[0]?.selected_option_id) bits.push(`fulfillment ${m.groups[0].selected_option_id}`);
  else if (m?.selected_destination_id) bits.push('destination selected');
  else if (m) bits.push('fulfillment options offered');
  bits.push(`total ${cents(total(session))}`);
  return bits.join(' · ');
}

function emit(req, tone, title, detail) {
  const agentProfile = parseAgentHeader(req.get('UCP-Agent'));
  publish({
    source: 'ucp',
    kind: 'api',
    tone,
    title,
    detail: agentProfile ? `${detail} · agent ${agentProfile}` : detail,
    meta: { path: req.originalUrl, method: req.method },
  });
}

function fail(req, res, status, message, action) {
  emit(req, 'warn', `✕ ${action} failed`, message);
  res.status(status).json({ error: message });
}

function parseAgentHeader(value) {
  if (!value) return null;
  const m = value.match(/profile="([^"]+)"/);
  return m ? m[1] : value.slice(0, 80);
}

function cents(n) {
  return `$${(n / 100).toFixed(2)}`;
}
