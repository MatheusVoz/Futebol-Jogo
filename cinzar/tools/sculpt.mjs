// Escultor dos lutadores: descreve o corpo com volumes (SDF), extrai a malha, calcula sombra de contato,
// desgaste nas quinas e pesos do esqueleto. Saída: assets/modelos/<id>.bin   Uso: node tools/sculpt.mjs [id...]
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { Worker, isMainThread, workerData } from 'node:worker_threads';
import { MeshoptSimplifier as MS } from 'meshoptimizer'; import { CAST } from './cast.mjs';
const here = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(here, '../assets/modelos');
export const ARM = 0.85, LEG = 0.1;
const { sin, cos, min, max, abs, sqrt, hypot, PI } = Math, clamp = (x, a, b) => max(a, min(b, x));

export class Sculpt {
  constructor(b) {
    this.b = b; this.mats = []; this.matIx = {}; this.groups = {}; this.bones = []; const hy = b.leg * 2 + 0.09, sy = hy + 0.06, B = (n, p, x, y, z, r = 0) => this.bones.push({ n, p, x, y, z, c: cos(r), s: sin(r), r });
    B('hips', null, 0, hy, 0); B('sp', 'hips', 0, sy, 0); B('hd', 'sp', 0, sy + b.torso + 0.07, 0);
    for (const [k, s] of [['L', 1], ['R', -1]]) { const x = s * b.shoulder, y = sy + b.torso - 0.08, r = s * ARM; for (let i = 0; i < 3; i++) B('aeh'[i] + k, ['sp', 'a' + k, 'e' + k][i], x + sin(r) * b.arm * i, y - cos(r) * b.arm * i, 0, r); }
    for (const [k, s] of [['L', 1], ['R', -1]]) { const r = s * LEG; for (let i = 0; i < 3; i++) B('lkf'[i] + k, ['hips', 'l' + k, 'k' + k][i], s * b.hip + sin(r) * b.leg * i, hy - cos(r) * b.leg * i, 0, i === 2 ? 0 : r); }
    for (const [n, p, x, y, z] of b.extra || []) { const q = this.bones.find(o => o.n === p); B(n, p, q.x + x, q.y + y, q.z + z); }
    this.g = 'body'; this.k = 0.03;
  }
  mat(n, hex, rough = 0.7, metal = 0, em = 0) { this.matIx[n] = this.mats.length; this.mats.push([hex, rough, metal, em]); }
  group(n, h) { this.g = n; this.groups[n] ||= { h, p: [] }; if (h) this.groups[n].h = h; return this; }
  // op: u une, s subtrai, p placa (copia o corpo engrossado dentro da região), g sulco na borda da região, c tinge a região
  push(op, f, box, bone, mat, o = {}) { const bi = this.bones.findIndex(q => q.n === bone); if (bi < 0) throw new Error('osso ' + bone); if (mat && !(mat in this.matIx)) throw new Error('material ' + mat); this.groups[this.g].p.push({ op, f, box, b: bi, B: this.bones[bi], m: mat ? this.matIx[mat] : -1, k: o.k ?? this.k, th: o.th ?? 0.012, w: o.w ?? 0.006, rigid: !!o.rigid }); }
  add(shape, bone, mat, o = {}) { const [f, box] = o.rot ? rot(shape, o.rot, o.at) : shape; this.push(o.op || 'u', f, box, bone, mat, o); }
  both(fn) { for (const [k, s] of [['L', 1], ['R', -1]]) fn(k, s); }
}
// ---- formas (função, raio envolvente) em coordenadas do osso
export const cone = (a, b, r1, r2 = r1) => { const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], l2 = bx * bx + by * by + bz * bz; return [(x, y, z) => { const px = x - a[0], py = y - a[1], pz = z - a[2], t = clamp((px * bx + py * by + pz * bz) / l2, 0, 1), dx = px - bx * t, dy = py - by * t, dz = pz - bz * t; return sqrt(dx * dx + dy * dy + dz * dz) - (r1 + (r2 - r1) * t); }]; };
export const ell = (c, r) => { const [a, b, d] = r; return [(x, y, z) => { const px = x - c[0], py = y - c[1], pz = z - c[2], k0 = sqrt(px * px / (a * a) + py * py / (b * b) + pz * pz / (d * d)), k1 = sqrt(px * px / a ** 4 + py * py / b ** 4 + pz * pz / d ** 4); return k1 < 1e-9 ? -min(a, b, d) : k0 * (k0 - 1) / k1; }]; };
export const box = (c, h, r = 0.01) => [(x, y, z) => { const qx = abs(x - c[0]) - h[0] + r, qy = abs(y - c[1]) - h[1] + r, qz = abs(z - c[2]) - h[2] + r; return hypot(max(qx, 0), max(qy, 0), max(qz, 0)) + min(max(qx, qy, qz), 0) - r; }];
export const tor = (c, R, r, sx = 1, sz = 1) => [(x, y, z) => { const px = (x - c[0]) / sx, pz = (z - c[2]) / sz, q = hypot(px, pz) - R; return (hypot(q, y - c[1]) - r) * min(sx, sz, 1); }];
export const oct = (c, h) => { const n = 1 / hypot(1 / h[0], 1 / h[1], 1 / h[2]); return [(x, y, z) => (abs(x - c[0]) / h[0] + abs(y - c[1]) / h[1] + abs(z - c[2]) / h[2] - 1) * n]; };
export const tube = (pts, r1, r2) => { const f = []; const n = pts.length - 1; for (let i = 0; i < n; i++) f.push(cone(pts[i], pts[i + 1], r1 + (r2 - r1) * i / n, r1 + (r2 - r1) * (i + 1) / n)[0]); return [(x, y, z) => { let d = 9; for (const q of f) d = min(d, q(x, y, z)); return d; }]; };
export const curve = (p, n = 10) => { const o = []; for (let i = 0; i < p.length - 1; i++) { const a = p[max(0, i - 1)], b = p[i], c = p[i + 1], d = p[min(p.length - 1, i + 2)]; for (let k = 0; k < n; k++) { const t = k / n, t2 = t * t, t3 = t2 * t; o.push([0, 1, 2].map(q => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t2 + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t3))); } } o.push(p[p.length - 1]); return o; };
export const lathe = (pts, c = [0, 0, 0], th = 0) => [(x, y, z) => { const r = hypot(x - c[0], z - c[2]), h = y - c[1]; let d = 1e9, s = 1; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const ex = pts[j][0] - pts[i][0], ey = pts[j][1] - pts[i][1], wx = r - pts[i][0], wy = h - pts[i][1], t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey), 0, 1), bx = wx - ex * t, by = wy - ey * t; d = min(d, bx * bx + by * by); if (!th) { const c1 = h >= pts[i][1], c2 = h < pts[j][1], c3 = ex * wy > ey * wx; if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s; } if (th && i === 0) d = 1e9; } return th ? sqrt(d) - th : s * sqrt(d); }];
// lâmina de pano: contorno 2D no plano x/y com espessura e curvatura em z
export const sheet = (poly, th, zf) => [(x, y, z) => { let d = 1e9, s = 1; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const ex = poly[j][0] - poly[i][0], ey = poly[j][1] - poly[i][1], wx = x - poly[i][0], wy = y - poly[i][1], t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey + 1e-12), 0, 1), bx = wx - ex * t, by = wy - ey * t; d = min(d, bx * bx + by * by); const c1 = y >= poly[i][1], c2 = y < poly[j][1], c3 = ex * wy > ey * wx; if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s; } const a = s * sqrt(d) + th * 0.5, b = (abs(z - zf(x, y)) - th) * 0.75; return min(max(a, b), 0) + hypot(max(a, 0), max(b, 0)) - th * 0.4; }];
export const half = (f, nx, ny, nz, o) => [(x, y, z) => max(f[0](x, y, z), x * nx + y * ny + z * nz - o)];
export const inter = (a, b) => [(x, y, z) => max(a[0](x, y, z), b[0](x, y, z))];
export const hollow = (a, t) => [(x, y, z) => abs(a[0](x, y, z)) - t];
export function rot([f], [rx, ry, rz], at = [0, 0, 0]) { const cx = cos(rx), sx = sin(rx), cy = cos(ry), sy = sin(ry), cz = cos(rz), sz = sin(rz); return [(x, y, z) => { let px = x - at[0], py = y - at[1], pz = z - at[2], a = cz * px + sz * py, b = -sz * px + cz * py; px = a; py = b; a = cy * px - sy * pz; b = sy * px + cy * pz; px = a; pz = b; a = cx * py + sx * pz; b = -sx * py + cx * pz; return f(px, a, b); }]; }

