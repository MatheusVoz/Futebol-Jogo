// Jogador 3D: malha com esqueleto, uniforme pintado, cabelo, olhos e cosméticos.
import * as THREE from 'three';
import { JOINTS, PARENT, BONES, EYE_L, EYE_R, EYE_RADIUS } from './skeleton.js';
import { parseMesh, parsePack } from './meshio.js';
import { makeKitMaterial, applyKit } from './kitmaterial.js';
import { applyPose, neutral } from './poses.js';
import body0 from '../assets/body0.bin';
import body1 from '../assets/body1.bin';
import hairBin from '../assets/hair.bin';
import hairNames from '../assets/hair_names.json';
import { buildCosmetic, HAT_HIDES_HAIR, MASK_HIDES_HAIR } from './cosmetics.js';

let ASSETS = null;
export function loadCharacterAssets() {
  if (ASSETS) return ASSETS;
  const geo = [parseMesh(body0), parseMesh(body1)];
  const pack = parsePack(hairBin);
  const head = new THREE.Vector3(...JOINTS.head);
  const hair = {}, beard = {};
  hairNames.hair.forEach((n, i) => { const g = pack[i]; g.translate(-head.x, -head.y, -head.z); hair[n] = g; });
  hairNames.beard.forEach((n, i) => { const g = pack[hairNames.hair.length + i]; g.translate(-head.x, -head.y, -head.z); beard[n] = g; });
  // olho: esfera com o polo em +Z (a íris é pintada no shader)
  const eye = new THREE.SphereGeometry(EYE_RADIUS, 20, 14);
  eye.rotateX(Math.PI / 2);
  ASSETS = { geo, hair, beard, eye };
  return ASSETS;
}
export const HAIR_STYLES = () => ['careca', ...hairNames.hair];
export const BEARD_STYLES = () => ['nenhuma', ...hairNames.beard];

const hairMats = new Map();
function hairMaterial(color) {
  const key = new THREE.Color(color).getHexString();
  if (!hairMats.has(key)) {
    const m = new THREE.MeshStandardMaterial({ color, roughness: 0.62, metalness: 0.0 });
    m.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vHP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvHP = position;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vHP;')
        .replace('vec4 diffuseColor = vec4( diffuse, opacity );', 'float st = 0.82 + 0.18 * sin(vHP.x * 900.0 + sin(vHP.y * 300.0) * 2.0) * sin(vHP.z * 700.0 + vHP.y * 200.0);\nvec4 diffuseColor = vec4( diffuse * st, opacity );');
    };
    m.customProgramCacheKey = () => 'hairmat-v1';
    hairMats.set(key, m);
  }
  return hairMats.get(key);
}
const eyeMats = new Map();
function eyeMaterial(iris) {
  const key = new THREE.Color(iris).getHexString();
  if (!eyeMats.has(key)) {
    const ic = new THREE.Color(iris);
    const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.12 });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uIris = { value: ic };
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vEP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvEP = normalize(position);');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uIris;\nvarying vec3 vEP;')
        .replace('vec4 diffuseColor = vec4( diffuse, opacity );', `float zz = vEP.z;
// olho simples estilo desenho: escuro, com um ponto de brilho
vec3 ec = uIris * 0.25 + vec3(0.03);
ec = mix(ec, vec3(0.01), smoothstep(0.75, 0.9, zz));
vec4 diffuseColor = vec4( ec, opacity );`);
    };
    m.customProgramCacheKey = () => 'eyemat-v2';
    eyeMats.set(key, m);
  }
  return eyeMats.get(key);
}

