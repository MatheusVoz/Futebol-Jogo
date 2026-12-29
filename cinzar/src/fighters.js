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
const cape = g => { const c = new THREE.CylinderGeometry(0.27, 0.5, 1.0, 20, 7, true, 1.75, 2.8), q = c.attributes.position; for (let i = 0; i < q.count; i++) { const k = 0.5 - q.getY(i), a = Math.atan2(q.getX(i), q.getZ(i)); q.setZ(i, q.getZ(i) * 0.72 - k * 0.05 + Math.sin(a * 9) * 0.022 * k); } c.computeVertexNormals(); if (g < 0) { const ix = c.index.array, n = c.attributes.normal; for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]]; for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i)); } return c; };
const chest = (x, y) => ['hips', 'spine.003', ss(0.6, 0.9, y)];
// tronco de desenho: ombro largo, cintura fina e quadril da calça
const torso = (d, c, p, w, k) => { const { hip } = d.o; d.add(geo.blob([[0.001, hip + 0.04], [k, hip + 0.06], [k * 1.02, hip + 0.16], [w * 0.92, 1.0], [w * 0.95, 1.09], [w * 0.6, 1.18], [0.001, 1.22]]), c, chest, [0, 0, 0], [0, 0, 0], [1, 1, 0.8]); d.add(geo.blob([[0.001, hip - 0.12], [k * 0.9, hip - 0.09], [k * 1.2, hip + 0.02], [k * 1.06, hip + 0.12], [0.001, hip + 0.13]]), p, 'hips', [0, 0, 0], [0, 0, 0], [1.06, 1, 0.92]); };
// punho, joelheira ou barra: anel em volta do braço (distância do ombro) ou da perna (altura)
const ring = (d, n, s, at, r, h, c) => { const arm = /arm/.test(n), { sh, lx } = d.o; d.add(geo.cyl(r, r, h, 18), c, n + (s > 0 ? '.L' : '.R'), arm ? [s * (sh[0] + at), sh[1], 0] : [s * lx, at, 0], arm ? [0, 0, Math.PI / 2] : [0, 0, 0]); };

