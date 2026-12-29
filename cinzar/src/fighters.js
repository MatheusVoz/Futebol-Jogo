// Lutadores originais: malha esculpida (tools/cast.mjs) com pele sobre esqueleto + animação por poses.
// Convenção: o modelo olha para +Z; o lado esquerdo dele fica em +X.
import * as THREE from 'three';
import mVidra from '../assets/modelos/vidra.bin'; import mGuara from '../assets/modelos/guara.bin'; import mBadalo from '../assets/modelos/badalo.bin'; import mArraia from '../assets/modelos/arraia.bin'; import mVeu from '../assets/modelos/veu.bin'; import mZarkun from '../assets/modelos/zarkun.bin';
const BIN = { vidra: mVidra, guara: mGuara, badalo: mBadalo, arraia: mArraia, veu: mVeu, zarkun: mZarkun }, cache = {};

function model(id) {
  if (cache[id]) return cache[id]; let b = BIN[id]; if (b.byteOffset % 4) b = b.slice(); const n = new DataView(b.buffer, b.byteOffset).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + n))), { nv, ni } = h; let o = b.byteOffset + 4 + n;
  const rd = (T, c) => { const a = new T(b.buffer, o, c); o += c * T.BYTES_PER_ELEMENT; return a; }, nr = rd(Int8Array, nv * 4), ex = rd(Uint8Array, nv * 4), si = rd(Uint8Array, nv * 4), sw = rd(Uint8Array, nv * 4), p = rd(Uint16Array, nv * 3), ix = rd(Uint16Array, ni);
  const P = new Float32Array(nv * 3), C = new Float32Array(nv * 3), X = new Uint8Array(nv * 4), D = new Uint8Array(nv * 4), W = new Float32Array(nv * 4), pal = h.mats.map(m => new THREE.Color(m[0])), tmp = new THREE.Color();
  for (let i = 0; i < nv * 3; i++) P[i] = p[i] / 65535 * 5 - 1.5;
  for (let i = 0; i < nv; i++) { const m = ex[i * 4], q = h.mats[m]; tmp.copy(pal[m]).toArray(C, i * 3); X.set([q[1] * 255, q[2] * 255, Math.min(255, q[3] * 100), ex[i * 4 + 1]], i * 4); D[i * 4] = ex[i * 4 + 2]; D[i * 4 + 1] = h.bones[si[i * 4]][0] === 'hd' ? 255 : 0; const t = sw[i * 4] + sw[i * 4 + 1] + sw[i * 4 + 2] + sw[i * 4 + 3] || 1; for (let a = 0; a < 4; a++) W[i * 4 + a] = sw[i * 4 + a] / t; }
  const g = new THREE.BufferGeometry(), at = (k, a, c, z) => g.setAttribute(k, new THREE.BufferAttribute(a, c, z)); at('position', P, 3); at('normal', nr, 4, true); at('color', C, 3); at('aX', X, 4, true); at('aC', D, 4, true); at('skinIndex', si, 4); at('skinWeight', W, 4); g.setIndex(new THREE.BufferAttribute(ix, 1));
  return cache[id] = { g, h };
}
const grad = new THREE.DataTexture(new Uint8Array([95, 170, 255]), 3, 1, THREE.RedFormat); grad.minFilter = grad.magFilter = THREE.NearestFilter; grad.needsUpdate = true;
// contorno de nanquim
const outline = new THREE.MeshBasicMaterial({ color: 0x0d0f14, side: THREE.BackSide });
outline.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aC;').replace('#include <begin_vertex>', 'vec3 transformed = position + normalize(normal) * mix(.0125, .0075, aC.y);'); };
// acabamento de quadrinho impresso: sombra colorida, retícula de pontos, brilho recortado e luz de contorno
function skinMat() {
  const u = { uGlow: { value: 1 }, uFlash: { value: new THREE.Color(0) } }, m = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: grad }); m.u = u;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aX; varying vec4 vX; varying vec3 vObj;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvX = aX; vObj = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vX; varying vec3 vObj; uniform float uGlow; uniform vec3 uFlash;').replace('#include <opaque_fragment>', `
    vec3 nV = normalize(vViewPosition); float lit = dot(reflectedLight.directDiffuse, vec3(.333)) / max(.02, dot(diffuseColor.rgb, vec3(.333)));
    float wob = sin(vObj.x * 47. + vObj.y * 31.) * .05 + sin(vObj.z * 53. - vObj.y * 67.) * .05; float sh = max(1. - smoothstep(.28, .62, lit + wob), (1. - smoothstep(.3, .42, vX.w)) * .8);
    vec2 gp = mat2(.78, -.62, .62, .78) * gl_FragCoord.xy / 4.6; float dt = length(fract(gp) - .5);
    vec3 deep = diffuseColor.rgb * vec3(.40, .27, .52) + vec3(.02, .0, .05);
    outgoingLight = mix(outgoingLight, deep, sh * .66); float mid = smoothstep(.55, .75, lit + wob) * (1. - smoothstep(.85, 1.15, lit + wob));
    outgoingLight = mix(outgoingLight, deep, step(dt, .31) * mid * .55);
    float gl = 1. - vX.x; vec3 hv = normalize(nV + normalize(vec3(-.35, .8, .45))); float sp = pow(max(0., dot(normalize(normal), hv)), mix(8., 60., gl)); outgoingLight = mix(outgoingLight, outgoingLight * .55 + vec3(.6, .58, .52), step(.5, sp) * step(.55, gl) * (.35 + gl * .45) * (1. - sh));
    float band = step(.45, vX.y) * smoothstep(.1, .16, normal.y) * (1. - smoothstep(.24, .3, normal.y)); outgoingLight = mix(outgoingLight, deep, band * .55);
    float rim = pow(1. - max(0., dot(normalize(normal), nV)), 3.2); outgoingLight += step(.42, rim) * (1. - sh * .5) * vec3(1., .62, .32) * .38;
    outgoingLight = mix(outgoingLight, vColor * (1. + .35 * uGlow), min(1., vX.z * 2.)) + uFlash;
    #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'quadrinho-cinzar'; return m;
}
// proporção de desenho: cabeça, mãos e pés maiores
const SIZE = { vidra: [1.5, 1.35, 1.2], guara: [1.35, 1.35, 1.2], badalo: [1.42, 1.1, 1.1], arraia: [1.5, 1.35, 1.2], veu: [1.38, 1.35, 1.15], zarkun: [1.12, 1.1, 1.1] };

