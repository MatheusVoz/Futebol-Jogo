// =============================================================================
// assets/vecart.js — Estilo "Desenhado": a mesma biblioteca de sprites, mas
// desenhada com traço vetorial (curvas, contorno de tinta, volume com luz e
// sombra), como nos jogos 2D ilustrados. Coordenadas no tamanho do sprite
// (ex.: 16x16); a imagem final sai em alta resolução (VS pixels por unidade).
// =============================================================================
import { mixColor } from '../core/util.js';

export const VS = 8;
const INK = '#1d1726';
const LW = 0.62; // espessura padrão do contorno
const TAU = Math.PI * 2;
const L = (c, t) => mixColor(c, '#ffffff', t);
const D = (c, t) => mixColor(c, '#000000', t);

// ---------------------------------------------------------------- pincéis
function paint(g, fill, lw = LW, ink = INK) {
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (lw) { g.lineWidth = lw; g.strokeStyle = ink; g.lineJoin = 'round'; g.lineCap = 'round'; g.stroke(); }
}
function shape(g, fn, fill, lw) { g.beginPath(); fn(g); paint(g, fill, lw); }
const E = (cx, cy, rx, ry, rot = 0) => (g) => g.ellipse(cx, cy, Math.max(0.01, rx), Math.max(0.01, ry), rot, 0, TAU);
const RR = (x, y, w, h, r) => (g) => g.roundRect(x, y, w, h, r);
const POLY = (pts) => (g) => { g.moveTo(...pts[0]); for (const p of pts.slice(1)) g.lineTo(...p); g.closePath(); };
function lin(g, x0, y0, x1, y1, stops) {
  const gr = g.createLinearGradient(x0, y0, x1, y1);
  stops.forEach((c, i) => gr.addColorStop(i / (stops.length - 1), c));
  return gr;
}
/** Volume: luz no alto à esquerda, sombra embaixo à direita. */
function vol(g, cx, cy, r, c, k = 1) {
  const gr = g.createRadialGradient(cx - r * 0.38, cy - r * 0.45, r * 0.08, cx, cy, r * 1.2);
  gr.addColorStop(0, L(c, 0.38 * k)); gr.addColorStop(0.55, c); gr.addColorStop(1, D(c, 0.32 * k));
  return gr;
}
function glint(g, x, y, r = 0.5, a = 0.9) {
  g.beginPath(); g.ellipse(x, y, r * 1.35, r * 0.75, -0.6, 0, TAU); g.fillStyle = `rgba(255,255,255,${a})`; g.fill();
}
function eye(g, x, y, rx = 0.8, ry = 1.15, px = 0.22) {
  shape(g, E(x, y, rx, ry), '#ffffff', 0.4);
  shape(g, E(x + px, y + 0.12, rx * 0.56, ry * 0.62), INK, 0);
  glint(g, x + px - 0.12, y - 0.3, 0.2, 1);
}
/** Braço ou perna "de borracha": traço grosso com contorno. */
function limb(g, pts, c, w = 1.45) {
  g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(...pts[0]);
  if (pts.length === 3) g.quadraticCurveTo(...pts[1], ...pts[2]); else g.lineTo(...pts[1]);
  g.strokeStyle = INK; g.lineWidth = w + LW * 1.5; g.stroke();
  g.strokeStyle = c; g.lineWidth = w; g.stroke();
}
function line(g, pts, c = INK, w = LW) {
  g.beginPath(); g.moveTo(...pts[0]);
  for (const p of pts.slice(1)) g.lineTo(...p);
  g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke();
}
function curve(g, a, c, b, col = INK, w = LW) {
  g.beginPath(); g.moveTo(...a); g.quadraticCurveTo(...c, ...b);
  g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.stroke();
}
function star(g, cx, cy, ro, ri, n = 5, rot = -Math.PI / 2) {
  for (let i = 0; i < n * 2; i++) {
    const r = i % 2 ? ri : ro, a = rot + (i * Math.PI) / n;
    const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
    i ? g.lineTo(x, y) : g.moveTo(x, y);
  }
  g.closePath();
}
function heart(g, cx, cy, s) {
  g.moveTo(cx, cy + 3.7 * s);
  g.bezierCurveTo(cx - 5.2 * s, cy + 0.4 * s, cx - 4.6 * s, cy - 4.2 * s, cx, cy - 1.7 * s);
  g.bezierCurveTo(cx + 4.6 * s, cy - 4.2 * s, cx + 5.2 * s, cy + 0.4 * s, cx, cy + 3.7 * s);
}
/** Repete um desenho deslocado em x (e y) para o ladrilho emendar. */
function wrap(fn, size = 16, both = false) {
  for (const dx of [-size, 0, size]) for (const dy of both ? [-size, 0, size] : [0]) fn(dx, dy);
}
/** Pontos fixos "aleatórios" para texturas. */
function rnd(seed) { let s = seed * 9301 + 49297; return () => ((s = (s * 9301 + 49297) % 233280) / 233280); }

// ---------------------------------------------------------------- personagens
function pose(anim, f) {
  const P = { bob: 0, lf: 0, rf: 0, liftL: 0, liftR: 0, arm: 0, up: false, tuck: false };
  if (anim === 'parado') P.bob = f ? 0.3 : 0;
  else if (anim === 'andar') {
    const ph = (f / 4) * TAU;
    P.lf = Math.sin(ph) * 1.7; P.rf = -P.lf;
    P.liftL = Math.max(0, Math.cos(ph)) * 0.9; P.liftR = Math.max(0, -Math.cos(ph)) * 0.9;
    P.bob = f % 2 ? -0.35 : 0; P.arm = Math.sin(ph);
  } else if (anim === 'pular') { P.tuck = true; P.up = true; P.bob = -0.4; }
  else if (anim === 'cair') { P.up = true; P.lf = -1; P.rf = 1.1; }
  return P;
}

/**
 * Personagem cartum: cabeça grande, corpo pequeno, braços e pernas de borracha.
 * o: { skin, top, pants, shoe, glove, head(g, cx, cy, P), back?(g, b, P), suit? }
 */
function character(o) {
  return (g, anim, f) => {
    const P = pose(anim, f), b = P.bob;
    const arm = o.arm || o.top;
    const shL = [6.3, 10.3 + b], shR = [10.1, 10.3 + b];
    const handL = P.up ? [4.0, 7.6 + b] : [5.1 - P.arm * 1.2, 12.5 + b];
    const handR = P.up ? [12.4, 7.4 + b] : [11.2 + P.arm * 1.2, 12.4 + b];
    const hipL = [7.0, 12.6 + b], hipR = [9.3, 12.6 + b];
    const footL = P.tuck ? [6.0, 14.0 + b] : [7.0 + P.lf, 15.0 - P.liftL];
    const footR = P.tuck ? [10.6, 13.8 + b] : [9.3 + P.rf, 15.0 - P.liftR];
    if (o.back) o.back(g, b, P, anim, f);
    // braço de trás
    limb(g, [shL, [shL[0] - 1, (shL[1] + handL[1]) / 2], handL], arm, 1.3);
    shape(g, E(handL[0], handL[1], 0.9, 0.85), o.glove || o.skin);
    // pernas e sapatos
    for (const [hip, ft] of [[hipL, footL], [hipR, footR]]) {
      limb(g, [hip, ft], o.pants, 1.5);
      shape(g, E(ft[0] + 0.45, ft[1] + 0.25, 1.3, 0.78), vol(g, ft[0] + 0.45, ft[1], 1.3, o.shoe));
    }
    // corpo
    shape(g, RR(5.1, 9.3 + b, 6.0, 4.0, 1.9), vol(g, 7.6, 10.6 + b, 3.5, o.top));
    if (o.belt) shape(g, RR(5.2, 12.0 + b, 5.8, 0.8, 0.3), o.belt, 0);
    if (o.chest) o.chest(g, b);
    // braço da frente
    limb(g, [shR, [shR[0] + 1, (shR[1] + handR[1]) / 2], handR], arm, 1.3);
    shape(g, E(handR[0], handR[1], 0.9, 0.85), o.glove || o.skin);
    o.head(g, 8.3, 5.4 + b, P, anim, f);
  };
}
/** Rosto padrão olhando para a direita. */
function face(g, cx, cy, { blush = true, mouth = 'smile', ex = 0 } = {}) {
  eye(g, cx + 0.4 + ex, cy + 0.2); eye(g, cx + 2.5 + ex, cy + 0.2);
  if (blush) { shape(g, E(cx - 0.9, cy + 1.7, 0.75, 0.42), 'rgba(255,110,120,.45)', 0); shape(g, E(cx + 3.6, cy + 1.7, 0.6, 0.4), 'rgba(255,110,120,.45)', 0); }
  if (mouth === 'smile') curve(g, [cx + 0.9, cy + 2.2], [cx + 1.6, cy + 2.9], [cx + 2.3, cy + 2.2], INK, 0.42);
}
function skull(g, cx, cy, r, c) { shape(g, E(cx, cy, r, r * 0.96), vol(g, cx, cy, r, c)); }

