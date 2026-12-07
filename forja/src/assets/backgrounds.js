// =============================================================================
// assets/backgrounds.js — Fundos (cenários) em pixel art gerados por código.
// Cada fundo tem 3 camadas:
//   ceu    : degradê do céu (igual em toda a largura, então emenda sozinho)
//   sol    : sol, lua ou planeta (aparece UMA vez e fica parado, não repete)
//   camada : nuvens, montanhas, árvores... feita para EMENDAR: a ponta direita
//            continua na esquerda, então pode repetir a cena inteira sem costura.
// renderBackground(key) -> { w, h, anims:[fundo, ceu, sol, camada], layered:true }
// =============================================================================
import { Pix, seeded, mixColor, artStyle } from './pix.js';

const W = 640, H = 180;   // faixa que repete (2 telas de largura)
const TW = 320;           // largura da miniatura / tela

const TAU = Math.PI * 2;

/** Desenha também deslocado de -W e +W: o que sai de um lado entra no outro. */
function wrap(p, fn) { for (const dx of [-p.w, 0, p.w]) fn(dx); }

function gradient(p, top, bottom, y0 = 0, y1 = H) {
  const bands = 14;
  for (let y = y0; y < y1; y++) {
    const t = (y - y0) / (y1 - y0);
    const b = Math.floor(t * bands) / bands;
    const c1 = mixColor(top, bottom, b), c2 = mixColor(top, bottom, Math.min(1, b + 1 / bands));
    const frac = t * bands - Math.floor(t * bands);
    for (let x = 0; x < p.w; x++) p.px(x, y, frac > 0.7 && (x + y) % 2 === 0 ? c2 : c1);
  }
}

/** Colinas que fecham o ciclo: frequências com número inteiro de ondas na largura. */
function hills(p, baseY, amp, waves, color, seed, opt = {}) {
  const rnd = seeded(seed);
  const ph = rnd() * TAU, ph2 = rnd() * TAU, ph3 = rnd() * TAU;
  const k1 = TAU * waves / p.w, k2 = TAU * (waves * 2 + 1) / p.w, k3 = TAU * (waves * 5 + 2) / p.w;
  const top = [];
  for (let x = 0; x < p.w; x++) {
    const y = Math.round(baseY - Math.sin(x * k1 + ph) * amp - Math.sin(x * k2 + ph2) * amp * 0.4 - Math.sin(x * k3 + ph3) * amp * 0.12);
    top.push(y);
    p.vline(x, y, p.h - y, color);
  }
  // brilho na crista e sombra embaixo dela
  const light = opt.light || mixColor(color, '#ffffff', 0.22);
  const dark = opt.dark || mixColor(color, '#000000', 0.12);
  for (let x = 0; x < p.w; x++) {
    const y = top[x];
    p.px(x, y, light);
    if (top[(x + 1) % p.w] > y || top[(x - 1 + p.w) % p.w] > y) p.px(x, y + 1, light);
    if (opt.tufts && (x * 7 + seed) % 11 === 0) { p.px(x, y - 1, light); p.px(x + 1, y - 2, light); }
    if (opt.band) p.px(x, y + opt.band + ((x >> 2) % 2), dark);
  }
  return top;
}

function mountains(p, baseY, height, color, snow, seed, opt = {}) {
  const rnd = seeded(seed);
  const peaks = [];
  let x = 0;
  while (x < p.w) {
    const w = 60 + rnd() * 70, h = height * (0.55 + rnd() * 0.45);
    peaks.push([x, w, h]);
    x += w * 0.62;
  }
  // fecha a volta: o último pico termina exatamente no começo do primeiro
  const shade = opt.shade || mixColor(color, '#000000', 0.16);
  wrap(p, (dx) => {
    for (const [x0, w, h] of peaks) {
      const X = x0 + dx, peak = X + w / 2;
      p.poly([[X, baseY], [peak, baseY - h], [X + w, baseY]], color);
      p.poly([[peak, baseY - h], [X + w, baseY], [peak + w * 0.1, baseY]], shade); // lado da sombra
      if (snow) {
        p.poly([[peak - w * 0.13, baseY - h * 0.76], [peak, baseY - h], [peak + w * 0.13, baseY - h * 0.76], [peak + w * 0.05, baseY - h * 0.7], [peak - 1, baseY - h * 0.78], [peak - w * 0.07, baseY - h * 0.7]], snow);
      }
    }
  });
  p.rect(0, baseY, p.w, p.h - baseY, color);
}