export const ROSTER = [
  {
    id: 'vidra', name: 'Vidra', title: 'Forjada no vidro derretido', color: 0xff8a1e, css: '#ff9a35', scale: 1.02,
    speed: 6.3, power: 1.06, armor: 0.96, stats: [3, 5, 4],
    pName: 'Estilhaços', uName: 'Tempestade de Cacos', pDesc: 'Leque de lâminas de vidro em brasa', uDesc: 'Uma nuvem de vidro gira e depois cai sobre o rival',
    line: 'Vidro quebrado corta mais.', lore: 'A queda derreteu o deserto de Cinzar. Vidra vestiu o que sobrou e afiou o resto.',
  },
  {
    id: 'guara', name: 'Guará', title: 'O último do cerrado', color: 0xff6a1a, css: '#ff7d33', scale: 1.06,
    speed: 6.7, power: 1, armor: 1, stats: [4, 5, 3],
    pName: 'Bote', uName: 'Caçada', pDesc: 'Salta sobre o rival e rasga três vezes', uDesc: 'Some no rastro e ataca de todos os lados',
    line: 'Eu senti seu medo antes de ver você.', lore: 'Guardava a última mata em pé. Quando ela queimou, passou a caçar quem acendeu o fogo.',
  },
  {
    id: 'badalo', name: 'Badalo', title: 'O monge que cala exércitos', color: 0xe8b04a, css: '#f0bd5c', scale: 1.14,
    speed: 5, power: 1.22, armor: 0.79, stats: [5, 2, 5],
    pName: 'Toque de Chão', uName: 'Doze Badaladas', pDesc: 'Bate os punhos: onda de som pelo chão', uDesc: 'Quatro ondas gigantes, uma maior que a outra',
    line: 'Você vai ouvir isto só uma vez.', lore: 'Tocava o sino da cidade alta. Fundiu o bronze no próprio corpo para o som nunca parar.',
  },
  {
    id: 'arraia', name: 'Arraia', title: 'Duelista do abismo', color: 0x2fd8f2, css: '#45dff5', scale: 1.02,
    speed: 5.8, power: 1, armor: 1, stats: [4, 4, 3],
    pName: 'Vaga Funda', uName: 'Olho do Abismo', pDesc: 'Uma onda alta que empurra tudo', uDesc: 'Redemoinho que persegue e prende o rival',
    line: 'Aqui em cima tudo é raso.', lore: 'O mar secou e ela subiu do fundo. Traz nas costas o último animal que nadou com ela.',
  },
  {
    id: 'veu', name: 'Véu', title: 'Quebrado e refeito em ouro', color: 0xb678ff, css: '#c794ff', scale: 1.05,
    speed: 5.4, power: 1.06, armor: 1.02, stats: [5, 3, 3],
    pName: 'Poço de Gravidade', uName: 'Queda das Luas', pDesc: 'Esfera lenta que suga quem está perto', uDesc: 'Pedaços da lua caem sobre o rival',
    line: 'Cada rachadura minha foi alguém que tentou.', lore: 'Ninguém sabe quem usa a máscara. Ela já quebrou sete vezes e sempre volta remendada.',
  },
  {
    id: 'zarkun', name: 'Zarkun', title: 'O devorador de planetas', color: 0xff5a22, css: '#ff6a35', scale: 1.42, boss: true,
    speed: 4.3, power: 1.14, armor: 0.84, stats: [5, 2, 5],
    pName: 'Cuspe de Magma', uName: 'Fome do Núcleo', pDesc: 'Bolas de magma em arco', uDesc: 'Colunas de fogo abrem o chão inteiro',
    line: 'Seu mundo tinha gosto de cinza.', lore: 'Nasceu dentro de um planeta e comeu a saída. Cinzar é o nono. Ainda está com fome.',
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
    this.def = def; const { g, h } = model(def.id), root = new THREE.Group(), body = new THREE.Group(), j = { body }, bones = [], inv = [], at = {}; root.add(body);
    for (const [n, p, x, y, z, r] of h.bones) { const b = new THREE.Bone(); b.name = n; j[n] = b; at[n] = [x, y, z, r]; const q = p ? at[p] : [0, 0, 0, 0], dx = x - q[0], dy = y - q[1], c = Math.cos(q[3]), s = Math.sin(q[3]); b.position.set(c * dx + s * dy, -s * dx + c * dy, z - q[2]); (p ? j[p] : body).add(b); bones.push(b); inv.push(new THREE.Matrix4().makeRotationZ(r).setPosition(x, y, z).invert()); }
    this.mat = skinMat(); const m = new THREE.SkinnedMesh(g, this.mat); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; root.add(m); m.bind(new THREE.Skeleton(bones, inv), new THREE.Matrix4()); this.mesh = m; const o = new THREE.SkinnedMesh(g, outline); o.frustumCulled = false; root.add(o); o.bind(m.skeleton, m.bindMatrix);
    const z = SIZE[def.id]; j.hd.scale.setScalar(z[0]); for (const q of 'LR') { j['h' + q].scale.setScalar(z[1]); j['f' + q].scale.set(z[2], 1, z[2]); }
    this.root = root; this.j = j; root.scale.setScalar(def.scale);
    this.base = j.hips.position.y; this.cur = structuredClone(stance); this.t = Math.random() * 9; this.spin = 0;
  }
  setFlash(c, k) { this.mat.u.uFlash.value.setHex(c).multiplyScalar(k); }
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
    // detalhes vivos: capa, saia, cauda, élitros e brasa
    const mv = Math.min(1, move ? Math.hypot(move.f, move.r) : pose === POSES.dash ? 1 : 0), cast = pose === POSES.castA || pose === POSES.castB || pose === POSES.rise2 || pose === POSES.slamA, id = this.def.id, w1 = Math.sin(t * 3.1), w2 = Math.sin(t * 3.1 - 1.1); this.air = (this.air || 0) + (mv - (this.air || 0)) * Math.min(1, dt * 6); this.open = (this.open || 0) + ((cast ? 1 : 0) - (this.open || 0)) * Math.min(1, dt * 12);
    const A = this.air, O = this.open, back = Math.max(0, c.lL[0], c.lR[0]), front = Math.min(0, c.lL[0], c.lR[0]), a = j.c1, b = j.c2, lean = c.sp[0];
    if (id === 'arraia') { a.rotation.set(0.1 + A * 0.75 + O * 0.9 - lean * 0.5 + w1 * 0.05, 0, w2 * 0.03); b.rotation.set(0.05 + A * 0.25 + w2 * 0.12, 0, w1 * 0.08); }
    else if (id === 'zarkun') { const o = O * 0.95 + A * 0.12; a.rotation.set(0.1 + o * 0.35, 0, o + w1 * 0.015); b.rotation.set(0.1 + o * 0.35, 0, -o - w1 * 0.015); }
    else if (id === 'badalo') { a.rotation.set(front * 0.75 - 0.03 + A * 0.12 + w1 * 0.03, 0, w2 * 0.03); b.rotation.set(A * 0.25 - front * 0.3 + w2 * 0.05, 0, 0); }
    else if (id === 'guara') { a.rotation.set(0.1 + A * 0.4 + w1 * 0.06, w2 * 0.35, 0); b.rotation.set(A * 0.35 + w2 * 0.1, w1 * 0.3, 0); }
    else { a.rotation.set(0.06 + back * 0.8 + A * 0.5 + O * 0.35 + w1 * 0.05, 0, w2 * 0.04); b.rotation.set(A * 0.3 - back * 0.2 + w2 * 0.09, 0, w1 * 0.05); }
    this.mat.u.uGlow.value = 0.85 + Math.sin(t * 3.4) * 0.15 + O * 1.1;
  }
}
