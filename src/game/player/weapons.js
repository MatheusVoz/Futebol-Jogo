// =============================================================================
// player/weapons.js — Visual do SOCO do Tico (único ataque principal).
//   O braço curto + luvinha de pelúcia ficam no sprite 'tico' (anims attack*);
//   aqui ficam: geometria do golpe, arco branco de impacto até o alcance real,
//   linhas de velocidade, estrelas "pow" dos acertos e o glifo do botão de ataque
//   de toque (ctl_punch). (O arco/troca de arma foi removido a pedido do jogador.)
// =============================================================================
import { defineImage, getImage } from '../../engine/sprites.js';

// ------------------------------------------------------------------ pixel art
// glifo do botão de ataque com Soco: luva grande creme com polegar e punho amarelo
defineImage('ctl_punch', 22, 22, (pc) => {
  const CW = '#fff4dc', CS = '#d9bf8f', IN = '#1b1030';
  pc.hline(0, 7, 3, CW); pc.hline(1, 11, 2, CW); pc.hline(0, 15, 3, CW);   // linhas de velocidade
  pc.rect(4, 6, 5, 11, '#ffd23f'); pc.vline(4, 6, 11, '#fff0a0'); pc.vline(8, 6, 11, '#e0a020');
  for (let y = 8; y < 16; y += 3) pc.px(6, y, '#a0701a');                    // pesponto do punho
  pc.ellipse(14, 11, 7, 7, CW);
  pc.ellipse(15.5, 12.5, 5.5, 5.5, CS);
  pc.ellipse(13.5, 10, 5.5, 5.5, CW);
  pc.ellipse(12, 15, 4.2, 2.4, CW);                                          // polegar
  for (let x = 8; x <= 16; x++) { const u = (x - 12) / 4.4; pc.px(x, Math.round(14.6 - 2.6 * Math.sqrt(Math.max(0, 1 - u * u))), IN); }
  pc.px(16, 14, IN); pc.px(16, 15, CS);
  pc.px(12, 6, '#ffffff'); pc.px(11, 7, '#ffffff'); pc.px(13, 6, '#ffffff');
  pc.outline(IN);
});

// glifo do botão de TIRO das montarias (tartaruga/avião/tapete): três projéteis em fila
defineImage('ctl_shoot', 22, 22, (pc) => {
  const CW = '#fff4dc', CS = '#d9bf8f';
  pc.hline(0, 6, 4, CW); pc.hline(1, 11, 3, CW); pc.hline(0, 16, 4, CW);   // rastro
  pc.circle(7.5, 11, 2.2, CS); pc.circle(12.5, 11, 2.8, CS); pc.circle(12, 10.5, 2.2, CW);
  pc.poly([[15, 6], [21, 11], [15, 16], [16.5, 11]], CW);                     // ponta de flecha →
  pc.px(11, 9, '#ffffff');
  pc.outline('#1b1030');
});

// estrela "pow" (8 pontas) — grande e pequena
function powImg(name, size, ro, ri) {
  defineImage(name, size, size, (pc) => {
    const c = (size - 1) / 2, pts = [], pts2 = [];
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 - Math.PI / 2 + 0.2, r = i % 2 ? ri : ro;
      pts.push([c + Math.cos(a) * r, c + Math.sin(a) * r]);
      pts2.push([c + Math.cos(a) * r * 0.55, c + Math.sin(a) * r * 0.55]);
    }
    pc.poly(pts, '#ffd23f');
    pc.poly(pts2, '#fffbe0');
    pc.px(Math.round(c), Math.round(c), '#ffffff');
    pc.outline('#7a3a10');
  });
}
powImg('fx_pow', 17, 7.6, 3.6);
powImg('fx_pow_s', 11, 4.6, 2.2);

// ------------------------------------------------------------------ desenho
const R0 = Math.round;

/** Fração de extensão do soco (0..1) a partir do tempo decorrido. */
function punchExtent(el, total) {
  if (el < 0.045) return el / 0.045;
  if (el < 0.13) return 1;
  return Math.max(0, 1 - (el - 0.13) / Math.max(0.05, total - 0.13));
}

/** Geometria do soco atual (ombro, direção, ponta da luva). */
export function punchGeom(p) {
  const kind = p.attackKind;
  if (!(p.attackT > 0) || !kind || kind === 'needle') return null;
  const total = p.attackTotal || 0.22;
  const el = total - p.attackT;
  const k = punchExtent(el, total);
  const f = p.facing;
  let sx, sy, dx = 0, dy = 0, reach;
  if (kind === 'up') { sx = p.cx + f * 2; sy = p.y + 4; dy = -1; reach = 16; }
  else if (kind === 'down') { sx = p.cx + f * 2; sy = p.bottom - 6; dy = 1; reach = 14; }
  else {
    const big = kind === 'side3';
    sx = p.cx + f * 4; sy = p.bottom - (kind === 'side2' ? 12 : 10); dx = f; reach = big ? 24 : 20;
  }
  const L = R0(reach * k);
  return { kind, el, total, k, sx: R0(sx), sy: R0(sy), dx, dy, L, ex: R0(sx + dx * L), ey: R0(sy + dy * L) };
}