function cloudAt(p, x, y, s, c = '#ffffff', shade = '#d7e7fa') {
  p.ellipse(x + 8 * s, y + 4 * s, 13 * s, 4 * s, shade);
  p.circle(x + 1 * s, y + 2 * s, 5 * s, shade); p.circle(x + 8 * s, y, 7 * s, shade); p.circle(x + 16 * s, y + 2 * s, 5.5 * s, shade);
  p.circle(x + 1 * s, y + 1 * s, 4.5 * s, c); p.circle(x + 8 * s, y - 1 * s, 6.3 * s, c); p.circle(x + 16 * s, y + 1 * s, 5 * s, c);
  p.ellipse(x + 8 * s, y + 2.5 * s, 11 * s, 3 * s, c);
  p.px(x + 6 * s, y - 5 * s, '#ffffff');
}
function clouds(p, list, c, shade) { wrap(p, (dx) => { for (const [x, y, s] of list) cloudAt(p, x + dx, y, s, c, shade); }); }

function stars(p, n, seed, y1 = H, colors = ['#ffffff', '#cfe3ff', '#fff2b0']) {
  const rnd = seeded(seed);
  for (let i = 0; i < n; i++) {
    const x = Math.floor(rnd() * p.w), y = Math.floor(rnd() * y1), c = colors[Math.floor(rnd() * colors.length)];
    p.px(x, y, c);
    if (rnd() < 0.08) { p.px((x - 1 + p.w) % p.w, y, c + '88'); p.px((x + 1) % p.w, y, c + '88'); p.px(x, y - 1, c + '88'); p.px(x, y + 1, c + '88'); }
  }
}

function trees(p, baseY, color, seed, size = 1, opt = {}) {
  const rnd = seeded(seed);
  const list = [];
  for (let x = 0; x < p.w - 6; x += 9 + rnd() * 10) list.push([x, (22 + rnd() * 26) * size]);
  const light = mixColor(color, '#ffffff', 0.12);
  wrap(p, (dx) => {
    for (const [x0, h] of list) {
      const x = x0 + dx, w = h * 0.46;
      if (opt.round) {
        p.rect(x - 1, baseY - h * 0.4, 2, h * 0.4, mixColor(color, '#000000', 0.3));
        p.circle(x, baseY - h * 0.62, w * 0.62, color);
        p.circle(x - w * 0.2, baseY - h * 0.7, w * 0.3, light);
      } else {
        // pinheiro em 3 andares
        for (let k = 0; k < 3; k++) {
          const t = baseY - h * (k * 0.28), ww = w * (1 - k * 0.22);
          p.poly([[x - ww / 2, t], [x, t - h * 0.5], [x + ww / 2, t]], color);
          p.poly([[x - ww / 2, t], [x, t - h * 0.5], [x - ww * 0.1, t]], light);
        }
      }
    }
  });
  p.rect(0, baseY, p.w, p.h - baseY, color);
}

function sunDisc(p, x, y, r, core = '#fff9dd', ring = '#fff2b0', glow = '#ffffff33') {
  p.circle(x, y, r * 1.6, glow);
  p.circle(x, y, r, ring);
  p.circle(x, y, r * 0.8, core);
  p.circle(x - r * 0.3, y - r * 0.3, r * 0.22, '#ffffff');
}


