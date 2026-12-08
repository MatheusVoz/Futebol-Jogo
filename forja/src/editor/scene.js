// =============================================================================
// editor/scene.js — Editor de CENA: posicionar, pintar e apagar objetos,
// mover a câmera (arrastar / pinça), camadas, grade e propriedades da cena.
// =============================================================================
import { h, icon, iconBtn, btn, clear, sheet, choose, confirmDlg, promptDlg, toast, field, textInput, numberInput, toggle, select, segmented, colorSwatch, pickFile, readAsDataURL } from './ui.js';
import { app, registerPanel } from './app.js';
import { drawInstance, imgFromData, onImagesLoaded, objFrame } from './images.js';
import { drawBackground } from '../runtime/render.js';
import { newSceneFlow } from './sceneKinds.js';
import { newInstance, newScene, objList, objThumb, isHudKind, addImage } from '../core/project.js';
import { pixelScale, imageFromBackground } from '../assets/library.js';
import { BACKGROUNDS, renderBackground, BG_VERSION } from '../assets/backgrounds.js';
import { artStyle } from '../assets/pix.js';
import { lazySrc, smallThumb } from './lazy.js';
import { storage } from './native.js';
import { uid, clone, uniqueName, loadImage } from '../core/util.js';
import { addObjectDialog, openObject } from './objects.js';
import { km, kmEnter, kmExit, kmProxy, kmDrawPath, kmMountBar, kmMoveTo, kmRotateTo, kmScaleTo, kmEndEdit } from './keyframes.js';

const TOOLS = [
  { id: 'select', icon: 'select', label: 'Mover' },
  { id: 'paint', icon: 'brush', label: 'Pincel' },
  { id: 'erase', icon: 'eraser', label: 'Borracha' },
  { id: 'area', icon: 'rect', label: 'Área' },
  { id: 'pan', icon: 'hand', label: 'Câmera' },
];

const S = {
  el: null, canvas: null, g: null,
  view: { x: 0, y: 0, z: 1 },
  views: {}, // por cena
  tool: 'select',
  layer: 'principal',
  snap: storage.getPref('snap', false), // mover livre; o pincel sempre encaixa
  showGrid: true,
  ptrs: new Map(),
  act: null,
  dirty: true,
  raf: 0,
  multi: [], // seleção múltipla (ids)
  clip: null, // área de transferência (vale entre cenas)
  cursor: null,
};

const T = () => 16 * pixelScale(app.project);
const gridSize = () => app.scene.gridSize || T();
const selInst = () => (app.sel ? app.scene.instances.find((i) => i.id === app.sel) : null);
/** Instâncias selecionadas (uma ou várias). */
function selList() {
  const sc = app.scene;
  if (!app.sel) { S.multi = []; return []; }
  if (S.multi.length > 1) {
    const l = sc.instances.filter((i) => S.multi.includes(i.id));
    if (l.length) return l;
  }
  const i = selInst();
  return i ? [i] : [];
}
function setSel(ids) {
  S.multi = ids.length > 1 ? ids.slice() : [];
  app.sel = ids[0] || null;
  renderSelbar();
  S.dirty = true;
}

function mount(el) {
  S.el = el;
  S.canvas = h('canvas.scene-cv');
  S.g = S.canvas.getContext('2d');
  const toolbar = h('div.scene-tools');
  for (const t of TOOLS) {
    const b = h('button.stool', { type: 'button', dataset: { tool: t.id }, title: t.label }, icon(t.icon, 20), h('span', t.label));
    b.addEventListener('click', () => setTool(t.id));
    toolbar.appendChild(b);
  }
  const right = h('div.scene-right',
    iconBtn('layers', layersSheet, 'Camadas'),
    iconBtn('grid', gridMenu, 'Grade'),
    iconBtn('scene', fitView, 'Ver tela inicial'));
  const pasteBtn = iconBtn('paste', pasteClip, 'Colar');
  pasteBtn.classList.add('paste-btn');
  right.appendChild(pasteBtn);
  S.pasteBtn = pasteBtn;
  const selbar = h('div.selbar');
  const info = h('div.scene-info');
  S.info = info;
  const strip = h('div.strip');
  const layerChip = h('button.layer-chip', { type: 'button' });
  layerChip.addEventListener('click', layersSheet);
  const scTabs = h('div.scene-tabs');
  const wrap = h('div.scene-wrap', S.canvas, h('div.scene-top', toolbar, layerChip), right, selbar, info);
  el.append(scTabs, wrap, strip);
  kmMountBar(wrap);
  S.scTabs = scTabs;
  S.toolbar = toolbar; S.selbar = selbar; S.strip = strip; S.layerChip = layerChip;

  S.canvas.addEventListener('pointerdown', onDown);
  S.canvas.addEventListener('pointermove', onMove);
  S.canvas.addEventListener('pointerup', onUp);
  S.canvas.addEventListener('pointercancel', onUp);
  S.canvas.addEventListener('wheel', (e) => { e.preventDefault(); const r = S.canvas.getBoundingClientRect(); zoomAt(e.deltaY < 0 ? 1.15 : 0.87, e.clientX - r.left, e.clientY - r.top); }, { passive: false });
  S.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  new ResizeObserver(() => { S.dirty = true; }).observe(S.canvas);
  onImagesLoaded(() => { S.dirty = true; });
  window.addEventListener('keydown', onKey);
}

function onKey(e) {
  if (app.tab !== 'scene' || !app.project) return;
  const tag = (e.target && e.target.tagName) || '';
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
  if (document.querySelector('.sheet-back, .preview')) return;
  const list = selList();
  const mod = e.ctrlKey || e.metaKey;
  const k = e.key.toLowerCase();
  if ((e.key === 'Delete' || e.key === 'Backspace') && list.length) { e.preventDefault(); deleteSel(); }
  if (list.length && e.key.startsWith('Arrow')) {
    e.preventDefault();
    const st = e.shiftKey ? gridSize() : 1;
    for (const i of list) {
      if (e.key === 'ArrowLeft') i.x -= st; if (e.key === 'ArrowRight') i.x += st;
      if (e.key === 'ArrowUp') i.y -= st; if (e.key === 'ArrowDown') i.y += st;
    }
    app.commit({ render: false }); S.dirty = true;
  }
  if (mod && k === 'd' && list.length) { e.preventDefault(); duplicateSel(); }
  if (mod && k === 'c' && list.length) { e.preventDefault(); copySel(); }
  if (mod && k === 'x' && list.length) { e.preventDefault(); copySel(); deleteSel(); }
  if (mod && k === 'v' && S.clip) { e.preventDefault(); pasteClip(); }
  if (mod && k === 'a') { e.preventDefault(); selectAll(); }
  if (e.key === 'Escape' && list.length) { setSel([]); }
}

function setTool(t) {
  if (km.inst && t !== 'select') kmExit();
  S.tool = t;
  for (const b of S.toolbar.children) b.classList.toggle('on', b.dataset.tool === t);
  if (t === 'paint' && !app.objSel) {
    const first = objList(app.project).find((o) => !isHudKind(o.kind));
    if (first) app.objSel = first.id;
    renderStrip();
  }
  if (t !== 'select' && t !== 'area') setSel([]);
  S.dirty = true;
}

