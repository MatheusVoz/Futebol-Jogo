// =============================================================================
// assets/art.js — Biblioteca de PIXEL ART original, desenhada por código.
// Cada sprite: { name, cat, w, h, anims:{ nome:{fps,n,loop} }, draw(p, anim, f), outline? }
// renderSprite(key) -> { w, h, anims:[{ name, fps, loop, frames:[dataURL] }] }
// =============================================================================
import { Pix, OUT, mixColor, seeded, artStyle } from './pix.js';
import { VEC, renderVecFrame } from './vecart.js';

const C = {
  skin: '#ffcf9e', skinD: '#e8a06e', white: '#ffffff', black: OUT, gray: '#9aa3b2', grayD: '#5b6475', grayL: '#d3d9e2',
  red: '#e8423f', redD: '#a3263a', orange: '#ff8a3d', yellow: '#ffd23f', gold: '#f5b82e', goldD: '#c27c12',
  green: '#5fcf4f', greenD: '#2f8f46', greenL: '#a6ef6a', blue: '#3d8bff', blueD: '#2850b8', cyan: '#5fd8ff', cyanD: '#1d9cc4',
  purple: '#9b5de5', purpleD: '#5b2a86', pink: '#ff6fae', brown: '#a0643b', brownD: '#6b3e22', brownL: '#cf9259',
  tan: '#e8c48a', navy: '#273352', ice: '#cff3ff',
};
export { C as COLORS };

// ------------------------------------------------------------ personagens chibi
function chibi(p, anim, f, o) {
  const walk = anim === 'andar', jump = anim === 'pular', fall = anim === 'cair';
  let bob = 0;
  if (anim === 'parado') bob = f % 2;
  if (walk) bob = f % 2 ? -1 : 0;
  const leg = (x, y) => { p.rect(x, y, 2, 2, o.pants); p.rect(x, y + 1, 2, 1, o.shoes); };
  if (walk) {
    if (f === 0 || f === 2) { leg(4, 13); leg(10, 13); }
    else if (f === 1) { leg(6, 13); leg(8, 12); }
    else { leg(8, 13); leg(6, 12); }
  } else if (jump) { leg(5, 12); leg(9, 13); }
  else if (fall) { leg(4, 13); leg(10, 12); }
  else { leg(5, 13); leg(9, 13); }
  if (o.tail) o.tail(p, bob, f, anim);
  const by = 9 + bob;
  p.rect(5, by, 6, 4, o.shirt);
  if (o.belt) p.rect(5, by + 3, 6, 1, o.belt);
  if (o.chest) o.chest(p, by);
  // braços
  if (jump || fall) {
    p.px(4, by, o.shirt); p.px(3, by - 1, o.hand || o.skin);
    p.px(11, by, o.shirt); p.px(12, by - 1, o.hand || o.skin);
  } else {
    const sw = walk ? [1, 0, -1, 0][f] : 0;
    p.px(4 - (sw < 0 ? 1 : 0), by + 1, o.shirt); p.px(4 - (sw < 0 ? 1 : 0), by + 2, o.hand || o.skin);
    p.px(11 + (sw > 0 ? 1 : 0), by + 1, o.shirt); p.px(11 + (sw > 0 ? 1 : 0), by + 2, o.hand || o.skin);
  }
  // cabeça
  const hy = 5.5 + bob;
  if (o.headShape === 'box') p.rect(4, 2 + bob, 8, 7, o.skin);
  else p.ellipse(8, hy, 4.6, 4.3, o.skin);
  if (o.hat) o.hat(p, bob, f, anim);
  p.shade(0.2, 0.14);
  if (o.face) o.face(p, bob, f, anim);
  else { p.rect(9, 5 + bob, 1, 2, OUT); p.rect(11, 5 + bob, 1, 2, OUT); p.px(12, 7 + bob, '#ff9d9d'); }
}
function overHead(p, maxY, color, minX = 0, maxX = 15) {
  for (let y = 0; y <= maxY; y++) for (let x = minX; x <= maxX; x++) if (p.get(x, y)) p.px(x, y, color);
}
const PLAT = { parado: { fps: 3, n: 2 }, andar: { fps: 10, n: 4 }, pular: { fps: 1, n: 1 }, cair: { fps: 1, n: 1 } };