// ------------------------------------------------------------ ambientes internos
function tiles(p, y0, y1, size, c1, c2, grout) {
  for (let y = y0; y < y1; y++) for (let x = 0; x < p.w; x++) {
    const gx = x % size === 0, gy = (y - y0) % size === 0;
    const odd = (Math.floor(x / size) + Math.floor((y - y0) / size)) % 2;
    p.px(x, y, gx || gy ? grout : odd && c2 ? c2 : c1);
  }
}
function stripes(p, y0, y1, w, c1, c2) { for (let y = y0; y < y1; y++) for (let x = 0; x < p.w; x++) p.px(x, y, Math.floor(x / w) % 2 ? c2 : c1); }
function boxS(p, x, y, w, h, c, edge) { p.rect(x, y, w, h, edge || mixColor(c, '#000000', 0.35)); p.rect(x + 1, y + 1, w - 2, h - 2, c); p.hline(x + 1, y + 1, w - 2, mixColor(c, '#ffffff', 0.25)); }
function windowAt(p, x, y, w, h, frame = '#ffffff') {
  boxS(p, x, y, w, h, frame); p.rect(x + 3, y + 3, w - 6, h - 6, '#8fd3ff');
  p.rect(x + 3, y + 3 + (h - 6) * 0.6, w - 6, (h - 6) * 0.4, '#bfe8ff');
  p.vline(x + w / 2, y + 3, h - 6, frame); p.hline(x + 3, y + h / 2, w - 6, frame);
  p.px(x + 5, y + 5, '#ffffff'); p.px(x + 6, y + 5, '#ffffff');
}
/** Estádio: arquibancada com torcida, refletores e placas (periódico em W). */
const hash = (x, y) => { let n = (x * 374761393 + y * 668265263) | 0; n = (n ^ (n >>> 13)) * 1274126177; return ((n ^ (n >>> 16)) >>> 0) / 4294967295; };
function stadium(p) {
  const CROWD = ['#e8423f', '#ffd23f', '#3d8bff', '#ffffff', '#5fcf4f', '#ff8fa0', '#9b5de5', '#ff9a3d'].map((c) => mixColor(c, '#3b4256', 0.45));
  // estrutura da arquibancada
  p.rect(0, 58, p.w, 4, '#5d6578'); p.rect(0, 62, p.w, 88, '#3b4256');
  for (let y = 66; y < 146; y += 8) {
    p.hline(0, y + 6, p.w, '#2c3244');
    for (let x = (y / 8) % 2 ? 2 : 6; x < p.w; x += 6) {
      const r = hash(x, y);
      if (r < 0.12) continue;
      const c = CROWD[Math.floor(hash(x + 7, y) * CROWD.length)];
      p.rect(x, y + 1, 3, 3, '#a8907e'); // cabeça
      p.rect(x - 1, y + 4, 5, 2, c);     // camisa
      if (r > 0.9) p.vline(x + 1, y - 2, 3, c); // braço pra cima
    }
  }
  // cobertura e refletores (a cada 320 px)
  p.rect(0, 52, p.w, 6, '#c9cfdc'); p.hline(0, 52, p.w, '#ffffff');
  for (const x0 of [80, 400]) {
    p.rect(x0, 8, 4, 50, '#7d869a');
    p.rect(x0 - 12, 4, 28, 12, '#5d6578');
    for (let i = 0; i < 4; i++) p.rect(x0 - 10 + i * 7, 6, 5, 8, '#fff6c4');
  }
  // placas de propaganda
  const ADS = ['#e8423f', '#3d8bff', '#ffd23f', '#5fcf4f'];
  for (let x = 0; x < p.w; x += 80) {
    const c = ADS[(x / 80) % 4];
    p.rect(x, 146, 80, 14, c); p.hline(x, 146, 80, '#ffffff');
    p.rect(x + 18, 151, 44, 4, '#ffffffcc');
  }
  p.rect(0, 160, p.w, H - 160, '#3fa043');
}

