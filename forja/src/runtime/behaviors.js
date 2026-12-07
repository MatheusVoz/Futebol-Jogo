// =============================================================================
// runtime/behaviors.js — COMPORTAMENTOS prontos (o coração do "sem programar").
// Cada objeto pode ter vários. Ex.: Herói = Plataforma + Câmera + Vida.
// =============================================================================
import { defBehavior } from './catalog.js';

const VISUAL = ['sprite', 'shape', 'tiled', 'text'];
/** Comportamentos que fazem de um objeto um "personagem" (anda sozinho ou pelo jogador). */
const CHARACTER = new Set(['platform', 'eight', 'chaser', 'patrol', 'follow']);
const AUTO_ANIMS = {
  idle: ['parado', 'idle', 'parada'],
  walk: ['andar', 'andando', 'walk', 'correr', 'run'],
  jump: ['pular', 'pulo', 'jump'],
  fall: ['cair', 'caindo', 'fall'],
  hurt: ['dano', 'hurt'],
};
function autoAnim(rt, inst, kind) {
  if (!inst.anims) return;
  if (inst.animLocked && inst.animLocked > rt.time) return;
  if (inst.manualAnim && inst.anim === inst.manualAnim) {
    const a = inst.animDef();
    if (a && !a.loop && !inst.animEnded) return;
  }
  for (const name of AUTO_ANIMS[kind]) if (inst.hasAnim(name)) { inst.setAnim(name); return; }
  if (kind === 'fall') autoAnim(rt, inst, 'jump');
  else if (kind !== 'idle' && kind !== 'walk') autoAnim(rt, inst, 'idle');
}

const overlapsBox = (A, B) => A.l < B.l + B.w && A.l + A.w > B.l && A.t < B.t + B.h && A.t + A.h > B.t;
const boxOf = (s) => s.box();

/** Move a instância no eixo X e resolve colisão com sólidos. Retorna true se bateu. */
function moveX(rt, inst, dx) {
  if (!dx) return false;
  inst.x += dx;
  const b = inst.box();
  const solids = rt.solidsNear(b);
  let hit = false;
  for (const s of solids) {
    if (s === inst) continue;
    const sb = boxOf(s);
    if (!overlapsBox(b, sb)) continue;
    if (dx > 0) inst.x -= b.l + b.w - sb.l; else inst.x += sb.l + sb.w - b.l;
    b.l = inst.box().l;
    hit = true;
  }
  return hit;
}

/** Move no eixo Y. Retorna { floor, ceil, floorInst }. */
function moveY(rt, inst, dy, useJumpThru, prevBottom) {
  const out = { floor: false, ceil: false, floorInst: null };
  if (!dy) return out;
  inst.y += dy;
  const b = inst.box();
  const near = rt.solidsNear(b, true);
  for (const s of near.solids) {
    if (s === inst) continue;
    const sb = boxOf(s);
    if (!overlapsBox(b, sb)) continue;
    if (dy > 0) { inst.y -= b.t + b.h - sb.t; out.floor = true; out.floorInst = s; }
    else { inst.y += sb.t + sb.h - b.t; out.ceil = true; }
    const nb = inst.box(); b.t = nb.t;
  }
  if (useJumpThru && dy > 0) {
    for (const s of near.jt) {
      if (s === inst) continue;
      const sb = boxOf(s);
      if (!overlapsBox(b, sb)) continue;
      if (prevBottom <= sb.t + 1) { inst.y -= b.t + b.h - sb.t; out.floor = true; out.floorInst = s; const nb = inst.box(); b.t = nb.t; }
    }
  }
  return out;
}

/** Existe chão logo abaixo? */
function floorBelow(rt, inst, useJumpThru) {
  const b = inst.box();
  const probe = { l: b.l + 1, t: b.t + b.h, w: Math.max(1, b.w - 2), h: 2 };
  const near = rt.solidsNear(probe, true);
  for (const s of near.solids) if (s !== inst && overlapsBox(probe, boxOf(s))) return s;
  if (useJumpThru) for (const s of near.jt) {
    if (s === inst) continue;
    const sb = boxOf(s);
    if (overlapsBox(probe, sb) && Math.abs(b.t + b.h - sb.t) <= 1.5) return s;
  }
  return null;
}

function carry(inst, st) {
  const f = st.floorInst;
  if (f && !f.dead && (f.x !== f.prevX || f.y !== f.prevY)) {
    inst.x += f.x - f.prevX;
    inst.y += f.y - f.prevY;
  }
}

