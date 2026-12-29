// Cinzar: planeta destruído. Chão rachado com lava, cidade em ruínas e céu pintado como capa de gibi.
import * as THREE from 'three';
import { abre, empacota, traz } from './assado.js';
import { montaMapa, mapa } from './mapas.js';
import { luzDaArena } from './fighters.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const ARENA_R = 15;

let seed = 7;
const rnd = (a = 1, b) => { seed = (seed * 16807) % 2147483647; const r = seed / 2147483647; return b === undefined ? r * a : a + r * (b - a); };

function load(src, rep) {
  const t = new THREE.Texture(), i = new Image(); i.onload = () => { t.image = i; t.needsUpdate = true; }; traz('pedra').then(() => { i.src = window.__TEX[src]; });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; void rep;
  return t;
}

function crackTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 1024; const x = c.getContext('2d');
  x.fillStyle = '#000'; x.fillRect(0, 0, 1024, 1024); x.lineCap = 'round';
  const paths = [];
  const walk = (px, py, a, w, n) => {
    const pts = [[px, py, w]];
    for (let i = 0; i < n; i++) {
      a += rnd(-0.55, 0.55); const l = rnd(9, 24); px += Math.cos(a) * l; py += Math.sin(a) * l; w *= 0.965; pts.push([px, py, w]);
      if (rnd() < 0.13 && w > 1.2) walk(px, py, a + rnd(-1.2, 1.2), w * 0.6, n - i);
    }
    paths.push(pts);
  };
  for (let i = 0; i < 11; i++) { const a = i / 11 * Math.PI * 2 + rnd(0.4); walk(512 + Math.cos(a) * rnd(60, 230), 512 + Math.sin(a) * rnd(60, 230), a, rnd(4, 8), 38); }
  for (const [mul, col] of [[7, 'rgba(120,14,4,.16)'], [3.2, 'rgba(230,50,10,.4)'], [1.3, '#ff7a1e'], [0.5, '#ffe9a0']]) {
    x.strokeStyle = col;
    for (const p of paths) for (let i = 1; i < p.length; i++) { x.lineWidth = Math.max(0.6, p[i][2] * mul); x.beginPath(); x.moveTo(p[i - 1][0], p[i - 1][1]); x.lineTo(p[i][0], p[i][1]); x.stroke(); }
  }
  x.globalCompositeOperation = 'destination-in'; x.fillStyle = '#fff'; x.beginPath(); x.arc(512, 512, 508, 0, 7); x.fill(); x.globalCompositeOperation = 'destination-over'; x.fillStyle = '#000'; x.fillRect(0, 0, 1024, 1024);
  return new THREE.CanvasTexture(c);
}

const height = (x, z) => {
  const r = Math.hypot(x, z); if (r < ARENA_R + 1.5) return 0;
  const k = Math.min(1, (r - ARENA_R - 1.5) / 16);
  const n = Math.sin(x * 0.31 + 1.3) * Math.cos(z * 0.27) + Math.sin(x * 0.11 - z * 0.17) * 1.6 + Math.sin(x * 0.7 + z * 0.6) * 0.35;
  return k * (n * 1.5 - 0.6) + Math.max(0, r - 62) * 0.28;
};

