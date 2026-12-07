// =============================================================================
// assets/pix.js — Mini "pincel" de pixel art por código: formas exatas no grid,
// contorno automático, sombra e brilho. Usado para gerar os assets prontos.
// =============================================================================
import { hexToRgb, rgbToHex, mixColor } from '../core/util.js';

export const OUT = '#1a1423';

// Estilo da arte gerada: 'pixel' (blocos nítidos) ou 'smooth' (desenho liso:
// o grid é ampliado com Scale2x, que arredonda as bordas, e o jogo desenha suavizado).
let STYLE = 'pixel';
export function setArtStyle(s) { STYLE = s === 'smooth' || s === 'desenho' ? s : 'pixel'; }
/** Estilos que desenham suavizado (sem pixels nítidos). */
export const isSmoothStyle = (s) => s === 'smooth' || s === 'desenho';
export function artStyle() { return STYLE; }

/** Scale2x (EPX) sobre uma grade de cores: dobra o tamanho arredondando diagonais. */
function scale2x(d, w, h) {
  const o = new Array(w * h * 4).fill(null);
  const W2 = w * 2;
  const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? d[Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))] : d[y * w + x]);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const P = d[y * w + x], A = at(x, y - 1), B = at(x + 1, y), C = at(x - 1, y), D = at(x, y + 1);
    let e0 = P, e1 = P, e2 = P, e3 = P;
    if (C === A && C !== D && A !== B) e0 = A;
    if (A === B && A !== C && B !== D) e1 = B;
    if (D === C && D !== B && C !== A) e2 = C;
    if (B === D && B !== A && D !== C) e3 = D;
    const i = (y * 2) * W2 + x * 2;
    o[i] = e0; o[i + 1] = e1; o[i + W2] = e2; o[i + W2 + 1] = e3;
  }
  return o;
}

