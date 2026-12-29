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
  facePatch(bone, cx, cy, w, h, f) { const n = 14, p = [], uv = [], si = [], sw = [], nr = [], ix = []; for (let b = 0; b <= n; b++) for (let a = 0; a <= n; a++) { const x = cx + (a / n - 0.5) * w, y = cy + (b / n - 0.5) * h; p.push(x, y, f(x, y) + 0.006); uv.push(a / n, b / n); nr.push(0, 0.3, 0.95); si.push(BI[bone], 0, 0, 0); sw.push(1, 0, 0, 0); if (a < n && b < n) { const k = b * (n + 1) + a; ix.push(k, k + 1, k + n + 2, k, k + n + 2, k + n + 1); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nr, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4)); g.setIndex(ix); this.patch = g; return this; }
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
  // rosto de gibi: formas retas e cheias, sem contorno de boneca. Cada lutador muda o formato por aqui:
  // ew/eh largura e altura do olho, sl canto de fora levantado, half pálpebra caída, pu pupila, bh/bl sobrancelha, mw boca
  const N = 256, c = document.createElement('canvas'); c.width = c.height = N * 4; const x = c.getContext('2d'), names = [...Object.keys(moods), 'blink'], K = '#17121c', W = '#fffdf8';
  const { gap = 41, ey = 103, my = 190, ew = 23, eh = 22, sl = 5, half = 0, pu = 9, bh = 12, bl = 31, by0 = 0, mw = 30, lip = 0, wing = 0, bags = 0, brow = K, shade = 'rgba(70,20,30,.2)', extra = null } = o;
  const poly = (col, ...p) => { x.fillStyle = col; x.beginPath(); for (let i = 0; i < p.length; i += 2) x.lineTo(p[i], p[i + 1]); x.closePath(); x.fill(); };
  const path = (w, col, ...p) => { x.lineWidth = w; x.strokeStyle = col; x.beginPath(); for (let i = 0; i < p.length; i += 2) x.lineTo(p[i], p[i + 1]); x.stroke(); };
  names.forEach((n, i) => {
    const [eye, mouth, by, bt] = n === 'blink' ? ['shut', 'line', 0, 0] : moods[n], a = Math.max(0.12, Math.min(1, bt * 2.8)), b = Math.max(0, Math.min(1, -bt * 1.6)); x.save(); x.beginPath(); x.rect(i % 4 * N, (i / 4 | 0) * N, N, N); x.clip(); x.translate(i % 4 * N + N / 2, (i / 4 | 0) * N); x.lineCap = 'round'; x.lineJoin = 'round';
    for (const s of [-1, 1]) {
      x.save(); x.translate(s * gap, ey); x.scale(s, 1); // de dentro (-x) para fora (+x)
      const big = eye === 'wide' ? 1.35 : 1, k = 1 - half * (big > 1 ? 0 : 1), xi = -ew, yi = 1 + 9 * a - 7 * b, xm = -ew * 0.15 + ew * 0.35 * a, ym = -eh * 0.8 * big * k + eh * 0.28 * a, xo = ew + 3, yo = -sl + 9 * b - 2 * a, low = eh * 0.6 * big;
      if (eye === 'shut') { if (n === 'hurt') path(10, K, -18, -13, 17, 1, -18, 14); else path(10, K, -ew, 1 + 3 * a, 0, 10, ew + 2, 2 - sl * 0.5); }
      else if (eye === 'glad') path(11, K, -ew, 10, -2, -10, ew + 2, 8); else if (eye === 'x') { path(12, K, -15, -14, 15, 14); path(12, K, 15, -14, -15, 14); }
      else {
        x.save(); x.beginPath(); x.moveTo(xi, yi); x.lineTo(xm, ym); x.lineTo(xo, yo); x.lineTo(ew * 0.5, low); x.lineTo(-ew * 0.5, low * 0.95); x.closePath(); x.fillStyle = W; x.fill(); x.clip(); x.fillStyle = K; x.beginPath(); x.arc(-2, (ym + low) / 2 - 1, pu * (big > 1 ? 0.6 : 1), 0, 7); x.fill(); x.restore();
        poly(K, xi - 5, yi + 4, xi - 2, yi - 5, xm - 2, ym - 8, xo + 3, yo - 6, xo + 5 + wing, yo - 3 - wing, xo, yo + 4, xm + 1, ym + 3); if (bags) path(4, shade, ew * 0.55, low + 7, -ew * 0.4, low + 8);
      }
      // sobrancelha em bloco, colada no olho quando está bravo
      x.translate(0, -eh * 0.8 - 12 + by0 - by * 480 + 10 * a - 5 * b); x.rotate(0.42 * b - 0.4 * a); poly(brow, -bl + 3, -bh * 0.5, bl * 0.35, -bh * 0.85, bl + 4, bh * 0.25, bl * 0.3, bh * 0.2, -bl + 1, bh * 0.6); x.restore();
    }
    if (a > 0.5 && eye !== 'glad') for (const s of [-1, 1]) path(4, shade, s * 6, ey - 20, s * 5, ey - 6); // ruga de bravo
    if (extra) extra(x, { poly, path, K, W, shade, ey, my, gap, s: 1 });
    // boca
    const jag = (w, h, t) => { const y = my - h * 0.45, p = () => { x.beginPath(); x.moveTo(-w, y - 2); x.lineTo(w, y - 6); x.lineTo(w * 0.78, y + h * 0.72); x.lineTo(w * 0.3, y + h); x.lineTo(-w * 0.45, y + h * 0.96); x.lineTo(-w * 0.85, y + h * 0.6); x.closePath(); }; p(); x.fillStyle = t === 2 ? W : '#5b0f1c'; x.fill(); x.save(); p(); x.clip(); if (t === 2) { path(4, '#8d828c', -w, y + h * 0.5, w, y + h * 0.42); for (let q = -2; q <= 2; q++) path(3, '#b9aeb6', q * w * 0.36, y - 8, q * w * 0.33, y + h); } else { poly('#e8505f', -w, y + h * 1.1, -w * 0.3, y + h * 0.66, w * 0.4, y + h * 0.64, w, y + h * 1.1); if (t) poly(W, -w, y - 9, w, y - 9, w * 0.9, y + h * 0.2, -w * 0.9, y + h * 0.24); } x.restore(); x.lineWidth = 7; x.strokeStyle = K; p(); x.stroke(); };
    const M = lip || K, m = mw; if (mouth === 'line') path(8, M, -m * 0.85, my + 3, -m * 0.1, my, m * 0.9, my + 1); if (mouth === 'smile') { path(8, M, -m * 0.8, my + 2, m * 0.15, my + 5, m, my - 7); path(5, shade, m + 6, my - 14, m + 9, my - 3); } if (mouth === 'sad') path(8, M, -m * 0.8, my + 9, -m * 0.1, my - 2, m * 0.85, my + 7);
    if (/line|smile|sad/.test(mouth)) path(5, shade, -m * 0.3, my + 17, m * 0.35, my + 16);
    if (mouth === 'grin') jag(m * 1.15, 26, 1); if (mouth === 'shout') jag(m * 1.1, 46, 1); if (mouth === 'grit') jag(m * 1.1, 25, 2); if (mouth === 'ow') jag(m * 0.5, 24, 0); x.restore();
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; return { t, idx: Object.fromEntries(names.map((n, i) => [n, i])) };
}

// ------------------------------------------------------------ esqueleto sem objetos: matrizes calculadas direto
export class Pele extends THREE.Skeleton {
  constructor(n) { const b = new THREE.Bone(); super(new Array(n).fill(b), new Array(n).fill(new THREE.Matrix4())); }
  calculateInverses() {} pose() {}
  update() { if (this.boneTexture) this.boneTexture.needsUpdate = true; }
}