// ============================================================ PLATAFORMA
defBehavior('platform', {
  label: 'Plataforma', group: 'Movimento', icon: 'platform', kinds: VISUAL,
  desc: 'Personagem de jogo de plataforma: anda, pula e cai. Controlado pelo analógico/setas e botão A.',
  params: [
    { id: 'speed', label: 'Velocidade', type: 'number', default: 160, min: 0, max: 1000 },
    { id: 'jump', label: 'Força do pulo', type: 'number', default: 420, min: 0, max: 2000 },
    { id: 'gravity', label: 'Gravidade', type: 'number', default: 1200, min: 0, max: 5000 },
    { id: 'accel', label: 'Aceleração', type: 'number', default: 1400 },
    { id: 'maxFall', label: 'Queda máxima', type: 'number', default: 700 },
    { id: 'doubleJump', label: 'Pulo duplo', type: 'bool', default: false },
    { id: 'control', label: 'Controlado pelo jogador', type: 'bool', default: true },
    { id: 'jumpOnUp', label: 'Pular com analógico para cima', type: 'bool', default: false },
    { id: 'autoFlip', label: 'Virar para o lado que anda', type: 'bool', default: true },
    { id: 'autoAnim', label: 'Animação automática (parado/andar/pular/cair)', type: 'bool', default: true },
  ],
  init(rt, inst, st) {
    st.vx = 0; st.vy = 0; st.onFloor = false; st.jumps = 0; st.coyote = 0; st.buffer = 0;
    st.simL = false; st.simR = false; st.simJ = false; st.justJumped = false; st.justLanded = false; st.wasFloor = true;
  },
  tick(rt, inst, st, dt) {
    const p = st.params;
    const inp = rt.input;
    let ax = 0, jumpPressed = false, jumpHeld = false;
    if (p.control) {
      ax = Math.abs(inp.axis.x) > 0.2 ? Math.sign(inp.axis.x) * Math.min(1, Math.abs(inp.axis.x) * 1.25) : 0;
      jumpPressed = inp.pressed('A');
      jumpHeld = inp.down('A');
      if (p.jumpOnUp) {
        const up = inp.axis.y < -0.6;
        if (up && !st.upPrev) jumpPressed = true;
        if (up) jumpHeld = true;
        st.upPrev = up;
      }
    }
    if (st.simL) ax = -1;
    if (st.simR) ax = 1;
    if (st.simJ) { jumpPressed = true; jumpHeld = true; }
    st.simL = st.simR = st.simJ = false;

    // horizontal
    const target = ax * p.speed;
    const acc = (ax !== 0 ? p.accel : p.accel * 1.4) * dt;
    if (st.vx < target) st.vx = Math.min(target, st.vx + acc);
    else if (st.vx > target) st.vx = Math.max(target, st.vx - acc);

    // pulo (com tempo de tolerância)
    st.coyote = st.onFloor ? 0.1 : st.coyote - dt;
    st.buffer = jumpPressed ? 0.12 : st.buffer - dt;
    st.justJumped = false;
    if (st.buffer > 0) {
      if (st.coyote > 0) { st.vy = -p.jump; st.coyote = 0; st.buffer = 0; st.jumps = 1; st.onFloor = false; st.justJumped = true; }
      else if (p.doubleJump && st.jumps < 2 && jumpPressed) { st.vy = -p.jump * 0.9; st.jumps = 2; st.buffer = 0; st.justJumped = true; rt.particles.emit('poeira', inst.x, inst.box().t + inst.box().h, { count: 5 }); }
    }
    if (st.forceJump) { st.vy = -st.forceJump; st.forceJump = 0; st.onFloor = false; st.justJumped = true; st.jumps = 1; }
    // pulo variável: soltar cedo corta o pulo
    if (!jumpHeld && st.vy < -p.jump * 0.4 && st.jumps > 0 && !st.bounced) st.vy = -p.jump * 0.4;
    if (st.vy >= 0) st.bounced = false;

    st.vy = Math.min(p.maxFall, st.vy + p.gravity * dt);

    carry(inst, st);

    // movimento em sub-passos
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(st.vx), Math.abs(st.vy)) * dt / 8));
    const sdt = dt / steps;
    let landed = false;
    st.floorInst = null;
    for (let i = 0; i < steps; i++) {
      if (moveX(rt, inst, st.vx * sdt)) { st.vx = 0; st.hitWall = true; }
      const prevBottom = inst.box().t + inst.box().h;
      const r = moveY(rt, inst, st.vy * sdt, true, prevBottom);
      if (r.floor) { st.vy = 0; landed = true; st.floorInst = r.floorInst; }
      if (r.ceil) st.vy = Math.max(0, st.vy);
    }
    if (!landed && st.vy >= 0) {
      const f = floorBelow(rt, inst, true);
      if (f) { landed = true; st.floorInst = f; if (st.vy > 0) st.vy = 0; }
    }
    st.justLanded = landed && !st.wasFloor;
    if (st.justLanded && st.landSpeed > 300) rt.particles.emit('poeira', inst.x, inst.box().t + inst.box().h, { count: 6 });
    st.landSpeed = st.vy;
    st.onFloor = landed;
    st.wasFloor = landed;
    if (landed) st.jumps = 0;

    if (p.autoFlip && Math.abs(st.vx) > 5 && ax !== 0) inst.flip = ax < 0;
    if (p.autoAnim) {
      if (!st.onFloor) autoAnim(rt, inst, st.vy < 0 ? 'jump' : 'fall');
      else if (Math.abs(st.vx) > 10) autoAnim(rt, inst, 'walk');
      else autoAnim(rt, inst, 'idle');
    }
  },
  conds: {
    onFloor: { label: 'Está no chão', text: '{obj} está no chão', icon: 'platform', pick: (rt, inst, st) => st.onFloor },
    jumping: { label: 'Está pulando (subindo)', text: '{obj} está pulando', icon: 'jump', pick: (rt, inst, st) => !st.onFloor && st.vy < 0 },
    falling: { label: 'Está caindo', text: '{obj} está caindo', icon: 'fall', pick: (rt, inst, st) => !st.onFloor && st.vy > 0 },
    moving: { label: 'Está andando', text: '{obj} está andando', icon: 'move', pick: (rt, inst, st) => Math.abs(st.vx) > 5 },
    onJump: { label: 'Ao pular', text: 'Quando {obj} pula', trigger: true, icon: 'jump', pick: (rt, inst, st) => st.justJumped },
    onLand: { label: 'Ao cair no chão', text: 'Quando {obj} cai no chão', trigger: true, icon: 'platform', pick: (rt, inst, st) => st.justLanded },
  },
  acts: {
    jump: { label: 'Pular / quicar', text: '{obj} pula com força {f}', icon: 'jump', params: [{ id: 'f', label: 'força', type: 'number', default: 380 }], run: (rt, inst, st, P) => { st.forceJump = P.n('f'); st.bounced = true; } },
    simulate: { label: 'Simular controle', text: '{obj}: simular {what}', icon: 'gamepad', params: [{ id: 'what', label: 'o quê', type: 'choice', options: [{ value: 'left', label: 'andar p/ esquerda' }, { value: 'right', label: 'andar p/ direita' }, { value: 'jump', label: 'pular' }], default: 'right' }],
      run: (rt, inst, st, P) => { const w = P.raw('what'); if (w === 'left') st.simL = true; else if (w === 'right') st.simR = true; else st.simJ = true; } },
    setSpeed: { label: 'Mudar velocidade', text: 'Velocidade de {obj} = {v}', icon: 'speed', params: [{ id: 'v', label: 'velocidade', type: 'number', default: 200 }], run: (rt, inst, st, P) => { st.params.speed = P.n('v'); } },
    setJump: { label: 'Mudar força do pulo', text: 'Força do pulo de {obj} = {v}', icon: 'jump', params: [{ id: 'v', label: 'força', type: 'number', default: 500 }], run: (rt, inst, st, P) => { st.params.jump = P.n('v'); } },
    setGravity: { label: 'Mudar gravidade', text: 'Gravidade de {obj} = {v}', icon: 'fall', params: [{ id: 'v', label: 'gravidade', type: 'number', default: 1200 }], run: (rt, inst, st, P) => { st.params.gravity = P.n('v'); } },
    stop: { label: 'Parar', text: 'Parar {obj}', icon: 'stop', run: (rt, inst, st) => { st.vx = 0; st.vy = 0; } },
  },
  exprs: { velocidadex: (i, st) => st.vx, velocidadey: (i, st) => st.vy },
});

// ============================================================ 8 DIREÇÕES
defBehavior('eight', {
  label: '8 Direções', group: 'Movimento', icon: 'eight', kinds: VISUAL,
  desc: 'Anda para todos os lados (visão de cima, nave). Controlado pelo analógico/setas.',
  params: [
    { id: 'speed', label: 'Velocidade', type: 'number', default: 150 },
    { id: 'accel', label: 'Aceleração', type: 'number', default: 1200 },
    { id: 'dirs', label: 'Direções', type: 'choice', default: '8', options: [{ value: '8', label: '8 direções' }, { value: '4', label: '4 direções' }, { value: 'h', label: 'só horizontal' }, { value: 'v', label: 'só vertical' }] },
    { id: 'control', label: 'Controlado pelo jogador', type: 'bool', default: true },
    { id: 'rotate', label: 'Girar para onde anda', type: 'bool', default: false },
    { id: 'autoFlip', label: 'Virar para o lado que anda', type: 'bool', default: true },
    { id: 'autoAnim', label: 'Animação automática (parado/andar)', type: 'bool', default: true },
  ],
  init(rt, inst, st) { st.vx = 0; st.vy = 0; st.sim = null; },
  tick(rt, inst, st, dt) {
    const p = st.params;
    let ax = 0, ay = 0;
    if (p.control) { ax = rt.input.axis.x; ay = rt.input.axis.y; }
    if (st.sim) { ax = st.sim.x; ay = st.sim.y; st.sim = null; }
    if (p.dirs === 'h') ay = 0;
    if (p.dirs === 'v') ax = 0;
    if (p.dirs === '4') { if (Math.abs(ax) > Math.abs(ay)) ay = 0; else ax = 0; }
    const len = Math.hypot(ax, ay);
    if (len > 1) { ax /= len; ay /= len; }
    const tx = ax * p.speed, ty = ay * p.speed;
    const acc = p.accel * dt;
    const ap = (v, t) => (v < t ? Math.min(t, v + acc) : Math.max(t, v - acc));
    st.vx = ap(st.vx, tx); st.vy = ap(st.vy, ty);
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(st.vx), Math.abs(st.vy)) * dt / 8));
    for (let i = 0; i < steps; i++) {
      if (moveX(rt, inst, (st.vx * dt) / steps)) st.vx = 0;
      const r = moveY(rt, inst, (st.vy * dt) / steps, false, 0);
      if (r.floor || r.ceil) st.vy = 0;
    }
    const moving = Math.hypot(st.vx, st.vy) > 8;
    if (p.rotate && moving) inst.angle = (Math.atan2(st.vy, st.vx) * 180) / Math.PI;
    else if (p.autoFlip && Math.abs(ax) > 0.2) inst.flip = ax < 0;
    if (p.autoAnim) autoAnim(rt, inst, moving ? 'walk' : 'idle');
  },
  conds: {
    moving: { label: 'Está andando', text: '{obj} está andando', icon: 'move', pick: (rt, inst, st) => Math.hypot(st.vx, st.vy) > 8 },
  },
  acts: {
    simulate: { label: 'Simular direção', text: '{obj}: andar para {dir}', icon: 'gamepad', params: [{ id: 'dir', label: 'direção', type: 'choice', options: [{ value: 'left', label: 'esquerda' }, { value: 'right', label: 'direita' }, { value: 'up', label: 'cima' }, { value: 'down', label: 'baixo' }], default: 'right' }],
      run: (rt, inst, st, P) => { const d = P.raw('dir'); st.sim = { x: d === 'left' ? -1 : d === 'right' ? 1 : 0, y: d === 'up' ? -1 : d === 'down' ? 1 : 0 }; } },
    setSpeed: { label: 'Mudar velocidade', text: 'Velocidade de {obj} = {v}', icon: 'speed', params: [{ id: 'v', label: 'velocidade', type: 'number', default: 200 }], run: (rt, inst, st, P) => { st.params.speed = P.n('v'); } },
    stop: { label: 'Parar', text: 'Parar {obj}', icon: 'stop', run: (rt, inst, st) => { st.vx = 0; st.vy = 0; } },
  },
  exprs: { velocidadex: (i, st) => st.vx, velocidadey: (i, st) => st.vy },
});