// ---------------------------------------------------------------- render
function render() {
  if (!app.project) return;
  const sc = app.scene;
  if (!sc.layers.find((l) => l.id === S.layer)) S.layer = sc.layers.find((l) => l.id === 'principal') ? 'principal' : sc.layers[0].id;
  if (!S.views[sc.id]) { S.views[sc.id] = null; }
  for (const b of S.toolbar.children) b.classList.toggle('on', b.dataset.tool === S.tool);
  const L = sc.layers.find((l) => l.id === S.layer);
  S.layerChip.innerHTML = '';
  S.layerChip.append(icon('layers', 16), h('span', 'Camada: ' + (L ? L.name : '')));
  // só aparece quando não é a camada de sempre
  S.layerChip.style.display = L && L.id !== 'principal' ? '' : 'none';
  // modo keyframe: o objeto sumiu da cena (desfazer, trocar de cena)
  if (km.inst && !sc.instances.includes(km.inst)) kmExit();
  renderSceneTabs();
  renderStrip();
  renderSelbar();
  S.dirty = true;
}

const KM_HOOKS = {
  redraw: () => { S.dirty = true; },
  commit: () => app.commit({ render: false }),
  objOf: (i) => app.project.objects[i.obj],
  exit: () => renderSelbar(),
};
function startMotion(i) {
  setTool('select');
  kmEnter(i, KM_HOOKS);
  renderSelbar();
}

/** Fileira de cenas sempre à vista: toque para trocar; na cena atual, abre as opções. */
function renderSceneTabs() {
  const box = clear(S.scTabs);
  const p = app.project;
  box.appendChild(h('span.sct-label', 'Cenas'));
  for (const sc of p.scenes) {
    const on = sc.id === app.sceneId;
    const b = h('button.sct', { type: 'button', class: on ? 'on' : '', title: on ? 'Opções da cena' : 'Ir para ' + sc.name },
      sc.id === p.settings.startScene ? icon('flag', 13) : null, h('span', sc.name), on ? icon('chevronDown', 14) : null);
    b.addEventListener('click', () => { if (on) scenesMenu(); else app.setScene(sc.id); });
    box.appendChild(b);
    if (on) requestAnimationFrame(() => b.scrollIntoView({ inline: 'nearest', block: 'nearest' }));
  }
  const add = h('button.sct.sct-add', { type: 'button', title: 'Nova cena' }, icon('plus', 14), h('span', 'Nova cena'));
  add.addEventListener('click', () => newSceneFlow());
  box.appendChild(add);
}
function show() {
  cancelAnimationFrame(S.raf);
  const loop = () => { S.raf = requestAnimationFrame(loop); if (S.dirty) draw(); };
  S.raf = requestAnimationFrame(loop);
  if (!S.views[app.sceneId]) requestAnimationFrame(fitView);
}
function hide() { cancelAnimationFrame(S.raf); }

function renderStrip() {
  const strip = clear(S.strip);
  const add = h('button.strip-add', { type: 'button', title: 'Adicionar objeto' }, icon('plus', 24), h('span', 'Novo'));
  add.addEventListener('click', async () => {
    const o = await addObjectDialog();
    if (o) { app.objSel = o.id; placeNew(o); }
  });
  strip.appendChild(add);
  for (const o of objList(app.project)) {
    const t = objThumb(app.project, o);
    const b = h('button.strip-it', { type: 'button', class: app.objSel === o.id ? 'on' : '', title: o.name },
      t ? h('img', { src: t, alt: '' }) : icon(kindIc(o.kind), 24),
      h('span', o.name));
    b.addEventListener('click', () => {
      if (app.objSel === o.id && S.tool === 'select') placeNew(o);
      app.objSel = o.id;
      for (const x of strip.children) x.classList.remove('on');
      b.classList.add('on');
      if (S.tool === 'erase' || S.tool === 'pan') setTool('paint');
      else if (S.tool === 'select') toast('Toque de novo para colocar na cena, ou use o Pincel');
    });
    strip.appendChild(b);
  }
}
const kindIc = (k) => ({ text: 'text', shape: 'shape', tiled: 'tiled', joystick: 'joystick', button: 'button', bar: 'bar' }[k] || 'sprite');

function renderSelbar() {
  const bar = clear(S.selbar);
  if (S.pasteBtn) S.pasteBtn.style.display = S.clip ? '' : 'none';
  const list = selList();
  bar.classList.toggle('show', list.length > 0 && !km.inst);
  if (!list.length || km.inst) return;
  if (list.length > 1) {
    bar.append(
      h('div.selname', list.length + ' objetos'),
      iconBtn('copy', duplicateSel, 'Duplicar'),
      iconBtn('paste', copySel, 'Copiar'),
      iconBtn('front', () => zOrder(1), 'Para frente'),
      iconBtn('back2', () => zOrder(-1), 'Para trás'),
      iconBtn('close', () => setSel([]), 'Limpar seleção'),
      iconBtn('trash', deleteSel, 'Excluir', 'danger'));
    return;
  }
  const i = list[0];
  const o = app.project.objects[i.obj];
  bar.append(
    h('div.selname', o ? o.name : ''),
    iconBtn('copy', duplicateSel, 'Duplicar'),
    iconBtn('paste', copySel, 'Copiar'),
    iconBtn('flipH', () => { i.flip = !i.flip; app.commit({ render: false }); S.dirty = true; }, 'Espelhar'),
    iconBtn('front', () => zOrder(1), 'Para frente'),
    iconBtn('back2', () => zOrder(-1), 'Para trás'),
    iconBtn('move', () => startMotion(i), 'Movimento (keyframes)', i.motion ? 'on' : ''),
    iconBtn('gear', instanceProps, 'Propriedades'),
    iconBtn('edit', () => { app.showTab('objects'); openObject(i.obj); }, 'Editar objeto'),
    iconBtn('trash', deleteSel, 'Excluir', 'danger'));
}

