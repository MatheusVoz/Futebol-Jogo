// =============================================================================
// runtime/chroma.js — Tirar o fundo de vídeos (fundo verde, branco, liso...).
// A cor do fundo é a mais comum nas bordas do primeiro quadro.
// =============================================================================

/** Cor mais comum na borda do canvas: { r, g, b }. */
export function findKey(cv) {
  const g = cv.getContext('2d');
  const w = cv.width, h = cv.height;
  const d = g.getImageData(0, 0, w, h).data;
  const buckets = new Map();
  const add = (x, y) => {
    const i = (y * w + x) * 4;
    const k = (d[i] >> 4) << 8 | (d[i + 1] >> 4) << 4 | (d[i + 2] >> 4);
    const b = buckets.get(k) || { n: 0, r: 0, g: 0, b: 0 };
    b.n++; b.r += d[i]; b.g += d[i + 1]; b.b += d[i + 2];
    buckets.set(k, b);
  };
  for (let x = 0; x < w; x += 2) { add(x, 0); add(x, h - 1); }
  for (let y = 0; y < h; y += 2) { add(0, y); add(w - 1, y); }
  let best = null;
  for (const b of buckets.values()) if (!best || b.n > best.n) best = b;
  return best ? { r: Math.round(best.r / best.n), g: Math.round(best.g / best.n), b: Math.round(best.b / best.n) } : { r: 0, g: 255, b: 0 };
}

/** Deixa transparente o que é parecido com a cor do fundo (borda suave). */
export function applyKey(g, w, h, key) {
  const im = g.getImageData(0, 0, w, h);
  const d = im.data;
  const tol = key.tol || 70, soft = tol * 0.7;
  const t2 = tol * tol, s2 = (tol + soft) * (tol + soft);
  const { r, g: gg, b } = key;
  const green = gg > r + 40 && gg > b + 40; // fundo verde: tira o reflexo verde das bordas
  const blue = b > r + 40 && b > gg + 40;   // fundo azul: brilhos misturados com o azul ficam transparentes
  const ks = Math.max(b - Math.max(r, gg), 50) * 0.4, b2 = (tol * 4) * (tol * 4);
  for (let i = 0; i < d.length; i += 4) {
    const dr = d[i] - r, dg = d[i + 1] - gg, db = d[i + 2] - b;
    const q = dr * dr + dg * dg + db * db;
    if (q < t2) { d[i + 3] = 0; continue; }
    if (q < s2) {
      d[i + 3] = Math.round(d[i + 3] * ((Math.sqrt(q) - tol) / soft));
      if (green) { const m = Math.max(d[i], d[i + 2]); if (d[i + 1] > m) d[i + 1] = m; }
    }
    if (blue && q < b2) {
      const m = Math.max(d[i], d[i + 1]), sp = d[i + 2] - m;
      if (sp > 0) {
        const f = Math.max(0, 1 - sp / ks), fi = Math.max(f, 0.05);
        d[i + 3] = Math.round(d[i + 3] * f);
        const nr = (d[i] - (1 - f) * r) / fi, ng = (d[i + 1] - (1 - f) * gg) / fi, nb = (d[i + 2] - (1 - f) * b) / fi;
        d[i] = nr; d[i + 1] = ng; d[i + 2] = Math.min(nb, Math.max(nr, ng)); // Uint8Clamped corta em 0..255
      }
    }
  }
  g.putImageData(im, 0, 0);
}

export const KEY_STRENGTH = { fraca: 40, media: 70, forte: 110 };
