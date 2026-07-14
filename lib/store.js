// In-memory commerce store. Deliberately dependency-free and resettable —
// this is a demo rig, not a database.

import { randomUUID } from 'node:crypto';

export const CURRENCY = 'USD';

export const products = [
  {
    sku: 'BW-RAN-01',
    slug: 'meridian-ranunculus',
    name: 'Meridian Ranunculus',
    price: 3400,
    tagline: 'Layered petals, signal-blue. The flagship stem.',
    description:
      'A dense, mathematically layered bloom in Bloomwire signal blue. Grown for agents who appreciate recursion: every petal ring is a smaller copy of the last. Ships hydrated, cold-chain, 48h freshness guarantee.',
    tags: ['bestseller', 'blue', 'single-stem'],
    stock: 24,
    hue: 228,
    petals: 14,
    rings: 4,
  },
  {
    sku: 'BW-PEO-02',
    slug: 'halftone-peony',
    name: 'Halftone Peony',
    price: 4200,
    tagline: 'A newsprint dream — dotted, dense, dramatic.',
    description:
      'Our most photographed flower. The Halftone Peony reads as a gradient from across the room and resolves into thousands of discrete dots up close — like a good raster, it rewards inspection at every zoom level.',
    tags: ['bestseller', 'statement', 'single-stem'],
    stock: 18,
    hue: 258,
    petals: 9,
    rings: 5,
  },
  {
    sku: 'BW-DAH-03',
    slug: 'vector-dahlia',
    name: 'Vector Dahlia',
    price: 3800,
    tagline: 'Crisp at any scale. Infinitely zoomable geometry.',
    description:
      'Sharp-tipped petals arranged with compass precision. The Vector Dahlia never pixelates: what you see at arm’s length is exactly what you get under a loupe. A favorite of designers and their agents.',
    tags: ['geometric', 'single-stem'],
    stock: 31,
    hue: 198,
    petals: 16,
    rings: 3,
  },
  {
    sku: 'BW-ORC-04',
    slug: 'scanline-orchid',
    name: 'Scanline Orchid',
    price: 5600,
    tagline: 'CRT-era elegance. Interlaced, luminous, rare.',
    description:
      'An orchid that appears to refresh at 60Hz. Fine luminous striations run the length of each petal, catching light like a phosphor trace. Limited cultivation run — when stock hits zero, it stays zero for the season.',
    tags: ['rare', 'luxury', 'single-stem'],
    stock: 7,
    hue: 288,
    petals: 6,
    rings: 2,
  },
  {
    sku: 'BW-POP-05',
    slug: 'protocol-poppy',
    name: 'Protocol Poppy',
    price: 2200,
    tagline: 'Small, bright, standards-compliant.',
    description:
      'The everyday hero. Cheap enough to buy on impulse, structured enough to belong in any bouquet. The Protocol Poppy interoperates with every arrangement we’ve ever tested it in.',
    tags: ['value', 'single-stem'],
    stock: 120,
    hue: 178,
    petals: 8,
    rings: 2,
  },
  {
    sku: 'BW-ROS-06',
    slug: 'recursive-rose',
    name: 'Recursive Rose',
    price: 4800,
    tagline: 'A rose made of smaller roses. Do not unroll.',
    description:
      'Look closely at any petal and you’ll find the whole flower again, three levels deep before cultivation limits kick in. The Recursive Rose is our engineering team’s favorite and our florists’ nightmare.',
    tags: ['statement', 'luxury', 'single-stem'],
    stock: 12,
    hue: 243,
    petals: 12,
    rings: 6,
  },
  {
    sku: 'BW-TUL-07',
    slug: 'gradient-tulip-dozen',
    name: 'Gradient Tulips · Dozen',
    price: 2900,
    tagline: 'Twelve stems, one continuous hue ramp.',
    description:
      'A dozen tulips cultivated so their hues interpolate smoothly from deep ink to pale ice. Arrange them in order for a perfect ramp, or shuffle them to upset a designer you love.',
    tags: ['bundle', 'value', 'bestseller'],
    stock: 40,
    hue: 213,
    petals: 5,
    rings: 2,
  },
  {
    sku: 'BW-LIL-08',
    slug: 'wireframe-lily',
    name: 'Wireframe Lily',
    price: 4400,
    tagline: 'Pre-render minimalism. Structure as ornament.',
    description:
      'All edges, no fill. The Wireframe Lily is grown for silhouette: six clean strokes and a stamen. It is the flower equivalent of a well-named function — nothing to remove, nothing missing.',
    tags: ['geometric', 'minimal', 'single-stem'],
    stock: 21,
    hue: 168,
    petals: 6,
    rings: 1,
  },
];

