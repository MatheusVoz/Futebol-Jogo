// Lutadores originais: corpo montado por código + animação por poses.
// Convenção: o modelo olha para +Z; o lado esquerdo dele fica em +X.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const grad = new THREE.DataTexture(new Uint8Array([95, 170, 255]), 3, 1, THREE.RedFormat);
grad.minFilter = grad.magFilter = THREE.NearestFilter; grad.needsUpdate = true;

const outline = new THREE.MeshBasicMaterial({ color: 0x0d0f14, side: THREE.BackSide });
outline.onBeforeCompile = s => {
  s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normalize(normal) * 0.013;');
};

const toon = (color, o = {}) => new THREE.MeshToonMaterial({ color, gradientMap: grad, ...o });
const glow = (color, k = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), fog: false });

const G = {
  ball: (r, w = 20, h = 14) => new THREE.SphereGeometry(r, w, h),
  cyl: (a, b, h, n = 18) => new THREE.CylinderGeometry(a, b, h, n),
  cap: (r, l) => new THREE.CapsuleGeometry(r, l, 5, 12),
  cone: (r, h, n = 10) => new THREE.ConeGeometry(r, h, n),
  box: (x, y, z, r = 0.03) => new RoundedBoxGeometry(x, y, z, 2, r),
  tor: (r, t, a = Math.PI * 2) => new THREE.TorusGeometry(r, t, 8, 28, a),
  // membro com volume de músculo, da junta (y=0) até y=-len
  limb: (len, a, m, b) => {
    const p = [];
    for (let i = 0; i <= 10; i++) {
      const t = i / 10, r = t < 0.35 ? a + (m - a) * Math.sin(t / 0.35 * Math.PI / 2) : m + (b - m) * (1 - Math.cos((t - 0.35) / 0.65 * Math.PI / 2));
      p.push(new THREE.Vector2(r, -t * len));
    }
    p.unshift(new THREE.Vector2(a * 0.6, a * 0.7), new THREE.Vector2(0.001, a * 0.85));
    p.push(new THREE.Vector2(b * 0.6, -len - b * 0.6), new THREE.Vector2(0.001, -len - b * 0.75));
    return new THREE.LatheGeometry(p.reverse(), 14);
  },
  lathe: pts => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), 20),
};

function add(parent, geo, mat, p = [0, 0, 0], r = [0, 0, 0], s = 1, line = true) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(...p); m.rotation.set(...r);
  Array.isArray(s) ? m.scale.set(...s) : m.scale.setScalar(s);
  m.castShadow = true;
  if (line && !mat.transparent) { const o = new THREE.Mesh(geo, outline); m.add(o); }
  parent.add(m);
  return m;
}

function skeleton(b) {
  const g = () => new THREE.Group(), j = {};
  const root = g(); const body = j.body = g(); root.add(body);
  const hips = j.hips = g(); body.add(hips); hips.position.y = b.leg * 2 + 0.09;
  const sp = j.sp = g(); hips.add(sp); sp.position.y = 0.06;
  const hd = j.hd = g(); sp.add(hd); hd.position.y = b.torso + 0.07;
  for (const [k, s] of [['L', 1], ['R', -1]]) {
    const a = j['a' + k] = g(), e = j['e' + k] = g(), h = j['h' + k] = g();
    sp.add(a); a.position.set(s * b.shoulder, b.torso - 0.08, 0);
    a.add(e); e.position.y = -b.arm; e.add(h); h.position.y = -b.arm;
    const l = j['l' + k] = g(), n = j['k' + k] = g(), f = j['f' + k] = g();
    hips.add(l); l.position.set(s * b.hip, 0, 0);
    l.add(n); n.position.y = -b.leg; n.add(f); f.position.y = -b.leg;
  }
  return { root, j };
}

function basicBody(j, b, m) {
  const t = b.torso, w = b.shoulder, wa = b.waist;
  add(j.sp, G.lathe([[0.001, -0.1], [wa * 0.95, -0.08], [wa, 0.02], [wa * 0.98, t * 0.3], [w * 0.86, t * 0.62], [w * 0.92, t * 0.8], [w * 0.62, t * 0.98], [0.075, t + 0.05], [0.001, t + 0.07]]), m.torso, [0, 0, 0], [0, 0, 0], [1, 1, b.depth || 0.68]);
  add(j.hips, G.ball(wa * 1.08), m.hips, [0, -0.02, 0], [0, 0, 0], [1, 0.72, 0.8]);
  add(j.sp, G.cyl(0.065, 0.08, 0.14), m.skin, [0, t + 0.04, 0]);
  for (const k of ['L', 'R']) {
    const s = k === 'L' ? 1 : -1;
    add(j['a' + k], G.ball(b.armR * 1.35), m.shoulder || m.arm, [0, -0.01, 0]);
    add(j['a' + k], G.limb(b.arm, b.armR, b.armR * 1.18, b.armR * 0.8), m.arm);
    add(j['e' + k], G.limb(b.arm, b.armR * 0.85, b.armR * 1.05, b.armR * 0.6), m.fore);
    // mão fechada
    add(j['h' + k], G.box(0.1, 0.11, 0.12, 0.035), m.hand, [0, -0.05, 0.01], [0, 0, 0], b.fist || 1);
    add(j['h' + k], G.cap(0.022, 0.05), m.hand, [-s * 0.045, -0.04, 0.06], [0.2, 0, s * 0.9], b.fist || 1);
    add(j['l' + k], G.limb(b.leg, b.legR, b.legR * 1.15, b.legR * 0.72), m.leg);
    add(j['k' + k], G.limb(b.leg, b.legR * 0.76, b.legR * 0.9, b.legR * 0.5), m.shin);
    add(j['f' + k], G.box(0.13, 0.1, 0.29, 0.045), m.foot, [0, -0.04, 0.055], [0, 0, 0], b.foot || 1);
  }
}

