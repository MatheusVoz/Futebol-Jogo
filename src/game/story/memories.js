// =============================================================================
// story/memories.js — As 10 memórias da criança (Livro de Memórias).
//
// registerMemory(id, { title, world, text: [linhas de narração], scene(ctx, w, h, t) })
// Cada memória é uma FOTO POLAROIDE animada (220×130 px de projeto: foto 212×110 +
// moldura com legenda manuscrita). Pipeline:
//   • build(): cenário + personagens desenhados UMA vez num PixelCanvas (contorno seletivo),
//     depois uma passada de luz (ambiente + luzes pontuais quantizadas com pontilhado Bayer);
//   • anim(): só o que se mexe (respiração, piscadas, brilho de abajur, chuva, bolhas,
//     poeirinha na luz, notas, linha dourada) — barato, fillRect/drawImage;
//   • a polaroide (papel, fita adesiva, vinheta, grão) é cacheada por tamanho.
// Desenha em 1:1 (corta poucos px da foto se o espaço for um pouco menor) ou reduz suave.
// Rostos fixos em ASCII (mesmo desenho em todas as memórias): Lia (7 anos, castanho,
// marias-chiquinhas com laços rosa), Vó Celeste (cachos brancos, coque com agulha,
// óculos dourados, cardigã roxo), a mãe, Lia bebê; Tico é a pelúcia turquesa com
// espinhos amarelos, remendos do cobertor e costura dourada.
// =============================================================================
import { PixelCanvas, createCanvas } from '../../engine/pixel.js';
import font from '../../engine/font.js';
import { registerMemory } from '../registry.js';

const DW = 220, DH = 130;          // polaroid inteira (espaço de projeto)
const PW = 212, PH = 110;          // a foto em si
const R = Math.round;
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const bay = (x, y) => (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
const hh = (i) => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };

// ------------------------------------------------------------------ cor
const rgbCache = new Map();
function rgb(c) {
  let v = rgbCache.get(c);
  if (v) return v;
  let s = c.slice(1);
  if (s.length <= 4) s = s.split('').map((k) => k + k).join('');
  v = [parseInt(s.slice(0, 2), 16), parseInt(s.slice(2, 4), 16), parseInt(s.slice(4, 6), 16), s.length >= 8 ? parseInt(s.slice(6, 8), 16) : 255];
  rgbCache.set(c, v);
  return v;
}
const h2 = (n) => Math.max(0, Math.min(255, R(n))).toString(16).padStart(2, '0');
const toHex = (r, g, b, a) => '#' + h2(r) + h2(g) + h2(b) + (a === undefined || a >= 255 ? '' : h2(a));
function mix(a, b, t) { const A = rgb(a), B = rgb(b); return toHex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t); }
const alpha = (c, a) => c.slice(0, 7) + h2(a * 255);
const u32 = (r, g, b, a = 255) => ((a << 24) | (b << 16) | (g << 8) | r) >>> 0;
const fromU32 = (v) => toHex(v & 255, (v >>> 8) & 255, (v >>> 16) & 255);

// ------------------------------------------------------------------ canvas
const newPC = (w = PW, h = PH) => new PixelCanvas(w, h);
const canvasOf = (pc) => { pc.flush(); return pc.canvas; };
/** Sombreado esférico de 4 tons (luz de cima/esquerda). */
function ball(pc, cx, cy, rx, ry, t) {
  pc.ellipse(cx, cy, rx, ry, t[0]);
  pc.ellipse(cx - rx * 0.12, cy - ry * 0.12, rx * 0.86, ry * 0.84, t[1]);
  if (t[2]) pc.ellipse(cx - rx * 0.32, cy - ry * 0.34, rx * 0.46, ry * 0.42, t[2]);
  if (t[3] && rx > 3) pc.px(R(cx - rx * 0.46), R(cy - ry * 0.56), t[3]);
}
/** Contorno seletivo: cada pixel de borda vira uma versão escura da cor vizinha. */
function soutline(pc, o = {}) {
  const { w, h } = pc, src = pc.buf.slice(), k = o.k ?? 0.36, tint = rgb(o.tint || '#1c0c1a');
  const op = (x, y) => x >= 0 && y >= 0 && x < w && y < h && (src[y * w + x] >>> 24) > 100;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (op(x, y)) continue;
    let n = 0;
    if (op(x, y - 1)) n = src[(y - 1) * w + x]; else if (op(x - 1, y)) n = src[y * w + x - 1];
    else if (op(x + 1, y)) n = src[y * w + x + 1]; else if (op(x, y + 1)) n = src[(y + 1) * w + x];
    if (!n) continue;
    const r = (n & 255) * k + tint[0] * (1 - k) * 0.9, g = ((n >>> 8) & 255) * k + tint[1] * (1 - k) * 0.9, b = ((n >>> 16) & 255) * k + tint[2] * (1 - k) * 0.9;
    pc.buf[y * w + x] = u32(R(r), R(g), R(b));
  }
  return pc;
}
function layer(fn, o = {}) {
  const pc = newPC(o.w, o.h);
  fn(pc);
  if (o.outline !== false) soutline(pc, o);
  return pc;
}
/** Pinta ASCII: pal = {char: cor}. */
function art(pc, rows, pal, x, y, flip = false) {
  for (let j = 0; j < rows.length; j++) {
    const row = rows[j], n = row.length;
    for (let i = 0; i < n; i++) { const c = pal[row[i]]; if (c) pc.px(x + (flip ? n - 1 - i : i), y + j, c); }
  }
}
/** Luz: multiplica cada pixel por ambiente + luzes pontuais (quantizadas com pontilhado). */
function makeLight(cfg) {
  const amb = cfg.amb || [1, 1, 1], lights = cfg.lights || [], S = cfg.steps || 5, grad = cfg.grad;
  return (pc) => {
    const { w, h, buf } = pc;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x, v = buf[i], a = v >>> 24;
      if (!a) continue;
      let lr = amb[0], lg = amb[1], lb = amb[2];
      if (grad) { const g = grad(x, y); lr *= g; lg *= g; lb *= g; }
      const th = bay(x, y);
      for (const L of lights) {
        const dx = (x - L.x) / (L.rx || L.r), dy = (y - L.y) / (L.ry || L.r);
        const d2 = dx * dx + dy * dy;
        if (d2 >= 1) continue;
        const d = Math.sqrt(d2);
        let f = (1 - d) * (1 - d) * (L.i ?? 1);
        f = Math.floor(f * S + th) / S;
        if (f <= 0) continue;
        lr += L.c[0] * f; lg += L.c[1] * f; lb += L.c[2] * f;
      }
      buf[i] = u32(Math.min(255, R((v & 255) * lr)), Math.min(255, R(((v >>> 8) & 255) * lg)), Math.min(255, R(((v >>> 16) & 255) * lb)), a);
    }
    return pc;
  };
}
/** Gradiente vertical pontilhado. */
function vgrad(pc, x, y, w, h, cols) { pc.vgradient(x, y, w, h, cols); }
/** Gradiente radial pontilhado (pc, cx, cy, r, [cores do centro para fora]). */
function rgrad(pc, x0, y0, w, h, cx, cy, rx, ry, cols) {
  const n = cols.length - 1;
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
    const d = Math.min(0.9999, Math.hypot((x - cx) / rx, (y - cy) / ry)) * n;
    const k = Math.floor(d), f = d - k;
    pc.px(x, y, f > bay(x, y) ? cols[Math.min(n, k + 1)] : cols[k]);
  }
}

// ------------------------------------------------------------------ paletas
const SK = { d: '#c47c70', b: '#eaa892', c: '#ffd5bc', l: '#fff0e2', p: '#ff9aa8' };
const LH = { 1: '#2e1610', 2: '#4c2818', 3: '#6e3c24', 4: '#93593a', 5: '#b97c58' };   // Lia
const MH = { 1: '#2a140e', 2: '#462416', 3: '#633420', 4: '#874c30', 5: '#a86a48' };   // mãe
const CH = { 1: '#141018', 2: '#241c24', 3: '#3a2e36', 4: '#54444c', 5: '#6e5a60' };   // Celeste menina
const VH = { 1: '#8c86a8', 2: '#b0aac8', 3: '#d4d0e4', 4: '#eeecf6', 5: '#ffffff' };  // vó
const CARD = ['#46286e', '#62408e', '#8460b2', '#a888d4'];
const WOOD = ['#4a2a1a', '#6a4028', '#8a5a38', '#ac7a50', '#c89868'];
const TC = { s: '#1f8580', b: '#36b7b0', l: '#6edbd3', h: '#b8f4ee', belly: '#d4faf0', sp: '#ffd23f', spd: '#d89a1c', eye: '#140a18' };
const QUILT = ['#3fc7c0', '#ffd23f', '#ff8a3c', '#4a7fe0', '#ff9ab0'];

// ------------------------------------------------------------------ rostos
// Lia: 18×19, franja em mechas, maria-chiquinha atrás (desenhada à parte).
const LIA_HEAD = [
  '......122221......',
  '....1123344321....',
  '...123344443321...',
  '..12344554433221..',
  '.1234455443333221.',
  '.1234444333333221.',
  '123343333333332221',
  '123332333323332221',
  '12332c3333333c3221',
  '1233cc3c33c3c3cc21',
  '123cccccccccccb221',
  '12cccccccccccccb21',
  '12cccccccccccccb21',
  '12cccccccccccccb21',
  '12cccccccccccccb21',
  '.1bcccccccccccbb1.',
  '..bbccccccccccbb..',
  '...bbbccccccbbb...',
  '.....bbbbbbbb.....',
];
const VO_HEAD = [
  '....1223333221....',
  '..12233444433221..',
  '.1233444554443321.',
  '123344455444433321',
  '12344cccccccc44321',
  '1234cccccccccc4321',
  '123cccccccccccc321',
  '123cccccccccccc321',
  '12cccccccccccccb21',
  '12cccccccccccccb21',
  '12cccccccccccccb21',
  '.2cccccccccccccb2.',
  '.1bccccccccccccb1.',
  '..bccccccccccccb..',
  '..bbcccccccccbbb..',
  '...bbbccccccbbb...',
  '.....bbbbbbbb.....',
];
const MOM_HEAD = [
  '.....12222221.....',
  '...112334433221...',
  '..12334454333221..',
  '.1233445543333221.',
  '.1234455433333221.',
  '123344433333332221',
  '123433333333c33221',
  '12333333333cccc221',
  '1233333333cccccc21',
  '12333333cccccccc21',
  '12333ccccccccccc21',
  '123ccccccccccccc21',
  '12cccccccccccccb21',
  '12cccccccccccccb21',
  '12cccccccccccccb21',
  '12bccccccccccccb21',
  '121bccccccccccb121',
  '1222bbccccccbb2221',
  '12221bbbbbbbb12221',
  '1221..........1221',
  '.11............11.',
];
const BABY_HEAD = [
  '......43......',
  '....bcc3cb....',
  '..bccccccccb..',
  '.bccdcccccccb.',
  '.bcdccccccccb.',
  'bccccccccccccb',
  'bccccccccccccb',
  'bccccccccccccb',
  'bccccccccccccb',
  'bccccccccccccb',
  '.bcccccccccbb.',
  '..bbccccccbb..',
  '....bbbbbb....',
];
const INK = '#26121e', IRIS = '#6a3826', LIP = '#b0485a', MOUTH = '#5a1a2a', TONGUE = '#ee6a80', TEAR = '#9ad8ff';

/** Olhos 2 px de largura. kind: open | happy | closed | sad | shut | down | wide | look */
function eye(pc, x, y, kind, side, o = {}) {   // (x,y) canto sup. esq. do olho; side -1 esq, +1 dir
  const oc = side < 0 ? x - 1 : x + 2;          // canto externo
  const tall = o.tall ?? 3;
  switch (kind) {
    case 'happy': pc.px(x - 0, y + 1, INK); pc.px(x + 1, y + 1, INK); pc.px(side < 0 ? x - 1 : x + 2, y + 2, INK); pc.px(side < 0 ? x + 2 : x - 1, y + 2, INK); break;
    case 'closed': pc.hline(x, y + 2, 2, INK); pc.px(oc, y + 1, INK); break;
    case 'shut': pc.px(side < 0 ? x : x + 1, y + 1, INK); pc.px(side < 0 ? x + 1 : x, y + 2, INK); pc.px(side < 0 ? x : x + 1, y + 3, INK); break;
    case 'down': pc.hline(x, y + 1, 2, INK); pc.px(oc, y + 1, INK); pc.hline(x, y + 2, 2, IRIS); break;
    default: {
      if (tall >= 3) {
        pc.hline(x, y, 2, INK); pc.px(oc, y, INK);
        pc.px(x, y + 1, INK); pc.px(x + 1, y + 1, INK);
        pc.hline(x, y + 2, 2, IRIS);
        const hx = kind === 'look' ? (side < 0 ? x + 1 : x + 1) : x;
        pc.px(hx, y + 1, '#ffffff');
        if (kind === 'wide') { pc.px(side < 0 ? x + 2 : x - 1, y + 1, '#fff8f0'); pc.px(side < 0 ? x + 2 : x - 1, y + 2, '#fff8f0'); }
      } else {
        pc.hline(x, y, 2, INK); pc.px(oc, y, INK); pc.px(x, y + 1, IRIS); pc.px(x + 1, y + 1, INK);
        if (!o.noHi) pc.px(x, y, '#5a3a40');
      }
    }
  }
  if (kind === 'sad' || kind === 'wide') { pc.px(side < 0 ? x + 1 : x, y - 2, o.brow || LH[2]); pc.px(side < 0 ? x : x + 1, y - 2, o.brow || LH[2]); pc.px(side < 0 ? x + 2 : x - 1, y - 3, o.brow || LH[2]); }
}
function mouth(pc, cx, y, kind) {   // cx = pixel esquerdo do par central
  switch (kind) {
    case 'smile': pc.px(cx - 1, y - 1, LIP); pc.px(cx, y, LIP); pc.px(cx + 1, y, LIP); pc.px(cx + 2, y - 1, LIP); break;
    case 'grin': pc.hline(cx - 1, y - 1, 4, MOUTH); pc.hline(cx, y, 2, TONGUE); pc.px(cx - 1, y - 1, LIP); pc.px(cx + 2, y - 1, LIP); break;
    case 'laugh': pc.hline(cx - 1, y - 1, 4, MOUTH); pc.hline(cx - 1, y, 4, MOUTH); pc.hline(cx, y + 1, 2, MOUTH); pc.hline(cx, y, 2, TONGUE); pc.hline(cx - 1, y - 1, 4, '#fff6f0'); break;
    case 'roar': pc.rect(cx - 1, y - 1, 4, 3, MOUTH); pc.hline(cx, y + 1, 2, TONGUE); pc.hline(cx - 1, y - 1, 4, '#fff6f0'); pc.px(cx - 2, y, MOUTH); pc.px(cx + 3, y, MOUTH); break;
    case 'o': pc.rect(cx, y - 1, 2, 2, MOUTH); break;
    case 'sing': pc.rect(cx, y - 1, 2, 2, MOUTH); pc.px(cx, y, TONGUE); pc.px(cx - 1, y - 1, LIP); break;
    case 'sad': pc.px(cx - 1, y, LIP); pc.px(cx, y - 1, LIP); pc.px(cx + 1, y - 1, LIP); pc.px(cx + 2, y, LIP); break;
    case 'wobble': pc.px(cx - 1, y, LIP); pc.px(cx, y - 1, LIP); pc.px(cx + 1, y, LIP); pc.px(cx + 2, y - 1, LIP); break;
    case 'cry': pc.hline(cx - 1, y - 1, 4, MOUTH); pc.hline(cx - 1, y, 4, MOUTH); pc.px(cx - 1, y - 1, LIP); pc.px(cx + 2, y - 1, LIP); pc.hline(cx, y, 2, '#8a2a3a'); break;
    case 'flat': pc.hline(cx, y, 2, LIP); break;
    default: pc.hline(cx, y, 2, LIP);
  }
}
function skinPal(extra) { return { b: SK.b, c: SK.c, d: SK.l, p: SK.p, ...extra }; }

/**
 * Cabeça da Lia. (x,y) = canto sup. esq. do bloco 18×19. Retorna info dos olhos (para piscar).
 * o: { eyes, mouth, tails(true), bows(true), hair(LH), blush(true), tear, look:-1|0|1 }
 */