// ============================================================ SÓLIDO / PLATAFORMA DE UM LADO
defBehavior('solid', {
  label: 'Sólido', group: 'Colisão', icon: 'solid', kinds: ['sprite', 'shape', 'tiled'],
  desc: 'Ninguém atravessa: chão, paredes, blocos.',
  params: [],
});
defBehavior('jumpthru', {
  label: 'Plataforma de um lado', group: 'Colisão', icon: 'jumpthru', kinds: ['sprite', 'shape', 'tiled'],
  desc: 'Dá para subir por baixo e ficar em cima (pontes, nuvens).',
  params: [],
});

// ============================================================ PROJÉTIL
defBehavior('bullet', {
  label: 'Projétil', group: 'Movimento', icon: 'bullet', kinds: VISUAL,
  desc: 'Anda reto no ângulo do objeto: balas, flechas, bolas de fogo.',
  params: [
    { id: 'speed', label: 'Velocidade', type: 'number', default: 360 },
    { id: 'gravity', label: 'Gravidade', type: 'number', default: 0 },
    { id: 'onSolid', label: 'Ao bater em sólido', type: 'choice', default: 'destroy', options: [{ value: 'destroy', label: 'destruir' }, { value: 'bounce', label: 'quicar' }, { value: 'stop', label: 'parar' }, { value: 'pass', label: 'atravessar' }] },
    { id: 'rotate', label: 'Girar na direção do movimento', type: 'bool', default: false },
    { id: 'life', label: 'Some depois de (s, 0 = nunca)', type: 'number', default: 4 },
  ],
  init(rt, inst, st) {
    const a = ((inst.moveAngle ?? inst.angle) * Math.PI) / 180;
    st.angle = inst.moveAngle ?? inst.angle;
    st.vx = Math.cos(a) * st.params.speed;
    st.vy = Math.sin(a) * st.params.speed;
    st.age = 0;
    st.inited = false;
  },
  tick(rt, inst, st, dt) {
    const p = st.params;
    if (!st.inited) {
      // ângulo pode ter sido ajustado logo após criar
      const a = (st.angle * Math.PI) / 180;
      st.vx = Math.cos(a) * p.speed; st.vy = Math.sin(a) * p.speed; st.inited = true;
    }
    st.age += dt;
    if (p.life > 0 && st.age > p.life) { rt.destroy(inst); return; }
    st.vy += p.gravity * dt;
    if (p.onSolid === 'pass') { inst.x += st.vx * dt; inst.y += st.vy * dt; }
    else {
      const hx = moveX(rt, inst, st.vx * dt);
      const r = moveY(rt, inst, st.vy * dt, false, 0);
      if (hx || r.floor || r.ceil) {
        if (p.onSolid === 'destroy') { rt.particles.emit('faiscas', inst.x, inst.y, { count: 6 }); rt.destroy(inst); return; }
        if (p.onSolid === 'stop') { st.vx = 0; st.vy = 0; }
        if (p.onSolid === 'bounce') { if (hx) st.vx = -st.vx; if (r.floor || r.ceil) st.vy = -st.vy * (p.gravity ? 0.85 : 1); }
      }
    }
    if (p.rotate && (st.vx || st.vy)) inst.angle = (Math.atan2(st.vy, st.vx) * 180) / Math.PI;
  },
  acts: {
    setSpeed: { label: 'Mudar velocidade', text: 'Velocidade do projétil {obj} = {v}', icon: 'speed', params: [{ id: 'v', label: 'velocidade', type: 'number', default: 400 }],
      run: (rt, inst, st, P) => { const len = Math.hypot(st.vx, st.vy) || 1; const v = P.n('v'); st.params.speed = v; st.vx = (st.vx / len) * v; st.vy = (st.vy / len) * v; } },
    setAngle: { label: 'Mudar direção', text: 'Direção do projétil {obj} = {a}°', icon: 'rotate', params: [{ id: 'a', label: 'graus', type: 'number', default: 0 }],
      run: (rt, inst, st, P) => { st.angle = P.n('a'); st.inited = false; } },
    bounceOff: {
      label: 'Rebater em', text: '{obj} rebate em {other} ({mode})', icon: 'bullet',
      help: 'Use junto com "Ao colidir". "Como raquete": a bola sai para o lado em que bateu.',
      params: [
        { id: 'other', label: 'em quem', type: 'object', default: '' },
        { id: 'mode', label: 'como', type: 'choice', default: 'normal', options: [{ value: 'normal', label: 'quicar normal' }, { value: 'paddle', label: 'como raquete' }] },
      ],
      run: (rt, inst, st, P, ctx) => {
        const id = P.raw('other');
        if (!id) return;
        const a = inst.box(), ax = a.l + a.w / 2, ay = a.t + a.h / 2;
        let best = null, bd = Infinity;
        for (const o of rt.picked(ctx, id)) {
          if (o === inst) continue;
          const b = o.box();
          const d = Math.hypot(b.l + b.w / 2 - ax, b.t + b.h / 2 - ay);
          if (d < bd) { bd = d; best = o; }
        }
        if (!best) return;
        if (!st.inited) { const r = (st.angle * Math.PI) / 180; st.vx = Math.cos(r) * st.params.speed; st.vy = Math.sin(r) * st.params.speed; st.inited = true; }
        const b = best.box(), bx = b.l + b.w / 2, by = b.t + b.h / 2;
        const spd = Math.hypot(st.vx, st.vy) || st.params.speed;
        if (P.raw('mode') === 'paddle' && b.h > b.w) {
          // raquete em pé (ping-pong): sai para o lado, com ângulo pelo ponto onde bateu
          const left = ax <= bx;
          const k = Math.max(-1, Math.min(1, (ay - by) / (b.h / 2 || 1)));
          const sp = Math.min(spd * 1.05, st.params.speed * 2.2);
          const ang = (left ? 180 - k * 55 : k * 55) * Math.PI / 180;
          st.vx = Math.cos(ang) * sp; st.vy = Math.sin(ang) * sp;
          inst.x += left ? (b.l - (a.l + a.w)) - 1 : (b.l + b.w - a.l) + 1;
        } else if (P.raw('mode') === 'paddle') {
          const above = ay <= by;
          const k = Math.max(-1, Math.min(1, (ax - bx) / (b.w / 2 || 1)));
          const ang = ((above ? -90 : 90) + k * 60 * (above ? 1 : -1)) * Math.PI / 180;
          st.vx = Math.cos(ang) * spd; st.vy = Math.sin(ang) * spd;
          inst.y += above ? (b.t - (a.t + a.h)) - 1 : (b.t + b.h - a.t) + 1;
        } else {
          const ox = Math.min(a.l + a.w, b.l + b.w) - Math.max(a.l, b.l);
          const oy = Math.min(a.t + a.h, b.t + b.h) - Math.max(a.t, b.t);
          if (ox < oy) { st.vx = (ax < bx ? -1 : 1) * Math.abs(st.vx); inst.x += (ax < bx ? -ox : ox); }
          else { st.vy = (ay < by ? -1 : 1) * Math.abs(st.vy); inst.y += (ay < by ? -oy : oy); }
        }
        st.angle = Math.atan2(st.vy, st.vx) * 180 / Math.PI;
      } },
  },
  exprs: { velocidadex: (i, st) => st.vx, velocidadey: (i, st) => st.vy },
});

