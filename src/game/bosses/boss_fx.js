// =============================================================================
// bosses/boss_fx.js — APRESENTAÇÃO "ÉPICA" COMPARTILHADA PELOS CHEFES
//
// Uma entidade invisível por fase (criada sob demanda: fx(level)) cuida de:
//   banner(L, nome, sub, dur)       cartão de título na tela (fora de cutscene)
//   bark(L, quem, texto, dur, cor)  fala curta que NÃO pausa a luta (legenda)
//   tint(L, cor, alpha)             tom da arena (muda entre fases), suave
//   debris(L, n, cores, dur)        destroços/fios caindo do topo da tela
//   phaseShift(L, {...})            pacote: flash + tremor + zoom + destroços + tom + banner
//   zoomPunch(L, z, hold)           soco de zoom da câmera (volta sozinho)
//   slowMo(L, escala, dur)          câmera lenta em segundos REAIS (golpe final)
//   finalHit(L, x, y, cores)        golpe final: câmera lenta + zoom + clarão + explosão
//   webs(L, on)                     teia de fios atravessando a tela (espetáculo)
//   tears(L, k)                     rasgos violetas no fundo (arena se desfazendo)
// Desenho em ESPAÇO DE TELA via game.addOverlay (se a fase sair de cena, o overlay
// se remove e a câmera lenta é desfeita — nada vaza para outras cenas).
// =============================================================================
import { Entity } from '../../engine/entity.js';
import { clamp, rand } from '../../engine/util.js';
import { game } from '../../engine/game.js';
import { audio } from '../../engine/audio.js';
import font from '../../engine/font.js';

const Rn = Math.round;