// panorama: pôr do sol chapado, sol grande, nuvens em faixas e serra ao fundo
function skyTexture() {
  const W = 2048, H = 640, c = document.createElement('canvas'), x = c.getContext('2d'); c.width = W; c.height = H;
  [['#33204f', 0], ['#4a2563', 0.17], ['#71306d', 0.31], ['#a63e63', 0.43], ['#d85a4c', 0.53], ['#f4833f', 0.61], ['#ffb04a', 0.68], ['#ffd873', 0.745]].forEach(([k, y], i, a) => { x.fillStyle = k; x.beginPath(); x.moveTo(0, H); x.lineTo(0, y * H); for (let q = 0; q <= 32; q++) x.lineTo(q * W / 32, y * H + (i ? Math.sin(q * Math.PI / 8 + i * 1.7) * 7 : 0)); x.lineTo(W, H); x.fill(); void a; });
  for (const sx of [W * 0.25, W * 0.75]) for (const [q, k] of [[118, 'rgba(255,232,150,.35)'], [92, '#ffe98f'], [80, '#fff6cf']]) { x.fillStyle = k; x.beginPath(); x.arc(sx, H * 0.6, q, 0, 7); x.fill(); }
  const cloud = (px, py, w, a, b) => { for (const [dy, k] of [[7, b], [0, a]]) { x.fillStyle = k; for (const o of [-W, 0, W]) { x.beginPath(); x.moveTo(px + o - w, py + dy); for (let i = 0; i < 6; i++) { const u = px + o - w + (i + 0.5) * w / 3, h = [12, 26, 38, 31, 20, 9][i] * w / 150; x.quadraticCurveTo(u - w / 12, py - h * 1.5 + dy, px + o - w + (i + 1) * w / 3, py - (i < 5 ? h * 0.35 : 0) + dy); } x.closePath(); x.fill(); } } };
  for (let i = 0; i < 26; i++) { const y = rnd(0.12, 0.62) * H, k = y / H; cloud(rnd(W), y, rnd(60, 190), k > 0.42 ? '#ffc37a' : '#b1587f', k > 0.42 ? '#d9584c' : '#6a2f6d'); }
  const ridge = (y, amp, k, step, sharp) => { x.fillStyle = k; x.beginPath(); x.moveTo(0, H); const n = W / step, v = Array.from({ length: n }, () => rnd()); for (let i = 0; i <= n; i++) { x.lineTo(i * step, y - v[i % n] * amp); if (sharp) x.lineTo((i + 0.55) * step, y - v[i % n] * amp * 0.45); } x.lineTo(W, H); x.fill(); };
  ridge(H * 0.76, 95, '#b34b52', 64, 1); ridge(H * 0.785, 62, '#7a3550', 32, 1); ridge(H * 0.81, 30, '#4f2742', 64);
  const t = new THREE.CanvasTexture(c); t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.wrapS = THREE.RepeatWrapping; return t;
}

function rockGeo(d = 1) {
  const g = new THREE.IcosahedronGeometry(1, d), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = 1 + 0.24 * Math.sin(x * 5 + y * 3.1) + 0.18 * Math.cos(z * 6 - y * 4); p.setXYZ(i, x * n, y * n, z * n); }
  g.computeVertexNormals(); return g;
}

