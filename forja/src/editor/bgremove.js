// =============================================================================
// editor/bgremove.js — Tira o fundo de imagens importadas.
// Descobre a cor do fundo pelas bordas e "pinta de transparente" a partir delas,
// parando nos contornos. Assim o branco de DENTRO de uma bola branca fica, e só o
// branco de FORA (o fundo) some.
// =============================================================================

/**
 * @param {HTMLCanvasElement} cv  canvas com a imagem (alterado no lugar)
 * @param {{tol?:number, soft?:boolean}} opt
 * @returns {number} pixels apagados
 */
export function removeBackground(cv, opt = {}) {
  const W = cv.width, H = cv.height;
  if (!W || !H) return 0;
  const g = cv.getContext('2d', { willReadFrequently: true });
  const img = g.getImageData(0, 0, W, H);
  const D = img.data;
  const tol = opt.tol ?? 38;
  const soft = opt.soft ?? Math.max(W, H) > 128; // pixel art pequena fica com borda nítida

  // 1) cor do fundo: a mais comum nas bordas
  const border = [];
  for (let x = 0; x < W; x++) border.push(x, (H - 1) * W + x);
  for (let y = 1; y < H - 1; y++) border.push(y * W, y * W + W - 1);
  const count = new Map();
  let opaque = 0;
  for (const p of border) {
    const i = p * 4;
    if (D[i + 3] < 24) continue;
    opaque++;
    const key = (D[i] >> 4) << 8 | (D[i + 1] >> 4) << 4 | (D[i + 2] >> 4);
    count.set(key, (count.get(key) || 0) + 1);
  }
  if (!opaque || opaque < border.length * 0.3) return 0; // já tem fundo transparente
  let best = 0, bestN = 0;
  for (const [k, n] of count) if (n > bestN) { best = k; bestN = n; }
  // média real dos pixels dessa cor (mais precisa que o balde)
  let sr = 0, sg = 0, sb = 0, sn = 0;
  for (const p of border) {
    const i = p * 4;
    if (D[i + 3] < 24) continue;
    const key = (D[i] >> 4) << 8 | (D[i + 1] >> 4) << 4 | (D[i + 2] >> 4);
    if (key === best) { sr += D[i]; sg += D[i + 1]; sb += D[i + 2]; sn++; }
  }
  const br = sr / sn, bgc = sg / sn, bb = sb / sn;
  if (bestN < border.length * 0.25) return 0; // borda colorida demais: não é fundo liso

  const dist = (i) => Math.sqrt((D[i] - br) ** 2 + (D[i + 1] - bgc) ** 2 + (D[i + 2] - bb) ** 2);
  const step = (a, b) => Math.abs(D[a] - D[b]) + Math.abs(D[a + 1] - D[b + 1]) + Math.abs(D[a + 2] - D[b + 2]);

  // 2) espalha a partir das bordas; só passa para o vizinho parecido com o fundo
  //    E sem salto brusco de cor (um contorno, mesmo claro, segura o avanço)
  const seen = new Uint8Array(W * H);
  const bg = new Uint8Array(W * H);
  const stack = [];
  for (const p of border) { const i = p * 4; if (D[i + 3] < 24 || dist(i) <= tol) { stack.push(p); seen[p] = 1; } }
  while (stack.length) {
    const p = stack.pop();
    bg[p] = 1;
    const x = p % W, y = (p / W) | 0, i = p * 4;
    const nb = [];
    if (x > 0) nb.push(p - 1);
    if (x < W - 1) nb.push(p + 1);
    if (y > 0) nb.push(p - W);
    if (y < H - 1) nb.push(p + W);
    for (const q of nb) {
      if (seen[q]) continue;
      const j = q * 4;
      if (D[j + 3] < 24 || (dist(j) <= tol && step(i, j) <= tol * 1.2)) { seen[q] = 1; stack.push(q); }
    }
  }

  // 3) apaga; nas imagens grandes suaviza a borda (tira o "halo" branco)
  let n = 0;
  for (let p = 0; p < W * H; p++) if (bg[p]) { D[p * 4 + 3] = 0; n++; }
  if (soft && n) {
    for (let p = 0; p < W * H; p++) {
      if (bg[p]) continue;
      const x = p % W, y = (p / W) | 0;
      const touch = (x > 0 && bg[p - 1]) || (x < W - 1 && bg[p + 1]) || (y > 0 && bg[p - W]) || (y < H - 1 && bg[p + W]);
      if (!touch) continue;
      const i = p * 4, d = dist(i);
      if (d < tol * 2.2) D[i + 3] = Math.round(D[i + 3] * Math.min(1, d / (tol * 2.2)));
    }
  }
  g.putImageData(img, 0, 0);
  return n;
}

/** Desenha um xadrez (mostra o que ficou transparente). */
export function checker(g, w, h, s = 8) {
  for (let y = 0; y < h; y += s) for (let x = 0; x < w; x += s) {
    g.fillStyle = ((x / s + y / s) & 1) ? '#3a3b42' : '#2a2b30';
    g.fillRect(x, y, s, s);
  }
}
