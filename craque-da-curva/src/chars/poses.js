// Poses e animações procedurais dos jogadores.
// Uma pose é um objeto com ângulos (radianos) em termos "naturais":
//   root: deslocamento/rotação do quadril; spine/chest/neck/head: [inclinar frente, girar, inclinar lado]
//   armL/armR: { raise (abrir para o lado), fwd (levar à frente), twist, elbow }
//   legL/legR: { swing (à frente), spread (abrir), twist, knee, foot (ponta p/ baixo) }
import * as THREE from 'three';
import { ARM_ANGLE, ARM_DIR_L } from './skeleton.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

export function neutral() {
  return {
    root: { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0 },
    spine: [0, 0, 0], chest: [0, 0, 0], neck: [0, 0, 0], head: [0, 0, 0],
    armL: { raise: 0.12, fwd: 0.05, twist: 0, elbow: 0.2 }, armR: { raise: 0.12, fwd: 0.05, twist: 0, elbow: 0.2 },
    legL: { swing: 0, spread: 0.0, twist: 0, knee: 0.04, foot: 0 }, legR: { swing: 0, spread: 0.0, twist: 0, knee: 0.04, foot: 0 },
    shL: 0, shR: 0,
  };
}

export function lerpPose(a, b, t, out = neutral()) {
  const L = (x, y) => x + (y - x) * t;
  for (const k of ['x', 'y', 'z', 'rx', 'ry', 'rz']) out.root[k] = L(a.root[k], b.root[k]);
  for (const k of ['spine', 'chest', 'neck', 'head']) for (let i = 0; i < 3; i++) out[k][i] = L(a[k][i], b[k][i]);
  for (const k of ['armL', 'armR']) for (const p of ['raise', 'fwd', 'twist', 'elbow']) out[k][p] = L(a[k][p], b[k][p]);
  for (const k of ['legL', 'legR']) for (const p of ['swing', 'spread', 'twist', 'knee', 'foot']) out[k][p] = L(a[k][p], b[k][p]);
  out.shL = L(a.shL, b.shL); out.shR = L(a.shR, b.shR);
  return out;
}
export function copyPose(a) { return lerpPose(a, a, 0); }
// Cria uma pose a partir de um parcial (sobre a neutra).
export function P(partial) {
  const p = neutral();
  for (const k in partial) {
    const v = partial[k];
    if (Array.isArray(v)) p[k] = v.slice();
    else if (typeof v === 'object') Object.assign(p[k], v);
    else p[k] = v;
  }
  return p;
}
// Keyframes: [[t, pose], ...] → pose no tempo t (suavizado).
export function sampleKeys(keys, t, out) {
  if (t <= keys[0][0]) return lerpPose(keys[0][1], keys[0][1], 0, out);
  for (let i = 0; i < keys.length - 1; i++) {
    const [t0, p0] = keys[i], [t1, p1] = keys[i + 1];
    if (t <= t1) return lerpPose(p0, p1, smooth((t - t0) / (t1 - t0)), out);
  }
  const last = keys[keys.length - 1][1];
  return lerpPose(last, last, 0, out);
}

// ------------------------------------------------------------------ aplicação nos ossos
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _e = new THREE.Euler();
const AX = new THREE.Vector3(1, 0, 0), AY = new THREE.Vector3(0, 1, 0), AZ = new THREE.Vector3(0, 0, 1);
const ELBOW_AX_L = new THREE.Vector3().crossVectors(new THREE.Vector3(...ARM_DIR_L), AZ).normalize();
const ELBOW_AX_R = new THREE.Vector3().crossVectors(new THREE.Vector3(-ARM_DIR_L[0], ARM_DIR_L[1], 0), AZ).normalize();
const ARM_AX_L = new THREE.Vector3(...ARM_DIR_L);
const ARM_AX_R = new THREE.Vector3(-ARM_DIR_L[0], ARM_DIR_L[1], 0);

function setEuler(bone, x, y, z) { _e.set(x, y, z, 'YXZ'); bone.quaternion.setFromEuler(_e); }

