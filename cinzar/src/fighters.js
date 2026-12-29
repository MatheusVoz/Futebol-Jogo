// Lutadores: um corpo só por lutador (malha com ossos), roupas recortadas, rosto desenhado e animação.
// Convenção: o modelo olha para +Z; o lado esquerdo dele fica em +X.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { Boneco, Pele, BONES, NB, BI, CLIPS, faceTexture, ss } from './corpo.js';

const grad = new THREE.DataTexture(new Uint8Array([120, 190, 255]), 3, 1, THREE.RedFormat);
grad.minFilter = grad.magFilter = THREE.NearestFilter; grad.needsUpdate = true;
const outline = new THREE.MeshBasicMaterial({ color: 0x140f16, side: THREE.BackSide });
outline.onBeforeCompile = s => { s.vertexShader = 'attribute vec3 sn;\n' + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + sn * 0.013;'); };

const S2 = [1, -1], geo = {
  ball: (r = 1, w = 24, h = 18) => new THREE.SphereGeometry(r, w, h), cyl: (a, b, h, n = 20) => new THREE.CylinderGeometry(a, b, h, n), cone: (r, h, n = 14) => new THREE.ConeGeometry(r, h, n), tor: (r, t, n = 28) => new THREE.TorusGeometry(r, t, 10, n),
  box: (x, y, z, a = 1, b = 1) => new THREE.BoxGeometry(x, y, z, a, b, 1), round: (x, y, z, r) => new RoundedBoxGeometry(x, y, z, 3, r),
  lathe: (p, n = 28) => new THREE.LatheGeometry(p.map(q => new THREE.Vector2(...q)), n),
  // perfil suave: pontos [raio, altura] ligados por curva
  blob: (p, n = 28) => new THREE.LatheGeometry(new THREE.SplineCurve(p.map(q => new THREE.Vector2(...q))).getPoints(26).map(v => (v.x = Math.max(0.0005, v.x), v)), n),
  tube: (pts, r0, r1 = 0.01) => { const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), n = 14, g = new THREE.TubeGeometry(c, n, 1, 10), p = g.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { const k = Math.floor(i / 11) / n, q = c.getPointAt(k), r = r0 + (r1 - r0) * k ** 1.5; v.fromBufferAttribute(p, i).sub(q).multiplyScalar(r).add(q); p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); return g; },
  // pedra facetada
  rock: (seed, d = 1) => { const g = new THREE.IcosahedronGeometry(1, d), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = 1 + 0.07 * Math.sin(x * 4 + seed) + 0.07 * Math.cos(z * 5 - y * 3 + seed); p.setXYZ(i, x * n, y * n, z * n); } g.computeVertexNormals(); return g; },
};
const flame = () => FL ||= geo.blob([[0.001, -0.75], [0.7, -0.45], [0.95, 0.05], [0.55, 0.75], [0.001, 1.5]], 12), fin = () => FN ||= (() => { const s = new THREE.Shape(); s.moveTo(-0.5, 0); s.quadraticCurveTo(-0.3, 0.8, -0.95, 1); s.quadraticCurveTo(0.35, 0.9, 0.5, 0); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5).rotateY(-Math.PI / 2); })(); let FL, FN;
const chest = (x, y) => ['hips', 'spine.003', ss(0.6, 0.9, y)];