function face(j, skin, iris, o = {}) {
  const h = j.hd, ink = toon(0x15110f), white = toon(0xffffff);
  add(h, G.ball(0.15, 24, 18), skin, [0, 0.14, 0], [0, 0, 0], [0.92, 1.1, 1]);
  add(h, G.ball(0.1), skin, [0, 0.045, 0.045], [0, 0, 0], [1, 0.8, 0.95]);
  add(h, G.cone(0.02, 0.06, 8), skin, [0, 0.115, 0.152], [-0.35, 0, 0], 1, false);
  for (const s of [1, -1]) {
    add(h, G.ball(0.03), white, [s * 0.055, 0.15, 0.125], [0, s * 0.35, 0], [1.15, 0.75, 0.6], false);
    add(h, G.ball(0.016), glow(iris), [s * 0.054, 0.15, 0.141], [0, 0, 0], [1, 1.1, 0.5], false);
    add(h, G.box(0.062, 0.014, 0.02, 0.006), ink, [s * 0.056, 0.183, 0.138], [0, s * 0.35, s * 0.28], 1, false);
    add(h, G.ball(0.03), skin, [s * 0.14, 0.13, 0], [0, 0, 0], [0.5, 1.2, 0.9]);
  }
  add(h, G.box(0.055, 0.01, 0.012, 0.004), ink, [0, 0.055, 0.138], [0, 0, o.smirk || 0], 1, false);
}

// ---------------------------------------------------------------- elenco
const leafGeo = (() => {
  const s = new THREE.Shape(); s.moveTo(0, 0); s.quadraticCurveTo(0.09, 0.12, 0, 0.32); s.quadraticCurveTo(-0.09, 0.12, 0, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.008, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 1, curveSegments: 6 });
  return g;
})();