export const SPRITES = {
  // =========================================================== PERSONAGENS
  heroi: { name: 'Aventureiro', cat: 'personagens', w: 16, h: 16, anims: PLAT, draw: (p, a, f) => chibi(p, a, f, {
    skin: C.skin, shirt: C.blue, pants: C.blueD, shoes: C.brownD, belt: C.brown,
    hat: (p, b) => { overHead(p, 3 + b, C.red); p.rect(10, 4 + b, 4, 1, C.redD); p.px(6, 1 + b, C.white); },
  }) },
  heroina: { name: 'Aventureira', cat: 'personagens', w: 16, h: 16, anims: PLAT, draw: (p, a, f) => chibi(p, a, f, {
    skin: C.skin, shirt: '#2ec27e', pants: '#1f7a55', shoes: C.brownD,
    hat: (p, b) => {
      overHead(p, 3 + b, C.purple);
      for (let y = 4 + b; y <= 9 + b; y++) for (let x = 3; x <= 6; x++) if (p.get(x, y)) p.px(x, y, C.purple);
      p.rect(2, 6 + b, 2, 5, C.purple); p.px(10, 4 + b, C.purple); p.px(9, 4 + b, C.purple); p.px(13, 3 + b, C.pink);
    },
  }) },
  ninja: { name: 'Ninja', cat: 'personagens', w: 16, h: 16, anims: PLAT, draw: (p, a, f) => chibi(p, a, f, {
    skin: C.navy, shirt: C.navy, pants: '#1b2340', shoes: '#11162a', belt: C.red, hand: C.navy,
    hat: (p, b, fr) => { p.rect(5, 4 + b, 8, 3, C.skin); p.rect(4, 3 + b, 9, 1, C.red); p.rect(1, 3 + b + (fr % 2), 3, 1, C.red); p.px(1, 4 + b, C.red); },
    face: (p, b) => { p.rect(9, 5 + b, 1, 1, OUT); p.rect(11, 5 + b, 1, 1, OUT); },
  }) },
  robo: { name: 'Robô', cat: 'personagens', w: 16, h: 16, anims: PLAT, draw: (p, a, f) => chibi(p, a, f, {
    skin: C.grayL, shirt: C.gray, pants: C.grayD, shoes: '#3a4150', headShape: 'box', hand: C.grayD,
    chest: (p, by) => { p.rect(7, by + 1, 2, 2, C.cyan); },
    hat: (p, b, fr) => { p.vline(7, b, 2, C.grayD); p.px(7, b - 0 , fr % 2 ? C.red : '#ff9b9b'); },
    face: (p, b) => { p.rect(7, 4 + b, 5, 3, '#203048'); p.rect(8, 5 + b, 1, 1, C.cyan); p.rect(10, 5 + b, 1, 1, C.cyan); },
  }) },
  astronauta: { name: 'Astronauta', cat: 'personagens', w: 16, h: 16, anims: PLAT, draw: (p, a, f) => chibi(p, a, f, {
    skin: '#f4f6fb', shirt: '#e7ebf3', pants: '#c9d0de', shoes: C.orange, belt: C.orange, hand: '#c9d0de',
    tail: (p, b) => { p.rect(3, 9 + b, 2, 4, C.grayD); },
    face: (p, b) => { p.rect(8, 4 + b, 4, 4, '#2a3f73'); p.px(9, 4 + b, '#8fb6ff'); p.px(8, 5 + b, '#8fb6ff'); },
  }) },
  gato: { name: 'Gato', cat: 'personagens', w: 16, h: 16, anims: PLAT, draw: (p, a, f) => chibi(p, a, f, {
    skin: C.orange, shirt: C.orange, pants: '#e07020', shoes: '#fff1e0', hand: '#fff1e0',
    tail: (p, b, fr) => { const w = fr % 2; p.px(4, 11 + b, '#e07020'); p.px(3, 10 + b, '#e07020'); p.px(2, 9 + b - w, '#e07020'); p.px(2, 8 + b - w, '#e07020'); },
    hat: (p, b) => { p.poly([[4, 3 + b], [5, -1 + b], [7.5, 2 + b]], C.orange); p.poly([[9, 2 + b], [11.5, -1 + b], [12.5, 3.5 + b]], C.orange); p.px(11, 1 + b, C.pink); p.px(5, 1 + b, C.pink); },
    chest: (p, by) => { p.rect(7, by, 3, 3, '#fff1e0'); },
    face: (p, b) => { p.rect(9, 5 + b, 1, 2, OUT); p.rect(11, 5 + b, 1, 2, OUT); p.px(12, 7 + b, C.pink); p.px(13, 6 + b, '#ffd9b0'); },
  }) },
  sapo: { name: 'Sapo', cat: 'personagens', w: 16, h: 16, anims: PLAT, draw: (p, a, f) => chibi(p, a, f, {
    skin: C.green, shirt: C.green, pants: C.greenD, shoes: C.greenD, hand: C.greenL,
    chest: (p, by) => { p.rect(6, by + 1, 4, 3, C.greenL); },
    hat: (p, b) => { p.circle(7, 2.5 + b, 2, C.green); p.circle(11, 2.5 + b, 2, C.green); },
    face: (p, b) => { p.px(7, 2 + b, C.white); p.px(7, 3 + b, OUT); p.px(11, 2 + b, C.white); p.px(11, 3 + b, OUT); p.hline(8, 7 + b, 5, C.greenD); p.px(5, 6 + b, '#ff9d9d'); },
  }) },

  // =========================================================== INIMIGOS
  slime: { name: 'Slime', cat: 'inimigos', w: 16, h: 16, anims: { andar: { fps: 4, n: 2 } }, draw: (p, a, f) => {
    if (f === 0) p.ellipse(8, 11, 6.5, 4.6, C.green); else p.ellipse(8, 12, 7.3, 3.7, C.green);
    p.shade(0.25, 0.2);
    const y = f === 0 ? 10 : 11;
    p.rect(5, y, 2, 2, C.white); p.px(6, y + 1, OUT); p.rect(10, y, 2, 2, C.white); p.px(11, y + 1, OUT);
    p.px(5, y - 3 + f, '#d6ffc7'); p.px(4, y - 2 + f, '#d6ffc7');
  } },
  slimeAzul: { name: 'Slime azul', cat: 'inimigos', w: 16, h: 16, anims: { andar: { fps: 4, n: 2 } }, draw: (p, a, f) => {
    SPRITES.slime.draw(p, a, f); p.replace(C.green, C.cyan);
    for (let i = 0; i < p.d.length; i++) if (p.d[i] && p.d[i] !== C.white && p.d[i] !== OUT && p.d[i] !== '#d6ffc7') p.d[i] = mixColor(p.d[i], C.blue, 0.5);
  } },
  morcego: { name: 'Morcego', cat: 'inimigos', w: 16, h: 16, anims: { voar: { fps: 8, n: 2 } }, draw: (p, a, f) => {
    const wy = f === 0 ? 3 : 12;
    p.poly([[7, 7], [1, wy], [3, 9], [6, 10]], C.purpleD);
    p.poly([[9, 7], [15, wy], [13, 9], [10, 10]], C.purpleD);
    p.circle(8, 8, 3.2, C.purple);
    p.px(6, 4, C.purple); p.px(10, 4, C.purple);
    p.shade(0.2, 0.15);
    p.px(7, 8, C.red); p.px(9, 8, C.red); p.px(8, 10, C.white);
  } },
  fantasma: { name: 'Fantasma', cat: 'inimigos', w: 16, h: 16, anims: { voar: { fps: 4, n: 2 } }, draw: (p, a, f) => {
    p.ellipse(8, 7, 5.5, 5.5, '#f1f4ff'); p.rect(3, 7, 11, 6, '#f1f4ff');
    for (let x = 3; x < 14; x++) if ((x + f) % 3 === 0) p.clear(x, 12); else if ((x + f) % 3 === 1) p.px(x, 13, '#f1f4ff');
    p.shade(0.18, 0.1);
    p.rect(6, 6, 2, 3, OUT); p.rect(10, 6, 2, 3, OUT); p.px(6, 6, C.white); p.px(10, 6, C.white);
    p.rect(8, 10, 2, 1, OUT);
  } },
  cogumelo: { name: 'Cogumelo bravo', cat: 'inimigos', w: 16, h: 16, anims: { andar: { fps: 6, n: 2 } }, draw: (p, a, f) => {
    p.rect(f ? 4 : 5, 13, 3, 2, C.brownD); p.rect(f ? 10 : 9, 13, 3, 2, C.brownD);
    p.rect(5, 9, 7, 5, C.tan);
    p.ellipse(8, 7, 7, 5, C.red); for (let x = 0; x < 16; x++) p.clear(x, 10);
    p.rect(5, 9, 7, 4, C.tan);
    p.shade(0.2, 0.15);
    p.circle(5, 5, 1.2, C.white); p.circle(11, 4.5, 1.4, C.white); p.px(8, 3, C.white);
    p.px(7, 10, OUT); p.px(10, 10, OUT); p.px(6, 9, OUT); p.px(11, 9, OUT);
  } },
  abelha: { name: 'Abelha', cat: 'inimigos', w: 16, h: 16, anims: { voar: { fps: 12, n: 2 } }, draw: (p, a, f) => {
    if (f === 0) { p.ellipse(7, 4, 2.5, 3, '#e8f6ff'); p.ellipse(10, 4, 2.5, 3, '#e8f6ff'); }
    else { p.ellipse(6, 6, 3, 2, '#e8f6ff'); p.ellipse(11, 6, 3, 2, '#e8f6ff'); }
    p.ellipse(8, 10, 5.5, 4, C.yellow);
    p.vline(7, 6, 8, OUT); p.vline(10, 6, 8, OUT);
    p.px(2, 10, OUT);
    p.shade(0.15, 0.15);
    p.px(12, 9, C.white); p.px(12, 10, OUT);
  } },
  espinhudo: { name: 'Espinhudo', cat: 'inimigos', w: 16, h: 16, anims: { andar: { fps: 6, n: 2 } }, draw: (p, a, f) => {
    p.rect(f ? 4 : 5, 14, 2, 1, C.brownD); p.rect(f ? 10 : 9, 14, 2, 1, C.brownD);
    for (let i = 0; i < 5; i++) p.poly([[2 + i * 2.4, 9], [3.2 + i * 2.4, 3 + (i % 2)], [4.4 + i * 2.4, 9]], '#7a8296');
    p.ellipse(8, 11, 6, 3.5, C.brown);
    p.shade(0.2, 0.15);
    p.rect(12, 10, 2, 2, C.tan); p.px(12, 10, OUT); p.px(14, 11, OUT);
  } },
  caveira: { name: 'Caveira', cat: 'inimigos', w: 16, h: 16, anims: { voar: { fps: 3, n: 2 } }, draw: (p, a, f) => {
    p.circle(8, 7, 5.2, '#eef0e8'); p.rect(5, 10, 6, 3 + f, '#eef0e8');
    p.shade(0.2, 0.1);
    p.rect(5, 6, 2, 3, OUT); p.rect(9, 6, 2, 3, OUT); p.px(8, 9, OUT);
    for (let x = 6; x <= 10; x += 2) p.vline(x, 11 + f, 2, OUT);
  } },
  planta: { name: 'Planta carnívora', cat: 'inimigos', w: 16, h: 16, anims: { morder: { fps: 4, n: 2 } }, draw: (p, a, f) => {
    p.rect(7, 10, 2, 6, C.greenD); p.ellipse(5, 13, 3, 1.5, C.green); p.ellipse(11, 12, 3, 1.5, C.green);
    const open = f === 0 ? 2 : 0;
    p.ellipse(8, 5 - open / 2, 5.5, 3.2, C.red); p.ellipse(8, 7 + open / 2, 5.5, 3, C.red);
    if (open) p.rect(4, 5, 8, 2, '#5a1020');
    p.shade(0.2, 0.15);
    p.circle(6, 3, 0.9, C.white); p.circle(10, 3.5, 0.9, C.white);
    for (let x = 4; x <= 11; x += 2) { p.px(x, 6 - open + (open ? 0 : 0), C.white); p.px(x + 1, 6 + open, C.white); }
  } },

  // =========================================================== ITENS
  moeda: { name: 'Moeda', cat: 'itens', w: 12, h: 12, anims: { girar: { fps: 8, n: 4 } }, draw: (p, a, f) => {
    const rx = [5, 3, 1, 3][f];
    p.ellipse(6, 6, rx + 0.4, 5.4, C.goldD); if (rx > 1) p.ellipse(6, 6, rx - 0.6, 4.4, C.gold);
    if (f === 0) { p.rect(5, 3, 2, 6, C.goldD); p.rect(5, 3, 1, 6, C.yellow); }
    if (f !== 2) p.px(6 - Math.floor(rx / 2), 3, '#fff6c7');
  } },
  gema: { name: 'Gema', cat: 'itens', w: 12, h: 12, anims: { brilhar: { fps: 3, n: 2 } }, draw: (p, a, f) => {
    p.poly([[1, 4], [3.5, 1], [8.5, 1], [11, 4], [6, 11]], C.cyan);
    p.poly([[1, 4], [11, 4], [6, 11]], C.cyanD);
    p.poly([[3.5, 4], [8.5, 4], [6, 10]], C.cyan);
    p.hline(3, 2, 5, '#c9f6ff');
    if (f) { p.px(9, 1, C.white); p.px(10, 0, C.white); p.px(10, 2, C.white); p.px(11, 1, C.white); }
  } },
  coracao: { name: 'Coração', cat: 'itens', w: 12, h: 12, anims: { bater: { fps: 3, n: 2 } }, draw: (p, a, f) => {
    const s = f ? 0.4 : 0;
    p.circle(3.7, 4, 2.6 + s, C.red); p.circle(8.3, 4, 2.6 + s, C.red);
    p.poly([[1 - s, 5], [11 + s, 5], [6, 10.5 + s]], C.red);
    p.shade(0.22, 0); p.rect(3, 3, 1, 2, '#ffb3b3'); p.px(4, 2, '#ffb3b3');
  } },
  estrela: { name: 'Estrela', cat: 'itens', w: 16, h: 16, anims: { brilhar: { fps: 4, n: 2 } }, draw: (p, a, f) => {
    const pts = [];
    for (let i = 0; i < 10; i++) { const ang = -Math.PI / 2 + (i * Math.PI) / 5; const r = i % 2 ? 3.2 : 7; pts.push([8 + Math.cos(ang) * r, 8.5 + Math.sin(ang) * r]); }
    p.poly(pts, C.yellow);
    p.shade(0.18, 0.2);
    p.rect(6, 7, 1, 2, OUT); p.rect(9, 7, 1, 2, OUT);
    if (f) { p.px(13, 2, C.white); p.px(2, 12, C.white); }
  } },
  chave: { name: 'Chave', cat: 'itens', w: 16, h: 16, anims: { parado: { fps: 1, n: 1 } }, draw: (p) => {
    p.circle(4.5, 8, 3.2, C.gold); p.clear(4, 7); p.clear(5, 7); p.clear(4, 8); p.clear(5, 8);
    p.rect(7, 7, 7, 2, C.gold); p.rect(11, 9, 1, 2, C.gold); p.rect(13, 9, 1, 3, C.gold);
    p.shade(0.25, 0.25);
  } },
  bau: { name: 'Baú', cat: 'itens', w: 16, h: 16, anims: { fechado: { fps: 1, n: 1 }, aberto: { fps: 1, n: 1 } }, draw: (p, a) => {
    if (a === 'aberto') {
      p.rect(2, 3, 12, 3, C.brownL); p.rect(3, 6, 10, 2, C.yellow); p.px(5, 5, C.white);
    } else {
      p.ellipse(8, 7, 6.5, 3, C.brownL); for (let x = 0; x < 16; x++) for (let y = 7; y < 9; y++) p.clear(x, y);
    }
    p.rect(2, 7, 12, 7, C.brown);
    p.rect(2, 7, 12, 1, C.goldD); p.vline(7, 6, 8, C.gold); p.vline(8, 6, 8, C.gold);
    p.shade(0.2, 0.15);
    p.rect(7, 9, 2, 2, C.yellow); p.px(7, 10, OUT);
  } },
  pocao: { name: 'Poção', cat: 'itens', w: 12, h: 12, anims: { parado: { fps: 1, n: 1 } }, draw: (p) => {
    p.rect(5, 0, 2, 2, C.brownL); p.rect(4, 2, 4, 2, '#cfe9ff'); p.circle(6, 7.5, 4, '#cfe9ff');
    p.ellipse(6, 8.5, 3.2, 2.6, C.pink);
    p.shade(0.15, 0.2); p.px(4, 6, C.white);
  } },
  bandeira: { name: 'Bandeira', cat: 'itens', w: 16, h: 32, anims: { tremular: { fps: 5, n: 2 } }, draw: (p, a, f) => {
    p.vline(3, 2, 28, C.grayL); p.circle(3.5, 2, 1.6, C.gold);
    if (f === 0) p.poly([[4, 3], [15, 5], [14, 9], [15, 13], [4, 12]], C.green);
    else p.poly([[4, 3], [14, 4], [15, 8], [13, 12], [4, 12]], C.green);
    p.rect(1, 29, 6, 2, C.grayD);
    p.shade(0.2, 0.15);
    p.circle(9, 7.5, 1.5, C.white);
  } },
  mola: { name: 'Mola', cat: 'itens', w: 16, h: 16, anims: { parado: { fps: 1, n: 1 }, pular: { fps: 12, n: 3, loop: false } }, draw: (p, a, f) => {
    const top = a === 'pular' ? [4, 8, 6][f] : 6;
    for (let y = top + 2; y < 13; y += 2) p.hline(4, y, 8, C.grayL);
    for (let y = top + 3; y < 13; y += 2) p.hline(5, y, 6, C.grayD);
    p.rect(2, top, 12, 2, C.red); p.rect(2, 13, 12, 2, C.grayD);
    p.shade(0.2, 0.2);
  } },
  bomba: { name: 'Bomba', cat: 'itens', w: 16, h: 16, anims: { pavio: { fps: 8, n: 2 } }, draw: (p, a, f) => {
    p.circle(7, 10, 5, '#30344a'); p.rect(6, 4, 3, 2, C.grayD);
    p.shade(0.2, 0.2); p.px(5, 8, C.white);
    p.px(9, 3, C.brownL); p.px(10, 2, C.brownL);
    p.px(11, 1, f ? C.yellow : C.orange); p.px(12, f ? 0 : 2, C.yellow); p.px(10, 0, f ? C.orange : C.yellow);
  } },
  maca: { name: 'Maçã', cat: 'itens', w: 12, h: 12, anims: { parado: { fps: 1, n: 1 } }, draw: (p) => {
    p.circle(4.5, 7, 3.6, C.red); p.circle(7.5, 7, 3.6, C.red);
    p.vline(6, 1, 3, C.brownD); p.ellipse(8, 2, 2, 1, C.green);
    p.shade(0.2, 0.2); p.px(3, 5, C.white);
  } },
  porta: { name: 'Porta', cat: 'itens', w: 16, h: 32, anims: { fechada: { fps: 1, n: 1 }, aberta: { fps: 1, n: 1 } }, draw: (p, a) => {
    p.ellipse(8, 8, 7, 7, C.grayD); p.rect(1, 8, 14, 23, C.grayD);
    if (a === 'aberta') { p.ellipse(8, 9, 5.5, 5.5, '#14101e'); p.rect(2.5, 9, 11, 22, '#14101e'); }
    else {
      p.ellipse(8, 9, 5.5, 5.5, C.brown); p.rect(3, 9, 10, 22, C.brown);
      p.vline(6, 6, 25, C.brownD); p.vline(10, 6, 25, C.brownD);
      p.shade(0.15, 0.12); p.rect(11, 18, 1, 2, C.gold);
    }
  } },
  bola: { name: 'Bola', cat: 'itens', w: 12, h: 12, anims: { parado: { fps: 1, n: 1 } }, draw: (p) => {
    p.circle(6, 6, 5.5, C.white);
    p.poly([[5, 4], [7, 4], [7.8, 6], [6, 7.4], [4.2, 6]], OUT);
    p.px(2, 3, OUT); p.px(9, 3, OUT); p.px(2, 9, OUT); p.px(9, 9, OUT); p.px(6, 10, OUT); p.px(6, 1, OUT);
    p.shade(0.12, 0);
  } },
  gol: { name: 'Gol', cat: 'itens', w: 24, h: 40, outline: false, anims: { parado: { fps: 1, n: 1 } }, draw: (p) => {
    for (let y = 4; y < 40; y += 3) p.hline(4, y, 20, '#ffffff55');
    for (let x = 4; x < 24; x += 3) p.vline(x, 4, 36, '#ffffff55');
    p.rect(0, 0, 24, 3, '#f4f6fb'); p.rect(0, 0, 3, 40, '#f4f6fb'); p.hline(0, 3, 24, '#b8c0cc'); p.vline(3, 3, 37, '#b8c0cc');
  } },
  alvo: { name: 'Alvo', cat: 'itens', w: 16, h: 16, anims: { parado: { fps: 1, n: 1 } }, draw: (p) => {
    p.circle(8, 8, 7, C.red); p.circle(8, 8, 5, C.white); p.circle(8, 8, 3, C.red); p.circle(8, 8, 1.3, C.white);
  } },

  // =========================================================== NAVE
  nave: { name: 'Nave', cat: 'nave', w: 16, h: 16, anims: { voar: { fps: 12, n: 2 } }, draw: (p, a, f) => {
    p.rect(6, 13, 4, 1 + f, C.orange); p.px(7, 14 + f, C.yellow); p.px(8, 14 + f, C.yellow);
    p.poly([[8, 0], [11, 7], [11, 13], [5, 13], [5, 7]], '#e9eef7');
    p.poly([[5, 7], [1, 12], [1, 14], [5, 13]], C.red); p.poly([[11, 7], [15, 12], [15, 14], [11, 13]], C.red);
    p.shade(0.18, 0.18);
    p.rect(7, 4, 2, 3, C.cyan); p.px(7, 4, C.white);
  } },
  ovni: { name: 'Disco voador', cat: 'nave', w: 16, h: 16, anims: { voar: { fps: 6, n: 2 } }, draw: (p, a, f) => {
    p.ellipse(8, 6, 3.5, 3, '#9ff0b8');
    p.ellipse(8, 9, 7.5, 2.8, C.gray);
    p.shade(0.2, 0.2);
    for (let i = 0; i < 4; i++) p.px(3 + i * 3, 10, (i + f) % 2 ? C.yellow : C.red);
    p.px(7, 5, C.white);
  } },
  caca: { name: 'Caça inimigo', cat: 'nave', w: 16, h: 16, anims: { voar: { fps: 12, n: 2 } }, draw: (p, a, f) => {
    p.rect(6, 1 - f, 4, 2, C.orange);
    p.poly([[8, 15], [11, 8], [11, 2], [5, 2], [5, 8]], '#5a5f73');
    p.poly([[5, 7], [0, 2], [0, 4], [5, 11]], C.purple); p.poly([[11, 7], [16, 2], [16, 4], [11, 11]], C.purple);
    p.shade(0.18, 0.18);
    p.rect(7, 8, 2, 3, C.pink);
  } },
  asteroide: { name: 'Asteroide', cat: 'nave', w: 16, h: 16, anims: { parado: { fps: 1, n: 1 } }, draw: (p) => {
    p.poly([[4, 1], [11, 1], [15, 6], [14, 12], [9, 15], [3, 14], [1, 8]], '#8d7b6a');
    p.shade(0.25, 0.15);
    p.circle(6, 6, 1.6, '#6b5b4d'); p.circle(10, 10, 2, '#6b5b4d'); p.px(11, 4, '#6b5b4d');
  } },
  laser: { name: 'Laser', cat: 'nave', w: 10, h: 4, outline: false, anims: { parado: { fps: 1, n: 1 } }, draw: (p) => {
    p.rect(0, 0, 10, 4, C.cyanD); p.rect(1, 1, 9, 2, C.cyan); p.rect(3, 1, 7, 1, C.white);
  } },
  bolinha: { name: 'Tiro inimigo', cat: 'nave', w: 8, h: 8, anims: { parado: { fps: 10, n: 2 } }, draw: (p, a, f) => {
    p.circle(4, 4, f ? 3.2 : 2.8, C.pink); p.circle(4, 4, 1.5, '#ffe0f0');
  } },
  fogo: { name: 'Bola de fogo', cat: 'nave', w: 10, h: 8, anims: { parado: { fps: 12, n: 2 } }, draw: (p, a, f) => {
    p.ellipse(6, 4, 3.6, 3.2, C.orange); p.poly([[3, 1 + f], [0, 4], [3, 7 - f]], C.orange);
    p.ellipse(6.5, 4, 2, 1.8, C.yellow); p.px(7, 3, C.white);
  } },
  explosao: { name: 'Explosão', cat: 'nave', w: 16, h: 16, outline: false, anims: { explodir: { fps: 14, n: 6, loop: false } }, draw: (p, a, f) => {
    const r = [2.5, 4.5, 6.2, 7.2, 7.5, 7.6][f];
    const cols = [[C.white, C.yellow], [C.yellow, C.orange], [C.orange, C.red], [C.red, '#7a2940'], ['#8a8f9c', '#5b6070'], ['#5b6070', null]][f];
    p.circle(8, 8, r, cols[0]);
    if (cols[1]) p.circle(8, 8, r * 0.6, cols[1]);
    if (f >= 3) { const rnd = seeded(f); for (let i = 0; i < 18; i++) p.clear(Math.floor(rnd() * 16), Math.floor(rnd() * 16)); }
  } },
  capsula: { name: 'Power-up', cat: 'nave', w: 12, h: 12, anims: { brilhar: { fps: 4, n: 2 } }, draw: (p, a, f) => {
    p.circle(6, 6, 5.4, f ? C.blue : C.blueD); p.circle(6, 6, 3.6, C.blue);
    p.shade(0.15, 0.2);
    p.rect(5, 3, 1, 6, C.white); p.rect(5, 3, 3, 1, C.white); p.rect(7, 4, 1, 2, C.white); p.rect(5, 6, 3, 1, C.white);
  } },

  // =========================================================== DECORAÇÃO
  arvore: { name: 'Árvore', cat: 'decoracao', w: 32, h: 40, anims: { parado: { fps: 1, n: 1 } }, draw: (p) => {
    p.rect(13, 24, 6, 15, C.brown); p.px(12, 38, C.brown); p.px(19, 38, C.brown);
    p.circle(16, 14, 10, C.greenD); p.circle(9, 19, 7, C.greenD); p.circle(23, 19, 7, C.greenD);
    p.circle(16, 12, 8.5, C.green); p.circle(10, 17, 5.5, C.green); p.circle(22, 17, 5.5, C.green);
    p.shade(0.15, 0.15);
    p.circle(12, 9, 2, C.greenL); p.circle(20, 13, 1.3, C.greenL); p.px(9, 15, C.greenL);
  } },
  pinheiro: { name: 'Pinheiro', cat: 'decoracao', w: 24, h: 40, anims: { parado: { fps: 1, n: 1 } }, draw: (p) => {
    p.rect(10, 32, 4, 7, C.brownD);
    p.poly([[12, 1], [19, 13], [5, 13]], '#2f7d4a'); p.poly([[12, 7], [21, 22], [3, 22]], '#2f7d4a'); p.poly([[12, 14], [23, 33], [1, 33]], '#2f7d4a');
    p.shade(0.18, 0.18);
  } },
  arbusto: { name: 'Arbusto', cat: 'decoracao', w: 24, h: 16, anims: { parado: { fps: 1, n: 1 } }, draw: (p) => {
    p.circle(6, 10, 5, C.green); p.circle(12, 8, 6, C.green); p.circle(18, 10, 5, C.green); p.rect(2, 10, 20, 5, C.green);
    p.shade(0.2, 0.18); p.px(10, 5, C.greenL); p.px(17, 8, C.red); p.px(6, 9, C.red);
  } },
  flor: { name: 'Flor', cat: 'decoracao', w: 12, h: 16, anims: { parado: { fps: 1, n: 1 } }, draw: (p) => {
    p.vline(6, 7, 8, C.greenD); p.ellipse(4, 12, 2, 1, C.green); p.ellipse(8, 11, 2, 1, C.green);
    for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; p.circle(6 + Math.cos(a) * 2.6, 5 + Math.sin(a) * 2.6, 1.6, C.pink); }
    p.circle(6, 5, 1.4, C.yellow);
  } },
  rocha: { name: 'Rocha', cat: 'decoracao', w: 16, h: 12, anims: { parado: { fps: 1, n: 1 } }, draw: (p) => {
    p.poly([[2, 11], [3, 5], [7, 1], [12, 2], [15, 7], [15, 11]], C.gray);
    p.shade(0.25, 0.2); p.px(6, 4, C.grayL); p.px(11, 7, C.grayD);
  } },
  cerca: { name: 'Cerca', cat: 'decoracao', w: 16, h: 16, anims: { parado: { fps: 1, n: 1 } }, draw: (p) => {
    p.rect(2, 4, 3, 11, C.brownL); p.rect(11, 4, 3, 11, C.brownL); p.rect(0, 6, 16, 2, C.brown); p.rect(0, 11, 16, 2, C.brown);
    p.shade(0.2, 0.15);
  } },
  placa: { name: 'Placa', cat: 'decoracao', w: 16, h: 16, anims: { parado: { fps: 1, n: 1 } }, draw: (p) => {
    p.rect(7, 9, 2, 6, C.brownD); p.rect(1, 2, 14, 8, C.brownL);
    p.shade(0.2, 0.15); p.hline(3, 4, 9, C.brownD); p.hline(3, 6, 7, C.brownD);
  } },
  nuvemDeco: { name: 'Nuvem', cat: 'decoracao', w: 32, h: 16, outline: false, anims: { parado: { fps: 1, n: 1 } }, draw: (p) => {
    p.circle(9, 10, 5, '#e6f2ff'); p.circle(16, 7, 7, '#e6f2ff'); p.circle(24, 10, 5, '#e6f2ff'); p.rect(4, 10, 25, 5, '#e6f2ff');
    p.circle(15, 6, 5.5, C.white); p.circle(9, 9, 3.5, C.white); p.circle(23, 9, 3.5, C.white);
  } },
  tocha: { name: 'Tocha', cat: 'decoracao', w: 12, h: 16, anims: { queimar: { fps: 8, n: 3 } }, draw: (p, a, f) => {
    p.rect(5, 8, 2, 7, C.brownD); p.rect(4, 7, 4, 2, C.grayD);
    const h = [0, 1, 0][f];
    p.ellipse(6, 4 - h / 2, 2.6, 3.5 + h / 2, C.orange); p.ellipse(6, 5, 1.4, 2, C.yellow); p.px(6 + (f - 1), 1 - h, C.orange);
  } },
  cristal: { name: 'Cristal', cat: 'decoracao', w: 16, h: 16, anims: { parado: { fps: 1, n: 1 } }, draw: (p) => {
    p.poly([[4, 15], [3, 7], [5, 4], [7, 8], [7, 15]], C.purple); p.poly([[7, 15], [7, 3], [9, 0], [11, 3], [11, 15]], '#c08cff'); p.poly([[11, 15], [11, 8], [13, 6], [14, 9], [13, 15]], C.purple);
    p.shade(0.2, 0.25);
  } },
  gramaDeco: { name: 'Mato', cat: 'decoracao', w: 16, h: 8, outline: false, anims: { parado: { fps: 1, n: 1 } }, draw: (p) => {
    for (const [x, h] of [[1, 4], [3, 6], [5, 3], [8, 7], [10, 4], [12, 6], [14, 3]]) p.vline(x, 8 - h, h, x % 3 ? C.green : C.greenD);
  } },
};

