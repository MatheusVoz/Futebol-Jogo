// =============================================================================
// cutscenes/ending.js — REVELAÇÃO, ESCOLHA FINAL, OS DOIS FINAIS e o PÓS-CRÉDITOS
//
//   'ending_choice' (dentro da fase w5_6, quando o Costureiro chega a 0 PV): tarjas, a câmera
//       fecha, o Costureiro cai de joelhos (o sprite do chefe dá lugar ao boneco articulado
//       de cutscene), o Tico se aproxima, duas falas, o fio dourado do Tico toca o rasgo do
//       peito dele → clarão branco → cena própria 'ending_heart'. Marca o jogo como zerado.
//   'ending_heart' (palco 'coracao' — o Coração do Avesso): MEMÓRIA 1 (1968: a pequena
//       Celeste corre na tempestade atrás do Fiapo levado pelo vento até um rasgo no céu);
//       MEMÓRIA 2 (o Fiapo sozinho no Avesso, as estações passando, o escuro o cobrindo até
//       virar o Costureiro); revelação; ESCOLHA (pular a cena leva até a escolha, nunca a
//       decide sozinho). Costurar: pontos dourados fecham o rasgo, MEMÓRIA 3 (a Vó velhinha
//       costurando o Tico: "Eu nunca te esqueci, Fiapo."), lágrimas de fio, ele encolhe e
//       vira o bonequinho Fiapo; a costura do céu se fecha em luz. Cortar: o fio estala e
//       ele se desfaz em pó de baixo para cima ("...Celeste..."); a costura se fecha com
//       violência.
//   'ending_mend' (palco 'quarto_manha' = o MESMO quarto da abertura, agora de manhã):
//       queda pelo túnel dourado de mãos dadas; a tempestade passou; a Lia dorme na MESMA pose
//       da abertura; o Fiapo aos pés da cama; o sol chega no rosto dela; ela acorda, senta,
//       abraça o Tico, acha o boneco; a mãe na porta reconhece o boneco da avó; abraço;
//       o Tico pisca para a câmera; a luz sobe até o retrato da Vó; legenda final.
//   'ending_cut' (mesmo quarto, manhã cinzenta e garoa): o Tico caído no tapete com as
//       costuras cinzentas; a Lia acorda, procura, a mãozinha o resgata do chão; abraço;
//       um único fio dourado escapa pela janela. Agridoce.
//   'ending_post' (depois dos créditos — a cena empilha os créditos e espera eles fecharem):
//       noite; costurar: as costuras do Tico e do Fiapo brilham dourado e se ligam por um fio;
//       cortar: um brilho dourado passa pela janela e o olho do Tico cintila. "Fim."
// =============================================================================
import { registerCutscene, makeScene } from '../registry.js';
import { registerStage } from './director.js';
import { drawSprite, animFrame, getSprite } from '../../engine/sprites.js';
import { createCanvas, PixelCanvas } from '../../engine/pixel.js';
import { save } from '../../engine/save.js';
import { game } from '../../engine/game.js';
import { Ease, mixColor, hash2, clamp, lerp } from '../../engine/util.js';
import font from '../../engine/font.js';
import { drawGlow, drawThreadLine } from '../art/vfx.js';
import {
  tws, spawnTask, ticoActor, drawCostureiro, costureiroHead, drawThreadVortex, vignette,
  ROOMK, roomCanvas, quiltCanvas, light, lightmap, drawCurtains,
} from './opening.js';

const RN = Math.round;
const TAU = Math.PI * 2;
const GOLD = '#ffd23f', GOLD_L = '#fff3a0', THREAD = '#a855ff';
const { GX, GY, GW, GH, LX, LY, TB, TF, QX0, QY0 } = ROOMK;

// ============================================================ fluxo / save
function markCleared(ending) {
  const P = save.data.progress;
  P.gameCleared = true;
  if (ending) P.ending = ending;
  P.levels.w5_6 = { ...(P.levels.w5_6 || {}), done: true };
  save.commit();
}
function goCut(id, opts, transition = 'none') {
  const s = makeScene('cutscene', id, opts);
  if (s) game.scenes.go(s, {}, { transition, time: 0.8 });
}
function toTitle() { const t = makeScene('title'); if (t) game.scenes.go(t, {}, { transition: 'fade', time: 1.2 }); }
function goEnding(which) {
  which = which === 'cut' ? 'cut' : 'mend';
  goCut(which === 'cut' ? 'ending_cut' : 'ending_mend', { next: () => goCut('ending_post', { params: { ending: which }, next: toTitle }, 'fade') });
}

// ============================================================ Tico cinzento (final "cortar")
let GREY = null;
/** Cópia dessaturada do atlas do Tico (feita UMA vez). */
function greyAtlas() {
  if (GREY) return GREY;
  const s = getSprite('tico');
  if (!s) return null;
  const c = createCanvas(s.atlas.width, s.atlas.height), g = c.getContext('2d');
  g.drawImage(s.atlas, 0, 0);
  try {
    const im = g.getImageData(0, 0, c.width, c.height), d = im.data;
    for (let i = 0; i < d.length; i += 4) {
      if (!d[i + 3]) continue;
      const l = d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11;
      d[i] = l * 0.86 + d[i] * 0.06 + 10; d[i + 1] = l * 0.86 + d[i + 1] * 0.06 + 10; d[i + 2] = l * 0.86 + d[i + 2] * 0.06 + 20;
    }
    g.putImageData(im, 0, 0);
  } catch (e) { /* canvas protegido: fica colorido */ }
  return (GREY = { s, c });
}
/** Desenha o Tico (anim/quadro) com o atlas cinzento; x,y = pés. */
function drawGreyTico(ctx, anim, frame, x, y, o = {}) {
  const G = greyAtlas();
  if (!G) return;
  const s = G.s, row = s.rows[anim];
  if (row === undefined) return;
  frame = Math.max(0, Math.min(s.anims[anim].frames - 1, frame | 0));
  ctx.save();
  ctx.translate(RN(x), RN(y - 16));
  if (o.rot) ctx.rotate(o.rot);
  if (o.flip) ctx.scale(-1, 1);
  ctx.drawImage(G.c, frame * s.w, row * s.h, s.w, s.h, -s.ox, 16 - s.oy, s.w, s.h);
  ctx.restore();
}
/** Ator do Tico que sabe ficar cinzento (a.grey 0..1 mistura colorido → cinza). */
function toyTico(cs, o = {}) {
  const a = ticoActor(cs, o);
  const base = a.draw;
  a.grey = o.grey || 0; a.glint = 0;
  a.draw = (ctx, act, t) => {
    if (act.grey < 1) base(ctx, act, t);
    if (act.grey > 0) {
      const fr = act.frame != null ? act.frame : animFrame('tico', act.anim, act.t);
      ctx.save(); ctx.globalAlpha *= act.grey;
      drawGreyTico(ctx, act.anim, fr, act.x, act.y, { flip: act.flip, rot: act.rot });
      ctx.restore();
    }
    if (act.glint > 0.01) {   // brilho dourado no olho / nas costuras
      const ex = act.x + (act.eyeX ?? 15) * (act.flip ? -1 : 1), ey = act.y + (act.eyeY ?? -32);
      drawGlow(ctx, ex, ey, 9, GOLD, act.glint);
      ctx.globalAlpha *= Math.min(1, act.glint);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(RN(ex), RN(ey) - 2, 1, 5); ctx.fillRect(RN(ex) - 2, RN(ey), 5, 1);
    }
  };
  return a;
}

// ============================================================ o Costureiro ajoelhado
/**
 * C = parâmetros do drawCostureiro (x,y = cintura) + floor (y do chão), stitched 0..6 (pontos
 * dourados no rasgo), leak 0..1, dissolve 0..1 (vira pó de baixo p/ cima), tears 0..1.
 */
