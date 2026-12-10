// Converte o traço do dedo na tela numa trajetória 3D que a bola segue "direitinho".
// Ideia: o traço é comparado com a corda reta (bola -> ponto final). Para cada ponto do traço,
// achamos a profundidade correspondente na corda 3D (interpolação com correção de perspectiva)
// e desprojetamos o ponto da tela nessa profundidade. Assim, uma curva para o lado vira curva
// lateral da bola, e um arco para cima vira bola por cima da barreira.
import * as THREE from 'three';
import { BALL_R } from '../world/ball.js';

const tmpV = new THREE.Vector3();

function toNDC(p, vw, vh) { return new THREE.Vector2((p.x / vw) * 2 - 1, -(p.y / vh) * 2 + 1); }
function rayFromNDC(camera, ndc) {
  const o = camera.position.clone();
  const d = new THREE.Vector3(ndc.x, ndc.y, 0.5).unproject(camera).sub(o).normalize();
  return { o, d };
}
function hitPlaneZ(ray, z) { if (Math.abs(ray.d.z) < 1e-6) return null; const t = (z - ray.o.z) / ray.d.z; return t > 0 ? ray.o.clone().addScaledVector(ray.d, t) : null; }
function hitPlaneY(ray, y) { if (Math.abs(ray.d.y) < 1e-6) return null; const t = (y - ray.o.y) / ray.d.y; return t > 0 ? ray.o.clone().addScaledVector(ray.d, t) : null; }

// Reamostra a polilinha (pontos de tela) em n pontos igualmente espaçados e suaviza.
function resample(pts, n) {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
  const L = cum[cum.length - 1];
  const out = [];
  let j = 0;
  for (let k = 0; k < n; k++) {
    const s = (k / (n - 1)) * L;
    while (j < cum.length - 2 && cum[j + 1] < s) j++;
    const t = (s - cum[j]) / (cum[j + 1] - cum[j] || 1);
    out.push({ x: pts[j].x + (pts[j + 1].x - pts[j].x) * t, y: pts[j].y + (pts[j + 1].y - pts[j].y) * t });
  }
  for (let it = 0; it < 2; it++) for (let k = 1; k < n - 1; k++) { out[k].x = (out[k - 1].x + out[k].x * 2 + out[k + 1].x) / 4; out[k].y = (out[k - 1].y + out[k].y * 2 + out[k + 1].y) / 4; }
  return { pts: out, L };
}

// Ajusta o traço a UMA curva lisa (Bézier quadrática com as pontas fixas): rabiscos e zigue-zagues
// somem, uma curva bem feita continua curva. Traço quase reto ganha uma curvinha natural de "chute colocado".
function smoothStroke(pts, Bs, curl = 1) {
  const n = pts.length, E = pts[n - 1];
  let sx = 0, sy = 0, sw = 0;
  for (let i = 1; i < n - 1; i++) {
    const t = i / (n - 1), w = 2 * t * (1 - t);
    const rx = pts[i].x - (1 - t) * (1 - t) * Bs.x - t * t * E.x, ry = pts[i].y - (1 - t) * (1 - t) * Bs.y - t * t * E.y;
    sx += w * rx; sy += w * ry; sw += w * w;
  }
  const C = sw > 0 ? { x: sx / sw, y: sy / sw } : { x: (Bs.x + E.x) / 2, y: (Bs.y + E.y) / 2 };
  // curvinha automática: só quando o traço é praticamente reto
  const cx = E.x - Bs.x, cy = E.y - Bs.y, cl = Math.hypot(cx, cy) || 1;
  const nx = -cy / cl, ny = cx / cl;
  const mx = (Bs.x + E.x) / 2, my = (Bs.y + E.y) / 2;
  const dev = (C.x - mx) * nx + (C.y - my) * ny;
  const want = 0.22 * cl;   // desvio do ponto de controle = curva leve e bonita
  if (curl && Math.abs(dev) < want) {
    // a bola sai para o lado de dentro e "fecha" no canto para onde você mirou
    const sgn = Math.abs(dev) > 0.02 * cl ? Math.sign(dev) : (E.x > Bs.x + 0.04 * cl ? -1 : 1);
    const add = (want - Math.abs(dev)) * curl;
    C.x += nx * sgn * add; C.y += ny * sgn * add;
  }
  const out = [];
  for (let i = 0; i < n; i++) { const t = i / (n - 1); out.push({ x: (1 - t) * (1 - t) * Bs.x + 2 * t * (1 - t) * C.x + t * t * E.x, y: (1 - t) * (1 - t) * Bs.y + 2 * t * (1 - t) * C.y + t * t * E.y }); }
  return out;
}

