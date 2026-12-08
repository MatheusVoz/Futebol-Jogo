// Atores: batedor (seu jogador), goleiro, barreira e zagueiros.
import * as THREE from 'three';
import { Player, CHAR_CFG } from '../chars/player.js';
import * as Poses from '../chars/poses.js';
import { BALL_R } from '../world/ball.js';

const Y = new THREE.Vector3(0, 1, 0);
const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
export const yawFromDir = (d) => Math.atan2(d.x, d.z);
export const rightOf = (yaw) => new THREE.Vector3(-1, 0, 0).applyAxisAngle(Y, yaw);
export const fwdOf = (yaw) => new THREE.Vector3(0, 0, 1).applyAxisAngle(Y, yaw);

// ---------------------------------------------------------------------- batedor
export class Kicker {
  constructor(look) {
    this.player = new Player(look, { lod: CHAR_CFG.kickerLod });
    this.root = this.player.root;
    this.state = 'idle'; this.t = 0; this.pose = Poses.neutral();
    this.yaw = Math.PI; this.pos = new THREE.Vector3();
    this.runPhase = 0; this.celebrateKind = 0;
  }
  // posiciona atrás da bola, olhando na direção dir (horizontal)
  setup(ball, dir, mode = 'freekick') {
    this.yaw = yawFromDir(dir);
    const f = fwdOf(this.yaw), r = rightOf(this.yaw);
    if (mode === 'freekick') this.pos.copy(ball).addScaledVector(f, -1.55).addScaledVector(r, -0.75);
    else this.pos.copy(ball).addScaledVector(f, -0.45).addScaledVector(r, -0.34);
    this.pos.y = 0;
    this.faceYaw = yawFromDir(tmp.copy(ball).sub(this.pos).setY(0).normalize());
    if (mode !== 'freekick') this.faceYaw = this.yaw;
    this.state = 'idle'; this.t = 0;
    this.sync();
  }
  // corrida + chute. onContact é chamado no instante do toque na bola.
  startKick(ball, dir, onContact, { runup = true } = {}) {
    this.yaw = yawFromDir(dir);
    const f = fwdOf(this.yaw), r = rightOf(this.yaw);
    this.contactPos = ball.clone().addScaledVector(r, -0.1).addScaledVector(f, -0.3).setY(0);
    this.preKick = this.contactPos.clone().addScaledVector(f, -0.75);
    this.from = this.pos.clone();
    this.onContact = onContact; this.contactDone = false;
    this.state = runup ? 'runup' : 'kick'; this.t = 0;
    this.runDur = Math.max(0.3, this.from.distanceTo(this.preKick) / 5.5);
    if (!runup) { this.from.copy(this.preKick); }
  }
  startTouch(ball, dir, onContact) {
    this.yaw = yawFromDir(dir);
    this.onContact = onContact; this.contactDone = false;
    this.state = 'touch'; this.t = 0;
  }
  runTo(target, speed, dt) {
    tmp.copy(target).sub(this.pos).setY(0);
    const d = tmp.length();
    if (d > 0.05) {
      const step = Math.min(d, speed * dt);
      this.pos.addScaledVector(tmp.normalize(), step);
      const want = yawFromDir(tmp);
      let dy = want - this.faceYaw; while (dy > Math.PI) dy -= 2 * Math.PI; while (dy < -Math.PI) dy += 2 * Math.PI;
      this.faceYaw += dy * Math.min(1, dt * 10);
    }
    return d;
  }
  update(dt) {
    this.t += dt;
    const p = this.pose;
    if (this.state === 'idle') {
      Poses.idlePose(this.t, p, 1.3);
    } else if (this.state === 'runup') {
      const k = Math.min(1, this.t / this.runDur);
      this.pos.lerpVectors(this.from, this.preKick, k);
      this.faceYaw += (this.yaw - this.faceYaw) * Math.min(1, dt * 8);
      this.runPhase += dt * 13;
      Poses.runPose(this.runPhase, 0.7, p);
      if (k >= 1) { this.state = 'kick'; this.t = 0; }
    } else if (this.state === 'kick') {
      const t = this.t;
      this.faceYaw += (this.yaw - this.faceYaw) * Math.min(1, dt * 12);
      if (t < Poses.KICK_CONTACT) this.pos.lerpVectors(this.preKick, this.contactPos, Poses.smooth(t / Poses.KICK_CONTACT) * 0.6 + (t / Poses.KICK_CONTACT) * 0.4);
      else this.pos.copy(this.contactPos).addScaledVector(fwdOf(this.yaw), Math.min(0.5, (t - Poses.KICK_CONTACT) * 1.2));
      Poses.kickPose(t, p);
      if (!this.contactDone && t >= Poses.KICK_CONTACT) { this.contactDone = true; this.onContact && this.onContact(); }
      if (t > 1.0) { this.state = 'after'; this.t = 0; }
    } else if (this.state === 'touch') {
      Poses.touchPose(this.t, p);
      this.faceYaw += (this.yaw - this.faceYaw) * Math.min(1, dt * 12);
      if (!this.contactDone && this.t >= Poses.TOUCH_CONTACT) { this.contactDone = true; this.onContact && this.onContact(); }
      if (this.t > 0.42) { this.state = 'chase'; this.t = 0; }
    } else if (this.state === 'chase') {
      this.runPhase += dt * 14;
      Poses.runPose(this.runPhase, 0.9, p);
    } else if (this.state === 'after') {
      Poses.lerpPose(Poses.kickPose(0.95), Poses.idlePose(this.t, Poses.neutral(), 1.3), Math.min(1, this.t * 2), p);
    } else if (this.state === 'celebrate') {
      if (this.celebrateKind === 1) {
        // aviãozinho correndo
        this.pos.addScaledVector(fwdOf(this.faceYaw), dt * 3.2 * Math.max(0, 1 - this.t / 3));
        this.faceYaw += dt * 0.5;
      }
      Poses.celebratePose(this.celebrateKind, this.t, p);
    } else if (this.state === 'sad') {
      Poses.lerpPose(p, Poses.sadPose(this.t), Math.min(1, dt * 5), p);
    }
    this.player.setPose(p);
    this.sync();
  }
  celebrate() { this.state = 'celebrate'; this.t = 0; this.celebrateKind = Math.floor(Math.random() * 4); }
  sad() { this.state = 'sad'; this.t = 0; }
  sync() { this.root.position.copy(this.pos); this.root.rotation.y = this.faceYaw; }
}