function bathroom(p, dx) {
  // banheira
  const bx = 30 + dx;
  p.rect(bx, 118, 92, 34, '#ffffff'); p.rect(bx, 118, 92, 4, '#e6f2fb'); p.rect(bx + 4, 122, 84, 5, '#cfe9fb');
  p.rect(bx + 2, 148, 88, 4, '#c9d8e6'); p.rect(bx + 6, 152, 6, 6, '#b8c6d4'); p.rect(bx + 80, 152, 6, 6, '#b8c6d4');
  p.vline(bx + 84, 96, 22, '#a7b4c2'); p.hline(bx + 78, 96, 7, '#a7b4c2'); p.rect(bx + 76, 96, 3, 4, '#a7b4c2');
  for (let i = 0; i < 5; i++) p.circle(bx + 14 + i * 9, 120 - (i % 2) * 3, 3 + (i % 3), '#ffffffcc'); // espuma
  // pia + espelho
  const sx = 200 + dx;
  boxS(p, sx, 70, 40, 34, '#dff3ff', '#9fb4c6'); p.rect(sx + 3, 73, 34, 28, '#bfe6ff'); p.line(sx + 8, 78, sx + 16, 74, '#ffffff'); p.line(sx + 8, 84, sx + 22, 76, '#ffffffaa');
  p.rect(sx - 4, 118, 48, 8, '#ffffff'); p.rect(sx - 4, 124, 48, 2, '#c9d8e6'); p.rect(sx + 14, 126, 12, 26, '#e9f1f8'); p.rect(sx + 18, 112, 4, 6, '#a7b4c2');
  // vaso
  const tx = 300 + dx;
  p.rect(tx, 104, 24, 22, '#ffffff'); p.rect(tx, 104, 24, 3, '#e6f2fb'); p.rect(tx + 8, 108, 8, 3, '#c9d8e6');
  p.ellipse(tx + 14, 132, 18, 7, '#ffffff'); p.ellipse(tx + 14, 131, 13, 4, '#d9ecf8'); p.rect(tx + 6, 136, 16, 16, '#f2f7fb'); p.rect(tx + 4, 150, 20, 2, '#c9d8e6');
  // toalha e prateleira
  const ox = 420 + dx;
  p.hline(ox, 80, 40, '#a7b4c2'); p.rect(ox + 6, 80, 26, 34, '#ff8fb2'); p.rect(ox + 6, 106, 26, 3, '#ffffff'); p.rect(ox + 6, 80, 26, 2, '#e46f94');
  const hx = 520 + dx;
  p.rect(hx, 90, 60, 3, '#c49a6c'); p.rect(hx + 6, 78, 8, 12, '#7fd1a8'); p.rect(hx + 18, 74, 6, 16, '#ffd166'); p.rect(hx + 28, 82, 12, 8, '#b28cff'); p.circle(hx + 48, 84, 5, '#ffffff');
  // patinho
  p.ellipse(bx + 50, 117, 6, 4, '#ffd23f'); p.circle(bx + 55, 112, 3, '#ffd23f'); p.px(bx + 58, 112, '#ff8a3d'); p.px(bx + 56, 111, '#1a1423');
}
function kitchen(p, dx) {
  const x0 = dx;
  // balcão em toda a largura
  p.rect(x0, 118, p.w, 6, '#d9d2c5'); p.rect(x0, 124, p.w, 30, '#c98b57');
  for (let x = 0; x < p.w; x += 40) { p.vline(x0 + x, 124, 30, '#9c6a40'); p.rect(x0 + x + 17, 132, 6, 2, '#efe3cf'); }
  windowAt(p, 60 + dx, 40, 64, 52);
  // geladeira
  boxS(p, 180 + dx, 50, 44, 104, '#f4f7fb', '#9aa8b8'); p.hline(181 + dx, 88, 42, '#9aa8b8'); p.rect(216 + dx, 60, 3, 18, '#9aa8b8'); p.rect(216 + dx, 96, 3, 24, '#9aa8b8');
  p.rect(190 + dx, 64, 8, 8, '#ff6f9f'); p.rect(200 + dx, 70, 6, 6, '#ffd166');
  // fogão e panela
  boxS(p, 300 + dx, 112, 52, 42, '#3a3f4b'); p.rect(306 + dx, 128, 40, 20, '#1f232b'); p.rect(306 + dx, 112, 40, 4, '#5a6170');
  p.rect(310 + dx, 100, 20, 12, '#9aa8b8'); p.hline(306 + dx, 100, 28, '#c4ccd6'); p.rect(334 + dx, 104, 10, 2, '#9aa8b8');
  // prateleira com potes
  p.rect(420 + dx, 70, 90, 3, '#9c6a40');
  for (let i = 0; i < 5; i++) p.rect(426 + dx + i * 17, 56 + (i % 2) * 4, 10, 14 - (i % 2) * 4, ['#ff8a3d', '#7fd1a8', '#ffd166', '#b28cff', '#ff6f9f'][i]);
  // fruteira
  p.ellipse(560 + dx, 116, 18, 4, '#9c6a40'); p.circle(552 + dx, 110, 5, '#e8423f'); p.circle(562 + dx, 108, 5, '#ffd23f'); p.circle(570 + dx, 111, 4, '#5fcf4f');
}
function bedroom(p, dx) {
  // cama
  const bx = 40 + dx;
  p.rect(bx, 96, 8, 58, '#8a5a34'); p.rect(bx + 110, 112, 8, 42, '#8a5a34');
  p.rect(bx + 8, 120, 102, 18, '#ffffff'); p.rect(bx + 30, 112, 80, 26, '#5f8dff'); p.rect(bx + 30, 112, 80, 3, '#86a9ff');
  p.rect(bx + 10, 110, 20, 10, '#fff5e6');
  // janela com cortina
  windowAt(p, 200 + dx, 36, 60, 56); p.rect(194 + dx, 32, 12, 70, '#ff8fb2'); p.rect(254 + dx, 32, 12, 70, '#ff8fb2'); p.hline(190 + dx, 32, 80, '#8a5a34');
  // estante
  boxS(p, 300 + dx, 60, 56, 94, '#a86f45');
  for (let r = 0; r < 3; r++) { p.hline(302 + dx, 88 + r * 22, 52, '#7a4d2c'); for (let i = 0; i < 6; i++) p.rect(304 + dx + i * 8, 72 + r * 22, 6, 16, ['#e8423f', '#3d8bff', '#ffd23f', '#5fcf4f', '#9b5de5', '#ff8a3d'][(i + r) % 6]); }
  // tapete e luminária
  p.ellipse(440 + dx, 156, 50, 6, '#b28cff');
  p.rect(520 + dx, 108, 26, 46, '#c98b57'); p.vline(533 + dx, 84, 24, '#3a3f4b'); p.poly([[520 + dx, 86], [546 + dx, 86], [540 + dx, 72], [526 + dx, 72]], '#ffd166');
  // quadro
  boxS(p, 420 + dx, 50, 44, 32, '#ffd166'); p.rect(424 + dx, 54, 36, 24, '#8fd3ff'); p.poly([[424 + dx, 78], [440 + dx, 62], [460 + dx, 78]], '#5fcf4f');
}
function classroom(p, dx) {
  boxS(p, 60 + dx, 40, 150, 70, '#2f5d46', '#8a5a34');
  p.line(80 + dx, 60, 120 + dx, 60, '#ffffff'); p.line(80 + dx, 72, 150 + dx, 72, '#ffffffcc'); p.line(80 + dx, 84, 110 + dx, 84, '#ffffffaa');
  p.rect(70 + dx, 110, 130, 3, '#8a5a34'); p.rect(150 + dx, 106, 10, 4, '#ffffff');
  windowAt(p, 260 + dx, 40, 60, 56); windowAt(p, 340 + dx, 40, 60, 56);
  for (let i = 0; i < 4; i++) { const x = 30 + i * 150 + dx; p.rect(x, 128, 50, 5, '#d4a26d'); p.rect(x + 4, 133, 4, 21, '#7a5233'); p.rect(x + 42, 133, 4, 21, '#7a5233'); p.rect(x + 54, 116, 16, 4, '#3d8bff'); p.rect(x + 54, 120, 3, 34, '#2850b8'); }
  p.circle(470 + dx, 60, 14, '#ffffff'); p.circle(470 + dx, 60, 12, '#f4f7fb'); p.line(470 + dx, 60, 470 + dx, 51, '#1a1423'); p.line(470 + dx, 60, 476 + dx, 63, '#1a1423');
}

