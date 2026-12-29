// Regras da luta: movimento, golpes, poderes, especiais e CPU.
import * as THREE from 'three';
import { Rig, POSES, MOVES } from './fighters.js';
import { ARENA_R } from './arena.js';
import { sfx } from './audio.js';
import { startEsp, stepEsp } from './golpes.js';

// raio em zigue-zague apontado para +Z
function boltGeo() { const s = new THREE.Shape(); [[3, 0.1], [0.5, 1], [0.7, 0.3], [-3, 0.5], [-0.6, -0.8], [-0.7, -0.15]].forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: 0.3, bevelEnabled: false }).translate(0, 0, -0.15).rotateY(-Math.PI / 2); }

export const HP = 1000, POWER_COST = 30;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rand = (a, b) => a + Math.random() * (b - a);
const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
export const noInput = () => ({ x: 0, z: 0, punch: 0, kick: 0, power: 0, ult: 0, jump: 0, dash: 0, esp: 0, espK: 0, block: false });

export class Fighter {
  constructor(def, side) { this.def = def; this.side = side; this.rig = new Rig(def); this.pos = this.rig.root.position; this.r = 0.45 * def.scale; this.in = noInput(); this.reset(); }
  reset() {
    Object.assign(this, { hp: HP, shownHp: HP, energy: 35, guard: 100, vel: V(), y: 0, vy: 0, yaw: this.side ? Math.PI : 0, st: 'idle', t: 0, move: null, didHit: false, queue: null, stun: 0, inv: 0, dashCd: 0, combo: 0, comboT: 0, rooted: 0, flashT: 0, airUsed: false, blocking: false, espCd: 0, esp: null, jug: 0, bounced: false, cd: 0, forca: 0, virou: false });
    this.pos.set(0, 0, this.side ? 3 : -3); this.rig.spin = this.rig.flip = 0; this.in = noInput();
  }
  get grounded() { return this.y <= 0.001; }
  get free() { return this.st === 'idle'; }
  get h() { return 1.8 * this.def.scale; }
  chest() { return V(this.pos.x, this.y + this.h * 0.62, this.pos.z); }
  fwd() { return V(Math.sin(this.yaw), 0, Math.cos(this.yaw)); }
  set(st) { this.st = st; this.t = 0; }
}

export const ITEM = { vida: { n: 'Vida', c: 0x4fe07a }, energia: { n: 'Energia', c: 0x46b8ff }, forca: { n: 'Força', c: 0xff5a36 } };
// formas dos itens: cruz, raio e estrela
const IG = {}; function itemGeo(k) {
  if (IG[k]) return IG[k]; const s = new THREE.Shape(), pt = k === 'vida' ? [[-1, -3], [1, -3], [1, -1], [3, -1], [3, 1], [1, 1], [1, 3], [-1, 3], [-1, 1], [-3, 1], [-3, -1], [-1, -1]] : k === 'energia' ? [[0.8, 3.4], [-2, -0.4], [-0.2, -0.4], [-0.9, -3.4], [2, 0.7], [0.3, 0.7]] : Array.from({ length: 10 }, (_, i) => { const a = i * Math.PI / 5 + Math.PI / 2, r = i % 2 ? 1.4 : 3.3; return [Math.cos(a) * r, Math.sin(a) * r]; });
  pt.forEach(([x, y], i) => i ? s.lineTo(x * 0.12, y * 0.12) : s.moveTo(x * 0.12, y * 0.12)); s.closePath(); const g = IG[k] = new THREE.ExtrudeGeometry(s, { depth: 0.2, bevelEnabled: false }).translate(0, 0, -0.1); g.userData.fixa = true; return g;
}

export class Fight {
  constructor(scene, fx, a, b, o) {
    Object.assign(this, { scene, fx, o, f: [a, b], objs: [], stop: 0, time: 0, cine: null, active: false, slowT: 0, slowF: null, ev: o.on || (() => {}) });
    scene.add(a.rig.root, b.rig.root); this.ai = [o.cpu[0] !== null ? new AI(this, a, o.cpu[0]) : null, o.cpu[1] !== null ? new AI(this, b, o.cpu[1]) : null];
  }
  foe(f) { return this.f[f === this.f[0] ? 1 : 0]; }
  dist() { return Math.hypot(this.f[0].pos.x - this.f[1].pos.x, this.f[0].pos.z - this.f[1].pos.z); }
  resetRound() { this.clearObjs(); this.f.forEach(f => f.reset()); this.stop = 0; this.cine = null; this.slowT = 0; this.itemT = rand(6, 9); }
  // tira da cena e libera a memória de vídeo do que foi criado só para este poder
  drop(o) { if (!o.m) return; this.scene.remove(o.m); const keep = new Set([...Object.values(this.fx.geos), this.shGeo, this.rkGeo]); o.m.traverse(q => { if (!q.isMesh) return; q.material.dispose(); if (!keep.has(q.geometry) && !q.geometry.userData.fixa) q.geometry.dispose(); }); }
  clearObjs() { for (const o of this.objs) this.drop(o); this.objs = []; }
  dispose() { this.clearObjs(); this.f.forEach(f => { this.scene.remove(f.rig.root); f.rig.dispose(); }); }