const W0 = '#ffffff', belt = (d, c, r) => d.add(geo.tor(r, 0.03), c, 'hips', [0, 0.72, 0], [Math.PI / 2, 0, 0], [1.05, 0.92, 1.4]);
// cabeça de desenho: bola, queixo, orelhas e um nariz pequeno
const head = (d, c, w = 0.265) => { d.hw = w; d.add(geo.cyl(0.075, 0.085, 0.16), c, 'neck', [0, 1.2, 0]); d.add(geo.ball(1, 28, 20), c, 'head', [0, 1.47, 0], [0, 0, 0], [w, 0.27, 0.26]); d.add(geo.ball(1, 24, 16), c, 'head', [0, 1.35, 0.03], [0, 0, 0], [w * 0.82, 0.16, 0.205]); for (const s of S2) d.add(geo.ball(1, 14, 10), c, 'head', [s * w, 1.43, 0], [0, 0, 0], [0.04, 0.062, 0.05]); d.add(geo.ball(1, 14, 10), c, 'head', [0, 1.41, 0.256], [0, 0, 0], [0.028, 0.025, 0.028]); };
const cap = (d, c, e) => d.add(geo.ball(1, 26, 18), c, 'head', [0, 1.52, -0.05], [0, 0, 0], [d.hw + 0.022, 0.235 + e * 0.4, 0.262]);
const face = (d, o) => { const w = d.hw; d.facePatch('head', 0, 1.42, 0.42, 0.38, (x, y) => Math.max(0.26 * Math.sqrt(Math.max(0.02, 1 - (x / w) ** 2 - ((y - 1.47) / 0.27) ** 2)), 0.03 + 0.205 * Math.sqrt(Math.max(0, 1 - (x / w / 0.82) ** 2 - ((y - 1.35) / 0.16) ** 2)), o.beard && o.my ? 0.1 + 0.195 * Math.sqrt(Math.max(0, 1 - (x / 0.235) ** 2 - ((y - 1.26) / 0.16) ** 2)) : 0)); return { human: 1, ew: 21, eh: 29, gap: 50, ey: 98, my: 196, ...o }; };
// punho fechado: palma, quatro nós dos dedos e o polegar por cima, virado para o corpo
const shoulders = (d, c, r) => { const { sh } = d.o; for (const s of S2) d.add(geo.ball(1, 16, 12), c, s > 0 ? 'upper_arm.L' : 'upper_arm.R', [s * sh[0], sh[1], 0], [0, 0, 0], [r, r, r]); };
// manga: cobre do ombro até o meio do braço
const sleeve = (d, c, r, l) => { shoulders(d, c, r * 1.02); for (const s of S2) d.add(geo.cyl(r * 1.06, r, l, 18), c, s > 0 ? 'upper_arm.L' : 'upper_arm.R', [s * (d.o.sh[0] + l / 2), d.o.sh[1], 0], [0, 0, s * Math.PI / 2]); };
const fists = (d, c, r = 0.115) => { const { sh, arm } = d.o; for (const s of S2) { const h = s > 0 ? 'hand.L' : 'hand.R', x = sh[0] + arm + r * 0.6; d.add(geo.round(r * 1.5, r * 1.45, r * 1.7, r * 0.5), c, h, [s * x, sh[1], 0]); for (let i = 0; i < 4; i++) d.add(geo.ball(1, 12, 10), c, h, [s * (x + r * 0.62), sh[1] - r * 0.02, (i - 1.5) * r * 0.45], [0, 0, 0], [r * 0.42, r * 0.66, r * 0.26]); d.add(geo.tube([[s * (x - r * 0.6), sh[1] + r * 0.5, r * 0.6], [s * (x - r * 0.05), sh[1] + r * 0.72, r * 0.82], [s * (x + r * 0.6), sh[1] + r * 0.55, r * 0.55]], r * 0.27, r * 0.24), c, h); d.add(geo.ball(r * 0.25, 10, 8), c, h, [s * (x + r * 0.6), sh[1] + r * 0.55, r * 0.55]); } };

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
      // black power, regata amarela, calça branca e pé no chão
      const d = new Boneco({ hip: 0.6, chest: 1.0, neck: 1.17, sh: [0.23, 1.05], arm: 0.5, lx: 0.12, r: 0.22, hr: 0.28 }), S = '#a5633a', H = '#2a1a1c', Y = '#ffc928', W = '#f7f3ea', G = '#1fa35c';
      d.limbs(S, W, 0.06, 0.1); shoulders(d, S, 0.074); torso(d, Y, W, 0.23, 0.155); belt(d, G, 0.168); for (const s of S2) { d.add(geo.box(0.045, 0.2, 0.02), G, 'hips', [-0.09 + s * 0.025, 0.6, 0.175], [-0.1, 0, s * 0.15]); ring(d, 'shin', s, 0.13, 0.108, 0.05, G); } fists(d, S); d.shoes(S, 0.115);
      head(d, S); d.add(geo.ball(1, 26, 18), H, 'head', [0, 1.67, -0.09], [0, 0, 0], [0.375, 0.31, 0.33]); for (let i = 0; i < 9; i++) { const a = -1.75 + i * 0.4375; d.add(geo.ball(1, 12, 9), H, 'head', [Math.sin(a) * 0.3, 1.69 + Math.cos(a) * 0.23, -0.02], [0, 0, 0], 0.12); }
      d.add(geo.cyl(0.272, 0.277, 0.075, 32), G, 'head', [0, 1.565, 0.028], [0.1, 0, 0]); return { d, face: face(d, { lid: '#8d5230', brow: H }) };
    },
  },
  {
    id: 'maia', name: 'Maia', title: 'Garra de onça', color: 0xff8f2e, css: '#ff8a2e', scale: 0.99,
    speed: 6.7, power: 1.05, armor: 0.95, stats: [4, 5, 3],
    pName: 'Bote da Onça', uName: 'Caçada', pDesc: 'Salta sobre o rival e rasga três vezes', uDesc: 'Some no rastro e ataca de todos os lados',
    line: 'Pisca. Eu espero.', lore: 'Aprendeu a lutar na mata, imitando a onça que rondava a casa. A mata queimou. Ela ainda ronda.',
    make() {
      // rabo de cavalo comprido, regata laranja e bermuda preta
      const d = new Boneco({ hip: 0.6, chest: 1.0, neck: 1.17, sh: [0.205, 1.05], arm: 0.49, lx: 0.12, r: 0.22, hr: 0.28 }), S = '#d9935c', H = '#4a2418', O = '#ff7f24', K = '#2c2838', W = '#f7f3ea';
      d.limbs(S, S, 0.053, 0.07); shoulders(d, S, 0.066); torso(d, O, K, 0.205, 0.145); for (const s of S2) { ring(d, 'thigh', s, 0.46, 0.1, 0.24, K); d.add(geo.ball(0.1, 16, 12), K, s > 0 ? 'thigh.L' : 'thigh.R', [s * 0.12, 0.58, 0]); ring(d, 'forearm', s, 0.36, 0.062, 0.12, W); ring(d, 'shin', s, 0.17, 0.076, 0.07, W); } fists(d, S, 0.105); d.shoes(O, 0.115, W);
      head(d, S, 0.26); cap(d, H, 0.05); const t1 = d.bone('t1', 'head', [0, 1.66, -0.24]), t2 = d.bone('t2', t1, [0, 1.4, -0.46]); d.add(geo.tube([[0, 1.68, -0.2], [0, 1.74, -0.34], [0, 1.56, -0.48], [0, 1.3, -0.5], [0, 1.08, -0.42]], 0.115, 0.02), H, (x, y) => [t1, t2, ss(1.6, 1.25, y)]); d.add(geo.tor(0.07, 0.03, 16), O, 'head', [0, 1.7, -0.23], [0.5, 0, 0]);
      for (const s of S2) d.add(geo.blob([[0.001, -1], [0.8, -0.5], [1, 0.3], [0.001, 1]], 14), H, 'head', [s * 0.245, 1.46, 0.09], [0.1, 0, s * 0.08], [0.045, 0.17, 0.07]); d.add(geo.ball(), H, 'head', [-0.09, 1.67, 0.17], [0.2, -0.3, 0.45], [0.19, 0.075, 0.1]); d.add(geo.ball(), H, 'head', [0.13, 1.68, 0.15], [0.2, 0.3, -0.5], [0.15, 0.07, 0.1]);
      return { d, face: face(d, { lid: '#c47d49', brow: H, lash: 1 }) };
    },
  },
  {
    id: 'tobias', name: 'Tobias', title: 'O estivador de pedra', color: 0x5fd08c, css: '#58c983', scale: 1.1,
    speed: 5, power: 1.22, armor: 0.78, stats: [5, 2, 5],
    pName: 'Tremor', uName: 'Terremoto', pDesc: 'Soca o chão: a onda corre pela arena', uDesc: 'Quatro ondas gigantes, uma maior que a outra',
    line: 'Fica em pé se conseguir.', lore: 'Carregava navio nas costas quando ainda havia porto. Hoje carrega a cidade inteira na memória.',
    make() {
      // grandão de barba laranja, camiseta verde e calça marrom
      const d = new Boneco({ hip: 0.52, chest: 1.0, neck: 1.19, sh: [0.38, 1.07], arm: 0.5, lx: 0.17, r: 0.33, hr: 0.27 }), S = '#f2b58c', B = '#e8622a', G = '#2fa45b', T = '#7a5334', K = '#33272c';
      d.limbs(S, T, 0.088, 0.125); d.add(geo.blob([[0.001, 0.5], [0.27, 0.52], [0.335, 0.68], [0.36, 0.9], [0.37, 1.05], [0.25, 1.18], [0.001, 1.23]]), G, chest, [0, 0, 0], [0, 0, 0], [1, 1, 0.82]); d.add(geo.blob([[0.001, 0.38], [0.24, 0.4], [0.305, 0.5], [0.3, 0.6], [0.001, 0.61]]), T, 'hips', [0, 0, 0], [0, 0, 0], [1.04, 1, 0.86]); d.add(geo.tor(0.31, 0.034), K, 'hips', [0, 0.6, 0], [Math.PI / 2, 0, 0], [1.03, 0.86, 1.4]); d.add(geo.round(0.12, 0.1, 0.05, 0.02), '#ffcf3e', 'hips', [0, 0.6, 0.275]);
      sleeve(d, G, 0.128, 0.2); fists(d, S, 0.155); d.shoes(K, 0.145, W0);
      head(d, S, 0.27); for (let i = 0; i < 5; i++) { const a = -0.45 + i * 0.42; d.add(flame(), B, 'head', [0, 1.45 + Math.cos(a) * 0.27, 0.01 - Math.sin(a) * 0.27], [-a, 0, 0], [0.06, 0.12, 0.08]); }
      d.add(geo.ball(1, 20, 14), B, 'head', [0, 1.26, 0.1], [0, 0, 0], [0.235, 0.16, 0.19]); d.add(geo.blob([[0.001, -1], [0.45, -0.5], [0.9, 0.2], [0.001, 1]], 16), B, 'head', [0, 1.14, 0.17], [0.2, 0, 0], [0.17, 0.2, 0.12]); for (const s of S2) d.add(geo.ball(1, 14, 10), B, 'head', [s * 0.085, 1.355, 0.265], [0, 0, s * -0.3], [0.1, 0.042, 0.045]);
      return { d, face: face(d, { lid: '#d99a70', brow: B, beard: 1, my: 218 }) };
    },
  },
  {
    id: 'marina', name: 'Marina', title: 'A maré no tatame', color: 0x3fbcff, css: '#3fb0ff', scale: 1,
    speed: 5.8, power: 1.04, armor: 0.96, stats: [4, 4, 3],
    pName: 'Quebra-Mar', uName: 'Redemoinho', pDesc: 'Uma onda alta que empurra tudo', uDesc: 'Redemoinho que persegue e prende o rival',
    line: 'Respira. Agora cai.', lore: 'Campeã de judô, filha de pescador. Dizem que o último mar de Cinzar foi embora dentro dela.',
    make() {
      // cabelo curto azul, camiseta azul, calça branca e faixa preta
      const d = new Boneco({ hip: 0.6, chest: 1.0, neck: 1.17, sh: [0.21, 1.05], arm: 0.49, lx: 0.12, r: 0.22, hr: 0.28 }), S = '#f3c39c', H = '#1f3f9e', B = '#2f8fe8', W = '#f7f3ea', K = '#23212d';
      d.limbs(S, W, 0.054, 0.098); torso(d, B, W, 0.215, 0.155); sleeve(d, B, 0.086, 0.17); belt(d, K, 0.166); for (const s of S2) { d.add(geo.box(0.045, 0.2, 0.02), K, 'hips', [s * 0.04, 0.61, 0.178], [-0.12, 0, s * 0.22]); } fists(d, S, 0.105); d.shoes(S, 0.11);
      head(d, S, 0.265); cap(d, H, 0.055); for (const s of S2) d.add(geo.blob([[0.001, -1], [0.75, -0.85], [1, -0.2], [0.8, 0.7], [0.001, 1]], 16), H, 'head', [s * 0.24, 1.44, 0.0], [0, 0, s * -0.06], [0.075, 0.24, 0.16]); d.add(geo.ball(1, 20, 14), H, 'head', [0, 1.4, -0.13], [0, 0, 0], [0.25, 0.2, 0.15]); for (const [x, z, w, c] of [[-0.17, 0.17, 0.085, H], [-0.06, 0.225, 0.1, H], [0.07, 0.225, 0.1, H], [0.18, 0.165, 0.075, '#54d6ff']]) d.add(geo.ball(1, 16, 12), c, 'head', [x, 1.645, z], [0.45, x * 2.2, x * -0.6], [w, 0.1, 0.05]);
      return { d, face: face(d, { lid: '#dba67c', brow: H, lash: 1 }) };
    },
  },
  {
    id: 'dante', name: 'Dante', title: 'O boxeador da meia-noite', color: 0xa98cff, css: '#a487ff', scale: 1.03,
    speed: 5.4, power: 1.08, armor: 0.94, stats: [5, 3, 3],
    pName: 'Buraco Negro', uName: 'Queda das Luas', pDesc: 'Esfera lenta que suga quem está perto', uDesc: 'Pedaços da lua caem sobre o rival',
    line: 'Só luto depois que escurece.', lore: 'Invicto nas lutas clandestinas. Na noite em que a lua partiu, ele foi o único que não correu.',
    make() {
      // topete quadrado, camiseta cinza, calção roxo e luvas vermelhas
      const d = new Boneco({ hip: 0.6, chest: 1.0, neck: 1.17, sh: [0.25, 1.05], arm: 0.5, lx: 0.12, r: 0.22, hr: 0.28 }), S = '#7d4a30', H = '#1d1518', T = '#e9e6ee', V = '#7f4fe8', R = '#e8372c', K = '#2a2436';
      d.limbs(S, S, 0.064, 0.078); shoulders(d, S, 0.08); torso(d, T, V, 0.25, 0.165); belt(d, W0, 0.17); for (const s of S2) { ring(d, 'thigh', s, 0.44, 0.122, 0.28, V); d.add(geo.ball(0.121, 16, 12), V, s > 0 ? 'thigh.L' : 'thigh.R', [s * 0.12, 0.58, 0]); ring(d, 'thigh', s, 0.315, 0.126, 0.03, W0); ring(d, 'shin', s, 0.17, 0.088, 0.16, K); const h = s > 0 ? 'hand.L' : 'hand.R'; d.add(geo.ball(0.145, 18, 14), R, h, [s * 0.85, 1.05, 0], [0, 0, 0], [1.12, 0.95, 1]); d.add(geo.ball(0.062, 12, 10), R, h, [s * 0.83, 1.07, 0.135], [0, 0, 0], [1.2, 0.85, 0.9]); d.add(geo.cyl(0.088, 0.088, 0.07), W0, h, [s * 0.72, 1.05, 0], [0, 0, Math.PI / 2]); } d.shoes(K, 0.12, W0);
      head(d, S, 0.265); d.add(geo.ball(1, 24, 16), H, 'head', [0, 1.51, -0.06], [0, 0, 0], [0.283, 0.25, 0.262]); d.add(geo.round(0.47, 0.24, 0.45, 0.075), H, 'head', [0, 1.735, -0.03], [-0.06, 0, 0]);
      return { d, face: face(d, { lid: '#633822', brow: H }) };
    },
  },
  {
    id: 'barao', name: 'Barão', title: 'O dono do que sobrou', color: 0xff4a2a, css: '#ff5a3a', scale: 1.34, boss: true,
    speed: 4.3, power: 1.14, armor: 0.84, stats: [5, 2, 5],
    pName: 'Punho de Magma', uName: 'Juízo Final', pDesc: 'Bolas de magma em arco', uDesc: 'Colunas de fogo abrem o chão inteiro',
    line: 'Este planeta me deve. Você também.', lore: 'Cavou até o coração de Cinzar atrás de riqueza e achou fogo. O planeta quebrou. Ele ficou mais forte.',
    make() {
      // chefe: cabelo branco, bigodão, camisa vermelha e suspensório
      const d = new Boneco({ hip: 0.58, chest: 1.0, neck: 1.18, sh: [0.35, 1.07], arm: 0.52, lx: 0.155, r: 0.3, hr: 0.27 }), S = '#e8a987', H = '#f3f0f2', R = '#d32a32', K = '#2b2733', Y = '#ffc93c';
      d.limbs(R, K, 0.084, 0.11); shoulders(d, R, 0.112); d.add(geo.blob([[0.001, 0.56], [0.23, 0.58], [0.27, 0.72], [0.34, 0.95], [0.34, 1.06], [0.23, 1.18], [0.001, 1.23]]), R, chest, [0, 0, 0], [0, 0, 0], [1, 1, 0.8]); d.add(geo.blob([[0.001, 0.44], [0.21, 0.46], [0.27, 0.57], [0.265, 0.7], [0.001, 0.71]]), K, 'hips', [0, 0, 0], [0, 0, 0], [1.04, 1, 0.88]); d.add(geo.round(0.12, 0.1, 0.05, 0.02), Y, 'hips', [0, 0.68, 0.245]);
      for (const s of S2) { d.add(geo.tube([[s * 0.17, 1.2, 0.02], [s * 0.17, 1.08, 0.225], [s * 0.155, 0.9, 0.245], [s * 0.14, 0.7, 0.215]], 0.028, 0.028), K, chest); ring(d, 'forearm', s, 0.38, 0.1, 0.06, W0); } fists(d, S, 0.15); d.shoes(K, 0.14, Y);
      head(d, S, 0.27); cap(d, H, 0.06); d.add(geo.blob([[0.001, -1], [0.75, -0.7], [1, 0], [0.7, 0.7], [0.001, 1]], 18), H, 'head', [0, 1.71, 0.06], [1.2, 0, 0], [0.23, 0.26, 0.11]); for (const s of S2) { d.add(geo.ball(1, 14, 10), H, 'head', [s * 0.26, 1.4, 0.04], [0, 0, 0], [0.045, 0.13, 0.08]); d.add(geo.tube([[0, 1.345, 0.29], [s * 0.09, 1.365, 0.29], [s * 0.18, 1.32, 0.26], [s * 0.28, 1.4, 0.2]], 0.045, 0.008), H, 'head'); }
      return { d, face: face(d, { lid: '#c98767', brow: '#d8d2da', beard: 1 }) };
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
