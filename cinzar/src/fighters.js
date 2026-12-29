// Lutadores originais: corpo montado por código + animação por poses.
// Convenção: o modelo olha para +Z; o lado esquerdo dele fica em +X.
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const grad = new THREE.DataTexture(new Uint8Array([95, 170, 255]), 3, 1, THREE.RedFormat);
grad.minFilter = grad.magFilter = THREE.NearestFilter; grad.needsUpdate = true;

const outline = new THREE.MeshBasicMaterial({ color: 0x0d0f14, side: THREE.BackSide });
outline.onBeforeCompile = s => {
  s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normalize(normal) * 0.0135;');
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

// quinas vivas precisam de normais suaves para o contorno não abrir
function shell(geo) {
  if (!/Extrude|Dodecahedron|Cone|Cylinder/.test(geo.type)) return geo;
  if (geo.userData.shell) return geo.userData.shell;
  const g = geo.clone(); g.userData = {}; g.deleteAttribute('uv'); g.deleteAttribute('normal'); const m = mergeVertices(g, 1e-3); m.computeVertexNormals(); return geo.userData.shell = m;
}
function add(parent, geo, mat, p = [0, 0, 0], r = [0, 0, 0], s = 1, line = true) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(...p); m.rotation.set(...r);
  Array.isArray(s) ? m.scale.set(...s) : m.scale.setScalar(s);
  m.castShadow = true;
  if (line && !mat.transparent) { const o = new THREE.Mesh(shell(geo), outline); m.add(o); }
  parent.add(m);
  return m;
}

function skeleton(b) {
  const g = () => new THREE.Group(), j = {};
  const root = g(); const body = j.body = g(); root.add(body);
  const hips = j.hips = g(); body.add(hips); hips.position.y = b.leg * 2 + 0.09;
  const sp = j.sp = g(); hips.add(sp); sp.position.y = 0.06;
  const hd = j.hd = g(); sp.add(hd); hd.position.y = b.torso + 0.07 + (b.neck || 0);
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
    // acabamento: dedos fechados, punho da luva, sola, cano da bota e joelheira
    const q = b.fist || 1, z = b.foot || 1, tr = m.trim || m.hand;
    for (let i = 0; i < 4; i++) add(j['h' + k], G.cap(0.019, 0.05), m.hand, [(i - 1.5) * 0.029 * q, -0.1 * q, -0.002], [Math.PI / 2, 0, 0], q);
    add(j['e' + k], G.tor(b.armR * 0.8, b.armR * 0.24), tr, [0, -b.arm + 0.035, 0], [Math.PI / 2, 0, 0]);
    add(j['f' + k], G.box(0.134, 0.05, 0.294, 0.022), m.sole || tr, [0, -0.072 * z, 0.055 * z], [0, 0, 0], [z, 1, z]);
    add(j['k' + k], G.tor(b.legR * 0.62, b.legR * 0.17), tr, [0, -b.leg + 0.075, 0], [Math.PI / 2, 0, 0]);
    if (m.pad) add(j['k' + k], G.ball(b.legR * 0.8, 16, 12), m.pad, [0, 0, b.legR * 0.42], [0, 0, 0], [0.85, 1.05, 0.6]);
    if (m.chest) add(j.sp, G.ball(w * 0.5, 20, 14), m.chest, [s * w * 0.42, t * 0.7, w * (b.depth || 0.68) * 0.52], [0.1, s * 0.25, s * 0.12], [1, 0.78, 0.55]);
  }
  add(j.hips, G.box(wa * 0.5, 0.075, 0.03, 0.012), m.buckle || m.trim || m.hand, [0, 0.05, wa * 0.98]);
}

// tubo que afina até a ponta (chifres, garras)
function horn(pts, r, seg = 18, n = 10) { const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), g = new THREE.TubeGeometry(c, seg, r, n), a = g.attributes.position, v = new THREE.Vector3(); for (let i = 0; i <= seg; i++) { const o = c.getPointAt(i / seg), k = 1 - 0.96 * (i / seg) ** 1.4; for (let q = 0; q <= n; q++) { const x = i * (n + 1) + q; v.fromBufferAttribute(a, x).sub(o).multiplyScalar(k).add(o); a.setXYZ(x, v.x, v.y, v.z); } } return g; }
// recorte chapado com espessura
const flat = (pts, d = 0.03, bv = 0.008) => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: bv, bevelThickness: bv, bevelSegments: 1 }).translate(0, 0, -d / 2); };
// único detalhe do rosto: dois olhos em corte bravo
const EYE = flat([[-0.5, 0.02], [0.5, 0.42], [0.42, -0.2], [0.05, -0.38], [-0.4, -0.25]].map(([x, y]) => [x * 0.1, y * 0.1]), 0.012, 0.003);
const INK = new THREE.MeshBasicMaterial({ color: 0x15111d });
function eyes(h, m, x, y, z, k = 1, turn = 0.42) { for (const s of [1, -1]) add(h, EYE, INK, [s * x, y + 0.004, z - 0.006], [0, s * turn, 0], [s * k * 1.24, k * 1.42, 1], false); for (const s of [1, -1]) add(h, EYE, m, [s * x, y, z], [0, s * turn, 0], [s * k, k, 1], false); }
const BOLT = flat([[0.05, 0.2], [-0.09, -0.02], [-0.01, -0.02], [-0.05, -0.2], [0.09, 0.04], [0.01, 0.04]], 0.025, 0.006);
const cape = (j, m, y, z, w, h) => { const g = j.cape = new THREE.Group(); g.position.set(0, y, z); j.sp.add(g); add(g, flat([[-w * 0.6, 0.02], [w * 0.6, 0.02], [w, -h * 0.86], [w * 0.66, -h], [w * 0.33, -h * 0.86], [0, -h], [-w * 0.33, -h * 0.86], [-w * 0.66, -h], [-w, -h * 0.86]], 0.02), m); return g; };

