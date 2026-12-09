// Jogador 3D em blocos (estilo "quadradinho"): cada parte do corpo é uma caixa presa a um osso.
// Tudo vira UMA malha com esqueleto por jogador (uma chamada de desenho), com cores por vértice
// e uma textura pequena para o rosto e a camisa. Muito leve para celulares fracos.
import * as THREE from 'three';
import { JOINTS, PARENT, BONES, BONE_INDEX } from './skeleton.js';
import { applyPose, neutral } from './poses.js';
import hairNames from '../assets/hair_names.json';
import { buildCosmetic, HAT_HIDES_HAIR, MASK_HIDES_HAIR } from './cosmetics.js';

export function loadCharacterAssets() { return true; }
export const HAIR_STYLES = () => ['careca', ...hairNames.hair];
export const BEARD_STYLES = () => ['nenhuma', ...hairNames.beard];

// configuração global de detalhe (definida pelo World3D conforme a qualidade gráfica)
export const CHAR_CFG = { kickerLod: 0, hairShadow: true };
// sombra simples (disco) sob cada jogador: usada quando as sombras de verdade estão desligadas
let BLOB = null;
function blobParts() {
  if (BLOB) return BLOB;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'); const gr = g.createRadialGradient(32, 32, 3, 32, 32, 31);
  gr.addColorStop(0, 'rgba(0,0,0,0.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const geo = new THREE.PlaneGeometry(0.9, 0.9); geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false });
  BLOB = { geo, mat }; return BLOB;
}
export function setPlayerBlobs(on) { blobParts().mat.visible = on; }


// ---------------------------------------------------------------- textura (atlas 256x256)
// [0..128,0..128] rosto | [128..256,0..128] frente da camisa | [128..256,128..256] costas | [0..128,128..256] lateral da camisa
const R = { face: [0, 0, 128, 128], front: [128, 0, 128, 128], back: [128, 128, 128, 128], side: [0, 128, 64, 128], lower: [64, 128, 64, 128] };
const WHITE_UV = [126 / 256, 1 - 126 / 256];  // pixel branco no canto do rosto (coberto pelo cabelo)
// n: quantas faixas cabem na largura (mantém a mesma largura física em todas as faces)
function pattern(g, x, y, w, h, kit, n = 6) {
  g.fillStyle = kit.shirt; g.fillRect(x, y, w, h);
  g.fillStyle = kit.shirt2 || kit.shirt;
  const p = kit.pattern;
  if (p === 'listras') { const sw = w / n; const off = (w - Math.round(n) * sw) / 2; for (let i = 0; i < Math.ceil(n) + 1; i++) if (i % 2) g.fillRect(x + off + i * sw - sw / 2, y, sw, h); }
  else if (p === 'aros') for (let i = 0; i < 7; i++) { if (i % 2) g.fillRect(x, y + i * h / 7, w, h / 7); }
  else if (p === 'faixa') { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x + w / 2, y + h / 2); g.rotate(-0.75); g.fillRect(-w * 2, -h * 0.12, w * 4, h * 0.24); g.restore(); }
  else if (p === 'metades') g.fillRect(x + w / 2, y, w / 2, h);
  else if (p === 'risca') for (let i = 0; i < n * 2; i++) g.fillRect(x + (i + 0.5) * w / (n * 2), y, Math.max(1.5, w / 64), h);
  else if (p === 'ombros') { g.fillRect(x, y, w, h * 0.22); g.fillStyle = kit.trim; g.fillRect(x, y + h * 0.22, w, 3); }
  else if (p === 'tricolor') { g.fillRect(x + w / 3, y, w / 3, h); g.fillStyle = kit.trim; g.fillRect(x + 2 * w / 3, y, w / 3, h); }
  else if (p === 'xadrez') for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2) g.fillRect(x + i * w / 4, y + j * h / 4, w / 4, h / 4);
  else if (p === 'peito') g.fillRect(x, y + h * 0.18, w, h * 0.2);
}
// acabamento de tecido: luz em cima, sombra embaixo e trama fina
function fabric(g, x, y, w, h) {
  const gr = g.createLinearGradient(0, y, 0, y + h);
  gr.addColorStop(0, 'rgba(255,255,255,0.10)'); gr.addColorStop(0.45, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.16)');
  g.fillStyle = gr; g.fillRect(x, y, w, h);
  g.fillStyle = 'rgba(0,0,0,0.035)';
  for (let yy = y + 1; yy < y + h; yy += 3) g.fillRect(x, yy, w, 1);
}
function drawAtlas(c, look) {
  const g = c.getContext('2d'); const kit = look.kit;
  g.clearRect(0, 0, 256, 256);
  // rosto simples: olhos quadrados com brilho, sobrancelhas e boca em traço
  g.fillStyle = look.skin; g.fillRect(0, 0, 128, 128);
  const hc = look.hairColor || '#2a1a10';
  g.fillStyle = '#1b1210'; g.fillRect(30, 58, 18, 20); g.fillRect(80, 58, 18, 20);
  g.fillStyle = '#ffffff'; g.fillRect(40, 60, 6, 6); g.fillRect(90, 60, 6, 6);
  g.fillStyle = hc; g.fillRect(26, 46, 26, 7); g.fillRect(76, 46, 26, 7);
  g.fillStyle = 'rgba(120,50,40,0.85)'; g.fillRect(50, 96, 28, 6);
  g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(58, 74, 12, 14);   // nariz (sombra)
  g.fillStyle = '#ffffff'; g.fillRect(120, 120, 8, 8);
  // camisa: padrão em todas as faces do tronco (mesma largura física das faixas)
  pattern(g, 128, 0, 128, 128, kit, 6); pattern(g, 128, 128, 128, 128, kit, 6);
  pattern(g, 0, 128, 64, 128, kit, 3.3); pattern(g, 64, 128, 64, 128, kit, 5.2);
  // painel lateral (faixa da cor de acabamento descendo pela lateral)
  g.fillStyle = kit.trim; g.fillRect(26, 128, 12, 128);
  g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(25, 128, 1, 128); g.fillRect(38, 128, 1, 128);
  for (const [x, y, w, hh] of [[128, 0, 128, 128], [128, 128, 128, 128], [0, 128, 64, 128], [64, 128, 64, 128]]) fabric(g, x, y, w, hh);
  // gola em V na frente, gola redonda atrás
  g.fillStyle = kit.trim;
  g.beginPath(); g.moveTo(128 + 40, 0); g.lineTo(128 + 88, 0); g.lineTo(128 + 64, 22); g.closePath(); g.fill();
  g.fillStyle = look.skin; g.beginPath(); g.moveTo(128 + 47, 0); g.lineTo(128 + 81, 0); g.lineTo(128 + 64, 15); g.closePath(); g.fill();
  g.fillStyle = kit.trim; g.fillRect(128 + 42, 128, 44, 7);
  g.fillStyle = 'rgba(0,0,0,0.2)'; g.fillRect(128 + 42, 135, 44, 1);
  // barra inferior da frente/costas (cós)
  g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(64, 250, 64, 6);
  // frente: escudo (lado esquerdo do jogador = direita da imagem), marca de material esportivo, número e patrocinador
  const tc = kit.text || '#ffffff';
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = tc; g.strokeStyle = 'rgba(0,0,0,0.35)';
  if (look.crest) g.drawImage(look.crest, 128 + 84, 18, 24, 28);
  // marca fictícia (duas setinhas)
  g.save(); g.strokeStyle = tc; g.lineWidth = 3.2; g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(128 + 22, 34); g.lineTo(128 + 30, 26); g.lineTo(128 + 38, 34); g.moveTo(128 + 22, 41); g.lineTo(128 + 30, 33); g.lineTo(128 + 38, 41); g.stroke(); g.restore();
  if (look.sponsor) { g.save(); g.font = '800 30px "Barlow Condensed", sans-serif'; g.translate(128 + 64, 76); g.scale(Math.min(1, 104 / g.measureText(look.sponsor).width), 1); g.lineWidth = 3; g.strokeText(look.sponsor, 0, 0); g.fillText(look.sponsor, 0, 0); g.restore(); }
  // costas: nome e número grande
  if (look.name) { g.save(); g.font = '800 22px "Barlow Condensed", sans-serif'; const t = look.name.toUpperCase(); g.translate(128 + 64, 128 + 24); g.scale(Math.min(1, 110 / g.measureText(t).width), 1); g.fillText(t, 0, 0); g.restore(); }
  g.save(); g.font = '800 76px "Barlow Condensed", sans-serif'; g.lineWidth = 5; g.strokeText(String(look.number ?? 10), 128 + 64, 128 + 82); g.fillText(String(look.number ?? 10), 128 + 64, 128 + 82); g.restore();
}

