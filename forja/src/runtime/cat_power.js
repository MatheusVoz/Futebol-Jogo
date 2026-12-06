// =============================================================================
// runtime/cat_power.js — Poderes: poção de velocidade, super pulo, invencível,
// gigante, vida extra. O item dá o poder quando o jogador encosta nele OU quando
// ele é destruído por um evento (o que acontecer primeiro).
// =============================================================================
import { defBehavior, defCond } from './catalog.js';

export const POWERS = {
  speed: { label: 'Super velocidade', color: '#7ad7ff' },
  jump: { label: 'Super pulo', color: '#a6f08a' },
  invincible: { label: 'Invencível', color: '#ffd166' },
  giant: { label: 'Ficar gigante', color: '#ff9ec7' },
  tiny: { label: 'Ficar pequeno', color: '#c3a6ff' },
  life: { label: 'Ganhar 1 vida', color: '#ff6b81' },
};

const MOVERS = ['platform', 'eight', 'chaser', 'patrol', 'follow'];

/** Dá o poder `kind` ao objeto `inst` por `secs` segundos (repetir só renova o tempo). */
export function givePower(rt, inst, kind, secs, mult) {
  if (!inst || inst.dead) return;
  const m = Math.max(1.05, mult || 1.8);
  if (kind === 'life') {
    const h = inst.behs.find((b) => b.type === 'health');
    if (h) { h.hp = Math.min(h.params.max, h.hp + 1); if (h.params.syncVar) rt.setVar(h.params.syncVar, h.hp); }
    rt.particles.emit('coracoes', inst.x, inst.y - inst.h / 2);
    return;
  }
  inst.powers = inst.powers || {};
  const cur = inst.powers[kind];
  if (cur) { cur.left = Math.max(cur.left, secs); return; }
  const pw = { left: secs, restore: [] };
  if (kind === 'speed' || kind === 'jump') {
    for (const b of inst.behs) {
      if (kind === 'speed' && MOVERS.includes(b.type) && typeof b.params.speed === 'number') {
        const base = b.params.speed; b.params = { ...b.params, speed: base * m };
        pw.restore.push(() => { b.params = { ...b.params, speed: base }; });
      }
      if (kind === 'jump' && b.type === 'platform') {
        const base = b.params.jump; b.params = { ...b.params, jump: base * Math.min(m, 1.6) };
        pw.restore.push(() => { b.params = { ...b.params, jump: base }; });
      }
    }
  } else if (kind === 'giant' || kind === 'tiny') {
    const w = inst.w, hh = inst.h, k = kind === 'giant' ? Math.min(m, 2) : 0.55;
    inst.w = w * k; inst.h = hh * k; inst.y -= (inst.h - hh) / 2;
    pw.restore.push(() => { const h0 = inst.h; inst.w = w; inst.h = hh; inst.y -= (hh - h0) / 2; });
  } else if (kind === 'invincible') {
    const h = inst.behs.find((b) => b.type === 'health');
    if (h) { h.inv = Math.max(h.inv || 0, secs); pw.restore.push(() => { h.inv = 0; }); }
    pw.blink = true;
  }
  inst.powers[kind] = pw;
  rt.particles.emit('brilho', inst.x, inst.y);
  rt.powerGotNow = rt.powerGotNow || new Set();
  rt.powerGotNow.add(kind);
}

/** Chamado pelo motor a cada quadro: conta o tempo dos poderes e desfaz no fim. */
export function tickPowers(rt, dt) {
  for (const inst of rt.instances) {
    if (!inst.powers) continue;
    for (const [k, pw] of Object.entries(inst.powers)) {
      pw.left -= dt;
      pw.fx = (pw.fx || 0) + dt;
      if (k === 'speed' && pw.fx > 0.12) { pw.fx = 0; rt.particles.emit('poeira', inst.x, inst.y + inst.h / 2 - 2, { count: 2 }); }
      if (k === 'invincible') {
        const h = inst.behs.find((b) => b.type === 'health');
        if (h) h.inv = Math.max(h.inv || 0, Math.min(pw.left, 0.2));
        inst.opacity = pw.left > 0 ? (Math.floor(pw.left * 12) % 2 ? 0.55 : 1) : 1;
      }
      if (pw.left <= 0) {
        for (const r of pw.restore) r();
        if (k === 'invincible') inst.opacity = 1;
        delete inst.powers[k];
      }
    }
  }
}

