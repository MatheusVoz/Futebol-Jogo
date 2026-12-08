// Efeitos: traço 3D da trajetória, rastro da bola, confetes e anéis-alvo.
import * as THREE from 'three';

export class PathLine {
  constructor(scene) {
    this.scene = scene; this.mesh = null; this.alpha = 0;
    this.mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false });
  }
  show(pts) {
    this.clear();
    if (pts.length < 2) return;
    const curve = new THREE.CatmullRomCurve3(pts);
    const geo = new THREE.TubeGeometry(curve, Math.min(120, pts.length * 2), 0.055, 6, false);
    this.mesh = new THREE.Mesh(geo, this.mat); this.mesh.renderOrder = 3;
    this.scene.add(this.mesh); this.alpha = 0.9; this.mat.opacity = 0.9;
  }
  fade() { this.fading = true; }
  clear() { if (this.mesh) { this.scene.remove(this.mesh); this.mesh.geometry.dispose(); this.mesh = null; } this.fading = false; }
  update(dt) { if (this.mesh && this.fading) { this.alpha -= dt * 0.9; this.mat.opacity = Math.max(0, this.alpha); if (this.alpha <= 0) this.clear(); } }
}

export class BallTrail {
  constructor(scene, n = 26) {
    this.n = n; this.pts = [];
    const geo = new THREE.BufferGeometry();
    this.pos = new Float32Array(n * 2 * 3); this.alpha = new Float32Array(n * 2);
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    geo.setAttribute('alpha', new THREE.BufferAttribute(this.alpha, 1));
    const idx = []; for (let i = 0; i < n - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    geo.setIndex(idx);
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uColor: { value: new THREE.Color(1, 1, 1) } },
      vertexShader: 'attribute float alpha; varying float vA; void main(){ vA = alpha; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'uniform vec3 uColor; varying float vA; void main(){ gl_FragColor = vec4(uColor, vA * 0.55); }',
    });
    this.mesh = new THREE.Mesh(geo, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 3;
    scene.add(this.mesh); this.on = false;
  }
  setColor(c) { this.mat.uniforms.uColor.value.set(c); }
  reset() { this.pts = []; this.on = false; this.alpha.fill(0); this.mesh.geometry.attributes.alpha.needsUpdate = true; }
  update(ballPos, camera, active) {
    if (active) { this.pts.unshift(ballPos.clone()); if (this.pts.length > this.n) this.pts.pop(); }
    else if (this.pts.length) this.pts.pop();
    const n = this.pts.length;
    const camPos = camera.position;
    for (let i = 0; i < this.n; i++) {
      const p = this.pts[Math.min(i, n - 1)] || ballPos;
      const q = this.pts[Math.min(i + 1, n - 1)] || p;
      const dir = new THREE.Vector3().subVectors(q, p); if (dir.lengthSq() < 1e-8) dir.set(0, 0, 1);
      const side = new THREE.Vector3().crossVectors(dir, new THREE.Vector3().subVectors(camPos, p)).normalize();
      const w = 0.1 * (1 - i / this.n);
      this.pos.set([p.x + side.x * w, p.y + side.y * w, p.z + side.z * w, p.x - side.x * w, p.y - side.y * w, p.z - side.z * w], i * 6);
      const a = i < n ? (1 - i / this.n) : 0;
      this.alpha[i * 2] = this.alpha[i * 2 + 1] = a;
    }
    this.mesh.geometry.attributes.position.needsUpdate = true;
    this.mesh.geometry.attributes.alpha.needsUpdate = true;
  }
}

export class Confetti {
  constructor(scene, n = 400) {
    this.n = n;
    const geo = new THREE.PlaneGeometry(0.12, 0.07);
    this.mesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false }), n);
    this.mesh.frustumCulled = false;
    this.p = []; const colors = ['#facc15', '#ef4444', '#22c55e', '#3b82f6', '#ffffff', '#f472b6'];
    for (let i = 0; i < n; i++) { this.p.push({ pos: new THREE.Vector3(0, -10, 0), vel: new THREE.Vector3(), rot: new THREE.Euler(), spin: new THREE.Vector3() }); this.mesh.setColorAt(i, new THREE.Color(colors[i % colors.length])); }
    scene.add(this.mesh); this.t = 99; this.dummy = new THREE.Object3D();
  }
  burst(center, colors) {
    if (colors) colors.forEach((c, i) => { for (let k = i; k < this.n; k += colors.length * 2) this.mesh.setColorAt(k, new THREE.Color(c)); });
    this.mesh.instanceColor.needsUpdate = true;
    for (const q of this.p) {
      q.pos.set(center.x + (Math.random() - 0.5) * 10, center.y + 4 + Math.random() * 5, center.z + (Math.random() - 0.5) * 6);
      q.vel.set((Math.random() - 0.5) * 3, -1 - Math.random() * 1.5, (Math.random() - 0.5) * 3);
      q.spin.set(Math.random() * 8, Math.random() * 8, Math.random() * 8);
    }
    this.t = 0;
  }
  update(dt) {
    if (this.t > 8) return; this.t += dt;
    for (let i = 0; i < this.n; i++) {
      const q = this.p[i];
      q.pos.addScaledVector(q.vel, dt); q.vel.x += Math.sin(this.t * 3 + i) * dt * 2; q.rot.x += q.spin.x * dt; q.rot.y += q.spin.y * dt;
      if (q.pos.y < 0.02) { q.pos.y = 0.02; q.vel.set(0, 0, 0); q.spin.set(0, 0, 0); }
      this.dummy.position.copy(q.pos); this.dummy.rotation.copy(q.rot); this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.t > 8) { for (let i = 0; i < this.n; i++) { this.dummy.position.set(0, -10, 0); this.dummy.updateMatrix(); this.mesh.setMatrixAt(i, this.dummy.matrix); } this.mesh.instanceMatrix.needsUpdate = true; }
  }
}

// Alvos (anéis) no plano do gol
export class Targets {
  constructor(scene) { this.scene = scene; this.items = []; }
  set(list) {
    this.clear();
    for (const t of list) {
      const g = new THREE.Group();
      const ring = new THREE.Mesh(new THREE.TorusGeometry(t.r, 0.045, 10, 40), new THREE.MeshBasicMaterial({ color: 0xffd23f, toneMapped: false }));
      const disc = new THREE.Mesh(new THREE.CircleGeometry(t.r, 40), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.22, depthWrite: false, toneMapped: false }));
      g.add(ring, disc); g.position.set(t.x, t.y, 0.08); this.scene.add(g);
      this.items.push({ ...t, g, hit: false });
    }
  }
  check(p) { for (const t of this.items) if (!t.hit && Math.hypot(p.x - t.x, p.y - t.y) < t.r + 0.06) { t.hit = true; t.g.children[0].material.color.set(0x22c55e); return t; } return null; }
  update(time) { for (const t of this.items) { const s = 1 + 0.05 * Math.sin(time * 4 + t.x); t.g.scale.set(s, s, s); } }
  clear() { for (const t of this.items) this.scene.remove(t.g); this.items = []; }
}
