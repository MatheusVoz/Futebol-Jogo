// =============================================================================
// levels/w4/kit.js — Kit de "mini-jornada" das fases dos Mundos 4 e 5.
//
// Peças montadas no grid (m) + lógica que roda pelos ganchos da fase:
//   arena(m, {...})    ARENA DE COMBATE: paredes com portão nas duas pontas (descem do
//                      topo do mapa — não dá para pular por cima). Ao entrar, o portão de
//                      trás fecha e as ONDAS de inimigos surgem num portal; vencidas todas,
//                      os portões abrem e cai a recompensa (baú). Morreu/saiu? A arena
//                      reinicia sozinha (sem ficar trancado). Fica vencida no checkpoint.
//   blackout(m, {...}) APAGÃO (W4): ao entrar na zona, as luzes se apagam (darkness sobe)
//                      até TODOS os abajures da zona estarem acesos.
//   phaseFlip(m, {...}) A SALA VIRA (W5): dentro da zona a fase A/B troca sozinha no
//                      ritmo (com aviso piscando um pouco antes).
//   hooks(m, extra)    devolve { onStart, onUpdate, drawOverlay } para o registerLevel,
//                      juntando as peças acima (e ganchos extras da fase).
// =============================================================================
import { TILE } from '../../../engine/util.js';
import { audio } from '../../../engine/audio.js';
import { save } from '../../../engine/save.js';

const pieces = (m) => (m._journey ||= []);

/**
 * Arena. x0/x1 = colunas das paredes com portão; floor = linha do chão (Tico em pé em floor-1).
 * waves: [[ [tipo, col, linha, props?], ... ], ...]  (posições absolutas, em tiles)
 * reward: { x, y, contents } baú que aparece ao vencer (pid fixo: só uma vez por save).
 */
export function arena(m, { id, x0, x1, floor, waves, reward, top = 0, title = 'Arena!' }) {
  for (const x of [x0, x1]) {
    m.fill(x, top, x, floor - 6, '%');
    m.put(x, floor - 1, 'G', x === x0 ? { signal: `${id}_fight`, invert: true, height: 5 } : { signal: `${id}_done`, height: 5 });
  }
  pieces(m).push({ kind: 'arena', id, x0, x1, floor, waves, reward, title });
  return m;
}
/** Apagão: zona [x0,x1] (colunas). Os abajures ('m') da zona precisam estar acesos. */
export function blackout(m, { id, x0, x1, dark = 0.86 }) { pieces(m).push({ kind: 'blackout', id, x0, x1, dark }); return m; }
/** A sala vira: zona [x0,x1]; troca a fase a cada `period` s (aviso 0.7 s antes). */
export function phaseFlip(m, { id, x0, x1, period = 2.6 }) { pieces(m).push({ kind: 'flip', id, x0, x1, period }); return m; }

// ----------------------------------------------------------------- lógica
function aliveOf(list) { return list.filter((e) => !e.dead && !e.dying && e.hp > 0); }

function arenaUpdate(L, a, st, dt) {
  const p = L.player; if (!p) return;
  const ptx = p.cx / TILE, inside = ptx > a.x0 + 0.9 && ptx < a.x1 + 0.1 && p.cy / TILE < a.floor + 1;
  const run = (L.run._arenas ||= {});
  if (run[a.id]) { if (!L.signals[`${a.id}_done`]) L.signal(`${a.id}_done`, true); return; }
  if (!st.on) {
    if (inside && p.state !== 'dead' && ptx > a.x0 + 2) {
      st.on = true; st.wave = -1; st.live = []; st.gap = 0.6;
      L.signal(`${a.id}_fight`, true);
      audio.sfx('boss_roar', { vol: 0.35, pitch: 1.5 }); L.shake(0.25);
      L.toast?.(a.title);
    }
    return;
  }
  // saiu da arena (queda, teleporte) → reinicia sem trancar ninguém
  if (!inside || p.state === 'dead') {
    for (const e of st.live) if (!e.dead) e.remove();
    st.on = false; st.live = []; L.signal(`${a.id}_fight`, false); return;
  }
  st.live = aliveOf(st.live);
  if (st.live.length) return;
  if ((st.gap -= dt) > 0) return;
  st.wave++;
  if (st.wave >= a.waves.length) {
    st.on = false; run[a.id] = true;
    L.signal(`${a.id}_fight`, false); L.signal(`${a.id}_done`, true);
    audio.sfx('secret', { vol: 0.7 }); L.toast?.('Arena vencida!');
    const r = a.reward;
    if (r) {
      const pid = `${L.data.id}:arena:${a.id}`;
      if (!save.isCollected(pid)) { const c = L.spawn('chest', r.x * TILE, r.y * TILE, { contents: r.contents, pid }); if (c) L.particles.emit('confetti', r.x * TILE + 8, r.y * TILE, 16); }
    }
    return;
  }
  for (const [type, x, y, pr] of a.waves[st.wave]) {
    const e = L.spawn(type, x * TILE, y * TILE, { ...(pr || {}), pid: `${L.data.id}:arena:${a.id}:${st.wave}:${x}` });
    if (!e) continue;
    e.drops = { buttons: 1 };
    st.live.push(e);
    L.particles.emit('portal', x * TILE + 8, y * TILE + 8, 10);
  }
  audio.sfx('portal', { vol: 0.5 });
  st.gap = 0.9;
}