export function applyPose(bones, rest, p) {
  const r = p.root;
  bones.hips.position.set(rest.hips.x + r.x, rest.hips.y + r.y, rest.hips.z + r.z);
  setEuler(bones.hips, r.rx, r.ry, r.rz);
  setEuler(bones.spine, p.spine[0], p.spine[1], p.spine[2]);
  setEuler(bones.chest, p.chest[0], p.chest[1], p.chest[2]);
  setEuler(bones.neck, p.neck[0], p.neck[1], p.neck[2]);
  setEuler(bones.head, p.head[0], p.head[1], p.head[2]);
  bones.shoulderL.quaternion.setFromAxisAngle(AZ, p.shL);
  bones.shoulderR.quaternion.setFromAxisAngle(AZ, -p.shR);
  // braços: abaixa até a lateral (Z), gira no próprio eixo, depois leva à frente (X)
  for (const s of ['L', 'R']) {
    const a = p['arm' + s], sg = s === 'L' ? 1 : -1;
    const ub = bones['upperArm' + s];
    _q.setFromAxisAngle(AZ, sg * (-ARM_ANGLE + a.raise));
    _q2.setFromAxisAngle(s === 'L' ? ARM_AX_L : ARM_AX_R, sg * a.twist);
    _q.multiply(_q2);
    _q2.setFromAxisAngle(AX, -a.fwd);
    ub.quaternion.copy(_q2).multiply(_q);
    bones['foreArm' + s].quaternion.setFromAxisAngle(s === 'L' ? ELBOW_AX_L : ELBOW_AX_R, a.elbow);
    const l = p['leg' + s];
    _q.setFromAxisAngle(AZ, sg * l.spread);
    _q2.setFromAxisAngle(AY, sg * l.twist);
    _q.multiply(_q2);
    _q2.setFromAxisAngle(AX, -l.swing);
    bones['upperLeg' + s].quaternion.copy(_q2).multiply(_q);
    bones['lowerLeg' + s].quaternion.setFromAxisAngle(AX, l.knee);
    bones['foot' + s].quaternion.setFromAxisAngle(AX, l.foot);
  }
}

// ------------------------------------------------------------------ animações
export function idlePose(t, out = neutral(), seed = 0) {
  const p = lerpPose(out, neutral(), 1, out);
  const b = Math.sin(t * 1.6 + seed);
  p.chest[0] = -0.02 + 0.015 * b;
  p.spine[0] = 0.02;
  p.root.y = -0.008 + 0.004 * b;
  p.root.rz = 0.02 * Math.sin(t * 0.5 + seed);
  p.legL.spread = 0.06; p.legR.spread = 0.06; p.legL.knee = 0.08; p.legR.knee = 0.08;
  p.armL.raise = 0.14 + 0.02 * b; p.armR.raise = 0.14 + 0.02 * b;
  p.armL.elbow = 0.22; p.armR.elbow = 0.22;
  p.head[1] = 0.08 * Math.sin(t * 0.37 + seed * 2);
  return p;
}

// corrida: phase em radianos, k = intensidade (0 trote .. 1 sprint)
export function runPose(phase, k = 1, out = neutral()) {
  const p = lerpPose(out, neutral(), 1, out);
  const s = Math.sin(phase), c = Math.cos(phase);
  const sw = 0.35 + 0.3 * k;
  p.legL.swing = sw * s; p.legR.swing = -sw * s;
  p.legL.knee = 0.15 + (0.7 + 0.6 * k) * Math.max(0, c) ** 1.3 + 0.12;
  p.legR.knee = 0.15 + (0.7 + 0.6 * k) * Math.max(0, -c) ** 1.3 + 0.12;
  p.legL.foot = -0.15 * s + 0.1; p.legR.foot = 0.15 * s + 0.1;
  p.armL.fwd = -(0.35 + 0.35 * k) * s; p.armR.fwd = (0.35 + 0.35 * k) * s;
  p.armL.elbow = 1.25; p.armR.elbow = 1.25; p.armL.raise = 0.18; p.armR.raise = 0.18;
  p.spine[0] = 0.08 + 0.08 * k; p.chest[1] = -0.12 * s; p.root.ry = 0.1 * s;
  p.root.y = -0.035 + 0.035 * Math.abs(c);
  p.head[0] = -0.06 - 0.05 * k;
  return p;
}