// ------------------------------------------------------------ BLOCOS (tiles 16x16)
function tile(draw, anims) { return { cat: 'blocos', w: 16, h: 16, outline: false, anims: anims || { parado: { fps: 1, n: 1 } }, draw }; }
function dirt(p, seed = 3) {
  p.rect(0, 0, 16, 16, '#a86a3d');
  p.noise(0, 0, 16, 16, ['#94572f', '#b97a4a', '#8a4f2a'], 0.25, seed);
  p.rect(3, 9, 2, 1, '#6e3f22'); p.rect(11, 12, 2, 1, '#6e3f22'); p.px(8, 5, '#c98d5c');
}
Object.assign(SPRITES, {
  grama: { name: 'Grama', ...tile((p) => {
    dirt(p, 5);
    p.rect(0, 0, 16, 4, C.green); p.hline(0, 0, 16, C.greenL);
    for (let x = 0; x < 16; x++) if ((x * 7) % 5 < 2) p.px(x, 4, C.green); else if ((x * 3) % 4 === 0) p.px(x, 5, C.green);
    for (let x = 1; x < 16; x += 4) p.px(x, 1, '#c6ff9a');
    p.hline(0, 3, 16, C.greenD);
    for (let x = 0; x < 16; x++) if ((x * 7) % 5 < 2) p.px(x, 4, C.greenD);
  }) },
  terra: { name: 'Terra', ...tile((p) => dirt(p, 9)) },
  pedra: { name: 'Pedra', ...tile((p) => {
    p.rect(0, 0, 16, 16, '#6c7488');
    const brick = (x, y, w, h) => { p.rect(x, y, w, h, '#9aa3b6'); p.hline(x, y, w, '#b9c1d1'); p.vline(x, y, h, '#b9c1d1'); p.hline(x, y + h - 1, w, '#7d869a'); };
    brick(0, 0, 7, 7); brick(8, 0, 8, 7); brick(-4, 8, 8, 8); brick(4, 8, 8, 8); brick(12, 8, 8, 8);
    p.px(3, 3, '#7d869a'); p.px(12, 11, '#7d869a');
  }) },
  tijolo: { name: 'Tijolo', ...tile((p) => {
    p.rect(0, 0, 16, 16, '#5c2a2a');
    const b = (x, y) => { p.rect(x, y, 7, 3, '#c0503e'); p.hline(x, y, 7, '#df7a62'); };
    b(0, 0); b(8, 0); b(-4, 4); b(4, 4); b(12, 4); b(0, 8); b(8, 8); b(-4, 12); b(4, 12); b(12, 12);
  }) },
  madeira: { name: 'Caixa', ...tile((p) => {
    p.rect(0, 0, 16, 16, '#7a4a26');
    p.rect(1, 1, 14, 14, '#c58a4e');
    p.line(2, 2, 13, 13, '#a46a35'); p.line(2, 3, 12, 13, '#a46a35'); p.line(13, 2, 2, 13, '#a46a35'); p.line(13, 3, 3, 13, '#a46a35');
    p.rect(1, 1, 14, 2, '#8f5a2e'); p.rect(1, 13, 14, 2, '#8f5a2e'); p.hline(1, 1, 14, '#e0a96a');
    p.px(2, 2, '#e0a96a'); p.px(13, 2, '#e0a96a'); p.px(2, 13, '#e0a96a'); p.px(13, 13, '#e0a96a');
  }) },
  surpresa: { name: 'Bloco surpresa', ...tile((p, a, f) => {
    p.rect(0, 0, 16, 16, '#b8650f'); p.rect(1, 1, 14, 14, f ? '#ffd65a' : C.gold);
    p.hline(1, 1, 14, '#fff0a8'); p.vline(1, 1, 14, '#fff0a8');
    p.ascii(['.xxxx.', 'xx..xx', '....xx', '...xx.', '..xx..', '......', '..xx..'], { x: '#7a3c06' }, 5, 4);
    p.ascii(['.xxxx.', 'xx..xx', '....xx', '...xx.', '..xx..', '......', '..xx..'], { x: C.white }, 5, 3);
    for (const [x, y] of [[2, 2], [13, 2], [2, 13], [13, 13]]) p.px(x, y, '#b8650f');
  }, { parado: { fps: 3, n: 2 } }) },
  gelo: { name: 'Gelo', ...tile((p) => {
    p.rect(0, 0, 16, 16, '#7fd3f0'); p.rect(1, 1, 14, 14, '#b9ecff');
    p.line(3, 12, 12, 3, C.white); p.line(6, 13, 13, 6, '#e6f9ff'); p.hline(1, 1, 14, C.white);
  }) },
  areia: { name: 'Areia', ...tile((p) => {
    p.rect(0, 0, 16, 16, '#e9c46a'); p.noise(0, 0, 16, 16, ['#d4a94c', '#f4d88a'], 0.3, 4); p.rect(0, 0, 16, 2, '#f7dea0');
  }) },
  neve: { name: 'Neve', ...tile((p) => {
    dirt(p, 7);
    p.rect(0, 0, 16, 5, '#f3f8ff'); for (let x = 0; x < 16; x++) if (x % 5 < 2) p.px(x, 5, '#f3f8ff');
    p.hline(0, 4, 16, '#c9dbf2'); for (let x = 0; x < 16; x++) if (x % 5 < 2) p.px(x, 5, '#c9dbf2');
  }) },
  metal: { name: 'Metal', ...tile((p) => {
    p.rect(0, 0, 16, 16, '#4a5266'); p.rect(1, 1, 14, 14, '#8a94aa'); p.rect(3, 3, 10, 10, '#a3adc2');
    p.hline(1, 1, 14, '#c5cddd'); p.vline(1, 1, 14, '#c5cddd');
    for (const [x, y] of [[2, 2], [13, 2], [2, 13], [13, 13]]) p.px(x, y, '#4a5266');
  }) },
  espinhos: { name: 'Espinhos', cat: 'blocos', w: 16, h: 16, outline: true, anims: { parado: { fps: 1, n: 1 } }, draw: (p) => {
    for (let i = 0; i < 4; i++) { p.poly([[i * 4, 15], [i * 4 + 2, 7], [i * 4 + 4, 15]], C.grayL); p.vline(i * 4 + 2, 8, 7, C.white); }
    p.rect(0, 14, 16, 2, C.grayD);
  } },
  ponte: { name: 'Ponte', cat: 'blocos', w: 16, h: 16, outline: false, anims: { parado: { fps: 1, n: 1 } }, draw: (p) => {
    p.rect(0, 2, 16, 5, '#c58a4e'); p.hline(0, 2, 16, '#e0a96a'); p.hline(0, 6, 16, '#7a4a26');
    p.vline(5, 2, 5, '#8f5a2e'); p.vline(11, 2, 5, '#8f5a2e');
    p.line(0, 0, 3, 2, '#d8c09a'); p.line(13, 2, 15, 0, '#d8c09a');
  } },
  nuvem: { name: 'Nuvem plataforma', cat: 'blocos', w: 32, h: 16, outline: true, anims: { parado: { fps: 1, n: 1 } }, draw: (p) => {
    p.circle(8, 8, 5.5, C.white); p.circle(16, 6, 6.5, C.white); p.circle(24, 8, 5.5, C.white); p.rect(3, 8, 26, 5, C.white);
    p.shade(0.12, 0); p.rect(3, 11, 26, 2, '#dbe7f7');
  } },
  lava: { name: 'Lava', ...tile((p, a, f) => {
    p.rect(0, 0, 16, 16, '#e0431f'); p.noise(0, 4, 16, 12, ['#ff7b2e', '#b8311a'], 0.25, 2 + f);
    for (let x = 0; x < 16; x++) { const y = Math.round(2 + Math.sin((x + f * 3) * 0.8) * 1.5); p.vline(x, 0, y, null); p.px(x, y, C.yellow); p.px(x, y + 1, C.orange); }
    for (let x = 0; x < 16; x++) { const y = Math.round(2 + Math.sin((x + f * 3) * 0.8) * 1.5); for (let k = 0; k < y; k++) p.clear(x, k); }
  }, { parado: { fps: 3, n: 2 } }) },
  agua: { name: 'Água', ...tile((p, a, f) => {
    p.rect(0, 0, 16, 16, '#2f86d6cc'); p.rect(0, 8, 16, 8, '#2468b8cc');
    for (let x = 0; x < 16; x++) { const y = Math.round(2 + Math.sin((x + f * 4) * 0.7) * 1.2); for (let k = 0; k < y; k++) p.clear(x, k); p.px(x, y, '#bfe9ffee'); }
  }, { parado: { fps: 3, n: 2 } }) },
  // visão de cima
  pisoGrama: { name: 'Piso de grama', ...tile((p) => {
    p.rect(0, 0, 16, 16, '#5cb85c'); p.noise(0, 0, 16, 16, ['#4ea44e', '#6cc86a'], 0.3, 11);
    p.px(3, 4, '#3d8f43'); p.px(4, 3, '#3d8f43'); p.px(11, 10, '#3d8f43'); p.px(12, 9, '#3d8f43');
  }) },
  pisoPedra: { name: 'Piso de pedra', ...tile((p) => {
    p.rect(0, 0, 16, 16, '#7d8597');
    for (const [x, y, w, h] of [[1, 1, 6, 6], [8, 1, 7, 4], [8, 6, 7, 5], [1, 8, 6, 7], [8, 12, 7, 3]]) { p.rect(x, y, w, h, '#a5adbd'); p.hline(x, y, w, '#c3c9d5'); }
  }) },
  pisoMadeira: { name: 'Piso de madeira', ...tile((p) => {
    p.rect(0, 0, 16, 16, '#7a4a26');
    for (let y = 0; y < 16; y += 4) { p.rect(0, y, 16, 3, '#c58a4e'); p.hline(0, y, 16, '#dca46a'); p.vline((y * 5) % 16, y, 3, '#7a4a26'); }
  }) },
  parede: { name: 'Parede', ...tile((p) => {
    p.rect(0, 0, 16, 16, '#4b4f63'); p.rect(0, 0, 16, 6, '#8e94ab'); p.hline(0, 0, 16, '#b4b9cc');
    for (let y = 7; y < 16; y += 4) for (let x = (y % 8 === 7 ? 0 : -4); x < 16; x += 8) { p.rect(x, y, 7, 3, '#6a7088'); p.hline(x, y, 7, '#7c829a'); }
  }) },
  caminho: { name: 'Caminho', ...tile((p) => {
    p.rect(0, 0, 16, 16, '#d6b07a'); p.noise(0, 0, 16, 16, ['#c49a62', '#e2c08e'], 0.3, 8);
  }) },
});


