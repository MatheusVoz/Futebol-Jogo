// =============================================================================
// runtime/pixelfont.js — Fonte bitmap em pixel art com acentos do português.
// Glifos de 5 px (capitular 7 px). Atlas por cor em cache.
//   drawPixelText(ctx, text, x, y, { color, scale, align:'left'|'center'|'right', outline, shadow })
//   measurePixelText(text, scale)
// =============================================================================
const G = {
  A: '.xxx./x...x/x...x/xxxxx/x...x/x...x/x...x',
  B: 'xxxx./x...x/x...x/xxxx./x...x/x...x/xxxx.',
  C: '.xxx./x...x/x..../x..../x..../x...x/.xxx.',
  D: 'xxxx./x...x/x...x/x...x/x...x/x...x/xxxx.',
  E: 'xxxxx/x..../x..../xxxx./x..../x..../xxxxx',
  F: 'xxxxx/x..../x..../xxxx./x..../x..../x....',
  G: '.xxx./x...x/x..../x.xxx/x...x/x...x/.xxxx',
  H: 'x...x/x...x/x...x/xxxxx/x...x/x...x/x...x',
  I: 'xxx/.x./.x./.x./.x./.x./xxx',
  J: '..xxx/...x./...x./...x./...x./x..x./.xx..',
  K: 'x...x/x..x./x.x../xx.../x.x../x..x./x...x',
  L: 'x..../x..../x..../x..../x..../x..../xxxxx',
  M: 'x...x/xx.xx/x.x.x/x.x.x/x...x/x...x/x...x',
  N: 'x...x/xx..x/x.x.x/x..xx/x...x/x...x/x...x',
  O: '.xxx./x...x/x...x/x...x/x...x/x...x/.xxx.',
  P: 'xxxx./x...x/x...x/xxxx./x..../x..../x....',
  Q: '.xxx./x...x/x...x/x...x/x.x.x/x..x./.xx.x',
  R: 'xxxx./x...x/x...x/xxxx./x.x../x..x./x...x',
  S: '.xxxx/x..../x..../.xxx./....x/....x/xxxx.',
  T: 'xxxxx/..x../..x../..x../..x../..x../..x..',
  U: 'x...x/x...x/x...x/x...x/x...x/x...x/.xxx.',
  V: 'x...x/x...x/x...x/x...x/x...x/.x.x./..x..',
  W: 'x...x/x...x/x...x/x.x.x/x.x.x/x.x.x/.x.x.',
  X: 'x...x/x...x/.x.x./..x../.x.x./x...x/x...x',
  Y: 'x...x/x...x/.x.x./..x../..x../..x../..x..',
  Z: 'xxxxx/....x/...x./..x../.x.../x..../xxxxx',
  a: '...../...../.xxx./....x/.xxxx/x...x/.xxxx',
  b: 'x..../x..../xxxx./x...x/x...x/x...x/xxxx.',
  c: '..../..../.xxx/x.../x.../x.../.xxx',
  d: '....x/....x/.xxxx/x...x/x...x/x...x/.xxxx',
  e: '...../...../.xxx./x...x/xxxxx/x..../.xxx.',
  f: '..xx/.x../xxxx/.x../.x../.x../.x..',
  g: '...../...../.xxxx/x...x/x...x/x...x/.xxxx/....x/.xxx.',
  h: 'x..../x..../xxxx./x...x/x...x/x...x/x...x',
  i: 'x/./x/x/x/x/x',
  j: '..x/.../..x/..x/..x/..x/..x/x.x/.x.',
  k: 'x.../x.../x..x/x.x./xx../x.x./x..x',
  l: 'x./x./x./x./x./x./.x',
  m: '...../...../xx.x./x.x.x/x.x.x/x.x.x/x.x.x',
  n: '...../...../xxxx./x...x/x...x/x...x/x...x',
  o: '...../...../.xxx./x...x/x...x/x...x/.xxx.',
  p: '...../...../xxxx./x...x/x...x/x...x/xxxx./x..../x....',
  q: '...../...../.xxxx/x...x/x...x/x...x/.xxxx/....x/....x',
  r: '..../..../x.xx/xx../x.../x.../x...',
  s: '..../..../.xxx/x.../.xx./...x/xxx.',
  t: '.x../.x../xxxx/.x../.x../.x../..xx',
  u: '...../...../x...x/x...x/x...x/x...x/.xxxx',
  v: '...../...../x...x/x...x/x...x/.x.x./..x..',
  w: '...../...../x...x/x...x/x.x.x/x.x.x/.x.x.',
  x: '...../...../x...x/.x.x./..x../.x.x./x...x',
  y: '...../...../x...x/x...x/x...x/x...x/.xxxx/....x/.xxx.',
  z: '...../...../xxxxx/...x./..x../.x.../xxxxx',
  0: '.xxx./x...x/x..xx/x.x.x/xx..x/x...x/.xxx.',
  1: '..x../.xx../..x../..x../..x../..x../.xxx.',
  2: '.xxx./x...x/....x/...x./..x../.x.../xxxxx',
  3: 'xxxx./....x/....x/.xxx./....x/....x/xxxx.',
  4: '...x./..xx./.x.x./x..x./xxxxx/...x./...x.',
  5: 'xxxxx/x..../xxxx./....x/....x/x...x/.xxx.',
  6: '.xxx./x..../x..../xxxx./x...x/x...x/.xxx.',
  7: 'xxxxx/....x/...x./..x../.x.../.x.../.x...',
  8: '.xxx./x...x/x...x/.xxx./x...x/x...x/.xxx.',
  9: '.xxx./x...x/x...x/.xxxx/....x/....x/.xxx.',
  '!': 'x/x/x/x/x/./x',
  '?': '.xxx./x...x/....x/...x./..x../...../..x..',
  '.': './././././x',
  ',': '../../../../../.x/x.',
  ':': './././x/./x/.',
  ';': '../../../.x/../.x/x.',
  '-': '.../.../.../xxx/.../.../...',
  '+': '...../..x../..x../xxxxx/..x../..x../.....',
  '=': '..../..../xxxx/..../xxxx/..../....',
  '/': '....x/....x/...x./..x../.x.../x..../x....',
  '\\': 'x..../x..../.x.../..x../...x./....x/....x',
  '(': '.x/x./x./x./x./x./.x',
  ')': 'x./.x/.x/.x/.x/.x/x.',
  '[': 'xx/x./x./x./x./x./xx',
  ']': 'xx/.x/.x/.x/.x/.x/xx',
  "'": 'x/x/./././././.',
  '"': 'x.x/x.x/.../.../.../.../...',
  '%': 'xx..x/xx.x./...x./..x../.x.../.x.xx/x..xx',
  '*': '...../x.x.x/.xxx./xxxxx/.xxx./x.x.x/.....',
  '#': '.x.x./xxxxx/.x.x./.x.x./.x.x./xxxxx/.x.x.',
  '<': '...x/..x./.x../x.../.x../..x./...x',
  '>': 'x.../.x../..x./...x/..x./.x../x...',
  '_': '..../..../..../..../..../..../xxxx',
  '&': '.x../x.x./x.x./.x../x.xx/x..x/.xx.',
  '~': '...../...../.x..x/x.xx./...../...../.....',
  '^': '.x./x.x/.../.../.../.../...',
  '|': 'x/x/x/x/x/x/x',
  '@': '.xxx./x...x/x.xxx/x.x.x/x.xxx/x..../.xxx.',
  $: '..x../.xxxx/x.x../.xxx./..x.x/xxxx./..x..',
  '…': './././././x.x.x',
  '—': '...../...../...../xxxxx/...../...../.....',
  '·': './././x/./././.',
  '–': '..../..../..../xxxx/..../..../....',
  '«': '...../..x.x/.x.x./x.x../.x.x./..x.x/.....',
  '»': '...../x.x../.x.x./..x.x/.x.x./x.x../.....',
  'º': 'xx/xx/../../../../..',
  'ª': 'xx/xx/../../../../..',
  '♥': '...../.x.x./xxxxx/xxxxx/.xxx./..x../.....',
  '★': '..x../..x../xxxxx/.xxx./.x.x./x...x/.....',
  '•': './././x/./././.',
  '→': '...../..x../...x./xxxxx/...x./..x../.....',
  '←': '...../..x../.x.../xxxxx/.x.../..x../.....',
  '↑': '..x../.xxx./x.x.x/..x../..x../..x../.....',
  '↓': '..x../..x../..x../x.x.x/.xxx./..x../.....',
};