// Chute (perna direita). Duração ~1.0s; contato com a bola em KICK_CONTACT.
export const KICK_CONTACT = 0.34;
const KICK_KEYS = [
  [0.0, P({ legR: { swing: -0.35, knee: 0.7, foot: 0.2 }, legL: { swing: 0.35, knee: 0.25 }, armL: { raise: 0.45, fwd: 0.35, elbow: 0.6 }, armR: { raise: 0.3, fwd: -0.35, elbow: 0.8 }, spine: [0.12, 0, 0], root: { x: 0, y: -0.02, z: 0, rx: 0, ry: 0.05, rz: 0 } })],
  [0.2, P({ legR: { swing: -0.8, knee: 1.75, foot: 0.45, spread: 0.06 }, legL: { swing: 0.18, knee: 0.3, foot: -0.05 }, armL: { raise: 1.15, fwd: 0.25, elbow: 0.35 }, armR: { raise: 0.75, fwd: -0.45, elbow: 0.5 }, spine: [0.05, -0.18, 0.05], chest: [0, -0.15, 0], head: [0.25, 0.1, 0], root: { x: 0, y: -0.06, z: 0, rx: 0, ry: 0.28, rz: 0.12 } })],
  [KICK_CONTACT, P({ legR: { swing: 0.25, knee: 0.35, foot: 0.65, twist: 0.25 }, legL: { swing: 0.1, knee: 0.35, foot: -0.1 }, armL: { raise: 1.25, fwd: 0.55, elbow: 0.35 }, armR: { raise: 0.85, fwd: -0.55, elbow: 0.45 }, spine: [0.12, 0.05, 0.05], chest: [0.05, 0.15, 0], head: [0.35, 0, 0], root: { x: 0, y: -0.05, z: 0, rx: 0, ry: -0.05, rz: 0.1 } })],
  [0.56, P({ legR: { swing: 1.15, knee: 0.25, foot: 0.4, twist: 0.2 }, legL: { swing: -0.1, knee: 0.2, foot: 0.35 }, armL: { raise: 1.05, fwd: 0.2, elbow: 0.4 }, armR: { raise: 0.9, fwd: 0.4, elbow: 0.6 }, spine: [-0.05, 0.12, 0.0], chest: [-0.05, 0.2, 0], head: [0.1, 0, 0], root: { x: 0, y: 0.0, z: 0, rx: 0, ry: -0.2, rz: 0.04 } })],
  [0.95, P({ legR: { swing: 0.2, knee: 0.35, foot: 0.1 }, legL: { swing: -0.1, knee: 0.15 }, armL: { raise: 0.4, fwd: 0.1, elbow: 0.4 }, armR: { raise: 0.4, fwd: 0.1, elbow: 0.4 }, spine: [0.05, 0, 0], root: { x: 0, y: -0.02, z: 0, rx: 0, ry: 0, rz: 0 } })],
];
export function kickPose(t, out = neutral()) { return sampleKeys(KICK_KEYS, t, out); }

// Passe/condução curta (toque lateral) ~0.45s, contato em 0.18
export const TOUCH_CONTACT = 0.16;
const TOUCH_KEYS = [
  [0.0, P({ legR: { swing: -0.3, knee: 0.8 }, legL: { swing: 0.25, knee: 0.3 }, armL: { raise: 0.3, fwd: 0.3, elbow: 1.0 }, armR: { raise: 0.3, fwd: -0.3, elbow: 1.0 }, spine: [0.15, 0, 0] })],
  [TOUCH_CONTACT, P({ legR: { swing: 0.35, knee: 0.4, foot: 0.3, twist: 0.4 }, legL: { swing: 0.0, knee: 0.35 }, armL: { raise: 0.5, fwd: 0.2, elbow: 0.9 }, armR: { raise: 0.4, fwd: -0.2, elbow: 0.9 }, spine: [0.15, 0.08, 0] })],
  [0.42, P({ legR: { swing: 0.0, knee: 0.4 }, legL: { swing: 0.1, knee: 0.3 }, armL: { raise: 0.25, fwd: 0.0, elbow: 1.0 }, armR: { raise: 0.25, fwd: 0.0, elbow: 1.0 }, spine: [0.12, 0, 0] })],
];
export function touchPose(t, out = neutral()) { return sampleKeys(TOUCH_KEYS, t, out); }