export const ROSTER = [
  {
    id: 'lume', name: 'Lume', title: 'A vigia da última noite', color: 0xe4ff52, css: '#e4ff52', scale: 0.97,
    speed: 6.4, power: 1.06, armor: 0.96, stats: [3, 5, 4],
    pName: 'Dardos de Luz', uName: 'Enxame Aceso', pDesc: 'Cinco dardos que perseguem o rival', uDesc: 'Chuva de vaga-lumes vinda de todos os lados',
    line: 'Enquanto eu brilhar, ainda não é noite.',
    make() {
      const b = { leg: 0.44, torso: 0.46, arm: 0.28, shoulder: 0.19, waist: 0.135, hip: 0.09, armR: 0.047, legR: 0.078 };
      const { root, j } = skeleton(b), plum = toon(0x55317a), dark = toon(0x2b1840), li = glow(0xe4ff52), pale = toon(0xf2e9d8);
      basicBody(j, b, { torso: plum, hips: dark, skin: dark, arm: dark, shoulder: pale, fore: plum, hand: pale, leg: plum, shin: pale, foot: dark });
      // capacete liso de inseto
      add(j.hd, G.ball(0.175, 24, 18), plum, [0, 0.15, -0.01], [0, 0, 0], [0.95, 1.08, 1.05]);
      add(j.hd, G.ball(0.11), pale, [0, 0.05, 0.06], [0, 0, 0], [0.85, 0.75, 0.9]);
      for (const s of [1, -1]) {
        add(j.hd, G.ball(0.07), li, [s * 0.09, 0.165, 0.115], [0.1, s * 0.5, s * -0.45], [0.75, 1.15, 0.5]);
        add(j.hd, G.cap(0.011, 0.26), dark, [s * 0.1, 0.4, -0.06], [-0.35, 0, s * -0.35]);
        add(j.hd, G.ball(0.034), li, [s * 0.155, 0.54, -0.115]);
        // asas
        for (const [i, a] of [[0, 0.75], [1, 1.7]]) {
          const w = new THREE.Group(); w.position.set(s * 0.05, b.torso * 0.72, -0.13); j.sp.add(w); (j.wings ||= []).push([w, s, a]);
          add(w, G.ball(0.3, 18, 10), new THREE.MeshBasicMaterial({ color: 0xf3ffb0, transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide }), [0, 0.32 - i * 0.05, 0], [0, 0, 0], [0.38, 1.05 - i * 0.25, 0.03], false).castShadow = false;
        }
      }
      // lanterna nas costas
      const lamp = new THREE.Group(); lamp.position.set(0, -0.02, -0.15); lamp.rotation.x = 1.05; j.hips.add(lamp);
      add(lamp, G.lathe([[0.001, -0.42], [0.07, -0.36], [0.115, -0.22], [0.105, -0.08], [0.05, 0]]), li);
      for (const y of [-0.1, -0.2, -0.3]) add(lamp, G.tor(0.112 - Math.abs(y + 0.2) * 0.2, 0.012), dark, [0, y, 0], [Math.PI / 2, 0, 0]);
      add(j.sp, G.ball(0.05), li, [0, 0.33, 0.115], [0, 0, 0], [0.8, 1.3, 0.4]);
      return { root, j };
    },
  },
  {
    id: 'bumbo', name: 'Bumbo', title: 'O coração que bate forte', color: 0xff8a2a, css: '#ff8a2a', scale: 1.08,
    speed: 4.9, power: 1.2, armor: 0.84, stats: [5, 2, 5],
    pName: 'Batida de Chão', uName: 'Desfile do Trovão Surdo', pDesc: 'Onda de som pelo chão. Pule para escapar', uDesc: 'Quatro ondas gigantes no compasso',
    line: 'Escuta o ritmo. É a última coisa que tu vai ouvir.',
    make() {
      const b = { leg: 0.42, torso: 0.54, arm: 0.31, shoulder: 0.29, waist: 0.24, hip: 0.13, armR: 0.085, legR: 0.12, depth: 0.8, fist: 1.5, foot: 1.25 };
      const { root, j } = skeleton(b), skin = toon(0x6f4029), org = toon(0xf0701c), teal = toon(0x127a80), cream = toon(0xfff0d2), rope = toon(0xe8c477), ink = toon(0x241a1a);
      basicBody(j, b, { torso: skin, hips: teal, skin, arm: skin, fore: skin, hand: skin, leg: teal, shin: teal, foot: ink });
      face(j, skin, 0xffa53a, { smirk: 0.12 });
      add(j.hd, G.ball(0.158, 24, 18), ink, [0, 0.165, -0.022], [0, 0, 0], [0.97, 1.05, 1]);
      add(j.hd, G.ball(0.108), ink, [0, 0.02, 0.05], [0, 0, 0], [1.02, 0.7, 0.98]);
      add(j.hd, G.tor(0.146, 0.026), org, [0, 0.215, 0], [Math.PI / 2 - 0.1, 0, 0]);
      // tambor no peito e tambores nos antebraços
      const drum = (p, pos, rot, r, h) => {
        const g = new THREE.Group(); g.position.set(...pos); g.rotation.set(...rot); p.add(g);
        add(g, G.cyl(r, r, h, 24), org); add(g, G.cyl(r * 0.9, r * 0.9, h + 0.03, 24), cream);
        for (const s of [1, -1]) add(g, G.tor(r, 0.02), teal, [0, s * h / 2, 0], [Math.PI / 2, 0, 0]);
        for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; add(g, G.cap(0.008, h * 0.92), rope, [Math.cos(a) * r, 0, Math.sin(a) * r], [i % 2 ? 0.35 : -0.35, -a, 0], 1, false); }
        return g;
      };
      drum(j.sp, [0, 0.27, 0.17], [Math.PI / 2, 0, 0], 0.17, 0.12);
      for (const k of ['L', 'R']) { drum(j['e' + k], [0, -0.17, 0], [0, 0, 0], 0.145, 0.22); add(j['k' + k], G.tor(0.09, 0.024), org, [0, -0.32, 0], [Math.PI / 2, 0, 0]); }
      add(j.hips, G.tor(0.245, 0.035), org, [0, 0.06, 0], [Math.PI / 2, 0, 0], [1, 0.84, 1]);
      for (const s of [1, -1]) add(j.hips, G.box(0.1, 0.34, 0.03, 0.012), cream, [s * 0.08, -0.12, 0.2], [-0.12, 0, s * 0.08]);
      return { root, j };
    },
  },
  {
    id: 'cipo', name: 'Cipó', title: 'A floresta que sobrou', color: 0x5fe07a, css: '#5fe07a', scale: 1.06,
    speed: 5.4, power: 0.95, armor: 1.03, stats: [4, 3, 4],
    pName: 'Laço de Raiz', uName: 'Mata Fechada', pDesc: 'Puxa o rival para perto e fura a defesa', uDesc: 'Raízes cercam o rival e devolvem vida ao Cipó',
    line: 'Tudo que cai aqui vira adubo.',
    make() {
      const b = { leg: 0.47, torso: 0.48, arm: 0.33, shoulder: 0.21, waist: 0.14, hip: 0.09, armR: 0.052, legR: 0.075, fist: 1.15 };
      const { root, j } = skeleton(b), bark = toon(0x7a5134), dk = toon(0x432b20), leaf = toon(0x2f9e4c), leaf2 = toon(0x7fd04a), wood = toon(0xe0b271), eye = glow(0x9dffb0);
      basicBody(j, b, { torso: bark, hips: dk, skin: dk, arm: dk, fore: bark, hand: wood, leg: bark, shin: dk, foot: wood });
      add(j.hd, G.ball(0.15), dk, [0, 0.14, -0.02]);
      // máscara comprida de madeira com três frestas
      add(j.hd, G.lathe([[0.001, -0.2], [0.06, -0.17], [0.12, -0.02], [0.145, 0.14], [0.11, 0.27], [0.001, 0.32]]), wood, [0, 0.13, 0.05], [0, 0, 0], [1, 1, 0.72]);
      for (const x of [-0.06, 0, 0.06]) add(j.hd, G.cap(0.013, 0.09), eye, [x, 0.2 + (x ? 0 : 0.035), 0.151 - Math.abs(x) * 0.35], [-0.12, 0, x * -2], 1, false);
      for (let i = 0; i < 9; i++) { const a = (i - 4) * 0.36; add(j.hd, leafGeo, i % 2 ? leaf : leaf2, [Math.sin(a) * 0.11, 0.27 + Math.cos(a) * 0.05, -0.05], [-0.45, 0, -a], 1.15); }
      for (let i = 0; i < 13; i++) { const a = i / 13 * Math.PI * 2; add(j.sp, leafGeo, i % 2 ? leaf : leaf2, [Math.sin(a) * 0.12, b.torso - 0.01, Math.cos(a) * 0.09], [Math.PI * 0.72, a, 0, 'YXZ'], [1.15, 1, 1]).rotation.order = 'YXZ'; }
      for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; add(j.hips, leafGeo, i % 2 ? leaf2 : leaf, [Math.sin(a) * 0.12, 0.05, Math.cos(a) * 0.1], [Math.PI * 0.88, a, 0], 1.05).rotation.order = 'YXZ'; }
      for (const k of ['L', 'R']) {
        for (const y of [-0.08, -0.16, -0.24]) add(j['e' + k], G.tor(0.056, 0.015), leaf, [0, y, 0], [Math.PI / 2 + 0.35, 0, 0]);
        add(j['k' + k], G.tor(0.066, 0.016), leaf2, [0, -0.12, 0], [Math.PI / 2 + 0.4, 0, 0]);
        add(j['e' + k], leafGeo, leaf2, [0, -0.02, -0.04], [-0.7, 0, 0], 0.8);
      }
      return { root, j };
    },
  },
  {
    id: 'mare', name: 'Maré', title: 'O oceano não esqueceu', color: 0x3fd0ff, css: '#3fd0ff', scale: 1,
    speed: 5.8, power: 1.05, armor: 0.95, stats: [4, 4, 3],
    pName: 'Quebra-Mar', uName: 'Olho do Redemoinho', pDesc: 'Uma onda alta que empurra tudo', uDesc: 'Redemoinho que persegue e prende o rival',
    line: 'Esse planeta já teve mar. Eu lembro de cada onda.',
    make() {
      const b = { leg: 0.45, torso: 0.47, arm: 0.29, shoulder: 0.2, waist: 0.145, hip: 0.1, armR: 0.05, legR: 0.085 };
      const { root, j } = skeleton(b), skin = toon(0xb9805c), navy = toon(0x163a78), white = toon(0xf4fbff), coral = toon(0xff6f7d), aqua = toon(0x2bb6d9);
      basicBody(j, b, { torso: navy, hips: navy, skin, arm: skin, shoulder: white, fore: white, hand: navy, leg: navy, shin: white, foot: coral });
      face(j, skin, 0x2bb6d9);
      add(j.hd, G.ball(0.16, 24, 18), aqua, [0, 0.165, -0.026], [0, 0, 0], [1, 1.05, 1]);
      // coroa de coral ramificada
      for (let i = 0; i < 7; i++) {
        const a = (i - 3) * 0.42, g = new THREE.Group(); g.position.set(Math.sin(a) * 0.13, 0.27, Math.cos(a) * 0.08 - 0.03); g.rotation.set(-0.1, 0, -a * 0.7); j.hd.add(g);
        const h = 0.1 + 0.05 * (i % 2); add(g, G.cap(0.017, h), coral, [0, h / 2, 0]); add(g, G.cap(0.012, 0.05), coral, [0.026, h * 0.75, 0], [0, 0, -0.8]); add(g, G.cap(0.012, 0.04), coral, [-0.024, h * 0.5, 0], [0, 0, 0.8]);
      }
      // rabo de cavalo de água em segmentos
      let p = j.hd; j.tail = [];
      for (let i = 0; i < 7; i++) { const g = new THREE.Group(); g.position.set(0, i ? -0.12 : 0.2, i ? 0 : -0.16); p.add(g); add(g, G.ball(0.085 - i * 0.008), i % 2 ? white : aqua, [0, -0.06, 0], [0, 0, 0], [0.9, 1.15, 0.8]); j.tail.push(g); p = g; }
      // ondas no traje
      add(j.sp, G.tor(0.15, 0.022), white, [0, 0.2, 0], [Math.PI / 2 + 0.25, 0.2, 0], [1, 0.7, 1]); add(j.sp, G.tor(0.145, 0.018), aqua, [0, 0.13, 0], [Math.PI / 2 + 0.25, 0.2, 0], [1, 0.72, 1]);
      for (const k of ['L', 'R']) { const s = k === 'L' ? 1 : -1; add(j['e' + k], G.cone(0.05, 0.22, 4), coral, [s * 0.05, -0.1, -0.03], [0, 0, s * -0.5], [0.35, 1, 1]); add(j['k' + k], G.cone(0.05, 0.2, 4), coral, [s * 0.05, -0.16, -0.05], [-0.3, 0, s * -0.4], [0.35, 1, 1]); }
      return { root, j };
    },
  },
  {
    id: 'orbita', name: 'Órbita', title: 'Quem segura o céu', color: 0xc58bff, css: '#c58bff', scale: 1.03,
    speed: 5.3, power: 1.06, armor: 1.02, stats: [5, 3, 3],
    pName: 'Poço de Gravidade', uName: 'Queda das Luas', pDesc: 'Esfera lenta que suga quem está perto', uDesc: 'Pedaços da lua caem sobre o rival',
    line: '...',
    make() {
      const b = { leg: 0.47, torso: 0.47, arm: 0.3, shoulder: 0.205, waist: 0.145, hip: 0.095, armR: 0.056, legR: 0.082 };
      const { root, j } = skeleton(b), white = toon(0xece8f5), blk = toon(0x1d1a2b), vio = toon(0x8a4fe0), li = glow(0xd9b3ff), gold = toon(0xf2c14e);
      basicBody(j, b, { torso: white, hips: blk, skin: blk, arm: white, shoulder: vio, fore: blk, hand: white, leg: white, shin: blk, foot: vio });
      // cabeça: um pequeno planeta com anel, sem rosto
      add(j.hd, G.ball(0.17, 28, 20), blk, [0, 0.21, 0]);
      add(j.hd, G.ball(0.1), li, [0, 0.21, 0.09], [0, 0, 0], [1, 0.16, 0.9], false);
      j.ring = new THREE.Group(); j.ring.position.y = 0.21; j.ring.rotation.set(0.3, 0, 0.32); j.hd.add(j.ring);
      add(j.ring, G.tor(0.29, 0.018), gold, [0, 0, 0], [Math.PI / 2, 0, 0], [1, 1, 0.5]); add(j.ring, G.tor(0.245, 0.03), vio, [0, 0, 0], [Math.PI / 2, 0, 0], [1, 1, 0.25]);
      j.moons = new THREE.Group(); j.moons.position.y = 0.3; j.sp.add(j.moons);
      for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2; add(j.moons, new THREE.IcosahedronGeometry(0.05 + i * 0.012, 1), i ? toon(0xb7a9cf) : gold, [Math.cos(a) * 0.52, i * 0.06, Math.sin(a) * 0.52]); }
      add(j.sp, G.tor(0.2, 0.03), vio, [0, b.torso - 0.02, 0], [Math.PI / 2, 0, 0], [0.85, 0.7, 1]);
      add(j.sp, G.ball(0.045), li, [0, 0.3, 0.13], [0, 0, 0], [1, 1, 0.5]);
      for (const y of [0.08, 0.18]) add(j.sp, G.tor(0.142 + y * 0.08, 0.01), blk, [0, y, 0], [Math.PI / 2, 0, 0], [1, 0.7, 1], false);
      for (const k of ['L', 'R']) { add(j['e' + k], G.tor(0.065, 0.016), gold, [0, -0.24, 0], [Math.PI / 2, 0, 0]); add(j['k' + k], G.tor(0.08, 0.016), gold, [0, -0.05, 0], [Math.PI / 2, 0, 0]); }
      return { root, j };
    },
  },
  {
    id: 'ferrugem', name: 'Ferrugem', title: 'A máquina que comeu Cinzar', color: 0xff5a2e, css: '#ff5a2e', scale: 1.5, boss: true,
    speed: 4.3, power: 1.14, armor: 0.84, stats: [5, 2, 5],
    pName: 'Cuspe de Escória', uName: 'Fome de Fornalha', pDesc: 'Bolas de metal derretido em arco', uDesc: 'Colunas de fogo abrem o chão inteiro',
    line: 'Comi os oceanos. Comi as cidades. Só faltam vocês.',
    make() {
      const b = { leg: 0.38, torso: 0.6, arm: 0.34, shoulder: 0.34, waist: 0.24, hip: 0.15, armR: 0.08, legR: 0.12, depth: 0.8, fist: 1.7, foot: 1.5 };
      const { root, j } = skeleton(b), rust = toon(0xa2492a), iron = toon(0x4b4f56), dk = toon(0x25272c), hot = glow(0xffa040), yel = toon(0xe0a321);
      basicBody(j, b, { torso: iron, hips: dk, skin: dk, arm: dk, shoulder: rust, fore: iron, hand: dk, leg: dk, shin: rust, foot: iron });
      // fornalha no peito com grade
      add(j.sp, G.cyl(0.2, 0.22, 0.16, 8), rust, [0, 0.3, 0.2], [Math.PI / 2, Math.PI / 8, 0]);
      add(j.sp, G.cyl(0.155, 0.155, 0.02, 8), hot, [0, 0.3, 0.285], [Math.PI / 2, Math.PI / 8, 0], 1, false);
      for (const x of [-0.09, -0.03, 0.03, 0.09]) add(j.sp, G.cap(0.013, 0.24), dk, [x, 0.3, 0.3], [0, 0, 0], 1, false);
      // cabeça baixa: cabine com mandíbula de escavadeira
      add(j.hd, G.box(0.3, 0.2, 0.28, 0.04), rust, [0, 0.12, 0.06]);
      add(j.hd, G.box(0.24, 0.045, 0.04, 0.012), hot, [0, 0.14, 0.195], [0, 0, 0], 1, false);
      add(j.hd, G.box(0.36, 0.1, 0.26, 0.03), yel, [0, -0.02, 0.14], [0.18, 0, 0]);
      for (let i = -2; i <= 2; i++) add(j.hd, G.cone(0.032, 0.11, 4), iron, [i * 0.075, 0.05, 0.27], [0.25, 0.78, 0]);
      for (const s of [1, -1]) {
        add(j.sp, G.box(0.3, 0.24, 0.36, 0.05), rust, [s * 0.36, 0.56, -0.02], [0, 0, s * -0.22]);
        for (let i = -1; i <= 1; i++) add(j.sp, G.ball(0.022), yel, [s * 0.36 + i * 0.08, 0.62 - s * i * 0.018, 0.165], [0, 0, 0], 1, false);
        add(j.sp, G.cyl(0.06, 0.08, 0.5), iron, [s * 0.17, 0.72, -0.24], [-0.25, 0, s * -0.12]); add(j.sp, G.tor(0.062, 0.022), yel, [s * 0.2, 0.95, -0.3], [Math.PI / 2 - 0.25, 0, 0]);
        add(j.hips, G.box(0.16, 0.26, 0.06, 0.02), rust, [s * 0.13, -0.1, 0.17], [-0.15, 0, s * 0.1]);
      }
      (j.stacks = [new THREE.Object3D(), new THREE.Object3D()]).forEach((o, i) => { o.position.set(i ? 0.2 : -0.2, 0.99, -0.31); j.sp.add(o); });
      // braço direito: garra de guindaste; esquerdo: pistão
      add(j.eR, G.box(0.24, 0.34, 0.24, 0.04), yel, [0, -0.15, 0]);
      for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2, g = new THREE.Group(); g.rotation.y = a; g.position.y = -0.04; j.hR.add(g); add(g, G.cap(0.035, 0.16), iron, [0, -0.08, 0.12], [-0.45, 0, 0]); add(g, G.cone(0.04, 0.16, 6), rust, [0, -0.23, 0.12], [Math.PI + 0.5, 0, 0]); }
      add(j.eL, G.cyl(0.13, 0.15, 0.26, 10), rust, [0, -0.14, 0]); add(j.hL, G.cyl(0.14, 0.14, 0.14, 10), iron, [0, -0.06, 0]);
      return { root, j };
    },
  },
];
export const byId = id => ROSTER.find(r => r.id === id);