// ---------------------------------------------------------------- desenho
function draw() {
  S.dirty = false;
  const c = S.canvas, g = S.g;
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  const cw = Math.max(1, Math.round(c.clientWidth * dpr)), ch = Math.max(1, Math.round(c.clientHeight * dpr));
  if (c.width !== cw || c.height !== ch) { c.width = cw; c.height = ch; }
  const p = app.project, sc = app.scene;
  if (!S.views[sc.id]) { fitView(); }
  const v = S.view;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = '#14121c';
  g.fillRect(0, 0, cw, ch);
  const k = v.z * dpr;
  g.imageSmoothingEnabled = !p.settings.pixelArt;
  // área da cena com fundo
  g.save();
  g.setTransform(k, 0, 0, k, -v.x * k, -v.y * k);
  g.save();
  g.beginPath(); g.rect(0, 0, sc.width, sc.height); g.clip();
  const bgSrc = sc.background?.image ? p.images[sc.background.image]?.anims?.[0]?.frames?.[0] : null;
  const bgImg = imgFromData(bgSrc);
  const bgE = sc.background?.image ? p.images[sc.background.image] : null;
  const fr = (n) => { const a = bgE?.anims?.find((x) => x.name === n); return a ? imgFromData(a.frames[0]) : null; };
  const bgL = bgE && bgE.anims.length >= 4 && fr('ceu') ? { ceu: fr('ceu'), sol: fr('sol'), camada: fr('camada'), par: 1 } : null;
  g.translate(0, 0);
  // fundo: desenha como na tela inicial, repetido pela largura da cena
  const W = p.settings.width, H = p.settings.height;
  g.fillStyle = sc.bgColor || '#000'; g.fillRect(0, 0, sc.width, sc.height);
  if (bgImg) {
    for (let y = 0; y < sc.height; y += H) {
      for (let x = 0; x < sc.width; x += W) {
        g.save(); g.translate(x, y);
        g.beginPath(); g.rect(0, 0, W, H); g.clip();
        drawBackground(g, sc, bgImg, x, y, W, H, 0, bgL ? { ...bgL, sunOnce: x === 0 && y === 0 } : null);
        g.restore();
      }
    }
  }
  g.restore();
  // grade
  if (S.showGrid) {
    const G = gridSize();
    if (G * k >= 6) {
      g.strokeStyle = 'rgba(255,255,255,0.10)';
      g.lineWidth = 1 / k;
      g.beginPath();
      const x0 = Math.max(0, Math.floor(v.x / G) * G), x1 = Math.min(sc.width, v.x + cw / k);
      const y0 = Math.max(0, Math.floor(v.y / G) * G), y1 = Math.min(sc.height, v.y + ch / k);
      for (let x = x0; x <= x1; x += G) { g.moveTo(x, Math.max(0, v.y)); g.lineTo(x, y1); }
      for (let y = y0; y <= y1; y += G) { g.moveTo(Math.max(0, v.x), y); g.lineTo(x1, y); }
      g.stroke();
    }
  }
  // instâncias por camada
  for (const L of sc.layers) {
    if (!L.visible) continue;
    const dim = L.id !== S.layer && S.tool !== 'select';
    g.globalAlpha = dim ? 0.55 : 1;
    for (const inst of sc.instances) {
      if (inst.layer !== L.id) continue;
      const o = p.objects[inst.obj];
      if (!o) continue;
      if (inst.x + Math.abs(inst.w) < v.x || inst.y + Math.abs(inst.h) < v.y || inst.x - Math.abs(inst.w) > v.x + cw / k || inst.y - Math.abs(inst.h) > v.y + ch / k) continue;
      drawInstance(g, p, km.inst === inst ? kmProxy(inst) : inst, o);
      if (o.props.hidden || (o.kind === 'shape' && o.props.hidden)) {
        g.save(); g.setLineDash([4 / k, 3 / k]); g.strokeStyle = '#ff6bd6'; g.lineWidth = 1.5 / k;
        g.strokeRect(inst.x - inst.w / 2, inst.y - inst.h / 2, inst.w, inst.h); g.restore();
      }
    }
  }
  g.globalAlpha = 1;
  // borda da cena e da tela inicial
  g.lineWidth = 2 / k;
  g.strokeStyle = 'rgba(255,255,255,0.35)';
  g.strokeRect(0, 0, sc.width, sc.height);
  g.setLineDash([6 / k, 4 / k]);
  g.strokeStyle = '#ffb547';
  g.strokeRect(0, 0, W, H);
  g.setLineDash([]);
  g.fillStyle = '#ffb547';
  g.font = `${12 / k}px system-ui, sans-serif`;
  g.fillText('Tela inicial', 4 / k, -6 / k);
  // seleção
  const list = selList();
  if (list.length > 1) {
    g.strokeStyle = '#4c8dff';
    g.lineWidth = 1.5 / k;
    for (const it of list) {
      const hw = Math.abs(it.w) / 2, hh = Math.abs(it.h) / 2;
      g.save(); g.translate(it.x, it.y); g.rotate((it.angle || 0) * Math.PI / 180);
      g.strokeRect(-hw, -hh, hw * 2, hh * 2);
      g.restore();
    }
  }
  if (km.inst) kmDrawPath(g, k);
  const i0 = list.length === 1 ? list[0] : null;
  const i = i0 && km.inst === i0 ? kmProxy(i0) : i0;
  if (i) {
    const hw = Math.abs(i.w) / 2, hh = Math.abs(i.h) / 2;
    g.save();
    g.translate(i.x, i.y);
    g.rotate((i.angle || 0) * Math.PI / 180);
    g.strokeStyle = '#3d8bff';
    g.lineWidth = 2 / k;
    g.strokeRect(-hw, -hh, hw * 2, hh * 2);
    const r = 9 / k;
    // alça de tamanho (canto inferior direito) e de giro (em cima)
    g.fillStyle = '#fff'; g.strokeStyle = '#3d8bff';
    g.beginPath(); g.rect(hw - r, hh - r, r * 2, r * 2); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(0, -hh); g.lineTo(0, -hh - 26 / k); g.stroke();
    g.beginPath(); g.arc(0, -hh - 26 / k, r, 0, Math.PI * 2); g.fill(); g.stroke();
    g.restore();
  }
  // retângulo da ferramenta Área
  if (S.act && S.act.type === 'box') {
    const a = S.act;
    g.fillStyle = 'rgba(76,141,255,0.12)';
    g.strokeStyle = '#4c8dff';
    g.lineWidth = 1 / k;
    g.setLineDash([4 / k, 3 / k]);
    const x = Math.min(a.x0, a.x1), y = Math.min(a.y0, a.y1);
    g.fillRect(x, y, Math.abs(a.x1 - a.x0), Math.abs(a.y1 - a.y0));
    g.strokeRect(x, y, Math.abs(a.x1 - a.x0), Math.abs(a.y1 - a.y0));
    g.setLineDash([]);
  }
  // pré-visualização do pincel
  if (S.tool === 'paint' && S.hover && app.objSel) {
    const o = p.objects[app.objSel];
    if (o) {
      const pos = snapPos(o, S.hover.x, S.hover.y, true);
      g.globalAlpha = 0.5;
      drawInstance(g, p, { x: pos.x, y: pos.y, w: o.w, h: o.h, angle: o.defaultAngle || 0 }, o);
      g.globalAlpha = 1;
    }
  }
  g.restore();
  updateInfo();
}

function updateInfo() {
  if (!S.info) return;
  const sc = app.scene, p = app.project;
  const parts = [`${sc.width}×${sc.height}`, `${sc.instances.length} obj`];
  const list = selList();
  if (list.length > 1) parts.push(`${list.length} selecionados`);
  else if (list.length === 1) {
    const i = list[0];
    const o = p.objects[i.obj];
    parts.push(`${o ? o.name : '?'} x${Math.round(i.x)} y${Math.round(i.y)} ${Math.abs(Math.round(i.w))}×${Math.abs(Math.round(i.h))}${i.angle ? ' ' + Math.round(i.angle) + '°' : ''}`);
  }
  if (S.cursor) parts.push(`${Math.round(S.cursor.x)}, ${Math.round(S.cursor.y)}`);
  const t = parts.join('  ·  ');
  if (S.info.textContent !== t) S.info.textContent = t;
}