export class Pix {
  constructor(w, h) {
    this.w = w; this.h = h;
    this.d = new Array(w * h).fill(null);
  }
  inb(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h; }
  px(x, y, c) { x = Math.floor(x); y = Math.floor(y); if (this.inb(x, y)) this.d[y * this.w + x] = c; return this; }
  get(x, y) { return this.inb(x, y) ? this.d[y * this.w + x] : null; }
  clear(x, y) { if (this.inb(x, y)) this.d[y * this.w + x] = null; }
  rect(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.px(x + i, y + j, c); return this; }
  hline(x, y, w, c) { return this.rect(x, y, w, 1, c); }
  vline(x, y, h, c) { return this.rect(x, y, 1, h, c); }
  ellipse(cx, cy, rx, ry, c) {
    for (let y = Math.floor(cy - ry - 1); y <= Math.ceil(cy + ry + 1); y++)
      for (let x = Math.floor(cx - rx - 1); x <= Math.ceil(cx + rx + 1); x++) {
        const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
        if (dx * dx + dy * dy <= 1.0) this.px(x, y, c);
      }
    return this;
  }
  circle(cx, cy, r, c) { return this.ellipse(cx, cy, r, r, c); }
  line(x0, y0, x1, y1, c) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      this.px(x0, y0, c);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
    return this;
  }
  poly(pts, c) {
    // preenchimento por varredura
    let minY = Infinity, maxY = -Infinity;
    for (const [, y] of pts) { minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
    for (let y = Math.floor(minY); y <= Math.ceil(maxY); y++) {
      const xs = [];
      for (let i = 0; i < pts.length; i++) {
        const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % pts.length];
        const yy = y + 0.5;
        if ((y0 <= yy && y1 > yy) || (y1 <= yy && y0 > yy)) xs.push(x0 + ((yy - y0) / (y1 - y0)) * (x1 - x0));
      }
      xs.sort((a, b) => a - b);
      for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.round(xs[i]); x < Math.round(xs[i + 1]); x++) this.px(x, y, c);
    }
    return this;
  }
  /** Desenha linhas ASCII com paleta. */
  ascii(rows, pal, ox = 0, oy = 0) {
    rows.forEach((r, y) => { for (let x = 0; x < r.length; x++) { const c = pal[r[x]]; if (c) this.px(ox + x, oy + y, c); } });
    return this;
  }
  /** Contorno nos pixels vazios vizinhos. */
  outline(c = OUT, diagonal = false) {
    const add = [];
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      if (this.get(x, y)) continue;
      const n = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      if (diagonal) n.push([1, 1], [-1, -1], [1, -1], [-1, 1]);
      if (n.some(([dx, dy]) => { const v = this.get(x + dx, y + dy); return v && v !== c; })) add.push([x, y]);
    }
    for (const [x, y] of add) this.px(x, y, c);
    return this;
  }
  /** Sombra embaixo/direita e brilho em cima/esquerda (dentro do contorno). */
  shade(dark = 0.22, light = 0.18, skip = OUT) {
    const src = this.d.slice();
    const at = (x, y) => (x >= 0 && y >= 0 && x < this.w && y < this.h ? src[y * this.w + x] : null);
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      const c = at(x, y);
      if (!c || c === skip) continue;
      const below = at(x, y + 1), right = at(x + 1, y), above = at(x, y - 1), left = at(x - 1, y);
      if (!below || below === skip || !right || right === skip) this.d[y * this.w + x] = mixColor(c, '#000000', dark);
      else if (!above || above === skip || !left || left === skip) this.d[y * this.w + x] = mixColor(c, '#ffffff', light);
    }
    return this;
  }
  flipH() {
    const n = this.d.slice();
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) this.d[y * this.w + x] = n[y * this.w + (this.w - 1 - x)];
    return this;
  }
  replace(from, to) { for (let i = 0; i < this.d.length; i++) if (this.d[i] === from) this.d[i] = to; return this; }
  dither(x, y, w, h, c, phase = 0) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if ((i + j + phase) % 2 === 0) this.px(x + i, y + j, c); return this; }
  noise(x, y, w, h, colors, density, seed = 1) {
    let s = seed * 9301 + 49297;
    const rnd = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (rnd() < density) this.px(x + i, y + j, colors[Math.floor(rnd() * colors.length)]);
    return this;
  }
  toCanvas() {
    const c = document.createElement('canvas');
    c.width = this.w; c.height = this.h;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(this.w, this.h);
    for (let i = 0; i < this.d.length; i++) {
      const v = this.d[i];
      if (!v) continue;
      const { r, g, b, a } = hexToRgb(v);
      img.data[i * 4] = r; img.data[i * 4 + 1] = g; img.data[i * 4 + 2] = b; img.data[i * 4 + 3] = Math.round(a * 255);
    }
    ctx.putImageData(img, 0, 0);
    return c;
  }
  /** passes: quantas vezes aplicar Scale2x no estilo liso (2 = 4x). */
  /** blur (só no estilo desenhado): desfoque suave, repetindo nas laterais para emendar. */
  toDataURL(passes = 2, blur = 0) {
    if (STYLE === 'pixel' || passes <= 0) return this.toCanvas().toDataURL('image/png');
    let d = this.d, w = this.w, h = this.h;
    for (let k = 0; k < passes; k++) { d = scale2x(d, w, h); w *= 2; h *= 2; }
    const big = new Pix(w, h);
    big.d = d;
    const c = big.toCanvas();
    if (STYLE !== 'desenho' || !blur) return c.toDataURL('image/png');
    const o = document.createElement('canvas'); o.width = w; o.height = h;
    const g = o.getContext('2d');
    g.filter = `blur(${blur}px)`;
    for (const dx of [-w, 0, w]) g.drawImage(c, dx, 0);
    return o.toDataURL('image/png');
  }
}

export function seeded(seed) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}
export { rgbToHex, mixColor };