defBehavior('power', {
  label: 'Dar poder', group: 'Jogo', icon: 'magic', kinds: ['sprite', 'shape', 'tiled'],
  desc: 'Poção, estrela, cogumelo: dá um poder por alguns segundos quando o jogador encosta ou quando o item é destruído.',
  params: [
    { id: 'power', label: 'Qual poder', type: 'choice', default: 'speed', options: Object.entries(POWERS).map(([value, p]) => ({ value, label: p.label })) },
    { id: 'target', label: 'Quem ganha o poder', type: 'object', default: '' },
    { id: 'secs', label: 'Quantos segundos dura', type: 'number', default: 5, step: 1, quick: [3, 5, 10, 20] },
    { id: 'when', label: 'Quando dar o poder', type: 'choice', default: 'both', options: [{ value: 'both', label: 'ao encostar ou ao ser destruído' }, { value: 'touch', label: 'só ao encostar' }, { value: 'destroy', label: 'só quando for destruído' }] },
    { id: 'mult', label: 'Quanto mais forte (x)', type: 'number', default: 1.8, step: 0.1, advanced: true },
    { id: 'sound', label: 'Som', type: 'sound', default: '' },
  ],
  init(rt, inst, st) { st.used = false; },
  tick(rt, inst, st) {
    const p = st.params;
    if (st.used || inst.dead || !p.target || p.when === 'destroy') return;
    for (const t of rt.instancesOf(p.target)) {
      if (t === inst || !rt.overlap(inst, t)) continue;
      st.used = true;
      fire(rt, inst, st, t);
      rt.destroy(inst);
      break;
    }
  },
  onDestroy(rt, inst, st) {
    const p = st.params;
    if (st.used || !p.target || p.when === 'touch') return;
    st.used = true;
    // quem está mais perto do item ganha o poder
    let best = null, bd = Infinity;
    for (const t of rt.instancesOf(p.target)) { const d = Math.hypot(t.x - inst.x, t.y - inst.y); if (d < bd) { bd = d; best = t; } }
    if (best) fire(rt, inst, st, best);
  },
});

function fire(rt, inst, st, target) {
  const p = st.params;
  if (p.sound) rt.playSound(p.sound);
  givePower(rt, target, p.power, Math.max(0.5, Number(p.secs) || 5), Number(p.mult) || 1.8);
}

defCond('obj.hasPower', {
  cat: 'obj', scope: 'object', label: 'Está com poder', text: '{obj} está com {power}', icon: 'magic',
  params: [{ id: 'power', label: 'poder', type: 'choice', default: 'speed', options: Object.entries(POWERS).map(([value, p]) => ({ value, label: p.label })) }],
  pick: (rt, inst, P) => !!(inst.powers && inst.powers[P.raw('power')]),
});

import { defAct } from './catalog.js';
defAct('obj.givePower', {
  cat: 'obj', scope: 'object', label: 'Dar poder', text: '{obj} ganha {power} por {secs} s', icon: 'magic',
  params: [
    { id: 'power', label: 'poder', type: 'choice', default: 'speed', options: Object.entries(POWERS).map(([value, p]) => ({ value, label: p.label })) },
    { id: 'secs', label: 'segundos', type: 'number', default: 5, step: 1, quick: [3, 5, 10] },
  ],
  run: (rt, inst, P) => givePower(rt, inst, P.raw('power'), Math.max(0.5, P.n('secs')), 1.8),
});
