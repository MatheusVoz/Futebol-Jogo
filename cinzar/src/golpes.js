// Golpes de comando: meia-lua na alavanca + Golpe, como nos jogos de luta clássicos.
import * as THREE from 'three';
import { POSES } from './fighters.js';
import { sfx } from './audio.js';

// [meia-lua para o rival, meia-lua para trás, baixo e cima]
export const ESP = {
  zeca: [['Faísca', 'Raio reto e veloz'], ['Meia-Lua Elétrica', 'Avança girando com três chutes'], ['Beija-Flor', 'Mortal para trás que joga o rival para cima']],
  maia: [['Garra Voadora', 'Corte que viaja pelo ar'], ['Rolo da Onça', 'Avança rolando com as garras'], ['Salto da Onça', 'Sobe rasgando']],
  tobias: [['Pedrada', 'Pedra pesada em arco'], ['Trator', 'Corre de ombro e derruba'], ['Guindaste', 'Ergue o rival com um gancho']],
  marina: [['Bala de Água', 'Esfera que empurra o rival'], ['Correnteza', 'Gira avançando com os braços abertos'], ['Gêiser', 'Sobe junto com um jato de água']],
  dante: [['Soco Sombra', 'Um punho roxo atravessa a arena'], ['Metralhadora', 'Avança com uma rajada de jabs'], ['Gancho da Lua', 'Gancho que sobe girando']],
  barao: [['Brasa', 'Bola de fogo'], ['Capa Cortante', 'Gira com a capa em chamas'], ['Erupção', 'Sobe com uma coluna de lava']],
};
export const CMD = ['Meia-lua para o rival + Golpe', 'Meia-lua para trás + Golpe', 'Baixo, cima + Golpe'];