// ---------------------------------------------------------------- corpo de boxeador
// membro com músculo: raio varia ao longo do comprimento
const limbGeo = (p, k, L) => geo.blob(p.map(([r, t]) => [r * k, t * L]), 14);
const PARM = [[0.001, -0.04], [0.076, -0.01], [0.086, 0.14], [0.082, 0.3], [0.058, 0.48], [0.071, 0.62], [0.066, 0.76], [0.047, 0.97], [0.001, 1]], LEG = [[0.001, 0], [0.062, 0.02], [0.062, 0.1], [0.092, 0.33], [0.077, 0.52], [0.1, 0.68], [0.122, 0.88], [0.115, 1], [0.001, 1.06]], BARE = [...LEG.slice(0, 6), [0.105, 0.78], [0.001, 0.84]], PANT = [[0.001, 0.05], [0.105, 0.07], [0.115, 0.2], [0.106, 0.45], [0.112, 0.65], [0.122, 0.88], [0.113, 1], [0.001, 1.06]];
const TOR = [[0.001, 0.68], [0.12, 0.7], [0.155, 0.8], [0.155, 0.9], [0.185, 1.04], [0.222, 1.18], [0.212, 1.28], [0.12, 1.345], [0.001, 1.36]], TORF = [[0.001, 0.68], [0.13, 0.7], [0.18, 0.79], [0.148, 0.93], [0.175, 1.05], [0.214, 1.17], [0.19, 1.27], [0.1, 1.34], [0.001, 1.36]];
const rad = (d, y) => { const p = d.tor; let i = 1; while (i < p.length - 1 && p[i][1] < y) i++; const [r0, y0] = p[i - 1], [r1, y1] = p[i], t = (y - y0) / (y1 - y0); return (r0 + (r1 - r0) * Math.max(0, Math.min(1, t))) * d.w; };
function boxer(skin, legs, { w = 1, leg = 1, arm = 1, hip = 0.74, sh = 0.225, fem = 0, tight = 0 }) {
  const d = new Boneco({ hip, chest: 1.12, neck: 1.36, sh: [fem ? 0.195 : sh, 1.255], arm: 0.5, lx: 0.105 * (0.45 + w * 0.55), r: 0.2 * w, hr: 0.22 }); d.w = w; d.tor = fem ? TORF : TOR; const { arm: L } = d.o, x0 = d.o.sh[0], pant = legs !== skin;
  for (const [s, g] of [['L', 1], ['R', -1]]) { const ex = x0 + L / 2, kn = hip * 0.55; d.add(limbGeo(PARM, arm, L + 0.02).rotateZ(-g * Math.PI / 2), skin, x => ['upper_arm.' + s, 'forearm.' + s, ss(ex - 0.08, ex + 0.08, Math.abs(x))], [g * x0, 1.255, 0]); d.add(geo.ball(1, 18, 14), skin, 'upper_arm.' + s, [g * (x0 + 0.005), 1.25, 0], [0, 0, 0], [0.09 * arm, 0.092 * arm, 0.09 * arm]); d.add(limbGeo(pant ? (tight ? LEG : PANT) : BARE, leg, hip), legs, (x, y) => ['shin.' + s, 'thigh.' + s, ss(kn - 0.09, kn + 0.09, y)], [g * d.o.lx, 0.03, 0]); }
  d.add(geo.blob(d.tor.map(([r, y]) => [r * w, y]), 26), skin, chestW, [0, 0, 0], [0, 0, 0], [1, 1, 0.76]); d.add(geo.blob([[0.001, hip - 0.1], [0.12 * w, hip - 0.07], [0.172 * w, hip + 0.01], [0.16 * w, hip + 0.1], [0.001, hip + 0.12]]), legs, 'hips', [0, 0, 0], [0, 0, 0], [1.06, 1, 0.86]); d.add(geo.cyl(0.062 * (0.5 + w * 0.5), 0.09 * w, 0.15), skin, 'neck', [0, 1.37, -0.005]); return d;
}
const chestW = (x, y) => ['hips', 'spine.003', ss(0.78, 1.02, y)];
const pecs = (d, c, w = 1) => { for (const s of S2) d.add(geo.ball(1, 18, 12), c, 'spine.003', [s * 0.09 * w, 1.185, 0.115 * w], [0.12, s * 0.25, s * 0.12], [0.098 * w, 0.068, 0.062 * w]); };
// roupa que abraça o tronco entre duas alturas
const shell = (d, c, y0, y1, k) => { const n = 9, p = []; for (let i = 0; i <= n; i++) { const y = y0 + (y1 - y0) * i / n; p.push([rad(d, y) / d.w * (k || 1) * (d.w > 1 ? 1.2 / k * 1.03 : d.w) + 0.008, y]); } d.add(geo.lathe([[0.001, y0], ...p, [0.001, y1]], 28), c, chestW, [0, 0, 0], [0, 0, 0], [1, 1, 0.77]); };
// casaco ou quimono aberto na frente: a abertura (em radianos) vai de "b" na cintura a "t" no ombro
const jacket = (d, c, trim, t, b, k = d.w) => { const y0 = d.o.hip + 0.06, y1 = 1.345, n = 12, m = 28, p = [], ix = [], at = (i, a) => { const v = i / n, y = y0 + (y1 - y0) * v, o = b + (t - b) * v ** 1.3, r = (rad(d, y) / d.w) * k + 0.014 + (1 - v) * 0.006 + Math.max(0, v - 0.7) * 0.05, f = o + (6.2832 - 2 * o) * a; return [Math.sin(f) * r, y, Math.cos(f) * r * 0.8 + 0.012]; };
  for (let i = 0; i <= n; i++) for (let a = 0; a <= m; a++) { p.push(...at(i, a / m)); if (i < n && a < m) { const q = i * (m + 1) + a; ix.push(q, q + 1, q + m + 2, q, q + m + 2, q + m + 1); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); d.add(g, c, chestW); for (const a of [0, 1]) d.add(geo.tube([0, 3, 6, 9, 12].map(i => { const q = at(i, a); q[2] += 0.004; return q; }), 0.021, 0.021), trim, chestW); };
const flap = (d, c, x, w, l, trim, g = 1) => { const y = d.o.hip + 0.09, z = g * (0.158 * d.w); d.add(geo.box(w, l, 0.016, 1, 4), c, 'hips', [x, y - l / 2, z + g * 0.012], [g * -0.1, 0, x * 1.2]); if (trim) d.add(geo.box(w + 0.014, 0.03, 0.022), trim, 'hips', [x, y - l * 0.985, z + g * 0.047], [g * -0.1, 0, 0]); };
const shorts = (d, c, trim, r, l, w) => { const { lx, hip } = d.o; for (const s of S2) { const b = s > 0 ? 'thigh.L' : 'thigh.R'; d.add(geo.lathe([[0.001, hip - l], [r * 1.06, hip - l], [r * 0.97, hip - 0.05], [r * 0.86, hip + 0.0], [r * 0.6, hip + 0.025], [0.001, hip + 0.03]], 20), c, b, [s * lx, 0, 0]); d.add(geo.cyl(r * 1.065, r * 1.075, 0.03, 20), trim, b, [s * lx, hip - l + 0.012, 0]); d.add(geo.box(0.014, l * 0.95, 0.05), trim, b, [s * (lx + r * 0.985), hip - l * 0.52, 0], [0, 0, s * 0.1]); } d.add(geo.blob([[0.001, hip - 0.1], [0.13 * w, hip - 0.07], [0.178 * w, hip + 0.01], [0.166 * w, hip + 0.11], [0.001, hip + 0.12]]), c, 'hips', [0, 0, 0], [0, 0, 0], [1.08, 1, 0.9]); };
// barra rasgada
const torn = (d, c, y, r) => { for (const s of S2) for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; d.add(geo.cone(0.05, 0.09, 5), c, s > 0 ? 'shin.L' : 'shin.R', [s * d.o.lx + Math.sin(a) * r, y - 0.035, Math.cos(a) * r], [Math.PI, 0, 0]); } };
const capsleeve = (d, c, trim, r) => { for (const s of S2) { const b = s > 0 ? 'upper_arm.L' : 'upper_arm.R', x = d.o.sh[0]; d.add(geo.ball(1, 18, 14), c, b, [s * x, 1.255, 0], [0, 0, 0], r); d.add(geo.cyl(r, r, 0.07), c, b, [s * (x + 0.03), 1.255, 0], [0, 0, Math.PI / 2]); d.add(geo.cyl(r * 1.05, r * 1.05, 0.022), trim, b, [s * (x + 0.07), 1.255, 0], [0, 0, Math.PI / 2]); } };
// luva de boxe: corpo cheio, polegar virado para o lutador e punho largo
let MT; const mitt = () => MT ||= (() => { const g = new THREE.SphereGeometry(1, 24, 18), p = g.attributes.position; for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const e = v => Math.sign(v) * Math.abs(v) ** 0.8; x = e(x); y = e(y) * (0.8 + 0.12 * x); z = e(z) * (0.88 + 0.1 * x); if (x > 0) y -= x * x * 0.3; p.setXYZ(i, x, y, z); } g.computeVertexNormals(); return g; })();
const gloves = (d, c, cuff, r = 0.132) => { const { sh, arm } = d.o; for (const s of S2) { const h = s > 0 ? 'hand.L' : 'hand.R', x = sh[0] + arm + r * 0.5, y = sh[1]; d.add(mitt(), c, h, [s * (x + r * 0.08), y, 0], [0, 0, 0], [s * r * 1.22, r, r]); d.add(geo.tube([[s * (x - r * 0.75), y - r * 0.38, r * 0.62], [s * (x - r * 0.1), y - r * 0.55, r * 0.95], [s * (x + r * 0.62), y - r * 0.6, r * 0.78]], r * 0.36, r * 0.33), c, h); d.add(geo.ball(1, 14, 12), c, h, [s * (x + r * 0.62), y - r * 0.6, r * 0.78], [0, 0, 0], r * 0.335); d.add(geo.cyl(r * 0.72, r * 0.8, r * 0.75, 20), c, h, [s * (x - r * 1.2), y, 0], [0, 0, s * Math.PI / 2]); d.add(geo.cyl(r * 0.84, r * 0.84, r * 0.26, 20), cuff, h, [s * (x - r * 1.42), y, 0], [0, 0, Math.PI / 2]); } };
// bota de boxe: cano alto, cadarço e sola
const boots = (d, c, sole, h = 0.3, lace, k = 1) => { const { lx } = d.o; for (const s of S2) { const f = s > 0 ? 'foot.L' : 'foot.R', n = s > 0 ? 'shin.L' : 'shin.R'; d.add(geo.lathe([[0.001, 0.06], [0.082 * k, 0.07], [0.09 * k, h * 0.45], [0.112 * k, h], [0.001, h]], 18), c, n, [s * lx, 0, 0]); if (h > 0.2) d.add(geo.cyl(0.117 * k, 0.115 * k, 0.032, 18), sole, n, [s * lx, h, 0]); d.add(geo.ball(1, 18, 12), c, f, [s * lx * 1.04, 0.075, 0.05], [0, s * 0.12, 0], [0.09 * k, 0.078, 0.155 * k]); d.add(geo.ball(1, 18, 12), sole, f, [s * lx * 1.04, 0.027, 0.05], [0, s * 0.12, 0], [0.097 * k, 0.03, 0.164 * k]); if (lace && h > 0.2) for (let i = 0; i < 3; i++) d.add(geo.box(0.06, 0.014, 0.02), lace, n, [s * lx, h * 0.42 + i * h * 0.17, (0.089 + i * 0.008) * k], [0.1, 0, 0]); } };
const tails = g => { const c = new THREE.CylinderGeometry(0.235, 0.4, 0.56, 24, 6, true, 0.95, 4.383), q = c.attributes.position; for (let i = 0; i < q.count; i++) q.setZ(i, q.getZ(i) * 0.82); c.computeVertexNormals(); if (g < 0) { const ix = c.index.array, n = c.attributes.normal; for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]]; for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i)); } return c; };
// contorno da cabeça em cada altura: largura e profundidade da frente (j = quanto o queixo afina)
const skull = (d, y) => { const w = d.hw, j = d.jaw, t = y > 1.47 ? (y - 1.47) / 0.27 : (1.47 - y) / 0.305, c = Math.sqrt(Math.max(0, 1 - Math.min(1, t) ** (y > 1.47 ? 2.2 : d.sq))); return y > 1.47 ? [w * c, 0.25 * c] : [w * c * (1 - j * t ** 1.6), 0.25 * c * (1 - 0.1 * t)]; };
const front = (d, x, y) => { const [a, b] = skull(d, y); return b * Math.max(0, 1 - Math.min(1, Math.abs(x) / Math.max(a, 0.001)) ** 2.5) ** 0.42; };
// nariz: cunha reta (w asas, l ponta para a frente)
const nose = (d, c, w = 0.045, l = 0.07, top = 1.455, tip = 1.362, wide = 0.4) => { const z = y => front(d, 0, y) - 0.012, Z = z(tip), P = [[0, top, z(top)], [-w * wide, top - 0.012, z(top) - 0.012], [w * wide, top - 0.012, z(top) - 0.012], [-w * 0.42, tip + 0.008, Z + l], [w * 0.42, tip + 0.008, Z + l], [-w, tip - 0.012, Z + 0.004], [w, tip - 0.012, Z + 0.004], [0, tip - 0.034, Z + 0.004], [0, tip - 0.018, Z + l * 0.8]], F = [0, 3, 4, 0, 1, 3, 0, 4, 2, 1, 5, 3, 2, 4, 6, 3, 8, 4, 3, 5, 8, 4, 8, 6, 5, 7, 8, 6, 8, 7], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P.flat(), 3)); g.setIndex(F); g.computeVertexNormals(); d.add(g, c, 'head'); };
const head = (d, c, w = 0.262, j = 0.34, sq = 4.6) => { d.sq = sq; d.hw = w; d.jaw = j; const n = 30, m = 22, p = [], ix = []; for (let i = 0; i <= m; i++) { const v = Math.cos(i / m * Math.PI), y = v > 0 ? 1.47 + 0.27 * v : 1.47 + 0.305 * v, [a, b] = skull(d, y); for (let k = 0; k <= n; k++) { const f = k / n * 6.2832, sx = Math.sin(f), cz = Math.cos(f), e = cz > 0 ? 0.84 : 1; p.push(Math.sign(sx) * Math.abs(sx) ** e * a, y, cz > 0 ? cz ** e * b : cz * Math.max(b, a * 0.98)); if (i < m && k < n) { const q = i * (n + 1) + k; ix.push(q, q + n + 1, q + 1, q + 1, q + n + 1, q + n + 2); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); const N = g.attributes.normal, u = new THREE.Vector3(); for (let i = 0; i < N.count; i++) { u.fromBufferAttribute(N, i); if (u.z > 0) u.set(u.x * 0.55, u.y * 0.35 + 0.25, u.z + 0.5).normalize(); N.setXYZ(i, u.x, u.y, u.z); } d.add(g, c, 'head'); for (const s of S2) d.add(geo.ball(1, 14, 10), c, 'head', [s * w * 0.99, 1.42, -0.015], [0, s * 0.3, s * -0.1], [0.034, 0.062, 0.045]); };
const face = (d, o) => { const k = d.k; d.facePatch('head', 0, (1.4 - 1.18) * k + 1.385, 0.46 * k, 0.46 * k, (X, Y) => { const x = X / k, y = (Y - 1.385) / k + 1.18; return k * Math.max(front(d, x, y), o.beard && o.my ? 0.09 + 0.19 * Math.sqrt(Math.max(0, 1 - (x / 0.235) ** 2 - ((y - 1.27) / 0.15) ** 2)) : 0); }); return { human: 1, ...o }; };
// cabeça menor: usa as mesmas medidas da cabeça grande e reduz tudo em volta do pescoço
const small = (d, f, k = 0.76) => { const add = d.add, y = v => (v - 1.18) * k + 1.385; d.add = (g, c, b, p = [0, 0, 0], r, s = 1) => add.call(d, g, c, b === 'neck' ? 'head' : b, [p[0] * k, y(p[1]), p[2] * k], r, Array.isArray(s) ? s.map(v => v * k) : s * k); f(); d.add = add; d.k = k; };
const W0 = '#ffffff', belt = (d, c, r, t = 0.03) => d.add(geo.tor(r, t), c, 'hips', [0, d.o.hip + 0.1, 0], [Math.PI / 2, 0, 0], [1.02, 0.84, 1.35]);
const cap = (d, c, e) => d.add(geo.ball(1, 26, 18), c, 'head', [0, 1.52, -0.05], [0, 0, 0], [d.hw + 0.022, 0.235 + e * 0.4, 0.262]);

export const MOODS = {
  calm: ['dot', 'smile', 0, 0], focus: ['dot', 'line', -0.006, 0.2], punch: ['dot', 'grit', -0.012, 0.28], roar: ['dot', 'shout', -0.01, 0.38], guard: ['shut', 'grit', -0.008, 0.2],
  hurt: ['shut', 'shout', 0.014, -0.75], fear: ['wide', 'shout', 0.034, -0.6], dizzy: ['shut', 'sad', 0.006, -0.6], tired: ['dot', 'ow', 0.012, -0.62], mock: ['dot', 'grin', 0.01, 0], win: ['glad', 'grin', 0.018, -0.2], ko: ['x', 'ow', 0.014, -0.6],
};

export const ROSTER = [
  {
    id: 'zeca', name: 'Zeca', title: 'A ginga elétrica', color: 0xffd21f, css: '#ffd21f', scale: 1,
    speed: 6.2, power: 1.08, armor: 0.94, stats: [3, 5, 4],
    pName: 'Cinco Raios', uName: 'Tempestade', pDesc: 'Cinco raios em leque na direção do rival', uDesc: 'O céu se enche de raios e todos caem no rival',
    line: 'Entra na roda, se tiver coragem.', lore: 'Mestre de capoeira mais novo de Cinzar. Joga descalço para sentir a terra, mesmo depois que ela rachou.',
    make() {
      // quimono amarelo sem manga, aberto no peito, faixa verde na testa
      const S = '#a5633a', H = '#2a1a1c', Y = '#ffc61f', D = '#e59a0c', G = '#17994f', W = '#f7f3ea', d = boxer(S, Y, { w: 1, leg: 1.18 }); pecs(d, S, 0.98); jacket(d, Y, D, 0.62, 0.05); belt(d, G, 0.18); flap(d, G, -0.05, 0.05, 0.24); flap(d, G, 0.02, 0.05, 0.2); torn(d, Y, 0.155, 0.118); gloves(d, G, W); boots(d, '#2b2430', W, 0.13);
      const t1 = d.bone('t1', 'head', [0.02, 1.62, -0.2]), t2 = d.bone('t2', t1, [0.03, 1.5, -0.4]);
      small(d, () => { head(d, S, 0.258, 0.3, 4.4); nose(d, S, 0.05, 0.07); d.add(geo.ball(1, 26, 18), H, 'head', [0, 1.62, -0.05], [0, 0, 0], [0.315, 0.23, 0.29]); for (let i = 0; i < 9; i++) { const a = -1.6 + i * 0.4; d.add(geo.ball(1, 12, 9), H, 'head', [Math.sin(a) * 0.24, 1.65 + Math.cos(a) * 0.17, 0.02], [0, 0, 0], 0.09); } d.add(geo.cyl(0.272, 0.277, 0.07, 32), G, 'head', [0, 1.565, 0.022], [0.1, 0, 0]); });
      for (const s of S2) d.add(geo.box(0.05, 0.34, 0.016, 1, 6), G, (x, y) => [t1, t2, ss(1.6, 1.42, y)], [0.02 + s * 0.04, 1.49, -0.3], [0.55, 0, s * 0.16]);
      return { d, face: face(d, { brow: H, eh: 23, pu: 10, bh: 14, extra: (x, t) => { x.save(); x.translate(-68, 150); x.rotate(-0.3); t.poly('#f3e3c8', -19, -8, 19, -8, 19, 8, -19, 8); t.path(3, '#c9a77c', -7, -7, -7, 7); t.path(3, '#c9a77c', 7, -7, 7, 7); x.restore(); } }) };
    },
  },
  {
    id: 'maia', name: 'Maia', title: 'Garra de onça', color: 0xff8f2e, css: '#ff8a2e', scale: 0.99,
    speed: 6.7, power: 1.05, armor: 0.95, stats: [4, 5, 3],
    pName: 'Bote da Onça', uName: 'Caçada', pDesc: 'Salta sobre o rival e rasga três vezes', uDesc: 'Some no rastro e ataca de todos os lados',
    line: 'Pisca. Eu espero.', lore: 'Aprendeu a lutar na mata, imitando a onça que rondava a casa. A mata queimou. Ela ainda ronda.',
    make() {
      // top laranja, cintura de fora, bermuda preta com faixa e trança comprida
      const S = '#d9935c', H = '#4a2418', O = '#ff7420', K = '#282433', W = '#f7f3ea', d = boxer(S, S, { w: 0.84, leg: 0.95, arm: 0.84, fem: 1 }); shell(d, O, 1.06, 1.33, 1.05); d.add(geo.tor(0.163, 0.02), W, 'spine.003', [0, 1.065, 0.005], [Math.PI / 2, 0, 0], [1, 0.76, 1]); shorts(d, K, O, 0.13, 0.27, 1.02); belt(d, O, 0.158); gloves(d, O, W, 0.118); boots(d, K, O, 0.3, W);
      const t1 = d.bone('t1', 'head', [0, 1.6, -0.2]), t2 = d.bone('t2', t1, [0, 1.38, -0.3]);
      small(d, () => { head(d, S, 0.25, 0.48, 3.4); nose(d, S, 0.034, 0.055); cap(d, H, 0.05); for (const s of S2) d.add(geo.blob([[0.001, -1], [0.8, -0.5], [1, 0.3], [0.001, 1]], 14), H, 'head', [s * 0.245, 1.46, 0.09], [0.1, 0, s * 0.08], [0.045, 0.17, 0.07]); d.add(geo.ball(), H, 'head', [-0.09, 1.67, 0.17], [0.2, -0.3, 0.45], [0.19, 0.075, 0.1]); d.add(geo.ball(), H, 'head', [0.13, 1.68, 0.15], [0.2, 0.3, -0.5], [0.15, 0.07, 0.1]); });
      for (let i = 0; i < 7; i++) d.add(geo.ball(1, 14, 10), H, i < 3 ? t1 : t2, [0, 1.58 - i * 0.075, -0.24 - Math.sin(i / 6 * 2.4) * 0.1], [0, 0, 0], [0.062 - i * 0.003, 0.052, 0.062 - i * 0.003]); d.add(geo.tor(0.036, 0.02, 14), O, t2, [0, 1.09, -0.3], [Math.PI / 2, 0, 0]); d.add(geo.cone(0.045, 0.1, 10), H, t2, [0, 1.03, -0.295], [Math.PI, 0, 0]);
      return { d, face: face(d, { brow: H, ew: 25, eh: 24, sl: 12, wing: 9, bh: 8, bl: 30, pu: 10, mw: 24, lip: '#a8382f' }) };
    },
  },
  {
    id: 'tobias', name: 'Tobias', title: 'O estivador de pedra', color: 0x5fd08c, css: '#58c983', scale: 1.1,
    speed: 5, power: 1.22, armor: 0.78, stats: [5, 2, 5],
    pName: 'Tremor', uName: 'Terremoto', pDesc: 'Soca o chão: a onda corre pela arena', uDesc: 'Quatro ondas gigantes, uma maior que a outra',
    line: 'Fica em pé se conseguir.', lore: 'Carregava navio nas costas quando ainda havia porto. Hoje carrega a cidade inteira na memória.',
    make() {
      // grandão: macacão verde de luta livre, barba e moicano laranja
      const S = '#f2b58c', B = '#e8622a', G = '#229a50', K = '#33272c', Y = '#ffcf3e', d = boxer(S, S, { w: 1.38, leg: 1.4, arm: 1.42, hip: 0.68, sh: 0.33 }); pecs(d, S, 1.36); jacket(d, G, Y, 0.95, 0.0, 1.38); shorts(d, G, Y, 0.18, 0.2, 1.4); belt(d, K, 0.25, 0.045); d.add(geo.round(0.17, 0.12, 0.05, 0.03), Y, 'hips', [0, d.o.hip + 0.1, 0.25]); gloves(d, '#8a4a24', Y, 0.17); boots(d, K, Y, 0.3, '#ffffff', 1.3);
      small(d, () => { head(d, S, 0.272, 0.12, 5); nose(d, S, 0.075, 0.1, 1.45, 1.375, 0.5); for (let i = 0; i < 5; i++) { const a = -0.45 + i * 0.42; d.add(flame(), B, 'head', [0, 1.45 + Math.cos(a) * 0.27, 0.01 - Math.sin(a) * 0.27], [-a, 0, 0], [0.06, 0.12, 0.08]); } d.add(geo.ball(1, 20, 14), B, 'head', [0, 1.27, 0.09], [0, 0, 0], [0.235, 0.15, 0.19]); for (const s of S2) d.add(geo.ball(1, 14, 10), B, 'head', [s * 0.075, 1.322, 0.262], [0, 0, s * -0.32], [0.092, 0.034, 0.045]); }, 0.8);
      return { d, face: face(d, { brow: B, beard: 1, my: 211, gap: 38, ey: 97, ew: 19, eh: 19, sl: 1, pu: 7, bh: 22, bl: 36, by0: 0 }) };
    },
  },
  {
    id: 'marina', name: 'Marina', title: 'A maré no tatame', color: 0x3fbcff, css: '#3fb0ff', scale: 1,
    speed: 5.8, power: 1.04, armor: 0.96, stats: [4, 4, 3],
    pName: 'Quebra-Mar', uName: 'Redemoinho', pDesc: 'Uma onda alta que empurra tudo', uDesc: 'Redemoinho que persegue e prende o rival',
    line: 'Respira. Agora cai.', lore: 'Campeã de judô, filha de pescador. Dizem que o último mar de Cinzar foi embora dentro dela.',
    make() {
      // túnica azul de artes marciais com abas e detalhes brancos, calça branca
      const S = '#f3c39c', H = '#1f3f9e', B = '#1f86ea', D = '#0f55ad', W = '#f7f3ea', Y = '#ffcf3e', d = boxer(S, W, { w: 0.86, leg: 1.0, arm: 0.84, fem: 1, tight: 1 }); shell(d, W, 0.8, 1.3, 1.0); jacket(d, B, D, 0.5, 0.0, 0.9); capsleeve(d, B, W, 0.092);
      belt(d, Y, 0.165); flap(d, B, 0, 0.19, 0.36, W); flap(d, B, 0, 0.19, 0.34, W, -1); gloves(d, W, B, 0.118); boots(d, D, W, 0.3);
      small(d, () => { head(d, S, 0.25, 0.5, 3.2); nose(d, S, 0.03, 0.05); cap(d, H, 0.055); for (const s of S2) d.add(geo.blob([[0.001, -1], [0.75, -0.85], [1, -0.2], [0.8, 0.7], [0.001, 1]], 16), H, 'head', [s * 0.24, 1.44, 0.0], [0, 0, s * -0.06], [0.075, 0.24, 0.16]); d.add(geo.ball(1, 20, 14), H, 'head', [0, 1.4, -0.13], [0, 0, 0], [0.25, 0.2, 0.15]); for (const [x, z, w, c] of [[-0.17, 0.17, 0.085, H], [-0.06, 0.225, 0.1, H], [0.07, 0.225, 0.1, H], [0.18, 0.165, 0.075, '#54d6ff']]) d.add(geo.ball(1, 16, 12), c, 'head', [x, 1.645, z], [0.45, x * 2.2, x * -0.6], [w, 0.1, 0.05]); });
      return { d, face: face(d, { brow: H, ew: 25, eh: 25, sl: 7, half: 0.25, wing: 7, bh: 7, bl: 29, pu: 10, mw: 20, lip: '#c8434f', extra: (x, t) => { x.fillStyle = t.K; x.beginPath(); x.arc(-t.gap - 14, 168, 4, 0, 7); x.fill(); } }) };
    },
  },
  {
    id: 'dante', name: 'Dante', title: 'O boxeador da meia-noite', color: 0xa98cff, css: '#a487ff', scale: 1.03,
    speed: 5.4, power: 1.08, armor: 0.94, stats: [5, 3, 3],
    pName: 'Buraco Negro', uName: 'Queda das Luas', pDesc: 'Esfera lenta que suga quem está perto', uDesc: 'Pedaços da lua caem sobre o rival',
    line: 'Só luto depois que escurece.', lore: 'Invicto nas lutas clandestinas. Na noite em que a lua partiu, ele foi o único que não correu.',
    make() {
      // campeão: calção roxo, cinturão dourado e toalha no pescoço
      const S = '#7d4a30', H = '#1d1518', V = '#7a48e6', R = '#e8372c', W = '#f7f3ea', Y = '#ffcf3e', d = boxer(S, S, { w: 1.1, leg: 1.02, arm: 1.1 }); pecs(d, S, 1.1); shorts(d, V, W, 0.155, 0.32, 1.12); belt(d, W, 0.2, 0.04); d.add(geo.round(0.2, 0.13, 0.05, 0.03), Y, 'hips', [0, d.o.hip + 0.1, 0.2]); for (const s of S2) d.add(geo.round(0.07, 0.085, 0.04, 0.02), Y, 'hips', [s * 0.15, d.o.hip + 0.1, 0.165], [0, s * 0.6, 0]);
      for (const s of S2) d.add(geo.tube([[s * 0.015, 1.345, -0.13], [s * 0.115, 1.39, -0.02], [s * 0.13, 1.3, 0.17], [s * 0.14, 1.02, 0.2]], 0.042, 0.042), W, 'spine.003'); gloves(d, R, W, 0.142); boots(d, V, W, 0.36, W);
      small(d, () => { head(d, S, 0.265, 0.18, 5.4); nose(d, S, 0.068, 0.062, 1.445, 1.362, 0.45); d.add(geo.ball(1, 24, 16), H, 'head', [0, 1.51, -0.06], [0, 0, 0], [0.283, 0.25, 0.262]); d.add(geo.round(0.45, 0.2, 0.43, 0.07), H, 'head', [0, 1.715, -0.03], [-0.06, 0, 0]); });
      return { d, face: face(d, { brow: H, ew: 25, eh: 22, sl: 2, half: 0.35, pu: 9, bh: 15, bl: 33, mw: 33, shade: 'rgba(30,8,10,.34)', extra: (x, t) => { t.poly(t.K, -17, 214, 17, 212, 12, 238, -10, 239); t.path(5, '#b98463', -t.gap - 20, 66, -t.gap - 10, 92); } }) };
    },
  },
  {
    id: 'barao', name: 'Barão', title: 'O dono do que sobrou', color: 0xff4a2a, css: '#ff5a3a', scale: 1.34, boss: true,
    speed: 4.3, power: 1.14, armor: 0.84, stats: [5, 2, 5],
    pName: 'Punho de Magma', uName: 'Juízo Final', pDesc: 'Bolas de magma em arco', uDesc: 'Colunas de fogo abrem o chão inteiro',
    line: 'Este planeta me deve. Você também.', lore: 'Cavou até o coração de Cinzar atrás de riqueza e achou fogo. O planeta quebrou. Ele ficou mais forte.',
    make() {
      // chefe: casaco militar vermelho sem manga, ombreiras e botões dourados
      const S = '#e8a987', H = '#f3f0f2', R = '#c9222b', D = '#7f1420', K = '#25212c', Y = '#ffc93c', d = boxer(S, K, { w: 1.2, leg: 1.2, arm: 1.22, sh: 0.29, tight: 1 }); shell(d, K, 0.8, 1.35, 1.2); jacket(d, R, Y, 0.55, 0.32, 1.27); for (const s of S2) { for (let i = 0; i < 3; i++) d.add(geo.ball(0.018, 10, 8), Y, chest, [s * (0.155 - i * 0.012), 1.18 - i * 0.1, 0.17 - i * 0.012]); const u = s > 0 ? 'upper_arm.L' : 'upper_arm.R'; d.add(geo.ball(1, 20, 12), Y, u, [s * (d.o.sh[0] + 0.02), d.o.sh[1] + 0.035, 0], [0, 0, s * -0.35], [0.135, 0.085, 0.125]); }
      belt(d, K, 0.225, 0.042); d.add(geo.round(0.15, 0.11, 0.05, 0.03), Y, 'hips', [0, d.o.hip + 0.1, 0.215]); const c1 = d.bone('c1', 'hips', [0, 0.85, -0.1]), c2 = d.bone('c2', c1, [0, 0.6, -0.16]); d.add(tails(1), R, (x, y) => [c1, c2, ss(0.75, 0.45, y)], [0, 0.58, 0]); d.add(tails(-1), D, (x, y) => [c1, c2, ss(0.75, 0.45, y)], [0, 0.58, 0]); gloves(d, K, Y, 0.155); boots(d, K, Y, 0.32, Y, 1.12);
      small(d, () => { head(d, S, 0.262, 0.26, 4.8); nose(d, S, 0.046, 0.1, 1.475, 1.37); cap(d, H, 0.06); d.add(geo.blob([[0.001, -1], [0.75, -0.7], [1, 0], [0.7, 0.7], [0.001, 1]], 18), H, 'head', [0, 1.71, 0.06], [1.2, 0, 0], [0.23, 0.26, 0.11]); for (const s of S2) { d.add(geo.ball(1, 14, 10), H, 'head', [s * 0.26, 1.4, 0.04], [0, 0, 0], [0.045, 0.13, 0.08]); d.add(geo.tube([[0, 1.345, 0.29], [s * 0.09, 1.365, 0.29], [s * 0.18, 1.32, 0.26], [s * 0.28, 1.4, 0.2]], 0.045, 0.008), H, 'head'); } });
      return { d, face: face(d, { brow: '#ffffff', beard: 1, my: 208, gap: 39, ew: 24, eh: 17, sl: 6, half: 0.15, bags: 1, pu: 7, bh: 17, bl: 36, shade: 'rgba(120,40,40,.32)', extra: (x, t) => { t.path(6, '#c4604f', t.gap + 6, 72, t.gap + 16, 146); for (const s of [-1, 1]) t.path(4, t.shade, s * 62, 128, s * 50, 142); } }) };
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
  fly: P({ b: [-0.95, 0, 0], sp: [0.3, 0, 0], hd: [0.3, 0, 0], aL: [-1.4, 0, 0.7], eL: -0.3, aR: [-1.2, 0, -0.8], eR: -0.3, lL: [-0.7, 0, 0.2], kL: 0.4, lR: [-0.3, 0, -0.2], kR: 0.7 }),
  down: P({ b: [-1.55, 0, 0], y: -0.82, aL: [0, 0, 1.2], eL: -0.3, aR: [0, 0, -1.3], eR: -0.4, lL: [-0.15, 0, 0.25], kL: 0.25, lR: [0, 0, -0.2], kR: 0.05 }),
  rise: P({ y: -0.42, sp: [0.7, 0, 0], aL: [-0.7, 0, 0.3], eL: -0.3, aR: [-0.5, 0, -0.3], eR: -0.9, lL: [-1.5, 0, 0.1], kL: 1.9, lR: [0.1, 0, -0.1], kR: 1.5 }),
  dash: S({ y: -0.2, sp: [0.65, 0, 0], hd: [-0.45, 0, 0], aL: [0.8, 0, 0.35], eL: -0.4, aR: [0.8, 0, -0.35], eR: -0.4, lL: [-1.1, 0, 0.1], kL: 1.2, lR: [0.7, 0, -0.1], kR: 0.6 }),
  roll: { clip: 'Roll', from: 0.2, sp1: 3.2 },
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

// ---------------------------------------------------------------- animação
// Cada osso guarda a rotação no espaço do corpo em relação ao repouso (braços abertos).
const NQ = (NB + 4) * 4, qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), qc = new THREE.Quaternion(), eu = new THREE.Euler();
const ARM = { L: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -Math.PI / 2)), R: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, Math.PI / 2)) };
const E3 = (q, a) => q.setFromEuler(eu.set(a[0], a[1], a[2], 'XYZ')), RX = (q, a) => q.setFromEuler(eu.set(a, 0, 0));
const made = {};
function build(def) {
  if (made[def.id]) return made[def.id]; const { d, face } = def.make(), patch = d.patch, g = d.build(), tex = faceTexture(face, MOODS);
  const par = [...BONES.map(b => b[1]), ...d.extra.map(e => e[1])], rest = [...d.rest, ...d.extra.map(e => e[2])], order = []; const seen = new Set(), go = i => { if (seen.has(i)) return; if (par[i] >= 0) go(par[i]); seen.add(i); order.push(i); }; par.forEach((_, i) => go(i));
  return made[def.id] = { g, patch, tex, par, rest, order, extra: d.extra, sole: d.sole };
}

