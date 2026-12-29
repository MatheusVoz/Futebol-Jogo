// Lutadores originais: corpo montado por código + animação por poses.
// Convenção: o modelo olha para +Z; o lado esquerdo dele fica em +X.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const grad = new THREE.DataTexture(new Uint8Array([95, 170, 255]), 3, 1, THREE.RedFormat);
grad.minFilter = grad.magFilter = THREE.NearestFilter; grad.needsUpdate = true;

const outline = new THREE.MeshBasicMaterial({ color: 0x0d0f14, side: THREE.BackSide });
outline.onBeforeCompile = s => {
  s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normalize(normal) * 0.0155;');
};

// acabamento de quadrinho impresso: sombra colorida, retícula de pontos e luz de contorno
const ink = m => { m.onBeforeCompile = s => {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj;').replace('#include <opaque_fragment>', `
    vec3 nV = normalize(vViewPosition); float lit = dot(reflectedLight.directDiffuse, vec3(.333)) / max(.02, dot(diffuseColor.rgb, vec3(.333)));
    float wob = sin(vObj.x * 47. + vObj.y * 31.) * .05 + sin(vObj.z * 53. - vObj.y * 67.) * .05; float sh = 1. - smoothstep(.28, .62, lit + wob);
    vec2 gp = mat2(.78, -.62, .62, .78) * gl_FragCoord.xy / 4.6; float dt = length(fract(gp) - .5);
    vec3 deep = diffuseColor.rgb * vec3(.40, .27, .52) + vec3(.02, .0, .05);
    outgoingLight = mix(outgoingLight, deep, sh * .82); float mid = smoothstep(.55, .75, lit + wob) * (1. - smoothstep(.85, 1.15, lit + wob));
    outgoingLight = mix(outgoingLight, deep, step(dt, .31) * mid * .55);
    float rim = pow(1. - max(0., dot(normalize(normal), nV)), 3.2); outgoingLight += step(.42, rim) * (1. - sh * .5) * vec3(1., .62, .32) * .38 + totalEmissiveRadiance;
    #include <opaque_fragment>`);
}; return m; };
const toon = (color, o = {}) => ink(new THREE.MeshToonMaterial({ color, gradientMap: grad, ...o }));
const paint = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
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

function addPart(parent, geo, mat, p = [0, 0, 0], r = [0, 0, 0], s = 1, line = true) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(...p); m.rotation.set(...r);
  Array.isArray(s) ? m.scale.set(...s) : m.scale.setScalar(s);
  m.castShadow = true;
  if (line && !mat.transparent) { const o = new THREE.Mesh(geo, outline); m.add(o); }
  parent.add(m);
  return m;
}

const add = addPart;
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

function basicBody(j, b, m, no = '') {
  const add = (p, g, mt, ...r) => mt && mt !== 0 ? addPart(p, g, mt, ...r) : null;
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

// rosto desenhado a tinta e colado na frente da cabeça
function inkFace(p, r, pos, scale, draw) {
  const map = paint(512, 512, draw), m = addPart(p, new THREE.SphereGeometry(r * 1.02, 24, 18, Math.PI / 2 - 1.05, 2.1, 0.55, 1.95), new THREE.MeshBasicMaterial({ map, transparent: true, alphaTest: 0.35 }), pos, [0, 0, 0], scale, false); m.castShadow = false; return m;
}
const stroke = (x, w, pts, close, fill) => { x.beginPath(); pts.forEach((p, i) => i ? (p.length > 2 ? x.quadraticCurveTo(...p) : x.lineTo(...p)) : x.moveTo(...p)); if (close) x.closePath(); if (fill) { x.fillStyle = fill; x.fill(); } if (w) { x.lineWidth = w; x.lineJoin = x.lineCap = 'round'; x.strokeStyle = '#140d12'; x.stroke(); } };
const mirror = (x, f) => { f(1); x.save(); x.translate(512, 0); x.scale(-1, 1); f(-1); x.restore(); };
function chain(j, p, pos, n, len, r0, r1, mats, flat = 0.45) { let q = p; const out = []; for (let i = 0; i < n; i++) { const g = new THREE.Group(); if (i) g.position.y = -len; else g.position.set(...pos); q.add(g); const r = r0 + (r1 - r0) * i / (n - 1); add(g, G.box(r * 2, len * 1.12, r * 2 * flat, Math.min(r * flat * 0.8, 0.02)), mats[i % mats.length], [0, -len / 2, 0]); out.push(g); q = g; } (j.chains ||= []).push(out); return out; }
function shape(pts, depth, bevel = 0.012) { const sh = new THREE.Shape(); pts.forEach((p, i) => i ? (p.length > 4 ? sh.bezierCurveTo(...p) : p.length > 2 ? sh.quadraticCurveTo(...p) : sh.lineTo(...p)) : sh.moveTo(...p)); return new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 14 }).translate(0, 0, -depth / 2); }

// ---------------------------------------------------------------- elenco
const leafGeo = shape([[0, 0], [0.1, 0.13, 0, 0.34], [-0.1, 0.13, 0, 0]], 0.008, 0.006);
const petalGeo = (() => { const g = shape([[0, 0], [0.2, 0.1, 0.15, 0.3], [0.09, 0.42, 0, 0.47], [-0.09, 0.42, -0.15, 0.3], [-0.2, 0.1, 0, 0]], 0.012, 0.012), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + Math.sin(p.getY(i) * 5) * 0.09 - p.getX(i) ** 2 * 2); g.computeVertexNormals(); return g; })();