export function projectToScreen(camera, p, vw, vh) {
  tmpV.copy(p).project(camera);
  return { x: (tmpV.x + 1) / 2 * vw, y: (1 - tmpV.y) / 2 * vh };
}

// Classifica o gesto: 'shot' (para o gol) ou 'dribble' (conduzir pelo chão).
export function classifyGesture(camera, swipe, vw, vh, goalZ = 0) {
  const e = swipe[swipe.length - 1];
  const ray = rayFromNDC(camera, toNDC(e, vw, vh));
  const g = hitPlaneY(ray, BALL_R);
  const onGoal = hitPlaneZ(ray, goalZ);
  if (onGoal && onGoal.y > 0.25 && Math.abs(onGoal.x) < 9 && onGoal.y < 6) return 'shot';
  if (g && g.z < goalZ + 0.5) return 'shot';
  return 'dribble';
}

/**
 * swipe: [{x,y,t}] em px de tela (t em ms). stats: { power 0..10, curve 0..10, precision 0..10 }
 * Retorna { pts, cum, L, v0, a, T, endVel, spinVis, power, curveAmt, target } ou null.
 */
export function computeShotPath(camera, swipe, vw, vh, ballPos, stats = {}, opts = {}) {
  if (swipe.length < 2) return null;
  const goalZ = opts.goalZ ?? 0;
  camera.updateMatrixWorld(); camera.updateProjectionMatrix();
  const B = ballPos.clone();
  const Bs = projectToScreen(camera, B, vw, vh);
  const raw = swipe.map((p) => ({ x: p.x, y: p.y }));
  // comprimento e velocidade do gesto
  let lenPx = 0; for (let i = 1; i < raw.length; i++) lenPx += Math.hypot(raw[i].x - raw[i - 1].x, raw[i].y - raw[i - 1].y);
  if (lenPx < Math.min(vw, vh) * 0.08) return null;
  const dur = Math.max(0.05, (swipe[swipe.length - 1].t - swipe[0].t) / 1000);
  const speedScreens = (lenPx / vh) / dur;
  const power = THREE.MathUtils.clamp((speedScreens - 0.6) / 2.6, 0, 1);
  // ancora o início do traço na bola (o fim continua onde o dedo saiu)
  const s0 = raw[0];
  const r0 = resample(raw, 40);
  const anchored = r0.pts.map((p, i) => { const k = Math.max(0, 1 - (i / 39) / 0.3); return { x: p.x + (Bs.x - s0.x) * k, y: p.y + (Bs.y - s0.y) * k }; });
  const pts2 = smoothStroke(anchored, Bs, opts.autoCurl ?? 1);
  const E = pts2[pts2.length - 1];
  // alvo: interseção do raio final com o plano da linha do gol (ou com o chão antes dele)
  const ray = rayFromNDC(camera, toNDC(E, vw, vh));
  let T = hitPlaneZ(ray, goalZ);
  let ground = false;
  if (!T || T.y < BALL_R) {
    const G = hitPlaneY(ray, BALL_R);
    if (!G) return null;
    T = G; ground = true;
  }
  if (T.z > B.z - 1.0) return null;          // não chuta para trás
  T.y = Math.min(T.y, 14);
  // erro de precisão (gira levemente a trajetória)
  const prec = stats.precision ?? 0;
  const errAng = 0.75 * (0.022 - 0.0019 * prec) * (0.4 + power) * (opts.noError ? 0 : 1);   // precisão +25%
  const yawErr = (Math.random() * 2 - 1) * errAng, pitchErr = (Math.random() * 2 - 1) * errAng * 0.6;
  // profundidade (espaço da câmera) dos extremos
  const view = camera.matrixWorldInverse;
  const wOf = (p) => -tmpV.copy(p).applyMatrix4(view).z;
  const wB = wOf(B), wT = wOf(T);
  const Es = projectToScreen(camera, T, vw, vh);
  const chord = { x: Es.x - Bs.x, y: Es.y - Bs.y }; const chordL2 = chord.x * chord.x + chord.y * chord.y || 1;
  const invProj = camera.projectionMatrixInverse, camWorld = camera.matrixWorld;
  const pts = [];
  let uMax = 0;
  for (let i = 0; i < pts2.length; i++) {
    const q = pts2[i];
    let u = ((q.x - Bs.x) * chord.x + (q.y - Bs.y) * chord.y) / chordL2;
    u = THREE.MathUtils.clamp(Math.max(u, uMax), 0, 1); uMax = u;
    if (i === 0) u = 0; if (i === pts2.length - 1) u = 1;
    const lam = (u * wB) / ((1 - u) * wT + u * wB);
    const X = B.clone().lerp(T, lam);
    const depth = wOf(X);
    // desprojeta q na profundidade "depth"
    const ndc = toNDC(q, vw, vh);
    const pv = new THREE.Vector3(ndc.x, ndc.y, 0.5).applyMatrix4(invProj);
    pv.multiplyScalar(depth / -pv.z);
    const P = pv.applyMatrix4(camWorld);
    pts.push({ P, X });
  }
  // limita a curva conforme o atributo "curva" e mantém acima do chão
  const curve = stats.curve ?? 0;
  const maxSide = (4.2 + 1.25 * curve) * (opts.curveMul ?? 1);
  const maxUp = 5.5 + 0.45 * curve;
  const gain = 1.7;   // amplia a curva desenhada: curvas bem maiores
  const dir = T.clone().sub(B); dir.y = 0; dir.normalize();
  const side = new THREE.Vector3(-dir.z, 0, dir.x);
  let ms = 0, mu = 0;
  for (const { P, X } of pts) { const d = P.clone().sub(X); ms = Math.max(ms, Math.abs(d.dot(side)) * gain); mu = Math.max(mu, d.y); }
  const ks = ms > maxSide ? maxSide / ms : 1, ku = mu > maxUp ? maxUp / mu : 1;
  const final = pts.map(({ P, X }) => {
    const d = P.clone().sub(X);
    const sd = d.dot(side), ud = d.y, fd = d.clone().sub(side.clone().multiplyScalar(sd)).setY(0);
    const out = X.clone().addScaledVector(side, sd * gain * ks).add(fd);
    out.y = X.y + ud * (ud > 0 ? ku : 1);
    out.y = Math.max(BALL_R, out.y);
    return out;
  });
  // aplica erro de precisão girando em torno da bola
  if (errAng > 0) {
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yawErr);
    const q2 = new THREE.Quaternion().setFromAxisAngle(side, pitchErr);
    for (const p of final) { const rel = p.clone().sub(B).applyQuaternion(q).applyQuaternion(q2); p.copy(B).add(rel); p.y = Math.max(BALL_R, p.y); }
  }
  // densifica (Catmull-Rom) para um voo suave
  const curveC = new THREE.CatmullRomCurve3(final, false, 'centripetal');
  const dense = curveC.getSpacedPoints(90);
  for (const p of dense) p.y = Math.max(BALL_R, p.y);
  const cum = [0];
  for (let i = 1; i < dense.length; i++) cum.push(cum[i - 1] + dense[i].distanceTo(dense[i - 1]));
  const L = cum[cum.length - 1];
  // velocidade
  const pw = stats.power ?? 0;
  const vMax = (28 + 27 * power) * (0.9 + 0.025 * pw);   // chutes bem mais fortes
  const v0 = Math.max(vMax, ground ? 16 : 23 + L * 0.18);
  const v1 = v0 * 0.84;
  const a = (v0 * v0 - v1 * v1) / (2 * L);
  const Tf = (v0 - v1) / a;
  const endDir = dense[dense.length - 1].clone().sub(dense[dense.length - 4]).normalize();
  const endVel = endDir.multiplyScalar(v1);
  if (ground) endVel.y = 0;
  // curvatura (para o giro visual e bônus de "curva")
  let curveAmt = 0;
  for (let i = 0; i < dense.length; i++) { const lam = cum[i] / L; const X = B.clone().lerp(dense[dense.length - 1], lam); const d = dense[i].clone().sub(X); curveAmt = Math.max(curveAmt, Math.abs(d.dot(side))); }
  const turn = (() => { const d0 = dense[3].clone().sub(dense[0]).setY(0).normalize(); const d1 = endDir.clone().setY(0).normalize(); return d0.x * d1.z - d0.z * d1.x; })();
  const spinVis = new THREE.Vector3(0, -turn * 40, 0).add(side.clone().multiplyScalar(-v0 * 0.6));
  return { pts: dense, cum, L, v0, a, T: Tf, endVel, spinVis, power, curveAmt, target: dense[dense.length - 1].clone(), ground, screen: pts2 };
}