const ACCENTS = {
  acute: ['..x', '.x.'],
  grave: ['x..', '.x.'],
  circ: ['.x.', 'x.x'],
  tilde: ['.x.x', 'x.x.'],
  diaer: ['...', 'x.x'],
};
const COMPOSE = {
  á: ['a', 'acute'], à: ['a', 'grave'], â: ['a', 'circ'], ã: ['a', 'tilde'], ä: ['a', 'diaer'],
  é: ['e', 'acute'], è: ['e', 'grave'], ê: ['e', 'circ'], ë: ['e', 'diaer'],
  í: ['ı', 'acute'], ì: ['ı', 'grave'], î: ['ı', 'circ'], ï: ['ı', 'diaer'],
  ó: ['o', 'acute'], ò: ['o', 'grave'], ô: ['o', 'circ'], õ: ['o', 'tilde'], ö: ['o', 'diaer'],
  ú: ['u', 'acute'], ù: ['u', 'grave'], û: ['u', 'circ'], ü: ['u', 'diaer'],
  ñ: ['n', 'tilde'],
  Á: ['A', 'acute'], À: ['A', 'grave'], Â: ['A', 'circ'], Ã: ['A', 'tilde'],
  É: ['E', 'acute'], Ê: ['E', 'circ'], Í: ['I', 'acute'], Ó: ['O', 'acute'], Ô: ['O', 'circ'],
  Õ: ['O', 'tilde'], Ú: ['U', 'acute'], Ü: ['U', 'diaer'], Ñ: ['N', 'tilde'],
};