  update(dt) {
    if (this.stop > 0) { this.stop -= dt; dt *= 0.45; } // só uma leve freada no impacto: congelar parecia travamento
    if (this.cine) {
      const c = this.cine; c.t += dt; c.f.rig.update(dt, c.t < 0.6 ? POSES.rise2 : POSES.slamB, 9, null, c.t < 0.3 ? 'punch' : 'roar'); this.foe(c.f).rig.express(dt, 'fear');
      if (Math.random() < 0.7) { const a = rand(0, 6.28); this.fx.part(c.f.pos.x + Math.cos(a) * 1.5, rand(0, 2.4), c.f.pos.z + Math.sin(a) * 1.5, -Math.cos(a) * 2.6, 1, -Math.sin(a) * 2.6, 0.5, 0.3, c.f.def.color); }
      if (c.t > 0.8) { this.cine = null; c.f.set('cast'); c.f.castKind = 'after'; c.f.inv = 0.4; this.ult(c.f); }
      return;
    }
    this.time += dt; if (this.slowT > 0) this.slowT -= dt;
    for (const i of [0, 1]) { const d = this.slowT > 0 && this.slowF === this.f[i] ? dt * 0.3 : dt; if (this.ai[i] && this.active) this.ai[i].update(d); this.step(this.f[i], ['atk', 'esp', 'cast'].includes(this.f[i].st) ? d * (this.o.golpe?.[i] ?? 1) : d); }
    if (this.o.itens && this.active) this.itens(dt);
    // empurra os corpos para não se atravessarem
    const [a, b] = this.f, dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, d = Math.hypot(dx, dz) || 0.01, m = a.r + b.r + 0.12;
    if (d < m && Math.abs(a.y - b.y) < 1.3 && a.st !== 'down' && b.st !== 'down') { const p = (m - d) / 2 / d; a.pos.x -= dx * p; a.pos.z -= dz * p; b.pos.x += dx * p; b.pos.z += dz * p; }
    for (const f of this.f) { const r = Math.hypot(f.pos.x, f.pos.z); if (r > ARENA_R) { f.pos.x *= ARENA_R / r; f.pos.z *= ARENA_R / r; const nx = f.pos.x / ARENA_R, nz = f.pos.z / ARENA_R, v = f.vel.x * nx + f.vel.z * nz; if (f.st === 'fly' && v > 3 && !f.bounced) { f.bounced = true; f.vel.x -= nx * v * 1.7; f.vel.z -= nz * v * 1.7; f.vy = Math.max(f.vy, 6); if (f.hp > 0) f.hp = Math.max(1, f.hp - 25); this.stop = 0.05; this.fx.shake = Math.max(this.fx.shake, 0.4); sfx('heavy'); this.fx.star(f.chest(), 0xffffff, 1); this.fx.burst(f.chest(), 0xffd23e, 18, 7); this.ev('wall', f); } } }
    for (const o of [...this.objs]) { o.t += dt; if (o.up(o, dt) === false || o.t > o.life) { this.drop(o); this.objs.splice(this.objs.indexOf(o), 1); } }
  }

  step(f, dt) {
    const foe = this.foe(f), I = this.active ? f.in : noInput(); f.t += dt;
    for (const k of ['inv', 'dashCd', 'rooted', 'flashT', 'espCd', 'forca']) f[k] = Math.max(0, f[k] - dt);
    if (f.comboT > 0 && (f.comboT -= dt) <= 0) f.combo = 0;
    if (this.active) f.energy = Math.min(100, f.energy + dt * 6); if (f.st !== 'block') f.guard = Math.min(100, f.guard + dt * 16);
    f.shownHp += (f.hp - f.shownHp) * Math.min(1, dt * 2.5);
    const toFoe = Math.atan2(foe.pos.x - f.pos.x, foe.pos.z - f.pos.z);
    if (['idle', 'block', 'cast'].includes(f.st) || (f.st === 'atk' && (f.t < 0.12 || f.move.air)) || (f.st === 'esp' && f.t < 0.12)) f.yaw += angDiff(toFoe, f.yaw) * Math.min(1, dt * 14);

    let pose = POSES.stance, rate = 13, mv = null; const len = Math.hypot(I.x, I.z);
    if (f.st === 'idle' || f.st === 'block') {
      f.blocking = I.block && f.grounded && f.guard > 0;
      if (f.blocking !== (f.st === 'block')) f.set(f.blocking ? 'block' : 'idle');
      const sp = f.blocking || f.rooted > 0 ? 0 : f.def.speed * 1.28 * (this.o.vel?.[f.side] ?? 1);
      if (f.grounded) { const k = Math.min(1, dt * 14); f.vel.x += (I.x * sp - f.vel.x) * k; f.vel.z += (I.z * sp - f.vel.z) * k; } else { f.vel.x += I.x * dt * 9; f.vel.z += I.z * dt * 9; }
      if (f.blocking) pose = POSES.block; else if (!f.grounded) pose = POSES.jump;
      else if (len > 0.1 && sp) { const s = Math.sin(f.yaw), c = Math.cos(f.yaw); mv = { f: I.x * s + I.z * c, r: I.x * c - I.z * s }; }
      if (this.active && !f.rooted) this.act(f, I);
    } else if (f.st === 'atk') {
      const m = f.move; pose = f.t < m.hit * 0.75 ? m.w : f.t < m.dur * 0.82 ? m.s : POSES.stance; rate = f.t < m.dur * 0.82 ? 30 : 14;
      if (m.spin) f.rig.spin = Math.min(1, f.t / (m.hit + 0.08)) * Math.PI * 2;
      if (f.t < m.hit) { const d = this.dist(), w = d > m.range * 0.7 ? m.lunge : 0.5, v = f.fwd(); f.vel.x = v.x * w; f.vel.z = v.z * w; } else if (f.grounded) f.vel.multiplyScalar(Math.max(0, 1 - dt * 12));
      if (!f.didHit && f.t >= m.hit) { f.didHit = true; this.strike(f, m); }
      for (const k of ['punch', 'kick']) if (I[k] > 0) { f.queue = k; I[k] = 0; }
      if (f.t > m.hit + 0.1 && f.queue && m.next?.[f.queue] && (m.next[f.queue] !== 'chase' || foe.st === 'fly')) { this.start(f, m.next[f.queue]); return this.finish(f, dt, pose, rate, mv); }
      if (f.didHit && I.esp > 0 && f.grounded && f.espCd <= 0) { I.esp = 0; startEsp(this, f, I.espK); }
      else if (f.t > m.hit + 0.08 && I.dash > 0) this.dash(f, I);
      else if (f.t >= m.dur) { f.rig.spin = 0; f.set('idle'); }
      if (m.air && f.vel.lengthSq() < 40 && f.t < m.hit) f.vel.multiplyScalar(1.02);
    } else if (f.st === 'cast') {
      f.vel.multiplyScalar(Math.max(0, 1 - dt * 10)); const slam = f.def.id === 'tobias' || f.def.id === 'barao';
      pose = f.castKind === 'after' ? POSES.slamB : f.t < 0.2 ? (slam ? POSES.slamA : POSES.castA) : (slam ? POSES.slamB : POSES.castB); rate = 22;
      if (f.castKind === 'power' && !f.didHit && f.t > 0.24) { f.didHit = true; this.power(f); }
      if (f.t > (f.castKind === 'after' ? 0.75 : 0.55)) f.set('idle');
    } else if (f.st === 'esp') { [pose, rate] = stepEsp(this, f, dt); }
    else if (f.st === 'dash') { pose = f.roll ? POSES.roll : POSES.dash; rate = 24; if (Math.random() < 0.7) this.fx.part(f.pos.x, rand(0.2, 1.5), f.pos.z, 0, 0, 0, 0.25, 0.5, f.def.color); if (f.t > 0.24) { f.vel.multiplyScalar(0.35); f.set('idle'); } }
    else if (f.st === 'hit') { pose = f.alt ? POSES.hit2 : POSES.hit; rate = 24; f.vel.multiplyScalar(Math.max(0, 1 - dt * 7)); if (f.t > f.stun) { f.set('idle'); f.jug = 0; } }
    else if (f.st === 'fly') { pose = POSES.fly; rate = 12; if (f.grounded && f.t > 0.12) { f.set('down'); f.jug = 0; f.bounced = false; sfx('hit'); this.fx.ring(V(f.pos.x, 0.05, f.pos.z), 0xd8b8a0, 0.3, 2, 0.4, 0.5); this.fx.shake = Math.max(this.fx.shake, 0.16); } }
    else if (f.st === 'down') { pose = POSES.down; rate = 14; f.vel.multiplyScalar(Math.max(0, 1 - dt * 6)); f.inv = 0.3; if (f.t > (f.hp <= 0 ? 1e9 : 0.6)) f.set('rise'); }
    else if (f.st === 'rise') { pose = f.t < 0.2 ? POSES.rise : POSES.stance; f.inv = 0.45; if (f.t > 0.4) f.set('idle'); }
    else if (f.st === 'win') { pose = POSES.win; rate = 6; f.vel.set(0, 0, 0); }
    this.finish(f, dt, pose, rate, mv);
  }
  // expressão do rosto conforme o que está acontecendo na luta
  mood(f) {
    const st = f.st, foe = this.foe(f), low = f.hp < HP * 0.25;
    if (f.hp <= 0) return st === 'fly' ? 'fear' : 'ko'; if (st === 'win') return 'win';
    if (st === 'hit') return f.stun > 0.9 ? 'dizzy' : 'hurt'; if (st === 'fly') return 'fear'; if (st === 'down') return 'dizzy'; if (st === 'rise') return 'punch';
    if (st === 'cast' || st === 'esp') return 'roar'; if (st === 'atk') return f.move.heavy || f.move.air ? 'roar' : 'punch'; if (st === 'block') return 'guard'; if (st === 'dash') return 'punch';
    if (foe.st === 'down' || foe.st === 'fly') return 'mock'; return low ? 'tired' : 'focus';
  }
  finish(f, dt, pose, rate, mv) {
    if (!f.grounded || f.vy > 0) { f.vy -= 21 * dt; f.y = Math.max(0, f.y + f.vy * dt); if (f.y === 0) { f.vy = 0; f.airUsed = false; } }
    f.pos.x += f.vel.x * dt; f.pos.z += f.vel.z * dt; f.pos.y = f.y; f.rig.root.rotation.y = f.yaw; f.rig.air = !f.grounded; f.rig.update(dt, pose, rate, mv, this.mood(f));
    if (f.forca > 0 && Math.random() < 0.3) this.fx.part(f.pos.x + rand(-0.5, 0.5), f.y + rand(0.2, 1.6), f.pos.z + rand(-0.5, 0.5), 0, 2.2, 0, 0.45, 0.24, 0xffc23e);
    f.rig.setFlash(f.flashC || 0xffffff, f.flashT > 0 ? 0.32 : 0);
    if (f.def.boss && Math.random() < 0.2) this.fx.part(f.pos.x + rand(-0.5, 0.5), f.y + rand(0.8, 2.2), f.pos.z + rand(-0.4, 0.4), rand(-0.3, 0.3), 1.4, rand(-0.3, 0.3), 0.8, 0.22, (f.def.hot || 0xff6a20));
  }