// ---------------------------------------------------------------- câmera
function fitView() {
  if (!app.project || !S.canvas) return;
  const cw = S.canvas.clientWidth || 300, ch = S.canvas.clientHeight || 300;
  const W = app.project.settings.width, H = app.project.settings.height;
  const z = Math.min((cw - 24) / W, (ch - 60) / H);
  S.view = { z, x: W / 2 - cw / z / 2, y: H / 2 - ch / z / 2 - 10 / z };
  S.views[app.sceneId] = S.view;
  S.dirty = true;
}
function zoomAt(f, sx, sy) {
  const v = S.view;
  const wx = v.x + sx / v.z, wy = v.y + sy / v.z;
  v.z = Math.max(0.05, Math.min(12, v.z * f));
  v.x = wx - sx / v.z; v.y = wy - sy / v.z;
  S.views[app.sceneId] = v;
  S.dirty = true;
}
function zoomBy(f) { zoomAt(f, S.canvas.clientWidth / 2, S.canvas.clientHeight / 2); }
const toWorld = (sx, sy) => ({ x: S.view.x + sx / S.view.z, y: S.view.y + sy / S.view.z });

// ---------------------------------------------------------------- ponteiro
function localPt(e) { const r = S.canvas.getBoundingClientRect(); return { sx: e.clientX - r.left, sy: e.clientY - r.top }; }

function hitInst(wx, wy) {
  const sc = app.scene;
  for (let li = sc.layers.length - 1; li >= 0; li--) {
    const L = sc.layers[li];
    if (!L.visible || L.locked) continue;
    if (S.tool !== 'select' && L.id !== S.layer) continue;
    for (let i = sc.instances.length - 1; i >= 0; i--) {
      const it = sc.instances[i];
      if (it.layer !== L.id) continue;
      const ang = -(it.angle || 0) * Math.PI / 180;
      const dx = wx - it.x, dy = wy - it.y;
      const lx = dx * Math.cos(ang) - dy * Math.sin(ang), ly = dx * Math.sin(ang) + dy * Math.cos(ang);
      const hw = Math.max(Math.abs(it.w) / 2, 6), hh = Math.max(Math.abs(it.h) / 2, 6);
      if (Math.abs(lx) <= hw && Math.abs(ly) <= hh) return it;
    }
  }
  return null;
}
function hitHandle(i, wx, wy) {
  const k = S.view.z;
  const ang = -(i.angle || 0) * Math.PI / 180;
  const dx = wx - i.x, dy = wy - i.y;
  const lx = dx * Math.cos(ang) - dy * Math.sin(ang), ly = dx * Math.sin(ang) + dy * Math.cos(ang);
  const hw = Math.abs(i.w) / 2, hh = Math.abs(i.h) / 2;
  const R = 18 / k;
  if (Math.hypot(lx - hw, ly - hh) < R) return 'resize';
  if (Math.hypot(lx, ly + hh + 26 / k) < R) return 'rotate';
  return null;
}

function snapPos(o, wx, wy, force = false) {
  const G = gridSize();
  const w = Math.abs(o.w), hh = Math.abs(o.h);
  if (!S.snap && !force) return { x: Math.round(wx), y: Math.round(wy) };
  const cx = Math.floor((wx - w / 2 + G / 2) / G) * G, cy = Math.floor((wy - hh / 2 + G / 2) / G) * G;
  return { x: cx + w / 2, y: cy + hh / 2 };
}

function onDown(e) {
  S.canvas.setPointerCapture(e.pointerId);
  const pt = localPt(e);
  S.ptrs.set(e.pointerId, pt);
  if (S.ptrs.size === 2) {
    // pinça: cancela a ação atual
    if (S.act && S.act.changed) { app.commit({ render: false }); }
    const [a, b] = [...S.ptrs.values()];
    S.act = { type: 'pinch', d: Math.hypot(a.sx - b.sx, a.sy - b.sy), cx: (a.sx + b.sx) / 2, cy: (a.sy + b.sy) / 2 };
    return;
  }
  if (S.ptrs.size > 2) return;
  const w = toWorld(pt.sx, pt.sy);
  const tool = e.button === 1 || e.button === 2 ? 'pan' : S.tool;
  if (tool === 'select' && km.inst) {
    // modo keyframe: só o objeto escolhido mexe; arrastar cria/muda o keyframe do tempo atual
    const px = kmProxy(km.inst);
    const ang = -(px.angle || 0) * Math.PI / 180;
    const dx = w.x - px.x, dy = w.y - px.y;
    const lx = dx * Math.cos(ang) - dy * Math.sin(ang), ly = dx * Math.sin(ang) + dy * Math.cos(ang);
    // o corpo do objeto vem primeiro (objetos pequenos: a alça fica em cima dele)
    if (Math.abs(lx) <= Math.max(Math.abs(px.w) / 2, 8) && Math.abs(ly) <= Math.max(Math.abs(px.h) / 2, 8)) {
      S.act = { type: 'kmove', ox: w.x - px.x, oy: w.y - px.y, sx: pt.sx, sy: pt.sy, moved: false };
      return;
    }
    const hd = hitHandle(px, w.x, w.y);
    if (hd) { S.act = { type: 'k' + hd, px, sx: pt.sx, sy: pt.sy, w0: px.w, h0: px.h, moved: false }; return; }
    S.act = { type: 'pan', sx: pt.sx, sy: pt.sy, vx: S.view.x, vy: S.view.y, moved: false };
    return;
  }
  if (tool === 'select') {
    const cur = selInst();
    const hd = cur ? hitHandle(cur, w.x, w.y) : null;
    if (hd) {
      S.act = { type: hd, inst: cur, sx: pt.sx, sy: pt.sy, w0: cur.w, h0: cur.h, a0: cur.angle || 0, x0: cur.x, y0: cur.y };
      return;
    }
    const hit = hitInst(w.x, w.y);
    if (hit) {
      const cur = selList();
      if (e.shiftKey) {
        const ids = cur.map((x) => x.id);
        const at = ids.indexOf(hit.id);
        if (at >= 0) ids.splice(at, 1); else ids.push(hit.id);
        setSel(ids);
        return;
      }
      const inGroup = cur.length > 1 && cur.includes(hit);
      if (!inGroup) setSel([hit.id]);
      const group = (inGroup ? cur : [hit]).map((x) => ({ inst: x, x: x.x, y: x.y }));
      S.act = { type: 'move', inst: hit, ox: w.x - hit.x, oy: w.y - hit.y, sx: pt.sx, sy: pt.sy, moved: false, group, hx: hit.x, hy: hit.y };
      S.dirty = true;
      return;
    }
    S.act = { type: 'pan', sx: pt.sx, sy: pt.sy, vx: S.view.x, vy: S.view.y, moved: false, deselect: true };
    return;
  }
  if (tool === 'area') { S.act = { type: 'box', x0: w.x, y0: w.y, x1: w.x, y1: w.y, add: e.shiftKey }; S.dirty = true; return; }
  if (tool === 'paint') { S.act = { type: 'paint', changed: false, last: null }; paintAt(w.x, w.y); return; }
  if (tool === 'erase') { S.act = { type: 'erase', changed: false }; eraseAt(w.x, w.y); return; }
  S.act = { type: 'pan', sx: pt.sx, sy: pt.sy, vx: S.view.x, vy: S.view.y, moved: false };
}