// Decalque da camisa (frente: escudo + patrocinador + número; costas: nome + número).
// Mapeamento: frente u = (x+0.17)/0.34 (metade esquerda do canvas), costas espelhado (metade direita).
const FX = (x) => (x + 0.17) / 0.34 * 256;
const BX = (x) => 256 + (0.17 - x) / 0.34 * 256;
const FY = (y) => 256 * (1 - (y - 0.98) / 0.48);
export function makeShirtDecal({ number = 10, name = '', crest = null, sponsor = '', textColor = '#ffffff', outline = 'rgba(0,0,0,0.35)' }) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const g = c.getContext('2d');
  g.textAlign = 'center'; g.textBaseline = 'middle';
  if (crest) g.drawImage(crest, FX(0.072) - 16, FY(1.37) - 19, 32, 38);
  g.fillStyle = textColor; g.strokeStyle = outline;
  g.font = '900 26px sans-serif'; g.fillText(String(number), FX(-0.072), FY(1.37));
  if (sponsor) {
    g.save(); g.font = 'italic 900 34px sans-serif'; g.lineWidth = 3; g.translate(FX(0), FY(1.215));
    g.scale(Math.min(1, 205 / g.measureText(sponsor).width), 1);
    g.strokeText(sponsor, 0, 0); g.fillText(sponsor, 0, 0); g.restore();
  }
  g.save(); g.lineWidth = 6; g.font = '900 120px sans-serif';
  g.strokeText(String(number), BX(0), FY(1.19)); g.fillText(String(number), BX(0), FY(1.19)); g.restore();
  if (name) {
    g.save(); g.font = '800 30px sans-serif'; g.lineWidth = 3;
    const t = name.toUpperCase(); const w = g.measureText(t).width;
    g.translate(BX(0), FY(1.378)); g.scale(Math.min(1, 190 / w), 1);
    g.strokeText(t, 0, 0); g.fillText(t, 0, 0); g.restore();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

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

export class Player {
  // look: { skin, hair, hairColor, beard, iris, kit, boots, gloves, number, name, crest, sponsor, cosmetics:{hat,mask} }
  constructor(look, { lod = 1, shadow = true } = {}) {
    const A = loadCharacterAssets();
    this.lod = lod;
    this.root = new THREE.Group();
    this.bones = {};
    this.rest = {};
    for (const b of BONES) {
      const bone = new THREE.Bone(); bone.name = b;
      const j = JOINTS[b], par = PARENT[b];
      if (par) bone.position.set(j[0] - JOINTS[par][0], j[1] - JOINTS[par][1], j[2] - JOINTS[par][2]);
      else bone.position.set(j[0], j[1], j[2]);
      this.bones[b] = bone; this.rest[b] = bone.position.clone();
    }
    for (const b of BONES) if (PARENT[b]) this.bones[PARENT[b]].add(this.bones[b]);
    this.mat = makeKitMaterial();
    const mesh = new THREE.SkinnedMesh(A.geo[lod], this.mat);
    mesh.add(this.bones.hips);
    mesh.bind(new THREE.Skeleton(BONES.map((b) => this.bones[b])));
    mesh.frustumCulled = false;
    mesh.castShadow = shadow; mesh.receiveShadow = false;
    this.mesh = mesh;
    this.root.add(mesh);
    const B = blobParts(); this.blob = new THREE.Mesh(B.geo, B.mat); this.blob.position.y = 0.012; this.blob.renderOrder = 1;
    this.mesh.add(this.blob);
    this.headGroup = new THREE.Group();
    this.bones.head.add(this.headGroup);
    this.pose = neutral();
    this.setLook(look);
    applyPose(this.bones, this.rest, this.pose);
  }
  setLook(look) {
    const A = loadCharacterAssets();
    this.look = look;
    applyKit(this.mat, { skin: look.skin, hands: look.gloves || look.skin, kit: look.kit, boots: look.boots, sole: look.sole, hairColor: look.hairColor });
    if (this.decal) this.decal.dispose();
    this.decal = makeShirtDecal({ number: look.number ?? 10, name: look.name || '', crest: look.crest, sponsor: look.sponsor || '', textColor: look.kit.text || '#ffffff' });
    this.mat.userData.uniforms.uDecal.value = this.decal;
    this.mat.userData.uniforms.uHasDecal.value = 1;
    // cabeça: limpa e remonta cabelo, barba, olhos, cosméticos
    while (this.headGroup.children.length) this.headGroup.remove(this.headGroup.children[0]);
    const hm = hairMaterial(look.hairColor || '#2a1a10');
    const cos0 = look.cosmetics || {};
    const hatBase = (cos0.hat || '').split(':')[0], maskBase = (cos0.mask || '').split(':')[0];
    const noHair = MASK_HIDES_HAIR.has(maskBase);
    let hair = look.hair;
    if (HAT_HIDES_HAIR.has(hatBase) && hair && hair !== 'careca') hair = 'raspado';
    if (!noHair && hair && A.hair[hair]) {
      const m = new THREE.Mesh(A.hair[hair], hm); m.castShadow = CHAR_CFG.hairShadow && this.lod === 0; this.headGroup.add(m);
    }
    if (!noHair && look.beard && A.beard[look.beard]) { const m = new THREE.Mesh(A.beard[look.beard], hm); this.headGroup.add(m); }
    const em = eyeMaterial(look.iris || '#4a2e1a');
    for (const e of [EYE_L, EYE_R]) {
      const m = new THREE.Mesh(A.eye, em);
      m.position.set(e[0] - JOINTS.head[0], e[1] - JOINTS.head[1], e[2] - JOINTS.head[2] + 0.002); m.scale.set(1.3, 1.25, 1.1);
      this.headGroup.add(m);
    }
    const cos = look.cosmetics || {};
    for (const slot of ['hat', 'mask']) {
      if (cos[slot] && cos[slot] !== 'nenhum' && cos[slot] !== 'nenhuma') {
        const obj = buildCosmetic(slot, cos[slot], look);
        if (obj) this.headGroup.add(obj);
      }
    }
  }
  setPose(p) { this.pose = p; applyPose(this.bones, this.rest, p); }
  // posição de um osso no mundo
  boneWorld(name, out = new THREE.Vector3()) { return this.bones[name].getWorldPosition(out); }
  footWorld(side = 'R', out = new THREE.Vector3()) {
    const f = this.bones['foot' + side];
    out.set(0, -0.045, 0.1); return f.localToWorld(out);
  }
}