// ============================================================ PERSONAGENS (desenhados à mão, 16x16)
// Cabeça e corpo em texto (linhas 0..12); as pernas mudam conforme a animação.
const LEGS = {
  stand: ['....DDDDDDDDD...', '....DDd...dDD...', '...OOOO...OOOO..'],
  spread: ['....DDDDDDDDD...', '...DDd.....dDD..', '..OOOO.....OOOO.'],
  pass: ['....DDDDDDDDD...', '.....DDdDdDD....', '.....OOOoOOO....'],
  jump: ['....DDDDDDDDD...', '...DDd....dDD...', '...OO......OO...'],
  fall: ['....DDDDDDDDD...', '.....DD...DD....', '.....OO...OO....'],
};
function hand16(rows, pal) {
  const P = { E: OUT, W: '#ffffff', ...pal };
  return (p, anim, f) => {
    let legs = LEGS.stand, dy = 0;
    if (anim === 'parado') dy = f % 2;
    else if (anim === 'andar') { legs = f % 2 ? LEGS.pass : LEGS.spread; dy = f % 2 ? 0 : 1; }
    else if (anim === 'pular') legs = LEGS.jump;
    else if (anim === 'cair') legs = LEGS.fall;
    p.ascii(legs, P, 0, 13);
    p.ascii(rows, P, 0, dy);
    if (anim === 'pular' || anim === 'cair') {
      // braços para cima
      const hand = P.S2 || P.S;
      p.clear(3, 11 + dy); p.clear(13, 11 + dy);
      p.px(3, 10 + dy, P.b); p.px(13, 10 + dy, P.b);
      p.px(2, 9 + dy, hand); p.px(14, 9 + dy, hand);
    }
  };
}
const SKIN = { S: '#ffcf9e', s: '#e8a06e', k: '#ffe6c7', P: '#ff9a9a' };
Object.assign(SPRITES, {
  heroi: { name: 'Aventureiro', cat: 'personagens', w: 16, h: 16, anims: PLAT, draw: hand16([
    '................',
    '.....RRRRRR.....',
    '....RRWWRRRRr...',
    '...RRRWWRRRRRr..',
    '...rrrrrrrrrrrrr',
    '...HHSkkSSSSSS..',
    '...HSSSSSESSES..',
    '...HSSSSSESSES..',
    '...sSSSSSSSSPS..',
    '....sSSSSSSSS...',
    '....bBBBBBBBb...',
    '...SbBBBBBBBbS..',
    '....LLLLLLLLL...',
  ], { ...SKIN, R: '#e8423f', r: '#a3263a', H: '#7a4520', B: '#3d8bff', b: '#2858c8', L: '#8a5530', D: '#2a3f8f', d: '#1d2c66', O: '#6b3e22', o: '#4a2a16' }) },
  heroina: { name: 'Aventureira', cat: 'personagens', w: 16, h: 16, anims: PLAT, draw: hand16([
    '................',
    '.....AAAAAA.....',
    '....AAAAAAAA....',
    '...AAAAAAAAAAF..',
    '..AAAaaaaAAAFFF.',
    '..AAASkkSSSSSS..',
    '..AASSSSSESSES..',
    '..AASSSSSESSES..',
    '..AAsSSSSSSSPS..',
    '..AA.sSSSSSSS...',
    '..Aa.bBBBBBBb...',
    '...SbBBBBBBBbS..',
    '....bbbbbbbbb...',
  ], { ...SKIN, A: '#9b5de5', a: '#6a35a8', F: '#ff6fae', B: '#2ec27e', b: '#1f8a58', D: '#1f7a55', d: '#155a3e', O: '#6b3e22', o: '#4a2a16' }) },
  ninja: { name: 'Ninja', cat: 'personagens', w: 16, h: 16, anims: PLAT, draw: hand16([
    '................',
    '.....NNNNNN.....',
    '....NNNNNNNN....',
    '...NNNNNNNNNN...',
    'rr.RRRRRRRRRRR..',
    '.rrNSSSSSSSSSN..',
    '...NSSSSSESSES..',
    '...NNNNNNNNNNN..',
    '...nNNNNNNNNNN..',
    '....nNNNNNNNN...',
    '....nNNNNNNNn...',
    '...NnNNNNNNNnN..',
    '....RRRRRRRRR...',
  ], { ...SKIN, N: '#2b3557', n: '#1b2340', R: '#e8423f', r: '#a3263a', b: '#1b2340', S2: '#2b3557', D: '#1b2340', d: '#11162a', O: '#11162a', o: '#0a0d1a' }) },
  robo: { name: 'Robô', cat: 'personagens', w: 16, h: 16, anims: PLAT, draw: hand16([
    '.......Y........',
    '.......g........',
    '...GGGGGGGGGG...',
    '...GLLLLLLLLG...',
    '...GGVVVVVVVG...',
    '...GGVVCVVCVG...',
    '...GGVVVVVVVG...',
    '...GGGGGGGGGG...',
    '...gGgGgGgGgG...',
    '.....gggggg.....',
    '....gGGGGGGGg...',
    '...ggGGCCGGGgg..',
    '....gGGGGGGGg...',
  ], { G: '#d3d9e2', g: '#8f99ab', L: '#f2f5fa', V: '#203048', C: '#5fd8ff', Y: '#ff5a5a', b: '#8f99ab', S: '#8f99ab', D: '#5b6475', d: '#3a4150', O: '#3a4150', o: '#262b36' }) },
  astronauta: { name: 'Astronauta', cat: 'personagens', w: 16, h: 16, anims: PLAT, draw: hand16([
    '................',
    '.....WWWWWW.....',
    '....WWWWWWWW....',
    '...WWWWWWWWWW...',
    '...WWWWVVVVVW...',
    '..wWWWVvvVVVVW..',
    '..wWWWVvVVVVVW..',
    '..wWWWVVVVVVVW..',
    '...wWWWVVVVVW...',
    '....wWWWWWWW....',
    '..wwWWWWWWWWw...',
    '..wwwWWOOWWWwW..',
    '...wOOOOOOOOO...',
  ], { W: '#f4f6fb', w: '#c3cbdb', V: '#2a3f73', v: '#8fb6ff', O: '#ff8a3d', b: '#c3cbdb', S: '#f4f6fb', D: '#d6dce8', d: '#a9b2c4', o: '#c4621f' }) },
  gato: { name: 'Gato', cat: 'personagens', w: 16, h: 16, anims: PLAT, draw: hand16([
    '...aA....aA.....',
    '...APA...APA....',
    '...AAAAAAAAAA...',
    '...AAaAAAaAAA...',
    '..AAAAAAAAAAAA..',
    '..AAAAAAAEAAEA..',
    '..AAAAAAAEAAEA..',
    '..AAAAAAMMMMMM..',
    '...aAAAAMMPMMM..',
    '....aAAAAAAAA...',
    'a...aAAMMMAAa...',
    '.a.MaAMMMMAAaM..',
    '..a.aAAAAAAAa...',
  ], { A: '#ff8a3d', a: '#d9661c', M: '#fff1e0', P: '#ff7fa8', b: '#d9661c', S: '#fff1e0', D: '#ff8a3d', d: '#d9661c', O: '#fff1e0', o: '#e8cfb4' }) },
  sapo: { name: 'Sapo', cat: 'personagens', w: 16, h: 16, anims: PLAT, draw: hand16([
    '................',
    '....GGG...GGG...',
    '...GWWEG.GWWEG..',
    '...GWWEG.GWWEG..',
    '..GGGGGGGGGGGGG.',
    '..GGGGGGGGGGGPG.',
    '..GGGGGGGGGGGGG.',
    '..GGgggggggggGG.',
    '...GLLLLLLLLGG..',
    '....gGGGGGGGg...',
    '....gLLLLLLLg...',
    '...GgLLLLLLLgG..',
    '....gLLLLLLLg...',
  ], { G: '#5fcf4f', g: '#2f8f46', L: '#b6f08a', P: '#ff9a9a', b: '#2f8f46', S: '#5fcf4f', D: '#5fcf4f', d: '#2f8f46', O: '#2f8f46', o: '#1f6a32' }) },
});

