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
    } else if (this.state === 'header') {
      const k = Math.min(1, this.t / 0.6);
      Poses.wallPose(k < 0.15 ? -k / 0.15 : (k - 0.15) / 0.85, this.t, p);
      p.armL.raise = p.armR.raise = 1.0; p.armL.fwd = p.armR.fwd = 0.3;
      p.spine[0] = -0.25 + 0.6 * Math.sin(Math.min(1, k * 1.6) * Math.PI); p.head[0] = 0.35 * Math.sin(Math.min(1, k * 1.6) * Math.PI);
      if (this.t > 0.75) { this.state = 'idle'; this.t = 0; }
    } else if (this.state === 'volley') {
      Poses.kickPose(Poses.KICK_CONTACT - 0.04 + this.t, p);
      if (this.t > 0.7) { this.state = 'after'; this.t = 0; }
    } else if (this.state === 'celebrate') {
      if (this.celebrateKind === 1) {
        // aviãozinho correndo
        this.pos.addScaledVector(fwdOf(this.faceYaw), dt * 3.2 * Math.max(0, 1 - this.t / 3));
        this.faceYaw += dt * 0.5;
      } else if (this.celebrateKind === 4) {
        // corre e escorrega de joelhos
        const v = this.t < 0.7 ? 6 : Math.max(0, 5 * (1 - (this.t - 0.7) / 0.9));
        this.pos.addScaledVector(fwdOf(this.faceYaw), dt * v);
      } else if (this.celebrateKind === 6 || this.celebrateKind === 5) {
        this.faceYaw += dt * (this.celebrateKind === 6 ? 0.9 : 0.35);
      }
      Poses.celebratePose(this.celebrateKind, this.t, p);
    } else if (this.state === 'sad') {
      Poses.lerpPose(p, Poses.sadPose(this.t), Math.min(1, dt * 5), p);
    }
    this.player.setPose(p);
    this.sync();
  }
  volley(header) { this.state = header ? 'header' : 'volley'; this.t = 0; }
  celebrate(kind) {
    this.state = 'celebrate'; this.t = 0; this.celebrateKind = kind ?? 0;
    // vira para a câmera/torcida (para longe do gol)
    if (kind === 1 || kind === 4) this.faceYaw = yawFromDir(tmp.set(-this.pos.x * 0.4, 0, 1));
  }
  sad() { this.state = 'sad'; this.t = 0; }
  sync() { this.root.position.copy(this.pos); this.root.rotation.y = this.faceYaw; }
}