export const BACKGROUNDS = {
  ceu: { name: 'Céu azul',
    sky: (p) => gradient(p, '#3f9cff', '#c4ebff'),
    sun: (p) => sunDisc(p, 262, 36, 14),
    layer: (p) => {
      clouds(p, [[30, 40, 1.4], [150, 26, 1], [230, 62, 1.6], [360, 34, 1.2], [470, 54, 1], [560, 24, 1.3]]);
      hills(p, 142, 12, 3, '#9ad888', 3);
      hills(p, 158, 9, 5, '#6cc25f', 4, { tufts: true });
      hills(p, 170, 4, 7, '#4aa64c', 5, { tufts: true });
    } },
  montanhas: { name: 'Montanhas',
    sky: (p) => gradient(p, '#5eaeff', '#e4f4ff'),
    layer: (p) => {
      clouds(p, [[60, 30, 1], [230, 22, 1.2], [400, 38, 0.9], [540, 18, 1.1]]);
      mountains(p, 140, 92, '#94a9cf', '#f6f9ff', 5);
      mountains(p, 158, 62, '#6f88b5', null, 9);
      hills(p, 168, 6, 6, '#4f9e57', 2, { tufts: true });
    } },
  porDoSol: { name: 'Pôr do sol',
    sky: (p) => { gradient(p, '#3b2a6b', '#ff9e5e', 0, 120); gradient(p, '#ff9e5e', '#ffcf7a', 120, H); },
    sun: (p) => { p.circle(160, 118, 34, '#ffd77a55'); p.circle(160, 118, 28, '#ffd77a'); p.circle(160, 118, 22, '#ffe9a8'); for (let y = 102; y < 132; y += 6) p.hline(120, y, 80, '#ff9e5e'); },
    layer: (p) => {
      clouds(p, [[40, 40, 1.1], [300, 30, 1.3], [500, 50, 0.9]], '#ffb98a', '#e98a74');
      mountains(p, 142, 50, '#6b3d6f', null, 7);
      hills(p, 160, 8, 4, '#40234f', 6);
    } },
  noite: { name: 'Noite estrelada',
    sky: (p) => { gradient(p, '#0b0f2e', '#2b3a78'); stars(p, 260, 3, 130); },
    sun: (p) => { p.circle(250, 40, 22, '#f6f1d122'); p.circle(250, 40, 16, '#f6f1d1'); p.circle(256, 35, 14, '#1a2152'); },
    layer: (p) => { hills(p, 150, 12, 3, '#1c2550', 8); trees(p, 168, '#0f1530', 2, 0.8); } },
  floresta: { name: 'Floresta',
    sky: (p) => gradient(p, '#9fd8ff', '#e6f7e8'),
    sun: (p) => sunDisc(p, 60, 34, 11),
    layer: (p) => {
      clouds(p, [[120, 26, 1], [380, 36, 1.2]]);
      trees(p, 122, '#9ccfae', 4, 1.2); trees(p, 142, '#5aa577', 5, 1); trees(p, 164, '#2f7a4f', 6, 0.9);
    } },
  caverna: { name: 'Caverna', sky: (p) => gradient(p, '#1a1226', '#3a2741'),
    layer: (p) => {
      const rnd = seeded(12);
      const top = [], bot = [], rocks = [], gems = [];
      for (let x = 0; x < W - 10; x += 10 + rnd() * 26) top.push([x, 30 + rnd() * 60]);
      for (let x = 0; x < W - 10; x += 12 + rnd() * 30) bot.push([x, 20 + rnd() * 50]);
      for (let i = 0; i < 50; i++) rocks.push([rnd() * W, 30 + rnd() * 120, 4 + rnd() * 6]);
      for (let i = 0; i < 26; i++) gems.push([rnd() * W, 40 + rnd() * 110, i % 2]);
      wrap(p, (dx) => {
        for (const [x0, y, r] of rocks) p.circle(x0 + dx, y, r, '#2f2140');
        for (const [x0, h] of top) { const x = x0 + dx; p.poly([[x - 14, 0], [x, h], [x + 14, 0]], '#4a3558'); p.poly([[x - 9, 0], [x, h * 0.7], [x + 4, 0]], '#5a426a'); }
        for (const [x0, h] of bot) { const x = x0 + dx; p.poly([[x - 16, H], [x, H - h], [x + 16, H]], '#4a3558'); p.poly([[x - 10, H], [x, H - h * 0.7], [x + 3, H]], '#5a426a'); }
        for (const [x0, y, c] of gems) { const x = x0 + dx; p.poly([[x, y], [x + 3, y - 7], [x + 6, y]], c ? '#9b5de5' : '#5fd8ff'); p.px(x + 3, y - 5, '#ffffff'); }
      });
    } },
  espaco: { name: 'Espaço', tile: true, size: [256, 256], draw: (p) => {
    p.rect(0, 0, p.w, p.h, '#0b0a22');
    const put = (x, y, c) => p.px(((Math.round(x) % p.w) + p.w) % p.w, ((Math.round(y) % p.h) + p.h) % p.h, c);
    // nebulosas suaves (pontilhado que emenda nas bordas)
    const rnd = seeded(21);
    for (const [cx, cy, r, c1, c2] of [[60, 70, 70, '#121035', '#18144a'], [190, 180, 80, '#0d1a3e', '#11234f'], [210, 40, 46, '#1e1240', '#28164f']]) {
      for (let yy = -r; yy < r; yy++) for (let xx = -r; xx < r; xx++) {
        const d = Math.hypot(xx, yy * 1.3) / r + Math.sin((xx + cx) * 0.09) * 0.08 + Math.cos((yy + cy) * 0.07) * 0.08;
        if (d < 1 && (d < 0.55 || (xx + yy) % 2 === 0)) put(cx + xx, cy + yy, d < 0.45 ? c2 : c1);
      }
    }
    stars(p, 140, 9);
    // estrelas grandes em cruz
    for (let i = 0; i < 9; i++) {
      const x = rnd() * p.w, y = rnd() * p.h, c = i % 3 ? '#ffffff' : '#ffe9a8';
      put(x, y, c); put(x - 1, y, c + '99'); put(x + 1, y, c + '99'); put(x, y - 1, c + '99'); put(x, y + 1, c + '99');
    }
    // planeta com anel
    const px0 = 176, py0 = 96, R = 15;
    for (let yy = -R; yy <= R; yy++) for (let xx = -R; xx <= R; xx++) {
      const d = Math.hypot(xx, yy); if (d > R) continue;
      const l = (-xx - yy) / (R * 1.4);
      put(px0 + xx, py0 + yy, d > R - 1 ? '#5a2f7a' : l > 0.35 ? '#ffb27a' : l > -0.1 ? '#e8806a' : '#a8506a');
    }
    for (let t = 0; t < Math.PI * 2; t += 0.01) {
      const x = Math.cos(t) * 26, y = Math.sin(t) * 6;
      if (y < 0 && Math.hypot(x, y * 2.2) < R + 2) continue; // atrás do planeta
      put(px0 + x, py0 + y - x * 0.18, '#f5d6a8');
    }
    // luazinha
    for (let yy = -4; yy <= 4; yy++) for (let xx = -4; xx <= 4; xx++) if (Math.hypot(xx, yy) <= 4) put(40 + xx, 200 + yy, xx + yy < -2 ? '#e6e9f2' : '#9aa3b6');
  } },
  planeta: { name: 'Espaço com planeta',
    sky: (p) => { p.rect(0, 0, p.w, p.h, '#0a0718'); stars(p, 380, 5); },
    sun: (p) => {
      p.circle(230, 70, 38, '#e07a5f');
      for (let y = 40; y < 105; y += 9) for (let x = 192; x < 270; x++) if (p.get(x, y) === '#e07a5f') p.px(x, y, '#c4553c');
      p.ellipse(230, 74, 58, 8, '#f2cc8f88'); p.ellipse(230, 74, 50, 5, '#0a0718');
      p.circle(70, 140, 10, '#81b29a'); p.circle(73, 137, 8, '#a7d3bc');
    } },
  oceano: { name: 'Oceano',
    sky: (p) => { gradient(p, '#5ab4ff', '#d6efff', 0, 110); gradient(p, '#2a8bd8', '#0e4f8f', 110, H); },
    sun: (p) => sunDisc(p, 270, 40, 12),
    layer: (p) => {
      clouds(p, [[40, 30, 1.2], [200, 45, 1], [420, 28, 1.1], [560, 50, 0.9]]);
      for (let y = 114; y < H; y += 7) for (let x = (y * 3) % 22; x < W; x += 22) p.hline(x, y, 8, '#8fd0ff');
    } },
  deserto: { name: 'Deserto',
    sky: (p) => gradient(p, '#ffb36b', '#ffe3a3'),
    sun: (p) => sunDisc(p, 70, 50, 18, '#fff7dc', '#fff1c7', '#ffffff22'),
    layer: (p) => {
      hills(p, 140, 14, 2, '#e8a95b', 3); hills(p, 160, 10, 4, '#d48e43', 4);
      const cactus = (x) => { p.rect(x, 128, 5, 32, '#4f8a4a'); p.rect(x + 1, 128, 1, 32, '#6fae5f'); p.rect(x - 6, 134, 4, 12, '#4f8a4a'); p.rect(x - 6, 142, 8, 3, '#4f8a4a'); p.rect(x + 7, 130, 4, 10, '#4f8a4a'); p.rect(x + 3, 138, 8, 3, '#4f8a4a'); };
      wrap(p, (dx) => { for (const x of [40, 190, 260, 420, 560]) cactus(x + dx); });
    } },
  cidade: { name: 'Cidade', sky: (p) => gradient(p, '#2b2059', '#e86f8a'),
    sun: (p) => { p.circle(240, 60, 18, '#ffd3a8'); },
    layer: (p) => {
      const rnd = seeded(31);
      for (let layer = 0; layer < 2; layer++) {
        const col = layer ? '#1c1638' : '#3d2f6e';
        const bs = [];
        for (let x = 0; x < W - 10; x += 14 + rnd() * 18) bs.push([x, 14 + rnd() * 20, (layer ? 50 : 80) + rnd() * 50, rnd() * 1000]);
        wrap(p, (dx) => {
          for (const [x0, w, h, seed] of bs) {
            const x = x0 + dx;
            p.rect(x, H - h, w, h, col);
            if (layer) { const r2 = seeded(seed + 1); for (let wy = H - h + 5; wy < H - 6; wy += 7) for (let wx = x + 3; wx < x + w - 3; wx += 5) if (r2() < 0.55) p.rect(wx, wy, 2, 3, '#ffd166'); }
          }
        });
      }
    } },
  neve: { name: 'Neve',
    sky: (p) => gradient(p, '#a9c7e8', '#eef6ff'),
    layer: (p) => {
      mountains(p, 130, 70, '#9fb6d6', '#ffffff', 14);
      hills(p, 160, 8, 4, '#f4f9ff', 3, { light: '#ffffff' });
      stars(p, 200, 4, H, ['#ffffff']);
    } },
  banheiro: { name: 'Banheiro',
    sky: (p) => { tiles(p, 0, 150, 16, '#8fd0e0', '#80c6d8', '#6aaec2'); tiles(p, 150, H, 20, '#ffffff', '#e3e8ee', '#b6c2ce'); },
    layer: (p) => wrap(p, (dx) => bathroom(p, dx)) },
  cozinha: { name: 'Cozinha',
    sky: (p) => { stripes(p, 0, 118, 12, '#fff3d6', '#ffe9bf'); tiles(p, 154, H, 20, '#e9d7b8', '#d8c29c', '#b89f78'); },
    layer: (p) => wrap(p, (dx) => kitchen(p, dx)) },
  quarto: { name: 'Quarto',
    sky: (p) => { stripes(p, 0, 154, 10, '#cfe0ff', '#c2d6fb'); p.rect(0, 154, p.w, H - 154, '#b07a4c'); for (let x = 0; x < p.w; x += 32) p.vline(x, 154, H - 154, '#8a5a34'); },
    layer: (p) => wrap(p, (dx) => bedroom(p, dx)) },
  escola: { name: 'Sala de aula',
    sky: (p) => { p.rect(0, 0, p.w, 120, '#f3ead7'); p.rect(0, 120, p.w, 34, '#c9e4d4'); tiles(p, 154, H, 20, '#d8d2c4', '#cbc4b4', '#a8a090'); },
    layer: (p) => wrap(p, (dx) => classroom(p, dx)) },
  estadio: { name: 'Estádio',
    sky: (p) => gradient(p, '#4f9fea', '#bfe3ff', 0, 60),
    layer: (p) => stadium(p) },
  quadriculado: { name: 'Xadrez (menu)', tile: true, size: [40, 40], draw: (p) => {
    for (let y = 0; y < 40; y += 20) for (let x = 0; x < 40; x += 20) p.rect(x, y, 20, 20, ((x + y) / 20) % 2 ? '#2a2350' : '#332b61');
  } },
};

