// =============================================================================
// editor/ui.js — Construtor de DOM, folhas (bottom sheets), diálogos, toasts,
// seletor de cor e pequenos controles reutilizados pelo editor.
// =============================================================================
import { iconSvg } from './icons.js';
import { hexToHsv, hsvToHex, hexToRgb, escapeHtml } from '../core/util.js';

// append() do DOM escreve "null" para valores vazios: aqui eles são ignorados
if (typeof Element !== 'undefined' && !Element.prototype.__forjaAppend) {
  const orig = Element.prototype.append;
  Element.prototype.append = function (...n) { return orig.apply(this, n.filter((x) => x != null && x !== false)); };
  Element.prototype.__forjaAppend = true;
}

/** h('div.classe#id', {attrs}, ...filhos) */
// replaceChildren(null) escreveria "null" na tela; aqui null e false são ignorados, como em h().
if (typeof Element !== 'undefined' && !Element.prototype.__rcSafe) {
  const rc = Element.prototype.replaceChildren;
  Element.prototype.replaceChildren = function (...k) { return rc.apply(this, k.filter((x) => x != null && x !== false)); };
  Element.prototype.__rcSafe = true;
}

export function h(sel, attrs, ...kids) {
  if (attrs == null || typeof attrs !== 'object' || attrs instanceof Node || Array.isArray(attrs)) { kids.unshift(attrs); attrs = {}; }
  const m = /^([a-z0-9]+)?([^]*)$/i.exec(sel);
  const el = document.createElement(m[1] || 'div');
  const rest = m[2] || '';
  for (const part of rest.match(/[.#][^.#]+/g) || []) {
    if (part[0] === '.') el.classList.add(part.slice(1)); else el.id = part.slice(1);
  }
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className += (el.className ? ' ' : '') + v;
    else if (k === 'style' && typeof v === 'object') { for (const [sk, sv] of Object.entries(v)) { if (sk.startsWith('--')) el.style.setProperty(sk, sv); else el.style[sk] = sv; } }
    else if (k === 'html') el.innerHTML = v;
    else if (k === 'text') el.textContent = v;
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else if (k === 'value') el.value = v;
    else if (k === 'checked') el.checked = !!v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  add(el, kids);
  return el;
}
function add(el, kids) {
  for (const k of kids) {
    if (k == null || k === false) continue;
    if (Array.isArray(k)) add(el, k);
    else if (k instanceof Node) el.appendChild(k);
    else el.appendChild(document.createTextNode(String(k)));
  }
}

export function icon(name, size = 22, cls = '') {
  const s = document.createElement('span');
  s.className = 'icw' + (cls ? ' ' + cls : '');
  s.innerHTML = iconSvg(name, size);
  return s;
}

/** Botão com ícone e/ou texto. */
export function btn(label, onClick, opts = {}) {
  const b = h('button.btn', { type: 'button', class: opts.cls || '', title: opts.title || (typeof label === 'string' ? label : '') },
    opts.icon ? icon(opts.icon, opts.size || 20) : null,
    label ? h('span.bl', label) : null);
  if (opts.disabled) b.disabled = true;
  b.addEventListener('click', (e) => { e.stopPropagation(); if (!b.disabled) onClick && onClick(e); });
  return b;
}
export const iconBtn = (name, onClick, title = '', cls = '') => btn('', onClick, { icon: name, title, cls: 'ib ' + cls });

export function clear(el) { while (el.firstChild) el.removeChild(el.firstChild); return el; }

// ---------------------------------------------------------------- camadas modais
const stack = [];
export function topLayer() { return stack[stack.length - 1] || null; }

/**
 * Abre uma folha (bottom sheet em celular, janela central em tela larga).
 * opts: { title, content(el, api), actions:[{label, primary, onClick}], full, wide, onClose, noPad }
 */
export function sheet(opts) {
  const root = document.getElementById('modals') || document.body;
  const back = h('div.sheet-back');
  const box = h('div.sheet', { class: (opts.full ? 'full ' : '') + (opts.wide ? 'wide ' : '') + (opts.cls || '') });
  const head = h('div.sheet-head',
    h('div.sheet-grab'),
    h('div.sheet-title', opts.title || ''),
    iconBtn('close', () => api.close(), 'Fechar', 'sheet-x'));
  const body = h('div.sheet-body', { class: opts.noPad ? 'nopad' : '' });
  box.append(head, body);
  let foot = null;
  if (opts.actions && opts.actions.length) {
    foot = h('div.sheet-foot');
    for (const a of opts.actions) foot.appendChild(btn(a.label, () => a.onClick(api), { cls: a.primary ? 'primary' : a.danger ? 'danger' : '', icon: a.icon }));
    box.appendChild(foot);
  }
  back.appendChild(box);
  root.appendChild(back);
  let closed = false;
  const api = {
    el: box, body, head, foot,
    setTitle(t) { head.querySelector('.sheet-title').textContent = t; },
    close(result) {
      if (closed) return;
      closed = true;
      const i = stack.indexOf(api); if (i >= 0) stack.splice(i, 1);
      back.classList.remove('show');
      setTimeout(() => back.remove(), 180);
      opts.onClose && opts.onClose(result);
    },
  };
  stack.push(api);
  back.addEventListener('pointerdown', (e) => { if (e.target === back) back.dataset.down = '1'; });
  back.addEventListener('click', (e) => { if (e.target === back && back.dataset.down) api.close(); back.dataset.down = ''; });
  if (opts.content) opts.content(body, api);
  requestAnimationFrame(() => back.classList.add('show'));
  return api;
}

/** Fecha a camada do topo (botão voltar do Android). Retorna true se fechou algo. */
export function closeTop() {
  const t = topLayer();
  if (t) { t.close(); return true; }
  return false;
}

/** Lista de opções. options: [{ value, label, desc, icon, thumb, color, danger }] -> Promise<value|null> */
export function choose(title, options, opts = {}) {
  return new Promise((resolve) => {
    let val = null;
    sheet({
      title,
      cls: opts.grid ? 'grid-sheet' : '',
      onClose: () => resolve(val),
      content(body, api) {
        if (opts.search) {
          const inp = h('input.search', { placeholder: 'Buscar...', type: 'search' });
          body.appendChild(h('div.search-row', icon('search', 18), inp));
          inp.addEventListener('input', () => {
            const q = inp.value.trim().toLowerCase();
            for (const it of list.children) it.style.display = !q || it.dataset.q.includes(q) ? '' : 'none';
          });
        }
        const list = h('div', { class: opts.grid ? 'opt-grid' : 'opt-list' });
        for (const o of options) {
          if (o.header) { list.appendChild(h('div.opt-header', o.header)); continue; }
          const it = h('button.opt', { type: 'button', class: (o.danger ? 'danger ' : '') + (o.value === opts.current ? 'cur' : ''), dataset: { q: (o.label + ' ' + (o.desc || '')).toLowerCase() } },
            o.thumb ? h('img.opt-thumb', { src: o.thumb, alt: '' }) : o.icon ? h('span.opt-ic', { style: o.color ? { background: o.color } : null }, icon(o.icon, 20)) : o.swatch ? h('span.opt-sw', { style: { background: o.swatch } }) : null,
            h('span.opt-tx', h('b', o.label), o.desc ? h('small', o.desc) : null),
            o.value === opts.current ? icon('check', 18, 'opt-check') : null);
          it.addEventListener('click', () => { val = o.value; api.close(); });
          list.appendChild(it);
        }
        body.appendChild(list);
      },
    });
  });
}

export function confirmDlg(msg, { ok = 'Confirmar', danger = false, title = 'Confirmar' } = {}) {
  return new Promise((resolve) => {
    let r = false;
    sheet({
      title,
      onClose: () => resolve(r),
      content(body) { body.appendChild(h('p.dlg-msg', msg)); },
      actions: [
        { label: 'Cancelar', onClick: (a) => a.close() },
        { label: ok, primary: !danger, danger, onClick: (a) => { r = true; a.close(); } },
      ],
    });
  });
}

export function promptDlg(title, value = '', { placeholder = '', multiline = false, ok = 'OK', help = '' } = {}) {
  return new Promise((resolve) => {
    let r = null;
    let inp;
    const s = sheet({
      title,
      onClose: () => resolve(r),
      content(body) {
        if (help) body.appendChild(h('p.help', help));
        inp = multiline ? h('textarea.inp', { rows: 4, placeholder }) : h('input.inp', { type: 'text', placeholder });
        inp.value = value;
        body.appendChild(inp);
        inp.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !multiline) { r = inp.value; s.close(); } });
        setTimeout(() => { inp.focus(); inp.select && inp.select(); }, 60);
      },
      actions: [
        { label: 'Cancelar', onClick: (a) => a.close() },
        { label: ok, primary: true, onClick: (a) => { r = inp.value; a.close(); } },
      ],
    });
  });
}