function onMove(e) {
  const pt = localPt(e);
  if (S.ptrs.has(e.pointerId)) S.ptrs.set(e.pointerId, pt);
  const w = toWorld(pt.sx, pt.sy);
  if (S.tool === 'paint' && e.pointerType === 'mouse') { S.hover = w; S.dirty = true; }
  if (e.pointerType === 'mouse' || S.ptrs.has(e.pointerId)) { S.cursor = w; updateInfo(); }
  const a = S.act;
  if (!a) return;
  if (a.type === 'pinch' && S.ptrs.size >= 2) {
    const [p1, p2] = [...S.ptrs.values()];
    const d = Math.hypot(p1.sx - p2.sx, p1.sy - p2.sy);
    const cx = (p1.sx + p2.sx) / 2, cy = (p1.sy + p2.sy) / 2;
    S.view.x -= (cx - a.cx) / S.view.z; S.view.y -= (cy - a.cy) / S.view.z;
    if (a.d > 10) zoomAt(d / a.d, cx, cy);
    a.d = d; a.cx = cx; a.cy = cy;
    S.dirty = true;
    return;
  }
  if (a.type === 'pan') {
    if (Math.hypot(pt.sx - a.sx, pt.sy - a.sy) > 6) a.moved = true;
    S.view.x = a.vx - (pt.sx - a.sx) / S.view.z;
    S.view.y = a.vy - (pt.sy - a.sy) / S.view.z;
    S.views[app.sceneId] = S.view;
    S.dirty = true;
  } else if (a.type === 'move') {
    if (!a.moved && Math.hypot(pt.sx - a.sx, pt.sy - a.sy) < 6) return;
    a.moved = true;
    const o = app.project.objects[a.inst.obj];
    const L = app.scene.layers.find((l) => l.id === a.inst.layer);
    let nx = w.x - a.ox, ny = w.y - a.oy;
    if (S.snap && o && !(L && L.hud)) { const s = snapPos({ w: a.inst.w, h: a.inst.h }, nx, ny); nx = s.x; ny = s.y; }
    const dx = Math.round(nx) - a.hx, dy = Math.round(ny) - a.hy;
    for (const it of a.group) { it.inst.x = it.x + dx; it.inst.y = it.y + dy; }
    S.dirty = true;
  } else if (a.type === 'resize') {
    const i = a.inst;
    const ang = (i.angle || 0) * Math.PI / 180;
    const dx = (pt.sx - a.sx) / S.view.z, dy = (pt.sy - a.sy) / S.view.z;
    const lx = dx * Math.cos(-ang) - dy * Math.sin(-ang), ly = dx * Math.sin(-ang) + dy * Math.cos(-ang);
    let nw = Math.max(4, Math.abs(a.w0) + lx * 2), nh = Math.max(4, Math.abs(a.h0) + ly * 2);
    const o = app.project.objects[i.obj];
    if (o && (o.kind === 'sprite' || o.kind === 'joystick' || o.kind === 'button') && !e.shiftKey) {
      // mantém a proporção
      const r = Math.max(nw / Math.abs(a.w0), nh / Math.abs(a.h0));
      nw = Math.abs(a.w0) * r; nh = Math.abs(a.h0) * r;
    }
    if (S.snap && o && o.kind === 'tiled') { const G = gridSize() / 2; nw = Math.max(G, Math.round(nw / G) * G); nh = Math.max(G, Math.round(nh / G) * G); }
    i.w = Math.round(nw) * Math.sign(a.w0 || 1); i.h = Math.round(nh) * Math.sign(a.h0 || 1);
    S.dirty = true;
  } else if (a.type === 'rotate') {
    const i = a.inst;
    let ang = Math.atan2(w.y - i.y, w.x - i.x) * 180 / Math.PI + 90;
    if (S.snap) ang = Math.round(ang / 15) * 15;
    i.angle = Math.round(((ang % 360) + 360) % 360);
    S.dirty = true;
  } else if (a.type === 'kmove') {
    if (!a.moved && Math.hypot(pt.sx - a.sx, pt.sy - a.sy) < 4) return;
    a.moved = true;
    kmMoveTo(w.x - a.ox, w.y - a.oy);
    S.dirty = true;
  } else if (a.type === 'krotate') {
    const c = kmProxy(km.inst);
    let ang = Math.atan2(w.y - c.y, w.x - c.x) * 180 / Math.PI + 90;
    if (S.snap) ang = Math.round(ang / 15) * 15;
    kmRotateTo(ang); a.moved = true;
    S.dirty = true;
  } else if (a.type === 'kresize') {
    const ang = (a.px.angle || 0) * Math.PI / 180;
    const dx = (pt.sx - a.sx) / S.view.z, dy = (pt.sy - a.sy) / S.view.z;
    const lx = dx * Math.cos(-ang) - dy * Math.sin(-ang), ly = dx * Math.sin(-ang) + dy * Math.cos(-ang);
    const r = Math.max((Math.abs(a.w0) + lx * 2) / Math.abs(a.w0), (Math.abs(a.h0) + ly * 2) / Math.abs(a.h0));
    kmScaleTo(Math.max(4, Math.abs(a.w0) * r)); a.moved = true;
    S.dirty = true;
  } else if (a.type === 'box') { a.x1 = w.x; a.y1 = w.y; S.dirty = true; }
  else if (a.type === 'paint') paintAt(w.x, w.y);
  else if (a.type === 'erase') eraseAt(w.x, w.y);
}

function onUp(e) {
  S.ptrs.delete(e.pointerId);
  const a = S.act;
  if (!a) return;
  if (a.type === 'pinch') { if (S.ptrs.size === 0) S.act = null; return; }
  if (S.ptrs.size) return;
  S.act = null;
  if (e.pointerType !== 'mouse') S.cursor = null;
  if (a.type === 'pan' && a.deselect && !a.moved) setSel([]);
  if (a.type === 'box') { finishBox(a); return; }
  if (a.type[0] === 'k' && a.moved) { kmEndEdit(); S.dirty = true; return; }
  if ((a.type === 'move' && a.moved) || a.type === 'resize' || a.type === 'rotate' || ((a.type === 'paint' || a.type === 'erase') && a.changed)) {
    app.commit({ render: false });
    S.dirty = true;
  }
}

function paintAt(wx, wy) {
  const o = app.project.objects[app.objSel];
  if (!o) { toast('Escolha um objeto na barra de baixo'); S.act = null; return; }
  const sc = app.scene;
  const pos = snapPos(o, wx, wy, true); // pintar blocos: sempre na grade
  const key = pos.x + ',' + pos.y;
  if (S.act.last === key) return;
  S.act.last = key;
  const layer = layerFor(o);
  if (sc.instances.some((i) => i.obj === o.id && i.layer === layer && Math.abs(i.x - pos.x) < 1 && Math.abs(i.y - pos.y) < 1)) return;
  if (pos.x < -o.w || pos.y < -o.h || pos.x > sc.width + o.w || pos.y > sc.height + o.h) return;
  const inst = newInstance(o, pos.x, pos.y, layer);
  if (o.defaultAngle) inst.angle = o.defaultAngle;
  sc.instances.push(inst);
  S.act.changed = true;
  S.dirty = true;
}
function eraseAt(wx, wy) {
  const sc = app.scene;
  const hit = hitInst(wx, wy);
  if (hit) {
    sc.instances.splice(sc.instances.indexOf(hit), 1);
    S.act.changed = true;
    S.dirty = true;
  }
}