// ============================================================ PATRULHA
defBehavior('patrol', {
  label: 'Patrulha', group: 'Inimigos', icon: 'patrol', kinds: VISUAL,
  desc: 'Anda de um lado para o outro e vira nas paredes e beiradas.',
  params: [
    { id: 'speed', label: 'Velocidade', type: 'number', default: 50 },
    { id: 'gravity', label: 'Gravidade (0 = flutua)', type: 'number', default: 1200 },
    { id: 'edges', label: 'Virar na beirada', type: 'bool', default: true },
    { id: 'distance', label: 'Distância máxima (0 = livre)', type: 'number', default: 0 },
    { id: 'vertical', label: 'Andar na vertical', type: 'bool', default: false },
    { id: 'startLeft', label: 'Começar indo para a esquerda', type: 'bool', default: true },
    { id: 'autoFlip', label: 'Virar o desenho', type: 'bool', default: true },
  ],
  init(rt, inst, st) { st.dir = st.params.startLeft ? -1 : 1; st.vy = 0; st.ox = inst.x; st.oy = inst.y; },
  tick(rt, inst, st, dt) {
    const p = st.params;
    if (p.vertical) {
      const before = inst.y;
      const r = moveY(rt, inst, st.dir * p.speed * dt, false, 0);
      if (r.floor || r.ceil || (p.distance > 0 && Math.abs(inst.y - st.oy) > p.distance && Math.sign(inst.y - st.oy) === st.dir)) { st.dir *= -1; if (!r.floor && !r.ceil) inst.y = before; }
      return;
    }
    const grounded = p.gravity > 0 ? floorBelow(rt, inst, true) : true;
    if (grounded && grounded !== true) carry(inst, { floorInst: grounded });
    const hit = moveX(rt, inst, st.dir * p.speed * dt);
    let turn = hit;
    if (!turn && p.edges && p.gravity > 0 && grounded) {
      const b = inst.box();
      const probe = { l: st.dir > 0 ? b.l + b.w : b.l - 2, t: b.t + b.h, w: 2, h: 4 };
      const near = rt.solidsNear(probe, true);
      const ok = near.solids.some((s) => s !== inst && overlapsBox(probe, s.box())) || near.jt.some((s) => s !== inst && overlapsBox(probe, s.box()));
      if (!ok) turn = true;
    }
    if (!turn && p.distance > 0 && Math.abs(inst.x - st.ox) > p.distance && Math.sign(inst.x - st.ox) === st.dir) turn = true;
    if (turn) st.dir *= -1;
    if (p.gravity > 0) {
      st.vy = Math.min(700, st.vy + p.gravity * dt);
      const prevBottom = inst.box().t + inst.box().h;
      const r = moveY(rt, inst, st.vy * dt, true, prevBottom);
      if (r.floor || r.ceil) st.vy = 0;
    }
    if (p.autoFlip) inst.flip = st.dir > 0 ? !!inst.obj.props.facesLeft : !inst.obj.props.facesLeft;
    autoAnim(rt, inst, 'walk');
  },
  acts: {
    reverse: { label: 'Virar', text: '{obj} vira para o outro lado', icon: 'flip', run: (rt, inst, st) => { st.dir *= -1; } },
    setSpeed: { label: 'Mudar velocidade', text: 'Velocidade da patrulha de {obj} = {v}', icon: 'speed', params: [{ id: 'v', label: 'velocidade', type: 'number', default: 80 }], run: (rt, inst, st, P) => { st.params.speed = P.n('v'); } },
  },
});

// ============================================================ PERSEGUIR
defBehavior('follow', {
  label: 'Perseguir', group: 'Inimigos', icon: 'follow', kinds: VISUAL,
  desc: 'Vai atrás de outro objeto quando ele chega perto.',
  params: [
    { id: 'target', label: 'Alvo', type: 'object', default: '' },
    { id: 'speed', label: 'Velocidade', type: 'number', default: 70 },
    { id: 'range', label: 'Alcance (0 = sempre)', type: 'number', default: 220 },
    { id: 'onlyX', label: 'Só na horizontal', type: 'bool', default: false },
    { id: 'solids', label: 'Bater em sólidos', type: 'bool', default: true },
    { id: 'autoFlip', label: 'Virar o desenho', type: 'bool', default: true },
  ],
  init(rt, inst, st) { st.chasing = false; },
  tick(rt, inst, st, dt) {
    const p = st.params;
    const list = p.target ? rt.instancesOf(p.target) : [];
    let t = null, bd = Infinity;
    for (const o of list) { const d = Math.hypot(o.x - inst.x, o.y - inst.y); if (d < bd) { bd = d; t = o; } }
    st.chasing = !!t && (p.range <= 0 || bd < p.range) && bd > 2;
    if (!st.chasing) { autoAnim(rt, inst, 'idle'); return; }
    let dx = t.x - inst.x, dy = p.onlyX ? 0 : t.y - inst.y;
    const len = Math.hypot(dx, dy) || 1;
    dx = (dx / len) * p.speed * dt; dy = (dy / len) * p.speed * dt;
    if (p.solids) { moveX(rt, inst, dx); moveY(rt, inst, dy, false, 0); }
    else { inst.x += dx; inst.y += dy; }
    if (p.autoFlip && Math.abs(dx) > 0.01) inst.flip = dx > 0 ? !!inst.obj.props.facesLeft : !inst.obj.props.facesLeft;
    autoAnim(rt, inst, 'walk');
  },
  conds: {
    chasing: { label: 'Está perseguindo', text: '{obj} está perseguindo', icon: 'follow', pick: (rt, inst, st) => st.chasing },
  },
});

// ============================================================ CÂMERA
defBehavior('camera', {
  label: 'Câmera segue', group: 'Câmera', icon: 'camera', kinds: VISUAL,
  desc: 'A tela acompanha este objeto.',
  params: [
    { id: 'smooth', label: 'Suavidade (0 = grudada, 0.9 = bem suave)', type: 'number', default: 0.12, min: 0, max: 0.95, step: 0.05 },
    { id: 'offsetY', label: 'Deslocamento vertical', type: 'number', default: 0 },
  ],
});