const SKIN = '#ffcf9e';
const HEROES = {
  heroi: character({
    skin: SKIN, top: '#3d8bff', pants: '#2a3f8f', shoe: '#7a4520', belt: '#6b3e22',
    head(g, cx, cy) {
      skull(g, cx, cy, 4.3, SKIN);
      shape(g, (g) => { g.moveTo(cx - 4.2, cy + 0.6); g.quadraticCurveTo(cx - 3.6, cy - 1.6, cx - 1.6, cy - 1.0); g.quadraticCurveTo(cx - 2.5, cy + 0.6, cx - 3.4, cy + 2.2); g.closePath(); }, '#7a4520');
      face(g, cx, cy + 0.2);
      shape(g, (g) => { g.moveTo(cx - 4.4, cy - 0.8); g.bezierCurveTo(cx - 4.4, cy - 5.6, cx + 4.2, cy - 5.6, cx + 4.3, cy - 1.0); g.closePath(); }, vol(g, cx, cy - 3, 4.2, '#e8423f'));
      shape(g, E(cx + 3.6, cy - 1.0, 2.4, 0.7, -0.08), '#b52a33');
      glint(g, cx - 1.6, cy - 3.4, 0.6, 0.6);
    },
  }),
  heroina: character({
    skin: SKIN, top: '#ff5d8f', pants: '#6a3fa8', shoe: '#4a2a6b', arm: SKIN,
    back(g, b) { shape(g, E(4.9, 7.6 + b, 2.2, 3.8, 0.35), vol(g, 4.9, 7 + b, 3, '#8a4a2a')); },
    head(g, cx, cy) {
      shape(g, E(cx - 0.4, cy - 0.4, 4.6, 4.3), '#8a4a2a');
      skull(g, cx + 0.1, cy + 0.2, 4.0, SKIN);
      shape(g, (g) => { g.moveTo(cx - 4.3, cy + 1.0); g.bezierCurveTo(cx - 4.6, cy - 5.2, cx + 4.6, cy - 5.6, cx + 4.3, cy - 0.6); g.quadraticCurveTo(cx + 1.6, cy - 2.8, cx - 1.4, cy - 1.6); g.quadraticCurveTo(cx - 2.6, cy - 0.6, cx - 4.3, cy + 1.0); }, vol(g, cx, cy - 2.4, 4.4, '#9a5530'));
      face(g, cx + 0.1, cy + 0.5);
      shape(g, (g) => { g.moveTo(cx - 2, cy - 4.2); g.lineTo(cx - 3.8, cy - 5.4); g.lineTo(cx - 3.6, cy - 3.0); g.closePath(); g.moveTo(cx - 2, cy - 4.2); g.lineTo(cx - 0.4, cy - 5.6); g.lineTo(cx - 0.2, cy - 3.2); g.closePath(); }, '#ffd23f', 0.45);
      glint(g, cx + 1.2, cy - 3.4, 0.6, 0.45);
    },
  }),
  ninja: character({
    skin: SKIN, top: '#3a3550', pants: '#2b2740', shoe: '#1d1a2c', belt: '#e8423f', glove: '#3a3550',
    back(g, b, P, anim, f) {
      const w = anim === 'andar' ? Math.sin(f * 1.6) * 0.8 : (f ? 0.5 : 0);
      shape(g, (g) => { g.moveTo(4.6, 4.6 + b); g.quadraticCurveTo(2.4, 4.0 + b + w, 0.6, 5.2 + b + w); g.lineTo(1.0, 6.3 + b + w); g.quadraticCurveTo(2.8, 5.6 + b, 4.7, 5.9 + b); g.closePath(); }, '#e8423f', 0.45);
    },
    head(g, cx, cy) {
      skull(g, cx, cy, 4.3, '#3a3550');
      g.save(); g.beginPath(); g.ellipse(cx, cy, 4.3, 4.13, 0, 0, TAU); g.clip();
      shape(g, RR(cx - 2.2, cy - 1.0, 7, 2.9, 1.2), SKIN, 0.4);
      g.restore();
      eye(g, cx + 0.6, cy + 0.45, 0.7, 0.85); eye(g, cx + 2.6, cy + 0.45, 0.7, 0.85);
      line(g, [[cx - 0.2, cy - 0.8], [cx + 1.3, cy - 0.3]], INK, 0.45); line(g, [[cx + 3.5, cy - 0.8], [cx + 2.1, cy - 0.3]], INK, 0.45);
      shape(g, RR(cx - 4.3, cy - 2.4, 8.6, 1.0, 0.4), '#e8423f', 0.4);
      glint(g, cx - 1.6, cy - 3.2, 0.6, 0.35);
    },
  }),
  robo: character({
    skin: '#c9d2e0', top: '#8a96ad', pants: '#5d6880', shoe: '#3b4256', glove: '#c9d2e0', arm: '#8a96ad',
    chest(g, b) { shape(g, E(8.1, 11.0 + b, 0.9, 0.9), '#ffd23f', 0.4); glint(g, 7.9, 10.7 + b, 0.25); },
    head(g, cx, cy, P, anim, f) {
      line(g, [[cx, cy - 4], [cx + 0.4, cy - 5.7]], INK, 0.5);
      shape(g, E(cx + 0.4, cy - 5.9, 0.8, 0.8), f % 2 ? '#ff5d5d' : '#ff9a3d', 0.45);
      shape(g, RR(cx - 4.2, cy - 3.9, 8.6, 7.8, 2.2), lin(g, 0, cy - 4, 0, cy + 4, ['#e4eaf3', '#b9c3d4', '#8a96ad']));
      shape(g, RR(cx - 2.6, cy - 1.8, 6.7, 3.4, 1.4), '#1f2b40', 0.45);
      for (const ex of [cx - 0.6, cx + 2.2]) { shape(g, E(ex + 0.5, cy - 0.1, 0.85, 0.85), '#5ff0ff', 0); glint(g, ex + 0.3, cy - 0.4, 0.25); }
      shape(g, E(cx - 4.4, cy + 0.2, 0.7, 1.4), '#8a96ad', 0.45);
      glint(g, cx - 2.2, cy - 3.0, 0.7, 0.5);
    },
  }),
  astronauta: character({
    skin: '#f2f4fa', top: '#f2f4fa', pants: '#d8dde8', shoe: '#ff8a3d', glove: '#ff8a3d', arm: '#e6e9f2',
    chest(g, b) { shape(g, RR(6.6, 10.2 + b, 2.6, 1.6, 0.4), '#3d8bff', 0.4); },
    back(g, b) { shape(g, RR(3.9, 8.8 + b, 2.2, 4.0, 0.8), '#c4cad8'); },
    head(g, cx, cy) {
      skull(g, cx, cy, 4.5, '#f2f4fa');
      shape(g, RR(cx - 2.6, cy - 2.2, 6.6, 4.4, 2.0), lin(g, cx - 2, cy - 2, cx + 3, cy + 2, ['#4a6fd8', '#1f2c66', '#10173d']), 0.5);
      g.save(); g.globalAlpha = 0.7; shape(g, (g) => { g.moveTo(cx - 1.8, cy + 1.2); g.quadraticCurveTo(cx - 1.6, cy - 1.6, cx + 1.4, cy - 1.6); g.lineTo(cx + 0.2, cy - 0.8); g.quadraticCurveTo(cx - 1.0, cy - 0.6, cx - 1.0, cy + 1.4); g.closePath(); }, '#ffffff', 0); g.restore();
      glint(g, cx + 2.8, cy + 1.0, 0.3, 0.8);
      shape(g, E(cx - 4.3, cy + 0.4, 0.8, 1.6), '#c4cad8', 0.45);
    },
  }),
  gato: character({
    skin: '#ffad4a', top: '#ffad4a', pants: '#f08a2a', shoe: '#ffe6c4', glove: '#ffe6c4', arm: '#ffad4a',
    back(g, b, P, anim, f) {
      const w = (anim === 'andar' ? f : f * 2) % 2 ? 0.8 : 0;
      limb(g, [[5.4, 12 + b], [1.4, 12.5 + b], [2.0 - w, 7.6 + b]], '#ffad4a', 1.3);
    },
    chest(g, b) { shape(g, E(8.4, 11.2 + b, 1.8, 1.4), '#ffe6c4', 0); },
    head(g, cx, cy) {
      for (const s of [-1, 1]) shape(g, POLY([[cx + s * 1.3 + 0.3, cy - 3.6], [cx + s * 3.9 + 0.3, cy - 5.6], [cx + s * 3.7 + 0.3, cy - 1.6]]), '#ffad4a');
      for (const s of [-1, 1]) shape(g, POLY([[cx + s * 2.1 + 0.3, cy - 3.3], [cx + s * 3.4 + 0.3, cy - 4.5], [cx + s * 3.3 + 0.3, cy - 2.6]]), '#ff8fa0', 0);
      shape(g, E(cx, cy + 0.3, 4.5, 3.9), vol(g, cx, cy, 4.4, '#ffad4a'));
      for (const x of [cx - 1.6, cx, cx + 1.6]) line(g, [[x, cy - 3.4], [x, cy - 2.4]], '#d9722a', 0.5);
      shape(g, E(cx + 1.6, cy + 2.0, 2.0, 1.3), '#ffe6c4', 0);
      eye(g, cx + 0.2, cy + 0.1, 0.8, 1.1); eye(g, cx + 2.9, cy + 0.1, 0.8, 1.1);
      shape(g, POLY([[cx + 1.2, cy + 1.3], [cx + 2.0, cy + 1.3], [cx + 1.6, cy + 1.8]]), '#ff5d8f', 0.3);
      for (const dy of [-0.2, 0.5]) { line(g, [[cx + 3.8, cy + 1.6 + dy], [cx + 5.4, cy + 1.3 + dy * 1.6]], INK, 0.3); line(g, [[cx - 0.6, cy + 1.6 + dy], [cx - 2.2, cy + 1.3 + dy * 1.6]], INK, 0.3); }
    },
  }),
  sapo: character({
    skin: '#5fcf4f', top: '#5fcf4f', pants: '#3fa043', shoe: '#3fa043', glove: '#5fcf4f',
    chest(g, b) { shape(g, E(8.3, 11.4 + b, 2.2, 1.5), '#e8f7a8', 0); },
    head(g, cx, cy) {
      for (const ex of [cx - 1.6, cx + 2.4]) shape(g, E(ex, cy - 2.4, 1.9, 1.8), vol(g, ex, cy - 2.4, 1.9, '#5fcf4f'));
      shape(g, E(cx + 0.2, cy + 0.9, 5.0, 3.4), vol(g, cx, cy, 5, '#5fcf4f'));
      shape(g, E(cx + 0.4, cy + 2.4, 3.6, 1.6), '#e8f7a8', 0);
      eye(g, cx - 1.5, cy - 2.5, 1.1, 1.2); eye(g, cx + 2.5, cy - 2.5, 1.1, 1.2);
      curve(g, [cx - 2.4, cy + 1.2], [cx + 0.6, cy + 3.2], [cx + 3.6, cy + 1.0], INK, 0.45);
      shape(g, E(cx - 3.2, cy + 1.2, 0.7, 0.4), 'rgba(255,110,120,.5)', 0);
    },
  }),
};