function layerFor(o) {
  const sc = app.scene;
  if (isHudKind(o.kind) || o.kind === 'bar') return sc.layers.find((l) => l.hud)?.id || S.layer;
  if (o.defaultLayer && sc.layers.find((l) => l.id === o.defaultLayer) && S.layer === 'principal') return o.defaultLayer;
  const L = sc.layers.find((l) => l.id === S.layer);
  if (L && L.hud && o.kind !== 'text') return sc.layers.find((l) => l.id === 'principal')?.id || S.layer;
  return S.layer;
}

/** Coloca um objeto novo no centro da tela visível. */
export function placeNew(o) {
  const sc = app.scene;
  const cw = S.canvas ? S.canvas.clientWidth : 300, ch = S.canvas ? S.canvas.clientHeight : 300;
  const L = layerFor(o);
  const hud = sc.layers.find((l) => l.id === L)?.hud;
  let x, y;
  if (hud) { x = app.project.settings.width / 2; y = app.project.settings.height / 2; }
  else {
    const c = toWorld(cw / 2, ch / 2);
    const p = snapPos(o, c.x, c.y);
    x = Math.max(o.w / 2, Math.min(sc.width - o.w / 2, p.x)); y = Math.max(o.h / 2, Math.min(sc.height - o.h / 2, p.y));
  }
  const inst = newInstance(o, x, y, L);
  if (o.defaultAngle) inst.angle = o.defaultAngle;
  sc.instances.push(inst);
  app.sel = inst.id;
  if (S.tool !== 'select') setTool('select');
  app.commit();
  S.dirty = true;
}

function finishBox(a) {
  const sc = app.scene;
  const x0 = Math.min(a.x0, a.x1), x1 = Math.max(a.x0, a.x1), y0 = Math.min(a.y0, a.y1), y1 = Math.max(a.y0, a.y1);
  const ids = a.add ? selList().map((i) => i.id) : [];
  if (x1 - x0 > 2 || y1 - y0 > 2) {
    for (const it of sc.instances) {
      const L = sc.layers.find((l) => l.id === it.layer);
      if (!L || !L.visible || L.locked) continue;
      if (it.x >= x0 && it.x <= x1 && it.y >= y0 && it.y <= y1 && !ids.includes(it.id)) ids.push(it.id);
    }
  }
  setSel(ids);
  if (ids.length) { setTool('select'); toast(ids.length + (ids.length === 1 ? ' objeto selecionado' : ' objetos selecionados')); }
}

function selectAll() {
  const sc = app.scene;
  const ids = sc.instances.filter((it) => { const L = sc.layers.find((l) => l.id === it.layer); return L && L.visible && !L.locked && it.layer === S.layer; }).map((i) => i.id);
  if (S.tool !== 'select') setTool('select');
  setSel(ids);
}

function copySel() {
  const list = selList();
  if (!list.length) return;
  const sc = app.scene;
  const items = list.map((i) => ({ inst: clone(i), hud: !!sc.layers.find((l) => l.id === i.layer)?.hud }));
  const world = items.filter((x) => !x.hud);
  const cx = world.length ? world.reduce((a, x) => a + x.inst.x, 0) / world.length : 0;
  const cy = world.length ? world.reduce((a, x) => a + x.inst.y, 0) / world.length : 0;
  S.clip = { items, cx, cy };
  renderSelbar();
  toast(list.length === 1 ? 'Copiado. Cole em qualquer cena.' : list.length + ' objetos copiados. Cole em qualquer cena.');
}

function pasteClip() {
  if (!S.clip) return;
  const sc = app.scene, p = app.project;
  const G = gridSize();
  const c = toWorld(S.canvas.clientWidth / 2, S.canvas.clientHeight / 2);
  let dx = Math.round((c.x - S.clip.cx) / G) * G, dy = Math.round((c.y - S.clip.cy) / G) * G;
  // colar no mesmo lugar deslocado, se a origem ainda está visível
  if (Math.abs(dx) < G && Math.abs(dy) < G) {
    let x0 = Infinity, x1 = -Infinity;
    for (const it of S.clip.items) { const hw = Math.abs(it.inst.w) / 2; x0 = Math.min(x0, it.inst.x - hw); x1 = Math.max(x1, it.inst.x + hw); }
    dx = Math.round(x1 - x0) || G; dy = 0;
  }
  const hudL = sc.layers.find((l) => l.hud);
  const ids = [];
  for (const it of S.clip.items) {
    if (!p.objects[it.inst.obj]) continue;
    const n = clone(it.inst);
    n.id = uid('in');
    if (it.hud) { if (hudL) n.layer = hudL.id; }
    else {
      n.x += dx; n.y += dy;
      if (!sc.layers.find((l) => l.id === n.layer && !l.hud)) n.layer = sc.layers.find((l) => l.id === 'principal')?.id || sc.layers.find((l) => !l.hud)?.id || sc.layers[0].id;
    }
    sc.instances.push(n);
    ids.push(n.id);
  }
  if (!ids.length) return;
  if (S.tool !== 'select') setTool('select');
  setSel(ids);
  app.commit({ render: false });
  S.dirty = true;
}

function duplicateSel() {
  const list = selList();
  if (!list.length) return;
  // a cópia vai encostada ao lado direito da seleção (largura de verdade, não a grade)
  let x0 = Infinity, x1 = -Infinity;
  for (const i of list) { const hw = Math.abs(i.w) / 2; x0 = Math.min(x0, i.x - hw); x1 = Math.max(x1, i.x + hw); }
  const dx = Math.max(1, Math.round(x1 - x0)) || gridSize();
  const ids = [];
  for (const i of list) {
    const n = clone(i);
    n.id = uid('in');
    n.x += dx;
    app.scene.instances.push(n);
    ids.push(n.id);
  }
  setSel(ids);
  app.commit();
}
function deleteSel() {
  const list = selList();
  if (!list.length) return;
  const sc = app.scene;
  sc.instances = sc.instances.filter((i) => !list.includes(i));
  setSel([]);
  app.commit();
}
function zOrder(d) {
  const list = selList();
  if (!list.length) return;
  const arr = app.scene.instances;
  for (const i of list) arr.splice(arr.indexOf(i), 1);
  if (d > 0) arr.push(...list); else arr.unshift(...list);
  app.commit({ render: false });
  S.dirty = true;
  toast(d > 0 ? 'Na frente de todos da camada' : 'Atrás de todos da camada');
}