function liaHead(pc, x, y, o = {}) {
  const H = o.hair || LH;
  if (o.tails !== false) for (const s of [-1, 1]) {
    const tx = s < 0 ? x - 2 : x + 19, ty = y + 9;
    ball(pc, tx, ty, 3.2, 4.6, [H[2], H[3], H[4], H[5]]);
    pc.px(tx + (s < 0 ? 1 : -1), ty + 4, H[3]); pc.px(tx, ty + 5, H[2]);
    if (o.bows !== false) bow(pc, s < 0 ? x + 1 : x + 16, y + 5, s);
  }
  art(pc, LIA_HEAD, { ...H, ...skinPal() }, x, y, o.flip);
  if (o.bows !== false && o.tails !== false) for (const s of [-1, 1]) bow(pc, s < 0 ? x + 0 : x + 17, y + 6, s);
  // bochechas
  if (o.blush !== false) for (const bx of [x + 3, x + 13]) { pc.px(bx, y + 14, SK.p); pc.px(bx + 1, y + 14, SK.p); pc.px(bx, y + 15, mix(SK.p, SK.c, 0.5)); }
  pc.px(x + 4, y + 11, SK.l);
  const lx = x + 4 + (o.look || 0), rx = x + 12 + (o.look || 0), ey = y + 11;
  const ek = o.eyes || 'open';
  eye(pc, lx, ey, ek, -1); eye(pc, rx, ey, ek, 1);
  mouth(pc, x + 8 + (o.look || 0) * 0, y + 16, o.mouth || 'smile');
  if (o.tear) { pc.px(lx, ey + 3, TEAR); pc.px(lx, ey + 4, '#c8ecff'); pc.px(rx + 1, ey + 3, TEAR); pc.px(rx + 1, ey + 4, TEAR); pc.px(rx + 1, ey + 5, '#c8ecff'); }
  return { eyes: [[lx, ey], [rx, ey]], h: 3, lid: SK.c };
}
function bow(pc, x, y, s = 1) {
  const C = ['#9a2058', '#e0508e', '#ff86b8', '#ffc0dc'];
  pc.poly([[x, y], [x - 3, y - 2], [x - 3, y + 2]], C[1]); pc.px(x - 2, y - 1, C[2]);
  pc.poly([[x, y], [x + 3, y - 2], [x + 3, y + 2]], C[1]); pc.px(x + 2, y - 1, C[3]);
  pc.px(x, y, C[0]); pc.px(x, y + 1, C[0]); pc.px(x - 1, y + 2, C[1]); pc.px(x + 1, y + 2, C[1]);
}
/** Vó Celeste: coque, cachos brancos, óculos dourados redondos, brincos de pérola. (x,y) = topo do rosto (coque acima). */
function voHead(pc, x, y, o = {}) {
  // coque com agulha dourada
  pc.line(x + 15, y - 4, x + 10, y - 1, '#c8ccd8'); pc.px(x + 15, y - 4, '#ffe27a'); pc.px(x + 16, y - 5, '#ffd23f');
  ball(pc, x + 11, y - 1, 3.6, 2.8, [VH[2], VH[3], VH[4], VH[5]]);
  // cachinhos (silhueta fofa e arredondada)
  for (const [cx, cy, r] of [[x + 2, y + 3, 2.6], [x + 0.5, y + 7, 2.6], [x + 1, y + 10.5, 2.2], [x + 16, y + 3, 2.6], [x + 17.5, y + 7, 2.6], [x + 17, y + 10.5, 2.2], [x + 5, y + 0.5, 2.6], [x + 13, y + 0.5, 2.6], [x + 9, y - 0.5, 2.6]]) ball(pc, cx, cy, r, r * 0.9, [VH[2], VH[3], VH[4]]);
  art(pc, VO_HEAD, { ...VH, ...skinPal() }, x, y);
  // rugas suaves e nariz
  pc.px(x + 8, y + 12, SK.b); pc.px(x + 9, y + 12, SK.b); pc.px(x + 9, y + 11, SK.b);
  pc.px(x + 5, y + 13, SK.b); pc.px(x + 12, y + 13, SK.b);
  for (const bx of [x + 3, x + 13]) { pc.px(bx, y + 12, SK.p); pc.px(bx + 1, y + 12, mix(SK.p, SK.c, 0.4)); }
  // sobrancelhas
  for (const s of [-1, 1]) { const bx = s < 0 ? x + 3 : x + 11; pc.hline(bx, y + 5, 4, VH[1]); pc.px(s < 0 ? bx : bx + 3, y + 6, VH[1]); }
  const ek = o.eyes || 'open', lx = x + 4 + (o.look || 0), rx = x + 12 + (o.look || 0), ey = y + 8;
  if (ek === 'open' || ek === 'look' || ek === 'down') { eye(pc, lx, ey + (ek === 'down' ? 0 : 0), ek === 'down' ? 'down' : 'open', -1, { tall: 2 }); eye(pc, rx, ey, ek === 'down' ? 'down' : 'open', 1, { tall: 2 }); }
  else if (ek === 'happy') { eye(pc, lx, ey - 1, 'happy', -1); eye(pc, rx, ey - 1, 'happy', 1); }
  else { pc.hline(lx, ey + 1, 2, INK); pc.px(lx - 1, ey, INK); pc.hline(rx, ey + 1, 2, INK); pc.px(rx + 2, ey, INK); }
  // óculos
  const G = '#b88628', GL = '#ffe9a0';
  for (const gx of [x + 2, x + 10]) {
    pc.hline(gx + 1, y + 6, 4, G); pc.hline(gx + 1, y + 11, 4, G); pc.vline(gx, y + 7, 4, G); pc.vline(gx + 5, y + 7, 4, G);
    pc.px(gx + 1, y + 7, '#ffffff70'); pc.px(gx + 4, y + 10, '#ffffff30');
  }
  pc.hline(x + 8, y + 8, 2, G); pc.px(x + 1, y + 8, G); pc.px(x + 16, y + 8, G); pc.px(x + 3, y + 6, GL);
  mouth(pc, x + 8, y + 14, o.mouth || 'smile');
  pc.px(x + 1, y + 13, '#fffaf4'); pc.px(x + 16, y + 13, '#e8e0ec');   // pérolas
  return { eyes: [[lx, ey], [rx, ey]], h: 2, lid: SK.c };
}
function momHead(pc, x, y, o = {}) {
  art(pc, MOM_HEAD, { ...MH, ...skinPal() }, x, y);
  for (const bx of [x + 3, x + 13]) { pc.px(bx, y + 15, SK.p); pc.px(bx + 1, y + 15, mix(SK.p, SK.c, 0.4)); }
  const ek = o.eyes || 'open', lx = x + 4, rx = x + 12, ey = y + 12;
  if (ek === 'happy') { eye(pc, lx, ey - 1, 'happy', -1); eye(pc, rx, ey - 1, 'happy', 1); }
  else if (ek === 'down') { eye(pc, lx, ey, 'down', -1); eye(pc, rx, ey, 'down', 1); }
  else { eye(pc, lx, ey, 'open', -1, { tall: 2 }); eye(pc, rx, ey, 'open', 1, { tall: 2 }); }
  pc.px(lx - 1, ey - 1, INK); pc.px(rx + 2, ey - 1, INK);
  pc.px(x + 9, y + 14, SK.b);
  mouth(pc, x + 8, y + 17, o.mouth || 'smile');
  return { eyes: [[lx, ey], [rx, ey]], h: 2, lid: SK.c };
}
function babyHead(pc, x, y, o = {}) {
  art(pc, BABY_HEAD, { ...LH, ...skinPal() }, x, y);
  for (const bx of [x + 2, x + 10]) { pc.px(bx, y + 8, SK.p); pc.px(bx + 1, y + 8, SK.p); }
  if (o.eyes === 'open') { pc.rect(x + 4, y + 6, 2, 2, INK); pc.px(x + 4, y + 6, '#ffffff'); pc.rect(x + 8, y + 6, 2, 2, INK); pc.px(x + 8, y + 6, '#ffffff'); }
  else { for (const ex of [x + 3, x + 8]) { pc.px(ex, y + 7, INK); pc.hline(ex + 1, y + 6, 1, INK); pc.px(ex + 2, y + 7, INK); } }
  if (o.mouth === 'laugh') { pc.rect(x + 6, y + 9, 2, 2, MOUTH); pc.px(x + 6, y + 10, TONGUE); } else { pc.px(x + 6, y + 9, LIP); pc.px(x + 7, y + 9, LIP); }
}

// ------------------------------------------------------------------ Tico (pelúcia)
/**
 * Tico sentado, olhando à direita. k = escala. o: { eyes:'open'|'closed'|'happy', mouth:'smile'|'roar', glow, flip }
 * Retorna PixelCanvas (sem contorno: o contorno vem de quem compõe).
 */
function ticoPC(k = 1, o = {}) {
  const W = R(34 * k), H = R(30 * k), pc = newPC(W, H), K = (v) => v * k;
  const T4 = [TC.s, TC.b, TC.l, TC.h];
  // rabo
  for (let i = 0; i <= 10; i++) { const u = i / 10; const x = K(12 - u * 10), y = K(22 - Math.sin(u * 2.4) * 4 + u * 2); pc.circle(x, y, K(3.4 - u * 2.2), i < 9 ? TC.b : TC.l); }
  for (let i = 0; i <= 10; i++) { const u = i / 10; const x = K(12 - u * 10), y = K(22 - Math.sin(u * 2.4) * 4 + u * 2); pc.px(R(x), R(y + K(3.2 - u * 2.2)) - 1, TC.s); }
  // pé de trás
  ball(pc, K(10), K(26.5), K(4.2), K(2.6), T4);
  // corpo e barriga
  ball(pc, K(15), K(19.5), K(8.4), K(7.6), T4);
  pc.ellipse(K(17.5), K(21), K(4.6), K(5.2), TC.belly); pc.ellipse(K(16.8), K(20), K(3), K(3.4), '#ecfffa');
  for (let yy = K(17); yy < K(25.5); yy += 2) pc.px(R(K(17.5)), R(yy), '#e8b830');   // costura dourada
  // remendos de cobertor
  pc.rect(R(K(8)), R(K(15)), R(K(5)), R(K(4)), '#ff8a3c'); pc.hline(R(K(8)), R(K(15)), R(K(5)), '#ffb070');
  for (let i = 0; i < R(K(5)); i += 2) { pc.px(R(K(8)) + i, R(K(15)) - 1, '#ffe27a'); pc.px(R(K(8)) + i, R(K(19)), '#ffe27a'); }
  // pé da frente
  ball(pc, K(21), K(27), K(4.2), K(2.4), T4); pc.px(R(K(23)), R(K(27)), TC.s); pc.px(R(K(24.5)), R(K(27)), TC.s);
  // pescoço e cabeça
  ball(pc, K(21), K(13), K(4.6), K(5), T4);
  ball(pc, K(23), K(8.5), K(7.2), K(6.4), T4);
  ball(pc, K(28.2), K(10.4), K(4.6), K(4), [TC.b, TC.l, TC.h]);
  pc.rect(R(K(3)), R(K(19)), R(K(3)), R(K(3)), '#4a7fe0'); pc.px(R(K(3)), R(K(19)), '#8ab0ff');
  // bracinho
  pc.thickLine(K(20), K(17), K(23.5), K(20), K(1.6), TC.b); pc.px(R(K(23.5)), R(K(20)) + 1, TC.s); pc.px(R(K(20.4)), R(K(16.4)), TC.l);
  // espinhos (costas)
  const SP = [[20, 2.2], [16.6, 3.6], [14.4, 8.4], [11.6, 12.6], [8, 14.8], [4.8, 17.4]];
  SP.forEach(([sx, sy], i) => {
    const s = K(i < 2 ? 1.7 : 1.9);
    pc.poly([[K(sx) - s, K(sy) + s * 0.7], [K(sx) + s * 0.3, K(sy) - s * 1.1], [K(sx) + s, K(sy) + s * 0.9]], TC.sp);
    pc.px(R(K(sx) + s * 0.2), R(K(sy) + s * 0.4), TC.spd);
  });
  // rosto
  const ex = R(K(25)), ey = R(K(6.4));
  if (o.eyes === 'closed') { pc.hline(ex, ey + R(K(2)), R(K(2.6)), TC.eye); pc.px(ex - 1, ey + R(K(1.4)), TC.eye); }
  else if (o.eyes === 'happy') { pc.px(ex, ey + 2, TC.eye); pc.hline(ex + 1, ey + 1, R(K(1.6)), TC.eye); pc.px(ex + 1 + R(K(1.6)), ey + 2, TC.eye); }
  else {
    pc.rect(ex, ey, R(K(2.6)), R(K(3.4)), TC.eye); pc.px(ex, ey, '#ffffff'); if (k >= 1.2) pc.px(ex + 1, ey, '#ffffff');
    pc.px(ex + R(K(2.6)) - 1, ey + R(K(3.4)) - 1, '#3a4a6a');
  }
  pc.px(R(K(30.5)), R(K(8.6)), TC.s);                              // narina
  pc.px(ex - 1, ey + R(K(4.4)), '#ff9ab0'); pc.px(ex, ey + R(K(4.4)), '#ff9ab0');
  if (o.mouth === 'roar') {
    pc.ellipse(K(29.4), K(13), K(2.6), K(2), '#5a1a2a'); pc.px(R(K(29)), R(K(13.6)), '#ee6a80');
    pc.px(R(K(28)), R(K(11.4)), '#ffffff'); pc.px(R(K(30.6)), R(K(11.4)), '#ffffff');
  } else { const my = R(K(12.4)); pc.px(R(K(27)), my, '#1b4a50'); pc.hline(R(K(28)), my + 1, R(K(2)), '#1b4a50'); pc.px(R(K(30)) + 1, my, '#1b4a50'); }
  if (o.flip) { const f = newPC(W, H); f.blit(pc, 0, 0, { flipX: true }); return f; }
  return pc;
}
/** Pontos da costura dourada do Tico (para o brilho). */
function ticoSeams(k = 1, flip = false) {
  const W = R(34 * k), pts = [];
  for (let yy = 17; yy < 25.5; yy += 2) pts.push([17.5 * k, yy * k]);
  for (let i = 0; i < 5; i += 2) { pts.push([(8 + i) * k, 14 * k]); pts.push([(8 + i) * k, 19.4 * k]); }
  return pts.map(([x, y]) => [flip ? W - 1 - R(x) : R(x), R(y)]);
}

// ------------------------------------------------------------------ moldura polaroide
const frameCache = new Map();
function polaroid(fw, fh) {
  const key = fw + 'x' + fh;
  let f = frameCache.get(key);
  if (f) return f;
  const back = newPC(fw, fh), front = newPC(fw, fh);
  const pw = fw - 8, ph = fh - 20;
  for (let y = 0; y < fh; y++) for (let x = 0; x < fw; x++) {
    const e = Math.min(x, y, fw - 1 - x, fh - 1 - y);
    let c = '#f5efe0';
    const g = hh(x * 3.7 + y * 91.3);
    if (g < 0.06) c = '#ebe3d0'; else if (g > 0.97) c = '#fffaf0';
    if (e < 3 && bay(x, y) < (3 - e) / 5) c = '#e4d8bc';
    back.px(x, y, c);
  }
  back.strokeRect(0, 0, fw, fh, '#c8b894');
  // envelhecimento: manchinhas
  for (let i = 0; i < 6; i++) { const x = R(hh(i + 3) * fw), y = fh - 12 + R(hh(i + 9) * 9); back.px(x, y, '#e2d6b8'); }
  // janela da foto: sombra interna e brilho
  front.hline(4, 3, pw, '#b8a888'); front.vline(3, 4, ph, '#b8a888');
  front.hline(4, 4 + ph, pw, '#fffcf4'); front.vline(4 + pw, 4, ph, '#fffcf4');
  // vinheta da foto
  for (let y = 0; y < ph; y++) for (let x = 0; x < pw; x++) {
    const nx = (x + 0.5 - pw / 2) / (pw / 2), ny = (y + 0.5 - ph / 2) / (ph / 2);
    const d = Math.sqrt(nx * nx * 0.75 + ny * ny * 0.9);
    const v = Math.max(0, (d - 0.7) / 0.42);
    const lv = Math.floor(v * 4 + bay(x, y) * 0.99) / 4;
    if (lv > 0) front.px(4 + x, 4 + y, '#2a140c' + h2(Math.min(1, lv) * 95));
    const g = hh(x * 5.1 + y * 77.7);
    if (g < 0.012) front.px(4 + x, 4 + y, '#fff6e030'); else if (g > 0.99) front.px(4 + x, 4 + y, '#20100820');
  }
  // fitas adesivas nos cantos de cima
  const tape = (cx, cy, dir) => {
    const pts = [];
    for (let i = -9; i <= 9; i++) for (let j = -3; j <= 3; j++) pts.push([R(cx + i * 0.8 + j * 0.6 * dir), R(cy + i * 0.6 * dir * -1 + j * 0.8)]);
    const seen = new Set();
    for (const [x, y] of pts) { const k = x + ',' + y; if (seen.has(k)) continue; seen.add(k); front.px(x, y, (hh(x * 1.3 + y * 7.1) < 0.15) ? '#fff8dcb0' : '#efe4bc98'); }
  };
  tape(8, 6, 1); tape(fw - 9, 6, -1);
  f = { back: canvasOf(back), front: canvasOf(front), pw, ph };
  frameCache.set(key, f);
  return f;
}
/** Legenda manuscrita (tinta azul, letras levemente tremidas). */
function handwrite(ctx, text, cx, y, color = '#2c3f8c') {
  const chars = [...text];
  const ws = chars.map((ch) => (ch === ' ' ? 3 : font.measure(ch) + 1));
  const total = ws.reduce((a, b) => a + b, 0) - 1;
  let x = R(cx - total / 2);
  chars.forEach((ch, i) => {
    if (ch !== ' ') {
      const dy = hh(i * 3.3 + text.length) > 0.78 ? 1 : 0;
      font.draw(ctx, ch, x, y + dy, { color });
    }
    x += ws[i];
  });
  return total;
}