// ---------------------------------------------------------------------- goleiro
const KEEPER_BONES = [['handL', 0.13], ['handR', 0.13], ['foreArmL', 0.1], ['foreArmR', 0.1], ['head', 0.13], ['chest', 0.2], ['spine', 0.17], ['hips', 0.17], ['lowerLegL', 0.11], ['lowerLegR', 0.11], ['footL', 0.1], ['footR', 0.1], ['upperLegL', 0.12], ['upperLegR', 0.12]];
export class Keeper {
  constructor(look, skill = 0.5) {
    this.player = new Player(look, { lod: 1 });
    this.root = this.player.root;
    this.skill = skill;
    this.pose = Poses.neutral();
    this.pos = new THREE.Vector3(0, 0, 0.4);
    this.home = this.pos.clone();
    this.state = 'ready'; this.t = 0;
    this.spheres = KEEPER_BONES.map(([b, r]) => ({ b, r, p: new THREE.Vector3() }));
    this.handTips = [new THREE.Vector3(), new THREE.Vector3()];
  }
  setup(ballPos, wallSide = 0) {
    // fica entre a bola e o centro do gol, puxado para o lado sem barreira
    const ang = Math.atan2(ballPos.x, ballPos.z);
    let x = THREE.MathUtils.clamp(Math.sin(ang) * 1.1, -1.4, 1.4);
    x -= wallSide * 0.55;
    this.home.set(x, 0, 0.45);
    this.pos.copy(this.home);
    this.state = 'ready'; this.t = 0; this.roll = 0; this.lift = 0; this.caught = false; this.saved = false;
    this.root.rotation.set(0, 0, 0);
    this.sync();
  }
  onKick(ball) {
    this.state = 'wait'; this.t = 0;
    this.reaction = 0.3 - 0.17 * this.skill + Math.random() * 0.06;
    this.ball = ball;
  }
  predict() {
    // extrapolação linear (o goleiro é enganado pela curva), misturada ao ponto real conforme a leitura
    const b = this.ball;
    const v = b.vel;
    let px = this.pos.x, py = 1.0;
    if (v.z < -0.5) {
      const tt = (this.pos.z - b.pos.z) / v.z;
      px = b.pos.x + v.x * tt;
      py = b.pos.y + v.y * tt - (b.mode === 'free' ? 4.9 * tt * tt : 0);
    }
    if (b.mode === 'path' && b.path && !b.path.dribble) {
      const tx = b.path.target.x, ty = b.path.target.y;
      const read = 0.25 + 0.55 * this.skill;
      px += (tx - px) * read; py += (ty - py) * read;
    }
    return { x: px, y: THREE.MathUtils.clamp(py, 0.15, 2.6) };
  }
  update(dt) {
    this.t += dt;
    const p = this.pose;
    if (this.state === 'ready') {
      Poses.keeperReady(this.t, p);
      this.pos.x = this.home.x + Math.sin(this.t * 1.4) * 0.08;
    } else if (this.state === 'wait') {
      Poses.keeperReady(this.t, p);
      if (this.t >= this.reaction) this.commit();
    } else if (this.state === 'dive') {
      const k = Math.min(1, this.t / this.diveDur);
      const e = Poses.smooth(k);
      this.pos.x = this.from.x + (this.diveX - this.from.x) * e;
      this.pos.z = this.from.z + 0.15 * e;
      const arc = Math.sin(Math.min(1, k * 1.15) * Math.PI);
      this.root.rotation.z = -this.side * this.rollTarget * e;
      this.liftCur = this.lift * arc + (k >= 1 ? 0 : 0);
      if (k > 0.85) this.liftCur = Math.max(this.liftCur, 0.12 * this.rollTarget);
      Poses.keeperDive(Math.min(1, k * 1.6), this.side, this.high, p);
      if (k >= 1 && this.t > this.diveDur + 0.1) { this.state = 'down'; this.t = 0; }
    } else if (this.state === 'down') {
      this.liftCur = Math.max(0, (this.liftCur || 0) - dt * 2);
      Poses.keeperDive(1, this.side, this.high, p);
    } else if (this.state === 'catch') {
      const k = Math.min(1, this.t / 0.35);
      this.pos.x += (this.catchX - this.pos.x) * Math.min(1, dt * 9);
      Poses.keeperCatch(k, p);
      if (this.catchHigh) { p.armL.raise = p.armR.raise = 1.2 + 0.8 * k; p.root.y = 0.15 * Math.sin(Math.min(1, k) * Math.PI); }
    } else if (this.state === 'hold') {
      Poses.keeperCatch(1, p);
    }
    this.player.setPose(p);
    this.sync();
  }
  commit() {
    const pr = this.predict();
    const dx = pr.x - this.pos.x;
    const reachStand = 0.55 + 0.15 * this.skill;
    this.from = this.pos.clone();
    this.t = 0;
    if (Math.abs(dx) < reachStand && pr.y < 2.1) {
      this.state = 'catch'; this.catchX = pr.x; this.catchHigh = pr.y > 1.5;
      return;
    }
    this.state = 'dive';
    this.side = Math.sign(dx) || 1;
    const maxShift = 0.8 + 0.9 * this.skill;
    const shift = THREE.MathUtils.clamp(Math.abs(dx) - 1.3, 0, maxShift);
    this.diveX = this.pos.x + this.side * shift;
    const dy = pr.y;
    this.lift = THREE.MathUtils.clamp(dy - 1.5, 0, 0.55) + 0.15;
    const relX = Math.abs(dx) - shift;
    this.rollTarget = THREE.MathUtils.clamp(Math.atan2(relX, Math.max(0.2, dy - this.lift * 0.6)), 0.35, 1.5);
    this.high = THREE.MathUtils.clamp(dy / 2.4, 0, 1);
    this.diveDur = 0.5 - 0.1 * this.skill;
  }
  sync() {
    this.root.position.set(this.pos.x, this.pos.y + (this.liftCur || 0), this.pos.z);
  }
  // colisão com a bola usando esferas nos ossos
  collide(ball) {
    if (this.state === 'hold' || this.saved) return null;
    this.root.updateMatrixWorld(true);
    for (const s of this.spheres) {
      this.player.bones[s.b].getWorldPosition(s.p);
      const d = s.p.distanceTo(ball.pos);
      if (d < s.r + BALL_R) {
        const n = tmp.copy(ball.pos).sub(s.p).normalize();
        const sp = ball.vel.length();
        const central = (s.b === 'chest' || s.b === 'spine' || s.b === 'hips' || ((s.b === 'handL' || s.b === 'handR') && this.state === 'catch'));
        this.saved = true;
        if (central && sp < 26 && Math.random() < 0.55 + 0.35 * this.skill) {
          this.state = 'hold'; this.caught = true;
          ball.mode = 'held'; ball.vel.set(0, 0, 0);
          return { type: 'catch' };
        }
        // espalma
        ball.mode = 'free';
        const vn = ball.vel.dot(n);
        ball.vel.addScaledVector(n, -1.4 * vn).multiplyScalar(0.42);
        ball.vel.x += (ball.pos.x > this.pos.x ? 1 : -1) * (2 + Math.random() * 3);
        ball.vel.y += 1.5 + Math.random() * 2.5;
        if (ball.vel.z < 2) ball.vel.z = 2 + Math.random() * 3;
        ball.pos.copy(s.p).addScaledVector(n, s.r + BALL_R + 0.01);
        return { type: 'parry' };
      }
    }
    return null;
  }
  holdBall(ball) {
    if (!this.caught) return;
    const a = this.player.bones.handL.getWorldPosition(tmp), b = this.player.bones.handR.getWorldPosition(tmp2);
    ball.pos.copy(a).add(b).multiplyScalar(0.5); ball.pos.z += 0.08;
    ball.sync();
  }
}

