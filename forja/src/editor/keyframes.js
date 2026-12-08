// =============================================================================
// editor/keyframes.js — Movimento por keyframes DIRETO NA CENA (como no CapCut).
// Escolha o objeto na cena, toque em "Movimento", mova a barrinha do tempo e
// arraste o objeto para onde ele deve estar naquele momento: o keyframe é
// criado sozinho. No jogo, o objeto faz esse caminho.
//
// Guardado na instância da cena: inst.motion = { keys: [{t,x,y,a,s,o}], dur,
// loop: 'once'|'loop'|'pingpong', smooth, copies }. x/y são relativos a onde o
// objeto está colocado (o primeiro keyframe é sempre a posição colocada).
// =============================================================================
import { h, btn, iconBtn, icon, select, toggle, numberInput, toast, confirmDlg } from './ui.js';
import { motionAt, motionPreset, MOTION_PRESETS } from '../runtime/motion.js';
import { clone } from '../core/util.js';

export const km = { inst: null, t: 0, playing: false, raf: 0, bar: null, hooks: null };

const LOOPS = [
  { value: 'once', label: 'Uma vez e para' },
  { value: 'loop', label: 'Repetir sempre' },
  { value: 'pingpong', label: 'Ida e volta' },
];
const r2 = (v) => Math.round(v * 100) / 100;
const NEAR = 0.06; // segundos: keyframe "no mesmo lugar" da barrinha

export const kmActive = (inst) => !!km.inst && (!inst || km.inst === inst);

/** Pose (x, y, ângulo, tamanho) do objeto no tempo atual do modo keyframe. */
export function kmProxy(inst) {
  const m = inst.motion;
  if (!m || !m.keys || !m.keys.length) return inst;
  const p = motionAt(m, km.inst === inst ? km.t : 0);
  return { ...inst, x: inst.x + p.x, y: inst.y + p.y, angle: (inst.angle || 0) + p.a, w: inst.w * p.s, h: inst.h * p.s, opacity: (inst.opacity ?? 1) * p.o, _real: inst };
}

