// Lutadores originais: corpo montado por código + animação por poses.
// Convenção: o modelo olha para +Z; o lado esquerdo dele fica em +X.
import { abre, empacota } from './assado.js';
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

// Cada lutador é modelado com peças simples presas a juntas; no fim tudo vira UMA malha só (corpo + contorno + rosto),
// desenhada de uma vez. As juntas viram números enviados para a placa de vídeo.
const toon = color => ({ color, lit: 1 }), glow = color => ({ color, lit: 0 });

// na luta os corpos usam menos faces; os retratos (tools/arte.mjs) usam a versão cheia
let cheio = false; export const detalhe = v => { cheio = v; }; const Q = (a, b) => cheio ? a : b;
const G = {
  ball: (r, w = 12, h = 9) => new THREE.SphereGeometry(r, r < 0.045 ? Q(9, 6) : Math.min(w, r > 0.11 ? Q(16, 12) : Q(16, 9)), r < 0.045 ? Q(6, 4) : Math.min(h, r > 0.11 ? Q(10, 8) : Q(10, 6))),
  cyl: (a, b, h, n = 12) => new THREE.CylinderGeometry(a, b, h, Math.min(n, Q(12, 9))),
  cap: (r, l) => new THREE.CapsuleGeometry(r, l, r < 0.012 ? 1 : Q(2, 1), r < 0.012 ? Q(5, 4) : Q(7, 6)),
  cone: (r, h, n = 8) => new THREE.ConeGeometry(r, h, Math.min(n, Q(99, 7))),
  box: (x, y, z, r = 0.03) => r < Q(0.005, 0.02) ? new THREE.BoxGeometry(x, y, z) : new RoundedBoxGeometry(x, y, z, 1, r),
  tor: (r, t, a = Math.PI * 2) => new THREE.TorusGeometry(r, t, t < 0.01 ? Q(4, 3) : Q(5, 4), r < 0.06 ? Q(12, 8) : Q(16, 12), a),
  // membro com volume de músculo, da junta (y=0) até y=-len
  limb: (len, a, m, b) => {
    const p = [];
    const N = Q(7, 5); for (let i = 0; i <= N; i++) {
      const t = i / N, r = t < 0.35 ? a + (m - a) * Math.sin(t / 0.35 * Math.PI / 2) : m + (b - m) * (1 - Math.cos((t - 0.35) / 0.65 * Math.PI / 2));
      p.push(new THREE.Vector2(r, -t * len));
    }
    p.unshift(new THREE.Vector2(a * 0.6, a * 0.7), new THREE.Vector2(0.001, a * 0.85));
    p.push(new THREE.Vector2(b * 0.6, -len - b * 0.6), new THREE.Vector2(0.001, -len - b * 0.75));
    return new THREE.LatheGeometry(p.reverse(), Q(11, 9));
  },
  lathe: pts => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), Q(18, 12)),
};

// quinas vivas precisam de normais suaves para o contorno não abrir
function shell(geo) {
  const g = geo.clone(); g.deleteAttribute('uv'); if (/Extrude|Dodecahedron|Cone|Cylinder/.test(geo.type)) { g.deleteAttribute('normal'); const m = mergeVertices(g, 1e-3); m.computeVertexNormals(); return m; } return g;
}
function add(parent, geo, mat, p = [0, 0, 0], r = [0, 0, 0], s = 1, line = true) {
  const m = new THREE.Mesh(geo, NADA); m.userData = { mat, line };
  m.position.set(...p); m.rotation.set(...r);
  Array.isArray(s) ? m.scale.set(...s) : m.scale.setScalar(s);
  parent.add(m); return m;
}
const NADA = new THREE.MeshBasicMaterial();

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

// mão: tamanho aplicado na forma, para o contorno ficar fino em qualquer lutador
function hand(w, s, m, q) {
  const h = new THREE.Group(); h.rotation.y = s * 1.4; w.add(h); // palma para dentro, dedão virado para o próprio lutador
  const put = (geo, p, r = [0, 0, 0], c = [1, 1, 1]) => { geo.scale(q * c[0], q * c[1], q * c[2]); add(h, geo, m.hand, p.map(v => v * q), r); };
  if (m.glove) { // luva de boxe: bojo liso, polegar e punho largo
    put(G.ball(0.062, 26, 20), [0, -0.062, 0.006], [0, 0, 0], [0.98, 1.08, 1.05]); put(G.ball(0.03, 18, 14), [-s * 0.05, -0.048, -0.012], [0.3, 0, s * 0.25], [0.85, 1.35, 1]);
    const c = G.cyl(0.043, 0.047, 0.045, 22); c.scale(q, q, q); add(h, c, m.trim, [0, 0.012 * q, 0]); return;
  }
  // costas da mão estreitando no pulso
  put(G.ball(0.04, 22, 16), [0, -0.012, 0.004], [0, 0, 0], [0.9, 0.9, 0.82]); put(G.box(0.104, 0.074, 0.074, 0.03), [0, -0.047, 0.006]);
  // quatro dedos fechados, com vão escuro entre eles
  const v = new THREE.BoxGeometry(0.066, 0.034, 0.062); v.scale(q, q, q); add(h, v, INK, [0, -0.088 * q, 0.002 * q], [0, 0, 0], 1, false);
  for (let i = 0; i < 4; i++) put(G.box(0.0245, [0.054, 0.058, 0.055, 0.048][i], [0.088, 0.092, 0.088, 0.08][i], 0.0115), [s * (i - 1.5) * -0.0272, -[0.086, 0.089, 0.087, 0.082][i], 0.0], [0, 0, 0]);
  // polegar em duas partes, cruzando na frente dos dedos
  put(G.cap(0.0195, 0.034), [-s * 0.052, -0.044, -0.018], [0.55, 0, s * 0.12]); put(G.cap(0.018, 0.034), [-s * 0.03, -0.074, -0.049], [0, 0, s * 1.2]);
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
    hand(j['h' + k], s, m, b.fist || 1);
    add(j['l' + k], G.limb(b.leg, b.legR, b.legR * 1.15, b.legR * 0.72), m.leg);
    add(j['k' + k], G.limb(b.leg, b.legR * 0.76, b.legR * 0.9, b.legR * 0.5), m.shin);
    add(j['f' + k], G.box(0.13, 0.1, 0.29, 0.045), m.foot, [0, -0.04, 0.055], [0, 0, 0], b.foot || 1);
    // acabamento: dedos fechados, punho da luva, sola, cano da bota e joelheira
    const z = b.foot || 1, tr = m.trim || m.hand;
    add(j['e' + k], G.tor(b.armR * 0.78, b.armR * 0.13), tr, [0, -b.arm + 0.035, 0], [Math.PI / 2, 0, 0]);
    add(j['f' + k], G.box(0.134, 0.05, 0.294, 0.022), m.sole || tr, [0, -0.072 * z, 0.055 * z], [0, 0, 0], [z, 1, z]);
    add(j['k' + k], G.tor(b.legR * 0.62, b.legR * 0.09), tr, [0, -b.leg + 0.075, 0], [Math.PI / 2, 0, 0]);
    if (m.pad) add(j['k' + k], G.ball(b.legR * 0.8, 16, 12), m.pad, [0, 0, b.legR * 0.42], [0, 0, 0], [0.85, 1.05, 0.6]);
    if (m.chest) add(j.sp, G.ball(w * 0.5, 20, 14), m.chest, [s * w * 0.42, t * 0.7, w * (b.depth || 0.68) * 0.52], [0.1, s * 0.25, s * 0.12], [1, 0.78, 0.55]);
  }
  add(j.hips, G.box(wa * 0.5, 0.075, 0.03, 0.012), m.buckle || m.trim || m.hand, [0, 0.05, wa * 0.98]);
}