// Cenário parado: a luz é calculada uma vez na montagem e gravada na cor de cada ponto. Na luta só sobra ler a textura.
const SOL = new THREE.Vector3(-9, 16, 7).normalize(), SC = new THREE.Color(0xffdcb0).multiplyScalar(2.6 / Math.PI), CE = new THREE.Color(0xb8c4e8).multiplyScalar(1.7 / Math.PI), PI_ = new THREE.Color(0x9a4a30).multiplyScalar(1.7 / Math.PI);
// as cores já ficam no espaço da tela: nenhuma conversão por ponto
const FOG = new THREE.Color().setHex(0xb8604f, THREE.LinearSRGBColorSpace), gam = v => Math.pow(v, 1 / 2.2);
const ceuMat = map => new THREE.ShaderMaterial({ uniforms: { map: { value: map } }, side: THREE.BackSide, depthWrite: false, vertexShader: 'varying highp vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'precision mediump float; uniform sampler2D map; varying highp vec2 u; void main(){ gl_FragColor=vec4(texture2D(map,u).rgb,1.); }' });
function pronto(map, lava) {
  return new THREE.ShaderMaterial({ uniforms: { map: { value: map }, lv: { value: lava || null }, k: { value: 0.5 }, f: { value: FOG }, rep: { value: lava ? 26 : 1 } }, defines: lava ? { LAVA: 1 } : {},
    vertexShader: `attribute vec3 c; uniform float rep; varying highp vec2 u; varying mediump vec3 v; varying mediump float n;
#ifdef LAVA
varying highp vec2 l;
#endif
void main(){ u=uv*rep; v=c*2.; vec4 m=modelViewMatrix*vec4(position,1.); float d=length(m.xyz)*.0115; n=1.-exp(-d*d);
#ifdef LAVA
l=vec2(position.x,-position.z)/${(ARENA_R * 2.24).toFixed(2)}+.5;
#endif
gl_Position=projectionMatrix*m; }`,
    fragmentShader: `precision mediump float; uniform sampler2D map; uniform vec3 f; varying highp vec2 u; varying mediump vec3 v; varying mediump float n;
#ifdef LAVA
uniform sampler2D lv; uniform float k; varying highp vec2 l;
#endif
void main(){ vec3 o=texture2D(map,u).rgb*v;
#ifdef LAVA
vec3 q=texture2D(lv,l).rgb; o=sqrt(o*o+q*q*k);
#endif
gl_FragColor=vec4(mix(o,f,n),1.);
}` });
}
const nMat = new THREE.Matrix3(), tv = new THREE.Vector3();
// junta várias peças em poucas malhas, uma por fatia do horizonte: o que está atrás da câmera nem é enviado
// as malhas da arena também vêm prontas; "feitas" guarda as montadas aqui para a ferramenta gravar
let forno = null, fi = 0; const feitas = [], poe = (g, mat, k) => { const M = new THREE.Mesh(k, mat); M.matrixAutoUpdate = false; g.add(M); };
export const assaArena = () => { const a = {}; feitas.forEach((k, i) => { a['p' + i] = k.attributes.position.array; a['u' + i] = k.attributes.uv.array; a['c' + i] = k.attributes.c.array; a['i' + i] = k.index.array; }); return empacota({ n: feitas.map(k => k.fila) }, a); };
let fila = 0;
function junta(g, mat, list, tint, fatias = 8) {
  const q0 = fila++; if (forno) { for (; fi < forno.meta.n.length && forno.meta.n[fi] === q0; fi++) { const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.BufferAttribute(forno['p' + fi], 3)); o.setAttribute('uv', new THREE.BufferAttribute(forno['u' + fi], 2)); o.setAttribute('c', new THREE.BufferAttribute(forno['c' + fi], 3, true)); o.setIndex(new THREE.BufferAttribute(forno['i' + fi], 1)); poe(g, mat, o); } return; }
  const B = Array.from({ length: fatias }, () => ({ p: [], u: [], c: [] })), T = new THREE.Color(tint);
  for (const [geo, m] of list) {
    const q = geo.index ? geo.toNonIndexed() : geo, a = q.attributes.position, nr = q.attributes.normal, uv = q.attributes.uv; nMat.getNormalMatrix(m); const e = m.elements, s = B[fatias === 1 ? 0 : Math.min(fatias - 1, Math.floor((Math.atan2(e[14], e[12]) / 6.2832 + 0.5) * fatias))];
    for (let i = 0; i < a.count; i++) { tv.fromBufferAttribute(a, i).applyMatrix4(m); s.p.push(tv.x, tv.y, tv.z); s.u.push(uv.getX(i), uv.getY(i)); tv.fromBufferAttribute(nr, i).applyMatrix3(nMat).normalize(); const d = Math.max(0, tv.dot(SOL)), h = tv.y * 0.5 + 0.5; for (const k of ['r', 'g', 'b']) s.c.push(Math.min(255, gam(T[k] * (SC[k] * d + PI_[k] + (CE[k] - PI_[k]) * h)) * 127.5)); }
  }
  for (const s of B) if (s.p.length) { const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(s.p, 3)); o.setAttribute('uv', new THREE.Float32BufferAttribute(s.u, 2)); o.setAttribute('c', new THREE.BufferAttribute(new Uint8Array(s.c), 3, true)); const k = mergeVertices(o, 1e-3); k.fila = q0; feitas.push(k); poe(g, mat, k); }
}