  act(f, I) {
    const use = k => I[k] > 0 && ((I[k] = 0), true);
    if (f.blocking) { if (I.dash > 0) { f.blocking = false; this.dash(f, I); } return; }
    if (f.energy >= 100 && f.grounded && use('ult')) { f.energy = 0; f.vel.set(0, 0, 0); this.cine = { f, t: 0 }; sfx('charge'); this.ev('ult', f); return; }
    if (f.energy >= POWER_COST && f.grounded && use('power')) { f.energy -= POWER_COST; f.castKind = 'power'; f.didHit = false; f.set('cast'); return; }
    if (I.esp > 0 && f.grounded && f.espCd <= 0) { I.esp = 0; return startEsp(this, f, I.espK); }
    if (!f.grounded) { if (!f.airUsed && (use('kick') || use('punch'))) { f.airUsed = true; this.start(f, 'air'); } return; }
    if (I.dash > 0) return this.dash(f, I);
    if (use('jump')) { f.vy = 8.4; f.y = 0.01; sfx('jump'); return; }
    if (use('punch')) return this.start(f, 'p1'); if (use('kick')) return this.start(f, 'k1');
  }
  start(f, k) {
    // perseguição: depois de lançar o rival, sobe atrás dele
    if (k === 'chase') { const t = this.foe(f), d = V(t.pos.x - f.pos.x, 0, t.pos.z - f.pos.z); f.vy = 8.2; f.y = Math.max(f.y, 0.02); f.airUsed = true; t.vy = Math.max(t.vy, 5.2); f.vel.copy(d.normalize().multiplyScalar(6)); this.fx.ring(V(f.pos.x, 0.06, f.pos.z), f.def.color, 0.3, 1.8, 0.3); sfx('jump'); k = 'a1'; }
    f.move = MOVES[k]; f.didHit = false; f.queue = null; f.rig.spin = 0; f.set('atk'); sfx('whoosh'); }
  dash(f, I) {
    if (f.dashCd > 0) return; I.dash = 0; const l = Math.hypot(I.x, I.z), d = l > 0.2 ? V(I.x / l, 0, I.z / l) : f.fwd();
    f.vel.copy(d.multiplyScalar(15)); f.dashCd = 0.75; f.inv = 0.22; f.rig.spin = 0; const w = f.fwd(); f.roll = d.dot(w) < 0 || Math.abs(d.x * w.z - d.z * w.x) > 10; f.dodged = false; f.set('dash'); sfx('dash'); this.fx.ring(V(f.pos.x, 0.06, f.pos.z), f.def.color, 0.3, 1.4, 0.25);
  }
  strike(f, m) {
    const foe = this.foe(f), dx = foe.pos.x - f.pos.x, dz = foe.pos.z - f.pos.z, d = Math.hypot(dx, dz) - (f.def.scale - 1) * 0.9 - (foe.def.scale - 1) * 0.5, c = f.chest();
    this.fx.slash(V(c.x + Math.sin(f.yaw) * 0.3, c.y - 0.1, c.z + Math.cos(f.yaw) * 0.3), f.yaw, f.def.color, m.range * 0.75 * f.def.scale, m.heavy ? 0.4 : rand(-0.3, 0.3));
    if (d < m.range && Math.abs(angDiff(Math.atan2(dx, dz), f.yaw)) < 1.1 && Math.abs(f.y - foe.y) < 1.7) {
      if (this.hurt(foe, f, { dmg: m.dmg, stun: m.stun, knock: m.knock || 1.6, launch: m.launch, down: !!m.knock && m.heavy, heavy: m.heavy, spike: m.spike, air: m.air, dir: V(dx, 0, dz).normalize() })) f.energy = Math.min(100, f.energy + 5);
    }
  }
  // aplica dano; devolve true se encostou
  hurt(t, by, h) {
    if (t.inv > 0 && t.st === 'dash' && !t.dodged && this.active) { t.dodged = true; t.energy = Math.min(100, t.energy + 12); this.slowT = 0.4; this.slowF = by; t.dashCd = 0; this.ev('dodge', t); }
    if (t.inv > 0 || t.hp <= 0 || t.st === 'win' || !this.active) return false;
    const p = t.chest(), dir = h.dir || V(); const face = Math.abs(angDiff(Math.atan2(-dir.x, -dir.z), t.yaw)) < 1.7;
    let dmg = h.dmg * by.def.power * t.def.armor * (by.forca > 0 ? 1.35 : 1) * (this.o.dmg?.[by.side] ?? 1); if (this.o.only && !by.side && !h.esp) dmg = 0;
    if (t.st === 'block' && face && !h.unblock && t.t < 0.15 && (!this.ai[t.side] || Math.random() < 0.15)) {
      t.energy = Math.min(100, t.energy + 15); this.stop = 0.06; sfx('parry'); this.fx.ring(p, 0xffe04a, 0.2, 1.6, 0.3); this.fx.star(p, 0xffe04a, 0.9); if (['atk', 'esp'].includes(by.st) && this.dist() < 3) { by.stun = 0.75; by.rig.spin = by.rig.flip = 0; by.vel.set(dir.x * -4, 0, dir.z * -4); by.set('hit'); } this.ev('parry', t); return true;
    }
    if (t.st === 'block' && face && !h.unblock) {
      t.guard -= h.dmg * (h.heavy ? 0.6 : 0.4); t.hp = Math.max(1, t.hp - dmg * 0.12); t.vel.set(dir.x * 3, 0, dir.z * 3); sfx('block'); this.fx.ring(p, 0xffffff, 0.2, 0.8, 0.2); this.fx.burst(p, 0x9fd8ff, 6, 3, 0.2, 0.25);
      if (t.guard <= 0) { t.guard = 45; t.blocking = false; t.stun = 1.1; t.set('hit'); sfx('heavy'); this.ev('guard', t); }
      return true;
    }
    const cnt = (t.st === 'atk' || t.st === 'esp') && !t.didHit && t.st === 'atk'; if (cnt) { dmg *= 1.25; this.ev('counter', by); }
    if (by.comboT > 0) by.combo++; else by.combo = 1; by.comboT = 1.15; dmg *= Math.max(0.45, 1 - (by.combo - 1) * 0.055);
    t.hp = Math.max(0, t.hp - dmg); by.dealt = (by.dealt || 0) + dmg; t.energy = Math.min(100, t.energy + 3); t.rig.spin = t.rig.flip = 0; t.flashT = 0.07; t.flashC = h.heavy ? 0xffe0b0 : 0xffffff; t.alt = !t.alt;
    this.stop = Math.max(this.stop, h.heavy ? 0.05 : 0); this.fx.shake = Math.max(this.fx.shake, h.heavy ? 0.42 : 0.13); sfx(h.heavy ? 'heavy' : 'hit');
    this.fx.flash(p, h.heavy ? 0xffc060 : 0xffffff, h.heavy ? 0.75 : 0.42); this.fx.star(p, h.heavy ? 0xffe04a : 0xffffff, h.heavy ? 1.05 : 0.5); this.fx.burst(p, by.def.color, h.heavy ? 18 : 8, h.heavy ? 8 : 5);
    this.ev('hit', by, h.heavy);
    const ko = t.hp <= 0, armor = t.def.boss && !h.heavy && !ko && t.st === 'atk'; if (armor) return true;
    t.vel.set(dir.x * (h.knock || 0), 0, dir.z * (h.knock || 0));
    if (h.down || h.launch || ko || !t.grounded) { if (!t.grounded) t.jug++; t.vy = h.spike ? -11 : (h.launch || (ko ? 5.5 : h.air ? 4.2 : 3.6)) * Math.max(0.35, 1 - t.jug * 0.07); if (h.air && !h.spike) by.vy = Math.max(by.vy, 3.4); if (t.jug > 8) t.inv = 0.5; t.y = Math.max(t.y, 0.02); t.set('fly'); if (ko) { t.vel.set(dir.x * 7, 0, dir.z * 7); this.stop = 0.06; } } else { t.stun = h.stun || 0.35; t.set('hit'); }
    if (ko) this.ev('ko', t); else if (!t.virou && t.hp < HP * 0.25) { t.virou = true; if (!this.ai[t.side]) { t.forca = 7; t.energy = Math.min(100, t.energy + 45); this.fx.ring(V(t.pos.x, 0.08, t.pos.z), 0xffd23e, 0.4, 3.4, 0.5); this.fx.burst(t.chest(), 0xffd23e, 16, 6); sfx('charge2'); this.ev('virada', t); } } return true;
  }
  // caixas que caem do céu: vida, energia ou força para quem pegar primeiro
  itens(dt) {
    if ((this.itemT -= dt) > 0) return; this.itemT = rand(10, 15); if (this.objs.some(o => o.item)) return; const [a, b] = this.f, low = Math.min(a.hp, b.hp) < HP * 0.6; this.item(low && Math.random() < 0.45 ? 'vida' : Math.random() < 0.5 ? 'energia' : 'forca');
  }
  item(k, x, z) {
    const [a, b] = this.f, q = rand(0, 6.28), r = rand(1.5, 4), I = ITEM[k], m = new THREE.Group(), cor = new THREE.Mesh(itemGeo(k), new THREE.MeshLambertMaterial({ color: I.c, emissive: I.c, emissiveIntensity: 0.45, flatShading: true })), lin = new THREE.Mesh(itemGeo(k), new THREE.MeshBasicMaterial({ color: 0x0d0f14, side: THREE.BackSide, fog: false })), al = this.glow('ring', I.c, 0.8);
    cor.scale.setScalar(0.85); lin.scale.set(1.02, 1.02, 0.95); m.add(cor, lin); al.scale.setScalar(0.9); al.position.y = -0.8; m.add(al); let X = x ?? (a.pos.x + b.pos.x) / 2 + Math.cos(q) * r, Z = z ?? (a.pos.z + b.pos.z) / 2 + Math.sin(q) * r; const l = Math.hypot(X, Z); if (l > 12) { X *= 12 / l; Z *= 12 / l; } m.position.set(X, 9, Z); this.ev('cai', null, k); let vy = 0, chao = false;
    return this.add({ m, item: k, life: 11, up: (o, dt) => {
      if (!chao) { vy -= 16 * dt; m.position.y += vy * dt; if (m.position.y <= 0.85) { m.position.y = 0.85; if (vy < -3) { vy *= -0.35; this.fx.ring(V(X, 0.06, Z), I.c, 0.3, 1.6, 0.3); } else chao = true; } } else m.position.y = 0.85 + Math.sin(o.t * 4) * 0.08; cor.rotation.y = lin.rotation.y = (this.fx.cam ? Math.atan2(this.fx.cam.position.x - X, this.fx.cam.position.z - Z) : 0) + Math.sin(o.t * 3) * 0.6; al.position.y = 0.06 - m.position.y; m.visible = o.t < 9 || o.t * 8 % 1 < 0.6;
      if (m.position.y < 2.2) for (const f of this.f) if (f.hp > 0 && f.y < 1.6 && !['fly', 'down', 'hit'].includes(f.st) && (f.pos.x - X) ** 2 + (f.pos.z - Z) ** 2 < 1.1) { this.pega(f, k); return false; }
    } });
  }
  pega(f, k) { if (k === 'vida') f.hp = Math.min(HP, f.hp + 150); if (k === 'energia') f.energy = Math.min(100, f.energy + 45); if (k === 'forca') f.forca = 8; sfx('item'); const p = f.chest(); this.fx.burst(p, ITEM[k].c, 18, 5); this.fx.ring(V(f.pos.x, 0.08, f.pos.z), ITEM[k].c, 0.4, 2.4, 0.4); this.ev('item', f, k); }