/** Desenha o caminho e os pontos dos keyframes (coordenadas do mundo). */
export function kmDrawPath(g, k) {
  const inst = km.inst, m = inst && inst.motion;
  if (!m || !m.keys.length) return;
  const dur = Math.max(0.2, m.dur || 1);
  g.save();
  g.lineWidth = 2.5 / k; g.strokeStyle = 'rgba(255,181,71,0.9)';
  g.setLineDash([7 / k, 5 / k]);
  g.beginPath();
  for (let i = 0; i <= 90; i++) {
    const p = motionAt({ ...m, loop: m.loop === 'loop' ? 'loop' : 'once' }, (dur * i) / 90);
    const x = inst.x + p.x, y = inst.y + p.y;
    if (i) g.lineTo(x, y); else g.moveTo(x, y);
  }
  g.stroke(); g.setLineDash([]);
  const sel = selKey();
  m.keys.forEach((q, i) => {
    const x = inst.x + q.x, y = inst.y + q.y;
    g.beginPath(); g.arc(x, y, (i === sel ? 9 : 7) / k, 0, Math.PI * 2);
    g.fillStyle = i === sel ? '#ffb547' : '#3d8bff'; g.fill();
    g.lineWidth = 2 / k; g.strokeStyle = '#0d0b14'; g.stroke();
    g.fillStyle = '#0d0b14'; g.font = `700 ${10 / k}px system-ui,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(String(i + 1), x, y + 0.5 / k);
  });
  g.restore();
}

function selKey() {
  const m = km.inst && km.inst.motion;
  if (!m) return -1;
  return m.keys.findIndex((q) => Math.abs(q.t - km.t) < NEAR);
}

/** Keyframe no tempo atual (cria um se não houver, com a pose atual). */
function keyHere() {
  const inst = km.inst, m = inst.motion;
  let i = selKey();
  if (i >= 0) return m.keys[i];
  const p = motionAt({ ...m, loop: m.loop === 'loop' ? 'loop' : 'once' }, km.t);
  const q = { t: r2(km.t), x: Math.round(p.x), y: Math.round(p.y), a: Math.round(p.a), s: r2(p.s), o: r2(p.o) };
  m.keys.push(q);
  m.keys.sort((a, b) => a.t - b.t);
  return q;
}

/** O primeiro keyframe é sempre onde o objeto está colocado: passa a diferença para a instância. */
function normalize() {
  const inst = km.inst, m = inst.motion;
  m.keys.sort((a, b) => a.t - b.t);
  const f = m.keys[0];
  if (!f) return;
  if (f.x || f.y || f.a) {
    inst.x += f.x; inst.y += f.y; inst.angle = ((inst.angle || 0) + f.a);
    const dx = f.x, dy = f.y, da = f.a;
    for (const q of m.keys) { q.x -= dx; q.y -= dy; q.a -= da; }
  }
}

// ---------------------------------------------------------------- arrastar na cena
/** Arrastou o objeto no modo keyframe: muda (ou cria) o keyframe do tempo atual. */
export function kmMoveTo(x, y) { const q = keyHere(); q.x = Math.round(x - km.inst.x); q.y = Math.round(y - km.inst.y); }
export function kmRotateTo(angle) { const q = keyHere(); q.a = Math.round(angle - (km.inst.angle || 0)); }
export function kmScaleTo(w) { const q = keyHere(); q.s = Math.max(0.05, r2(Math.abs(w) / Math.max(1, Math.abs(km.inst.w)))); }
export function kmEndEdit() { normalize(); saveCopies(); km.hooks.commit(); paintBar(); }

function saveCopies() {
  const inst = km.inst, m = inst.motion, o = km.hooks.objOf(inst);
  if (!o) return;
  if (m.copies) o.motion = clone({ ...m, copies: undefined });
  else if (o.motion && o.motion.fromScene) delete o.motion;
  if (o.motion) o.motion.fromScene = true;
}

// ---------------------------------------------------------------- barra de baixo
export function kmEnter(inst, hooks) {
  km.hooks = hooks;
  if (km.bar) km.bar._inst = null;
  km.inst = inst;
  if (!inst.motion || !inst.motion.keys || !inst.motion.keys.length) {
    inst.motion = { dur: 2, loop: 'once', smooth: true, keys: [{ t: 0, x: 0, y: 0, a: 0, s: 1, o: 1 }] };
    toast('Mova a barrinha do tempo e arraste o objeto. O keyframe é criado sozinho.');
  }
  km.t = 0; km.playing = false;
  paintBar();
  hooks.redraw();
}
export function kmExit() {
  stop();
  if (km.inst && km.inst.motion && km.inst.motion.keys.length < 2) delete km.inst.motion; // só um keyframe: não anda
  km.inst = null;
  if (km.bar) km.bar.classList.remove('show');
  if (km.hooks) { km.hooks.commit(); km.hooks.redraw(); km.hooks.exit && km.hooks.exit(); }
}

function stop() { km.playing = false; cancelAnimationFrame(km.raf); }
function play() {
  if (km.playing) { stop(); paintBar(); return; }
  const m = km.inst.motion;
  km.playing = true;
  let last = performance.now();
  const start = km.t >= m.dur - 0.01 ? 0 : km.t;
  let T = start;
  const tick = () => {
    if (!km.playing || !km.inst) return;
    const now = performance.now();
    T += Math.min(0.1, (now - last) / 1000); last = now;
    if (m.loop === 'once' && T >= m.dur) { km.t = m.dur; stop(); paintBar(); km.hooks.redraw(); return; }
    // na prévia: repetir/ida e volta continuam até tocar em parar
    const d = Math.max(0.2, m.dur);
    km.t = m.loop === 'pingpong' ? (T % (d * 2) > d ? d * 2 - (T % (d * 2)) : T % (d * 2)) : T % d;
    drawTl();
    km.hooks.redraw();
    km.raf = requestAnimationFrame(tick);
  };
  paintBar();
  km.raf = requestAnimationFrame(tick);
}

let tl = null, timeLbl = null, playSlot = null, keySlot = null;
/** Atualiza só os botões que mudam (sem refazer a linha do tempo). */
function fillDyn() {
  if (!km.inst || !playSlot) return;
  const m = km.inst.motion;
  playSlot.replaceChildren(iconBtn(km.playing ? 'pause' : 'play', play, km.playing ? 'Parar' : 'Tocar'));
  const has = selKey() >= 0;
  keySlot.replaceChildren(btn(has ? 'Apagar keyframe' : 'Keyframe', () => {
    stop();
    const i = selKey();
    if (i >= 0) {
      if (i === 0) { toast('O primeiro keyframe é onde o objeto começa.'); return; }
      m.keys.splice(i, 1);
    } else keyHere();
    kmEndEdit(); km.hooks.redraw();
  }, { icon: has ? 'trash' : 'plus', cls: has ? '' : 'primary' }));
  drawTl();
}
export function kmMountBar(parent) {
  km.bar = h('div.kbar');
  parent.appendChild(km.bar);
}
function paintBar() {
  const bar = km.bar, inst = km.inst;
  if (!bar || !inst) return;
  const m = inst.motion;
  bar.classList.add('show');
  if (bar._inst === inst && tl && tl.isConnected) { fillDyn(); return; }
  bar._inst = inst;
  tl = h('canvas.kb-tl');
  timeLbl = h('span.kb-time');
  playSlot = h('span.kb-slot'); keySlot = h('span.kb-slot');
  bar.replaceChildren(
    h('div.kb-row',
      playSlot, timeLbl, keySlot,
      h('div.top-sp'),
      btn('Pronto', kmExit, { icon: 'check', cls: 'primary' })),
    tl,
    h('div.kb-row.kb-opts',
      h('label.kb-f', h('span', 'Duração'), numberInput(m.dur, (v) => {
        const old = m.dur; m.dur = Math.max(0.2, Math.min(120, v));
        if (old > 0) m.keys.forEach((q) => { q.t = r2(q.t * (m.dur / old)); });
        km.t = Math.min(km.t, m.dur); kmEndEdit(); km.hooks.redraw();
      }, { min: 0.2, max: 120, step: 0.5 })),
      h('label.kb-f', h('span', 'No fim'), select(m.loop || 'once', LOOPS, (v) => { m.loop = v; kmEndEdit(); km.hooks.redraw(); })),
      h('label.kb-f', h('span', 'Prontos'), select('', [{ value: '', label: 'Escolher...' }, ...MOTION_PRESETS], (v) => {
        const R = Math.max(40, Math.round(Math.max(Math.abs(inst.w), Math.abs(inst.h)) * 1.2));
        const nm = motionPreset(v, R);
        if (!nm) return;
        nm.keys.forEach((q) => { q.x ??= 0; q.y ??= 0; q.a ??= 0; q.s ??= 1; q.o ??= 1; });
        Object.assign(m, nm, { copies: m.copies });
        km.t = 0; kmEndEdit(); km.hooks.redraw(); play();
      })),
      h('div.kb-tg', h('span', 'Cópias criadas nos eventos também'), toggle(!!m.copies, (v) => { m.copies = v; kmEndEdit(); })),
      btn('Tirar movimento', async () => {
        if (!(await confirmDlg('Tirar o movimento deste objeto?', { danger: true, ok: 'Tirar' }))) return;
        stop(); m.copies = false; saveCopies(); delete inst.motion; km.inst = null; km.bar.classList.remove('show'); km.hooks.commit(); km.hooks.redraw(); km.hooks.exit && km.hooks.exit();
      }, { icon: 'trash', cls: 'danger sm' })));
  bindTl();
  fillDyn();
  requestAnimationFrame(drawTl);
}

const PAD = 16;
const tlX = (t, W) => PAD + (Math.max(0, Math.min(km.inst.motion.dur, t)) / Math.max(0.2, km.inst.motion.dur)) * (W - PAD * 2);
function drawTl() {
  if (!tl || !tl.isConnected || !km.inst) return;
  const m = km.inst.motion;
  const r = tl.getBoundingClientRect(), d = window.devicePixelRatio || 1;
  const W = r.width || 300, H = r.height || 46;
  if (tl.width !== Math.round(W * d) || tl.height !== Math.round(H * d)) { tl.width = Math.round(W * d); tl.height = Math.round(H * d); }
  const g = tl.getContext('2d');
  g.setTransform(d, 0, 0, d, 0, 0);
  g.clearRect(0, 0, W, H);
  const y = H / 2 - 4;
  g.fillStyle = '#2a2638'; g.fillRect(PAD, y - 3, W - PAD * 2, 6);
  g.fillStyle = '#8b8ba3'; g.font = '10px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'top';
  const every = m.dur > 20 ? 5 : m.dur > 8 ? 1 : 0.5;
  for (let t = 0; t <= m.dur + 1e-6; t += every) { const x = tlX(t, W); g.fillRect(x - 0.5, y + 6, 1, 4); if (Math.abs(t - Math.round(t)) < 1e-6) g.fillText(t + 's', x, y + 11); }
  const sel = selKey();
  m.keys.forEach((q, i) => {
    g.save(); g.translate(tlX(q.t, W), y); g.rotate(Math.PI / 4);
    const s = i === sel ? 7.5 : 6; g.fillStyle = i === sel ? '#ffb547' : '#3d8bff'; g.fillRect(-s, -s, s * 2, s * 2);
    g.restore();
  });
  const px = tlX(km.t, W);
  g.fillStyle = '#fff'; g.fillRect(px - 1, 2, 2, H - 16);
  g.beginPath(); g.moveTo(px - 6, 2); g.lineTo(px + 6, 2); g.lineTo(px, 9); g.fill();
  if (timeLbl) timeLbl.textContent = km.t.toFixed(1) + 's';
}
function bindTl() {
  let drag = null;
  const tAt = (e) => { const r = tl.getBoundingClientRect(); return Math.max(0, Math.min(km.inst.motion.dur, ((e.clientX - r.left - PAD) / Math.max(1, r.width - PAD * 2)) * km.inst.motion.dur)); };
  tl.addEventListener('pointerdown', (e) => {
    stop();
    const m = km.inst.motion;
    const r = tl.getBoundingClientRect();
    const mx = e.clientX - r.left;
    let hit = -1, best = 14;
    m.keys.forEach((q, i) => { const dd = Math.abs(tlX(q.t, r.width) - mx); if (dd < best) { best = dd; hit = i; } });
    if (hit >= 0) { km.t = m.keys[hit].t; drag = { id: e.pointerId, key: hit > 0 ? m.keys[hit] : null, moved: false }; }
    else { km.t = r2(tAt(e)); drag = { id: e.pointerId, key: null }; }
    try { tl.setPointerCapture(e.pointerId); } catch (_) { /* */ }
    km._tdrag = drag;
    fillDyn(); km.hooks.redraw();
  });
  tl.addEventListener('pointermove', (e) => {
    const dg = km._tdrag;
    if (!dg || dg.id !== e.pointerId) return;
    const t = r2(tAt(e));
    if (dg.key) { dg.key.t = Math.max(0.05, t); dg.moved = true; }
    km.t = dg.key ? dg.key.t : t;
    drawTl(); km.hooks.redraw();
  });
  const end = () => { const dg = km._tdrag; km._tdrag = null; if (dg && dg.moved) kmEndEdit(); else fillDyn(); };
  tl.addEventListener('pointerup', end);
  tl.addEventListener('pointercancel', end);
}
export function kmRefreshBar() { if (km.inst) paintBar(); }