export class Rig {
  constructor(def) {
    this.def = def; const B = this.B = build(def), n = B.par.length; this.root = new THREE.Group(); this.root.scale.setScalar(def.scale); this.n = n; this.sk = new Pele(n);
    this.mat = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: grad }); const map = B.tex.t.clone(); map.repeat.set(0.25, 0.25); this.map = map; this.fm = new THREE.MeshBasicMaterial({ map, transparent: true, polygonOffset: true, polygonOffsetFactor: -2 });
    this.meshes = [[B.g, this.mat], [B.patch, this.fm], [B.g, outline]].map(([g, m]) => { const s = new THREE.SkinnedMesh(g, m); s.bindMode = THREE.DetachedBindMode; s.bind(this.sk, new THREE.Matrix4()); s.frustumCulled = false; this.root.add(s); return s; }); this.meshes[0].castShadow = true;
    this.j = {}; for (const [k, b] of [['hd', 'head'], ['hL', 'hand.L'], ['hR', 'hand.R'], ['fL', 'toe.L'], ['fR', 'toe.R']]) { const o = new THREE.Object3D(); o.userData.b = BI[b]; this.root.add(o); this.j[k] = o; }
    this.q = new Float32Array(NQ); this.tq = new Float32Array(NQ); for (let i = 0; i < NQ; i += 4) this.q[i + 3] = this.tq[i + 3] = 1; this.pos = new Float32Array(n * 3); this.t = Math.random() * 9; this.spin = 0; this.flip = 0; this.hy = 0; this.open = 0; this.gust = 0; this.ct = 0; this.fr = 0; this.lift = 0;
  }
  setFlash(c, k) { this.mat.emissive.setHex(c).multiplyScalar(k);  }
  express(dt, name) { this.mood = MOODS[name] ? name : 'calm'; const e = MOODS[this.mood][0], i = this.B.tex.idx[(e === 'dot') && this.t % 3.1 < 0.11 ? 'blink' : this.mood]; if (i !== this.fi) { this.fi = i; this.map.offset.set(i % 4 / 4, 0.75 - (i / 4 | 0) / 4); } }
  // quadro de uma animação gravada, em segundos
  clip(name, s, loop) { const c = CLIPS[name], x = (loop ? s / c.dur % 1 : Math.min(0.9999, Math.max(0, s / c.dur))) * (c.n - 1), i = x | 0, u = x - i, a = i * NB * 4, b = a + NB * 4, T = this.tq; for (let k = 0; k < NB * 4; k += 4) { const d = c.q[a + k] * c.q[b + k] + c.q[a + k + 1] * c.q[b + k + 1] + c.q[a + k + 2] * c.q[b + k + 2] + c.q[a + k + 3] * c.q[b + k + 3] < 0 ? -1 : 1; for (let e = 0; e < 4; e++) T[k + e] = c.q[a + k + e] * (1 - u) + c.q[b + k + e] * u * d; } }
  // pose escrita à mão: ângulos por junta
  pose(p) {
    const T = this.tq, w = (n, q) => q.toArray(T, BI[n] * 4), B = E3(new THREE.Quaternion(), p.b), sp = E3(qc, p.sp); w('root', B); w('hips', B);
    const s3 = B.clone().multiply(sp); w('spine.001', B.clone().slerp(s3, 0.4)); w('spine.002', B.clone().slerp(s3, 0.75)); w('spine.003', s3); const hd = s3.clone().multiply(E3(qa, p.hd)); w('neck', s3.clone().slerp(hd, 0.5)); w('head', hd);
    for (const s of ['L', 'R']) {
      const up = s3.clone().multiply(E3(qa, p['a' + s])), fo = up.clone().multiply(RX(qa, p['e' + s])), g = s === 'L' ? 1 : -1, sh = s3.clone().multiply(E3(qa, [0, 0, g * Math.max(0, Math.abs(p['a' + s][0]) - 1.3) * 0.22])); w('shoulder.' + s, sh); up.multiply(ARM[s]); fo.multiply(ARM[s]); w('upper_arm.' + s, up); w('forearm.' + s, fo); w('hand.' + s, fo);
      const th = B.clone().multiply(E3(qa, p['l' + s])), kn = th.clone().multiply(RX(qa, p['k' + s])), ft = p.pt ? kn.clone().multiply(RX(qa, p.pt)) : B.clone().multiply(E3(qa, [0, p['l' + s][1] + (p['l' + s][2] || 0) * 1.6, 0])).slerp(kn, 0.3); w('thigh.' + s, th); w('shin.' + s, kn); w('foot.' + s, ft); w('toe.' + s, ft);
    }
  }
  // move = {f, r}: velocidade para frente e para o lado, em -1..1
  update(dt, pose, rate = 13, move = null, mood = null) {
    this.t += dt; const t = this.t, id = this.def.id; let clip = null, auto = true, p = pose; const mv = move ? Math.hypot(move.f, move.r) : 0; if (pose !== this.last) { this.last = pose; this.ct = 0; } else this.ct += dt;
    if (mv > 0.1) {
      if (move.f > 0.45) { this.clip('Sprint_Loop', t * (0.85 + 0.25 * mv), true); clip = 1; rate = 18; }
      else { const w = t * 11, s = Math.sin(w), o = Math.cos(w), f = move.f, r = move.r, m = Math.min(1, mv); p = S({ ...(this.def.guard || {}), sp: [0.16 + 0.15 * f, 0.2 + s * 0.12 * m, -r * 0.16], lL: [-s * 0.75 * f - 0.25, 0, 0.12 + s * 0.42 * r], kL: 0.45 + Math.max(0, o) * 0.9 * m, lR: [s * 0.75 * f - 0.15, 0, -0.12 - s * 0.42 * r], kR: 0.45 + Math.max(0, -o) * 0.9 * m }); rate = 20; }
    } else if (pose.clip) { this.clip(pose.clip, (pose.from || 0) + this.ct * (pose.sp1 || 1), pose.loop); clip = 1; }
    if (!clip) {
      if (p === POSES.stance) p = this.idle(t); this.pose(p); }
    const T = this.tq, Q = this.q, k = 1 - Math.exp(-dt * rate), n = this.n, P = this.pos, { par, rest, order } = this.B;
    // capa e trança: puxadas pelo movimento
    const cast = pose === POSES.castA || pose === POSES.castB || pose === POSES.rise2 || pose === POSES.slamA; this.gust += ((mv > 0.1 ? move.f * 0.9 : pose === POSES.dash ? 1 : cast ? 0.7 : 0) - this.gust) * Math.min(1, dt * 6);
    for (let i = NB; i < n; i++) { const e = this.B.extra[i - NB], d = i - NB; qa.fromArray(Q, par[i] * 4); if (d === 0) qa.slerp(qb.identity(), 0.7); qa.multiply(RX(qb, (d === 0 ? 0.16 : 0.05) + this.gust * (d === 0 ? 0.75 : 0.25) + Math.sin(t * 3.4 - d * 0.9) * 0.07)); qb.setFromEuler(eu.set(0, 0, Math.sin(t * 2.3 - d) * 0.06)); qa.multiply(qb).toArray(T, i * 4); }
    for (let i = 0; i < n * 4; i += 4) { const d = Q[i] * T[i] + Q[i + 1] * T[i + 1] + Q[i + 2] * T[i + 2] + Q[i + 3] * T[i + 3] < 0 ? -1 : 1; let a = Q[i] + (T[i] * d - Q[i]) * k, b = Q[i + 1] + (T[i + 1] * d - Q[i + 1]) * k, c = Q[i + 2] + (T[i + 2] * d - Q[i + 2]) * k, w = Q[i + 3] + (T[i + 3] * d - Q[i + 3]) * k; const l = 1 / Math.sqrt(a * a + b * b + c * c + w * w || 1); Q[i] = a * l; Q[i + 1] = b * l; Q[i + 2] = c * l; Q[i + 3] = w * l; }
    // posições: do quadril para fora
    let low = 9; const rot = (q, o, x, y, z, out, w) => { const a = Q[q], b = Q[q + 1], c = Q[q + 2], d = Q[q + 3], u = 2 * (b * z - c * y), v = 2 * (c * x - a * z), s = 2 * (a * y - b * x); out[w] = o[0] + x + d * u + b * s - c * v; out[w + 1] = o[1] + y + d * v + c * u - a * s; out[w + 2] = o[2] + z + d * s + a * v - b * u; }, o3 = [0, 0, 0], hb = BI.hips;
    for (const i of order) { const a = par[i]; if (i === hb || a < 0 || (a === BI.root)) { P[i * 3] = 0; P[i * 3 + 1] = i === BI.root ? 0 : rest[i][1]; P[i * 3 + 2] = i === BI.root ? 0 : rest[i][2]; continue; } o3[0] = P[a * 3]; o3[1] = P[a * 3 + 1]; o3[2] = P[a * 3 + 2]; rot(a * 4, o3, rest[i][0] - rest[a][0], rest[i][1] - rest[a][1], rest[i][2] - rest[a][2], P, i * 3); }
    for (const [i, r] of this.B.sole) low = Math.min(low, P[i * 3 + 1] - r); const want = this.air ? Math.max(-low - 0.25, -0.1) : -low + Math.max(0, p.y || 0); this.hy = this.air ? this.hy + (0 - this.hy) * k : want; void auto;
    const M = this.sk.boneMatrices, dy = this.hy; qc.setFromEuler(eu.set(this.flip, this.spin, 0, 'YXZ')); const fy = this.flip ? 1 : 0;
    for (let i = 0; i < n; i++) {
      let px = P[i * 3], py = P[i * 3 + 1] + dy, pz = P[i * 3 + 2]; qa.fromArray(Q, i * 4); if (this.spin || this.flip) { const v = vv.set(px, py - fy, pz).applyQuaternion(qc); px = v.x; py = v.y + fy; pz = v.z; qa.premultiply(qc); }
      const { x, y, z, w } = qa, m = i * 16, r = rest[i], a = 1 - 2 * (y * y + z * z), b = 2 * (x * y + z * w), c = 2 * (x * z - y * w), d = 2 * (x * y - z * w), e = 1 - 2 * (x * x + z * z), f = 2 * (y * z + x * w), g = 2 * (x * z + y * w), h = 2 * (y * z - x * w), l = 1 - 2 * (x * x + y * y);
      M[m] = a; M[m + 1] = b; M[m + 2] = c; M[m + 3] = 0; M[m + 4] = d; M[m + 5] = e; M[m + 6] = f; M[m + 7] = 0; M[m + 8] = g; M[m + 9] = h; M[m + 10] = l; M[m + 11] = 0; M[m + 12] = px - (a * r[0] + d * r[1] + g * r[2]); M[m + 13] = py - (b * r[0] + e * r[1] + h * r[2]); M[m + 14] = pz - (c * r[0] + f * r[1] + l * r[2]); M[m + 15] = 1;
      for (const s in this.j) { const o = this.j[s]; if (o.userData.b === i) { o.position.set(px, py, pz); o.quaternion.copy(qa); } }
    }
    this.express(dt, mood || (pose === POSES.win ? 'win' : 'calm')); void id;
  }
  // guarda viva: cada um respira e balança do seu jeito
  idle(t) {
    const G = this.def.guard || {}, id = this.def.id, s = Math.sin(t * (id === 'tobias' || id === 'barao' ? 2.6 : 5.2)), P0 = { ...stance, ...G }, b = id === 'dante' ? 1.6 : 1;
    const o = { ...P0, sp: [P0.sp[0] + s * 0.03, P0.sp[1], P0.sp[2]], aL: [P0.aL[0] + s * 0.05 * b, P0.aL[1], P0.aL[2]], aR: [P0.aR[0] - s * 0.05 * b, P0.aR[1], P0.aR[2]], kL: P0.kL + s * 0.1 * b, kR: P0.kR + s * 0.1 * b, lL: [P0.lL[0] - s * 0.05 * b, 0, P0.lL[2]], lR: [P0.lR[0] - s * 0.05 * b, 0, P0.lR[2]] };
    if (id === 'zeca') { const g = Math.sin(t * 3.1); o.sp = [0.32, g * 0.55, g * 0.16]; o.hd = [-0.2, -g * 0.45, 0]; o.lL = [-0.5 + g * 0.55, 0, 0.16]; o.lR = [-0.15 - g * 0.6, 0, -0.16]; o.kL = 0.75 - g * 0.3; o.kR = 0.75 + g * 0.3; o.aL = [-0.7 - g * 0.5, 0, 0.4]; o.aR = [-0.7 + g * 0.5, 0, -0.4]; o.eL = -1.2; o.eR = -1.2; } return o;
  }
}
const vv = new THREE.Vector3();