  // ---------------------------------------------------------- objetos de poder
  add(o) { o.t = 0; if (o.m) this.scene.add(o.m); this.objs.push(o); return o; }
  glow(geo, color, op = 0.85) { return new THREE.Mesh(typeof geo === 'string' ? this.fx.geos[geo] : geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, forceSinglePass: true, fog: false })); }
  near(t, p, r) { const c = Math.max(t.y, Math.min(t.y + t.h, p.y)); return (t.pos.x - p.x) ** 2 + (t.pos.z - p.z) ** 2 < (r + t.r) ** 2 && Math.abs(c - p.y) < r + 0.1; }
  shot(f, pos, vel, o) {
    const m = o.m || (o.shard ? new THREE.Mesh(this.shGeo ||= boltGeo(), new THREE.MeshBasicMaterial({ color: f.def.color, fog: false })) : this.glow('ball', o.color || f.def.color)), foe = this.foe(f); m.scale.setScalar(o.r); m.position.copy(pos);
    const core = new THREE.Mesh(this.fx.geos.ball, new THREE.MeshBasicMaterial({ color: 0xfffbe8, fog: false })); core.scale.setScalar(0.55); if (o.shard) { core.geometry = this.shGeo; core.scale.set(2, 0.5, 0.92); } if (!o.m) m.add(core); else m.lookAt(pos.x + vel.x, pos.y, pos.z + vel.z);
    this.add({ m, life: o.life || 2.5, threat: f, clash: o.clash && f, up: (q, dt) => {
      if (o.clash) for (const w of this.objs) if (w.clash && w.clash !== f && w.m.position.distanceToSquared(m.position) < 1) { w.life = 0; sfx('boom'); this.fx.star(m.position, 0xffffff, 1.3); this.fx.ring(m.position, f.def.color, 0.3, 2.6, 0.35); this.fx.burst(m.position, w.clash.def.color, 20, 8); return false; }
      if (o.spinZ) { m.rotation.x += dt * o.spinZ; }
      if (o.delay && q.t < o.delay) return; if (o.g) vel.y -= o.g * dt;
      if (o.home && q.t < (o.homeT || 1.2)) { const s = vel.length(), w = foe.chest().sub(m.position).normalize().multiplyScalar(s); vel.lerp(w, Math.min(1, dt * o.home)).setLength(s); }
      m.position.addScaledVector(vel, dt); if (o.shard) { m.lookAt(m.position.x + vel.x, m.position.y + vel.y, m.position.z + vel.z); m.rotateZ(q.t * 9); } this.fx.part(m.position.x, m.position.y, m.position.z, rand(-0.4, 0.4), rand(-0.4, 0.4), rand(-0.4, 0.4), 0.28, o.r * 1.7, o.trail || o.color || f.def.color);
      const hit = this.near(foe, m.position, o.r) && foe.inv <= 0;
      if (hit) this.hurt(foe, f, { dir: V(vel.x, 0, vel.z).normalize(), ...o.h });
      if (hit || m.position.y < 0.05) { if (o.boom) this.blast(f, V(m.position.x, 0.1, m.position.z), o.boom, hit ? null : o.h, o.color); else this.fx.burst(m.position, f.def.color, 8, 4); return false; }
    } });
  }
  blast(f, p, r, h, color) { sfx('boom'); this.fx.shake = Math.max(this.fx.shake, 0.3); this.fx.ring(V(p.x, 0.08, p.z), color || f.def.color, 0.3, r * 1.25, 0.45); this.fx.flash(V(p.x, 0.6, p.z), color || f.def.color, r * 0.7, 0.22); this.fx.burst(V(p.x, 0.4, p.z), color || f.def.color, 22, 9, 0.42, 0.6); const t = this.foe(f); if (h && this.near(t, V(p.x, 0.6, p.z), r)) this.hurt(t, f, { dir: V(t.pos.x - p.x, 0, t.pos.z - p.z).normalize(), ...h }); }
  // onda no chão que cresce em anel; pulo escapa
  wave(f, o) {
    const c = f.pos.clone(), t = this.foe(f); let done = false; const m = new THREE.Group();
    for (const [h, op] of [[o.h, 0.5], [o.h * 0.45, 0.9]]) { const w = this.glow(new THREE.CylinderGeometry(1, 0.94, h, 48, 1, true).translate(0, h / 2, 0), o.color || f.def.color, op); m.add(w); } m.position.set(c.x, 0.02, c.z);
    this.add({ m, life: o.r / o.speed, threat: f, up: q => {
      const r = 0.6 + q.t * o.speed, k = q.t / (o.r / o.speed); m.scale.set(r, 1 - k * 0.6, r); m.children[0].material.opacity = 0.5 * (1 - k); m.children[1].material.opacity = 0.9 * (1 - k);
      for (let i = 0; i < 3; i++) { const a = rand(0, 6.28); this.fx.part(c.x + Math.cos(a) * r, 0.1, c.z + Math.sin(a) * r, 0, rand(1, 4), 0, 0.35, 0.3, f.def.color, -6); }
      const d = Math.hypot(t.pos.x - c.x, t.pos.z - c.z); if (!done && Math.abs(d - r) < 0.75 && t.y < o.h * 0.75) { done = this.hurt(t, f, { dmg: o.dmg, heavy: 1, down: 1, knock: 6, dir: V(t.pos.x - c.x, 0, t.pos.z - c.z).normalize() }); }
    } });
  }
  // coluna com aviso no chão antes de estourar
  pillar(f, x, z, delay, r, h, color) {
    const p = V(x, 0.05, z), m = this.glow('disc', color, 0.3), t = this.foe(f); m.position.copy(p); let done = false;
    this.add({ m, life: delay + 0.05, threat: f, up: q => { m.scale.setScalar(r * Math.min(1, 0.3 + q.t / delay)); m.material.opacity = 0.25 + 0.25 * Math.sin(q.t * 30); if (q.t >= delay && !done) { done = true;
      this.fx.mesh('col', color, 0.5, (c, k) => { c.position.copy(p); c.scale.set(r * (1 - k * 0.5), 5.5 * Math.min(1, k * 5), r * (1 - k * 0.5)); c.material.opacity = 0.32 * (1 - k); }); this.blast(f, p, r, null, color); if (Math.hypot(t.pos.x - x, t.pos.z - z) < r + t.r && t.y < 3.5) this.hurt(t, f, { dir: V(t.pos.x - x, 0, t.pos.z - z).normalize(), ...h }); } } });
  }
  power(f) {
    const foe = this.foe(f), d = f.fwd(), c = f.chest().addScaledVector(d, 0.6), side = V(d.z, 0, -d.x), id = f.def.id; sfx(id);
    if (id === 'zeca') for (let i = -2; i <= 2; i++) this.shot(f, c.clone().addScaledVector(side, i * 0.2), d.clone().multiplyScalar(17).addScaledVector(side, i * 1.9), { r: 0.17, shard: 1, life: 1.1, home: 1.1, h: { dmg: 32, stun: 0.42, knock: 1.5 } });
    if (id === 'tobias') { this.wave(f, { r: 9.5, speed: 11, h: 0.95, dmg: 95 }); this.fx.shake = 0.35; }
    if (id === 'maia') { let n = 0; const from = this.dist(); f.vy = Math.min(5.2, 2.6 + from * 0.35); f.y = 0.02; this.add({ life: 1, threat: f, up: (q, dt) => { const to = V(foe.pos.x - f.pos.x, 0, foe.pos.z - f.pos.z), l = to.length(); to.normalize(); if (['hit', 'fly', 'down'].includes(f.st)) return false; if (l > 1.35 && !n) { f.vel.copy(to.multiplyScalar(17)); this.fx.part(f.pos.x, f.y + rand(0.4, 1.4), f.pos.z, 0, 0, 0, 0.35, 0.55, f.def.color); if (q.t > 0.62) return false; return; } f.vel.set(0, 0, 0); f.vy = Math.min(f.vy, 0); if (q.t < (q.next || 0)) return; q.next = q.t + 0.11; n++; const ch = foe.chest(); this.fx.slash(ch, f.yaw, n % 2 ? 0xffb060 : 0xffffff, 1.7, n % 2 ? 0.7 : -0.7); sfx('whoosh'); this.hurt(foe, f, { dmg: n > 2 ? 46 : 28, stun: 0.5, heavy: n > 2, down: n > 2, knock: n > 2 ? 7 : 0.3, dir: to, stop: 0.03 }); if (n > 2) return false; } }); }
    if (id === 'marina') {
      const w = this.glow(new THREE.CylinderGeometry(1.7, 2.1, 2.1, 24, 1, true, -0.8, 1.6).translate(0, 1.05, -1.5), 0x2fa8ff, 0.6), foam = this.glow(new THREE.TorusGeometry(1.72, 0.13, 8, 24, 1.6).rotateX(-Math.PI / 2).rotateY(-Math.PI / 2 - 0.8).translate(0, 2.1, -1.5), 0xeaffff, 0.9); foam.rotation.y = 0; w.add(foam); w.position.set(f.pos.x + d.x, 0, f.pos.z + d.z); w.rotation.y = f.yaw; let done = false;
      this.add({ m: w, life: 1.25, threat: f, up: (q, dt) => { w.position.addScaledVector(d, dt * 11.5); w.scale.y = Math.min(1, q.t * 5) * Math.min(1, (1.25 - q.t) * 4); for (let i = 0; i < 4; i++) { const s = rand(-1.6, 1.6); this.fx.part(w.position.x + side.x * s, rand(0.1, 2.1), w.position.z + side.z * s, d.x * 3, rand(0, 3), d.z * 3, 0.4, 0.34, i ? 0x3fc8ff : 0xffffff, -8); } const rx = foe.pos.x - w.position.x, rz = foe.pos.z - w.position.z; if (!done && Math.abs(rx * d.x + rz * d.z) < 0.8 && Math.abs(rx * side.x + rz * side.z) < 1.85 && foe.y < 1.7) done = this.hurt(foe, f, { dmg: 88, heavy: 1, down: 1, knock: 11, dir: d.clone() }); } });
    }
    if (id === 'dante') {
      const m = new THREE.Group(), core = new THREE.Mesh(this.fx.geos.ball, new THREE.MeshBasicMaterial({ color: 0x0a0612, fog: false })), h = this.glow('ball', 0xa45cff, 0.35), ri = this.glow('ring', 0xe0b8ff, 0.9); core.scale.setScalar(0.42); h.scale.setScalar(0.62); ri.scale.setScalar(1); ri.rotation.x = 0.4; m.add(core, h, ri); m.position.copy(c); let tick = 0;
      this.add({ m, life: 2.6, threat: f, up: (q, dt) => { m.position.addScaledVector(d, dt * 5); ri.rotation.y += dt * 6; h.scale.setScalar(0.6 + Math.sin(q.t * 18) * 0.06); const to = V(m.position.x - foe.pos.x, 0, m.position.z - foe.pos.z), l = to.length(); const a = rand(0, 6.28); this.fx.part(m.position.x + Math.cos(a) * 1.8, m.position.y + rand(-0.7, 0.7), m.position.z + Math.sin(a) * 1.8, -Math.cos(a) * 5, 0, -Math.sin(a) * 5, 0.33, 0.24, 0xc58bff); if (l < 4.2 && foe.inv <= 0) foe.pos.addScaledVector(to.normalize(), dt * 3.4 * (foe.st === 'block' ? 0.4 : 1)); tick -= dt; if (l < 1.25 && tick <= 0) { tick = 0.24; q.n = (q.n || 0) + 1; const last = q.n >= 5; this.hurt(foe, f, { dmg: last ? 40 : 17, stun: 0.4, heavy: last, down: last, knock: last ? 6 : 0.4, dir: d.clone() }); if (last) return false; } } });
    }
    if (id === 'barao') { const l = Math.max(3, this.dist()); for (let i = -1; i <= 1; i++) { const a = f.yaw + i * 0.24, T = 0.75; this.shot(f, c.clone(), V(Math.sin(a) * l / T, 5.3 - 0.4, Math.cos(a) * l / T), { r: 0.3, g: 16, color: (f.def.hot || 0xff6a20), boom: 1.5, h: { dmg: 68, heavy: 1, down: 1, knock: 5 } }); } }
  }
  ult(f) {
    const foe = this.foe(f), id = f.def.id, col = f.def.color; sfx('boom'); this.fx.shake = 0.5; this.fx.ring(V(f.pos.x, 0.08, f.pos.z), col, 0.5, 6, 0.6);
    if (id === 'zeca') for (let i = 0; i < 20; i++) { const a = i / 20 * 12.56, l = i === 19, p = V(f.pos.x + Math.cos(a) * 2.2, 1.2 + i * 0.13, f.pos.z + Math.sin(a) * 2.2); this.shot(f, p, V(Math.cos(a) * 6, 9, Math.sin(a) * 6), { r: l ? 0.4 : 0.2, shard: 1, delay: 0.25 + i * 0.07, home: 7, homeT: 2.6, life: 4.2, h: l ? { dmg: 90, heavy: 1, down: 1, knock: 8 } : { dmg: 22, stun: 0.45, knock: 0.6, stop: 0.015 } }); }
    if (id === 'maia') { let n = 0; f.inv = 2.6; this.add({ life: 3, threat: f, up: q => { f.set('cast'); f.castKind = 'after'; f.inv = 0.3; f.vel.set(0, 0, 0); if (q.t < 0.2 + n * 0.2) return; const a = n * 2.4 + f.yaw, last = n === 9, ox = f.pos.x, oz = f.pos.z; n++; f.pos.set(foe.pos.x + Math.sin(a) * 1.45, 0, foe.pos.z + Math.cos(a) * 1.45); f.y = 0; f.yaw = a + Math.PI; for (let i = 0; i < 14; i++) { const k = i / 14; this.fx.part(ox + (f.pos.x - ox) * k, rand(0.3, 1.6), oz + (f.pos.z - oz) * k, 0, 0.5, 0, 0.4, 0.6, i % 3 ? 0x2a1206 : col); } this.fx.slash(foe.chest(), a, n % 2 ? col : 0xffffff, 2.1, n % 2 ? 0.8 : -0.8); sfx('whoosh'); this.hurt(foe, f, { dmg: last ? 120 : 38, stun: 0.6, heavy: last, down: last, knock: last ? 10 : 0, dir: V(-Math.sin(a), 0, -Math.cos(a)), stop: 0.03 }); if (last) return false; } }); }
    if (id === 'tobias') { let n = 0; this.add({ life: 2.4, threat: f, up: q => { if (n < 4 && q.t > n * 0.5) { n++; sfx('tobias'); this.fx.shake = 0.5; this.wave(f, { r: 15, speed: 14, h: n === 4 ? 2.1 : 1.25, dmg: n === 4 ? 130 : 92 }); f.vel.set(0, 0, 0); } } }); }
    if (id === 'marina') { const m = new THREE.Group(), d = f.fwd(); for (let i = 0; i < 6; i++) { const w = this.glow('col', i % 2 ? 0x2f9cff : 0xc8fbff, 0.32); w.position.y = i * 0.72; w.scale.set(0.7 + i * 0.32, 0.95, 0.7 + i * 0.32); m.add(w); } m.position.set(f.pos.x + d.x * 2, 0, f.pos.z + d.z * 2); let tk = 0, n = 0;
      this.add({ m, life: 3.6, threat: f, up: (q, dt) => { const to = V(foe.pos.x - m.position.x, 0, foe.pos.z - m.position.z), l = to.length(); m.position.addScaledVector(to.normalize(), Math.min(l, dt * 5.4)); m.children.forEach((w, i) => { w.rotation.y += dt * (6 + i); w.position.x = Math.sin(q.t * 7 + i) * 0.14 * i; }); for (let i = 0; i < 4; i++) { const a = q.t * 9 + i * 1.57, y = rand(0, 4), r = 0.8 + y * 0.42; this.fx.part(m.position.x + Math.cos(a) * r, y, m.position.z + Math.sin(a) * r, -Math.sin(a) * 6, 1.5, Math.cos(a) * 6, 0.35, 0.33, i ? 0x5fd4ff : 0xffffff); } tk -= dt; if (l < 1.7 && tk <= 0) { tk = 0.2; n++; const last = n >= 10; this.hurt(foe, f, { dmg: last ? 95 : 34, stun: 0.4, heavy: last, launch: last ? 8.5 : 0, knock: last ? 7 : 0, dir: V(d.x, 0, d.z), stop: 0.02 }); if (last) return false; } } }); }
    if (id === 'dante') for (let i = 0; i < 9; i++) this.add({ life: 5, n: i, up: q => { if (q.t < 0.25 + i * 0.26) return; const s = i === 8 ? 0 : 1.7, x = foe.pos.x + rand(-s, s), z = foe.pos.z + rand(-s, s), big = i === 8, T = 0.55, m = this.glow('disc', col, 0.35); m.position.set(x, 0.05, z); m.scale.setScalar(big ? 2.8 : 1.5); this.add({ m, life: T, threat: f, up: () => {} });
      const r = new THREE.Mesh(this.rkGeo ||= new THREE.IcosahedronGeometry(1, 1), new THREE.MeshLambertMaterial({ color: 0xb9a8c9, emissive: 0x4a1e70, flatShading: true })); r.scale.setScalar(big ? 1.35 : 0.6); this.add({ m: r, life: T + 0.1, up: (w, dt) => { const k = Math.min(1, w.t / T); r.position.set(x - (1 - k) * 5, (1 - k) * 15 + 0.3, z - (1 - k) * 3); r.rotation.x += dt * 5; this.fx.part(r.position.x, r.position.y, r.position.z, 0, 1, 0, 0.4, big ? 1.4 : 0.8, col); if (k >= 1) { this.blast(f, V(x, 0, z), big ? 2.9 : 1.6, big ? { dmg: 125, heavy: 1, down: 1, knock: 7 } : { dmg: 52, stun: 0.5, knock: 1 }); return false; } } }); return false; } });
    if (id === 'barao') { for (let k = 1; k <= 4; k++) for (let i = 0; i < 3 + k * 2; i++) { const a = f.yaw + (i / (3 + k * 2)) * 6.28, r = k * 2.9; this.pillar(f, f.pos.x + Math.sin(a) * r, f.pos.z + Math.cos(a) * r, 0.35 + k * 0.28, 1.15, { dmg: 118, heavy: 1, down: 1, knock: 6 }, (f.def.hot || 0xff6a20)); } for (let i = 0; i < 3; i++) this.add({ life: 4, up: q => { if (q.t < 1.5 + i * 0.45) return; this.pillar(f, foe.pos.x, foe.pos.z, 0.5, 1.5, { dmg: 105, heavy: 1, down: 1, knock: 6 }, (f.def.hot || 0xff6a20)); return false; } }); }
  }
}