// ---------------------------------------------------------------------- barreira
export class Wall {
  constructor(looks) {
    this.players = looks.map((l) => new Player(l, { lod: 1 }));
    this.pose = this.players.map(() => Poses.neutral());
    this.items = this.players.map((p, i) => ({ p, pos: new THREE.Vector3(), jump: 0, jt: 0, willJump: false, seed: i * 1.7 }));
    this.t = 0; this.active = true;
  }
  get roots() { return this.players.map((p) => p.root); }
  // posiciona a 9,15 m cobrindo o canto do lado da barreira
  setup(ballPos, count, jumpChance = 0.5) {
    this.active = count > 0;
    const side = ballPos.x >= 0 ? 1 : -1;      // barreira cobre a trave do lado da bola
    const near = new THREE.Vector3(side * 3.0, 0, 0);
    const dir = near.clone().sub(ballPos).setY(0).normalize();
    const c = ballPos.clone().addScaledVector(dir, 9.15).setY(0);
    const perp = new THREE.Vector3(-dir.z, 0, dir.x);
    // o jogador da ponta fica um pouco para fora da trave
    const ordered = [];
    for (let i = 0; i < this.items.length; i++) {
      const it = this.items[i];
      const vis = i < count;
      it.p.root.visible = vis; it.visible = vis;
      if (!vis) continue;
      const off = (i - (count - 1) / 2) * 0.52 + side * 0.35 * (perp.x > 0 ? 1 : -1) * 0;
      it.pos.copy(c).addScaledVector(perp, off);
      it.pos.y = 0;
      it.jump = 0; it.jt = 0; it.willJump = Math.random() < jumpChance; it.delay = 0.05 + Math.random() * 0.12;
      it.p.root.position.copy(it.pos);
      it.p.root.rotation.y = yawFromDir(dir.clone().negate());
      ordered.push(it);
    }
    this.side = side; this.count = count; this.t = 0; this.kicked = false;
    return side;
  }
  onKick() { this.kicked = true; this.kt = 0; }
  update(dt) {
    this.t += dt;
    if (this.kicked) this.kt += dt;
    this.items.forEach((it, i) => {
      if (!it.visible) return;
      let j = 0;
      if (this.kicked && it.willJump) {
        const tt = this.kt - it.delay;
        if (tt > 0 && tt < 0.12) j = -tt / 0.12;
        else if (tt >= 0.12 && tt < 0.72) j = (tt - 0.12) / 0.6;
      }
      it.jump = j;
      Poses.wallPose(j, this.t, this.pose[i], it.seed);
      it.p.setPose(this.pose[i]);
    });
  }
  collide(ball) {
    if (!this.active) return null;
    for (const it of this.items) {
      if (!it.visible) continue;
      const lift = it.jump > 0 ? 0.42 * Math.sin(Math.PI * it.jump) : 0;
      const dx = ball.pos.x - it.pos.x, dz = ball.pos.z - it.pos.z;
      const hd = Math.hypot(dx, dz);
      const y0 = 0.05 + lift, y1 = 1.86 + lift;
      if (hd < 0.24 + BALL_R && ball.pos.y > y0 - BALL_R && ball.pos.y < y1 + BALL_R) {
        const n = tmp.set(dx, 0, dz).normalize();
        if (ball.pos.y > y1) n.set(dx * 0.5, 1, dz * 0.5).normalize();
        ball.mode = 'free';
        const vn = ball.vel.dot(n);
        if (vn < 0) ball.vel.addScaledVector(n, -1.45 * vn);
        ball.vel.multiplyScalar(0.45);
        ball.vel.y += 1 + Math.random() * 2;
        ball.pos.x = it.pos.x + n.x * (0.24 + BALL_R + 0.01); ball.pos.z = it.pos.z + n.z * (0.24 + BALL_R + 0.01);
        return { type: 'wall' };
      }
    }
    return null;
  }
}

