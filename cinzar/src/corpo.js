// Bonecos de desenho: formas simples presas a ossos, tudo em uma malha só por lutador.
// Animações de corrida, rolamento e queda: Universal Animation Library (Quaternius, CC0).
import * as THREE from 'three';
import DATA from '../assets/anim.json';

const dec = (s, T) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < u.length; i++) u[i] = b.charCodeAt(i); return new T(u.buffer); };
export const BONES = DATA.bones.map(b => [b[0] || 'root', ...b.slice(1)]), NB = BONES.length, BI = Object.fromEntries(BONES.map((b, i) => [b[0], i]));
export const CLIPS = Object.fromEntries(Object.entries(DATA.clips).map(([k, c]) => [k, { n: c.n, dur: c.dur, q: Float32Array.from(dec(c.q, Int16Array), v => v / 32767) }]));
export const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// o = medidas: hip, chest, neck (alturas), sh [x, y] ombro, arm e leg (comprimentos), lx (abertura das pernas), r (raio do corpo)
export class Boneco {
  constructor(o) {
    this.o = o; const { hip, chest, neck, sh, arm, lx, r } = o, L = {}, mid = k => hip + (chest - hip) * k;
    Object.assign(L, { root: [0, 0, 0], hips: [0, hip, 0], 'spine.001': [0, mid(0.3), 0], 'spine.002': [0, mid(0.6), 0], 'spine.003': [0, chest, 0], neck: [0, neck, 0], head: [0, neck, 0] });
    for (const [s, g] of [['L', 1], ['R', -1]]) Object.assign(L, { ['shoulder.' + s]: [g * sh[0] * 0.5, sh[1], 0], ['upper_arm.' + s]: [g * sh[0], sh[1], 0], ['forearm.' + s]: [g * (sh[0] + arm / 2), sh[1], 0], ['hand.' + s]: [g * (sh[0] + arm), sh[1], 0], ['thigh.' + s]: [g * lx, hip, 0], ['shin.' + s]: [g * lx, hip * 0.55, 0], ['foot.' + s]: [g * lx, 0.09, 0], ['toe.' + s]: [g * lx, 0.03, 0.12] });
    this.rest = BONES.map(b => L[b[0]] || L['hand.' + b[0].slice(-1)]); this.extra = []; this.parts = [];
    this.sole = [['foot.L', 0.09], ['foot.R', 0.09], ['shin.L', 0.07], ['shin.R', 0.07], ['hips', r * 0.8], ['spine.002', r], ['spine.003', r], ['head', o.hr || r * 0.8], ['hand.L', 0.12], ['hand.R', 0.12]].map(([n, q]) => [BI[n], q]);
  }
  bone(name, parent, pos) { this.extra.push([name, typeof parent === 'string' ? BI[parent] : parent, pos]); return NB + this.extra.length - 1; }
  // bone: nome, índice ou função (x, y) => [osso A, osso B, mistura]
  add(geo, c, bone, p = [0, 0, 0], r = [0, 0, 0], s = 1) {
    const M = new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...(Array.isArray(s) ? s : [s, s, s]))), g = geo.clone().applyMatrix4(M), a = g.attributes.position, n = a.count, ix = q => typeof q === 'string' ? BI[q] : q;
    const i = g.index ? Array.from(g.index.array) : Array.from({ length: n }, (_, k) => k); if (M.determinant() < 0) for (let k = 0; k < i.length; k += 3) [i[k], i[k + 1]] = [i[k + 1], i[k]];
    const si = [], sw = []; for (let k = 0; k < n; k++) { const [b0, b1, w] = typeof bone === 'function' ? bone(a.getX(k), a.getY(k)) : [bone, bone, 0]; si.push(ix(b0), ix(b1), 0, 0); sw.push(1 - w, w, 0, 0); }
    this.parts.push({ m: { p: a.array, n: g.attributes.normal.array, si, sw, i }, c }); return this;
  }
  // braço e perna de borracha: um tubo só, que dobra macio
  limbs(ca, cl, ra = 0.05, rl = 0.06) {
    const { sh, arm, lx, hip } = this.o; for (const [s, g] of [['L', 1], ['R', -1]]) {
      const ex = sh[0] + arm / 2, kn = hip * 0.55; this.add(new THREE.CylinderGeometry(ra, ra, arm + 0.02, 10, 12).rotateZ(Math.PI / 2), ca, x => ['upper_arm.' + s, 'forearm.' + s, ss(ex - 0.1, ex + 0.1, Math.abs(x))], [g * (sh[0] + arm / 2 + 0.01), sh[1], 0]);
      this.add(new THREE.CylinderGeometry(rl, rl, hip - 0.07, 12, 10), cl, (x, y) => ['shin.' + s, 'thigh.' + s, ss(kn - 0.09, kn + 0.09, y)], [g * lx, hip / 2 + 0.075, 0]);
    } return this;
  }
  // luva de desenho com polegar e sapato redondo
  hands(c, r = 0.13, cuff) { const { sh, arm } = this.o, b = new THREE.SphereGeometry(r, 16, 12); for (const [s, g] of [['L', 1], ['R', -1]]) { const x = sh[0] + arm + r * 0.55; this.add(b, c, 'hand.' + s, [g * x, sh[1], 0], [0, 0, 0], [1, 0.92, 0.95]); this.add(b, c, 'hand.' + s, [g * (x + r * 0.1), sh[1] + r * 0.15, r * 0.85], [0, g * -0.5, 0], [0.5, 0.36, 0.36]); if (cuff) this.add(new THREE.TorusGeometry(r * 0.55, r * 0.2, 8, 16), cuff, 'hand.' + s, [g * (x - r * 0.9), sh[1], 0], [0, Math.PI / 2, 0]); } return this; }
  shoes(c, r = 0.11, sole) { const { lx } = this.o, b = new THREE.SphereGeometry(r, 16, 12); for (const [s, g] of [['L', 1], ['R', -1]]) { this.add(b, c, 'foot.' + s, [g * lx * 1.05, r * 0.72, r * 0.45], [0, g * 0.15, 0], [0.95, 0.75, 1.5]); if (sole) this.add(b, sole, 'foot.' + s, [g * lx * 1.05, r * 0.26, r * 0.45], [0, g * 0.15, 0], [1.02, 0.28, 1.56]); } return this; }
  // área do rosto, encostada na superfície z = f(x, y)
  facePatch(bone, cx, cy, w, h, f) { const n = 14, p = [], uv = [], si = [], sw = [], nr = [], ix = []; for (let b = 0; b <= n; b++) for (let a = 0; a <= n; a++) { const x = cx + (a / n - 0.5) * w, y = cy + (b / n - 0.5) * h; p.push(x, y, f(x, y) + 0.006); uv.push(a / n, b / n); nr.push(0.1, 0.3, 0.95); si.push(BI[bone], 0, 0, 0); sw.push(1, 0, 0, 0); if (a < n && b < n) { const k = b * (n + 1) + a; ix.push(k, k + 1, k + n + 2, k, k + n + 2, k + n + 1); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nr, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4)); g.setIndex(ix); this.patch = g; return this; }
  build() {
    let nv = 0, ni = 0; for (const q of this.parts) { nv += q.m.p.length / 3; ni += q.m.i.length; }
    const p = new Float32Array(nv * 3), n = new Float32Array(nv * 3), sn = new Float32Array(nv * 3), col = new Float32Array(nv * 3), si = new Uint8Array(nv * 4), sw = new Float32Array(nv * 4), ix = new Uint16Array(ni), C = new THREE.Color(); let v = 0, t = 0;
    for (const q of this.parts) {
      const k = q.m.p.length / 3; p.set(q.m.p, v * 3); n.set(q.m.n, v * 3); si.set(q.m.si, v * 4); sw.set(q.m.sw, v * 4); C.set(q.c); for (let a = 0; a < k; a++) { col[(v + a) * 3] = C.r; col[(v + a) * 3 + 1] = C.g; col[(v + a) * 3 + 2] = C.b; }
      const H = new Map(); for (let a = 0; a < k; a++) { const key = `${Math.round(q.m.p[a * 3] * 4e3)},${Math.round(q.m.p[a * 3 + 1] * 4e3)},${Math.round(q.m.p[a * 3 + 2] * 4e3)}`; let e = H.get(key); if (!e) H.set(key, e = [0, 0, 0, []]); e[0] += q.m.n[a * 3]; e[1] += q.m.n[a * 3 + 1]; e[2] += q.m.n[a * 3 + 2]; e[3].push(a); } for (const [x, y, z, l] of H.values()) { const d = Math.hypot(x, y, z) || 1; for (const a of l) { sn[(v + a) * 3] = x / d; sn[(v + a) * 3 + 1] = y / d; sn[(v + a) * 3 + 2] = z / d; } }
      for (let a = 0; a < q.m.i.length; a++) ix[t + a] = q.m.i[a] + v; v += k; t += q.m.i.length;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); g.setAttribute('sn', new THREE.BufferAttribute(sn, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); g.setIndex(new THREE.BufferAttribute(ix, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 2.5); return g;
  }
}
// ------------------------------------------------------------ rosto de desenho: olhos grandes e boca, sem mais nada
export function faceTexture(o, moods) {
  const N = 256, c = document.createElement('canvas'); c.width = c.height = N * 4; const x = c.getContext('2d'), names = [...Object.keys(moods), 'blink'], K = '#17121c', W = '#ffffff', { gap = 42, ew = 27, eh = 38, ey = 100, my = 188, one = 0, line = K, mw = 1, eyeLine = 0, teeth = 0, human = 0, brow = K, lash = 0, beard = 0 } = o;
  names.forEach((n, i) => {
    const [eye, mouth, by, bt] = n === 'blink' ? ['shut', 'line', 0, 0] : moods[n]; x.save(); x.beginPath(); x.rect(i % 4 * N, (i / 4 | 0) * N, N, N); x.clip(); x.translate(i % 4 * N + N / 2, (i / 4 | 0) * N); x.lineCap = x.lineJoin = 'round'; x.lineWidth = 9;
    for (const s of one ? [0] : [-1, 1]) {
      x.save(); x.translate(s * gap, ey); const g = s || 1, a = one ? 1.5 : 1; x.strokeStyle = line;
      if (eye === 'shut' || eye === 'glad') { x.lineWidth = 12; x.beginPath(); x.moveTo(-ew * a, eye === 'glad' ? 8 : 0); x.quadraticCurveTo(0, eye === 'glad' ? -26 : 20, ew * a, eye === 'glad' ? 8 : 0); x.stroke(); }
      else if (eye === 'x') { x.lineWidth = 12; const q = 19 * a; x.beginPath(); x.moveTo(-q, -q); x.lineTo(q, q); x.moveTo(q, -q); x.lineTo(-q, q); x.stroke(); }
      else { const w = ew * a * (eye === 'wide' ? 1.12 : 1), h = eh * (one ? 1.15 : 1) * (eye === 'wide' ? 1.12 : 1), e = () => { x.beginPath(); x.ellipse(0, 0, w, h, 0, 0, 7); }; x.save(); e(); x.clip(); x.fillStyle = W; x.fillRect(-90, -90, 180, 180); x.fillStyle = K; const r = eye === 'wide' ? 0.34 : 0.56; x.beginPath(); x.ellipse(-g * w * 0.16 * (one ? 0 : 1), 5, w * r, h * r, 0, 0, 7); x.fill(); x.fillStyle = W; x.beginPath(); x.arc(-g * w * 0.16 + 5, -h * 0.2, w * 0.17, 0, 7); x.fill();
        // pálpebra: zangado, triste ou tranquilo
        if (bt > 0.03 || bt < -0.1) { x.fillStyle = o.lid; x.strokeStyle = K; const d = h * (bt > 0 ? 0.42 : 0.5), k = one ? 0 : (bt > 0 ? -1 : 1) * Math.min(0.62, Math.abs(bt) * 2.2) * g; x.rotate(k); x.beginPath(); x.rect(-120, -140, 240, 140 - d + (bt > 0 ? h * 0.04 : 0)); x.fill(); x.stroke(); } x.restore(); x.strokeStyle = eyeLine ? line : K; if (human) { x.lineWidth = lash ? 9 : 7; x.beginPath(); x.ellipse(0, 0, w, h, 0, Math.PI * 1.02, Math.PI * 1.98); x.stroke(); if (lash) { x.beginPath(); x.moveTo(g * w * 0.92, -h * 0.3); x.lineTo(g * w * 1.4, -h * 0.62); x.stroke(); } x.lineWidth = 3; x.beginPath(); x.ellipse(0, 0, w, h, 0, 0, Math.PI); x.stroke(); } else { e(); x.stroke(); } }
      x.restore(); if (human) { x.save(); x.translate(s * gap, ey - eh - 21 - by * 500 + (bt > 0 ? bt * 38 : 0)); x.rotate(g * Math.max(-0.45, Math.min(0.45, -bt * 2))); x.strokeStyle = brow; x.lineWidth = lash ? 11 : 16; x.beginPath(); x.moveTo(-25, 3); x.quadraticCurveTo(0, -5, 25, 3); x.stroke(); x.restore(); }
    }
    x.translate(0, 0); x.scale(mw, 1); x.translate(0, 0); x.scale(mw, 1); x.translate(0, 0); x.scale(mw, 1); x.strokeStyle = line; x.lineWidth = 10; const open = (w, h, t) => { const p = () => { x.beginPath(); x.moveTo(-w, my - h * 0.45); x.quadraticCurveTo(0, my - h * 0.62, w, my - h * 0.45); x.quadraticCurveTo(w * 0.95, my + h * 0.7, 0, my + h * 0.7); x.quadraticCurveTo(-w * 0.95, my + h * 0.7, -w, my - h * 0.45); x.closePath(); }; p(); x.fillStyle = '#7a1424'; x.fill(); x.save(); p(); x.clip(); if (t === 2) { x.fillStyle = W; x.fillRect(-90, 0, 180, 256); x.strokeStyle = K; x.lineWidth = 5; x.beginPath(); x.moveTo(-w, my); x.lineTo(w, my); x.stroke(); } else { x.fillStyle = '#ff6b78'; x.beginPath(); x.ellipse(0, my + h * 0.75, w * 0.62, h * 0.42, 0, 0, 7); x.fill(); if (t) { x.fillStyle = W; x.fillRect(-90, my - h, 180, h * 0.68); } } x.restore(); x.strokeStyle = line; x.lineWidth = 9; p(); x.stroke(); };
    if (mouth === 'line') { x.beginPath(); x.moveTo(-18, my); x.quadraticCurveTo(4, my + 6, 20, my - 4); x.stroke(); } if (mouth === 'smile') { x.beginPath(); x.moveTo(-28, my - 6); x.quadraticCurveTo(2, my + 22, 30, my - 10); x.stroke(); } if (mouth === 'sad') { x.beginPath(); x.moveTo(-22, my + 10); x.quadraticCurveTo(0, my - 14, 22, my + 10); x.stroke(); }
    if (mouth === 'grin') open(38, 34, 1); if (mouth === 'shout') open(40, 56, 1); if (mouth === 'grit') open(34, 26, 2); if (mouth === 'ow') open(15, 32, 0); x.restore();
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; return { t, idx: Object.fromEntries(names.map((n, i) => [n, i])) };
}

// ------------------------------------------------------------ esqueleto sem objetos: matrizes calculadas direto
export class Pele extends THREE.Skeleton {
  constructor(n) { const b = new THREE.Bone(); super(new Array(n).fill(b), new Array(n).fill(new THREE.Matrix4())); }
  calculateInverses() {} pose() {}
  update() { if (this.boneTexture) this.boneTexture.needsUpdate = true; }
}