function drawKneeling(ctx, C, t) {
  if (!(C.vis > 0.01)) return;
  const s = C.scale || 1, fx = C.x, fy = C.floor ?? C.y + 22 * s;
  ctx.save();
  if (C.dissolve > 0) {   // recorta: só o que está ACIMA da linha de pó
    const top = C.y - 100 * s, cut = lerp(fy + 2, top, C.dissolve);
    ctx.beginPath(); ctx.rect(fx - 200, top - 60, 400, cut - top + 60); ctx.clip();
  }
  ctx.globalAlpha *= C.vis;
  // pernas dobradas / manto esfarrapado no chão
  const P0 = '#1e1630', P1 = '#2c2648', P2 = '#3e3660';
  ctx.fillStyle = '#0c0816';
  ctx.beginPath(); ctx.ellipse(fx, fy - 1, 30 * s, 5 * s, 0, 0, TAU); ctx.fill();
  for (let i = 0; i < 9; i++) {
    const u = i / 8, x0 = fx - 26 * s + u * 50 * s, h = (10 + 6 * Math.sin(i * 1.7)) * s;
    ctx.fillStyle = '#0c0816'; ctx.fillRect(RN(x0) - 1, RN(fy - h) - 1, RN(7 * s) + 2, RN(h) + 1);
    ctx.fillStyle = i % 3 === 0 ? P2 : i % 3 === 1 ? P1 : P0; ctx.fillRect(RN(x0), RN(fy - h), RN(7 * s), RN(h));
  }
  const my = (C.y + fy) / 2 + 1, ry = Math.max(3, (fy - C.y) / 2 + 2);
  ctx.fillStyle = '#0c0816'; ctx.beginPath(); ctx.ellipse(fx + 2 * s, my, 21 * s, ry + 1, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = P1; ctx.beginPath(); ctx.ellipse(fx + 2 * s, my, 20 * s, ry, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = P2; ctx.beginPath(); ctx.ellipse(fx - 6 * s, my - ry * 0.3, 9 * s, ry * 0.5, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#8a78b0'; for (let x = -14; x < 18; x += 3) ctx.fillRect(RN(fx + x * s), RN(my + ry * 0.4), 1, 1);
  const D = { ...C, leak: C.leak ?? 1 };
  drawCostureiro(ctx, D, t);
  C.eyes = D.eyes; C.face = D.face; C.hand = D.hand;
  ctx.restore();
}
/** Costureiro com retorno de âncoras (eyes/face/chest) para efeitos. */
function costActor(cs, C, z = 6) {
  return cs.actor({ x: C.x, y: C.y, z, draw: (ctx) => {
    const R = { ...C };
    drawKneeling(ctx, R, cs.time);
    C.eyes = R.eyes; C.face = R.face;
    const s = C.scale || 1, ca = Math.cos(C.lean), sa = Math.sin(C.lean);
    const W = (dx, dy) => [C.x + (dx * ca - dy * sa) * s, C.y + (dx * sa + dy * ca) * s];
    C.chest = W(1, -33);
    if (!(C.vis > 0.01)) return;
    // pontos dourados fechando o rasgo do peito
    if (C.stitched > 0) {
      ctx.save(); ctx.globalAlpha *= C.vis;
      const n = Math.min(6, C.stitched);
      for (let i = 0; i < Math.ceil(n); i++) {
        const k = Math.min(1, n - i), y = -41 + i * 2.8;
        const a0 = W(-4, y - 1), a1 = W(4, y + 1), b0 = W(-4, y + 1), b1 = W(4, y - 1);
        ctx.globalAlpha = C.vis * k;
        for (const [p, q] of [[a0, a1], [b0, b1]]) {
          const m = 8;
          for (let j = 0; j <= m; j++) { ctx.fillStyle = j % 4 === 0 ? GOLD_L : GOLD; ctx.fillRect(RN(p[0] + (q[0] - p[0]) * j / m), RN(p[1] + (q[1] - p[1]) * j / m), 1, 1); }
        }
      }
      if (C.stitched >= 6) drawGlow(ctx, C.chest[0], C.chest[1], 14, GOLD, 0.35 + 0.1 * Math.sin(cs.time * 3));
      ctx.restore();
    }
    // lágrimas de fio dourado
    if (C.tears > 0 && C.eyes) {
      ctx.save();
      for (const [ex, ey] of C.eyes) for (let i = 0; i < 3; i++) {
        const u = (cs.time * 0.7 + i / 3) % 1;
        ctx.globalAlpha = C.tears * C.vis * (1 - u);
        ctx.fillStyle = i % 2 ? GOLD : GOLD_L;
        ctx.fillRect(RN(ex), RN(ey + 2 + u * 26 * s), 1, 2);
      }
      ctx.restore();
    }
  } });
}

// ============================================================ PALCO: Coração do Avesso (chão y=40)
const HX0 = -420, HY0 = -300, HW = 840, HH = 460;
let HEART = null;
function bakeHeart() {
  const pc = new PixelCanvas(HW, HH);
  pc.translate(-HX0, -HY0);
  const sky = ['#12061a', '#1a0824', '#22092c', '#2c0c36', '#3a1040', '#4a1448', '#5a1a4e'];
  for (let y = HY0; y < 40; y++) {
    const u = clamp((y - HY0) / (340 - 0), 0, 1) * (sky.length - 1);
    for (let x = HX0; x < HX0 + HW; x++) {
      const i = Math.floor(u), f = u - i;
      const c = sky[Math.min(sky.length - 1, i + (hash2(x, y, 4) < f ? 1 : 0))];
      pc.px(x, y, c);
    }
  }
  // retalhos flutuando ao longe
  for (let i = 0; i < 26; i++) {
    const x = HX0 + 20 + hash2(i, 1, 7) * (HW - 40), y = HY0 + 30 + hash2(i, 2, 7) * 280, w = 8 + RN(hash2(i, 3, 7) * 14);
    const c = ['#3a1446', '#46184e', '#2e1040', '#5a2050'][i % 4];
    pc.rect(RN(x), RN(y), w, w, c);
    for (let k = 0; k < w; k += 3) { pc.px(RN(x) + k, RN(y), '#7a3a7a'); pc.px(RN(x), RN(y) + k, '#7a3a7a'); }
  }
  // fios gigantes ao longe (curvas douradas apagadas)
  for (let k = 0; k < 5; k++) pc.curve(HX0, -220 + k * 40, 0, -60 - k * 30 + (k % 2) * 80, HX0 + HW, -240 + k * 50, k % 2 ? '#6a3a3a' : '#5a3048', 0);
  // ruínas: carretéis e agulhas gigantes em silhueta
  for (const [x, h] of [[-330, 120], [-250, 70], [230, 90], [320, 140]]) {
    pc.rect(x - 14, 40 - h, 28, h, '#1c0a24'); pc.ellipse(x, 40 - h, 20, 5, '#24102e'); pc.ellipse(x, 40 - h * 0.5, 20, 5, '#24102e');
    for (let y = 40 - h + 6; y < 40 - h * 0.5 - 4; y += 3) pc.hline(x - 13, y, 26, '#3a1a3a');
  }
  pc.thickLine(-180, 40, -120, -150, 2.5, '#1c0a24'); pc.ellipse(-120, -152, 3, 5, '#1c0a24');
  pc.thickLine(160, 40, 120, -120, 2.5, '#1c0a24');
  // chão de colcha (retalhos magenta com pontos dourados)
  const tiles = ['#5a1a4a', '#6a2058', '#4a1440', '#7a2a5e', '#562050'];
  for (let y = 40; y < HY0 + HH; y++) for (let x = HX0; x < HX0 + HW; x++) {
    const row = Math.floor((y - 40) / 12), col = Math.floor((x - HX0 + row * 9) / 26);
    let c = tiles[(row * 3 + col * 7 + 40) % tiles.length];
    if (y === 40) c = '#c0508a'; else if (y === 41) c = '#9a3a72';
    else if ((y - 40) % 12 === 0 || (x - HX0 + row * 9) % 26 === 0) c = ((x + y) & 1) ? '#ffd23f' : '#3a0c30';
    pc.px(x, y, c);
  }
  pc.flush();
  return pc.canvas;
}
function drawSeam(ctx, S, t) {
  // a costura entre os mundos, no alto: um rasgo comprido costurado com fio dourado
  const k = S.seam ?? 1, open = S.seamOpen ?? 0.4;
  if (k <= 0.01) return;
  const y0 = -105, x0 = -260, x1 = 300;
  ctx.save(); ctx.globalAlpha *= k;
  for (let x = x0; x <= x1; x += 2) {
    const u = (x - x0) / (x1 - x0), hw = Math.sin(u * Math.PI) * 9 * open, y = y0 + Math.sin(u * 5 + t * 0.6) * 3;
    if (hw >= 1) { ctx.fillStyle = S.seamColor || '#fff2c0'; ctx.fillRect(x, RN(y - hw), 2, RN(hw * 2)); }
    ctx.fillStyle = '#ffd23f';
    if ((x >> 1) % 5 === 0) { ctx.fillRect(x, RN(y - hw - 3), 1, 3); ctx.fillRect(x, RN(y + hw), 1, 3); }
  }
  drawGlow(ctx, 20, y0, Math.min(160, 80 * open + 20), S.seamColor || '#ffe9a0', 0.25 * k);
  ctx.restore();
}
registerStage('coracao', (ctx, cs) => {
  const S = cs.S;
  if (!S) return;
  const t = cs.time;
  ctx.drawImage(HEART || (HEART = bakeHeart()), HX0, HY0);
  drawSeam(ctx, S, t);
  // fios dourados vivos balançando
  for (let i = 0; i < 3; i++) drawThreadLine(ctx, -360 + i * 40, -40 - i * 60, 380, -120 + i * 70, t * 0.6 + i, i === 1 ? '#c060ff' : GOLD, { sag: 30 + 10 * Math.sin(t * 0.8 + i), glow: 1, width: 1, alpha: 0.5, stitches: false });
  // brilho pulsante atrás do Costureiro (o coração do Avesso)
  if (S.heart > 0) drawGlow(ctx, S.hx ?? 40, -20, 70 + 6 * Math.sin(t * 2), S.heartColor || '#c060ff', 0.28 * S.heart);
  // fiapos subindo
  for (let i = 0; i < 26; i++) {
    const x = -300 + ((i * 97) % 640) + Math.sin(t + i) * 6, y = 40 - ((t * (10 + (i % 4) * 5) + i * 31) % 260);
    ctx.fillStyle = i % 3 ? '#ff7ac8' : GOLD; ctx.globalAlpha = 0.6; ctx.fillRect(RN(x), RN(y), 1, 2); ctx.globalAlpha = 1;
  }
});

// ============================================================ MEMÓRIAS (painel costurado na tela)
let STORM_BG = null;
function bakeStorm(w, h) {
  const pc = new PixelCanvas(w, h), gy = h - 22;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const u = y / gy;
    let c = u < 0.3 ? '#1a1838' : u < 0.6 ? '#22224a' : '#2c2e5a';
    if (hash2(x, y, 2) < ((u * 10) % 1) * 0.5) c = u < 0.3 ? '#22224a' : u < 0.6 ? '#2c2e5a' : '#363a68';
    pc.px(x, y, c);
  }
  // morros e cerca
  for (let x = 0; x < w; x++) { const top = RN(gy - 4 - 5 * Math.sin(x * 0.03) - 3 * Math.sin(x * 0.11)); pc.vline(x, top, h - top, '#1c2a2c'); pc.px(x, top, '#2e4442'); }
  for (let x = 4; x < w; x += 9) { pc.rect(x, gy - 12, 2, 12, '#3a2e2a'); pc.px(x, gy - 13, '#5a4a40'); }
  pc.hline(0, gy - 9, w, '#4a3a32'); pc.hline(0, gy - 5, w, '#4a3a32');
  // casinha com a janela acesa
  pc.rect(10, gy - 46, 52, 46, '#3a3048'); pc.rect(10, gy - 46, 4, 46, '#4a3e58');
  pc.poly([[4, gy - 44], [36, gy - 70], [68, gy - 44]], '#2a2034'); pc.hline(4, gy - 44, 65, '#4a3a50');
  pc.rect(22, gy - 36, 12, 12, '#ffd27a'); pc.rect(23, gy - 35, 10, 10, '#f0b450'); pc.vline(28, gy - 36, 12, '#5a4030'); pc.hline(22, gy - 30, 12, '#5a4030');
  pc.rect(42, gy - 24, 10, 24, '#2a1e24'); pc.px(50, gy - 12, '#c8a040');
  pc.rect(48, gy - 64, 6, 12, '#2a2034');
  pc.outline('#0c0a16');
  pc.flush();
  return pc.canvas;
}
function drawStormMem(ctx, w, h, t) {
  if (!STORM_BG || STORM_BG.width !== w || STORM_BG.height !== h) STORM_BG = bakeStorm(w, h);
  ctx.drawImage(STORM_BG, 0, 0);
  const gy = h - 22;
  // nuvens correndo
  for (let i = 0; i < 6; i++) {
    const cx = ((i * 83 + t * (14 + i * 3)) % (w + 120)) - 60, cy = 10 + (i * 13) % 34;
    ctx.fillStyle = i % 2 ? '#14142c' : '#1c1c3c';
    ctx.beginPath(); ctx.ellipse(RN(cx), cy, 34, 9, 0, 0, TAU); ctx.fill();
  }
  // o rasgo no céu que engole o boneco
  const hx = w - 46, hy = 30, k = clamp((t - 1.2) / 1.5, 0, 1) * (1 - clamp((t - 7) / 1, 0, 1));
  drawThreadVortex(ctx, hx, hy, 16, t, k, ['#5a2a8a', '#a855ff', '#e8d0ff'], 0.7);
  // árvore curvada pelo vento
  const sw = Math.sin(t * 2.4) * 3 + 4;
  ctx.fillStyle = '#1a1414'; for (let y = 0; y < 34; y++) ctx.fillRect(RN(w - 92 + (y / 34) ** 2 * sw), gy - y, 4, 1);
  ctx.fillStyle = '#16241e'; ctx.beginPath(); ctx.ellipse(RN(w - 88 + sw), gy - 40, 16, 11, 0.2, 0, TAU); ctx.fill();
  // a menina corre... e para, estendendo os braços
  const run = clamp(t / 2.6, 0, 1), cx = RN(lerp(46, w * 0.5, Ease.outQuad(run)));
  const anim = run < 1 ? 'run' : (t > 6.5 ? 'cry' : 'reach');
  drawSprite(ctx, 'cs_celeste', anim, animFrame('cs_celeste', anim, t), cx, gy - 1);
  // o Fiapo, rodopiando no vento até o rasgo
  const u = clamp((t - 0.4) / 5.6, 0, 1), e = Ease.inOutSine ? Ease.inOutSine(u) : u;
  if (u < 1) {
    const fx = lerp(cx + 26, hx, e) + Math.sin(t * 3) * 6 * (1 - u), fy = lerp(gy - 24, hy, e) + Math.sin(t * 5) * 4 * (1 - u);
    const sc = 1 - u * 0.7;
    drawSprite(ctx, 'cs_fiapo', 'fly', animFrame('cs_fiapo', 'fly', t), RN(fx), RN(fy + 12 * sc), { rotation: t * 4, scaleX: sc, scaleY: sc });
  }
  // chuva + relâmpago
  ctx.fillStyle = '#9aa6e0';
  for (let i = 0; i < 70; i++) {
    const x = ((hash2(i, 1, 3) * w * 3 - t * 60) % w + w) % w, y = (hash2(i, 2, 3) * h + t * 230) % h;
    ctx.fillRect(RN(x), RN(y), 1, 3); ctx.fillRect(RN(x) - 1, RN(y) + 3, 1, 1);
  }
  const L = Math.max(0, Math.sin(t * 2.3) - 0.93) * 12;
  if (L > 0) { ctx.globalAlpha = Math.min(0.5, L); ctx.fillStyle = '#e8ecff'; ctx.fillRect(0, 0, w, h); ctx.globalAlpha = 1; }
}
function drawWaitMem(ctx, w, h, t, dark) {
  ctx.fillStyle = '#0c0614'; ctx.fillRect(0, 0, w, h);
  const cx = RN(w * 0.5), gy = h - 26;
  // cone de luz pálida
  ctx.globalAlpha = 0.16 * (1 - dark * 0.8); ctx.fillStyle = '#c8b8ff';
  ctx.beginPath(); ctx.moveTo(cx - 6, 0); ctx.lineTo(cx + 6, 0); ctx.lineTo(cx + 34, gy + 4); ctx.lineTo(cx - 34, gy + 4); ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#1e1230'; ctx.beginPath(); ctx.ellipse(cx, gy + 2, 40, 6, 0, 0, TAU); ctx.fill();
  // estações passando: folhas, neve, flores...
  const season = Math.floor(t / 1.6) % 4, cols = [['#e07a3a', '#c8502a'], ['#ffffff', '#c8d8ff'], ['#ff9ad8', '#ffd0e8'], ['#7ac85a', '#b8f08a']][season];
  for (let i = 0; i < 18; i++) {
    const x = (i * 37 + Math.sin(t + i) * 10 + t * 6) % w, y = (t * (18 + (i % 3) * 6) + i * 23) % h;
    ctx.fillStyle = cols[i % 2]; ctx.globalAlpha = 0.8 * (1 - dark * 0.6); ctx.fillRect(RN(x), RN(y), 2, 1);
  }
  ctx.globalAlpha = 1;
  // sombras crescendo em volta
  ctx.fillStyle = '#05020a';
  for (let i = 0; i < 14; i++) {
    const a = i / 14 * TAU + Math.sin(t * 0.8 + i) * 0.2, r0 = 70 - dark * 46;
    for (let k = 0; k < 20; k++) {
      const rr = r0 + k * 4;
      ctx.fillRect(RN(cx + Math.cos(a + Math.sin(t + k * 0.3) * 0.1) * rr), RN(gy - 12 + Math.sin(a) * rr * 0.55), 4 - (k >> 3), 4 - (k >> 3));
    }
  }
  if (dark < 0.85) {
    drawSprite(ctx, 'cs_fiapo', 'sit', animFrame('cs_fiapo', 'sit', t), cx, gy + 2);
    if (dark > 0.05) {   // o escuro cobrindo o boneco
      ctx.globalAlpha = Math.min(1, dark * 1.15);
      drawSprite(ctx, 'cs_fiapo', 'sit', animFrame('cs_fiapo', 'sit', t), cx, gy + 2, { variant: '#1a1028' });
      ctx.globalAlpha = 1;
    }
  }
  if (dark > 0.7) {      // ... e dali se ergue o Costureiro
    const k = clamp((dark - 0.7) / 0.3, 0, 1), head = costureiroHead(false), sc = 1 + k;
    ctx.save(); ctx.globalAlpha = k; ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#05020a'; ctx.fillRect(RN(cx - 14 * sc), RN(gy - 30 * sc), RN(28 * sc), RN(32 * sc));
    ctx.drawImage(head, RN(cx - 15 * sc), RN(gy - 30 * sc - 36 * sc), RN(30 * sc), RN(36 * sc));
    ctx.globalAlpha = k * (0.7 + 0.3 * Math.sin(t * 6));
    for (const [ex, ey] of [[10, 22], [21.5, 23]]) drawGlow(ctx, cx - 15 * sc + ex * sc, gy - 66 * sc + ey * sc, 8, '#c070ff', k);
    ctx.restore();
  }
}
let VO_BG = null;
function bakeVoRoom(w, h) {
  const pc = new PixelCanvas(w, h), gy = h - 18;
  for (let y = 0; y < gy; y++) for (let x = 0; x < w; x++) pc.px(x, y, ((x >> 3) % 2) ? '#7a5a6a' : '#84636f');
  for (let y = 6; y < gy; y += 14) for (let x = 4 + ((y / 14) % 2) * 8; x < w; x += 16) { pc.px(x, y, '#b08aa0'); pc.px(x - 1, y + 1, '#b08aa0'); pc.px(x + 1, y + 1, '#b08aa0'); pc.px(x, y + 2, '#b08aa0'); }
  pc.rect(0, gy - 6, w, 6, '#5a3a3a'); pc.hline(0, gy - 6, w, '#8a5a50');
  for (let y = gy; y < h; y++) for (let x = 0; x < w; x++) pc.px(x, y, (y - gy) % 6 === 0 ? '#5a3424' : '#7a4a30');
  // janela de noite com lua
  pc.rect(18, 16, 40, 34, '#e8d8c0'); pc.rect(21, 19, 34, 28, '#1a2048'); pc.circle(46, 27, 4, '#fff4c8'); pc.circle(48, 26, 3.4, '#1a2048');
  pc.px(28, 24, '#ffffff'); pc.px(33, 36, '#c8d0ff'); pc.vline(38, 19, 28, '#e8d8c0'); pc.hline(21, 33, 34, '#e8d8c0');
  // abajur e mesinha com carretel dourado
  const lx = w - 52;
  pc.rect(lx - 14, gy - 26, 30, 4, '#8a5a3a'); pc.rect(lx - 12, gy - 22, 3, 22, '#6a4228'); pc.rect(lx + 11, gy - 22, 3, 22, '#6a4228');
  pc.rect(lx - 1, gy - 44, 2, 18, '#c8a070'); pc.poly([[lx - 10, gy - 44], [lx + 10, gy - 44], [lx + 6, gy - 58], [lx - 6, gy - 58]], '#f4dca8');
  pc.rect(lx + 4, gy - 32, 7, 6, '#c8903a'); pc.rect(lx + 4, gy - 30, 7, 2, '#ffd23f'); pc.hline(lx + 3, gy - 32, 9, '#8a5a2a'); pc.hline(lx + 3, gy - 27, 9, '#8a5a2a');
  // retrato da Celeste menina com o Fiapo (na parede)
  pc.rect(w * 0.5 - 8, 14, 18, 14, '#c8a040'); pc.rect(w * 0.5 - 6, 16, 14, 10, '#d8c8a8'); pc.circle(w * 0.5 - 2, 20, 2, '#a85e34'); pc.circle(w * 0.5 + 4, 21, 2, '#c8a680'); pc.px(w * 0.5 + 4, 19, '#d0603a');
  pc.outline('#2a1420');
  pc.flush();
  return pc.canvas;
}
function drawVoMem(ctx, w, h, t, S) {
  if (!VO_BG || VO_BG.width !== w || VO_BG.height !== h) VO_BG = bakeVoRoom(w, h);
  ctx.drawImage(VO_BG, 0, 0);
  const gy = h - 18;
  drawGlow(ctx, w - 52, gy - 50, 60, '#ffcf8a', 0.35 + Math.sin(t * 7) * 0.02);
  const anim = S.voAnim || 'sew';
  drawSprite(ctx, 'cs_vo', anim, animFrame('cs_vo', anim, t), RN(w * 0.46), gy + 1, { rotation: Math.sin(t * 1.6) * 0.035 });
  // fiapos dourados no ar
  for (let i = 0; i < 12; i++) {
    const x = (i * 29 + t * 4) % w, y = gy - ((t * 7 + i * 19) % (gy - 10));
    ctx.globalAlpha = 0.5 + 0.5 * Math.sin(t * 3 + i); ctx.fillStyle = GOLD_L; ctx.fillRect(RN(x), RN(y), 1, 1);
  }
  ctx.globalAlpha = 1;
}
/** Painel de memória centrado na tela (moldura de tecido costurada com fio dourado). */
function drawMemory(ctx, cs) {
  const M = cs.S && cs.S.mem;
  if (!M || M.k <= 0.01) return;
  const { w: W, h: H } = cs.view, t = cs.time - M.t0;
  const pw = Math.min(W - 28, 330), ph = Math.max(90, Math.min(H - 84, 160));
  const x0 = RN((W - pw) / 2), y0 = Math.max(8, RN((H - 50 - ph) / 2));
  const k = M.k, warm = M.id === 'vo';
  ctx.save();
  ctx.globalAlpha = 0.55 * k; ctx.fillStyle = '#05030a'; ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = k;
  const fr = warm ? ['#6a3a10', '#c8903a', '#ffd23f'] : M.id === 'wait' ? ['#1a0828', '#4a2a6a', '#a878d8'] : ['#2a2a4a', '#6a6a9a', '#ffd23f'];
  ctx.fillStyle = fr[0]; ctx.fillRect(x0 - 6, y0 - 6, pw + 12, ph + 12);
  ctx.fillStyle = fr[1]; ctx.fillRect(x0 - 4, y0 - 4, pw + 8, ph + 8);
  ctx.fillStyle = fr[2];
  for (let x = x0 - 2; x < x0 + pw + 2; x += 5) { ctx.fillRect(x, y0 - 3, 3, 1); ctx.fillRect(x + 2, y0 + ph + 2, 3, 1); }
  for (let y = y0 - 2; y < y0 + ph + 2; y += 5) { ctx.fillRect(x0 - 3, y, 1, 3); ctx.fillRect(x0 + pw + 2, y + 2, 1, 3); }
  ctx.beginPath(); ctx.rect(x0, y0, pw, ph); ctx.clip();
  ctx.translate(x0, y0);
  try {
    if (M.id === 'storm') drawStormMem(ctx, pw, ph, t);
    else if (M.id === 'wait') drawWaitMem(ctx, pw, ph, t, cs.S.memDark || 0);
    else drawVoMem(ctx, pw, ph, t, cs.S);
  } catch (e) { if (!M.err) { M.err = 1; console.error('[memória]', e); } }
  // tom de lembrança: véu + grão + cantos escuros
  ctx.globalAlpha = k * (warm ? 0.12 : 0.18); ctx.fillStyle = warm ? '#ffb060' : '#6a5a9a'; ctx.fillRect(0, 0, pw, ph);
  ctx.globalAlpha = k * 0.25; ctx.fillStyle = '#000000';
  for (let i = 0; i < 40; i++) ctx.fillRect(RN(hash2(i, (cs.time * 12) | 0, 1) * pw), RN(hash2(i, (cs.time * 12) | 0, 2) * ph), 1, 1);
  ctx.globalAlpha = k * 0.35;
  for (let i = 0; i < 6; i++) { ctx.fillRect(0, 0, 6 - i, ph); ctx.fillRect(pw - 6 + i, 0, 6 - i, ph); ctx.fillRect(0, 0, pw, 4 - (i >> 1)); ctx.fillRect(0, ph - 4 + (i >> 1), pw, 4 - (i >> 1)); }
  ctx.restore();
  if (M.label) font.draw(ctx, M.label, x0 + 6, y0 + 5, { color: warm ? '#ffe0a0' : '#e8e0ff', outline: '#05030a' });
}
function* showMem(cs, id, label) {
  const S = cs.S;
  S.mem = { id, k: 0, t0: cs.time, label };
  yield* tws(cs, S.mem, { k: 1 }, 0.9, 'outQuad');
}
function* hideMem(cs) { if (cs.S.mem) yield* tws(cs, cs.S.mem, { k: 0 }, 0.8, 'inQuad'); }

// ============================================================ 'ending_choice' (dentro da fase)
registerCutscene('ending_choice', {
  run: function* (cs) {
    const L = cs.level, p = cs.player, b = cs.params.boss || L._tailor;
    const bx = b ? RN(b.cx) : RN(p.cx + 70), fy = b ? RN(b.bottom) : RN(p.bottom);
    markCleared(null);
    cs.music(null, { fade: 2.5 });
    const side = p.cx < bx ? -1 : 1;
    yield 0.4;
    yield* cs.parallel(cs.pan((p.cx + bx) / 2, fy - 44, 1.4), cs.zoom(1.7, 1.4));
    // o sprite do chefe dá lugar ao boneco de cutscene, que cai de joelhos
    const C = { x: bx, y: fy - 40, floor: fy, lean: 0, head: 0, arm: 1.75, bend: 0.25, spread: 0.12, eye: 0.6, mouth: 0, vis: 0, scale: 0.85, leak: 1 };
    cs.actor({ z: 48, draw: (ctx) => drawGlow(ctx, C.x, C.y - 40, 56, '#c060ff', 0.3 * C.vis) });
    costActor(cs, C, 49);
    cs.sfx('boss_roar', { pitch: 0.45, vol: 0.4 });
    yield* cs.parallel(tws(cs, C, { vis: 1 }, 0.35), b ? tws(cs, b, { alpha: 0 }, 0.35) : null);
    if (b) b.alpha = 0;
    yield* tws(cs, C, { y: fy - 12, lean: 0.2 * side, head: 0.3 * side, arm: side < 0 ? 2.1 : 1.0, eye: 0.35 }, 0.7, 'inQuad');
    cs.sfx('land'); cs.shake(0.35); cs.particles('dust', bx, fy, 14); cs.particles('thread', bx, fy - 40, 10, { colors: [THREAD, '#e0a0ff'] });
    yield 0.8;
    // o Tico se aproxima, devagar
    yield* cs.walk(p, RN(bx + side * 72 - p.w / 2), 45);
    cs.face(p, side < 0 ? 'right' : 'left');
    yield* cs.parallel(cs.pan(bx + side * 34, fy - 40, 0.8), cs.zoom(2.1, 0.8));
    yield* cs.say([
      { who: 'costureiro', expr: 'sad', text: 'Por que... você luta... tanto... por ela?' },
      { who: 'tico', expr: 'determined', text: 'Porque ela me ama. E eu amo ela. É simples assim.' },
      { who: 'costureiro', expr: 'sad', text: 'Amor... esquece. Todos... esquecem.' },
    ]);
    cs.anim(p, 'cast');
    // o fio dourado do Tico encosta no rasgo do peito dele
    const F = { u: 0 };
    cs.actor({ z: 52, draw: (ctx) => {
      if (F.u <= 0.01 || !C.chest) return;
      const x0 = p.cx + side * -6, y0 = p.cy, x1 = lerp(x0, C.chest[0], F.u), y1 = lerp(y0, C.chest[1], F.u);
      drawThreadLine(ctx, x0, y0, x1, y1, cs.time, GOLD, { sag: 8, glow: 1.4, width: 1, stitches: false });
      drawGlow(ctx, x1, y1, 8, GOLD, 0.6);
    } });
    cs.sfx('magic_hum');
    yield* tws(cs, F, { u: 1 }, 1.3, 'inOutQuad');
    cs.sfx('secret_soft'); cs.particles('sparkle', C.chest ? C.chest[0] : bx, C.chest ? C.chest[1] : fy - 50, 16);
    yield* cs.parallel(cs.zoom(3, 1.2, 'inQuad'), cs.pan(C.chest ? C.chest[0] : bx, C.chest ? C.chest[1] : fy - 50, 1.2), cs.fadeOut(1.2, '#fff6e0'));
    goCut('ending_heart', { next: (c) => goEnding(c.S && c.S.ending) });
  },
});

// ============================================================ 'ending_heart' (cena própria)
registerCutscene('ending_heart', {
  stage: 'coracao', music: 'revelation', letterbox: true,
  drawScreen: (ctx, cs) => {
    const S = cs.S;
    if (!S) return;
    const { w, h } = cs.view;
    ctx.drawImage(vignette(w, h), 0, 0);
    drawMemory(ctx, cs);
    if (S.white > 0) { ctx.globalAlpha = Math.min(1, S.white); ctx.fillStyle = '#fff6e0'; ctx.fillRect(0, 0, w, h); ctx.globalAlpha = 1; }
  },
  run: function* (cs) {
    const S = cs.S = { heart: 1, hx: 40, seam: 1, seamOpen: 0.5, mem: null, memDark: 0, white: 1, ending: 'mend', voAnim: 'sew' };
    Object.assign(cs.cam, { x: 6, y: -12, zoom: 1.6 });
    const C = { x: 52, y: 27, floor: 40, lean: -0.3, head: -0.3, arm: 2.1, bend: 0.25, spread: 0.12, eye: 0.35, mouth: 0, vis: 1, scale: 1, leak: 1, dissolve: 0, tears: 0, stitched: 0 };
    costActor(cs, C, 6);
    const tico = toyTico(cs, { anim: 'idle', x: -30, y: 40, z: 8 });
    const fiapo = cs.actor({ sprite: 'cs_fiapo', anim: 'sit', x: 52, y: 40, z: 7, alpha: 0, scale: 1 });
    spawnTask(cs, (function* () { for (;;) { cs.particles('thread', C.x + 2, C.y - 30, 1, { colors: [THREAD, '#e0a0ff'] }); yield 0.25; } })());
    yield* tws(cs, S, { white: 0 }, 1.6, 'linear');
    yield 0.4;
    // 1) memória da tempestade
    yield* showMem(cs, 'storm', '1968');
    cs.sfx('thunder', { vol: 0.45 });
    yield* cs.say([
      { who: 'narrador', text: 'Uma noite de tempestade, muito tempo atrás.' },
      { who: 'narrador', text: 'O vento arrancou um boneco de pano dos braços de uma menina.' },
      { who: 'celeste', text: 'Fiapo! FIAPO! Volta!', shake: true },
      { who: 'narrador', text: 'Ela procurou a noite inteira. Mas o boneco tinha caído... do outro lado do mundo.' },
    ]);
    yield* hideMem(cs);
    // 2) a espera
    yield* showMem(cs, 'wait', 'O Avesso');
    S.memDark = 0;
    yield* cs.say([{ who: 'narrador', text: 'Ele esperou. Um inverno. Dez. Cinquenta.' }]);
    spawnTask(cs, tws(cs, S, { memDark: 1 }, 5.5, 'inQuad'));
    yield* cs.say([
      { who: 'narrador', text: 'Ninguém veio. E a saudade, costurada sozinha no escuro...' },
      { who: 'narrador', text: '...virou outra coisa.' },
    ]);
    S.memDark = 1; cs.sfx('heartbeat');
    yield 0.8;
    yield* hideMem(cs);
    // 3) revelação
    yield* cs.parallel(cs.pan(10, -14, 1.2), cs.zoom(2, 1.2));
    tico.anim = 'sad'; tico.t = 0;
    yield* cs.say([
      { who: 'tico', expr: 'sad', text: 'Fiapo... Você é o Fiapo. O boneco da Vó Celeste.', at: tico },
      { who: 'costureiro', expr: 'sad', text: 'Eu caí... aqui. Esperei. Anos. Ninguém... veio.' },
      { who: 'tico', expr: 'sad', text: 'A minha linha dourada veio do carretel dela. O mesmo que costurou você.', at: tico },
    ]);
    C.mouth = 1;
    yield* cs.say([{ who: 'costureiro', expr: 'neutral', text: 'Então... termine. Corte... ou costure. O fio... é seu.' }]);
    C.mouth = 0;
    // pular a cena leva até a escolha — mas NUNCA escolhe pelo jogador
    if (cs.skipping) {
      cs.skipping = false;
      S.white = 0; if (S.mem) S.mem.k = 0; S.memDark = 1;
      Object.assign(cs.cam, { x: 10, y: -14, zoom: 2 });
      cs.overlays.fadeA = 0; cs.overlays.bars = cs.overlays.barsTarget = 1;
      tico.anim = 'sad';
    }
    tico.anim = 'think'; tico.t = 0;
    const pick = yield* cs.choice({ who: 'narrador', text: 'O que o Tico vai fazer?' }, ['Costurar o coração', 'Cortar o fio']);
    const mend = pick === 0;
    S.ending = mend ? 'mend' : 'cut';
    markCleared(S.ending);
    const F = { u: 0, a: 1 };
    cs.actor({ z: 9, draw: (ctx) => {
      if (F.u <= 0.01 || !C.chest) return;
      const x0 = tico.x + 8, y0 = tico.y - 20, x1 = lerp(x0, C.chest[0], F.u), y1 = lerp(y0, C.chest[1], F.u);
      drawThreadLine(ctx, x0, y0, x1, y1, cs.time, GOLD, { sag: 10, glow: 1.5, width: 1, stitches: false, alpha: F.a });
    } });
    if (mend) {
      tico.anim = 'idle';
      yield* cs.say([{ who: 'tico', expr: 'determined', text: 'Eu sei costurar. Mais ou menos. Fica quietinho, Fiapo.', at: tico }]);
      tico.anim = 'cast'; tico.t = 0; cs.sfx('stitch_cast');
      yield* tws(cs, F, { u: 1 }, 0.9, 'outQuad');
      yield* cs.parallel(cs.pan(36, -14, 0.8), cs.zoom(2.6, 0.8));
      for (let i = 1; i <= 6; i++) {
        C.stitched = i; C.leak = 1 - i / 6;
        cs.sfx('stitch_connect', { pitch: 0.9 + i * 0.08 });
        if (C.chest) cs.particles('sparkle', C.chest[0], C.chest[1], 5);
        yield 0.38;
      }
      cs.flash('#fff6d8', 0.5); S.heartColor = GOLD; cs.music('ending', { fade: 2 });
      yield* tws(cs, F, { a: 0 }, 0.5);
      tico.anim = 'idle';
      yield* cs.parallel(cs.pan(10, -14, 1), cs.zoom(2, 1), tws(cs, C, { eye: 0.9, lean: -0.12, head: -0.15 }, 1));
      yield* cs.say([
        { who: 'tico', expr: 'happy', text: 'Ela nunca te esqueceu, Fiapo. Eu sei porque eu vi. Olha.', at: tico },
      ]);
      // 4) a memória da Vó costurando o Tico
      S.voAnim = 'sew';
      yield* showMem(cs, 'vo', 'Um ano atrás');
      yield* cs.say([{ who: 'vo_celeste', expr: 'happy', text: 'Pronto, dinossaurinho. Linha dourada do carretel antigo... a mais forte que eu tenho.' }]);
      S.voAnim = 'talk';
      yield* cs.say([{ who: 'vo_celeste', expr: 'neutral', text: 'Esse carretel costurou o meu primeiro boneco, sabia? O Fiapo.' }]);
      S.voAnim = 'smile';
      yield* cs.say([{ who: 'vo_celeste', expr: 'sad', text: 'Eu nunca te esqueci, Fiapo. Nem por um dia.' }]);
      yield 0.6;
      yield* hideMem(cs);
      C.tears = 1; C.mouth = 0;
      yield* cs.parallel(cs.pan(40, -30, 1.2), cs.zoom(2.6, 1.2));
      yield* cs.say([{ who: 'costureiro', expr: 'sad', text: '...Ela... lembrava. Ela lembrava... de mim.' }]);
      // ele encolhe e vira o bonequinho
      cs.sfx('magic_hum'); cs.sfx('heal');
      yield* cs.parallel(cs.pan(30, 6, 1.6), cs.zoom(2.4, 1.6),
        tws(cs, C, { scale: 0.25, y: 37, vis: 0, eye: 0 }, 2.2, 'inQuad'),
        (function* () { for (let i = 0; i < 14; i++) { cs.particles('sparkle', 52 + (Math.random() - 0.5) * 30, 10 - Math.random() * 50, 3); yield 0.15; } })(),
        (function* () { yield 1.4; cs.flash('#fff6d8', 0.5); cs.particles('stars_burst', 52, 26, 22, { colors: [GOLD, '#ffffff', '#ff9ad8'] }); yield* tws(cs, fiapo, { alpha: 1 }, 0.6); })());
      fiapo.setAnim('sit');
      yield 0.8;
      fiapo.setAnim('stand');
      yield 0.5;
      fiapo.setAnim('happy');
      yield* cs.say([{ who: 'fiapo', expr: 'happy', text: 'Obrigado... Tico. Me leva... pra casa?', at: fiapo }]);
      tico.anim = 'wave'; tico.t = 0;
      yield* cs.say([{ who: 'tico', expr: 'happy', text: 'Vamos. A Lia vai adorar você. Ela adora abraço.', at: tico }]);
      tico.anim = 'idle';
      yield* cs.walk(tico, 34, 40);
      fiapo.setAnim('wave');
      // a costura entre os mundos se fecha em luz
      cs.sfx('portal'); cs.sfx('stitch_connect', { pitch: 0.6 });
      yield* cs.parallel(cs.pan(20, -60, 2.2), cs.zoom(1.4, 2.2), tws(cs, S, { seamOpen: 3 }, 2.2, 'inQuad'),
        (function* () { yield 1.2; yield* tws(cs, S, { white: 1 }, 1.2, 'inQuad'); })());
    } else {
      tico.anim = 'sad';
      yield* cs.say([{ who: 'tico', expr: 'sad', text: 'Desculpa... Eu preciso voltar pra casa.', at: tico }]);
      tico.anim = 'cast'; tico.t = 0;
      yield* tws(cs, F, { u: 1 }, 0.6, 'outQuad');
      yield 0.3;
      cs.sfx('thread_snap'); cs.shake(0.5); cs.flash('#ffffff', 0.25);
      F.a = 0; C.leak = 0; S.heart = 0.2; cs.music(null, { fade: 1 });
      yield* cs.parallel(cs.pan(44, -20, 0.8), cs.zoom(2.4, 0.8), tws(cs, C, { lean: -0.5, head: -0.6, eye: 0.15 }, 0.8));
      C.mouth = 1;
      yield* cs.say([{ who: 'costureiro', expr: 'sad', text: '...Celeste...', wait: 1.8 }]);
      C.mouth = 0;
      cs.sfx('shadow_whisper');
      yield* cs.parallel(tws(cs, C, { dissolve: 1 }, 2.6, 'inQuad'),
        (function* () { for (let i = 0; i < 26; i++) { const y = lerp(40, -60, i / 26); cs.particles('smoke', 52 + (Math.random() - 0.5) * 34, y, 2); cs.particles('thread', 52, y, 1, { colors: ['#6a6a70', THREAD] }); yield 0.1; } })());
      C.vis = 0;
      tico.anim = 'sad';
      yield 0.8;
      // a costura se fecha com violência
      cs.sfx('rumble'); cs.sfx('explosion', { vol: 0.6 });
      S.seamColor = '#c8c8d0';
      yield* cs.parallel(cs.pan(20, -60, 1.6), cs.zoom(1.4, 1.6),
        (function* () { for (let i = 0; i < 6; i++) { cs.shake(0.35); cs.flash('#ffffff', 0.12); yield 0.25; } })(),
        tws(cs, S, { seamOpen: 0 }, 1.6, 'inQuad'));
      cs.sfx('thread_snap', { pitch: 0.5 });
      yield* cs.fadeOut(0.5, '#000000');
      yield 0.6;
    }
  },
});

// ============================================================ PALCO: quarto da Lia de manhã
const DX = 292, DW = 40, DT = -58;                  // porta (parede lateral direita)
const SIT = { x: 50, y: 10 };                       // pivô da Lia sentada
function drawMorningWindow(ctx, S, t) {
  const grey = !!S.grey, night = !!S.night;
  ctx.save(); ctx.beginPath(); ctx.rect(GX, GY, GW, GH); ctx.clip();
  const top = night ? '#141838' : grey ? '#8a92a6' : '#6ab8f0', bot = night ? '#262a5a' : grey ? '#b8bcc8' : '#c8ecff';
  for (let y = 0; y < GH; y++) { ctx.fillStyle = mixColor(top, bot, y / GH); ctx.fillRect(GX, GY + y, GW, 1); }
  if (night) {
    ctx.fillStyle = '#fff4c8'; ctx.beginPath(); ctx.arc(GX + 62, GY + 20, 7, 0, TAU); ctx.fill();
    ctx.fillStyle = '#141838'; ctx.beginPath(); ctx.arc(GX + 65, GY + 18, 6, 0, TAU); ctx.fill();
    for (let i = 0; i < 12; i++) { ctx.fillStyle = Math.sin(t * 2 + i) > 0.3 ? '#ffffff' : '#8a9ad8'; ctx.fillRect(GX + (i * 23) % GW, GY + (i * 17) % 50, 1, 1); }
  } else if (!grey) {
    drawGlow(ctx, GX + 20, GY + 18, 26, '#fff6c0', 0.7);
    ctx.fillStyle = '#fff8d0'; ctx.beginPath(); ctx.arc(GX + 20, GY + 18, 7, 0, TAU); ctx.fill();
    // arco-íris depois da tempestade
    const cols = ['#ff7a7a', '#ffb45a', '#ffe66a', '#8ae07a', '#6ab0ff', '#a07aff'];
    ctx.globalAlpha = 0.35;
    cols.forEach((c, i) => { ctx.strokeStyle = c; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(GX + 70, GY + 80, 40 - i, Math.PI, Math.PI * 1.6); ctx.stroke(); });
    ctx.globalAlpha = 1;
  }
  for (let i = 0; i < 5; i++) {
    const cx = GX - 30 + ((i * 47 + t * (2 + i % 3)) % (GW + 60)), cy = GY + 30 + (i * 13) % 26;
    ctx.fillStyle = night ? '#20244a' : grey ? (i % 2 ? '#9aa0b0' : '#a8aebc') : '#ffffff';
    ctx.beginPath(); ctx.ellipse(RN(cx), cy, 12, 4, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(RN(cx) + 5, cy - 3, 6, 4, 0, 0, TAU); ctx.fill();
  }
  // telhados e árvores ao longe
  const roofs = night ? '#0e1028' : grey ? '#6a7084' : '#5a7aa8';
  ctx.fillStyle = roofs;
  for (let x = 0; x < GW; x++) { const hh = 8 + RN(3 * Math.sin(x * 0.17) + 4 * Math.sin(x * 0.05)); ctx.fillRect(GX + x, GY + GH - hh, 1, hh); }
  ctx.fillStyle = night ? '#141634' : grey ? '#5a6074' : '#4a6a98';
  for (const [x, w, h] of [[6, 12, 16], [26, 10, 22], [52, 14, 14], [70, 10, 19]]) { ctx.fillRect(GX + x, GY + GH - h, w, h); }
  if (!night) for (const [x, h] of [[4, 0], [30, 2], [56, 1], [74, 0]]) { ctx.fillStyle = grey ? '#c8c8a0' : '#ffe9a0'; ctx.fillRect(GX + x + 3, GY + GH - 12 - h, 2, 2); }
  // passarinhos
  if (!grey && !night) for (let i = 0; i < 3; i++) {
    const bx = GX + ((t * (9 + i * 3) + i * 31) % (GW + 20)) - 10, by = GY + 22 + i * 7 + Math.sin(t * 3 + i) * 2, fl = Math.sin(t * 12 + i) > 0;
    ctx.fillStyle = '#2a3a5a'; ctx.fillRect(RN(bx), RN(by), 1, 1); ctx.fillRect(RN(bx) - 1, RN(by) - (fl ? 1 : 0), 1, 1); ctx.fillRect(RN(bx) + 1, RN(by) - (fl ? 1 : 0), 1, 1);
  }
  // garoa (final cinzento) ou gotinhas brilhando no vidro
  if (grey) { ctx.fillStyle = '#d8dce8'; for (let i = 0; i < 30; i++) ctx.fillRect(GX + ((i * 29 - t * 20) % GW + GW) % GW, GY + ((i * 41 + t * 90) % GH), 1, 3); }
  for (let i = 0; i < 9; i++) {
    const x = GX + 4 + ((i * 31) % (GW - 8)), y = GY + 6 + ((i * 23) % (GH - 12));
    ctx.fillStyle = night ? '#8a9ad840' : '#ffffffa0'; ctx.fillRect(x, y, 1, 2);
    if (!night && !grey && Math.sin(t * 2 + i * 1.7) > 0.85) { ctx.fillStyle = '#ffffff'; ctx.fillRect(x - 1, y, 3, 1); ctx.fillRect(x, y - 1, 1, 3); }
  }
  ctx.restore();
}
function drawDoor(ctx, S) {
  const o = S.door || 0;
  ctx.fillStyle = '#1a1228'; ctx.fillRect(DX - 4, DT - 4, DW + 8, 44 - DT + 2);
  ctx.fillStyle = '#c8a888'; ctx.fillRect(DX - 3, DT - 3, DW + 6, 43 - DT);
  ctx.fillStyle = '#e8d0b0'; ctx.fillRect(DX - 3, DT - 3, DW + 6, 1);
  // corredor iluminado atrás
  ctx.fillStyle = S.night ? '#2a2440' : '#fff0c8'; ctx.fillRect(DX, DT, DW, 40 - DT);
  if (!S.night) { ctx.fillStyle = '#f0d8a8'; ctx.fillRect(DX, 26, DW, 14); ctx.fillStyle = '#e8c890'; ctx.fillRect(DX + DW - 10, DT, 10, 40 - DT); }
  // folha da porta (abre girando: fica estreita, presa à direita)
  const pw = RN(DW * (1 - 0.82 * o)), px = DX + DW - pw;
  ctx.fillStyle = '#8a5a3a'; ctx.fillRect(px, DT, pw, 40 - DT);
  ctx.fillStyle = '#a06a44'; ctx.fillRect(px + 2, DT + 4, Math.max(1, pw - 4), 30); ctx.fillRect(px + 2, DT + 40, Math.max(1, pw - 4), 50);
  ctx.fillStyle = '#6a4228'; ctx.fillRect(px, DT, 1, 40 - DT);
  if (pw > 8) { ctx.fillStyle = GOLD; ctx.fillRect(px + 4, -6, 3, 3); }
}
registerStage('quarto_manha', (ctx, cs) => {
  const S = cs.S;
  if (!S) return;
  const t = cs.time;
  const r = cs.viewRect();
  if (S.mode === 'tunnel') {   // queda pelo túnel de fios
    ctx.fillStyle = S.grey ? '#121218' : '#1a0c20'; ctx.fillRect(RN(r.x) - 4, RN(r.y) - 4, RN(r.w) + 8, RN(r.h) + 8);
    for (let i = 0; i < 70; i++) {
      const x = RN(r.x + ((i * 53) % Math.max(1, RN(r.w)))), y = r.y + r.h - ((t * (120 + (i % 5) * 50) + i * 37) % (r.h + 40));
      ctx.fillStyle = S.grey ? (i % 3 ? '#6a6a76' : '#9a9aa6') : (i % 3 ? GOLD : i % 2 ? '#fff3a0' : '#ff9ad8');
      ctx.fillRect(x, RN(y), 1, 6 + (i % 4) * 4);
    }
    drawGlow(ctx, cs.cam.x, cs.cam.y + 40, 90, S.grey ? '#8a8a9a' : '#ffe9a0', 0.35);
    return;
  }
  ctx.fillStyle = '#0b0716'; ctx.fillRect(RN(r.x) - 8, RN(r.y) - 8, RN(r.w) + 16, RN(r.h) + 16);
  drawMorningWindow(ctx, S, t);
  ctx.drawImage(roomCanvas(), ROOMK.RX0, ROOMK.RY0);
  drawCurtains(ctx, S, t);
  drawDoor(ctx, S);
  if (S.lia) drawSprite(ctx, 'cs_lia', S.lia, animFrame('cs_lia', S.lia, t), LX, LY);
  if (S.sit) drawSprite(ctx, 'cs_lia_sit', S.sit, animFrame('cs_lia_sit', S.sit, t), SIT.x, SIT.y);
  ctx.drawImage(quiltCanvas(), QX0, QY0);
});
/** Luz da manhã: mapa de luz (multiplica) + raios de sol e poeirinha dourada. */
function morningLight(ctx, cs) {
  const S = cs.S;
  if (!S || S.mode === 'tunnel') return;
  try {
    const W = ctx.canvas.width, H = ctx.canvas.height, lm = lightmap(W, H), l = lm.getContext('2d'), t = cs.time;
    const sun = S.sun ?? 1, night = !!S.night;
    l.setTransform(1, 0, 0, 1, 0, 0); l.globalCompositeOperation = 'source-over'; l.globalAlpha = 1;
    l.fillStyle = S.amb || '#b8a8b4'; l.fillRect(0, 0, W, H);
    l.setTransform(ctx.getTransform()); l.globalCompositeOperation = 'lighter';
    const sc = night ? '#3a4280' : S.grey ? '#8a8e9e' : '#ffe2a8';
    l.fillStyle = sc; l.fillRect(GX, GY, GW, GH);
    light(l, GX + GW / 2, GY + GH / 2, 110, sc, 0.55 * sun);
    // raios entrando pela janela até o chão/cama
    const fx = (x, y) => [x + 70 + (GY + GH - y) * 1.25, 44 + (GY + GH - y) * 0.6];
    l.fillStyle = sc;
    for (const [x, y, w, h] of [[GX, GY, 42, 42], [GX + 45, GY, 41, 42], [GX, GY + 45, 42, 41], [GX + 45, GY + 45, 41, 41]]) {
      const q = [fx(x, y), fx(x + w, y), fx(x + w, y + h), fx(x, y + h)];
      l.globalAlpha = 0.5 * sun;
      l.beginPath(); l.moveTo(q[0][0], q[0][1]); for (const p of q) l.lineTo(p[0], p[1]); l.fill();
      l.globalAlpha = 0.14 * sun;
      l.beginPath(); l.moveTo(x, y + h); l.lineTo(x + w, y + h); l.lineTo(q[2][0], q[2][1]); l.lineTo(q[3][0], q[3][1]); l.fill();
    }
    l.globalAlpha = 1;
    if (!night) light(l, 110, 0, 190, S.grey ? '#3a3c48' : '#6a4a3a', 0.6 * sun);
    if (S.face > 0) light(l, S.faceX ?? 37, S.faceY ?? -24, 26, '#ffe8b0', S.face);
    if (S.door > 0) { light(l, DX + DW / 2, 0, 90, night ? '#4a4070' : '#ffd8a0', 0.7 * S.door); }
    if (S.lamp > 0) { light(l, -27, -14, 110, '#ffaa66', 0.8 * S.lamp); light(l, -27, -16, 40, '#ffe2b0', 0.7 * S.lamp); }
    for (const g of S.glows || []) if (g.a > 0) light(l, g.x, g.y, g.r, g.c, g.a);
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'multiply'; ctx.drawImage(lm, 0, 0, W, H, 0, 0, W, H);
    if (S.warm > 0) { ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = S.warm; ctx.fillStyle = '#ffb060'; ctx.fillRect(0, 0, W, H); }
    ctx.restore();
    // poeirinha dourada flutuando no raio de sol
    if (!night && sun > 0.1) {
      for (let i = 0; i < 24; i++) {
        const u = (i * 0.137 + t * 0.012 * (1 + (i % 3))) % 1, x = lerp(GX + 30, 120, u) + Math.sin(t * 0.7 + i) * 8, y = lerp(GY + 40, 30, u) + Math.cos(t * 0.5 + i * 2) * 10;
        ctx.globalAlpha = sun * (0.35 + 0.35 * Math.sin(t * 2 + i)); ctx.fillStyle = S.grey ? '#e0e0e8' : '#fff4c0'; ctx.fillRect(RN(x), RN(y), 1, 1);
      }
      ctx.globalAlpha = 1;
    }
    if (S.lamp > 0) drawGlow(ctx, -27, -17, 18, '#ffd090', 0.4 * S.lamp);
    for (const g of S.glows || []) if (g.a > 0 && g.bloom) drawGlow(ctx, g.x, g.y, g.r * 0.35, g.c, g.a * 0.6);
  } catch (e) { if (!S.err) { S.err = 1; console.error('[ending light]', e); } }
}
function roomScreen(ctx, cs) {
  const S = cs.S;
  if (!S) return;
  const { w, h } = cs.view;
  ctx.drawImage(vignette(w, h), 0, 0);
  if (S.grey) { ctx.globalAlpha = 0.12; ctx.fillStyle = '#6a7084'; ctx.fillRect(0, 0, w, h); ctx.globalAlpha = 1; }
  if (S.blink > 0) {   // pálpebras (ponto de vista da Lia acordando)
    const bh = RN(h / 2 * Math.min(1, S.blink));
    ctx.fillStyle = '#0b0716'; ctx.fillRect(0, 0, w, bh); ctx.fillRect(0, h - bh, w, bh);
  }
  if (S.white > 0) { ctx.globalAlpha = Math.min(1, S.white); ctx.fillStyle = S.whiteColor || '#fff6e0'; ctx.fillRect(0, 0, w, h); ctx.globalAlpha = 1; }
  if (S.endCard > 0) {
    ctx.globalAlpha = Math.min(1, S.endCard);
    ctx.fillStyle = '#05030a'; ctx.fillRect(0, 0, w, h);
    font.draw(ctx, S.endText || 'Fim', RN(w / 2), RN(h / 2 - 10), { align: 'center', scale: 2, color: '#fff4dc', outline: '#3a0820' });
    if (S.endSub) font.draw(ctx, S.endSub, RN(w / 2), RN(h / 2 + 14), { align: 'center', color: GOLD, shadow: '#05030a' });
    const k = clamp(S.endCard * 1.2 - 0.2, 0, 1), y = RN(h / 2 + 30), xe = RN(w * 0.3 + w * 0.4 * k);
    for (let x = RN(w * 0.3); x < xe; x++) { ctx.fillStyle = (x >> 2) % 2 ? GOLD : '#b47a14'; ctx.fillRect(x, y + RN(Math.sin(x * 0.1) * 1.5), 1, 1); }
    ctx.globalAlpha = 1;
  }
}
/** Lia sentada: braços (camada da frente) como ator separado. */
function liaArms(cs, anim = 'arms_hug') { return cs.actor({ sprite: 'cs_lia_sit', anim, x: SIT.x, y: SIT.y, z: 9, alpha: 0 }); }
/** Pisca o olho (o Tico de verdade, só para quem está assistindo). */
function* wink(cs, tico) {
  const prev = tico.frame, pa = tico.anim;
  tico.anim = 'idle'; tico.frame = 6; cs.sfx('secret_soft');
  cs.particles('sparkle', tico.x + 10, tico.y - 30, 4);
  yield 0.45;
  tico.anim = pa; tico.frame = prev;
}

// ============================================================ FINAL VERDADEIRO — Costurar o coração
registerCutscene('ending_mend', {
  stage: 'quarto_manha', music: 'ending', letterbox: true,
  drawFront: morningLight, drawScreen: roomScreen,
  run: function* (cs) {
    const S = cs.S = { mode: 'tunnel', white: 1, wind: 0, sun: 1, amb: '#f2dcc8', warm: 0.3, lamp: 0, door: 0, lia: null, sit: null, face: 0, blink: 0, endCard: 0, glows: [] };
    Object.assign(cs.cam, { x: 0, y: 0, zoom: 2 });
    // 1) queda pelo túnel dourado, de mãos dadas
    const tico = toyTico(cs, { anim: 'fall', x: -10, y: -10, z: 6 });
    const fiapo = cs.actor({ sprite: 'cs_fiapo', anim: 'fly', x: 14, y: -14, z: 6 });
    const hands = cs.actor({ z: 7, draw: (ctx) => { if (S.mode !== 'tunnel') return; drawThreadLine(ctx, tico.x + 6, tico.y - 18, fiapo.x - 6, fiapo.y - 14, cs.time, GOLD, { sag: 3, glow: 1.2, width: 1, stitches: false }); } });
    spawnTask(cs, (function* () { for (;;) { tico.rot = Math.sin(cs.time * 1.4) * 0.25; fiapo.y = tico.y - 4 + Math.sin(cs.time * 3) * 2; yield; } })());
    yield* tws(cs, S, { white: 0 }, 1.2, 'linear');
    yield* cs.caption('E os dois caíram, caíram... de volta para o lado de fora.', 3.2);
    yield* tws(cs, S, { white: 1 }, 0.9, 'inQuad');
    cs.removeActor(hands);
    // 2) a manhã: o mesmo quarto, a tempestade passou
    S.mode = 'room'; S.lia = 'sleep';
    Object.assign(cs.cam, { x: -186, y: -76, zoom: 1.8 });
    Object.assign(tico, { anim: 'lying', frame: 0, rot: 0, x: TB.x, y: TB.y, z: 6, eyeX: -21, eyeY: -11, flip: false });
    const armL = cs.actor({ sprite: 'cs_lia', anim: 'arm_hug', x: LX, y: LY, z: 7 });
    fiapo.setAnim('sit'); Object.assign(fiapo, { x: 180, y: 18, z: 5, flip: true });
    cs.sfx('page_turn');
    yield* tws(cs, S, { white: 0 }, 2.2, 'linear');
    yield* cs.parallel(cs.pan(-120, -70, 4), (function* () { yield 0.5; yield* cs.caption('A tempestade passou.', 2.6); })());
    yield* cs.parallel(cs.pan(70, -24, 4.5), cs.zoom(1.5, 4.5),
      (function* () { yield 1.4; yield* cs.caption('E, como em todas as manhãs, Lia acordou abraçada ao Tico.', 3.4); })());
    // o boneco aos pés da cama brilha de leve
    yield* cs.parallel(cs.pan(176, -6, 1.6), cs.zoom(2.6, 1.6));
    S.glows.push({ x: 180, y: 2, r: 26, c: '#ffe9a0', a: 0, bloom: true });
    cs.sfx('magic_hum', { vol: 0.4 }); cs.particles('sparkle', 180, 0, 6);
    yield* tws(cs, S.glows[0], { a: 0.8 }, 0.6); yield* tws(cs, S.glows[0], { a: 0 }, 1.2);
    yield 0.4;
    // 3) o sol chega no rosto dela
    yield* cs.parallel(cs.pan(40, -22, 2), cs.zoom(3, 2));
    yield* tws(cs, S, { face: 0.9 }, 1.4);
    S.lia = 'stir'; cs.sfx('step', { vol: 0.5, pitch: 0.6 });
    yield 0.9;
    // piscadas (ponto de vista da Lia) e ela senta na cama
    yield* tws(cs, S, { blink: 1 }, 0.25); yield 0.15;
    S.lia = null; armL.visible = false; S.face = 0.5; S.faceX = 47; S.faceY = -24;
    S.sit = 'sleepy';
    const arms = liaArms(cs, 'arms_hug');
    Object.assign(tico, { anim: 'idle', frame: 0, x: 67, y: 1, z: 8, rot: -0.1, eyeX: 15, eyeY: -32, flip: false });
    Object.assign(cs.cam, { x: 70, y: -20, zoom: 2.3 });
    yield* tws(cs, S, { blink: 0.4 }, 0.3); yield* tws(cs, S, { blink: 1 }, 0.15); yield* tws(cs, S, { blink: 0 }, 0.5);
    S.sit = 'yawn'; arms.alpha = 0;
    yield 1.2;
    S.sit = 'hug'; arms.alpha = 1; arms.setAnim('arms_hug');
    yield 0.6;
    yield* cs.say([{ who: 'lia', expr: 'sleepy', text: 'Bom dia, Tico... Sonhei que você foi numa aventura enorme.' }]);
    S.sit = 'smile';
    yield* cs.say([{ who: 'lia', expr: 'happy', text: 'Tinha monstro, relógio, baleia... e você era muito corajoso.' }]);
    // ela vê o bonequinho
    S.sit = 'look';
    yield* cs.parallel(cs.pan(120, -14, 1.4), cs.zoom(2, 1.4));
    S.sit = 'surprised';
    yield* cs.say([{ who: 'lia', expr: 'surprised', text: 'Ué... E você, quem é? De onde você veio?' }]);
    // pega o Fiapo e segura os dois
    arms.setAnim('arms_reach'); S.sit = 'talk';
    yield* cs.move(fiapo, 120, 6, 0.8, 'inOutQuad');
    Object.assign(fiapo, { x: 84, y: 1, z: 8, flip: true });
    arms.setAnim('arms_hold'); S.sit = 'smile';
    tico.x = 62; tico.rot = -0.16;
    yield* cs.parallel(cs.pan(76, -18, 0.8), cs.zoom(2.4, 0.8));
    yield* cs.say([{ who: 'lia', expr: 'happy', text: 'Você tem um olho de cada jeito. Igualzinho a um pirata!' }]);
    // 4) a mãe na porta
    cs.sfx('door_creak');
    yield* cs.parallel(cs.pan(200, -12, 1.4), cs.zoom(1.6, 1.4), tws(cs, S, { door: 1 }, 1.2));
    const mae = cs.actor({ sprite: 'cs_mae', anim: 'idle', x: DX + 20, y: 41, z: 4, flip: true, h: 70 });
    yield 0.3;
    mae.setAnim('talk');
    yield* cs.say([{ who: 'mae', expr: 'happy', text: 'Bom dia, filha. Que tempestade, hein? Você dormiu bem?', at: mae }]);
    mae.setAnim('surprised');
    cs.sfx('heartbeat', { vol: 0.5 });
    yield 0.7;
    yield* cs.say([
      { who: 'mae', expr: 'surprised', text: 'Lia... esse boneco... Onde você achou isso?', at: mae },
      { who: 'lia', expr: 'neutral', text: 'Tava no pé da cama. Acho que o Tico trouxe ele pra casa.' },
    ]);
    mae.setAnim('walk');
    yield* cs.walk(mae, 214, 26);
    mae.setAnim('smile');
    yield* cs.say([
      { who: 'mae', expr: 'sad', text: 'É o Fiapo. O boneco da sua avó. Ela perdeu ele numa tempestade, quando era menina.', at: mae },
      { who: 'mae', expr: 'happy', text: 'Ela falava dele até o fim. Dizia que um dia ele ia achar o caminho de volta.', at: mae },
    ]);
    // 5) o abraço
    yield* cs.parallel(cs.pan(64, -22, 1.4), cs.zoom(2.6, 1.4));
    S.sit = 'cry';
    yield* cs.say([{ who: 'lia', expr: 'happy', text: 'Então agora ele tá em casa. E ninguém aqui fica sozinho. Né, Tico?' }]);
    S.sit = 'hug'; arms.setAnim('arms_hug');
    fiapo.x = 88; fiapo.y = 1; tico.x = 66;
    cs.sfx('heal', { vol: 0.5 });
    cs.particles('stars_burst', 64, -26, 10, { colors: [GOLD, '#ffffff', '#ff9ad8'] });
    yield 1;
    // o Tico pisca para quem está assistindo
    yield* cs.parallel(cs.pan(tico.x + 8, tico.y - 26, 1.2), cs.zoom(4, 1.2));
    yield 0.6;
    yield* wink(cs, tico);
    yield 0.8;
    // a luz sobe até o retrato da Vó no criado-mudo
    yield* cs.parallel(cs.pan(-41, -4, 2.6), cs.zoom(3.4, 2.6));
    S.glows.push({ x: -41, y: -2, r: 22, c: '#ffe9a0', a: 0, bloom: true });
    cs.sfx('secret_soft');
    yield* tws(cs, S.glows[1], { a: 0.9 }, 1.2);
    yield* cs.parallel(cs.pan(40, -30, 3.4), cs.zoom(1.5, 3.4),
      (function* () { yield 0.8; yield* cs.caption('Porque nenhum brinquedo amado é esquecido de verdade.', 3.6); })());
    yield 0.6;
    S.endText = 'Fim'; S.endSub = 'Stitched Worlds';
    yield* tws(cs, S, { endCard: 1 }, 1.6, 'linear');
    yield 2.2;
    void mae;
  },
});

// ============================================================ FINAL — Cortar o fio
registerCutscene('ending_cut', {
  stage: 'quarto_manha', music: 'ending', letterbox: true,
  drawFront: morningLight, drawScreen: roomScreen,
  run: function* (cs) {
    const S = cs.S = { mode: 'tunnel', grey: true, white: 1, whiteColor: '#000000', wind: 0, sun: 0.55, amb: '#8e8e9e', lamp: 0, door: 0, lia: null, sit: null, face: 0, blink: 0, endCard: 0, glows: [] };
    Object.assign(cs.cam, { x: 0, y: 0, zoom: 2 });
    const tico = toyTico(cs, { anim: 'fall', x: 0, y: -10, z: 6, grey: 0 });
    spawnTask(cs, (function* () { for (;;) { if (S.mode === 'tunnel') tico.rot += 0.03; yield; } })());
    yield* tws(cs, S, { white: 0 }, 1.0, 'linear');
    yield* cs.caption('A costura entre os mundos se fechou com um estalo.', 2.8);
    // o dourado se apaga
    cs.sfx('thread_snap', { pitch: 0.7 });
    yield* tws(cs, tico, { grey: 1 }, 1.6);
    yield* tws(cs, S, { white: 1 }, 0.7, 'inQuad');
    // manhã cinzenta: o Tico caído no tapete, onde a abertura o deixou
    S.mode = 'room'; S.lia = 'sleep';
    Object.assign(tico, { anim: 'lying', frame: 1, rot: 0, x: TF.x, y: TF.y, z: 6, eyeX: -21, eyeY: -11, grey: 1, flip: false });
    const armL = cs.actor({ sprite: 'cs_lia', anim: 'arm_loose', x: LX, y: LY, z: 7 });
    Object.assign(cs.cam, { x: TF.x, y: TF.y - 10, zoom: 3 });
    yield* tws(cs, S, { white: 0 }, 2, 'linear');
    yield* cs.caption('Suas costuras douradas... agora eram cinzentas.', 3);
    yield* cs.parallel(cs.pan(70, -10, 3), cs.zoom(1.8, 3));
    S.lia = 'stir'; cs.sfx('step', { vol: 0.5, pitch: 0.6 });
    yield 1;
    S.lia = null; armL.visible = false; S.sit = 'worry';
    const arms = liaArms(cs, 'arms_rest'); arms.alpha = 1;
    yield 0.5;
    yield* cs.say([{ who: 'lia', expr: 'sad', text: 'Tico? Cadê você?' }]);
    S.sit = 'look';
    yield* cs.parallel(cs.pan(TF.x, TF.y - 20, 1.2), cs.zoom(2.6, 1.2));
    yield 0.4;
    // a mãozinha desce e o resgata do chão
    const hand = cs.actor({ x: TF.x + 6, y: TF.y - 120, z: 9, draw: (ctx, a) => {
      ctx.fillStyle = '#4a5cb0'; ctx.fillRect(RN(a.x) - 3, RN(a.y) - 60, 7, 58);
      ctx.fillStyle = '#6a88d8'; ctx.fillRect(RN(a.x) - 2, RN(a.y) - 60, 4, 58);
      ctx.fillStyle = '#eeb09a'; ctx.fillRect(RN(a.x) - 4, RN(a.y) - 3, 9, 7); ctx.fillStyle = '#ffd9c2'; ctx.fillRect(RN(a.x) - 3, RN(a.y) - 3, 4, 3);
      ctx.fillStyle = '#2e1620'; ctx.fillRect(RN(a.x) - 5, RN(a.y) - 3, 1, 7); ctx.fillRect(RN(a.x) + 5, RN(a.y) - 3, 1, 7);
    } });
    yield* cs.move(hand, TF.x + 6, TF.y - 18, 1.1, 'outQuad');
    yield 0.3;
    cs.sfx('step', { vol: 0.4, pitch: 0.6 });
    yield* cs.parallel(cs.move(hand, TF.x + 6, TF.y - 140, 1, 'inQuad'), cs.move(tico, TF.x, TF.y - 122, 1, 'inQuad'));
    cs.removeActor(hand);
    // abraço
    S.sit = 'hug'; arms.setAnim('arms_hug');
    Object.assign(tico, { anim: 'idle', frame: 0, x: 67, y: 1, z: 8, rot: -0.1, eyeX: 15, eyeY: -32 });
    Object.assign(cs.cam, { x: 60, y: -20, zoom: 2.4 });
    yield 0.4;
    yield* cs.say([
      { who: 'lia', expr: 'sad', text: 'Você caiu da cama, Tico? Tadinho... tá todo geladinho.' },
      { who: 'lia', expr: 'happy', text: 'Tudo bem. Eu te protejo. Sempre.' },
    ]);
    yield* cs.parallel(cs.pan(tico.x + 8, tico.y - 26, 1.2), cs.zoom(3.6, 1.2));
    yield 1.4;   // ele não pisca
    // um único fio dourado escapa e sai pela janela
    const th = { x: tico.x + 4, y: tico.y - 16, a: 1 };
    cs.actor({ z: 10, draw: (ctx) => {
      if (th.a <= 0.01) return;
      ctx.save(); ctx.globalAlpha *= th.a;
      for (let i = 0; i < 12; i++) { ctx.fillStyle = i % 2 ? GOLD : GOLD_L; ctx.fillRect(RN(th.x + i * 2), RN(th.y + Math.sin(cs.time * 4 + i * 0.7) * 2), 2, 1); }
      drawGlow(ctx, th.x + 10, th.y, 10, GOLD, 0.5);
      ctx.restore();
    } });
    cs.sfx('magic_hum', { pitch: 0.7 });
    yield* cs.parallel(cs.move(th, GX + 40, GY + 30, 4.4, 'inOutSine'), cs.pan(-90, -50, 4.4), cs.zoom(1.7, 4.4));
    yield* tws(cs, th, { a: 0 }, 0.8);
    yield* cs.caption('Ele era só um brinquedo de novo.', 2.6);
    yield* cs.parallel(cs.pan(60, -24, 2.4), cs.zoom(2.2, 2.4));
    yield* cs.caption('Mas era amado. E, às vezes, isso basta.', 3.2);
    S.endText = 'Fim'; S.endSub = 'Stitched Worlds';
    yield* tws(cs, S, { endCard: 1 }, 1.8, 'linear');
    yield 2;
  },
});

// ============================================================ PÓS-CRÉDITOS
registerCutscene('ending_post', {
  stage: 'quarto_manha', music: 'ending', letterbox: true,
  drawFront: morningLight, drawScreen: roomScreen,
  run: function* (cs) {
    const which = cs.params.ending || save.data.progress.ending || 'mend';
    const S = cs.S = { mode: 'room', night: true, grey: which === 'cut', white: 1, whiteColor: '#05030a', wind: 0, sun: 0, amb: '#3a3a6a', lamp: 0, door: 0, lia: 'sleep', sit: null, blink: 0, endCard: 0, glows: [] };
    // os créditos rolam POR CIMA desta cena; quando fecham, o pós-créditos começa
    const cr = !cs.skipping ? makeScene('credits') : null;
    if (cr) {
      game.scenes.push(cr, {});
      yield;
      yield () => game.scenes.top === cs.stage;
      cs.skipping = false;
    }
    Object.assign(cs.cam, { x: 80, y: -14, zoom: 2.4 });
    const tico = toyTico(cs, { anim: 'lying', frame: 0, x: TB.x, y: TB.y, z: 6, eyeX: -21, eyeY: -11, grey: which === 'cut' ? 1 : 0 });
    cs.actor({ sprite: 'cs_lia', anim: 'arm_hug', x: LX, y: LY, z: 7 });
    const fiapo = which === 'mend' ? cs.actor({ sprite: 'cs_fiapo', anim: 'sit', x: 120, y: 8, z: 5, flip: true }) : null;
    yield* tws(cs, S, { white: 0 }, 2, 'linear');
    yield 1.2;
    if (which === 'mend') {
      // as costuras do Tico (e as do Fiapo) brilham dourado no escuro
      tico.tintColor = GOLD;
      const g1 = { x: tico.x - 6, y: tico.y - 8, r: 40, c: '#ffe9a0', a: 0, bloom: true }, g2 = { x: 120, y: -4, r: 30, c: '#ffe9a0', a: 0, bloom: true };
      S.glows.push(g1, g2);
      const F = { a: 0 };
      cs.actor({ z: 9, draw: (ctx) => { if (F.a > 0.01) drawThreadLine(ctx, tico.x - 2, tico.y - 6, fiapo.x - 4, fiapo.y - 12, cs.time, GOLD, { sag: 6, glow: 1.4, width: 1, stitches: true, alpha: F.a }); } });
      cs.sfx('magic_hum');
      yield* cs.parallel(tws(cs, tico, { tint: 0.45 }, 1.6), tws(cs, g1, { a: 0.9 }, 1.6));
      yield* cs.parallel(tws(cs, F, { a: 1 }, 1.2), tws(cs, g2, { a: 0.8 }, 1.2));
      fiapo.setAnim('happy'); cs.sfx('secret_soft');
      yield 1.4;
      fiapo.setAnim('sit');
      yield* cs.parallel(tws(cs, tico, { tint: 0 }, 2), tws(cs, F, { a: 0 }, 2), tws(cs, g1, { a: 0 }, 2), tws(cs, g2, { a: 0 }, 2));
      S.endText = 'Fim'; S.endSub = 'Obrigado por cuidar do Tico.';
    } else {
      // um brilho dourado passa pela janela... e o olho do Tico cintila
      const sp = { x: GX - 6, y: GY + 30, a: 1 };
      cs.actor({ z: 1, draw: (ctx) => { if (sp.a > 0.01) { drawGlow(ctx, sp.x, sp.y, 8, GOLD, 0.8 * sp.a); ctx.fillStyle = '#ffffff'; ctx.fillRect(RN(sp.x), RN(sp.y), 1, 1); } } });
      yield* cs.parallel(cs.pan(-120, -60, 1.6), cs.zoom(2.2, 1.6));
      cs.sfx('magic_hum', { pitch: 1.3, vol: 0.5 });
      yield* cs.move(sp, GX + GW + 6, GY + 18, 2.4, 'inOutSine');
      sp.a = 0;
      yield* cs.parallel(cs.pan(tico.x - 20, tico.y - 10, 1.6), cs.zoom(4, 1.6));
      yield 0.6;
      cs.sfx('secret_soft');
      yield* tws(cs, tico, { glint: 1 }, 0.25); yield* tws(cs, tico, { glint: 0 }, 0.9);
      S.endText = 'Fim?'; S.endSub = 'Um fio de amor nunca se perde de verdade.';
    }
    yield 0.6;
    yield* tws(cs, S, { endCard: 1 }, 1.6, 'linear');
    yield 3;
  },
});