export const ROSTER = [
  {
    id: 'lume', name: 'Lume', title: 'A acendedora de postes', color: 0xf4ff5a, css: '#e9f24a', scale: 1,
    speed: 6.4, power: 1.06, armor: 0.96, stats: [3, 5, 4],
    pName: 'Dardos de Luz', uName: 'Enxame Aceso', pDesc: 'Cinco vaga-lumes que perseguem o rival', uDesc: 'O pote abre e o enxame inteiro sai para caçar',
    line: 'Guardei a última luz da cidade. Vem buscar.', lore: 'Acendia os postes de Cinzar. Quando as luzes morreram, guardou os vaga-lumes na própria cabeça.',
    make() {
      const b = { leg: 0.42, torso: 0.42, arm: 0.28, shoulder: 0.165, waist: 0.125, hip: 0.085, armR: 0.044, legR: 0.062, foot: 1.45, fist: 1.15 };
      const { root, j } = skeleton(b), coat = toon(0x1c7a80, { side: THREE.DoubleSide }), dk = toon(0x173238), bone = toon(0xf6ead0), brass = toon(0xe0992a), red = toon(0xe2402c), li = glow(0xf7ff6e), night = toon(0x123039);
      basicBody(j, b, { torso: coat, hips: dk, skin: dk, arm: coat, fore: coat, hand: bone, leg: bone, shin: dk, foot: red });
      // casaco comprido aberto na frente
      add(j.hips, new THREE.CylinderGeometry(0.14, 0.31, 0.5, 18, 3, true, 0.5, Math.PI * 2 - 1).translate(0, -0.2, 0), coat, [0, 0.06, 0], [0, 0, 0], [1, 1, 0.85]);
      add(j.sp, new THREE.CylinderGeometry(0.2, 0.15, 0.13, 16, 1, true, 0.6, Math.PI * 2 - 1.2), coat, [0, b.torso + 0.02, -0.01]);
      for (const y of [0.1, 0.2, 0.3]) add(j.sp, G.ball(0.021), brass, [0.045, y, 0.1 + y * 0.03], [0, 0, 0], 1, false);
      add(j.hips, G.tor(0.135, 0.022), brass, [0, 0.06, 0], [Math.PI / 2, 0, 0], [1, 0.8, 1]);
      // cachecol comprido
      add(j.sp, G.tor(0.115, 0.05), red, [0, b.torso + 0.03, 0.01], [Math.PI / 2, 0, 0], [1, 1, 1.1]); chain(j, j.sp, [0.07, b.torso, -0.13], 7, 0.12, 0.075, 0.05, [red, red, bone]);
      // cabeça: pote de vidro com a noite dentro
      const jar = new THREE.Group(); jar.position.set(0, 0.07, 0); j.hd.add(jar);
      add(jar, G.lathe([[0.001, 0], [0.14, 0.005], [0.2, 0.05], [0.225, 0.16], [0.215, 0.29], [0.15, 0.37], [0.135, 0.41], [0.001, 0.41]]), night);
      add(jar, G.tor(0.142, 0.022), bone, [0, 0.4, 0], [Math.PI / 2, 0, 0]);
      const lid = new THREE.Group(); lid.position.set(0.02, 0.45, 0); lid.rotation.z = -0.2; jar.add(lid); add(lid, G.cyl(0.155, 0.165, 0.075, 20), brass); add(lid, G.cyl(0.11, 0.14, 0.04, 20), brass, [0, 0.055, 0]); add(lid, G.tor(0.07, 0.014, Math.PI), dk, [0, 0.075, 0]);
      const gl = new THREE.MeshBasicMaterial({ color: 0xd8fff6, transparent: true, opacity: 0.55, depthWrite: false }); add(jar, G.cap(0.013, 0.15), gl, [0.135, 0.22, 0.165], [0.05, 0, 0.12], 1, false); add(jar, G.ball(0.018), gl, [0.12, 0.1, 0.18], [0, 0, 0], 1, false);
      j.eyes = [1, -1].map(s => add(jar, G.ball(0.045), li, [s * 0.082, 0.19, 0.195], [0, 0, 0], [0.8, 1.3, 0.5], false));
      j.flies = Array.from({ length: 11 }, (_, i) => add(jar, G.ball(0.011 + (i % 3) * 0.005, 8, 6), li, [0, 0, 0], [0, 0, 0], 1, false));
      // luva-lampião no braço direito
      const l = new THREE.Group(); l.position.y = -0.12; j.eR.add(l); add(l, G.cyl(0.1, 0.125, 0.24, 6), brass); add(l, G.cyl(0.108, 0.118, 0.15, 6), li, [0, -0.01, 0], [0, 0, 0], 1, false);
      for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + 0.52; add(l, G.cap(0.012, 0.18), dk, [Math.sin(a) * 0.118, 0, Math.cos(a) * 0.118], [0, 0, 0], 1, false); } add(l, G.cone(0.13, 0.09, 6), dk, [0, 0.15, 0]); add(l, G.cyl(0.13, 0.13, 0.03, 6), dk, [0, -0.13, 0]);
      return { root, j };
    },
  },
  {
    id: 'bumbo', name: 'Bumbo', title: 'O boi que virou tambor', color: 0xff7a1f, css: '#ff8a2a', scale: 1.12,
    speed: 4.9, power: 1.2, armor: 0.84, stats: [5, 2, 5],
    pName: 'Batida de Chão', uName: 'Cortejo do Fim do Mundo', pDesc: 'Bate na própria barriga: onda de som pelo chão', uDesc: 'Quatro ondas gigantes no compasso',
    line: 'Meu cortejo não para. Nem com o mundo acabando.', lore: 'Mestre de cortejo. Cada fita do chapéu é de alguém que dançou com ele antes da queda.',
    make() {
      const b = { leg: 0.33, torso: 0.6, arm: 0.33, shoulder: 0.4, waist: 0.2, hip: 0.15, armR: 0.088, legR: 0.12, foot: 1.35 };
      const { root, j } = skeleton(b), skin = toon(0x7a4227), wood = toon(0xe8521b), skinD = toon(0xffe9c4), blue = toon(0x1546a8), gold = toon(0xf6b51e), blk = toon(0x1c1524), rope = toon(0xf8f0dc), pink = toon(0xff4f86), grn = toon(0x16a06a);
      basicBody(j, b, { hips: blue, skin, arm: skin, shoulder: gold, fore: skin, leg: blue, shin: blue, foot: blk });
      // o tronco é o tambor
      const head = paint(256, 256, (x) => { x.fillStyle = '#ffe9c4'; x.fillRect(0, 0, 256, 256); x.strokeStyle = '#e8521b'; x.lineWidth = 9; x.beginPath(); x.arc(128, 128, 84, 0, 7); x.stroke(); x.fillStyle = '#1546a8'; for (let i = 0; i < 8; i++) { x.save(); x.translate(128, 128); x.rotate(i * Math.PI / 4); x.beginPath(); x.moveTo(0, -72); x.lineTo(15, -34); x.lineTo(0, -20); x.lineTo(-15, -34); x.fill(); x.restore(); } x.fillStyle = '#ff4f86'; x.beginPath(); x.arc(128, 128, 15, 0, 7); x.fill(); });
      const d = j.belly = new THREE.Group(); d.position.set(0, 0.29, 0.02); d.rotation.x = Math.PI / 2 - 0.08; j.sp.add(d);
      add(d, G.lathe([[0.001, -0.25], [0.36, -0.25], [0.4, -0.12], [0.41, 0], [0.4, 0.12], [0.36, 0.25], [0.001, 0.25]]), wood); add(d, new THREE.CylinderGeometry(0.34, 0.34, 0.02, 30), toon(0xffffff, { map: head }), [0, 0.262, 0], [0, 0, 0], 1, false);
      for (const y of [0.25, -0.25]) add(d, G.tor(0.365, 0.034), blue, [0, y, 0], [Math.PI / 2, 0, 0]);
      for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283; add(d, G.cap(0.011, 0.42), rope, [Math.cos(a) * 0.415, 0, Math.sin(a) * 0.415], [i % 2 ? 0.3 : -0.3, -a, 0], 1, false); }
      // punhos-baqueta de feltro
      for (const k of ['L', 'R']) { add(j['e' + k], G.cyl(0.115, 0.095, 0.13, 14), gold, [0, -0.2, 0]); add(j['h' + k], G.ball(0.165, 18, 14), k === 'L' ? pink : rope, [0, -0.07, 0], [0, 0, 0], [1, 0.95, 1]); add(j['h' + k], G.tor(0.11, 0.02), blk, [0, 0.055, 0], [Math.PI / 2, 0, 0]); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; add(j['l' + k], G.box(0.07, 0.17, 0.02, 0.008), [gold, pink, grn][i % 3], [Math.sin(a) * 0.125, -0.27, Math.cos(a) * 0.125], [-0.25, a, 0], 1, false).rotation.order = 'YXZ'; } }
      // cabeça com chapéu de boi, espelhos e fitas
      j.hd.position.set(0, 0.68, 0.1);
      add(j.hd, G.ball(0.15, 24, 18), skin, [0, 0.1, 0], [0, 0, 0], [1.05, 1, 1]); add(j.hd, G.ball(0.052), skin, [0, 0.075, 0.15], [0, 0, 0], [1.25, 0.85, 0.9]);
      inkFace(j.hd, 0.15, [0, 0.1, 0], [1.05, 1, 1], x => { mirror(x, () => { stroke(x, 12, [[70, 215], [130, 150, 212, 232], [150, 272, 70, 215]], 1, '#fff8e8'); x.fillStyle = '#140d12'; x.beginPath(); x.arc(158, 215, 25, 0, 7); x.fill(); stroke(x, 0, [[40, 168], [130, 84, 236, 188], [226, 212], [130, 138, 48, 200]], 1, '#140d12'); }); });
      add(j.hd, shape([[0, 0.02], [0.05, 0.06, 0.13, 0.035], [0.2, 0.02, 0.21, 0.075], [0.21, -0.03, 0.12, -0.04], [0.05, -0.045, 0, -0.02], [-0.05, -0.045, -0.12, -0.04], [-0.21, -0.03, -0.21, 0.075], [-0.2, 0.02, -0.13, 0.035], [-0.05, 0.06, 0, 0.02]], 0.05), blk, [0, 0.03, 0.155]);
      add(j.hd, G.lathe([[0.001, 0.2], [0.07, 0.19], [0.17, 0.11], [0.21, 0.0], [0.215, -0.02], [0.001, -0.02]]), blk, [0, 0.19, -0.01]); add(j.hd, G.tor(0.21, 0.03), gold, [0, 0.185, -0.01], [Math.PI / 2, 0, 0]);
      for (let i = 0; i < 7; i++) { const a = (i - 3) * 0.42; add(j.hd, G.ball(0.034), i % 2 ? pink : grn, [Math.sin(a) * 0.185, 0.27, Math.cos(a) * 0.185 - 0.01], [0, a, 0], [1, 1, 0.5], false); } add(j.hd, shape([[0, 0.09], [0.022, 0.026], [0.085, 0.02], [0.035, -0.02], [0.055, -0.08], [0, -0.045], [-0.055, -0.08], [-0.035, -0.02], [-0.085, 0.02], [-0.022, 0.026], [0, 0.09]], 0.02, 0.006), gold, [0, 0.335, 0.13], [-0.75, 0, 0]);
      for (const s of [1, -1]) add(j.hd, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0.15, 0.27, 0], [0.3, 0.27, 0.02], [0.4, 0.37, 0.05], [0.38, 0.52, 0.08]].map(p => new THREE.Vector3(p[0] * s, p[1], p[2]))), 14, 0.042, 9), rope), add(j.hd, G.cone(0.043, 0.13, 9), gold, [s * 0.37, 0.57, 0.09], [0.15, 0, s * 0.16]);
      for (let i = 0; i < 13; i++) { const a = 1.15 + i / 12 * 3.98; const c = chain(j, j.hd, [Math.sin(a) * 0.205, 0.17, Math.cos(a) * 0.205], 3, 0.15, 0.026, 0.022, [[gold], [pink], [grn], [rope], [blue]][i % 5], 0.3); c[0].rotation.order = 'YXZ'; c[0].userData.y = a; }
      return { root, j };
    },
  },
  {
    id: 'cipo', name: 'Cipó', title: 'A última flor morde', color: 0xff4d86, css: '#ff5f93', scale: 1.08,
    speed: 5.4, power: 0.95, armor: 1.03, stats: [4, 3, 4],
    pName: 'Laço de Raiz', uName: 'Mata Fechada', pDesc: 'Puxa o rival para perto e fura a defesa', uDesc: 'Raízes cercam o rival e devolvem vida ao Cipó',
    line: 'O passarinho não gostou de você.', lore: 'Nasceu num quintal soterrado. A flor é o rosto, a raiz é o braço, e o passarinho manda nos dois.',
    make() {
      const b = { leg: 0.4, torso: 0.5, arm: 0.385, shoulder: 0.23, waist: 0.12, hip: 0.095, armR: 0.05, legR: 0.062, foot: 1.2 };
      const { root, j } = skeleton(b), bark = toon(0x8a5a35), dk = toon(0x3d2a26), leaf = toon(0x1f9a56), lime = toon(0xa9d83a), pet = toon(0xff3f7c, { side: THREE.DoubleSide }), wood = toon(0xf0c584), yel = toon(0xffc928), eye = glow(0xc9ffd0);
      basicBody(j, b, { torso: bark, hips: dk, skin: leaf, arm: bark, fore: bark, leg: dk, shin: bark, foot: dk });
      j.hd.position.set(0, 0.55, 0.13); add(j.sp, G.limb(0.2, 0.07, 0.075, 0.09), leaf, [0, 0.62, 0.1], [0.5, 0, 0]);
      // flor carnívora em volta da máscara
      j.petals = []; for (let r = 0; r < 2; r++) for (let i = 0; i < 6; i++) { const g = new THREE.Group(); g.position.set(0, 0.12, -0.03 - r * 0.03); g.rotation.z = i / 6 * 6.283 + r * 0.52; j.hd.add(g); const q = new THREE.Group(); q.position.y = 0.1; g.add(q); add(q, petalGeo, pet, [0, 0, 0], [0, 0, 0], r ? 0.95 : 0.78); for (let k = 0; k < 3; k++) add(q, G.ball(0.017, 8, 6), yel, [(k - 1) * 0.045, 0.16 + k % 2 * 0.07, 0.085], [0, 0, 0], [1, 1, 0.4], false); j.petals.push([q, r]); }
      add(j.hd, G.lathe([[0.001, -0.17], [0.07, -0.15], [0.125, -0.02], [0.14, 0.1], [0.1, 0.22], [0.001, 0.25]]), wood, [0, 0.1, 0.05], [0, 0, 0], [1, 1, 0.75]);
      for (const s of [1, -1]) { add(j.hd, G.ball(0.045), dk, [s * 0.058, 0.155, 0.137], [0, s * 0.4, s * 0.35], [1, 1.35, 0.4], false); add(j.hd, G.ball(0.019), eye, [s * 0.056, 0.15, 0.155], [0, 0, 0], [1, 1.2, 0.5], false); }
      add(j.hd, shape([[-0.07, 0.01], [-0.035, -0.02], [-0.015, 0.012], [0.015, -0.022], [0.04, 0.012], [0.075, -0.015], [0.05, -0.045], [0.01, -0.055], [-0.05, -0.04]], 0.01, 0.003), dk, [0, 0.035, 0.143], [0.2, 0, 0], 1, false);
      // braço esquerdo de cipós trançados, garras de raiz
      for (const seg of ['aL', 'eL']) for (let i = 0; i < 3; i++) { const o = i / 3 * 6.283, pts = []; for (let k = 0; k <= 8; k++) { const a = o + k * 0.75; pts.push(new THREE.Vector3(Math.sin(a) * 0.062, -k / 8 * b.arm, Math.cos(a) * 0.062)); } add(j[seg], new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 18, 0.03, 7), i ? leaf : lime); }
      for (const k of ['L', 'R']) { add(j['h' + k], G.ball(0.075), k === 'L' ? leaf : bark, [0, -0.03, 0]); for (let i = 0; i < 4; i++) { const a = (i - 1.5) * 0.45; add(j['h' + k], G.cone(0.028, 0.2, 7), k === 'L' ? lime : wood, [Math.sin(a) * 0.08, -0.13, 0.03], [Math.PI + 0.35, 0, a]); } add(j['f' + k], G.cone(0.03, 0.17, 6), dk, [0.06, -0.06, 0.2], [1.6, 0, -0.35]); add(j['f' + k], G.cone(0.03, 0.17, 6), dk, [-0.06, -0.06, 0.2], [1.6, 0, 0.35]); }
      for (let i = 0; i < 11; i++) { const a = i / 11 * 6.283; add(j.hips, leafGeo, i % 2 ? lime : leaf, [Math.sin(a) * 0.115, 0.06, Math.cos(a) * 0.1], [Math.PI * 0.87, a, 0], 1.15).rotation.order = 'YXZ'; }
      // cogumelos e o passarinho no ombro
      for (const [x, y, z, r] of [[-0.25, 0.47, -0.05, 0.085], [-0.31, 0.39, 0.03, 0.06], [-0.18, 0.52, -0.1, 0.055]]) { add(j.sp, G.cyl(0.02, 0.026, 0.09), wood, [x, y, z]); add(j.sp, G.lathe([[0.001, 0.75], [0.6, 0.55], [1, 0], [0.9, -0.1], [0.001, -0.05]]), yel, [x, y + 0.04, z], [0, 0, 0.15], r); }
      const p = j.bird = new THREE.Group(); p.position.set(0.24, 0.52, 0.02); j.sp.add(p); const blu = toon(0x2aa9f2); add(p, G.ball(0.062), blu, [0, 0.05, 0], [0.35, 0, 0], [0.9, 0.9, 1.15]); add(p, G.ball(0.048), blu, [0, 0.115, 0.035]); add(p, G.cone(0.018, 0.06, 6), yel, [0, 0.11, 0.095], [Math.PI / 2, 0, 0]); add(p, G.box(0.05, 0.012, 0.11, 0.005), blu, [0, 0.055, -0.1], [0.4, 0, 0]); for (const s of [1, -1]) add(p, G.ball(0.011, 8, 6), dk, [s * 0.03, 0.128, 0.066], [0, 0, 0], 1, false);
      return { root, j };
    },
  },
  {
    id: 'mare', name: 'Maré', title: 'A onda que ficou de pé', color: 0x35c8ff, css: '#3fd0ff', scale: 1.04,
    speed: 5.8, power: 1.05, armor: 0.95, stats: [4, 4, 3],
    pName: 'Quebra-Mar', uName: 'Olho do Redemoinho', pDesc: 'Uma onda alta que empurra tudo', uDesc: 'Redemoinho que persegue e prende o rival',
    line: 'O mar secou. Eu não.', lore: 'Pescadora que penteou a última onda do planeta no próprio cabelo e nunca mais a soltou.',
    make() {
      const b = { leg: 0.44, torso: 0.46, arm: 0.28, shoulder: 0.235, waist: 0.155, hip: 0.115, armR: 0.066, legR: 0.105, foot: 1.05, fist: 1.2 };
      const { root, j } = skeleton(b), skin = toon(0xa9643f), navy = toon(0x14306e), wave = toon(0x1c7fd6), aqua = toon(0x4fd6e8), foam = toon(0xfdfcf0), shell = toon(0xff7f6b), cream = toon(0xffe6c2), rope = toon(0xe5b45a);
      basicBody(j, b, { torso: navy, hips: navy, skin, arm: skin, fore: skin, hand: skin, leg: navy, shin: skin, foot: skin });
      add(j.hd, G.ball(0.152, 24, 18), skin, [0, 0.13, 0], [0, 0, 0], [0.95, 1.08, 1]); add(j.hd, G.ball(0.095), skin, [0, 0.035, 0.045], [0, 0, 0], [1.05, 0.8, 1]); add(j.hd, G.ball(0.026), skin, [0, 0.105, 0.155], [0, 0, 0], [1.2, 0.8, 0.9], false);
      inkFace(j.hd, 0.152, [0, 0.13, 0], [0.95, 1.08, 1], x => { x.fillStyle = '#fdfcf0'; for (const [a, c] of [[290, 32], [338, 20]]) { x.fillRect(40, a, 150, c * 0.6); x.fillRect(322, a, 150, c * 0.6); } mirror(x, () => { stroke(x, 15, [[62, 206], [120, 166, 216, 236], [130, 276, 62, 206]], 1, '#fff'); x.fillStyle = '#1596c8'; x.beginPath(); x.arc(150, 222, 24, 0, 7); x.fill(); x.fillStyle = '#140d12'; x.beginPath(); x.arc(152, 222, 12, 0, 7); x.fill(); stroke(x, 0, [[44, 160], [130, 118, 232, 206], [222, 220], [130, 150, 50, 186]], 1, '#140d12'); }); stroke(x, 12, [[196, 432], [250, 414, 322, 440]]); });
      for (const s of [1, -1]) { add(j.hd, G.ball(0.03), skin, [s * 0.145, 0.12, 0], [0, 0, 0], [0.5, 1.2, 0.9]); add(j.hd, G.tor(0.03, 0.009), rope, [s * 0.155, 0.065, 0.01], [0, 0.4, 0]); }
      // cabelo: uma onda inteira quebrando para a frente (perfil no plano z/y)
      const crest = [[0.12, 0.02], [0.17, 0.11, 0.08, 0.17], [0.1, 0.33, 0.27, 0.36], [0.38, 0.36, 0.38, 0.24], [0.49, 0.42, 0.3, 0.53], [0.02, 0.66, -0.2, 0.42], [-0.38, 0.2, -0.36, -0.12], [-0.34, -0.26, -0.24, -0.3], [-0.24, -0.1, -0.13, -0.05], [-0.05, 0.02, 0.12, 0.02]];
      const h = new THREE.Group(); h.position.set(0, 0.16, 0); h.rotation.y = -Math.PI / 2; j.hd.add(h); add(h, shape(crest, 0.2, 0.05), wave); add(h, shape(crest, 0.36, 0.035), aqua, [-0.02, -0.01, 0], [0, 0, 0], [0.8, 0.82, 1]); add(h, shape(crest, 0.42, 0.02), navy, [-0.05, -0.015, 0], [0, 0, 0], [0.55, 0.52, 1]);
      for (const [x, y, z, r] of [[0.38, 0.25, 0, 0.062], [0.36, 0.32, 0.09, 0.055], [0.36, 0.33, -0.09, 0.055], [0.41, 0.39, 0.02, 0.065], [0.33, 0.47, 0.08, 0.05], [0.31, 0.48, -0.08, 0.05], [0.31, 0.23, 0.07, 0.035], [0.4, 0.16, -0.03, 0.028], [-0.27, -0.3, 0, 0.055], [-0.22, -0.34, 0.05, 0.035]]) add(h, G.ball(r, 12, 9), foam, [x, y, z]);
      // concha gigante no braço direito
      const c = new THREE.Group(); c.position.set(-0.02, -0.17, 0); j.eR.add(c); [[0.19, 0], [0.155, 0.13], [0.115, 0.235], [0.08, 0.315], [0.05, 0.375]].forEach(([r, y], i) => { add(c, G.ball(r, 16, 12), i % 2 ? cream : shell, [-0.02 * i, y, -0.015 * i], [0, 0, 0], [1, 0.62, 1]); if (i < 3) for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283 + i; add(c, G.cone(0.03 - i * 0.006, 0.11, 6), cream, [Math.sin(a) * r, y + 0.02, Math.cos(a) * r], [Math.PI / 2 - 0.5, a, 0]).rotation.order = 'YXZ'; } }); add(c, G.tor(0.11, 0.035), cream, [0, -0.09, 0.01], [Math.PI / 2, 0, 0]);
      for (const y of [-0.05, -0.1, -0.15, -0.2]) add(j.eL, G.tor(0.066 - y * -0.03, 0.017), foam, [0, y, 0], [Math.PI / 2 + 0.2, 0, 0], 1, false);
      // rede e boias
      for (let i = 0; i < 3; i++) add(j.hips, G.tor(0.17 + i * 0.02, 0.014), rope, [0, 0.03 - i * 0.065, 0], [Math.PI / 2 + (i - 1) * 0.12, 0, 0], [1, 0.85, 1]); for (const a of [0.5, 1.1, -0.7, 2.6, -2.2]) add(j.hips, G.ball(0.045), shell, [Math.sin(a) * 0.2, -0.1, Math.cos(a) * 0.17]);
      add(j.sp, G.tor(0.2, 0.028), rope, [0, 0.25, 0], [Math.PI / 2, 0.75, 0], [1.05, 0.68, 1]); for (const k of ['L', 'R']) { add(j['k' + k], G.tor(0.068, 0.02), rope, [0, -0.36, 0], [Math.PI / 2, 0, 0]); add(j['l' + k], G.tor(0.105, 0.024), foam, [0, -0.38, 0], [Math.PI / 2, 0, 0]); }
      return { root, j };
    },
  },
  {
    id: 'orbita', name: 'Órbita', title: 'Um planeta de mau humor', color: 0xb67bff, css: '#c08cff', scale: 1.05,
    speed: 5.3, power: 1.06, armor: 1.02, stats: [5, 3, 3],
    pName: 'Poço de Gravidade', uName: 'Queda das Luas', pDesc: 'Esfera lenta que suga quem está perto', uDesc: 'Pedaços da lua caem sobre o rival',
    line: 'Você está na minha frente. Isso é um erro de rota.', lore: 'Um planeta vizinho que desceu para reclamar do barulho. A tempestade no rosto é o olho dele.',
    make() {
      const b = { leg: 0.44, torso: 0.48, arm: 0.31, shoulder: 0.27, waist: 0.14, hip: 0.13, armR: 0.056, legR: 0.08, foot: 1.5 };
      const { root, j } = skeleton(b), bone = toon(0xf6e8cf), vio = toon(0x5a2ca8), blk = toon(0x120d1f), gold = toon(0xffb52b), li = glow(0xe6b0ff), teal = toon(0x18b5a4);
      // peças soltas: o corpo é mantido no lugar só pela gravidade
      const sky = paint(512, 256, (x, w, h) => { const c = ['#4a1f96', '#8b46d8', '#ff8a5c', '#ffd08a', '#a04be0', '#5a2ca8', '#ff6f7d', '#3a1878']; for (let y = 0; y < h; y++) { const q = y / h * 9 + Math.sin(y * 0.09) * 0.4; x.fillStyle = c[Math.floor(q) % c.length]; for (let i = 0; i < w; i += 4) x.fillRect(i, y + Math.sin(i * 0.05 + y * 0.03) * 5, 4, 2); } const e = [128, 122]; for (const [r, f] of [[50, '#ffe9b8'], [42, '#e2402c'], [31, '#ffb52b'], [21, '#fff6dc'], [13, '#120d1f']]) { x.fillStyle = f; x.beginPath(); x.ellipse(e[0], e[1], r, r * 0.82, -0.18, 0, 7); x.fill(); } stroke(x, 0, [[66, 78], [128, 62, 196, 106], [190, 116], [128, 84, 66, 92]], 1, '#120d1f'); });
      j.hd.position.y = 0.6; const pl = add(j.hd, G.ball(0.235, 30, 22), toon(0xffffff, { map: sky }), [0, 0.12, 0]); pl.castShadow = true;
      j.ring = new THREE.Group(); j.ring.position.y = 0.12; j.ring.rotation.set(0.32, 0, 0.36); j.hd.add(j.ring); for (const [r, t, m] of [[0.42, 0.028, gold], [0.355, 0.034, teal], [0.3, 0.012, bone]]) add(j.ring, G.tor(r, t), m, [0, 0, 0], [Math.PI / 2, 0, 0], [1, 1, 0.28]);
      // buraco negro no peito, segurando placas
      add(j.sp, G.ball(0.125), new THREE.MeshBasicMaterial({ color: 0x05030a }), [0, 0.28, 0]); j.disc = new THREE.Group(); j.disc.position.y = 0.28; j.disc.rotation.set(1.15, 0.2, 0); j.sp.add(j.disc); add(j.disc, G.tor(0.17, 0.022), li, [0, 0, 0], [0, 0, 0], [1, 1, 0.3], false); add(j.disc, G.tor(0.215, 0.01), gold, [0, 0, 0], [0, 0, 0], [1, 1, 0.3], false);
      for (const s of [1, -1]) { add(j.sp, shape([[0, 0.2], [0.13, 0.22], [0.17, 0.08], [0.1, -0.2], [0.03, -0.1], [0.07, 0.03]], 0.06, 0.02), bone, [s * 0.07, 0.3, 0.05], [0, s * 0.35, 0], [s, 1, 1]).material = bone; add(j.sp, shape([[0, 0.2], [0.14, 0.2], [0.15, 0], [0.04, -0.22], [0, -0.2]], 0.05, 0.02), vio, [s * 0.02, 0.29, -0.15], [0, 0, 0], [s, 1, 1]); }
      add(j.hips, G.cone(0.17, 0.26, 6), vio, [0, -0.03, 0], [Math.PI, 0, 0], [1, 1, 0.8]); add(j.hips, G.tor(0.17, 0.03), gold, [0, 0.09, 0], [Math.PI / 2, 0, 0], [1, 0.8, 1]);
      for (const k of ['L', 'R']) { const s = k === 'L' ? 1 : -1; add(j['a' + k], G.lathe([[0.001, 0.13], [0.09, 0.1], [0.14, 0], [0.13, -0.04], [0.001, -0.02]]), vio, [s * 0.05, 0.02, 0], [0, 0, s * -0.35]); add(j['a' + k], G.tor(0.135, 0.02), gold, [s * 0.05, 0, 0], [Math.PI / 2, s * 0.35, 0]);
        add(j['a' + k], new THREE.IcosahedronGeometry(0.045, 0), teal, [0, -0.22, 0]); add(j['e' + k], G.lathe([[0.001, 0], [0.075, 0], [0.11, -0.17], [0.12, -0.2], [0.001, -0.2]]), bone, [0, -0.06, 0]); add(j['e' + k], G.tor(0.112, 0.022), gold, [0, -0.25, 0], [Math.PI / 2, 0, 0]);
        add(j['h' + k], G.box(0.17, 0.16, 0.17, 0.055), vio, [0, -0.07, 0.01]); for (let i = 0; i < 4; i++) add(j['h' + k], G.cap(0.026, 0.055), vio, [(i - 1.5) * 0.046, -0.13, 0.065], [0.5, 0, 0]); add(j['h' + k], G.cap(0.03, 0.06), vio, [-s * 0.095, -0.07, 0.06], [0.3, 0, s * 0.6]);
        add(j['l' + k], new THREE.IcosahedronGeometry(0.06, 0), teal, [0, -0.2, 0]); add(j['k' + k], new THREE.IcosahedronGeometry(0.085, 0), gold, [0, 0, 0.02]); add(j['k' + k], G.lathe([[0.001, 0], [0.115, 0], [0.09, -0.2], [0.075, -0.3], [0.001, -0.3]]), bone, [0, -0.12, 0]); add(j['k' + k], G.tor(0.112, 0.024), vio, [0, -0.13, 0], [Math.PI / 2, 0, 0]); add(j['f' + k], shape([[-0.12, 0.06], [0.05, 0.08], [0.15, 0.0, 0.3, 0.06], [0.3, -0.05, 0.24, -0.06], [-0.12, -0.06]], 0.1, 0.02), vio, [0, -0.02, 0], [0, -Math.PI / 2, 0]); }
      j.moons = new THREE.Group(); j.moons.position.y = 0.2; j.sp.add(j.moons); for (let i = 0; i < 3; i++) { const a = i / 3 * 6.283; add(j.moons, new THREE.IcosahedronGeometry(0.055 + i * 0.014, 1), [bone, teal, gold][i], [Math.cos(a) * 0.6, i * 0.09, Math.sin(a) * 0.6]); }
      return { root, j };
    },
  },
  {
    id: 'ferrugem', name: 'Ferrugem', title: 'A escavadeira que comeu Cinzar', color: 0xff5a2e, css: '#ff5a35', scale: 1.5, boss: true,
    speed: 4.3, power: 1.14, armor: 0.84, stats: [5, 2, 5],
    pName: 'Cuspe de Escória', uName: 'Fome de Fornalha', pDesc: 'Bolas de metal derretido em arco', uDesc: 'Colunas de fogo abrem o chão inteiro',
    line: 'Ainda tem gente nas janelas. Escuta.', lore: 'Foi feita para cavar. Esqueceram de desligar. Carrega nas costas o último bairro que engoliu.',
    make() {
      const b = { leg: 0.33, torso: 0.56, arm: 0.35, shoulder: 0.38, waist: 0.25, hip: 0.19, armR: 0.07, legR: 0.11, depth: 0.85, foot: 1 };
      const { root, j } = skeleton(b), rust = toon(0xb8431c), iron = toon(0x59616b), dk = toon(0x23242c), hot = glow(0xffb347), yel = toon(0xf0ad1c), brick = toon(0xd9c3a0), roof = toon(0x2f7f86);
      const hz = toon(0xffffff, { map: paint(128, 128, x => { x.fillStyle = '#f0ad1c'; x.fillRect(0, 0, 128, 128); x.fillStyle = '#23242c'; for (let i = -2; i < 4; i++) { x.beginPath(); x.moveTo(i * 64, 128); x.lineTo(i * 64 + 32, 128); x.lineTo(i * 64 + 160, 0); x.lineTo(i * 64 + 128, 0); x.fill(); } }) });
      basicBody(j, b, { torso: dk, hips: iron, skin: dk, arm: dk, fore: dk, leg: iron, shin: rust });
      // barriga-fornalha
      add(j.sp, G.ball(0.34, 22, 16), rust, [0, 0.2, 0.03], [0, 0, 0], [1.05, 0.9, 0.9]); const f = new THREE.Group(); f.position.set(0, 0.2, 0.27); f.rotation.x = 0.05; j.sp.add(f); add(f, G.cyl(0.2, 0.215, 0.12, 10), iron, [0, 0, 0], [Math.PI / 2, 0, 0]); add(f, G.cyl(0.155, 0.155, 0.02, 20), hot, [0, 0, 0.065], [Math.PI / 2, 0, 0], 1, false);
      for (let i = 0; i < 5; i++) { const x = (i - 2) * 0.062; add(f, G.cone(0.03, 0.13, 4), dk, [x, 0.095, 0.08], [Math.PI, 0.78, 0], 1, false); add(f, G.cone(0.03, 0.13, 4), dk, [x + 0.03, -0.095, 0.08], [0, 0.78, 0], 1, false); }
      // cabeça: caçamba com um farol só, bem na frente e baixa
      j.hd.position.set(0, 0.5, 0.26); const jaw = shape([[-0.13, 0.1], [0.1, 0.12], [0.22, 0.02], [0.2, -0.06], [0.05, -0.1], [-0.1, -0.06]], 0.4, 0.02);
      add(j.hd, jaw, yel, [0, 0.12, 0.05], [0, -Math.PI / 2, 0]); add(j.hd, G.box(0.42, 0.05, 0.3, 0.02), dk, [0, 0.0, 0.1]); j.jaw = new THREE.Group(); j.jaw.position.set(0, -0.01, -0.02); j.hd.add(j.jaw); add(j.jaw, G.box(0.5, 0.11, 0.38, 0.03), hz, [0, -0.07, 0.17]); for (let i = -2; i <= 2; i++) { add(j.jaw, G.cone(0.045, 0.15, 4), brick, [i * 0.1, 0.02, 0.34], [0.15, 0.78, 0]); if (Math.abs(i) < 2) add(j.hd, G.cone(0.035, 0.1, 4), brick, [i * 0.1 + 0.05, 0.0, 0.25], [Math.PI, 0.78, 0]); }
      add(j.hd, G.cyl(0.105, 0.12, 0.1, 18), iron, [0.08, 0.25, 0.14], [Math.PI / 2 + 0.05, 0, 0]); add(j.hd, G.cyl(0.08, 0.08, 0.02, 18), hot, [0.08, 0.25, 0.2], [Math.PI / 2 + 0.05, 0, 0], 1, false); add(j.hd, G.ball(0.028), dk, [0.08, 0.25, 0.215], [0, 0, 0], [1, 1.6, 0.4], false); add(j.hd, G.box(0.27, 0.05, 0.13, 0.015), rust, [0.08, 0.345, 0.17], [0.2, 0, -0.22]);
      // o bairro engolido nas costas
      const city = new THREE.Group(); city.position.set(0, 0.46, -0.2); city.rotation.x = -0.12; j.sp.add(city); add(city, G.box(0.8, 0.12, 0.4, 0.04), rust, [0, -0.03, 0]);
      const win = toon(0xffffff, { map: paint(64, 128, x => { x.fillStyle = '#d9c3a0'; x.fillRect(0, 0, 64, 128); for (let a = 0; a < 3; a++) for (let c = 0; c < 6; c++) { x.fillStyle = (a * 7 + c * 5) % 3 ? '#3a2530' : '#ffd23e'; x.fillRect(7 + a * 19, 8 + c * 20, 12, 13); } }) });
      for (const [x, z, w, h, r, c] of [[-0.29, 0, 0.19, 0.34, 0.1, 1], [-0.09, -0.06, 0.17, 0.56, -0.05, 0], [0.11, 0.02, 0.18, 0.3, 0.04, 1], [0.3, -0.03, 0.17, 0.46, -0.14, 0], [-0.2, 0.12, 0.13, 0.2, -0.1, 1], [0.21, 0.13, 0.12, 0.17, 0.12, 1]]) { const g = new THREE.Group(); g.position.set(x, 0.02, z); g.rotation.z = r; city.add(g); add(g, G.box(w, h, w, 0.012), win, [0, h / 2, 0]); if (c) add(g, G.cone(w * 0.82, 0.12, 4), roof, [0, h + 0.05, 0], [0, 0.785, 0]); else { add(g, G.box(w * 1.1, 0.03, w * 1.1, 0.008), iron, [0, h, 0]); add(g, G.cap(0.007, 0.14), dk, [0.03, h + 0.08, 0], [0, 0, 0.1], 1, false); } }
      for (const s of [1, -1]) { add(j.sp, G.cyl(0.055, 0.075, 0.46), iron, [s * 0.44, 0.7, -0.16], [-0.2, 0, s * -0.28]); add(j.sp, G.tor(0.058, 0.022), yel, [s * 0.5, 0.91, -0.2], [Math.PI / 2 - 0.2, s * 0.28, 0]); add(j['a' + (s > 0 ? 'L' : 'R')], G.ball(s > 0 ? 0.15 : 0.21, 16, 12), s > 0 ? iron : rust, [0, 0.01, 0]); }
      (j.stacks = [new THREE.Object3D(), new THREE.Object3D()]).forEach((o, i) => { o.position.set(i ? 0.5 : -0.5, 0.95, -0.2); j.sp.add(o); });
      // direita: garra enorme; esquerda: bola de demolição
      add(j.aR, G.cyl(0.05, 0.05, 0.3), yel, [-0.09, -0.18, 0]); add(j.eR, G.box(0.27, 0.36, 0.27, 0.05), hz, [0, -0.16, 0]); for (let i = 0; i < 4; i++) { const g = new THREE.Group(); g.rotation.y = i * Math.PI / 2 + 0.785; j.hR.add(g); add(g, shape([[0, 0.05], [0.12, 0.03], [0.2, -0.14], [0.07, -0.36], [0.12, -0.16], [0.03, -0.05]], 0.07, 0.015), iron, [0.03, 0, 0]); }
      add(j.eL, G.cyl(0.075, 0.09, 0.26, 10), rust, [0, -0.13, 0]); add(j.hL, G.ball(0.22, 20, 14), iron, [0, -0.13, 0]); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; add(j.hL, G.cone(0.04, 0.1, 6), dk, [Math.sin(a) * 0.21, -0.13 + (i % 2 ? 0.08 : -0.07), Math.cos(a) * 0.21], [Math.PI / 2, a, 0]).rotation.order = 'YXZ'; }
      // esteiras no lugar dos pés
      for (const k of ['L', 'R']) { add(j['f' + k], shape([[-0.2, -0.09], [-0.27, 0, -0.2, 0.08], [0.16, 0.08], [0.33, 0, 0.24, -0.09]], 0.2, 0.02), dk, [0, 0, 0.02], [0, -Math.PI / 2, 0]); for (const z of [-0.12, 0.02, 0.16]) for (const s of [1, -1]) add(j['f' + k], G.cyl(0.05, 0.05, 0.03, 12), yel, [s * 0.12, -0.005, z + 0.02], [0, 0, Math.PI / 2], 1, false); }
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
    // detalhes vivos: tecido, fitas, vaga-lumes, pétalas, passarinho
    const mv = Math.min(1, move ? Math.hypot(move.f, move.r) : pose === POSES.dash ? 1 : 0), cast = pose === POSES.castA || pose === POSES.castB || pose === POSES.rise2 || pose === POSES.slamA; this.air = (this.air || 0) + (mv - (this.air || 0)) * Math.min(1, dt * 6); this.open = (this.open || 0) + ((cast ? 1 : 0) - (this.open || 0)) * Math.min(1, dt * 12);
    if (j.chains) j.chains.forEach((c, n) => c.forEach((g, i) => { const w = Math.sin(t * 5 - i * 0.9 + n * 1.7) * (0.07 + this.air * 0.1), u = g.userData.y; if (u !== undefined) g.rotation.set(-0.18 + w - this.air * 0.35 * Math.cos(u) * -1, u, 0); else g.rotation.set((i ? 0.05 : 0.3) + this.air * (i ? 0.08 : 0.75) + w, 0, w * 0.6); }));
    if (j.flies) { j.flies.forEach((f, i) => { const a = t * (0.7 + i * 0.13) + i * 2.1, y = 0.2 + Math.sin(t * 1.3 + i * 1.9) * 0.12, r = 0.222 - Math.abs(y - 0.2) * 0.13 + this.open * (0.1 + i * 0.03); f.position.set(Math.sin(a) * r, y, Math.cos(a) * r); }); const bl = t % 3.7 < 0.12 ? 0.12 : 1.3; j.eyes.forEach(e => e.scale.y = bl); }
    if (j.petals) for (const [q, r] of j.petals) q.rotation.x = 0.62 - r * 0.32 - this.open * 0.75 + Math.sin(t * 2 + r) * 0.06; if (j.bird) { j.bird.rotation.y = Math.sin(t * 0.9) > 0.5 ? 0.8 : -0.1; j.bird.position.y = 0.52 + Math.max(0, Math.sin(t * 9)) * 0.025 + this.open * 0.12; }
    if (j.jaw) j.jaw.rotation.x = 0.08 + Math.max(0, Math.sin(t * 2.2)) * 0.1 + this.open * 0.55; if (j.belly) j.belly.scale.setScalar(1 + Math.max(0, Math.sin(t * 5.2)) * 0.018 + this.open * 0.06); if (j.disc) j.disc.rotation.z = t * 2;
    if (j.ring) { j.ring.rotation.y = t * 1.2; j.moons.rotation.y = t * 1.5; }
  }
}