// ---------------------------------------------------------------- poses
const P = (o = {}) => ({ y: 0, z: 0, b: [0, 0, 0], sp: [0, 0, 0], hd: [0, 0, 0], aL: [0, 0, 0.15], eL: -0.2, aR: [0, 0, -0.15], eR: -0.2, lL: [0, 0, 0.05], kL: 0.05, lR: [0, 0, -0.05], kR: 0.05, ...o });
const guardArms = { aL: [-0.95, 0, 0.3], eL: -1.45, aR: [-0.6, 0, -0.35], eR: -1.75 };
const stance = P({ y: -0.055, sp: [0.12, 0.25, 0], hd: [-0.05, -0.2, 0], ...guardArms, lL: [-0.42, 0, 0.12], kL: 0.45, lR: [0.32, 0, -0.14], kR: 0.45 });
const S = o => ({ ...stance, ...o });

export const POSES = {
  stance,
  proud: P({ sp: [-0.06, 0, 0], aL: [0.15, 0, 0.55], eL: -1.25, aR: [-0.25, 0, -0.2], eR: -0.25, lL: [0, 0, 0.14], lR: [0, 0, -0.14] }),
  block2: S({ sp: [0.15, -0.3, 0], hd: [0, 0.2, 0], aL: [-1.1, 0, 0.35], eL: -1.3, aR: [0.35, 0, -0.55], eR: -1.7 }),
  slamT: P({ sp: [0.05, 0, 0], hd: [0.1, 0, 0], aL: [-0.2, 0, 1.15], eL: -1.1, aR: [-0.5, 0, -1.1], eR: -1.2, lL: [-0.1, 0, 0.2], lR: [0.1, 0, -0.2] }),
  block: P({ y: -0.1, sp: [0.25, 0, 0], hd: [0.15, 0, 0], aL: [-1.35, 0, -0.35], eL: -1.7, aR: [-1.35, 0, 0.35], eR: -1.7, lL: [-0.5, 0, 0.12], kL: 0.7, lR: [0.25, 0, -0.14], kR: 0.6 }),
  jump: S({ sp: [0.15, 0, 0], lL: [-1.1, 0, 0.1], kL: 1.5, lR: [-0.3, 0, -0.1], kR: 1.1, aL: [-0.5, 0, 0.9], eL: -0.7, aR: [-0.5, 0, -0.9], eR: -0.7 }),
  hit: P({ sp: [-0.55, 0.35, 0], hd: [-0.4, 0.3, 0], aL: [0.4, 0, 0.9], eL: -0.5, aR: [0.3, 0, -0.9], eR: -0.6, lL: [-0.3, 0, 0.15], kL: 0.4, lR: [0.4, 0, -0.1], kR: 0.6, y: -0.05 }),
  hit2: P({ sp: [0.6, -0.3, 0], hd: [0.4, 0, 0], aL: [-0.5, 0, 0.4], eL: -1.2, aR: [-0.5, 0, -0.4], eR: -1.2, lL: [-0.2, 0, 0.15], kL: 0.6, lR: [0.3, 0, -0.1], kR: 0.7, y: -0.1 }),
  fly: P({ b: [-1.1, 0, 0], sp: [0.3, 0, 0], hd: [0.3, 0, 0], aL: [-1.4, 0, 0.7], eL: -0.3, aR: [-1.2, 0, -0.8], eR: -0.3, lL: [-0.7, 0, 0.2], kL: 0.4, lR: [-0.3, 0, -0.2], kR: 0.7 }),
  down: P({ b: [-1.55, 0, 0], y: -0.82, aL: [0, 0, 1.2], eL: -0.3, aR: [0, 0, -1.3], eR: -0.4, lL: [-0.15, 0, 0.25], kL: 0.25, lR: [0, 0, -0.2], kR: 0.05 }),
  rise: P({ y: -0.42, sp: [0.7, 0, 0], aL: [-0.7, 0, 0.3], eL: -0.3, aR: [-0.5, 0, -0.3], eR: -0.9, lL: [-1.5, 0, 0.1], kL: 1.9, lR: [0.1, 0, -0.1], kR: 1.5 }),
  dash: S({ y: -0.2, sp: [0.65, 0, 0], hd: [-0.45, 0, 0], aL: [0.8, 0, 0.35], eL: -0.4, aR: [0.8, 0, -0.35], eR: -0.4, lL: [-1.1, 0, 0.1], kL: 1.2, lR: [0.7, 0, -0.1], kR: 0.6 }),
  win: P({ sp: [-0.18, 0, 0], hd: [-0.15, 0, 0], aL: [0.2, 0, 0.5], eL: -1.2, aR: [-2.9, 0, -0.15], eR: -0.15, lL: [0, 0, 0.18], lR: [0, 0, -0.18] }),
  castA: S({ sp: [-0.2, 0.6, 0], aL: [-1.2, 0, 0.3], eL: -0.6, aR: [0.9, 0, -0.5], eR: -1.4 }),
  castB: S({ y: -0.12, sp: [0.3, -0.2, 0], aL: [-1.6, 0, 0.12], eL: -0.05, aR: [-1.6, 0, -0.12], eR: -0.05, lL: [-0.7, 0, 0.12], kL: 0.75 }),
  slamA: P({ sp: [-0.4, 0, 0], hd: [-0.2, 0, 0], aL: [-2.8, 0, 0.3], eL: -0.5, aR: [-2.8, 0, -0.3], eR: -0.5, y: 0.02 }),
  slamB: P({ y: -0.36, sp: [1, 0, 0], hd: [-0.5, 0, 0], aL: [-0.8, 0, 0.2], eL: -0.1, aR: [-0.8, 0, -0.2], eR: -0.1, lL: [-1.2, 0, 0.3], kL: 1.5, lR: [-0.9, 0, -0.3], kR: 1.6 }),
  rise2: P({ sp: [-0.35, 0, 0], hd: [-0.35, 0, 0], aL: [-0.4, 0, 1.9], eL: -0.4, aR: [-0.4, 0, -1.9], eR: -0.4, lL: [-0.3, 0, 0.1], kL: 0.8, lR: [0.1, 0, -0.1], kR: 0.5, y: 0.25 }),
};

