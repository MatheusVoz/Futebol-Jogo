// Controlador de uma sessão de jogo: uma sequência de cobranças (faltas, pênaltis e jogadas).
import * as THREE from 'three';
import { computeShotPath, computeDribblePath, classifyGesture, projectToScreen } from './shot.js';
import { BALL_R } from '../world/ball.js';
import { GOAL_DIMS } from '../world/goal.js';
import { sfx } from '../engine/audio.js';
import { fwdOf, rightOf } from './actors.js';

const GOAL_C = new THREE.Vector3(0, 0, 0);

export class Match {
  constructor(world, { ui, overlay, input }, cfg) {
    this.w = world; this.ui = ui; this.overlay = overlay; this.input = input; this.cfg = cfg;
    this.i = -1; this.goals = 0; this.points = 0; this.combo = 0; this.results = [];
    this.state = 'idle'; this.t = 0;
    this.upd = (dt) => this.update(dt);
    this.stats = cfg.stats || { power: 0, curve: 0, precision: 0 };
  }
  start() {
    const w = this.w, c = this.cfg;
    w.clearActors();
    w.ensureActors(c.myLook, c.keeperLook, c.wallLooks, c.defLooks || []);
    w.ball.setSkin(c.ballSkin || 'classica');
    w.trail.setColor(c.trailColor || '#ffffff');
    w.stadium.setCrowdColors([c.myTeam.shirt, c.myTeam.shirt2 || c.myTeam.trim, c.myTeam.trim]);
    w.updaters.add(this.upd);
    this.input.onStart = (pts) => this.swipeStart(pts);
    this.input.onMove = (pts) => this.swipeMove(pts);
    this.input.onEnd = (pts) => this.swipeEnd(pts);
    this.next();
  }
  destroy() {
    this.w.updaters.delete(this.upd);
    this.input.enabled = false; this.input.onStart = this.input.onMove = this.input.onEnd = null;
    this.overlay.clear(); this.w.timeScale = 1;
    this.w.stadium.goalFlash(false);
    this.dead = true;
  }
  get attempt() { return this.cfg.attempts[this.i]; }
  next() {
    if (this.dead) return;
    this.i++;
    if (this.i >= this.cfg.attempts.length || (this.cfg.stopWhen && this.cfg.stopWhen(this))) return this.finish();
    this.setupAttempt();
  }
  setupAttempt() {
    const w = this.w, a = this.attempt;
    const kind = a.kind;
    w.stadium.goalFlash(false);
    w.goalStateReset = true;
    w.stadium.goal.resetState();
    w.pathLine.clear(); w.trail.reset(); this.overlay.clear();
    w.timeScale = 1;
    const bp = kind === 'penalti' ? new THREE.Vector3(0, BALL_R, 11) : new THREE.Vector3(a.x, BALL_R, a.z);
    w.ball.place(bp);
    w.ball.bounced = 0;
    this.dir = GOAL_C.clone().sub(bp).setY(0).normalize();
    // goleiro
    w.keeper.root.visible = true;
    w.keeper.skill = a.keeper ?? this.cfg.keeperSkill ?? 0.5;
    // barreira
    let wallSide = 0;
    if (kind === 'falta' && (a.wall || 0) > 0) {
      wallSide = w.wall.setup(bp, a.wall, a.jump ?? 0.4);
      this.wallMove = a.wallMove || 0; this.wallBase = w.wall.items.map((it) => it.pos.clone());
    } else { w.wall.setup(bp, 0); this.wallMove = 0; }
    w.keeper.setup(bp, wallSide);
    // zagueiros
    this.defs = [];
    w.defenders.forEach((d, idx) => {
      const spec = kind === 'jogada' && a.defenders && a.defenders[idx];
      d.root.visible = !!spec;
      if (spec) { d.skill = a.defSkill ?? 0.5; d.setup(new THREE.Vector3(spec[0], 0, spec[1])); this.defs.push(d); }
    });
    // alvos
    w.targets.set(a.targets || []);
    // batedor
    w.kicker.root.visible = true;
    w.kicker.setup(bp, this.dir, kind === 'jogada' ? 'dribble' : 'freekick');
    if (kind === 'jogada') { w.rig.setDribble(w.ball.pos, this.dir); this.dribbleTime = 0; this.hasBall = true; }
    else w.rig.setAim(bp, this.dir, this.i === 0 || this.snapNext);
    this.snapNext = false;
    this.flags = {};
    this.state = 'aim'; this.t = 0;
    this.input.enabled = true;
    this.ui.hud(this.hudData());
    const dist = Math.round(bp.distanceTo(new THREE.Vector3(0, BALL_R, 0)));
    const label = kind === 'penalti' ? 'PÊNALTI' : kind === 'jogada' ? 'JOGADA' : `FALTA  ${dist} m`;
    this.ui.attemptIntro(label, a.note || '');
    this.ui.hint(kind === 'jogada' ? 'Deslize pelo gramado para conduzir. Deslize até o gol para chutar.' : 'Deslize da bola até o gol. Faça a curva com o dedo!');
    sfx.whistle();
  }
  hudData() {
    return { i: this.i, n: this.cfg.attempts.length, goals: this.goals, points: this.points, objective: this.cfg.objectiveText || '', results: this.results, combo: this.combo, extra: this.cfg.hudExtra ? this.cfg.hudExtra(this) : null };
  }
  // -------------------------------------------------- entrada
  ballScreen() { return projectToScreen(this.w.camera, this.w.ball.pos, this.w.vw, this.w.vh); }
  swipeStart(pts) { if (this.state !== 'aim') return; this.ui.hint(''); this.overlay.set(pts, this.ballScreen()); }
  swipeMove(pts) { if (this.state !== 'aim') return; this.overlay.set(pts, this.ballScreen()); }
  swipeEnd(pts) {
    if (this.state !== 'aim' || pts.length < 2) { this.overlay.clear(); return; }
    const w = this.w, a = this.attempt;
    if (a.kind === 'jogada') {
      const g = classifyGesture(w.camera, pts, w.vw, w.vh);
      if (g === 'dribble') return this.doDribble(pts);
    }
    const path = computeShotPath(w.camera, pts, w.vw, w.vh, w.ball.pos, this.stats, { curveMul: this.cfg.curveMul || 1, noError: this.cfg.noError });
    if (!path) { this.overlay.clear(); this.ui.hint('Arraste da bola em direção ao gol.'); return; }
    this.input.enabled = false;
    this.overlay.fade();
    w.pathLine.show(path.pts);
    this.shot = path;
    const d0 = path.pts[Math.min(8, path.pts.length - 1)].clone().sub(path.pts[0]).setY(0).normalize();
    this.state = 'runup'; this.t = 0;
    w.kicker.startKick(w.ball.pos.clone(), d0, () => this.launch(path), { runup: a.kind !== 'jogada' });
  }
  launch(path) {
    const w = this.w;
    w.ball.followPath(path);
    w.keeper.onKick(w.ball);
    w.wall.onKick();
    sfx.kick(path.power);
    this.state = 'flight'; this.t = 0;
    this.flags.curve = path.curveAmt; this.flags.dist = w.ball.pos.distanceTo(new THREE.Vector3(0, BALL_R, 0));
    w.rig.follow(w.ball, this.dir);
    w.trail.reset();
    w.pathLine.fade();
    this.prevZ = w.ball.pos.z;
  }
  doDribble(pts) {
    const w = this.w;
    const path = computeDribblePath(w.camera, pts, w.vw, w.vh, w.ball.pos);
    if (!path) { this.overlay.clear(); return; }
    this.overlay.fade();
    this.input.enabled = false;
    const d0 = path.pts[Math.min(4, path.pts.length - 1)].clone().sub(path.pts[0]).setY(0).normalize();
    this.state = 'touch'; this.t = 0; this.hasBall = false;
    w.kicker.startTouch(w.ball.pos, d0, () => { w.ball.followPath(path); sfx.touch(); this.state = 'dribble'; this.t = 0; });
  }
  // -------------------------------------------------- laço
  update(dt) {
    const w = this.w;
    this.t += dt;
    w.kicker.update(dt); w.keeper.update(dt); w.wall.update(dt);
    if (this.wallMove && w.wall.active) {
      w.wall.items.forEach((it, k) => { if (!it.visible) return; const b = this.wallBase[k]; it.pos.x = b.x + Math.sin(w.stadium.time * 1.3) * this.wallMove; it.p.root.position.x = it.pos.x; });
    }
    const a = this.attempt;
    if (!a) return;
    if (a.kind === 'jogada') this.updateJogada(dt);
    if (this.state === 'flight') this.updateFlight(dt);
    else if (this.state === 'result' && w.ball.mode !== 'held' && w.ball.mode !== 'rest') this.simulateBall(dt);
    else if (this.state !== 'touch' && this.state !== 'dribble' && w.ball.mode !== 'held') {
      if (w.ball.mode !== 'rest') w.ball.step(dt);
    }
    if (w.keeper.caught) w.keeper.holdBall(w.ball);
    w.trail.update(w.ball.pos, w.camera, this.state === 'flight' && w.ball.mode !== 'held');
    if (this.state === 'aim' && a.kind !== 'jogada') w.rig.setAim(w.ball.pos, this.dir);
    if (this.state === 'result') this.updateResult(dt);
  }
  updateJogada(dt) {
    const w = this.w;
    const active = this.state === 'aim' || this.state === 'touch' || this.state === 'dribble' || this.state === 'runup';
    for (const d of this.defs) d.update(dt, w.ball, active);
    if (this.state === 'aim' || this.state === 'touch' || this.state === 'dribble') {
      this.dribbleTime += dt;
      w.rig.ball = w.ball.pos;
      w.rig.dir = GOAL_C.clone().sub(w.ball.pos).setY(0).normalize();
      this.ui.timer(Math.max(0, (this.attempt.time || 14) - this.dribbleTime));
      if (this.dribbleTime > (this.attempt.time || 14)) return this.endAttempt('tempo');
    }
    if (this.state === 'dribble') {
      const steps = 3;
      for (let s = 0; s < steps; s++) { w.ball.step(dt / steps); }
      // batedor corre atrás da bola
      const lead = w.ball.vel.clone().multiplyScalar(0.25);
      const target = w.ball.pos.clone().add(lead).addScaledVector(w.ball.vel.clone().setY(0).normalize(), -0.45);
      const d = w.kicker.runTo(target, 7.6, dt);
      w.kicker.state = 'chase';
      const sp = w.ball.vel.length();
      if (w.kicker.pos.distanceTo(w.ball.pos.clone().setY(0)) < 0.75 && (sp < 5 || this.t > 0.6) && w.ball.mode !== 'path') {
        // domina a bola
        w.ball.place(w.kicker.pos.clone().addScaledVector(fwdOf(w.kicker.faceYaw), 0.45).addScaledVector(rightOf(w.kicker.faceYaw), 0.32).setY(BALL_R));
        w.kicker.state = 'idle'; w.kicker.yaw = w.kicker.faceYaw;
        this.state = 'aim'; this.hasBall = true; this.input.enabled = true; sfx.touch();
      }
      // bola parada longe do jogador: continua correndo até ela
      if (d < 0.2 && sp < 0.3) { w.ball.place(w.ball.pos); }
      // zagueiros
      for (const def of this.defs) {
        if (def.tryTackle(w.ball)) { /* bote iniciado */ }
        if ((def.state === 'tackle' || def.state === 'chase') && def.reach(w.ball)) {
          w.ball.mode = 'free';
          w.ball.vel.set((Math.random() - 0.5) * 8, 1.5, 6 + Math.random() * 4);
          sfx.touch();
          return this.endAttempt('desarme');
        }
      }
      // saiu do campo
      if (Math.abs(w.ball.pos.x) > 34 || w.ball.pos.z < 0) return this.endAttempt('fora');
    }
    if (this.state === 'aim') {
      // zagueiro chega na bola dominada
      for (const def of this.defs) {
        if (def.reach(w.ball) || (def.pos.distanceTo(w.ball.pos.clone().setY(0)) < 1.3 && def.tryTackle(w.ball))) {
          w.ball.mode = 'free'; w.ball.vel.set((Math.random() - 0.5) * 8, 1.5, 7);
          this.input.enabled = false; this.overlay.clear(); this.input.cancel();
          return this.endAttempt('desarme');
        }
      }
      this.dir = GOAL_C.clone().sub(w.ball.pos).setY(0).normalize();
    }
  }
  updateFlight(dt) {
    const w = this.w, b = w.ball;
    const steps = 6, h = dt / steps;
    for (let s = 0; s < steps && this.state === 'flight'; s++) {
      if (b.mode === 'held') break;
      const prevZ = b.pos.z, prevPos = b.pos.clone();
      b.step(h);
      // passou por baixo de barreira pulando?
      if (w.wall.active && !this.flags.under) {
        const it = w.wall.items.find((x) => x.visible);
        if (it) {
          const wz = it.pos.z;
          if ((prevZ - wz) * (b.pos.z - wz) <= 0 && b.pos.y < 0.45 && w.wall.items.some((x) => x.visible && x.jump > 0.15)) this.flags.under = true;
        }
      }
      const ew = w.wall.collide(b);
      if (ew) { this.flags.blocked = true; sfx.touch(); }
      const ek = w.keeper.collide(b);
      if (ek) { this.flags.saved = true; this.flags.saveType = ek.type; sfx.touch(); w.rig.shake = 0.6; if (ek.type === 'catch') { this.toResultLater(0.9); } }
      const evs = w.stadium.goal.collide(b, BALL_R);
      for (const e of evs) {
        if (e.type === 'post' || e.type === 'bar') { sfx.post(); this.flags.post = true; w.rig.shake = 0.8; }
        if (e.type === 'net' && !this.netSound) { this.netSound = true; sfx.net(); }
      }
      // cruzou a linha do gol
      if (prevZ > 0 && b.pos.z <= 0 && !this.flags.crossed) {
        this.flags.crossed = true;
        const tz = prevZ / (prevZ - b.pos.z || 1);
        const cx = prevPos.x + (b.pos.x - prevPos.x) * tz, cy = prevPos.y + (b.pos.y - prevPos.y) * tz;
        this.flags.cross = { x: cx, y: cy };
        const tg = w.targets.check({ x: cx, y: cy });
        if (tg) this.flags.target = true;
        if (Math.abs(cx) < GOAL_DIMS.HW - GOAL_DIMS.POST_R - BALL_R * 0.2 && cy < GOAL_DIMS.H - GOAL_DIMS.POST_R) {
          this.flags.goal = true;
          this.onGoal();
        }
      }
    }
    // fim do lance
    const out = b.pos.z < -3.2 || Math.abs(b.pos.x) > 38 || b.pos.z > 70;
    const stopped = b.mode === 'free' && b.vel.length() < 0.4 && b.pos.y < 0.2;
    if (!this.flags.goal && !this.resultTimer && (out || stopped || this.t > 5.5)) this.toResultLater(out ? 0.25 : 0.1);
    if (!this.flags.goal && b.mode === 'free' && b.pos.z < -0.5 && !this.resultTimer) this.toResultLater(0.6);
    if (this.resultTimer !== undefined && this.resultTimer !== null) {
      this.resultTimer -= dt;
      if (this.resultTimer <= 0) { this.resultTimer = null; this.endAttempt(this.outcome()); }
    }
  }
  // física da bola depois do lance (continua batendo na rede, nas traves e no chão)
  simulateBall(dt) {
    const w = this.w, b = w.ball, steps = 4;
    for (let s = 0; s < steps; s++) {
      b.step(dt / steps);
      w.wall.collide(b);
      const evs = w.stadium.goal.collide(b, BALL_R);
      for (const e of evs) if (e.type === 'post' || e.type === 'bar') sfx.post();
    }
  }
  toResultLater(s) { if (this.resultTimer == null) this.resultTimer = s; }
  onGoal() {
    const w = this.w;
    sfx.net(); this.netSound = true;
    setTimeout(() => sfx.cheer(), 120);
    w.stadium.excite = 3.5; w.stadium.goalFlash(true);
    w.timeScale = 0.4;
    setTimeout(() => { if (!this.dead) w.timeScale = 1; }, 650);
    w.confetti.burst(new THREE.Vector3(0, 0, -6), [this.cfg.myTeam.shirt, this.cfg.myTeam.shirt2, this.cfg.myTeam.trim, '#ffffff']);
    this.toResultLater(1.5);
  }
  outcome() {
    const f = this.flags;
    if (f.goal) return 'gol';
    if (f.saved) return 'defesa';
    if (f.blocked) return 'barreira';
    if (f.post) return 'trave';
    return 'fora';
  }
  endAttempt(outcome) {
    if (this.state === 'result') return;
    const w = this.w;
    this.state = 'result'; this.t = 0;
    this.input.enabled = false;
    let pts = 0; const bonus = [];
    if (outcome === 'gol') {
      this.goals++; this.combo++;
      pts = 100; bonus.push(['GOL', 100]);
      const c = this.flags.cross || { x: 0, y: 1 };
      if (Math.abs(c.x) > 2.75 && c.y > 1.6) { pts += 100; bonus.push(['NO ÂNGULO', 100]); }
      else if (Math.abs(c.x) > 2.9 || c.y > 1.9) { pts += 40; bonus.push(['CANTINHO', 40]); }
      if (this.flags.curve > 2.2) { const v = Math.min(160, Math.round(40 + (this.flags.curve - 2.2) * 25)); pts += v; bonus.push([this.flags.curve > 5 ? 'CURVA IMPOSSÍVEL' : 'CURVA INSANA', v]); }
      if (this.flags.dist > 24) { const v = Math.min(120, Math.round((this.flags.dist - 20) * 5)); pts += v; bonus.push(['DE LONGE', v]); }
      if (this.flags.under) { pts += 80; bonus.push(['POR BAIXO DA BARREIRA', 80]); }
      if (this.flags.post) { pts += 60; bonus.push(['TRAVE E GOL', 60]); }
      if (this.flags.target) { pts += 150; bonus.push(['NO ALVO', 150]); }
      if (this.flags.saved) { pts += 50; bonus.push(['PASSOU PELO GOLEIRO', 50]); }
      if (this.attempt.kind === 'jogada') { pts += 80; bonus.push(['JOGADA INDIVIDUAL', 80]); }
      const mult = this.combo >= 4 ? 2 : this.combo === 3 ? 1.5 : this.combo === 2 ? 1.2 : 1;
      if (mult > 1) { bonus.push([`SEQUÊNCIA x${mult}`, 0]); pts = Math.round(pts * mult); }
      w.kicker.celebrate();
      w.rig.goalView(w.kicker.pos.clone());
    } else {
      this.combo = 0;
      if (outcome === 'trave' || outcome === 'defesa') sfx.ooh();
      w.kicker.sad();
      w.keeper.root.visible && outcome === 'defesa' && w.rig.orbit(w.keeper.pos.clone(), 4.5, 1.2);
    }
    this.points += pts;
    const res = { outcome, points: pts, bonus, attempt: this.i, cross: this.flags.cross };
    this.results.push(res);
    this.ui.result(res);
    this.ui.hud(this.hudData());
    this.ui.timer(null);
    this.cfg.onAttemptResult && this.cfg.onAttemptResult(res, this);
    this.resultDur = outcome === 'gol' ? 3.0 : 2.2;
  }
  updateResult(dt) {
    if (this.t > this.resultDur && !this.waitingExternal) {
      this.waitingExternal = true;
      const go = () => { this.waitingExternal = false; this.snapNext = true; this.next(); };
      if (this.cfg.between) this.cfg.between(this, go); else go();
    }
  }
  finish() {
    this.state = 'done';
    this.input.enabled = false;
    const summary = { goals: this.goals, points: this.points, results: this.results, attempts: this.cfg.attempts.length };
    this.cfg.onEnd && this.cfg.onEnd(summary, this);
  }
}
