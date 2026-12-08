// =============================================================================
// runtime/render.js — Desenho dos tipos de objeto (compartilhado: runtime e editor).
//
// drawKind(ctx, obj, s, img)
//   obj: tipo de objeto do projeto
//   s:   { x, y, w, h, angle, flip, opacity, text, pressed, knobX, knobY, ratio, tint }
//   img: HTMLImageElement/Canvas do quadro atual (sprite/tiled) ou null
// =============================================================================
import { drawPixelText, measurePixelText } from './pixelfont.js';

export const BUTTON_ICONS = [
  { value: 'none', label: 'Só texto' },
  { value: 'jump', label: 'Pular (seta)' },
  { value: 'fire', label: 'Tiro' },
  { value: 'action', label: 'Ação (mão)' },
  { value: 'sword', label: 'Espada' },
  { value: 'pause', label: 'Pausa' },
  { value: 'left', label: 'Seta esquerda' },
  { value: 'right', label: 'Seta direita' },
  { value: 'up', label: 'Seta cima' },
  { value: 'down', label: 'Seta baixo' },
  { value: 'restart', label: 'Reiniciar' },
  { value: 'play', label: 'Jogar' },
];

const patternCache = new WeakMap();

function roundRect(ctx, x, y, w, h, r) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
export { roundRect };

export function textFont(props, size) {
  const f = props.font || 'pixel';
  if (f === 'serif') return `bold ${size}px Georgia, serif`;
  if (f === 'mono') return `bold ${size}px monospace`;
  return `bold ${size}px system-ui, -apple-system, Roboto, sans-serif`;
}