export function buildArena(scene) {
  forno = abre('arena');
  scene.userData.luz = 'arena'; const W = { group: new THREE.Group(), float: [] }; scene.add(W.group); const g = W.group, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), Sc = new THREE.Vector3();
  const mt = (x, y, z, rx, ry, rz, sx, sy = sx, sz = sx) => new THREE.Matrix4().compose(V.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), Sc.set(sx, sy, sz));

  // céu pintado, desenhado por último: só preenche o que ficou vazio
  const sky = new THREE.Mesh(new THREE.CylinderGeometry(180, 180, 190, 32, 1, true), ceuMat(skyTexture())); sky.position.y = 72; sky.renderOrder = 5; g.add(sky);
  const cap = new THREE.Mesh(new THREE.CircleGeometry(182, 24), new THREE.MeshBasicMaterial({ color: 0x33204f, fog: false, side: THREE.DoubleSide, depthWrite: false })); cap.rotation.x = Math.PI / 2; cap.position.y = 166; cap.renderOrder = 5; g.add(cap);

  // chão com a lava na mesma pintura
  const gg = new THREE.PlaneGeometry(200, 200, 40, 40); gg.rotateX(-Math.PI / 2);
  const gp = gg.attributes.position; for (let i = 0; i < gp.count; i++) gp.setY(i, height(gp.getX(i), gp.getZ(i))); gg.computeVertexNormals();
  const gm = pronto(load('chao', 26), crackTexture()); junta(g, gm, [[gg, new THREE.Matrix4()]], 0xd6b5a2, 1); g.children[g.children.length - 1].renderOrder = 4;
  const edge = new THREE.Mesh(new THREE.RingGeometry(ARENA_R + 0.35, ARENA_R + 0.5, 72), new THREE.MeshBasicMaterial({ color: 0xffd23e, transparent: true, opacity: 0.55, depthWrite: false, fog: false }));
  edge.rotation.x = -Math.PI / 2; edge.position.y = 0.025; g.add(edge);

  // pedras na borda, ao longe e flutuando
  const rg = rockGeo(1), rm = pronto(load('rocha', 1)), rk = [];
  for (let i = 0; i < 80; i++) {
    const a = rnd(6.28), near = i < 40, r = near ? ARENA_R + rnd(1.6, 4) : rnd(22, 85), x = Math.cos(a) * r, z = Math.sin(a) * r, s = near ? rnd(0.3, 1.05) : rnd(0.6, 3.5);
    rk.push([rg, mt(x, height(x, z), z, rnd(6), rnd(6), rnd(6), s, s * rnd(0.6, 1.2), s)]);
  }
  for (let i = 0; i < 5; i++) { const a = rnd(6.28), r = rnd(24, 62), s = rnd(0.8, 4); rk.push([rg, mt(Math.cos(a) * r, rnd(7, 24), Math.sin(a) * r, 0, rnd(6), 0, s, s * 0.7, s)]); }
  junta(g, rm, rk, 0xffe2d2);

  // cidade em ruínas: esqueletos de prédios que vão se desfazendo no topo
  const bm = pronto(load('ruina', 1)), box = new THREE.BoxGeometry(1, 1, 1), items = [];
  for (let b = 0; b < 16; b++) {
    const a = b / 16 * 6.28 + rnd(0.18), r = rnd(30, 66), cx = Math.cos(a) * r, cz = Math.sin(a) * r, n = 2, fl = 3 + Math.floor(rnd(6)), ry = rnd(6.28), tl = rnd() < 0.35 ? rnd(-0.3, 0.3) : rnd(-0.05, 0.05), y0 = height(cx, cz) - 1, base = mt(cx, y0, cz, tl, ry, tl * 0.6, 1);
    for (let f = 0; f < fl; f++) {
      const gone = Math.pow(f / fl, 1.7);
      for (let i = 0; i < n; i++) for (let k = 0; k < n; k++) {
        if (rnd() < gone) continue; const x = (i - (n - 1) / 2) * 3, z = (k - (n - 1) / 2) * 3, y = f * 2.3, put = (px, py, pz, sx, sy, sz, r = 0) => items.push([box, M.multiplyMatrices(base, mt(px, py, pz, r, 0, r, sx, sy, sz)).clone()]);
        put(x, y, z, 3, 0.3, 3, rnd(-0.04, 0.04));
        for (const [dx, dz] of [[-1.35, -1.35], [1.35, 1.35], [1.35, -1.35]]) if (rnd() > gone * 0.6) put(x + dx, y + 1.15, z + dz, 0.3, 2.3, 0.3);
        if (rnd() < 0.55) put(x, y + 1 + rnd(0.3), z + 1.4, 2.7, rnd(0.8, 2.1), 0.16);
        if (rnd() < 0.4) put(x + 1.4, y + 1, z, 0.16, rnd(0.8, 2.1), 2.7);
      }
    }
  }
  // colunas quebradas em volta da arena
  const cy = new THREE.CylinderGeometry(0.55, 0.62, 1, 10); for (let i = 0; i < 18; i++) { const a = i / 18 * 6.28, r = ARENA_R + 2.1, h = rnd() < 0.3 ? 0.8 : rnd(1.6, 5); items.push([cy, mt(Math.cos(a) * r, h / 2 - 0.1, Math.sin(a) * r, rnd(-0.12, 0.12), rnd(6), rnd(-0.12, 0.12), 1, h, 1)]); }
  junta(g, bm, items, 0x9c8791);

  // luz só para as pedras dos poderes; o resto já vem iluminado
  scene.add(new THREE.HemisphereLight(0xb8c4e8, 0x9a4a30, 1.7)); const sun = new THREE.DirectionalLight(0xffdcb0, 2.6); sun.position.copy(SOL).multiplyScalar(20); scene.add(sun);

  // brasas subindo
  const N = 48, ep = new Float32Array(N * 3); for (let i = 0; i < N; i++) { ep[i * 3] = rnd(-24, 24); ep[i * 3 + 1] = rnd(0, 13); ep[i * 3 + 2] = rnd(-24, 24); }
  const eg = new THREE.BufferGeometry(); eg.setAttribute('position', new THREE.BufferAttribute(ep, 3));
  const em = new THREE.Points(eg, new THREE.PointsMaterial({ fog: false, color: 0xffa050, size: 0.11, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false })); em.frustumCulled = false; g.add(em);

  W.som = true; W.leve = false; W.shade = rigs => { for (const r of rigs) r.sh.visible = W.som; };
  // troca de mapa: só um além de Cinzar fica na memória; o anterior é liberado
  W.id = 'cinzar'; W.troca = id => {
    if (id === W.id) return; const v = W.m; W.m = null; W.id = id; const M = mapa(id); g.visible = M.id === 'cinzar'; if (!g.visible) { W.m = montaMapa(M); scene.add(W.m.g); } luzDaArena(W.m?.luz); v?.fim();
  };
  W.update = (dt, t) => {
    if (W.m) { const a = W.m.ar; if (a) { a.P.visible = !W.leve; if (!W.leve) a.up(dt, t); } return; }
    gm.uniforms.k.value = 0.5 + Math.sin(t * 1.7) * 0.12;
    em.visible = !W.leve; if (W.leve) return;
    for (let i = 0; i < N; i++) { ep[i * 3 + 1] += dt * (0.5 + (i % 7) * 0.16); ep[i * 3] += Math.sin(t + i) * dt * 0.35; if (ep[i * 3 + 1] > 13) ep[i * 3 + 1] = 0; } eg.attributes.position.needsUpdate = true;
  };
  return W;
}
