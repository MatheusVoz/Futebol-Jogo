// Câmera: mira atrás da bola (estilo da referência), segue o voo e mostra a comemoração.
import * as THREE from 'three';

export class CameraRig {
  constructor(camera) {
    this.camera = camera; this.mode = 'aim';
    this.pos = new THREE.Vector3(); this.look = new THREE.Vector3();
    this.wantPos = new THREE.Vector3(); this.wantLook = new THREE.Vector3();
    this.shake = 0; this.t = 0;
  }
  aimView(ball, dir, out = {}) {
    const back = dir.clone().negate();
    const side = new THREE.Vector3(-dir.z, 0, dir.x);   // direita da câmera
    const dist = Math.hypot(ball.x, ball.z);
    const pos = ball.clone().addScaledVector(back, 7.0).addScaledVector(side, 0.35).add(new THREE.Vector3(0, 2.5 + Math.min(1.2, Math.max(0, dist - 22) * 0.06), 0));
    const look = ball.clone().addScaledVector(dir, Math.min(dist * 0.6, 17)).add(new THREE.Vector3(0, 1.0, 0));
    out.pos = pos; out.look = look;
    return out;
  }
  setAim(ball, dir, snap = false) {
    this.mode = 'aim';
    const v = this.aimView(ball, dir);
    this.wantPos.copy(v.pos); this.wantLook.copy(v.look);
    if (snap) { this.pos.copy(v.pos); this.look.copy(v.look); }
  }
  setDribble(ball, dir) {
    this.mode = 'dribble'; this.ball = ball; this.dir = dir.clone();
  }
  follow(ballObj, dir) { this.mode = 'follow'; this.ballObj = ballObj; this.dir = dir.clone(); this.t = 0; }
  goalView(scorerPos) { this.mode = 'goal'; this.scorer = scorerPos; this.t = 0; }
  // enquadramento fixo (menus/loja), com transição suave
  frame(pos, look, snap = false) { this.mode = 'frame'; this.wantPos.copy(pos); this.wantLook.copy(look); if (snap) { this.pos.copy(pos); this.look.copy(look); } }
  orbit(center, radius = 3.2, height = 1.6) { this.mode = 'orbit'; this.center = center.clone(); this.radius = radius; this.height = height; this.t = 0; }
  update(dt) {
    this.t += dt;
    const k = 1 - Math.exp(-dt * 3.2);
    if (this.mode === 'follow' && this.ballObj) {
      const b = this.ballObj.pos;
      const back = this.dir.clone().negate();
      const want = b.clone().addScaledVector(back, 6.5).add(new THREE.Vector3(0, 2.6, 0));
      want.z = Math.max(want.z, 10.5); want.y = Math.max(want.y, 2.2);
      want.x = THREE.MathUtils.clamp(want.x, -14, 14);
      this.wantPos.copy(want);
      this.wantLook.copy(b).lerp(new THREE.Vector3(0, 1.2, 0), 0.25);
      this.pos.lerp(this.wantPos, 1 - Math.exp(-dt * 2.4));
      this.look.lerp(this.wantLook, 1 - Math.exp(-dt * 6));
    } else if (this.mode === 'dribble') {
      const b = this.ball;
      const side = new THREE.Vector3(-this.dir.z, 0, this.dir.x);
      const want = b.clone().addScaledVector(this.dir, -8.5).addScaledVector(side, 0.6).add(new THREE.Vector3(0, 7.2, 0));
      this.wantPos.copy(want);
      this.wantLook.copy(b).addScaledVector(this.dir, 7.5).add(new THREE.Vector3(0, 0.3, 0));
      this.pos.lerp(this.wantPos, k); this.look.lerp(this.wantLook, k);
    } else if (this.mode === 'goal') {
      const s = this.scorer;
      const a = 0.6 + this.t * 0.15;
      this.wantPos.set(s.x + Math.sin(a) * 4.2, 1.9, s.z + Math.cos(a) * 4.2 - 1);
      this.wantLook.set(s.x, 1.2, s.z);
      this.pos.lerp(this.wantPos, 1 - Math.exp(-dt * 1.8)); this.look.lerp(this.wantLook, 1 - Math.exp(-dt * 3));
    } else if (this.mode === 'orbit') {
      const a = this.t * 0.25 + 0.4;
      this.pos.set(this.center.x + Math.sin(a) * this.radius, this.center.y + this.height, this.center.z + Math.cos(a) * this.radius);
      this.look.copy(this.center).add(new THREE.Vector3(0, 1.0, 0));
    } else {
      this.pos.lerp(this.wantPos, k); this.look.lerp(this.wantLook, k);
    }
    this.camera.position.copy(this.pos);
    if (this.shake > 0) { this.shake = Math.max(0, this.shake - dt * 2); this.camera.position.add(new THREE.Vector3((Math.random() - 0.5) * this.shake * 0.2, (Math.random() - 0.5) * this.shake * 0.2, 0)); }
    this.camera.lookAt(this.look);
  }
}