const S2 = [1, -1], side = (j, n, s) => j[n + (s > 0 ? 'L' : 'R')];
// olho de desenho: branco oval com pupila chapada
function dot(h, x, y, z, r = 0.05, p = 0.45, turn = 0.3) { for (const s of S2) { const g = new THREE.Group(); g.position.set(s * x, y, z); g.rotation.y = s * turn; h.add(g); add(g, G.ball(r, 18, 12), glow(0xffffff), [0, 0, 0], [0, 0, 0], [0.85, 1.1, 0.4]); add(g, G.ball(r * p, 12, 10), INK, [-s * r * 0.18, -r * 0.05, r * 0.36], [0, 0, 0], [1, 1.1, 0.35], false); } }
const brow = (h, m, x, y, z, w, tilt, t = 0.026) => { for (const s of S2) add(h, G.cap(t, w), m, [s * x, y, z], [0, s * 0.3, Math.PI / 2 + s * tilt], 1, false); };
const tube = (pts, r) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), 28, r, 8);

export const ROSTER = [
  {
    id: 'tomada', name: 'Vó Tomada', title: 'Sessenta anos levando choque', color: 0xffd21f, css: '#ffd21f', scale: 1.02,
    speed: 6.2, power: 1.08, armor: 0.94, stats: [3, 5, 4],
    pName: 'Curto-Circuito', uName: 'Apagão Geral', pDesc: 'Cinco raios em leque na direção do rival', uDesc: 'O céu se enche de raios e todos caem no rival',
    line: 'Tira a mão da tomada, menino!', lore: 'Era a única eletricista de Cinzar. O planeta apagou, ela não. Carrega a bateria nas costas e o tricô no bolso.',
    make() {
      const b = { leg: 0.3, torso: 0.4, arm: 0.27, shoulder: 0.185, waist: 0.175, hip: 0.1, armR: 0.052, legR: 0.08, depth: 0.88, fist: 1.8, foot: 1.35, neck: -0.05 };
      const { root, j } = skeleton(b), jean = toon(0x3c6cb4), pink = toon(0xf08bb0), rub = toon(0xff7a1c), blk = toon(0x2a2733), skin = toon(0xe8b088), hair = toon(0xf5f1ff), gold = toon(0xffd21f), red = toon(0xe03a30);
      basicBody(j, b, { torso: pink, hips: jean, skin, arm: pink, fore: pink, hand: rub, leg: jean, shin: blk, foot: blk, trim: rub, sole: gold, buckle: gold });
      // jardineira
      add(j.sp, G.box(0.24, 0.24, 0.06, 0.03), jean, [0, 0.2, 0.135]); add(j.sp, G.box(0.13, 0.09, 0.03, 0.015), jean, [0, 0.19, 0.17]); for (const s of S2) { add(j.sp, G.box(0.045, 0.2, 0.03, 0.012), jean, [s * 0.09, 0.36, 0.115], [-0.35, 0, 0]); add(j.sp, G.ball(0.022), gold, [s * 0.085, 0.29, 0.165]); }
      add(j.hd, G.ball(0.19, 26, 18), skin, [0, 0.16, 0], [0, 0, 0], [1.02, 0.95, 0.95]); add(j.hd, G.ball(0.042), skin, [0, 0.12, 0.195]); add(j.hd, G.cap(0.008, 0.07), INK, [0, 0.05, 0.172], [0, 0, Math.PI / 2 + 0.12], 1, false);
      // óculos fundo de garrafa
      for (const s of S2) { add(j.hd, G.cyl(0.075, 0.075, 0.03, 22), blk, [s * 0.082, 0.175, 0.175], [Math.PI / 2, 0, s * -0.2]); add(j.hd, G.cyl(0.058, 0.058, 0.034, 22), glow(0xeafcff), [s * 0.082, 0.175, 0.18], [Math.PI / 2, 0, s * -0.2], 1, false); add(j.hd, G.ball(0.016), INK, [s * 0.072, 0.17, 0.2], [0, 0, 0], [1, 1.2, 0.5], false); add(j.hd, G.ball(0.03), gold, [s * 0.195, 0.09, 0]); }
      // cabelo arrepiado
      add(j.hd, G.ball(0.2, 24, 16), hair, [0, 0.21, -0.055], [0, 0, 0], [1.05, 0.95, 0.95]);
      for (const [x, z, l] of [[-1.25, -0.1, 0.26], [-0.85, 0.15, 0.33], [-0.45, 0.1, 0.4], [0, 0.18, 0.46], [0.42, 0.1, 0.38], [0.85, 0.15, 0.34], [1.25, -0.1, 0.25], [-0.65, -0.7, 0.32], [0, -0.75, 0.38], [0.65, -0.7, 0.32], [-0.35, -1.3, 0.28], [0.35, -1.3, 0.28]]) { const g = new THREE.Group(); g.position.set(0, 0.22, -0.05); g.rotation.set(z, 0, -x, 'ZXY'); j.hd.add(g); add(g, G.cone(0.085, l, 8), hair, [0, 0.14 + l / 2, 0]); }
      // bateria nas costas e fio com plugue
      add(j.sp, G.box(0.3, 0.24, 0.15, 0.025), blk, [0, 0.24, -0.23]); add(j.sp, G.box(0.31, 0.07, 0.16, 0.02), gold, [0, 0.25, -0.23]); add(j.sp, G.cyl(0.032, 0.032, 0.07), red, [0.09, 0.39, -0.23]); add(j.sp, G.cyl(0.032, 0.032, 0.07), blk, [-0.09, 0.39, -0.23]);
      const t = j.tail = new THREE.Group(); t.position.set(0.1, 0.05, -0.16); j.hips.add(t); add(t, tube([[0, 0.05, 0], [0.05, -0.12, -0.1], [-0.05, -0.2, -0.24], [0.02, -0.1, -0.4], [0.1, 0.02, -0.46]], 0.018), red); add(t, G.box(0.09, 0.09, 0.1, 0.025), blk, [0.12, 0.05, -0.49], [0.5, -0.3, 0]); for (const s of S2) add(t, G.cap(0.01, 0.06), gold, [0.13 + s * 0.022, 0.11, -0.56], [-1, 0, 0]);
      return { root, j };
    },
  },
  {
    id: 'caramelo', name: 'Caramelo', title: 'O vira-lata que ninguém derruba', color: 0xff8f2e, css: '#ff963a', scale: 1.04,
    speed: 6.7, power: 1.05, armor: 0.95, stats: [4, 5, 3],
    pName: 'Pula-Portão', uName: 'Corrida Maluca', pDesc: 'Salta sobre o rival e arranha três vezes', uDesc: 'Some correndo e ataca de todos os lados',
    line: 'Au.', lore: 'Sobreviveu a carro, chuva, foguete e fim do mundo. Só quer de volta o pão que Zarkun roubou.',
    make() {
      const b = { leg: 0.46, torso: 0.43, arm: 0.35, shoulder: 0.18, waist: 0.13, hip: 0.09, armR: 0.046, legR: 0.066, fist: 1.6, foot: 1.35, neck: 0.0 };
      const { root, j } = skeleton(b), car = toon(0xe09a3e), lt = toon(0xffdf9e), dk = toon(0x3d2a24), red = toon(0xe2362f), wh = toon(0xfffaf0), gold = toon(0xffd23e), pink = toon(0xff7f9a), grn = toon(0x2f9e6c);
      basicBody(j, b, { torso: car, hips: red, skin: car, arm: car, fore: car, hand: wh, leg: red, shin: car, foot: car, trim: wh, sole: lt, buckle: wh });
      add(j.hips, G.tor(0.135, 0.032), wh, [0, 0.055, 0], [Math.PI / 2, 0, 0], [1, 0.82, 1]); for (const s of S2) add(side(j, 'l', s), G.cyl(0.09, 0.115, 0.26, 16), red, [0, -0.17, 0]);
      add(j.sp, G.ball(0.13), lt, [0, 0.22, 0.055], [0, 0, 0], [0.8, 1.35, 0.55]);
      // cabeça comprida, uma orelha em pé e outra caída
      add(j.hd, G.ball(0.175, 26, 18), car, [0, 0.19, 0], [0, 0, 0], [1, 1, 0.95]); add(j.hd, G.cap(0.088, 0.17), lt, [0, 0.125, 0.17], [Math.PI / 2, 0, 0], [1.05, 1, 0.85]); add(j.hd, G.ball(0.05), dk, [0, 0.175, 0.335], [0, 0, 0], [1.2, 0.85, 0.8]);
      add(j.hd, G.box(0.075, 0.02, 0.17, 0.01), pink, [0.055, 0.045, 0.27], [0.75, 0.15, 0]); dot(j.hd, 0.078, 0.25, 0.142, 0.052, 0.42, 0.25);
      add(j.hd, G.ball(0.075), dk, [-0.085, 0.255, 0.105], [0, -0.3, 0], [1, 1.1, 0.5], false); brow(j.hd, dk, 0.085, 0.335, 0.115, 0.05, 0.3, 0.016);
      add(j.hd, flat([[-0.065, 0], [0.07, 0], [0.05, 0.13], [0.075, 0.17], [0.035, 0.18], [0.02, 0.27]], 0.045, 0.012), car, [0.11, 0.31, -0.03], [-0.1, 0, -0.25]); add(j.hd, flat([[-0.075, 0], [0.06, 0.02], [0.09, -0.12], [0.03, -0.25], [-0.05, -0.18]], 0.045, 0.012), dk, [-0.165, 0.32, 0.0], [0, -0.5, -0.45]);
      for (const r of [0.7, -0.7]) add(j.hd, G.box(0.09, 0.028, 0.02, 0.008), wh, [-0.05, 0.215, 0.232], [-0.5, 0, r], 1, false);
      // coleira com plaquinha e uma meia só
      add(j.sp, G.tor(0.092, 0.03), grn, [0, 0.45, 0.01], [Math.PI / 2 + 0.15, 0, 0]); add(j.sp, G.cyl(0.055, 0.055, 0.02, 20), gold, [0, 0.365, 0.135], [Math.PI / 2 - 0.15, 0, 0]);
      add(j.kL, G.cyl(0.066, 0.06, 0.2, 16), wh, [0, -0.34, 0]); for (const y of [-0.28, -0.35]) add(j.kL, G.tor(0.063, 0.014), grn, [0, y, 0], [Math.PI / 2, 0, 0], 1, false);
      const t = j.tail = new THREE.Group(); t.position.set(0, 0.03, -0.1); j.hips.add(t); add(t, horn([[0, 0, 0], [0, 0.08, -0.16], [0, 0.28, -0.24], [0.03, 0.44, -0.14]], 0.045), car);
      return { root, j };
    },
  },
  {
    id: 'tonhao', name: 'Tonhão', title: 'O braço que virou concreto', color: 0x5fd08c, css: '#5fd08c', scale: 1.1,
    speed: 4.9, power: 1.2, armor: 0.81, stats: [5, 2, 5],
    pName: 'Marretada', uName: 'Demolição', pDesc: 'Soca o chão: a onda corre pela arena', uDesc: 'Quatro ondas gigantes, uma maior que a outra',
    line: 'Isso aí tá fora do prumo.', lore: 'Parou para o café com a mão na massa. O concreto secou. Prometeu reconstruir Cinzar, nem que seja no soco.',
    make() {
      const b = { leg: 0.36, torso: 0.52, arm: 0.33, shoulder: 0.29, waist: 0.24, hip: 0.14, armR: 0.082, legR: 0.108, depth: 0.88, fist: 1.45, foot: 1.35, neck: -0.09 };
      const { root, j } = skeleton(b), skin = toon(0x9c6240), wh = toon(0xf6f3ea), jean = toon(0x34568c), hat = toon(0xffc922), con = toon(0xa9adb8), con2 = toon(0x868a97), blk = toon(0x2a2226), rust = toon(0xb5522a), blue = toon(0x2f8fd8), red = toon(0xd8402f);
      basicBody(j, b, { torso: wh, hips: jean, skin, arm: skin, fore: skin, hand: skin, leg: jean, shin: skin, foot: skin, trim: skin, sole: blue, buckle: hat });
      add(j.sp, G.ball(0.255, 26, 18), wh, [0, 0.13, 0.085], [0, 0, 0], [1, 0.95, 0.95]); add(j.sp, G.ball(0.2), skin, [0, 0.49, 0.045], [0, 0, 0], [0.75, 0.5, 0.85]); add(j.hips, G.tor(0.245, 0.03), rust, [0, 0.03, 0.015], [Math.PI / 2, 0, 0], [1, 0.95, 1]);
      for (const s of S2) { add(side(j, 'f', s), G.tor(0.075, 0.018, Math.PI), blue, [0, -0.035, 0.13], [0.2, 0, 0]); add(side(j, 'k', s), G.cyl(0.115, 0.12, 0.09, 16), jean, [0, -0.05, 0]); }
      // rosto: capacete, bigodão e lápis na orelha
      add(j.hd, G.ball(0.185, 26, 18), skin, [0, 0.15, 0.03], [0, 0, 0], [1.05, 1, 0.95]); add(j.hd, G.ball(0.055), skin, [0, 0.145, 0.225]); dot(j.hd, 0.075, 0.195, 0.185, 0.038, 0.5); brow(j.hd, blk, 0.08, 0.247, 0.195, 0.055, 0.22, 0.02);
      for (const s of S2) { add(j.hd, horn([[0, 0.1, 0.225], [s * 0.09, 0.085, 0.21], [s * 0.17, 0.05, 0.15], [s * 0.215, 0.1, 0.12]], 0.05), blk); add(j.hd, G.ball(0.04), skin, [s * 0.195, 0.16, 0.01], [0, 0, 0], [0.6, 1.2, 1]); }
      add(j.hd, new THREE.SphereGeometry(0.215, 26, 12, 0, Math.PI * 2, 0, Math.PI / 2), hat, [0, 0.235, 0.02], [-0.06, 0, 0], [1.02, 0.95, 1.05]); add(j.hd, G.cyl(0.235, 0.235, 0.025, 28), hat, [0, 0.24, 0.05], [0.04, 0, 0], [1, 1, 1.12]); add(j.hd, G.tor(0.205, 0.024, Math.PI), hat, [0, 0.235, 0.02], [0, Math.PI / 2, 0]);
      add(j.hd, G.cyl(0.014, 0.014, 0.2, 6), red, [0.21, 0.2, 0.06], [1.35, 0, 0]);
      add(j.aL, G.box(0.13, 0.05, 0.3, 0.02), red, [0.0, 0.115, 0], [0, 0, -0.2]); add(j.aL, G.box(0.12, 0.2, 0.03, 0.012), red, [0.0, 0.01, 0.14]);
      // braço de concreto com vergalhão
      const rock = new THREE.DodecahedronGeometry(0.2, 0); add(j.aR, G.cyl(0.12, 0.14, 0.17, 9), con, [0, -0.28, 0]); add(j.eR, G.cyl(0.14, 0.2, 0.34, 8), con, [0, -0.16, 0]); add(j.hR, rock, con, [0, -0.08, 0], [0.4, 0.3, 0.2], 0.98); add(j.eR, rock, con2, [-0.09, -0.12, 0.08], [0.5, 0, 0.9], 0.55);
      for (const [x, y, z, rx, rz] of [[-0.12, -0.02, -0.12, -0.6, 0.6], [0.1, 0.03, -0.14, -0.7, -0.3], [-0.17, -0.12, 0.02, 0, 1.1]]) add(j.eR, G.cyl(0.015, 0.015, 0.34, 6), rust, [x * 1.3, y, z * 1.4], [rx, 0, rz]);
      add(j.eR, flat([[-0.02, 0.12], [0.02, 0.12], [0.0, 0.04], [0.045, 0], [0, -0.13], [0.0, -0.02], [-0.04, 0.03]], 0.015, 0.003), blk, [0.03, -0.17, 0.18], [0.1, 0, 0], 1, false);
      return { root, j };
    },
  },
  {
    id: 'peixoto', name: 'Peixoto', title: 'Pequeno demais para desistir', color: 0x2fb4ff, css: '#3fbcff', scale: 1.04,
    speed: 5.8, power: 1.04, armor: 0.96, stats: [4, 4, 3],
    pName: 'Maré Alta', uName: 'Ralo do Mundo', pDesc: 'Uma onda alta que empurra tudo', uDesc: 'Redemoinho que persegue e prende o rival',
    line: 'Glub. E digo mais: glub.', lore: 'Quando o mar secou, ele achou um escafandro velho e aprendeu a dirigir. Tem três segundos de memória e muita raiva.',
    make() {
      const b = { leg: 0.35, torso: 0.45, arm: 0.3, shoulder: 0.255, waist: 0.215, hip: 0.125, armR: 0.082, legR: 0.112, depth: 0.9, fist: 1.5, foot: 1.75, neck: 0.0 };
      const { root, j } = skeleton(b), suit = toon(0xe9d6a4), seam = toon(0xc9a86a), brass = toon(0xe0952c), red = toon(0xd63c34), lead = toon(0x565a6b), fish = toon(0xff7a1c), fin = toon(0xffb52e), water = new THREE.MeshBasicMaterial({ color: 0x1f9fd6, side: THREE.BackSide, fog: false }), wh = toon(0xffffff);
      basicBody(j, b, { torso: suit, hips: suit, skin: brass, arm: suit, fore: suit, hand: red, leg: suit, shin: suit, foot: lead, trim: brass, sole: brass, buckle: brass });
      for (const s of S2) { for (const y of [-0.06, -0.15]) { add(side(j, 'e', s), G.tor(0.082, 0.016), seam, [0, y, 0], [Math.PI / 2, 0, 0], 1, false); add(side(j, 'k', s), G.tor(0.095, 0.018), seam, [0, y, 0], [Math.PI / 2, 0, 0], 1, false); } }
      add(j.hips, G.tor(0.215, 0.034), red, [0, 0.055, 0], [Math.PI / 2, 0, 0], [1, 0.92, 1]); add(j.lL, G.box(0.12, 0.12, 0.03, 0.01), red, [0.03, -0.18, 0.11], [0, 0.2, 0.3]);
      // gola de bronze com parafusos e manômetro
      add(j.sp, G.lathe([[0.001, 0.0], [0.27, 0.0], [0.25, 0.07], [0.2, 0.13], [0.001, 0.13]]), brass, [0, 0.36, 0], [0, 0, 0], [1, 1, 0.92]); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + 0.52; add(j.sp, G.ball(0.026), wh, [Math.sin(a) * 0.25, 0.42, Math.cos(a) * 0.23]); }
      add(j.sp, G.cyl(0.08, 0.08, 0.05, 22), brass, [0, 0.22, 0.195], [Math.PI / 2, 0, 0]); add(j.sp, G.cyl(0.06, 0.06, 0.056, 22), wh, [0, 0.22, 0.197], [Math.PI / 2, 0, 0], 1, false); add(j.sp, G.cap(0.006, 0.04), red, [0.012, 0.23, 0.23], [0, 0, -0.7], 1, false);
      // aquário na cabeça
      const h = new THREE.Group(); h.position.y = 0.27; j.hd.add(h); add(h, G.ball(0.29, 30, 20), water); add(h, new THREE.SphereGeometry(0.3, 26, 16, Math.PI, Math.PI), brass, [0, 0, -0.03]); add(h, G.tor(0.29, 0.032), brass, [0, 0, -0.02]); add(h, G.cyl(0.08, 0.1, 0.07, 16), brass, [0, 0.3, -0.02]); add(h, G.tor(0.055, 0.017), red, [0, 0.36, -0.02], [Math.PI / 2, 0, 0]);
      for (const s of S2) add(h, G.cyl(0.085, 0.085, 0.05, 18), brass, [s * 0.3, 0, -0.03], [0, 0, Math.PI / 2]);
      add(h, G.ball(0.291, 28, 18), new THREE.MeshBasicMaterial({ color: 0xbdf1ff, transparent: true, opacity: 0.16, depthWrite: false }), [0, 0, 0], [0, 0, 0], 1, false).castShadow = false; add(h, G.tor(0.225, 0.013, 0.8), glow(0xffffff), [0, 0, 0.19], [0, 0, 1.95], 1, false);
      const f = j.fish = new THREE.Group(); f.position.set(0, -0.02, 0.09); h.add(f); add(f, G.ball(0.125, 22, 16), fish, [0, 0, 0], [0, 0, 0], [0.85, 0.95, 1.1]); add(f, G.ball(0.07), fin, [0, -0.045, 0.06], [0, 0, 0], [0.95, 0.65, 0.9]); dot(f, 0.062, 0.045, 0.095, 0.05, 0.48, 0.35); brow(f, INK, 0.06, 0.106, 0.12, 0.045, 0.42, 0.012); add(f, G.tor(0.022, 0.011), INK, [0, -0.04, 0.133], [0, 0, 0], 1, false);
      add(f, flat([[0, 0], [0.1, 0.09], [0.075, 0], [0.1, -0.09]], 0.02), fin, [0, 0.01, -0.11], [0, Math.PI / 2, 0]); add(f, flat([[-0.05, 0], [0.05, 0], [-0.02, 0.09]], 0.02).rotateY(Math.PI / 2), fin, [0, 0.105, -0.01]); for (const s of S2) add(f, flat([[0, 0.03], [0.09, 0.05], [0.07, -0.05], [0, -0.02]], 0.015), fin, [s * 0.095, -0.02, 0], [0, s * 0.5, 0], [s, 1, 1]);
      // cilindro e mangueira
      add(j.sp, G.cap(0.1, 0.24), red, [0, 0.24, -0.28]); add(j.sp, G.cyl(0.04, 0.04, 0.07), brass, [0, 0.5, -0.28]); add(j.sp, tube([[0, 0.52, -0.28], [0.16, 0.6, -0.36], [0.33, 0.62, -0.2], [0.33, 0.73, -0.04]], 0.026), lead);
      return { root, j };
    },
  },
  {
    id: 'soneca', name: 'Seu Soneca', title: 'Luta dormindo, literalmente', color: 0x9d7bff, css: '#a98cff', scale: 1.03,
    speed: 5.4, power: 1.08, armor: 0.94, stats: [5, 3, 3],
    pName: 'Sono Pesado', uName: 'Queda das Luas', pDesc: 'Esfera lenta que suga quem está perto', uDesc: 'Pedaços da lua caem sobre o rival',
    line: 'Zzz... cinco minutinhos... zzz.', lore: 'Dormiu antes do fim do mundo e ainda não acordou. Ninguém teve coragem de contar.',
    make() {
      const b = { leg: 0.5, torso: 0.5, arm: 0.36, shoulder: 0.175, waist: 0.14, hip: 0.085, armR: 0.05, legR: 0.056, fist: 1.35, foot: 1.35, neck: -0.02 };
      const { root, j } = skeleton(b), pj = toon(0x5b78d8), st = toon(0xf3f0ff), skin = toon(0xf0bd98), beard = toon(0xfbf8ff), gold = toon(0xffd23e), pur = toon(0x7a4fd0), pink = toon(0xff8fb0), teal = toon(0x3fb8a8);
      basicBody(j, b, { torso: pj, hips: pj, skin, arm: pj, fore: pj, hand: skin, leg: skin, shin: skin, foot: pink, trim: st, sole: st, buckle: pj });
      // camisola listrada
      add(j.hips, G.lathe([[0.001, -0.33], [0.235, -0.33], [0.2, -0.2], [0.15, 0.02], [0.135, 0.12], [0.001, 0.13]]), pj); for (const [y, r] of [[-0.32, 0.232], [-0.2, 0.2], [-0.08, 0.172]]) add(j.hips, G.tor(r, 0.016), st, [0, y, 0], [Math.PI / 2, 0, 0], 1, false);
      for (const s of S2) { for (const y of [-0.1, -0.2]) add(side(j, 'e', s), G.tor(0.052, 0.012), st, [0, y, 0], [Math.PI / 2, 0, 0], 1, false); add(side(j, 'f', s), G.ball(0.055), st, [0, 0.03, 0.19]); }
      // rosto dormindo
      add(j.hd, G.ball(0.17, 26, 18), skin, [0, 0.17, 0], [0, 0, 0], [0.95, 1.1, 0.95]); add(j.hd, G.cap(0.042, 0.06), skin, [0, 0.145, 0.18], [0.35, 0, 0]); for (const s of S2) { add(j.hd, G.tor(0.036, 0.009, Math.PI), INK, [s * 0.075, 0.215, 0.152], [0.1, s * 0.4, Math.PI], 1, false); add(j.hd, G.ball(0.036), skin, [s * 0.165, 0.16, -0.01], [0, 0, 0], [0.6, 1.3, 1]); add(j.hd, horn([[s * 0.02, 0.1, 0.18], [s * 0.1, 0.09, 0.165], [s * 0.19, 0.02, 0.12]], 0.038), beard); } brow(j.hd, beard, 0.08, 0.27, 0.142, 0.055, -0.2, 0.022);
      add(j.hd, G.lathe([[0.001, -0.42], [0.05, -0.33], [0.115, -0.13], [0.145, 0.03], [0.12, 0.09], [0.001, 0.09]]), beard, [0, 0.055, 0.06], [-0.12, 0, 0], [1, 1, 0.72]); add(j.hd, G.ball(0.026), toon(0x9c3b4a), [0, 0.065, 0.165], [0, 0, 0], [1.2, 1, 0.5], false);
      j.bubble = add(j.hd, G.ball(0.07, 18, 14), new THREE.MeshBasicMaterial({ color: 0xc9f2ff, transparent: true, opacity: 0.6, depthWrite: false }), [0.075, 0.12, 0.27], [0, 0, 0], 1, false);
      // touca comprida
      add(j.hd, G.tor(0.158, 0.042), st, [0, 0.31, -0.01], [Math.PI / 2 - 0.12, 0, 0]); add(j.hd, G.lathe([[0.165, 0], [0.15, 0.1], [0.095, 0.2], [0.001, 0.23]]), pur, [0, 0.31, -0.01], [-0.12, 0, 0]);
      const t = j.tail = new THREE.Group(); t.position.set(0, 0.46, -0.04); j.hd.add(t); add(t, horn([[0, -0.03, 0.02], [0.03, 0.1, -0.12], [0.08, 0.02, -0.32], [0.1, -0.24, -0.4], [0.1, -0.42, -0.36]], 0.115, 24, 14), pur); add(t, G.ball(0.07), gold, [0.1, -0.44, -0.36]);
      // cobertor de retalhos no lugar da capa
      const c = j.cape = new THREE.Group(); c.position.set(0, 0.45, -0.13); j.sp.add(c); add(c, G.tor(0.105, 0.04), teal, [0, 0, 0.12], [Math.PI / 2, 0, 0], [1.15, 1, 1]); const cl = [teal, gold, pink, pur, st, teal, pink, teal, gold, gold, pur, st]; for (let r = 0; r < 4; r++) for (let q = 0; q < 3; q++) add(c, G.box(0.17 + r * 0.012, 0.215, 0.035, 0.012), cl[r * 3 + q], [(q - 1) * (0.165 + r * 0.012), -0.12 - r * 0.21, 0]);
      return { root, j };
    },
  },
  {
    id: 'zarkun', name: 'Chef Zarkun', title: 'O devorador de planetas', color: 0xff4a2a, css: '#ff5a3a', scale: 1.34, boss: true,
    speed: 4.3, power: 1.14, armor: 0.84, stats: [5, 2, 5],
    pName: 'Prato Quente', uName: 'Churrasco Final', pDesc: 'Bolas de magma em arco', uDesc: 'Colunas de fogo abrem o chão inteiro',
    line: 'Faltou sal no seu planeta.', lore: 'Já provou nove mundos e reclamou de todos. Cinzar foi servido malpassado, e agora ele quer a sobremesa: você.',
    make() {
      const b = { leg: 0.33, torso: 0.64, arm: 0.37, shoulder: 0.35, waist: 0.32, hip: 0.17, armR: 0.095, legR: 0.12, depth: 0.92, fist: 1.95, foot: 1.6, neck: -0.12 };
      const { root, j } = skeleton(b), wh = toon(0xf7f1e6), skin = toon(0xb23a2c), dk = toon(0x3a2434), red = toon(0xd8262a), gold = toon(0xffc62e), f1 = glow(0xff6a1a), f2 = glow(0xffc83a), iron = toon(0x8b90a0);
      basicBody(j, b, { torso: wh, hips: dk, skin, arm: wh, fore: wh, hand: skin, leg: dk, shin: dk, foot: dk, trim: red, sole: red, buckle: gold });
      // pança, avental e botões
      add(j.sp, G.ball(0.37, 28, 20), wh, [0, 0.19, 0.09], [0, 0, 0], [1, 0.95, 0.92]); add(j.sp, G.ball(0.35, 28, 20), dk, [0, 0.075, 0.14], [0, 0, 0], [0.92, 0.86, 0.93]); add(j.hips, flat([[-0.24, 0.1], [0.24, 0.1], [0.27, -0.3], [-0.27, -0.3]], 0.03), dk, [0, -0.02, 0.33], [-0.1, 0, 0]); for (const s of S2) for (const y of [0.42, 0.32]) add(j.sp, G.ball(0.03), gold, [s * 0.09, y, y > 0.4 ? 0.36 : 0.425]);
      add(j.sp, G.tor(0.17, 0.06), red, [0, 0.62, 0.03], [Math.PI / 2, 0, 0]); for (const s of S2) add(j.sp, flat([[-0.05, 0.03], [0.05, 0.03], [0.07, -0.15], [-0.03, -0.12]], 0.03), red, [s * 0.05, 0.56, 0.27], [-0.5, 0, s * 0.35]);
      for (const [x, y, r] of [[-0.12, -0.13, 0.05], [0.1, -0.21, 0.035], [0.02, -0.1, 0.025]]) add(j.hips, G.cyl(r, r, 0.012, 12), f1, [x, y, 0.355 - y * -0.1], [Math.PI / 2 - 0.1, 0, 0], 1, false);
      // cara de brasa com barba de fogo
      add(j.hd, G.ball(0.2, 26, 18), skin, [0, 0.17, 0.05], [0, 0, 0], [1.1, 1, 0.95]); add(j.hd, G.ball(0.07), skin, [0, 0.17, 0.25], [0, 0, 0], [1.15, 0.9, 0.9]); dot(j.hd, 0.092, 0.225, 0.215, 0.045, 0.45); brow(j.hd, dk, 0.095, 0.29, 0.225, 0.075, 0.4, 0.028);
      const fl = flat([[-0.05, 0.03], [0.05, 0.03], [0.055, -0.06], [0.0, -0.2], [-0.01, -0.09], [-0.055, -0.05]], 0.04, 0.012); for (let i = -3; i <= 3; i++) add(j.hd, fl, f1, [i * 0.065, 0.085 + Math.abs(i) * 0.025, 0.225 - i * i * 0.012], [-0.25, i * 0.25, i * 0.16], [1.1, 1.25 - Math.abs(i) * 0.12, 1]); for (let i = -1; i <= 1; i++) add(j.hd, fl, f2, [i * 0.07, 0.07, 0.262], [-0.25, i * 0.2, i * 0.16], 0.7, false);
      for (const s of S2) add(j.hd, horn([[0, 0.125, 0.29], [s * 0.1, 0.12, 0.27], [s * 0.21, 0.13, 0.2], [s * 0.27, 0.24, 0.15]], 0.045), f2);
      // chapéu de chef fumegante
      add(j.hd, G.cyl(0.2, 0.19, 0.15, 24), wh, [0, 0.37, 0.02]); add(j.hd, G.tor(0.197, 0.02), red, [0, 0.32, 0.02], [Math.PI / 2, 0, 0]); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; add(j.hd, G.ball(0.145, 18, 12), wh, [Math.sin(a) * 0.15, 0.53 + (i % 2) * 0.03, 0.02 + Math.cos(a) * 0.15]); } add(j.hd, G.ball(0.17), wh, [0, 0.63, 0.02]);
      // espetinho de planetas nas costas
      const k = new THREE.Group(); k.position.set(0, 0.42, -0.38); k.rotation.z = -0.62; j.sp.add(k); add(k, G.cyl(0.022, 0.022, 1.75, 8), iron); add(k, G.cone(0.05, 0.16, 8), iron, [0, 0.93, 0]); add(k, G.tor(0.07, 0.022), iron, [0, -0.93, 0]);
      add(k, G.ball(0.17, 22, 16), toon(0x3f9be0), [0, 0.62, 0]); add(k, G.ball(0.1), toon(0x59c26a), [0.08, 0.66, -0.06]); add(k, G.ball(0.08), toon(0x59c26a), [-0.06, 0.68, 0.11]); add(k, G.ball(0.13, 20, 14), toon(0xe8b45a), [0, -0.5, 0]); add(k, G.tor(0.2, 0.024), toon(0xc58bff), [0, -0.5, 0], [Math.PI / 2 + 0.35, 0.2, 0], [1, 1, 0.5]); add(k, G.ball(0.12, 20, 14), toon(0xc9c3d6), [0, -0.78, 0]);
      return { root, j };
    },
  },
];
export const byId = id => ROSTER.find(r => r.id === id);