// ------------------------------------------------------------------ animação barata
const glowCache = new Map();
function glowImg(r, color) {
  const k = r + color;
  let c = glowCache.get(k);
  if (c) return c;
  const pc = newPC(r * 2 + 1, r * 2 + 1);
  for (let y = 0; y <= r * 2; y++) for (let x = 0; x <= r * 2; x++) {
    const d = Math.hypot(x - r, y - r) / r;
    if (d >= 1) continue;
    const lv = Math.floor((1 - d) * (1 - d) * 4 + bay(x, y) * 0.9) / 4;
    if (lv > 0) pc.px(x, y, color + Math.min(255, R(lv * 200)).toString(16).padStart(2, '0'));
  }
  c = canvasOf(pc); glowCache.set(k, c);
  return c;
}
function glow(ctx, x, y, r, color, a) {
  const pa = ctx.globalAlpha, op = ctx.globalCompositeOperation;
  ctx.globalAlpha = pa * Math.max(0, Math.min(1, a)); ctx.globalCompositeOperation = 'lighter';
  ctx.drawImage(glowImg(r, color), R(x - r), R(y - r));
  ctx.globalAlpha = pa; ctx.globalCompositeOperation = op;
}
function dot(ctx, x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(R(x), R(y), w, h); }
function sparkle(ctx, x, y, s, c = '#fff6c0') {
  dot(ctx, x, y, 1, 1, '#ffffff');
  if (s > 0.3) { dot(ctx, x - 1, y, 1, 1, c); dot(ctx, x + 1, y, 1, 1, c); dot(ctx, x, y - 1, 1, 1, c); dot(ctx, x, y + 1, 1, 1, c); }
  if (s > 0.8) { dot(ctx, x - 2, y, 1, 1, c + '80'); dot(ctx, x + 2, y, 1, 1, c + '80'); dot(ctx, x, y - 2, 1, 1, c + '80'); dot(ctx, x, y + 2, 1, 1, c + '80'); }
}
/** Poeirinha flutuando num feixe de luz (x,y,w,h). */
function motes(ctx, t, x, y, w, h, n, c = '#fff4d0', seed = 0) {
  for (let i = 0; i < n; i++) {
    const k = i + seed * 31;
    const px = x + ((hh(k) * w + Math.sin(t * 0.4 + k) * 6 + t * (1 + hh(k + 2) * 2)) % w);
    const py = y + ((hh(k + 7) * h + Math.sin(t * 0.6 + k * 2) * 4 - t * (0.6 + hh(k + 5))) % h + h) % h;
    const a = 0.35 + 0.65 * Math.max(0, Math.sin(t * (0.8 + hh(k + 3)) + k));
    ctx.globalAlpha = a; dot(ctx, px, py, 1, 1, c);
  }
  ctx.globalAlpha = 1;
}
function rain(ctx, x, y, w, h, t, n, c, speed = 90, len = 3, slant = 0) {
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); ctx.fillStyle = c;
  for (let i = 0; i < n; i++) {
    const yy = (hh(i) * h + t * speed * (0.8 + hh(i + 9) * 0.4)) % (h + len);
    const xx = ((hh(i + 3) * w + yy * slant) % w + w) % w;
    ctx.fillRect(R(x + xx), R(y + yy - len), 1, len);
  }
  ctx.restore();
}
function note(ctx, x, y, two, c = '#ffe8a0', o = '#3a2a50') {
  for (const [col, d] of [[o, 1], [c, 0]]) {
    ctx.fillStyle = col;
    ctx.fillRect(x + d, y + 5 + d, 3, 2); ctx.fillRect(x + 2 + d, y + d, 1, 6);
    if (two) { ctx.fillRect(x + 5 + d, y + 4 + d, 3, 2); ctx.fillRect(x + 7 + d, y - 1 + d, 1, 6); ctx.fillRect(x + 2 + d, y + d, 6, 1); }
    else { ctx.fillRect(x + 3 + d, y + 1 + d, 1, 1); ctx.fillRect(x + 4 + d, y + 2 + d, 1, 2); }
  }
}
const pulse = (t, f, k = 0) => Math.sin(t * f + k);
const breath = (t, f = 1.6, k = 0) => (Math.sin(t * f + k) > 0.3 ? 1 : 0);
const flick = (t) => 0.06 * Math.sin(t * 13) + 0.04 * Math.sin(t * 29.7) + 0.03 * Math.sin(t * 5.3);
const qpt = (a, b, c, u) => [(1 - u) * (1 - u) * a[0] + 2 * (1 - u) * u * b[0] + u * u * c[0], (1 - u) * (1 - u) * a[1] + 2 * (1 - u) * u * b[1] + u * u * c[1]];

/** Registra olhos para piscar (cor da pálpebra lida do fundo já iluminado). */
function addBlink(st, src, info, o = {}) {
  for (const [x, y] of info.eyes) {
    const lid = src.getU32(x, y - 1), lash = src.getU32(x, y);
    st.blinks.push({ x, y, h: info.h, lid: fromU32(lid), lash: mix(fromU32(lash), '#000000', 0.2), per: o.per || 3.7, ph: o.ph || 0, grp: o.grp, dx: o.dx || 0, dy: o.dy || 0 });
  }
}
function drawBlinks(ctx, t, st) {
  for (const b of st.blinks) {
    const k = (t + b.ph) % b.per;
    if (k > 0.14) continue;
    const off = (b.grp && st.off[b.grp]) || [0, 0];
    const x = b.x + b.dx + off[0], y = b.y + b.dy + off[1];
    dot(ctx, x - 1, y, 4, b.h, b.lid);
    dot(ctx, x, y + b.h - 1, 2, 1, b.lash);
  }
}

// ------------------------------------------------------------------ fábrica de vinhetas
const cache = new Map();
let buf = null, bctx = null;
/**
 * vignette(id, legenda, build(bg, st, L), anim(ctx, t, st))
 * build desenha a foto estática (PW×PH); st guarda camadas animadas.
 * A foto é montada numa polaroide com legenda manuscrita, em 1:1 (corta as bordas se o espaço
 * for um pouco menor) ou reduzida suavemente se o espaço for bem menor.
 */
function vignette(id, caption, build, anim) {
  return function scene(ctx, w, h, t = 0) {
    let st = cache.get(id);
    if (!st) {
      st = { blinks: [], off: {} };
      const bg = newPC();
      build(bg, st);
      st.bg = canvasOf(bg);
      cache.set(id, st);
    }
    const s = Math.max(1, Math.floor(Math.min(w / DW, h / DH)));
    let fw = Math.min(DW, Math.floor(w / s)), fh = Math.min(DH, Math.floor(h / s));
    const down = fw < DW - 18 || fh < DH - 12;
    if (down) { fw = DW; fh = DH; }
    if (!buf) { buf = createCanvas(DW, DH); bctx = buf.getContext('2d'); }
    const b = bctx;
    b.setTransform(1, 0, 0, 1, 0, 0); b.globalAlpha = 1; b.globalCompositeOperation = 'source-over'; b.imageSmoothingEnabled = false;
    b.clearRect(0, 0, DW, DH);
    const F = polaroid(fw, fh);
    b.drawImage(F.back, 0, 0);
    b.save();
    b.beginPath(); b.rect(4, 4, F.pw, F.ph); b.clip();
    b.translate(4 + Math.floor((F.pw - PW) / 2), 4 + Math.floor((F.ph - PH) / 2));
    b.drawImage(st.bg, 0, 0);
    anim(b, t, st);
    drawBlinks(b, t, st);
    b.restore();
    b.drawImage(F.front, 0, 0);
    handwrite(b, caption, R(fw / 2), fh - 13);
    const sm = ctx.imageSmoothingEnabled;
    if (down) {
      const k = Math.min(w / DW, h / DH);
      ctx.imageSmoothingEnabled = k < 1;
      ctx.drawImage(buf, 0, 0, DW, DH, R((w - DW * k) / 2), R((h - DH * k) / 2), R(DW * k), R(DH * k));
    } else {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(buf, 0, 0, fw, fh, R((w - fw * s) / 2), R((h - fh * s) / 2), fw * s, fh * s);
    }
    ctx.imageSmoothingEnabled = sm;
  };
}

// ------------------------------------------------------------------ cenário comum
function wallpaper(pc, x0, y0, w, h, base, motif, kind = 'flowers') {
  pc.rect(x0, y0, w, h, base);
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
    if (kind === 'flowers') {
      const gx = (x - x0) % 14, gy = (y - y0) % 14, odd = Math.floor((y - y0) / 14) % 2;
      const fx = odd ? (gx + 7) % 14 : gx;
      if ((fx === 7 && (gy === 6 || gy === 8)) || (gy === 7 && (fx === 6 || fx === 8))) pc.px(x, y, motif[0]);
      else if (fx === 7 && gy === 7) pc.px(x, y, motif[1]);
      else if (fx === 0 && gy === 0) pc.px(x, y, motif[2]);
    } else if (kind === 'stripes') {
      const gx = (x - x0) % 12;
      if (gx === 0 || gx === 1) pc.px(x, y, motif[0]); else if (gx === 6 && (y % 4 === 0)) pc.px(x, y, motif[1]);
    } else if (kind === 'stars') {
      const gx = (x - x0) % 18, gy = (y - y0) % 16, odd = Math.floor((y - y0) / 16) % 2;
      const fx = odd ? (gx + 9) % 18 : gx;
      if ((fx === 9 && gy >= 6 && gy <= 8) || (gy === 7 && fx >= 8 && fx <= 10)) pc.px(x, y, motif[0]);
      else if (fx === 2 && gy === 2) pc.px(x, y, motif[1]);
    }
  }
}
function planks(pc, y0, cols, o = {}) {
  const [c0, c1, c2] = cols;
  pc.rect(0, y0, PW, PH - y0, c1);
  let y = y0, k = 0;
  while (y < PH) {
    const hgt = 3 + Math.floor(k * 0.9);
    pc.hline(0, y, PW, c2);
    for (let x = (k * 41) % 53; x < PW; x += 53 - k * 3) pc.vline(x, y + 1, hgt - 1, c0);
    for (let x = 0; x < PW; x++) if (hh(x * 1.7 + k * 13) < 0.08) pc.px(x, y + 1 + (x % Math.max(1, hgt - 1)), c0);
    y += hgt; k++;
    pc.hline(0, y - 1, PW, c0);
  }
}
function windowNight(pc, x, y, w, h, o = {}) {
  pc.vgradient(x, y, w, h, o.sky || ['#141a40', '#1f2a5a', '#34407a']);
  for (let i = 0; i < 14; i++) pc.px(x + 1 + R(hh(i + (o.seed || 0)) * (w - 2)), y + 1 + R(hh(i + 50) * h * 0.7), i % 4 ? '#c8d0ff' : '#ffffff');
  if (o.moon) { const [mx, my] = o.moon; pc.circle(mx, my, 5, '#fff4c8'); pc.circle(mx - 1, my - 1, 3, '#fffbe6'); pc.circle(mx + 2.5, my - 1.5, 4.4, mix(o.sky ? o.sky[0] : '#141a40', '#1f2a5a', 0.3)); }
  if (o.roofs) for (let xx = x; xx < x + w; xx++) { const hy = y + h - 6 - (Math.floor((xx - x) / 7) % 3) * 2; pc.vline(xx, hy, y + h - hy, '#0c1028'); if ((xx - x) % 7 === 3 && hh(xx) < 0.6) pc.px(xx, hy + 2, '#ffd98a'); }
}
function windowFrame(pc, x, y, w, h, fr = WOOD) {
  pc.strokeRect(x - 2, y - 2, w + 4, h + 4, fr[0]); pc.strokeRect(x - 1, y - 1, w + 2, h + 2, fr[2]);
  pc.vline(x + (w >> 1), y, h, fr[2]); pc.vline(x + (w >> 1) + 1, y, h, fr[1]); pc.hline(x, y + (h >> 1), w, fr[2]); pc.hline(x, y + (h >> 1) + 1, w, fr[1]);
  pc.rect(x - 5, y + h + 2, w + 10, 3, fr[3]); pc.hline(x - 5, y + h + 2, w + 10, fr[4] || fr[3]); pc.hline(x - 5, y + h + 4, w + 10, fr[0]);
}
function curtain(pc, x, y, w, h, C, side) {   // cortina franzida; side -1 = presa à esquerda
  for (let j = 0; j < h; j++) {
    const k = j / h, ww = R(w * (0.55 + 0.45 * Math.abs(Math.sin(k * 1.4 + 0.6)) * (j > h * 0.62 ? 0.7 : 1)));
    const x0 = side < 0 ? x : x + w - ww;
    for (let i = 0; i < ww; i++) {
      const f = Math.sin((i / ww) * Math.PI * 3.2 + (side < 0 ? 0 : 1));
      pc.px(x0 + i, y + j, f > 0.55 ? C[2] : f > -0.3 ? C[1] : C[0]);
    }
  }
  pc.hline(x - 2, y - 1, w + 4, C[0]);
}
function shadow(pc, cx, cy, rx, ry, c = '#00000040') {
  for (let y = R(cy - ry); y <= R(cy + ry); y++) for (let x = R(cx - rx); x <= R(cx + rx); x++) {
    const d = Math.hypot((x - cx) / rx, (y - cy) / ry);
    if (d < 1 && bay(x, y) < (1 - d) * 1.6) pc.px(x, y, c);
  }
}
function lampTable(pc, x, y) {   // abajur de mesa: (x,y) = base
  pc.rect(x - 2, y - 9, 4, 9, '#d8b070'); pc.vline(x - 2, y - 9, 9, '#f0d498'); pc.rect(x - 4, y - 1, 9, 2, '#8a6438');
  pc.poly([[x - 7, y - 20], [x + 7, y - 20], [x + 10, y - 9], [x - 10, y - 9]], '#ffe2a0');
  pc.poly([[x - 7, y - 20], [x - 3, y - 20], [x - 6, y - 9], [x - 10, y - 9]], '#fff4d0');
  pc.hline(x - 10, y - 9, 21, '#e0a860'); pc.hline(x - 7, y - 20, 15, '#f0c070');
}
function sideTable(pc, x, y, w, h) {
  pc.rect(x, y, w, 3, WOOD[3]); pc.hline(x, y, w, WOOD[4]); pc.hline(x, y + 3, w, WOOD[1]);
  pc.rect(x + 2, y + 3, 2, h - 3, WOOD[2]); pc.rect(x + w - 4, y + 3, 2, h - 3, WOOD[1]);
  pc.rect(x + 1, y + 4, w - 2, 5, WOOD[2]); pc.hline(x + 1, y + 8, w - 2, WOOD[0]); pc.px(x + (w >> 1), y + 6, '#e0b050');
}
function rug(pc, cx, cy, rx, ry, C) {
  pc.ellipse(cx, cy, rx, ry, C[0]); pc.ellipse(cx, cy, rx - 2, ry - 1, C[1]); pc.ellipse(cx, cy, rx - 6, ry - 2.5, C[2]);
  for (let a = 0; a < Math.PI * 2; a += 0.09) pc.px(R(cx + Math.cos(a) * (rx - 4)), R(cy + Math.sin(a) * (ry - 1.6)), C[3]);
}
/** Braço (ombro → cotovelo → mão) com manga sombreada. */
function arm(pc, pts, sleeve, o = {}) {
  const [a, b, c] = pts, r = o.r ?? 2.3;
  pc.thickLine(a[0], a[1], b[0], b[1], r, sleeve[0]); pc.thickLine(b[0], b[1], c[0], c[1], r - 0.2, sleeve[0]);
  pc.thickLine(a[0] - 0.6, a[1] - 0.6, b[0] - 0.6, b[1] - 0.6, r - 0.9, sleeve[1]); pc.thickLine(b[0] - 0.6, b[1] - 0.6, c[0] - 0.6, c[1] - 0.6, r - 1.1, sleeve[1]);
  if (o.cuff) pc.circle(c[0], c[1], r - 0.2, o.cuff);
  if (o.hand !== false) { const hx = c[0] + (o.hx || 0), hy = c[1] + (o.hy || 0); ball(pc, hx, hy, o.hr || 2.4, o.hr || 2.3, [SK.b, SK.c, SK.l]); }
}
function hand(pc, x, y, r = 2.4) { ball(pc, x, y, r, r * 0.95, [SK.b, SK.c, SK.l]); }

