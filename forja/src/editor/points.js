// =============================================================================
// editor/points.js — Pontos de pivô do objeto (ex.: a boca da planta, de onde
// sai a ervilha). Cada ponto tem um nome e uma posição relativa ao tamanho do
// objeto (0,0 = centro; -0.5 = borda esquerda/de cima; 0.5 = direita/de baixo).
// Nos eventos: "Criar outro objeto no ponto (pivô)".
// =============================================================================
import { h, btn, iconBtn, sheet, field, textInput, toast } from './ui.js';
import { objThumb } from '../core/project.js';
import { uid, uniqueName } from '../core/util.js';

const COLORS = ['#ffb547', '#3d8bff', '#5fcf4f', '#e8434f', '#c08bff', '#38d0c4'];
const r3 = (v) => Math.round(v * 1000) / 1000;

/** Card do painel do objeto. */
export function pointsCard(project, o, ch) {
  const card = h('section.card', h('h3', 'Pontos (pivô)'));
  const body = h('div');
  card.appendChild(body);
  const paint = () => {
    const pts = o.points || [];
    body.replaceChildren(
      h('p.help', pts.length
        ? 'Use nos eventos com "Criar outro objeto no ponto". Ex.: a cada 1 segundo, a planta cria a ervilha no ponto Boca.'
        : 'Marque pontos no desenho, como a boca de onde sai a ervilha ou a ponta da arma.'),
      pts.length ? h('div.chips', ...pts.map((q, i) => h('span.chip', h('i.pt-dot', { style: `background:${COLORS[i % COLORS.length]}` }), q.name))) : null,
      btn(pts.length ? 'Editar pontos' : 'Marcar pontos', () => openPointsEditor(project, o, () => { ch(); paint(); }), { icon: 'position', cls: pts.length ? 'wide' : 'primary wide' }));
  };
  paint();
  return card;
}