// direção da alavanca em número, como num teclado (6 = para o rival, 4 = para trás, 8 = cima)
export function zone(x, y) { if (Math.hypot(x, y) < 0.45) return 5; const a = Math.round(Math.atan2(y, x) / (Math.PI / 4)); return { 0: 6, 1: 9, 2: 8, 3: 7, 4: 4, '-4': 4, '-3': 1, '-2': 2, '-1': 3 }[a]; }
export class Comando {
  constructor() { this.h = []; }
  push(n, t) { const l = this.h[this.h.length - 1]; if (!l || l.n !== n) { this.h.push({ n, t }); if (this.h.length > 14) this.h.shift(); } }
  // -1 = nenhum comando
  read(t) { const s = this.h.filter((e, i) => (this.h[i + 1]?.t ?? t) > t - 0.6), end = s[s.length - 1]; if (!s.length || (end.n === 5 && t - end.t > 0.22)) return -1; const q = s.map(e => e.n).filter(n => n !== 5).join(''); const r = /2(3|36|6)?6[39]?$/.test(q) && /36|26/.test(q) ? 0 : /2(1|14|4)?4[17]?$/.test(q) && /14|24/.test(q) ? 1 : /2.?8[79]?$/.test(q) ? 2 : -1; if (r >= 0) this.h = []; return r; }
}

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rand = (a, b) => a + Math.random() * (b - a);
const P = (o, b = POSES.stance) => ({ ...b, ...o });
// pose de cada lutador em cada comando; a = preparo, b = golpe
const thr = [P({ sp: [-0.1, -0.7, 0], aR: [0.5, 0, -0.9], eR: -1.5, aL: [-0.9, 0, 0.2], eL: -0.8 }), P({ y: -0.1, sp: [0.3, 0.7, 0], hd: [0, -0.6, 0], aR: [-1.6, 0, 0], eR: 0, lL: [-0.8, 0, 0.12], kL: 0.8, lR: [0.6, 0, -0.1], kR: 0.2, open: 1 })];
const pump = [P({ sp: [0.1, 0.6, 0], aL: [0.2, 0, 0.3], eL: -1.7, aR: [0.2, 0, -0.1], eR: -1.6, open: 0.7 }), P({ sp: [0.35, 0, 0], aL: [-1.55, 0, -0.2], eL: -0.1, aR: [-1.55, 0, 0.2], eR: -0.1, lL: [-0.85, 0, 0.12], kL: 0.85, lR: [0.6, 0, -0.1], kR: 0.2, open: 1 })];
const over = [POSES.slamA, P({ sp: [0.6, 0.3, 0], aL: [-1.4, 0, 0.1], eL: -0.1, aR: [-1.4, 0, -0.1], eR: -0.1, lL: [-0.7, 0, 0.1], kL: 0.7, lR: [0.5, 0, -0.1], kR: 0.2, open: 0.8 })];
export const THROW = { zeca: thr, maia: [thr[0], P({ sp: [0.3, 0.9, 0.2], aR: [-1.2, 0, 0.7], eR: -0.2, lL: [-0.8, 0, 0.1], kL: 0.8, lR: [0.6, 0, -0.1], kR: 0.2, open: 0.6 })], tobias: over, marina: pump, dante: [thr[0], { ...thr[1], open: 0 }], barao: thr };
const heel = P({ y: 0, sp: [0.95, 0, 0.3], hd: [-0.4, 0, 0], aL: [-0.5, 0, 0.3], eL: -0.2, aR: [-0.9, 0, -0.3], eR: -0.1, lR: [-1.5, 0, -0.9], kR: 0, lL: [-0.3, 0, 0.1], kL: 0.5, open: 1 }), wide = P({ sp: [0.1, 0, 0], aL: [0, 0, 1.5], eL: -0.05, aR: [0, 0, -1.5], eR: -0.05, lL: [-0.35, 0, 0.2], kL: 0.5, lR: [0.2, 0, -0.2], kR: 0.5, open: 1 });
const jabL = P({ sp: [0.25, -0.6, 0], hd: [0, 0.5, 0], aL: [-1.6, 0, 0], eL: 0, aR: [-0.5, 0, -0.3], eR: -2 }), jabR = P({ sp: [0.25, 0.7, 0], hd: [0, -0.6, 0], aR: [-1.6, 0, 0], eR: 0, aL: [-0.5, 0, 0.3], eL: -2 }), bull = P({ y: 0, sp: [0.75, 0.75, 0], hd: [-0.5, -0.6, 0], aL: [-0.6, 0, 0.1], eL: -2.1, aR: [0.5, 0, -0.3], eR: -1.2, lL: [-1.2, 0, 0.1], kL: 1.1, lR: [0.7, 0, -0.1], kR: 0.4 }), ball = P({ sp: [1, 0, 0], hd: [0.5, 0, 0], aL: [-1.2, 0, 0.2], eL: -1.6, aR: [-1.2, 0, -0.2], eR: -1.6, lL: [-2, 0, 0.1], kL: 2.1, lR: [-2, 0, -0.1], kR: 2.1 });
const crouch = P({ y: -0.3, sp: [0.6, 0.4, 0], aR: [0.4, 0, -0.3], eR: -1.7, aL: [-0.6, 0, 0.3], eL: -1.5, lL: [-1.3, 0, 0.15], kL: 1.7, lR: [-0.7, 0, -0.15], kR: 1.6 }), rise = P({ sp: [-0.35, 0.8, 0], hd: [-0.4, -0.5, 0], aR: [-2.8, 0, 0], eR: -0.25, aL: [0.3, 0, 0.4], eL: -1.2, lL: [-0.9, 0, 0.1], kL: 1.4, lR: [0.2, 0, -0.1], kR: 0.3 }), flipk = P({ sp: [-0.5, 0, 0], aL: [-2.4, 0, 0.4], eL: -0.2, aR: [-2.4, 0, -0.4], eR: -0.2, lR: [-1.7, 0, 0], kR: 0.05, lL: [-0.3, 0, 0.1], kL: 1.2 }), claws = P({ sp: [-0.4, 0, 0], aL: [-2.6, 0, 0.5], eL: -0.3, aR: [-2.6, 0, -0.5], eR: -0.3, lL: [-0.7, 0, 0.1], kL: 1.4, lR: [0.3, 0, -0.1], kR: 0.6, open: 0.5 });

export function startEsp(F, f, k) { f.espCd = 1.15; f.esp = { k, n: 0 }; f.move = null; f.queue = null; f.rig.spin = f.rig.flip = 0; f.vel.set(0, 0, 0); f.set('esp'); sfx(k === 0 ? 'charge2' : 'whoosh'); F.ev('esp', f, ESP[f.def.id][k][0]); }
function touch(F, f, h, r = 1.85, up = 2.2) { const t = F.foe(f), dx = t.pos.x - f.pos.x, dz = t.pos.z - f.pos.z, d = Math.hypot(dx, dz) - (f.def.scale - 1) * 0.9 - (t.def.scale - 1) * 0.5; if (d < r && Math.abs(f.y - t.y) < up && F.hurt(t, f, { dir: V(dx, 0, dz).normalize(), esp: 1, ...h })) { f.energy = Math.min(100, f.energy + 4); return true; } }