// ---------------------------------------------------------------- inimigos
function slime(c) {
  return (g, a, f) => {
    const sq = f ? 1 : 0;
    const top = sq ? 7.4 : 5.6, w = sq ? 7.2 : 6.4;
    shape(g, (g) => { g.moveTo(8 - w, 15.4); g.bezierCurveTo(8 - w - 0.4, top, 8 + w + 0.4, top, 8 + w, 15.4); g.quadraticCurveTo(8, 16.0, 8 - w, 15.4); }, vol(g, 7, 11, 7, c));
    glint(g, 5.2, top + 2.0, 0.9, 0.75);
    eye(g, 8.6, 11.0 + sq * 0.5, 0.85, 1.2); eye(g, 11.4, 11.0 + sq * 0.5, 0.85, 1.2);
    curve(g, [9.2, 13.2 + sq * 0.4], [10.0, 13.9 + sq * 0.4], [10.8, 13.2 + sq * 0.4], INK, 0.4);
  };
}
const ENEMIES = {
  slime: slime('#5fcf4f'),
  slimeAzul: slime('#4fa8ff'),
  morcego(g, a, f) {
    const up = f === 0;
    for (const s of [-1, 1]) {
      shape(g, (g) => {
        g.moveTo(8 + s * 2, 8);
        if (up) { g.quadraticCurveTo(8 + s * 5, 2.4, 8 + s * 7.6, 3.2); g.quadraticCurveTo(8 + s * 6.4, 5.6, 8 + s * 7.2, 7.6); g.quadraticCurveTo(8 + s * 5.2, 7.0, 8 + s * 4.6, 9.4); }
        else { g.quadraticCurveTo(8 + s * 5, 10.8, 8 + s * 7.6, 13); g.quadraticCurveTo(8 + s * 5.8, 12.0, 8 + s * 4.8, 12.6); g.quadraticCurveTo(8 + s * 4.4, 10.8, 8 + s * 2.4, 10.4); }
        g.closePath();
      }, vol(g, 8 + s * 4, 7, 5, '#7b45c4'));
    }
    for (const s of [-1, 1]) shape(g, POLY([[8 + s * 1.2, 5.4], [8 + s * 2.6, 3.0], [8 + s * 2.8, 6.0]]), '#9b5de5');
    shape(g, E(8, 8.4, 3.2, 3.0), vol(g, 8, 8, 3.2, '#9b5de5'));
    eye(g, 6.9, 7.8, 0.75, 0.9, 0.1); eye(g, 9.1, 7.8, 0.75, 0.9, 0.1);
    for (const x of [7.3, 8.7]) shape(g, POLY([[x - 0.4, 9.7], [x + 0.4, 9.7], [x, 10.7]]), '#ffffff', 0.3);
  },
  fantasma(g, a, f) {
    const y = f ? -0.6 : 0;
    g.save(); g.globalAlpha = 0.94;
    shape(g, (g) => {
      g.moveTo(2.6, 14 + y); g.lineTo(2.6, 7 + y); g.bezierCurveTo(2.6, 0.6 + y, 13.4, 0.6 + y, 13.4, 7 + y); g.lineTo(13.4, 14 + y);
      const k = f ? 0.7 : -0.7;
      for (let i = 0; i < 4; i++) { const x0 = 13.4 - i * 2.7; g.quadraticCurveTo(x0 - 0.7, 15.6 + y + (i % 2 ? k : -k), x0 - 1.35, 14 + y); g.quadraticCurveTo(x0 - 2.0, 12.8 + y, x0 - 2.7, 14 + y); }
      g.closePath();
    }, lin(g, 0, 1, 0, 15, ['#ffffff', '#eef0ff', '#b9bfe6']));
    g.restore();
    shape(g, E(6.6, 7.0 + y, 1.1, 1.6), INK, 0); shape(g, E(10.0, 7.0 + y, 1.1, 1.6), INK, 0);
    glint(g, 6.3, 6.4 + y, 0.3); glint(g, 9.7, 6.4 + y, 0.3);
    shape(g, E(8.3, 10.0 + y, 0.9, f ? 1.2 : 0.7), INK, 0);
    shape(g, E(4.6, 9 + y, 0.8, 0.45), 'rgba(255,140,170,.5)', 0); shape(g, E(12, 9 + y, 0.8, 0.45), 'rgba(255,140,170,.5)', 0);
  },
  cogumelo(g, a, f) {
    const s = f ? 1 : -1;
    for (const x of [6.0 - s * 0.6, 10.2 + s * 0.6]) shape(g, E(x, 14.9, 1.6, 0.9), vol(g, x, 14.6, 1.6, '#6b3e22'));
    shape(g, RR(4.3, 8.0, 7.4, 6.6, 2.6), vol(g, 7, 10, 4.5, '#f5d6a8'));
    eye(g, 6.6, 10.4, 0.7, 1.0); eye(g, 9.6, 10.4, 0.7, 1.0);
    line(g, [[5.7, 9.1], [7.3, 9.6]], INK, 0.5); line(g, [[10.5, 9.1], [8.9, 9.6]], INK, 0.5);
    curve(g, [7.2, 13.1], [8.1, 12.4], [9.0, 13.1], INK, 0.42);
    shape(g, (g) => { g.moveTo(0.8, 8.6); g.bezierCurveTo(0.6, 0.6, 15.4, 0.6, 15.2, 8.6); g.quadraticCurveTo(8, 10.4, 0.8, 8.6); }, vol(g, 7, 4.5, 7.5, '#e8423f'));
    for (const [x, y, r] of [[4.4, 5.6, 1.5], [9.2, 3.6, 1.7], [12.6, 6.4, 1.1], [7.0, 7.4, 0.8]]) shape(g, E(x, y, r, r * 0.85), '#ffffff', 0);
    glint(g, 3.8, 3.4, 0.7, 0.5);
  },
  abelha(g, a, f) {
    g.save(); g.globalAlpha = 0.8;
    if (!f) { shape(g, E(6.6, 4.6, 1.8, 3.0, -0.4), '#e9f6ff', 0.45); shape(g, E(9.4, 4.4, 1.7, 2.8, 0.35), '#e9f6ff', 0.45); }
    else { shape(g, E(5.4, 6.8, 3.0, 1.4, 0.2), '#e9f6ff', 0.45); shape(g, E(10.0, 6.6, 2.8, 1.3, -0.2), '#e9f6ff', 0.45); }
    g.restore();
    shape(g, POLY([[1.6, 10.6], [3.4, 9.8], [3.4, 11.4]]), INK, 0);
    g.save(); g.beginPath(); g.ellipse(8, 10.4, 5.4, 3.9, 0, 0, TAU); g.clip();
    g.fillStyle = vol(g, 8, 10, 5.4, '#ffd23f'); g.fillRect(0, 0, 16, 16);
    g.fillStyle = INK; for (const x of [4.6, 7.6]) g.fillRect(x, 5, 1.5, 12);
    g.restore();
    shape(g, E(8, 10.4, 5.4, 3.9), null);
    eye(g, 11.0, 9.6, 0.8, 1.0); curve(g, [10.8, 11.8], [11.6, 12.4], [12.4, 11.6], INK, 0.4);
    glint(g, 6.4, 7.8, 0.5, 0.6);
  },
  espinhudo(g, a, f) {
    const s = f ? 1 : -1;
    for (const x of [5.2 + s * 0.5, 9.8 - s * 0.5]) shape(g, E(x, 15.0, 1.3, 0.8), '#4a2a16');
    g.beginPath();
    for (let i = 0; i <= 8; i++) {
      const ang = Math.PI + (i / 8) * Math.PI * 0.82;
      const x = 7.4 + Math.cos(ang) * 6.6, y = 12.6 + Math.sin(ang) * 6.6;
      const x2 = 7.4 + Math.cos(ang + 0.18) * 4.6, y2 = 12.6 + Math.sin(ang + 0.18) * 4.6;
      i ? g.lineTo(x, y) : g.moveTo(x, y); g.lineTo(x2, y2);
    }
    g.lineTo(12.6, 12.0); g.lineTo(1.0, 13.6); g.closePath();
    paint(g, vol(g, 6.5, 9, 6.5, '#8a5530'));
    shape(g, (g) => { g.moveTo(9.4, 8.6); g.quadraticCurveTo(15.6, 9.6, 15.2, 12.0); g.quadraticCurveTo(14.6, 14.6, 9.0, 14.4); g.closePath(); }, vol(g, 12, 11, 4, '#f5d6a8'));
    shape(g, E(1.0 + 7.4 - 2.6, 13.4, 4.8, 1.4), '#f5d6a8', 0);
    eye(g, 12.0, 10.6, 0.65, 0.9); shape(g, E(15.0, 11.4, 0.55, 0.5), INK, 0);
  },
  caveira(g, a, f) {
    const j = f ? 1.0 : 0;
    shape(g, RR(5.0, 11.0 + j, 6.4, 2.8, 1.2), vol(g, 8, 12, 4, '#ece8da'));
    for (const x of [6.6, 8.2, 9.8]) line(g, [[x, 11.2 + j], [x, 13.0 + j]], INK, 0.35);
    shape(g, (g) => { g.moveTo(3.4, 8.6); g.bezierCurveTo(2.6, 0.8, 13.6, 0.8, 12.8, 8.6); g.quadraticCurveTo(12.4, 11.6, 10.4, 11.4); g.lineTo(6.0, 11.4); g.quadraticCurveTo(3.8, 11.4, 3.4, 8.6); }, vol(g, 7.5, 5.5, 6, '#f2f0e6'));
    shape(g, E(6.1, 7.4, 1.5, 1.7), INK, 0); shape(g, E(10.3, 7.4, 1.5, 1.7), INK, 0);
    shape(g, E(6.3, 7.4, 0.45, 0.45), '#ff5d5d', 0); shape(g, E(10.5, 7.4, 0.45, 0.45), '#ff5d5d', 0);
    shape(g, POLY([[8.2, 9.0], [7.5, 10.4], [8.9, 10.4]]), INK, 0);
    glint(g, 5.2, 3.8, 0.7, 0.6);
  },
  planta(g, a, f) {
    limb(g, [[8, 15.4], [6.8, 12], [8.2, 9]], '#3fa043', 1.3);
    for (const s of [-1, 1]) shape(g, (g) => { g.moveTo(8, 13.4); g.quadraticCurveTo(8 + s * 3, 10.4, 8 + s * 6.6, 11.6); g.quadraticCurveTo(8 + s * 4, 14.6, 8, 13.4); }, vol(g, 8 + s * 4, 12, 4, '#5fcf4f'));
    shape(g, RR(4.6, 14.4, 6.8, 1.6, 0.6), '#a0643b');
    const open = !f;
    g.save(); g.translate(8, 5.4);
    shape(g, (g) => { g.moveTo(-6, 0); g.bezierCurveTo(-6, -6, 6, -6, 6, open ? -0.6 : 0); g.lineTo(-6, 0); }, vol(g, -1, -2.5, 6, '#e8423f'));
    if (open) {
      shape(g, (g) => { g.moveTo(-5.6, 0.4); g.lineTo(5.8, -0.4); g.quadraticCurveTo(3, 2.4, -5.6, 1.6); g.closePath(); }, '#5a1020');
      for (let i = 0; i < 5; i++) { const x = -4.4 + i * 2.2; shape(g, POLY([[x - 0.6, 0.2], [x + 0.6, 0.1], [x, 1.4]]), '#ffffff', 0.25); }
    }
    shape(g, (g) => { g.moveTo(-6, open ? 1.8 : 0); g.lineTo(6, open ? 1.4 : 0); g.bezierCurveTo(6, 5.2, -6, 5.2, -6, open ? 1.8 : 0); }, vol(g, -1, 2.5, 6, '#c8323a'));
    for (const [x, y] of [[-3.2, -3.2], [1.4, -3.8], [3.8, 2.8], [-2.6, 3.0]]) shape(g, E(x, y, 0.75, 0.65), '#ffffff', 0);
    g.restore();
  },
};