// ---------------------------------------------------------------- CPU
// nível 0 fácil, 1 normal, 2 difícil, 3 brutal; 'idle' | 'block' são bonecos da prática
const LV = [{ re: 0.75, agg: 0.26, blk: 0.06, ev: 0.05, chain: 0.22, pow: 0.15 }, { re: 0.5, agg: 0.42, blk: 0.2, ev: 0.16, chain: 0.42, pow: 0.28 }, { re: 0.32, agg: 0.62, blk: 0.4, ev: 0.38, chain: 0.66, pow: 0.45 }, { re: 0.2, agg: 0.8, blk: 0.6, ev: 0.6, chain: 0.85, pow: 0.62 }];
// ritmo do rival em cada nível: [andar, golpear, dano]
export const RITMO = [[0.72, 0.8, 0.55], [0.82, 0.87, 0.7], [0.9, 0.93, 0.82], [0.95, 0.96, 0.92]];
export class AI {
  constructor(g, f, lv) { this.g = g; this.f = f; this.lv = lv; this.t = 0; this.mode = 'in'; this.dir = 1; this.blockT = 0; this.seen = null; }
  update(dt) {
    const f = this.f, foe = this.g.foe(f), I = f.in; for (const k of ['punch', 'kick', 'power', 'ult', 'jump', 'dash', 'esp']) I[k] = Math.max(0, I[k] - dt);
    if (typeof this.lv === 'string') { I.x = I.z = 0; I.block = this.lv === 'block'; return; }
    const L = LV[this.lv], dx = foe.pos.x - f.pos.x, dz = foe.pos.z - f.pos.z, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d, reach = 1.7 + (f.def.scale - 1);
    this.t -= dt; this.blockT -= dt; I.block = this.blockT > 0;
    // reação a golpes e poderes
    if (foe.st === 'atk' && foe.t < 0.09 && foe !== this.seen && d < 2.9) { this.seen = foe; if (Math.random() < L.blk) this.blockT = rand(0.3, 0.6); } else if (foe.st !== 'atk') this.seen = null;
    const th = this.g.objs.find(o => o.threat === foe && o.m && !o['seen' + f.side] && Math.hypot(o.m.position.x - f.pos.x, o.m.position.z - f.pos.z) < 4.5);
    if (th) { th['seen' + f.side] = true; if (Math.random() < L.ev) { if (foe.def.id === 'tobias') I.jump = 0.2; else { I.dash = 0.2; I.x = -uz * this.dir; I.z = ux * this.dir; return; } } }
    if (this.t <= 0) {
      this.t = L.re * rand(0.7, 1.5); const r = Math.random(); if (Math.random() < 0.25) this.dir *= -1;
      this.mode = d > 6.5 ? (r < 0.8 ? 'in' : 'side') : d > reach ? (r < 0.35 + L.agg * 0.6 ? 'in' : 'side') : r < L.agg ? 'hit' : r < L.agg + 0.12 ? 'out' : 'side';
      const open = ['idle', 'atk', 'cast', 'hit'].includes(foe.st);
      if (f.energy >= 100 && open && d < 8 && Math.random() < 0.3 + L.pow * 0.6) I.ult = 0.2;
      else if (f.energy >= POWER_COST + 5 && open && d > 2.4 && d < 9 && Math.random() < L.pow * 0.55) I.power = 0.2;
      else if (f.espCd <= 0 && open && d > 3.2 && d < 11 && Math.random() < 0.1 + L.pow * 0.32) { I.esp = 0.2; I.espK = 0; }
      else if (f.espCd <= 0 && open && d > 1.8 && d < 4.2 && Math.random() < L.pow * 0.3) { I.esp = 0.2; I.espK = 1; }
      else if (f.espCd <= 0 && d < 2 && (foe.st === 'atk' || !foe.grounded) && Math.random() < L.pow * 0.35) { I.esp = 0.2; I.espK = 2; }
      else if (this.mode === 'in' && d > 5 && Math.random() < L.agg * 0.35) I.dash = 0.15;
      else if (d < 3.6 && d > 2 && Math.random() < 0.12 * L.agg) { I.jump = 0.2; this.air = 0.32; }
      if (this.mode === 'hit') I[Math.random() < 0.68 ? 'punch' : 'kick'] = 0.2;
    }
    if (this.air > 0 && (this.air -= dt) <= 0) I.kick = 0.15;
    if (f.st === 'atk' && f.didHit && !f.queue && f.t < f.move.hit + 0.06 && Math.random() < L.chain * 0.55) { if (f.espCd <= 0 && f.grounded && f.move.hit > 0.12 && Math.random() < L.pow * 0.3) { I.esp = 0.15; I.espK = Math.random() < 0.6 ? 1 : 2; } else I[Math.random() < 0.7 ? 'punch' : 'kick'] = 0.15; }
    const s = this.dir, m = this.mode; I.x = I.z = 0;
    if (m === 'in') { I.x = ux * 0.95 - uz * s * 0.25; I.z = uz * 0.95 + ux * s * 0.25; if (d < reach * 0.8) this.t = Math.min(this.t, 0.05); } if (m === 'out') { I.x = -ux * 0.8; I.z = -uz * 0.8; } if (m === 'side') { I.x = -uz * s * 0.7 + ux * 0.15; I.z = ux * s * 0.7 + uz * 0.15; }
  }
}