// Goleiro em posição de espera
export function keeperReady(t, out = neutral()) {
  const p = lerpPose(out, neutral(), 1, out);
  const b = Math.sin(t * 7);
  p.root.y = -0.13 + 0.012 * b;
  p.spine[0] = 0.28; p.chest[0] = 0.05; p.head[0] = -0.3;
  p.legL.swing = 0.3; p.legR.swing = 0.3; p.legL.knee = 0.62; p.legR.knee = 0.62;
  p.legL.spread = 0.2; p.legR.spread = 0.2; p.legL.foot = -0.2; p.legR.foot = -0.2;
  p.armL.raise = 0.55; p.armR.raise = 0.55; p.armL.fwd = 0.55; p.armR.fwd = 0.55;
  p.armL.elbow = 0.7; p.armR.elbow = 0.7;
  return p;
}
// Mergulho do goleiro: side = +1 (para a esquerda do goleiro, +X local) ou -1; k = progresso 0..1; high = 0..1 (altura)
export function keeperDive(k, side, high, out = neutral()) {
  const p = lerpPose(out, neutral(), 1, out);
  const e = smooth(k);
  const up = 2.75 - 0.9 * (1 - high);
  const near = side > 0 ? 'L' : 'R', far = side > 0 ? 'R' : 'L';
  p.root.y = -0.1 * (1 - e);
  p.spine[0] = 0.15 * (1 - e); p.spine[2] = -side * 0.15 * e; p.head[2] = -side * 0.1 * e;
  p['arm' + near].raise = 0.6 + (up - 0.6) * e; p['arm' + near].fwd = 0.5 * (1 - e) + 0.15; p['arm' + near].elbow = 0.6 * (1 - e) + 0.05;
  p['arm' + far].raise = 0.6 + (up - 0.35 - 0.6) * e; p['arm' + far].fwd = 0.5 * (1 - e) + 0.5 * e; p['arm' + far].elbow = 0.6 * (1 - e) + 0.15;
  p['leg' + near].spread = 0.2 + 0.25 * e; p['leg' + near].knee = 0.6 * (1 - e) + 0.15;
  p['leg' + far].spread = 0.2 + 0.1 * e; p['leg' + far].knee = 0.6 * (1 - e) + 0.6 * e; p['leg' + far].swing = 0.3 * (1 - e) - 0.1;
  p['leg' + near].swing = 0.3 * (1 - e);
  return p;
}
// Voo do goleiro (corpo inteiro gira no quadril): k = 0..1 do salto, land = 0..1 caindo no chão.
// Fases: impulso (agacha na perna de apoio e joga os braços), explosão (perna de impulso estica,
// a outra sobe dobrada), voo esticado com as duas mãos juntas indo na bola, e a queda amortecida.
export function keeperFly(k, side, land = 0, out = neutral()) {
  const p = lerpPose(out, neutral(), 1, out);
  const near = side > 0 ? 'L' : 'R', far = side > 0 ? 'R' : 'L';
  const load = smooth(Math.min(1, k / 0.16)) * (1 - smooth((k - 0.12) / 0.14));
  const e = smooth((k - 0.08) / 0.5);            // extensão
  const st = Math.sin(Math.PI * Math.min(1, Math.max(0, (k - 0.35) / 0.65)));   // esticada máxima no meio do voo
  // tronco: inclina para o lado, peito virado para a bola/câmera, cabeça acompanhando
  p.spine[0] = 0.28 * (1 - e) + 0.12 * load - 0.1 * e; p.chest[0] = -0.08 * e;
  p.spine[2] = -side * (0.18 * load + 0.1 * e); p.chest[2] = -side * 0.06 * e;
  p.root.ry = side * 0.18 * e; p.head[0] = -0.2 * e; p.head[2] = side * 0.18 * e; p.head[1] = side * 0.1 * e;
  // braços: descem no impulso, depois esticam juntos acima da cabeça (palmas viradas para a bola)
  const reach = 0.55 + 2.45 * e + 0.12 * st;
  p['arm' + near].raise = 0.55 - 0.25 * load + (reach - 0.55) * e; p['arm' + near].fwd = 0.55 * (1 - e) - 0.2 * load + 0.1 * e; p['arm' + near].elbow = 0.7 * (1 - e) + 0.02;
  p['arm' + far].raise = 0.55 - 0.25 * load + (reach - 0.2 - 0.55) * e; p['arm' + far].fwd = 0.55 * (1 - e) - 0.2 * load + 0.38 * e; p['arm' + far].elbow = 0.7 * (1 - e) + 0.08;
  p['arm' + near].twist = -0.4 * e; p['arm' + far].twist = -0.4 * e;
  // pernas: apoio dobra no impulso e estica na explosão; a outra sobe dobrada e cruza à frente
  p['leg' + near].spread = 0.2 + 0.1 * load + 0.22 * e; p['leg' + near].knee = 0.62 + 0.45 * load - (0.62 + 0.45 * load - 0.05) * e;
  p['leg' + near].swing = 0.3 * (1 - e) - 0.12 * e; p['leg' + near].foot = 0.55 * e;
  p['leg' + far].spread = 0.2 - 0.15 * load + 0.02 * e; p['leg' + far].knee = 0.62 * (1 - e) + (1.25 - 0.3 * st) * e; p['leg' + far].swing = 0.3 * (1 - e) + (0.55 - 0.2 * st) * e;
  p['leg' + far].foot = 0.3 * e;
  if (land > 0) {
    // amortece: braço de baixo protege, joelhos encolhem, cabeça levanta
    const l = smooth(land);
    p['arm' + near].raise -= 0.6 * l; p['arm' + near].fwd += 0.45 * l; p['arm' + near].elbow += 0.5 * l;
    p['arm' + far].raise -= 0.9 * l; p['arm' + far].fwd += 0.6 * l; p['arm' + far].elbow += 0.7 * l;
    p['leg' + far].knee -= 0.3 * l; p['leg' + near].knee += 0.4 * l; p['leg' + near].swing += 0.25 * l;
    p.head[2] += side * 0.2 * l; p.root.ry *= 1 - 0.5 * l;
  }
  return p;
}
// Goleiro caído agarrado na bola (abraça junto ao peito, pernas encolhidas)
export function keeperHug(t, side, out = neutral()) {
  const p = lerpPose(out, neutral(), 1, out);
  const near = side > 0 ? 'L' : 'R', far = side > 0 ? 'R' : 'L';
  p.armL.raise = p.armR.raise = 0.45; p.armL.fwd = p.armR.fwd = 1.35; p.armL.elbow = p.armR.elbow = 2.05; p.armL.twist = p.armR.twist = -0.5;
  p['leg' + far].swing = 0.7; p['leg' + far].knee = 1.3; p['leg' + near].swing = 0.35; p['leg' + near].knee = 0.9;
  p.spine[0] = 0.25; p.head[0] = 0.2; p.head[2] = side * 0.25 + 0.03 * Math.sin(t * 2);
  return p;
}