// =============================================================== mem_1
registerMemory('mem_1', {
  title: 'O Primeiro Abraço', world: 1,
  text: [
    'Naquela noite, a Vó Celeste deu o último ponto com a linha dourada.',
    '— Pronto, pequena. Agora você tem alguém para cuidar de você.',
    'A bebê Lia apertou o dinossauro de retalhos... e não soltou mais.',
  ],
  scene: vignette('mem_1', 'o 1º abraço ♥', (bg, st) => {
    const L = makeLight({ amb: [0.66, 0.62, 0.8], lights: [
      { x: 118, y: 30, r: 120, c: [0.62, 0.46, 0.2], i: 1.1 },
      { x: 112, y: 58, r: 46, c: [0.25, 0.18, 0.06], i: 1 },
      { x: 24, y: 26, r: 40, c: [0.05, 0.12, 0.28] }], steps: 6 });
    // parede florida + lambri
    wallpaper(bg, 0, 0, PW, 66, '#d49a84', ['#dca690', '#e8b896', '#c88e78']);
    bg.rect(0, 64, PW, 24, '#a86c54'); bg.hline(0, 64, PW, '#c88a6c'); bg.hline(0, 65, PW, '#8a5440');
    for (let x = 6; x < PW; x += 30) { bg.strokeRect(x, 69, 24, 14, '#94584a'); bg.hline(x + 1, 82, 23, '#c08068'); bg.vline(x + 23, 70, 13, '#c08068'); }
    bg.rect(0, 86, PW, 3, '#7a4636'); bg.hline(0, 86, PW, '#b07a5e');
    planks(bg, 89, ['#5e3826', '#7c4c34', '#96603e']);
    // janela com lua e cortinas
    windowNight(bg, 12, 10, 34, 40, { moon: [36, 20], roofs: true });
    windowFrame(bg, 12, 10, 34, 40);
    curtain(bg, 4, 6, 12, 50, ['#7a2a3e', '#a84458', '#cc6a7a'], -1); curtain(bg, 42, 6, 12, 50, ['#7a2a3e', '#a84458', '#cc6a7a'], 1);
    // bastidor de bordado na parede (coração)
    bg.ring(176, 24, 8, WOOD[2]); bg.circle(176, 24, 7, '#f4ead6');
    for (const [dx, dy] of [[-2, -1], [2, -1], [-3, 0], [-1, 0], [1, 0], [3, 0], [-2, 1], [0, 1], [2, 1], [-1, 2], [1, 2], [0, 3], [0, 0], [-2, 0], [2, 0], [-1, 1], [1, 1], [0, 2]]) bg.px(176 + dx, 23 + dy, '#d84a6a');
    bg.px(176, 15, WOOD[3]); bg.px(176, 14, WOOD[1]);
    // luminária de pé atrás do centro
    bg.rect(117, 30, 2, 58, '#8a6438'); bg.vline(117, 30, 58, '#c8a060'); bg.ellipse(118, 88, 6, 1.6, '#5a3a20');
    bg.poly([[108, 16], [128, 16], [133, 31], [103, 31]], '#ffe6a8'); bg.poly([[108, 16], [113, 16], [108, 31], [103, 31]], '#fff6d8');
    bg.hline(103, 31, 31, '#e8a860'); bg.hline(108, 16, 21, '#f0c478');
    rug(bg, 108, 100, 84, 8, ['#6a2e3a', '#9a4450', '#b8605c', '#e6b078']);
    // cesta de costura com o carretel dourado
    st.basket = layer((pc) => {
      pc.ellipse(98, 98, 9, 4, '#8a5a30'); pc.rect(89, 92, 19, 6, '#a8743e'); for (let x = 90; x < 107; x += 2) pc.vline(x, 92, 6, '#8a5a30');
      pc.ellipse(98, 92, 9.4, 2.4, '#c89058'); pc.ellipse(98, 92, 8, 1.6, '#5a3a20');
      pc.rect(96, 87, 6, 5, '#ffd23f'); pc.hline(95, 87, 8, WOOD[3]); pc.hline(95, 91, 8, WOOD[2]); pc.vline(97, 88, 3, '#fff2a0');
      pc.circle(92, 90, 2.2, '#4a7fe0'); pc.circle(104, 90, 2, '#ff8a3c');
    });
    bg.blit(st.basket);
    // cadeira de balanço + Vó sentada
    const vo = layer((pc) => {
      pc.curve(30, 99, 58, 104, 88, 97, WOOD[1], 1.1);
      pc.rect(34, 28, 4, 68, WOOD[1]); pc.vline(34, 28, 68, WOOD[3]); pc.circle(36, 27, 2.6, WOOD[2]);
      for (const x of [40, 45]) { pc.rect(x, 34, 2, 40, WOOD[2]); pc.vline(x, 34, 40, WOOD[3]); }
      pc.rect(36, 32, 14, 3, WOOD[2]); pc.rect(36, 72, 40, 4, WOOD[2]); pc.hline(36, 72, 40, WOOD[4]);
      pc.rect(72, 76, 3, 20, WOOD[1]); pc.rect(40, 76, 3, 22, WOOD[0]);
      // saia (colo) e pernas
      pc.poly([[46, 68], [80, 70], [84, 82], [48, 80]], '#4e3c6a'); pc.poly([[46, 68], [80, 70], [81, 74], [47, 73]], '#6a5488');
      pc.rect(76, 80, 6, 14, '#5e4a7c'); pc.vline(76, 80, 14, '#7a66a0');
      pc.rect(77, 92, 4, 4, '#e8dccc'); pc.ellipse(81, 97, 5, 2, '#4a2a2a'); pc.px(79, 96, '#7a4a4a');
      // tronco (cardigã) com xale de crochê
      pc.poly([[47, 46], [68, 46], [72, 70], [45, 70]], CARD[1]); pc.poly([[47, 46], [53, 46], [50, 70], [45, 70]], CARD[2]); pc.poly([[64, 46], [68, 46], [72, 70], [67, 70]], CARD[0]);
      pc.vline(59, 52, 17, CARD[0]); for (let y = 54; y < 68; y += 4) { pc.px(60, y, '#ffd84a'); pc.px(60, y + 1, '#b88a20'); }
      pc.poly([[46, 45], [69, 45], [65, 55], [58, 50], [51, 55]], '#f2e6cc'); for (let x = 48; x < 68; x += 2) pc.px(x, 47 + (x % 4 === 0 ? 1 : 0), '#d8c8a8');
      pc.poly([[51, 55], [53, 53], [55, 57]], '#f2e6cc'); pc.poly([[65, 55], [63, 53], [61, 57]], '#f2e6cc');
      // braço de trás
      arm(pc, [[50, 50], [62, 62], [88, 58]], [CARD[0], CARD[1]], { hand: false });
      voHead(pc, 49, 29, { eyes: 'happy', mouth: 'smile' });
    });
    bg.blit(vo);
    // mãe com a bebê no colo
    const mom = layer((pc) => {
      pc.rect(140, 80, 6, 18, '#3e4a5e'); pc.rect(148, 80, 6, 18, '#34405a'); pc.ellipse(142, 98, 4, 1.8, '#2a2020'); pc.ellipse(152, 98, 4, 1.8, '#2a2020');
      pc.poly([[136, 46], [158, 46], [162, 84], [134, 84]], '#5e9a84'); pc.poly([[152, 46], [158, 46], [162, 84], [156, 84]], '#46806c'); pc.poly([[136, 46], [141, 46], [138, 84], [134, 84]], '#7cb89e');
      pc.hline(134, 83, 29, '#3e6e5c'); for (let y = 50; y < 82; y += 3) pc.px(147, y, '#8ccaae');
      pc.poly([[142, 45], [152, 45], [147, 51]], '#f4e8d4');
      momHead(pc, 138, 25, { eyes: 'happy', mouth: 'smile' });
    });
    bg.blit(mom);
    const baby = layer((pc) => {
      // braço de trás da mãe por baixo da manta
      pc.thickLine(156, 52, 150, 66, 2.6, '#46806c');
      // manta de retalhos (a mesma do Tico)
      pc.ellipse(138, 62, 15, 7, '#e8d8b8');
      for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) pc.rect(126 + i * 6, 57 + j * 6, 6, 6, QUILT[(i + j * 2) % 5]);
      pc.ellipse(138, 62, 15, 7, '#00000000');
      for (let x = 126; x < 156; x += 2) pc.px(x, 62, '#fff4d8');
      pc.ellipse(152, 63, 4, 6, '#f2e4c8');
      babyHead(pc, 119, 51, { eyes: 'open', mouth: 'laugh' });
      // braço da mãe por cima
      arm(pc, [[138, 50], [134, 64], [146, 66]], ['#5e9a84', '#7cb89e'], { hx: 1 });
    });
    // recorta a manta em forma de trouxinha
    for (let y = 0; y < PH; y++) for (let x = 120; x < 160; x++) { const v = baby.getU32(x, y); if (v && y > 54 && y < 70 && Math.hypot((x - 139) / 16, (y - 62) / 7.6) > 1 && x > 132) baby.buf[y * PW + x] = 0; }
    soutline(baby);
    bg.blit(baby);
    L(bg);
    addBlink(st, bg, { eyes: [[142, 37], [150, 37]], h: 2 }, { per: 4.3, ph: 1.2 });
    // camadas animadas
    st.tico = canvasOf(L(soutline(ticoPC(0.85))));
    st.babyArm = [0, 1].map((k) => canvasOf(L(layer((pc) => { pc.thickLine(124, 63, 117 - k, 58 - k * 2, 1.4, '#f4e2c4'); hand(pc, 116 - k, 57 - k * 2, 1.8); }))));
    st.hands = canvasOf(L(layer((pc) => {
      arm(pc, [[66, 50], [74, 64], [92, 64]], [CARD[1], CARD[2]], { cuff: '#f2e6cc' });
      hand(pc, 88, 57, 2.3);
    })));
    st.vo = canvasOf(L(layer((pc) => voHead(pc, 49, 29, { eyes: 'happy', mouth: 'smile' }))));
  }, (ctx, t, st) => {
    glow(ctx, 118, 26, 34, '#ffd27a', 0.4 + flick(t));
    glow(ctx, 112, 58, 22, '#ffe6a0', 0.18 + pulse(t, 2) * 0.05);
    motes(ctx, t, 92, 30, 52, 50, 10, '#fff2c8');
    ctx.drawImage(st.vo, 0, breath(t, 1.3));
    const tb = R(Math.sin(t * 1.6) * 0.8);
    ctx.drawImage(st.tico, 82, 36 + tb);
    ctx.drawImage(st.hands, 0, tb);
    ctx.drawImage(st.babyArm[Math.floor(t * 2.5) % 2], 0, 0);
    // a linha dourada: do Tico até o carretel
    const a = [90, 52 + tb], bq = [80, 86], c = [99, 88];
    ctx.fillStyle = '#ffd23f';
    for (let u = 0; u <= 1; u += 0.025) { const [x, y] = qpt(a, bq, c, u); ctx.fillRect(R(x), R(y), 1, 1); }
    for (let i = 0; i < 3; i++) { const [x, y] = qpt(a, bq, c, (t * 0.35 + i / 3) % 1); sparkle(ctx, R(x), R(y), pulse(t, 5, i)); }
    if ((t % 2.6) < 0.5) sparkle(ctx, 108, 44, 1 - (t % 2.6) * 2);
  }),
});

// ------------------------------------------------------------------ peças de personagens
const DRESS = ['#b8285e', '#ee5a96', '#ff8cbc', '#ffc4dc'];
const PJ = ['#3e4e9e', '#5a78c8', '#86a8ec', '#c0d6ff'];
/** Corpo da Lia em pé (vestido). (cx, ny) = pescoço, fy = pés. */
function liaDress(pc, cx, ny, fy, C = DRESS, o = {}) {
  const hy = fy - 9;
  pc.rect(cx - 4, hy, 3, 8, SK.c); pc.rect(cx + 1, hy, 3, 8, SK.b);
  pc.rect(cx - 4, fy - 4, 3, 3, '#ffffff'); pc.rect(cx + 1, fy - 4, 3, 3, '#e8e4f0');
  pc.ellipse(cx - 3, fy - 1, 3, 1.6, o.shoe || '#a01e4e'); pc.ellipse(cx + 3, fy - 1, 3, 1.6, o.shoe || '#7e1440');
  pc.poly([[cx - 5, ny + 6], [cx + 5, ny + 6], [cx + 10, hy + 1], [cx - 10, hy + 1]], C[1]);
  pc.poly([[cx - 5, ny + 6], [cx - 2, ny + 6], [cx - 6, hy + 1], [cx - 10, hy + 1]], C[2]);
  pc.poly([[cx + 3, ny + 6], [cx + 5, ny + 6], [cx + 10, hy + 1], [cx + 6, hy + 1]], C[0]);
  for (let x = cx - 9; x <= cx + 9; x += 3) pc.circle(x, hy + 1, 1.3, C[1]);
  pc.hline(cx - 9, hy + 2, 19, C[3]);
  pc.rect(cx - 5, ny, 10, 7, C[1]); pc.vline(cx - 5, ny + 1, 6, C[2]); pc.vline(cx + 4, ny + 1, 6, C[0]);
  pc.ellipse(cx - 2, ny + 1, 2.4, 1.6, '#ffffff'); pc.ellipse(cx + 2, ny + 1, 2.4, 1.6, '#f0ecf6');
  for (const [x, y] of [[cx - 4, hy - 6], [cx + 3, hy - 3], [cx - 1, hy - 9], [cx + 5, hy - 8]]) pc.px(x, y, C[3]);
}
function bed(pc, x, y, w, quilt, o = {}) {   // (x,y) = topo do colchão
  const W = o.wood || WOOD;
  pc.rect(x - 4, y - 20, 5, 34, W[1]); pc.vline(x - 4, y - 20, 34, W[3]); pc.circle(x - 2, y - 21, 2.6, W[2]); pc.px(x - 3, y - 22, W[4]);
  pc.rect(x, y, w, 12, '#f2e8d6'); pc.rect(x, y + 9, w, 3, '#d4c4ac');
  if (o.pillow !== false) { ball(pc, x + 12, y - 2, 11, 4.6, ['#d8ccbc', '#f6f0e4', '#ffffff']); }
  if (quilt) {
    const qx = x + (o.quiltX ?? 20), qw = x + w - qx;
    for (let i = 0; qx + i * 8 < x + w; i++) for (let j = 0; j < 2; j++) pc.rect(qx + i * 8, y + 1 + j * 6, Math.min(8, x + w - qx - i * 8), 6, quilt[(i + j * 2) % quilt.length]);
    for (let xx = qx; xx < x + w; xx += 2) pc.px(xx, y + 7, '#fff6e080');
    for (let j = 1; j < 13; j += 2) pc.px(qx + 8, y + j, '#fff6e080');
    pc.hline(qx, y + 1, qw, '#ffffff50'); pc.rect(qx, y + 13, qw, 3, quilt[3]); pc.hline(qx, y + 15, qw, '#00000030');
  }
  pc.rect(x + w - 1, y - 10, 5, 26, W[1]); pc.vline(x + w + 3, y - 10, 26, W[0]); pc.circle(x + w + 1, y - 11, 2.6, W[2]);
  pc.rect(x - 4, y + 12, w + 8, 3, W[0]);
}