// Condução: traço sobre o gramado → caminho rasteiro.
export function computeDribblePath(camera, swipe, vw, vh, ballPos) {
  if (swipe.length < 2) return null;
  const raw = swipe.map((p) => ({ x: p.x, y: p.y }));
  let lenPx = 0; for (let i = 1; i < raw.length; i++) lenPx += Math.hypot(raw[i].x - raw[i - 1].x, raw[i].y - raw[i - 1].y);
  if (lenPx < Math.min(vw, vh) * 0.05) return null;
  const dur = Math.max(0.05, (swipe[swipe.length - 1].t - swipe[0].t) / 1000);
  const speedScreens = (lenPx / vh) / dur;
  const Bs = projectToScreen(camera, ballPos, vw, vh);
  const r = resample(raw, 24).pts;
  const s0 = r[0];
  const pts = [];
  for (let i = 0; i < r.length; i++) {
    const k = Math.max(0, 1 - (i / 23) / 0.3);
    const q = { x: r[i].x + (Bs.x - s0.x) * k, y: r[i].y + (Bs.y - s0.y) * k };
    const g = hitPlaneY(rayFromNDC(camera, toNDC(q, vw, vh)), BALL_R);
    if (!g) break;
    pts.push(g);
  }
  if (pts.length < 2) return null;
  pts[0].copy(ballPos);
  // limita o comprimento da condução
  const maxLen = 16;
  const out = [pts[0]]; let acc = 0;
  for (let i = 1; i < pts.length; i++) {
    const d = pts[i].distanceTo(out[out.length - 1]);
    if (acc + d > maxLen) { out.push(out[out.length - 1].clone().lerp(pts[i], (maxLen - acc) / d)); break; }
    acc += d; out.push(pts[i]);
  }
  if (out.length < 2) return null;
  const curve = new THREE.CatmullRomCurve3(out, false, 'centripetal');
  const dense = curve.getSpacedPoints(40);
  const cum = [0]; for (let i = 1; i < dense.length; i++) cum.push(cum[i - 1] + dense[i].distanceTo(dense[i - 1]));
  const L = cum[cum.length - 1];
  const v0 = THREE.MathUtils.clamp(6 + speedScreens * 3.2, 7, 15);
  const v1 = 3.2;
  const a = Math.max(0.1, (v0 * v0 - v1 * v1) / (2 * L));
  const T = (v0 - v1) / a;
  const endVel = dense[dense.length - 1].clone().sub(dense[dense.length - 3]).normalize().multiplyScalar(v1);
  endVel.y = 0;
  return { pts: dense, cum, L, v0, a, T, endVel, spinVis: new THREE.Vector3(), ground: true, dribble: true, target: dense[dense.length - 1].clone() };
}