let toastTimer = 0;
export function toast(msg, kind = '') {
  let t = document.getElementById('toast');
  if (!t) { t = h('div#toast'); document.body.appendChild(t); }
  t.className = 'show ' + kind;
  t.textContent = msg;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.className = ''; }, 2400);
}

// ---------------------------------------------------------------- campos de formulário
export function field(label, control, help) {
  return h('label.field', h('span.fl', label), control, help ? h('small.fh', help) : null);
}

export function textInput(value, onChange, opts = {}) {
  const i = h('input.inp', { type: opts.type || 'text', placeholder: opts.placeholder || '', inputmode: opts.inputmode });
  i.value = value ?? '';
  i.addEventListener('change', () => onChange(i.value));
  if (opts.live) i.addEventListener('input', () => onChange(i.value, true));
  return i;
}

export function numberInput(value, onChange, opts = {}) {
  const wrap = h('div.num');
  const i = h('input.inp', { type: 'text', inputmode: 'decimal' });
  i.value = value ?? 0;
  const commit = () => { const v = parseFloat(String(i.value).replace(',', '.')); if (!isNaN(v)) { let x = v; if (opts.min != null) x = Math.max(opts.min, x); if (opts.max != null) x = Math.min(opts.max, x); i.value = x; onChange(x); } };
  i.addEventListener('change', commit);
  const step = opts.step || 1;
  const bump = (d) => { const v = (parseFloat(i.value) || 0) + d * step; i.value = Math.round(v * 1000) / 1000; commit(); };
  wrap.append(iconBtn('minus', () => bump(-1), 'Menos', 'sm'), i, iconBtn('plus', () => bump(1), 'Mais', 'sm'));
  return wrap;
}