// Passinho lateral de ajuste antes do chute
export function keeperShuffle(t, dir, out = neutral()) {
  const p = keeperReady(t, out);
  const s = Math.sin(t * 16);
  p.legL.spread = 0.2 + 0.12 * Math.max(0, s * dir); p.legR.spread = 0.2 + 0.12 * Math.max(0, -s * dir);
  p.root.y += 0.02 * Math.abs(s);
  return p;
}
// Defesa no meio (agarra a bola)
export function keeperCatch(k, out = neutral()) {
  const p = keeperReady(0, out);
  const e = smooth(k);
  p.armL.fwd = 0.55 + 0.75 * e; p.armR.fwd = 0.55 + 0.75 * e; p.armL.raise = 0.55 - 0.35 * e; p.armR.raise = 0.55 - 0.35 * e;
  p.armL.elbow = 0.7 + 0.6 * e; p.armR.elbow = 0.7 + 0.6 * e;
  return p;
}
// Barreira: mãos protegendo, pulo
export function wallPose(jump, t, out = neutral(), seed = 0) {
  const p = lerpPose(out, neutral(), 1, out);
  p.armL.raise = -0.12; p.armR.raise = -0.12; p.armL.fwd = 0.42; p.armR.fwd = 0.42;
  p.armL.elbow = 0.55; p.armR.elbow = 0.55; p.armL.twist = 0.3; p.armR.twist = 0.3;
  p.legL.spread = 0.04; p.legR.spread = 0.04;
  p.head[0] = 0.05 + 0.03 * Math.sin(t * 1.3 + seed); p.chest[0] = 0.02 * Math.sin(t * 1.7 + seed);
  // jump: -1..0 agachando, 0..1 no ar
  if (jump < 0) { const c = -jump; p.root.y = -0.12 * c; p.legL.knee = p.legR.knee = 0.9 * c; p.legL.swing = p.legR.swing = 0.4 * c; p.spine[0] = 0.25 * c; }
  else if (jump > 0) { const a = Math.sin(Math.PI * jump); p.root.y = 0.42 * a; p.legL.knee = p.legR.knee = 0.25 + 0.45 * a; p.legL.foot = p.legR.foot = 0.5 * a; p.head[0] = -0.15 * a; }
  return p;
}
// Comemorações
export function celebratePose(kind, t, out = neutral()) {
  const p = lerpPose(out, neutral(), 1, out);
  if (kind === 0) { // braços para o alto, pulando
    const j = Math.abs(Math.sin(t * 5));
    p.root.y = 0.12 * j; p.legL.knee = p.legR.knee = 0.3 + 0.5 * (1 - j); p.legL.swing = p.legR.swing = 0.3 * (1 - j);
    p.armL.raise = p.armR.raise = 2.55 + 0.15 * Math.sin(t * 10); p.armL.fwd = p.armR.fwd = 0.25; p.armL.elbow = p.armR.elbow = 0.3;
    p.head[0] = -0.3; p.chest[0] = -0.15;
  } else if (kind === 1) { // aviãozinho
    const ph = t * 9;
    runPose(ph, 0.5, p);
    p.armL.raise = p.armR.raise = 1.45; p.armL.fwd = p.armR.fwd = -0.05; p.armL.elbow = p.armR.elbow = 0.05;
    p.root.rz = 0.25 * Math.sin(t * 2.2); p.spine[0] = 0.1; p.head[0] = -0.15;
  } else if (kind === 2) { // punho cerrado
    const k = smooth(t * 3);
    p.legL.swing = 0.2; p.legR.swing = -0.15; p.legL.knee = 0.4; p.legR.knee = 0.2; p.root.y = -0.06;
    p.armR.raise = 0.35; p.armR.fwd = 0.6 + 0.3 * Math.sin(t * 8) * k; p.armR.elbow = 2.0;
    p.armL.raise = 0.6; p.armL.fwd = -0.2; p.armL.elbow = 0.8; p.spine[0] = 0.15 * k; p.head[0] = -0.2;
    p.chest[1] = -0.3 * k;
  } else if (kind === 3) { // apontando para o céu
    p.armL.raise = 2.2; p.armL.fwd = 0.6; p.armL.elbow = 0.15; p.armR.raise = 2.2; p.armR.fwd = 0.6; p.armR.elbow = 0.15;
    p.head[0] = -0.45; p.chest[0] = -0.12; p.legL.knee = 0.1; p.root.y = 0.02 * Math.sin(t * 3);
  } else if (kind === 4) { // joelhada: corre e desliza de joelhos com os braços abertos
    if (t < 0.7) { runPose(t * 14, 0.9, p); }
    else {
      const k = smooth((t - 0.7) / 0.25);
      p.root.y = -0.5 * k; p.root.rx = 0;
      p.legL.swing = p.legR.swing = 0.05 * k; p.legL.knee = p.legR.knee = 1.65 * k; p.legL.foot = p.legR.foot = 0.6 * k;
      p.legL.spread = p.legR.spread = 0.12;
      p.armL.raise = p.armR.raise = 1.5 + 0.9 * k; p.armL.fwd = p.armR.fwd = 0.25; p.armL.elbow = p.armR.elbow = 0.25;
      p.spine[0] = -0.35 * k; p.chest[0] = -0.2 * k; p.head[0] = -0.5 * k;
    }
  } else if (kind === 5) { // mão na orelha: "não estou ouvindo!"
    const sw = Math.sin(t * 2.2);
    p.armR.raise = 1.75; p.armR.fwd = 0.15; p.armR.elbow = 2.5; p.armR.twist = 0.4;
    p.armL.raise = 0.9 + 0.15 * sw; p.armL.fwd = 0.35; p.armL.elbow = 0.4;
    p.head[2] = -0.25; p.head[1] = -0.2; p.chest[2] = 0.1; p.spine[2] = 0.08 * sw;
    p.legL.spread = p.legR.spread = 0.14; p.legL.knee = p.legR.knee = 0.15;
  } else if (kind === 6) { // dancinha
    const b = t * 7.5, s = Math.sin(b), c = Math.cos(b);
    p.root.x = 0.07 * s; p.root.y = -0.06 + 0.04 * Math.abs(c); p.root.rz = 0.1 * s; p.root.ry = 0.25 * Math.sin(b * 0.5);
    p.legL.knee = 0.35 + 0.3 * Math.max(0, s); p.legR.knee = 0.35 + 0.3 * Math.max(0, -s); p.legL.swing = 0.25 * Math.max(0, s); p.legR.swing = 0.25 * Math.max(0, -s);
    p.armL.raise = 1.2 + 0.9 * Math.max(0, s); p.armR.raise = 1.2 + 0.9 * Math.max(0, -s); p.armL.elbow = p.armR.elbow = 1.0; p.armL.fwd = p.armR.fwd = 0.4;
    p.chest[2] = -0.12 * s; p.head[2] = 0.12 * s;
  } else { // braços cruzados, marra de craque
    const k = smooth(t * 2.5);
    p.armL.raise = 0.55; p.armR.raise = 0.55; p.armL.fwd = 1.15 * k; p.armR.fwd = 1.05 * k; p.armL.elbow = 2.2 * k; p.armR.elbow = 2.25 * k;
    p.armL.twist = -0.9 * k; p.armR.twist = -0.9 * k;
    p.chest[0] = -0.12; p.head[0] = -0.25; p.head[1] = 0.15 * Math.sin(t * 0.8);
    p.legL.spread = p.legR.spread = 0.16;
  }
  return p;
}
// Lamento: mãos na cabeça
export function sadPose(t, out = neutral()) {
  const p = lerpPose(out, neutral(), 1, out);
  p.armL.raise = 1.35; p.armR.raise = 1.35; p.armL.fwd = 1.35; p.armR.fwd = 1.35; p.armL.elbow = 2.35; p.armR.elbow = 2.35;
  p.armL.twist = -0.6; p.armR.twist = -0.6;
  p.head[0] = -0.25 + 0.05 * Math.sin(t * 2); p.spine[0] = -0.06;
  p.legL.spread = 0.07; p.legR.spread = 0.07;
  return p;
}
// Carrinho / bote do zagueiro
export function tacklePose(k, out = neutral()) {
  const p = lerpPose(out, neutral(), 1, out);
  const e = smooth(k);
  p.root.y = -0.55 * e; p.root.rx = -0.9 * e;
  p.legR.swing = 1.3 * e; p.legR.knee = 0.1; p.legL.swing = 0.2 * e; p.legL.knee = 1.4 * e;
  p.armL.raise = 0.9; p.armR.raise = 0.9; p.armL.fwd = -0.6 * e; p.armR.fwd = -0.6 * e; p.spine[0] = 0.4 * e; p.head[0] = 0.3 * e;
  return p;
}