// ---------------------------------------------------------------------- goleiro
const KEEPER_BONES = [['handL', 0.19], ['handR', 0.19], ['foreArmL', 0.12], ['foreArmR', 0.12], ['head', 0.13], ['chest', 0.2], ['spine', 0.17], ['hips', 0.17], ['lowerLegL', 0.11], ['lowerLegR', 0.11], ['footL', 0.1], ['footR', 0.1], ['upperLegL', 0.12], ['upperLegR', 0.12]];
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
    this.state = 'ready'; this.t = 0; this.caught = false; this.saved = false; this.wasDive = false; this.wallSide = wallSide;
    this.root.rotation.set(0, 0, 0);
    this.sync();
  }
  onKick(ball) {
    if (this.state === 'hold') return;
    this.saved = false;
    this.state = 'wait'; this.t = 0;
    // goleiro atento: reage rápido (os melhores quase na hora do chute)
    this.reaction = 0.09 - 0.06 * this.skill + Math.random() * 0.04;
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
      const read = 0.62 + 0.36 * this.skill;
      px += (tx - px) * read; py += (ty - py) * read;
    }
    return { x: px, y: THREE.MathUtils.clamp(py, 0.12, 2.6) };
  }
  // antes do chute: acompanha a bola com passinhos laterais
  track(ballPos, dt) {
    if (this.state !== 'ready' || !ballPos) return;
    const ang = Math.atan2(ballPos.x, Math.max(1, ballPos.z));
    const want = THREE.MathUtils.clamp(Math.sin(ang) * 1.3, -1.6, 1.6) - this.wallSide * 0.5;
    this.home.x += (want - this.home.x) * Math.min(1, dt * 2.5);
    // sem barreira e com o atacante chegando: sai do gol para fechar o ângulo
    const dist = Math.hypot(ballPos.x, ballPos.z);
    const out = (this.wallSide || this.noOut) ? 0 : THREE.MathUtils.clamp((24 - dist) * 0.13, 0, 2.0) * (0.6 + 0.4 * this.skill) * Math.max(0, Math.cos(ang));
    const wz = 0.45 + out;
    this.home.z += (wz - this.home.z) * Math.min(1, dt * 2);
  }
  update(dt) {
    this.t += dt;
    const p = this.pose;
    const hipsY = this.player.rest.hips.y;
    if (this.state === 'ready') {
      const dx = this.home.x - this.pos.x;
      this.pos.x += dx * Math.min(1, dt * 6);
      this.pos.z += (this.home.z - this.pos.z) * Math.min(1, dt * 5);
      if (Math.abs(dx) > 0.03) Poses.keeperShuffle(this.t, Math.sign(dx), p); else Poses.keeperReady(this.t, p);
    } else if (this.state === 'wait') {
      Poses.keeperReady(this.t, p);
      p.root.y -= Math.min(0.06, this.t * 0.5);   // abaixa para o impulso
      if (this.t >= this.reaction) this.commit();
    } else if (this.state === 'dive') {
      // voo: o quadril segue um arco até o ponto escolhido, o corpo gira em volta dele
      const k = Math.min(1, this.t / this.diveDur);
      const e = 1 - (1 - k) * (1 - k);
      const hx = this.from.x + (this.hipX - this.from.x) * e;
      const hy = (hipsY - 0.12) + (this.hipY - (hipsY - 0.12)) * e + this.apex * Math.sin(Math.PI * k) - 0.07 * Math.sin(Math.PI * Math.min(1, k / 0.16));
      this.pos.x = hx; this.pos.z = this.from.z + 0.25 * e;
      Poses.keeperFly(k, this.side, 0, p);
      p.root.y = hy - hipsY; p.root.rz = -this.side * this.theta * Poses.smooth(Math.min(1, k * 1.6));
      if (k >= 1) { this.state = 'fall'; this.t = 0; this.fallFrom = hy; this.thetaFrom = this.theta; }
    } else if (this.state === 'fall') {
      // cai de lado no gramado e quica de leve
      const k = Math.min(1, this.t / 0.42);
      const g = k * k;
      const ground = 0.24;
      let hy = this.fallFrom + (ground - this.fallFrom) * g;
      if (k >= 1) hy = ground + 0.05 * Math.abs(Math.sin(Math.min(1, (this.t - 0.42) / 0.3) * Math.PI)) * Math.max(0, 1 - (this.t - 0.42) / 0.3);
      this.pos.x += this.side * dt * 0.6 * (1 - k);
      Poses.keeperFly(1, this.side, k, p);
      p.root.y = hy - hipsY; p.root.rz = -this.side * (this.thetaFrom + (1.5 - this.thetaFrom) * Poses.smooth(k));
      // levanta rápido para tentar o rebote
      if (this.t > 0.95) { this.state = 'rise'; this.t = 0; this.riseFrom = Poses.copyPose(p); }
    } else if (this.state === 'rise') {
      const k = Poses.smooth(Math.min(1, this.t / 0.75));
      const tgt = Poses.keeperReady(this.t, Poses.neutral());
      // meio caminho: apoia num joelho
      const mid = Poses.keeperReady(0, Poses.neutral()); mid.root.y = -0.45; mid.legL.knee = mid.legR.knee = 1.6; mid.legL.swing = 1.0; mid.legR.swing = 0.1; mid.root.rz = -this.side * 0.4; mid.spine[0] = 0.5;
      if (k < 0.5) Poses.lerpPose(this.riseFrom, mid, k * 2, p); else Poses.lerpPose(mid, tgt, (k - 0.5) * 2, p);
      if (this.t > 0.8) { this.state = 'ready'; this.t = 0; this.home.x = this.pos.x; }
    } else if (this.state === 'catch') {
      const k = Math.min(1, this.t / 0.3);
      this.pos.x += (this.catchX - this.pos.x) * Math.min(1, dt * 10);
      Poses.keeperCatch(k, p);
      if (this.catchHigh) { p.armL.raise = p.armR.raise = 1.2 + 1.5 * k; p.armL.fwd = p.armR.fwd = 0.6; p.root.y = 0.28 * Math.sin(Math.min(1, k) * Math.PI * 0.8); p.legL.knee = p.legR.knee = 0.5; }
      else if (this.catchLow) { p.root.y = -0.35 * k; p.spine[0] = 0.6 * k; p.legL.knee = p.legR.knee = 1.2 * k; p.armL.raise = p.armR.raise = 0.2; p.armL.fwd = p.armR.fwd = 1.1; }
    } else if (this.state === 'hold') {
      this.holdT = (this.holdT || 0) + dt;
      const hk = Poses.smooth(Math.min(1, this.holdT / 0.3));
      if (this.wasDive) {
        // pega no ar, cai e abraça a bola junto ao peito
        const fk = Math.min(1, this.holdT / 0.4);
        const hy0 = this.holdY ?? 0.6, hy = hy0 + (0.26 - hy0) * fk * fk;
        Poses.lerpPose(Poses.keeperFly(1, this.side, fk), Poses.keeperHug(this.holdT, this.side), hk, p);
        p.root.y = hy - hipsY; p.root.rz = -this.side * ((this.holdRz ?? 1.2) + (1.5 - (this.holdRz ?? 1.2)) * fk);
      } else {
        Poses.keeperCatch(1, p);
        const hug = Poses.keeperHug(0, 1);
        p.armL.raise = p.armR.raise = 0.45; p.armL.fwd = p.armR.fwd = 1.3 * hk + 1.1 * (1 - hk); p.armL.elbow = p.armR.elbow = 2.0 * hk + 1.0 * (1 - hk); p.armL.twist = p.armR.twist = hug.armL.twist * hk;
        p.root.y = -0.13 * (1 - hk) - 0.02; p.spine[0] = 0.25 - 0.1 * hk; p.head[0] = 0.15 * hk;
      }
    }
    this.player.setPose(p);
    this.sync();
  }
  commit() {
    const pr = this.predict();
    const dx = pr.x - this.pos.x;
    this.from = this.pos.clone();
    this.t = 0;
    // bola perto do corpo: defende em pé (alta, baixa ou no peito)
    if (Math.abs(dx) < 0.7 + 0.2 * this.skill && pr.y < 2.3) {
      this.state = 'catch'; this.catchX = pr.x; this.catchHigh = pr.y > 1.55; this.catchLow = pr.y < 0.45; this.wasDive = false;
      return;
    }
    this.state = 'dive'; this.wasDive = true;
    this.side = Math.sign(dx) || 1;
    // ângulo do corpo conforme a altura da bola (alta: mais em pé; rasteira: deitado)
    const R = 1.12;   // quadril -> mãos com os braços esticados
    const by = pr.y;
    this.theta = THREE.MathUtils.clamp(1.5 - (by - 0.2) * 0.42, 0.45, 1.5);
    let hy = by - R * Math.cos(this.theta);
    hy = THREE.MathUtils.clamp(hy, 0.3, 1.55);
    const wantX = pr.x - this.side * R * Math.sin(this.theta);
    // bola muito forte: o goleiro voa mais rápido e um pouco mais longe (mantém o equilíbrio com os chutes fortes)
    const v = (this.ball && this.ball.path && this.ball.path.v0) || 30;
    const fast = THREE.MathUtils.clamp(36 / v, 0.85, 1);
    const maxTravel = (1.3 + 1.2 * this.skill) * (by < 0.6 ? 0.82 : 1) * (1 + (1 - fast) * 0.3);
    const travel = THREE.MathUtils.clamp((wantX - this.pos.x) * this.side, 0, maxTravel);
    this.hipX = this.pos.x + this.side * travel;
    this.hipY = hy;
    this.apex = by > 1.4 ? 0.18 : 0.08;
    this.diveDur = (0.36 - 0.1 * this.skill) * fast;
  }
  sync() {
    this.root.position.set(this.pos.x, 0, this.pos.z);
  }
  // colisão com a bola usando esferas nos ossos
  collide(ball) {
    if (this.state === 'hold' || this.saved) return null;
    this.root.updateMatrixWorld(true);
    // as duas mãos juntas formam uma "parede" entre elas (a bola não passa pelo vão entre as luvas)
    if (this.state === 'dive' || this.state === 'fall' || this.state === 'catch') {
      const hl = this.player.bones.handL.getWorldPosition(tmp), hr = this.player.bones.handR.getWorldPosition(tmp2);
      if (hl.distanceTo(hr) < 0.95) {
        const mid = hl.add(hr).multiplyScalar(0.5);
        if (mid.distanceTo(ball.pos) < 0.24 + BALL_R) {
          this.palm = this.palm || { b: 'handL', r: 0.24, p: new THREE.Vector3() };
          this.palm.p.copy(mid);
          return this._hit(ball, this.palm, true);
        }
      }
    }
    for (const s of this.spheres) {
      this.player.bones[s.b].getWorldPosition(s.p);
      const d = s.p.distanceTo(ball.pos);
      if (d < s.r + BALL_R) return this._hit(ball, s, false);
    }
    return null;
  }
  _hit(ball, s, palm) {
    {
      {
        const n = tmp.copy(ball.pos).sub(s.p).normalize();
        const sp = ball.vel.length();
        const central = (s.b === 'chest' || s.b === 'spine' || s.b === 'hips' || ((s.b === 'handL' || s.b === 'handR') && this.state === 'catch'));
        this.saved = true;
        const hand = palm || s.b === 'handL' || s.b === 'handR';
        const diving = this.state === 'dive' || this.state === 'fall';
        if ((central && sp < 30 && Math.random() < 0.6 + 0.35 * this.skill) || (hand && diving && sp < 26 && Math.random() < 0.25 + 0.35 * this.skill)) {
          const wasDive = this.state === 'dive' || this.state === 'fall';
          if (wasDive) { this.holdY = this.root.position.y + this.player.bones.hips.position.y; this.holdRz = Math.abs(this.pose.root.rz || 1.2); }
          this.state = 'hold'; this.caught = true; this.holdT = 0;
          ball.mode = 'held'; ball.vel.set(0, 0, 0);
          return { type: 'catch' };
        }
        // espalma
        ball.mode = 'free';
        const vn = ball.vel.dot(n);
        const wide = Math.random() < 0.35;
        if (wide) {
          // espalma para fora (escanteio/lateral)
          ball.vel.addScaledVector(n, -1.4 * vn).multiplyScalar(0.42);
          ball.vel.x += (ball.pos.x > this.pos.x ? 1 : -1) * (2 + Math.random() * 3);
          ball.vel.y += 1.5 + Math.random() * 2.5;
          if (ball.vel.z < 2) ball.vel.z = 2 + Math.random() * 3;
        } else {
          // rebote: a bola cai na frente do gol, viva para outro chute
          const sx = ball.pos.x > this.pos.x ? 1 : -1;
          ball.vel.set(sx * (0.8 + Math.random() * 2.2), 1.2 + Math.random() * 2.2, 5 + Math.random() * 4.5);
        }
        ball.pos.copy(s.p).addScaledVector(n, s.r + BALL_R + 0.01);
        return { type: 'parry' };
      }
    }
  }
  holdBall(ball) {
    if (!this.caught) return;
    this.root.updateMatrixWorld(true);
    // começa entre as mãos e vem para a frente do peito (nunca fica dentro da cabeça)
    const a = this.player.bones.handL.getWorldPosition(tmp), b = this.player.bones.handR.getWorldPosition(tmp2);
    const hands = a.add(b).multiplyScalar(0.5);
    const chest = this.player.bones.chest;
    const front = chest.localToWorld(this._cv || (this._cv = new THREE.Vector3())).set(0, 0, 0);
    chest.localToWorld(front.set(0, -0.02, 0.27));
    const k = Poses.smooth(Math.min(1, (this.holdT || 0) / 0.25));
    ball.pos.copy(hands).lerp(front, k);
    ball.pos.y = Math.max(0.12, ball.pos.y);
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
  setup(p, zone = false, decor = false) { this.pos.copy(p).setY(0); this.home = this.pos.clone(); this.zone = zone; this.decor = decor; this.state = 'mark'; this.stun = 0; this.t = 0; this.tackleT = 0; this.blockT = 0; this.yaw = 0; this.sync(); }
  // chute saindo: se a bola vai passar perto, dá um passo/carrinho para bloquear
  tryBlock(path) {
    if (this.decor || this.state === 'tackle' || this.state === 'down' || !path) return;
    let best = null, bd = 1e9;
    for (let i = 0; i < path.pts.length; i += 3) {
      const q = path.pts[i]; if (q.y > 1.9) continue;
      const d = Math.hypot(q.x - this.pos.x, q.z - this.pos.z);
      if (d < bd) { bd = d; best = q; }
    }
    const reach = 1.0 + 0.9 * this.skill;
    if (best && bd < reach + 0.4 && bd > 0.05) {
      this.state = 'block'; this.blockT = 0;
      const dir = tmp.set(best.x - this.pos.x, 0, best.z - this.pos.z);
      const len = Math.min(reach, dir.length());
      this.blockTo = this.pos.clone().addScaledVector(dir.normalize(), len);
      this.blockFrom = this.pos.clone();
      this.yaw = yawFromDir(tmp.set(path.pts[0].x - this.pos.x, 0, path.pts[0].z - this.pos.z));
    }
  }
  // o corpo do zagueiro bloqueia a bola (cilindro simples)
  hitBall(ball) {
    if (!this.root.visible) return false;   // até o de enfeite tem corpo: a bola não atravessa
    const r = this.state === 'block' ? 0.5 : 0.4;
    const dx = ball.pos.x - this.root.position.x, dz = ball.pos.z - this.root.position.z;
    const top = this.state === 'block' ? 1.6 : 1.85;
    return dx * dx + dz * dz < r * r && ball.pos.y < top;
  }
  update(dt, ball, active) {
    this.t += dt;
    if (this.state === 'block') {
      this.blockT += dt;
      const k = Math.min(1, this.blockT / 0.28);
      this.pos.lerpVectors(this.blockFrom, this.blockTo, Poses.smooth(k));
      Poses.keeperReady(this.t, this.pose);
      const side = Math.sign((this.blockTo.x - this.blockFrom.x) || 1);
      this.pose.root.y = -0.18 * k; this.pose.root.rz = -side * 0.35 * k;
      this.pose.armL.raise = this.pose.armR.raise = 0.3; this.pose.armL.fwd = this.pose.armR.fwd = 0.2;
      this.pose.legL.spread = this.pose.legR.spread = 0.25 * k; this.pose.spine[0] = 0.25;
      if (this.blockT > 1.4) this.state = 'mark';
      this.player.setPose(this.pose); this.sync();
      return;
    }
    // com a bola parada no pé do atacante, o zagueiro só se aproxima devagar (dá tempo de pensar o lance)
    if (this.stun > 0) this.stun -= dt;
    const speedMax = (ball.mode === 'rest' ? 1.4 + 1.2 * this.skill : 4.6 + 2.6 * this.skill) * (this.stun > 0 ? 0.45 : 1);
    let target = this.home;
    if (this.zone && this.state !== 'tackle' && this.state !== 'down') {
      // marcação por zona: acompanha a bola de longe e só sai para o bote quando ela chega perto
      const bx = ball.pos.x, bz = ball.pos.z;
      target = this.home.clone();
      target.x += THREE.MathUtils.clamp((bx - this.home.x) * 0.3, -2.2, 2.2);
      target.z += THREE.MathUtils.clamp((bz - this.home.z) * 0.12, -0.5, 1.6);
      const dBall = Math.hypot(bx - this.pos.x, bz - this.pos.z);
      if (active && !this.decor && !this.hold && dBall < 3.4 + 1.2 * this.skill) {
        const lead = ball.vel.clone().multiplyScalar(0.3);
        const tgt = ball.pos.clone().add(lead).setY(0);
        const fromHome = tgt.clone().sub(this.home);
        const leash = 3.2 + 1.5 * this.skill;
        target = fromHome.length() > leash ? this.home.clone().addScaledVector(fromHome.normalize(), leash) : tgt;
        this.state = 'chase';
      } else this.state = 'mark';
    } else if (active && this.state !== 'tackle' && this.state !== 'down') {
      // antecipa a posição da bola
      const lead = ball.vel.clone().multiplyScalar(0.5);
      target = ball.pos.clone().add(lead).setY(0);
      // só um zagueiro dá o bote; os outros fecham o caminho do gol a alguns metros, sem amontoar
      if (this.hold) { tmp.set(-ball.pos.x, 0, 0.5 - ball.pos.z); const L = tmp.length() || 1; target.addScaledVector(tmp, Math.min(4.5, L * 0.6) / L); target.x += (this.home.x > ball.pos.x ? 1.6 : -1.6); }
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
    if (this.decor || this.state === 'tackle' || this.state === 'down' || this.stun > 0) return false;
    const d = this.pos.distanceTo(tmp.copy(ball.pos).setY(0));
    if (d < 1.15 + 0.35 * this.skill && ball.pos.y < 0.6) {
      this.state = 'tackle'; this.tackleT = 0;
      this.tackleDir = tmp.copy(ball.pos).sub(this.pos).setY(0).normalize().clone();
      this.yaw = yawFromDir(this.tackleDir);
      return true;
    }
    return false;
  }
  reach(ball) { return !this.decor && !(this.stun > 0) && this.pos.distanceTo(tmp.copy(ball.pos).setY(0)) < 0.75 && ball.pos.y < 0.9; }
  sync() { this.root.position.copy(this.pos); this.root.rotation.y = this.yaw; }
}

// ---------------------------------------------------------------------- companheiro (modo jogada: tabelas)
let RING = null;
function ringParts() {
  if (RING) return RING;
  const geo = new THREE.RingGeometry(0.55, 0.7, 40); geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({ color: 0x38e1ff, transparent: true, opacity: 0.85, depthWrite: false, toneMapped: false });
  RING = { geo, mat }; return RING;
}
export class Mate {
  constructor(look) {
    this.player = new Player(look, { lod: 1 });
    this.root = this.player.root;
    const R = ringParts(); this.ring = new THREE.Mesh(R.geo, R.mat); this.ring.position.y = 0.02; this.ring.renderOrder = 2;
    this.root.add(this.ring);
    this.pos = new THREE.Vector3(); this.vel = new THREE.Vector3(); this.target = new THREE.Vector3();
    this.pose = Poses.neutral(); this.t = 0; this.phase = Math.random() * 6; this.yaw = Math.PI; this.state = 'support';
  }
  setup(p) { this.pos.copy(p).setY(0); this.target.copy(this.pos); this.state = 'support'; this.t = 0; this.vel.set(0, 0, 0); this.sync(); }
  // pede a bola: corre para um espaço vazio à frente do portador
  support(ballPos, side, defs) {
    const z = Math.max(9, ballPos.z - 8 - (side > 0 ? 1.5 : 0));
    let x = THREE.MathUtils.clamp(ballPos.x + side * 4.3, -24, 24);
    // foge do zagueiro mais próximo
    for (const d of defs) { const dx = x - d.pos.x, dz = z - d.pos.z; const dd = Math.hypot(dx, dz); if (dd < 3.5) x += Math.sign(dx || side) * (3.5 - dd); }
    x = THREE.MathUtils.clamp(x, ballPos.x - 5.2, ballPos.x + 5.2);
    if (Math.abs(x - ballPos.x) < 2.5) x = ballPos.x + side * 2.5;
    this.target.set(x, 0, z);
  }
  update(dt, ballPos) {
    this.t += dt;
    if (this.state === 'touch') {
      Poses.touchPose(this.t, this.pose);
      if (this.t > 0.45) { this.state = 'support'; this.t = 0; }
    } else if (this.state === 'throwPrep' || this.state === 'throwRel') {
      const p = Poses.idlePose(this.t, this.pose, 1.3);
      const rel = this.state === 'throwRel' ? Math.min(1, this.t / 0.25) : 0;
      p.armL.raise = p.armR.raise = 2.9 - 1.3 * rel; p.armL.fwd = p.armR.fwd = 0.25 + 0.9 * rel; p.armL.elbow = p.armR.elbow = 1.1 * (1 - rel) + 0.1;
      p.spine[0] = -0.25 + 0.45 * rel; p.head[0] = -0.1;
      if (this.state === 'throwRel' && this.t > 0.6) { this.state = 'support'; this.t = 0; }
    } else {
      const to = tmp.copy(this.target).sub(this.pos).setY(0);
      const d = to.length();
      const want = d > 0.3 ? to.normalize().multiplyScalar(Math.min(6.5, d * 2.2)) : tmp2.set(0, 0, 0);
      this.vel.lerp(want, Math.min(1, dt * 4));
      this.pos.addScaledVector(this.vel, dt);
      const sp = this.vel.length();
      if (sp > 0.5) { this.yaw = yawFromDir(this.vel); this.phase += dt * (6 + sp * 1.6); Poses.runPose(this.phase, Math.min(1, sp / 7), this.pose); }
      else {
        const by = yawFromDir(tmp.copy(ballPos).sub(this.pos));
        let dy = by - this.yaw; while (dy > Math.PI) dy -= 2 * Math.PI; while (dy < -Math.PI) dy += 2 * Math.PI;
        this.yaw += dy * Math.min(1, dt * 5);
        Poses.idlePose(this.t, this.pose, 1.3);
        // acena pedindo a bola
        this.pose.armR.raise = 1.4 + 0.9 * Math.max(0, Math.sin(this.t * 4)); this.pose.armR.fwd = 0.2;
      }
    }
    this.ring.scale.setScalar(1 + 0.08 * Math.sin(this.t * 6));
    this.player.setPose(this.pose);
    this.sync();
  }
  throwPrep(toward) { this.state = 'throwPrep'; this.t = 0; this.yaw = yawFromDir(tmp.copy(toward).sub(this.pos)); }
  throwNow() { this.state = 'throwRel'; this.t = 0; }
  hands(out = new THREE.Vector3()) { return out.copy(this.pos).addScaledVector(fwdOf(this.yaw), -0.08).setY(2.12); }
  touch(dir) { this.state = 'touch'; this.t = 0; this.yaw = yawFromDir(dir); this.vel.set(0, 0, 0); }
  sync() { this.root.position.copy(this.pos); this.root.rotation.y = this.yaw; }
}