export function toggle(value, onChange, label = '') {
  const t = h('button.tgl', { type: 'button', class: value ? 'on' : '' }, h('span.tgl-k'));
  t.addEventListener('click', () => { value = !value; t.classList.toggle('on', value); onChange(value); });
  return label ? h('div.tgl-row', h('span', label), t) : t;
}

export function select(value, options, onChange) {
  const s = h('select.inp');
  for (const o of options) {
    const op = h('option', { value: o.value }, o.label);
    if (String(o.value) === String(value)) op.selected = true;
    s.appendChild(op);
  }
  s.addEventListener('change', () => onChange(s.value));
  return s;
}

export function segmented(value, options, onChange) {
  const w = h('div.seg');
  for (const o of options) {
    const b = h('button', { type: 'button', class: o.value === value ? 'on' : '' }, o.icon ? icon(o.icon, 18) : null, o.label ? h('span', o.label) : null);
    b.addEventListener('click', () => { for (const x of w.children) x.classList.remove('on'); b.classList.add('on'); onChange(o.value); });
    w.appendChild(b);
  }
  return w;
}

// ---------------------------------------------------------------- seletor de cor
export const PALETTE = [
  '#000000', '#1a1423', '#3b2f4a', '#5d5d72', '#8b8ba3', '#c2c3d6', '#ffffff', '#fff1d6',
  '#6b2737', '#b4202a', '#e8434f', '#ff7a8a', '#ffb3c1', '#7a3b1e', '#c0662b', '#ff8a3d',
  '#ffb547', '#ffe066', '#fff3a3', '#2f5e2e', '#3e8e3a', '#5fcf4f', '#a8f06a', '#1d4e5c',
  '#1f8a8a', '#38d0c4', '#9af2e6', '#1b2a6b', '#2f55c8', '#3d8bff', '#7cc4ff', '#c8e7ff',
  '#3d2a7a', '#6b4ad6', '#a37cff', '#d4b8ff', '#7a2a6b', '#c43fa8', '#ff6bd6', '#ffc2f0',
];

export function colorSwatch(value, onChange, opts = {}) {
  const b = h('button.swatch', { type: 'button', title: 'Escolher cor' }, h('span', { style: { background: value || 'transparent' } }));
  b.addEventListener('click', async () => {
    const c = await pickColor(value, opts);
    if (c != null) { value = c; b.firstChild.style.background = c; onChange(c); }
  });
  return b;
}