// ---------------------------------------------------------------- itens
const GOLD = ['#fff3a8', '#ffd23f', '#f5a623', '#c27c12'];
const ITEMS = {
  moeda(g, a, f) {
    const sx = [1, 0.6, 0.16, 0.6][f];
    shape(g, E(6, 6, 5.0 * sx + 0.35, 5.3), lin(g, 6 - 5 * sx, 1, 6 + 5 * sx, 11, GOLD));
    if (sx > 0.3) {
      shape(g, E(6, 6, 3.4 * sx, 3.7), null, 0.4);
      shape(g, RR(6 - 0.55 * sx, 3.6, 1.1 * sx, 4.8, 0.4), '#c27c12', 0);
      glint(g, 6 - 2.6 * sx, 3.6, 0.55 * Math.max(sx, 0.5), 0.8);
    }
  },
  gema(g, a, f) {
    const P = [[1.4, 4.2], [3.8, 1.6], [8.2, 1.6], [10.6, 4.2], [6, 11.0]];
    shape(g, POLY(P), lin(g, 2, 2, 10, 10, ['#b9f4ff', '#5fd8ff', '#2f8fd0']));
    shape(g, POLY([[1.4, 4.2], [10.6, 4.2], [8.2, 1.6], [3.8, 1.6]]), '#a8eeff', 0.4);
    line(g, [[3.8, 4.2], [6, 11], [8.2, 4.2]], INK, 0.35); line(g, [[6, 1.6], [4.6, 4.2]], INK, 0.3); line(g, [[6, 1.6], [7.4, 4.2]], INK, 0.3);
    shape(g, POLY(P), null);
    if (f) { g.save(); g.translate(9.6, 1.4); shape(g, (g) => star(g, 0, 0, 1.4, 0.4, 4, 0), '#ffffff', 0); g.restore(); }
    else glint(g, 3.8, 3.2, 0.5, 0.9);
  },
  coracao(g, a, f) {
    const s = f ? 1.06 : 0.96;
    shape(g, (g) => heart(g, 6, 6.2, s), vol(g, 5, 5, 5, '#ff4d5e'));
    glint(g, 3.6, 4.2, 0.7, 0.85);
  },
  estrela(g, a, f) {
    g.lineJoin = 'round';
    shape(g, (g) => star(g, 8, 8.8, 7.2, 3.4), vol(g, 8, 8, 7, '#ffd23f'), 0.7);
    eye(g, 6.8, 8.6, 0.55, 0.95, 0.05); eye(g, 9.4, 8.6, 0.55, 0.95, 0.05);
    if (f) { shape(g, (g) => star(g, 14, 2, 1.5, 0.4, 4, 0), '#ffffff', 0); shape(g, (g) => star(g, 2, 3, 1.0, 0.3, 4, 0), '#ffffff', 0); }
    glint(g, 6.4, 5.0, 0.6, 0.7);
  },
  chave(g) {
    shape(g, (g) => { g.rect(5.4, 7.0, 9.4, 2.0); g.rect(11.4, 8.6, 1.4, 2.6); g.rect(13.2, 8.6, 1.4, 2.0); }, lin(g, 0, 7, 0, 11, GOLD.slice(1)));
    shape(g, (g) => { g.arc(4.2, 8, 3.2, 0, TAU); g.moveTo(5.6, 8); g.arc(4.2, 8, 1.4, 0, TAU, true); }, vol(g, 4, 8, 3.2, '#ffd23f'));
    glint(g, 3, 6.4, 0.5);
  },
  bau(g, a) {
    const wood = '#b06d3b';
    if (a === 'aberto') {
      shape(g, RR(1.6, 2.0, 12.8, 5.2, 2), vol(g, 8, 4, 7, D(wood, 0.25)));
      shape(g, RR(2.2, 6.2, 11.6, 2.4, 1), '#ffd23f', 0.45);
      for (const [x, y] of [[4, 6.4], [7, 6.0], [10, 6.4], [12, 6.8]]) shape(g, E(x, y, 1.2, 0.8), '#ffe27a', 0.35);
      glint(g, 6.0, 5.6, 0.6);
    } else shape(g, (g) => { g.moveTo(1.6, 8.2); g.bezierCurveTo(1.6, 2.6, 14.4, 2.6, 14.4, 8.2); g.closePath(); }, vol(g, 7, 5.5, 7, wood));
    shape(g, RR(1.6, 8.0, 12.8, 7.0, 1.2), vol(g, 7, 10, 7, wood));
    for (const x of [3.2, 11.6]) shape(g, RR(x, a === 'aberto' ? 8 : 4.3, 1.2, a === 'aberto' ? 7 : 10.7, 0.3), '#f5b82e', 0.4);
    shape(g, RR(6.8, 8.4, 2.4, 3.0, 0.6), '#ffd23f', 0.45); shape(g, E(8, 9.8, 0.4, 0.55), INK, 0);
    glint(g, 3.0, a === 'aberto' ? 9.0 : 5.0, 0.6, 0.45);
  },
  pocao(g) {
    shape(g, RR(4.4, 0.8, 3.2, 2.0, 0.6), '#b07a4a');
    shape(g, RR(4.8, 2.6, 2.4, 2.4, 0.3), '#d8eef8');
    shape(g, E(6, 7.6, 4.3, 4.0), 'rgba(220,240,255,.85)');
    g.save(); g.beginPath(); g.ellipse(6, 7.6, 4.0, 3.7, 0, 0, TAU); g.clip();
    g.fillStyle = lin(g, 0, 6, 0, 12, ['#ff6fae', '#c8327a']); g.fillRect(0, 6.6, 12, 6);
    shape(g, E(6, 6.7, 4.2, 0.6), '#ff9cc6', 0); g.restore();
    for (const [x, y, r] of [[4.6, 9, 0.5], [7.4, 8.4, 0.35]]) shape(g, E(x, y, r, r), 'rgba(255,255,255,.7)', 0);
    glint(g, 3.6, 5.8, 0.6, 0.9);
  },
  bandeira(g, a, f) {
    shape(g, RR(1.6, 29.0, 5.4, 2.6, 0.8), '#7d869a');
    shape(g, RR(3.5, 3.2, 1.6, 26.4, 0.6), lin(g, 3.5, 0, 5.1, 0, ['#ffffff', '#c9cfdc']));
    shape(g, E(4.3, 2.6, 1.6, 1.6), vol(g, 4.3, 2.6, 1.6, '#ffd23f'));
    const w = f ? 1 : -1;
    shape(g, (g) => { g.moveTo(5.1, 4.4); g.bezierCurveTo(8.4, 3.2 + w, 11.4, 5.6 - w, 15.4, 4.6); g.lineTo(14.6, 9.6); g.bezierCurveTo(11, 10.6 - w, 8.4, 8.4 + w, 5.1, 10.2); g.closePath(); }, lin(g, 5, 4, 15, 10, ['#6fe06a', '#3fa043']));
    shape(g, (g) => star(g, 9.6, 7.2, 1.6, 0.7), '#ffffff', 0);
  },
  mola(g, a, f) {
    const hgt = a === 'pular' ? [11, 8.5, 6.5][f] : 5.5;
    const top = 14.2 - hgt;
    shape(g, RR(1.4, 13.6, 13.2, 2.2, 0.8), vol(g, 8, 14.4, 7, '#7d869a'));
    const n = 3;
    g.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const y0 = 13.6 - (i / n) * (hgt - 1.6), y1 = 13.6 - ((i + 1) / n) * (hgt - 1.6);
      line(g, [[3.6, y0], [12.4, (y0 + y1) / 2], [3.6, y1]], INK, 1.6);
      line(g, [[3.6, y0], [12.4, (y0 + y1) / 2], [3.6, y1]], '#d0d7e4', 0.8);
    }
    shape(g, RR(1.0, top, 14, 2.4, 0.9), vol(g, 8, top + 1, 7, '#e8423f'));
    glint(g, 3.4, top + 0.7, 0.5, 0.6);
  },
  bomba(g, a, f) {
    shape(g, RR(6.6, 3.0, 2.8, 2.2, 0.5), '#5d6880');
    curve(g, [8, 3.2], [8.6, 0.8], [11, 1.2], '#c49a62', 0.7);
    shape(g, E(8, 10, 5.6, 5.6), vol(g, 8, 10, 5.6, '#3b3550'));
    glint(g, 5.6, 7.4, 1.0, 0.55);
    g.save(); g.translate(11.2, 1.2);
    shape(g, (g) => star(g, 0, 0, f ? 2.2 : 1.6, f ? 0.8 : 0.6, 6, f ? 0.4 : 0), f ? '#ffd23f' : '#ff8a3d', 0);
    shape(g, E(0, 0, 0.6, 0.6), '#ffffff', 0);
    g.restore();
  },
  maca(g) {
    curve(g, [6.2, 3.8], [6.2, 1.6], [7.4, 0.8], '#6b3e22', 0.8);
    shape(g, (g) => { g.moveTo(6.6, 2.4); g.quadraticCurveTo(9.4, 0.4, 11.0, 1.6); g.quadraticCurveTo(9.0, 3.6, 6.6, 2.4); }, '#5fcf4f', 0.4);
    shape(g, (g) => { g.moveTo(6, 3.8); g.bezierCurveTo(9.4, 1.8, 12.2, 5.0, 11.0, 8.4); g.bezierCurveTo(10.0, 11.6, 7.6, 11.8, 6, 10.8); g.bezierCurveTo(4.4, 11.8, 2.0, 11.6, 1.0, 8.4); g.bezierCurveTo(-0.2, 5.0, 2.6, 1.8, 6, 3.8); }, vol(g, 5, 6, 6, '#e8423f'));
    glint(g, 3.4, 5.6, 0.7, 0.8);
  },
  porta(g, a) {
    shape(g, (g) => { g.moveTo(0.8, 31.6); g.lineTo(0.8, 8); g.bezierCurveTo(0.8, 0.6, 15.2, 0.6, 15.2, 8); g.lineTo(15.2, 31.6); g.closePath(); }, vol(g, 8, 12, 10, '#7d869a'));
    if (a === 'aberta') {
      shape(g, (g) => { g.moveTo(2.4, 31.6); g.lineTo(2.4, 8.4); g.bezierCurveTo(2.4, 2.6, 13.6, 2.6, 13.6, 8.4); g.lineTo(13.6, 31.6); g.closePath(); }, lin(g, 0, 4, 0, 31, ['#1a1428', '#2e2440']));
      shape(g, POLY([[2.4, 31.6], [2.4, 6.4], [5.4, 8.4], [5.4, 30.0]]), '#9a5c30', 0.5);
    } else {
      shape(g, (g) => { g.moveTo(2.4, 31.6); g.lineTo(2.4, 8.4); g.bezierCurveTo(2.4, 2.6, 13.6, 2.6, 13.6, 8.4); g.lineTo(13.6, 31.6); g.closePath(); }, lin(g, 2, 0, 14, 0, ['#c98a50', '#a0643b', '#8a5530']));
      for (const x of [5.2, 8, 10.8]) line(g, [[x, 4.6], [x, 31.4]], '#6b3e22', 0.4);
      shape(g, E(11.4, 18.6, 0.9, 0.9), vol(g, 11.4, 18.6, 0.9, '#ffd23f'), 0.4);
    }
  },
  bola(g) {
    shape(g, E(6, 6, 5.3, 5.3), vol(g, 6, 6, 5.3, '#ffffff', 0.6));
    g.save(); g.beginPath(); g.ellipse(6, 6, 5.0, 5.0, 0, 0, TAU); g.clip();
    shape(g, (g) => star(g, 6, 6, 1.9, 1.9, 5), INK, 0);
    for (let i = 0; i < 5; i++) { const ang = -Math.PI / 2 + (i * TAU) / 5; shape(g, (g) => star(g, 6 + Math.cos(ang) * 5.2, 6 + Math.sin(ang) * 5.2, 1.7, 1.7, 5, ang + Math.PI / 5), INK, 0); line(g, [[6 + Math.cos(ang) * 1.9, 6 + Math.sin(ang) * 1.9], [6 + Math.cos(ang) * 3.6, 6 + Math.sin(ang) * 3.6]], INK, 0.35); }
    g.restore();
    shape(g, E(6, 6, 5.3, 5.3), null);
    glint(g, 3.8, 3.6, 0.6, 0.8);
  },
  alvo(g) {
    for (const [r, c] of [[7.4, '#e8423f'], [5.6, '#ffffff'], [3.8, '#e8423f'], [2.0, '#ffffff'], [0.9, '#e8423f']]) shape(g, E(8, 8, r, r), c, r > 7 ? LW : 0.35);
    glint(g, 4.6, 4.4, 0.8, 0.5);
  },
};

