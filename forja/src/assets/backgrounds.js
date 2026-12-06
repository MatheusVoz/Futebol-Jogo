// =============================================================================
// assets/backgrounds.js — Fundos (cenários) em pixel art gerados por código.
// renderBackground(key) -> { w, h, anims:[{ name:'fundo', frames:[dataURL] }] }
// =============================================================================
import { Pix, seeded, mixColor, artStyle } from './pix.js';

const W = 320, H = 180;

function gradient(p, top, bottom, y0 = 0, y1 = H) {
  const bands = 12;
  for (let y = y0; y < y1; y++) {
    const t = (y - y0) / (y1 - y0);
    const b = Math.floor(t * bands) / bands;
    const c1 = mixColor(top, bottom, b), c2 = mixColor(top, bottom, Math.min(1, b + 1 / bands));
    const frac = t * bands - Math.floor(t * bands);
    for (let x = 0; x < p.w; x++) p.px(x, y, frac > 0.75 && (x + y) % 2 === 0 ? c2 : c1);
  }
}
function hills(p, baseY, amp, freq, color, seed, rough = 0) {
  const rnd = seeded(seed);
  const ph = rnd() * 10, ph2 = rnd() * 10;
  for (let x = 0; x < p.w; x++) {
    const y = Math.round(baseY - Math.sin(x * freq + ph) * amp - Math.sin(x * freq * 2.3 + ph2) * amp * 0.35 - (rough ? (rnd() - 0.5) * rough : 0));
    p.vline(x, y, p.h - y, color);
  }
}
function mountains(p, baseY, height, color, snow, seed) {
  const rnd = seeded(seed);
  let x = -20;
  while (x < p.w + 20) {
    const w = 50 + rnd() * 60, h = height * (0.6 + rnd() * 0.4);
    const peak = x + w / 2;
    p.poly([[x, baseY], [peak, baseY - h], [x + w, baseY]], color);
    if (snow) p.poly([[peak - w * 0.12, baseY - h * 0.78], [peak, baseY - h], [peak + w * 0.12, baseY - h * 0.78], [peak + 2, baseY - h * 0.72], [peak - 3, baseY - h * 0.75]], snow);
    x += w * 0.6;
  }
  p.rect(0, baseY, p.w, p.h - baseY, color);
}
function cloud(p, x, y, s, c = '#ffffff', shade = '#dbe9fb') {
  p.circle(x, y + 2 * s, 5 * s, shade); p.circle(x + 7 * s, y, 7 * s, shade); p.circle(x + 15 * s, y + 2 * s, 5 * s, shade);
  p.circle(x, y + 1 * s, 4.5 * s, c); p.circle(x + 7 * s, y - 1 * s, 6.3 * s, c); p.circle(x + 15 * s, y + 1 * s, 4.5 * s, c);
  p.rect(x, y + 1 * s, 15 * s, 5 * s, c);
}
function stars(p, n, seed, y1 = H, colors = ['#ffffff', '#cfe3ff', '#fff2b0']) {
  const rnd = seeded(seed);
  for (let i = 0; i < n; i++) {
    const x = Math.floor(rnd() * p.w), y = Math.floor(rnd() * y1), c = colors[Math.floor(rnd() * colors.length)];
    p.px(x, y, c);
    if (rnd() < 0.08) { p.px(x - 1, y, c + '88'); p.px(x + 1, y, c + '88'); p.px(x, y - 1, c + '88'); p.px(x, y + 1, c + '88'); }
  }
}
function trees(p, baseY, color, seed, size = 1) {
  const rnd = seeded(seed);
  for (let x = -10; x < p.w + 10; x += 9 + rnd() * 10) {
    const h = (22 + rnd() * 26) * size, w = h * 0.45;
    p.poly([[x - w / 2, baseY], [x, baseY - h], [x + w / 2, baseY]], color);
  }
  p.rect(0, baseY, p.w, p.h - baseY, color);
}