// ============================================================ GIRAR / FLUTUAR
defBehavior('rotate', {
  label: 'Girar', group: 'Efeitos', icon: 'rotate', kinds: VISUAL,
  desc: 'Gira sem parar.',
  params: [{ id: 'speed', label: 'Graus por segundo', type: 'number', default: 90 }],
  tick(rt, inst, st, dt) { inst.angle = (inst.angle + st.params.speed * dt) % 360; },
});
defBehavior('sine', {
  label: 'Flutuar', group: 'Efeitos', icon: 'sine', kinds: ['sprite', 'shape', 'tiled', 'text', 'bar', 'button'],
  desc: 'Balança suavemente: sobe e desce, vai e volta, pulsa. Em sólidos vira plataforma móvel.',
  params: [
    { id: 'prop', label: 'O quê', type: 'choice', default: 'y', options: [{ value: 'y', label: 'sobe e desce' }, { value: 'x', label: 'vai e volta' }, { value: 'size', label: 'pulsar tamanho' }, { value: 'angle', label: 'balançar ângulo' }, { value: 'opacity', label: 'piscar suave' }] },
    { id: 'amount', label: 'Quanto', type: 'number', default: 8 },
    { id: 'period', label: 'Tempo de um ciclo (s)', type: 'number', default: 2 },
    { id: 'random', label: 'Começar em ponto aleatório', type: 'bool', default: true },
  ],
  init(rt, inst, st) { st.t = st.params.random ? Math.random() * st.params.period : 0; st.bx = inst.x; st.by = inst.y; st.bw = inst.w; st.bh = inst.h; st.ba = inst.angle; st.last = 0; },
  tick(rt, inst, st, dt) {
    const p = st.params;
    st.t += dt;
    const v = Math.sin((st.t / Math.max(0.05, p.period)) * Math.PI * 2);
    const d = v * p.amount;
    const delta = d - st.last;
    st.last = d;
    switch (p.prop) {
      case 'x': inst.x += delta; break;
      case 'size': { const k = 1 + (v * p.amount) / 100; inst.w = st.bw * k; inst.h = st.bh * k; break; }
      case 'angle': inst.angle = st.ba + d; break;
      case 'opacity': inst.opacity = Math.max(0, Math.min(1, 1 - (v * 0.5 + 0.5) * (p.amount / 100))); break;
      default: inst.y += delta;
    }
  },
});

// ============================================================ LIMITES DA CENA
defBehavior('bound', {
  label: 'Não sair da tela', group: 'Colisão', icon: 'bound', kinds: VISUAL,
  desc: 'Não deixa o objeto sair da cena (ou da tela visível).',
  params: [{ id: 'mode', label: 'Limite', type: 'choice', default: 'scene', options: [{ value: 'scene', label: 'área da cena' }, { value: 'screen', label: 'tela visível' }] }],
  tick(rt, inst, st) {
    const b = inst.box();
    let L = 0, T = 0, R = rt.scene.width, B = rt.scene.height;
    if (st.params.mode === 'screen') { L = rt.camLeft(); T = rt.camTop(); R = L + rt.view.visW / rt.cam.zoom; B = T + rt.view.visH / rt.cam.zoom; }
    if (b.l < L) inst.x += L - b.l;
    if (b.l + b.w > R) inst.x -= b.l + b.w - R;
    if (b.t < T) inst.y += T - b.t;
    if (b.t + b.h > B) inst.y -= b.t + b.h - B;
  },
});
defBehavior('wrap', {
  label: 'Atravessar bordas', group: 'Colisão', icon: 'wrap', kinds: VISUAL,
  desc: 'Saiu por um lado, aparece do outro (estilo jogos clássicos de nave).',
  params: [],
  tick(rt, inst) {
    const W = rt.scene.width, H = rt.scene.height, m = Math.max(inst.w, inst.h) / 2;
    if (inst.x < -m) inst.x += W + m * 2; else if (inst.x > W + m) inst.x -= W + m * 2;
    if (inst.y < -m) inst.y += H + m * 2; else if (inst.y > H + m) inst.y -= H + m * 2;
  },
});
defBehavior('destroyOutside', {
  label: 'Destruir fora da cena', group: 'Colisão', icon: 'outside', kinds: VISUAL,
  desc: 'Some quando sai da área da cena (ótimo para balas e inimigos).',
  params: [{ id: 'margin', label: 'Margem', type: 'number', default: 64 }],
  tick(rt, inst, st) {
    const m = st.params.margin, b = inst.box();
    if (b.l + b.w < -m || b.l > rt.scene.width + m || b.t + b.h < -m || b.t > rt.scene.height + m) rt.destroy(inst);
  },
});

// ============================================================ VIDA
defBehavior('health', {
  label: 'Vida', group: 'Jogo', icon: 'heart', kinds: VISUAL,
  desc: 'Pontos de vida, dano com piscada de invencibilidade e morte.',
  params: [
    { id: 'hp', label: 'Vida', type: 'number', default: 3 },
    { id: 'max', label: 'Vida máxima', type: 'number', default: 3 },
    { id: 'invuln', label: 'Invencível após dano (s)', type: 'number', default: 1 },
    { id: 'onDeath', label: 'Quando a vida acabar', type: 'choice', default: 'restart', options: [{ value: 'restart', label: 'reiniciar a cena' }, { value: 'destroy', label: 'destruir o objeto' }, { value: 'nothing', label: 'nada (use eventos)' }] },
    { id: 'knockback', label: 'Empurrão ao levar dano', type: 'number', default: 200 },
    { id: 'syncVar', label: 'Copiar vida para variável global', type: 'var', default: '' },
  ],
  init(rt, inst, st) {
    st.hp = st.params.hp; st.inv = 0; st.hurtF = -1; st.deathF = -1; st.dead = false;
    if (st.params.syncVar) rt.setVar(st.params.syncVar, st.hp);
  },
  tick(rt, inst, st, dt) {
    if (st.inv > 0) st.inv -= dt;
    if (st.params.syncVar && rt.getVar(st.params.syncVar) !== st.hp) {
      // a variável pode ter sido mudada por eventos (ex.: pegar coração)
      if (st.lastSync !== undefined && rt.getVar(st.params.syncVar) !== st.lastSync) st.hp = Math.min(st.params.max, Number(rt.getVar(st.params.syncVar)) || 0);
      else rt.setVar(st.params.syncVar, st.hp);
    }
    st.lastSync = st.hp;
  },
  conds: {
    onHurt: { label: 'Ao levar dano', text: 'Quando {obj} leva dano', trigger: true, icon: 'hurt', pick: (rt, inst, st) => st.hurtF >= rt.frame - 1 },
    onDeath: { label: 'Quando a vida acabar', text: 'Quando a vida de {obj} acabar', trigger: true, icon: 'skull', pick: (rt, inst, st) => st.deathF >= rt.frame - 1 },
    compare: { label: 'Comparar vida', text: 'Vida de {obj} {op} {v}', icon: 'heart', params: [{ id: 'op', label: 'comparação', type: 'compare', default: '<=' }, { id: 'v', label: 'valor', type: 'number', default: 1 }],
      pick: (rt, inst, st, P) => { const a = st.hp, b = P.n('v'); switch (P.raw('op')) { case '=': return a === b; case '!=': return a !== b; case '<': return a < b; case '<=': return a <= b; case '>': return a > b; default: return a >= b; } } },
    invulnerable: { label: 'Está invencível', text: '{obj} está invencível', icon: 'shield', pick: (rt, inst, st) => st.inv > 0 },
  },
  acts: {
    damage: { label: 'Causar dano', text: 'Tirar {n} de vida de {obj}', icon: 'hurt', params: [{ id: 'n', label: 'dano', type: 'number', default: 1 }], run: (rt, inst, st, P) => damage(rt, inst, st, P.n('n'), null) },
    heal: { label: 'Curar', text: 'Dar {n} de vida a {obj}', icon: 'heart', params: [{ id: 'n', label: 'vida', type: 'number', default: 1 }], run: (rt, inst, st, P) => { st.hp = Math.min(st.params.max, st.hp + P.n('n')); syncHp(rt, st); } },
    setHp: { label: 'Definir vida', text: 'Vida de {obj} = {n}', icon: 'heart', params: [{ id: 'n', label: 'vida', type: 'number', default: 3 }], run: (rt, inst, st, P) => { st.hp = Math.min(st.params.max, P.n('n')); syncHp(rt, st); } },
    setMax: { label: 'Definir vida máxima', text: 'Vida máxima de {obj} = {n}', icon: 'heart', params: [{ id: 'n', label: 'vida', type: 'number', default: 5 }], run: (rt, inst, st, P) => { st.params.max = P.n('n'); } },
  },
  exprs: { vida: (i, st) => st.hp, vidamax: (i, st) => st.params.max },
});
function syncHp(rt, st) { if (st.params.syncVar) { rt.setVar(st.params.syncVar, st.hp); st.lastSync = st.hp; } }