const smin = (a, b, k) => { if (k <= 0) return min(a, b); const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * 0.25; };
let gm = 0, gp = null;
function evalG(P, x, y, z, want) {
  let d = 1e3, m = 0, pr = null;
  for (let i = 0; i < P.length; i++) { const p = P[i], B = p.B, wx = x - B.x, wy = y - B.y, lx = B.r ? B.c * wx + B.s * wy : wx, ly = B.r ? -B.s * wx + B.c * wy : wy, e = p.f(lx, ly, z - B.z);
    if (p.op === 'u') { if (e < d) { m = p.m; pr = p; } d = smin(d, e, p.k); }
    else if (p.op === 's') d = -smin(-d, e, p.k);
    else if (p.op === 'p') { const q = -smin(-(d - p.th), -e, 0.006); if (q < d) { m = p.m; pr = p; d = q; } }
    else if (p.op === 'g') { const t = abs(e) / p.w; if (t < 1) { d += p.th * (1 - t * t); if (p.m >= 0 && t < 0.62) m = p.m; } }
    else if (p.op === 'c' && e < 0) m = p.m; }
  if (want) { gm = m; gp = pr; } return d;
}
function mesh(S, gname) {
  const G = S.groups[gname], P = G.p, h = G.h , lo = [-1.3, -0.02, -1], hi = [1.3, 3, 1.1], N = lo.map((v, i) => Math.ceil((hi[i] - v) / h / 4) * 4 + 1), [nx, ny, nz] = N, V = new Float32Array(nx * ny * nz).fill(1), id = (i, j, k) => i + nx * (j + ny * k);
  const CELL = 0.12, near = new Map(), all = Object.values(S.groups).map(g => g.p), keepNear = (Q, x, y, z) => Q.filter(p => { if (p.op === 'c' || p.op === 'g') return true; const B = p.B, wx = x - B.x, wy = y - B.y; return p.f(B.r ? B.c * wx + B.s * wy : wx, B.r ? -B.s * wx + B.c * wy : wy, z - B.z) < 0.27; });
  const cell = (x, y, z) => { const a = Math.floor(x / CELL), b = Math.floor(y / CELL), c = Math.floor(z / CELL), q = a + 50 + 100 * (b + 50 + 100 * (c + 50)); let o = near.get(q); if (!o) { const X = [(a + 0.5) * CELL, (b + 0.5) * CELL, (c + 0.5) * CELL]; near.set(q, o = { P: keepNear(P, ...X), all: null, X }); } return o; }, F = (x, y, z) => evalG(cell(x, y, z).P, x, y, z);
  const act = []; for (let k = 0; k < nz - 1; k += 4) for (let j = 0; j < ny - 1; j += 4) for (let i = 0; i < nx - 1; i += 4) { const d = evalG(P, lo[0] + (i + 2) * h, lo[1] + (j + 2) * h, lo[2] + (k + 2) * h); if (abs(d) < h * 7.5) act.push([i, j, k]); else if (d < 0) for (let c = 0; c < 5; c++) for (let b = 0; b < 5; b++) for (let a = 0; a < 5; a++) V[id(i + a, j + b, k + c)] = -1; }
  const done = new Uint8Array(V.length); for (const [i, j, k] of act) for (let c = 0; c < 5; c++) for (let b = 0; b < 5; b++) for (let a = 0; a < 5; a++) { const q = id(i + a, j + b, k + c); if (!done[q]) { done[q] = 1; V[q] = F(lo[0] + (i + a) * h, lo[1] + (j + b) * h, lo[2] + (k + c) * h); } }
  const vi = new Map(), pos = [], tri = [];
  for (const [I, J, K] of act) for (let c = 0; c < 4; c++) for (let b = 0; b < 4; b++) for (let a = 0; a < 4; a++) { const i = I + a, j = J + b, k = K + c; let n = 0, sx = 0, sy = 0, sz = 0; const v = (x, y, z) => V[id(i + x, j + y, k + z)]; let mask = 0; for (let q = 0; q < 8; q++) if (v(q & 1, q >> 1 & 1, q >> 2) < 0) mask |= 1 << q; if (!mask || mask === 255) continue;
    for (let q = 0; q < 8; q++) for (const e of [1, 2, 4]) if (!(q & e)) { const r = q | e; if ((mask >> q & 1) !== (mask >> r & 1)) { const A = v(q & 1, q >> 1 & 1, q >> 2), B = v(r & 1, r >> 1 & 1, r >> 2), t = A / (A - B); sx += (q & 1) + (e === 1 ? t : 0); sy += (q >> 1 & 1) + (e === 2 ? t : 0); sz += (q >> 2) + (e === 4 ? t : 0); n++; } } vi.set(id(i, j, k), pos.length); pos.push([lo[0] + (i + sx / n) * h, lo[1] + (j + sy / n) * h, lo[2] + (k + sz / n) * h]); }
  for (const [I, J, K] of act) for (let c = 0; c < 4; c++) for (let b = 0; b < 4; b++) for (let a = 0; a < 4; a++) { const i = I + a, j = J + b, k = K + c, v0 = V[id(i, j, k)] < 0; for (const [dx, dy, dz, u, w] of [[1, 0, 0, [0, 1, 0], [0, 0, 1]], [0, 1, 0, [0, 0, 1], [1, 0, 0]], [0, 0, 1, [1, 0, 0], [0, 1, 0]]]) { const v1 = V[id(i + dx, j + dy, k + dz)] < 0; if (v0 === v1) continue; const g = (p, q) => vi.get(id(i - u[0] * p - w[0] * q, j - u[1] * p - w[1] * q, k - u[2] * p - w[2] * q)), A = g(1, 1), B = g(0, 1), C = g(0, 0), D = g(1, 0); if ([A, B, C, D].some(q => q === undefined)) continue; v0 ? tri.push([A, B, C], [A, C, D]) : tri.push([A, C, B], [A, D, C]); } }
  const grad = (p, e = h * 0.45) => { const [x, y, z] = p, a = F(x + e, y, z) - F(x - e, y, z), b = F(x, y + e, z) - F(x, y - e, z), c = F(x, y, z + e) - F(x, y, z - e), l = hypot(a, b, c) || 1; return [a / l, b / l, c / l, l / (2 * e)]; };
  const proj = p => { for (let i = 0; i < 2; i++) { const g = grad(p), d = clamp(F(...p) / max(0.4, g[3]), -h, h); p[0] -= g[0] * d; p[1] -= g[1] * d; p[2] -= g[2] * d; } return p; }; pos.forEach(proj);
  // bordas de cor nítidas: encaixa os vértices exatamente na fronteira entre materiais
  const mt = p => { evalG(cell(p[0], p[1], p[2]).P, p[0], p[1], p[2], 1); return gm; }, vm = pos.map(mt), snap = new Uint8Array(pos.length), mix = (a, b, t) => a.map((q, i) => q + (b[i] - q) * t);
  for (const T of tri) for (let e = 0; e < 3; e++) { const a = T[e], b = T[(e + 1) % 3]; if (a > b || vm[a] === vm[b] || snap[a] || snap[b]) continue; let t0 = 0, t1 = 1; for (let q = 0; q < 6; q++) { const t = (t0 + t1) / 2; if (mt(mix(pos[a], pos[b], t)) === vm[a]) t0 = t; else t1 = t; } const t = (t0 + t1) / 2, c = mix(pos[a], pos[b], t); if (t < 0.5) { pos[a] = c; snap[a] = 1; } else { pos[b] = c; snap[b] = 1; } }
  const out = new Map(), VV = [], IX = []; for (const T of tri) { const c = [0, 1, 2].map(i => (pos[T[0]][i] + pos[T[1]][i] + pos[T[2]][i]) / 3), m = mt(c); for (const v of T) { const q = v * 64 + m; let o = out.get(q); if (o === undefined) { o = VV.length; out.set(q, o); VV.push([v, m]); } IX.push(o); } }
  const D = (x, y, z) => { const o = cell(x, y, z); o.all ||= all.map(q => keepNear(q, ...o.X)).filter(q => q.length); let d = 9; for (const q of o.all) d = min(d, evalG(q, x, y, z)); return d; }, info = pos.map(p => { const g = grad(p, h * 0.7); let ao = 0; for (let i = 1; i <= 5; i++) { const s = i * 0.026; ao += max(0, s - D(p[0] + g[0] * s, p[1] + g[1] * s, p[2] + g[2] * s)) / s * (0.34 - i * 0.045); } const e = 0.011, [x, y, z] = p, lap = (F(x + e, y, z) + F(x - e, y, z) + F(x, y + e, z) + F(x, y - e, z) + F(x, y, z + e) + F(x, y, z - e) - 6 * F(x, y, z)) / e;
    evalG(P, x, y, z, 1); const w = new Float64Array(S.bones.length); if (gp && gp.rigid) w[gp.b] = 1; else { const dm = new Float64Array(w.length).fill(9); for (const q of P) if (q.op === 'u' && !q.rigid) { const B = q.B, wx = x - B.x, wy = y - B.y; const v = q.f(B.r ? B.c * wx + B.s * wy : wx, B.r ? -B.s * wx + B.c * wy : wy, z - B.z); dm[q.b] = min(dm[q.b], v); } const m = min(...dm); for (let i = 0; i < w.length; i++) w[i] = Math.exp(-(dm[i] - m) / 0.02); } const s = [...w].map((v, i) => [v, i]).sort((a, b) => b[0] - a[0]).slice(0, 4), t = s.reduce((a, b) => a + b[0], 0); return { g, ao: clamp(1 - ao, 0, 1), c: clamp(lap * 0.42, -1, 1), s: s.map(([v, i]) => [i, v / t]) }; });
  return { VV, IX, pos, info };
}
async function build(id) {
  const t0 = Date.now(), S = CAST[id](), parts = Object.keys(S.groups).map(g => mesh(S, g)), rows = [], IX = []; await MS.ready; MS.useExperimentalFeatures = true;
  // reduz triângulos onde a superfície é lisa e mantém rosto, quinas e fronteiras de cor
  for (const [n, m] of Object.entries(S.groups).map(([g], i) => [g, parts[i]])) { const nv = m.VV.length, P = new Float32Array(nv * 3), A = new Float32Array(nv * 4); m.VV.forEach(([i], v) => { P.set(m.pos[i], v * 3); A.set([...m.info[i].g.slice(0, 3), m.info[i].ao], v * 4); }); const keep = { body: 25000, hands: 5000, head: 16000 }[n] * 3 * (S.detail || 1), [ix] = MS.simplifyWithAttributes(new Uint32Array(m.IX), P, 3, A, 4, [0.3, 0.3, 0.3, 0.05], null, Math.min(m.IX.length, Math.round(keep / 3) * 3), 0.02), o = new Map(); for (const v of ix) { let q = o.get(v); if (q === undefined) { q = rows.length; o.set(v, q); rows.push([m, m.VV[v]]); } IX.push(q); } }
  const nv = rows.length, ni = IX.length; if (nv > 65535) throw new Error('vertices demais'); const head = Buffer.from(JSON.stringify({ nv, ni, b: S.b, mats: S.mats, bones: S.bones.map(b => [b.n, b.p, b.x, b.y, b.z, b.r]) })), pad = (4 - (head.length + 4) % 4) % 4, H = Buffer.concat([Buffer.alloc(4), head, Buffer.alloc(pad, 32)]); H.writeUInt32LE(head.length + pad);
  const p16 = new Uint16Array(nv * 3), nr = new Int8Array(nv * 4), ex = new Uint8Array(nv * 4), si = new Uint8Array(nv * 4), sw = new Uint8Array(nv * 4);
  rows.forEach(([m, [i, mt]], v) => { const p = m.pos[i], f = m.info[i]; for (let a = 0; a < 3; a++) { p16[v * 3 + a] = Math.round(clamp((p[a] + 1.5) / 5, 0, 1) * 65535); nr[v * 4 + a] = Math.round(f.g[a] * 127); } ex[v * 4] = mt; ex[v * 4 + 1] = f.ao * 255; ex[v * 4 + 2] = f.c * 127 + 128; f.s.forEach(([b, w], a) => { si[v * 4 + a] = b; sw[v * 4 + a] = Math.round(w * 255); }); });
  fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(path.join(OUT, id + '.bin'), Buffer.concat([H, ...[nr, ex, si, sw, p16, new Uint16Array(IX)].map(a => Buffer.from(a.buffer))])); console.log(id, nv, 'vertices', ni / 3, 'triangulos', Date.now() - t0, 'ms');
}
if (isMainThread) { if (process.argv[1] === fileURLToPath(import.meta.url)) { const q = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(CAST); await Promise.all([0, 1, 2, 3].map(async () => { while (q.length) { const id = q.shift(); await new Promise((r, j) => new Worker(fileURLToPath(import.meta.url), { workerData: id }).on('error', j).on('exit', r)); } })); } } else if (workerData) await build(workerData);
