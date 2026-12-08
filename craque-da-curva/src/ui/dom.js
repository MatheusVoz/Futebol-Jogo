// Utilidades de interface: criação de elementos, ícones vetoriais (SVG), modais e avisos.
export function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k.startsWith('on')) el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'html') el.innerHTML = v;
    else el.setAttribute(k, v);
  }
  for (const k of kids.flat()) { if (k === null || k === undefined || k === false) continue; el.append(k.nodeType ? k : document.createTextNode(String(k))); }
  return el;
}
export function svg(markup, cls = '') { const s = document.createElement('span'); s.innerHTML = markup; const el = s.firstChild; if (cls) el.classList.add(...cls.split(' ')); return el; }

export const ICON = {
  coin: '<svg viewBox="0 0 32 32"><defs><linearGradient id="cg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3a6"/><stop offset=".5" stop-color="#facc15"/><stop offset="1" stop-color="#c88a04"/></linearGradient></defs><circle cx="16" cy="16" r="14" fill="url(#cg)" stroke="#8a5a00" stroke-width="2"/><circle cx="16" cy="16" r="9.5" fill="none" stroke="#a86f00" stroke-width="1.5"/><path d="M16 9.5l1.9 4 4.3.4-3.3 2.9 1 4.2-3.9-2.3-3.9 2.3 1-4.2-3.3-2.9 4.3-.4z" fill="#a86f00"/></svg>',
  star: '<svg viewBox="0 0 24 24"><path d="M12 2.2l2.9 6.1 6.7.8-4.9 4.6 1.3 6.6L12 17l-6 3.3 1.3-6.6L2.4 9.1l6.7-.8z" fill="#facc15" stroke="#7a5200" stroke-width="1.2" stroke-linejoin="round"/></svg>',
  starOff: '<svg viewBox="0 0 24 24"><path d="M12 2.2l2.9 6.1 6.7.8-4.9 4.6 1.3 6.6L12 17l-6 3.3 1.3-6.6L2.4 9.1l6.7-.8z" fill="rgba(255,255,255,.12)" stroke="rgba(255,255,255,.35)" stroke-width="1.2" stroke-linejoin="round"/></svg>',
  lock: '<svg viewBox="0 0 24 24"><rect x="4.5" y="10" width="15" height="11" rx="2.5" fill="#e5e7eb"/><path d="M8 10V7.5a4 4 0 0 1 8 0V10" fill="none" stroke="#e5e7eb" stroke-width="2.4"/><circle cx="12" cy="15.5" r="1.8" fill="#374151"/></svg>',
  gear: '<svg viewBox="0 0 24 24"><path fill="#e5f5dc" d="M19.4 13a7.6 7.6 0 0 0 0-2l2.1-1.6-2-3.5-2.5 1a7.4 7.4 0 0 0-1.7-1L15 3.3h-4l-.4 2.6a7.4 7.4 0 0 0-1.7 1l-2.5-1-2 3.5L6.6 11a7.6 7.6 0 0 0 0 2l-2.2 1.6 2 3.5 2.5-1a7.4 7.4 0 0 0 1.7 1l.4 2.6h4l.4-2.6a7.4 7.4 0 0 0 1.7-1l2.5 1 2-3.5zM13 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7z"/></svg>',
  back: '<svg viewBox="0 0 24 24"><path d="M15 4l-8 8 8 8" fill="none" stroke="#e5f5dc" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  pause: '<svg viewBox="0 0 24 24"><rect x="6" y="5" width="4.2" height="14" rx="1.2" fill="#fff"/><rect x="13.8" y="5" width="4.2" height="14" rx="1.2" fill="#fff"/></svg>',
  play: '<svg viewBox="0 0 24 24"><path d="M7 4.5v15l12.5-7.5z" fill="#0b1a10"/></svg>',
  trophy: '<svg viewBox="0 0 64 64"><defs><linearGradient id="tg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff2a8"/><stop offset=".45" stop-color="#facc15"/><stop offset="1" stop-color="#b77904"/></linearGradient></defs><path d="M18 8h28v10c0 10-6 17-14 17S18 28 18 18z" fill="url(#tg)" stroke="#7a4e00" stroke-width="2"/><path d="M18 12H9c0 9 5 13 11 13M46 12h9c0 9-5 13-11 13" fill="none" stroke="#d9a20b" stroke-width="3.5"/><path d="M28 35h8l2 10h-12z" fill="url(#tg)" stroke="#7a4e00" stroke-width="2"/><rect x="20" y="45" width="24" height="10" rx="2" fill="#5b3a12" stroke="#2e1d08" stroke-width="2"/><rect x="24" y="48" width="16" height="4" rx="1" fill="#facc15"/><path d="M32 13l2 4.2 4.5.5-3.4 3 1 4.4L32 23l-4.1 2.1 1-4.4-3.4-3 4.5-.5z" fill="#fff8d0"/></svg>',
  ball: '<svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="14" fill="#f8f8f8" stroke="#111" stroke-width="1.6"/><path d="M16 10l5 3.6-1.9 5.9h-6.2L11 13.6z" fill="#111"/><path d="M16 10V3.5M21 13.6l6-2.4M19.1 19.5l3.8 5.2M12.9 19.5l-3.8 5.2M11 13.6l-6-2.4" stroke="#111" stroke-width="1.6"/></svg>',
  hand: '<svg viewBox="0 0 48 48"><path d="M20 44c-4-3-9-9-11-13-1-2 1-4 3-3l5 4V12a3 3 0 0 1 6 0v11l1-1a3 3 0 0 1 5 1 3 3 0 0 1 5 1 3 3 0 0 1 5 2v8c0 5-2 8-4 10z" fill="#fff" stroke="#0b1a10" stroke-width="2.2" stroke-linejoin="round"/><path d="M8 6c4-3 10-4 14-2" fill="none" stroke="#3fcf6e" stroke-width="3" stroke-linecap="round"/></svg>',
  user: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4.2" fill="#e5f5dc"/><path d="M3.5 21c.8-4.5 4.3-7 8.5-7s7.7 2.5 8.5 7z" fill="#e5f5dc"/></svg>',
  bag: '<svg viewBox="0 0 24 24"><path d="M5 8h14l-1 13H6z" fill="#e5f5dc"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8" fill="none" stroke="#e5f5dc" stroke-width="2"/></svg>',
  cup: '<svg viewBox="0 0 24 24"><path d="M7 3h10v5a5 5 0 0 1-10 0z" fill="#e5f5dc"/><path d="M7 5H3.5c0 3 2 5 4 5M17 5h3.5c0 3-2 5-4 5" fill="none" stroke="#e5f5dc" stroke-width="1.8"/><path d="M10.5 13h3l.8 4h-4.6zM8 18h8v3H8z" fill="#e5f5dc"/></svg>',
  target: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="none" stroke="#e5f5dc" stroke-width="2"/><circle cx="12" cy="12" r="5" fill="none" stroke="#e5f5dc" stroke-width="2"/><circle cx="12" cy="12" r="1.8" fill="#e5f5dc"/></svg>',
  check: '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="#0b1a10" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14" stroke="#0b1a10" stroke-width="3.4" stroke-linecap="round"/></svg>',
  shirt: '<svg viewBox="0 0 24 24"><path d="M8 3l-5 3 2 4 2-1v12h10V9l2 1 2-4-5-3c-.5 1.8-2 3-4 3s-3.5-1.2-4-3z" fill="#e5f5dc"/></svg>',
};
export const icon = (name, cls) => svg(ICON[name], cls);
export function coinPill(n) { return h('span', { class: 'pill' }, icon('coin'), h('span', {}, n.toLocaleString('pt-BR'))); }
export function starsEl(n, total = 3, big = false, anim = false) {
  const el = h('div', { class: 'stars' + (big ? ' big' : '') });
  for (let i = 0; i < total; i++) { const s = icon(i < n ? 'star' : 'starOff'); if (anim && i < n) { s.classList.add('star-anim'); s.style.animationDelay = `${0.25 + i * 0.3}s`; } el.append(s); }
  return el;
}
export function levelBadge(level, frac) {
  const r = 24, c = 2 * Math.PI * r;
  const ring = `<svg viewBox="0 0 54 54"><circle cx="27" cy="27" r="24" fill="rgba(0,0,0,.55)" stroke="rgba(255,255,255,.15)" stroke-width="5"/><circle cx="27" cy="27" r="24" fill="none" stroke="#3fcf6e" stroke-width="5" stroke-linecap="round" stroke-dasharray="${c * frac} ${c}" transform="rotate(-90 27 27)"/></svg>`;
  return h('div', { class: 'lvl' }, svg(ring), h('b', {}, level));
}
export function modal(content, { onClose } = {}) {
  const root = document.getElementById('ui');
  const m = h('div', { class: 'modal', onclick: (e) => { if (e.target === m && onClose) { close(); } } }, h('div', { class: 'panel' }, content));
  const close = () => { m.remove(); onClose && onClose(); };
  root.append(m);
  return { el: m, close: () => m.remove() };
}
let toastTimer = null;
export function toast(text) {
  const root = document.getElementById('ui');
  root.querySelectorAll('.toast').forEach((t) => t.remove());
  const t = h('div', { class: 'toast' }, text);
  root.append(t);
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.remove(), 2200);
}