// ---------------------------------------------------------------- nave
const SPACE = {
  nave(g, a, f) {
    shape(g, (g) => { g.moveTo(6.4, 13.6); g.quadraticCurveTo(8, 17 + f * 1.2, 9.6, 13.6); g.closePath(); }, lin(g, 0, 13, 0, 17, ['#ffffff', '#ffd23f', '#ff8a3d']), 0);
    for (const s of [-1, 1]) shape(g, (g) => { g.moveTo(8 + s * 2, 6.4); g.quadraticCurveTo(8 + s * 7, 10, 8 + s * 7.2, 14.2); g.lineTo(8 + s * 2.4, 12.4); g.closePath(); }, vol(g, 8 + s * 4, 10, 4, '#e8423f'));
    shape(g, (g) => { g.moveTo(8, 0.6); g.bezierCurveTo(11.4, 4, 11.0, 11, 10.0, 14.0); g.lineTo(6.0, 14.0); g.bezierCurveTo(5.0, 11, 4.6, 4, 8, 0.6); }, lin(g, 5, 0, 11, 0, ['#ffffff', '#dfe5ef', '#9aa3b6']));
    shape(g, E(8, 6.4, 1.6, 2.4), lin(g, 7, 4, 9, 9, ['#bdf4ff', '#3d8bff', '#1f3a8a']), 0.45);
    glint(g, 7.5, 5.4, 0.4);
  },
  ovni(g, a, f) {
    shape(g, E(8, 6.6, 3.6, 3.4), 'rgba(170,240,255,.8)');
    shape(g, E(8, 7.8, 1.4, 1.4), '#7be35a', 0.4); eye(g, 8.3, 7.5, 0.4, 0.55, 0.05);
    glint(g, 6.6, 5.0, 0.5);
    shape(g, E(8, 10.0, 7.4, 2.8), lin(g, 0, 7.4, 0, 12.6, ['#e4eaf3', '#9aa3b6', '#5d6880']));
    for (let i = 0; i < 4; i++) shape(g, E(3.2 + i * 3.2, 10.6, 0.7, 0.6), (i + f) % 2 ? '#ffd23f' : '#ff5d5d', 0.3);
    g.save(); g.globalAlpha = 0.35; shape(g, POLY([[5.8, 12.6], [10.2, 12.6], [12, 16], [4, 16]]), '#c4ffb0', 0); g.restore();
  },
  caca(g, a, f) {
    shape(g, (g) => { g.moveTo(6.6, 2.4); g.quadraticCurveTo(8, -1 - f, 9.4, 2.4); g.closePath(); }, '#ff8a3d', 0);
    for (const s of [-1, 1]) shape(g, (g) => { g.moveTo(8 + s * 1.6, 9.4); g.lineTo(8 + s * 7.4, 2.6); g.lineTo(8 + s * 6.6, 7.4); g.lineTo(8 + s * 2.6, 12.4); g.closePath(); }, vol(g, 8 + s * 4, 6, 4, '#7b45c4'));
    shape(g, (g) => { g.moveTo(8, 15.4); g.bezierCurveTo(4.6, 12, 5, 4, 6.4, 2.0); g.lineTo(9.6, 2.0); g.bezierCurveTo(11, 4, 11.4, 12, 8, 15.4); }, lin(g, 5, 0, 11, 0, ['#c4a8ff', '#9b5de5', '#5b2a86']));
    shape(g, E(8, 8.6, 1.4, 2.0), '#ff5d5d', 0.45); glint(g, 7.6, 8.0, 0.35);
  },
  asteroide(g) {
    const r = rnd(7), pts = [];
    for (let i = 0; i < 11; i++) { const ang = (i / 11) * TAU, rr = 6.2 + r() * 1.4; pts.push([8 + Math.cos(ang) * rr, 8 + Math.sin(ang) * rr]); }
    shape(g, (g) => { g.moveTo((pts[0][0] + pts[10][0]) / 2, (pts[0][1] + pts[10][1]) / 2); for (let i = 0; i < 11; i++) { const p = pts[i], q = pts[(i + 1) % 11]; g.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2); } g.closePath(); }, vol(g, 8, 8, 7, '#9a8478'));
    for (const [x, y, rr] of [[5.4, 6, 1.6], [10.4, 9.6, 1.9], [6.6, 11.4, 1.0], [10.6, 4.8, 0.8]]) { shape(g, E(x, y, rr, rr * 0.85), D('#9a8478', 0.25), 0.35); shape(g, E(x + 0.25, y + 0.25, rr * 0.6, rr * 0.5), D('#9a8478', 0.4), 0); }
  },
  laser(g) {
    shape(g, RR(0.4, 0.4, 9.2, 3.2, 1.6), lin(g, 0, 0, 0, 4, ['#ffd1d1', '#ff4d5e', '#c41d3a']), 0.4);
    shape(g, RR(1.6, 1.4, 6.8, 1.0, 0.5), '#ffffff', 0);
  },
  bolinha(g, a, f) {
    const gr = g.createRadialGradient(4, 4, 0.2, 4, 4, 3.8); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.4, f ? '#ffe27a' : '#9df0ff'); gr.addColorStop(1, f ? 'rgba(255,170,40,0)' : 'rgba(60,170,255,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(4, 4, 3.9, 0, TAU); g.fill();
  },
  fogo(g, a, f) {
    shape(g, (g) => { g.moveTo(0.4, 4 + (f ? 0.6 : -0.6)); g.quadraticCurveTo(4, 0.2, 7.4, 1.6); g.quadraticCurveTo(10.2, 4, 7.4, 6.4); g.quadraticCurveTo(4, 7.8, 0.4, 4); }, lin(g, 0, 0, 10, 0, ['rgba(255,90,40,.2)', '#ff8a3d', '#ffd23f']), 0.4);
    shape(g, E(7.0, 4, 1.8, 1.4), '#fff6c4', 0);
  },
  explosao(g, a, f) {
    const k = f / 5;
    const r = 2.5 + k * 5.2;
    g.save(); g.globalAlpha = 1 - Math.max(0, k - 0.5) * 1.6;
    shape(g, (g) => star(g, 8, 8, r * 1.15, r * 0.7, 8, f * 0.3), k < 0.6 ? '#ff8a3d' : '#9aa3b6', k < 0.6 ? 0.5 : 0);
    shape(g, (g) => star(g, 8, 8, r * 0.8, r * 0.5, 8, f * 0.3 + 0.4), k < 0.6 ? '#ffd23f' : '#c9cfdc', 0);
    if (k < 0.5) shape(g, E(8, 8, r * 0.4, r * 0.4), '#ffffff', 0);
    g.restore();
  },
  capsula(g, a, f) {
    const gr = g.createRadialGradient(6, 6, 1, 6, 6, 6); gr.addColorStop(0, f ? 'rgba(120,255,160,.6)' : 'rgba(120,255,160,.3)'); gr.addColorStop(1, 'rgba(120,255,160,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 12, 12);
    shape(g, RR(2.4, 3.2, 7.2, 5.6, 2.8), lin(g, 0, 3, 0, 9, ['#c4ffd0', '#3fd18a', '#1f8a55']), 0.5);
    shape(g, RR(5.4, 4.4, 1.2, 3.2, 0.3), '#ffffff', 0); shape(g, RR(4.4, 5.4, 3.2, 1.2, 0.3), '#ffffff', 0);
  },
};

