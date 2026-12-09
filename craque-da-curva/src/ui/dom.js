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
  coin: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#ffc61a"/><circle cx="12" cy="12" r="10" fill="none" stroke="#c98a00" stroke-width="2"/><circle cx="12" cy="12" r="6.2" fill="none" stroke="#c98a00" stroke-width="1.6"/><rect x="10.9" y="8.2" width="2.2" height="7.6" rx="1" fill="#c98a00"/></svg>',
  star: '<svg viewBox="0 0 24 24"><path d="M12 2.6l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17l-5.7 3.1 1.2-6.4L2.8 9.3l6.4-.8z" fill="#ffc61a"/></svg>',
  starOff: '<svg viewBox="0 0 24 24"><path d="M12 2.6l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17l-5.7 3.1 1.2-6.4L2.8 9.3l6.4-.8z" fill="rgba(255,255,255,.18)"/></svg>',
  lock: '<svg viewBox="0 0 24 24"><rect x="5" y="10.5" width="14" height="10.5" rx="2.2" fill="#fff"/><path d="M8.2 10.5V7.8a3.8 3.8 0 0 1 7.6 0v2.7" fill="none" stroke="#fff" stroke-width="2.2"/></svg>',
  gear: '<svg viewBox="0 0 24 24"><path fill="#e5f5dc" d="M19.4 13a7.6 7.6 0 0 0 0-2l2.1-1.6-2-3.5-2.5 1a7.4 7.4 0 0 0-1.7-1L15 3.3h-4l-.4 2.6a7.4 7.4 0 0 0-1.7 1l-2.5-1-2 3.5L6.6 11a7.6 7.6 0 0 0 0 2l-2.2 1.6 2 3.5 2.5-1a7.4 7.4 0 0 0 1.7 1l.4 2.6h4l.4-2.6a7.4 7.4 0 0 0 1.7-1l2.5 1 2-3.5zM13 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7z"/></svg>',
  back: '<svg viewBox="0 0 24 24"><path d="M15 4l-8 8 8 8" fill="none" stroke="#e5f5dc" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  pause: '<svg viewBox="0 0 24 24"><rect x="6" y="5" width="4.2" height="14" rx="1.2" fill="#fff"/><rect x="13.8" y="5" width="4.2" height="14" rx="1.2" fill="#fff"/></svg>',
  play: '<svg viewBox="0 0 24 24"><path d="M7 4.5v15l12.5-7.5z" fill="#0b1a10"/></svg>',
  trophy: '<svg viewBox="0 0 24 24"><path d="M7 3h10v6a5 5 0 0 1-10 0z" fill="#ffc61a"/><path d="M7 5H3.6c0 3.2 1.8 5 4 5.2M17 5h3.4c0 3.2-1.8 5-4 5.2" fill="none" stroke="#ffc61a" stroke-width="1.8" stroke-linecap="round"/><path d="M10.4 14h3.2l.6 3.4h-4.4z" fill="#ffc61a"/><rect x="7.5" y="17.4" width="9" height="3.6" rx="1" fill="#c98a00"/></svg>',
  ball: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#fff"/><path d="M12 7.2l4 2.9-1.5 4.7h-5L8 10.1z" fill="#0b1a3a"/><path d="M12 7.2V2.4M16 10.1l4.5-1.6M14.5 14.8l2.8 3.8M9.5 14.8l-2.8 3.8M8 10.1L3.5 8.5" stroke="#0b1a3a" stroke-width="1.5"/></svg>',
  hand: '<svg viewBox="0 0 48 48"><circle cx="16" cy="34" r="6" fill="#fff"/><circle cx="16" cy="34" r="10" fill="none" stroke="rgba(255,255,255,.45)" stroke-width="2"/><path d="M19 28C24 16 32 10 42 8" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" stroke-dasharray="1 6"/><path d="M35 5.5l7.5 2.5-4.5 6.5" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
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