export function getProduct(idOrSlug) {
  return products.find((p) => p.sku === idOrSlug || p.slug === idOrSlug) || null;
}

export function searchProducts(query = '', { maxPrice, tag } = {}) {
  const q = String(query).trim().toLowerCase();
  return products.filter((p) => {
    if (q) {
      const hay = `${p.name} ${p.tagline} ${p.description} ${p.tags.join(' ')}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    if (maxPrice != null && p.price > maxPrice) return false;
    if (tag && !p.tags.includes(tag)) return false;
    return true;
  });
}

// ---------------------------------------------------------------- carts

const carts = new Map(); // sessionId -> { items: [{sku, qty}] }
const MAX_CARTS = 1000;

export function cartFor(sessionId) {
  if (!carts.has(sessionId)) {
    if (carts.size >= MAX_CARTS) carts.delete(carts.keys().next().value); // evict oldest
    carts.set(sessionId, { items: [] });
  }
  return carts.get(sessionId);
}

export function addToCart(sessionId, sku, qty = 1) {
  const product = getProduct(sku);
  if (!product) throw httpError(404, `Unknown product "${sku}"`);
  qty = clampQty(qty);
  const cart = cartFor(sessionId);
  const line = cart.items.find((i) => i.sku === product.sku);
  const already = line ? line.qty : 0;
  if (already + qty > product.stock) {
    throw httpError(409, `Only ${product.stock} × ${product.name} in stock (cart already holds ${already})`);
  }
  if (line) line.qty += qty;
  else cart.items.push({ sku: product.sku, qty });
  return cartView(sessionId);
}

export function removeFromCart(sessionId, sku, qty = null) {
  const cart = cartFor(sessionId);
  const idx = cart.items.findIndex((i) => i.sku === sku || getProduct(i.sku)?.slug === sku);
  if (idx === -1) throw httpError(404, `"${sku}" is not in the cart`);
  if (qty == null || cart.items[idx].qty <= qty) cart.items.splice(idx, 1);
  else cart.items[idx].qty -= clampQty(qty);
  return cartView(sessionId);
}

export function clearCart(sessionId) {
  carts.set(sessionId, { items: [] });
  return cartView(sessionId);
}

export function cartView(sessionId) {
  const cart = cartFor(sessionId);
  const lines = cart.items.map(({ sku, qty }) => {
    const p = getProduct(sku);
    return {
      sku,
      slug: p.slug,
      name: p.name,
      qty,
      unit_price: p.price,
      line_total: p.price * qty,
    };
  });
  const subtotal = lines.reduce((s, l) => s + l.line_total, 0);
  const shipping = subtotal === 0 ? 0 : subtotal >= 5000 ? 0 : 900;
  const tax = Math.round(subtotal * 0.08);
  return {
    currency: CURRENCY,
    lines,
    item_count: lines.reduce((s, l) => s + l.qty, 0),
    subtotal,
    shipping,
    tax,
    total: subtotal + shipping + tax,
  };
}

function clampQty(qty) {
  qty = Math.floor(Number(qty));
  if (!Number.isFinite(qty) || qty < 1) throw httpError(400, 'qty must be a positive integer');
  return Math.min(qty, 99);
}

// ---------------------------------------------------------------- orders

const orders = new Map(); // id -> order

export function createOrder({ lines, totals, buyer, via }) {
  const id = `ord_${randomUUID().slice(0, 8)}`;
  const order = {
    id,
    status: 'confirmed',
    created_at: new Date().toISOString(),
    via, // 'ucp' | 'storefront'
    buyer: buyer || { name: 'Guest' },
    lines,
    totals,
    fulfillment: {
      method: 'courier',
      eta: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(),
      status: 'preparing',
    },
  };
  orders.set(id, order);
  // decrement stock
  for (const line of lines) {
    const p = getProduct(line.sku ?? line.item?.id);
    if (p) p.stock = Math.max(0, p.stock - (line.qty ?? line.quantity ?? 1));
  }
  return order;
}

export function getOrder(id) {
  return orders.get(id) || null;
}

export function listOrders() {
  return [...orders.values()];
}

// ---------------------------------------------------------------- helpers

export function money(cents) {
  return `$${(cents / 100).toFixed(2)}`;
}

export function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}
