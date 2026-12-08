// Gol com traves, rede deformável e colisões.
import * as THREE from 'three';
import { FIELD } from './pitch.js';

const POST_R = 0.06;
const HW = FIELD.goalHalfW + POST_R;      // centro das traves
const H = FIELD.goalH + POST_R;           // centro do travessão
const TOP_D = 0.9, BACK_D = 2.0;          // profundidade da rede no alto e no chão

function netTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 64, 64);
  g.strokeStyle = 'rgba(255,255,255,0.95)'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(32, 0); g.lineTo(64, 32); g.lineTo(32, 64); g.lineTo(0, 32); g.closePath(); g.stroke();
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class Goal {
  constructor(z = 0, facing = 1) {
    this.z = z; this.facing = facing;           // facing=+1: boca do gol voltada para +Z
    this.group = new THREE.Group();
    this.group.position.z = z;
    if (facing < 0) this.group.rotation.y = Math.PI;
    const white = new THREE.MeshStandardMaterial({ color: 0xf7f7f7, roughness: 0.35, metalness: 0.1 });
    const post = new THREE.CylinderGeometry(POST_R, POST_R, H + POST_R, 20);
    for (const s of [-1, 1]) {
      const m = new THREE.Mesh(post, white); m.position.set(s * HW, (H + POST_R) / 2, 0); m.castShadow = true; this.group.add(m);
    }
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(POST_R, POST_R, HW * 2 + POST_R * 2, 20), white);
    bar.rotation.z = Math.PI / 2; bar.position.set(0, H, 0); bar.castShadow = true; this.group.add(bar);
    // estrutura de trás
    const thin = new THREE.MeshStandardMaterial({ color: 0xdddddd, roughness: 0.5 });
    const rodG = (len) => new THREE.CylinderGeometry(0.025, 0.025, len, 8);
    const backLen = Math.hypot(BACK_D - TOP_D, H);
    for (const s of [-1, 1]) {
      const top = new THREE.Mesh(rodG(TOP_D), thin); top.rotation.x = Math.PI / 2; top.position.set(s * HW, H, -TOP_D / 2); this.group.add(top);
      const back = new THREE.Mesh(rodG(backLen), thin); back.position.set(s * HW, H / 2, -(TOP_D + BACK_D) / 2); back.rotation.x = -Math.atan2(BACK_D - TOP_D, H); this.group.add(back);
      const base = new THREE.Mesh(rodG(BACK_D), thin); base.rotation.x = Math.PI / 2; base.position.set(s * HW, 0.025, -BACK_D / 2); this.group.add(base);
    }
    const backBar = new THREE.Mesh(rodG(HW * 2), thin); backBar.rotation.z = Math.PI / 2; backBar.position.set(0, 0.025, -BACK_D); this.group.add(backBar);
    const topBar = new THREE.Mesh(rodG(HW * 2), thin); topBar.rotation.z = Math.PI / 2; topBar.position.set(0, H, -TOP_D); this.group.add(topBar);

    // rede: painéis (fundo, teto, laterais) com vértices deformáveis
    this.netTex = netTexture();
    const netMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: this.netTex, transparent: true, side: THREE.DoubleSide, depthWrite: false, roughness: 0.9, alphaTest: 0.02 });
    this.panels = [];
    const cell = 0.14;
    const addPanel = (corners, nu, nv) => {
      // corners: p00, p10, p01, p11 (u ao longo da largura, v ao longo da altura)
      const g = new THREE.PlaneGeometry(1, 1, nu, nv);
      const pos = g.attributes.position, uv = g.attributes.uv;
      const [a, b, c, d] = corners.map((p) => new THREE.Vector3(...p));
      const lenU = a.distanceTo(b), lenV = a.distanceTo(c);
      for (let i = 0; i < pos.count; i++) {
        const u = uv.getX(i), v = uv.getY(i);
        const p = new THREE.Vector3().copy(a).multiplyScalar((1 - u) * (1 - v)).addScaledVector(b, u * (1 - v)).addScaledVector(c, (1 - u) * v).addScaledVector(d, u * v);
        pos.setXYZ(i, p.x, p.y, p.z);
        uv.setXY(i, (u * lenU) / cell, (v * lenV) / cell);
      }
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, netMat); m.renderOrder = 2;
      this.group.add(m);
      this.panels.push({ mesh: m, base: Float32Array.from(pos.array) });
    };
    addPanel([[-HW, 0, -BACK_D], [HW, 0, -BACK_D], [-HW, H, -TOP_D], [HW, H, -TOP_D]], 36, 14);   // fundo
    addPanel([[-HW, H, 0], [HW, H, 0], [-HW, H, -TOP_D], [HW, H, -TOP_D]], 36, 5);                 // teto
    for (const s of [-1, 1]) addPanel([[s * HW, 0, 0], [s * HW, 0, -BACK_D], [s * HW, H, 0], [s * HW, H, -TOP_D]], 12, 14); // laterais
    this.bulges = [];
  }
  // impacto na rede (coordenadas do mundo)
  hitNet(point, dir, strength) {
    const local = this.group.worldToLocal(point.clone());
    const ld = dir.clone().applyQuaternion(this.group.quaternion.clone().invert()).normalize();
    this.bulges.push({ p: local, d: ld, a: Math.min(0.55, 0.06 + strength * 0.018), t: 0 });
    if (this.bulges.length > 4) this.bulges.shift();
  }
  update(dt) {
    for (const b of this.bulges) b.t += dt;
    this.bulges = this.bulges.filter((b) => b.t < 2.5);
    const active = this.bulges.length > 0;
    if (!active && !this._dirty) return;
    this._dirty = active;
    const tmp = new THREE.Vector3();
    for (const pn of this.panels) {
      const pos = pn.mesh.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        let x = pn.base[i * 3], y = pn.base[i * 3 + 1], z = pn.base[i * 3 + 2];
        for (const b of this.bulges) {
          tmp.set(x - b.p.x, y - b.p.y, z - b.p.z);
          const fall = Math.exp(-tmp.lengthSq() / 0.55);
          const osc = Math.exp(-b.t * 3.2) * Math.cos(b.t * 9);
          const k = b.a * fall * osc;
          x += b.d.x * k; y += b.d.y * k * 0.5; z += b.d.z * k;
        }
        pos.setXYZ(i, x, y, z);
      }
      pos.needsUpdate = true;
    }
  }
  // Colisão da bola (pos/vel no mundo; gol em z=0 voltado para +Z). Retorna evento ou null.
  collide(ball, r) {
    const p = ball.pos, v = ball.vel;
    const ev = [];
    // traves (cilindros verticais)
    for (const s of [-1, 1]) {
      const dx = p.x - s * HW, dz = p.z - this.z;
      const d = Math.hypot(dx, dz);
      if (d < r + POST_R && p.y < H + POST_R) {
        const nx = dx / d, nz = dz / d;
        const vn = v.x * nx + v.z * nz;
        if (vn < 0) { v.x -= 1.75 * vn * nx; v.z -= 1.75 * vn * nz; ev.push({ type: 'post', speed: -vn }); }
        p.x = s * HW + nx * (r + POST_R); p.z = this.z + nz * (r + POST_R);
      }
    }
    // travessão
    {
      const dy = p.y - H, dz = p.z - this.z;
      const d = Math.hypot(dy, dz);
      if (d < r + POST_R && Math.abs(p.x) < HW) {
        const ny = dy / d, nz = dz / d;
        const vn = v.y * ny + v.z * nz;
        if (vn < 0) { v.y -= 1.75 * vn * ny; v.z -= 1.75 * vn * nz; ev.push({ type: 'bar', speed: -vn }); }
        p.y = H + ny * (r + POST_R); p.z = this.z + nz * (r + POST_R);
      }
    }
    // dentro do gol: rede
    const lz = this.z - p.z; // profundidade dentro do gol (positiva atrás da linha)
    if (lz > 0 && lz < BACK_D + 0.5) {
      const inside = Math.abs(p.x) < HW - POST_R && p.y < H;
      if (inside || this._inGoal) {
        this._inGoal = true;
        // fundo inclinado: profundidade máxima depende da altura
        const maxD = BACK_D - (BACK_D - TOP_D) * Math.min(1, Math.max(0, p.y / H)) - r;
        if (lz > maxD) {
          p.z = this.z - maxD;
          if (v.z < 0) { this.hitNet(p, new THREE.Vector3(0, 0, -1), -v.z); ev.push({ type: 'net', speed: -v.z }); v.z *= -0.12; v.x *= 0.5; v.y *= 0.4; }
        }
        for (const s of [-1, 1]) {
          const lim = HW - POST_R - r;
          if (s * p.x > lim) { p.x = s * lim; if (s * v.x > 0) { this.hitNet(p, new THREE.Vector3(s, 0, 0), Math.abs(v.x)); v.x *= -0.15; v.z *= 0.6; ev.push({ type: 'net', speed: 2 }); } }
        }
        if (p.y > H - r) { p.y = H - r; if (v.y > 0) { this.hitNet(p, new THREE.Vector3(0, 1, 0), v.y); v.y *= -0.1; ev.push({ type: 'net', speed: 2 }); } }
      } else if (Math.abs(p.x) > HW && Math.abs(p.x) < HW + r + 0.05 && p.y < H) {
        // rede lateral por fora
        const s = Math.sign(p.x);
        p.x = s * (HW + r + 0.05);
        if (s * v.x < 0) { this.hitNet(p, new THREE.Vector3(-s, 0, 0), Math.abs(v.x)); v.x *= -0.2; v.z *= 0.5; ev.push({ type: 'sidenet', speed: 2 }); }
      } else if (p.y > H && p.y < H + r + 0.04 && Math.abs(p.x) < HW && lz < TOP_D) {
        // teto da rede por cima
        p.y = H + r + 0.04; if (v.y < 0) { this.hitNet(p, new THREE.Vector3(0, -1, 0), Math.abs(v.y)); v.y *= -0.25; ev.push({ type: 'topnet', speed: 2 }); }
      }
    }
    return ev;
  }
  resetState() { this._inGoal = false; this.bulges = []; this._dirty = true; this.update(0); }
}
export const GOAL_DIMS = { HW, H, POST_R, TOP_D, BACK_D };