class BossFx extends Entity {
  constructor(level) {
    super(level, 0, 0, {});
    this.w = 1; this.h = 1; this.alwaysUpdate = true; this.alwaysDraw = true; this.z = 1;
    this.tintC = null; this.tintA = 0; this.tintT = 0;
    this.bits = []; this.debrisT = 0; this.debrisCols = null; this.debrisN = 0;
    this.bnr = null; this.brk = null; this.slow = null; this.zoomT = 0; this.webK = 0; this.webOn = false; this.tearK = 0;
    this.off = game.addOverlay((ctx) => this.overlay(ctx));
  }
  alive() { return game.scenes.stack.includes(this.level); }
  kill() { this.off?.(); this.off = null; if (this.slow) { game.timeScale = 1; this.slow = null; } }
  onRemove() { this.kill(); }
  update(dt) {
    const real = dt / Math.max(0.05, game.timeScale || 1);
    this.t += real;
    this.tintA += (this.tintT - this.tintA) * Math.min(1, real * 1.5);
    this.webK += ((this.webOn ? 1 : 0) - this.webK) * Math.min(1, real * 2);
    if (this.debrisT > 0) {
      this.debrisT -= real;
      const cam = this.level.camera;
      if (Math.random() < real * this.debrisN) {
        this.bits.push({ x: rand(0, cam.viewW), y: -6, vy: rand(40, 90), vx: rand(-15, 15), r: rand(0, 6), s: rand(1, 3) | 0, c: this.debrisCols[(Math.random() * this.debrisCols.length) | 0] });
      }
    }
    for (const b of this.bits) { b.vy += 260 * real; b.x += b.vx * real; b.y += b.vy * real; b.r += real * 6; }
    const H = this.level.camera.viewH;
    this.bits = this.bits.filter((b) => b.y < H + 8);
    if (this.bnr) { this.bnr.t += real; if (this.bnr.t > this.bnr.dur) this.bnr = null; }
    if (this.brk) { this.brk.t += real; if (this.brk.t > this.brk.dur) this.brk = null; }
    if (this.slow) { this.slow.t += real; if (this.slow.t >= this.slow.dur) { game.timeScale = 1; this.slow = null; } }
    if (this.zoomT > 0) { this.zoomT -= real; if (this.zoomT <= 0) this.level.camera.targetZoom = 1; }
  }
  overlay(ctx) {
    if (!this.alive()) { this.kill(); return; }
    const W = game.view.w, H = game.view.h, cam = this.level.camera, z = cam.zoom || 1;
    // tom da arena
    if (this.tintC && this.tintA > 0.003) { ctx.globalAlpha = this.tintA; ctx.fillStyle = this.tintC; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
    // rasgos violetas (a dimensão se desfazendo)
    if (this.tearK > 0.01) {
      for (let i = 0; i < 5; i++) {
        const x0 = ((i * 97 + 31) % 100) / 100 * W, len = (40 + (i * 37) % 60) * this.tearK;
        const pul = 0.5 + 0.5 * Math.sin(this.t * 3 + i);
        ctx.globalAlpha = 0.35 + 0.3 * pul; ctx.fillStyle = '#a855ff';
        for (let k = 0; k < len; k++) { const y = 12 + (i * 23) % 40 + k, x = x0 + Math.sin(k * 0.3 + i) * 3; ctx.fillRect(Rn(x), Rn(y), 2, 1); }
        ctx.globalAlpha = 0.9; ctx.fillStyle = '#ffffff';
        for (let k = 0; k < len; k += 6) ctx.fillRect(Rn(x0 + Math.sin(k * 0.3 + i) * 3), Rn(12 + (i * 23) % 40 + k), 1, 1);
      }
      ctx.globalAlpha = 1;
    }
    // teia de fios atravessando a tela
    if (this.webK > 0.01) {
      ctx.globalAlpha = 0.28 * this.webK; ctx.fillStyle = '#e0b8ff';
      for (let i = 0; i < 6; i++) {
        const a = i * 0.52 + 0.2 + Math.sin(this.t * 0.4 + i) * 0.05, cx = W / 2, cy = -20;
        for (let r = 0; r < W * 1.2; r += 3) ctx.fillRect(Rn(cx + Math.cos(a) * r), Rn(cy + Math.sin(a) * r), 1, 1);
      }
      for (let ring = 1; ring <= 4; ring++) {
        const R = ring * 70;
        for (let a = 0.2; a < Math.PI - 0.2; a += 0.02) ctx.fillRect(Rn(W / 2 + Math.cos(a) * R), Rn(-20 + Math.sin(a) * R * 0.8), 1, 1);
      }
      ctx.globalAlpha = 1;
    }
    // destroços
    for (const b of this.bits) {
      ctx.fillStyle = b.c;
      const x = Rn(b.x * z), y = Rn(b.y * z);
      if (b.s === 1) ctx.fillRect(x, y, 2, 2); else { ctx.fillRect(x, y, b.s + 1, 1); ctx.fillRect(x + (Math.sin(b.r) > 0 ? 1 : 0), y + 1, b.s, 1); }
    }
    // cartão de título
    if (this.bnr) {
      const { t, dur, name, sub, col } = this.bnr;
      const a = t < 0.3 ? t / 0.3 : t > dur - 0.4 ? Math.max(0, (dur - t) / 0.4) : 1;
      const y = Rn(H * 0.3);
      ctx.globalAlpha = 0.65 * a; ctx.fillStyle = '#05030a'; ctx.fillRect(0, y - 16, W, 34); ctx.globalAlpha = a;
      ctx.fillStyle = col; const bw = Rn(W * 0.5 * Math.min(1, t / 0.4)); ctx.fillRect(Rn(W / 2 - bw / 2), y - 16, bw, 1); ctx.fillRect(Rn(W / 2 - bw / 2), y + 17, bw, 1);
      font.draw(ctx, name, Rn(W / 2), y - 10, { color: '#ffffff', align: 'center', outline: '#05030a', scale: 2 });
      if (sub) font.draw(ctx, sub, Rn(W / 2), y + 8, { color: col, align: 'center', outline: '#05030a' });
      ctx.globalAlpha = 1;
    }
    // fala curta (não pausa)
    if (this.brk) {
      const { t, dur, who, text, col } = this.brk;
      const a = t < 0.2 ? t / 0.2 : t > dur - 0.3 ? Math.max(0, (dur - t) / 0.3) : 1;
      const line = `{${col}}${who}:{/} ${text}`;
      const tw = Math.min(W - 24, font.measure ? font.measure(`${who}: ${text}`) + 16 : W - 24);
      const y = H - 44;
      ctx.globalAlpha = 0.8 * a; ctx.fillStyle = '#0a0614'; ctx.fillRect(Rn(W / 2 - tw / 2), y - 4, Rn(tw), 18);
      ctx.fillStyle = col; ctx.fillRect(Rn(W / 2 - tw / 2), y - 4, Rn(tw), 1);
      ctx.globalAlpha = a;
      font.draw(ctx, line, Rn(W / 2), y, { color: '#ffffff', align: 'center', outline: '#05030a', maxWidth: W - 32 });
      ctx.globalAlpha = 1;
    }
  }
  draw() {}
}

/** Entidade de efeitos da fase (uma só). */
export function fx(L) {
  if (L._bossFx && !L._bossFx.dead && L.entities.includes(L._bossFx)) return L._bossFx;
  if (L._bossFx && !L._bossFx.dead && L.toAdd?.includes(L._bossFx)) return L._bossFx;
  const f = new BossFx(L);
  L.add(f); L._bossFx = f;
  return f;
}
export function banner(L, name, sub = '', dur = 2.2, col = '#ffd23f') { fx(L).bnr = { t: 0, dur, name, sub, col }; }
export function bark(L, who, text, dur = 2.6, col = '#c070ff') { fx(L).brk = { t: 0, dur, who, text, col }; }
export function tint(L, color, alpha) { const f = fx(L); if (color) f.tintC = color; f.tintT = alpha; }
export function debris(L, n = 30, cols = ['#8a7a6a', '#5a4a3a', '#c0b0a0'], dur = 1.6) { const f = fx(L); f.debrisN = n; f.debrisCols = cols; f.debrisT = dur; }
export function webs(L, on) { fx(L).webOn = !!on; }
export function tears(L, k) { fx(L).tearK = clamp(k, 0, 1); }
export function zoomPunch(L, z = 1.18, hold = 0.35) { const f = fx(L); L.camera.targetZoom = z; f.zoomT = hold; }
export function slowMo(L, scale = 0.25, dur = 1.1) { const f = fx(L); game.timeScale = scale; f.slow = { t: 0, dur }; }
/** Troca de fase: clarão + tremor + zoom + destroços + tom (+ banner opcional). */
export function phaseShift(L, o = {}) {
  L.flash?.(o.flash || '#ffffff', 0.22);
  L.shake?.(o.shake ?? 0.55);
  zoomPunch(L, o.zoom ?? 1.15, 0.5);
  if (o.debris !== false) debris(L, o.debrisN ?? 40, o.debrisCols, o.debrisDur ?? 1.8);
  if (o.tint !== undefined) tint(L, o.tintColor, o.tint);
  if (o.name) banner(L, o.name, o.sub || '', o.dur ?? 2.0, o.col);
  audio.sfx('rumble'); audio.sfx('boss_roar', { pitch: o.pitch ?? 0.7, vol: 0.6 });
}
/** Golpe final: câmera lenta + zoom + clarão + explosão de partículas. */
export function finalHit(L, x, y, cols = ['#ffffff', '#ffd23f']) {
  slowMo(L, 0.22, 1.3);
  zoomPunch(L, 1.3, 1.1);
  L.flash?.('#ffffff', 0.35);
  L.shake?.(0.8);
  for (let i = 0; i < 3; i++) L.particles.emit('hit', x + rand(-10, 10), y + rand(-10, 10), 10, { colors: cols });
  L.particles.emit('sparkle', x, y, 16);
  audio.sfx('explosion', { vol: 0.7 }); audio.sfx('boss_hit', { pitch: 0.5 });
}
