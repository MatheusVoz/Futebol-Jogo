// Controlador de uma sessão de jogo: uma sequência de cobranças (faltas, pênaltis e jogadas).
import * as THREE from 'three';
import { computeShotPath, computeDribblePath, classifyGesture, projectToScreen, groundPath, loftPath } from './shot.js';
import { START_NAMES } from '../meta/levels.js';
import { BALL_R } from '../world/ball.js';
import { GOAL_DIMS } from '../world/goal.js';
import { sfx } from '../engine/audio.js';
import { FIG_HEADER, FIG_VOLLEY } from '../ui/hud.js';
import { fwdOf, rightOf, yawFromDir } from './actors.js';

const GOAL_C = new THREE.Vector3(0, 0, 0);
const tmpG = new THREE.Vector3();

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
    w.ensureActors(c.myLook, c.keeperLook, c.wallLooks, c.defLooks || [], c.mateLooks || []);
    w.sideline && w.sideline.setTeams(c.myTeam, c.oppTeam);
    if (!w.warmedMatch) { w.warmedMatch = true; w.warmup(); }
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
    this.unswapAll();
    this.ui.closePicker && this.ui.closePicker();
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
    this.unswapAll();
    const w = this.w, a = this.attempt;
    const kind = a.kind;
    w.stadium.goalFlash(false);
    w.goalStateReset = true;
    w.stadium.goal.resetState();
    w.pathLine.clear(); w.trail.reset(); this.overlay.clear();
    w.timeScale = 1;
    const start = kind === 'jogada' ? (a.start || 'meio') : null;
    this.start = start;
    const bp = kind === 'penalti' ? new THREE.Vector3(0, BALL_R, 11) : new THREE.Vector3(a.x, BALL_R, a.z);
    w.ball.place(bp);
    w.ball.bounced = 0;
    this.dir = GOAL_C.clone().sub(bp).setY(0).normalize();
    // goleiro
    w.keeper.root.visible = true;
    w.keeper.skill = a.keeper ?? this.cfg.keeperSkill ?? 0.5;
    w.keeper.noOut = kind === 'penalti';   // no pênalti o goleiro fica na linha
    // barreira
    let wallSide = 0;
    if (kind === 'falta' && (a.wall || 0) > 0) {
      wallSide = w.wall.setup(bp, a.wall, a.jump ?? 0.4);
      this.wallMove = a.wallMove || 0; this.wallBase = w.wall.items.map((it) => it.pos.clone());
    } else { w.wall.setup(bp, 0); this.wallMove = 0; }
    w.keeper.setup(bp, wallSide);
    // zagueiros
    this.defs = [];
    const live = a.liveZones ?? 99;
    const specs = kind === 'jogada' ? [...(a.defenders || []).map((p) => [p, false, false]), ...(a.zones || []).map((p, i) => [p, true, i >= live])] : [];
    w.defenders.forEach((d, idx) => {
      const sp = specs[idx];
      d.root.visible = !!sp;
      if (sp) { d.skill = a.defSkill ?? 0.5; d.setup(new THREE.Vector3(sp[0][0], 0, sp[0][1]), sp[1], sp[2]); this.defs.push(d); }
    });
    // companheiros (tabelas)
    this.mates = []; this.tabelas = 0; this.passMate = null; this.myPlayer = w.kicker.player;
    w.mates.forEach((m, idx) => {
      const on = kind === 'jogada' && (a.mates ?? 2) > idx;
      m.root.visible = on;
      if (!on) return;
      m.side = idx ? 1 : -1;
      if ((start === 'lateral' || start === 'escanteio') && idx === 0) {
        // quem cobra fica na linha
        const fx = a.from[0] + (start === 'escanteio' ? Math.sign(a.from[0]) * 0.7 : Math.sign(a.from[0]) * 0.15);
        m.setup(new THREE.Vector3(fx, 0, start === 'escanteio' ? -0.2 : a.from[1]));
        m.side = -Math.sign(a.from[0]);
      } else if (start === 'escanteio') {
        m.setup(new THREE.Vector3(THREE.MathUtils.clamp(-bp.x * 0.5 - Math.sign(a.from[0]) * 4, -12, 12), 0, bp.z + 5));
      } else {
        if (start === 'ponta') m.side = -Math.sign(bp.x) * (idx ? 1 : 0.6);   // os dois por dentro
        m.setup(new THREE.Vector3(THREE.MathUtils.clamp(bp.x + m.side * 4.3, -24, 24), 0, Math.max(10, bp.z - 8 - idx * 1.5)));
      }
      this.mates.push(m);
    });
    this.defsAhead = this.defs.filter((d) => d.pos.z < bp.z - 0.5);
    // alvos
    w.targets.set(a.targets || []);
    // batedor
    w.kicker.root.visible = true;
    w.kicker.setup(bp, this.dir, kind === 'jogada' ? 'dribble' : 'freekick');
    this.flags = {}; this.thrown = false; this.crossed = false; this.rebounds = 0; this.reboundSlow = false;
    this.state = 'aim'; this.t = 0;
    this.input.enabled = true;
    if (kind === 'jogada') { w.rig.setDribble(w.ball.pos, this.dir); this.dribbleTime = 0; this.hasBall = true; }
    else w.rig.setAim(bp, this.dir, this.i === 0 || this.snapNext);
    if (start === 'lateral') {
      // o companheiro cobra o lateral para você
      const m = this.mates[0];
      w.kicker.pos.set(bp.x, 0, bp.z); w.kicker.faceYaw = w.kicker.yaw = yawFromDir(m.pos.clone().sub(w.kicker.pos)); w.kicker.state = 'idle'; w.kicker.sync();
      m.throwPrep(w.kicker.pos); w.ball.place(m.hands());
      const toT = m.pos.clone().sub(w.kicker.pos).setY(0).normalize();
      w.rig.frame(w.kicker.pos.clone().addScaledVector(toT, -6).addScaledVector(this.dir, -2).setY(3.6), m.pos.clone().lerp(w.kicker.pos, 0.4).setY(1.2), true);
      this.state = 'throw'; this.input.enabled = false; this.hasBall = false;
    } else if (start === 'escanteio') {
      const m = this.mates[0], sx = Math.sign(a.from[0]);
      w.ball.place(new THREE.Vector3(sx * 33.3, BALL_R, 0.6));
      m.yaw = yawFromDir(w.kicker.pos.clone().sub(m.pos)); m.sync();
      w.kicker.pos.set(bp.x, 0, bp.z); w.kicker.faceYaw = w.kicker.yaw = yawFromDir(w.ball.pos.clone().sub(w.kicker.pos).setY(0)); w.kicker.state = 'idle'; w.kicker.sync();
      // câmera atrás do batedor, olhando para a bandeirinha: o cruzamento vem na sua direção
      const toC = w.ball.pos.clone().sub(bp).setY(0).normalize();
      w.rig.frame(bp.clone().addScaledVector(toC, -5.5).setY(3.0), w.ball.pos.clone().lerp(bp, 0.35).setY(1.2), true);
      this.state = 'cornerPick'; this.input.enabled = false; this.hasBall = false; this.cornerType = null;
      this.ui.choice('COMO VAI FINALIZAR?', [['volley', 'CHUTE DE PRIMEIRA', FIG_VOLLEY], ['head', 'CABECEIO', FIG_HEADER]], (id) => {
        if (this.dead || this.state !== 'cornerPick') return;
        this.cornerType = id; this.state = 'corner'; this.t = 0.5;
      });
    }
    this.snapNext = false;
    this.ui.hud(this.hudData());
    const dist = Math.round(bp.distanceTo(new THREE.Vector3(0, BALL_R, 0)));
    const label = kind === 'penalti' ? 'PÊNALTI' : kind === 'jogada' ? START_NAMES[start].toUpperCase() : `FALTA  ${dist} m`;
    this.ui.attemptIntro(label, a.note || '');
    const hintJ = start === 'escanteio' ? 'Escolha: cabeceio ou chute de primeira' : start === 'lateral' ? 'Domine o lateral e crie a jogada' : 'Deslize até um companheiro para passar, no gramado para conduzir, até o gol para chutar';
    this.ui.hint(kind === 'jogada' ? hintJ : 'Arraste da bola até o gol desenhando a curva');
    sfx.whistle();
  }
  hudData() {
    return { i: this.i, n: this.cfg.attempts.length, goals: this.goals, points: this.points, objective: this.cfg.objectiveText || '', results: this.results, combo: this.combo, extra: this.cfg.hudExtra ? this.cfg.hudExtra(this) : null };
  }
  // -------------------------------------------------- entrada
  ballScreen() { return projectToScreen(this.w.camera, this.w.ball.pos, this.w.vw, this.w.vh); }
  swipeStart(pts) { if (this.state !== 'aim' && this.state !== 'volley' && this.state !== 'mateBall') return; this.ui.hint(''); this.overlay.set(pts, this.ballScreen()); }
  swipeMove(pts) { if (this.state !== 'aim' && this.state !== 'volley' && this.state !== 'mateBall') return; this.overlay.set(pts, this.ballScreen()); }
  swipeEnd(pts) {
    if ((this.state !== 'aim' && this.state !== 'volley' && this.state !== 'mateBall') || pts.length < 2) { this.overlay.clear(); return; }
    const w = this.w, a = this.attempt;
    if (this.state === 'volley') return this.doVolley(pts);
    if (this.state === 'mateBall') return this.mateShoot(pts);
    if (a.kind === 'jogada') {
      const g = classifyGesture(w.camera, pts, w.vw, w.vh);
      if (g !== 'shot') { const mate = this.pickMate(pts); if (mate) return this.doPass(mate); }
      if (g === 'dribble') return this.doDribble(pts);
    }
    const path = computeShotPath(w.camera, pts, w.vw, w.vh, w.ball.pos, this.stats, { curveMul: this.cfg.curveMul || 1, noError: this.cfg.noError });
    if (!path) { this.overlay.clear(); this.ui.hint('Arraste da bola em direção ao gol.'); return; }
    this.input.enabled = false;
    this.overlay.fade();
    this.shotFrom = w.ball.pos.clone();
    w.pathLine.show(path.pts);
    this.shot = path;
    const d0 = path.pts[Math.min(8, path.pts.length - 1)].clone().sub(path.pts[0]).setY(0).normalize();
    this.state = 'runup'; this.t = 0;
    if (this.reboundSlow) { w.timeScale = 1; this.reboundSlow = false; }
    w.kicker.startKick(w.ball.pos.clone(), d0, () => this.launch(path), { runup: a.kind !== 'jogada' && !this.rebounds });
  }
  // o companheiro que está com a bola também pode chutar: deslize da bola dele até o gol
  mateShoot(pts) {
    const w = this.w, m = this.passMate;
    if (!m || classifyGesture(w.camera, pts, w.vw, w.vh) !== 'shot') { this.overlay.clear(); return; }
    const path = computeShotPath(w.camera, pts, w.vw, w.vh, w.ball.pos, this.stats, { curveMul: this.cfg.curveMul || 1, noError: this.cfg.noError });
    if (!path) { this.overlay.clear(); return; }
    this.input.enabled = false; this.overlay.fade();
    this.shotFrom = w.ball.pos.clone(); w.pathLine.show(path.pts); this.shot = path;
    m.touch(path.pts[Math.min(8, path.pts.length - 1)].clone().sub(path.pts[0]).setY(0));
    this.flags.mateShot = true; this.mateKickPath = path;
    this.state = 'mateKick'; this.t = 0;
    this.ui.pop('CHUTA!');
  }
  launch(path) {
    const w = this.w;
    if (this.myPlayer && w.kicker.player !== this.myPlayer) this.flags.mateShot = true;
    w.ball.followPath(path);
    w.keeper.onKick(w.ball);
    w.wall.onKick();
    if (this.defs) for (const d of this.defs) if (d.zone || d.pos.z < w.ball.pos.z) d.tryBlock(path);
    sfx.kick(path.power);
    this.buzz(18);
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
  // escolhe o companheiro para onde o dedo foi (ponto final perto dele ou direção do traço)
  pickMate(pts) {
    const w = this.w, vw = w.vw, vh = w.vh;
    const e = pts[pts.length - 1], s = pts[0], bs = this.ballScreen();
    let best = null, bestScore = 1e9;
    for (const m of this.mates) {
      const foot = projectToScreen(w.camera, m.pos.clone().setY(0), vw, vh), top = projectToScreen(w.camera, m.pos.clone().setY(1.7), vw, vh);
      const sx = top.x - foot.x, sy = top.y - foot.y, l2 = sx * sx + sy * sy || 1;
      const u = Math.max(0, Math.min(1, ((e.x - foot.x) * sx + (e.y - foot.y) * sy) / l2));
      const d = Math.hypot(e.x - (foot.x + sx * u), e.y - (foot.y + sy * u));
      let score = d < 0.075 * vh ? d : 1e9;
      const mx = (foot.x + top.x) / 2 - bs.x, my = (foot.y + top.y) / 2 - bs.y, gx = e.x - s.x, gy = e.y - s.y;
      const lm = Math.hypot(mx, my), lg = Math.hypot(gx, gy);
      if (lm > 1 && lg > 1) {
        const ang = Math.acos(Math.max(-1, Math.min(1, (mx * gx + my * gy) / (lm * lg))));
        if (ang < 0.2 && lg > 0.3 * lm) score = Math.min(score, ang * 150);
      }
      if (score < bestScore) { bestScore = score; best = m; }
    }
    return best;
  }
  // chute de primeira (escanteio): a bola está no ar, o chute sai na hora
  doVolley(pts) {
    const w = this.w;
    const path = computeShotPath(w.camera, pts, w.vw, w.vh, w.ball.pos, this.stats, { curveMul: (this.cfg.curveMul || 1) * 0.7, noError: this.cfg.noError });
    if (!path) { this.overlay.clear(); return; }
    this.input.enabled = false; this.overlay.fade();
    w.timeScale = 1;
    const header = this.cornerType ? this.cornerType === 'head' : w.ball.pos.y > 1.3;
    this.flags.firstTime = header ? 'head' : 'volley';
    this.shotFrom = w.ball.pos.clone();
    w.kicker.faceYaw = w.kicker.yaw = yawFromDir(path.target.clone().sub(w.kicker.pos));
    w.kicker.volley(header);
    w.pathLine.show(path.pts);
    this.shot = path;
    this.launch(path);
  }
  doPass(mate) {
    const w = this.w;
    this.overlay.fade();
    this.input.enabled = false;
    const from = w.ball.pos.clone(); this.passFrom = from.clone();
    this.defs.forEach((d) => (d.cutTried = false));
    const to = mate.pos.clone().addScaledVector(mate.vel, 0.4).setY(BALL_R);
    const dir = to.clone().sub(from).setY(0).normalize();
    this.passMate = mate; mate.target.copy(to).setY(0);
    this.state = 'touch'; this.t = 0; this.hasBall = false;
    w.kicker.startTouch(w.ball.pos, dir, () => {
      w.ball.followPath(groundPath(from, to, 15, 7)); sfx.touch();
      this.state = 'pass'; this.t = 0;
      // o batedor dispara em direção ao gol para receber de volta
      this.runTarget = this.freeLane(to);
    });
  }
  // troca o boneco controlado: quem recebeu passa a ser o batedor; quem tocou vira companheiro e segue correndo
  swapPlayers(m) {
    const k = this.w.kicker;
    const kp = k.player; k.player = m.player; m.player = kp;
    k.root = k.player.root; m.root = m.player.root; m.root.add(m.ring);
  }
  unswapAll() {
    if (!this.swaps || !this.swaps.length) return;
    for (let i = this.swaps.length - 1; i >= 0; i--) this.swapPlayers(this.swaps[i]);
    this.swaps = [];
  }
  takeControl(m) {
    const w = this.w, k = w.kicker;
    (this.swaps || (this.swaps = [])).push(m);
    this.swapPlayers(m);
    const passerPos = k.pos.clone(), recvPos = m.pos.clone(), recvYaw = m.yaw;
    k.pos.copy(recvPos).setY(0);
    const toGoal = GOAL_C.clone().sub(k.pos).setY(0).normalize();
    k.faceYaw = k.yaw = yawFromDir(toGoal);
    k.state = 'idle'; k.t = 0; k.sync();
    // quem tocou continua a corrida para receber de novo
    m.pos.copy(passerPos).setY(0); m.yaw = recvYaw; m.vel.set(0, 0, 0); m.state = 'support'; m.t = 0;
    m.target.copy(this.runTarget || passerPos); m.sync();
    w.ball.place(k.pos.clone().addScaledVector(fwdOf(k.faceYaw), 0.45).addScaledVector(rightOf(k.faceYaw), 0.32).setY(BALL_R));
    for (const d of this.defs) if (d.state !== 'tackle') d.stun = Math.max(d.stun || 0, 0.9);
    this.tabelas++; this.passMate = null;
    this.ui.pop(this.tabelas > 1 ? `PASSE x${this.tabelas}` : 'DOMINOU');
    sfx.touch();
    this.state = 'aim'; this.t = 0; this.hasBall = true; this.input.enabled = true;
    this.ui.hint(k.player === this.myPlayer ? '' : 'Agora você controla o companheiro: chute, conduza ou toque de volta');
    w.rig.setDribble && w.rig.setDribble(w.ball.pos, toGoal);
  }
  // ponto livre à frente do companheiro, para o batedor passar dele e receber em profundidade
  freeLane(matePos) {
    const g = GOAL_C.clone().sub(matePos).setY(0).normalize(), sideV = new THREE.Vector3(-g.z, 0, g.x);
    let best = null, score = -1e9;
    for (const fwd of [3.2, 4.6]) for (const lat of [-3.2, -1.6, 0, 1.6, 3.2]) {
      const p = matePos.clone().addScaledVector(g, fwd).addScaledVector(sideV, lat).setY(0);
      p.z = Math.max(7, p.z); p.x = THREE.MathUtils.clamp(p.x, -14, 14);
      let near = 99;
      for (const d of this.defs) near = Math.min(near, d.pos.distanceTo(p) * (d.decor ? 1.6 : 1));
      const sc = Math.min(near, 5) - Math.abs(p.x) * 0.06 - p.z * 0.04;
      if (sc > score) { score = sc; best = p; }
    }
    return best;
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
    else if (this.state !== 'touch' && this.state !== 'dribble' && this.state !== 'pass' && this.state !== 'mateBall' && this.state !== 'mateKick' && this.state !== 'throw' && this.state !== 'corner' && this.state !== 'cornerPick' && this.state !== 'volley' && w.ball.mode !== 'held') {
      if (w.ball.mode !== 'rest') w.ball.step(dt);
    }
    if (w.keeper.caught) w.keeper.holdBall(w.ball);
    w.trail.update(w.ball.pos, w.camera, this.state === 'flight' && w.ball.mode !== 'held');
    if (this.state === 'aim' && a.kind !== 'jogada') w.rig.setAim(w.ball.pos, this.dir);
    if (this.state === 'aim' && this.rebounds && this.t > 2.2 * (this.reboundSlow ? 0.55 : 1)) {
      // demorou: o goleiro se recuperou
      w.timeScale = 1; this.reboundSlow = false; this.input.enabled = false; this.overlay.clear(); this.input.cancel && this.input.cancel();
      this.flags.saved = true; return this.endAttempt('defesa');
    }
    if (this.state === 'aim' || this.state === 'dribble' || this.state === 'touch' || this.state === 'corner' || this.state === 'throw' || this.state === 'mateBall') w.keeper.track(w.ball.pos, dt);
    if (this.state === 'result') this.updateResult(dt);
  }
  updateJogada(dt) {
    const w = this.w;
    const active = this.state === 'aim' || this.state === 'touch' || this.state === 'dribble' || this.state === 'runup' || this.state === 'pass' || this.state === 'mateBall' || this.state === 'mateKick';
    // só o zagueiro mais perto da bola aperta; os outros seguram posição
    let presser = null, best = 1e9;
    for (const d of this.defs) { d.hold = true; if (d.decor || d.stun > 0 || d.state === 'down' || d.state === 'tackle') continue; const dd = d.pos.distanceToSquared(w.ball.pos); if (dd < best) { best = dd; presser = d; } }
    if (presser) presser.hold = false;
    for (const d of this.defs) if (d.state === 'tackle' || d.state === 'down') d.hold = false;
    for (const d of this.defs) d.update(dt, w.ball, active);
    const live = this.state === 'aim' || this.state === 'touch' || this.state === 'dribble' || this.state === 'pass' || this.state === 'mateBall';
    for (const m of this.mates) {
      if (live && !(m === this.passMate && (this.state === 'pass' || this.state === 'touch' || this.state === 'mateBall' || this.state === 'mateKick'))) m.support(w.ball.pos, m.side, this.defs);
      else if (!live) m.target.copy(m.pos);
      m.update(dt, w.ball.pos);
    }
    if (this.state === 'throw') {
      const m = this.mates[0];
      if (!this.thrown) w.ball.place(m.hands());
      if (!this.thrown && this.t > 1.1) {
        this.thrown = true; m.throwNow();
        const to = w.kicker.pos.clone().addScaledVector(m.pos.clone().sub(w.kicker.pos).setY(0).normalize(), 0.9).setY(BALL_R);
        w.ball.followPath(loftPath(m.hands(), to, 1.2, 0, 11, 4)); sfx.touch();
        this.state = 'dribble'; this.t = 0; this.input.enabled = false;
        w.rig.setDribble(w.ball.pos, this.dir);
      }
      return;
    }
    if (this.state === 'cornerPick') return;
    if (this.state === 'corner' || this.state === 'volley') {
      const m = this.mates[0], k = w.kicker;
      if (this.state === 'corner' && !this.crossed && this.t > 1.4) {
        this.crossed = true;
        const toBall = w.ball.pos.clone().sub(k.pos).setY(0).normalize();
        const h = this.cornerType === 'head' ? 1.72 + Math.random() * 0.2 : 0.55 + Math.random() * 0.35;
        this.hitPoint = k.pos.clone().addScaledVector(toBall, 0.55).setY(h);
        m.touch(this.hitPoint.clone().sub(m.pos));
        const sx = Math.sign(this.attempt.from[0]);
        w.ball.followPath(loftPath(w.ball.pos.clone(), this.hitPoint, 3.6 + Math.random() * 1.5, sx * (1 + Math.random() * 1.5), 21, 15));
        sfx.kick(0.45);
      }
      if (this.crossed) {
        for (let s = 0; s < 3; s++) w.ball.step(dt / 3);
        const d = w.ball.pos.distanceTo(this.hitPoint);
        if (this.state === 'corner' && d < 5.5) {
          // câmera lenta: hora de chutar de primeira
          this.state = 'volley'; this.t = 0;
          w.timeScale = 0.28; this.input.enabled = true;
          const toGoal = GOAL_C.clone().sub(k.pos).setY(0).normalize();
          k.faceYaw = k.yaw = yawFromDir(toGoal); k.sync();
          const sx = Math.sign(this.attempt.from[0]);
          w.rig.frame(new THREE.Vector3(k.pos.x * 0.5 - sx * 1.5, 6.2, k.pos.z + 12.5), new THREE.Vector3(k.pos.x * 0.5, 1.0, 1.5), true);
          this.ui.pop(this.cornerType === 'head' ? 'CABECEIA!' : 'CHUTA!'); this.ui.hint(this.cornerType === 'head' ? 'Arraste até o gol: cabeceio!' : 'Arraste até o gol: chute de primeira!');
          sfx.ooh && sfx.crowd && sfx.crowd(0.9);
        }
        if (this.state === 'volley' && w.ball.mode === 'free' && this.t > 0.4) {
          w.timeScale = 1; this.input.enabled = false; this.overlay.clear(); this.input.cancel();
          return this.endAttempt('perdeu');
        }
      }
      return;
    }
    if (this.state === 'mateKick') {
      w.kicker.runTo(this.runTarget, 7.8, dt);
      if (this.t > 0.16) { this.passMate = null; this.launch(this.mateKickPath); }
      return;
    }
    if (this.state === 'pass') {
      for (let s = 0; s < 3; s++) w.ball.step(dt / 3);
      w.kicker.runTo(this.runTarget, 7.4, dt); w.kicker.state = 'chase';
      for (const def of this.defs) {
        if (def.cutTried || def.decor) continue;
        const far = w.ball.pos.distanceTo(this.passFrom) > 1.6;
        if (far && def.pos.distanceTo(w.ball.pos.clone().setY(0)) < 0.65 && w.ball.pos.y < 0.6 && (def.cutTried = true) && Math.random() < 0.35 + 0.45 * def.skill) { w.ball.mode = 'free'; w.ball.vel.set((Math.random() - 0.5) * 6, 1, 5); sfx.touch(); return this.endAttempt('interceptado'); }
      }
      const m = this.passMate;
      if (m.pos.distanceTo(w.ball.pos.clone().setY(0)) < 1.0 || (w.ball.mode !== 'path' && this.t > 2.2)) {
        // o companheiro domina e vira o jogador controlado: chuta, conduz ou toca para outro (inclusive de volta)
        return this.takeControl(m);
      }
      if (Math.abs(w.ball.pos.x) > 34 || w.ball.pos.z < 0) return this.endAttempt('fora');
    }
    if (this.state === 'mateBall') {
      const m = this.passMate, k = w.kicker;
      const g = GOAL_C.clone().sub(m.pos).setY(0).normalize();
      m.target.copy(m.pos).addScaledVector(g, 1.3);
      w.ball.place(m.pos.clone().addScaledVector(fwdOf(m.yaw), 0.5).setY(BALL_R));
      this.laneT += dt;
      if (this.laneT > 0.5) { this.laneT = 0; this.runTarget.lerp(this.freeLane(m.pos), 0.5); }
      const dRun = k.runTo(this.runTarget, 7.8, dt);
      if (dRun > 0.3) k.state = 'chase'; else if (k.state === 'chase') { k.state = 'idle'; }
      // livre = nenhum zagueiro de verdade perto de você, e você já passou do companheiro
      const free = this.defs.every((d) => d.decor || d.stun > 0 || d.state === 'down' || d.pos.distanceTo(k.pos) > 2.8);
      const passed = k.pos.distanceTo(GOAL_C) < m.pos.distanceTo(GOAL_C) - 0.8;
      if ((free && passed && this.t > 0.9) || this.t > 3.0) {
        // devolve em profundidade, na frente da corrida
        const run = this.runTarget.clone().sub(k.pos).setY(0);
        const ahead = run.length() > 0.5 ? run.normalize() : GOAL_C.clone().sub(k.pos).setY(0).normalize();
        const tgt = k.pos.clone().addScaledVector(ahead, 2.2).setY(BALL_R);
        if (tgt.z < 6.5) tgt.z = 6.5;
        m.touch(tgt.clone().sub(m.pos));
        w.ball.place(w.ball.pos);
        w.ball.followPath(groundPath(w.ball.pos.clone(), tgt, 15, 5)); sfx.touch();
        this.tabelas++; this.passMate = null;
        // a tabela deixa os zagueiros para trás por um instante
        for (const d of this.defs) if (d.state !== 'tackle') d.stun = 2.0;
        this.ui.pop(this.tabelas > 1 ? `TABELA x${this.tabelas}` : 'TABELA');
        this.input.enabled = false; this.input.cancel && this.input.cancel(); this.overlay.clear(); this.ui.hint('');
        this.state = 'dribble'; this.t = 0;
      }
    }
    if (this.state === 'aim' || this.state === 'touch' || this.state === 'dribble' || this.state === 'pass' || this.state === 'mateBall') {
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
        this.state = 'aim'; this.t = 0; this.hasBall = true; this.input.enabled = true; sfx.touch();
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
      // zagueiro chega na bola dominada (com um respiro logo depois de dominar)
      if (this.t > 1.1) for (const def of this.defs) {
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
    // passos pequenos (no máx. ~10 cm) para a bola rápida não atravessar luvas, trave ou zagueiros
    const sp = Math.max(b.vel.length(), (this.shot && this.shot.v0) || 0);
    const steps = Math.min(20, Math.max(6, Math.ceil(sp * dt / 0.1))), h = dt / steps;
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
      if (this.defs && this.defs.length && b.mode !== 'held' && !this.flags.defBlock && this.shotFrom && b.pos.distanceTo(this.shotFrom) > 1.1) {
        const d = this.defs.find((x) => x.hitBall(b));
        if (d) {
          // bola no zagueiro: desvia
          this.flags.blocked = true; this.flags.defBlock = true;
          const v = b.vel.length();
          b.mode = 'free';
          b.vel.set((b.pos.x - d.pos.x) * 4 + (Math.random() - 0.5) * 6, 1.5 + Math.random() * 3, Math.max(2, v * 0.25));
          b.pos.z = d.pos.z + 0.55;
          sfx.touch(); w.rig.shake = 0.4; this.buzz(25);
          this.ui.pop(['BLOQUEOU!', 'NO ZAGUEIRO!', 'TRAVOU O CHUTE!'][Math.floor(Math.random() * 3)]);
        }
      }
      const ek = w.keeper.collide(b);
      if (ek) { this.flags.saved = true; this.flags.saveType = ek.type; sfx.touch(); w.rig.shake = 0.6; this.buzz(35); this.ui.pop(ek.type === 'catch' ? 'QUE DEFESA!' : ['ESPALMOU!', 'NA PONTA DOS DEDOS!', 'SALVOU!'][Math.floor(Math.random() * 3)]); if (ek.type === 'catch') { this.toResultLater(0.9); } }
      const evs = w.stadium.goal.collide(b, BALL_R);
      for (const e of evs) {
        if (e.type === 'post' || e.type === 'bar') { sfx.post(); this.flags.post = true; w.rig.shake = 0.8; this.buzz(45); }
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
    // rebote: o goleiro espalmou e a bola ficou viva perto da área
    if (this.flags.saveType === 'parry' && !this.flags.goal && this.resultTimer == null && (this.rebounds || 0) < 2) {
      const far = b.pos.z < -0.3 || Math.abs(b.pos.x) > 30 || Math.hypot(b.pos.x, b.pos.z) > 24;
      if (!far) {
        const k = w.kicker;
        k.runTo(b.pos, 8.2, dt); k.state = 'chase';
        const sp = b.vel.length();
        if (b.mode === 'free' && sp < 7.5 && b.pos.y < 0.45 && k.pos.distanceTo(tmpG.copy(b.pos).setY(0)) < 1.0) return this.startRebound();
        if (this.t > 5) this.toResultLater(0.1);
        return this.tickResultTimer(dt);
      }
    }
    // fim do lance
    const out = b.pos.z < -3.2 || Math.abs(b.pos.x) > 38 || b.pos.z > 70;
    const stopped = b.mode === 'free' && b.vel.length() < 0.4 && b.pos.y < 0.2;
    if (!this.flags.goal && !this.resultTimer && (out || stopped || this.t > 5.5)) this.toResultLater(out ? 0.25 : 0.1);
    if (!this.flags.goal && b.mode === 'free' && b.pos.z < -0.5 && !this.resultTimer) this.toResultLater(0.6);
    this.tickResultTimer(dt);
  }
  tickResultTimer(dt) {
    if (this.resultTimer !== undefined && this.resultTimer !== null) {
      this.resultTimer -= dt;
      if (this.resultTimer <= 0) { this.resultTimer = null; this.endAttempt(this.outcome()); }
    }
  }
  // a bola sobrou: domina e chuta de novo
  startRebound() {
    const w = this.w, k = w.kicker, b = w.ball;
    this.rebounds = (this.rebounds || 0) + 1;
    const toGoal = GOAL_C.clone().sub(k.pos).setY(0).normalize();
    k.faceYaw = k.yaw = yawFromDir(toGoal); k.state = 'idle'; k.sync();
    b.place(k.pos.clone().addScaledVector(toGoal, 0.45).addScaledVector(rightOf(k.faceYaw), 0.3).setY(BALL_R));
    this.dir = toGoal;
    this.flags = { rebound: true }; this.netSound = false; this.resultTimer = null;
    w.wall.active = false;
    this.state = 'aim'; this.t = 0; this.hasBall = true; this.input.enabled = true;
    w.timeScale = 0.55; this.reboundSlow = true;
    if (this.dribbleTime !== undefined) this.dribbleTime = Math.min(this.dribbleTime, Math.max(0, (this.attempt.time || 14) - 4));
    if (this.attempt.kind === 'jogada') w.rig.setDribble(b.pos, toGoal); else w.rig.setAim(b.pos, toGoal);
    this.ui.pop('REBOTE!'); this.ui.hint('Rebote! Chute de novo');
    sfx.touch(); this.buzz(20);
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
  buzz(ms) { this.cfg.vibrate && this.cfg.vibrate(ms); }
  onGoal() {
    const w = this.w;
    const c = this.flags.cross || { x: 0, y: 1 };
    const big = (Math.abs(c.x) > 2.75 && c.y > 1.6) || this.flags.curve > 3 || this.flags.firstTime || this.tabelas;
    const phrases = big ? ['GOLAÇO!', 'QUE PINTURA!', 'OBRA-PRIMA!', 'INDEFENSÁVEL!'] : ['GOOOL!', 'É GOL!', 'BALANÇOU A REDE!'];
    this.ui.pop(phrases[Math.floor(Math.random() * phrases.length)]);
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
    if (f.defBlock) return 'bloqueado';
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
      if (this.flags.rebound) { pts += 60; bonus.push(['NO REBOTE', 60]); }
      if (this.flags.firstTime === 'head') { pts += 100; bonus.push(['DE CABEÇA', 100]); }
      else if (this.flags.firstTime === 'volley') { pts += 90; bonus.push(['DE PRIMEIRA', 90]); }
      if (this.attempt.kind === 'jogada' && !this.flags.firstTime) {
        if (this.flags.mateShot) { pts += 60; bonus.push(['GOL DO COMPANHEIRO', 60]); }
        if (this.tabelas) { const v = 70 * this.tabelas; pts += v; bonus.push([this.tabelas > 1 ? `TABELA x${this.tabelas}` : 'TABELA', v]); }
        const passed = (this.defsAhead || []).filter((d) => d.pos.z > (this.shotFrom ? this.shotFrom.z : 99) + 0.3).length;
        if (passed) { pts += 45 * passed; bonus.push([passed > 1 ? `DRIBLOU ${passed}` : 'DRIBLE', 45 * passed]); }
        if (!this.tabelas && !passed) { pts += 40; bonus.push(['JOGADA', 40]); }
      }
      const mult = this.combo >= 4 ? 2 : this.combo === 3 ? 1.5 : this.combo === 2 ? 1.2 : 1;
      if (mult > 1) { bonus.push([`SEQUÊNCIA x${mult}`, 0]); pts = Math.round(pts * mult); }
      w.kicker.celebrate(0);
      w.rig.goalView(w.kicker.pos);
      // o jogador escolhe a comemoração
      this.celebrating = true;
      this.ui.celebrationPicker(this.cfg.celebration, (kind) => {
        if (this.dead) return;
        w.kicker.celebrate(kind);
        w.rig.goalView(w.kicker.pos);
        this.cfg.celebration = kind; this.cfg.onCelebration && this.cfg.onCelebration(kind);
        this.resultDur = Math.max(this.resultDur, this.t + 3.0);
        this.celebrating = false;
      });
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
    this.resultDur = outcome === 'gol' ? 3.2 : 2.2;
  }
  updateResult(dt) {
    if (this.t > this.resultDur && !this.waitingExternal && !this.celebrating) {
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
