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

export const ROSTER = [
  {
    id: 'faisca', name: 'Faísca', title: 'Mais rápida que o trovão', color: 0xffd21f, css: '#ffd21f', scale: 1,
    speed: 6.4, power: 1.06, armor: 0.96, stats: [3, 5, 4],
    pName: 'Cinco Raios', uName: 'Tempestade', pDesc: 'Cinco raios em leque na direção do rival', uDesc: 'O céu se enche de raios e todos caem no rival',
    line: 'Piscou? Perdeu.', lore: 'Um raio caiu nela no dia da queda. Ela gostou e pediu outro.',
    make() {
      const b = { leg: 0.46, torso: 0.44, arm: 0.29, shoulder: 0.175, waist: 0.118, hip: 0.085, armR: 0.045, legR: 0.075, fist: 1.25, foot: 1.12, neck: -0.05 };
      const { root, j } = skeleton(b), navy = toon(0x2a2f63), yel = toon(0xffd21f), wh = glow(0xffffff), org = toon(0xff8a1f);
      basicBody(j, b, { torso: navy, hips: navy, skin: navy, arm: navy, shoulder: yel, fore: yel, hand: navy, leg: navy, shin: yel, foot: navy, trim: org, sole: org, buckle: yel, pad: org });
      add(j.hd, G.ball(0.2, 28, 20), navy, [0, 0.17, 0], [0, 0, 0], [0.96, 1, 1]); eyes(j.hd, wh, 0.078, 0.185, 0.184, 1.15);
      add(j.hd, G.ball(0.15, 24, 16), toon(0xc98556), [0, 0.085, 0.062], [0, 0, 0], [0.88, 0.62, 0.92]); add(j.hd, G.cap(0.007, 0.045), INK, [0.012, 0.073, 0.197], [0, 0, Math.PI / 2 + 0.22], 1, false);
      for (const s of [1, -1]) { add(j.hd, G.cyl(0.06, 0.06, 0.04, 20), yel, [s * 0.195, 0.17, 0], [0, 0, Math.PI / 2]); add(j.hd, flat([[-0.03, 0], [0.035, 0], [0.01, 0.17]], 0.02).rotateY(Math.PI / 2), yel, [s * 0.215, 0.19, -0.01], [-0.5, 0, 0]); add(j[s > 0 ? 'kL' : 'kR'], flat([[-0.06, 0], [0.06, 0], [0, 0.13]], 0.03), yel, [0, -0.02, 0.075], [-0.1, 0, 0]); }
      add(j.hd, BOLT, yel, [0, 0.315, 0.145], [-0.62, 0, 0], [0.62, 0.62, 1]);
      add(j.sp, G.tor(0.105, 0.045), yel, [0, 0.43, 0], [Math.PI / 2, 0, 0], [1, 0.9, 1]);
      // rabo de cavalo em zigue-zague
      const t = j.tail = new THREE.Group(); t.position.set(0, 0.3, -0.13); j.hd.add(t); add(t, flat([[0, 0.05], [0.2, 0.13], [0.17, 0.02], [0.4, 0.03], [0.34, -0.09], [0.6, -0.17], [0.27, -0.2], [0.31, -0.1], [0.08, -0.12], [0.1, -0.03], [0, -0.05]], 0.06, 0.012).rotateY(Math.PI / 2), yel); add(t, G.tor(0.05, 0.024), org, [0, 0, -0.02]);
      add(j.sp, BOLT, yel, [0, 0.25, 0.13], [-0.1, 0, 0], 0.9); add(j.hips, G.tor(0.122, 0.026), org, [0, 0.045, 0], [Math.PI / 2, 0, 0], [1, 0.8, 1]);
      return { root, j };
    },
  },
  {
    id: 'guara', name: 'Guará', title: 'O último do cerrado', color: 0xff6a1a, css: '#ff7d33', scale: 1.04,
    speed: 6.7, power: 1.05, armor: 0.95, stats: [4, 5, 3],
    pName: 'Bote', uName: 'Caçada', pDesc: 'Salta sobre o rival e rasga três vezes', uDesc: 'Some no rastro e ataca de todos os lados',
    line: 'Corre. Eu dou vantagem.', lore: 'Guardava a última mata em pé. Agora caça quem acendeu o fogo.',
    make() {
      const b = { leg: 0.47, torso: 0.48, arm: 0.31, shoulder: 0.215, waist: 0.145, hip: 0.1, armR: 0.055, legR: 0.088, fist: 1.35, foot: 1.2, neck: -0.04 };
      const { root, j } = skeleton(b), org = toon(0xf26a1b), wht = toon(0xfff1da), blk = toon(0x2b2433), teal = toon(0x118a86), eye = glow(0xffe14a), gold = toon(0xffc83d);
      basicBody(j, b, { torso: org, hips: teal, skin: wht, arm: org, fore: blk, hand: blk, leg: teal, shin: blk, foot: blk, trim: gold, sole: wht, pad: gold, buckle: org });
      add(j.hd, G.ball(0.185, 26, 18), org, [0, 0.17, -0.01]); add(j.hd, G.ball(0.12, 20, 14), wht, [0, 0.09, 0.05], [0, 0, 0], [1.15, 0.8, 1.1]);
      add(j.hd, G.lathe([[0.1, 0], [0.062, 0.12], [0.04, 0.19], [0.001, 0.2]]), org, [0, 0.135, 0.1], [Math.PI / 2 + 0.12, 0, 0], [1, 1, 0.75]); add(j.hd, G.ball(0.036), blk, [0, 0.135, 0.305]);
      eyes(j.hd, eye, 0.09, 0.215, 0.15, 1);
      for (const s of [1, -1]) { add(j.hd, flat([[-0.075, 0], [0.075, 0], [0.03, 0.27]], 0.05, 0.014), org, [s * 0.115, 0.28, -0.03], [-0.1, s * 0.2, 0], [s, 1, 1]); add(j.hd, flat([[-0.04, 0.02], [0.045, 0.02], [0.022, 0.19]], 0.02, 0.004), blk, [s * 0.115, 0.285, 0.005], [-0.1, s * 0.2, 0], [s, 1, 1], false); }
      for (const s of [1, -1]) {
        add(j.hd, flat([[0, 0.09], [0.13, 0.05], [0.06, 0.015], [0.12, -0.05], [0.03, -0.05], [0.02, -0.11], [-0.05, -0.06]], 0.03), wht, [s * 0.135, 0.12, 0.02], [0, s * 0.5, 0], [s, 1, 1]);
        add(j.sp, flat([[0.05, 0.2], [0.17, 0.17], [0.2, 0.02], [0.145, -0.17], [0.09, -0.2], [0.08, 0]], 0.03), teal, [0, 0.27, 0.115], [-0.03, s * 0.35, 0], [s, 1, 1]);
        for (const y of [-0.09, -0.15, -0.21]) add(j[s > 0 ? 'eL' : 'eR'], G.tor(0.052, 0.014), wht, [0, y, 0], [Math.PI / 2 + 0.25, 0, 0]);
        add(j.hips, flat([[-0.035, 0], [0.035, 0], [0.05, -0.27], [0, -0.23], [-0.03, -0.27]], 0.015), gold, [s * 0.04 + 0.09, 0.03, 0.13], [-0.12, 0.2, s * 0.13]);
      }
      for (let i = 0; i < 4; i++) add(j.hd, flat([[-0.05, 0], [0.05, 0], [0, 0.14]], 0.03), blk, [0, 0.31 - i * 0.085, -0.13 - (i === 1 || i === 2 ? 0.045 : 0)], [-0.9 - i * 0.4, 0, 0]);
      add(j.sp, G.ball(0.12), wht, [0, 0.27, 0.075], [0, 0, 0], [0.85, 1.35, 0.6]);
      add(j.hips, G.tor(0.15, 0.03), gold, [0, 0.055, 0], [Math.PI / 2, 0, 0], [1, 0.8, 1]);
      const t = j.tail = new THREE.Group(); t.position.set(0, 0, -0.1); t.rotation.x = 0.7; j.hips.add(t); add(t, G.lathe([[0.001, -0.42], [0.06, -0.36], [0.1, -0.24], [0.075, -0.08], [0.035, 0.02], [0.001, 0.03]]), org); add(t, G.lathe([[0.001, -0.47], [0.05, -0.41], [0.082, -0.32], [0.001, -0.31]]), wht);
      return { root, j };
    },
  },
  {
    id: 'monolito', name: 'Monólito', title: 'A montanha que levantou', color: 0x35e0c0, css: '#3fe6c8', scale: 1.12,
    speed: 4.9, power: 1.2, armor: 0.81, stats: [5, 2, 5],
    pName: 'Tremor', uName: 'Terremoto', pDesc: 'Soca o chão: a onda corre pela arena', uDesc: 'Quatro ondas gigantes, uma maior que a outra',
    line: '...', lore: 'Era só uma montanha. Quando o planeta quebrou, ela ficou de pé para ver quem foi.',
    make() {
      const b = { leg: 0.36, torso: 0.56, arm: 0.33, shoulder: 0.34, waist: 0.2, hip: 0.15, armR: 0.085, legR: 0.12, depth: 0.55, fist: 1, foot: 1.6, neck: -0.1 };
      const { root, j } = skeleton(b), st = toon(0x6c6f92), dk = toon(0x454766), moss = toon(0x4fc46a), li = glow(0x5cffe0), rock = r => new THREE.DodecahedronGeometry(r, 0);
      basicBody(j, b, { torso: dk, hips: dk, skin: dk, arm: dk, fore: dk, hand: dk, leg: dk, shin: st, foot: st, trim: dk, sole: dk, buckle: moss });
      const cr = toon(0x35d9c0), crys = (p, at, r, h) => add(p, new THREE.CylinderGeometry(0.0, h * 0.27, h, 5).translate(0, h * 0.4, 0), cr, at, r);
      add(j.hd, G.box(0.29, 0.055, 0.07, 0.02), dk, [0, 0.198, 0.185]); add(j.hd, G.box(0.2, 0.08, 0.06, 0.03), dk, [0, 0.045, 0.18]);
      for (const [x, y, r, h] of [[0.14, 0.55, -0.35, 0.36], [-0.12, 0.56, 0.25, 0.44], [0.0, 0.5, 0, 0.3], [0.27, 0.45, -0.8, 0.28], [-0.27, 0.45, 0.8, 0.28]]) crys(j.sp, [x, y, -0.2], [-0.5, 0, r], h);
      for (const s of [1, -1]) { add(j.sp, G.box(0.15, 0.09, 0.05, 0.02), dk, [s * 0.09, 0.17, 0.15]); add(j.sp, G.box(0.14, 0.08, 0.05, 0.02), dk, [s * 0.08, 0.06, 0.15]); }
      add(j.sp, G.box(0.66, 0.36, 0.42, 0.09), st, [0, 0.4, 0]); add(j.sp, G.box(0.42, 0.24, 0.32, 0.07), st, [0, 0.12, 0]);
      add(j.hd, G.box(0.27, 0.25, 0.26, 0.06), st, [0, 0.13, 0.06]); add(j.hd, G.box(0.3, 0.08, 0.29, 0.035), moss, [0, 0.26, 0.055]); eyes(j.hd, li, 0.062, 0.13, 0.197, 0.95, 0);
      // rachadura acesa no peito
      add(j.sp, flat([[-0.03, 0.17], [0.05, 0.17], [0.01, 0.06], [0.07, 0.02], [-0.02, -0.17], [0, -0.03], [-0.07, 0]], 0.02, 0.004), li, [0, 0.36, 0.212], [0, 0, 0], 0.95, false);
      for (const [k, s] of [['L', 1], ['R', -1]]) { add(j['a' + k], rock(0.2), st, [s * 0.05, 0.02, 0], [0.3, 0.4, s * 0.2]); add(j['a' + k], G.ball(0.15, 14, 8), moss, [s * 0.06, 0.125, 0], [0, 0, s * -0.3], [1, 0.45, 1]); add(j['e' + k], G.box(0.25, 0.3, 0.25, 0.06), st, [0, -0.17, 0]); add(j['h' + k], G.box(0.29, 0.25, 0.29, 0.08), dk, [0, -0.08, 0]); add(j['k' + k], G.box(0.23, 0.26, 0.24, 0.06), st, [0, -0.18, 0]); add(j['e' + k], G.box(0.16, 0.035, 0.02, 0.008), li, [0, -0.17, 0.128], [0, 0, 0.35], 1, false); }
      return { root, j };
    },
  },
  {
    id: 'barbatana', name: 'Barbatana', title: 'O dono do mar que secou', color: 0x2fa8ff, css: '#3fb2ff', scale: 1.06,
    speed: 5.8, power: 1.04, armor: 0.96, stats: [4, 4, 3],
    pName: 'Onda Brava', uName: 'Redemoinho', pDesc: 'Uma onda alta que empurra tudo', uDesc: 'Redemoinho que persegue e prende o rival',
    line: 'Sinto cheiro de medo na água.', lore: 'O mar secou e ele aprendeu a andar. Continua no topo da cadeia alimentar.',
    make() {
      const b = { leg: 0.42, torso: 0.52, arm: 0.31, shoulder: 0.26, waist: 0.18, hip: 0.115, armR: 0.068, legR: 0.1, depth: 0.76, fist: 1.45, foot: 1.3, neck: -0.05 };
      const { root, j } = skeleton(b), blu = toon(0x2f7fd0), dk = toon(0x1d4f94), wht = toon(0xf4fbff), red = toon(0xf0413a), blk = toon(0x1b1c2b), eye = glow(0xffffff);
      basicBody(j, b, { torso: blu, hips: red, skin: blu, arm: blu, fore: blu, hand: dk, leg: red, shin: blu, foot: dk, trim: wht, sole: wht, chest: blu, buckle: toon(0xffc83d) });
      for (const s of [1, -1]) { for (let i = 0; i < 3; i++) add(j.hd, G.cap(0.007, 0.06), blk, [s * (0.181 - i * 0.004), 0.17, 0.05 - i * 0.045], [0.25, 0, 0], 1, false); add(j.hd, G.box(0.12, 0.035, 0.06, 0.015), dk, [s * 0.108, 0.262, 0.262], [0.3, s * 0.45, s * 0.38]); add(j[s > 0 ? 'lL' : 'lR'], G.box(0.02, 0.3, 0.07, 0.008), wht, [s * 0.108, -0.18, 0], [0, 0, s * -0.03]); add(j[s > 0 ? 'lL' : 'lR'], G.tor(0.092, 0.018), wht, [0, -0.36, 0], [Math.PI / 2, 0, 0]); }
      add(j.hd, G.ball(0.2, 28, 20), blu, [0, 0.17, 0.05], [0.1, 0, 0], [0.92, 0.82, 1.45]); add(j.hd, G.ball(0.165, 24, 16), wht, [0, 0.055, 0.045], [0.12, 0, 0], [0.98, 0.62, 1.36]);
      add(j.hd, G.ball(0.165, 26, 12), blk, [0, 0.062, 0.05], [0.1, 0, 0], [1.02, 0.2, 1.52], false); for (let i = -4; i <= 4; i++) { const a = i * 0.3; add(j.hd, G.cone(0.024, 0.055, 4), wht, [Math.sin(a) * 0.163, 0.05 - Math.cos(a) * 0.01, 0.05 + Math.cos(a) * 0.236], [Math.PI, 0, 0], 1, false); }
      eyes(j.hd, eye, 0.108, 0.215, 0.293, 1.1, 0.5);
      add(j.hd, flat([[-0.14, 0], [0.12, 0], [-0.13, 0.27]], 0.045, 0.014).rotateY(-Math.PI / 2), dk, [0, 0.3, 0.0]);
      add(j.sp, G.ball(0.15), wht, [0, 0.24, 0.085], [0, 0, 0], [0.9, 1.4, 0.62]); add(j.hips, G.tor(0.185, 0.03), blk, [0, 0.05, 0], [Math.PI / 2, 0, 0], [1, 0.8, 1]);
      for (const [k, s] of [['L', 1], ['R', -1]]) add(j['e' + k], flat([[0, 0.02], [0.17, 0.1], [0.03, -0.2], [0, -0.2]], 0.03, 0.01), dk, [s * 0.045, -0.06, -0.02], [0, 0.4 * s, 0], [s, 1, 1]);
      const t = j.tail = new THREE.Group(); t.position.set(0, 0, -0.12); t.rotation.x = 0.75; j.hips.add(t); add(t, G.lathe([[0.001, -0.36], [0.03, -0.34], [0.09, 0], [0.001, 0.04]]), blu); add(t, flat([[0, 0.02], [0.2, -0.12], [0.06, -0.09], [0, -0.05], [-0.06, -0.09], [-0.2, -0.12]], 0.03, 0.01), dk, [0, -0.33, 0]);
      return { root, j };
    },
  },
  {
    id: 'eclipse', name: 'Eclipse', title: 'A sombra que ficou', color: 0xa86bff, css: '#b57dff', scale: 1.05,
    speed: 5.3, power: 1.06, armor: 1.02, stats: [5, 3, 3],
    pName: 'Buraco Negro', uName: 'Queda das Luas', pDesc: 'Esfera lenta que suga quem está perto', uDesc: 'Pedaços da lua caem sobre o rival',
    line: 'Apaguei o sol. Você é fácil.', lore: 'Quando a lua partiu ao meio, a sombra dela desceu para cobrar explicações.',
    make() {
      const b = { leg: 0.47, torso: 0.47, arm: 0.31, shoulder: 0.195, waist: 0.125, hip: 0.085, armR: 0.05, legR: 0.075, fist: 1.25, foot: 1.12, neck: -0.05 };
      const { root, j } = skeleton(b), pur = toon(0x6a3cc8), dk = toon(0x2a1f4d), gold = toon(0xffcb3d), voidm = glow(0x0b0716), li = glow(0xf0d8ff);
      basicBody(j, b, { torso: dk, hips: dk, skin: dk, arm: dk, shoulder: gold, fore: pur, hand: gold, leg: dk, shin: pur, foot: gold, trim: gold, sole: dk, pad: gold, buckle: li });
      add(j.hd, G.tor(0.15, 0.019), gold, [0, 0.165, 0.118], [0.06, 0, 0], [0.96, 1.08, 1.3]);
      for (const s of [1, -1]) add(j[s > 0 ? 'aL' : 'aR'], flat([[-0.05, -0.06], [0.05, -0.075], [0.13, -0.01], [0.17, 0.12], [0.07, 0.06], [-0.05, 0.07]], 0.13, 0.014), gold, [s * 0.02, 0.05, 0], [0, 0, 0], [s, 1, 1]);
      for (const [z, a] of [[0.125, -0.12], [-0.125, 0.12]]) add(j.hips, flat([[-0.075, 0.03], [0.075, 0.03], [0.095, -0.3], [0, -0.4], [-0.095, -0.3]], 0.018), pur, [0, 0.02, z], [a, 0, 0]);
      // capuz com o rosto apagado
      add(j.hd, G.ball(0.205, 28, 20), pur, [0, 0.17, -0.015], [0, 0, 0], [0.98, 1.06, 1]); add(j.hd, G.cone(0.13, 0.26, 18), pur, [0, 0.33, -0.12], [-0.95, 0, 0]); add(j.hd, G.ball(0.165, 24, 18), voidm, [0, 0.155, 0.055], [0, 0, 0], [0.86, 0.95, 0.95], false); eyes(j.hd, li, 0.066, 0.165, 0.198, 1.1, 0.3);
      // lua crescente nas costas
      const m = new THREE.Shape(); m.absarc(0, 0, 0.36, 0, Math.PI * 2); const h = new THREE.Path(); h.absarc(0, 0.09, 0.265, 0, Math.PI * 2, true); m.holes.push(h); j.moon = add(j.sp, new THREE.ExtrudeGeometry(m, { depth: 0.035, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 1, curveSegments: 28 }), gold, [0, 0.52, -0.24]);
      cape(j, pur, 0.42, -0.14, 0.24, 0.78); add(j.sp, G.tor(0.135, 0.05), pur, [0, 0.42, 0], [Math.PI / 2, 0, 0], [1.1, 0.85, 1]); add(j.sp, G.ball(0.05), li, [0, 0.33, 0.13], [0, 0, 0], [1, 1, 0.5]); add(j.hips, G.tor(0.13, 0.028), gold, [0, 0.05, 0], [Math.PI / 2, 0, 0], [1, 0.8, 1]);
      return { root, j };
    },
  },
  {
    id: 'zarkun', name: 'Zarkun', title: 'O devorador de planetas', color: 0xff4a2a, css: '#ff5a3a', scale: 1.42, boss: true,
    speed: 4.3, power: 1.14, armor: 0.84, stats: [5, 2, 5],
    pName: 'Bolas de Magma', uName: 'Fim do Mundo', pDesc: 'Bolas de magma em arco', uDesc: 'Colunas de fogo abrem o chão inteiro',
    line: 'Seu mundo tinha gosto de cinza.', lore: 'Cinzar é o nono planeta que ele quebrou. Ainda está com fome.',
    make() {
      const b = { leg: 0.41, torso: 0.6, arm: 0.35, shoulder: 0.33, waist: 0.21, hip: 0.14, armR: 0.085, legR: 0.12, depth: 0.8, fist: 1.9, foot: 1.5, neck: -0.08 };
      const { root, j } = skeleton(b), dk = toon(0x352c44), red = toon(0xc9252f), bone = toon(0xf6e6bf), hot = glow(0xffa02e), core = glow(0xff5a1c);
      basicBody(j, b, { torso: dk, hips: red, skin: dk, arm: dk, fore: red, hand: dk, leg: dk, shin: red, foot: dk, trim: bone, sole: red, pad: red, chest: dk, buckle: hot });
      for (let i = -1; i <= 1; i++) add(j.hd, G.cone(0.02, 0.06, 4), bone, [i * 0.045, 0.035, 0.205], [Math.PI + 0.1, 0, 0], 1, false);
      for (const s of [1, -1]) { for (const y of [0.17, 0.07]) add(j.sp, G.box(0.13, 0.085, 0.05, 0.025), red, [s * 0.075, y, 0.165]); add(j[s > 0 ? 'kL' : 'kR'], G.cone(0.04, 0.13, 10), bone, [0, 0.0, 0.14], [Math.PI / 2 - 0.3, 0, 0]); add(j[s > 0 ? 'eL' : 'eR'], G.cone(0.045, 0.16, 10), bone, [s * 0.02, 0.0, -0.09], [-Math.PI / 2 - 0.3, 0, 0]); add(j[s > 0 ? 'lL' : 'lR'], flat([[-0.02, 0.1], [0.03, 0.1], [0.005, 0.03], [0.04, 0], [-0.02, -0.12], [0, -0.02], [-0.035, 0.01]], 0.02, 0.004), core, [s * 0.02, -0.17, 0.128], [-0.08, 0, 0], 1.1, false); }
      add(j.hd, G.ball(0.19, 26, 18), dk, [0, 0.16, 0.02], [0, 0, 0], [0.95, 1.08, 1]); add(j.hd, flat([[-0.12, 0.05], [0, 0.0], [0.12, 0.05], [0.09, -0.1], [0, -0.18], [-0.09, -0.1]], 0.05, 0.014), red, [0, 0.08, 0.17], [0.16, 0, 0]); eyes(j.hd, hot, 0.08, 0.195, 0.196, 1.3);
      for (const s of [1, -1]) { add(j.hd, horn([[s * 0.13, 0.24, 0], [s * 0.34, 0.27, 0], [s * 0.45, 0.46, 0.03], [s * 0.34, 0.68, 0.1]], 0.075), bone); add(j[s > 0 ? 'aL' : 'aR'], G.ball(0.19, 22, 16), red, [s * 0.04, 0.03, 0], [0, 0, 0], [1, 0.9, 1.05]); for (const [x, y, r] of [[0.06, 0.17, -0.2], [0.19, 0.1, -0.95]]) add(j[s > 0 ? 'aL' : 'aR'], G.cone(0.055, 0.19, 12), bone, [s * x, y + 0.05, 0], [0, 0, s * r]); }
      add(j.sp, G.cyl(0.145, 0.16, 0.08, 24), red, [0, 0.35, 0.235], [Math.PI / 2, 0, 0]); add(j.sp, G.ball(0.115), core, [0, 0.35, 0.255], [0, 0, 0], [1, 1, 0.5], false); add(j.sp, G.ball(0.06), hot, [0, 0.35, 0.292], [0, 0, 0], [1, 1, 0.5], false);
      add(j.hips, G.tor(0.215, 0.038), bone, [0, 0.055, 0], [Math.PI / 2, 0, 0], [1, 0.82, 1]); cape(j, red, 0.56, -0.24, 0.36, 0.95);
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
    // detalhes vivos: capa, cauda e lua
    const mv = Math.min(1, move ? Math.hypot(move.f, move.r) : pose === POSES.dash ? 1 : 0), cast = pose === POSES.castA || pose === POSES.castB || pose === POSES.rise2 || pose === POSES.slamA; this.air = (this.air || 0) + (mv - (this.air || 0)) * Math.min(1, dt * 6); this.open = (this.open || 0) + ((cast ? 1 : 0) - (this.open || 0)) * Math.min(1, dt * 12);
    const w = Math.sin(t * 3.4), v = Math.sin(t * 3.4 - 1);
    if (j.cape) j.cape.rotation.set(0.1 + Math.max(0, c.lL[0], c.lR[0]) * 0.55 + this.air * 0.55 + this.open * 0.5 - Math.min(0.3, c.sp[0]) * 0.4 + w * 0.04, 0, v * 0.03);
    if (j.tail) { const base = j.tail.userData.x ??= j.tail.rotation.x; j.tail.rotation.set(base + this.air * 0.45 + w * 0.08, v * 0.22, 0); }
    if (j.moon) j.moon.rotation.z = Math.sin(t * 0.8) * 0.25 + this.open * 1.2;
  }
}