// ---------------------------------------------------------------- caixas
const _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
const J = (b) => new THREE.Vector3(...JOINTS[b]);
// faces: +x, -x, +y, -y, +z, -z. tex: { pz: 'front', nz: 'back', px: 'side', nx: 'side' }
const FACES = [
  { n: [1, 0, 0], u: [0, 0, -1], v: [0, 1, 0], k: 'px' }, { n: [-1, 0, 0], u: [0, 0, 1], v: [0, 1, 0], k: 'nx' },
  { n: [0, 1, 0], u: [1, 0, 0], v: [0, 0, -1], k: 'py' }, { n: [0, -1, 0], u: [1, 0, 0], v: [0, 0, 1], k: 'ny' },
  { n: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0], k: 'pz' }, { n: [0, 0, -1], u: [-1, 0, 0], v: [0, 1, 0], k: 'nz' },
];
class Builder {
  constructor() { this.pos = []; this.nor = []; this.uv = []; this.col = []; this.si = []; this.sw = []; this.idx = []; this.colorSlots = []; }
  // caixa de tamanho s=[w,h,d], centro c (absoluto, pose de ligação), orientação q, cor (slot de cor) e regiões de textura
  box(bone, c, s, q, color, tex = {}, faceColors = {}) {
    const bi = BONE_INDEX[bone];
    for (const f of FACES) {
      const base = this.pos.length / 3;
      const n = new THREE.Vector3(...f.n), u = new THREE.Vector3(...f.u), v = new THREE.Vector3(...f.v);
      const hw = Math.abs(u.x * s[0] + u.y * s[1] + u.z * s[2]) / 2, hh = Math.abs(v.x * s[0] + v.y * s[1] + v.z * s[2]) / 2, hd = Math.abs(n.x * s[0] + n.y * s[1] + n.z * s[2]) / 2;
      const region = tex[f.k] ? R[tex[f.k]] : null;
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        _v.copy(n).multiplyScalar(hd).addScaledVector(u, a * hw).addScaledVector(v, b * hh);
        if (q) _v.applyQuaternion(q);
        this.pos.push(c.x + _v.x, c.y + _v.y, c.z + _v.z);
        const nn = n.clone(); if (q) nn.applyQuaternion(q); this.nor.push(nn.x, nn.y, nn.z);
        if (region) this.uv.push((region[0] + (a + 1) / 2 * region[2]) / 256, 1 - (region[1] + (1 - (b + 1) / 2) * region[3]) / 256);
        else this.uv.push(WHITE_UV[0], WHITE_UV[1]);
        this.colorSlots.push(region ? 'white' : (faceColors[f.k] || color));
        this.si.push(bi, 0, 0, 0); this.sw.push(1, 0, 0, 0);
      }
      this.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }
  // caixa ao longo do segmento do osso (da junta até a junta filha), entre as frações t0 e t1
  limb(bone, child, w, d, color, t0 = 0, t1 = 1, opts = {}) {
    const a = J(bone), b = opts.end || J(child);
    const dir = b.clone().sub(a); const L = dir.length(); dir.normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(_up, dir);
    const c = a.clone().addScaledVector(dir, L * (t0 + t1) / 2);
    this.box(bone, c, [w, L * (t1 - t0), d], q, color, opts.tex, opts.faceColors);
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(this.colorSlots.length * 3), 3));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.si, 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.sw, 4));
    g.setIndex(this.idx);
    g.userData.slots = this.colorSlots;
    g.computeBoundingSphere();
    return g;
  }
}