const glyphs = new Map(); // char -> { w, px: [[x,y],...] }

function parseGlyph(src) {
  const rows = src.split('/');
  const w = Math.max(...rows.map((r) => r.length));
  const px = [];
  rows.forEach((r, y) => { for (let x = 0; x < r.length; x++) if (r[x] === 'x') px.push([x, y]); });
  return { w, px };
}
for (const [ch, src] of Object.entries(G)) glyphs.set(String(ch), parseGlyph(src));
glyphs.set(' ', { w: 3, px: [] });
glyphs.set('ı', { w: 3, px: [[1, 2], [1, 3], [1, 4], [1, 5], [1, 6]] }); // dotless i, centered in 3
// ç / Ç
{
  const c = glyphs.get('c'), C = glyphs.get('C');
  glyphs.set('ç', { w: c.w, px: [...c.px, [2, 7], [1, 8]] });
  glyphs.set('Ç', { w: C.w, px: [...C.px, [2, 7], [1, 8]] });
}
for (const [ch, [base, acc]] of Object.entries(COMPOSE)) {
  const b = glyphs.get(base);
  const a = ACCENTS[acc];
  const upper = base === base.toUpperCase() && base !== 'ı';
  const aw = a[0].length;
  const ox = Math.floor((b.w - aw) / 2);
  const oy = upper ? -2 : 0;
  const px = [...b.px];
  a.forEach((row, y) => { for (let x = 0; x < row.length; x++) if (row[x] === 'x') px.push([ox + x, oy + y]); });
  glyphs.set(ch, { w: Math.max(b.w, aw), px });
}
const FALLBACK = parseGlyph('xxx/x.x/x.x/x.x/x.x/x.x/xxx');

const ATLAS_TOP = 2;
const CELL_H = 12;
const CELL_W = 6;
const charList = [...glyphs.keys()];
const charIndex = new Map(charList.map((c, i) => [c, i]));
const atlasCache = new Map();
const glyphOf = (ch) => glyphs.get(ch) || FALLBACK;