// =============================================================== mem_2
registerMemory('mem_2', {
  title: 'O Rugido', world: 1,
  text: [
    '— Não, Tico! Dinossauro de verdade faz assim: RAWR!',
    'A Lia rugia, rugia... e caía na risada antes de terminar.',
    'O Tico nunca aprendeu a rugir. Mas aprendeu a fazer ela rir.',
  ],
  scene: vignette('mem_2', 'RAWR!! (e risadas)', (bg, st) => {
    const L = makeLight({ amb: [0.92, 0.92, 0.96], lights: [
      { x: 44, y: 20, r: 170, rx: 170, ry: 120, c: [0.22, 0.18, 0.08], i: 1 },
      { x: 100, y: 96, r: 60, rx: 70, ry: 26, c: [0.25, 0.2, 0.08] }], steps: 5 });
    wallpaper(bg, 0, 0, PW, 70, '#a8d4c8', ['#b8e0d4', '#ffffff'], 'stripes');
    bg.rect(0, 70, PW, 4, '#f4ecd8'); bg.hline(0, 70, PW, '#ffffff'); bg.hline(0, 73, PW, '#b8a888');
    planks(bg, 74, ['#a06a44', '#bc8458', '#d49e70']);
    // janela ensolarada
    bg.vgradient(18, 10, 44, 36, ['#7cc4f4', '#a8dcfa', '#d8f2ff']);
    bg.circle(52, 18, 6, '#fff2a0'); bg.circle(52, 18, 4, '#fffbe0');
    for (const [cx, cy] of [[30, 22], [44, 30]]) { bg.ellipse(cx, cy, 7, 2.6, '#ffffff'); bg.ellipse(cx + 4, cy - 2, 4, 2.6, '#ffffff'); bg.hline(cx - 6, cy + 2, 12, '#dceef8'); }
    for (let x = 18; x < 62; x++) { const hy = R(40 - Math.sin((x - 18) * 0.13) * 3); bg.vline(x, hy, 46 - hy, x % 5 ? '#7ac070' : '#68b060'); }
    bg.circle(26, 38, 3, '#4e9a4e'); bg.rect(25, 40, 2, 4, '#7a5a3a');
    windowFrame(bg, 18, 10, 44, 36, ['#c8b090', '#e8d8bc', '#ffffff', '#fff8ec', '#ffffff']);
    curtain(bg, 8, 6, 13, 46, ['#e09838', '#f6be58', '#ffdc8a'], -1); curtain(bg, 59, 6, 13, 46, ['#e09838', '#f6be58', '#ffdc8a'], 1);
    // feixe de sol no chão
    for (let y = 74; y < PH; y++) for (let x = 0; x < PW; x++) { const u = (y - 74) / 36, x0 = 18 + u * 30, x1 = 66 + u * 70; if (x > x0 && x < x1 && bay(x, y) < 0.35) bg.px(x, y, '#fff2c040'); }
    // estante com brinquedos ao fundo e cama
    bed(bg, 150, 66, 64, QUILT, { quiltX: 22 });
    bg.rect(84, 22, 40, 3, WOOD[3]); bg.hline(84, 25, 40, WOOD[1]);
    for (const [x, c, hgt] of [[86, '#e84a40', 9], [89, '#4a7fe0', 11], [92, '#ffd23f', 8], [95, '#7a52b0', 10]]) { bg.rect(x, 22 - hgt, 3, hgt, c); bg.hline(x, 22 - hgt, 3, '#ffffff60'); }
    ball(bg, 106, 17, 4, 4.4, ['#c87a3a', '#e89a5a', '#ffc08a']); bg.circle(103, 13, 1.6, '#c87a3a'); bg.circle(109, 13, 1.6, '#c87a3a'); bg.px(105, 17, '#2a1a10'); bg.px(107, 17, '#2a1a10');
    bg.rect(114, 12, 8, 10, '#ff8ab0'); bg.rect(115, 13, 6, 3, '#ffffff');
    rug(bg, 104, 98, 70, 9, ['#c86a8a', '#e88aa8', '#f8b4c4', '#ffffff']);
    // blocos
    for (const [x, y, c, l] of [[18, 92, '#e84a40', '#fff'], [28, 94, '#4a7fe0', '#fff'], [22, 84, '#ffd23f', '#a06a10']]) { bg.rect(x, y, 9, 9, c); bg.hline(x, y, 9, '#ffffff70'); bg.vline(x + 8, y + 1, 8, '#00000030'); bg.rect(x + 3, y + 3, 3, 3, l); bg.strokeRect(x - 1, y - 1, 11, 11, '#5a3a2a'); }
    // Tico sentado no tapete, "rugindo" de volta (sem animação de corpo: fica no fundo)
    shadow(bg, 82, 101, 14, 3);
    // Lia
    shadow(bg, 132, 103, 14, 3);
    L(bg);
    st.tico = canvasOf(L(soutline(ticoPC(1, { mouth: 'roar' }))));
    const liaBase = (pc) => { liaDress(pc, 132, 64, 103); };
    st.liaA = canvasOf(L(layer((pc) => {
      liaBase(pc);
      arm(pc, [[127, 66], [119, 62], [116, 53]], [DRESS[1], DRESS[2]], { hand: false }); arm(pc, [[137, 66], [142, 60], [140, 52]], [DRESS[0], DRESS[1]], { hand: false });
      for (const [hx, hy] of [[116, 52], [140, 51]]) { hand(pc, hx, hy, 2.6); pc.px(hx - 2, hy - 3, SK.c); pc.px(hx, hy - 3, SK.c); pc.px(hx + 2, hy - 3, SK.c); }
      st.eA = liaHead(pc, 123, 47, { eyes: 'shut', mouth: 'roar', flip: true });
    })));
    st.liaB = canvasOf(L(layer((pc) => {
      liaBase(pc);
      arm(pc, [[127, 66], [124, 72], [128, 76]], [DRESS[1], DRESS[2]]); arm(pc, [[137, 66], [140, 72], [135, 76]], [DRESS[0], DRESS[1]]);
      liaHead(pc, 123, 46, { eyes: 'happy', mouth: 'laugh', flip: true });
    })));
  }, (ctx, t, st) => {
    motes(ctx, t, 30, 40, 70, 60, 14, '#fff6d0');
    const ph = (t * 0.7) % 2, roar = ph < 1.1;
    const jx = roar && Math.sin(t * 40) > 0 ? 1 : 0;
    ctx.drawImage(st.tico, 64 + (roar ? 0 : jx), 74 - (roar ? 0 : R(Math.abs(Math.sin(t * 9))) ));
    if (roar) {
      ctx.drawImage(st.liaA, jx, 0);
      const sc = ph < 0.12 ? 2 : 1, sx = R(Math.sin(t * 41)), sy = R(Math.cos(t * 37));
      font.draw(ctx, 'RAWR!', 160 + sx, 26 + sy, { color: '#ff6a3c', outline: '#4a1a10', align: 'center', scale: sc });
      for (let i = 0; i < 3; i++) { const a = -2.6 + i * 0.5; const r = 14 + (ph % 0.4) * 20; dot(ctx, 128 + Math.cos(a) * r, 52 + Math.sin(a) * r, 2, 1, '#ffd23f'); }
    } else {
      const hop = R(Math.abs(Math.sin(t * 8)) * 1.5);
      ctx.drawImage(st.liaB, 0, -hop);
      font.draw(ctx, 'hi hi hi!', 168, 34 - R((ph - 1.1) * 6), { color: '#e85a9a', outline: '#ffffff', align: 'center' });
      font.draw(ctx, 'rawr...?', 72, 58, { color: '#2a9d97', outline: '#ffffff', align: 'center' });
    }
  }),
});

// =============================================================== mem_3
registerMemory('mem_3', {
  title: 'Hora do Banho', world: 2,
  text: [
    'Hora do banho: espuma até as orelhas e um patinho de borracha.',
    '— O Tico não pode entrar, vó? — Só na beiradinha, querida.',
    'Ele ficou ali, de guarda, respingado de bolhas e de risadas.',
  ],
  scene: vignette('mem_3', 'banho de espuma!', (bg, st) => {
    const L = makeLight({ amb: [0.9, 0.94, 1], lights: [{ x: 40, y: 18, r: 150, c: [0.18, 0.18, 0.12], i: 1 }], steps: 5 });
    bg.rect(0, 0, PW, 90, '#b4dce4');
    for (let y = 0; y < 90; y++) for (let x = 0; x < PW; x++) { if (x % 11 === 0 || y % 11 === 0) bg.px(x, y, '#94c2cc'); else if (x % 11 === 1 && y % 11 === 1) bg.px(x, y, '#d8f2f6'); }
    bg.rect(0, 52, PW, 3, '#ffffff'); bg.hline(0, 55, PW, '#7ab0bc');
    for (let y = 90; y < PH; y += 5) for (let x = (y / 5) % 2 ? 0 : 5; x < PW; x += 10) { bg.rect(x, y, 5, 5, '#e8eef4'); bg.rect(x + 5, y, 5, 5, '#c4d4e0'); }
    bg.hline(0, 90, PW, '#8aa8b8');
    // janelinha basculante
    bg.vgradient(150, 8, 30, 22, ['#b8e4fc', '#e4f6ff']); windowFrame(bg, 150, 8, 30, 22, ['#8aa0b0', '#b8c8d4', '#ffffff', '#f4f8fc', '#ffffff']);
    // prateleira com frascos
    bg.rect(176, 40, 30, 2, '#ffffff'); bg.hline(176, 42, 30, '#7ab0bc');
    bg.rect(180, 31, 6, 9, '#ff8ab0'); bg.rect(181, 29, 4, 2, '#ffffff'); bg.rect(189, 33, 5, 7, '#7ae0c0'); bg.circle(199, 36, 3.4, '#ffd23f'); bg.rect(198, 31, 2, 2, '#e0a020');
    // toalha pendurada
    bg.rect(14, 14, 20, 2, '#c8ccd8'); bg.rect(16, 16, 16, 24, '#ffb0c8'); for (let y = 18; y < 40; y += 4) bg.hline(16, y, 16, '#ff98b8'); bg.hline(16, 37, 16, '#ffffff');
    // vó ajoelhada à esquerda
    const vo = layer((pc) => {
      pc.ellipse(33, 100, 18, 6, '#4e3c6a'); pc.ellipse(31, 98, 14, 4, '#6a5488');
      pc.poly([[24, 70], [42, 70], [48, 96], [16, 96]], CARD[1]); pc.poly([[24, 70], [29, 70], [23, 96], [16, 96]], CARD[2]); pc.poly([[38, 70], [42, 70], [48, 96], [43, 96]], CARD[0]);
      ball(pc, 23, 73, 4, 3.4, [CARD[1], CARD[2], CARD[3]]); ball(pc, 43, 73, 4, 3.4, [CARD[0], CARD[1], CARD[2]]);
      pc.vline(33, 76, 20, CARD[0]); for (let y = 78; y < 94; y += 5) pc.px(34, y, '#ffd84a');
      pc.poly([[23, 69], [43, 69], [39, 77], [33, 73], [27, 77]], '#f2e6cc');
      st.voEye = voHead(pc, 24, 52, { eyes: 'happy', mouth: 'grin' });
    });
    bg.blit(vo);
    // banheira
    const tub = layer((pc) => {
      pc.rect(48, 72, 134, 26, '#f4f0ea'); pc.ellipse(115, 98, 67, 7, '#f4f0ea'); pc.ellipse(115, 72, 69, 5, '#ffffff'); pc.ellipse(115, 72, 65, 3.4, '#a8dcec');
      pc.hline(50, 77, 130, '#ffffff'); pc.rect(50, 90, 130, 6, '#e0d8cc'); pc.hline(50, 96, 130, '#d0c6b8');
      for (const x of [56, 170]) { pc.rect(x, 100, 5, 6, '#e0b040'); pc.ellipse(x + 2, 106, 4, 2, '#c08a20'); }
      pc.rect(176, 52, 4, 20, '#b8c8d4'); pc.rect(170, 50, 12, 4, '#dce6ee'); pc.vline(176, 52, 20, '#e8f0f6');
    });
    // Lia na espuma
    const lia = layer((pc) => {
      pc.rect(104, 66, 20, 8, SK.c); pc.rect(104, 66, 6, 8, SK.l);
      st.eye = liaHead(pc, 105, 46, { eyes: 'happy', mouth: 'laugh' });
      ball(pc, 114, 44, 5, 3.6, ['#d8eef8', '#f2fbff', '#ffffff', '#ffffff']); ball(pc, 109, 45, 3, 2.4, ['#d8eef8', '#f2fbff', '#ffffff']);
      arm(pc, [[106, 68], [98, 62], [92, 56]], [SK.b, SK.c], { r: 1.8, hr: 2 });
    });
    bg.blit(lia); bg.blit(tub);
    const foam = layer((pc) => {
      for (const [x, y, r] of [[60, 70, 6], [72, 66, 7], [86, 68, 7], [98, 70, 6], [130, 70, 6], [142, 66, 7], [156, 68, 6], [166, 70, 5], [80, 72, 5], [148, 72, 5], [118, 72, 6], [106, 72, 5]]) { pc.circle(x, y, r, '#eef8fc'); pc.circle(x - 1.5, y - 1.5, r * 0.6, '#ffffff'); pc.px(x + R(r * 0.5), y + R(r * 0.4), '#c8e4f0'); }
    });
    bg.blit(foam);
    bg.blit(layer((pc) => { arm(pc, [[44, 74], [50, 70], [62, 70]], [CARD[1], CARD[2]], { cuff: '#f2e6cc', hr: 2.6 }); pc.rect(40, 70, 8, 3, '#f2e6cc'); }));
    shadow(bg, 166, 72, 12, 2, '#5a8a9a40');
    L(bg);
    st.tico = canvasOf(L(soutline(ticoPC(0.8, { flip: true, eyes: 'happy' }))));
    st.duck = canvasOf(L(layer((pc) => {
      const D = ['#e0a020', '#ffd84a', '#fff4a6', '#ffffff'];
      ball(pc, 80, 66, 7, 4.5, D); ball(pc, 85, 59, 4, 3.8, D); pc.ellipse(90, 60, 2.6, 1.2, '#ff8a2a'); pc.px(86, 58, '#120a18'); pc.poly([[73, 64], [71, 59], [76, 62]], '#ffd84a');
    }, { tint: '#6a4010' })));
  }, (ctx, t, st) => {
    ctx.drawImage(st.duck, R(Math.sin(t * 0.8) * 3), R(Math.sin(t * 2.2) * 1.2));
    ctx.drawImage(st.tico, 152, 46);
    for (let i = 0; i < 12; i++) {
      const life = (t * 0.22 + hh(i)) % 1;
      const x = 60 + hh(i + 11) * 120 + Math.sin(t * 2 + i) * 3, y = 66 - life * 60, r = 1 + (i % 3);
      ctx.globalAlpha = 1 - life * 0.7;
      if (r === 1) dot(ctx, x, y, 2, 2, '#ffffff');
      else { ctx.fillStyle = '#ffffff'; ctx.fillRect(R(x - r), R(y), 1, r); ctx.fillRect(R(x + r), R(y), 1, r); ctx.fillRect(R(x), R(y - r), r, 1); ctx.fillRect(R(x), R(y + r), r, 1); dot(ctx, x, y, 1, 1, '#e8f8ff'); }
    }
    ctx.globalAlpha = 1;
    if ((t % 2.2) < 0.3) sparkle(ctx, 164, 50, 1, '#e8f8ff');
  }),
});