// ---------------------------------------------------------------- propriedades da instância
function instanceProps() {
  const i = selInst();
  if (!i) return;
  const o = app.project.objects[i.obj];
  const sc = app.scene;
  const ch = () => { app.commit({ render: false }); S.dirty = true; };
  sheet({
    title: 'Propriedades: ' + (o ? o.name : ''),
    content(body, api) {
      body.append(
        h('div.row2', field('X', numberInput(i.x, (v) => { i.x = v; ch(); })), field('Y', numberInput(i.y, (v) => { i.y = v; ch(); }))),
        h('div.row2', field('Largura', numberInput(Math.abs(i.w), (v) => { i.w = v * Math.sign(i.w || 1); ch(); }, { min: 1 })), field('Altura', numberInput(Math.abs(i.h), (v) => { i.h = v * Math.sign(i.h || 1); ch(); }, { min: 1 }))),
        h('div.row2', field('Ângulo', numberInput(i.angle || 0, (v) => { i.angle = v; ch(); }, { step: 15 })), field('Opacidade (%)', numberInput(Math.round((i.opacity ?? 1) * 100), (v) => { i.opacity = Math.max(0, Math.min(100, v)) / 100; ch(); }, { min: 0, max: 100, step: 10 }))),
        field('Camada', select(i.layer, sc.layers.map((l) => ({ value: l.id, label: l.name })), (v) => { i.layer = v; ch(); })),
        h('div.tgl-row', h('span', 'Espelhado'), toggle(!!i.flip, (v) => { i.flip = v; ch(); })),
        o && o.kind === 'text' ? field('Texto desta cópia', textInput(i.text ?? o.props.text ?? '', (v) => { i.text = v; ch(); }), 'Use {variavel} para mostrar valores, ex.: Pontos: {pontos}') : null,
        btn('Tamanho original', () => { i.w = o.w; i.h = o.h; ch(); api.close(); }, { icon: 'resize', cls: 'ghost' }));
      if (o && o.vars.length) {
        body.appendChild(h('h3', 'Variáveis desta cópia'));
        i.vars = i.vars || {};
        for (const v of o.vars) {
          body.appendChild(field(v.name, textInput(i.vars[v.name] ?? v.value, (val) => { const n = Number(val); i.vars[v.name] = val === '' ? undefined : isNaN(n) ? val : n; ch(); })));
        }
      }
    },
  });
}

// ---------------------------------------------------------------- grade
async function gridMenu() {
  const G = gridSize();
  const v = await choose('Grade', [
    { value: 'snap', label: S.snap ? 'Encaixar ao arrastar: ligado' : 'Encaixar ao arrastar: desligado', icon: 'grid', desc: S.snap ? 'Arrastar pula de quadradinho em quadradinho' : 'Arrastar é livre: o objeto fica onde você soltar' },
    { value: 'show', label: S.showGrid ? 'Mostrar grade: sim' : 'Mostrar grade: não', icon: 'eye' },
    { header: 'Tamanho do quadrado' },
    ...[8, 16, 32, 48, 64].map((n) => ({ value: n, label: n + ' px', current: n === G })),
  ], { current: G });
  if (v === 'snap') { S.snap = !S.snap; storage.setPref('snap', S.snap); toast(S.snap ? 'Arrastar encaixa na grade' : 'Arrastar livre'); }
  else if (v === 'show') S.showGrid = !S.showGrid;
  else if (typeof v === 'number') { app.scene.gridSize = v; app.commit({ render: false }); }
  S.dirty = true;
}

// ---------------------------------------------------------------- camadas
function layersSheet() {
  const sc = app.scene;
  sheet({
    title: 'Camadas',
    content(body, api) {
      const draw = () => {
        clear(body);
        body.appendChild(h('p.help', 'Novos objetos vão para a camada marcada. Camadas de interface não acompanham a câmera.'));
        for (let idx = sc.layers.length - 1; idx >= 0; idx--) {
          const L = sc.layers[idx];
          const row = h('div.layer-row', { class: L.id === S.layer ? 'on' : '' },
            h('button.radio', { type: 'button', class: L.id === S.layer ? 'on' : '' }),
            h('div.layer-tx', h('b', L.name), h('small', (L.hud ? 'fixa na tela' : L.parallax !== 1 ? 'parallax ' + L.parallax : 'normal') + ' · ' + sc.instances.filter((i) => i.layer === L.id).length + ' objetos')),
            iconBtn(L.visible ? 'eye' : 'eyeOff', (e) => { L.visible = !L.visible; app.commit({ render: false }); S.dirty = true; draw(); }, 'Visível'),
            iconBtn(L.locked ? 'lock' : 'unlock', () => { L.locked = !L.locked; app.commit({ render: false }); draw(); }, 'Travar'),
            iconBtn('more', () => layerMenu(L, draw), 'Opções'));
          row.addEventListener('click', () => { S.layer = L.id; render(); draw(); });
          body.appendChild(row);
        }
        body.appendChild(btn('Nova camada', async () => {
          const n = await promptDlg('Nome da camada', 'Camada ' + (sc.layers.length + 1));
          if (!n) return;
          const L = { id: uid('ly'), name: n.trim().slice(0, 24), parallax: 1, hud: false, visible: true, locked: false };
          const hudIdx = sc.layers.findIndex((l) => l.hud);
          if (hudIdx >= 0) sc.layers.splice(hudIdx, 0, L); else sc.layers.push(L);
          S.layer = L.id;
          app.commit(); draw();
        }, { icon: 'plus', cls: 'ghost wide' }));
      };
      draw();
    },
  });
}
async function layerMenu(L, redraw) {
  const sc = app.scene;
  const v = await choose(L.name, [
    { value: 'rename', label: 'Renomear', icon: 'text' },
    { value: 'up', label: 'Subir (mais na frente)', icon: 'chevronUp' },
    { value: 'down', label: 'Descer (mais atrás)', icon: 'chevronDown' },
    { value: 'par', label: 'Parallax: ' + (L.parallax ?? 1), icon: 'layers', desc: '1 = anda junto com a câmera; 0,5 = anda pela metade (fundo distante)' },
    { value: 'hud', label: L.hud ? 'Fixa na tela: sim' : 'Fixa na tela: não', icon: 'phone', desc: 'Para pontos, vidas e botões' },
    { value: 'del', label: 'Excluir camada e seus objetos', icon: 'trash', danger: true },
  ]);
  const i = sc.layers.indexOf(L);
  if (v === 'rename') { const n = await promptDlg('Nome', L.name); if (n) L.name = n.trim().slice(0, 24); }
  if (v === 'up' && i < sc.layers.length - 1) { sc.layers.splice(i, 1); sc.layers.splice(i + 1, 0, L); }
  if (v === 'down' && i > 0) { sc.layers.splice(i, 1); sc.layers.splice(i - 1, 0, L); }
  if (v === 'par') { const n = await promptDlg('Parallax (0 a 2)', String(L.parallax ?? 1)); if (n != null && !isNaN(parseFloat(n))) L.parallax = Math.max(0, Math.min(2, parseFloat(n.replace(',', '.')))); }
  if (v === 'hud') { L.hud = !L.hud; L.parallax = L.hud ? 0 : 1; }
  if (v === 'del') {
    if (sc.layers.length <= 1) { toast('A cena precisa de pelo menos uma camada'); return; }
    if (!(await confirmDlg(`Excluir a camada "${L.name}" e todos os objetos dela?`, { danger: true, ok: 'Excluir' }))) return;
    sc.instances = sc.instances.filter((x) => x.layer !== L.id);
    sc.layers.splice(i, 1);
  }
  if (v) { app.commit(); S.dirty = true; redraw(); }
}