// ---------------------------------------------------------------- decoração
function leafBall(g, cx, cy, r, c) { shape(g, E(cx, cy, r, r * 0.92), vol(g, cx, cy, r, c)); }
const DECO = {
  arvore(g) {
    shape(g, (g) => { g.moveTo(13.4, 39.6); g.quadraticCurveTo(14.6, 30, 14.0, 20); g.lineTo(18.0, 20); g.quadraticCurveTo(17.4, 30, 18.8, 39.6); g.closePath(); }, lin(g, 13, 0, 19, 0, ['#a8703f', '#7a4a26', '#5a3418']));
    curve(g, [15.4, 26], [12.4, 24], [10.6, 21], INK, 1.6); curve(g, [15.4, 26], [12.4, 24], [10.6, 21], '#7a4a26', 0.8);
    for (const [x, y, r, c] of [[9.4, 18.4, 6.4, '#3fa043'], [22.6, 18.0, 6.8, '#3fa043'], [16, 12.4, 8.6, '#4fbf4a'], [10.4, 10.4, 5.4, '#5fcf4f'], [21.6, 9.6, 5.8, '#5fcf4f'], [16, 5.6, 5.4, '#6fdc5a']]) leafBall(g, x, y, r, c);
    for (const [x, y] of [[12, 8], [18.6, 4.2], [8.2, 15.2], [22, 14]]) glint(g, x, y, 0.8, 0.35);
    for (const [x, y] of [[11, 16], [20, 11], [15, 19], [24.4, 19]]) shape(g, E(x, y, 0.9, 0.9), '#ff5d5d', 0.35);
  },
  pinheiro(g) {
    shape(g, RR(10.4, 32, 3.2, 7.6, 0.6), lin(g, 10, 0, 14, 0, ['#a8703f', '#6b3e22']));
    for (const [y, w, c] of [[33, 11.2, '#2f8f46'], [24, 9.2, '#3aa14f'], [15, 7.2, '#46b35a']]) {
      shape(g, (g) => { g.moveTo(12, y - w * 1.25); g.quadraticCurveTo(12 + w * 0.6, y - w * 0.4, 12 + w, y); g.quadraticCurveTo(12, y + 1.6, 12 - w, y); g.quadraticCurveTo(12 - w * 0.6, y - w * 0.4, 12, y - w * 1.25); }, lin(g, 12 - w, 0, 12 + w, 0, [L(c, 0.2), c, D(c, 0.25)]));
    }
    shape(g, (g) => star(g, 12, 4.6, 2.4, 1.0), '#ffd23f', 0.45);
  },
  arbusto(g) {
    for (const [x, y, r, c] of [[6.6, 10.6, 5.2, '#3fa043'], [17.4, 10.6, 5.4, '#3fa043'], [12, 8.2, 6.4, '#4fbf4a'], [7.6, 7.4, 3.6, '#5fcf4f'], [16.4, 6.8, 3.8, '#5fcf4f']]) leafBall(g, x, y, r, c);
    shape(g, RR(2, 13.4, 20, 2.4, 1.2), '#3fa043', 0);
    for (const [x, y] of [[9, 9], [15, 11]]) shape(g, E(x, y, 0.9, 0.9), '#ff8fd0', 0.35);
  },
  flor(g) {
    curve(g, [6, 15.6], [5.0, 11], [6, 7.0], INK, 1.5); curve(g, [6, 15.6], [5.0, 11], [6, 7.0], '#3fa043', 0.8);
    shape(g, (g) => { g.moveTo(5.6, 12.4); g.quadraticCurveTo(2.0, 10.4, 1.4, 12.6); g.quadraticCurveTo(3.4, 14.4, 5.6, 12.4); }, '#5fcf4f', 0.45);
    for (let i = 0; i < 5; i++) { const ang = (i / 5) * TAU - Math.PI / 2; shape(g, E(6 + Math.cos(ang) * 2.4, 5 + Math.sin(ang) * 2.4, 1.7, 1.5, ang), vol(g, 6, 5, 3, '#ff5d8f')); }
    shape(g, E(6, 5, 1.4, 1.4), vol(g, 6, 5, 1.4, '#ffd23f'));
  },
  rocha(g) {
    shape(g, (g) => { g.moveTo(0.8, 11.6); g.quadraticCurveTo(0.6, 6, 4.2, 4.0); g.quadraticCurveTo(7.4, 1.4, 11, 3.2); g.quadraticCurveTo(15.4, 5.4, 15.2, 11.6); g.closePath(); }, vol(g, 7, 6, 8, '#9aa3b6'));
    curve(g, [6.4, 4.6], [7.4, 7.4], [6.6, 10.4], D('#9aa3b6', 0.3), 0.4);
    shape(g, (g) => { g.moveTo(9.6, 11.6); g.quadraticCurveTo(11, 9.2, 14, 10.2); g.lineTo(15.2, 11.6); g.closePath(); }, '#5fcf4f', 0.4);
    glint(g, 4.6, 5.6, 0.8, 0.5);
  },
  cerca(g) {
    for (const y of [6.4, 11.0]) shape(g, RR(-1, y, 18, 2.0, 0.6), lin(g, 0, y, 0, y + 2, ['#e8b878', '#b07a46']));
    for (const x of [3.2, 11.2]) shape(g, (g) => { g.moveTo(x - 1.6, 15.8); g.lineTo(x - 1.6, 4.0); g.lineTo(x, 2.2); g.lineTo(x + 1.6, 4.0); g.lineTo(x + 1.6, 15.8); g.closePath(); }, lin(g, x - 1.6, 0, x + 1.6, 0, ['#f0c690', '#c58a4e', '#9a6232']));
  },
  placa(g) {
    shape(g, RR(7.0, 7.0, 2.0, 8.8, 0.5), lin(g, 7, 0, 9, 0, ['#c58a4e', '#7a4a26']));
    shape(g, (g) => { g.moveTo(1.4, 2.4); g.lineTo(11.6, 2.4); g.lineTo(14.8, 5.4); g.lineTo(11.6, 8.4); g.lineTo(1.4, 8.4); g.closePath(); }, lin(g, 0, 2, 0, 8, ['#e8b878', '#c58a4e', '#9a6232']));
    line(g, [[3.4, 5.4], [10.2, 5.4]], INK, 0.7); line(g, [[8.4, 3.8], [10.4, 5.4], [8.4, 7.0]], INK, 0.7);
  },
  nuvemDeco(g) { cloud(g, 32, 16, 0); },
  tocha(g, a, f) {
    shape(g, POLY([[4.4, 7.4], [7.6, 7.4], [6.8, 15.6], [5.2, 15.6]]), lin(g, 4, 0, 8, 0, ['#c58a4e', '#6b3e22']));
    shape(g, RR(3.8, 6.4, 4.4, 1.8, 0.6), '#7d869a');
    const k = [0, 0.8, -0.6][f];
    shape(g, (g) => { g.moveTo(6, 6.6); g.bezierCurveTo(2.0, 5.6, 4.0 + k, 2.4, 6 + k, 0.4); g.bezierCurveTo(7.0, 2.8, 10.0, 4.2, 6, 6.6); }, lin(g, 0, 0.4, 0, 6.6, ['#ffd23f', '#ff8a3d', '#e8423f']), 0.45);
    shape(g, E(6, 5.0, 1.0, 1.4), '#fff6c4', 0);
  },
  cristal(g) {
    for (const [x, h, w, c] of [[4.4, 9, 2.6, '#b28cff'], [11.6, 8, 2.4, '#5fd8ff'], [8, 13, 3.2, '#d8a8ff']]) {
      shape(g, POLY([[x - w, 15.6], [x - w, 15.6 - h + w], [x, 15.6 - h], [x + w, 15.6 - h + w], [x + w, 15.6]]), lin(g, x - w, 0, x + w, 0, [L(c, 0.45), c, D(c, 0.3)]));
      line(g, [[x, 15.6 - h], [x, 15.4]], 'rgba(255,255,255,.55)', 0.4);
    }
    shape(g, RR(1, 14.6, 14, 1.4, 0.6), '#7d869a', 0.45);
  },
  gramaDeco(g) {
    for (const [x, hgt, c] of [[2, 6, '#3fa043'], [4.4, 7.4, '#5fcf4f'], [7, 5.4, '#4fbf4a'], [9.6, 7.0, '#5fcf4f'], [12.4, 6.0, '#3fa043'], [14.4, 4.6, '#4fbf4a']]) {
      shape(g, (g) => { g.moveTo(x - 1.2, 8); g.quadraticCurveTo(x - 0.4, 8 - hgt * 0.6, x + 0.6, 8 - hgt); g.quadraticCurveTo(x + 0.4, 8 - hgt * 0.4, x + 1.2, 8); g.closePath(); }, c, 0.4);
    }
  },
};
function cloud(g, w, hgt, dy) {
  shape(g, (g) => {
    g.moveTo(3, hgt - 2 + dy);
    g.bezierCurveTo(0, hgt - 2 + dy, 0.6, hgt * 0.4 + dy, 4.6, hgt * 0.45 + dy);
    g.bezierCurveTo(5.6, 1.4 + dy, 13, 0.4 + dy, 15.4, 4.2 + dy);
    g.bezierCurveTo(18, 0.8 + dy, 26, 1.6 + dy, 26.6, hgt * 0.45 + dy);
    g.bezierCurveTo(31.6, hgt * 0.4 + dy, 32.4, hgt - 2 + dy, w - 3, hgt - 2 + dy);
    g.closePath();
  }, lin(g, 0, 0, 0, hgt, ['#ffffff', '#f2f6ff', '#c9d6ee']));
  glint(g, 9, 5 + dy, 1.0, 0.7);
}