function blackoutUpdate(L, b, st, dt) {
  const p = L.player; if (!p) return;
  const ptx = p.cx / TILE, inside = ptx >= b.x0 && ptx <= b.x1;
  if (!st.lamps) st.lamps = L.entities.filter((e) => e.tags?.has('lamp') && e.cx / TILE >= b.x0 && e.cx / TILE <= b.x1);
  const allOn = st.lamps.length > 0 && st.lamps.every((e) => e.on === true);
  if (inside && !st.started && !allOn) { st.started = true; audio.sfx('shadow_whisper', { vol: 0.8 }); L.shake(0.2); L.toast?.('As luzes se apagaram! Acenda os abajures.'); }
  if (allOn && st.started && !st.solved) { st.solved = true; audio.sfx('secret_soft', { vol: 0.7 }); L.toast?.('Luz de volta!'); }
  const want = st.started && !st.solved && inside ? b.dark : 0;
  if (st.base === undefined) st.base = L.data.darkness || 0;
  const cur = L.data.darkness || 0, tgt = Math.max(st.base, want);
  L.data.darkness = cur + (tgt - cur) * Math.min(1, dt * 2.5);
  if (Math.abs(L.data.darkness - tgt) < 0.005) L.data.darkness = tgt;
}

function flipUpdate(L, f, st, dt) {
  const p = L.player; if (!p) return;
  const ptx = p.cx / TILE, inside = ptx >= f.x0 && ptx <= f.x1;
  if (!inside) { st.t = 0; st.warn = false; return; }
  st.t = (st.t || 0) + dt;
  if (!st.warn && st.t > f.period - 0.7) { st.warn = true; audio.sfx('clock_tick', { vol: 0.6, pitch: 1.6 }); }
  if (st.t >= f.period) {
    st.t = 0; st.warn = false;
    L.signal('phase', (L.signals.phase || L.data.phase || 'A') === 'A' ? 'B' : 'A');
    audio.sfx('portal', { vol: 0.5, pitch: 1.1 }); L.shake(0.08);
  }
  st.flash = st.warn ? 1 : 0;
}

/** Ganchos da fase (junta as peças do kit + ganchos extras). */
export function hooks(m, extra = {}) {
  const list = pieces(m);
  return {
    onStart(L) {
      L._kit = list.map(() => ({}));
      extra.onStart?.(L);
    },
    onUpdate(L, dt) {
      if (!L._kit) L._kit = list.map(() => ({}));
      list.forEach((pc, i) => {
        const st = L._kit[i];
        if (pc.kind === 'arena') arenaUpdate(L, pc, st, dt);
        else if (pc.kind === 'blackout') blackoutUpdate(L, pc, st, dt);
        else if (pc.kind === 'flip') flipUpdate(L, pc, st, dt);
      });
      extra.onUpdate?.(L, dt);
    },
    drawOverlay(ctx, L) {
      const fl = (L._kit || []).find((s, i) => list[i].kind === 'flip' && s.flash);
      if (fl && Math.floor(L.time * 10) % 2 === 0) {          // aviso da virada: borda piscando
        const { width: w, height: h } = ctx.canvas;
        ctx.fillStyle = (L.signals.phase || 'A') === 'A' ? 'rgba(106,154,255,0.35)' : 'rgba(255,90,122,0.35)';
        ctx.fillRect(0, 0, w, 3); ctx.fillRect(0, h - 3, w, 3); ctx.fillRect(0, 0, 3, h); ctx.fillRect(w - 3, 0, 3, h);
      }
      extra.drawOverlay?.(ctx, L);
    },
  };
}

// ----------------------------------------------------------------- peças de percurso
/** Buraco de x0 a x1 (até o fundo do mapa). */
export const hole = (m, x0, x1, floor) => m.clear(x0, floor, x1, m.H - 1);
/** Vão de 3 tiles com arco de botões por cima. */
export const gap3 = (m, x, floor) => { hole(m, x, x + 2, floor); m.arc(x, floor - 3, 3, 1); return m; };
/** Mureta de 2 tiles de altura. */
export const low2 = (m, x, floor) => m.fill(x, floor - 2, x + 1, floor - 1, '%');
/** Gatilho de perseguição (coluna de 4 células 's' — só nas fases do W4). */
export const chaseAt = (m, x, floor, props) => { m.fill(x, floor - 4, x, floor - 1, 's'); m.props[`${x},${floor - 4}`] = props; return m; };
/**
 * Sala-desafio dentro de um móvel/rochedo maciço: bloco sólido x0..x1 × top..floor-1
 * com interior oco (inTop..floor-1) e entrada por PAREDE COSTURADA ('S', Descosturar)
 * na coluna x0, permanente depois de aberta. Devolve m (o miolo é montado pela fase).
 */
export function vault(m, { x0, x1, top, inTop, floor, ch = '%' }) {
  m.fill(x0, top, x1, floor - 1, ch);
  m.fill(x0 + 1, inTop, x1 - 1, floor - 1, ':');               // parede de fundo (é o interior)
  for (let y = floor - 3; y <= floor - 1; y++) m.put(x0, y, 'S', { permanent: true });
  return m;
}