// tubo que afina até a ponta (chifres, garras)
function horn(pts, r, seg = 10, n = 7) { const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), g = new THREE.TubeGeometry(c, seg, r, n), a = g.attributes.position, v = new THREE.Vector3(); for (let i = 0; i <= seg; i++) { const o = c.getPointAt(i / seg), k = 1 - 0.96 * (i / seg) ** 1.4; for (let q = 0; q <= n; q++) { const x = i * (n + 1) + q; v.fromBufferAttribute(a, x).sub(o).multiplyScalar(k).add(o); a.setXYZ(x, v.x, v.y, v.z); } } return g; }
// recorte chapado com espessura
const flat = (pts, d = 0.03, bv = 0.008) => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: bv, bevelThickness: bv, bevelSegments: 1 }).translate(0, 0, -d / 2); };
const INK = glow(0x15111d);
const cape = (j, m, y, z, w, h) => { const g = j.cape = new THREE.Group(); g.position.set(0, y, z); j.sp.add(g); add(g, flat([[-w * 0.6, 0.02], [w * 0.6, 0.02], [w, -h * 0.86], [w * 0.66, -h], [w * 0.33, -h * 0.86], [0, -h], [-w * 0.33, -h * 0.86], [-w * 0.66, -h], [-w, -h * 0.86]], 0.006, 0.004), m); return g; };

const S2 = [1, -1], side = (j, n, s) => j[n + (s > 0 ? 'L' : 'R')];
// rosto simples que muda de expressão: olhos, sobrancelhas e bocas prontos, o Rig escolhe quais aparecem
const oval = (w, h, n = 14) => Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2; return [Math.cos(a) * w, Math.sin(a) * h]; });
const RED = glow(0xd8483f), TEETH = glow(0xffffff), DROP = glow(0x7fd4ff);
function face(h, skin, o = {}) {
  const f = h.userData.face = { eyes: [], brows: [], mouths: {}, tilt: o.tilt ?? 0.25, by: 0, bt: 0 };
  add(h, G.ball(0.16, 28, 20), skin, [0, 0.155, 0.005], [0, 0, 0], [0.96 * (o.jaw || 1), 1.12, 0.98]);
  const bit = (g, geo, mat, p = [0, 0, 0], r = [0, 0, 0], c = 1) => add(g, geo, mat, p, r, c, false);
  for (const s of S2) {
    add(h, G.ball(0.034), skin, [s * 0.152 * (o.jaw || 1), 0.145, -0.005], [0, 0, 0], [0.5, 1.1, 0.9]);
    const e = new THREE.Group(), E = {}; e.position.set(s * 0.057, 0.165, 0.152); e.rotation.y = s * 0.35; h.add(e); for (const k of ['dot', 'wide', 'shut', 'glad', 'x']) { E[k] = new THREE.Group(); E[k].visible = k === 'dot'; e.add(E[k]); } f.eyes.push(E);
    bit(E.dot, G.ball(0.02, 14, 10), INK, [0, 0, 0], [0, 0, 0], [0.85, 1.35, 0.4]);
    bit(E.wide, G.ball(0.041, 18, 12), INK, [0, 0, -0.004], [0, 0, 0], [0.94, 1.1, 0.3]); bit(E.wide, G.ball(0.036, 18, 12), TEETH, [0, 0, 0.001], [0, 0, 0], [0.92, 1.1, 0.35]); bit(E.wide, G.ball(0.012, 12, 8), INK, [0, 0, 0.012], [0, 0, 0], [1, 1.2, 0.4]);
    for (const q of S2) { bit(E.shut, G.cap(0.0075, 0.038), INK, [0, q * 0.011, 0.002], [0, 0, Math.PI / 2 + s * q * 0.5]); bit(E.x, G.cap(0.0075, 0.045), INK, [0, 0, 0.002], [0, 0, q * 0.78]); }
    bit(E.glad, G.tor(0.024, 0.0075, Math.PI), INK, [0, -0.01, 0.002]);
    const b = new THREE.Group(); b.position.set(s * 0.06, 0.218, 0.142); b.rotation.set(0, s * 0.35, Math.PI / 2 + s * f.tilt); h.add(b); bit(b, G.cap(o.thick || 0.01, 0.045), o.brow || INK); f.brows.push(b);
  }
  const m = new THREE.Group(); m.position.set(0, o.my || 0.083, o.mz || 0.147); m.rotation.x = o.mz ? 0.05 : 0.3; h.add(m); for (const k of ['line', 'smile', 'grin', 'shout', 'grit', 'sad', 'ow']) { const g = f.mouths[k] = new THREE.Group(); g.visible = k === 'line'; m.add(g); } const M = f.mouths;
  bit(M.line, G.cap(0.006, 0.035), INK, [0, 0, 0.004], [0, 0, Math.PI / 2 + (o.smirk || 0)]);
  bit(M.smile, G.tor(0.034, 0.0065, 2.2), INK, [0, 0.026, 0.003], [0, 0, Math.PI + 0.47]);
  bit(M.sad, G.tor(0.03, 0.0065, 2.2), INK, [0, -0.026, 0.003], [0, 0, 0.47]);
  const half = (w, d) => [[-w, 0.012], [w, 0.012], ...Array.from({ length: 9 }, (_, i) => { const a = i / 8 * Math.PI; return [Math.cos(a) * w, -Math.sin(a) * d]; })];
  bit(M.grin, flat(half(0.052, 0.046), 0.01, 0.005), INK); bit(M.grin, G.box(0.088, 0.017, 0.01, 0.004), TEETH, [0, 0.002, 0.008]); bit(M.grin, G.ball(0.021), RED, [0, -0.028, 0.004], [0, 0, 0], [1.25, 0.7, 0.4]);
  bit(M.shout, flat(oval(0.042, 0.047), 0.01, 0.005), INK, [0, -0.008, 0]); bit(M.shout, G.box(0.05, 0.016, 0.01, 0.005), TEETH, [0, 0.024, 0.008]); bit(M.shout, G.ball(0.023), RED, [0, -0.034, 0.004], [0, 0, 0], [1.1, 0.7, 0.4]);
  bit(M.grit, G.box(0.108, 0.05, 0.016, 0.007), INK); bit(M.grit, G.box(0.092, 0.034, 0.016, 0.006), TEETH, [0, 0, 0.004]); bit(M.grit, G.box(0.094, 0.005, 0.004, 0.0015), INK, [0, 0, 0.013]); for (const x of [-0.03, -0.01, 0.01, 0.03]) bit(M.grit, G.box(0.004, 0.034, 0.004, 0.0015), INK, [x, 0, 0.013]);
  bit(M.ow, flat(oval(0.024, 0.029), 0.01, 0.004), INK, [0, -0.004, 0]); bit(M.ow, G.ball(0.014), RED, [0, -0.018, 0.004], [0, 0, 0], [1.1, 0.7, 0.4]);
  const d = f.drop = new THREE.Group(); d.position.set(0.13 * (o.jaw || 1), 0.225, 0.105); h.add(d); bit(d, G.lathe([[0.001, -0.018], [0.014, -0.012], [0.015, 0], [0.007, 0.018], [0.001, 0.032]]), DROP); d.visible = false;
}
// olhos, boca, altura e inclinação das sobrancelhas (positivo = bravo, negativo = aflito)
export const MOODS = {
  calm: ['dot', 'line', 0, 0], focus: ['dot', 'line', -0.006, 0.12], punch: ['dot', 'grit', -0.012, 0.28], roar: ['dot', 'shout', -0.01, 0.38], guard: ['shut', 'grit', -0.008, 0.2],
  hurt: ['shut', 'shout', 0.014, -0.75], fear: ['wide', 'shout', 0.034, -0.6], dizzy: ['shut', 'sad', 0.006, -0.6], tired: ['dot', 'ow', 0.012, -0.62], mock: ['dot', 'smile', 0.01, 0.05], win: ['glad', 'grin', 0.018, -0.2], ko: ['x', 'ow', 0.014, -0.6],
};
const tube = (pts, r) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), 12, r, 5);
// barra de tecido solto na perna e faixa com pontas
const cuff = (j, n, m, y, r0, r1, h) => { for (const s of S2) add(side(j, n, s), G.cyl(r0, r1, h, 18), m, [0, y, 0]); };
const belt = (j, m, r, y = 0.05, dz = 0.82) => { add(j.hips, G.tor(r + 0.006, 0.011), m, [0, y, 0], [Math.PI / 2, 0, 0], [1, dz, 2.2]); add(j.hips, G.box(0.045, 0.045, 0.028, 0.011), m, [0.02, y, r * dz + 0.012]); for (const s of S2) add(j.hips, G.box(0.03, 0.22, 0.01, 0.004), m, [0.02 + s * 0.035, y - 0.13, r * dz + 0.03], [-0.12, 0, s * 0.2]); };
const abs = (j, m, y0, z) => { for (const y of [0, 0.065]) add(j.sp, G.cap(0.0045, 0.09), m, [0, y0 + y, z], [0, 0, Math.PI / 2], 1, false); add(j.sp, G.cap(0.0045, 0.17), m, [0, y0 + 0.045, z + 0.002], [0, 0, 0], 1, false); };
const wraps = (j, m, r) => { for (const s of S2) for (const y of [-0.13, -0.17, -0.21]) add(side(j, 'e', s), G.tor(r + 0.003, 0.008), m, [0, y, 0], [Math.PI / 2 + (y < -0.2 ? -0.15 : 0.15), 0, 0], 1, false); };