/** Seletor de cor completo (paleta + matiz/saturação/brilho + hex + transparência). */
export function pickColor(value = '#ff8a3d', { alpha = false } = {}) {
  return new Promise((resolve) => {
    let res = null;
    let hex = (value || '#ff8a3d').slice(0, 7);
    let a = value && value.length === 9 ? parseInt(value.slice(7, 9), 16) / 255 : 1;
    let { h: hh, s: ss, v: vv } = hexToHsv(hex);
    sheet({
      title: 'Cor',
      onClose: () => resolve(res),
      content(body) {
        const prev = h('div.cp-prev');
        const sv = h('canvas.cp-sv', { width: 240, height: 150 });
        const hue = h('input.cp-hue', { type: 'range', min: 0, max: 360, step: 1 });
        const alp = h('input.cp-alpha', { type: 'range', min: 0, max: 255, step: 1 });
        const hexIn = h('input.inp.cp-hex', { type: 'text', maxlength: 9 });
        const pal = h('div.cp-pal');
        for (const c of PALETTE) {
          const s = h('button', { type: 'button', style: { background: c } });
          s.addEventListener('click', () => { hex = c; ({ h: hh, s: ss, v: vv } = hexToHsv(c)); sync(); });
          pal.appendChild(s);
        }
        const out = () => hex + (alpha && a < 1 ? Math.round(a * 255).toString(16).padStart(2, '0') : '');
        function drawSV() {
          const g = sv.getContext('2d');
          const W = sv.width, H = sv.height;
          g.fillStyle = hsvToHex(hh, 1, 1); g.fillRect(0, 0, W, H);
          const g1 = g.createLinearGradient(0, 0, W, 0); g1.addColorStop(0, '#fff'); g1.addColorStop(1, 'rgba(255,255,255,0)');
          g.fillStyle = g1; g.fillRect(0, 0, W, H);
          const g2 = g.createLinearGradient(0, 0, 0, H); g2.addColorStop(0, 'rgba(0,0,0,0)'); g2.addColorStop(1, '#000');
          g.fillStyle = g2; g.fillRect(0, 0, W, H);
          g.strokeStyle = vv > 0.5 ? '#000' : '#fff'; g.lineWidth = 2;
          g.beginPath(); g.arc(ss * W, (1 - vv) * H, 7, 0, Math.PI * 2); g.stroke();
        }
        function sync(fromHex) {
          if (!fromHex) hex = hsvToHex(hh, ss, vv);
          hue.value = hh; alp.value = Math.round(a * 255);
          hexIn.value = out();
          const { r, g: gg, b: bb } = hexToRgb(hex);
          prev.style.background = `rgba(${r},${gg},${bb},${a})`;
          drawSV();
        }
        let dragging = false;
        const svMove = (e) => {
          const r = sv.getBoundingClientRect();
          ss = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
          vv = 1 - Math.max(0, Math.min(1, (e.clientY - r.top) / r.height));
          sync();
        };
        sv.addEventListener('pointerdown', (e) => { dragging = true; sv.setPointerCapture(e.pointerId); svMove(e); });
        sv.addEventListener('pointermove', (e) => { if (dragging) svMove(e); });
        sv.addEventListener('pointerup', () => { dragging = false; });
        hue.addEventListener('input', () => { hh = +hue.value; sync(); });
        alp.addEventListener('input', () => { a = +alp.value / 255; sync(); });
        hexIn.addEventListener('change', () => {
          let v = hexIn.value.trim(); if (!v.startsWith('#')) v = '#' + v;
          if (/^#[0-9a-f]{6}([0-9a-f]{2})?$/i.test(v)) { hex = v.slice(0, 7).toLowerCase(); if (v.length === 9) a = parseInt(v.slice(7), 16) / 255; ({ h: hh, s: ss, v: vv } = hexToHsv(hex)); sync(true); }
        });
        body.append(h('div.cp-top', prev, hexIn), sv, h('div.cp-lbl', 'Matiz'), hue, alpha ? h('div.cp-lbl', 'Transparência') : null, alpha ? alp : null, h('div.cp-lbl', 'Paleta'), pal);
        sync(true);
        body._out = out;
      },
      actions: [
        { label: 'Cancelar', onClick: (s) => s.close() },
        { label: 'Usar cor', primary: true, onClick: (s) => { res = s.body._out(); s.close(); } },
      ],
    });
  });
}

/** Lê um arquivo escolhido pelo usuário. kind: 'image'|'audio'|'project'|'any' */
export function pickFile(accept) {
  return new Promise((resolve) => {
    const i = h('input', { type: 'file', accept, style: { display: 'none' } });
    document.body.appendChild(i);
    i.addEventListener('change', () => { resolve(i.files && i.files[0] ? i.files[0] : null); i.remove(); });
    i.click();
    setTimeout(() => { if (!i.files || !i.files.length) { /* cancelado: o change nunca chega em alguns navegadores */ } }, 0);
  });
}
export function readAsDataURL(file) {
  return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(file); });
}
export function readAsText(file) {
  return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsText(file); });
}

export { escapeHtml };