/** Tela de marcar os pontos: o objeto grande, com os pontos para arrastar. */
export function openPointsEditor(project, o, onChange) {
  const pts = (o.points || []).map((q) => ({ ...q }));
  if (!pts.length) pts.push({ id: uid('pt'), name: 'Pivô', x: 0, y: 0 });
  let sel = 0;
  const img = new Image();
  const th = objThumb(project, o);
  if (th) { img.src = th; img.onload = () => draw(); }

  const cv = h('canvas.pt-stage');
  const list = h('div.pt-list');
  const dlg = sheet({
    title: 'Pontos de ' + o.name,
    full: true,
    actions: [{ label: 'Salvar', primary: true, icon: 'check', onClick: (api) => {
      o.points = pts.map((q) => ({ id: q.id, name: String(q.name || 'Ponto').trim() || 'Ponto', x: r3(q.x), y: r3(q.y) }));
      onChange && onChange(); api.close();
    } }],
  });
  dlg.body.append(
    h('p.help', 'Toque num ponto e arraste para o lugar certo (ex.: a boca da planta). A cruz cinza é o centro do objeto.'),
    cv, list,
    btn('Novo ponto', () => {
      const name = uniqueName('Ponto', pts.map((q) => q.name));
      pts.push({ id: uid('pt'), name, x: 0.25, y: 0 });
      sel = pts.length - 1; renderList(); draw();
      toast('Arraste o novo ponto para o lugar.');
    }, { icon: 'plus', cls: 'primary wide' }));

  // área do desenho: o objeto ocupa o meio, com sobra para pontos fora dele
  let box = { x: 0, y: 0, w: 1, h: 1 };
  function layout(W, H) {
    const ar = Math.abs(o.w) / Math.max(1, Math.abs(o.h));
    let w = W * 0.62, hh = w / ar;
    if (hh > H * 0.62) { hh = H * 0.62; w = hh * ar; }
    box = { x: (W - w) / 2, y: (H - hh) / 2, w, h: hh };
  }
  function draw() {
    if (!cv.isConnected) return;
    const r = cv.getBoundingClientRect(), d = window.devicePixelRatio || 1;
    const W = r.width || 320, H = r.height || 300;
    if (cv.width !== Math.round(W * d)) { cv.width = Math.round(W * d); cv.height = Math.round(H * d); }
    const g = cv.getContext('2d');
    g.setTransform(d, 0, 0, d, 0, 0);
    layout(W, H);
    // xadrez
    const s = 12;
    for (let y = 0; y < H; y += s) for (let x = 0; x < W; x += s) { g.fillStyle = ((x + y) / s) % 2 ? '#1d1a27' : '#16131f'; g.fillRect(x, y, s, s); }
    // objeto
    if (img.complete && img.naturalWidth) { g.imageSmoothingEnabled = img.naturalWidth > 96; g.drawImage(img, box.x, box.y, box.w, box.h); }
    else { g.fillStyle = (o.kind === 'shape' && o.props.color) || '#ff8a3d'; g.fillRect(box.x, box.y, box.w, box.h); }
    g.strokeStyle = 'rgba(255,255,255,0.3)'; g.setLineDash([4, 4]); g.strokeRect(box.x + 0.5, box.y + 0.5, box.w, box.h); g.setLineDash([]);
    // centro
    const cx = box.x + box.w / 2, cy = box.y + box.h / 2;
    g.strokeStyle = 'rgba(200,200,215,0.7)'; g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(cx - 8, cy); g.lineTo(cx + 8, cy); g.moveTo(cx, cy - 8); g.lineTo(cx, cy + 8); g.stroke();
    // pontos
    pts.forEach((q, i) => {
      const x = cx + q.x * box.w, y = cy + q.y * box.h;
      const col = COLORS[i % COLORS.length];
      g.lineWidth = 2; g.strokeStyle = '#0d0b14';
      g.beginPath(); g.arc(x, y, i === sel ? 11 : 8, 0, Math.PI * 2); g.fillStyle = col; g.globalAlpha = 0.35; g.fill(); g.globalAlpha = 1; g.stroke();
      g.strokeStyle = col; g.beginPath(); g.arc(x, y, i === sel ? 11 : 8, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.moveTo(x - 14, y); g.lineTo(x + 14, y); g.moveTo(x, y - 14); g.lineTo(x, y + 14); g.stroke();
      g.font = '700 12px system-ui,sans-serif'; g.textAlign = 'left'; g.textBaseline = 'bottom';
      g.fillStyle = '#0d0b14'; g.fillText(q.name, x + 13, y - 7); g.fillStyle = '#fff'; g.fillText(q.name, x + 12, y - 8);
    });
  }
  function renderList() {
    list.replaceChildren(...pts.map((q, i) => {
      const row = h('div.pt-row', { class: i === sel ? 'on' : '' },
        h('i.pt-dot', { style: `background:${COLORS[i % COLORS.length]}` }),
        field('Nome', textInput(q.name, (v) => { q.name = v; draw(); })),
        iconBtn('trash', () => { pts.splice(i, 1); sel = Math.max(0, Math.min(sel, pts.length - 1)); renderList(); draw(); }, 'Apagar ponto'));
      row.addEventListener('pointerdown', () => { if (sel !== i) { sel = i; for (const x of list.children) x.classList.remove('on'); row.classList.add('on'); draw(); } });
      return row;
    }));
  }

  let drag = null;
  const local = (e) => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  cv.addEventListener('pointerdown', (e) => {
    const m = local(e);
    const cx = box.x + box.w / 2, cy = box.y + box.h / 2;
    let hit = -1, best = 26;
    pts.forEach((q, i) => { const dd = Math.hypot(cx + q.x * box.w - m.x, cy + q.y * box.h - m.y); if (dd < best) { best = dd; hit = i; } });
    if (hit >= 0) { sel = hit; renderList(); }
    const q = pts[sel];
    if (!q) return;
    if (hit < 0) { q.x = (m.x - cx) / box.w; q.y = (m.y - cy) / box.h; } // tocou fora: o ponto vai para lá
    drag = { id: e.pointerId, ox: cx + q.x * box.w - m.x, oy: cy + q.y * box.h - m.y };
    try { cv.setPointerCapture(e.pointerId); } catch (_) { /* */ }
    draw();
  });
  cv.addEventListener('pointermove', (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    const m = local(e), q = pts[sel];
    const cx = box.x + box.w / 2, cy = box.y + box.h / 2;
    let x = (m.x + drag.ox - cx) / box.w, y = (m.y + drag.oy - cy) / box.h;
    // gruda no centro e nas bordas quando chega perto
    for (const t of [-0.5, 0, 0.5]) { if (Math.abs(x - t) < 0.025) x = t; if (Math.abs(y - t) < 0.025) y = t; }
    q.x = Math.max(-1.2, Math.min(1.2, x)); q.y = Math.max(-1.2, Math.min(1.2, y));
    draw();
  });
  const end = () => { drag = null; };
  cv.addEventListener('pointerup', end);
  cv.addEventListener('pointercancel', end);

  renderList();
  requestAnimationFrame(draw);
  return dlg;
}
