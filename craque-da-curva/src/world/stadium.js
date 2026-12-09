// Estádio: arquibancadas com torcida animada (instanciada), placas de LED, cobertura, luzes e céu.
import * as THREE from 'three';
import { createBackdrop } from './backdrop.js';
import { createPitch } from './pitch.js';
import { Goal } from './goal.js';

const BRANDS = [
  ['VOLTA', '#0d1117', '#ffffff'], ['NOVA ENERGIA', '#0d1117', '#7dd3fc'], ['ARCO', '#ffffff', '#111111'], ['RAIO', '#0d1117', '#f2c230'],
  ['PULSO', '#b91c1c', '#ffffff'], ['TERRA', '#0d1117', '#86efac'], ['ONDA', '#1e3a8a', '#ffffff'], ['FAROL', '#0d1117', '#fb923c'],
];
const AD_FONT = '"Barlow Condensed", "Roboto Condensed", "Arial Narrow", sans-serif';

function drawAds(c, text) {
  const g = c.getContext('2d');
  const n = 8; const w = c.width / n;
  for (let i = 0; i < n; i++) {
    const [name, bg, fg] = text ? [text, i % 2 ? '#0d1117' : '#3fcf6e', i % 2 ? '#ffffff' : '#08130c'] : BRANDS[i % BRANDS.length];
    g.fillStyle = bg; g.fillRect(i * w, 0, w, 64);
    g.fillStyle = 'rgba(255,255,255,0.06)'; g.fillRect(i * w, 0, 2, 64);
    g.fillStyle = fg; g.font = `700 44px ${AD_FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.save(); g.translate(i * w + w / 2, 34); const tw = g.measureText(name).width; g.scale(Math.min(1, (w - 40) / tw), 1); g.fillText(name, 0, 0); g.restore();
  }
}
function adTexture(text = null) {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 64;
  drawAds(c, text);
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  // redesenha quando a fonte embutida terminar de carregar
  if (document.fonts && document.fonts.load) document.fonts.load(`700 44px ${AD_FONT}`).then(() => { drawAds(c, text); t.needsUpdate = true; }).catch(() => {});
  return t;
}

function crowdAtlas(colors) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256;
  const g = c.getContext('2d');
  const skins = ['#f1c7a5', '#d9a07a', '#b07850', '#7a4a2a', '#5a341c', '#e8b48a'];
  const hairs = ['#1a120c', '#3a2414', '#6b4423', '#c99a4a', '#111111', '#8a8a8a'];
  const others = ['#ffffff', '#1f2937', '#dc2626', '#2563eb', '#f59e0b', '#10b981', '#6b7280', '#111827'];
  let k = 0;
  for (let row = 0; row < 2; row++) for (let col = 0; col < 16; col++, k++) {
    const x0 = col * 64, y0 = row * 128;
    const r = (n) => { const v = Math.sin(k * 12.9898 + n * 78.233) * 43758.5453; return v - Math.floor(v); };
    const shirt = r(1) < 0.72 ? colors[Math.floor(r(2) * colors.length)] : others[Math.floor(r(3) * others.length)];
    const skin = skins[Math.floor(r(4) * skins.length)], hair = hairs[Math.floor(r(5) * hairs.length)];
    const raised = r(6) < 0.35, scarf = r(7) < 0.25;
    const cx = x0 + 32;
    g.fillStyle = shirt;
    // corpo
    g.beginPath(); g.moveTo(cx - 17, y0 + 128); g.lineTo(cx - 15, y0 + 62); g.quadraticCurveTo(cx, y0 + 52, cx + 15, y0 + 62); g.lineTo(cx + 17, y0 + 128); g.closePath(); g.fill();
    // braços
    g.strokeStyle = shirt; g.lineWidth = 9; g.lineCap = 'round';
    if (raised) { g.beginPath(); g.moveTo(cx - 13, y0 + 66); g.lineTo(cx - 22, y0 + 30); g.moveTo(cx + 13, y0 + 66); g.lineTo(cx + 22, y0 + 30); g.stroke(); g.fillStyle = skin; g.beginPath(); g.arc(cx - 22, y0 + 27, 5, 0, 7); g.arc(cx + 22, y0 + 27, 5, 0, 7); g.fill(); }
    else { g.beginPath(); g.moveTo(cx - 15, y0 + 66); g.lineTo(cx - 19, y0 + 108); g.moveTo(cx + 15, y0 + 66); g.lineTo(cx + 19, y0 + 108); g.stroke(); }
    if (scarf) { g.fillStyle = colors[1 % colors.length]; g.fillRect(cx - 14, y0 + 60, 28, 7); if (raised) { g.fillRect(cx - 28, y0 + 14, 56, 9); } }
    // cabeça
    g.fillStyle = skin; g.beginPath(); g.ellipse(cx, y0 + 44, 11, 13, 0, 0, 7); g.fill();
    g.fillStyle = hair; g.beginPath(); g.ellipse(cx, y0 + 37, 11.5, 8, 0, Math.PI, 0); g.fill();
    if (r(8) < 0.2) { g.fillStyle = colors[0]; g.beginPath(); g.ellipse(cx, y0 + 35, 12, 7, 0, Math.PI, 0); g.fill(); g.fillRect(cx - 2, y0 + 34, 16, 3); }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

const crowdVS = `
attribute vec3 iOffset; attribute float iVar; attribute float iPhase; attribute float iYaw;
uniform float uTime; uniform float uExcite;
varying vec2 vUv; varying float vShade;
void main() {
  float c = cos(iYaw), s = sin(iYaw);
  vec3 p = position;
  float jump = uExcite * max(0.0, sin(uTime * 9.0 + iPhase * 6.28)) * 0.32 + 0.025 * sin(uTime * 2.0 + iPhase * 20.0);
  p.y += jump;
  vec3 wp = vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z) + iOffset;
  float vi = floor(iVar);
  vUv = vec2((mod(vi, 16.0) + uv.x) / 16.0, (floor(vi / 16.0) + uv.y) / 2.0);
  vShade = 0.72 + 0.28 * fract(iPhase * 7.13);
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
}`;
const crowdFS = `
uniform sampler2D uMap; uniform vec3 uLight;
varying vec2 vUv; varying float vShade;
void main() {
  vec4 c = texture2D(uMap, vUv);
  if (c.a < 0.5) discard;
  gl_FragColor = vec4(c.rgb * uLight * vShade, 1.0);
  #include <colorspace_fragment>
}`;

function steppedStand(len, rows, rd, rh, base) {
  // perfil em degraus no plano (z para trás, y para cima); extrudado em X
  const shape = new THREE.Shape();
  shape.moveTo(0, 0); shape.lineTo(0, base);
  for (let i = 0; i < rows; i++) { shape.lineTo(i * rd, base + i * rh); shape.lineTo((i + 1) * rd, base + i * rh); }
  shape.lineTo(rows * rd, base + rows * rh + 1.2); shape.lineTo(rows * rd + 0.6, base + rows * rh + 1.2); shape.lineTo(rows * rd + 0.6, 0); shape.closePath();
  const g = new THREE.ExtrudeGeometry(shape, { depth: len, bevelEnabled: false, steps: 1 });
  // extrusão em +Z: gira para extrudar em X, com a profundidade indo para -Z (afastando do campo)
  g.rotateY(Math.PI / 2); g.translate(-len / 2, 0, 0);
  g.computeVertexNormals();
  return g;
}

export class Stadium {
  constructor(scene, { quality = 'alta', crowdColors = ['#f2c14e', '#1b5e20'], photo = true } = {}) {
    this.scene = scene;
    this.group = new THREE.Group();
    scene.add(this.group);
    this.pitch = createPitch(quality);
    this.group.add(this.pitch);
    this.goal = new Goal(0, 1);
    this.group.add(this.goal.group);
    this.farGoal = new Goal(105, -1);
    this.group.add(this.farGoal.group);
    this.time = 0;
    this.excite = 0;
    this.photo = photo;
    if (photo) { this.backdrop = createBackdrop(); this.group.add(this.backdrop); }
    else this._buildStands(quality, crowdColors);
    this._buildBoards();
    this._buildExtras();
    this._lights(quality);
  }
  _buildStands(quality, crowdColors) {
    const concrete = new THREE.MeshLambertMaterial({ color: 0x5b6573 });
    const seats = new THREE.MeshLambertMaterial({ color: 0x24324a });
    const RD = 0.82, RH = 0.44, ROWS = 26, BASE = 1.6;
    const stands = [
      // [centro x, centro z, comprimento, yaw]  (yaw 0: arquibancada atrás do gol, olhando para +Z)
      { x: 0, z: -7.5, len: 96, yaw: 0, crowdLen: 92 },
      { x: -41, z: 52.5, len: 124, yaw: Math.PI / 2, crowdLen: 120, zMin: -8, zMax: 70 },
      { x: 41, z: 52.5, len: 124, yaw: -Math.PI / 2, crowdLen: 120, zMin: -8, zMax: 70 },
      { x: 0, z: 112.5, len: 96, yaw: Math.PI, crowdLen: 0 },
    ];
    const geo = steppedStand(1, ROWS, RD, RH, BASE);
    const crowdPos = [];
    const density = quality === 'alta' ? 1 : quality === 'media' ? 0.7 : 0.45;
    for (const st of stands) {
      const m = new THREE.Mesh(geo, seats);
      m.scale.x = st.len;
      m.position.set(st.x, 0, st.z);
      m.rotation.y = st.yaw;
      m.receiveShadow = false;
      this.group.add(m);
      // muro frontal
      const wall = new THREE.Mesh(new THREE.BoxGeometry(st.len, BASE, 0.3), concrete);
      wall.position.set(0, BASE / 2, 0.15); m.add(wall); wall.scale.x = 1 / st.len;
      // torcida
      if (!st.crowdLen) continue;
      const spacing = 0.62 / Math.sqrt(density);
      const fwd = new THREE.Vector3(Math.sin(st.yaw), 0, Math.cos(st.yaw));
      const right = new THREE.Vector3(fwd.z, 0, -fwd.x);
      for (let r = 0; r < ROWS; r++) {
        for (let u = -st.crowdLen / 2; u < st.crowdLen / 2; u += spacing) {
          if (Math.random() > 0.93) continue;
          const back = r * RD + RD * 0.5;
          const p = new THREE.Vector3(st.x, BASE + r * RH, st.z).addScaledVector(right, u + (Math.random() - 0.5) * 0.15).addScaledVector(fwd, -back);
          if (st.zMin !== undefined && (p.z < st.zMin || p.z > st.zMax)) continue;
          crowdPos.push(p.x, p.y, p.z, st.yaw);
        }
      }
    }
    // cantos (blocos inclinados)
    for (const s of [-1, 1]) {
      const m = new THREE.Mesh(geo, seats);
      m.scale.x = 14; m.position.set(s * 38, 0, -5.5); m.rotation.y = s * -Math.PI / 4; this.group.add(m);
    }
    // cobertura
    const roofMat = new THREE.MeshLambertMaterial({ color: 0x1b2230, side: THREE.DoubleSide });
    const roofY = BASE + ROWS * RH + 6;
    const roofBack = new THREE.Mesh(new THREE.BoxGeometry(120, 0.6, 26), roofMat); roofBack.position.set(0, roofY, -19); this.group.add(roofBack);
    for (const s of [-1, 1]) { const r = new THREE.Mesh(new THREE.BoxGeometry(26, 0.6, 140), roofMat); r.position.set(s * 53, roofY, 52.5); this.group.add(r); }
    const lightMat = new THREE.MeshBasicMaterial({ color: 0xfffbe8 });
    for (let i = -6; i <= 6; i++) { const l = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.5, 0.5), lightMat); l.position.set(i * 8, roofY - 0.5, -6.4); this.group.add(l); }
    for (const s of [-1, 1]) for (let i = 0; i < 12; i++) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 3.2), lightMat); l.position.set(s * 40.4, roofY - 0.5, -2 + i * 9.5); this.group.add(l); }
    // colunas da cobertura
    const col = new THREE.CylinderGeometry(0.35, 0.45, roofY, 10);
    for (let i = -2; i <= 2; i++) { const c = new THREE.Mesh(col, concrete); c.position.set(i * 24, roofY / 2, -30); this.group.add(c); }
    // torcida instanciada
    const n = crowdPos.length / 4;
    const quad = new THREE.PlaneGeometry(0.62, 1.24); quad.translate(0, 0.62, 0);
    const ig = new THREE.InstancedBufferGeometry();
    ig.index = quad.index; ig.attributes.position = quad.attributes.position; ig.attributes.uv = quad.attributes.uv;
    const off = new Float32Array(n * 3), vr = new Float32Array(n), ph = new Float32Array(n), yaw = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      off[i * 3] = crowdPos[i * 4]; off[i * 3 + 1] = crowdPos[i * 4 + 1]; off[i * 3 + 2] = crowdPos[i * 4 + 2]; yaw[i] = crowdPos[i * 4 + 3];
      vr[i] = Math.floor(Math.random() * 32); ph[i] = Math.random();
    }
    ig.setAttribute('iOffset', new THREE.InstancedBufferAttribute(off, 3));
    ig.setAttribute('iVar', new THREE.InstancedBufferAttribute(vr, 1));
    ig.setAttribute('iPhase', new THREE.InstancedBufferAttribute(ph, 1));
    ig.setAttribute('iYaw', new THREE.InstancedBufferAttribute(yaw, 1));
    ig.instanceCount = n;
    this.crowdMat = new THREE.ShaderMaterial({
      vertexShader: crowdVS, fragmentShader: crowdFS,
      uniforms: { uMap: { value: crowdAtlas(crowdColors) }, uTime: { value: 0 }, uExcite: { value: 0 }, uLight: { value: new THREE.Color(1.0, 0.98, 0.95) } },
    });
    const crowd = new THREE.Mesh(ig, this.crowdMat);
    crowd.frustumCulled = false;
    this.group.add(crowd);
    this.crowd = crowd;
  }
  setCrowdColors(colors) { if (!this.crowdMat) return; const old = this.crowdMat.uniforms.uMap.value; this.crowdMat.uniforms.uMap.value = crowdAtlas(colors); old.dispose(); }
  _buildBoards() {
    this.adTex = adTexture();
    this.goalTex = adTexture('GOL');
    const mat = new THREE.MeshBasicMaterial({ map: this.adTex, toneMapped: false });
    mat.color.setScalar(0.92);
    this.adMat = mat;
    const back = new THREE.MeshLambertMaterial({ color: 0x111111 });
    const mk = (len, x, z, yaw, rep) => {
      const g = new THREE.Group();
      const face = new THREE.Mesh(new THREE.PlaneGeometry(len, 0.9), mat);
      face.position.y = 0.55;
      const uv = face.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * rep);
      const box = new THREE.Mesh(new THREE.BoxGeometry(len, 1.0, 0.2), back); box.position.set(0, 0.5, -0.11);
      g.add(face, box); g.position.set(x, 0, z); g.rotation.y = yaw; this.group.add(g);
    };
    mk(56, 0, -4.2, 0, 2.2);
    for (const s of [-1, 1]) { mk(60, s * 37.5, 26, -s * Math.PI / 2, 2.4); }
  }
  _buildExtras() {
    // bandeirinhas de escanteio
    const pole = new THREE.CylinderGeometry(0.02, 0.02, 1.5, 6);
    const pm = new THREE.MeshLambertMaterial({ color: 0xfafafa });
    const fm = new THREE.MeshLambertMaterial({ color: 0xf43f5e, side: THREE.DoubleSide });
    for (const x of [-34, 34]) for (const z of [0, 105]) {
      const p = new THREE.Mesh(pole, pm); p.position.set(x, 0.75, z); this.group.add(p);
      const f = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.3), fm); f.position.set(x + 0.2 * Math.sign(-x), 1.35, z); this.group.add(f);
    }
    // pista ao redor (tom mais escuro) e anel externo
    const ring = new THREE.Mesh(new THREE.PlaneGeometry(240, 300), new THREE.MeshLambertMaterial({ color: 0x24402a }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(0, -0.02, 52.5); this.group.add(ring);
    // fotógrafos / câmeras atrás do gol
    const camMat = new THREE.MeshLambertMaterial({ color: 0x1f2937 });
    for (const x of [-12, -9, 9, 12.5]) { const c = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.9, 0.5), camMat); c.position.set(x, 0.45, -2.8); this.group.add(c); }
  }
  _lights(quality) {
    const hemi = new THREE.HemisphereLight(0xd6e6ff, 0x3d5a2f, 0.95);
    this.scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xfff1dc, 2.7);
    sun.castShadow = quality === 'alta';
    const ms = quality === 'alta' ? 2048 : 1024;
    sun.shadow.mapSize.set(ms, ms);
    Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22, near: 1, far: 120 });
    sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
    this.scene.add(sun, sun.target);
    this.sun = sun; this.hemi = hemi;
    this.sunOffset = new THREE.Vector3(-18, 34, 14);
    // luz equivalente (hemisférica + sol) para o gramado sem iluminação por pixel
    if (this.pitch && this.pitch.userData.uLight) {
      const ndl = Math.max(0, this.sunOffset.clone().normalize().y);
      this.pitch.userData.uLight.value.copy(hemi.color).multiplyScalar(hemi.intensity).add(sun.color.clone().multiplyScalar(sun.intensity * ndl)).multiplyScalar(1 / Math.PI);
    }
    // céu
    const c = document.createElement('canvas'); c.width = 4; c.height = 256;
    const g = c.getContext('2d'); const gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, '#5c8fd6'); gr.addColorStop(0.55, '#a9c8ee'); gr.addColorStop(1, '#e8d9c0');
    g.fillStyle = gr; g.fillRect(0, 0, 4, 256);
    const sky = new THREE.CanvasTexture(c); sky.colorSpace = THREE.SRGBColorSpace;
    this.scene.background = this.photo ? new THREE.Color(0xc9d8e8) : sky;
    this.scene.fog = this.photo ? new THREE.Fog(0x6a962d, 75, 200) : new THREE.Fog(0xb8cbe0, 90, 260);
  }
  focus(p) {
    this.sun.target.position.set(p.x, 0, p.z - 8);
    this.sun.position.copy(this.sun.target.position).add(this.sunOffset);
  }
  goalFlash(on) { this.adMat.map = on ? this.goalTex : this.adTex; }
  update(dt) {
    this.time += dt;
    this.excite = Math.max(0, this.excite - dt * 0.25);
    if (this.crowdMat) {
      this.crowdMat.uniforms.uTime.value = this.time;
      this.crowdMat.uniforms.uExcite.value = Math.min(1, this.excite);
    }
    this.adMat.map.offset.x = (this.time * 0.05) % 1;
    this.goal.update(dt);
  }
}