// golpe: w = preparação, s = impacto (poses); hit = instante do acerto
export const MOVES = {
  p1: { dur: 0.3, hit: 0.1, dmg: 26, range: 1.75, lunge: 3.2, stun: 0.36, next: { punch: 'p2', kick: 'k1' }, w: S({ sp: [0.1, 0.5, 0], aL: [-0.3, 0, 0.3], eL: -2 }), s: S({ sp: [0.2, -0.55, 0], hd: [0, 0.4, 0], aL: [-1.6, 0, 0.05], eL: -0.02 }) },
  p2: { dur: 0.32, hit: 0.11, dmg: 30, range: 1.75, lunge: 3.6, stun: 0.4, next: { punch: 'p3', kick: 'k1' }, w: S({ sp: [0.1, -0.5, 0], aR: [0.2, 0, -0.3], eR: -2 }), s: S({ sp: [0.25, 0.8, 0], hd: [0, -0.6, 0], aR: [-1.6, 0, -0.02], eR: -0.02, lR: [0.6, 0, -0.1], kR: 0.2 }) },
  p3: { dur: 0.36, hit: 0.13, dmg: 36, range: 1.8, lunge: 4, stun: 0.46, next: { punch: 'p4', kick: 'k2' }, w: S({ y: -0.2, sp: [0.4, 0.5, 0.2], aL: [0.3, 0, 0.6], eL: -1.6 }), s: S({ y: 0.02, sp: [-0.15, -0.7, 0], aL: [-2.35, 0, 0.1], eL: -0.7 }) },
  p4: { dur: 0.52, hit: 0.2, dmg: 58, range: 2, lunge: 5, stun: 0.5, knock: 8, heavy: 1, w: S({ sp: [-0.3, -0.9, 0], aR: [0.8, 0, -0.7], eR: -1.7, lL: [-0.8, 0, 0.1], kL: 1 }), s: S({ y: -0.16, sp: [0.5, 0.95, 0], hd: [-0.2, -0.7, 0], aR: [-1.65, 0, 0.1], eR: 0, lL: [-0.8, 0, 0.1], kL: 0.8, lR: [0.75, 0, -0.1], kR: 0.15 }) },
  k1: { dur: 0.42, hit: 0.15, dmg: 40, range: 2.05, lunge: 3.2, stun: 0.45, next: { kick: 'k2', punch: 'p3' }, w: S({ sp: [0, -0.3, 0], lR: [-0.7, 0, -0.3], kR: 1.7 }), s: S({ sp: [-0.4, 0.5, -0.15], lR: [-1.65, 0, -0.1], kR: 0.02, lL: [0.1, 0, 0.1], kL: 0.2, aR: [0.6, 0, -0.6], eR: -0.6 }) },
  k2: { dur: 0.6, hit: 0.25, dmg: 62, range: 2.15, lunge: 4, stun: 0.5, knock: 4, launch: 6.2, heavy: 1, spin: 1, w: S({ y: -0.18, sp: [0.3, 0.6, 0], lL: [-0.6, 0, 0.1], kL: 1 }), s: S({ y: 0.1, sp: [-0.6, 0.2, 0], lR: [-1.95, 0, -0.15], kR: 0, lL: [0.25, 0, 0.1], kL: 0.1, aL: [0.4, 0, 1.2], eL: -0.3, aR: [0.4, 0, -1.2], eR: -0.3 }) },
  air: { dur: 0.45, hit: 0.12, dmg: 44, range: 2.1, lunge: 7, stun: 0.45, knock: 5, air: 1, w: S({ lR: [-1, 0, 0], kR: 1.8 }), s: S({ sp: [-0.3, 0, 0], lR: [-1.35, 0, 0], kR: 0, lL: [-0.6, 0, 0.1], kL: 1.8, aL: [0.5, 0, 0.7], aR: [0.5, 0, -0.7] }) },
};