// =============================================================== mem_4
registerMemory('mem_4', {
  title: 'O Dia Cinza', world: 2,
  text: [
    'Choveu o dia inteiro no dia em que a vovó partiu.',
    'A Lia vestiu o vestido escuro e não soltou o Tico nem por um segundo.',
    '— Você ainda tem o cheirinho dela — sussurrou.',
  ],
  scene: vignette('mem_4', 'saudade, vó...', (bg, st) => {
    const L = makeLight({ amb: [0.92, 0.93, 1.0], lights: [{ x: 104, y: 36, r: 90, c: [0.22, 0.24, 0.3], i: 1 }], steps: 5 });
    wallpaper(bg, 0, 0, PW, PH, '#7a7e8e', ['#868a9a', '#9094a4'], 'stripes');
    // janela grande com chuva
    bg.vgradient(56, 8, 100, 66, ['#6a7284', '#8a92a2', '#a4aab6']);
    for (let x = 56; x < 156; x++) { const hy = 56 + R(Math.sin(x * 0.09) * 3 + Math.sin(x * 0.23) * 1.5); bg.vline(x, hy, 74 - hy, '#5e6a68'); }
    for (let x = 60; x < 152; x += 9) { const hh2 = 6 + (x % 5); bg.rect(x, 58 - hh2, 6, hh2 + 4, '#4e5660'); if (x % 3 === 0) bg.px(x + 2, 58 - hh2 + 2, '#c8b878'); }
    windowFrame(bg, 56, 8, 100, 66, ['#3e3e48', '#5a5a66', '#8a8a96', '#a0a0aa', '#b8b8c0']);
    curtain(bg, 42, 4, 18, 82, ['#4a4a5c', '#5e5e72', '#74748a'], -1); curtain(bg, 152, 4, 18, 82, ['#4a4a5c', '#5e5e72', '#74748a'], 1);
    // banco da janela
    bg.rect(50, 80, 112, 6, '#8a7c88'); bg.hline(50, 80, 112, '#a89aa6'); bg.rect(52, 86, 108, 24, '#5e5262'); for (let x = 60; x < 160; x += 24) bg.strokeRect(x, 89, 20, 16, '#4e4252');
    ball(bg, 70, 76, 9, 5, ['#6a6a8a', '#7e7ea0', '#9898b8']);
    // retrato da vó no parapeito + carretel dourado
    bg.rect(138, 64, 14, 15, '#8a6a40'); bg.rect(139, 65, 12, 13, '#c8a870'); bg.rect(140, 66, 10, 11, '#d8d0c4');
    bg.circle(145, 71, 3, VH[3]); bg.circle(145, 71, 2, SK.c); bg.rect(142, 74, 6, 3, CARD[2]); bg.px(144, 71, '#3a2a30'); bg.px(146, 71, '#3a2a30');
    bg.rect(130, 74, 5, 6, '#ffd23f'); bg.hline(129, 74, 7, WOOD[3]); bg.hline(129, 79, 7, WOOD[2]);
    bg.rect(0, 100, PW, 10, '#4a4652'); bg.hline(0, 100, PW, '#5e5a66');
    // Lia sentada abraçando o Tico (vestido escuro)
    const lia = layer((pc) => {
      pc.poly([[92, 62], [110, 62], [116, 80], [88, 80]], '#2c2c3c'); pc.poly([[92, 62], [96, 62], [92, 80], [88, 80]], '#3c3c50');
      pc.ellipse(102, 80, 14, 4, '#2c2c3c');
      pc.rect(112, 78, 4, 6, SK.b); pc.rect(116, 79, 6, 4, SK.c); pc.ellipse(124, 82, 3.6, 1.8, '#1c1c24');
      pc.rect(108, 80, 4, 6, SK.c); pc.ellipse(112, 87, 3.6, 1.8, '#1c1c24');
      pc.hline(95, 62, 12, '#e4e0ea');
      st.eye = liaHead(pc, 92, 44, { eyes: 'closed', mouth: 'wobble', bows: false });
      pc.circle(91, 51, 1.4, '#3e3e52'); pc.circle(110, 51, 1.4, '#3e3e52');
    });
    bg.blit(lia);
    const tico = ticoPC(0.8, { eyes: 'closed', flip: true }); soutline(tico); bg.blit(tico, 89, 58);
    bg.blit(layer((pc) => { arm(pc, [[93, 64], [94, 74], [106, 72]], ['#2c2c3c', '#3c3c50'], { r: 2 }); arm(pc, [[109, 64], [112, 72], [104, 76]], ['#22222e', '#2c2c3c'], { r: 2 }); }));
    L(bg);
    // desaturação suave (o mundo cinza), exceto o dourado
    bg.mapPixels((r, g, b, a) => { const l = r * 0.3 + g * 0.59 + b * 0.11; const gold = r > 180 && g > 140 && b < 90; const k = gold ? 0.1 : (r > g + 30 ? 0.3 : 0.45); return [r + (l - r) * k, g + (l - g) * k, b + (l - b) * k + 4, a]; });
  }, (ctx, t, st) => {
    rain(ctx, 56, 8, 100, 66, t, 40, '#d0d8e470', 70, 4, 0.12);
    // gotas escorrendo no vidro
    for (let i = 0; i < 7; i++) {
      const sp = 6 + hh(i) * 8, x = 58 + R(hh(i + 30) * 96), y = 8 + ((t * sp + hh(i + 5) * 66) % 66);
      dot(ctx, x, y, 1, 2, '#e8eef8'); dot(ctx, x, y - 3, 1, 3, '#c8d0dc60');
    }
    const b = breath(t, 1.1);
    if (b) { ctx.drawImage(st.bg, 88, 40, 30, 24, 88, 41, 30, 24); }
    const k = (t * 0.3) % 1;
    if (k < 0.8) dot(ctx, 96, 57 + b + k * 10, 1, 2, '#9ad8ff');
  }),
});

// =============================================================== mem_5
registerMemory('mem_5', {
  title: 'A História do Fiapo', world: 3,
  text: [
    '— Quando eu era menina, tinha um boneco de pano chamado Fiapo.',
    '— Uma tempestade o levou pela janela. Procurei por dias...',
    '— Nunca mais o encontrei. Mas também nunca o esqueci.',
  ],
  scene: vignette('mem_5', 'a história do Fiapo', (bg, st) => {
    const L = makeLight({ amb: [0.62, 0.56, 0.68], lights: [
      { x: 20, y: 50, r: 130, c: [0.62, 0.42, 0.18], i: 1.1 },
      { x: 60, y: 70, r: 60, c: [0.2, 0.12, 0.04] }], steps: 6 });
    wallpaper(bg, 0, 0, PW, 86, '#b47a60', ['#c48a6e', '#d4a07a', '#9e6852']);
    bg.rect(0, 84, PW, 3, '#7a4636'); bg.hline(0, 84, PW, '#a8705a');
    planks(bg, 87, ['#5a3622', '#744832', '#8c5c40']);
    rug(bg, 110, 100, 86, 8, ['#3e4a8a', '#5a6aa8', '#7a8ac8', '#d8c890']);
    // abajur à esquerda
    sideTable(bg, 4, 64, 24, 24); lampTable(bg, 16, 64);
    bg.rect(6, 59, 6, 5, '#7a3a3a'); bg.hline(6, 59, 6, '#a85050');
    // quadro na parede
    bg.rect(90, 14, 22, 16, WOOD[1]); bg.rect(92, 16, 18, 12, '#8ab8c8'); bg.rect(92, 24, 18, 4, '#6a9a5a'); bg.circle(105, 19, 2, '#fff4c0');
    // poltrona + vó contando
    const vo = layer((pc) => {
      ball(pc, 46, 64, 22, 26, ['#5a2228', '#7e3036', '#a04a4a', '#c06a64']);
      ball(pc, 24, 78, 7, 14, ['#5a2228', '#7e3036', '#a04a4a']); ball(pc, 68, 78, 7, 14, ['#5a2228', '#7e3036', '#a04a4a']);
      pc.rect(26, 82, 42, 12, '#6e2a30'); pc.hline(26, 82, 42, '#a04a4a');
      pc.rect(28, 94, 3, 6, WOOD[0]); pc.rect(64, 94, 3, 6, WOOD[0]);
      pc.poly([[36, 58], [56, 58], [60, 80], [34, 80]], CARD[1]); pc.poly([[36, 58], [41, 58], [38, 80], [34, 80]], CARD[2]); pc.poly([[52, 58], [56, 58], [60, 80], [55, 80]], CARD[0]);
      pc.ellipse(52, 82, 17, 6, '#5a2e5a'); pc.ellipse(50, 80, 15, 4, '#7a4678'); pc.line(44, 82, 62, 84, '#4a2248'); pc.line(50, 80, 66, 83, '#4a2248');
      pc.rect(64, 86, 6, 10, '#6a3a66'); pc.vline(64, 86, 10, '#8a5486'); pc.ellipse(69, 97, 5, 2, '#3a2228');
      pc.poly([[35, 57], [57, 57], [53, 65], [46, 61], [39, 65]], '#f2e6cc');
      arm(pc, [[55, 62], [64, 66], [74, 56]], [CARD[1], CARD[2]], { cuff: '#f2e6cc' });
      arm(pc, [[38, 62], [42, 72], [52, 76]], [CARD[1], CARD[2]], { cuff: '#f2e6cc' });
      st.voEye = voHead(pc, 37, 40, { eyes: 'closed', mouth: 'sing' });
    });
    bg.blit(vo);
    // Lia de pijama sentada no tapete, abraçando o Tico
    const lia = layer((pc) => {
      pc.ellipse(116, 98, 14, 5, PJ[1]); pc.ellipse(112, 97, 9, 3, PJ[2]);
      pc.poly([[108, 76], [124, 76], [127, 96], [105, 96]], PJ[1]); pc.poly([[108, 76], [112, 76], [108, 96], [105, 96]], PJ[2]);
      for (const [x, y] of [[112, 84], [120, 90], [116, 80], [109, 92]]) { pc.px(x, y, '#fff6b0'); pc.px(x + 1, y, '#fff6b0'); }
      pc.ellipse(102, 99, 3.4, 2, SK.c); pc.ellipse(130, 99, 3.4, 2, SK.b);
      st.liaEye = liaHead(pc, 107, 58, { eyes: 'open', mouth: 'o', look: -1 });
    });
    bg.blit(lia);
    const tico = ticoPC(0.75); soutline(tico); bg.blit(tico, 104, 76, {});
    bg.blit(layer((pc) => { arm(pc, [[110, 78], [108, 88], [118, 90]], [PJ[1], PJ[2]], { r: 2 }); arm(pc, [[123, 78], [126, 86], [121, 91]], [PJ[0], PJ[1]], { r: 2 }); }));
    // nuvem de lembrança
    const cloud = layer((pc) => {
      for (const [x, y, r] of [[160, 30, 22], [140, 26, 14], [182, 22, 15], [196, 34, 12], [150, 44, 13], [176, 46, 15], [128, 38, 9]]) pc.circle(x, y, r, '#f6eee0');
      pc.circle(82, 52, 2.4, '#f6eee0'); pc.circle(94, 46, 3.4, '#f6eee0'); pc.circle(108, 42, 4.4, '#f6eee0');
    }, { tint: '#6a4a3a' });
    bg.blit(cloud);
    L(bg);
    // céu tempestuoso dentro da nuvem (frio, sem a luz quente)
    const cu = bg.getU32(160, 30);
    for (let y = 8; y < 64; y++) for (let x = 118; x < 210; x++) if (bg.getU32(x, y) === cu && Math.hypot((x - 164) / 40, (y - 34) / 20) < 1) bg.px(x, y, bay(x, y) < (y - 12) / 48 ? '#4a4e74' : '#636a92');
    st.girl = canvasOf(layer((pc) => {
      pc.poly([[150, 44], [160, 44], [163, 54], [147, 54]], '#d8b040'); pc.hline(147, 54, 17, '#b08a20');
      liaHead(pc, 146, 27, { hair: CH, bows: false, tails: false, eyes: 'sad', mouth: 'o', look: 1 });
      arm(pc, [[159, 46], [164, 42], [168, 36]], ['#b89030', '#d8b040'], { r: 1.6, hr: 1.8 });
    }));
    st.fiapo = canvasOf(layer((pc) => {
      pc.rect(4, 9, 6, 6, '#5272b6'); pc.hline(4, 9, 6, '#7896dc');
      pc.thickLine(4, 10, 1, 13, 1, '#c8a680'); pc.thickLine(10, 10, 13, 12, 1, '#c8a680');
      pc.rect(4, 15, 2, 3, '#c8a680'); pc.rect(8, 15, 2, 3, '#9a7656');
      for (const [x, y] of [[3, 3], [5, 1], [8, 1], [10, 3], [2, 6], [11, 6]]) pc.circle(x + 0.5, y + 0.5, 1.6, '#d0603a');
      pc.circle(7, 5, 3.6, '#e8d2b2'); pc.px(5, 3, '#fff3de');
      pc.px(5, 5, '#2a1a1a'); pc.px(8, 5, '#d03a50'); pc.px(6, 7, '#7a4a2a'); pc.px(7, 7, '#7a4a2a');
    }, { w: 16, h: 20 }));
  }, (ctx, t, st) => {
    glow(ctx, 16, 50, 40, '#ffcf70', 0.38 + flick(t));
    motes(ctx, t, 4, 30, 60, 50, 8, '#ffe8c0', 3);
    ctx.save(); ctx.beginPath(); ctx.ellipse(164, 34, 40, 20, 0, 0, Math.PI * 2); ctx.clip();
    rain(ctx, 120, 12, 90, 46, t, 26, '#d8e0f0a0', 80, 3, 0.5);
    ctx.drawImage(st.girl, 0, 0);
    const u = (t * 0.2) % 1;
    const fx = 172 + u * 40, fy = 36 - Math.sin(u * Math.PI) * 16 + Math.sin(t * 5) * 1.5;
    ctx.save(); ctx.translate(R(fx), R(fy)); ctx.rotate(R(t * 3 / 0.5) * 0.5); ctx.drawImage(st.fiapo, -8, -10); ctx.restore();
    ctx.fillStyle = '#ffffff90';
    for (let i = 0; i < 3; i++) { const w = (t * 40 + i * 30) % 90; ctx.fillRect(R(120 + w), 22 + i * 9, 8, 1); }
    if ((t % 3.1) < 0.1) { ctx.globalAlpha = 0.5; dot(ctx, 120, 12, 90, 46, '#e8ecff'); ctx.globalAlpha = 1; }
    ctx.restore();
  }),
});