export const BACKGROUNDS = {
  ceu: { name: 'Céu azul', draw: (p) => {
    gradient(p, '#4aa8ff', '#bfe8ff');
    p.circle(262, 34, 14, '#fff6c4'); p.circle(262, 34, 11, '#fff9dd');
    cloud(p, 30, 40, 1.4); cloud(p, 150, 26, 1); cloud(p, 210, 66, 1.6);
    hills(p, 150, 10, 0.018, '#8fd17f', 3); hills(p, 165, 8, 0.03, '#5fb85a', 4);
  } },
  montanhas: { name: 'Montanhas', draw: (p) => {
    gradient(p, '#6cb6ff', '#e1f3ff');
    cloud(p, 60, 30, 1); cloud(p, 230, 22, 1.2);
    mountains(p, 140, 90, '#8aa0c8', '#f4f8ff', 5);
    mountains(p, 160, 60, '#6a83b0', null, 9);
    hills(p, 168, 6, 0.04, '#4f9e57', 2);
  } },
  porDoSol: { name: 'Pôr do sol', draw: (p) => {
    gradient(p, '#3b2a6b', '#ff9e5e', 0, 120); gradient(p, '#ff9e5e', '#ffcf7a', 120, H);
    p.circle(160, 118, 30, '#ffd77a'); p.circle(160, 118, 24, '#ffe9a8');
    for (let y = 100; y < 130; y += 6) p.hline(120, y, 80, '#ff9e5e');
    mountains(p, 140, 50, '#6b3d6f', null, 7);
    hills(p, 160, 8, 0.03, '#40234f', 6);
  } },
  noite: { name: 'Noite estrelada', draw: (p) => {
    gradient(p, '#0b0f2e', '#2b3a78');
    stars(p, 220, 3, 130);
    p.circle(250, 40, 16, '#f6f1d1'); p.circle(256, 35, 14, '#1a2152');
    hills(p, 150, 12, 0.015, '#1c2550', 8); trees(p, 168, '#0f1530', 2, 0.8);
  } },
  floresta: { name: 'Floresta', draw: (p) => {
    gradient(p, '#9fd8ff', '#e6f7e8');
    trees(p, 120, '#8fc9a3', 4, 1.2); trees(p, 140, '#5aa577', 5, 1); trees(p, 162, '#2f7a4f', 6, 0.9);
  } },
  caverna: { name: 'Caverna', draw: (p) => {
    gradient(p, '#1a1226', '#3a2741');
    const rnd = seeded(12);
    for (let x = 0; x < W; x += 10 + rnd() * 26) { const h = 30 + rnd() * 60; p.poly([[x - 14, 0], [x, h], [x + 14, 0]], '#4a3558'); p.poly([[x - 9, 0], [x, h * 0.7], [x + 4, 0]], '#5a426a'); }
    for (let x = 0; x < W; x += 12 + rnd() * 30) { const h = 20 + rnd() * 50; p.poly([[x - 16, H], [x, H - h], [x + 16, H]], '#4a3558'); p.poly([[x - 10, H], [x, H - h * 0.7], [x + 3, H]], '#5a426a'); }
    for (let i = 0; i < 30; i++) p.circle(rnd() * W, 30 + rnd() * 120, 4 + rnd() * 6, '#2f2140');
    for (let i = 0; i < 14; i++) { const x = rnd() * W, y = 40 + rnd() * 110; p.poly([[x, y], [x + 3, y - 7], [x + 6, y]], i % 2 ? '#9b5de5' : '#5fd8ff'); p.px(x + 3, y - 5, '#ffffff'); }
  } },
  espaco: { name: 'Espaço', tile: true, draw: (p) => {
    p.rect(0, 0, p.w, p.h, '#0a0718');
    const rnd = seeded(21);
    for (let i = 0; i < 5; i++) { const x = rnd() * p.w, y = rnd() * p.h, r = 24 + rnd() * 30, c = i % 2 ? '#1d1240' : '#101a3d';
      for (let yy = -r; yy < r; yy++) for (let xx = -r; xx < r; xx++) { const d = Math.hypot(xx, yy) / r; if (d < 1 && ((xx + yy) % 2 === 0 || d < 0.6)) p.px((x + xx + p.w) % p.w, (y + yy + p.h) % p.h, c); } }
    stars(p, 160, 9);
  }, size: [256, 256] },
  planeta: { name: 'Espaço com planeta', draw: (p) => {
    p.rect(0, 0, W, H, '#0a0718');
    stars(p, 200, 5);
    p.circle(230, 70, 38, '#e07a5f'); p.ellipse(230, 70, 38, 38, '#e07a5f');
    for (let y = 40; y < 105; y += 9) for (let x = 192; x < 270; x++) if (p.get(x, y) === '#e07a5f') p.px(x, y, '#c4553c');
    p.ellipse(230, 74, 58, 8, '#f2cc8f88'); p.ellipse(230, 74, 50, 5, '#0a0718');
    p.circle(70, 140, 10, '#81b29a'); p.circle(73, 137, 8, '#a7d3bc');
  } },
  oceano: { name: 'Oceano', draw: (p) => {
    gradient(p, '#5ab4ff', '#d6efff', 0, 110);
    cloud(p, 40, 30, 1.2); cloud(p, 200, 45, 1);
    p.circle(270, 40, 12, '#fff6c4');
    gradient(p, '#2a8bd8', '#0e4f8f', 110, H);
    for (let y = 114; y < H; y += 7) for (let x = (y * 3) % 20; x < W; x += 22) p.hline(x, y, 8, '#8fd0ff');
  } },
  deserto: { name: 'Deserto', draw: (p) => {
    gradient(p, '#ffb36b', '#ffe3a3');
    p.circle(70, 50, 18, '#fff1c7');
    hills(p, 140, 14, 0.012, '#e8a95b', 3); hills(p, 160, 10, 0.02, '#d48e43', 4);
    for (const x of [40, 190, 260]) { p.rect(x, 128, 5, 30, '#4f8a4a'); p.rect(x - 6, 134, 4, 12, '#4f8a4a'); p.rect(x - 6, 142, 8, 3, '#4f8a4a'); p.rect(x + 7, 130, 4, 10, '#4f8a4a'); p.rect(x + 3, 138, 8, 3, '#4f8a4a'); }
  } },
  cidade: { name: 'Cidade', draw: (p) => {
    gradient(p, '#2b2059', '#e86f8a');
    const rnd = seeded(31);
    for (let layer = 0; layer < 2; layer++) {
      const col = layer ? '#1c1638' : '#3d2f6e';
      for (let x = -5; x < W; x += 14 + rnd() * 18) {
        const w = 14 + rnd() * 20, h = (layer ? 50 : 80) + rnd() * 50;
        p.rect(x, H - h, w, h, col);
        if (layer) for (let wy = H - h + 5; wy < H - 6; wy += 7) for (let wx = x + 3; wx < x + w - 3; wx += 5) if (rnd() < 0.55) p.rect(wx, wy, 2, 3, '#ffd166');
      }
    }
  } },
  neve: { name: 'Neve', draw: (p) => {
    gradient(p, '#a9c7e8', '#eef6ff');
    mountains(p, 130, 70, '#9fb6d6', '#ffffff', 14);
    hills(p, 160, 8, 0.02, '#f4f9ff', 3);
    stars(p, 120, 4, H, ['#ffffff']);
  } },
  quadriculado: { name: 'Xadrez (menu)', draw: (p) => {
    for (let y = 0; y < H; y += 20) for (let x = 0; x < W; x += 20) p.rect(x, y, 20, 20, ((x + y) / 20) % 2 ? '#2a2350' : '#332b61');
  } },
};

const cache = new Map();
export function renderBackground(key) {
  const ck = key + '|' + artStyle();
  if (cache.has(ck)) return cache.get(ck);
  const def = BACKGROUNDS[key];
  if (!def) return null;
  const [w, h] = def.size || [W, H];
  const p = new Pix(w, h);
  def.draw(p);
  const out = { w, h, name: def.name, anims: [{ name: 'fundo', fps: 1, loop: true, frames: [p.toDataURL(1)] }], tile: !!def.tile };
  cache.set(ck, out);
  return out;
}