export class Rig {
  constructor(def) {
    this.def = def; const { root, j } = def.make();
    this.root = root; this.j = j; root.scale.setScalar(def.scale);
    this.base = j.hips.position.y; this.cur = structuredClone(stance); this.t = Math.random() * 9; this.spin = 0;
    this.flash = new THREE.Color(0);
    this.mats = new Set(); root.traverse(o => { if (o.isMesh && o.material.isMeshToonMaterial) this.mats.add(o.material); });
  }
  setFlash(c, k) { for (const m of this.mats) m.emissive.setHex(c).multiplyScalar(k); }
  // move = {f, r}: velocidade para frente e para o lado, em -1..1
  update(dt, pose, rate = 13, move = null) {
    this.t += dt; const t = this.t, j = this.j, c = this.cur, k = 1 - Math.exp(-dt * rate);
    let p = pose;
    if (move && Math.hypot(move.f, move.r) > 0.1) {
      const m = Math.min(1, Math.hypot(move.f, move.r)), w = t * 10.5, s = Math.sin(w), o = Math.cos(w), f = move.f, r = move.r;
      p = S({ y: -0.05 + Math.abs(o) * 0.06 * m, sp: [0.12 + 0.3 * f, s * 0.2 * m, -r * 0.15], lL: [-s * 0.95 * f - 0.15, 0, 0.08 + s * 0.45 * r], kL: 0.35 + Math.max(0, o) * 1.25 * m, lR: [s * 0.95 * f - 0.15, 0, -0.08 - s * 0.45 * r], kR: 0.35 + Math.max(0, -o) * 1.25 * m, aL: [-0.4 + s * 0.8 * f, 0, 0.25], eL: -1.4, aR: [-0.4 - s * 0.8 * f, 0, -0.25], eR: -1.4 });
      rate = 20;
    }
    const br = Math.sin(t * 2.6) * 0.02;
    for (const n in p) { if (Array.isArray(p[n])) for (let i = 0; i < 3; i++) c[n][i] += (p[n][i] - c[n][i]) * k; else c[n] += (p[n] - c[n]) * k; }
    j.body.rotation.set(c.b[0], c.b[1] + this.spin, c.b[2]);
    j.body.position.y = 0;
    j.hips.position.y = this.base + c.y + br * 0.6;
    j.sp.rotation.set(c.sp[0] + br, c.sp[1], c.sp[2]); j.hd.rotation.set(c.hd[0] - br, c.hd[1], c.hd[2]);
    for (const s of ['L', 'R']) {
      j['a' + s].rotation.set(...c['a' + s]); j['e' + s].rotation.x = c['e' + s]; j['l' + s].rotation.set(...c['l' + s]); j['k' + s].rotation.x = c['k' + s];
      j['f' + s].rotation.x = -(c['l' + s][0] + c['k' + s]) * 0.65;
    }
    if (j.wings) for (const [w, s, a] of j.wings) w.rotation.set(-0.35, s * (0.5 + Math.sin(t * 26) * 0.35), -s * a);
    if (j.tail) j.tail.forEach((g, i) => { g.rotation.set((i ? 0.1 : -0.35) + Math.sin(t * 4 - i * 0.7) * 0.13, 0, Math.sin(t * 2.7 - i * 0.6) * 0.12); });
    if (j.ring) { j.ring.rotation.y = t * 1.2; j.moons.rotation.y = t * 1.5; }
  }
}