// ---------------------------------------------------------------- cenas
async function scenesMenu() {
  const p = app.project;
  const opts = p.scenes.map((s) => ({ value: s.id, label: s.name, icon: s.id === p.settings.startScene ? 'flag' : 'scene', desc: (s.id === p.settings.startScene ? 'Cena inicial · ' : '') + s.instances.length + ' objetos' }));
  opts.push({ header: 'Esta cena (' + app.scene.name + ')' });
  opts.push({ value: '__props', label: 'Tamanho, cor e fundo', icon: 'gear' });
  opts.push({ value: '__start', label: 'Definir como cena inicial', icon: 'flag' });
  opts.push({ value: '__rename', label: 'Renomear', icon: 'text' });
  opts.push({ value: '__dup', label: 'Duplicar', icon: 'copy' });
  opts.push({ value: '__del', label: 'Excluir', icon: 'trash', danger: true });
  opts.push({ header: '' });
  opts.push({ value: '__new', label: 'Nova cena', icon: 'plus' });
  const v = await choose('Cenas', opts, { current: app.sceneId });
  if (!v) return;
  const sc = app.scene;
  if (v === '__new') {
    await newSceneFlow();
  } else if (v === '__props') sceneProps();
  else if (v === '__start') { p.settings.startScene = sc.id; app.commit(); toast('"' + sc.name + '" é a cena inicial'); }
  else if (v === '__rename') { const n = await promptDlg('Nome da cena', sc.name); if (n && n.trim()) { sc.name = n.trim().slice(0, 30); app.commit(); } }
  else if (v === '__dup') {
    const c = clone(sc); c.id = uid('sc'); c.name = uniqueName(sc.name, p.scenes.map((s) => s.name));
    for (const i of c.instances) i.id = uid('in');
    const reid = (list) => { for (const ev of list) { ev.id = uid('ev'); for (const x of [...(ev.conds || []), ...(ev.acts || [])]) x.id = uid('b'); if (ev.subs) reid(ev.subs); } };
    reid(c.events);
    p.scenes.splice(p.scenes.indexOf(sc) + 1, 0, c);
    app.commit({ render: false }); app.setScene(c.id);
  } else if (v === '__del') {
    if (p.scenes.length <= 1) { toast('O jogo precisa de pelo menos uma cena'); return; }
    if (!(await confirmDlg(`Excluir a cena "${sc.name}" com seus objetos e eventos?`, { danger: true, ok: 'Excluir' }))) return;
    p.scenes.splice(p.scenes.indexOf(sc), 1);
    if (p.settings.startScene === sc.id) p.settings.startScene = p.scenes[0].id;
    app.commit({ render: false }); app.setScene(p.scenes[0].id);
  } else if (v !== app.sceneId) { app.setScene(v); }
}

export function sceneProps() {
  const p = app.project, sc = app.scene;
  const W = p.settings.width, H = p.settings.height;
  const ch = () => { app.commit({ render: false }); S.dirty = true; };
  sheet({
    title: 'Cena: ' + sc.name,
    content(body) {
      const bgPrev = h('div.bg-prev');
      const updPrev = () => {
        clear(bgPrev);
        const src = sc.background?.image ? p.images[sc.background.image]?.anims?.[0]?.frames?.[0] : null;
        bgPrev.style.background = sc.bgColor || '#000';
        if (src) bgPrev.appendChild(h('img', { src, alt: '' }));
      };
      updPrev();
      body.append(
        h('div.row2',
          field('Largura (telas)', numberInput(Math.round((sc.width / W) * 10) / 10, (v) => { sc.width = Math.max(W, Math.round(v * W)); ch(); }, { min: 1, max: 40, step: 1 })),
          field('Altura (telas)', numberInput(Math.round((sc.height / H) * 10) / 10, (v) => { sc.height = Math.max(H, Math.round(v * H)); ch(); }, { min: 1, max: 40, step: 1 }))),
        h('p.help', `Uma tela = ${W}×${H} px. A câmera segue o jogador pela cena toda.`),
        field('Cor de fundo', colorSwatch(sc.bgColor || '#5fb8ff', (v) => { sc.bgColor = v; updPrev(); ch(); })),
        h('h3', 'Imagem de fundo'),
        bgPrev);
      const grid = h('div.bg-grid');
      const none = h('button.bg-it', { type: 'button' }, h('div.bg-none', icon('none', 26)), h('span', 'Nenhuma'));
      none.addEventListener('click', () => { sc.background.image = null; updPrev(); ch(); });
      grid.appendChild(none);
      for (const k of Object.keys(BACKGROUNDS)) {
        const img = h('img', { alt: '' });
        lazySrc(img, 'bg|' + k + '|' + artStyle() + '|' + BG_VERSION, () => smallThumb(renderBackground(k).anims[0].frames[0]), { keep: true });
        const b = h('button.bg-it', { type: 'button' }, img, h('span', BACKGROUNDS[k].name));
        b.addEventListener('click', () => { sc.background.image = imageFromBackground(p, k); if (sc.background.mode === 'cover' && sc.width > W) sc.background.mode = 'parallax'; updPrev(); ch(); });
        grid.appendChild(b);
      }
      const imp = h('button.bg-it', { type: 'button' }, h('div.bg-none', icon('upload', 26)), h('span', 'Importar'));
      imp.addEventListener('click', async () => {
        const f = await pickFile('image/*');
        if (!f) return;
        const src = await shrinkImage(await readAsDataURL(f), 1600);
        const im = await loadImage(src);
        if (!im) { toast('Imagem inválida', 'err'); return; }
        sc.background.image = addImage(p, { name: 'Fundo importado', w: im.width, h: im.height, anims: [{ name: 'padrao', fps: 1, loop: true, frames: [src] }] });
        updPrev(); ch();
      });
      grid.appendChild(imp);
      body.append(grid,
        field('Modo do fundo', segmented(sc.background.mode || 'cover', [{ value: 'cover', label: 'Cobrir' }, { value: 'parallax', label: 'Parallax' }, { value: 'tile', label: 'Repetir' }], (v) => { sc.background.mode = v; ch(); }), 'Parallax: o fundo anda mais devagar que a câmera, dando profundidade.'),
        field('Velocidade do parallax', numberInput(sc.background.parallax ?? 0.2, (v) => { sc.background.parallax = Math.max(0, Math.min(1, v)); ch(); }, { step: 0.1, min: 0, max: 1 })),
        field('Rolagem automática (px/s)', numberInput(sc.background.scrollX || 0, (v) => { sc.background.scrollX = v; ch(); }, { step: 5 }), 'Para nuvens passando ou nave voando.'),
        h('h3', 'Escuridão'),
        h('div.row2',
          field('Quanto (0 a 100)', numberInput(sc.darkness || 0, (v) => { sc.darkness = Math.max(0, Math.min(100, Math.round(v))); ch(); }, { min: 0, max: 100, step: 5 })),
          field('Cor', colorSwatch(sc.darkColor || '#05060f', (v) => { sc.darkColor = v; ch(); }))),
        h('p.help', 'Objetos com o comportamento Luz iluminam ao redor. A escuridão aparece ao testar o jogo.'));
    },
  });
}

/** Reduz imagens grandes importadas (para o projeto não ficar pesado). */
export async function shrinkImage(src, max = 1024) {
  const im = await loadImage(src);
  if (!im) return src;
  if (im.width <= max && im.height <= max) return src;
  const k = max / Math.max(im.width, im.height);
  const c = document.createElement('canvas');
  c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
  c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
  return c.toDataURL('image/png');
}

registerPanel('scene', { mount, render, show, hide, back: () => { if (app.sel) { setSel([]); return true; } return false; } });
export { S as sceneState };