/** Versão da arte dos fundos: projetos com uma versão antiga são atualizados ao abrir. */
export const BG_VERSION = 2;

const cache = new Map();
export function renderBackground(key) {
  const ck = key + '|' + artStyle();
  if (cache.has(ck)) return cache.get(ck);
  const def = BACKGROUNDS[key];
  if (!def) return null;
  let out;
  if (def.draw) {
    const [w, h] = def.size || [TW, H];
    const p = new Pix(w, h);
    def.draw(p);
    out = { w, h, name: def.name, anims: [{ name: 'fundo', fps: 1, loop: true, frames: [p.toDataURL(1)] }], tile: !!def.tile };
  } else {
    const sky = new Pix(W, H), sun = new Pix(W, H), lay = new Pix(W, H);
    def.sky(sky); if (def.sun) def.sun(sun); if (def.layer) def.layer(lay);
    // miniatura (uma tela): céu + sol + camada
    const thumb = new Pix(TW, H);
    const over = (base, c) => {
      if (!c) return base;
      if (c.length === 7 || !base) return c.slice(0, 7);
      return mixColor(base, c.slice(0, 7), parseInt(c.slice(7, 9), 16) / 255);
    };
    for (let y = 0; y < H; y++) for (let x = 0; x < TW; x++) {
      const i = y * W + x;
      thumb.d[y * TW + x] = over(over(sky.d[i], sun.d[i]), lay.d[i]);
    }
    out = {
      w: TW, h: H, name: def.name, layered: true,
      anims: [
        { name: 'fundo', fps: 1, loop: true, frames: [thumb.toDataURL(1, 1)] },
        { name: 'ceu', fps: 1, loop: true, frames: [sky.toDataURL(1, 2)] },
        { name: 'sol', fps: 1, loop: true, frames: [sun.toDataURL(1, 1)] },
        { name: 'camada', fps: 1, loop: true, frames: [lay.toDataURL(1, 1)] },
      ],
    };
  }
  cache.set(ck, out);
  return out;
}