const HEAD_C = new THREE.Vector3(0, 1.695, 0.005), HEAD_S = [0.2, 0.225, 0.2];
const HEAD_TOP = HEAD_C.y + HEAD_S[1] / 2;
function buildBody(look) {
  const B = new Builder();
  const shirtTex = { pz: 'front', nz: 'back', px: 'side', nx: 'side' };
  // cabeça e pescoço
  B.limb('neck', 'head', 0.09, 0.09, 'skin', 0, 1);
  B.box('head', HEAD_C, HEAD_S, null, 'skin', { pz: 'face' });
  // cabelo
  const hair = look.hair, hc = 'hair';
  const top = (h, extra = 0) => B.box('head', new THREE.Vector3(0, HEAD_TOP + h / 2 - 0.012, HEAD_C.z - 0.004), [0.214 + extra, h, 0.214 + extra], null, hc);
  const backP = (len = 0.15) => B.box('head', new THREE.Vector3(0, HEAD_TOP - len / 2, HEAD_C.z - 0.1), [0.214, len, 0.03], null, hc);
  const sidesP = (len = 0.07) => { for (const sx of [-1, 1]) B.box('head', new THREE.Vector3(sx * 0.103, HEAD_TOP - len / 2, HEAD_C.z - 0.03), [0.016, len, 0.15], null, hc); };
  const fringe = (h = 0.035) => B.box('head', new THREE.Vector3(0, HEAD_TOP - h / 2 + 0.005, HEAD_C.z + 0.1), [0.214, h, 0.02], null, hc);
  if (hair && hair !== 'careca') {
    if (hair === 'raspado') { top(0.022); backP(0.1); }
    else if (hair === 'blackpower') { B.box('head', new THREE.Vector3(0, HEAD_TOP - 0.01, HEAD_C.z - 0.02), [0.27, 0.13, 0.25], null, hc); backP(0.17); }
    else if (hair === 'moicano') { top(0.012); B.box('head', new THREE.Vector3(0, HEAD_TOP + 0.04, HEAD_C.z - 0.01), [0.05, 0.08, 0.22], null, hc); }
    else {
      top(hair === 'cacheado' ? 0.06 : 0.04, hair === 'cacheado' ? 0.02 : 0); backP(); sidesP(); fringe();
      if (hair === 'topete') B.box('head', new THREE.Vector3(0, HEAD_TOP + 0.045, HEAD_C.z + 0.06), [0.15, 0.06, 0.09], null, hc);
      if (hair === 'coque') B.box('head', new THREE.Vector3(0, HEAD_TOP + 0.01, HEAD_C.z - 0.13), [0.08, 0.08, 0.07], null, hc);
      if (hair === 'longo') B.box('head', new THREE.Vector3(0, HEAD_TOP - 0.2, HEAD_C.z - 0.105), [0.214, 0.22, 0.03], null, hc);
    }
  }
  if (look.beard === 'barba') { B.box('head', new THREE.Vector3(0, 1.618, HEAD_C.z + 0.096), [0.2, 0.06, 0.02], null, hc); }
  else if (look.beard === 'cavanhaque') B.box('head', new THREE.Vector3(0, 1.605, HEAD_C.z + 0.1), [0.06, 0.04, 0.02], null, hc);
  else if (look.beard === 'bigode') B.box('head', new THREE.Vector3(0, 1.645, HEAD_C.z + 0.103), [0.08, 0.016, 0.012], null, hc);
  // tronco
  B.box('chest', new THREE.Vector3(0, 1.345, -0.008), [0.4, 0.27, 0.22], null, 'shirt', shirtTex, { py: 'trim' });
  B.box('spine', new THREE.Vector3(0, 1.1, -0.004), [0.35, 0.23, 0.2], null, 'shirt', { pz: 'lower', nz: 'lower', px: 'side', nx: 'side' });
  B.box('hips', new THREE.Vector3(0, 0.935, -0.006), [0.36, 0.13, 0.215], null, 'shorts');
  for (const S of ['L', 'R']) {
    // braços: manga (camisa) + punho + antebraço + mão
    B.limb('upperArm' + S, 'foreArm' + S, 0.11, 0.11, 'shirt', -0.12, 0.5);
    B.limb('upperArm' + S, 'foreArm' + S, 0.114, 0.114, 'trim', 0.5, 0.58);
    B.limb('upperArm' + S, 'foreArm' + S, 0.088, 0.088, 'skin', 0.58, 1.05);
    B.limb('foreArm' + S, 'hand' + S, 0.082, 0.082, 'skin', 0, 1);
    B.limb('hand' + S, 'hand' + S, 0.075, 0.05, 'hands', 0, 1, { end: J('hand' + S).add(J('hand' + S).sub(J('foreArm' + S)).normalize().multiplyScalar(0.11)) });
    // pernas: calção, coxa, meião com faixa, chuteira
    B.limb('upperLeg' + S, 'lowerLeg' + S, 0.15, 0.16, 'shorts', -0.12, 0.5);
    B.limb('upperLeg' + S, 'lowerLeg' + S, 0.152, 0.162, 'shortsTrim', 0.5, 0.54);
    B.limb('upperLeg' + S, 'lowerLeg' + S, 0.115, 0.12, 'skin', 0.54, 1.03);
    B.limb('lowerLeg' + S, 'foot' + S, 0.105, 0.11, 'socks', 0.12, 1.0);
    B.limb('lowerLeg' + S, 'foot' + S, 0.11, 0.115, 'socksTrim', 0.12, 0.2);
    B.limb('lowerLeg' + S, 'foot' + S, 0.1, 0.105, 'skin', 0, 0.12);
    const f = J('foot' + S);
    B.box('foot' + S, new THREE.Vector3(f.x, 0.045, f.z + 0.055), [0.105, 0.075, 0.25], null, 'boots', {}, { ny: 'sole' });
    B.box('foot' + S, new THREE.Vector3(f.x, 0.008, f.z + 0.055), [0.108, 0.016, 0.255], null, 'sole');
  }
  return B.geometry();
}
function paint(geo, look) {
  const k = look.kit, c = new THREE.Color();
  const pal = { white: '#ffffff', skin: look.skin, hands: look.gloves || look.skin, hair: look.hairColor || '#2a1a10', shirt: k.shirt, trim: k.trim, shorts: k.shorts, shortsTrim: k.shortsTrim || k.trim,
    socks: k.socks, socksTrim: k.socksTrim || k.trim, boots: look.boots || '#111111', sole: look.sole || '#f2f2f2' };
  const col = geo.attributes.color, slots = geo.userData.slots;
  const cache = {};
  for (let i = 0; i < slots.length; i++) {
    const key = slots[i]; if (!cache[key]) cache[key] = c.set(pal[key] || '#ff00ff').clone();
    col.setXYZ(i, cache[key].r, cache[key].g, cache[key].b);
  }
  col.needsUpdate = true;
}

