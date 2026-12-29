// Partículas e malhas temporárias dos poderes.
import * as THREE from 'three';

const MAX = 260;
export class FX {
  constructor(scene) {
    this.scene = scene; this.pool = [[], []]; this.p = []; this.live = []; this.shake = 0; this.tmp = new THREE.Vector3();
    const g = this.geo = new THREE.BufferGeometry();
    this.pos = new Float32Array(MAX * 3); this.col = new Float32Array(MAX * 4); this.siz = new Float32Array(MAX);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('c', new THREE.BufferAttribute(this.col, 4)); g.setAttribute('s', new THREE.BufferAttribute(this.siz, 1));
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { h: { value: 400 } },
      vertexShader: 'attribute vec4 c; attribute float s; varying vec4 v; uniform float h; void main(){ v=c; vec4 m=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; gl_PointSize=min(s*h/max(.1,-m.z),110.); }',
      fragmentShader: 'varying vec4 v; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=smoothstep(1.,.15,d); gl_FragColor=vec4(v.rgb+vec3(.5)*smoothstep(.45,0.,d),a*v.a); }',
    });
    const m = this.pts = new THREE.Points(g, this.mat); m.frustumCulled = false; scene.add(m);
    this.geos = { ring: new THREE.RingGeometry(0.82, 1, 48).rotateX(-Math.PI / 2), disc: new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), arc: new THREE.RingGeometry(0.62, 1, 24, 1, 0, Math.PI * 1.15), ball: new THREE.SphereGeometry(1, 14, 10), col: new THREE.CylinderGeometry(0.75, 1, 1, 20, 1, true).translate(0, 0.5, 0) };
  }
  part(x, y, z, vx, vy, vz, life, size, color, g = 0, drag = 0) {
    if (this.leve && Math.random() < 0.55) return; if (this.p.length >= (this.leve ? 90 : MAX)) this.p.shift();
    const c = this.cc ||= new THREE.Color(); c.set(color); this.p.push({ x, y, z, vx, vy, vz, life, max: life, size, r: c.r, g: c.g, b: c.b, gr: g, drag });
  }
  burst(p, color, n = 14, sp = 5, size = 0.28, life = 0.4, g = -7) {
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, u = Math.random() * 2 - 1, q = Math.sqrt(1 - u * u), s = sp * (0.35 + Math.random() * 0.65); this.part(p.x, p.y, p.z, Math.cos(a) * q * s, u * s + 1, Math.sin(a) * q * s, life * (0.5 + Math.random() * 0.5), size * (0.5 + Math.random()), i % 3 ? color : 0xffffff, g, 2.5); }
  }
  // cria uma malha com vida curta; f(malha, progresso 0..1, dt)
  mesh(geo, color, life, f, o = {}) {
    const mat = (this.pool[+!!o.normal].pop() || new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, fog: false, blending: o.normal ? THREE.NormalBlending : THREE.AdditiveBlending })); mat.color.set(color); mat.opacity = o.opacity ?? 0.9;
    const m = new THREE.Mesh(typeof geo === 'string' ? this.geos[geo] : geo, mat); this.scene.add(m); this.live.push({ m, t: 0, life, f, n: +!!o.normal }); f(m, 0, 0); return m;
  }
  ring(p, color, r0, r1, life = 0.4, op = 0.9) { this.mesh('ring', color, life, (m, k) => { m.position.set(p.x, p.y, p.z); m.scale.setScalar(r0 + (r1 - r0) * (1 - (1 - k) ** 2)); m.material.opacity = op * (1 - k); }); }
  flash(p, color, r, life = 0.16) { this.mesh('ball', color, life, (m, k) => { m.position.copy(p); m.scale.setScalar(r * (0.4 + k)); m.material.opacity = 0.75 * (1 - k); }); }
  // estrela de impacto estilo quadrinhos, sempre de frente para a câmera
  star(p, color, r) {
    if (!this.geos.star) { const s = new THREE.Shape(), n = 9; for (let i = 0; i <= n * 2; i++) { const a = i / n * Math.PI, q = i % 2 ? 0.42 : i % 4 ? 0.78 : 1; i ? s.lineTo(Math.cos(a) * q, Math.sin(a) * q) : s.moveTo(q, 0); } this.geos.star = new THREE.ShapeGeometry(s); }
    const z = Math.random() * 6; for (const [c, k0, o] of [[0x16111c, 1.16, 0], [color, 1, 0.01], [0xffffff, 0.5, 0.02]]) this.mesh('star', c, 0.15, (m, k) => { m.position.copy(p); if (this.cam) { m.quaternion.copy(this.cam.quaternion); m.position.addScaledVector(this.tmp.copy(this.cam.position).sub(p).normalize(), 0.5 + o); } m.rotateZ(z); m.scale.setScalar(r * k0 * (0.55 + Math.min(1, k * 4) * 0.5) * (k > 0.6 ? 1 - (k - 0.6) * 1.6 : 1)); m.material.opacity = 1; m.renderOrder = 5; }, { normal: 1 });
  }
  slash(p, yaw, color, r = 1.1, tilt = 0) { this.mesh('arc', color, 0.17, (m, k) => { m.position.copy(p); m.rotation.set(-Math.PI / 2 + tilt, 0, yaw - Math.PI / 2 - 1.9 + k * 1.1, 'YXZ'); m.scale.setScalar(r * (0.8 + k * 0.35)); m.material.opacity = 0.6 * (1 - k); }); }
  update(dt) {
    this.shake = Math.max(0, this.shake - dt * 1.6);
    let n = 0;
    for (let i = this.p.length - 1; i >= 0; i--) {
      const q = this.p[i]; q.life -= dt; if (q.life <= 0) { this.p[i] = this.p[this.p.length - 1]; this.p.pop(); continue; }
      const d = Math.max(0, 1 - q.drag * dt); q.vx *= d; q.vz *= d; q.vy = q.vy * d + q.gr * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; if (q.y < 0.03) { q.y = 0.03; q.vy *= -0.4; }
      const k = q.life / q.max; const a = n * 3, b = n * 4; this.pos[a] = q.x; this.pos[a + 1] = q.y; this.pos[a + 2] = q.z; this.col[b] = q.r; this.col[b + 1] = q.g; this.col[b + 2] = q.b; this.col[b + 3] = Math.min(1, k * 1.6); this.siz[n] = q.size * (0.4 + 0.6 * k); n++;
    }
    this.geo.setDrawRange(0, n); this.pts.visible = n > 0; if (n) for (const a in this.geo.attributes) { const q = this.geo.attributes[a]; q.clearUpdateRanges(); q.addUpdateRange(0, n * q.itemSize); q.needsUpdate = true; }
    for (let i = this.live.length - 1; i >= 0; i--) { const l = this.live[i]; l.t += dt; if (l.t >= l.life) { this.scene.remove(l.m); this.pool[l.n].push(l.m.material); this.live.splice(i, 1); } else l.f(l.m, l.t / l.life, dt); }
  }
  clear() { for (const l of this.live) { this.scene.remove(l.m); this.pool[l.n].push(l.m.material); } this.live = []; this.p = []; this.shake = 0; }
}