// ============================================================ BLOCOS (desenhados à mão, emendam sem costura)
const tileA = (rows, pal, anims) => tile((p, a, f) => p.ascii(Array.isArray(rows[0]) ? rows[Math.min(f, rows.length - 1)] : rows, pal), anims);
const DIRT = { T: '#a86a3d', t: '#8f5530', k: '#6e3f22', l: '#c48552', r: '#9a8a7a' };
const DIRT_ROWS = ['TTTTTTTTTtTTTTTT', 'TTlTTTTTTTTTTkTT', 'TTTTTTkTTTTTTTTT', 'TtTTTTTTTTlTTTTT', 'TTTTTTTTTTTTTTtT', 'TTTkkTTTtTTTTTTT', 'TTTTTTTTTTTTrTTT', 'TlTTTTTTTTTTTTTT', 'TTTTTTtTTTTkkTTT', 'TTTTTTTTTTTTTTTT', 'TTTkTTTTlTTTTTTt', 'TTTTTTTTTTTTTTTT', 'TtTTTTTTTTTTlTTT', 'TTTTTrTTTkTTTTTT', 'TTTTTTTTTTTTTTTT', 'TTTTTTTTTtTTTTkT'];
Object.assign(SPRITES, {
  grama: { name: 'Grama', ...tileA(['hhhGhhhhhhhhGhhh', 'GGGGGGGGGGGGGGGG', 'GGgGGGGGGGgGGGGG', 'GGGGGGGGGGGGGGGG', 'gGGGgggGGGGgggGg', 'dgGgddgGgGgddgGd', 'TdgdTTdgdgdTTdgT', 'TTdTTTTdTdTTTTdT', ...DIRT_ROWS.slice(8)], { ...DIRT, G: '#5fcf4f', g: '#3fa043', h: '#a8ef7a', d: '#2f7a3a' }) },
  terra: { name: 'Terra', ...tileA(DIRT_ROWS, DIRT) },
  pedra: { name: 'Pedra', ...tileA([
    'LLLLLLLkLLLLLLLL', 'LSSSSSSkLSSSSSSS', 'LSSSSSSkLSSSSSsS', 'LSSsSSSkLSSSSSSS', 'LSSSSSSkLSSSSSSS', 'LSSSSSSkLSSSSSSS', 'sssssssksssssssk', 'kkkkkkkkkkkkkkkk',
    'LLLkLLLLLLLLLLLk', 'SSSkLSSSSSSSSSSk', 'SSSkLSSSSSsSSSSk', 'SsSkLSSSSSSSSSSk', 'SSSkLSSSSSSSSSSk', 'SSSkLSSSSSSSSSSk', 'ssskssssssssssss', 'kkkkkkkkkkkkkkkk',
  ], { L: '#c3cad8', S: '#9aa3b6', s: '#7a8398', k: '#555c70' }) },
  tijolo: { name: 'Tijolo', ...tileA([
    'LLLLLLLmLLLLLLLm', 'BBBBBBBmBBBBBBBm', 'BBBBBBBmBBBBBBBm', 'bbbbbbbmbbbbbbbm', 'mmmmmmmmmmmmmmmm', 'LLLmLLLLLLLmLLLL', 'BBBmBBBBBBBmBBBB', 'BBBmBBBBBBBmBBBB',
    'bbbmbbbbbbbmbbbb', 'mmmmmmmmmmmmmmmm', 'LLLLLLLmLLLLLLLm', 'BBBBBBBmBBBBBBBm', 'BBBBBBBmBBBBBBBm', 'bbbbbbbmbbbbbbbm', 'mmmmmmmmmmmmmmmm', 'LLLmLLLLLLLmLLLL',
  ], { L: '#e8806a', B: '#c4513e', b: '#9a3a2e', m: '#5a2a26' }) },
  surpresa: { name: 'Bloco surpresa', ...tileA([0, 1].map((f) => [
    'kkkkkkkkkkkkkkkk', 'kWWWWWWWWWWWWWYk', 'kWnYYYYYYYYYYnyk', 'kWYYYYEEEEYYYYyk', 'kWYYYEEWWEEYYYyk', 'kWYYYEEYYEEYYYyk', 'kWYYYYYYEEYYYYyk', 'kWYYYYYEEYYYYYyk',
    'kWYYYYYEEYYYYYyk', 'kWYYYYYYYYYYYYyk', 'kWYYYYYEEYYYYYyk', 'kWYYYYYEEYYYYYyk', 'kWYYYYYYYYYYYYyk', 'kWnYYYYYYYYYYnyk', 'kYyyyyyyyyyyyyyk', 'kkkkkkkkkkkkkkkk',
  ].map((r) => f ? r.replace(/Y/g, 'Z') : r)), { k: '#7a3c06', W: '#fff0a8', Y: '#f5b82e', Z: '#ffd65a', y: '#c27c12', n: '#7a3c06', E: '#7a3c06' }, { parado: { fps: 3, n: 2 } }) },
  gelo: { name: 'Gelo', ...tileA([
    'WWWWWWWWWWWWWWWW', 'WIIIIIIIIIIIIIIc', 'WIIIIIIIIIIWIIIc', 'WIIIIIIIIIWIIIIc', 'WIIIIIIIIWIIIIIc', 'WIIIIIIIWIIIIWIc', 'WIIIIIIWIIIIWIIc', 'WIIIIIWIIIIWIIIc',
    'WIIIIWIIIIWIIIIc', 'WIIIWIIIIWIIIIIc', 'WIIWIIIIWIIIIIIc', 'WIIIIIIWIIIIIIIc', 'WIIIIIIIIIIIIIIc', 'WIIIIIIIIIIIIIIc', 'WccccccccccccccC', 'CCCCCCCCCCCCCCCC',
  ], { W: '#ffffff', I: '#b9ecff', c: '#7fd3f0', C: '#4fa8d0' }) },
  areia: { name: 'Areia', ...tileA([
    'LLLLLLLLLLLLLLLL', 'LLLaLLLLLLLLaLLL', 'AAAAAAAAAAAAAAAA', 'AAAAAaAAAAAAAAAA', 'AaAAAAAAAAAAsAAA', 'AAAAAAAAAaAAAAAA', 'AAAAsAAAAAAAAAAA', 'AAAAAAAAAAAAAaAA',
    'AAaAAAAAAAAAAAAA', 'AAAAAAAAsAAAAAAA', 'AAAAAAAAAAAAAAAa', 'AAAAAaAAAAAAAAAA', 'AsAAAAAAAAAaAAAA', 'AAAAAAAAAAAAAAAA', 'AAAAAAAaAAAAAsAA', 'AAAAAAAAAAAAAAAA',
  ], { L: '#f7e0a3', A: '#e9c46a', a: '#d4a94c', s: '#c4964a' }) },
  neve: { name: 'Neve', ...tileA(['WWWWWWWWWWWWWWWW', 'WWWWwWWWWWWWWWWW', 'WWWWWWWWWWWwWWWW', 'WWWWWWWWWWWWWWWW', 'bWWWWbbWWWWWbbWW', 'TbWWbTTbWWWbTTbW', 'TTbbTTTTbbbTTTTb', ...DIRT_ROWS.slice(7)], { ...DIRT, W: '#f3f8ff', w: '#dce8f8', b: '#a9c2e2' }) },
  metal: { name: 'Metal', ...tileA([
    'LLLLLLLLLLLLLLLk', 'LMMMMMMMMMMMMMMk', 'LMoMMMMMMMMMMoMk', 'LMMMMMMMMMMMMMMk', 'LMMMNNNNNNNNMMMk', 'LMMMNMMMMMMLMMMk', 'LMMMNMMMMMMLMMMk', 'LMMMNMMMMMMLMMMk',
    'LMMMNMMMMMMLMMMk', 'LMMMNMMMMMMLMMMk', 'LMMMNMMMMMMLMMMk', 'LMMMNLLLLLLLMMMk', 'LMMMMMMMMMMMMMMk', 'LMoMMMMMMMMMMoMk', 'LMMMMMMMMMMMMMMk', 'kkkkkkkkkkkkkkkk',
  ], { L: '#d0d7e4', M: '#97a1b6', N: '#6f788c', o: '#4a5266', k: '#4a5266' }) },
  pisoPedra: { name: 'Piso de pedra', ...tileA([
    'LLLLLLLkLLLLLLLk', 'LSSSSSSkLSSSSSSk', 'LSSSSSSkLSSsSSSk', 'LSSsSSSkLSSSSSSk', 'LSSSSSSkLSSSSSSk', 'LSSSSSSkkkkkkkkk', 'LSSSSSSkLLLLLLLk', 'kkkkkkkkLSSSSSSk',
    'LLLLLLLkLSSSSSSk', 'LSSSSSSkLSSSsSSk', 'LSSSsSSkLSSSSSSk', 'LSSSSSSkLSSSSSSk', 'LSSSSSSkkkkkkkkk', 'LSSSSSSkLLLLLLLk', 'LSSSSSSkLSSSSSSk', 'kkkkkkkkLSSSSSSk',
  ], { L: '#c3c9d5', S: '#a5adbd', s: '#8d95a6', k: '#6c7486' }) },
  pisoMadeira: { name: 'Piso de madeira', ...tileA([
    'LLLLLLLLLLLLkLLL', 'WWWWWwWWWWWWkWWW', 'WWWWWWWWWwWWkWWW', 'kkkkkkkkkkkkkkkk', 'LLLLkLLLLLLLLLLL', 'WWWWkWWWWWwWWWWW', 'WwWWkWWWWWWWWWWW', 'kkkkkkkkkkkkkkkk',
    'LLLLLLLLLLkLLLLL', 'WWWWWWWwWWkWWWWW', 'WWWWWWWWWWkWWwWW', 'kkkkkkkkkkkkkkkk', 'LLLLLLkLLLLLLLLL', 'WWwWWWkWWWWWWWWW', 'WWWWWWkWWWWwWWWW', 'kkkkkkkkkkkkkkkk',
  ], { L: '#dca46a', W: '#c58a4e', w: '#a8703c', k: '#7a4a26' }) },
  pisoGrama: { name: 'Piso de grama', ...tileA([
    'GGGGGGGGGGGGGGGG', 'GGGlGGGGGGGGGGGG', 'GGdGlGGGGGGGgGGG', 'GGGdGGGGGGGGGGGG', 'GGGGGGGGgGGGGGGG', 'GgGGGGGGGGGGGlGG', 'GGGGGGGGGGGGdGlG', 'GGGGGGgGGGGGGdGG',
    'GGGGGGGGGGGGGGGG', 'GGGGGGGGGGgGGGGG', 'GlGGGGGGGGGGGGGG', 'dGlGGGGgGGGGGGGG', 'GdGGGGGGGGGGGGGg', 'GGGGGGGGGGGlGGGG', 'GGGGgGGGGGdGlGGG', 'GGGGGGGGGGGdGGGG',
  ], { G: '#5cb85c', g: '#4ea44e', l: '#8ad87a', d: '#3d8f43' }) },
});