// ---------------------------------------------------------------- blocos (emendam)
const DIRT = '#a0643b';
function dirtTile(g, seed = 3, y0 = 0) {
  g.fillStyle = lin(g, 0, y0, 0, 16, [DIRT, D(DIRT, 0.08)]); g.fillRect(0, y0, 16, 16 - y0);
  const r = rnd(seed);
  for (let i = 0; i < 6; i++) {
    const x = 1.5 + r() * 13, y = y0 + 2 + r() * (13 - y0), rr = 0.6 + r() * 0.9;
    shape(g, E(x, y, rr * 1.3, rr), i % 2 ? D(DIRT, 0.2) : L(DIRT, 0.15), 0.3);
  }
}
function brickWall(g, rows, base, mortar, rad) {
  g.fillStyle = mortar; g.fillRect(0, 0, 16, 16);
  for (const [y, h, xs] of rows) for (const [x, w] of xs) wrap((dx) => {
    shape(g, RR(x + dx + 0.35, y + 0.35, w - 0.7, h - 0.7, rad), lin(g, 0, y, 0, y + h, [L(base, 0.22), base, D(base, 0.2)]), 0.35);
    glint(g, x + dx + 1.4, y + 1.1, 0.35, 0.35);
  });
}
const BLOCKS = {
  grama(g) {
    dirtTile(g, 5, 4);
    const wave = (x) => 5.4 + Math.sin((x / 16) * TAU * 3) * 0.9;
    g.beginPath(); g.moveTo(0, 0); g.lineTo(16, 0); g.lineTo(16, wave(16));
    for (let x = 16; x >= 0; x -= 0.5) g.lineTo(x, wave(x));
    g.closePath(); g.fillStyle = lin(g, 0, 0, 0, 6.4, ['#8be86a', '#5fcf4f', '#3fa043']); g.fill();
    g.beginPath(); for (let x = 0; x <= 16; x += 0.5) x ? g.lineTo(x, wave(x)) : g.moveTo(x, wave(x)); g.strokeStyle = '#2a6e34'; g.lineWidth = 0.55; g.stroke();
    g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(0, 0.4, 16, 0.6);
    for (const x of [2.6, 8, 13.4]) curve(g, [x, 3.6], [x + 0.3, 2.4], [x + 0.9, 1.8], '#2f8f46', 0.4);
  },
  terra(g) { dirtTile(g, 9); },
  pedra(g) { brickWall(g, [[0, 8, [[0, 8], [8, 8]]], [8, 8, [[4, 8], [12, 8]]]], '#a3acbf', '#5d6578', 1.6); },
  tijolo(g) { brickWall(g, [[0, 4, [[0, 8], [8, 8]]], [4, 4, [[4, 8], [12, 8]]], [8, 4, [[0, 8], [8, 8]]], [12, 4, [[4, 8], [12, 8]]]], '#c95a44', '#5a2a26', 0.8); },
  madeira(g) {
    shape(g, RR(0.4, 0.4, 15.2, 15.2, 1.4), lin(g, 0, 0, 16, 16, ['#e0a464', '#c0824a', '#9a6232']));
    shape(g, RR(2.6, 2.6, 10.8, 10.8, 0.6), lin(g, 0, 0, 0, 16, ['#b8783f', '#a0643b']), 0.45);
    for (const x of [5.4, 8.0, 10.6]) line(g, [[x, 2.8], [x, 13.2]], 'rgba(60,30,10,.35)', 0.35);
    line(g, [[3.0, 12.8], [12.8, 3.0]], INK, 2.0); line(g, [[3.0, 12.8], [12.8, 3.0]], '#d9a066', 1.1);
    for (const [x, y] of [[1.6, 1.6], [14.4, 1.6], [1.6, 14.4], [14.4, 14.4]]) shape(g, E(x, y, 0.55, 0.55), '#e8e0d0', 0.3);
  },
  surpresa(g, a, f) {
    shape(g, RR(0.4, 0.4, 15.2, 15.2, 1.8), lin(g, 0, 0, 0, 16, f ? ['#fff0a8', '#ffd65a', '#f5a623'] : ['#ffe27a', '#f5b82e', '#d98a14']));
    for (const [x, y] of [[2.2, 2.2], [13.8, 2.2], [2.2, 13.8], [13.8, 13.8]]) shape(g, E(x, y, 0.55, 0.55), '#a8600c', 0);
    g.save(); g.font = 'bold 12px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = 1.6; g.strokeStyle = '#7a3c06'; g.lineJoin = 'round'; g.strokeText('?', 8.2, 8.9); g.fillStyle = '#ffffff'; g.fillText('?', 8.2, 8.9);
    g.restore();
    glint(g, 3.4, 2.8, 0.6, 0.7);
  },
  gelo(g) {
    shape(g, RR(0.3, 0.3, 15.4, 15.4, 1.6), lin(g, 0, 0, 16, 16, ['#e6fbff', '#a8e6fa', '#6cc4ea']), 0.5);
    g.save(); g.globalAlpha = 0.75;
    shape(g, POLY([[3, 13], [11.4, 2.4], [13, 2.4], [4.6, 13]]), '#ffffff', 0);
    shape(g, POLY([[7, 13.4], [13.4, 5.6], [13.4, 7.4], [8.4, 13.4]]), '#ffffff', 0);
    g.restore();
  },
  areia(g) {
    g.fillStyle = lin(g, 0, 0, 0, 16, ['#f4d88a', '#e9c46a', '#dcb258']); g.fillRect(0, 0, 16, 16);
    wrap((dx) => { curve(g, [1 + dx, 6], [4 + dx, 4.8], [7 + dx, 6], '#c9a04c', 0.45); curve(g, [9 + dx, 12], [12 + dx, 10.8], [15 + dx, 12], '#c9a04c', 0.45); });
    const r = rnd(4); for (let i = 0; i < 8; i++) shape(g, E(1 + r() * 14, 1 + r() * 14, 0.35, 0.35), '#c4964a', 0);
  },
  neve(g) {
    dirtTile(g, 7, 5);
    const wave = (x) => 6 + Math.sin((x / 16) * TAU * 2) * 0.9;
    g.beginPath(); g.moveTo(0, 0); g.lineTo(16, 0); for (let x = 16; x >= 0; x -= 0.5) g.lineTo(x, wave(x)); g.closePath();
    g.fillStyle = lin(g, 0, 0, 0, 7, ['#ffffff', '#eef4ff', '#c9dbf2']); g.fill();
    g.beginPath(); for (let x = 0; x <= 16; x += 0.5) x ? g.lineTo(x, wave(x)) : g.moveTo(x, wave(x)); g.strokeStyle = '#8aa8d0'; g.lineWidth = 0.5; g.stroke();
  },
  metal(g) {
    shape(g, RR(0.3, 0.3, 15.4, 15.4, 1.2), lin(g, 0, 0, 16, 16, ['#e2e8f0', '#a7b1c4', '#6f788c']), 0.5);
    shape(g, RR(3.4, 3.4, 9.2, 9.2, 0.8), lin(g, 0, 16, 16, 0, ['#e2e8f0', '#a7b1c4', '#7d869a']), 0.4);
    for (const [x, y] of [[1.9, 1.9], [14.1, 1.9], [1.9, 14.1], [14.1, 14.1]]) shape(g, E(x, y, 0.7, 0.7), vol(g, x, y, 0.7, '#9aa3b6'), 0.3);
  },
  espinhos(g) {
    shape(g, RR(0, 13, 16, 3, 0.4), lin(g, 0, 13, 0, 16, ['#9aa3b6', '#5d6880']), 0.45);
    for (let i = 0; i < 4; i++) { const x = i * 4; shape(g, POLY([[x + 0.3, 13.2], [x + 2, 5.2], [x + 3.7, 13.2]]), lin(g, x, 0, x + 4, 0, ['#ffffff', '#c9cfdc', '#7d869a']), 0.45); }
  },
  ponte(g) {
    line(g, [[0, 1.4], [16, 1.4]], '#c9a87a', 0.6);
    shape(g, RR(-0.5, 3.0, 17, 4.4, 0.6), '#7a4a26', 0);
    for (let i = 0; i < 4; i++) shape(g, RR(i * 4 + 0.3, 2.8, 3.4, 4.6, 0.8), lin(g, 0, 3, 0, 7.4, ['#e0a464', '#b07a46', '#8a5530']), 0.4);
    for (const x of [2, 10]) line(g, [[x, 1.4], [x, 3]], '#c9a87a', 0.5);
  },
  nuvem(g) { cloud(g, 32, 15, 0); },
  lava(g, a, f) {
    g.fillStyle = lin(g, 0, 0, 0, 16, ['#ff7b2e', '#e0431f', '#a82a14']); g.fillRect(0, 0, 16, 16);
    const wave = (x) => 2.6 + Math.sin((x / 16) * TAU * 2 + f * Math.PI) * 1.0;
    g.clearRect(0, 0, 16, 1.2);
    g.save(); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.moveTo(0, 0); g.lineTo(16, 0); for (let x = 16; x >= 0; x -= 0.5) g.lineTo(x, wave(x)); g.closePath(); g.fill(); g.restore();
    g.beginPath(); for (let x = 0; x <= 16; x += 0.5) x ? g.lineTo(x, wave(x) + 0.4) : g.moveTo(x, wave(x) + 0.4); g.strokeStyle = '#ffe27a'; g.lineWidth = 0.9; g.stroke();
    for (const [x, y, r] of [[4, 8 - f, 0.9], [11, 11 + f, 1.2], [8, 14, 0.6]]) shape(g, E(x, y, r, r), '#ffb347', 0.3);
  },
  agua(g, a, f) {
    g.fillStyle = lin(g, 0, 0, 0, 16, ['rgba(110,190,255,.85)', 'rgba(47,134,214,.85)', 'rgba(30,90,170,.9)']); g.fillRect(0, 0, 16, 16);
    const wave = (x) => 2.4 + Math.sin((x / 16) * TAU * 2 + f * Math.PI) * 0.8;
    g.save(); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.moveTo(0, 0); g.lineTo(16, 0); for (let x = 16; x >= 0; x -= 0.5) g.lineTo(x, wave(x)); g.closePath(); g.fill(); g.restore();
    g.beginPath(); for (let x = 0; x <= 16; x += 0.5) x ? g.lineTo(x, wave(x) + 0.3) : g.moveTo(x, wave(x) + 0.3); g.strokeStyle = 'rgba(230,248,255,.95)'; g.lineWidth = 0.7; g.stroke();
    curve(g, [3, 9 + f], [5, 8.4 + f], [7, 9 + f], 'rgba(255,255,255,.4)', 0.4);
  },
  pisoGrama(g) {
    g.fillStyle = '#5cb85c'; g.fillRect(0, 0, 16, 16);
    const r = rnd(11);
    wrap((dx, dy) => { for (const [x, y] of [[3, 3], [11, 9], [6, 13]]) for (const k of [-1, 0, 1]) curve(g, [x + dx + k * 0.8, y + dy + 1], [x + dx + k * 0.9, y + dy], [x + dx + k * 1.4, y + dy - 0.8], '#3d8f43', 0.45); }, 16, true);
    for (let i = 0; i < 6; i++) shape(g, E(r() * 16, r() * 16, 1.2, 0.8), 'rgba(140,220,120,.35)', 0);
  },
  pisoPedra(g) { brickWall(g, [[0, 8, [[0, 8], [8, 8]]], [8, 8, [[0, 8], [8, 8]]]], '#b4bccb', '#6c7486', 1.8); },
  pisoMadeira(g) {
    g.fillStyle = '#7a4a26'; g.fillRect(0, 0, 16, 16);
    [[0, 0], [4, 10], [8, 4], [12, 13]].forEach(([y, x]) => wrap((dx) => shape(g, RR(x + dx + 0.2, y + 0.2, 15.6, 3.6, 0.6), lin(g, 0, y, 0, y + 4, ['#dca46a', '#c58a4e', '#a8703c']), 0.3), 16));
  },
  parede(g) {
    brickWall(g, [[6, 5, [[0, 8], [8, 8]]], [11, 5, [[4, 8], [12, 8]]]], '#7c829a', '#4b4f63', 0.8);
    g.fillStyle = lin(g, 0, 0, 0, 6, ['#c4c9d8', '#8e94ab']); g.fillRect(0, 0, 16, 6);
    line(g, [[0, 6], [16, 6]], INK, 0.5);
  },
  caminho(g) {
    g.fillStyle = '#d6b07a'; g.fillRect(0, 0, 16, 16);
    wrap((dx, dy) => { for (const [x, y, r] of [[4, 4, 1.4], [12, 7, 1.0], [7, 12, 1.2], [14, 14, 0.7]]) shape(g, E(x + dx, y + dy, r * 1.3, r), '#c49a62', 0.3); }, 16, true);
  },
};

/** Desenhos vetoriais por chave de sprite. */
export const VEC = { ...HEROES, ...ENEMIES, ...ITEMS, ...SPACE, ...DECO, ...BLOCKS };

/** Desenha um quadro numa tela em alta resolução e devolve o PNG. */
export function renderVecFrame(key, w, h, anim, f) {
  const fn = VEC[key];
  if (!fn) return null;
  const c = document.createElement('canvas');
  c.width = Math.round(w * VS); c.height = Math.round(h * VS);
  const g = c.getContext('2d');
  g.scale(VS, VS);
  fn(g, anim, f);
  return c.toDataURL('image/png');
}