export class Player {
  // look: { skin, hair, hairColor, beard, kit, boots, gloves, number, name, crest, sponsor, cosmetics:{hat,mask} }
  constructor(look, { lod = 1, shadow = true } = {}) {
    this.lod = lod; this.shadow = shadow;
    this.root = new THREE.Group();
    this.bones = {}; this.rest = {};
    for (const b of BONES) {
      const bone = new THREE.Bone(); bone.name = b;
      const j = JOINTS[b], par = PARENT[b];
      if (par) bone.position.set(j[0] - JOINTS[par][0], j[1] - JOINTS[par][1], j[2] - JOINTS[par][2]);
      else bone.position.set(j[0], j[1], j[2]);
      this.bones[b] = bone; this.rest[b] = bone.position.clone();
    }
    for (const b of BONES) if (PARENT[b]) this.bones[PARENT[b]].add(this.bones[b]);
    this.canvas = document.createElement('canvas'); this.canvas.width = this.canvas.height = 256;
    this.tex = new THREE.CanvasTexture(this.canvas); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.magFilter = THREE.LinearFilter; this.tex.anisotropy = 2;
    this.mat = new THREE.MeshLambertMaterial({ map: this.tex, vertexColors: true });
    this.skeleton = new THREE.Skeleton(BONES.map((b) => this.bones[b]));
    this.mesh = null;
    this.headGroup = new THREE.Group();
    this.bones.head.add(this.headGroup);
    const B = blobParts(); this.blob = new THREE.Mesh(B.geo, B.mat); this.blob.position.y = 0.012; this.blob.renderOrder = 1;
    this.root.add(this.blob);
    this.pose = neutral();
    this.setLook(look);
    applyPose(this.bones, this.rest, this.pose);
  }
  setLook(look) {
    this.look = look;
    const cos = look.cosmetics || {};
    const hatBase = (cos.hat || '').split(':')[0], maskBase = (cos.mask || '').split(':')[0];
    let hair = look.hair;
    if (HAT_HIDES_HAIR.has(hatBase) && hair && hair !== 'careca') hair = 'raspado';
    if (MASK_HIDES_HAIR.has(maskBase)) hair = 'careca';
    const key = `${hair}|${look.beard}`;
    if (!this.mesh || this.geoKey !== key) {
      // a malha muda só quando o cabelo/barba muda; recria preservando a pose atual
      const geo = buildBody({ ...look, hair });
      if (this.mesh) {
        this.mesh.geometry.dispose();
        this.mesh.geometry = geo;
      } else {
        // liga a malha com os ossos na pose de ligação
        for (const b of BONES) { this.bones[b].position.copy(this.rest[b]); this.bones[b].quaternion.identity(); }
        const mesh = new THREE.SkinnedMesh(geo, this.mat);
        mesh.add(this.bones.hips);
        mesh.bind(this.skeleton);
        mesh.frustumCulled = false; mesh.castShadow = this.shadow; mesh.receiveShadow = false;
        this.mesh = mesh; this.root.add(mesh);
      }
      this.geoKey = key;
    }
    paint(this.mesh.geometry, { ...look });
    drawAtlas(this.canvas, look); this.tex.needsUpdate = true;
    if (!this._fontHooked && document.fonts && document.fonts.load) {
      this._fontHooked = true;
      document.fonts.load('800 24px "Barlow Condensed"').then(() => { drawAtlas(this.canvas, this.look); this.tex.needsUpdate = true; }).catch(() => {});
    }
    while (this.headGroup.children.length) this.headGroup.remove(this.headGroup.children[0]);
    for (const slot of ['hat', 'mask']) {
      if (cos[slot] && cos[slot] !== 'nenhum' && cos[slot] !== 'nenhuma') {
        const obj = buildCosmetic(slot, cos[slot], look);
        if (obj) {
          // os cosméticos foram desenhados para uma cabeça redonda (raio ~0.1); aqui escala para caber no bloco
          const fit = new THREE.Group();
          fit.position.set(0, 0.11, 0.005);
          if (slot === 'hat') fit.scale.set(1.62, 1.38, 1.62); else fit.scale.set(1.45, 1.05, 1.3);
          obj.position.y -= 0.11; obj.position.z -= 0.005;
          fit.add(obj); this.headGroup.add(fit);
        }
      }
    }
  }
  setPose(p) {
    this.pose = p; applyPose(this.bones, this.rest, p);
    // a sombra fica sempre no chão, embaixo do quadril, e encolhe quando o corpo sobe
    const hp = this.bones.hips.position, b = this.blob;
    const up = Math.max(0, hp.y - this.rest.hips.y);
    const flat = Math.min(1, Math.abs(p.root.rz || 0) / 1.3);
    const k = Math.max(0.35, 1 - up * 0.9);
    b.position.set(hp.x, 0.012 - this.root.position.y, hp.z);
    b.scale.set(k * (1 + flat * 0.9), 1, k);
    b.rotation.y = 0;
  }
  boneWorld(name, out = new THREE.Vector3()) { return this.bones[name].getWorldPosition(out); }
  footWorld(side = 'R', out = new THREE.Vector3()) {
    const f = this.bones['foot' + side];
    out.set(0, -0.045, 0.1); return f.localToWorld(out);
  }
}
