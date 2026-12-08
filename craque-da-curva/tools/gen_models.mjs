// tools/gen_models.mjs — Esculpe os jogadores por SDF (funções de distância), gera malhas com
// "surface nets", calcula pesos de esqueleto e grava binários em src/assets/.
//   node tools/gen_models.mjs
// Saída: body0.bin (alta), body1.bin (baixa), hair.bin (todos os cabelos e barbas).
import fs from 'node:fs';
import path from 'node:path';
import { JOINTS, BONES, BONE_INDEX, KEY, ARM_DIR_L, REGION, EYE_L, EYE_R, EYE_RADIUS, SLEEVE_CUT_L, SHORTS_CUT_L, SOCK_TOP_L, COLLAR } from '../src/chars/skeleton.js';

const OUT = path.resolve('src/assets');
fs.mkdirSync(OUT, { recursive: true });

// ---------------------------------------------------------------- primitivas SDF
const hyp = Math.hypot;
const sphere = (c, r) => (x, y, z) => hyp(x - c[0], y - c[1], z - c[2]) - r;
function ellipsoid(c, r, axes) {
  const [rx, ry, rz] = r;
  const [u, v, w] = axes || [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  return (x, y, z) => {
    const px = x - c[0], py = y - c[1], pz = z - c[2];
    const lx = px * u[0] + py * u[1] + pz * u[2];
    const ly = px * v[0] + py * v[1] + pz * v[2];
    const lz = px * w[0] + py * w[1] + pz * w[2];
    const k0 = hyp(lx / rx, ly / ry, lz / rz);
    const k1 = hyp(lx / (rx * rx), ly / (ry * ry), lz / (rz * rz));
    return k1 < 1e-9 ? -Math.min(rx, ry, rz) : k0 * (k0 - 1) / k1;
  };
}
function roundCone(a, b, r1, r2) {
  const bax = b[0] - a[0], bay = b[1] - a[1], baz = b[2] - a[2];
  const l2 = bax * bax + bay * bay + baz * baz;
  const rr = r1 - r2, a2 = l2 - rr * rr, il2 = 1 / l2;
  return (x, y, z) => {
    const pax = x - a[0], pay = y - a[1], paz = z - a[2];
    const yy = pax * bax + pay * bay + paz * baz;
    const zz = yy - l2;
    const qx = pax * l2 - bax * yy, qy = pay * l2 - bay * yy, qz = paz * l2 - baz * yy;
    const x2 = qx * qx + qy * qy + qz * qz;
    const y2 = yy * yy * l2, z2 = zz * zz * l2;
    const k = Math.sign(rr) * rr * rr * x2;
    if (Math.sign(zz) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - r2;
    if (Math.sign(yy) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - r1;
    return (Math.sqrt(x2 * a2 * il2) + yy * rr) * il2 - r1;
  };
}
const capsule = (a, b, r) => roundCone(a, b, r, r);
// meio-espaço: negativo do lado oposto à normal (mantém dot(p-o,n) <= 0)
const half = (o, n) => {
  const l = hyp(n[0], n[1], n[2]); const nx = n[0] / l, ny = n[1] / l, nz = n[2] / l;
  return (x, y, z) => (x - o[0]) * nx + (y - o[1]) * ny + (z - o[2]) * nz;
};
const smin = (a, b, k) => { if (k <= 0) return Math.min(a, b); const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const smax = (a, b, k) => -smin(-a, -b, k);
const inflate = (f, t) => (x, y, z) => f(x, y, z) - t;
const mir = (p) => [-p[0], p[1], p[2]];
const add = (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const norm = (a) => { const l = hyp(a[0], a[1], a[2]); return [a[0] / l, a[1] / l, a[2] / l]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
// ruído de valor 3D barato (para textura de cabelo cacheado)
function hash3(i, j, k) { let h = (i * 374761393 + j * 668265263 + k * 2147483647) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967295; }
function vnoise(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z);
  const fx = x - i, fy = y - j, fz = z - k;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy), sz = fz * fz * (3 - 2 * fz);
  const l = (a, b, t) => a + (b - a) * t;
  return l(l(l(hash3(i, j, k), hash3(i + 1, j, k), sx), l(hash3(i, j + 1, k), hash3(i + 1, j + 1, k), sx), sy),
           l(l(hash3(i, j, k + 1), hash3(i + 1, j, k + 1), sx), l(hash3(i, j + 1, k + 1), hash3(i + 1, j + 1, k + 1), sx), sy), sz);
}

// ---------------------------------------------------------------- anatomia
const { SH_L, EL_L, WR_L, HIP_L, KNEE_L, ANK_L } = KEY;
const D = ARM_DIR_L;                          // direção do braço esquerdo
const thighDirL = norm(sub(KNEE_L, HIP_L));
const shinDirL = norm(sub(ANK_L, KNEE_L));

// Cada parte: { f, bone }. Partes de pele formam o corpo; roupas são grupos à parte.
const skin = [];   // { f, bone, k }
const P = (f, bone, k = 0.02) => skin.push({ f, bone, k });
const sides = (fn) => { fn('L', (p) => p, (d) => d); fn('R', mir, (d) => [-d[0], d[1], d[2]]); };

// Tronco
const pelvis = ellipsoid([0, 0.955, -0.012], [0.155, 0.112, 0.11]);
const abdomen = ellipsoid([0, 1.105, 0.004], [0.138, 0.13, 0.098]);
const ribcage = ellipsoid([0, 1.29, -0.008], [0.162, 0.165, 0.108]);
const lats = ellipsoid([0, 1.315, -0.035], [0.172, 0.12, 0.088]);
P(pelvis, 'hips', 0.04); P(abdomen, 'spine', 0.05); P(ribcage, 'chest', 0.05); P(lats, 'chest', 0.04);
const torsoExtra = [];
sides((s, m, md) => {
  const glute = ellipsoid(m([0.066, 0.912, -0.058]), [0.08, 0.092, 0.074]); P(glute, 'hips', 0.03); torsoExtra.push({ f: glute, bone: 'hips', shirt: false });
  const pec = ellipsoid(m([0.07, 1.318, 0.05]), [0.086, 0.066, 0.056]); P(pec, 'chest', 0.03); torsoExtra.push({ f: pec, bone: 'chest', shirt: true });
  const trapIn = capsule(m([0.045, 1.468, -0.032]), m([0.13, 1.437, -0.024]), 0.05); P(trapIn, 'chest', 0.03); torsoExtra.push({ f: trapIn, bone: 'chest', shirt: true });
  const trapOut = capsule(m([0.12, 1.44, -0.022]), m([0.175, 1.425, -0.016]), 0.052); P(trapOut, 'shoulder' + s, 0.03); torsoExtra.push({ f: trapOut, bone: 'shoulder' + s, shirt: true });
  const delt = ellipsoid(m([0.192, 1.402, -0.008]), [0.066, 0.074, 0.066]); P(delt, 'upperArm' + s, 0.03); torsoExtra.push({ f: delt, bone: 'upperArm' + s, shirt: true });
  const obl = ellipsoid(m([0.1, 1.05, 0.0]), [0.06, 0.1, 0.085]); P(obl, 'spine', 0.04); torsoExtra.push({ f: obl, bone: 'spine', shirt: true });
});
// Pescoço e cabeça
const neck = roundCone([0, 1.42, -0.022], [0, 1.625, -0.002], 0.058, 0.05);
P(neck, 'neck', 0.03);
const cranium = ellipsoid([0, 1.70, -0.002], [0.086, 0.104, 0.1]);
P(cranium, 'head', 0.03);
P(ellipsoid([0, 1.638, 0.034], [0.067, 0.068, 0.07]), 'head', 0.04);           // rosto / mandíbula
P(sphere([0, 1.596, 0.066], 0.025), 'head', 0.03);                              // queixo
P(roundCone([0, 1.692, 0.09], [0, 1.655, 0.109], 0.009, 0.0135), 'head', 0.012); // nariz
P(sphere([0, 1.654, 0.104], 0.011), 'head', 0.008);
sides((s, m) => {
  P(ellipsoid(m([0.046, 1.67, 0.058]), [0.03, 0.022, 0.03]), 'head', 0.02);    // maçãs do rosto
  P(ellipsoid(m([0.0105, 1.652, 0.1]), [0.0095, 0.008, 0.008]), 'head', 0.008); // asas do nariz
  P(ellipsoid(m([0.087, 1.678, -0.002]), [0.013, 0.03, 0.02]), 'head', 0.008);  // orelhas
});
P(capsule([-0.04, 1.719, 0.086], [0.04, 1.719, 0.086], 0.011), 'head', 0.02);  // arco das sobrancelhas
const eyeSockets = [EYE_L, EYE_R].map((e) => sphere([e[0], e[1], e[2] + 0.005], 0.0158));
// pálpebras: cobrem o topo e a base do globo ocular (olhar natural, sem "olho arregalado")
sides((s, m) => {
  const e = m(EYE_L);
  const up = ellipsoid([e[0], e[1] + 0.0012, e[2] + 0.0008], [0.0168, 0.0142, 0.0141]);
  const upCut = half([0, e[1] + 0.0042, 0], [0, -1, 0]);
  skin.push({ f: (x, y, z) => Math.max(up(x, y, z), upCut(x, y, z)), bone: 'head', k: 0.004, lid: true });
  const lo = ellipsoid([e[0], e[1] - 0.001, e[2] + 0.0004], [0.0158, 0.0132, 0.0134]);
  const loCut = half([0, e[1] - 0.0072, 0], [0, 1, 0]);
  skin.push({ f: (x, y, z) => Math.max(lo(x, y, z), loCut(x, y, z)), bone: 'head', k: 0.004, lid: true });
});
// volume dos lábios (a cor é pintada no shader)
P(ellipsoid([0, 1.6275, 0.0955], [0.02, 0.0058, 0.0075]), 'head', 0.006);
P(ellipsoid([0, 1.6175, 0.0935], [0.018, 0.0062, 0.0075]), 'head', 0.006);

// Braços (pele) + mãos
const hands = [];  // { f, bone }
sides((s, m, md) => {
  const sh = m(SH_L), el = m(EL_L), wr = m(WR_L), d = md(D);
  const z = [0, 0, 1];
  const fwd = [0, 0, 0.012];
  P(roundCone(add(sh, d, 0.02), el, 0.049, 0.039), 'upperArm' + s, 0.03);
  P(roundCone(add(add(sh, d, 0.07), fwd), add(add(sh, d, 0.215), fwd), 0.044, 0.037), 'upperArm' + s, 0.03); // bíceps
  P(roundCone(add(add(sh, d, 0.08), [0, 0, -0.012]), add(add(sh, d, 0.22), [0, 0, -0.01]), 0.042, 0.035), 'upperArm' + s, 0.03); // tríceps
  P(roundCone(el, wr, 0.041, 0.028), 'foreArm' + s, 0.025);
  P(roundCone(add(el, d, 0.03), add(el, d, 0.14), 0.045, 0.034), 'foreArm' + s, 0.03);
  const w = norm(cross(d, z));
  hands.push({ f: ellipsoid(add(wr, d, 0.078), [0.082, 0.045, 0.024], [d, z, w]), bone: 'hand' + s });
  hands.push({ f: ellipsoid(add(wr, d, 0.04), [0.04, 0.036, 0.02], [d, z, w]), bone: 'hand' + s });
  hands.push({ f: capsule(add(add(wr, d, 0.03), z, 0.026), add(add(wr, d, 0.08), z, 0.04), 0.0125), bone: 'hand' + s });
});
// Pernas (pele)
sides((s, m, md) => {
  const hip = m(HIP_L), knee = m(KNEE_L), ank = m(ANK_L);
  P(roundCone(add(hip, [0, 0.02, 0]), knee, 0.086, 0.054), 'upperLeg' + s, 0.04);
  P(roundCone(m([0.098, 0.84, 0.03]), m([0.102, 0.585, 0.034]), 0.068, 0.048), 'upperLeg' + s, 0.04); // quadríceps
  P(roundCone(m([0.07, 0.86, -0.01]), m([0.085, 0.6, 0.0]), 0.06, 0.042), 'upperLeg' + s, 0.04);     // interno
  P(sphere(add(knee, [0, 0, 0.012]), 0.05), 'lowerLeg' + s, 0.03);
  P(roundCone(knee, ank, 0.048, 0.032), 'lowerLeg' + s, 0.03);
  P(ellipsoid(m([0.106, 0.355, -0.026]), [0.049, 0.1, 0.05]), 'lowerLeg' + s, 0.04); // panturrilha
});

// ---------------------------------------------------------------- roupas
// Camisa: tronco inflado, barra na cintura, gola aberta, mangas curtas.
const SHIRT_T = 0.011;
const shirtTorsoParts = [pelvis, abdomen, ribcage, lats, ...torsoExtra.filter((t) => t.shirt).map((t) => t.f)];
const shirtHem = half([0, 0.885, 0], [0, -1, 0]);       // mantém y >= 0.885
const sleeves = [];
sides((s, m, md) => {
  const sh = m(SH_L), d = md(D);
  const cut = add(sh, d, 0.165);
  const cone = roundCone(add(sh, d, -0.02), cut, 0.064, 0.055);
  const plane = half(cut, d);
  sleeves.push({ f: (x, y, z) => Math.max(cone(x, y, z), plane(x, y, z)), cut, d, bone: 'upperArm' + s });
});
const neckAxisA = [0, 1.40, -0.03], neckAxisB = [0, 1.62, 0.0];
const collarHole = capsule(neckAxisA, neckAxisB, 0.066);
function shirtTorso(x, y, z) {
  let d = 1e9;
  for (const f of shirtTorsoParts) d = smin(d, f(x, y, z) - SHIRT_T, 0.04);
  d = Math.max(d, shirtHem(x, y, z));
  d = smax(d, -collarHole(x, y, z), 0.006);
  return d;
}
function shirt(x, y, z) {
  let d = shirtTorso(x, y, z);
  for (const sl of sleeves) d = smin(d, sl.f(x, y, z), 0.012);
  return d;
}
// Calção: quadril inflado + pernas curtas.
const shortsParts = [];
sides((s, m, md) => {
  const hip = m(HIP_L), td = md(thighDirL);
  const cut = add(hip, td, 0.235);
  const cone = roundCone(add(hip, [0, 0.03, 0]), cut, 0.104, 0.09);
  const plane = half(cut, td);
  shortsParts.push({ f: (x, y, z) => Math.max(cone(x, y, z), plane(x, y, z)), cut, d: td, bone: 'upperLeg' + s });
});
const waist = half([0, 1.0, 0], [0, 1, 0]);
const gluteFs = torsoExtra.filter((t) => !t.shirt).map((t) => t.f);
function shorts(x, y, z) {
  let d = pelvis(x, y, z) - 0.016;
  for (const g of gluteFs) d = smin(d, g(x, y, z) - 0.014, 0.03);
  d = Math.max(d, waist(x, y, z));
  for (const sp of shortsParts) d = smin(d, sp.f(x, y, z), 0.03);
  return d;
}
// Meiões: canela + panturrilha inflados até abaixo do joelho.
const socksParts = [];
sides((s, m, md) => {
  const knee = m(KNEE_L), ank = m(ANK_L), sd = md(shinDirL);
  const shin = roundCone(knee, ank, 0.048 + 0.005, 0.032 + 0.005);
  const calf = ellipsoid(m([0.106, 0.355, -0.026]), [0.054, 0.105, 0.055]);
  const top = add(knee, sd, 0.075);
  const plane = half(top, [-sd[0], -sd[1], -sd[2]]);
  socksParts.push({ f: (x, y, z) => Math.max(smin(shin(x, y, z), calf(x, y, z), 0.04), plane(x, y, z)), top, d: sd, bone: 'lowerLeg' + s });
});
// Chuteiras
const bootParts = [];
sides((s, m) => {
  const ank = m(ANK_L);
  const heel = m([0.108, 0.052, -0.048]), toe = m([0.116, 0.038, 0.158]);
  const body = roundCone(heel, toe, 0.046, 0.04);
  const ankle = roundCone(add(ank, [0, 0.03, 0]), heel, 0.041, 0.045);
  const floor = half([0, 0.0, 0], [0, -1, 0]);
  bootParts.push({ f: (x, y, z) => Math.max(smin(body(x, y, z), ankle(x, y, z), 0.03), floor(x, y, z)), bone: 'foot' + s });
});

// ---------------------------------------------------------------- SDF final + regiões
function skinSDF(x, y, z) {
  let d = 1e9;
  for (const p of skin) if (!p.lid) d = smin(d, p.f(x, y, z), p.k);
  for (const e of eyeSockets) d = smax(d, -e(x, y, z), 0.006);
  for (const p of skin) if (p.lid) d = smin(d, p.f(x, y, z), p.k);
  return d;
}
function handsSDF(x, y, z) { let d = 1e9; for (const h of hands) d = smin(d, h.f(x, y, z), 0.015); return d; }
function socksSDF(x, y, z) { let d = 1e9; for (const s of socksParts) d = Math.min(d, s.f(x, y, z)); return d; }
function bootsSDF(x, y, z) { let d = 1e9; for (const b of bootParts) d = Math.min(d, b.f(x, y, z)); return d; }
function featSDF(list, x, y, z) { let d = 1e9; for (const f of list) d = Math.min(d, f(x, y, z)); return d; }

function bodySDF(x, y, z) {
  let d = skinSDF(x, y, z);
  d = smin(d, handsSDF(x, y, z), 0.014);
  d = Math.min(d, shirt(x, y, z), shorts(x, y, z), socksSDF(x, y, z));
  d = smin(d, bootsSDF(x, y, z), 0.006);
  return d;
}
function regionAt(x, y, z) {
  const e = 0.0016;
  const dSkin = skinSDF(x, y, z);
  const cands = [[bootsSDF(x, y, z), 'boots'], [socksSDF(x, y, z), 'socks'], [shorts(x, y, z), 'shorts'], [shirt(x, y, z), 'shirt'], [handsSDF(x, y, z), 'hands']];
  let best = 'skin', bd = dSkin;
  for (const [d, r] of cands) if (d < bd + e) { bd = Math.min(bd, d); best = r; }
  if (best === 'boots' && y < 0.017) best = 'sole';
  return REGION[best];
}

// Partes por osso (para pesos de pele)
const boneParts = {};
const addBP = (bone, f) => (boneParts[bone] = boneParts[bone] || []).push(f);
for (const p of skin) addBP(p.bone, p.f);
for (const h of hands) addBP(h.bone, h.f);
for (const s of sleeves) addBP(s.bone, s.f);
for (const s of shortsParts) addBP(s.bone, s.f);
for (const s of socksParts) addBP(s.bone, s.f);
for (const b of bootParts) addBP(b.bone, b.f);
const boneList = Object.keys(boneParts);

function weightsAt(x, y, z) {
  const ds = boneList.map((b) => { let d = 1e9; for (const f of boneParts[b]) d = Math.min(d, f(x, y, z)); return [b, d]; });
  let dmin = Infinity; for (const [, d] of ds) dmin = Math.min(dmin, d);
  const sigma = 0.02;
  let ws = ds.map(([b, d]) => [b, Math.exp(-Math.max(0, d - dmin) / sigma)]).filter(([, w]) => w > 0.03);
  ws.sort((a, b) => b[1] - a[1]); ws = ws.slice(0, 4);
  const sum = ws.reduce((s, [, w]) => s + w, 0);
  return ws.map(([b, w]) => [BONE_INDEX[b], w / sum]);
}

// ---------------------------------------------------------------- surface nets
function surfaceNets(sdf, bmin, bmax, h) {
  const nx = Math.ceil((bmax[0] - bmin[0]) / h) + 1, ny = Math.ceil((bmax[1] - bmin[1]) / h) + 1, nz = Math.ceil((bmax[2] - bmin[2]) / h) + 1;
  const F = new Float32Array(nx * ny * nz);
  const idx = (i, j, k) => i + nx * (j + ny * k);
  // grade grossa para pular regiões vazias
  const C = 4, H = h * C;
  for (let k0 = 0; k0 < nz; k0 += C) for (let j0 = 0; j0 < ny; j0 += C) for (let i0 = 0; i0 < nx; i0 += C) {
    const cx = bmin[0] + (i0 + C / 2) * h, cy = bmin[1] + (j0 + C / 2) * h, cz = bmin[2] + (k0 + C / 2) * h;
    const dc = sdf(cx, cy, cz);
    const far = Math.abs(dc) > H * 1.6;
    for (let k = k0; k < Math.min(k0 + C + 1, nz); k++) for (let j = j0; j < Math.min(j0 + C + 1, ny); j++) for (let i = i0; i < Math.min(i0 + C + 1, nx); i++) {
      const id = idx(i, j, k);
      if (far) { if (F[id] === 0) F[id] = dc; }
      else F[id] = sdf(bmin[0] + i * h, bmin[1] + j * h, bmin[2] + k * h);
    }
  }
  const cellVert = new Int32Array(nx * ny * nz).fill(-1);
  const verts = [];
  const corners = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]];
  const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const g = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let mask = 0;
    for (let c = 0; c < 8; c++) { const [a, b, cc] = corners[c]; g[c] = F[idx(i + a, j + b, k + cc)]; if (g[c] < 0) mask |= 1 << c; }
    if (mask === 0 || mask === 255) continue;
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (const [e0, e1] of edges) {
      const g0 = g[e0], g1 = g[e1];
      if ((g0 < 0) === (g1 < 0)) continue;
      const t = g0 / (g0 - g1);
      const p0 = corners[e0], p1 = corners[e1];
      sx += p0[0] + (p1[0] - p0[0]) * t; sy += p0[1] + (p1[1] - p0[1]) * t; sz += p0[2] + (p1[2] - p0[2]) * t; n++;
    }
    cellVert[idx(i, j, k)] = verts.length;
    verts.push([bmin[0] + (i + sx / n) * h, bmin[1] + (j + sy / n) * h, bmin[2] + (k + sz / n) * h]);
  }
  const quads = [];
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const v0 = F[idx(i, j, k)] < 0;
    if (v0 !== (F[idx(i + 1, j, k)] < 0)) quads.push([cellVert[idx(i, j - 1, k - 1)], cellVert[idx(i, j, k - 1)], cellVert[idx(i, j, k)], cellVert[idx(i, j - 1, k)]]);
    if (v0 !== (F[idx(i, j + 1, k)] < 0)) quads.push([cellVert[idx(i - 1, j, k - 1)], cellVert[idx(i, j, k - 1)], cellVert[idx(i, j, k)], cellVert[idx(i - 1, j, k)]]);
    if (v0 !== (F[idx(i, j, k + 1)] < 0)) quads.push([cellVert[idx(i - 1, j - 1, k)], cellVert[idx(i, j - 1, k)], cellVert[idx(i, j, k)], cellVert[idx(i - 1, j, k)]]);
  }
  // projeta vértices na superfície e calcula normais pelo gradiente
  const normals = verts.map((v) => projectVertex(v, sdf, h));
  const tris = [];
  const dist2 = (a, b) => { const p = verts[a], q = verts[b]; return (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2; };
  for (const q of quads) {
    if (q.some((v) => v < 0)) continue;
    const t = dist2(q[0], q[2]) < dist2(q[1], q[3]) ? [[q[0], q[1], q[2]], [q[0], q[2], q[3]]] : [[q[0], q[1], q[3]], [q[1], q[2], q[3]]];
    for (const tri of t) {
      const [a, b, c] = tri.map((i) => verts[i]);
      const fn = cross(sub(b, a), sub(c, a));
      const na = normals[tri[0]], nb = normals[tri[1]], nc = normals[tri[2]];
      const dot = fn[0] * (na[0] + nb[0] + nc[0]) + fn[1] * (na[1] + nb[1] + nc[1]) + fn[2] * (na[2] + nb[2] + nc[2]);
      tris.push(dot < 0 ? [tri[0], tri[2], tri[1]] : tri);
    }
  }
  return { verts, normals, tris };
}

// ---------------------------------------------------------------- projeção e refinamento
function gradAt(sdf, x, y, z, e) { return [sdf(x + e, y, z) - sdf(x - e, y, z), sdf(x, y + e, z) - sdf(x, y - e, z), sdf(x, y, z + e) - sdf(x, y, z - e)]; }
function projectVertex(v, sdf, h) {
  const e = h * 0.25;
  for (let it = 0; it < 3; it++) {
    const f = sdf(v[0], v[1], v[2]); const gr = gradAt(sdf, v[0], v[1], v[2], e);
    const l2 = (gr[0] * gr[0] + gr[1] * gr[1] + gr[2] * gr[2]) / (4 * e * e);
    if (l2 < 1e-6) break;
    const s = f / l2 / (2 * e);
    const step = [gr[0] * s, gr[1] * s, gr[2] * s];
    const sl = hyp(step[0], step[1], step[2]);
    const lim = h * 0.6; const sc = sl > lim ? lim / sl : 1;
    v[0] -= step[0] * sc; v[1] -= step[1] * sc; v[2] -= step[2] * sc;
  }
  return norm(gradAt(sdf, v[0], v[1], v[2], e));
}
// Subdivide triângulos nas fronteiras entre regiões (bordas de cor nítidas, sem serrilhado).
function refineBorders(mesh, sdf, regionFn, h, iters) {
  const { verts, normals } = mesh; let tris = mesh.tris;
  const regs = verts.map((v) => regionFn(v[0], v[1], v[2]));
  for (let it = 0; it < iters; it++) {
    const hh = h / (2 ** (it + 1));
    const mids = new Map();
    const key = (a, b) => (a < b ? a * 4194304 + b : b * 4194304 + a);
    for (const t of tris) {
      if (regs[t[0]] === regs[t[1]] && regs[t[1]] === regs[t[2]]) continue;
      mids.set(key(t[0], t[1]), -1); mids.set(key(t[1], t[2]), -1); mids.set(key(t[2], t[0]), -1);
    }
    const mid = (a, b) => {
      const k = key(a, b); const v = mids.get(k);
      if (v === undefined) return null;
      if (v >= 0) return v;
      const p = [(verts[a][0] + verts[b][0]) / 2, (verts[a][1] + verts[b][1]) / 2, (verts[a][2] + verts[b][2]) / 2];
      const n = projectVertex(p, sdf, hh);
      verts.push(p); normals.push(n); regs.push(regionFn(p[0], p[1], p[2]));
      mids.set(k, verts.length - 1);
      return verts.length - 1;
    };
    const out = [];
    for (const [a, b, c] of tris) {
      const ab = mid(a, b), bc = mid(b, c), ca = mid(c, a);
      const n = (ab !== null) + (bc !== null) + (ca !== null);
      if (n === 0) out.push([a, b, c]);
      else if (n === 3) out.push([a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca]);
      else if (n === 1) {
        if (ab !== null) out.push([a, ab, c], [ab, b, c]);
        else if (bc !== null) out.push([a, b, bc], [a, bc, c]);
        else out.push([a, b, ca], [ca, b, c]);
      } else {
        if (ca === null) out.push([ab, b, bc], [a, ab, bc], [a, bc, c]);
        else if (ab === null) out.push([bc, c, ca], [b, bc, ca], [b, ca, a]);
        else out.push([ca, a, ab], [c, ca, ab], [c, ab, b]);
      }
    }
    tris = out;
  }
  mesh.tris = tris;
  mesh.regions = regs;
  return mesh;
}

// ---------------------------------------------------------------- gravação
function writeMesh(file, mesh, { skinned, regionFn, weightFn }) {
  const { verts, normals, tris } = mesh;
  const n = verts.length;
  const bmin = [Infinity, Infinity, Infinity], bmax = [-Infinity, -Infinity, -Infinity];
  for (const v of verts) for (let a = 0; a < 3; a++) { bmin[a] = Math.min(bmin[a], v[a]); bmax[a] = Math.max(bmax[a], v[a]); }
  const big = n > 65535;
  const parts = [];
  const head = Buffer.alloc(48);
  head.write('CDCM', 0); head.writeUInt32LE(n, 4); head.writeUInt32LE(tris.length * 3, 8);
  head.writeUInt32LE((skinned ? 1 : 0) | (big ? 2 : 0) | (regionFn ? 4 : 0), 12);
  for (let a = 0; a < 3; a++) { head.writeFloatLE(bmin[a], 16 + a * 4); head.writeFloatLE(bmax[a], 28 + a * 4); }
  parts.push(head);
  const pos = Buffer.alloc(n * 6);
  verts.forEach((v, i) => { for (let a = 0; a < 3; a++) pos.writeUInt16LE(Math.round(((v[a] - bmin[a]) / (bmax[a] - bmin[a] || 1)) * 65535), i * 6 + a * 2); });
  parts.push(pos, Buffer.alloc((4 - (pos.length % 4)) % 4));
  const nor = Buffer.alloc(n * 4);
  normals.forEach((v, i) => { for (let a = 0; a < 3; a++) nor.writeInt8(Math.max(-127, Math.min(127, Math.round(v[a] * 127))), i * 4 + a); });
  parts.push(nor);
  if (skinned) {
    const si = Buffer.alloc(n * 4), sw = Buffer.alloc(n * 4);
    verts.forEach((v, i) => {
      const w = weightFn(v[0], v[1], v[2]);
      let acc = 0;
      w.forEach(([b, wt], k) => { si.writeUInt8(b, i * 4 + k); const q = k === w.length - 1 ? 255 - acc : Math.round(wt * 255); acc += q; sw.writeUInt8(q, i * 4 + k); });
    });
    parts.push(si, sw);
  }
  if (regionFn) {
    const rg = Buffer.alloc(Math.ceil(n / 4) * 4);
    verts.forEach((v, i) => rg.writeUInt8(mesh.regions ? mesh.regions[i] : regionFn(v[0], v[1], v[2]), i));
    parts.push(rg);
  }
  const ib = Buffer.alloc(tris.length * 3 * (big ? 4 : 2));
  let o = 0;
  for (const t of tris) for (const i of t) { if (big) ib.writeUInt32LE(i, o); else ib.writeUInt16LE(i, o); o += big ? 4 : 2; }
  parts.push(ib);
  const buf = Buffer.concat(parts);
  fs.writeFileSync(path.join(OUT, file), buf);
  return buf.length;
}
// vários meshes num arquivo: [u32 count][u32 len][bytes]...
function packMeshes(file, list) {
  const bufs = [];
  const hdr = Buffer.alloc(4); hdr.writeUInt32LE(list.length, 0); bufs.push(hdr);
  for (const name of list) {
    const b = fs.readFileSync(path.join(OUT, name)); fs.rmSync(path.join(OUT, name));
    const l = Buffer.alloc(4); l.writeUInt32LE(b.length, 0); bufs.push(l, b, Buffer.alloc((4 - (b.length % 4)) % 4));
  }
  fs.writeFileSync(path.join(OUT, file), Buffer.concat(bufs));
}

// ---------------------------------------------------------------- cabelos e barbas
const HC = [0, 1.70, -0.002];   // centro do crânio
function hairline(x, y, z, drop = 0) {
  // Linha do cabelo: alta na testa, desce nas laterais e na nuca.
  const lx = x - HC[0], ly = y - HC[1], lz = z - HC[2];
  const r = hyp(lx, lz) || 1e-6;
  const c = lz / r;   // +1 frente, -1 trás
  let hline = 0.0 + 0.036 * Math.max(c, 0) ** 0.8 - 0.07 * Math.max(-c, 0) ** 1.2;
  const sideAmt = Math.max(0, 1 - Math.abs(c - 0.25) / 0.35);
  hline -= 0.012 * sideAmt;  // costeletas
  // não cobre a orelha
  const ear = hyp(Math.abs(lx) - 0.087, ly + 0.022, lz + 0.002) - 0.042;
  return Math.max(hline - drop - ly, -ear);
}
const crown = (t) => (x, y, z) => cranium(x, y, z) - t;
// casca de cabelo que afina até a linha do cabelo (sem "capacete")
const shell = (t, drop = 0, taper = 0.02, noise = 0) => (x, y, z) => {
  const hl = hairline(x, y, z, drop);
  const k = Math.min(1, Math.max(0, -hl / taper)); const s = k * k * (3 - 2 * k);
  const n = noise ? noise * vnoise(x * 160, y * 160, z * 160) : 0;
  const th = 0.0016 + (t - 0.0016 + n) * s;
  return smax(cranium(x, y, z) - th, hl, 0.002);
};
const hairStyles = {
  curto: shell(0.0105, 0, 0.022, 0.0018),
  raspado: shell(0.0042, 0.003, 0.012),
  topete: (x, y, z) => {
    let d = shell(0.009, 0, 0.02)(x, y, z);
    d = smin(d, ellipsoid([0, 1.775, 0.035], [0.064, 0.05, 0.078])(x, y, z), 0.04);
    d = smin(d, ellipsoid([0, 1.80, 0.05], [0.05, 0.03, 0.055])(x, y, z), 0.02);
    return smax(d, hairline(x, y, z), 0.004);
  },
  blackpower: (x, y, z) => {
    const n = vnoise(x * 70, y * 70, z * 70) * 0.012 + vnoise(x * 180, y * 180, z * 180) * 0.004;
    const d = sphere([0, 1.735, -0.012], 0.128)(x, y, z) - n;
    return smax(d, hairline(x, y, z, -0.004), 0.006);
  },
  moicano: (x, y, z) => {
    const sides = shell(0.0035, 0.006, 0.01)(x, y, z);
    const ridge = Math.max(Math.abs(x) - 0.019 + 0.0008 * vnoise(y * 300, z * 300, 1), crown(0.034)(x, y, z));
    return Math.min(sides, smax(ridge, hairline(x, y, z, 0.02), 0.004));
  },
  cacheado: (x, y, z) => {
    const n = vnoise(x * 120, y * 120, z * 120) * 0.011;
    return smax(crown(0.02 + n)(x, y, z), hairline(x, y, z, -0.002), 0.005);
  },
  coque: (x, y, z) => {
    let d = shell(0.009, 0, 0.02)(x, y, z);
    d = smin(d, sphere([0, 1.79, -0.075], 0.036)(x, y, z), 0.02);
    return smax(d, hairline(x, y, z), 0.004);
  },
  longo: (x, y, z) => {
    let d = crown(0.012 + 0.002 * vnoise(x * 150, y * 150, z * 150))(x, y, z);
    // mechas até a nuca/ombro (atrás das orelhas)
    const back = ellipsoid([0, 1.64, -0.055], [0.098, 0.1, 0.07])(x, y, z);
    d = smin(d, Math.max(back, z - 0.0), 0.03);
    const hl = hairline(x, y, z);
    return smax(d, Math.min(hl, Math.max(z + 0.01, 1.555 - y)), 0.004);
  },
};
const beardStyles = {
  barba: (x, y, z) => {
    const jaw = ellipsoid([0, 1.634, 0.032], [0.07, 0.07, 0.072])(x, y, z) - 0.006;
    const chin = sphere([0, 1.596, 0.066], 0.031)(x, y, z);
    let d = smin(jaw, chin, 0.02);
    d = Math.max(d, y - 1.668 + Math.max(0, z - 0.06) * 0.5);       // abaixo das maçãs
    d = Math.max(d, -(z - 0.0));                                   // só na frente
    d = smax(d, -ellipsoid([0, 1.622, 0.1], [0.026, 0.013, 0.03])(x, y, z), 0.004); // boca livre
    return d;
  },
  cavanhaque: (x, y, z) => {
    const chin = sphere([0, 1.598, 0.068], 0.029)(x, y, z);
    const must = capsule([-0.02, 1.637, 0.1], [0.02, 1.637, 0.1], 0.0055)(x, y, z);
    let d = Math.min(Math.max(chin, y - 1.612, -(z - 0.045)), must);
    return d;
  },
  bigode: (x, y, z) => capsule([-0.022, 1.636, 0.1], [0.022, 1.636, 0.1], 0.0058)(x, y, z),
};

// ---------------------------------------------------------------- execução
const t0 = Date.now();
const bmin = [-0.7, -0.004, -0.2], bmax = [0.7, 1.83, 0.24];
for (const [file, h, ref] of [['body0.bin', 0.0095, 2], ['body1.bin', 0.017, 1]]) {
  const m = refineBorders(surfaceNets(bodySDF, bmin, bmax, h), bodySDF, regionAt, h, ref);
  const size = writeMesh(file, m, { skinned: true, regionFn: regionAt, weightFn: weightsAt });
  console.log(`${file}: ${m.verts.length} vértices, ${m.tris.length} triângulos, ${(size / 1024).toFixed(0)} KB (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
}
const hmin = [-0.17, 1.53, -0.18], hmax = [0.17, 1.9, 0.17];
const names = [];
// remove triângulos escondidos dentro da cabeça
function dropHidden(m, inside) {
  const keep = m.tris.filter((t) => !t.every((i) => inside(m.verts[i])));
  const map = new Map(); const verts = [], normals = [];
  const tris = keep.map((t) => t.map((i) => { if (!map.has(i)) { map.set(i, verts.length); verts.push(m.verts[i]); normals.push(m.normals[i]); } return map.get(i); }));
  return { verts, normals, tris };
}
const insideHead = (v) => skinSDF(v[0], v[1], v[2]) < -0.0035;
for (const [name, f] of Object.entries(hairStyles)) {
  const m = dropHidden(surfaceNets(f, hmin, hmax, 0.0045), insideHead);
  writeMesh(`hair_${name}.tmp`, m, { skinned: false }); names.push(`hair_${name}.tmp`);
  console.log(`cabelo ${name}: ${m.verts.length} vértices`);
}
for (const [name, f] of Object.entries(beardStyles)) {
  const m = dropHidden(surfaceNets(f, [-0.11, 1.55, -0.02], [0.11, 1.72, 0.14], 0.0032), insideHead);
  writeMesh(`beard_${name}.tmp`, m, { skinned: false }); names.push(`beard_${name}.tmp`);
  console.log(`barba ${name}: ${m.verts.length} vértices`);
}
packMeshes('hair.bin', names);
fs.writeFileSync(path.join(OUT, 'hair_names.json'), JSON.stringify({ hair: Object.keys(hairStyles), beard: Object.keys(beardStyles) }));
console.log(`pronto em ${((Date.now() - t0) / 1000).toFixed(1)}s`);