/** Aplica dano respeitando invencibilidade. Exportado para Perigo/Coletável. */
export function damage(rt, inst, st, n, src) {
  if (st.dead || st.inv > 0 || n <= 0) return false;
  st.hp -= n;
  st.inv = st.params.invuln;
  st.hurtF = rt.frame;
  syncHp(rt, st);
  if (st.params.invuln > 0) inst.blinkT = st.params.invuln;
  rt.particles.emit('faiscas', inst.x, inst.y, { count: 8 });
  if (src && st.params.knockback) {
    const plat = rt.behState(inst, 'platform');
    const dir = inst.x < src.x ? -1 : 1;
    if (plat) { plat.vx = dir * st.params.knockback; plat.vy = -st.params.knockback * 1.2; plat.onFloor = false; }
    else inst.x += dir * 8;
  }
  if (st.hp <= 0) {
    st.hp = 0; st.dead = true; st.deathF = rt.frame;
    rt.particles.emit('explosao', inst.x, inst.y, { scale: 0.7 });
    const od = st.params.onDeath;
    if (od === 'restart') { inst.visible = false; inst.behs.forEach((b) => { if (b.type !== 'health') b.enabled = false; }); rt.waits.push({ at: rt.time + 0.6, ev: { acts: [{ type: 'sys.restart', params: {} }], subs: [] }, start: 0, ctx: { sol: new Map() } }); }
    else if (od === 'destroy') rt.destroySoon(inst);
  }
  return true;
}

// ============================================================ PERIGO (dano ao encostar)
defBehavior('hazard', {
  label: 'Perigo', group: 'Inimigos', icon: 'hazard', kinds: VISUAL,
  desc: 'Machuca quem encostar (espinhos, inimigos, lava). Pode ser derrotado pulando em cima.',
  params: [
    { id: 'target', label: 'Machuca', type: 'object', default: '' },
    { id: 'damage', label: 'Dano', type: 'number', default: 1 },
    { id: 'stomp', label: 'Pode ser derrotado pulando em cima', type: 'bool', default: false },
    { id: 'bounce', label: 'Força do quique ao pisar', type: 'number', default: 360 },
    { id: 'noHealth', label: 'Se o alvo não tiver Vida', type: 'choice', default: 'restart', options: [{ value: 'restart', label: 'reiniciar a cena' }, { value: 'destroy', label: 'destruir o alvo' }] },
  ],
  init(rt, inst, st) { st.stompedF = -1; },
  tick(rt, inst, st) {
    const p = st.params;
    if (!p.target) return;
    for (const t of rt.instancesOf(p.target)) {
      if (t === inst || !t.visible || !rt.overlap(inst, t)) continue;
      const plat = rt.behState(t, 'platform');
      if (p.stomp && plat) {
        const tb = t.box(), ib = inst.box();
        const prevBottom = tb.t + tb.h - (t.y - t.prevY);
        if ((plat.vy > 0 || t.y > t.prevY) && prevBottom <= ib.t + ib.h * 0.5 + 2) {
          plat.vy = -p.bounce; plat.onFloor = false; plat.bounced = true; plat.jumps = 1;
          st.stompedF = rt.frame;
          rt.particles.emit('poeira', inst.x, ib.t, { count: 10 });
          rt.particles.emit('brilho', inst.x, inst.y, { count: 6 });
          const hp = rt.behState(inst, 'health');
          if (hp) damage(rt, inst, hp, 1, null); else rt.destroySoon(inst);
          continue;
        }
      }
      const hst = rt.behState(t, 'health');
      if (hst) damage(rt, t, hst, p.damage, inst);
      else if (p.noHealth === 'destroy') { rt.particles.emit('explosao', t.x, t.y, { scale: 0.6 }); rt.destroy(t); }
      else if (!rt.pendingRestart && !rt.trans) { rt.particles.emit('explosao', t.x, t.y, { scale: 0.6 }); t.visible = false; rt.pendingRestart = true; }
    }
  },
  conds: {
    stomped: { label: 'Ao ser pisado', text: 'Quando {obj} é pisado', trigger: true, icon: 'jump', pick: (rt, inst, st) => st.stompedF >= rt.frame - 1 },
  },
});

// ============================================================ ACOMPANHAR (goleiro, raquete do robô)
defBehavior('track', {
  label: 'Acompanhar', group: 'Movimento', icon: 'near', kinds: VISUAL,
  desc: 'Anda numa linha só (para cima e baixo, ou para os lados) seguindo outro objeto. Bom para goleiro e raquete do robô.',
  params: [
    { id: 'target', label: 'Seguir', type: 'object', default: '' },
    { id: 'axis', label: 'Direção', type: 'choice', default: 'y', options: [{ value: 'y', label: 'para cima e baixo' }, { value: 'x', label: 'para os lados' }] },
    { id: 'speed', label: 'Velocidade', type: 'number', default: 180 },
  ],
  tick(rt, inst, st, dt) {
    const p = st.params;
    const t = p.target ? rt.instancesOf(p.target)[0] : null;
    if (!t) return;
    const ax = p.axis === 'x' ? 'x' : 'y';
    const d = t[ax] - inst[ax], m = p.speed * dt;
    inst[ax] += Math.max(-m, Math.min(m, d));
    const hw = Math.abs(inst.w) / 2, hh = Math.abs(inst.h) / 2;
    if (ax === 'y') inst.y = Math.max(hh, Math.min(rt.scene.height - hh, inst.y));
    else inst.x = Math.max(hw, Math.min(rt.scene.width - hw, inst.x));
  },
});

// ============================================================ COLETÁVEL
defBehavior('collect', {
  label: 'Coletável', group: 'Jogo', icon: 'coin', kinds: VISUAL,
  desc: 'Some quando alguém pega e soma pontos numa variável (moedas, gemas, estrelas).',
  params: [
    { id: 'by', label: 'Quem coleta', type: 'object', default: '' },
    { id: 'var', label: 'Somar na variável', type: 'var', default: '' },
    { id: 'amount', label: 'Quanto soma', type: 'number', default: 1 },
    { id: 'sound', label: 'Som', type: 'sound', default: '' },
    { id: 'effect', label: 'Efeito', type: 'particle', default: 'brilho' },
    { id: 'heal', label: 'Cura quem pega (vida)', type: 'number', default: 0 },
  ],
  init(rt, inst, st) { st.gotF = -1; },
  tick(rt, inst, st) {
    const p = st.params;
    if (!p.by || inst.dead || inst.dying) return;
    for (const t of rt.instancesOf(p.by)) {
      if (!rt.overlap(inst, t)) continue;
      if (p.var) rt.setVar(p.var, (Number(rt.getVar(p.var)) || 0) + p.amount);
      if (p.heal) { const h = rt.behState(t, 'health'); if (h) { h.hp = Math.min(h.params.max, h.hp + p.heal); syncHp(rt, h); } }
      if (p.sound) rt.playSound(p.sound);
      if (p.effect) rt.particles.emit(p.effect, inst.x, inst.y);
      st.gotF = rt.frame;
      rt.destroySoon(inst);
      break;
    }
  },
  conds: {
    collected: { label: 'Ao ser pego', text: 'Quando {obj} é pego', trigger: true, icon: 'coin', pick: (rt, inst, st) => st.gotF >= rt.frame - 1 },
  },
});