export const ROSTER = [
  {
    id: 'zeca', name: 'Zeca', title: 'A ginga elétrica', color: 0xffd21f, css: '#ffd21f', scale: 1,
    speed: 6.2, power: 1.08, armor: 0.94, stats: [3, 5, 4],
    pName: 'Cinco Raios', uName: 'Tempestade', pDesc: 'Cinco raios em leque na direção do rival', uDesc: 'O céu se enche de raios e todos caem no rival',
    line: 'Entra na roda, se tiver coragem.', lore: 'Mestre de capoeira mais novo de Cinzar. Joga descalço para sentir a terra, mesmo depois que ela rachou.',
    make() {
      const b = { leg: 0.46, torso: 0.46, arm: 0.3, shoulder: 0.215, waist: 0.135, hip: 0.095, armR: 0.058, legR: 0.092, fist: 1.2, foot: 1.0 };
      const { root, j } = skeleton(b), sk = toon(0x8a5535), ln = toon(0x5d3520), wh = toon(0xf7f4ea), yel = toon(0xffc71f), grn = toon(0x2f9e5a), hair = toon(0x231a1c);
      basicBody(j, b, { torso: sk, hips: wh, skin: sk, arm: sk, fore: sk, hand: sk, leg: wh, shin: wh, foot: sk, trim: yel, sole: sk, chest: sk, buckle: yel });
      abs(j, ln, 0.1, 0.1); belt(j, yel, 0.14); cuff(j, 'k', wh, -0.3, 0.068, 0.082, 0.24); cuff(j, 'k', grn, -0.41, 0.0835, 0.084, 0.02);
      face(j.hd, sk, { smirk: 0.22, tilt: 0.18 });
      // cabelo black com faixa verde
      add(j.hd, G.ball(0.2, 26, 18), hair, [0, 0.27, -0.045], [0, 0, 0], [1.05, 0.88, 1]); for (const s of S2) add(j.hd, G.ball(0.08), hair, [s * 0.135, 0.2, -0.05]); add(j.hd, G.tor(0.165, 0.012), grn, [0, 0.25, 0.0], [Math.PI / 2 - 0.12, 0, 0], [0.97, 1.02, 2]);
      add(j.sp, G.tor(0.088, 0.011), ln, [0, 0.455, 0.022], [Math.PI / 2 + 0.35, 0, 0]); add(j.sp, G.cone(0.018, 0.06, 8), wh, [0, 0.395, 0.126], [Math.PI, 0, 0]);
      return { root, j };
    },
  },
  {
    id: 'maia', name: 'Maia', title: 'Garra de onça', color: 0xff8f2e, css: '#ff8a2e', scale: 0.99,
    speed: 6.7, power: 1.05, armor: 0.95, stats: [4, 5, 3],
    pName: 'Bote da Onça', uName: 'Caçada', pDesc: 'Salta sobre o rival e rasga três vezes', uDesc: 'Some no rastro e ataca de todos os lados',
    line: 'Pisca. Eu espero.', lore: 'Aprendeu a lutar na mata, imitando a onça que rondava a casa. A mata queimou. Ela ainda ronda.',
    make() {
      const b = { leg: 0.47, torso: 0.43, arm: 0.285, shoulder: 0.172, waist: 0.112, hip: 0.09, armR: 0.044, legR: 0.086, fist: 1.2, foot: 1.05 };
      const { root, j } = skeleton(b), sk = toon(0xc98357), org = toon(0xf2711c), blk = toon(0x2b2733), wh = toon(0xf6f1e6), hair = toon(0x3a201c), gold = toon(0xffc62e);
      basicBody(j, b, { torso: org, hips: blk, skin: sk, arm: sk, fore: sk, hand: wh, leg: blk, shin: sk, foot: wh, trim: wh, sole: org, buckle: gold });
      add(j.sp, G.ball(0.105, 20, 14), sk, [0, 0.405, 0.005], [0, 0, 0], [1.05, 0.55, 0.85]); 
      add(j.hips, G.tor(0.124, 0.01), gold, [0, 0.05, 0], [Math.PI / 2, 0, 0], [1, 0.82, 1.4]); cuff(j, 'l', gold, -0.42, 0.076, 0.074, 0.018); wraps(j, wh, 0.043); for (const s of S2) for (const y of [-0.32, -0.36]) add(side(j, 'k', s), G.tor(0.058, 0.007), wh, [0, y, 0], [Math.PI / 2, 0, 0], 1, false);
      face(j.hd, sk, { jaw: 0.88, brow: hair, thick: 0.009, tilt: 0.22, smirk: 0.12 });
      // cabelo preso em trança comprida
      add(j.hd, G.ball(0.168, 26, 18), hair, [0, 0.198, -0.034], [0, 0, 0], [1, 1.02, 0.98]); for (const s of S2) add(j.hd, G.ball(0.1, 20, 14), hair, [s * 0.062, 0.268, 0.045], [0.1, s * 0.3, s * -0.5], [1.05, 0.6, 1.02]);
      const t = j.tail = new THREE.Group(); t.position.set(0, 0.3, -0.17); j.hd.add(t); add(t, G.tor(0.045, 0.02), org, [0, 0, 0], [0.5, 0, 0]); for (let i = 0; i < 7; i++) add(t, G.ball(0.062 - i * 0.004), hair, [(i % 2 ? 1 : -1) * 0.008, -0.03 - i * 0.082, -0.045 - Math.sin(i * 0.45) * 0.03], [0, 0, i % 2 ? 0.4 : -0.4], [1, 0.95, 0.85]); add(t, G.tor(0.034, 0.014), org, [0, -0.575, -0.055], [Math.PI / 2, 0, 0]); add(t, G.cone(0.04, 0.1, 8), hair, [0, -0.63, -0.055], [Math.PI, 0, 0]);
      for (const s of S2) add(j.hd, G.tor(0.022, 0.006), gold, [s * 0.158, 0.085, 0], [0, Math.PI / 2, 0]);
      return { root, j };
    },
  },
  {
    id: 'tobias', name: 'Tobias', title: 'O estivador de pedra', color: 0x5fd08c, css: '#58c983', scale: 1.1,
    speed: 5, power: 1.22, armor: 0.78, stats: [5, 2, 5],
    pName: 'Tremor', uName: 'Terremoto', pDesc: 'Soca o chão: a onda corre pela arena', uDesc: 'Quatro ondas gigantes, uma maior que a outra',
    line: 'Fica em pé se conseguir.', lore: 'Carregava navio nas costas quando ainda havia porto. Hoje carrega a cidade inteira na memória.',
    make() {
      const b = { leg: 0.4, torso: 0.55, arm: 0.33, shoulder: 0.305, waist: 0.205, hip: 0.13, armR: 0.092, legR: 0.122, depth: 0.76, fist: 1.65, foot: 1.35, neck: -0.05 };
      const { root, j } = skeleton(b), sk = toon(0xe5a57e), grn = toon(0x2f8f55), brn = toon(0x6b5138), red = toon(0xc4511f), boot = toon(0x33292b), wh = toon(0xe9e2d2), gold = toon(0xd9a62e);
      basicBody(j, b, { torso: grn, hips: brn, skin: sk, arm: sk, fore: sk, hand: sk, leg: brn, shin: brn, foot: boot, trim: boot, sole: wh, buckle: gold, chest: grn });
      add(j.sp, G.ball(0.17, 22, 16), sk, [0, 0.515, 0.02], [0, 0, 0], [1, 0.42, 0.85]); for (const s of S2) add(j.sp, G.ball(0.1), sk, [s * 0.17, 0.5, -0.01], [0, 0, 0], [1.2, 0.7, 0.9]);
      add(j.hips, G.tor(0.214, 0.012), boot, [0, 0.05, 0], [Math.PI / 2, 0, 0], [1, 0.84, 1.3]); cuff(j, 'k', boot, -0.33, 0.08, 0.078, 0.12); for (const s of S2) { add(side(j, 'l', s), G.box(0.024, 0.12, 0.12, 0.01), brn, [s * 0.134, -0.22, 0]); add(side(j, 'e', s), G.cyl(0.071, 0.064, 0.07, 18), boot, [0, -0.26, 0]); }
      face(j.hd, sk, { jaw: 1.22, brow: red, thick: 0.018, tilt: 0.32, smirk: 0, my: 0.03, mz: 0.176 });
      // barba ruiva cheia e cabelo raspado dos lados
      add(j.hd, G.ball(0.135, 24, 16), red, [0, 0.01, 0.055], [0, 0, 0], [1.08, 0.85, 0.9]); for (const s of S2) { add(j.hd, G.ball(0.055), red, [s * 0.125, 0.075, 0.03], [0, 0, 0], [0.7, 1.35, 1]); add(j.hd, horn([[0, 0.092, 0.168], [s * 0.05, 0.085, 0.165], [s * 0.115, 0.045, 0.125]], 0.028), red); }
 add(j.hd, G.ball(0.13, 22, 16), red, [0, 0.27, -0.03], [-0.15, 0, 0], [0.82, 0.62, 1.2]);
      add(j.aR, G.tor(0.104, 0.008), boot, [0, -0.12, 0], [Math.PI / 2, 0, 0], 1, false);
      return { root, j };
    },
  },
  {
    id: 'marina', name: 'Marina', title: 'A maré no tatame', color: 0x3fbcff, css: '#3fb0ff', scale: 1,
    speed: 5.8, power: 1.04, armor: 0.96, stats: [4, 4, 3],
    pName: 'Quebra-Mar', uName: 'Redemoinho', pDesc: 'Uma onda alta que empurra tudo', uDesc: 'Redemoinho que persegue e prende o rival',
    line: 'Respira. Agora cai.', lore: 'Campeã de judô, filha de pescador. Dizem que o último mar de Cinzar foi embora dentro dela.',
    make() {
      const b = { leg: 0.47, torso: 0.43, arm: 0.285, shoulder: 0.18, waist: 0.118, hip: 0.092, armR: 0.046, legR: 0.088, fist: 1.2, foot: 1.0 };
      const { root, j } = skeleton(b), sk = toon(0xe9ab7c), wh = toon(0xf7f5ef), aqua = toon(0x1fb4d8), navy = toon(0x1f3f86), hair = toon(0x23264a), tip = toon(0x3fd0ee), gold = toon(0xffc93c);
      basicBody(j, b, { torso: wh, hips: navy, skin: sk, arm: sk, fore: sk, hand: aqua, leg: navy, shin: sk, foot: sk, trim: aqua, sole: sk, buckle: aqua, shoulder: wh });
      // quimono sem mangas de gola cruzada, saia curta aberta dos lados, faixa e calça até o joelho
      add(j.sp, flat([[-0.06, 0.1], [0.06, 0.1], [0, -0.075]], 0.02, 0.004), sk, [0, 0.36, 0.098], [-0.16, 0, 0], 1, false); for (const s of S2) add(j.sp, G.box(0.034, 0.33, 0.014, 0.006), aqua, [s * 0.036, 0.29, 0.104 + (s > 0 ? 0.012 : 0)], [-0.12, s * 0.2, s * -0.3]);
      for (const s of S2) add(j.hips, flat([[-0.1, 0.02], [0.1, 0.02], [0.125, -0.2], [-0.125, -0.2]], 0.014, 0.005), wh, [0, 0.02, s * 0.108], [s * -0.16, 0, 0]); for (const s of S2) add(j.hips, flat([[-0.125, 0], [0.125, 0], [0.127, -0.028], [-0.127, -0.028]], 0.016, 0.005), aqua, [0, -0.152, s * 0.137], [s * -0.16, 0, 0]);
      belt(j, aqua, 0.126, 0.05, 0.86); cuff(j, 'l', aqua, -0.44, 0.077, 0.075, 0.022); wraps(j, wh, 0.043); for (const s of S2) for (const y of [-0.34, -0.38]) add(side(j, 'k', s), G.tor(0.056, 0.007), wh, [0, y, 0], [Math.PI / 2, 0, 0], 1, false);
      face(j.hd, sk, { jaw: 0.88, brow: hair, thick: 0.009, tilt: 0.2, smirk: 0.1 });
      // rabo de cavalo alto com pontas azuis e franja jogada de lado
      add(j.hd, G.ball(0.168, 26, 18), hair, [0, 0.2, -0.034], [0, 0, 0], [1, 1.02, 0.98]); add(j.hd, G.ball(0.1, 20, 14), hair, [-0.045, 0.272, 0.05], [0.1, -0.35, 0.55], [1.3, 0.6, 1]); add(j.hd, G.ball(0.075, 16, 12), hair, [0.09, 0.265, 0.045], [0.1, 0.4, -0.75], [1.15, 0.6, 1]); for (const s of S2) add(j.hd, horn([[s * 0.138, 0.24, 0.05], [s * 0.152, 0.16, 0.06], [s * 0.138, 0.06, 0.068]], 0.024), hair);
      const t = j.tail = new THREE.Group(); t.position.set(0, 0.345, -0.13); j.hd.add(t); add(t, G.tor(0.045, 0.022), aqua, [0, 0, 0], [0.9, 0, 0]); add(t, horn([[0, 0.01, 0], [0, 0.1, -0.09], [0, 0.03, -0.23], [0.01, -0.17, -0.28], [0, -0.36, -0.22]], 0.085, 12, 9), hair); add(t, horn([[0.005, -0.1, -0.29], [0.008, -0.25, -0.268], [0, -0.42, -0.2]], 0.066), tip);
      for (const s of S2) add(j.hd, G.ball(0.017), gold, [s * 0.155, 0.09, 0]);
      return { root, j };
    },
  },
  {
    id: 'dante', name: 'Dante', title: 'O boxeador da meia-noite', color: 0xa98cff, css: '#a487ff', scale: 1.03,
    speed: 5.4, power: 1.08, armor: 0.94, stats: [5, 3, 3],
    pName: 'Buraco Negro', uName: 'Queda das Luas', pDesc: 'Esfera lenta que suga quem está perto', uDesc: 'Pedaços da lua caem sobre o rival',
    line: 'Só luto depois que escurece.', lore: 'Invicto nas lutas clandestinas. Na noite em que a lua partiu, ele foi o único que não correu.',
    make() {
      const b = { leg: 0.47, torso: 0.47, arm: 0.31, shoulder: 0.215, waist: 0.15, hip: 0.095, armR: 0.06, legR: 0.082, fist: 1.7, foot: 1.2 };
      const { root, j } = skeleton(b), sk = toon(0xb87750), hood = toon(0x5a5f78), dk = toon(0x3d4157), blk = toon(0x25222e), vio = toon(0x7d5ae0), wh = toon(0xf2effa), hair = toon(0x1f1a1e);
      basicBody(j, b, { torso: hood, hips: vio, skin: sk, arm: sk, fore: sk, hand: vio, glove: 1, leg: sk, shin: sk, foot: blk, trim: wh, sole: wh, buckle: wh });
      // regata fina com capuz caído nas costas; calção leve
      add(j.sp, G.cap(0.005, 0.32), dk, [0, 0.24, 0.142], [-0.04, 0, 0], 1, false); for (const s of S2) { add(j.sp, G.cap(0.004, 0.08), wh, [s * 0.035, 0.36, 0.142], [0.05, 0, s * 0.05], 1, false); }
      add(j.hips, G.tor(0.158, 0.013), wh, [0, 0.05, 0], [Math.PI / 2, 0, 0], [1, 0.82, 1.2]); for (const s of S2) add(side(j, 'l', s), G.ball(0.1), vio, [0, -0.015, 0]); cuff(j, 'l', vio, -0.19, 0.096, 0.114, 0.32); cuff(j, 'l', wh, -0.343, 0.1145, 0.115, 0.016); cuff(j, 'k', blk, -0.36, 0.055, 0.054, 0.1); add(j.lL, flat(Array.from({ length: 13 }, (_, i) => { const a = -2.2 + i * 0.367; return [Math.sin(a) * 0.045, Math.cos(a) * 0.045]; }).concat(Array.from({ length: 9 }, (_, i) => { const a = 1.7 - i * 0.42; return [0.02 + Math.sin(a) * 0.034, Math.cos(a) * 0.034 - 0.006]; })), 0.01, 0.002), wh, [0.03, -0.24, 0.103], [-0.06, 0.28, 0], 1, false);
      face(j.hd, sk, { jaw: 1.05, brow: hair, thick: 0.013, tilt: 0.3, smirk: -0.05 });
      add(j.hd, G.ball(0.166, 28, 20), hair, [0, 0.196, -0.024], [0, 0, 0], [0.98, 1.02, 1]); add(j.hd, G.ball(0.115, 22, 16), hair, [0, 0.31, 0.02], [-0.1, 0, 0], [1.05, 0.5, 1.05]);
      add(j.sp, G.tor(0.1, 0.012), hood, [0, 0.455, 0.005], [Math.PI / 2 + 0.25, 0, 0], [1.05, 1, 1.6]); add(j.sp, G.ball(0.1, 22, 16), hood, [0, 0.385, -0.105], [0.35, 0, 0], [1.15, 0.85, 0.42]);
      return { root, j };
    },
  },
  {
    id: 'barao', name: 'Barão', title: 'O dono do que sobrou', color: 0xff4a2a, css: '#ff5a3a', scale: 1.34, boss: true,
    speed: 4.3, power: 1.14, armor: 0.84, stats: [5, 2, 5],
    pName: 'Punho de Magma', uName: 'Juízo Final', pDesc: 'Bolas de magma em arco', uDesc: 'Colunas de fogo abrem o chão inteiro',
    line: 'Este planeta me deve. Você também.', lore: 'Cavou até o coração de Cinzar atrás de riqueza e achou fogo. O planeta quebrou. Ele ficou mais forte.',
    make() {
      const b = { leg: 0.45, torso: 0.58, arm: 0.35, shoulder: 0.32, waist: 0.19, hip: 0.125, armR: 0.095, legR: 0.115, depth: 0.74, fist: 1.65, foot: 1.35, neck: -0.05 };
      const { root, j } = skeleton(b), sk = toon(0xc98a62), ln = toon(0x9c6444), red = toon(0x9c1b2a), dk = toon(0x6e1220), blk = toon(0x25212b), gry = toon(0x3b3644), hair = toon(0x1d1a22), slv = toon(0xd5d7e0), gold = toon(0xf5b62e), hot = glow(0xff7a24);
      basicBody(j, b, { torso: sk, hips: gry, skin: sk, arm: sk, fore: sk, hand: blk, leg: gry, shin: blk, foot: blk, trim: gold, sole: gold, buckle: gold, chest: sk });
      // peito aberto com a cicatriz de lava
      abs(j, ln, 0.13, 0.142); add(j.sp, flat([[-0.05, 0.13], [-0.02, 0.05], [-0.045, 0.03], [0.012, -0.05], [0.0, -0.075], [0.045, -0.15], [0.03, -0.06], [0.05, -0.045], [0.005, 0.035], [0.022, 0.055], [-0.025, 0.135]], 0.012, 0.004), hot, [0.0, 0.415, 0.215], [0.05, 0, 0], 1, false);
      // casaco sem mangas: duas abas na frente, gola alta e debrum dourado
      for (const s of S2) { add(j.sp, flat([[0, 0.2], [0.13, 0.2], [0.16, 0], [0.12, -0.36], [0.02, -0.36], [0.035, -0.05]], 0.03, 0.01), red, [s * 0.115, 0.33, 0.168], [-0.06, s * 0.5, 0], [s, 1, 1]); add(j.sp, flat([[0, 0.2], [0.026, 0.2], [0.061, -0.05], [0.046, -0.36], [0.02, -0.36], [0.035, -0.05]], 0.034, 0.01), gold, [s * 0.112, 0.33, 0.172], [-0.06, s * 0.5, 0], [s, 1, 1], false);
        add(side(j, 'a', s), G.ball(0.135, 20, 14), red, [s * 0.012, 0.025, 0], [0, 0, s * -0.25], [1.12, 0.85, 1.1]); add(side(j, 'a', s), G.tor(0.128, 0.013), gold, [s * 0.02, -0.02, 0], [Math.PI / 2, s * 0.25, 0], [1.05, 1, 1]); add(j.sp, flat([[0, 0], [0.13, -0.03], [0.17, 0.12], [0.03, 0.17]], 0.024, 0.01), red, [s * 0.06, 0.56, 0.06], [0.1, s * 1.05, 0], [s, 1, 1]);
        // braceletes de ferro com rachaduras acesas
        add(side(j, 'e', s), G.cyl(0.108, 0.088, 0.2, 14), blk, [0, -0.2, 0]); add(side(j, 'e', s), G.tor(0.108, 0.013), gold, [0, -0.1, 0], [Math.PI / 2, 0, 0]); for (const q of [0.4, 2.5, 4.6]) add(side(j, 'e', s), flat([[-0.012, 0.075], [0.014, 0.07], [0, 0.015], [0.02, -0.01], [0, -0.08], [-0.004, -0.015], [-0.022, 0.01]], 0.01, 0.003), hot, [Math.sin(q) * 0.1, -0.2, Math.cos(q) * 0.1], [0.1, q, 0], 1, false);
        add(side(j, 'k', s), G.cyl(0.108, 0.088, 0.2, 14), blk, [0, -0.26, 0]); add(side(j, 'k', s), G.tor(0.108, 0.013), gold, [0, -0.16, 0], [Math.PI / 2, 0, 0]); }
      add(j.sp, G.ball(0.2, 18, 12), red, [0, 0.5, -0.06], [0, 0, 0], [1.25, 0.55, 0.8]); add(j.sp, G.ball(0.2, 18, 12), red, [0, 0.33, -0.055], [0, 0, 0], [1.4, 1.5, 0.92]); add(j.hips, G.tor(0.2, 0.02), blk, [0, 0.05, 0], [Math.PI / 2, 0, 0], [1, 0.82, 1.5]);
      face(j.hd, sk, { jaw: 1.16, brow: hair, thick: 0.018, tilt: 0.42, smirk: -0.06, my: 0.062, mz: 0.158 });
      // cabelo preto penteado para trás com mechas grisalhas e cavanhaque
      add(j.hd, G.ball(0.17, 26, 18), hair, [0, 0.215, -0.04], [0, 0, 0], [1.02, 0.98, 1.04]); for (const x of [-0.055, 0.055]) add(j.hd, horn([[x * 0.8, 0.265, 0.11], [x, 0.335, 0.07], [x * 1.25, 0.355, -0.06], [x * 1.4, 0.24, -0.215]], 0.06), hair); for (const s of S2) { add(j.hd, horn([[s * 0.11, 0.24, 0.095], [s * 0.14, 0.295, 0.03], [s * 0.15, 0.27, -0.09], [s * 0.12, 0.17, -0.19]], 0.034), slv); add(j.hd, horn([[0, 0.098, 0.168], [s * 0.04, 0.094, 0.166], [s * 0.072, 0.05, 0.146]], 0.013), hair, [0, 0, 0], [0, 0, 0], 1, false); }
      add(j.hd, G.cone(0.05, 0.1, 9), hair, [0, -0.012, 0.122], [Math.PI - 0.2, 0, 0], [1.1, 1, 0.7]);
      cape(j, dk, 0.52, -0.238, 0.3, 1.02);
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
  roll: P({ sp: [1, 0, 0], hd: [0.5, 0, 0], aL: [-1.2, 0, 0.2], eL: -1.6, aR: [-1.2, 0, -0.2], eR: -1.6, lL: [-2, 0, 0.1], kL: 2.1, lR: [-2, 0, -0.1], kR: 2.1, y: -0.35 }),
  joelho: P({ y: -0.47, sp: [0.55, 0.1, 0], hd: [0.42, 0.1, 0], aL: [-0.75, 0, 0.12], eL: -0.3, aR: [-0.95, 0, -0.3], eR: -0.55, lL: [-1.45, 0, 0.16], kL: 1.62, lR: [0.18, 0, -0.12], kR: 1.72 }),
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
  k2: { dur: 0.6, hit: 0.25, dmg: 62, range: 2.15, lunge: 4, stun: 0.5, knock: 4, launch: 8.4, next: { punch: 'chase', kick: 'chase' }, heavy: 1, spin: 1, w: S({ y: -0.18, sp: [0.3, 0.6, 0], lL: [-0.6, 0, 0.1], kL: 1 }), s: S({ y: 0.1, sp: [-0.6, 0.2, 0], lR: [-1.95, 0, -0.15], kR: 0, lL: [0.25, 0, 0.1], kL: 0.1, aL: [0.4, 0, 1.2], eL: -0.3, aR: [0.4, 0, -1.2], eR: -0.3 }) },
  a1: { dur: 0.28, hit: 0.08, dmg: 20, range: 2.2, lunge: 4, stun: 0.4, knock: 1.6, air: 1, next: { punch: 'a2', kick: 'a2' }, w: S({ sp: [0.1, 0.5, 0], aL: [-0.3, 0, 0.3], eL: -2 }), s: S({ sp: [0.2, -0.55, 0], aL: [-1.7, 0, 0.05], eL: -0.02, lL: [-0.6, 0, 0.1], kL: 1.4, lR: [0.2, 0, -0.1], kR: 1 }) },
  a2: { dur: 0.28, hit: 0.08, dmg: 22, range: 2.2, lunge: 4, stun: 0.4, knock: 1.6, air: 1, next: { punch: 'a3', kick: 'a3' }, w: S({ sp: [0.1, -0.5, 0], aR: [0.2, 0, -0.3], eR: -2 }), s: S({ sp: [0.2, 0.8, 0], aR: [-1.75, 0, -0.02], eR: -0.02, lL: [-0.5, 0, 0.1], kL: 1.3, lR: [0.4, 0, -0.1], kR: 1.1 }) },
  a3: { dur: 0.42, hit: 0.15, dmg: 52, range: 2.3, lunge: 4, stun: 0.5, knock: 6, heavy: 1, spike: 1, air: 1, w: S({ sp: [-0.5, 0, 0], lR: [-2.4, 0, -0.1], kR: 0.4, aL: [-1.8, 0, 0.8], aR: [-1.8, 0, -0.8] }), s: S({ sp: [0.5, 0, 0], lR: [-0.7, 0, -0.1], kR: 0, lL: [0.3, 0, 0.1], kL: 1.4, aL: [0.5, 0, 0.8], aR: [0.5, 0, -0.8] }) },
  air: { dur: 0.45, hit: 0.12, dmg: 44, range: 2.1, lunge: 7, stun: 0.45, knock: 5, air: 1, w: S({ lR: [-1, 0, 0], kR: 1.8 }), s: S({ sp: [-0.3, 0, 0], lR: [-1.35, 0, 0], kR: 0, lL: [-0.6, 0, 0.1], kL: 1.8, aL: [0.5, 0, 0.7], aR: [0.5, 0, -0.7] }) },
};

// ---------------------------------------------------------------- malha única
const NJ = 48, vv = new THREE.Vector3(), nm = new THREE.Matrix3(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), eu = new THREE.Euler();
const VS = `attribute vec4 nb; attribute vec4 c; uniform vec4 J[${NJ * 3}]; uniform vec3 sol, luz, ceu, piso, pisca; varying mediump vec3 a, m, l; varying mediump float vl;
void main(){ int i=int(nb.w*127.+.5)*3; vec4 p=vec4(position,1.); vec3 w=vec3(dot(J[i],p),dot(J[i+1],p),dot(J[i+2],p)), n=normalize(vec3(dot(J[i].xyz,nb.xyz),dot(J[i+1].xyz,nb.xyz),dot(J[i+2].xyz,nb.xyz))+1e-5);
vec3 k=pow(c.rgb,vec3(2.2)); vl=dot(n,sol); vec3 vs=k*luz*c.a, vh=mix(k,k*mix(piso,ceu,n.y*.5+.5)+pisca,c.a), e=vec3(.4545); a=pow(vh+vs*.373,e); m=pow(vh+vs*.667,e); l=pow(vh+vs,e); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`;
// as três faixas de luz já chegam prontas de cada ponto do corpo: aqui só se escolhe qual usar
const FS = 'precision mediump float; varying mediump vec3 a, m, l; varying mediump float vl; void main(){ gl_FragColor=vec4(mix(mix(a,m,smoothstep(-.35,-.31,vl)),l,smoothstep(.31,.35,vl)),1.); }';
// sombra: a própria silhueta achatada no chão
const VSS = `attribute vec4 nb; uniform vec4 J[${NJ * 3}]; uniform vec3 sol; void main(){ int i=int(nb.w*127.+.5)*3; vec4 p=vec4(position,1.); vec3 w=vec3(dot(J[i],p),dot(J[i+1],p),dot(J[i+2],p)); w.xz-=sol.xz/sol.y*max(w.y,0.); w.y=.035; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`;
// luz do estúdio (retratos) e da arena, já divididas por pi
const lz = (c, k) => new THREE.Color(c).multiplyScalar(k / Math.PI), LUZ = { estudio: { sol: new THREE.Vector3(3, 4, 4).normalize(), luz: lz(0xffffff, 2.6), ceu: lz(0xffffff, 2), piso: lz(0x8a6a70, 2) }, arena: { sol: new THREE.Vector3(-9, 16, 7).normalize(), luz: lz(0xffe6c8, 2.7), ceu: lz(0xd4d6ec, 1.9), piso: lz(0xa8604a, 1.9) } }, LA = LUZ.arena;
export const luzDaArena = l => { LUZ.arena = l || LA; };

// segunda roupa de cada lutador, para quando os dois lados escolhem o mesmo: cor original -> cor nova
const TROCA = {
  zeca: { color: 0x35e0d0, css: '#2fd6c4', t: { 0xf7f4ea: 0x2c3a5e, 0xffc71f: 0x2fd6c4, 0x2f9e5a: 0x2fd6c4 } },
  maia: { color: 0xff5fa8, css: '#ff5fa8', t: { 0xf2711c: 0xd9388a, 0xffc62e: 0xf2ecff, 0x2b2733: 0x3a2050 } },
  tobias: { color: 0x5fa8ff, css: '#5fa8ff', t: { 0x2f8f55: 0x2f62b8, 0x6b5138: 0x454b58, 0xc4511f: 0xe0a93c } },
  marina: { color: 0xff7f6a, css: '#ff7f6a', t: { 0x1fb4d8: 0xf0523f, 0x1f3f86: 0x5a1c44, 0x23264a: 0x54221f, 0x3fd0ee: 0xffa07a } },
  dante: { color: 0x6fe08a, css: '#58d67c', t: { 0x7d5ae0: 0x27a758, 0x5a5f78: 0x8a8f96, 0x3d4157: 0x5e636a } },
  barao: { color: 0x4a9dff, css: '#4a8dff', hot: 0x35c8ff, t: { 0x9c1b2a: 0x24409c, 0x6e1220: 0x172a6b, 0xf5b62e: 0xd5d9e6, 0xff7a24: 0x35d8ff } },
};
export const variante = d => { const v = TROCA[d.id]; return v._ ||= { ...d, alt: v.t, art: d.id + '-b', color: v.color, css: v.css, hot: v.hot }; };

const made = {}, cru = {};
const geos = (P, N, C, I, body) => { const g = new THREE.BufferGeometry(), sh = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('nb', new THREE.BufferAttribute(N, 4, true)); g.setAttribute('c', new THREE.BufferAttribute(C, 4, true)); g.setIndex(new THREE.BufferAttribute(I, 1)); for (const k of ['position', 'nb']) sh.setAttribute(k, g.attributes[k]); sh.setIndex(g.index); sh.setDrawRange(0, body); return { g, sh }; };
// lê o lutador já montado (malha-*.js); a variante só troca as cores
function pronto(def) {
  const e = cru[def.id] ||= abre(def.id); if (!e) return null; const m = e.meta, ns = m.nos.map(([p, ...t]) => { const o = new THREE.Object3D(); o.position.fromArray(t, 0); o.quaternion.fromArray(t, 3); o.scale.fromArray(t, 7); if (p >= 0) o.pai = p; return o; }); ns.forEach(o => { if (o.pai !== undefined) { ns[o.pai].add(o); delete o.pai; } });
  return { root: ns[0], ...geos(e.P, e.N, def.alt ? e.D : e.C, e.I, m.body), jm: m.jm, fm: m.fm, tris: e.I.length / 3, n: ns.length, assado: 1 };
}
export const preparar = def => { build(def); }, montado = build;
// usado por tools/arte.mjs para gravar a malha
export function assa(def) {
  const a = build(def, true), b = build(variante(def), true), nos = []; a.root.traverse(o => nos.push(o)); const at = (o, k) => o.g.attributes[k].array;
  return empacota({ nos: nos.map(o => [nos.indexOf(o.parent), ...o.position.toArray(), ...o.quaternion.toArray(), ...o.scale.toArray()]), jm: a.jm, fm: a.fm, body: a.sh.drawRange.count }, { P: at(a, 'position'), N: at(a, 'nb'), C: at(a, 'c'), D: at(b, 'c'), I: a.g.index.array });
}
function build(def, novo) {
  const ch = def.art || def.id; if (!novo) { if (made[ch]) return made[ch]; const p = pronto(def); if (p) return made[ch] = p; } const { root, j } = def.make(), nodes = [], meshes = []; root.traverse(o => { if (o.isMesh) meshes.push(o); else nodes.push(o); }); if (nodes.length > NJ) throw new Error('juntas demais: ' + nodes.length);
  const P = [], N = [], C = [], I = [], col = new THREE.Color(), put = (g, m, bone, hex, lit, out) => {
    const a = g.attributes.position, q = g.attributes.normal, base = P.length / 3; nm.getNormalMatrix(m); col.set(hex).convertLinearToSRGB(); const flip = (m.determinant() < 0) !== !!out;
    for (let i = 0; i < a.count; i++) { vv.fromBufferAttribute(a, i); if (out) { const l = Math.hypot(q.getX(i), q.getY(i), q.getZ(i)) || 1; vv.x += q.getX(i) / l * out; vv.y += q.getY(i) / l * out; vv.z += q.getZ(i) / l * out; } vv.applyMatrix4(m); P.push(vv.x, vv.y, vv.z); vv.fromBufferAttribute(q, i).applyMatrix3(nm).normalize(); N.push(Math.round(vv.x * 127), Math.round(vv.y * 127), Math.round(vv.z * 127), bone); C.push(Math.round(col.r * 255), Math.round(col.g * 255), Math.round(col.b * 255), lit ? 255 : 0); }
    const ix = g.index ? g.index.array : Array.from({ length: a.count }, (_, i) => i); for (let i = 0; i < ix.length; i += 3) { const x = ix[i], y = ix[i + 1], z = ix[i + 2]; if (x === y || y === z || x === z) continue; flip ? I.push(base + y, base + x, base + z) : I.push(base + x, base + y, base + z); }
  };
  const slim = g => { const k = g.clone(); k.deleteAttribute('uv'); return mergeVertices(k, 1e-4); }, info = meshes.map(m => { m.updateMatrix(); return { m, g: slim(m.geometry), bone: nodes.indexOf(m.parent), face: !m.userData.line, fino: !m.userData.line ? 2 : /Torus|Box|Capsule|Cone/.test(m.geometry.type) ? 1 : 0 }; }).sort((a, b) => a.fino - b.fino);
  let body = 0; for (const e of info) { put(e.g, e.m.matrix, e.bone, def.alt?.[e.m.userData.mat.color] ?? e.m.userData.mat.color, e.m.userData.mat.lit); if (!e.fino) body = I.length; } // a sombra usa só as peças grandes
  for (const e of info) if (!e.face) put(slim(shell(e.m.geometry)), e.m.matrix, e.bone, 0x0d0f14, 0, 0.0135);
  const { g, sh } = geos(new Float32Array(P), new Int8Array(N), new Uint8Array(C), P.length / 3 > 65535 ? new Uint32Array(I) : new Uint16Array(I), body);
  const f = j.hd.userData.face, ix = o => nodes.indexOf(o), jm = Object.fromEntries(Object.entries(j).map(([k, o]) => [k, ix(o)])), fm = { ...f, eyes: f.eyes.map(E => Object.fromEntries(Object.entries(E).map(([k, o]) => [k, ix(o)]))), brows: f.brows.map(ix), mouths: Object.fromEntries(Object.entries(f.mouths).map(([k, o]) => [k, ix(o)])), drop: ix(f.drop) };
  for (const m of meshes) m.removeFromParent(); j.hd.userData = {}; const r = { root, g, sh, jm, fm, tris: I.length / 3, n: nodes.length }; return novo ? r : made[ch] = r;
}

export class Rig {
  constructor(def) {
    this.def = def; const B = this.B = build(def), L = [], J = new Float32Array(NJ * 12); this.root = B.root.clone(true); this.root.traverse(o => L.push(o)); this.L = L; this.J = J;
    this.j = {}; for (const k in B.jm) this.j[k] = L[B.jm[k]]; const F = B.fm, at = o => Object.fromEntries(Object.entries(o).map(([k, i]) => [k, L[i]])); this.face = { eyes: F.eyes.map(at), brows: F.brows.map(i => L[i]), mouths: at(F.mouths), drop: L[F.drop], tilt: F.tilt, by: 0, bt: 0 };
    const u = this.u = { J: { value: J }, pisca: { value: new THREE.Color(0) }, sol: { value: null }, luz: { value: null }, ceu: { value: null }, piso: { value: null } };
    this.mat = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: u }); const m = this.mesh = new THREE.Mesh(B.g, this.mat);
    const s = this.sh = new THREE.Mesh(B.sh, new THREE.ShaderMaterial({ vertexShader: VSS, fragmentShader: 'void main(){ gl_FragColor=vec4(.09,.02,.08,.5); }', uniforms: { J: u.J, sol: u.sol }, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, stencilWrite: true, stencilFunc: THREE.EqualStencilFunc, stencilRef: 0, stencilZPass: THREE.IncrementStencilOp })); s.visible = false; s.renderOrder = -1;
    for (const q of [m, s]) { q.frustumCulled = false; q.matrixAutoUpdate = false; q.onBeforeRender = (r, sc) => { const l = LUZ[sc.userData.luz || 'estudio']; u.sol.value = l.sol; u.luz.value = l.luz; u.ceu.value = l.ceu; u.piso.value = l.piso; if (q === m || r.info.render.frame !== this.fr) { this.fr = r.info.render.frame; this.fill(); } q.material.uniformsNeedUpdate = true; }; this.root.add(q); }
    this.root.scale.setScalar(def.scale); this.base = this.j.hips.position.y; this.cur = JSON.parse(JSON.stringify(stance)); this.t = Math.random() * 9; this.spin = 0; this.flip = 0; this.ct = 0; this.hy = this.base; this.gust = this.open = 0; this.leg = (this.base - 0.09) / 2;
  }
  fill() { const J = this.J, L = this.L; for (let i = 0, o = 0; i < this.B.n; i++, o += 12) { if (!L[i].visible) { J.fill(0, o, o + 12); continue; } const e = L[i].matrixWorld.elements; J[o] = e[0]; J[o + 1] = e[4]; J[o + 2] = e[8]; J[o + 3] = e[12]; J[o + 4] = e[1]; J[o + 5] = e[5]; J[o + 6] = e[9]; J[o + 7] = e[13]; J[o + 8] = e[2]; J[o + 9] = e[6]; J[o + 10] = e[10]; J[o + 11] = e[14]; } }
  dispose() { this.mat.dispose(); this.sh.material.dispose(); }
  setFlash(c, k) { this.u.pisca.value.setHex(c).multiplyScalar(k); }
  // troca o rosto; pisca quando está de olho aberto
  express(dt, name) {
    const f = this.face, [eye, mouth, by, bt] = MOODS[name] || MOODS.calm, k = 1 - Math.exp(-dt * 22); this.mood = MOODS[name] ? name : 'calm';
    for (const E of f.eyes) { for (const n in E) E[n].visible = n === eye; E.dot.scale.y = this.t % 3.1 < 0.11 ? 0.12 : 1; }
    for (const n in f.mouths) f.mouths[n].visible = n === mouth; if (mouth === 'shout') f.mouths.shout.scale.setScalar(1 + Math.sin(this.t * 34) * 0.05);
    f.by += (by - f.by) * k; f.bt += (bt - f.bt) * k; f.brows.forEach((b, i) => { b.position.y = 0.218 + f.by; b.rotation.z = Math.PI / 2 + S2[i] * (f.tilt + f.bt); });
    f.drop.visible = name === 'tired'; f.drop.position.y = 0.225 - (this.t * 0.9 % 1) * 0.07;
  }
  // move = {f, r}: velocidade para frente e para o lado, em -1..1
  update(dt, pose, rate = 13, move = null, mood = null) {
    this.t += dt; const t = this.t, j = this.j, c = this.cur, mv = move ? Math.min(1, Math.hypot(move.f, move.r)) : 0; if (pose !== this.last) { this.last = pose; this.ct = 0; } else this.ct += dt;
    let p = pose;
    if (mv > 0.1) {
      const w = t * (move.f > 0.45 ? 13 : 10.5), s = Math.sin(w), o = Math.cos(w), f = move.f, r = move.r;
      p = WALK; p.y = Math.abs(o) * 0.05 * mv; p.sp = [0.12 + 0.3 * f, s * 0.2 * mv, -r * 0.15]; p.lL = [-s * 0.95 * f - 0.15, 0, 0.08 + s * 0.45 * r]; p.kL = 0.35 + Math.max(0, o) * 1.25 * mv; p.lR = [s * 0.95 * f - 0.15, 0, -0.08 - s * 0.45 * r]; p.kR = 0.35 + Math.max(0, -o) * 1.25 * mv; p.aL = [-0.4 + s * 0.8 * f, 0, 0.25]; p.aR = [-0.4 - s * 0.8 * f, 0, -0.25]; rate = 20;
    } else if (pose === POSES.stance) p = this.idle(t);
    const k = 1 - Math.exp(-dt * rate), br = Math.sin(t * 2.6) * 0.02;
    for (const n in c) { const v = p[n]; if (v === undefined) continue; if (typeof v !== 'number') for (let i = 0; i < 3; i++) c[n][i] += (v[i] - c[n][i]) * k; else c[n] += (v - c[n]) * k; }
    // giro e cambalhota em volta do meio do corpo
    const roll = pose === POSES.roll ? Math.min(1, this.ct / 0.22) * Math.PI * 2 : 0, fl = this.flip + roll, B = j.body; B.quaternion.setFromEuler(eu.set(fl, this.spin, 0, 'YXZ')); if (fl) { const h = roll ? 0.55 : 1; vv.set(0, h, 0).applyQuaternion(B.quaternion); B.position.set(-vv.x, h - vv.y, -vv.z); } else B.position.set(0, 0, 0); B.quaternion.multiply(qb.setFromEuler(eu.set(c.b[0], c.b[1], c.b[2], 'XYZ')));
    // quadril na altura certa para o pé mais baixo encostar no chão
    const l = this.leg, R = (a, n) => { const q = Math.cos(a[0]) * Math.cos(a[2]) * l; return Math.max(q + Math.cos(a[0] + n) * l, q + 0.02); }, gy = 0.09 + Math.max(R(c.lL, c.kL), R(c.lR, c.kR)) + Math.max(0, c.y), fy = this.base + c.y, lie = Math.min(1, Math.abs(c.b[0])), want = this.air || roll ? fy : gy + (fy - gy) * lie; this.hy += (want - this.hy) * Math.min(1, dt * 30); j.hips.position.y = this.hy + br * 0.4;
    j.sp.rotation.set(c.sp[0] + br, c.sp[1], c.sp[2]); j.hd.rotation.set(c.hd[0] - br, c.hd[1], c.hd[2]);
    for (const s of ['L', 'R']) { const a = c['a' + s], g = c['l' + s]; j['a' + s].rotation.set(a[0], a[1], a[2]); j['e' + s].rotation.x = c['e' + s]; j['l' + s].rotation.set(g[0], g[1], g[2]); j['k' + s].rotation.x = c['k' + s]; j['f' + s].rotation.x = -(g[0] + c['k' + s]) * 0.65; }
    this.express(dt, mood || (pose === POSES.win ? 'win' : 'calm'));
    // detalhes vivos: capa e cabelo
    const go = mv || (pose === POSES.dash ? 1 : 0), cast = pose === POSES.castA || pose === POSES.castB || pose === POSES.rise2 || pose === POSES.slamA; this.gust += (go - this.gust) * Math.min(1, dt * 6); this.open += ((cast ? 1 : 0) - this.open) * Math.min(1, dt * 12);
    const w = Math.sin(t * 3.4), v = Math.sin(t * 3.4 - 1);
    if (j.cape) j.cape.rotation.set(0.1 + Math.max(0, c.lL[0], c.lR[0]) * 0.55 + this.gust * 0.55 + this.open * 0.5 - Math.min(0.3, c.sp[0]) * 0.4 + w * 0.04, 0, v * 0.03);
    if (j.tail) { const base = j.tail.userData.x ??= j.tail.rotation.x; j.tail.rotation.set(base + this.gust * 0.45 + w * 0.08, v * 0.22, 0); }
  }
  // guarda viva: cada um respira e balança do seu jeito
  idle(t) {
    const id = this.def.id, o = IDLE, s = Math.sin(t * (id === 'tobias' || id === 'barao' ? 2.6 : 5.2)), b = id === 'dante' ? 1.7 : 1, S0 = stance; o.y = id === 'dante' ? Math.max(0, s) * 0.03 : 0; o.sp = [S0.sp[0] + s * 0.03, S0.sp[1], S0.sp[2]]; o.hd = S0.hd; o.aL = [S0.aL[0] + s * 0.05 * b, 0, S0.aL[2]]; o.aR = [S0.aR[0] - s * 0.05 * b, 0, S0.aR[2]]; o.kL = S0.kL + s * 0.08 * b; o.kR = S0.kR + s * 0.08 * b; o.lL = [S0.lL[0] - s * 0.04 * b, 0, S0.lL[2]]; o.lR = [S0.lR[0] - s * 0.04 * b, 0, S0.lR[2]];
    if (id === 'zeca' && this.ct > 0.25) { const g = Math.sin(t * 3.1); o.sp = [0.22, 0.25 + g * 0.3, g * 0.1]; o.hd = [-0.12, -0.2 - g * 0.25, 0]; o.lL = [-0.42 + g * 0.22, 0, 0.14]; o.lR = [0.2 - g * 0.3, 0, -0.14]; o.kL = 0.55 - g * 0.15; o.kR = 0.55 + g * 0.2; } return o;
  }
}
const IDLE = JSON.parse(JSON.stringify(stance)), WALK = { ...JSON.parse(JSON.stringify(stance)), eL: -1.4, eR: -1.4 };
