// =============================================================================
// editor/pixel.js — Editor de pixel art: lápis, borracha, balde, conta-gotas,
// linha, retângulo, círculo, mover, espelho, quadros de animação com papel
// vegetal (onion skin), tamanho da tela, importar imagem, desfazer.
// =============================================================================
import { h, icon, iconBtn, btn, clear, sheet, choose, confirmDlg, promptDlg, toast, PALETTE, pickColor, pickFile, readAsDataURL, segmented, numberInput, field } from './ui.js';
import { hexToRgb, rgbToHex, loadImage } from '../core/util.js';

const TOOLS = [
  { id: 'pencil', icon: 'pencil', label: 'Lápis' },
  { id: 'eraser', icon: 'eraser', label: 'Borracha' },
  { id: 'fill', icon: 'fill', label: 'Balde' },
  { id: 'picker', icon: 'picker', label: 'Conta-gotas' },
  { id: 'line', icon: 'line', label: 'Linha' },
  { id: 'rect', icon: 'rect', label: 'Retângulo' },
  { id: 'circle', icon: 'circle', label: 'Círculo' },
  { id: 'move', icon: 'move', label: 'Mover' },
];

function mk(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

/**
 * Abre o editor para a imagem `imageId` do projeto.
 * opts: { anim: índice inicial, title, onSave(res) }
 */
export async function openPixelEditor(project, imageId, opts = {}) {
  const im = project.images[imageId];
  if (!im) return;
  // decodifica todos os quadros
  const anims = [];
  for (const a of im.anims) {
    const frames = [];
    for (const src of a.frames) {
      const c = mk(im.w, im.h);
      const img = await loadImage(src);
      if (img) c.getContext('2d').drawImage(img, 0, 0);
      frames.push(c);
    }
    if (!frames.length) frames.push(mk(im.w, im.h));
    anims.push({ name: a.name, fps: a.fps, loop: a.loop, frames });
  }
  const st = {
    W: im.w, H: im.h, ai: Math.min(opts.anim || 0, anims.length - 1), fi: 0,
    tool: 'pencil', color: '#1a1423', size: 1, mirror: false, onion: true, grid: true,
    zoom: 8, ox: 0, oy: 0, undo: [], redo: [], resized: false, dirty: true,
    recent: [],
  };
  const frame = () => anims[st.ai].frames[st.fi];

  const cv = h('canvas.px-cv');
  const g = cv.getContext('2d');
  const wrap = h('div.px-wrap', cv);
  const toolsEl = h('div.px-tools');
  const palEl = h('div.px-pal');
  const framesEl = h('div.px-frames');
  const animSel = h('button.pick.px-anim', { type: 'button' });
  const curColor = h('button.px-cur', { type: 'button', title: 'Escolher cor' });
  const sizeBtn = h('button.px-size', { type: 'button', title: 'Tamanho do pincel' });
  const preview = h('canvas.px-prev', { width: 64, height: 64 });

  const s = sheet({
    title: 'Desenho: ' + (opts.title || im.name),
    full: true,
    noPad: true,
    cls: 'px-sheet',
    content(body) {
      const top = h('div.px-top',
        animSel,
        iconBtn('undo', undo, 'Desfazer'), iconBtn('redo', redo, 'Refazer'),
        iconBtn('mirror', () => { st.mirror = !st.mirror; refreshTools(); toast(st.mirror ? 'Espelho ligado: desenha dos dois lados' : 'Espelho desligado'); }, 'Espelho', 'px-mirror'),
        iconBtn('onion', () => { st.onion = !st.onion; refreshTools(); st.dirty = true; }, 'Papel vegetal (quadro anterior)', 'px-onion'),
        iconBtn('grid', () => { st.grid = !st.grid; refreshTools(); st.dirty = true; }, 'Grade', 'px-grid'),
        iconBtn('more', moreMenu, 'Mais'));
      body.append(top, h('div.px-main', wrap, toolsEl), h('div.px-bottom', h('div.px-colors', curColor, sizeBtn, palEl), h('div.px-frow', preview, framesEl)));
    },
    actions: [
      { label: 'Cancelar', onClick: (x) => { cancelled = true; x.close(); } },
      { label: 'Salvar desenho', primary: true, icon: 'check', onClick: (x) => { save(); x.close(); } },
    ],
    onClose: () => { running = false; },
  });
  let cancelled = false;
  let running = true;

  // ------------------------------------------------------------ UI
  for (const t of TOOLS) {
    const b = h('button.px-tool', { type: 'button', dataset: { tool: t.id }, title: t.label }, icon(t.icon, 20));
    b.addEventListener('click', () => { st.tool = t.id; refreshTools(); });
    toolsEl.appendChild(b);
  }
  toolsEl.append(iconBtn('zoomIn', () => zoomBy(1.5), 'Aproximar'), iconBtn('zoomOut', () => zoomBy(1 / 1.5), 'Afastar'), iconBtn('scene', fit, 'Centralizar'));
  function refreshTools() {
    for (const b of toolsEl.querySelectorAll('.px-tool')) b.classList.toggle('on', b.dataset.tool === st.tool);
    s.el.querySelector('.px-mirror')?.classList.toggle('on', st.mirror);
    s.el.querySelector('.px-onion')?.classList.toggle('on', st.onion);
    s.el.querySelector('.px-grid')?.classList.toggle('on', st.grid);
    curColor.style.background = st.color === 'transparent' ? '' : st.color;
    sizeBtn.textContent = st.size + 'px';
  }
  function buildPalette() {
    clear(palEl);
    const cols = [...new Set([...st.recent, ...PALETTE])];
    for (const c of cols) {
      const b = h('button', { type: 'button', style: { background: c }, class: c === st.color ? 'on' : '' });
      b.addEventListener('click', () => { setColor(c); });
      palEl.appendChild(b);
    }
  }
  function setColor(c) {
    st.color = c;
    if (st.tool === 'eraser' || st.tool === 'picker' || st.tool === 'move') st.tool = 'pencil';
    st.recent = [c, ...st.recent.filter((x) => x !== c)].slice(0, 8);
    buildPalette(); refreshTools();
  }
  curColor.addEventListener('click', async () => { const c = await pickColor(st.color); if (c) setColor(c.slice(0, 7)); });
  sizeBtn.addEventListener('click', () => { st.size = st.size >= 4 ? 1 : st.size + 1; refreshTools(); });
  animSel.addEventListener('click', animMenu);

  function buildFrames() {
    clear(framesEl);
    const a = anims[st.ai];
    animSel.innerHTML = '';
    animSel.append(icon('film', 16), h('span', a.name + ' · ' + a.fps + ' qps'), icon('chevronDown', 14));
    a.frames.forEach((f, i) => {
      const th = mk(f.width, f.height);
      th.getContext('2d').drawImage(f, 0, 0);
      const b = h('button.px-fr', { type: 'button', class: i === st.fi ? 'on' : '' }, th, h('span', String(i + 1)));
      b.addEventListener('click', () => { if (st.fi === i) frameMenu(i); else { st.fi = i; buildFrames(); st.dirty = true; } });
      framesEl.appendChild(b);
    });
    const add = h('button.px-fr.add', { type: 'button', title: 'Novo quadro (cópia do atual)' }, icon('plus', 22));
    add.addEventListener('click', () => {
      const c = mk(st.W, st.H); c.getContext('2d').drawImage(frame(), 0, 0);
      a.frames.splice(st.fi + 1, 0, c); st.fi++;
      buildFrames(); st.dirty = true;
    });
    framesEl.appendChild(add);
    const cur = framesEl.children[st.fi];
    if (cur && cur.scrollIntoView) cur.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  function updateThumb() {
    const b = framesEl.children[st.fi];
    if (!b) return;
    const th = b.querySelector('canvas');
    const tg = th.getContext('2d'); tg.clearRect(0, 0, th.width, th.height); tg.drawImage(frame(), 0, 0);
  }

  async function frameMenu(i) {
    const a = anims[st.ai];
    const v = await choose('Quadro ' + (i + 1), [
      { value: 'dup', label: 'Duplicar', icon: 'copy' },
      { value: 'left', label: 'Mover para a esquerda', icon: 'back' },
      { value: 'right', label: 'Mover para a direita', icon: 'chevronRight' },
      { value: 'clear', label: 'Limpar', icon: 'eraser' },
      { value: 'del', label: 'Excluir quadro', icon: 'trash', danger: true },
    ]);
    if (v === 'dup') { const c = mk(st.W, st.H); c.getContext('2d').drawImage(a.frames[i], 0, 0); a.frames.splice(i + 1, 0, c); st.fi = i + 1; }
    if (v === 'left' && i > 0) { const [f] = a.frames.splice(i, 1); a.frames.splice(i - 1, 0, f); st.fi = i - 1; }
    if (v === 'right' && i < a.frames.length - 1) { const [f] = a.frames.splice(i, 1); a.frames.splice(i + 1, 0, f); st.fi = i + 1; }
    if (v === 'clear') { pushUndo(); a.frames[i].getContext('2d').clearRect(0, 0, st.W, st.H); }
    if (v === 'del') { if (a.frames.length <= 1) { toast('A animação precisa de pelo menos um quadro'); return; } a.frames.splice(i, 1); st.fi = Math.max(0, i - 1); }
    buildFrames(); st.dirty = true;
  }

  async function animMenu() {
    const opts2 = anims.map((a, i) => ({ value: i, label: a.name, desc: a.frames.length + ' quadro(s)', icon: 'film' }));
    opts2.push({ header: 'Animação atual' });
    opts2.push({ value: 'fps', label: 'Velocidade: ' + anims[st.ai].fps + ' qps', icon: 'speed' });
    opts2.push({ value: 'new', label: 'Nova animação', icon: 'plus' });
    const v = await choose('Animações', opts2, { current: st.ai });
    if (typeof v === 'number') { st.ai = v; st.fi = 0; buildFrames(); st.dirty = true; }
    if (v === 'fps') { const n = await promptDlg('Quadros por segundo', String(anims[st.ai].fps)); if (n && !isNaN(+n)) { anims[st.ai].fps = Math.max(1, Math.min(60, +n)); buildFrames(); } }
    if (v === 'new') {
      const n = await promptDlg('Nome da animação', '', { placeholder: 'andar, pular, parado, cair, atacar...' });
      if (!n) return;
      const c = mk(st.W, st.H); c.getContext('2d').drawImage(frame(), 0, 0);
      anims.push({ name: n.trim().slice(0, 20), fps: 8, loop: true, frames: [c] });
      st.ai = anims.length - 1; st.fi = 0; buildFrames(); st.dirty = true;
    }
  }

  async function moreMenu() {
    const v = await choose('Desenho', [
      { value: 'size', label: `Tamanho da tela: ${st.W}×${st.H}`, icon: 'resize' },
      { value: 'flipH', label: 'Espelhar quadro na horizontal', icon: 'flipH' },
      { value: 'flipV', label: 'Virar quadro na vertical', icon: 'flipV' },
      { value: 'flipAll', label: 'Espelhar todos os quadros', icon: 'mirror' },
      { value: 'outline', label: 'Contorno automático (cor atual)', icon: 'magic' },
      { value: 'removeBg', label: 'Remover fundo deste quadro', icon: 'wand', desc: 'Apaga a cor das bordas (bom para imagens importadas)' },
      { value: 'removeBgAll', label: 'Remover fundo de todos os quadros', icon: 'wand' },
      { value: 'import', label: 'Importar imagem neste quadro', icon: 'upload' },
      { value: 'clear', label: 'Limpar quadro', icon: 'eraser', danger: true },
    ]);
    if (v === 'removeBg') { pushUndo(); const n = removeBg(frame()); st.dirty = true; updateThumb(); toast(n ? n + ' pixels apagados' : 'Nenhum fundo sólido encontrado nas bordas'); }
    if (v === 'removeBgAll') { let n = 0; for (const a of anims) for (const f of a.frames) n += removeBg(f); st.undo = []; buildFrames(); st.dirty = true; toast(n ? n + ' pixels apagados' : 'Nenhum fundo sólido encontrado nas bordas'); }
    if (v === 'size') resizeDialog();
    if (v === 'flipH' || v === 'flipV') { pushUndo(); flip(frame(), v === 'flipH'); st.dirty = true; updateThumb(); }
    if (v === 'flipAll') { for (const a of anims) for (const f of a.frames) flip(f, true); st.undo = []; buildFrames(); st.dirty = true; }
    if (v === 'outline') { pushUndo(); outline(frame(), st.color); st.dirty = true; updateThumb(); }
    if (v === 'clear') { pushUndo(); frame().getContext('2d').clearRect(0, 0, st.W, st.H); st.dirty = true; updateThumb(); }
    if (v === 'import') {
      const f = await pickFile('image/*');
      if (!f) return;
      const img = await loadImage(await readAsDataURL(f));
      if (!img) return;
      pushUndo();
      const c = frame().getContext('2d');
      c.clearRect(0, 0, st.W, st.H);
      const k = Math.min(st.W / img.width, st.H / img.height);
      c.imageSmoothingEnabled = false;
      c.drawImage(img, Math.round((st.W - img.width * k) / 2), Math.round((st.H - img.height * k) / 2), Math.round(img.width * k), Math.round(img.height * k));
      st.dirty = true; updateThumb();
    }
  }
  function flip(f, horiz) {
    const c = mk(f.width, f.height); const cg = c.getContext('2d');
    cg.translate(horiz ? f.width : 0, horiz ? 0 : f.height); cg.scale(horiz ? -1 : 1, horiz ? 1 : -1); cg.drawImage(f, 0, 0);
    const fg = f.getContext('2d'); fg.clearRect(0, 0, f.width, f.height); fg.drawImage(c, 0, 0);
  }
  function outline(f, col) {
    const fg = f.getContext('2d');
    const d = fg.getImageData(0, 0, f.width, f.height);
    const out = new Uint8ClampedArray(d.data);
    const { r, g: gg, b } = hexToRgb(col);
    const A = (x, y) => (x < 0 || y < 0 || x >= f.width || y >= f.height ? 0 : d.data[(y * f.width + x) * 4 + 3]);
    for (let y = 0; y < f.height; y++) for (let x = 0; x < f.width; x++) {
      if (A(x, y) > 20) continue;
      if (A(x - 1, y) > 20 || A(x + 1, y) > 20 || A(x, y - 1) > 20 || A(x, y + 1) > 20) { const i = (y * f.width + x) * 4; out[i] = r; out[i + 1] = gg; out[i + 2] = b; out[i + 3] = 255; }
    }
    fg.putImageData(new ImageData(out, f.width, f.height), 0, 0);
  }
  /** Apaga o fundo: a cor mais comum nas bordas, a partir das bordas (com tolerância). */
  function removeBg(f, tol = 42) {
    const W = f.width, H = f.height;
    const fg = f.getContext('2d');
    const d = fg.getImageData(0, 0, W, H);
    const D = d.data;
    const count = new Map();
    const border = [];
    for (let x = 0; x < W; x++) border.push([x, 0], [x, H - 1]);
    for (let y = 1; y < H - 1; y++) border.push([0, y], [W - 1, y]);
    for (const [x, y] of border) {
      const i = (y * W + x) * 4;
      if (D[i + 3] < 20) continue;
      const key = (D[i] >> 3) << 10 | (D[i + 1] >> 3) << 5 | (D[i + 2] >> 3);
      count.set(key, (count.get(key) || 0) + 1);
    }
    if (!count.size) return 0;
    let best = 0, bestN = 0;
    for (const [k, n] of count) if (n > bestN) { best = k; bestN = n; }
    if (bestN < border.length * 0.15) return 0;
    const br = ((best >> 10) & 31) * 8 + 4, bg = ((best >> 5) & 31) * 8 + 4, bb = (best & 31) * 8 + 4;
    const near = (i) => D[i + 3] >= 20 && Math.abs(D[i] - br) + Math.abs(D[i + 1] - bg) + Math.abs(D[i + 2] - bb) <= tol * 1.5;
    const seen = new Uint8Array(W * H);
    const stack = [];
    for (const [x, y] of border) stack.push(y * W + x);
    let n = 0;
    while (stack.length) {
      const p = stack.pop();
      if (seen[p]) continue;
      seen[p] = 1;
      const i = p * 4;
      if (!near(i)) continue;
      D[i + 3] = 0; n++;
      const x = p % W, y = (p / W) | 0;
      if (x > 0) stack.push(p - 1);
      if (x < W - 1) stack.push(p + 1);
      if (y > 0) stack.push(p - W);
      if (y < H - 1) stack.push(p + W);
    }
    fg.putImageData(d, 0, 0);
    return n;
  }

  function resizeDialog() {
    let w = st.W, hh = st.H;
    sheet({
      title: 'Tamanho da tela de desenho',
      content(body) {
        body.append(
          h('p.help', 'O desenho fica centralizado. Sprites da biblioteca têm 16×16.'),
          h('div.chips', [8, 16, 24, 32, 48, 64].map((n) => { const c = h('button.chip', { type: 'button' }, n + '×' + n); c.addEventListener('click', () => { w = n; hh = n; body.querySelectorAll('.inp')[0].value = n; body.querySelectorAll('.inp')[1].value = n; }); return c; })),
          h('div.row2', field('Largura', numberInput(w, (v) => { w = v; }, { min: 1, max: 256 })), field('Altura', numberInput(hh, (v) => { hh = v; }, { min: 1, max: 256 }))));
      },
      actions: [
        { label: 'Cancelar', onClick: (x) => x.close() },
        {
          label: 'Aplicar', primary: true, onClick: (x) => {
            w = Math.max(1, Math.min(256, Math.round(w))); hh = Math.max(1, Math.min(256, Math.round(hh)));
            for (const a of anims) a.frames = a.frames.map((f) => { const c = mk(w, hh); c.getContext('2d').drawImage(f, Math.round((w - f.width) / 2), hh - f.height < 0 ? Math.round((hh - f.height) / 2) : hh - f.height); return c; });
            st.W = w; st.H = hh; st.resized = true; st.undo = []; st.redo = [];
            fit(); buildFrames(); x.close();
          },
        },
      ],
    });
  }

  // ------------------------------------------------------------ desfazer
  function pushUndo() {
    st.undo.push({ ai: st.ai, f: frame(), data: frame().getContext('2d').getImageData(0, 0, st.W, st.H) });
    if (st.undo.length > 80) st.undo.shift();
    st.redo = [];
  }
  function undo() {
    const u = st.undo.pop(); if (!u) return;
    const fg = u.f.getContext('2d');
    st.redo.push({ ai: u.ai, f: u.f, data: fg.getImageData(0, 0, u.f.width, u.f.height) });
    fg.putImageData(u.data, 0, 0);
    st.dirty = true; buildFrames();
  }
  function redo() {
    const r = st.redo.pop(); if (!r) return;
    const fg = r.f.getContext('2d');
    st.undo.push({ ai: r.ai, f: r.f, data: fg.getImageData(0, 0, r.f.width, r.f.height) });
    fg.putImageData(r.data, 0, 0);
    st.dirty = true; buildFrames();
  }

  // ------------------------------------------------------------ desenho na tela
  function fit() {
    const r = wrap.getBoundingClientRect();
    const z = Math.max(1, Math.floor(Math.min((r.width - 24) / st.W, (r.height - 24) / st.H)));
    st.zoom = z;
    st.ox = Math.round((r.width - st.W * z) / 2); st.oy = Math.round((r.height - st.H * z) / 2);
    st.dirty = true;
  }
  function zoomBy(f, cx, cy) {
    const r = wrap.getBoundingClientRect();
    cx = cx ?? r.width / 2; cy = cy ?? r.height / 2;
    const nz = Math.max(1, Math.min(64, st.zoom * f));
    const wx = (cx - st.ox) / st.zoom, wy = (cy - st.oy) / st.zoom;
    st.zoom = nz; st.ox = cx - wx * nz; st.oy = cy - wy * nz;
    st.dirty = true;
  }
  let preview2 = null; // pixels da forma em andamento
  function draw() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const r = wrap.getBoundingClientRect();
    const cw = Math.round(r.width * dpr), ch = Math.round(r.height * dpr);
    if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = '#16141f'; g.fillRect(0, 0, r.width, r.height);
    const z = st.zoom, ox = st.ox, oy = st.oy;
    // xadrez
    g.save();
    g.beginPath(); g.rect(ox, oy, st.W * z, st.H * z); g.clip();
    const cs = Math.max(4, z / 2);
    for (let y = 0; y < st.H * z; y += cs) for (let x = 0; x < st.W * z; x += cs) { g.fillStyle = ((x / cs + y / cs) & 1) ? '#3a3648' : '#2e2b3a'; g.fillRect(ox + x, oy + y, cs, cs); }
    g.restore();
    g.imageSmoothingEnabled = false;
    const a = anims[st.ai];
    if (st.onion && st.fi > 0) { g.globalAlpha = 0.3; g.drawImage(a.frames[st.fi - 1], ox, oy, st.W * z, st.H * z); g.globalAlpha = 1; }
    g.drawImage(frame(), ox, oy, st.W * z, st.H * z);
    if (preview2) {
      g.fillStyle = st.tool === 'eraser' ? 'rgba(255,255,255,0.5)' : st.color;
      for (const [x, y] of preview2) g.fillRect(ox + x * z, oy + y * z, z, z);
    }
    if (st.grid && z >= 6) {
      g.strokeStyle = 'rgba(255,255,255,0.08)'; g.lineWidth = 1;
      g.beginPath();
      for (let x = 0; x <= st.W; x++) { g.moveTo(ox + x * z + 0.5, oy); g.lineTo(ox + x * z + 0.5, oy + st.H * z); }
      for (let y = 0; y <= st.H; y++) { g.moveTo(ox, oy + y * z + 0.5); g.lineTo(ox + st.W * z, oy + y * z + 0.5); }
      g.stroke();
    }
    if (st.mirror) { g.strokeStyle = 'rgba(255,138,61,0.7)'; g.setLineDash([4, 4]); g.beginPath(); g.moveTo(ox + st.W * z / 2, oy - 6); g.lineTo(ox + st.W * z / 2, oy + st.H * z + 6); g.stroke(); g.setLineDash([]); }
    g.strokeStyle = 'rgba(255,255,255,0.3)'; g.strokeRect(ox - 0.5, oy - 0.5, st.W * z + 1, st.H * z + 1);
  }
  // prévia animada
  let pvT = 0, pvF = 0, lastT = performance.now();
  function loop(t) {
    if (!running) return;
    requestAnimationFrame(loop);
    if (st.dirty) { st.dirty = false; draw(); }
    const a = anims[st.ai];
    pvT += (t - lastT) / 1000; lastT = t;
    if (pvT > 1 / a.fps) { pvT = 0; pvF = (pvF + 1) % a.frames.length; }
    const pg = preview.getContext('2d');
    pg.clearRect(0, 0, 64, 64);
    pg.imageSmoothingEnabled = false;
    const f = a.frames[Math.min(pvF, a.frames.length - 1)];
    const k = Math.min(60 / f.width, 60 / f.height);
    pg.drawImage(f, (64 - f.width * k) / 2, (64 - f.height * k) / 2, f.width * k, f.height * k);
  }

  // ------------------------------------------------------------ ferramentas
  const ptrs = new Map();
  let act = null;
  const toPx = (e) => { const r = cv.getBoundingClientRect(); return { x: Math.floor((e.clientX - r.left - st.ox) / st.zoom), y: Math.floor((e.clientY - r.top - st.oy) / st.zoom), sx: e.clientX - r.left, sy: e.clientY - r.top }; };
  function plot(ctx, x, y, erase) {
    const sz = st.size;
    const pts = [[x, y]];
    if (st.mirror) pts.push([st.W - 1 - x - (sz - 1), y]);
    for (const [px, py] of pts) {
      const x0 = px - Math.floor((sz - 1) / 2), y0 = py - Math.floor((sz - 1) / 2);
      if (erase) ctx.clearRect(x0, y0, sz, sz);
      else { ctx.fillStyle = st.color; ctx.fillRect(x0, y0, sz, sz); }
    }
  }
  function linePts(x0, y0, x1, y1) {
    const pts = [];
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (let i = 0; i < 2000; i++) {
      pts.push([x0, y0]);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
    return pts;
  }
  function rectPts(x0, y0, x1, y1) {
    const pts = [];
    const [a, b] = [Math.min(x0, x1), Math.max(x0, x1)], [c, d] = [Math.min(y0, y1), Math.max(y0, y1)];
    for (let x = a; x <= b; x++) { pts.push([x, c], [x, d]); }
    for (let y = c; y <= d; y++) { pts.push([a, y], [b, y]); }
    return pts;
  }
  function ellipsePts(x0, y0, x1, y1) {
    const pts = [];
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, rx = Math.abs(x1 - x0) / 2, ry = Math.abs(y1 - y0) / 2;
    if (rx < 0.5 || ry < 0.5) return linePts(x0, y0, x1, y1);
    const n = Math.max(16, Math.ceil((rx + ry) * 4));
    let last = null;
    for (let i = 0; i <= n; i++) {
      const t = (i / n) * Math.PI * 2;
      const p = [Math.round(cx + Math.cos(t) * rx), Math.round(cy + Math.sin(t) * ry)];
      if (!last || last[0] !== p[0] || last[1] !== p[1]) pts.push(p);
      last = p;
    }
    return pts;
  }
  function flood(x, y) {
    const f = frame(), fg = f.getContext('2d');
    const d = fg.getImageData(0, 0, st.W, st.H);
    const D = d.data;
    const i0 = (y * st.W + x) * 4;
    const t = [D[i0], D[i0 + 1], D[i0 + 2], D[i0 + 3]];
    const { r, g: gg, b } = hexToRgb(st.color);
    const rep = [r, gg, b, 255];
    if (t[0] === rep[0] && t[1] === rep[1] && t[2] === rep[2] && t[3] === rep[3]) return;
    const same = (i) => D[i] === t[0] && D[i + 1] === t[1] && D[i + 2] === t[2] && D[i + 3] === t[3];
    const stack = [[x, y]];
    while (stack.length) {
      const [px, py] = stack.pop();
      if (px < 0 || py < 0 || px >= st.W || py >= st.H) continue;
      const i = (py * st.W + px) * 4;
      if (!same(i)) continue;
      D[i] = rep[0]; D[i + 1] = rep[1]; D[i + 2] = rep[2]; D[i + 3] = rep[3];
      stack.push([px + 1, py], [px - 1, py], [px, py + 1], [px, py - 1]);
    }
    fg.putImageData(d, 0, 0);
  }

  cv.addEventListener('pointerdown', (e) => {
    cv.setPointerCapture(e.pointerId);
    const p = toPx(e);
    ptrs.set(e.pointerId, p);
    if (ptrs.size === 2) {
      // pinça: desfaz o traço começado e passa a navegar
      if (act && act.undone === false && act.started) { undo(); st.redo.pop(); }
      preview2 = null;
      const [a, b] = [...ptrs.values()];
      act = { type: 'pinch', d: Math.hypot(a.sx - b.sx, a.sy - b.sy), cx: (a.sx + b.sx) / 2, cy: (a.sy + b.sy) / 2 };
      return;
    }
    if (ptrs.size > 2) return;
    if (e.button === 1 || e.button === 2) { act = { type: 'pan', sx: p.sx, sy: p.sy, ox: st.ox, oy: st.oy }; return; }
    const ctx = frame().getContext('2d');
    const tool = st.tool;
    if (tool === 'picker') {
      if (p.x >= 0 && p.y >= 0 && p.x < st.W && p.y < st.H) {
        const d = ctx.getImageData(p.x, p.y, 1, 1).data;
        if (d[3] > 0) { setColor(rgbToHex(d[0], d[1], d[2])); st.tool = 'pencil'; refreshTools(); }
      }
      return;
    }
    if (tool === 'fill') { if (p.x >= 0 && p.y >= 0 && p.x < st.W && p.y < st.H) { pushUndo(); flood(p.x, p.y); st.dirty = true; updateThumb(); } return; }
    pushUndo();
    act = { type: tool, x0: p.x, y0: p.y, lx: p.x, ly: p.y, started: true, undone: false };
    if (tool === 'pencil' || tool === 'eraser') { plot(ctx, p.x, p.y, tool === 'eraser'); st.dirty = true; }
    if (tool === 'move') { act.snap = ctx.getImageData(0, 0, st.W, st.H); }
  });
  cv.addEventListener('pointermove', (e) => {
    const p = toPx(e);
    if (ptrs.has(e.pointerId)) ptrs.set(e.pointerId, p);
    if (!act) return;
    if (act.type === 'pinch' && ptrs.size >= 2) {
      const [a, b] = [...ptrs.values()];
      const d = Math.hypot(a.sx - b.sx, a.sy - b.sy), cx = (a.sx + b.sx) / 2, cy = (a.sy + b.sy) / 2;
      st.ox += cx - act.cx; st.oy += cy - act.cy;
      if (act.d > 10 && Math.abs(d / act.d - 1) > 0.02) { zoomBy(d / act.d, cx, cy); act.d = d; }
      act.cx = cx; act.cy = cy;
      st.dirty = true;
      return;
    }
    if (act.type === 'pan') { st.ox = act.ox + p.sx - act.sx; st.oy = act.oy + p.sy - act.sy; st.dirty = true; return; }
    const ctx = frame().getContext('2d');
    if (act.type === 'pencil' || act.type === 'eraser') {
      if (p.x === act.lx && p.y === act.ly) return;
      for (const [x, y] of linePts(act.lx, act.ly, p.x, p.y)) plot(ctx, x, y, act.type === 'eraser');
      act.lx = p.x; act.ly = p.y;
      st.dirty = true;
    } else if (act.type === 'line' || act.type === 'rect' || act.type === 'circle') {
      let pts = act.type === 'line' ? linePts(act.x0, act.y0, p.x, p.y) : act.type === 'rect' ? rectPts(act.x0, act.y0, p.x, p.y) : ellipsePts(act.x0, act.y0, p.x, p.y);
      if (st.mirror) pts = pts.concat(pts.map(([x, y]) => [st.W - 1 - x, y]));
      preview2 = pts;
      act.lx = p.x; act.ly = p.y;
      st.dirty = true;
    } else if (act.type === 'move') {
      const dx = p.x - act.x0, dy = p.y - act.y0;
      ctx.clearRect(0, 0, st.W, st.H);
      const tmp = mk(st.W, st.H); tmp.getContext('2d').putImageData(act.snap, 0, 0);
      ctx.drawImage(tmp, dx, dy);
      st.dirty = true;
    }
  });
  const end = (e) => {
    ptrs.delete(e.pointerId);
    if (!act) return;
    if (act.type === 'pinch') { if (!ptrs.size) act = null; return; }
    if (ptrs.size) return;
    if (preview2) {
      const ctx = frame().getContext('2d');
      ctx.fillStyle = st.color;
      for (const [x, y] of preview2) ctx.fillRect(x, y, 1, 1);
      preview2 = null;
    }
    act = null;
    st.dirty = true;
    updateThumb();
  };
  cv.addEventListener('pointerup', end);
  cv.addEventListener('pointercancel', end);
  cv.addEventListener('wheel', (e) => { e.preventDefault(); const r = cv.getBoundingClientRect(); zoomBy(e.deltaY < 0 ? 1.25 : 0.8, e.clientX - r.left, e.clientY - r.top); }, { passive: false });
  cv.addEventListener('contextmenu', (e) => e.preventDefault());
  new ResizeObserver(() => { st.dirty = true; }).observe(wrap);

  function save() {
    im.w = st.W; im.h = st.H;
    im.anims = anims.map((a) => ({ name: a.name, fps: a.fps, loop: a.loop, frames: a.frames.map((f) => f.toDataURL('image/png')) }));
    opts.onSave && opts.onSave({ resized: st.resized, w: st.W, h: st.H });
  }

  refreshTools(); buildPalette(); buildFrames();
  requestAnimationFrame(() => { fit(); requestAnimationFrame(loop); });
}
