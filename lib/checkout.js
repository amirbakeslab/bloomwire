// The storefront's own checkout is a UCP client. When a human (or a WebMCP
// tool) presses "checkout", this module walks the site's public UCP
// endpoints over real HTTP — the same five hops any external agent would
// make — and returns the confirmed order plus a hop-by-hop trace for the UI.

import { randomUUID } from 'node:crypto';
import { cartView, clearCart, getOrder, httpError } from './store.js';

export async function checkoutViaUCP({ cartSessionId, name, email, origin }) {
  const cart = cartView(cartSessionId);
  if (!cart.lines.length) throw httpError(400, 'cart is empty — add something first');

  const trace = [];
  async function hop(label, method, path, body) {
    const t0 = performance.now();
    const res = await fetch(origin + path, {
      method,
      headers: {
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        'UCP-Agent': 'profile="bloomwire-storefront"',
        'request-id': randomUUID(),
        'idempotency-key': randomUUID(),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    trace.push({
      label,
      endpoint: `${method} ${path}`,
      status: `${res.status}`,
      ms: Math.round(performance.now() - t0),
    });
    if (!res.ok) throw httpError(res.status, data.error || `UCP hop failed at "${label}"`);
    return data;
  }

  // 0 · discovery
  const discovery = await hop('Discover merchant', 'GET', '/.well-known/ucp');
  const handlers = Object.values(discovery.ucp.payment_handlers).flat();

  // 1 · create the checkout session from the cart
  const created = await hop('Create checkout session', 'POST', '/checkout-sessions', {
    currency: 'USD',
    line_items: cart.lines.map((l) => ({ quantity: l.qty, item: { id: l.sku } })),
    buyer: { full_name: name || 'Agent Guest', email: email || 'guest@bloomwire.demo' },
    payment: { instruments: [], selected_instrument_id: null, handlers },
  });
  const id = created.id;
  const lineItems = created.line_items.map((li) => ({
    id: li.id,
    quantity: li.quantity,
    item: { id: li.item.id },
  }));
  const lineIds = lineItems.map((l) => l.id);

  // 2 · trigger fulfillment + select the destination on file
  const withDest = await hop('Select fulfillment destination', 'PUT', `/checkout-sessions/${id}`, {
    id,
    currency: 'USD',
    line_items: lineItems,
    payment: created.payment,
    fulfillment: {
      methods: [
        { id: 'method_1', type: 'shipping', line_item_ids: lineIds, selected_destination_id: 'dest_demo_1' },
      ],
    },
  });
  const options = withDest.fulfillment.methods[0].groups[0].options;
  const courier = options.find((o) => o.id === 'opt_courier_2h') || options[0];

  // 3 · select the courier option
  await hop(`Select option · ${courier.title}`, 'PUT', `/checkout-sessions/${id}`, {
    id,
    currency: 'USD',
    line_items: lineItems,
    payment: created.payment,
    fulfillment: {
      methods: [
        {
          id: 'method_1',
          type: 'shipping',
          line_item_ids: lineIds,
          selected_destination_id: 'dest_demo_1',
          groups: [{ id: 'group_1', line_item_ids: lineIds, selected_option_id: courier.id }],
        },
      ],
    },
  });

  // 4 · complete with the demo payment token
  const completed = await hop('Complete payment (demo token)', 'POST', `/checkout-sessions/${id}/complete`, {
    payment: {
      instruments: [
        {
          id: 'instr_storefront',
          handler_id: handlers[0].id,
          type: 'card',
          display: { brand: 'Visa', last_digits: '4242' },
          credential: { type: 'token', token: 'success_token' },
        },
      ],
    },
    risk_signals: { browser: 'bloomwire-storefront' },
  });

  clearCart(cartSessionId);
  const order = getOrder(completed.order.id);
  return { order, trace, ucp_session_id: id };
}
