// Bola: aparência (vários modelos para a loja) e física (gravidade, arrasto, efeito Magnus, quique, rolagem).
import * as THREE from 'three';
// Bola "Retrô de Couro": modelo e texturas reais escaneados ("Football", Poly Haven, CC0)
import leatherBin from '../assets/photo/ball_leather.bin';
import leatherDiff from '../assets/photo/ball_diff.jpg';
import leatherNor from '../assets/photo/ball_nor_gl.jpg';

export const BALL_R = 0.11;
export const BALL_SKINS = {
  classica: { name: 'Clássica', a: '#f4f4f4', b: '#151515', c: '#151515', mode: 0 },
  pro: { name: 'Pro Branca', a: '#f6f6f6', b: '#e11d48', c: '#1d4ed8', mode: 1 },
  noite: { name: 'Noturna', a: '#111827', b: '#22d3ee', c: '#a3e635', mode: 2, glow: 0.9 },
  ouro: { name: 'Ouro', a: '#ffcf4a', b: '#3a2a05', c: '#3a2a05', mode: 0, metal: 0.85 },
  fogo: { name: 'Fogo', a: '#ff7a1a', b: '#c81e1e', c: '#ffe066', mode: 3, glow: 0.35 },
  tricolor: { name: 'Tricolor', a: '#ffffff', b: '#16a34a', c: '#dc2626', mode: 4 },
  galaxia: { name: 'Galáxia', a: '#1e1b4b', b: '#c084fc', c: '#f0abfc', mode: 5, glow: 0.5 },
  retro: { name: 'Retrô de Couro', a: '#8a5a2b', b: '#5a3a1a', c: '#e8d5b0', mode: 6, photo: true },
};