// Passe rasteiro em linha reta (tabelas).
export function groundPath(from, to, v0 = 15, v1 = 6) {
  const a0 = from.clone().setY(BALL_R), b0 = to.clone().setY(BALL_R);
  const n = 24, pts = [];
  for (let i = 0; i <= n; i++) pts.push(a0.clone().lerp(b0, i / n));
  const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + pts[i].distanceTo(pts[i - 1]));
  const L = Math.max(0.01, cum[cum.length - 1]);
  const a = Math.max(0.1, (v0 * v0 - v1 * v1) / (2 * L));
  const T = (v0 - v1) / a;
  const endVel = b0.clone().sub(a0).setY(0).normalize().multiplyScalar(v1);
  return { pts, cum, L, v0, a, T, endVel, spinVis: new THREE.Vector3(), ground: true, dribble: true, target: b0.clone() };
}

// Bola alçada (cruzamento de escanteio, cobrança de lateral): arco com curva lateral opcional.
export function loftPath(from, to, apex = 4, bend = 0, v0 = 20, v1 = 15) {
  const A = from.clone(), B = to.clone();
  const dir = B.clone().sub(A).setY(0).normalize();
  const side = new THREE.Vector3(-dir.z, 0, dir.x);
  const ctrl = A.clone().lerp(B, 0.5);
  ctrl.y = 2 * (Math.max(A.y, B.y) + apex) - (A.y + B.y) / 2;
  ctrl.addScaledVector(side, bend * 2);
  const curve = new THREE.QuadraticBezierCurve3(A, ctrl, B);
  const pts = curve.getSpacedPoints(60);
  for (const p of pts) p.y = Math.max(BALL_R, p.y);
  const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + pts[i].distanceTo(pts[i - 1]));
  const L = Math.max(0.01, cum[cum.length - 1]);
  const a = Math.max(0.1, (v0 * v0 - v1 * v1) / (2 * L));
  const T = (v0 - v1) / a;
  const endVel = pts[pts.length - 1].clone().sub(pts[pts.length - 3]).normalize().multiplyScalar(v1);
  return { pts, cum, L, v0, a, T, endVel, spinVis: side.clone().multiplyScalar(bend * 3), ground: false, dribble: true, cross: true, target: B.clone() };
}
