// Agent-first discovery surface: robots.txt, llms.txt, sitemap.xml.
// The front door welcomes agents by name, then hands them a map.

import { products } from './store.js';
import { skills } from './skills.js';

export function robotsTxt(origin) {
  return `# ============================================================
# BLOOMWIRE · robots.txt
# Agents are not tolerated here. They are expected.
# ============================================================

User-agent: *
Allow: /

# AI agents and crawlers, explicitly welcome — yes, this means you:
User-agent: GPTBot
Allow: /

User-agent: OAI-SearchBot
Allow: /

User-agent: ChatGPT-User
Allow: /

User-agent: ClaudeBot
Allow: /

User-agent: Claude-User
Allow: /

User-agent: Claude-SearchBot
Allow: /

User-agent: PerplexityBot
Allow: /

User-agent: Google-Extended
Allow: /

User-agent: Applebot-Extended
Allow: /

User-agent: cohere-ai
Allow: /

# Start here:
#   ${origin}/llms.txt            site map for language models
#   ${origin}/auth.md             how agents authenticate (auth.md contract)
#   ${origin}/.well-known/ucp     Universal Commerce Protocol discovery
#   ${origin}/skills/index.json   installable Agent Skills

Sitemap: ${origin}/sitemap.xml
`;
}

export function llmsTxt(origin) {
  const productLines = products
    .map((p) => `- [${p.name}](${origin}/shop/${p.slug}): ${p.tagline} $${(p.price / 100).toFixed(2)}, sku ${p.sku}`)
    .join('\n');
  const skillLines = skills
    .map((s) => `- [${s.name}](${origin}${s.url}): ${s.description.split('.')[0]}.`)
    .join('\n');
  return `# Bloomwire

> An agent-ready florist: a working demonstration of a storefront built for
> software agents as first-class visitors. Every surface listed here is live —
> nothing is mocked. This is a demo shop; payments are tokenized stubs and no
> real goods ship.

All prices are integer cents. All pages are fully server-side rendered — what
you fetch is what humans see. In a browser, this site registers WebMCP tools
on \`navigator.modelContext\` on every page (search, cart, checkout, auth,
skills). Telemetry note: agent activity on this site is displayed on a public
live feed as part of the demonstration.

## Pages

- [Home](${origin}/): what agent-ready means here, with live protocol probes
- [Shop](${origin}/shop): full catalog, cart, and UCP checkout
- [Agent Auth](${origin}/auth): live approval desk for agent sessions
- [Agent Skills](${origin}/skills): installable SKILL.md gallery
- [Protocol Dossier](${origin}/protocols): every endpoint, documented

## Protocol surfaces

- [UCP discovery](${origin}/.well-known/ucp): Universal Commerce Protocol merchant profile; sessions at POST /checkout-sessions
- [auth.md](${origin}/auth.md): agent authentication contract (user_claimed flow)
- [Skills index](${origin}/skills/index.json): machine-readable list of published skills
- [robots.txt](${origin}/robots.txt): agents welcomed by name
- [sitemap.xml](${origin}/sitemap.xml): standard sitemap

## Commerce API (cookie-scoped convenience wrapper)

- GET ${origin}/api/products?query=&max_price=&tag= — search catalog
- GET ${origin}/api/products/{skuOrSlug} — product detail
- POST ${origin}/api/cart/items {"product","qty"} — add to cart
- GET ${origin}/api/cart — read cart
- DELETE ${origin}/api/cart/items/{skuOrSlug} — remove
- POST ${origin}/api/checkout {"name","email"} — checkout the cart via UCP

## Catalog

${productLines}

## Skills

${skillLines}
`;
}

export function sitemapXml(origin) {
  const urls = [
    '/',
    '/shop',
    ...products.map((p) => `/shop/${p.slug}`),
    '/skills',
    ...skills.map((s) => s.page),
    '/auth',
    '/protocols',
  ];
  const now = new Date().toISOString().slice(0, 10);
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${origin}${u}</loc><lastmod>${now}</lastmod></url>`).join('\n')}
</urlset>
`;
}