function ballMaterial(skin) {
  const s = BALL_SKINS[skin] || BALL_SKINS.classica;
  const uniforms = { uA: { value: new THREE.Color(s.a) }, uB: { value: new THREE.Color(s.b) }, uC: { value: new THREE.Color(s.c) }, uMode: { value: s.mode }, uGlow: { value: s.glow || 0 } };
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: s.metal ? 0.3 : 0.5, metalness: s.metal || 0.0 });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vON;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvON = normalize(position);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
uniform vec3 uA, uB, uC; uniform int uMode; uniform float uGlow;
varying vec3 vON;
const float PHI = 1.618034;
vec3 FACE[20] = vec3[20](vec3(0.35682,0,0.93417), vec3(-0.35682,0,0.93417), vec3(0,0.93417,0.35682), vec3(0.57735,0.57735,0.57735), vec3(-0.57735,0.57735,0.57735), vec3(0,-0.93417,0.35682), vec3(0.57735,-0.57735,0.57735), vec3(-0.57735,-0.57735,0.57735), vec3(0.35682,0,-0.93417), vec3(-0.35682,0,-0.93417), vec3(0,0.93417,-0.35682), vec3(0.57735,0.57735,-0.57735), vec3(-0.57735,0.57735,-0.57735), vec3(0,-0.93417,-0.35682), vec3(0.57735,-0.57735,-0.57735), vec3(-0.57735,-0.57735,-0.57735), vec3(0.93417,0.35682,0), vec3(-0.93417,0.35682,0), vec3(0.93417,-0.35682,0), vec3(-0.93417,-0.35682,0));
vec3 ICO[12] = vec3[12](vec3(0,1,PHI), vec3(0,-1,PHI), vec3(0,1,-PHI), vec3(0,-1,-PHI), vec3(1,PHI,0), vec3(-1,PHI,0), vec3(1,-PHI,0), vec3(-1,-PHI,0), vec3(PHI,0,1), vec3(-PHI,0,1), vec3(PHI,0,-1), vec3(-PHI,0,-1));
`).replace('vec4 diffuseColor = vec4( diffuse, opacity );', `
vec3 n = normalize(vON);
float best = -2.0, second = -2.0; int bi = 0;
for (int i = 0; i < 12; i++) { float d = dot(n, normalize(ICO[i])); if (d > best) { second = best; best = d; bi = i; } else if (d > second) second = d; }
// gomos de bola real (icosaedro truncado): pentágonos nos vértices, costuras entre hexágonos nas arestas
float dv = best - second; float fw = fwidth(dv) * 1.2 + 1e-4;
float pent = smoothstep(0.212 - fw, 0.212 + fw, dv);
float bf = -2.0, sf = -2.0;
for (int i = 0; i < 20; i++) { float d = dot(n, FACE[i]); if (d > bf) { sf = bf; bf = d; } else if (d > sf) sf = d; }
float fw3 = fwidth(bf - sf) * 1.2 + 1e-4;
float seam = max((1.0 - smoothstep(0.0, 0.004 + fw3, bf - sf)) * (1.0 - pent), 1.0 - smoothstep(0.0, 0.01 + fw, abs(dv - 0.212)));
vec3 col = uA; vec3 glow = vec3(0.0);
if (uMode == 0) { col = mix(uA, uB, pent); }
else if (uMode == 1) { float sw = sin(atan(n.z, n.x) * 3.0 + n.y * 4.0); col = mix(uA, uB, smoothstep(0.82, 0.86, sw)); col = mix(col, uC, smoothstep(0.82, 0.86, -sw) * step(0.0, n.y)); col = mix(col, uB, pent * 0.0); }
else if (uMode == 2) { float l = smoothstep(0.02, 0.0, abs(best - 0.93)); col = uA; glow = mix(uB, uC, step(0.0, n.y)) * l; col += glow * 0.4; }
else if (uMode == 3) { float f = sin(n.y * 9.0 + sin(atan(n.z, n.x) * 5.0) * 1.5); col = mix(uA, uB, smoothstep(-0.2, 0.4, f)); col = mix(col, uC, pent); glow = uA * 0.35 * smoothstep(0.3, 1.0, f); }
else if (uMode == 4) { col = (bi < 4) ? uB : (bi < 8 ? uC : uA); col = mix(col, uA, 1.0 - smoothstep(0.80, 0.82, best)); }
else if (uMode == 5) { float st = step(0.995, fract(sin(dot(floor(n * 60.0), vec3(12.9898, 78.233, 37.719))) * 43758.5453)); col = mix(uA, uB, smoothstep(0.6, 1.0, sin(n.x * 5.0 + n.y * 3.0) * 0.5 + 0.5) * 0.6) + vec3(st); glow = uC * pent * 0.6; col = mix(col, uC, pent * 0.5); }
else if (uMode == 6) { float lc = abs(fract(atan(n.z, n.x) / 6.2831 * 6.0) - 0.5); col = mix(uA, uB, smoothstep(0.46, 0.5, lc)); col = mix(col, uC, smoothstep(0.03, 0.0, abs(n.y)) ); }
col = mix(col, col * 0.45, seam * 0.8);
vec4 diffuseColor = vec4( col, opacity );
`).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += glow * uGlow * 2.0;');
  };
  m.customProgramCacheKey = () => 'ballmat-v2';
  return m;
}

let LEATHER = null;
function leather() {
  if (LEATHER) return LEATHER;
  const b = leatherBin.buffer.slice(leatherBin.byteOffset, leatherBin.byteOffset + leatherBin.byteLength);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(b, 0, 1187 * 3), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(b, 14244, 1187 * 3), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(b, 28488, 1187 * 2), 2));
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(b, 37984, 5760), 1));
  g.computeBoundingSphere();
  const ld = new THREE.TextureLoader();
  const map = ld.load(leatherDiff); map.colorSpace = THREE.SRGBColorSpace; map.flipY = false; map.anisotropy = 4;
  const nor = ld.load(leatherNor); nor.flipY = false;
  const mat = new THREE.MeshStandardMaterial({ map, normalMap: nor, roughness: 0.66, metalness: 0 });
  mat.normalScale.set(1, -1);
  mat.userData.shared = true;
  LEATHER = { geo: g, mat };
  return LEATHER;
}
function skinParts(skin, sphere) {
  if ((BALL_SKINS[skin] || {}).photo) { const L = leather(); return { geo: L.geo, mat: L.mat }; }
  return { geo: sphere, mat: ballMaterial(skin) };
}
// pré-carrega as texturas reais (miniaturas da loja são desenhadas logo no início)
setTimeout(leather, 0);

export class Ball {
  constructor(skin = 'classica') {
    this.geo = new THREE.SphereGeometry(BALL_R, 40, 28);
    const sp = skinParts(skin, this.geo);
    this.mesh = new THREE.Mesh(sp.geo, sp.mat);
    this.mesh.castShadow = true;
    this.pos = new THREE.Vector3(0, BALL_R, 20);
    this.vel = new THREE.Vector3();
    this.spin = new THREE.Vector3();
    this.mode = 'rest';
    this.path = null;
    this.skin = skin;
    // sombra falsa (disco) para leitura de altura
    const sc = document.createElement('canvas'); sc.width = sc.height = 64;
    const g = sc.getContext('2d'); const gr = g.createRadialGradient(32, 32, 2, 32, 32, 30);
    gr.addColorStop(0, 'rgba(0,0,0,0.5)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    this.blob = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false }));
    this.blob.rotation.x = -Math.PI / 2; this.blob.renderOrder = 1;
    this.trail = [];
  }
  setSkin(skin) {
    this.skin = skin;
    if (!this.mesh.material.userData.shared) this.mesh.material.dispose();
    const sp = skinParts(skin, this.geo); this.mesh.geometry = sp.geo; this.mesh.material = sp.mat;
  }
  place(p) { this.pos.copy(p); this.pos.y = Math.max(this.pos.y, BALL_R); this.vel.set(0, 0, 0); this.spin.set(0, 0, 0); this.mode = 'rest'; this.path = null; this.sync(); }
  // segue uma trajetória desenhada: pts (Vector3[]), cum (comprimentos acumulados), v0, a (desaceleração)
  followPath(path) { this.path = path; this.path.t = 0; this.mode = 'path'; }
  step(dt) {
    const prev = this._prev || (this._prev = new THREE.Vector3());
    prev.copy(this.pos);
    if (this.mode === 'path') {
      const P = this.path;
      P.t += dt;
      const s = Math.min(P.L, P.v0 * P.t - 0.5 * P.a * P.t * P.t);
      this.pos.copy(samplePath(P, s));
      if (dt > 0) this.vel.copy(this.pos).sub(prev).divideScalar(dt);
      if (s >= P.L - 1e-4 || P.t >= P.T) {
        this.mode = 'free';
        this.vel.copy(P.endVel);
      }
      this.spin.copy(P.spinVis);
    } else if (this.mode === 'free') {
      const v = this.vel;
      const sp = v.length();
      // arrasto + Magnus
      const kd = 0.012, km = 0.0035;
      const ax = -kd * sp * v.x + km * (this.spin.y * v.z - this.spin.z * v.y);
      const ay = -9.81 - kd * sp * v.y + km * (this.spin.z * v.x - this.spin.x * v.z);
      const az = -kd * sp * v.z + km * (this.spin.x * v.y - this.spin.y * v.x);
      v.x += ax * dt; v.y += ay * dt; v.z += az * dt;
      this.pos.addScaledVector(v, dt);
      if (this.pos.y < BALL_R) {
        this.pos.y = BALL_R;
        if (v.y < -1.0) { v.y = -v.y * 0.52; v.x *= 0.86; v.z *= 0.86; this.bounced = (this.bounced || 0) + 1; }
        else {
          v.y = 0;
          const h = Math.hypot(v.x, v.z);
          const nh = Math.max(0, h - 2.2 * dt);
          if (h > 1e-5) { v.x *= nh / h; v.z *= nh / h; }
          // rolando: giro coerente com o movimento
          this.spin.set(v.z / BALL_R, 0, -v.x / BALL_R);
        }
      }
      this.spin.multiplyScalar(Math.pow(0.6, dt));
      if (this.pos.y <= BALL_R + 1e-3 && v.lengthSq() < 0.0004) { v.set(0, 0, 0); }
    }
    // rotação visual
    const w = this.spin.length();
    if (w > 1e-4) this.mesh.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(this.spin.clone().divideScalar(w), w * dt));
    this.sync();
  }
  sync() {
    this.mesh.position.copy(this.pos);
    this.blob.position.set(this.pos.x, 0.012, this.pos.z);
    const h = Math.max(0, this.pos.y - BALL_R);
    const s = 1 + h * 0.15;
    this.blob.scale.set(s, s, s);
    this.blob.material.opacity = Math.max(0.15, 1 - h * 0.12);
  }
}

// amostra a trajetória por comprimento de arco
const _v = new THREE.Vector3();
export function samplePath(P, s) {
  const { pts, cum } = P;
  if (s <= 0) return _v.copy(pts[0]);
  let lo = 0, hi = cum.length - 1;
  if (s >= cum[hi]) return _v.copy(pts[hi]);
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (cum[mid] < s) lo = mid; else hi = mid; }
  const t = (s - cum[lo]) / (cum[hi] - cum[lo] || 1);
  return _v.copy(pts[lo]).lerp(pts[hi], t);
}