// ============================================================ INIMIGOS E ITENS (desenhados à mão)
/** Um desenho em texto por quadro: frames[f] = { y, rows } ou lista de linhas a partir de y0. */
function asc(frames, pal, y0 = 0) {
  const P = { E: OUT, W: '#ffffff', ...pal };
  return (p, a, f) => {
    const fr = frames[Math.min(f, frames.length - 1)];
    if (Array.isArray(fr)) p.ascii(fr, P, 0, y0); else p.ascii(fr.rows, P, 0, fr.y ?? y0);
  };
}
const SLIME_F = [
  { y: 6, rows: ['......GGGG......', '....GGGGGGGG....', '...GLLGGGGGGG...', '..GLLGGGGGGGGG..', '..GLGGGGGGGGGG..', '.GGGGWEGGGWEGGG.', '.GGGGWEGGGWEGGG.', '.dGGGGGGGGGGGGd.', '.ddGGGGGGGGGGdd.', '..dddddddddddd..'] },
  { y: 8, rows: ['......GGGG......', '...GGGGGGGGGG...', '..GLLGGGGGGGGG..', '.GLLGGGGGGGGGGG.', '.GGGGWEGGGGWEGG.', 'GGGGGWEGGGGWEGGG', 'dGGGGGGGGGGGGGGd', '.dddddddddddddd.'] },
];
Object.assign(SPRITES, {
  slime: { name: 'Slime', cat: 'inimigos', w: 16, h: 16, anims: { andar: { fps: 4, n: 2 } }, draw: asc(SLIME_F, { G: '#5fcf4f', L: '#c9f7a8', d: '#2f8f46' }) },
  slimeAzul: { name: 'Slime azul', cat: 'inimigos', w: 16, h: 16, anims: { andar: { fps: 4, n: 2 } }, draw: asc(SLIME_F, { G: '#4fa8ff', L: '#c4e6ff', d: '#2a5fc4' }) },
  morcego: { name: 'Morcego', cat: 'inimigos', w: 16, h: 16, anims: { voar: { fps: 8, n: 2 } }, draw: asc([
    { y: 3, rows: ['.p............p.', '.pp...P..P...pp.', '.ppp..PPPP..ppp.', '.pppppPPPPppppp.', '..ppppWPPWpppp..', '...pppEPPEppp...', '......PPPP......', '......pWWp......', '.......pp.......'] },
    { y: 4, rows: ['......P..P......', '......PPPP......', '....ppPPPPpp....', '..ppppWPPWpppp..', '.pppppEPPEppppp.', '.ppp..PPPP..ppp.', '.pp...pWWp...pp.', '.p.....pp.....p.'] },
  ], { P: '#9b5de5', p: '#5b2a86' }) },
  fantasma: { name: 'Fantasma', cat: 'inimigos', w: 16, h: 16, anims: { flutuar: { fps: 3, n: 2 } }, draw: asc([
    { y: 2, rows: ['.....WWWWW......', '....WWWWWWW.....', '...WWWWWWWWW....', '..WWWEEWWEEWW...', '..WWWEEWWEEWW...', '..WWWWWWWWWWW...', '..WWWWWWEWWWW...', '..WWWWWWWWWWW...', '..WWWWWWWWWWW...', '..wWWWWWWWWWw...', '..wWWWWWWWWWw...', '..WWW.WWW.WWW...', '..ww...w...ww...'] },
    { y: 1, rows: ['.....WWWWW......', '....WWWWWWW.....', '...WWWWWWWWW....', '..WWWEEWWEEWW...', '..WWWEEWWEEWW...', '..WWWWWWWWWWW...', '..WWWWWWEWWWW...', '..WWWWWWWWWWW...', '..WWWWWWWWWWW...', '..wWWWWWWWWWw...', '..wWWWWWWWWWw...', '..W.WWW.WWW.W...', '...w...w...w....'] },
  ], { W: '#f4f6ff', w: '#c4cbe6' }) },
  cogumelo: { name: 'Cogumelo bravo', cat: 'inimigos', w: 16, h: 16, anims: { andar: { fps: 5, n: 2 } }, draw: (p, a, f) => {
    const P = { R: '#e8423f', r: '#a3263a', W: '#ffffff', T: '#f5d6a8', t: '#d4a56a', E: OUT, O: '#6b3e22' };
    p.ascii(['.....RRRRRR.....', '...RRWWRRRRRR...', '..RRWWWRRRWWRR..', '.RRRWWRRRRWWWRR.', '.RRRRRRRWWRRRRR.', '.rrrrrrrrrrrrrr.', '...TTTTTTTTTT...', '...TEETTTTEET...', '...TTWETTEWTT...', '...TTTTTTTTTT...', '....tTEEEETt....', '.....tTTTTt.....'], P, 0, 2);
    p.ascii(f ? ['....OOO..OOO....', '....OOO..OOO....'] : ['...OOO....OOO...', '...OOO....OOO...'], P, 0, 14);
  } },
  abelha: { name: 'Abelha', cat: 'inimigos', w: 16, h: 16, anims: { voar: { fps: 10, n: 2 } }, draw: (p, a, f) => {
    const P = { Y: '#ffd23f', y: '#d9a514', K: '#2b2233', W: '#e9f6ff', w: '#b9d8f0', E: OUT };
    p.ascii(['....YYKKYYKYY...', '...YYYKKYYKYWY..', '..KYYYKKYYKYEY..', '...YYYKKYYKYYY..', '....yyKKyyKyy...', '.....K....K.....'], P, 0, 6);
    if (!f) p.ascii(['......WW.WW.....', '.....WWWWWWW....', '.....wWWwWWw....'], P, 0, 3);
    else p.ascii(['.....WWWwWWW....', '......ww.ww.....'], P, 0, 5);
  } },
  espinhudo: { name: 'Espinhudo', cat: 'inimigos', w: 16, h: 16, anims: { andar: { fps: 5, n: 2 } }, draw: (p, a, f) => {
    const P = { K: '#7a4a2a', k: '#4a2a16', S: '#f5d6a8', s: '#d4a56a', E: OUT, O: '#4a2a16', L: '#a8703f' };
    p.ascii(['....k.k.k.k.....', '...kKkKkKkK.....', '..kKLKKLKKKSS...', '.kKKKKKKKKSSES..', '.KKLKKKLKKSSSSE.', '.kKKKKKKKKSSSS..', '..KKKKKKKKKSS...', '...ssssssssss...'], P, 0, 6);
    p.ascii([f ? '....OO..OO..OO..' : '...OO..OO..OO...'], P, 0, 14);
  } },
  caveira: { name: 'Caveira', cat: 'inimigos', w: 16, h: 16, anims: { bater: { fps: 4, n: 2 } }, draw: (p, a, f) => {
    const P = { W: '#f2f0e6', w: '#c9c4b0', E: OUT };
    p.ascii(['.....WWWWWW.....', '....WWWWWWWW....', '...WWWWWWWWWW...', '...WWWWWWWWWW...', '...WEEEWWEEEW...', '...WEEEWWEEEW...', '...wWEWWWWEWw...', '....wWWEEWWw....', '.....wWWWWw.....'], P, 0, 2);
    p.ascii(['.....WEWEWEW....'], P, 0, f ? 12 : 11);
  } },
  planta: { name: 'Planta carnívora', cat: 'inimigos', w: 16, h: 16, anims: { morder: { fps: 4, n: 2 } }, draw: (p, a, f) => {
    const P = { R: '#e8423f', r: '#a3263a', W: '#ffffff', M: '#5a1020', G: '#2f8f46', L: '#5fcf4f', p: '#a0643b', E: OUT };
    const head = f ? ['....RRRRRRR.....', '...RRWRRRRWRR...', '..RRRRRRRRRRRR..', '..RRRRRRRRRRRR..', '..RRWWWWWWWWWW..', '..rRRRRRRRRRRR..', '...rrRRRRRRr....']
      : ['....RRRRRRR.....', '...RRWRRRRWRR...', '..RRRRRRRRRRRR..', '..RRWMWMWMWMWM..', '..RRMMMMMMMMM...', '..RRWMWMWMWMWM..', '..rRRRRRRRRRRR..', '...rrRRRRRRr....'];
    p.ascii(['.......GG.......', '..LL...GG...LL..', '.LLLL..GG..LLLL.', '..LLLLGGGGLLLL..', '....LLGGGGLL....', '.......GG.......', '.....pppppp.....'], P, 0, 9);
    p.ascii(head, P, 0, 1);
  } },
  moeda: { name: 'Moeda', cat: 'itens', w: 12, h: 12, anims: { girar: { fps: 8, n: 4 } }, draw: (p, a, f) => {
    const P = { g: '#c27c12', Y: '#f5b82e', W: '#fff6c4', o: '#d9921a', O: '#ffe27a' };
    const full = ['...gggggg...', '..gYYYYYYg..', '.gYWWYYYYYg.', '.gYWYoOYYYg.', 'gYYYYoOYYYYg', 'gYYYYoOYYYYg', 'gYYYYoOYYYYg', 'gYYYYoOYYYYg', '.gYYYoOYYYg.', '.gYYYYYYYYg.', '..gYYYYYYg..', '...gggggg...'];
    const mid = ['....gggg....', '...gYYYYg...', '..gWYYYYYg..', '..gWYYoYYg..', '..gYYYoYYg..', '..gYYYoYYg..', '..gYYYoYYg..', '..gYYYoYYg..', '..gYYYoYYg..', '..gYYYYYYg..', '...gYYYYg...', '....gggg....'];
    const edge = ['.....gg.....', ...Array(10).fill('....gOYg....'), '.....gg.....'];
    p.ascii([full, mid, edge, mid][f], P);
  } },
  gema: { name: 'Gema', cat: 'itens', w: 12, h: 12, anims: { brilhar: { fps: 3, n: 2 } }, draw: (p, a, f) => {
    p.ascii(['..cCCCCCCc..', '.cWCCcCCCCc.', 'cWCCCcCCCCCc', 'cccccccccccc', '.dCCCCCCCCd.', '..dCCCCCCd..', '...dCCCCd...', '....dCCd....', '.....dd.....'], { C: '#5fd8ff', c: '#2fb0e0', d: '#1d7fb8', W: '#ffffff' }, 0, 1);
    if (f) { p.px(10, 0, '#ffffff'); p.px(11, 1, '#ffffff'); }
  } },
  coracao: { name: 'Coração', cat: 'itens', w: 12, h: 12, anims: { bater: { fps: 3, n: 2 } }, draw: (p, a, f) => {
    p.ascii(f ? ['..RRR..RRR..', '.RRRRRRRRRR.', '.RWWRRRRRRR.', '.RWRRRRRRRR.', '.RRRRRRRRRR.', '.rRRRRRRRRr.', '..rRRRRRRr..', '...rRRRRr...', '....rRRr....', '.....rr.....']
      : ['............', '..RRR..RRR..', '.RWWRRRRRRR.', '.RWRRRRRRRR.', '.RRRRRRRRRR.', '.rRRRRRRRRr.', '..rRRRRRRr..', '...rRRRRr...', '....rRRr....', '.....rr.....'], { R: '#e8423f', r: '#a3263a', W: '#ffc4c4' }, 0, 1);
  } },
  estrela: { name: 'Estrela', cat: 'itens', w: 16, h: 16, anims: { brilhar: { fps: 4, n: 2 } }, draw: (p, a, f) => {
    p.ascii(['.......Y........', '......YYY.......', '......YWY.......', '.....YYWYY......', 'YYYYYYYYYYYYYYY.', '.YYYYYYYYYYYYY..', '..YYYEYYYEYYY...', '...YYEYYYEYY....', '...YYYYYYYYY....', '...YYYYYYYYY....', '..YYYYyyyYYYY...', '..YYYy...yYYY...', '.YYy.......yYY..', '.Yy.........yY..'], { Y: '#ffd23f', y: '#e0a800', W: '#fff6c4' }, 0, 1);
    if (f) { p.px(14, 1, '#ffffff'); p.px(1, 2, '#ffffff'); }
  } },
  chave: { name: 'Chave', cat: 'itens', w: 16, h: 16, anims: { parado: { fps: 1, n: 1 } }, draw: asc([['..YYYY..........', '.YWYYYY.........', '.YY..YYYYYYYYYY.', '.YY..YYyyyyyyyy.', '.yYYYYy..yY.yY..', '..yyyy...yy.yy..']], { Y: '#ffd23f', y: '#c27c12', W: '#fff6c4' }, 5) },
  bau: { name: 'Baú', cat: 'itens', w: 16, h: 16, anims: { fechado: { fps: 1, n: 1 }, aberto: { fps: 1, n: 1 } }, draw: (p, a) => {
    const P = { B: '#a0643b', b: '#6b3e22', L: '#cf9259', G: '#f5b82e', Y: '#ffd23f', W: '#fff6c4', E: OUT };
    const base = ['..bBBBBYEBBBBb..', '..bBBBBYYBBBBb..', '..bBBBBBBBBBBb..', '..GBBBBBBBBBBG..', '..bBBBBBBBBBBb..', '..bbbbbbbbbbbb..'];
    if (a === 'aberto') p.ascii(['...bBBBBBBBBb...', '..bLLLLLLLLLLb..', '..bBBBBBBBBBBb..', '..bYYWYYYYWYYb..', '..GYYYYYYYYYYG..', '..GGGGGYYGGGGG..', ...base], P, 0, 1);
    else p.ascii(['...bBBBBBBBBb...', '..bBLLLLLLLLBb..', '..bBBBBBBBBBBb..', '..GGGGGYYGGGGG..', ...base], P, 0, 3);
  } },
  madeira: { name: 'Caixa', ...tile((p) => {
    const k = '#5a3418', F = '#c58a4e', f = '#8f5a2e', W = '#e8b878', P = '#a8703c', d = '#8a5530', X = '#d9a066', x = '#6f4322', n = '#efe0c0';
    p.rect(0, 0, 16, 16, k);
    p.rect(1, 1, 14, 14, F); p.hline(1, 1, 14, W); p.vline(1, 1, 14, W); p.hline(1, 14, 14, f); p.vline(14, 1, 14, f);
    p.rect(3, 3, 10, 10, P);
    for (const x0 of [5, 8, 11]) p.vline(x0, 3, 10, d);
    p.hline(3, 3, 10, x); p.vline(3, 3, 10, x);
    for (let i = 0; i < 10; i++) { p.px(3 + i, 12 - i, X); p.px(4 + i, 12 - i, X); p.px(3 + i, 13 - i, x); }
    for (const [cx, cy] of [[2, 2], [13, 2], [2, 13], [13, 13]]) p.px(cx, cy, n);
  }) },
});