// ---------------------------------------------------------------- poses
const P = (o = {}) => ({ y: 0, z: 0, b: [0, 0, 0], sp: [0, 0, 0], hd: [0, 0, 0], aL: [0, 0, 0.15], eL: -0.2, aR: [0, 0, -0.15], eR: -0.2, lL: [0, 0, 0.05], kL: 0.05, lR: [0, 0, -0.05], kR: 0.05, ...o });
const guardArms = { aL: [-0.85, 0, 0.32], eL: -1.3, aR: [-0.35, 0, -0.38], eR: -1.6 };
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
    // detalhes vivos: capa, cauda, peixe e bolha de sono
    const mv = Math.min(1, move ? Math.hypot(move.f, move.r) : pose === POSES.dash ? 1 : 0), cast = pose === POSES.castA || pose === POSES.castB || pose === POSES.rise2 || pose === POSES.slamA; this.air = (this.air || 0) + (mv - (this.air || 0)) * Math.min(1, dt * 6); this.open = (this.open || 0) + ((cast ? 1 : 0) - (this.open || 0)) * Math.min(1, dt * 12);
    const w = Math.sin(t * 3.4), v = Math.sin(t * 3.4 - 1);
    if (j.cape) j.cape.rotation.set(0.1 + Math.max(0, c.lL[0], c.lR[0]) * 0.55 + this.air * 0.55 + this.open * 0.5 - Math.min(0.3, c.sp[0]) * 0.4 + w * 0.04, 0, v * 0.03);
    if (j.tail) { const base = j.tail.userData.x ??= j.tail.rotation.x; j.tail.rotation.set(base + this.air * 0.45 + w * 0.08, v * 0.22, 0); }
    if (j.fish) { j.fish.rotation.set(Math.sin(t * 2.1) * 0.12, Math.sin(t * 5) * 0.28, Math.sin(t * 3.1) * 0.12); j.fish.position.y = -0.02 + Math.sin(t * 2.6) * 0.025; }
    if (j.bubble) j.bubble.scale.setScalar(0.45 + (Math.sin(t * 2.2) + 1) * 0.42);
  }
}
