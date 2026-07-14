// Deterministic generative flower art. Every product image on Bloomwire is an
// SVG rendered by the server from the product's own parameters — no assets,
// no CDN, and agents fetching the page get resolution-independent art.

export function flowerSVG(product, { size = 400 } = {}) {
  const { hue, petals, rings, sku } = product;
  const cx = size / 2;
  const cy = size / 2;
  const maxLen = size * 0.36;

  let petalLayers = '';
  for (let r = 0; r < rings; r++) {
    const t = rings === 1 ? 0 : r / (rings - 1); // 0 outer → 1 inner
    const len = maxLen * (1 - t * 0.62);
    const width = len * 0.34;
    const offset = (360 / petals) * (r % 2 === 0 ? 0 : 0.5);
    const light = 62 + t * 16;
    const fillOpacity = rings === 1 ? 0 : 0.08 + t * 0.22;
    let ring = '';
    for (let i = 0; i < petals; i++) {
      const angle = (360 / petals) * i + offset;
      ring += `<ellipse cx="0" cy="${-(len * 0.52).toFixed(1)}" rx="${width.toFixed(1)}" ry="${(len * 0.52).toFixed(1)}" transform="rotate(${angle.toFixed(1)})"/>`;
    }
    petalLayers += `<g fill="hsl(${hue} 85% ${light}% / ${fillOpacity.toFixed(2)})" stroke="hsl(${hue} 92% ${light + 8}%)" stroke-width="${(1.4 + t * 0.8).toFixed(1)}">${ring}</g>`;
  }

  const ticks = [0, 90, 180, 270]
    .map(
      (a) =>
        `<line x1="0" y1="${-(size * 0.46)}" x2="0" y2="${-(size * 0.43)}" transform="rotate(${a})" stroke="hsl(${hue} 60% 70% / .55)" stroke-width="1"/>`
    )
    .join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" role="img" aria-label="Generative render of ${escXml(product.name)}">
<defs>
  <pattern id="ht-${sku}" width="14" height="14" patternUnits="userSpaceOnUse">
    <circle cx="2" cy="2" r="1" fill="hsl(${hue} 70% 70% / .13)"/>
  </pattern>
  <radialGradient id="gl-${sku}" cx="50%" cy="50%" r="55%">
    <stop offset="0%" stop-color="hsl(${hue} 90% 60% / .28)"/>
    <stop offset="70%" stop-color="hsl(${hue} 90% 40% / .05)"/>
    <stop offset="100%" stop-color="transparent"/>
  </radialGradient>
</defs>
<rect width="${size}" height="${size}" fill="#03031a"/>
<rect width="${size}" height="${size}" fill="url(#ht-${sku})"/>
<circle cx="${cx}" cy="${cy}" r="${size * 0.42}" fill="url(#gl-${sku})"/>
<g transform="translate(${cx} ${cy})">
  <circle r="${size * 0.445}" fill="none" stroke="hsl(${hue} 60% 70% / .3)" stroke-width="1" stroke-dasharray="3 7"/>
  ${ticks}
  ${petalLayers}
  <circle r="${size * 0.032}" fill="#03031a" stroke="hsl(${hue} 92% 75%)" stroke-width="1.6"/>
  <circle r="${size * 0.012}" fill="#41ffb0"/>
</g>
</svg>`;
}

function escXml(s) {
  return String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}