function getAtlas(color) {
  let a = atlasCache.get(color);
  if (a) return a;
  const cols = 32;
  const rows = Math.ceil((charList.length + 1) / cols);
  a = document.createElement('canvas');
  a.width = cols * CELL_W;
  a.height = rows * CELL_H;
  const ctx = a.getContext('2d');
  ctx.fillStyle = color;
  const drawG = (g, idx) => {
    const cx = (idx % cols) * CELL_W, cy = Math.floor(idx / cols) * CELL_H;
    for (const [x, y] of g.px) ctx.fillRect(cx + x, cy + y + ATLAS_TOP, 1, 1);
  };
  charList.forEach((ch, i) => drawG(glyphs.get(ch), i));
  drawG(FALLBACK, charList.length);
  if (atlasCache.size > 64) atlasCache.delete(atlasCache.keys().next().value);
  atlasCache.set(color, a);
  return a;
}

export const PIXEL_LINE = 10;

// Modo "desenho liso": o mesmo texto é desenhado com uma fonte normal, no mesmo
// tamanho e posição da fonte de pixel (assim nada sai do lugar).
let SMOOTH = false;
export function setSmoothText(on) { SMOOTH = !!on; }
export function smoothText() { return SMOOTH; }
const SM_FONT = '600 8.6px system-ui, -apple-system, Roboto, "Segoe UI", sans-serif';
let mctx = null;
function smoothWidth(line) {
  if (!mctx) { const c = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(4, 4) : document.createElement('canvas'); mctx = c.getContext('2d'); }
  mctx.font = SM_FONT;
  return Math.ceil(mctx.measureText(line).width);
}

export function measureLine(line) {
  if (SMOOTH) return smoothWidth(line);
  let w = 0;
  for (const ch of line) w += glyphOf(ch).w + 1;
  return w > 0 ? w - 1 : 0;
}

export function measurePixelText(text, scale = 1) {
  const lines = String(text).split('\n');
  return { w: Math.max(0, ...lines.map(measureLine)) * scale, h: lines.length * PIXEL_LINE * scale };
}

function drawLine(ctx, line, x, y, color) {
  const atlas = getAtlas(color);
  let cx = x;
  for (const ch of line) {
    const g = glyphOf(ch);
    const idx = charIndex.has(ch) ? charIndex.get(ch) : charList.length;
    const sx = (idx % 32) * CELL_W, sy = Math.floor(idx / 32) * CELL_H;
    ctx.drawImage(atlas, sx, sy, CELL_W, CELL_H, cx, y - ATLAS_TOP, CELL_W, CELL_H);
    cx += g.w + 1;
  }
}

/** Desenha texto em pixel art. (x,y) = topo; align horizontal relativo a x. */
export function drawPixelText(ctx, text, x, y, opts = {}) {
  const scale = Math.max(1, opts.scale || 1);
  const lines = String(text).split('\n');
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.scale(scale, scale);
  if (SMOOTH) {
    ctx.font = SM_FONT;
    ctx.textBaseline = 'top';
    ctx.textAlign = opts.align === 'center' ? 'center' : opts.align === 'right' ? 'right' : 'left';
    ctx.lineJoin = 'round';
    lines.forEach((line, i) => {
      const ly = i * PIXEL_LINE - 0.6;
      if (opts.outline) { ctx.lineWidth = 2.2; ctx.strokeStyle = opts.outline; ctx.strokeText(line, 0, ly); }
      else if (opts.shadow) { ctx.fillStyle = opts.shadow; ctx.fillText(line, 0.7, ly + 0.7); }
      ctx.fillStyle = opts.color || '#ffffff';
      ctx.fillText(line, 0, ly);
    });
    ctx.restore();
    return;
  }
  // sem suavização: senão o atlas "vaza" e aparecem riscos embaixo das letras
  ctx.imageSmoothingEnabled = false;
  const passes = [];
  if (opts.outline) for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]]) passes.push([dx, dy, opts.outline]);
  else if (opts.shadow) passes.push([1, 1, opts.shadow]);
  passes.push([0, 0, opts.color || '#ffffff']);
  for (const [dx, dy, col] of passes) {
    lines.forEach((line, i) => {
      const w = measureLine(line);
      const lx = opts.align === 'center' ? -Math.floor(w / 2) : opts.align === 'right' ? -w : 0;
      drawLine(ctx, line, lx + dx, i * PIXEL_LINE + dy, col);
    });
  }
  ctx.restore();
}