// roda a cada quadro enquanto o lutador está no golpe de comando; devolve [pose, velocidade]
export function stepEsp(F, f, dt) {
  const { k } = f.esp, e = f.esp, id = f.def.id, d = f.fwd(), col = f.def.color, t = f.t;
  if (k === 0) {
    f.vel.multiplyScalar(Math.max(0, 1 - dt * 12)); const [a, b] = THROW[id]; if (t > 0.17 && !e.n) { e.n = 1; bolt(F, f); f.vel.addScaledVector(d, -2.5); } if (t < 0.17) F.fx.part(f.pos.x + d.x * 0.5 + rand(-0.5, 0.5), f.y + rand(0.8, 1.7), f.pos.z + d.z * 0.5 + rand(-0.5, 0.5), 0, 0.5, 0, 0.2, 0.3, col); if (t > 0.46) f.set('idle'); return [t < 0.15 ? a : b, 26];
  }
  if (k === 1) {
    const T = [0.12, 0.27, 0.42], run = t > 0.07 && t < 0.5, sp = { tobias: 11.5, dante: 7, barao: 7.5 }[id] || 9; f.vel.set(run ? d.x * sp : f.vel.x * 0.8, 0, run ? d.z * sp : f.vel.z * 0.8); if (F.dist() < 1.15 && run) f.vel.multiplyScalar(0.25);
    if (id !== 'tobias' && id !== 'dante' && id !== 'maia') f.rig.spin = Math.min(1, t / 0.52) * Math.PI * 4; if (id === 'maia') { f.rig.flip = Math.min(1, t / 0.52) * Math.PI * 4; f.rig.spin = 0; }
    if (run) { const a = t * 24; F.fx.part(f.pos.x + Math.cos(a) * 0.9, f.y + rand(0.4, 1.5), f.pos.z + Math.sin(a) * 0.9, -d.x * 2, 0.5, -d.z * 2, 0.3, 0.4, e.n % 2 ? 0xffffff : col); }
    if (e.n < 3 && t > T[e.n]) { const last = e.n === 2; e.n++; sfx('whoosh'); const c = f.chest(); F.fx.slash(V(c.x + d.x * 0.4, c.y - 0.2, c.z + d.z * 0.4), f.yaw, e.n % 2 ? col : 0xffffff, 1.5 * f.def.scale, rand(-0.4, 0.4)); if (id === 'tobias') { if (!e.hit) e.hit = touch(F, f, { dmg: 84, heavy: 1, down: 1, knock: 10 }, 1.6); } else touch(F, f, last ? { dmg: 40, heavy: 1, down: 1, knock: 8, launch: 5 } : { dmg: 22, stun: 0.42, knock: 5 }); }
    if (t > 0.66) { f.rig.spin = f.rig.flip = 0; f.set('idle'); }
    const pose = t > 0.54 ? POSES.stance : id === 'zeca' ? heel : id === 'maia' ? ball : id === 'tobias' ? bull : id === 'dante' ? (t * 14 % 2 < 1 ? jabL : jabR) : wide; return [pose, id === 'dante' ? 40 : 24];
  }
  if (t > 0.07 && !e.up) { e.up = 1; f.vy = 8.4; f.y = 0.02; f.inv = Math.max(f.inv, 0.12); sfx('jump'); F.fx.ring(V(f.pos.x, 0.06, f.pos.z), col, 0.3, 2, 0.3); if (id === 'barao') F.fx.mesh('col', (f.def.hot || 0xff6a20), 0.45, (m, q) => { m.position.set(f.pos.x, 0, f.pos.z); m.scale.set(0.9 * (1 - q * 0.6), 4 * Math.min(1, q * 5), 0.9 * (1 - q * 0.6)); m.material.opacity = 0.4 * (1 - q); }); if (id === 'marina') F.fx.mesh('col', 0x46c8ff, 0.5, (m, q) => { m.position.set(f.pos.x, 0, f.pos.z); m.scale.set(0.7, 3.4 * Math.min(1, q * 4), 0.7); m.material.opacity = 0.5 * (1 - q); }); }
  f.vel.set(e.up ? d.x * 2.6 : 0, 0, e.up ? d.z * 2.6 : 0); if (e.up && f.vy > 0) F.fx.part(f.pos.x + rand(-0.3, 0.3), f.y + rand(0.6, 2), f.pos.z + rand(-0.3, 0.3), 0, -2, 0, 0.32, 0.45, col);
  if (e.n < 2 && t > [0.09, 0.24][e.n]) { e.n++; const c = f.chest(); F.fx.slash(V(c.x + d.x * 0.4, c.y + 0.3, c.z + d.z * 0.4), f.yaw, e.n > 1 ? 0xffffff : col, 1.5 * f.def.scale, 1.4); touch(F, f, { dmg: e.n > 1 ? 52 : 34, heavy: 1, launch: e.n > 1 ? 6.5 : 7.8, knock: 2.4, stop: 0.06 }, 1.75); }
  if (id === 'zeca') f.rig.flip = -Math.min(1, Math.max(0, t - 0.07) / 0.55) * Math.PI * 2; if (id === 'dante' || id === 'marina') f.rig.spin = Math.min(1, Math.max(0, t - 0.07) / 0.5) * Math.PI * 2;
  if (t > 0.3 && f.grounded) { f.rig.spin = f.rig.flip = 0; f.vel.set(0, 0, 0); f.rooted = 0.16; f.set('idle'); }
  return [t < 0.07 ? crouch : id === 'zeca' ? flipk : id === 'maia' ? claws : rise, 26];
}

