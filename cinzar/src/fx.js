// Partículas e malhas temporárias dos poderes.
import * as THREE from 'three';

const MAX = 700;
export class FX {
  constructor(scene) {
    this.scene = scene; this.p = []; this.live = []; this.shake = 0;
    const g = this.geo = new THREE.BufferGeometry();
    this.pos = new Float32Array(MAX * 3); this.col = new Float32Array(MAX * 4); this.siz = new Float32Array(MAX);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('c', new THREE.BufferAttribute(this.col, 4)); g.setAttribute('s', new THREE.BufferAttribute(this.siz, 1));
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { h: { value: 400 } },
      vertexShader: 'attribute vec4 c; attribute float s; varying vec4 v; uniform float h; void main(){ v=c; vec4 m=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; gl_PointSize=min(s*h/max(.1,-m.z),160.); }',
      fragmentShader: 'varying vec4 v; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=smoothstep(1.,.15,d); gl_FragColor=vec4(v.rgb+vec3(.5)*smoothstep(.45,0.,d),a*v.a); }',
    });
    const m = new THREE.Points(g, this.mat); m.frustumCulled = false; scene.add(m);
    this.geos = { ring: new THREE.RingGeometry(0.82, 1, 48).rotateX(-Math.PI / 2), disc: new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), arc: new THREE.RingGeometry(0.62, 1, 24, 1, 0, Math.PI * 1.15), ball: new THREE.SphereGeometry(1, 20, 14), col: new THREE.CylinderGeometry(0.75, 1, 1, 20, 1, true).translate(0, 0.5, 0) };
  }
  part(x, y, z, vx, vy, vz, life, size, color, g = 0, drag = 0) {
    if (this.p.length >= MAX) this.p.shift();
    const c = new THREE.Color(color); this.p.push({ x, y, z, vx, vy, vz, life, max: life, size, r: c.r, g: c.g, b: c.b, gr: g, drag });
  }
  burst(p, color, n = 14, sp = 5, size = 0.28, life = 0.4, g = -7) {
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, u = Math.random() * 2 - 1, q = Math.sqrt(1 - u * u), s = sp * (0.35 + Math.random() * 0.65); this.part(p.x, p.y, p.z, Math.cos(a) * q * s, u * s + 1, Math.sin(a) * q * s, life * (0.5 + Math.random() * 0.5), size * (0.5 + Math.random()), i % 3 ? color : 0xffffff, g, 2.5); }
  }
  // cria uma malha com vida curta; f(malha, progresso 0..1, dt)
  mesh(geo, color, life, f, o = {}) {
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: o.opacity ?? 0.9, depthWrite: false, side: THREE.DoubleSide, fog: false, blending: o.normal ? THREE.NormalBlending : THREE.AdditiveBlending });
    const m = new THREE.Mesh(typeof geo === 'string' ? this.geos[geo] : geo, mat); this.scene.add(m); this.live.push({ m, t: 0, life, f }); f(m, 0, 0); return m;
  }
  ring(p, color, r0, r1, life = 0.4, op = 0.9) { this.mesh('ring', color, life, (m, k) => { m.position.set(p.x, p.y, p.z); m.scale.setScalar(r0 + (r1 - r0) * (1 - (1 - k) ** 2)); m.material.opacity = op * (1 - k); }); }
  flash(p, color, r, life = 0.16) { this.mesh('ball', color, life, (m, k) => { m.position.copy(p); m.scale.setScalar(r * (0.4 + k)); m.material.opacity = 0.75 * (1 - k); }); }
  slash(p, yaw, color, r = 1.1, tilt = 0) { this.mesh('arc', color, 0.17, (m, k) => { m.position.copy(p); m.rotation.set(-Math.PI / 2 + tilt, 0, yaw - Math.PI / 2 - 1.9 + k * 1.1, 'YXZ'); m.scale.setScalar(r * (0.8 + k * 0.35)); m.material.opacity = 0.6 * (1 - k); }); }
  update(dt) {
    this.shake = Math.max(0, this.shake - dt * 1.6);
    let n = 0;
    for (let i = this.p.length - 1; i >= 0; i--) {
      const q = this.p[i]; q.life -= dt; if (q.life <= 0) { this.p.splice(i, 1); continue; }
      const d = Math.max(0, 1 - q.drag * dt); q.vx *= d; q.vz *= d; q.vy = q.vy * d + q.gr * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; if (q.y < 0.03) { q.y = 0.03; q.vy *= -0.4; }
      const k = q.life / q.max; this.pos.set([q.x, q.y, q.z], n * 3); this.col.set([q.r, q.g, q.b, Math.min(1, k * 1.6)], n * 4); this.siz[n] = q.size * (0.4 + 0.6 * k); n++;
    }
    this.geo.setDrawRange(0, n); for (const a in this.geo.attributes) this.geo.attributes[a].needsUpdate = true;
    for (let i = this.live.length - 1; i >= 0; i--) { const l = this.live[i]; l.t += dt; if (l.t >= l.life) { this.scene.remove(l.m); l.m.material.dispose(); this.live.splice(i, 1); } else l.f(l.m, l.t / l.life, dt); }
  }
  clear() { for (const l of this.live) { this.scene.remove(l.m); l.m.material.dispose(); } this.live = []; this.p = []; this.shake = 0; }
}