// =============================================================== mem_6
registerMemory('mem_6', {
  title: 'O Carretel Dourado', world: 3,
  text: [
    'A vovó abriu a caixinha de costura e tirou o carretel mais antigo.',
    '— Esta linha dourada é especial. Guardei a vida inteira para algo importante.',
    'Ponto por ponto, ela costurou o Tico com ela.',
  ],
  scene: vignette('mem_6', 'a linha especial da vó', (bg, st) => {
    const L = makeLight({ amb: [0.58, 0.5, 0.56], lights: [
      { x: 168, y: 16, r: 150, c: [0.62, 0.46, 0.22], i: 1.1 },
      { x: 52, y: 74, r: 40, c: [0.4, 0.3, 0.06], i: 1 }], steps: 6 });
    wallpaper(bg, 0, 0, PW, 76, '#7a4c3c', ['#86584a', '#94664e', '#6a4034']);
    // prateleira com carretéis e tecidos ao fundo
    bg.rect(4, 22, 70, 3, WOOD[3]); bg.hline(4, 25, 70, WOOD[0]);
    for (let i = 0; i < 9; i++) { const x = 8 + i * 7, c = ['#e84a40', '#4a7fe0', '#7ae07a', '#ff8ab0', '#ffd23f', '#9a5ad8', '#ff8a3c', '#3fc7c0', '#ffffff'][i]; bg.rect(x, 15, 5, 7, c); bg.hline(x - 1, 14, 7, WOOD[2]); bg.hline(x - 1, 21, 7, WOOD[2]); bg.px(x + 1, 16, '#ffffff70'); }
    for (let i = 0; i < 4; i++) { const c = ['#c86a8a', '#6a9ac8', '#e8c060', '#8ac87a'][i]; bg.rect(6 + i * 16, 30, 14, 6, c); bg.hline(6 + i * 16, 30, 14, '#ffffff40'); }
    bg.rect(4, 36, 70, 3, WOOD[3]); bg.hline(4, 39, 70, WOOD[0]);
    // tesoura pendurada e manequim de costura
    bg.ellipse(190, 46, 9, 12, '#d8c8a8'); bg.ellipse(188, 44, 6, 9, '#ece0c4'); bg.rect(189, 58, 2, 16, WOOD[1]); bg.ellipse(190, 74, 6, 1.6, WOOD[0]); bg.hline(182, 40, 16, '#c8b088');
    for (let y = 38; y < 56; y += 3) bg.px(190, y, '#e84a6a');
    // luminária de braço
    bg.thickLine(186, 4, 170, 10, 1, '#4a4a52'); bg.poly([[160, 8], [176, 8], [180, 18], [156, 18]], '#3a6a5a'); bg.hline(156, 18, 25, '#ffe8a0'); bg.hline(158, 17, 21, '#fff6d0');
    // Vó atrás da mesa, olhando para o trabalho
    const vo = layer((pc) => {
      pc.poly([[90, 50], [126, 50], [134, 76], [82, 76]], CARD[1]); pc.poly([[90, 50], [98, 50], [92, 76], [82, 76]], CARD[2]); pc.poly([[118, 50], [126, 50], [134, 76], [124, 76]], CARD[0]);
      pc.vline(108, 56, 20, CARD[0]); for (let y = 58; y < 76; y += 5) { pc.px(109, y, '#ffd84a'); pc.px(109, y + 1, '#b88a20'); }
      pc.poly([[90, 49], [126, 49], [120, 60], [108, 54], [96, 60]], '#f2e6cc'); for (let x = 92; x < 124; x += 2) pc.px(x, 51 + (x % 4 === 0 ? 1 : 0), '#d8c8a8');
      // fita métrica no pescoço
      for (let y = 52; y < 76; y++) { pc.px(R(96 + (y - 52) * 0.15), y, '#ffd84a'); pc.px(R(97 + (y - 52) * 0.15), y, (y % 3) ? '#ffd84a' : '#b88a20'); pc.px(R(120 - (y - 52) * 0.15), y, '#ffd84a'); pc.px(R(121 - (y - 52) * 0.15), y, (y % 3) ? '#ffd84a' : '#b88a20'); }
      st.voEye = voHead(pc, 99, 32, { eyes: 'down', mouth: 'smile' });
    });
    bg.blit(vo);
    // mesa
    bg.rect(0, 74, PW, 36, '#9a6640'); for (let y = 76; y < PH; y += 6) bg.hline(0, y, PW, '#86563a'); for (let x = 0; x < PW; x++) if (hh(x * 3.1) < 0.18) bg.vline(x, 76 + (x % 5), 2, '#b07a50');
    bg.hline(0, 74, PW, '#c8945e'); bg.hline(0, 75, PW, '#b07a4c');
    const table = layer((pc) => {
      // caixinha de costura aberta
      pc.rect(26, 76, 50, 18, '#7a3a4a'); pc.rect(28, 78, 46, 14, '#4a1e2a'); pc.hline(26, 76, 50, '#a85a6a');
      pc.poly([[26, 76], [76, 76], [72, 62], [30, 62]], '#8a4656'); pc.poly([[30, 64], [72, 64], [74, 74], [28, 74]], '#d8a0b0');
      for (let x = 32; x < 72; x += 4) pc.px(x, 68, '#f0c8d0');
      for (const [x, c] of [[32, '#e84a40'], [40, '#4a7fe0'], [64, '#7ae07a']]) { pc.rect(x, 82, 5, 7, c); pc.hline(x - 1, 81, 7, WOOD[3]); pc.hline(x - 1, 89, 7, WOOD[2]); }
      // carretel antigo dourado
      pc.rect(46, 70, 14, 3, WOOD[3]); pc.rect(46, 90, 14, 3, WOOD[2]); pc.hline(46, 70, 14, WOOD[4]);
      pc.rect(48, 73, 10, 17, '#e8b830'); for (let y = 74; y < 90; y += 2) pc.hline(48, y, 10, (y % 4) ? '#ffd23f' : '#c89420'); pc.vline(49, 73, 17, '#fff0a0');
      // almofada de alfinetes, tesoura e botões
      ball(pc, 186, 92, 9, 7, ['#701430', '#a8283f', '#de4858', '#ff7a84']);
      for (const [x, y, c] of [[180, 83, '#5ab0ff'], [186, 81, '#ffffff'], [192, 83, '#7ae07a']]) { pc.line(x, y + 2, x + (x - 186) / 3, y + 6, '#cfd6e6'); pc.circle(x, y, 1.4, c); }
      pc.line(150, 104, 168, 96, '#c8ccd8'); pc.line(150, 106, 168, 100, '#a8acb8'); pc.ring(147, 104, 2.5, '#e84a40'); pc.ring(147, 108, 2.5, '#e84a40');
      for (const [x, y, c] of [[22, 104, '#e84a40'], [32, 100, '#4a7fe0'], [196, 106, '#ffd23f']]) { pc.circle(x, y, 2.5, c); pc.px(x - 1, y, '#3a2020'); pc.px(x + 1, y, '#3a2020'); }
      // retalhos
      pc.rect(132, 96, 12, 9, '#ff8a3c'); pc.rect(136, 99, 12, 8, '#4a7fe0'); for (let x = 136; x < 148; x += 2) pc.px(x, 99, '#ffe27a');
    });
    bg.blit(table);
    shadow(bg, 112, 103, 20, 3, '#2a100840');
    // Tico deitadinho na mesa (grande) e a mão que segura
    const tico = ticoPC(1.3); soutline(tico); bg.blit(tico, 90, 64);
    bg.blit(layer((pc) => { arm(pc, [[92, 56], [88, 70], [100, 80]], [CARD[1], CARD[2]], { cuff: '#f2e6cc', hr: 2.8 }); }));
    L(bg);
    addBlink(st, bg, st.voEye, { per: 4.1, ph: 0.4 });
    st.hand = canvasOf(L(layer((pc) => { arm(pc, [[124, 56], [134, 66], [130, 74]], [CARD[0], CARD[1]], { cuff: '#f2e6cc', hr: 2.8 }); })));
  }, (ctx, t, st) => {
    glow(ctx, 168, 20, 46, '#ffd27a', 0.3 + flick(t));
    glow(ctx, 53, 80, 22, '#ffd860', 0.34 + pulse(t, 2) * 0.08);
    motes(ctx, t, 140, 20, 60, 50, 9, '#fff0c0', 6);
    const k = (Math.sin(t * 2.6) + 1) / 2;
    const hx = R(k * 3), hy = R(-k * 9);
    ctx.drawImage(st.hand, hx, hy);
    const nx = 130 + hx, ny = 74 + hy;
    ctx.fillStyle = '#e8ecf4'; ctx.fillRect(nx + 1, ny - 7, 1, 8); ctx.fillStyle = '#ffffff'; ctx.fillRect(nx + 1, ny - 7, 1, 1);
    // linha dourada: carretel → agulha → costura no Tico
    const a = [55, 72], b = [96, 30 + k * 8], c = [nx + 1, ny - 6];
    ctx.fillStyle = '#ffd23f';
    for (let u = 0; u <= 1; u += 0.015) { const [x, y] = qpt(a, b, c, u); ctx.fillRect(R(x), R(y), 1, 1); }
    ctx.fillRect(nx + 1, ny, 1, 3); ctx.fillRect(nx, ny + 3, 3, 1);
    for (let i = 0; i < 4; i++) { const [x, y] = qpt(a, b, c, (t * 0.4 + i / 4) % 1); sparkle(ctx, R(x), R(y), pulse(t, 7, i)); }
    if ((t % 3.3) < 0.25) sparkle(ctx, 103, 38, 1, '#fff6c0');
  }),
});

// =============================================================== mem_7
registerMemory('mem_7', {
  title: 'Medo do Escuro', world: 4,
  text: [
    'Quando a luz apagava, as sombras do quarto pareciam crescer.',
    '— Não tenha medo, Lia. Ele vai te proteger.',
    '— Tem um fio mágico nele. Ele brilha quando você mais precisa.',
  ],
  scene: vignette('mem_7', 'ele vai te proteger', (bg, st) => {
    const L = makeLight({ amb: [0.42, 0.46, 0.72], lights: [
      { x: 104, y: 60, r: 70, c: [0.7, 0.55, 0.18], i: 1.1 },
      { x: 186, y: 26, r: 40, c: [0.12, 0.16, 0.32] }], steps: 6 });
    wallpaper(bg, 0, 0, PW, 92, '#4a4e86', ['#5a5e98', '#6e72aa'], 'stars');
    bg.rect(0, 90, PW, 3, '#2e3058'); planks(bg, 93, ['#22223a', '#2e2e4a', '#3a3a5a']);
    windowNight(bg, 170, 10, 30, 36, { moon: [190, 20], seed: 7 }); windowFrame(bg, 170, 10, 30, 36, ['#1a1a2a', '#2a2a40', '#4a4a64', '#5a5a74', '#6a6a84']);
    curtain(bg, 162, 6, 11, 46, ['#2a2048', '#3a2e62', '#4e4280'], -1); curtain(bg, 197, 6, 11, 46, ['#2a2048', '#3a2e62', '#4e4280'], 1);
    // guarda-roupa entreaberto (de onde vêm as sombras)
    bg.rect(4, 16, 34, 77, '#3a2e3e'); bg.rect(6, 18, 14, 73, '#120c1a'); bg.rect(21, 18, 15, 73, '#4a3a4e'); bg.vline(21, 18, 73, '#5e4a62'); bg.px(23, 54, '#c8a860');
    // luz de feixe da lua no chão
    for (let y = 93; y < PH; y++) for (let x = 120; x < 210; x++) if (bay(x, y) < 0.25 * (1 - Math.abs(x - 170 - (y - 93)) / 24) && Math.abs(x - 170 - (y - 93)) < 24) bg.px(x, y, '#8a9ad040');
    // cama
    const bedL = layer((pc) => { bed(pc, 62, 76, 96, ['#3a4a8a', '#4a5aa0', '#5a3a7a', '#2a6a7a'], { quiltX: 20 }); });
    bg.blit(bedL);
    // Lia escondida debaixo da coberta, só os olhos
    const lia = layer((pc) => {
      st.eye = liaHead(pc, 68, 57, { eyes: 'wide', mouth: 'o', tails: false, bows: false, look: 1 });
      ball(pc, 100, 78, 34, 7, ['#2e3c7a', '#3e4e98', '#5a6ab8']);
      for (let x = 70; x < 132; x += 8) pc.vline(x, 74, 8, '#34428a');
      pc.rect(66, 72, 30, 6, '#4a5aa0'); pc.hline(66, 72, 30, '#7a8ac8'); for (let x = 67; x < 96; x += 2) pc.px(x, 74, '#6a7ac0');
      hand(pc, 74, 72, 2); hand(pc, 84, 72, 2);
    });
    bg.blit(lia);
    // vó sentada na beirada, entregando o Tico
    const vo = layer((pc) => {
      pc.poly([[132, 58], [152, 58], [156, 82], [128, 82]], CARD[1]); pc.poly([[132, 58], [137, 58], [134, 82], [128, 82]], CARD[2]); pc.poly([[148, 58], [152, 58], [156, 82], [151, 82]], CARD[0]);
      pc.poly([[124, 78], [150, 80], [152, 90], [124, 90]], '#4e3c6a');
      pc.rect(124, 88, 6, 10, '#5e4a7c'); pc.ellipse(124, 99, 5, 2, '#2a1a20');
      pc.poly([[131, 57], [153, 57], [149, 65], [142, 61], [135, 65]], '#e8dcc4');
      arm(pc, [[134, 62], [126, 72], [114, 70]], [CARD[1], CARD[2]], { cuff: '#e8dcc4' });
      st.voEye = voHead(pc, 133, 40, { eyes: 'happy', mouth: 'smile' });
    });
    bg.blit(vo);
    L(bg);
    addBlink(st, bg, st.eye, { per: 2.4, ph: 0.3 });
    st.tico = canvasOf(L(soutline(ticoPC(0.85, { flip: true }))));
    st.seams = ticoSeams(0.85, true);
    st.shadow = canvasOf(layer((pc) => {
      for (const [x, y, r] of [[12, 30, 9], [8, 50, 12], [18, 64, 10], [6, 80, 12], [26, 86, 8], [30, 44, 7]]) pc.circle(x, y, r, '#0a0818');
      for (const [x, y, l] of [[30, 30, 14], [34, 52, 16], [28, 72, 12]]) for (let i = 0; i < l; i++) pc.px(x + i, y + R(Math.sin(i * 0.6) * 2), '#0a0818');
      pc.rect(13, 47, 2, 2, '#e04a8a'); pc.rect(19, 48, 2, 2, '#e04a8a');
    }, { outline: false }));
  }, (ctx, t, st) => {
    ctx.globalAlpha = 0.75 + Math.sin(t * 1.1) * 0.1;
    ctx.drawImage(st.shadow, R(Math.sin(t * 1.3) * 2) - R((Math.sin(t * 0.7) + 1) * 3), 0);
    ctx.globalAlpha = 1;
    glow(ctx, 186, 24, 22, '#a8b8ff', 0.16 + pulse(t, 1.2) * 0.04);
    const tb = R(Math.sin(t * 1.6));
    ctx.drawImage(st.tico, 92, 52 + tb);
    const g = 0.5 + 0.5 * Math.sin(t * 2.4);
    glow(ctx, 106, 66 + tb, 26, '#ffe27a', 0.22 + g * 0.18);
    for (const [x, y] of st.seams) dot(ctx, 92 + x, 52 + tb + y, 1, 1, g > 0.4 ? '#fff6b0' : '#ffd23f');
    for (let i = 0; i < 4; i++) { const a = t * 1.4 + i * 1.57; sparkle(ctx, R(106 + Math.cos(a) * 18), R(64 + tb + Math.sin(a) * 10), pulse(t, 5, i), '#ffe27a'); }
  }),
});

// =============================================================== mem_8
registerMemory('mem_8', {
  title: 'A Cama Vazia', world: 4,
  text: [
    'Um trovão. A Lia acordou e tateou a cama: vazia.',
    '— Tico? TICO?! — Procurou debaixo da cama, atrás da cortina...',
    'Só encontrou o escuro. E chorou baixinho, para a tempestade não ouvir.',
  ],
  scene: vignette('mem_8', 'Tico...? cadê você?', (bg, st) => {
    const L = makeLight({ amb: [0.42, 0.46, 0.68], lights: [{ x: 44, y: 40, r: 110, c: [0.18, 0.22, 0.4], i: 1 }, { x: 86, y: 72, r: 34, c: [0.3, 0.32, 0.42], i: 1 }], steps: 6 });
    wallpaper(bg, 0, 0, PW, 94, '#3e4270', ['#4a4e80', '#5a5e90'], 'stars');
    bg.rect(0, 92, PW, 3, '#24264a'); planks(bg, 95, ['#1a1a30', '#24243c', '#30304c']);
    windowNight(bg, 22, 10, 44, 50, { sky: ['#0a0c1e', '#141a36', '#22294c'], seed: 3, roofs: true }); windowFrame(bg, 22, 10, 44, 50, ['#14141e', '#24243a', '#3a3a58', '#4a4a68', '#5a5a78']);
    curtain(bg, 12, 6, 14, 60, ['#1e1a3a', '#2a2450', '#3a3468'], -1); curtain(bg, 62, 6, 14, 60, ['#1e1a3a', '#2a2450', '#3a3468'], 1);
    for (let y = 95; y < PH; y++) for (let x = 0; x < 120; x++) { const c = 44 + (y - 95) * 1.4; if (Math.abs(x - c) < 18 && bay(x, y) < 0.2) bg.px(x, y, '#7a8ac040'); }
    // cama vazia, travesseiro amassado, coberta jogada
    const bedL = layer((pc) => {
      bed(pc, 104, 76, 98, ['#3a4a8a', '#4a5aa0', '#5a3a7a', '#2a6a7a'], { quiltX: 40 });
      pc.ellipse(116, 74, 4, 1.4, '#c8beb0');
      ball(pc, 164, 78, 26, 6, ['#2e3c7a', '#3e4e98', '#5a6ab8']);
      pc.poly([[188, 80], [200, 80], [204, 100], [192, 98]], '#3e4e98'); pc.line(192, 84, 196, 98, '#2e3c7a');
      pc.rect(104, 91, 96, 13, '#05050c');
    });
    bg.blit(bedL);
    // Lia ajoelhada olhando debaixo da cama, chorando
    const lia = layer((pc) => {
      pc.ellipse(90, 100, 13, 4, PJ[0]); pc.ellipse(80, 100, 4, 2.4, SK.b);
      pc.poly([[80, 78], [96, 80], [100, 98], [78, 98]], PJ[1]); pc.poly([[80, 78], [84, 78], [81, 98], [78, 98]], PJ[2]);
      for (const [x, y] of [[86, 86], [92, 92], [88, 95]]) { pc.px(x, y, '#fff6b0'); pc.px(x + 1, y, '#fff6b0'); }
      arm(pc, [[94, 82], [100, 92], [108, 96]], [PJ[1], PJ[2]], { r: 2 });
      st.eye = liaHead(pc, 78, 60, { eyes: 'shut', mouth: 'cry', bows: false, tear: true, flip: true });
      arm(pc, [[82, 82], [76, 88], [80, 80]], [PJ[1], PJ[2]], { r: 2 });
    });
    bg.blit(lia);
    L(bg);
  }, (ctx, t, st) => {
    const Lt = t % 4.6, flash = Lt < 0.08 || (Lt > 0.18 && Lt < 0.26);
    rain(ctx, 22, 10, 44, 50, t, 34, flash ? '#ffffff' : '#7a88c0a0', 110, 4, 0.25);
    if (flash) {
      dot(ctx, 22, 10, 44, 50, '#d8e0ffa0');
      ctx.fillStyle = '#ffffff';
      let x = 48; for (let y = 10; y < 52; y += 2) { x += (hh(y + R(t / 4.6)) - 0.5) * 6; ctx.fillRect(R(x), y, 1, 2); }
    }
    const sob = (t % 2.4) < 0.5 ? (Math.sin(t * 40) > 0 ? 1 : 0) : 0;
    if (sob) ctx.drawImage(st.bg, 74, 56, 30, 26, 74, 55, 30, 26);
    for (let i = 0; i < 2; i++) { const k = (t * 0.9 + i * 0.5) % 1; dot(ctx, 81 + i * 10, 74 + k * 12, 1, 2, '#9ad8ff'); }
    if (flash) { ctx.globalAlpha = 0.28; dot(ctx, 0, 0, PW, PH, '#c8d4ff'); ctx.globalAlpha = 1; }
    if ((t % 6) > 4.6 && (t % 6) < 5.8) font.draw(ctx, 'Tico?', 104, 48, { color: '#c8d0ff', outline: '#14142a', align: 'center' });
  }),
});

