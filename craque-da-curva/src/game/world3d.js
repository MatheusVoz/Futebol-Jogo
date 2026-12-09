// Mundo 3D: renderizador, cena, estádio, bola, atores e laço de animação.
import * as THREE from 'three';
import { createRenderer, makeEnvironment } from '../engine/renderer.js';
import { Stadium } from '../world/stadium.js';
import { Sideline } from '../world/sideline.js';
import { photoEnvironment } from '../world/backdrop.js';
import { Ball } from '../world/ball.js';
import { Kicker, Keeper, Wall, Defender, Mate } from './actors.js';
import { CameraRig } from './camera.js';
import { PathLine, BallTrail, Confetti, Targets } from './fx.js';
import { loadCharacterAssets, CHAR_CFG, setPlayerBlobs } from '../chars/player.js';
import * as Poses from '../chars/poses.js';

export class World3D {
  constructor(canvas, { quality = 'alta' } = {}) {
    this.quality = quality;
    this.Poses = Poses;   // usado pelas ferramentas (ícone)
    this.renderer = createRenderer(canvas, { quality });
    CHAR_CFG.kickerLod = 0;
    CHAR_CFG.hairShadow = quality === 'alta';
    setPlayerBlobs(quality !== 'alta');
    // resolução adaptativa: se o aparelho não segurar ~40 fps, reduz a densidade de pixels
    this.prMax = this.renderer.getPixelRatio(); this.perf = { n: 0, acc: 0, cool: 1 };
    this.scene = new THREE.Scene();
    this.scene.environment = makeEnvironment(this.renderer);
    this.scene.environmentIntensity = 0.35;
    // reflexos do estádio real (foto) assim que a textura carregar
    if (quality !== 'baixa') photoEnvironment(this.renderer, (env) => { const old = this.scene.environment; this.scene.environment = env; this.scene.environmentIntensity = 0.55; old && old.dispose(); });
    this.camera = new THREE.PerspectiveCamera(52, 1, 0.1, 400);
    this.rig = new CameraRig(this.camera);
    loadCharacterAssets();
    this.stadium = new Stadium(this.scene, { quality });
    this.sideline = new Sideline(this.scene, quality);
    this.ball = new Ball('classica');
    this.scene.add(this.ball.mesh, this.ball.blob);
    this.pathLine = new PathLine(this.scene);
    this.trail = new BallTrail(this.scene);
    this.confetti = new Confetti(this.scene, quality === 'baixa' ? 150 : 350);
    this.targets = new Targets(this.scene);
    this.kicker = null; this.keeper = null; this.wall = null; this.defenders = []; this.mates = [];
    this.updaters = new Set();
    this.clock = new THREE.Clock();
    this.running = false;
    this.timeScale = 1;
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }
  // cria (uma vez) os atores; depois só troca a aparência
  ensureActors(myLook, keeperLook, wallLooks, defLooks, mateLooks = []) {
    if (!this.kicker) { this.kicker = new Kicker(myLook); this.scene.add(this.kicker.root); } else this.kicker.player.setLook(myLook);
    if (!this.keeper) { this.keeper = new Keeper(keeperLook); this.scene.add(this.keeper.root); } else this.keeper.player.setLook(keeperLook);
    if (!this.wall) { this.wall = new Wall(wallLooks); this.wall.roots.forEach((r) => this.scene.add(r)); }
    else this.wall.players.forEach((p, i) => p.setLook(wallLooks[i % wallLooks.length]));
    while (this.defenders.length < defLooks.length) { const d = new Defender(defLooks[this.defenders.length]); this.defenders.push(d); this.scene.add(d.root); }
    this.defenders.forEach((d, i) => d.player.setLook(defLooks[i % defLooks.length]));
    while (this.mates.length < mateLooks.length) { const m = new Mate(mateLooks[this.mates.length]); this.mates.push(m); this.scene.add(m.root); }
    this.mates.forEach((m, i) => mateLooks.length && m.player.setLook(mateLooks[i % mateLooks.length]));
  }
  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    // retrato: FOV vertical ajustado para manter a mesma abertura horizontal em telas mais finas
    const asp = w / h;
    this.camera.fov = asp < 1 ? (2 * Math.atan(Math.max(0.4663, 0.255 / asp)) * 180) / Math.PI : 40;
    this.camera.updateProjectionMatrix();
    this.vw = w; this.vh = h;
  }
  start() {
    if (this.running) return;
    this.running = true; this.clock.start();
    const loop = () => {
      if (!this.running) return;
      requestAnimationFrame(loop);
      const real = this.clock.getDelta();
      this.adapt(real);
      // passo de tempo suavizado: o intervalo entre quadros oscila no celular e isso aparece como
      // "tremidinha" no movimento; a média curta deixa a animação lisa sem atrasar o jogo
      const r = Math.min(0.05, real);
      this.sdt = this.sdt ? this.sdt + (r - this.sdt) * (Math.abs(r - this.sdt) > 0.02 ? 0.6 : 0.25) : r;
      const raw = this.sdt;
      const dt = this.paused ? 0 : raw * this.timeScale;
      this.frame(dt);
    };
    loop();
  }
  stop() { this.running = false; }
  adapt(real) {
    const P = this.perf;
    if (this.hidden || document.hidden || real > 0.5) return;
    P.n++; P.acc += real;
    if (P.acc < 1.5) return;
    const avg = P.acc / P.n; P.n = 0; P.acc = 0;
    if (P.cool > 0) { P.cool--; return; }
    const pr = this.renderer.getPixelRatio();
    if (avg > 1 / 52 && pr > 0.6) { this.renderer.setPixelRatio(Math.max(0.6, pr - 0.15)); this.resize(); P.cool = 1; }
    else if (avg > 1 / 52 && this.renderer.shadowMap.enabled) {
      // ainda lento: desliga as sombras de verdade e usa os discos
      this.renderer.shadowMap.enabled = false; this.stadium.sun.castShadow = false; setPlayerBlobs(true);
      this.scene.traverse((o) => { if (o.material) [].concat(o.material).forEach((m) => (m.needsUpdate = true)); });
      P.cool = 2;
    }
    else if (avg > 1 / 32 && pr <= 0.6 && !this.slowReported) { this.slowReported = true; this.onSlow && this.onSlow(); }
    else if (avg < 1 / 59 && pr < this.prMax) { this.renderer.setPixelRatio(Math.min(this.prMax, pr + 0.1)); this.resize(); P.cool = 4; }
  }
  frame(dt) {
    for (const u of this.updaters) u(dt);
    if (this.hidden) return;   // tela de menu opaca por cima: não precisa desenhar o estádio
    this.stadium.update(dt);
    this.pathLine.update(dt);
    this.confetti.update(dt);
    this.targets.update(this.stadium.time);
    this.rig.update(dt);
    this.stadium.focus(this.ball.pos.z < 60 ? this.ball.pos : this.camera.position);
    this.renderer.render(this.scene, this.camera);
  }
  // cena de vitrine (menus): seu jogador fazendo embaixadinhas/pose perto da grande área
  showcase(look) {
    this.clearActors();
    if (!this.kicker) { this.kicker = new Kicker(look); this.scene.add(this.kicker.root); } else this.kicker.player.setLook(look);
    this.kicker.root.visible = true;
    this.kicker.pos.set(0, 0, 18); this.kicker.faceYaw = 0.35; this.kicker.state = 'idle'; this.kicker.sync();
    this.ball.place(new THREE.Vector3(0.45, 0.11, 18.5));
    this.rig.orbit(new THREE.Vector3(0, 0, 18), 3.4, 1.1);
    this.showcaseOn = true;
  }
  // compila todos os shaders de uma vez (evita engasgos na primeira vez que algo aparece)
  warmup() {
    const hidden = [];
    this.scene.traverse((o) => { if (!o.visible) { hidden.push(o); o.visible = true; } });
    try { this.renderer.compile(this.scene, this.camera); } catch (_) { /* ignore */ }
    hidden.forEach((o) => (o.visible = false));
  }
  clearActors() {
    this.showcaseOn = false;
    if (this.keeper) this.keeper.root.visible = false;
    if (this.wall) this.wall.roots.forEach((r) => (r.visible = false));
    this.defenders.forEach((d) => (d.root.visible = false));
    this.mates.forEach((m) => (m.root.visible = false));
    this.targets.clear(); this.pathLine.clear(); this.trail.reset();
  }
}