// ============================================================ ATIRADOR
defBehavior('shooter', {
  label: 'Atirador', group: 'Inimigos', icon: 'shooter', kinds: VISUAL,
  desc: 'Cria projéteis sozinho de tempos em tempos (torretas, inimigos, nave com tiro automático).',
  params: [
    { id: 'bullet', label: 'Objeto do tiro', type: 'object', default: '' },
    { id: 'interval', label: 'Intervalo (s)', type: 'number', default: 1.5 },
    { id: 'aim', label: 'Mirar em', type: 'object', default: '' },
    { id: 'angle', label: 'Ângulo fixo (se não mirar)', type: 'number', default: 180 },
    { id: 'range', label: 'Alcance (0 = sempre)', type: 'number', default: 300 },
    { id: 'sound', label: 'Som', type: 'sound', default: '' },
  ],
  init(rt, inst, st) { st.t = Math.random() * st.params.interval; },
  tick(rt, inst, st, dt) {
    const p = st.params;
    st.t += dt;
    if (st.t < p.interval || !p.bullet) return;
    const obj = rt.project.objects[p.bullet];
    if (!obj) return;
    let ang = p.angle;
    if (p.aim) {
      let t = null, bd = Infinity;
      for (const o of rt.instancesOf(p.aim)) { const d = Math.hypot(o.x - inst.x, o.y - inst.y); if (d < bd) { bd = d; t = o; } }
      if (!t || (p.range > 0 && bd > p.range)) return;
      ang = (Math.atan2(t.y - inst.y, t.x - inst.x) * 180) / Math.PI;
    } else if (p.range > 0) {
      const L = rt.camLeft(), T = rt.camTop();
      if (inst.x < L - p.range || inst.x > L + rt.view.visW + p.range || inst.y < T - p.range || inst.y > T + rt.view.visH + p.range) return;
    }
    st.t = 0;
    const b = rt.createInstance(obj, inst.x, inst.y, inst.layer);
    b.angle = ang;
    const bs = b.behs.find((x) => x.type === 'bullet');
    if (bs) { bs.angle = ang; bs.inited = false; if (!bs.params.rotate) b.angle = 0; }
    if (p.sound) rt.playSound(p.sound, { vol: 0.6 });
  },
});

// ============================================================ GERADOR
defBehavior('spawner', {
  label: 'Gerador', group: 'Jogo', icon: 'spawner', kinds: VISUAL,
  desc: 'Cria objetos sem parar (inimigos que caem, moedas, obstáculos de corrida infinita).',
  params: [
    { id: 'object', label: 'Objeto criado', type: 'object', default: '' },
    { id: 'interval', label: 'Intervalo (s)', type: 'number', default: 2 },
    { id: 'spreadX', label: 'Variação aleatória em X', type: 'number', default: 0 },
    { id: 'spreadY', label: 'Variação aleatória em Y', type: 'number', default: 0 },
    { id: 'max', label: 'Máximo na cena (0 = sem limite)', type: 'number', default: 20 },
    { id: 'hide', label: 'Esconder o gerador', type: 'bool', default: true },
  ],
  init(rt, inst, st) { st.t = 0; if (st.params.hide) inst.visible = false; },
  tick(rt, inst, st, dt) {
    const p = st.params;
    st.t += dt;
    if (st.t < p.interval || !p.object) return;
    st.t = 0;
    const obj = rt.project.objects[p.object];
    if (!obj) return;
    if (p.max > 0 && rt.instancesOf(obj.id).length >= p.max) return;
    const x = inst.x + (Math.random() * 2 - 1) * p.spreadX;
    const y = inst.y + (Math.random() * 2 - 1) * p.spreadY;
    const n = rt.createInstance(obj, x, y, inst.layer);
    n.angle = inst.angle;
    const bs = n.behs.find((b) => b.type === 'bullet');
    if (bs) { bs.angle = inst.angle; bs.inited = false; }
  },
});

// ============================================================ ARRASTÁVEL
defBehavior('drag', {
  label: 'Arrastável', group: 'Toque', icon: 'drag', kinds: ['sprite', 'shape', 'tiled', 'text'],
  desc: 'Pode ser arrastado com o dedo (quebra-cabeças, cartas, peças).',
  params: [{ id: 'axis', label: 'Eixo', type: 'choice', default: 'both', options: [{ value: 'both', label: 'livre' }, { value: 'x', label: 'só horizontal' }, { value: 'y', label: 'só vertical' }] }],
  init(rt, inst, st) { st.ptr = null; st.dragging = false; },
  tick(rt, inst, st) {
    const inp = rt.input;
    if (st.ptr === null) {
      for (const p of inp.tapEvents) {
        if (p.claim) continue;
        if (rt.hitTest(inst, p.x, p.y)) {
          const w = rt.screenToWorld(p.x, p.y, rt.layerById[inst.layer]);
          st.ptr = p.id; st.ox = inst.x - w.x; st.oy = inst.y - w.y; st.dragging = true; st.startF = rt.frame;
          p.claim = 'drag';
          inst.z = rt.zCounter++;
          break;
        }
      }
    }
    if (st.ptr !== null) {
      const p = inp.pointers.get(st.ptr);
      if (!p) { st.ptr = null; st.dragging = false; st.dropF = rt.frame; return; }
      const w = rt.screenToWorld(p.x, p.y, rt.layerById[inst.layer]);
      if (st.params.axis !== 'y') inst.x = w.x + st.ox;
      if (st.params.axis !== 'x') inst.y = w.y + st.oy;
    }
  },
  conds: {
    dragging: { label: 'Está sendo arrastado', text: '{obj} está sendo arrastado', icon: 'drag', pick: (rt, inst, st) => st.dragging },
    dropped: { label: 'Ao soltar', text: 'Quando {obj} é solto', trigger: true, icon: 'drag', pick: (rt, inst, st) => st.dropF >= rt.frame - 1 },
  },
});