// =============================================================== mem_9
registerMemory('mem_9', {
  title: 'Desenho na Geladeira', world: 5,
  text: [
    'Na porta da geladeira, preso com ímãs de frutinha, um desenho torto.',
    'A Lia, a vovó e o Tico, de mãos dadas debaixo de um sol enorme.',
    'Embaixo, em letras tortas: "NÓS 3 PARA SEMPRE".',
  ],
  scene: vignette('mem_9', 'obra-prima da Lia', (bg, st) => {
    const L = makeLight({ amb: [0.96, 0.95, 0.94], lights: [{ x: 30, y: 10, r: 200, c: [0.12, 0.1, 0.04] }], steps: 4 });
    // porta da geladeira
    bg.rect(0, 0, PW, PH, '#cfe6dc');
    for (let x = 0; x < PW; x++) for (let y = 0; y < PH; y++) if (bay(x, y) < 0.12 + x / PW * 0.2) bg.px(x, y, '#bcd8cc');
    bg.rect(0, 0, 8, PH, '#a8c8bc'); bg.rect(4, 30, 4, 54, '#eef6f2'); bg.vline(4, 30, 54, '#ffffff'); bg.vline(7, 30, 54, '#94b4a8');
    // bilhetes e foto ao fundo
    bg.rect(176, 6, 28, 34, '#fff8b0'); for (let y = 12; y < 38; y += 4) bg.hline(179, y, 22, '#d8c870'); bg.circle(190, 7, 2.4, '#4a7fe0');
    bg.rect(180, 66, 26, 30, '#ffffff'); bg.rect(182, 68, 22, 20, '#7aa0c8'); bg.rect(182, 82, 22, 6, '#7ac070'); ball(bg, 193, 80, 5, 4, [TC.s, TC.b, TC.l]); bg.px(195, 79, '#000000');
    // o desenho (papel)
    bg.rect(26, 10, 150, 98, '#b8b0a0'); bg.rect(24, 8, 150, 98, '#fffcf2');
    for (let y = 16; y < 104; y += 8) bg.hline(26, y, 146, '#e4ecf4');
    bg.vline(36, 8, 98, '#f4c8c8');
    const cr = (pts, c, w = 1) => { for (let i = 0; i < pts.length - 1; i++) { const [x0, y0] = pts[i], [x1, y1] = pts[i + 1]; const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0)); for (let k = 0; k <= n; k++) { const x = x0 + (x1 - x0) * k / n, y = y0 + (y1 - y0) * k / n; for (let j = 0; j < w; j++) if (hh(R(x) * 7 + R(y) * 13 + j) > 0.15) bg.px(R(x) + j, R(y), c); } } };
    const fill = (x0, y0, w, h, c, test) => { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) if (test(x, y) && ((x + y * 3) % 4 !== 0) && hh(x * 3 + y * 17) > 0.2) bg.px(x, y, c); };
    // sol enorme
    fill(38, 12, 30, 30, '#ffd23f', (x, y) => Math.hypot(x - 52, y - 26) < 11);
    cr([[44, 25], [44, 25]], '#3a2a10'); cr([[59, 25], [59, 25]], '#3a2a10'); cr([[46, 30], [49, 32], [55, 32], [58, 30]], '#e07a20');
    for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; cr([[52 + Math.cos(a) * 13, 26 + Math.sin(a) * 13], [52 + Math.cos(a) * 18, 26 + Math.sin(a) * 18]], '#ffb020', 2); }
    // grama e casa
    for (let x = 26; x < 172; x++) { const y = 86 + R(Math.sin(x * 0.4) * 1.5); for (let j = 0; j < 6; j++) if (hh(x * 5 + j) > 0.25) bg.px(x, y + j, (x * 7) % 5 ? '#6ab860' : '#4e9a48'); }
    fill(140, 58, 28, 34, '#ee6a5a', () => true); cr([[136, 60], [154, 40], [172, 60], [136, 60]], '#a8503a', 2);
    fill(148, 74, 8, 18, '#8a5a3a', () => true); fill(158, 64, 7, 7, '#8ad0ff', () => true);
    // Lia
    fill(52, 66, 20, 20, '#ff8ac0', (x, y) => Math.abs(x - 62) < (y - 62) * 0.55);
    fill(52, 50, 20, 18, '#ffd9c2', (x, y) => Math.hypot(x - 62, y - 58) < 7.5);
    cr([[54, 54], [58, 51], [66, 51], [70, 55]], '#6e3c24', 2); fill(46, 52, 8, 10, '#6e3c24', (x, y) => Math.hypot(x - 52, y - 57) < 3.2); fill(70, 52, 8, 10, '#6e3c24', (x, y) => Math.hypot(x - 72, y - 57) < 3.2);
    cr([[59, 58], [59, 58]], '#2a1a10'); cr([[65, 58], [65, 58]], '#2a1a10'); cr([[59, 62], [62, 63], [65, 62]], '#e84a6a');
    cr([[58, 84], [56, 92]], '#6e3c24', 2); cr([[66, 84], [68, 92]], '#6e3c24', 2);
    // Vó
    fill(84, 64, 26, 26, '#8e68c4', (x, y) => Math.abs(x - 97) < (y - 60) * 0.45);
    fill(86, 46, 22, 20, '#ffd9c2', (x, y) => Math.hypot(x - 97, y - 55) < 7.5);
    cr([[89, 51], [93, 47], [101, 47], [105, 51]], '#c4bed6', 2); fill(92, 38, 10, 8, '#c4bed6', (x, y) => Math.hypot(x - 97, y - 43) < 3.4);
    bg.ring(94, 55, 2.4, '#b8862a'); bg.ring(100, 55, 2.4, '#b8862a'); cr([[94, 60], [97, 61], [100, 60]], '#e84a6a');
    cr([[93, 88], [92, 92]], '#4a3a2a', 2); cr([[101, 88], [102, 92]], '#4a3a2a', 2);
    // Tico
    fill(112, 72, 26, 16, '#3fc7c0', (x, y) => Math.hypot((x - 124) / 10, (y - 80) / 7) < 1);
    fill(126, 56, 16, 14, '#3fc7c0', (x, y) => Math.hypot((x - 133) / 6, (y - 63) / 5) < 1);
    cr([[126, 74], [131, 66]], '#3fc7c0', 3); cr([[114, 78], [108, 72]], '#3fc7c0', 2);
    for (const [x, y] of [[116, 71], [121, 70], [126, 71], [131, 57], [128, 59]]) cr([[x, y], [x + 1, y - 3], [x + 2, y]], '#ffd23f');
    cr([[135, 61], [135, 61]], '#120a18'); cr([[134, 65], [137, 66]], '#1b4a50');
    cr([[118, 86], [118, 92]], '#2a9d97', 2); cr([[128, 86], [128, 92]], '#2a9d97', 2);
    // mãos dadas
    cr([[70, 72], [86, 70]], '#f0a080', 2); cr([[108, 70], [116, 76]], '#f0a080', 2);
    // corações
    for (const [x, y] of [[78, 36], [116, 30], [140, 44]]) fill(x - 5, y - 3, 11, 10, '#ff5a7a', (px, py) => Math.hypot(px - x + 2, py - y) < 2.6 || Math.hypot(px - x - 2, py - y) < 2.6 || (py > y && Math.abs(px - x) < 5 - (py - y)));
    // ímãs de frutinha
    const mag = layer((pc) => {
      for (const [x, y, c] of [[28, 10, '#e84a40'], [170, 10, '#ffd23f'], [30, 104, '#9a5ad8'], [168, 104, '#ff8a3c']]) { ball(pc, x, y, 5, 5, [mix(c, '#000000', 0.35), c, mix(c, '#ffffff', 0.5), '#ffffff']); pc.px(x, y - 6, '#4ab858'); pc.px(x + 1, y - 6, '#4ab858'); pc.px(x + 1, y - 7, '#4ab858'); }
      ball(pc, 192, 7, 3, 3, ['#2a5ab0', '#4a7fe0', '#8ab0ff']);
    });
    bg.blit(mag);
    L(bg);
  }, (ctx, t, st) => {
    font.draw(ctx, 'NÓS 3 PARA SEMPRE', 100, 95 + R(Math.sin(t * 2) * 0.5), { color: '#4a7fe0', align: 'center' });
    font.draw(ctx, 'LIA', 161, 96, { color: '#e85a9a', align: 'right' });
    const c = (Math.sin(t * 1.3) + 1) / 2;
    if (c > 0.8) { ctx.fillStyle = '#ece4d4'; ctx.beginPath(); ctx.moveTo(174, 106); ctx.lineTo(166, 106); ctx.lineTo(174, 98); ctx.fill(); }
    for (let i = 0; i < 3; i++) if (pulse(t, 3, i * 2) > 0.85) sparkle(ctx, R(40 + hh(i + 4) * 24), R(14 + hh(i + 9) * 24), 1, '#fff6a0');
    glow(ctx, 52, 26, 20, '#fff0a0', 0.12 + pulse(t, 2) * 0.05);
  }),
});

// =============================================================== mem_10
registerMemory('mem_10', {
  title: 'Canção de Ninar', world: 5,
  text: [
    'Toda noite, a vovó cantava baixinho a mesma canção de ninar.',
    '"Dorme, dorme, meu amor, que a linha do sonho já vem te buscar..."',
    'A Lia dormia primeiro. O Tico, dizem, ficava acordado até o fim.',
  ],
  scene: vignette('mem_10', 'dorme, dorme, meu amor', (bg, st) => {
    const L = makeLight({ amb: [0.5, 0.48, 0.74], lights: [
      { x: 194, y: 62, r: 120, c: [0.62, 0.44, 0.2], i: 1.1 },
      { x: 118, y: 24, r: 50, c: [0.12, 0.14, 0.3] }], steps: 6 });
    wallpaper(bg, 0, 0, PW, 92, '#5a4a7e', ['#6a5a90', '#8070a8'], 'stars');
    bg.rect(0, 90, PW, 3, '#3a2e52'); planks(bg, 93, ['#2e2236', '#3c2e46', '#4a3a56']);
    windowNight(bg, 100, 8, 36, 34, { moon: [124, 20], seed: 11 }); windowFrame(bg, 100, 8, 36, 34);
    curtain(bg, 91, 4, 12, 44, ['#5a3a6a', '#7a5288', '#9a70a8'], -1); curtain(bg, 133, 4, 12, 44, ['#5a3a6a', '#7a5288', '#9a70a8'], 1);
    // varal de estrelinhas
    for (let x = 8; x < 88; x++) { const y = R(10 + Math.sin((x - 8) / 80 * Math.PI) * 8); bg.px(x, y, '#2a2240'); if ((x - 8) % 12 === 6) { bg.px(x, y + 1, '#ffe27a'); bg.px(x - 1, y + 2, '#ffe27a'); bg.px(x, y + 2, '#fff6c0'); bg.px(x + 1, y + 2, '#ffe27a'); bg.px(x, y + 3, '#ffe27a'); } }
    sideTable(bg, 182, 70, 26, 22); lampTable(bg, 195, 70);
    rug(bg, 120, 102, 60, 6, ['#3a2a5a', '#5a4a7a', '#7a6a9a', '#c8b8e8']);
    const bedL = layer((pc) => bed(pc, 76, 72, 98, QUILT, { quiltX: 32 }));
    bg.blit(bedL);
    // cadeira + vó cantando
    const vo = layer((pc) => {
      pc.rect(28, 44, 4, 56, WOOD[1]); pc.vline(28, 44, 56, WOOD[3]); pc.circle(30, 43, 2.4, WOOD[2]);
      pc.rect(30, 74, 30, 4, WOOD[2]); pc.rect(32, 78, 3, 22, WOOD[0]); pc.rect(56, 78, 3, 22, WOOD[1]);
      pc.poly([[34, 70], [64, 72], [68, 82], [36, 82]], '#4e3c6a'); pc.hline(36, 71, 28, '#6a5488');
      pc.rect(62, 80, 6, 16, '#5e4a7c'); pc.ellipse(67, 97, 5, 2, '#2a1a20');
      pc.poly([[36, 50], [56, 50], [60, 74], [34, 74]], CARD[1]); pc.poly([[36, 50], [41, 50], [38, 74], [34, 74]], CARD[2]); pc.poly([[52, 50], [56, 50], [60, 74], [55, 74]], CARD[0]);
      pc.poly([[35, 49], [57, 49], [53, 57], [46, 53], [39, 57]], '#e8dcc4');
      arm(pc, [[54, 54], [64, 66], [80, 70]], [CARD[1], CARD[2]], { cuff: '#e8dcc4' });
      arm(pc, [[38, 54], [42, 66], [52, 70]], [CARD[1], CARD[2]], { cuff: '#e8dcc4' });
      st.voEye = voHead(pc, 37, 32, { eyes: 'closed', mouth: 'sing' });
    });
    bg.blit(vo);
    // Lia dormindo abraçada ao Tico (de olhos abertos!)
    const kids = layer((pc) => {
      liaHead(pc, 84, 59, { eyes: 'closed', mouth: 'smile', tails: false, bows: false });
      for (let x = 94; x < 174; x++) {
        const top = R(73 - 3.2 * Math.exp(-(((x - 126) / 16) ** 2)) - 1.5 * Math.exp(-(((x - 152) / 8) ** 2)));
        for (let y = top; y < 86; y++) {
          const gi = Math.floor((x - 94) / 10), gj = Math.floor((y - 70) / 6);
          let c = QUILT[(gi + gj * 2) % 5];
          if (y === top) c = mix(c, '#ffffff', 0.35); else if (y > 82) c = mix(c, '#000000', 0.2);
          if ((x - 94) % 10 === 0 && y % 2) c = '#fff6e0';
          pc.px(x, y, c);
        }
      }
      pc.rect(94, 72, 3, 14, '#f6eee0');
    });
    bg.blit(kids);
    L(bg);
    addBlink(st, bg, st.voEye, { per: 99 });
    st.tico = canvasOf(L(soutline(ticoPC(0.7, { flip: true }))));
    st.arm = canvasOf(L(layer((pc) => { arm(pc, [[100, 76], [104, 72], [110, 70]], [PJ[1], PJ[2]], { r: 1.8 }); })));
  }, (ctx, t, st) => {
    glow(ctx, 195, 56, 44, '#ffc070', 0.36 + flick(t));
    glow(ctx, 124, 20, 16, '#c8d0ff', 0.14);
    for (let i = 0; i < 6; i++) if (pulse(t, 2 + i * 0.3, i) > 0.75) sparkle(ctx, R(102 + hh(i + 5) * 32), R(10 + hh(i + 40) * 18), 1);
    const b = breath(t, 1.1);
    ctx.drawImage(st.tico, 98, 52 + b);
    ctx.drawImage(st.arm, 0, b);
    // Tico pisca devagar, acordado
    if ((t % 5) < 0.15) dot(ctx, 114, 56 + b, 3, 3, '#3f9a9c');
    for (let i = 0; i < 4; i++) {
      const life = (t * 0.16 + i / 4) % 1;
      const x = 58 + life * 60 + Math.sin(t * 2 + i * 1.7) * 4, y = 42 - life * 32;
      ctx.globalAlpha = Math.min(1, (1 - life) * 2, life * 6);
      note(ctx, R(x), R(y), i % 2);
    }
    ctx.globalAlpha = 1;
    const z = (t * 0.45) % 1;
    ctx.globalAlpha = 1 - z;
    font.draw(ctx, 'z', R(90 + z * 6), R(56 - z * 12), { color: '#d8e0ff' });
    ctx.globalAlpha = 1;
  }),
});