export function drawIcon(ctx, icon, r, color) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(2, r * 0.16);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const u = r * 0.5;
  const arrow = (rot) => {
    ctx.rotate(rot);
    ctx.beginPath();
    ctx.moveTo(0, -u); ctx.lineTo(u * 0.9, u * 0.15); ctx.lineTo(u * 0.35, u * 0.15); ctx.lineTo(u * 0.35, u * 0.85);
    ctx.lineTo(-u * 0.35, u * 0.85); ctx.lineTo(-u * 0.35, u * 0.15); ctx.lineTo(-u * 0.9, u * 0.15); ctx.closePath();
    ctx.fill();
  };
  switch (icon) {
    case 'jump': case 'up': arrow(0); break;
    case 'down': arrow(Math.PI); break;
    case 'left': arrow(-Math.PI / 2); break;
    case 'right': arrow(Math.PI / 2); break;
    case 'fire': {
      ctx.beginPath();
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2 - Math.PI / 2;
        const rr = i % 2 ? u * 0.45 : u;
        ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      ctx.closePath(); ctx.fill();
      break;
    }
    case 'action': {
      ctx.beginPath(); ctx.arc(0, 0, u * 0.75, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, u * 0.3, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'sword': {
      ctx.rotate(Math.PI / 4);
      ctx.fillRect(-u * 0.14, -u * 1.0, u * 0.28, u * 1.35);
      ctx.fillRect(-u * 0.5, u * 0.3, u * 1.0, u * 0.2);
      ctx.fillRect(-u * 0.12, u * 0.5, u * 0.24, u * 0.45);
      break;
    }
    case 'pause': ctx.fillRect(-u * 0.55, -u * 0.7, u * 0.38, u * 1.4); ctx.fillRect(u * 0.17, -u * 0.7, u * 0.38, u * 1.4); break;
    case 'play': ctx.beginPath(); ctx.moveTo(-u * 0.5, -u * 0.75); ctx.lineTo(u * 0.75, 0); ctx.lineTo(-u * 0.5, u * 0.75); ctx.closePath(); ctx.fill(); break;
    case 'restart': {
      ctx.beginPath(); ctx.arc(0, 0, u * 0.65, -Math.PI * 0.3, Math.PI * 1.45); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(u * 0.75, -u * 0.85); ctx.lineTo(u * 0.85, -u * 0.15); ctx.lineTo(u * 0.15, -u * 0.3); ctx.closePath(); ctx.fill();
      break;
    }
    default: break;
  }
  ctx.restore();
}

// ---------------------------------------------------------------- imagens grandes
/**
 * Fotos grandes (ex.: 1000 px desenhadas com 120 px) eram reduzidas em alta
 * qualidade a cada quadro, o que trava o celular. Aqui a redução é feita uma
 * vez só (em degraus, com boa qualidade) e guardada; no quadro, a cópia já
 * pequena é desenhada quase 1:1, o que é leve.
 * dw/dh: tamanho na tela em pixels reais.
 */
export function fitImage(img, dw, dh) {
  if (!img || img.tagName !== 'IMG') return img; // vídeos e quadros que mudam: não
  const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
  if (!iw || !ih) return img;
  const tw0 = Math.abs(dw), th0 = Math.abs(dh);
  if (tw0 * 1.4 >= iw && th0 * 1.4 >= ih) return img; // quase do tamanho: desenha direto
  // degraus de ~19% para não refazer a cada mudança pequena de tamanho
  const step = (v) => Math.min(iw, Math.ceil(Math.pow(1.19, Math.ceil(Math.log(Math.max(2, v)) / Math.log(1.19)))));
  const tw = step(tw0);
  const th = Math.max(1, Math.round((tw / iw) * ih));
  const cache = img._fit || (img._fit = new Map());
  let c = cache.get(tw);
  if (c) return c;
  if (cache.size >= 6) cache.delete(cache.keys().next().value);
  // reduz pela metade até chegar perto (bem mais bonito que um salto só)
  let src = img, sw = iw, sh = ih;
  while (sw / 2 >= tw * 1.05) {
    const nw = Math.max(tw, Math.round(sw / 2)), nh = Math.max(th, Math.round(sh / 2));
    const t = document.createElement('canvas'); t.width = nw; t.height = nh;
    const g = t.getContext('2d'); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    g.drawImage(src, 0, 0, nw, nh);
    src = t; sw = nw; sh = nh;
  }
  c = document.createElement('canvas'); c.width = tw; c.height = th;
  const g = c.getContext('2d'); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  g.drawImage(src, 0, 0, tw, th);
  cache.set(tw, c);
  return c;
}
/** Escala atual do ctx (pixels reais por unidade). */
function ctxScale(ctx) {
  if (!ctx.getTransform) return 1;
  const m = ctx.getTransform();
  return Math.hypot(m.a, m.b) || 1;
}

/** Desenha um objeto. ctx já está no espaço onde (s.x, s.y) é o centro. */
export function drawKind(ctx, obj, s, img) {
  const w = s.w, h = s.h;
  const props = obj.props || {};
  const alpha = s.opacity ?? 1;
  if (alpha <= 0) return;
  const rotated = s.angle && obj.kind !== 'joystick' && obj.kind !== 'button';
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(s.x, s.y);
  if (rotated) ctx.rotate((s.angle * Math.PI) / 180);
  if (s.flip && (obj.kind === 'sprite' || obj.kind === 'tiled')) ctx.scale(-1, 1);
  if (s.flipY) ctx.scale(1, -1);

  switch (obj.kind) {
    case 'sprite': {
      if (img) {
        // fotos e vídeos (imagens grandes) sempre suaves, mesmo em jogo de pixel art
        const big = (img.videoWidth || img.naturalWidth || img.width || 0) > 96;
        const prev = ctx.imageSmoothingEnabled;
        if (big) {
          if (!prev) ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'low'; // a redução boa já foi feita uma vez em fitImage
          const k = ctxScale(ctx);
          img = fitImage(img, w * k, h * k);
        }
        ctx.drawImage(img, -w / 2, -h / 2, w, h);
        if (big && !prev) ctx.imageSmoothingEnabled = false;
      }
      else { ctx.fillStyle = '#ff8a3d'; ctx.fillRect(-w / 2, -h / 2, w, h); }
      if (s.tint) {
        ctx.globalCompositeOperation = 'source-atop';
        ctx.globalAlpha = 0.65 * alpha;
        ctx.fillStyle = s.tint;
        ctx.fillRect(-w / 2, -h / 2, w, h);
      }
      break;
    }
    case 'tiled': {
      if (img && img.width) {
        // tileW: tamanho do bloco no jogo (a imagem pode ter mais detalhe que isso)
        const sc = (props.tileScale || 1) * (props.tileW ? props.tileW / img.width : 1);
        let pat = patternCache.get(img);
        if (!pat) { pat = ctx.createPattern(img, 'repeat'); patternCache.set(img, pat); }
        ctx.save();
        ctx.translate(-w / 2, -h / 2);
        ctx.scale(sc, sc);
        ctx.fillStyle = pat;
        ctx.fillRect(0, 0, w / sc, h / sc);
        ctx.restore();
      } else { ctx.fillStyle = '#8b5a2b'; ctx.fillRect(-w / 2, -h / 2, w, h); }
      break;
    }
    case 'shape': {
      const color = s.tint || props.color || '#4ade80';
      ctx.fillStyle = color;
      if (props.shape === 'circle') {
        ctx.beginPath(); ctx.ellipse(0, 0, Math.abs(w) / 2, Math.abs(h) / 2, 0, 0, Math.PI * 2); ctx.fill();
        if (props.stroke) { ctx.lineWidth = props.strokeW || 2; ctx.strokeStyle = props.stroke; ctx.stroke(); }
      } else {
        roundRect(ctx, -w / 2, -h / 2, w, h, props.radius != null ? Math.min(props.radius, Math.abs(w) / 2, Math.abs(h) / 2) : props.shape === 'round' ? Math.min(w, h) * 0.25 : 0);
        ctx.fill();
        if (props.stroke) { ctx.lineWidth = props.strokeW || 2; ctx.strokeStyle = props.stroke; ctx.stroke(); }
      }
      break;
    }
    case 'text': {
      const text = s.text ?? props.text ?? '';
      const size = props.size || 16;
      const color = s.tint || props.color || '#ffffff';
      const align = props.align || 'center';
      const ax = align === 'left' ? -w / 2 : align === 'right' ? w / 2 : 0;
      if ((props.font || 'pixel') === 'pixel') {
        const scale = Math.max(1, Math.round(size / 8));
        const m = measurePixelText(text, scale);
        drawPixelText(ctx, text, ax, -m.h / 2 + scale, { color, scale, align, outline: props.outline || null, shadow: props.shadow ? '#00000088' : null });
      } else {
        ctx.font = textFont(props, size);
        ctx.textAlign = align;
        ctx.textBaseline = 'middle';
        const lines = String(text).split('\n');
        const lh = size * 1.2;
        lines.forEach((ln, i) => {
          const y = (i - (lines.length - 1) / 2) * lh;
          if (props.outline) { ctx.lineWidth = Math.max(2, size / 6); ctx.strokeStyle = props.outline; ctx.lineJoin = 'round'; ctx.strokeText(ln, ax, y); }
          else if (props.shadow) { ctx.fillStyle = '#00000088'; ctx.fillText(ln, ax + size / 12, y + size / 12); }
          ctx.fillStyle = color;
          ctx.fillText(ln, ax, y);
        });
      }
      break;
    }
    case 'bar': {
      if (props.style === 'hearts') {
        const max = Math.max(1, Math.min(20, Math.round(s.max ?? 3)));
        const val = s.value ?? max;
        const hs = Math.min(h, w / max);
        for (let i = 0; i < max; i++) {
          const cx = -w / 2 + hs * (i + 0.5), full = val >= i + 1, half = !full && val > i;
          drawHeart(ctx, cx, 0, hs * 0.86, full ? (s.tint || props.color || '#ff4d6d') : half ? shade(props.color || '#ff4d6d', -0.35) : (props.bg || '#00000066'), props.borderColor || '#ffffff');
        }
        break;
      }
      const ratio = Math.max(0, Math.min(1, s.ratio ?? 0.7));
      const r = props.rounded === false ? 0 : Math.min(h / 2, 6);
      ctx.fillStyle = props.bg || '#00000088';
      roundRect(ctx, -w / 2, -h / 2, w, h, r); ctx.fill();
      if (ratio > 0) {
        ctx.save();
        roundRect(ctx, -w / 2, -h / 2, w, h, r); ctx.clip();
        ctx.fillStyle = s.tint || props.color || '#ff4d6d';
        ctx.fillRect(-w / 2, -h / 2, w * ratio, h);
        ctx.fillStyle = 'rgba(255,255,255,0.25)';
        ctx.fillRect(-w / 2, -h / 2, w * ratio, h * 0.35);
        ctx.restore();
      }
      if (props.border !== false) {
        ctx.lineWidth = 2; ctx.strokeStyle = props.borderColor || '#ffffff';
        roundRect(ctx, -w / 2, -h / 2, w, h, r); ctx.stroke();
      }
      break;
    }
    case 'joystick': {
      const R = Math.min(w, h) / 2;
      const color = props.color || '#ffffff';
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.fill();
      ctx.lineWidth = Math.max(2, R * 0.06);
      ctx.strokeStyle = color; ctx.globalAlpha *= 0.55;
      ctx.beginPath(); ctx.arc(0, 0, R - ctx.lineWidth, 0, Math.PI * 2); ctx.stroke();
      // marcas de direção
      ctx.fillStyle = color;
      for (let i = 0; i < 4; i++) {
        ctx.save(); ctx.rotate((i * Math.PI) / 2);
        ctx.beginPath(); ctx.moveTo(0, -R * 0.86); ctx.lineTo(R * 0.09, -R * 0.74); ctx.lineTo(-R * 0.09, -R * 0.74); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
      ctx.globalAlpha = alpha * (s.pressed ? 0.95 : 0.8);
      const kx = (s.knobX || 0) * R * 0.55, ky = (s.knobY || 0) * R * 0.55;
      const kr = R * 0.42;
      const grd = ctx.createRadialGradient(kx - kr * 0.3, ky - kr * 0.3, kr * 0.1, kx, ky, kr);
      grd.addColorStop(0, '#ffffff');
      grd.addColorStop(1, color === '#ffffff' ? '#c9ced6' : color);
      ctx.fillStyle = grd;
      ctx.beginPath(); ctx.arc(kx, ky, kr, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = alpha * 0.35;
      ctx.lineWidth = 2; ctx.strokeStyle = '#000';
      ctx.beginPath(); ctx.arc(kx, ky, kr, 0, Math.PI * 2); ctx.stroke();
      break;
    }
    case 'button': {
      const R = Math.min(w, h) / 2;
      const color = props.color || '#ff8a3d';
      const pressed = !!s.pressed;
      const sc = pressed ? 0.92 : 1;
      ctx.scale(sc, sc);
      ctx.globalAlpha *= pressed ? 0.95 : 0.8;
      if (props.square) roundRect(ctx, -w / 2, -h / 2, w, h, Math.min(w, h) * 0.25);
      else { ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); }
      ctx.fillStyle = pressed ? shade(color, -0.25) : color;
      ctx.fill();
      ctx.lineWidth = Math.max(2, R * 0.08);
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.stroke();
      // brilho
      ctx.save();
      ctx.globalAlpha *= 0.25;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.ellipse(0, -R * 0.45, R * 0.6, R * 0.28, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      const icon = props.icon || 'none';
      const label = props.label ?? '';
      if (icon !== 'none') drawIcon(ctx, icon, label ? R * 0.8 : R, '#ffffff');
      if (label) {
        ctx.fillStyle = '#ffffff';
        ctx.font = `bold ${Math.round(R * (icon !== 'none' ? 0.36 : 0.62))}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, 0, icon !== 'none' ? R * 0.52 : 0);
      }
      break;
    }
    default: break;
  }
  ctx.restore();
}

function drawHeart(ctx, cx, cy, size, fill, stroke) {
  const u = size / 12;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.beginPath();
  ctx.moveTo(0, 4.5 * u);
  ctx.bezierCurveTo(-6.5 * u, 0, -6 * u, -6 * u, -2.7 * u, -5.2 * u);
  ctx.bezierCurveTo(-1.3 * u, -4.9 * u, 0, -3.8 * u, 0, -2.8 * u);
  ctx.bezierCurveTo(0, -3.8 * u, 1.3 * u, -4.9 * u, 2.7 * u, -5.2 * u);
  ctx.bezierCurveTo(6 * u, -6 * u, 6.5 * u, 0, 0, 4.5 * u);
  ctx.closePath();
  ctx.fillStyle = fill; ctx.fill();
  ctx.lineWidth = Math.max(1.5, u * 1.2); ctx.strokeStyle = stroke; ctx.stroke();
  ctx.restore();
}

export function shade(hex, amt) {
  let h = String(hex).replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h.slice(0, 6), 16) || 0;
  const f = (v) => Math.max(0, Math.min(255, Math.round(amt < 0 ? v * (1 + amt) : v + (255 - v) * amt)));
  const r = f((n >> 16) & 255), g = f((n >> 8) & 255), b = f(n & 255);
  return '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('');
}

/** Fundo da cena: cor + imagem (cobrir / repetir / parallax). */
/** Fundo em camadas: céu esticado, sol UMA vez parado na tela, camada que emenda. */
export function drawLayered(ctx, bg, L, camLeft, visW, visH, time, sunOnce) {
  const k = visH / L.ceu.height;
  const sw = L.ceu.width * k;
  for (let x = 0; x < visW; x += sw) ctx.drawImage(L.ceu, x, 0, sw + 0.5, visH);
  // sol / lua: na posição da primeira tela, sem repetir (sunOnce: só desenha se a "tela" for a primeira)
  if (L.sol && L.sol.width && (sunOnce == null || sunOnce)) ctx.drawImage(L.sol, 0, 0, L.sol.width * k, visH);
  if (L.camada && L.camada.width) {
    const par = L.par ?? (bg.mode === 'parallax' ? (bg.parallax ?? 0.4) : 0.4);
    const dw = L.camada.width * k;
    const ox = -((camLeft * par + (time || 0) * (bg.scrollX || 0)) % dw + dw) % dw;
    for (let x = ox; x < visW; x += dw) ctx.drawImage(L.camada, x, 0, dw + 0.5, visH);
  }
}

export function drawBackground(ctx, scene, img, camLeft, camTop, visW, visH, time, layers = null) {
  ctx.fillStyle = scene.bgColor || '#000000';
  ctx.fillRect(0, 0, visW, visH);
  if (!img || !img.width) return;
  const bg = scene.background || {};
  const mode = bg.mode || 'cover';
  if (layers && layers.ceu && mode !== 'tile') { drawLayered(ctx, bg, layers, camLeft, visW, visH, time, layers.sunOnce); return; }
  if (mode === 'cover') {
    const sc = Math.max(visW / img.width, visH / img.height);
    const dw = img.width * sc, dh = img.height * sc;
    const k = ctxScale(ctx);
    ctx.drawImage(fitImage(img, dw * k, dh * k), (visW - dw) / 2, (visH - dh) / 2, dw, dh);
  } else {
    // parallax: escala para cobrir a altura e repete na horizontal
    const par = bg.parallax ?? 0.2;
    const sc = mode === 'tile' ? (bg.tileScale || 1) : visH / img.height;
    const dw = img.width * sc, dh = img.height * sc;
    const t = time || 0;
    const k = ctxScale(ctx);
    const im2 = fitImage(img, dw * k, dh * k);
    const ox = -((camLeft * par + t * (bg.scrollX || 0)) % dw + dw) % dw;
    const oy = mode === 'tile' ? -((camTop * par + t * (bg.scrollY || 0)) % dh + dh) % dh : 0;
    for (let y = oy; y < visH; y += dh) {
      for (let x = ox; x < visW; x += dw) ctx.drawImage(im2, x, y, dw + 0.5, dh + 0.5);
      if (mode !== 'tile') break;
    }
  }
}