export const ART_CATEGORIES = [
  { id: 'personagens', label: 'Personagens' },
  { id: 'inimigos', label: 'Inimigos' },
  { id: 'itens', label: 'Itens' },
  { id: 'blocos', label: 'Blocos' },
  { id: 'nave', label: 'Nave espacial' },
  { id: 'decoracao', label: 'Decoração' },
];

const cache = new Map();
export function clearSpriteCache() { cache.clear(); }
/** Renderiza um sprite da biblioteca em dataURLs. */
export function renderSprite(key) {
  const ck = key + '|' + artStyle();
  if (cache.has(ck)) return cache.get(ck);
  const def = SPRITES[key];
  if (!def) return null;
  const anims = [];
  for (const [name, a] of Object.entries(def.anims)) {
    const frames = [];
    for (let f = 0; f < a.n; f++) {
      if (artStyle() === 'desenho' && VEC[key]) { frames.push(renderVecFrame(key, def.w, def.h, name, f)); continue; }
      const p = new Pix(def.w, def.h);
      def.draw(p, name, f);
      if (def.outline !== false) p.outline(OUT);
      frames.push(p.toDataURL());
    }
    anims.push({ name, fps: a.fps, loop: a.loop !== false, frames });
  }
  const out = { w: def.w, h: def.h, anims, name: def.name };
  cache.set(ck, out);
  return out;
}