/**
 * Efeitos do soco (coordenadas de MUNDO). O braço curto + luvinha fazem parte do
 * próprio sprite do Tico (anims attack*); aqui só desenhamos o alcance: um arco
 * branco ("swoosh") que corre até o fim da caixa de acerto + 2–3 linhas de velocidade.
 */
export function drawPunch(ctx, p) {
  const g = punchGeom(p);
  if (!g) return;
  const box = p.attackBox?.();
  const { dx, dy, el } = g;
  const a0 = ctx.globalAlpha;
  const big = g.kind === 'side3';
  // ponto de partida: logo à frente da luvinha (≈ 10 px do corpo)
  const ox = dx ? R0(p.cx + dx * 14) : R0(p.cx + p.facing * 3);
  const oy = dy < 0 ? R0(p.y - 4) : dy > 0 ? R0(p.bottom + 4) : R0(p.bottom - (g.kind === 'side2' ? 14 : 12));
  // linhas de velocidade (2–3) logo no início do golpe
  if (el < 0.12) {
    ctx.globalAlpha = a0 * (1 - el / 0.12) * 0.9;
    ctx.fillStyle = '#ffffff';
    const n = big ? 3 : 2;
    for (let i = 0; i < n; i++) {
      const off = (i - (n - 1) / 2) * 5, len = 7 + (i % 2) * 3;
      const lead = R0(el * 120);
      if (dx) ctx.fillRect(dx > 0 ? ox - 4 + lead : ox + 4 - lead - len, oy + R0(off), len, 1);
      else ctx.fillRect(ox + R0(off), dy < 0 ? oy + 4 - lead - len : oy - 4 + lead, 1, len);
    }
  }
  // arco de impacto ")" correndo até o alcance real
  if (box && el >= 0.03 && el <= 0.17) {
    const t = (el - 0.03) / 0.14;
    ctx.globalAlpha = a0 * (1 - t * 0.8);
    const half = R0((big ? 10 : 7) - t * 2);
    const bend = big ? 4 : 3;
    const cols = big ? ['#fff0a0', '#ffffff'] : ['#ffffff', '#d8f8ff'];
    if (dx) {
      const far = dx > 0 ? box.x + box.w - 3 : box.x + 3;
      const cx = R0(ox + (far - ox) * t);
      for (let j = -half; j <= half; j++) {
        const off = R0((1 - (j * j) / (half * half)) * bend);
        ctx.fillStyle = cols[0]; ctx.fillRect(cx + dx * off, oy + j, 1, 1);
        if (Math.abs(j) < half - 1) { ctx.fillStyle = cols[1]; ctx.fillRect(cx + dx * (off - 1), oy + j, 1, 1); }
      }
    } else {
      const far = dy < 0 ? box.y + 3 : box.y + box.h - 3;
      const cy = R0(oy + (far - oy) * t);
      for (let j = -half; j <= half; j++) {
        const off = R0((1 - (j * j) / (half * half)) * bend);
        ctx.fillStyle = cols[0]; ctx.fillRect(ox + j, cy + dy * off, 1, 1);
        if (Math.abs(j) < half - 1) { ctx.fillStyle = cols[1]; ctx.fillRect(ox + j, cy + dy * (off - 1), 1, 1); }
      }
    }
  }
  ctx.globalAlpha = a0;
}

/** Estrelas "pow" dos acertos (lista em p.pows: {x,y,t,big}). */
export function drawPows(ctx, pows) {
  for (const w of pows) {
    const life = w.big ? 0.26 : 0.2;
    const k = w.t / life;
    if (k >= 1) continue;
    const name = k < 0.25 ? 'fx_pow_s' : w.big || k < 0.6 ? 'fx_pow' : 'fx_pow_s';
    const im = getImage(name);
    if (!im) continue;
    const a0 = ctx.globalAlpha;
    ctx.globalAlpha = a0 * (k > 0.6 ? 1 - (k - 0.6) / 0.4 : 1);
    ctx.drawImage(im, R0(w.x - im.width / 2), R0(w.y - im.height / 2));
    // raiozinhos
    if (k > 0.2 && k < 0.8) {
      ctx.fillStyle = '#ffffff';
      const r = R0(im.width / 2 + 2 + k * 4);
      ctx.fillRect(R0(w.x) - r, R0(w.y), 2, 1); ctx.fillRect(R0(w.x) + r - 1, R0(w.y), 2, 1);
      ctx.fillRect(R0(w.x), R0(w.y) - r, 1, 2); ctx.fillRect(R0(w.x), R0(w.y) + r - 1, 1, 2);
    }
    ctx.globalAlpha = a0;
  }
}