const G = {};
const fixa = g => { g.userData.fixa = 1; return g; }, mat = (c, o = {}) => new THREE.MeshBasicMaterial({ color: c, fog: false, ...o });
function crescent() { const s = new THREE.Shape(); s.absarc(0, 0, 1, -1.25, 1.25, false); s.absarc(-0.75, 0, 1.12, 0.95, -0.95, true); return new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: false }).translate(-0.4, 0, -0.06).rotateY(-Math.PI / 2); }
function fistGeo() { const g = new THREE.Group(), b = new THREE.SphereGeometry(1, 16, 12), v = mat(0xb48cff), k = mat(0x3a1a78); const m = new THREE.Mesh(b, v), o = new THREE.Mesh(b, mat(0x1a0c38, { side: THREE.BackSide })), th = new THREE.Mesh(b, mat(0x8a5cf0)), cu = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.7, 0.6, 16).rotateX(Math.PI / 2), k); m.scale.set(1, 0.95, 1.15); o.scale.set(1.1, 1.05, 1.27); th.scale.set(0.42, 0.42, 0.6); th.position.set(-0.75, 0.3, 0.2); cu.position.z = -1.15; g.add(m, o, th, cu); return g; }
// projétil da meia-lua: cada lutador tem o seu
function bolt(F, f) {
  const id = f.def.id, d = f.fwd(), c = f.chest().addScaledVector(d, 0.75), col = f.def.color; sfx(id === 'tobias' ? 'whoosh' : id);
  const O = { zeca: { v: 17, r: 0.3, shard: 1, h: { dmg: 58, stun: 0.55, knock: 4 } }, maia: { v: 14.5, r: 0.55, h: { dmg: 60, stun: 0.5, knock: 5 } }, tobias: { v: 11, r: 0.5, g: 9, up: 3.3, boom: 1.1, h: { dmg: 80, heavy: 1, down: 1, knock: 6 } }, marina: { v: 11.5, r: 0.46, h: { dmg: 66, heavy: 1, down: 1, knock: 8 } }, dante: { v: 13.5, r: 0.42, h: { dmg: 64, stun: 0.6, knock: 6, heavy: 1 } }, barao: { v: 12.5, r: 0.5, color: (f.def.hot || 0xff6a20), boom: 1.2, h: { dmg: 66, heavy: 1, down: 1, knock: 6 } } }[id];
  let m; if (id === 'maia') m = new THREE.Mesh(G.cr ||= fixa(crescent()), mat(0xffa040)); if (id === 'dante') m = fistGeo(); if (id === 'tobias') { m = new THREE.Mesh(G.rk ||= fixa(new THREE.IcosahedronGeometry(1, 0)), new THREE.MeshLambertMaterial({ color: 0x9a8f80, flatShading: true })); }
  F.shot(f, c, d.clone().multiplyScalar(O.v).setY(O.up || 0), { ...O, h: { ...O.h, esp: 1 }, m, life: 1.7, clash: 1, spinZ: id === 'tobias' ? 9 : 0, trail: id === 'tobias' ? 0xc8a070 : id === 'maia' ? 0xff7a1a : undefined }); F.fx.flash(c, O.color || col, 0.6, 0.14);
}