// ============================================================ FÍSICA SIMPLES
defBehavior('physics', {
  label: 'Física (quicar)', group: 'Movimento', icon: 'ball', kinds: VISUAL,
  desc: 'Cai com gravidade, quica nos sólidos e pode receber chutes/impulsos (bolas, caixas, pedras).',
  params: [
    { id: 'gravity', label: 'Gravidade', type: 'number', default: 900 },
    { id: 'bounce', label: 'Quique (0 a 1)', type: 'number', default: 0.6, step: 0.1 },
    { id: 'friction', label: 'Atrito no chão', type: 'number', default: 0.4, step: 0.1 },
    { id: 'roll', label: 'Rolar (girar ao andar)', type: 'bool', default: true },
    { id: 'pushBy', label: 'Empurrado por', type: 'object', default: '' },
    { id: 'pushBy2', label: 'Também empurrado por', type: 'object', default: '' },
    { id: 'pushAll', label: 'Chutável por qualquer personagem', type: 'bool', default: false },
  ],
  init(rt, inst, st) { st.vx = 0; st.vy = 0; },
  tick(rt, inst, st, dt) {
    const p = st.params;
    st.vy += p.gravity * dt;
    const pushers = [];
    for (const pid of [p.pushBy, p.pushBy2]) if (pid) pushers.push(...rt.instancesOf(pid));
    if (p.pushAll === true || p.pushAll === 'true') {
      for (const o of rt.instances) if (!o.dead && o !== inst && o.behs.some((b) => b.enabled && CHARACTER.has(b.type)) && !pushers.includes(o)) pushers.push(o);
    }
    {
      for (const o of pushers) {
        if (o === inst || !rt.overlap(inst, o)) continue;
        const dx = inst.x - o.x, dy = inst.y - o.y, len = Math.hypot(dx, dy) || 1;
        const ov = (o.x - o.prevX) / dt;
        const ovy = (o.y - o.prevY) / dt;
        const force = Math.max(160, Math.hypot(ov, ovy) * 1.3);
        st.vx = (dx / len) * force;
        st.vy = Math.min(st.vy, (dy / len) * force - 120);
        inst.x += (dx / len) * 2;
      }
    }
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(st.vx), Math.abs(st.vy)) * dt / 6));
    let grounded = false;
    for (let i = 0; i < steps; i++) {
      if (moveX(rt, inst, (st.vx * dt) / steps)) st.vx = -st.vx * p.bounce;
      const r = moveY(rt, inst, (st.vy * dt) / steps, true, inst.box().t + inst.box().h);
      if (r.floor) { grounded = true; st.vy = Math.abs(st.vy) > 60 ? -st.vy * p.bounce : 0; }
      if (r.ceil) st.vy = -st.vy * p.bounce;
    }
    if (grounded || floorBelow(rt, inst, true)) st.vx *= Math.max(0, 1 - p.friction * dt * 4);
    if (Math.abs(st.vx) < 2) st.vx = 0;
    if (p.roll) inst.angle += (st.vx * dt * 180) / (Math.PI * Math.max(4, Math.abs(inst.w) / 2));
  },
  acts: {
    impulse: { label: 'Dar impulso', text: 'Empurrar {obj} com força {f} no ângulo {a}°', icon: 'ball', params: [{ id: 'f', label: 'força', type: 'number', default: 400 }, { id: 'a', label: 'ângulo', type: 'number', default: -60 }],
      run: (rt, inst, st, P) => { const a = (P.n('a') * Math.PI) / 180, f = P.n('f'); st.vx += Math.cos(a) * f; st.vy += Math.sin(a) * f; } },
    setVel: { label: 'Definir velocidade', text: 'Velocidade de {obj}: X {vx}, Y {vy}', icon: 'speed', params: [{ id: 'vx', label: 'X', type: 'number', default: 0 }, { id: 'vy', label: 'Y', type: 'number', default: 0 }],
      run: (rt, inst, st, P) => { st.vx = P.n('vx'); st.vy = P.n('vy'); } },
  },
  exprs: { velocidadex: (i, st) => st.vx, velocidadey: (i, st) => st.vy },
});

// ============================================================ CORRER ATRÁS (inteligência simples)
defBehavior('chaser', {
  label: 'Correr atrás', group: 'Inimigos', icon: 'follow', kinds: VISUAL,
  desc: 'Vai atrás de um objeto sozinho (ex.: o robô corre atrás da bola). Com Plataforma, também pula.',
  params: [
    { id: 'target', label: 'Correr atrás de', type: 'object', default: '' },
    { id: 'speed', label: 'Velocidade (sem Plataforma)', type: 'number', default: 120 },
    { id: 'jump', label: 'Pular quando o alvo está perto e no alto', type: 'bool', default: true },
    { id: 'gap', label: 'Distância para parar', type: 'number', default: 6 },
  ],
  init(rt, inst, st) { st.cool = 0; },
  tick(rt, inst, st, dt) {
    const p = st.params;
    if (!p.target) return;
    let best = null, bd = Infinity;
    for (const o of rt.instancesOf(p.target)) {
      if (o.dead || o === inst) continue;
      const d = Math.abs(o.x - inst.x) + Math.abs(o.y - inst.y);
      if (d < bd) { bd = d; best = o; }
    }
    if (!best) return;
    const dx = best.x - inst.x, dy = best.y - inst.y;
    const gap = Math.max(1, Number(p.gap) || 6);
    const plat = rt.behState(inst, 'platform');
    st.cool -= dt;
    if (plat) {
      if (dx < -gap) plat.simL = true;
      else if (dx > gap) plat.simR = true;
      if ((p.jump === true || p.jump === 'true') && plat.onFloor && st.cool <= 0 && dy < -Math.abs(inst.h) * 0.6 && Math.abs(dx) < Math.abs(inst.w) * 3) {
        plat.simJ = true; st.cool = 0.8;
      }
      return;
    }
    const eight = rt.behState(inst, 'eight');
    const len = Math.hypot(dx, dy);
    if (len <= gap) return;
    if (eight) { eight.sim = { x: dx / len, y: dy / len }; return; }
    const v = Math.max(0, Number(p.speed) || 0) * dt;
    inst.x += (dx / len) * Math.min(v, len);
    inst.y += (dy / len) * Math.min(v, len);
    if (Math.abs(dx) > 1) inst.flip = dx < 0;
  },
});

// ============================================================ TEMPORIZADOR DE VIDA
defBehavior('lifetime', {
  label: 'Tempo de vida', group: 'Efeitos', icon: 'clock', kinds: VISUAL,
  desc: 'Some sozinho depois de alguns segundos (efeitos, textos de pontos).',
  params: [{ id: 's', label: 'Segundos', type: 'number', default: 2 }, { id: 'fade', label: 'Sumir aos poucos', type: 'bool', default: true }],
  init(rt, inst, st) { st.t = 0; },
  tick(rt, inst, st, dt) {
    st.t += dt;
    const s = st.params.s;
    if (st.params.fade && st.t > s * 0.6) inst.opacity = Math.max(0, 1 - (st.t - s * 0.6) / (s * 0.4));
    if (st.t >= s) rt.destroy(inst);
  },
});

// ============================================================ MOLA
defBehavior('trampoline', {
  label: 'Mola', group: 'Jogo', icon: 'spring', kinds: VISUAL,
  desc: 'Quem cair em cima é lançado para o alto.',
  params: [{ id: 'force', label: 'Força', type: 'number', default: 720 }, { id: 'sound', label: 'Som', type: 'sound', default: '' }],
  init(rt, inst, st) { st.firedF = -1; },
  tick(rt, inst, st) {
    for (const t of rt.instances) {
      if (t === inst || t.dead) continue;
      const plat = rt.behState(t, 'platform') || rt.behState(t, 'physics');
      if (!plat || plat.vy < 0 || !rt.overlap(inst, t)) continue;
      const tb = t.box(), ib = inst.box();
      if (tb.t + tb.h - (t.y - t.prevY) > ib.t + ib.h * 0.6) continue;
      plat.vy = -st.params.force; plat.onFloor = false; plat.bounced = true; plat.jumps = 1;
      t.y -= tb.t + tb.h - ib.t;
      if (inst.hasAnim('pular')) { inst.setAnim('pular', true); inst.manualAnim = 'pular'; }
      if (st.params.sound) rt.playSound(st.params.sound);
      st.firedF = rt.frame;
    }
    if (inst.anim === 'pular' && inst.animEnded) inst.setAnim('parado');
  },
  conds: { fired: { label: 'Ao lançar', text: 'Quando {obj} lança alguém', trigger: true, icon: 'spring', pick: (rt, inst, st) => st.firedF >= rt.frame - 1 } },
});