// ---------------------------------------------------------------------- zagueiro (modo jogada)
export class Defender {
  constructor(look, skill = 0.5) {
    this.player = new Player(look, { lod: 1 });
    this.root = this.player.root;
    this.pos = new THREE.Vector3(); this.vel = new THREE.Vector3();
    this.skill = skill; this.pose = Poses.neutral(); this.t = 0; this.phase = Math.random() * 6;
    this.state = 'mark'; this.yaw = 0;
  }
  setup(p) { this.pos.copy(p).setY(0); this.home = this.pos.clone(); this.state = 'mark'; this.t = 0; this.tackleT = 0; this.sync(); }
  update(dt, ball, active) {
    this.t += dt;
    // com a bola parada no pé do atacante, o zagueiro só se aproxima devagar (dá tempo de pensar o lance)
    const speedMax = ball.mode === 'rest' ? 1.4 + 1.2 * this.skill : 4.6 + 2.6 * this.skill;
    let target = this.home;
    if (active && this.state !== 'tackle' && this.state !== 'down') {
      // antecipa a posição da bola
      const lead = ball.vel.clone().multiplyScalar(0.5);
      target = ball.pos.clone().add(lead).setY(0);
      // não sai muito da posição original
      const fromHome = target.clone().sub(this.home);
      const leash = 9 + 6 * this.skill;
      if (fromHome.length() > leash) target = this.home.clone().addScaledVector(fromHome.normalize(), leash);
      this.state = 'chase';
    }
    if (this.state === 'tackle') {
      this.tackleT += dt;
      const k = Math.min(1, this.tackleT / 0.35);
      this.pos.addScaledVector(this.tackleDir, dt * 6 * (1 - k * 0.7));
      Poses.tacklePose(k, this.pose);
      if (this.tackleT > 1.2) { this.state = 'down'; this.t = 0; }
    } else if (this.state === 'down') {
      Poses.tacklePose(1, this.pose);
    } else {
      const to = target.clone().sub(this.pos); to.y = 0;
      const d = to.length();
      const want = d > 0.3 ? to.normalize().multiplyScalar(Math.min(speedMax, d * 3)) : new THREE.Vector3();
      this.vel.lerp(want, Math.min(1, dt * 4));
      this.pos.addScaledVector(this.vel, dt);
      const sp = this.vel.length();
      if (sp > 0.4) { this.yaw = yawFromDir(this.vel); this.phase += dt * (6 + sp * 1.6); Poses.runPose(this.phase, Math.min(1, sp / 7), this.pose); }
      else { const by = yawFromDir(ball.pos.clone().sub(this.pos)); this.yaw += (by - this.yaw) * Math.min(1, dt * 4); Poses.keeperReady(this.t, this.pose); this.pose.root.y *= 0.4; this.pose.spine[0] = 0.15; }
    }
    this.player.setPose(this.pose);
    this.sync();
  }
  tryTackle(ball) {
    if (this.state === 'tackle' || this.state === 'down') return false;
    const d = this.pos.distanceTo(tmp.copy(ball.pos).setY(0));
    if (d < 1.15 + 0.35 * this.skill && ball.pos.y < 0.6) {
      this.state = 'tackle'; this.tackleT = 0;
      this.tackleDir = tmp.copy(ball.pos).sub(this.pos).setY(0).normalize().clone();
      this.yaw = yawFromDir(this.tackleDir);
      return true;
    }
    return false;
  }
  reach(ball) { return this.pos.distanceTo(tmp.copy(ball.pos).setY(0)) < 0.75 && ball.pos.y < 0.9; }
  sync() { this.root.position.copy(this.pos); this.root.rotation.y = this.yaw; }
}
