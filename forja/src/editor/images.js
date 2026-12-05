// =============================================================================
// editor/images.js — Cache de imagens (dataURL -> HTMLImageElement) para o
// editor desenhar a cena e as miniaturas, e miniatura do projeto.
// =============================================================================
import { drawKind, drawBackground } from '../runtime/render.js';

const cache = new Map(); // dataURL -> Image
const waiters = new Set();
let notifyT = 0;

export function onImagesLoaded(fn) { waiters.add(fn); return () => waiters.delete(fn); }
function notify() {
  if (notifyT) return;
  notifyT = requestAnimationFrame(() => { notifyT = 0; for (const f of waiters) f(); });
}

/** Image pronto para desenhar ou null (carrega em segundo plano). */
export function imgFromData(src) {
  if (!src) return null;
  let im = cache.get(src);
  if (!im) {
    im = new Image();
    im.onload = notify;
    im.src = src;
    cache.set(src, im);
    if (cache.size > 3000) cache.delete(cache.keys().next().value);
  }
  return im.complete && im.naturalWidth ? im : null;
}

/** Primeiro quadro (ou o quadro pedido) da imagem de um objeto. */
export function objFrame(project, obj, animName = null, frame = 0) {
  if (!obj || !obj.image) return null;
  const im = project.images[obj.image];
  if (!im || !im.anims || !im.anims.length) return null;
  const a = (animName && im.anims.find((x) => x.name === animName)) || (obj.props.anim && im.anims.find((x) => x.name === obj.props.anim)) || im.anims[0];
  return a.frames[Math.min(frame, a.frames.length - 1)] || null;
}
export const objImg = (project, obj) => imgFromData(objFrame(project, obj));

/** Desenha uma instância da cena (usado pelo editor de cena e miniaturas). */
export function drawInstance(g, project, inst, obj) {
  const img = objImg(project, obj);
  let text = inst.text ?? (obj.kind === 'text' ? obj.props.text : undefined);
  // mostra o valor inicial das variáveis simples: "Moedas: {moedas}" -> "Moedas: 0"
  if (typeof text === 'string' && text.includes('{')) {
    text = text.replace(/\{\s*([\p{L}_][\p{L}\p{N}_]*)\s*\}/gu, (m, n) => { const g = project.globals.find((x) => x.name.toLowerCase() === n.toLowerCase()); return g ? String(g.value) : m; });
  }
  const s = { x: inst.x, y: inst.y, w: inst.w, h: inst.h, angle: inst.angle, flip: inst.flip, opacity: inst.opacity ?? 1, text };
  drawKind(g, obj, s, img);
}

/** Miniatura PNG (dataURL) de uma cena, para a lista de projetos. */
export function sceneThumb(project, scene, W = 240, H = 135) {
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  const sw = project.settings.width, sh = project.settings.height;
  const k = Math.max(W / sw, H / sh);
  const bgSrc = scene.background?.image ? project.images[scene.background.image]?.anims?.[0]?.frames?.[0] : null;
  g.save();
  g.scale(k, k);
  drawBackground(g, scene, imgFromData(bgSrc), 0, 0, sw, sh, 0);
  for (const layer of scene.layers) {
    if (!layer.visible) continue;
    for (const inst of scene.instances) {
      if (inst.layer !== layer.id) continue;
      const obj = project.objects[inst.obj];
      if (!obj || inst.x - inst.w / 2 > sw || inst.y - inst.h / 2 > sh) continue;
      if (obj.kind === 'joystick' || obj.kind === 'button') continue;
      drawInstance(g, project, inst, obj);
    }
  }
  g.restore();
  try { return c.toDataURL('image/png'); } catch (_) { return null; }
}

/**
 * Ícone do jogo (PNG base64) a partir do objeto escolhido.
 * adaptive: versão para o ícone adaptável do Android 8+ (o sistema corta as
 * bordas), com o desenho menor e centralizado.
 */
export async function makeIcon(project, size = 512, adaptive = false) {
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const g = c.getContext('2d');
  const s = project.settings;
  const zone = adaptive ? 0.68 : 1; // área que fica visível no ícone adaptável
  if (s.iconImage) {
    const im = await loadImg(s.iconImage);
    if (im) {
      if (!adaptive) { g.drawImage(im, 0, 0, size, size); return c.toDataURL('image/png').split(',')[1]; }
      // fundo: a própria imagem ampliada e desfocada; frente: a imagem inteira no centro
      try { g.filter = 'blur(' + Math.round(size / 24) + 'px)'; } catch (_) { /* */ }
      g.drawImage(im, -size * 0.1, -size * 0.1, size * 1.2, size * 1.2);
      g.filter = 'none';
      const w = size * (zone + 0.04);
      g.drawImage(im, (size - w) / 2, (size - w) / 2, w, w);
      return c.toDataURL('image/png').split(',')[1];
    }
  }
  // fundo com degradê
  const bg = s.iconBg || '#ff8a3d';
  const grd = g.createLinearGradient(0, 0, 0, size);
  grd.addColorStop(0, lightenHex(bg, 0.25)); grd.addColorStop(1, bg);
  g.fillStyle = grd; g.fillRect(0, 0, size, size);
  const obj = s.icon ? project.objects[s.icon] : null;
  const src = obj ? objFrame(project, obj) : null;
  if (src) {
    const im = await loadImg(src);
    if (im) {
      g.imageSmoothingEnabled = false;
      const k = Math.floor((size * 0.62 * zone) / Math.max(im.width, im.height)) || 1;
      const w = im.width * k, hh = im.height * k;
      g.fillStyle = 'rgba(0,0,0,0.18)';
      g.beginPath(); g.ellipse(size / 2, size / 2 + hh / 2, w * 0.42, size * 0.04, 0, 0, Math.PI * 2); g.fill();
      g.drawImage(im, Math.round((size - w) / 2), Math.round((size - hh) / 2), w, hh);
    }
  } else {
    g.fillStyle = '#fff';
    g.font = `bold ${Math.round(size * 0.42 * zone)}px sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText((project.name || 'J').trim().charAt(0).toUpperCase(), size / 2, size / 2);
  }
  return c.toDataURL('image/png').split(',')[1];
}
function loadImg(src) {
  return new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
}
function lightenHex(hex, t) {
  const n = parseInt(hex.slice(1, 7), 16);
  const f = (v) => Math.round(v + (255 - v) * t);
  return '#' + [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => f(v).toString(16).padStart(2, '0')).join('');
}
