// =============================================================================
// runtime/runtime.js — O motor que roda os jogos (prévia no editor e jogo exportado).
//
//   const rt = new Runtime(canvas, project, { preview:true, onExit })
//   await rt.init(); rt.start();  ...  rt.stop();
//
// Ordem de cada quadro: entrada -> comportamentos -> eventos (blocos) -> esperas
// -> animações/tweens/partículas -> câmera -> remoção -> desenho.
// Seleção de instâncias estilo Construct: condições filtram ("escolhem") as
// instâncias e as ações valem para as escolhidas.
// =============================================================================
import { CONDS, ACTS, BEHAVIORS, behaviorDefaults } from './catalog.js';
import './cat_system.js';
import './cat_object.js';
import './behaviors.js';
import './cat_extra.js';
import './cat_time.js';
import { tickPowers } from './cat_power.js';
import { compile, fmt } from '../core/expr.js';
import { Input } from './input.js';
import { audio } from './audio.js';
import { applyKey } from './chroma.js';
import { glKey } from './glkey.js';
import { Particles } from './particles.js';
import { drawKind, drawBackground } from './render.js';
import { drawPixelText, setSmoothText } from './pixelfont.js';
import { Ease, loadImage, clamp } from '../core/util.js';
import { SONGS } from '../assets/sounds.js';
import { enterLook, motionAt } from './motion.js';

let INST_UID = 0;

export class Instance {
  constructor(rt, obj, d) {
    this.uid = ++INST_UID;
    this.rt = rt;
    this.obj = obj;
    this.type = obj.id;
    this.x = d.x; this.y = d.y;
    this.w = d.w ?? obj.w; this.h = d.h ?? obj.h;
    this.angle = d.angle || 0;
    this.opacity = d.opacity ?? 1;
    this.visible = d.visible !== false && !obj.props.hidden;
    this.flip = !!d.flip;
    this.layer = d.layer || 'principal';
    this.z = rt.zCounter++;
    this.prevX = this.x; this.prevY = this.y;
    this.dead = false;
    this.created = true;
    this.blinkT = 0;
    this.tint = d.tint || null;
    // animação
    const im = obj.image ? rt.images[obj.image] : null;
    this.anims = im ? im.anims : null;
    this.anim = this.anims ? (obj.props.anim && this.anims.find((a) => a.name === obj.props.anim) ? obj.props.anim : this.anims[0]?.name) : null;
    this.frame = 0; this.animT = 0; this.animSpeed = 1; this.animPaused = false; this.animEnded = false;
    // vídeo: cada animação pode ter o seu (a.vid); o da imagem vale para a primeira
    this.im = im; this.video = null; this.videoShare = null; this.videoSrc = null; this.prevShare = null;
    this._syncVideo();
    // variáveis de instância (chave minúscula)
    this.vars = {};
    for (const v of obj.vars) this.vars[v.name.toLowerCase()] = v.value;
    if (d.vars) for (const [k, v] of Object.entries(d.vars)) this.vars[k.toLowerCase()] = v;
    // texto / controles
    this.text = d.text ?? obj.props.text ?? '';
    this.pressed = false; this.pressedPrev = false; this.pointerId = null;
    this.knobX = 0; this.knobY = 0;
    this.homeX = this.x; this.homeY = this.y;
    // comportamentos
    this.behs = obj.behaviors.map((b) => ({ type: b.type, enabled: b.enabled !== false, params: { ...behaviorDefaults(b.type), ...b.params } }));
    // efeito de início e animação de movimento
    const en = obj.props.enter;
    this.enter = en && en.type && en.type !== 'none' ? { type: en.type, dur: Math.max(0.1, +en.dur || 0.6), t: -Math.max(0, +en.delay || 0) } : null;
    // movimento por keyframes: o da cena (desta instância) ou, nas cópias criadas, o do objeto
    const okM = (m) => m && m.keys && m.keys.length > 1 && m.on !== false;
    this.motion = okM(d.motion) ? d.motion : okM(obj.motion) ? obj.motion : null;
    this.mCopy = !!this.motion && !okM(d.motion);
    this.motionT = 0; this.mLast = null;
  }

  get isHud() { return this.rt.layerById[this.layer]?.hud; }
  animDef() { return this.anims ? this.anims.find((a) => a.name === this.anim) || this.anims[0] : null; }
  /** Vídeo da animação atual (entrada de imagem com .video) ou null. */
  videoEntry() {
    const im = this.im;
    if (!im) return null;
    const a = this.animDef();
    if (a && a.vid) { const e = this.rt.images[a.vid]; return e && e.video ? e : null; }
    return im.video && (!a || a === this.anims[0]) ? im : null;
  }
  /** Troca o vídeo quando a animação muda (o anterior fica na tela até o novo ter imagem: sem piscar). */
  _syncVideo(restart = false) {
    const e = this.videoEntry();
    const src = e ? e.video : null;
    if (src === this.videoSrc) { if (restart && this.videoShare) this.rt.restartVideo(this.videoShare); return; }
    if (this.prevShare) { this.rt.releaseShare(this, this.prevShare); this.prevShare = null; }
    const old = this.videoShare;
    if (old) {
      if (src) { old.insts.delete(this); (old.keep || (old.keep = new Set())).add(this); this.prevShare = old; }
      else this.rt.releaseShare(this, old);
    }
    this.videoShare = null; this.video = null; this.videoSrc = src;
    if (e) this.video = this.rt.makeVideo(this, e);
  }
  frameImage() {
    const sh = this.videoShare;
    if (sh) {
      const img = this.rt.videoImage(sh);
      if (img) { if (this.prevShare) { this.rt.releaseShare(this, this.prevShare); this.prevShare = null; } return img; }
    }
    if (this.prevShare) { const img = this.rt.videoImage(this.prevShare); if (img) return img; }
    if (sh) return null; // vídeo ainda carregando: não mostra nada, para começar do início
    const a = this.animDef();
    if (!a || !a.frames.length) return null;
    return a.frames[Math.min(this.frame, a.frames.length - 1)];
  }
  /** Caixa de colisão (sem rotação). */
  box() {
    const c = this.obj.collision;
    const aw = Math.abs(this.w), ah = Math.abs(this.h);
    let ox = c.x * aw;
    const bw = c.w * aw, bh = c.h * ah;
    if (this.flip) ox = aw - ox - bw;
    return { l: this.x - aw / 2 + ox, t: this.y - ah / 2 + c.y * ah, w: bw, h: bh };
  }
  setAnim(name, restart = false) {
    if (!this.anims) return;
    if (this.anim === name && !restart) return;
    if (!this.anims.find((a) => a.name === name)) return;
    this.anim = name; this.frame = 0; this.animT = 0; this.animEnded = false;
    this._syncVideo(restart);
  }
  hasAnim(name) { return !!this.anims && this.anims.some((a) => a.name === name); }
}

/**
 * Vídeo pronto para tocar: data: (editor) ou arquivo do APK (media/...) vira blob:,
 * lido em segundo plano pelo navegador (sem travar a tela).
 */
async function videoURL(src) {
  if (!src || src.startsWith('blob:') || typeof fetch === 'undefined') return src;
  try {
    const r = await fetch(src);
    let b = await r.blob();
    if (!b.type || b.type === 'application/octet-stream') {
      const ext = (src.match(/\.([a-z0-9]+)$/i) || [])[1] || 'mp4';
      b = new Blob([b], { type: ext === 'webm' ? 'video/webm' : 'video/mp4' });
    }
    return URL.createObjectURL(b);
  } catch (e) { return src; }
}

/** Acessor de parâmetros de um bloco (avalia fórmulas com a instância atual). */
class Params {
  constructor(rt) { this.rt = rt; }
  set(node, inst, ctx) { this.p = node.params || {}; this.inst = inst; this.ctx = ctx; return this; }
  raw(id) { return this.p[id]; }
  n(id) {
    const v = this.p[id];
    if (typeof v === 'number') return v;
    const r = this.rt.eval(v, this.inst, this.ctx);
    return typeof r === 'number' ? r : Number(r) || 0;
  }
  v(id) { const v = this.p[id]; return typeof v === 'number' ? v : this.rt.eval(v, this.inst, this.ctx); }
  s(id) { return this.rt.interp(this.p[id], this.inst, this.ctx); }
  b(id) { const v = this.p[id]; return v === true || v === 'true' || v === 1 || v === '1'; }
}

export class Runtime {
  constructor(canvas, project, opts = {}) {
    this.canvas = canvas;
    this.g = canvas.getContext('2d');
    this.project = project;
    this.opts = opts;
    this.set = project.settings;
    setSmoothText(project.settings.artStyle === 'smooth' || project.settings.artStyle === 'desenho');
    this.images = {};
    this.videos = new Map(); this.videoShare = new Map();
    this.instances = [];
    this.byType = new Map();
    this.objByName = new Map(Object.values(project.objects).map((o) => [o.name.toLowerCase(), o]));
    this.vars = {};
    this.varNames = {};
    this.persist = new Set();
    this.storageKey = `forja:${project.id}:`;
    this.audio = audio;
    this.particles = new Particles();
    this.tweens = [];
    this.waits = [];
    this.countdown = null; this.cdEnded = false;
    this.timers = new Map(); this.timerEnded = new Set(); this.timerEndNow = new Set();
    this.condMem = new Map();
    this.collMem = new Map();
    this.zCounter = 0;
    this.time = 0; this.totalTime = 0; this.dt = 0; this.frame = 0;
    this.timeScale = 1;
    this.cam = { x: 0, y: 0, zoom: 1, targetZoom: 1, shake: 0, shakeT: 0, follow: null, smooth: 0.15, offX: 0, offY: 0 };
    this.flash = null;
    this.msg = null;
    this.msgQueue = [];
    this.closedTags = new Set();
    this.closedNow = null;
    this.fnCall = null;
    this.fnDepth = 0;
    this.lastReturn = 0;
    this.dark = { amount: 0, color: '#05060f' };
    this.darkTween = null;
    this.trans = null;
    this.pendingScene = null;
    this.running = false;
    this.errors = [];
    this._P = [];
    this._pDepth = 0;
    this.exprCtx = this._makeExprCtx();
    this.view = { scale: 1, visW: project.settings.width, visH: project.settings.height, ox: 0, oy: 0 };
    this.showTouch = this._decideTouch();
    this.loopIndex = 0;
  }

  _decideTouch() {
    const mode = this.set.touch || 'auto';
    if (mode === 'always') return true;
    if (mode === 'never') return false;
    if (this.opts.forceTouch) return true;
    return typeof window !== 'undefined' && ('ontouchstart' in window || (navigator.maxTouchPoints || 0) > 0);
  }

  /** Anda a animação de movimento (soma a diferença, então eventos e comportamentos continuam valendo). */
  _stepMotion(inst, dt) {
    inst.motionT += dt;
    const m = motionAt(inst.motion, inst.motionT);
    const L = inst.mLast || { x: 0, y: 0, a: 0, s: 1, o: 1 };
    const fx = inst.mCopy && inst.flip ? -1 : 1; // cópia virada para o outro lado: caminho espelhado
    inst.x += (m.x - L.x) * fx; inst.y += m.y - L.y;
    inst.angle += m.a - L.a;
    const ks = Math.max(0.001, m.s) / Math.max(0.001, L.s);
    inst.w *= ks; inst.h *= ks;
    if (L.o > 0.001) inst.opacity = clamp(inst.opacity * (m.o / L.o), 0, 1);
    else inst.opacity = clamp(m.o, 0, 1);
    inst.mLast = m;
  }

  /** Posição no mundo de um ponto (pivô) do objeto; sem nome ou não achado = centro. */
  pointOf(inst, name) {
    const pts = inst.obj.points || [];
    const key = String(name || '').toLowerCase();
    const p = key ? pts.find((q) => q.id === name || String(q.name).toLowerCase() === key) : null;
    if (!p) return { x: inst.x, y: inst.y };
    let lx = p.x * inst.w, ly = p.y * inst.h;
    if (inst.flip) lx = -lx;
    const a = (inst.angle * Math.PI) / 180;
    if (a) { const c = Math.cos(a), s2 = Math.sin(a); const rx = lx * c - ly * s2, ry = lx * s2 + ly * c; lx = rx; ly = ry; }
    return { x: inst.x + lx, y: inst.y + ly };
  }

  // ------------------------------------------------------------ dedo
  /** Solta o que está no dedo: no meio de `target`, onde está, ou cancela. */
  dropHeld(target, cancel = false) {
    const h = this.held;
    this.held = null;
    if (!h || h.dead) return;
    h.held = false; h.heldAxis = null;
    if (cancel) {
      if (h.heldCopy) this.destroy(h);
      else if (h.heldFrom) { h.x = h.heldFrom.x; h.y = h.heldFrom.y; }
      return;
    }
    if (target) { h.x = target.x; h.y = target.y; h.z = this.zCounter++; }
    h.homeX = h.x; h.homeY = h.y;
    this.placedNow = { inst: h, frame: this.frame };
  }

  // ------------------------------------------------------------ vídeos
  /**
   * Vídeo de uma instância (toca mudo; o fim segue a escolha: repetir, parar ou sumir).
   * Objetos do mesmo vídeo criados no mesmo quadro dividem um só vídeo (mais leve no celular).
   */
  makeVideo(inst, im) {
    if (typeof document === 'undefined' || !im.video) return null;
    const key = im.video + '|' + this.frame;
    let sh = this.videoShare.get(key);
    if (!sh) {
      const v = document.createElement('video');
      v.muted = true; v.defaultMuted = true; v.playsInline = true; v.preload = 'auto';
      v.setAttribute('muted', ''); v.setAttribute('playsinline', '');
      v.loop = im.end === 'loop';
      const withSound = im.sound && !audio.muted;
      v.muted = !withSound; v.defaultMuted = !withSound;
      if (withSound) v.removeAttribute('muted');
      // alguns celulares só decodificam vídeos que estão na página
      const c = this.canvas, p = c && c.parentNode;
      const dom = !im.key && !!p && typeof c.getBoundingClientRect === 'function';
      if (dom) {
        // fica atrás do canvas; o desenho abre um buraco onde o vídeo aparece
        Object.assign(v.style, { position: 'absolute', left: '0', top: '0', width: '2px', height: '2px', opacity: '0.01', pointerEvents: 'none', transformOrigin: '0 0', objectFit: 'fill', zIndex: '0', margin: '0', padding: '0', border: '0', maxWidth: 'none', maxHeight: 'none' });
        const ps = getComputedStyle(p);
        if (ps.position === 'static') p.style.position = 'relative';
        const cs = getComputedStyle(c);
        if (cs.position === 'static') c.style.position = 'relative';
        if (cs.zIndex === 'auto') c.style.zIndex = '1';
        p.insertBefore(v, c);
      } else {
        Object.assign(v.style, { position: 'fixed', left: '-10px', top: '-10px', width: '2px', height: '2px', opacity: '0.01', pointerEvents: 'none' });
        document.body.appendChild(v);
      }
      sh = { v, key, insts: new Set(), done: false, chroma: im.key, cv: null, lastT: -1, dom };
      v.addEventListener('ended', () => {
        sh.done = true;
        for (const i of sh.insts) {
          i.animEnded = true; i.animJustEnded = this.frame;
          if (im.end === 'hide') i.visible = false;
        }
      });
      v.src = im.video;
      v.play().catch(() => {
        // o navegador não deixou tocar com som antes de um toque: toca mudo e liga o som no primeiro toque
        if (v.muted) return;
        v.muted = true; v.play().catch(() => {});
        const on = () => { v.muted = false; window.removeEventListener('pointerdown', on, true); window.removeEventListener('keydown', on, true); };
        window.addEventListener('pointerdown', on, true); window.addEventListener('keydown', on, true);
      });
      this.videoShare.set(key, sh);
      this.videos.set(v, sh);
    }
    sh.insts.add(inst);
    inst.videoShare = sh;
    return sh.v;
  }
  /**
   * Imagem para desenhar do vídeo (o próprio vídeo, ou o quadro sem fundo), ou null
   * se ainda não tem. Depois do primeiro quadro, nunca some: na volta do "repetir"
   * o vídeo passa um instante sem quadro novo e o último continua na tela.
   */
  videoImage(sh) {
    const v = sh.v;
    const ok = v.readyState >= 2 && v.videoWidth > 0 && !v.seeking;
    if (sh.chroma) { if (ok) this._keyFrame(sh); return sh.ready ? sh.cv : null; }
    if (ok) sh.ready = true;
    return sh.ready ? v : null;
  }
  /** Tira o fundo do quadro atual (na placa de vídeo; só quando o vídeo anda). */
  _keyFrame(sh) {
    const v = sh.v;
    if (sh.ready && sh.lastT === v.currentTime) return;
    if (!sh.cv || sh.cvW !== v.videoWidth) {
      sh.cvW = v.videoWidth;
      const k = Math.min(1, 1920 / Math.max(v.videoWidth, v.videoHeight));
      sh.cv = document.createElement('canvas');
      sh.cv.width = Math.max(1, Math.round(v.videoWidth * k)); sh.cv.height = Math.max(1, Math.round(v.videoHeight * k));
      sh.g = sh.cv.getContext('2d');
      sh.cpu = false;
    }
    if (!sh.cpu && glKey(v, sh.chroma, sh.cv, sh.g)) { sh.lastT = v.currentTime; sh.ready = true; return; }
    // sem WebGL: jeito antigo, menor para não travar
    if (!sh.cpu) {
      const k = Math.min(1, 480 / Math.max(v.videoWidth, v.videoHeight));
      sh.cv = document.createElement('canvas');
      sh.cv.width = Math.max(1, Math.round(v.videoWidth * k)); sh.cv.height = Math.max(1, Math.round(v.videoHeight * k));
      sh.g = sh.cv.getContext('2d', { willReadFrequently: true });
      sh.cpu = true;
    }
    sh.g.clearRect(0, 0, sh.cv.width, sh.cv.height);
    sh.g.drawImage(v, 0, 0, sh.cv.width, sh.cv.height);
    applyKey(sh.g, sh.cv.width, sh.cv.height, sh.chroma);
    sh.lastT = v.currentTime; sh.ready = true;
  }
  restartVideo(sh) {
    if (sh.insts.size > 1) return;
    const v = sh.v;
    try { v.currentTime = 0; } catch (e) { /* */ }
    sh.done = false;
    v.play().catch(() => {});
  }
  /** Uma instância largou o vídeo: ele só para quando ninguém mais usa. */
  releaseShare(inst, sh) {
    if (!sh) return;
    sh.insts.delete(inst);
    if (sh.keep) sh.keep.delete(inst);
    if (!sh.insts.size && !(sh.keep && sh.keep.size)) this.dropVideo(sh.v);
  }
  releaseVideo(inst) {
    if (inst.prevShare) { this.releaseShare(inst, inst.prevShare); inst.prevShare = null; }
    if (inst.videoShare) this.releaseShare(inst, inst.videoShare);
  }
  dropVideo(v) {
    const sh = this.videos.get(v);
    try { v.pause(); } catch (e) { /* */ }
    v.removeAttribute('src'); v.load(); v.remove();
    this.videos.delete(v);
    if (sh) this.videoShare.delete(sh.key);
  }
  clearVideos() { for (const v of [...this.videos.keys()]) this.dropVideo(v); }

  // ------------------------------------------------------------ inicialização
  async init() {
    const tasks = [];
    for (const im of Object.values(this.project.images)) {
      const entry = { anims: im.anims.map((a) => ({ name: a.name, fps: a.fps || 8, loop: a.loop !== false, end: a.end || '', vid: a.vid || null, frames: [] })) };
      if (im.video) { tasks.push(videoURL(im.video).then((u) => { entry.video = u; })); entry.end = im.end || 'loop'; entry.sound = !!im.sound; entry.key = im.key || null; }
      this.images[im.id] = entry;
      im.anims.forEach((a, ai) => a.frames.forEach((src, fi) => {
        tasks.push(loadImage(src).then((img) => { entry.anims[ai].frames[fi] = img; }));
      }));
    }
    for (const s of Object.values(this.project.sounds)) if (s.data) tasks.push(audio.loadData(s.id, s.data));
    await Promise.all(tasks);
    for (const e of Object.values(this.images)) for (const a of e.anims) a.frames = a.frames.filter(Boolean);
    // variáveis globais (+ salvas no aparelho)
    for (const g of this.project.globals) {
      const k = g.name.toLowerCase();
      this.varNames[k] = g.name;
      this.vars[k] = g.value;
      if (g.persist) {
        this.persist.add(k);
        try {
          const raw = localStorage.getItem(this.storageKey + k);
          if (raw !== null) this.vars[k] = JSON.parse(raw);
        } catch (_) { /* */ }
      }
    }
    this.input = new Input(this.canvas, this);
    this.resize();
    const start = this.opts.startScene || this.set.startScene;
    this.loadScene(start);
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    const loop = (t) => {
      if (!this.running) return;
      this.raf = requestAnimationFrame(loop);
      let dt = (t - this.last) / 1000;
      this.last = t;
      if (dt > 0.1) dt = 0.1;
      if (dt <= 0) return;
      try {
        this.tick(dt);
        this.draw();
      } catch (e) {
        this.errors.push(String(e && e.stack || e));
        if (this.errors.length < 5) console.error(e);
      }
    };
    this.raf = requestAnimationFrame(loop);
  }

  stop() {
    this.clearVideos();
    this.running = false;
    cancelAnimationFrame(this.raf);
    this.input?.destroy();
    audio.stopAll();
  }

  pause(p) {
    if (p) { this.running = false; cancelAnimationFrame(this.raf); audio.suspend(); for (const v of this.videos.keys()) v.pause(); }
    else { audio.resume(); this.start(); for (const [v, sh] of this.videos) if (!sh.done) v.play().catch(() => {}); }
  }

  /** Avança um quadro com o jogo pausado (depurador). */
  step(dt = 1 / 60) {
    if (this.running) return;
    try { this.tick(dt); this.draw(); } catch (e) { this.errors.push(String(e && e.stack || e)); }
  }

  resize() {
    const c = this.canvas;
    // resolução de desenho: nítida, mas no máximo 1920 px no lado maior
    // (telas de 3x desenhavam 2,5 milhões de pixels por quadro e travavam)
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    const longest = Math.max(c.clientWidth, c.clientHeight) * dpr;
    if (longest > 1920) dpr *= 1920 / longest;
    const cw = Math.max(1, Math.round(c.clientWidth * dpr));
    const ch = Math.max(1, Math.round(c.clientHeight * dpr));
    if (c.width !== cw || c.height !== ch) { c.width = cw; c.height = ch; }
    const vw = this.set.width, vh = this.set.height;
    const scale = Math.min(cw / vw, ch / vh);
    if (this.set.scaleMode === 'fit') {
      this.view = { scale, visW: vw, visH: vh, ox: (cw - vw * scale) / 2, oy: (ch - vh * scale) / 2, clip: true };
    } else {
      // mostra mais do mundo nas telas mais compridas, mas com limite
      // (jogo deitado numa tela em pé não vira uma coluna de céu)
      let visW = cw / scale, visH = ch / scale;
      if (vw >= vh) { visH = Math.min(visH, vh * 1.3); visW = Math.min(visW, vw * 1.9); }
      else { visW = Math.min(visW, vw * 1.3); visH = Math.min(visH, vh * 1.9); }
      // nunca mostra além do tamanho da cena (cenas de uma tela ficam com faixas)
      if (this.scene) { visW = Math.min(visW, Math.max(vw, this.scene.width)); visH = Math.min(visH, Math.max(vh, this.scene.height)); }
      const ox = Math.round((cw - visW * scale) / 2), oy = Math.round((ch - visH * scale) / 2);
      this.view = { scale, visW, visH, ox, oy, clip: ox > 0 || oy > 0 };
    }
  }

  // ------------------------------------------------------------ cenas
  loadScene(id) {
    const sc = this.project.scenes.find((s) => s.id === id) || this.project.scenes[0];
    this.scene = sc;
    this.clearVideos();
    this.instances = [];
    this.byType = new Map();
    this.tweens = [];
    this.waits = [];
    this.countdown = null; this.cdEnded = false;
    this.timers = new Map(); this.timerEnded = new Set(); this.timerEndNow = new Set();
    this.condMem.clear();
    this.collMem.clear();
    this.particles.clear();
    this.msg = null;
    this.msgQueue = [];
    this.closedTags = new Set();
    this.flash = null;
    this.dark = { amount: clamp((Number(sc.darkness) || 0) / 100, 0, 1), color: sc.darkColor || '#05060f' };
    this.darkTween = null;
    this.time = 0;
    this.frame = 0;
    this.timeScale = 1;
    this.bgColor = sc.bgColor;
    this.layerById = {};
    this.layerOrder = sc.layers.map((l) => l.id);
    sc.layers.forEach((l) => { this.layerById[l.id] = l; });
    this.cam.zoom = this.cam.targetZoom = 1;
    this.cam.shake = 0;
    this.cam.follow = null;
    this.cam.locked = false;
    this.input?.pointers.forEach((p) => { p.claim = null; });
    for (const d of sc.instances) {
      const obj = this.project.objects[d.obj];
      if (obj) this.createInstance(obj, d.x, d.y, d.layer, d);
    }
    // câmera começa no alvo
    this._findCameraTarget();
    const t = this.cam.follow;
    const v = this.view;
    if (t) { this.cam.x = t.x; this.cam.y = t.y; }
    else { this.cam.x = v.visW / 2; this.cam.y = v.visH / 2; }
    this._clampCamera(true);
    this.firstTick = true;
  }

  /** Troca de cena com transição: fade, white, iris, wipe, blocks ou none. */
  goto(id, kind = 'fade', dur = 0.45) {
    if (this.trans) return;
    const total = kind === 'none' ? 0 : Math.max(0.05, Number(dur) || 0.45);
    this.trans = { phase: 'out', t: 0, dur: total / 2, target: id, kind: kind || 'fade' };
  }

  // ------------------------------------------------------------ diálogos
  say(m) {
    const msg = { text: String(m.text ?? ''), name: m.name || '', portrait: m.portrait || '', pos: m.pos || 'bottom', speed: m.speed || 0, tag: m.tag || '', shown: 0 };
    if (this.msg) this.msgQueue.push(msg); else this.msg = msg;
  }

  _closeMsg() {
    const m = this.msg;
    this.closedTags.add(m.tag || '');
    this.msg = this.msgQueue.shift() || null;
    this.input.btnPrev.A = this.input.btn.A; // não pular ao fechar
  }

  // ------------------------------------------------------------ funções
  callFunction(name, args) {
    const key = String(name ?? '').trim().toLowerCase();
    if (!key) return 0;
    if (this.fnDepth >= 32) { this.errors.push(`A função "${name}" se chamou vezes demais`); return 0; }
    const prev = this.fnCall;
    const call = { name: key, args: args || [], ret: undefined };
    this.fnCall = call;
    this.fnDepth++;
    try {
      if (this.project.globalEvents) this._runFnEvents(this.project.globalEvents);
      this._runFnEvents(this.scene.events);
    } finally {
      this.fnDepth--;
      this.fnCall = prev;
    }
    this.lastReturn = call.ret ?? 0;
    return this.lastReturn;
  }

  _runFnEvents(list) {
    for (const ev of list) {
      if (ev.kind === 'comment' || ev.disabled) continue;
      if (ev.kind === 'group') { this._runFnEvents(ev.subs || []); continue; }
      if (ev.conds && ev.conds.some((c) => c.type === 'fn.on')) this.runEvent(ev, new Map());
    }
  }

  // ------------------------------------------------------------ escuridão
  setDarkness(amount, color, dur) {
    const to = clamp(Number(amount) || 0, 0, 1);
    if (color) this.dark.color = color;
    if (!(dur > 0)) { this.dark.amount = to; this.darkTween = null; return; }
    this.darkTween = { from: this.dark.amount, to, t: 0, dur };
  }

  // ------------------------------------------------------------ instâncias
  createInstance(obj, x, y, layer, data = {}) {
    if (!layer || !this.layerById[layer]) {
      layer = (obj.kind === 'joystick' || obj.kind === 'button') ? (this.scene.layers.find((l) => l.hud)?.id || 'principal') : (this.layerById.principal ? 'principal' : this.layerOrder[0]);
    }
    const inst = new Instance(this, obj, { ...data, x, y, layer, angle: data.angle ?? obj.defaultAngle ?? 0 });
    this.instances.push(inst);
    let arr = this.byType.get(obj.id);
    if (!arr) { arr = []; this.byType.set(obj.id, arr); }
    arr.push(inst);
    for (const b of inst.behs) {
      const def = BEHAVIORS[b.type];
      if (def && def.init) def.init(this, inst, b);
    }
    return inst;
  }

  destroy(inst) {
    if (inst.dead) return;
    inst.dead = true;
    if (inst.videoShare || inst.prevShare) this.releaseVideo(inst);
    for (const b of inst.behs) {
      if (!b.enabled) continue;
      const def = BEHAVIORS[b.type];
      if (def && def.onDestroy) { try { def.onDestroy(this, inst, b); } catch (e) { this.errors.push(String(e.message || e)); } }
    }
    this.anyDead = true;
    if (this.cam.follow === inst) this.cam.follow = null;
  }

  /** Destrói depois dos eventos deste quadro: assim um evento ainda consegue
   *  reagir (ao ser pisado, ao ser pego, quando a vida acabar). Já não encosta em nada. */
  destroySoon(inst) {
    if (inst.dead || inst.dying) return;
    inst.dying = true;
    (this.doomed || (this.doomed = [])).push(inst);
  }

  /** Camadas do fundo pronto (céu, sol, camada que emenda), se houver. */
  _bgLayers() {
    const e = this.scene.background?.image ? this.images[this.scene.background.image] : null;
    if (!e || e.anims.length < 4) return null;
    const f = (n) => e.anims.find((a) => a.name === n)?.frames[0] || null;
    return f('ceu') ? { ceu: f('ceu'), sol: f('sol'), camada: f('camada') } : null;
  }

  instancesOf(objId) { return (this.byType.get(objId) || []).filter((i) => !i.dead); }
  behState(inst, type) { return inst.behs.find((b) => b.type === type && b.enabled) || null; }
  behStateAny(inst, type) { return inst.behs.find((b) => b.type === type) || null; }
  objByNameLC(name) { return this.objByName.get(String(name).toLowerCase()); }

  /** Instâncias escolhidas no contexto do evento. */
  picked(ctx, objId) {
    const s = ctx && ctx.sol.get(objId);
    if (s) return s.filter((i) => !i.dead);
    return this.instancesOf(objId);
  }

  // ------------------------------------------------------------ variáveis
  getVar(name) { return this.vars[String(name).toLowerCase()]; }
  setVar(name, value) {
    const k = String(name).toLowerCase();
    if (!(k in this.vars)) this.varNames[k] = name;
    this.vars[k] = value;
    if (this.persist.has(k)) {
      try { localStorage.setItem(this.storageKey + k, JSON.stringify(value)); } catch (_) { /* */ }
    }
  }
  clearSaved() {
    for (const k of this.persist) { try { localStorage.removeItem(this.storageKey + k); } catch (_) { /* */ } }
    for (const g of this.project.globals) if (g.persist) this.vars[g.name.toLowerCase()] = g.value;
  }

  // ------------------------------------------------------------ fórmulas
  _makeExprCtx() {
    const rt = this;
    return {
      inst: null, ctx: null,
      global(name) { return rt.vars[name.toLowerCase()]; },
      member(objName, prop) {
        const obj = rt.objByNameLC(objName);
        if (!obj) return 0;
        if (prop === 'contagem' || prop === 'count' || prop === 'quantidade') return rt.instancesOf(obj.id).length;
        let inst = null;
        if (this.inst && this.inst.type === obj.id) inst = this.inst;
        else {
          const list = rt.picked(this.ctx, obj.id);
          inst = list[0] || null;
        }
        return inst ? rt.instProp(inst, prop) : 0;
      },
      selfMember(prop) { return this.inst ? rt.instProp(this.inst, prop) : 0; },
      sys(name) { return rt.sysValue(name); },
    };
  }

  eval(src, inst, ctx) {
    if (typeof src === 'number') return src;
    if (src === undefined || src === null || src === '') return 0;
    const c = compile(src);
    const e = this.exprCtx;
    const pi = e.inst, pc = e.ctx;
    e.inst = inst; e.ctx = ctx;
    let r;
    try { r = c.fn(e); } catch (err) { r = 0; }
    e.inst = pi; e.ctx = pc;
    return r;
  }

  /** Texto com {fórmulas}: "Moedas: {moedas}" */
  interp(text, inst, ctx) {
    text = String(text ?? '');
    if (text.indexOf('{') < 0) return text;
    return text.replace(/\{([^{}]+)\}/g, (_, ex) => fmt(this.eval(ex, inst, ctx)));
  }

  instProp(inst, prop) {
    switch (prop) {
      case 'x': return inst.x;
      case 'y': return inst.y;
      case 'largura': case 'width': case 'w': return inst.w;
      case 'altura': case 'height': case 'h': return inst.h;
      case 'angulo': case 'ângulo': case 'angle': return inst.angle;
      case 'opacidade': case 'opacity': return inst.opacity * 100;
      case 'quadro': case 'frame': return inst.frame;
      case 'animacao': case 'animação': case 'anim': return inst.anim || '';
      case 'uid': case 'id': return inst.uid;
      case 'texto': case 'text': return inst.text;
      case 'esquerda': case 'left': return inst.box().l;
      case 'direita': case 'right': { const b = inst.box(); return b.l + b.w; }
      case 'topo': case 'top': return inst.box().t;
      case 'base': case 'bottom': { const b = inst.box(); return b.t + b.h; }
      case 'espelhado': return inst.flip ? 1 : 0;
      case 'visivel': case 'visível': return inst.visible ? 1 : 0;
      default: break;
    }
    if (prop in inst.vars) return inst.vars[prop];
    for (const b of inst.behs) {
      const def = BEHAVIORS[b.type];
      const f = def && def.exprs[prop];
      if (f) return f(inst, b, this);
    }
    return 0;
  }

  sysValue(name) {
    const v = this.view;
    switch (name) {
      case 'tempo': return this.time;
      case 'tempototal': return this.totalTime;
      case 'dt': return this.dt;
      case 'telalargura': return v.visW;
      case 'telaaltura': return v.visH;
      case 'cenalargura': return this.scene.width;
      case 'cenaaltura': return this.scene.height;
      case 'toquex': return this.screenToWorld(this.input.lastX, this.input.lastY).x;
      case 'toquey': return this.screenToWorld(this.input.lastX, this.input.lastY).y;
      case 'camerax': return this.cam.x;
      case 'cameray': return this.cam.y;
      case 'analogicox': return this.input.axis.x;
      case 'analogicoy': return this.input.axis.y;
      case 'indice': case 'índice': case 'loopindex': return this.loopIndex;
      case 'fps': return this.dt ? Math.round(1 / this.dt) : 60;
      case 'arg1': return this.fnCall ? this.fnCall.args[0] ?? 0 : 0;
      case 'arg2': return this.fnCall ? this.fnCall.args[1] ?? 0 : 0;
      case 'retorno': return this.lastReturn;
      case 'objetos': return this.instances.length;
      case 'escuridao': case 'escuridão': return Math.round(this.dark.amount * 100);
      default: return 0;
    }
  }

  // ------------------------------------------------------------ coordenadas
  camLeft() { return this.cam.x - this.view.visW / (2 * this.cam.zoom); }
  camTop() { return this.cam.y - this.view.visH / (2 * this.cam.zoom); }

  screenToWorld(sx, sy, layer) {
    const v = this.view, z = this.cam.zoom;
    const par = layer ? layer.parallax ?? 1 : 1;
    const lx = (sx - v.ox) / (v.scale * z);
    const ly = (sy - v.oy) / (v.scale * z);
    return { x: lx + this.camLeft() * par + this._shakeX, y: ly + this.camTop() * par + this._shakeY };
  }

  /** Âncora automática dos elementos de interface quando a tela é maior que a resolução. */
  hudAnchor(inst) {
    const vw = this.set.width, vh = this.set.height;
    const ex = this.view.visW - vw, ey = this.view.visH - vh;
    const ax = inst.homeX < vw * 0.36 ? 0 : inst.homeX > vw * 0.64 ? 1 : 0.5;
    const ay = inst.homeY < vh * 0.36 ? 0 : inst.homeY > vh * 0.64 ? 1 : 0.5;
    return { x: ax * ex, y: ay * ey };
  }

  /** Retângulo do objeto da interface em pixels do canvas. */
  hudScreenRect(inst) {
    const v = this.view;
    const a = this.hudAnchor(inst);
    const cx = (inst.x + a.x) * v.scale + v.ox, cy = (inst.y + a.y) * v.scale + v.oy;
    return { cx, cy, w: Math.abs(inst.w) * v.scale, h: Math.abs(inst.h) * v.scale };
  }

  /** Ponto da tela (canvas) dentro da instância? */
  hitTest(inst, sx, sy) {
    const layer = this.layerById[inst.layer];
    if (layer && layer.hud) {
      const r = this.hudScreenRect(inst);
      if (inst.obj.kind === 'joystick' || (inst.obj.kind === 'button' && !inst.obj.props.square)) {
        const rad = Math.min(r.w, r.h) / 2 * 1.15;
        return Math.hypot(sx - r.cx, sy - r.cy) <= rad;
      }
      return Math.abs(sx - r.cx) <= r.w / 2 && Math.abs(sy - r.cy) <= r.h / 2;
    }
    const p = this.screenToWorld(sx, sy, layer);
    // considera a rotação
    let dx = p.x - inst.x, dy = p.y - inst.y;
    if (inst.angle) {
      const a = (-inst.angle * Math.PI) / 180;
      const rx = dx * Math.cos(a) - dy * Math.sin(a);
      const ry = dx * Math.sin(a) + dy * Math.cos(a);
      dx = rx; dy = ry;
    }
    const pad = 4;
    return Math.abs(dx) <= Math.abs(inst.w) / 2 + pad && Math.abs(dy) <= Math.abs(inst.h) / 2 + pad;
  }

  // ------------------------------------------------------------ controles de toque
  claimPointer(ptr) {
    if (this.msg) { this.msg.tap = true; ptr.claim = 'msg'; return true; }
    // de cima para baixo: botões e analógicos da interface
    for (let i = this.instances.length - 1; i >= 0; i--) {
      const inst = this.instances[i];
      const k = inst.obj.kind;
      if ((k !== 'button' && k !== 'joystick') || inst.dead || !inst.visible || inst.pointerId !== null) continue;
      if (!this.showTouch && (k === 'joystick' || inst.obj.props.key)) continue;
      const floating = k === 'joystick' && inst.obj.props.floating;
      let hit = this.hitTest(inst, ptr.x, ptr.y);
      if (!hit && floating) {
        // analógico flutuante: zona da metade da tela do lado dele
        const r = this.hudScreenRect(inst);
        const left = r.cx < this.canvas.width / 2;
        hit = left ? ptr.x < this.canvas.width * 0.45 : ptr.x > this.canvas.width * 0.55;
        if (hit && ptr.y < this.canvas.height * 0.3) hit = false;
        if (hit) { inst.floatX = ptr.x; inst.floatY = ptr.y; }
      }
      if (!hit) continue;
      inst.pointerId = ptr.id;
      ptr.claim = inst;
      if (k === 'button') {
        inst.pressed = true;
        const key = inst.obj.props.key;
        if (key && this.input.btnTouch[key] !== undefined) this.input.btnTouch[key]++;
        if (this.opts.vibrate) this.opts.vibrate(12);
      } else {
        this.movePointer(ptr);
      }
      return true;
    }
    return false;
  }

  movePointer(ptr) {
    const inst = ptr.claim;
    if (!inst || !(inst instanceof Instance)) return;
    if (inst.obj.kind === 'joystick') {
      const r = this.hudScreenRect(inst);
      const cx = inst.obj.props.floating && inst.floatX !== undefined ? inst.floatX : r.cx;
      const cy = inst.obj.props.floating && inst.floatY !== undefined ? inst.floatY : r.cy;
      const R = Math.min(r.w, r.h) / 2 * 0.62;
      let dx = (ptr.x - cx) / R, dy = (ptr.y - cy) / R;
      const len = Math.hypot(dx, dy);
      if (len > 1) { dx /= len; dy /= len; }
      const mode = inst.obj.props.mode || 'all';
      if (mode === 'horizontal') dy = 0;
      if (mode === 'vertical') dx = 0;
      const dead = 0.18;
      const l2 = Math.hypot(dx, dy);
      const k = l2 < dead ? 0 : (l2 - dead) / (1 - dead) / l2;
      inst.knobX = dx; inst.knobY = dy;
      inst.pressed = true;
      this.input.stickAxis = { x: dx * k, y: dy * k };
    } else if (inst.obj.kind === 'button') {
      const inside = this.hitTest(inst, ptr.x, ptr.y) || Math.hypot(ptr.x - this.hudScreenRect(inst).cx, ptr.y - this.hudScreenRect(inst).cy) < this.hudScreenRect(inst).w;
      if (!inside && inst.pressed) this.releasePointer(ptr, true);
    }
  }

  releasePointer(ptr, keepClaim) {
    const inst = ptr.claim;
    if (!inst || !(inst instanceof Instance)) return;
    if (inst.obj.kind === 'button' && inst.pressed) {
      inst.pressed = false;
      const key = inst.obj.props.key;
      if (key && this.input.btnTouch[key] > 0) this.input.btnTouch[key]--;
    }
    if (inst.obj.kind === 'joystick') {
      inst.knobX = 0; inst.knobY = 0; inst.pressed = false;
      inst.floatX = undefined; inst.floatY = undefined;
      this.input.stickAxis = null;
    }
    inst.pointerId = null;
    if (!keepClaim) ptr.claim = ptr.claim ? 'done' : null;
  }

  // ------------------------------------------------------------ colisão
  overlap(a, b) {
    if (a.dying || b.dying) return false;
    const A = a.box(), B = b.box();
    return A.l < B.l + B.w && A.l + A.w > B.l && A.t < B.t + B.h && A.t + A.h > B.t;
  }

  /** Grade espacial por tipo (reconstruída a cada quadro sob demanda). */
  gridFor(objId) {
    let g = this._grids.get(objId);
    if (g) return g;
    g = new Map();
    const CS = 64;
    for (const inst of this.instancesOf(objId)) {
      const b = inst.box();
      const x0 = Math.floor(b.l / CS), x1 = Math.floor((b.l + b.w) / CS);
      const y0 = Math.floor(b.t / CS), y1 = Math.floor((b.t + b.h) / CS);
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const k = x * 73856093 ^ y * 19349663;
        let cell = g.get(k);
        if (!cell) { cell = []; g.set(k, cell); }
        cell.push(inst);
      }
    }
    this._grids.set(objId, g);
    return g;
  }

  /** Instâncias de `list` (do tipo objId) que sobrepõem `a`. */
  overlapsIn(a, list, objId) {
    const out = [];
    const full = list.length > 20 && list.length === this.instancesOf(objId).length;
    if (!full) {
      for (const b of list) if (b !== a && !b.dead && this.overlap(a, b)) out.push(b);
      return out;
    }
    const g = this.gridFor(objId);
    const CS = 64;
    const B = a.box();
    const seen = new Set();
    const x0 = Math.floor(B.l / CS), x1 = Math.floor((B.l + B.w) / CS);
    const y0 = Math.floor(B.t / CS), y1 = Math.floor((B.t + B.h) / CS);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const cell = g.get(x * 73856093 ^ y * 19349663);
      if (!cell) continue;
      for (const b of cell) if (b !== a && !b.dead && !seen.has(b)) { seen.add(b); if (this.overlap(a, b)) out.push(b); }
    }
    return out;
  }

  /** Sólidos (e plataformas de um lado) para os movimentos. */
  solidsNear(box, wantJumpThru) {
    if (!this._solids) {
      const solids = [], jt = [];
      for (const inst of this.instances) {
        if (inst.dead) continue;
        for (const b of inst.behs) {
          if (!b.enabled) continue;
          if (b.type === 'solid') solids.push(inst);
          else if (b.type === 'jumpthru') jt.push(inst);
        }
      }
      this._solids = { solids, jt, grid: this._buildGrid(solids), jgrid: this._buildGrid(jt) };
    }
    const S = this._solids;
    const out = this._queryGrid(S.grid, box);
    if (wantJumpThru) return { solids: out, jt: this._queryGrid(S.jgrid, box) };
    return out;
  }

  _buildGrid(list) {
    const g = new Map();
    const CS = 64;
    for (const inst of list) {
      const b = inst.box();
      const x0 = Math.floor(b.l / CS), x1 = Math.floor((b.l + b.w) / CS);
      const y0 = Math.floor(b.t / CS), y1 = Math.floor((b.t + b.h) / CS);
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const k = x * 73856093 ^ y * 19349663;
        let cell = g.get(k);
        if (!cell) { cell = []; g.set(k, cell); }
        cell.push(inst);
      }
    }
    return g;
  }

  _queryGrid(g, box) {
    const CS = 64;
    const out = [];
    const seen = new Set();
    const x0 = Math.floor((box.l - 2) / CS), x1 = Math.floor((box.l + box.w + 2) / CS);
    const y0 = Math.floor((box.t - 2) / CS), y1 = Math.floor((box.t + box.h + 2) / CS);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const cell = g.get(x * 73856093 ^ y * 19349663);
      if (!cell) continue;
      for (const s of cell) if (!seen.has(s) && !s.dead) { seen.add(s); out.push(s); }
    }
    return out;
  }

  invalidateSolids() { this._solids = null; }

  // ------------------------------------------------------------ quadro
  tick(rawDt) {
    if (this.trans) {
      const tr = this.trans;
      tr.t += rawDt;
      if (tr.phase === 'out' && tr.t >= tr.dur) {
        if (tr.target) this.loadScene(tr.target); // sem destino: só o efeito na tela
        tr.phase = 'in'; tr.t = 0;
      } else if (tr.phase === 'in' && tr.t >= tr.dur) this.trans = null;
      if (tr.phase === 'out' && tr.target) return;
    }
    if (this.countdown) {
      const cd = this.countdown;
      cd.t += rawDt;
      if (cd.t >= 1) {
        cd.t -= 1;
        if (cd.n > 0) { cd.n--; if (cd.n === 0) { this._cdBeep(true); this.cdEnded = true; } else this._cdBeep(false); }
        else this.countdown = null;
      }
    }
    const frozen = this.countdown && this.countdown.freeze && this.countdown.n > 0;
    const dt = frozen ? 0 : rawDt * this.timeScale;
    this.dt = dt;
    this.input.update();
    this._grids = new Map();
    this._solids = null;

    if (this.msg) {
      const m = this.msg;
      const len = m.text.length;
      if (m.speed > 0 && m.shown < len) m.shown = Math.min(len, m.shown + m.speed * rawDt);
      const press = m.tap || this.input.pressed('A') || this.input.pressed('B') || this.input.keysPressed.has('Enter') || this.input.keysPressed.has(' ');
      m.tap = false;
      if (press) {
        if (m.speed > 0 && m.shown < len) m.shown = len; // primeiro toque mostra tudo
        else this._closeMsg();
      }
      this.input.endFrame();
      return;
    }

    this.time += dt;
    this.totalTime += rawDt;
    this.frame++;
    if (this.timers.size && dt > 0) {
      for (const [k, tm] of this.timers) {
        tm.left -= dt;
        const v = Math.max(0, Math.ceil(tm.left - 1e-6));
        if (this.getVar(tm.name) !== v) this.setVar(tm.name, v);
        if (tm.left <= 0) { this.timers.delete(k); this.timerEnded.add(k); }
      }
    }

    for (const inst of this.instances) { inst.prevX = inst.x; inst.prevY = inst.y; }

    // comportamentos
    if (dt > 0) {
      const list = this.instances;
      for (let i = 0; i < list.length; i++) {
        const inst = list[i];
        if (inst.dead) continue;
        for (const b of inst.behs) {
          if (!b.enabled) continue;
          const def = BEHAVIORS[b.type];
          if (def && def.tick) def.tick(this, inst, b, dt);
        }
      }
    }
    if (dt > 0) tickPowers(this, dt);
    this._grids = new Map();
    this._solids = null;

    // eventos: primeiro os globais (valem em todas as cenas), depois os da cena
    this.cdEndNow = !!this.cdEnded; this.cdEnded = false;
    this.timerEndNow = this.timerEnded; this.timerEnded = new Set();
    this.closedNow = this.closedTags.size ? this.closedTags : null;
    if (this.closedNow) this.closedTags = new Set();
    if (this.project.globalEvents && this.project.globalEvents.length) {
      const sc = this.scene;
      this.runList(this.project.globalEvents, new Map());
      if (this.scene !== sc || this.pendingScene) { this.firstTick = false; return; }
    }
    this.runList(this.scene.events, new Map());
    this.firstTick = false;
    if (this.doomed && this.doomed.length) { const d = this.doomed; this.doomed = []; for (const i of d) this.destroy(i); }

    // esperas
    if (this.waits.length) {
      const due = this.waits.filter((w) => w.at <= this.totalTime + 1e-6);
      if (due.length) {
        this.waits = this.waits.filter((w) => w.at > this.totalTime + 1e-6);
        for (const w of due) this.runActions(w.ev, w.start, w.ctx);
      }
    }

    // o que está no dedo segue o dedo
    if (this.held) {
      const h = this.held;
      if (h.dead) this.held = null;
      else {
        const p = this.screenToWorld(this.input.lastX, this.input.lastY, this.layerById[h.layer]);
        if (h.heldAxis !== 'y') h.x = p.x;
        if (h.heldAxis !== 'x') h.y = p.y;
      }
    }
    // animações, piscar, tweens
    for (const inst of this.instances) {
      inst.created = false;
      if (inst.enter) { inst.enter.t += dt; if (inst.enter.t >= inst.enter.dur) inst.enter = null; }
      if (inst.motion && !inst.held) this._stepMotion(inst, dt);
      if (inst.blinkT > 0) inst.blinkT -= dt;
      const a = inst.animDef();
      if (a && a.frames.length > 1 && !inst.animPaused) {
        inst.animT += dt * inst.animSpeed;
        const f = Math.floor(inst.animT * a.fps);
        if (a.loop) inst.frame = f % a.frames.length;
        else if (f >= a.frames.length) { inst.frame = a.frames.length - 1; if (!inst.animEnded) { inst.animEnded = true; inst.animJustEnded = this.frame; } }
        else inst.frame = f;
        if (inst.animEnded && a.end === 'hide') inst.visible = false;
      }
      inst.pressedPrev = inst.pressed;
    }
    this._updateTweens(dt);
    this.particles.update(dt);
    this._updateCamera(rawDt);
    if (this.flash) { this.flash.t -= rawDt; if (this.flash.t <= 0) this.flash = null; }
    if (this.darkTween) {
      const tw = this.darkTween;
      tw.t += rawDt;
      const k = Math.min(1, tw.t / tw.dur);
      this.dark.amount = tw.from + (tw.to - tw.from) * k;
      if (k >= 1) this.darkTween = null;
    }

    if (this.anyDead) {
      this.anyDead = false;
      this.instances = this.instances.filter((i) => !i.dead);
      for (const [k, arr] of this.byType) this.byType.set(k, arr.filter((i) => !i.dead));
    }
    if (this.pendingRestart) { this.pendingRestart = false; this.goto(this.scene.id); }
    this.input.endFrame();
  }

  // ------------------------------------------------------------ eventos (blocos)
  _params() {
    let p = this._P[this._pDepth];
    if (!p) { p = new Params(this); this._P[this._pDepth] = p; }
    return p;
  }

  runList(list, sol) {
    let chainRan = false;
    for (const ev of list) {
      if (ev.kind === 'comment') continue;
      if (ev.kind === 'group') { if (!ev.disabled) this.runList(ev.subs || [], sol); continue; }
      if (ev.disabled) continue;
      if (ev.else) {
        if (chainRan) continue;
        chainRan = this.runEvent(ev, sol);
      } else {
        chainRan = this.runEvent(ev, sol);
      }
    }
  }

  runEvent(ev, sol) {
    const ctx = { sol: new Map(sol), ev };
    if (ev.mode === 'or' && ev.conds.length > 1) {
      let any = false;
      const union = new Map();
      for (const c of ev.conds) {
        const sub = { sol: new Map(sol) };
        const def = CONDS[c.type];
        if (!def) continue;
        if (this.evalCond(c, def, sub)) {
          any = true;
          for (const [k, v] of sub.sol) {
            if (v === sol.get(k)) continue;
            const u = union.get(k) || new Set();
            v.forEach((i) => u.add(i));
            union.set(k, u);
          }
        }
      }
      if (!any) return false;
      for (const [k, u] of union) ctx.sol.set(k, [...u]);
      this.runActions(ev, 0, ctx);
      return true;
    }
    return this.runConds(ev, 0, ctx);
  }

  runConds(ev, i, ctx) {
    const conds = ev.conds;
    for (; i < conds.length; i++) {
      const c = conds[i];
      const def = CONDS[c.type];
      if (!def) continue;
      if (def.loop) {
        const P = this._params().set(c, null, ctx);
        const next = i + 1;
        let ran = false;
        this._pDepth++;
        def.loop(this, ctx, c, P, (ctx2) => { if (this.runConds(ev, next, ctx2)) ran = true; });
        this._pDepth--;
        return ran;
      }
      if (!this.evalCond(c, def, ctx)) return false;
    }
    this.runActions(ev, 0, ctx);
    return true;
  }

  evalCond(c, def, ctx) {
    this._pDepth++;
    try {
      const P = this._params();
      if (def.custom) return !!def.custom(this, ctx, c, P.set(c, null, ctx));
      if (def.scope === 'object' && def.pick) {
        const list = this.picked(ctx, c.obj);
        const out = [];
        for (const inst of list) {
          const r = !!def.pick(this, inst, P.set(c, inst, ctx), ctx);
          if (r !== !!c.not) out.push(inst);
        }
        ctx.sol.set(c.obj, out);
        return out.length > 0;
      }
      if (def.test) {
        const r = !!def.test(this, P.set(c, null, ctx), ctx, c);
        return c.not ? !r : r;
      }
      return false;
    } finally {
      this._pDepth--;
    }
  }

  runActions(ev, start, ctx) {
    const acts = ev.acts;
    for (let i = start; i < acts.length; i++) {
      const a = acts[i];
      if (a.disabled) continue;
      const def = ACTS[a.type];
      if (!def) continue;
      if (a.type === 'sys.wait') {
        const secs = this.eval(a.params?.s ?? 1, null, ctx);
        const snap = { sol: new Map([...ctx.sol].map(([k, v]) => [k, v.slice()])) };
        this.waits.push({ at: this.totalTime + Math.max(0, Number(secs) || 0), ev, start: i + 1, ctx: snap });
        return;
      }
      if (a.type === 'sys.countdown') {
        // a contagem também segura as ações seguintes até terminar
        const from = Math.max(1, Math.min(10, Math.round(Number(this.eval(a.params?.from ?? 3, null, ctx)) || 3)));
        const fin = String(a.params?.final ?? 'VAI!');
        this.countdown = { n: from, t: 0, fin, freeze: a.params?.freeze !== false, color: a.params?.color || '#ffd166', done: false };
        this._cdBeep(false);
        const snap = { sol: new Map([...ctx.sol].map(([k, v]) => [k, v.slice()])) };
        this.waits.push({ at: this.totalTime + from, ev, start: i + 1, ctx: snap });
        return;
      }
      this._pDepth++;
      try {
        const P = this._params();
        if (def.scope === 'object') {
          const list = this.picked(ctx, a.obj).slice();
          for (const inst of list) if (!inst.dead || def.allowDead) def.run(this, inst, P.set(a, inst, ctx), ctx);
        } else def.run(this, null, P.set(a, null, ctx), ctx);
      } catch (e) {
        this.errors.push(String(e && e.message || e));
      } finally {
        this._pDepth--;
      }
    }
    if (ev.subs && ev.subs.length) this.runList(ev.subs, ctx.sol);
  }

  /** Memória por bloco (gatilhos, "a cada X segundos"...). */
  mem(id) {
    let m = this.condMem.get(id);
    if (!m) { m = {}; this.condMem.set(id, m); }
    return m;
  }

  // ------------------------------------------------------------ tweens
  tween(inst, prop, to, dur, ease, then) {
    this.tweens = this.tweens.filter((t) => !(t.inst === inst && t.prop === prop));
    const from = prop === 'scale' ? 1 : prop === 'opacity' ? inst.opacity * 100 : inst[prop];
    this.tweens.push({ inst, prop, from, to, dur: Math.max(0.01, dur), t: 0, ease: Ease[ease] || Ease.outQuad, then, w0: inst.w, h0: inst.h });
  }

  _updateTweens(dt) {
    if (!this.tweens.length) return;
    const keep = [];
    for (const tw of this.tweens) {
      if (tw.inst.dead) continue;
      tw.t += dt;
      const k = Math.min(1, tw.t / tw.dur);
      const e = tw.ease(k);
      const v = tw.from + (tw.to - tw.from) * e;
      if (tw.prop === 'scale') { tw.inst.w = tw.w0 * v; tw.inst.h = tw.h0 * v; }
      else if (tw.prop === 'opacity') tw.inst.opacity = clamp(v / 100, 0, 1);
      else tw.inst[tw.prop] = v;
      if (k >= 1) { if (tw.then === 'destroy') this.destroy(tw.inst); }
      else keep.push(tw);
    }
    this.tweens = keep;
  }

  // ------------------------------------------------------------ câmera
  _findCameraTarget() {
    if (this.cam.locked) return;
    if (this.cam.follow && !this.cam.follow.dead) return;
    this.cam.follow = null;
    for (const inst of this.instances) {
      if (inst.dead) continue;
      const b = this.behState(inst, 'camera');
      if (b) { this.cam.follow = inst; this.cam.smooth = b.params.smooth ?? 0.12; this.cam.offY = b.params.offsetY || 0; return; }
    }
  }

  _updateCamera(dt) {
    const c = this.cam;
    this._findCameraTarget();
    if (c.follow) {
      const tx = c.follow.x, ty = c.follow.y + c.offY;
      const k = c.smooth <= 0 ? 1 : 1 - Math.pow(c.smooth, dt * 6);
      c.x += (tx - c.x) * k;
      c.y += (ty - c.y) * k;
    }
    c.zoom += (c.targetZoom - c.zoom) * Math.min(1, dt * 6);
    this._clampCamera();
    if (c.shakeT > 0) c.shakeT -= dt;
  }

  _clampCamera() {
    const c = this.cam, v = this.view, sc = this.scene;
    const hw = v.visW / (2 * c.zoom), hh = v.visH / (2 * c.zoom);
    if (sc.width <= hw * 2) c.x = sc.width / 2; else c.x = clamp(c.x, hw, sc.width - hw);
    if (sc.height <= hh * 2) c.y = sc.height / 2; else c.y = clamp(c.y, hh, sc.height - hh);
  }

  shake(force, dur) { this.cam.shake = force; this.cam.shakeT = dur; this.cam.shakeDur = dur; }

  // ------------------------------------------------------------ desenho
  draw() {
    this.resize();
    this._drawNo = (this._drawNo || 0) + 1;
    this._vidRect = null;
    const g = this.g, v = this.view, c = this.cam;
    const cw = this.canvas.width, ch = this.canvas.height;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.imageSmoothingEnabled = !this.set.pixelArt;
    g.fillStyle = this.set.letterbox || '#000';
    g.fillRect(0, 0, cw, ch);

    let sx = 0, sy = 0;
    if (c.shakeT > 0) {
      const k = c.shakeT / (c.shakeDur || 0.3);
      sx = (Math.random() * 2 - 1) * c.shake * k;
      sy = (Math.random() * 2 - 1) * c.shake * k;
    }
    this._shakeX = sx; this._shakeY = sy;

    const s = v.scale, z = c.zoom;
    if (v.clip) { g.save(); g.beginPath(); g.rect(v.ox, v.oy, v.visW * s, v.visH * s); g.clip(); }
    // fundo
    g.setTransform(s, 0, 0, s, v.ox, v.oy);
    const bgImg = this.scene.background?.image ? this.images[this.scene.background.image]?.anims[0]?.frames[0] : null;
    drawBackground(g, { ...this.scene, bgColor: this.bgColor }, bgImg, this.camLeft(), this.camTop(), v.visW, v.visH, this.time, this._bgLayers());

    const camL = this.camLeft() + sx, camT = this.camTop() + sy;
    const visW = v.visW / z, visH = v.visH / z;
    const byLayer = new Map();
    for (const inst of this.instances) {
      if (inst.dead) continue;
      let arr = byLayer.get(inst.layer);
      if (!arr) { arr = []; byLayer.set(inst.layer, arr); }
      arr.push(inst);
    }
    let drewParticles = false;
    for (const lid of this.layerOrder) {
      const layer = this.layerById[lid];
      if (!layer || layer.visible === false) continue;
      if (layer.hud && !drewParticles) { this._drawParticles(g, s, z, camL, camT, v); this._drawDarkness(g, s, z, camL, camT, v); drewParticles = true; }
      const arr = byLayer.get(lid);
      if (!arr) continue;
      arr.sort((a, b) => a.z - b.z);
      if (layer.hud) {
        for (const inst of arr) {
          if (!inst.visible) continue;
          const k = inst.obj.kind;
          if ((k === 'joystick' || (k === 'button' && inst.obj.props.key)) && !this.showTouch) continue;
          const a = this.hudAnchor(inst);
          g.setTransform(s, 0, 0, s, v.ox + a.x * s, v.oy + a.y * s);
          let dx = inst.x, dy = inst.y;
          if (k === 'joystick' && inst.obj.props.floating && inst.floatX !== undefined) {
            dx = (inst.floatX - v.ox) / s - a.x; dy = (inst.floatY - v.oy) / s - a.y;
          }
          this._drawInst(g, inst, dx, dy);
        }
      } else {
        const par = layer.parallax ?? 1;
        const L = camL * par, T = camT * par;
        g.setTransform(s * z, 0, 0, s * z, v.ox - L * s * z, v.oy - T * s * z);
        for (const inst of arr) {
          if (!inst.visible) continue;
          const r = Math.max(Math.abs(inst.w), Math.abs(inst.h));
          if (inst.x + r < L || inst.x - r > L + visW || inst.y + r < T || inst.y - r > T + visH) continue;
          this._drawInst(g, inst, inst.x, inst.y);
        }
      }
    }
    if (!drewParticles) { this._drawParticles(g, s, z, camL, camT, v); this._drawDarkness(g, s, z, camL, camT, v); }

    if (this.debugBoxes) this._drawBoxes(g, s, z, camL, camT, v);
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (this.flash) {
      g.globalAlpha = Math.max(0, this.flash.t / this.flash.dur) * 0.85;
      g.fillStyle = this.flash.color;
      g.fillRect(0, 0, cw, ch);
      g.globalAlpha = 1;
    }
    if (this.countdown) this._drawCountdown(g, cw, ch);
    if (this.msg) this._drawMessage(g, cw, ch);
    if (v.clip) g.restore();
    if (this.trans) this._drawTrans(g, cw, ch);
    // vídeos que não apareceram neste quadro somem
    for (const sh of this.videos.values()) if (sh.shown && sh.drawn !== this._drawNo) this._hideVideoDom(sh);
  }

  _cdBeep(last) {
    audio.play({ id: last ? '__cd_go' : '__cd', synth: last
      ? { wave: 'square', freq: 1046, dur: 0.45, vol: 0.22, sustain: 0.4, duty: 0.5 }
      : { wave: 'square', freq: 523, dur: 0.18, vol: 0.2, sustain: 0.3, duty: 0.5 } });
  }

  _drawCountdown(g, cw, ch) {
    const cd = this.countdown;
    const txt = cd.n > 0 ? String(cd.n) : cd.fin;
    if (!txt) return;
    const k = Math.min(cw, ch);
    const pop = 1 + Math.max(0, 0.35 - cd.t) * 1.6; // cresce e assenta a cada número
    const alpha = cd.n > 0 ? 1 : Math.max(0, 1 - cd.t * 1.4);
    if (cd.freeze && cd.n > 0) { g.fillStyle = 'rgba(0,0,0,0.28)'; g.fillRect(0, 0, cw, ch); }
    g.save();
    g.globalAlpha = alpha;
    g.translate(cw / 2, ch / 2);
    g.scale(pop, pop);
    const size = Math.round(k * (txt.length > 2 ? 0.16 : 0.3));
    g.font = `900 ${size}px system-ui, -apple-system, Roboto, sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.lineWidth = Math.max(4, size * 0.12);
    g.strokeStyle = '#1b1530';
    g.strokeText(txt, 0, 0);
    g.fillStyle = cd.n > 0 ? '#ffffff' : cd.color;
    g.fillText(txt, 0, 0);
    g.restore();
  }

  _drawTrans(g, cw, ch) {
    const tr = this.trans;
    if (tr.kind === 'none') return;
    const k = tr.dur > 0 ? clamp(tr.phase === 'out' ? tr.t / tr.dur : 1 - tr.t / tr.dur, 0, 1) : 0;
    if (k <= 0) return;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = '#000';
    switch (tr.kind) {
      case 'white':
        g.globalAlpha = k; g.fillStyle = '#fff'; g.fillRect(0, 0, cw, ch); g.globalAlpha = 1;
        break;
      case 'iris': {
        let cx = cw / 2, cy = ch / 2;
        const t = this.cam.follow, v = this.view;
        if (t && !t.dead) {
          const z = this.cam.zoom;
          cx = clamp(v.ox + (t.x - this.camLeft()) * v.scale * z, 0, cw);
          cy = clamp(v.oy + (t.y - this.camTop()) * v.scale * z, 0, ch);
        }
        const R = Math.hypot(Math.max(cx, cw - cx), Math.max(cy, ch - cy)) * (1 - k);
        g.beginPath();
        g.rect(0, 0, cw, ch);
        g.moveTo(cx + R, cy);
        g.arc(cx, cy, Math.max(0, R), 0, Math.PI * 2, true);
        g.fill('evenodd');
        break;
      }
      case 'wipe':
        if (tr.phase === 'out') g.fillRect(0, 0, Math.ceil(cw * k), ch);
        else g.fillRect(Math.floor(cw * (1 - k)), 0, Math.ceil(cw * k) + 1, ch);
        break;
      case 'blocks': {
        const size = Math.ceil(Math.max(cw, ch) / 14);
        const cols = Math.ceil(cw / size), rows = Math.ceil(ch / size);
        for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
          const hsh = ((x * 92821 + y * 68917) % 997) / 997;
          if (hsh < k) g.fillRect(x * size, y * size, size + 1, size + 1);
        }
        break;
      }
      default:
        g.globalAlpha = k; g.fillRect(0, 0, cw, ch); g.globalAlpha = 1;
    }
  }

  _drawDarkness(g, s, z, camL, camT, v) {
    const d = this.dark;
    if (!d || d.amount <= 0.004) return;
    const cw = this.canvas.width, ch = this.canvas.height;
    let c = this._darkCanvas;
    if (!c) { c = this._darkCanvas = document.createElement('canvas'); this._darkG = c.getContext('2d'); }
    if (c.width !== cw || c.height !== ch) { c.width = cw; c.height = ch; }
    const dg = this._darkG;
    dg.setTransform(1, 0, 0, 1, 0, 0);
    dg.globalCompositeOperation = 'source-over';
    dg.clearRect(0, 0, cw, ch);
    dg.globalAlpha = d.amount;
    dg.fillStyle = d.color || '#05060f';
    dg.fillRect(0, 0, cw, ch);
    dg.globalAlpha = 1;
    const lights = [];
    for (const inst of this.instances) {
      if (inst.dead || !inst.visible) continue;
      const st = this.behState(inst, 'light');
      if (!st) continue;
      const layer = this.layerById[inst.layer];
      if (!layer || layer.hud || layer.visible === false) continue;
      const par = layer.parallax ?? 1;
      const p = st.params;
      let r = Math.max(0, Number(p.radius) || 0) * s * z;
      if (p.flicker === true || p.flicker === 'true') {
        const t = this.totalTime * 1 + st.seed;
        r *= 1 + 0.05 * Math.sin(t * 11) + 0.035 * Math.sin(t * 27.3);
      }
      if (r < 1) continue;
      const x = v.ox + (inst.x - camL * par) * s * z, y = v.oy + (inst.y - camT * par) * s * z;
      if (x + r < 0 || y + r < 0 || x - r > cw || y - r > ch) continue;
      lights.push({ x, y, r, k: clamp((Number(p.intensity) || 0) / 100, 0, 1), color: p.color || '#ffffff', glow: clamp((Number(p.glow) || 0) / 100, 0, 1) });
    }
    if (lights.length) {
      dg.globalCompositeOperation = 'destination-out';
      for (const L of lights) {
        const grd = dg.createRadialGradient(L.x, L.y, 0, L.x, L.y, L.r);
        grd.addColorStop(0, `rgba(0,0,0,${L.k})`);
        grd.addColorStop(0.5, `rgba(0,0,0,${L.k * 0.8})`);
        grd.addColorStop(1, 'rgba(0,0,0,0)');
        dg.fillStyle = grd;
        dg.fillRect(L.x - L.r, L.y - L.r, L.r * 2, L.r * 2);
      }
      dg.globalCompositeOperation = 'source-over';
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(c, 0, 0);
    if (lights.length) {
      g.globalCompositeOperation = 'lighter';
      for (const L of lights) {
        if (L.glow <= 0) continue;
        const [r, gg, b] = hexRgb(L.color);
        const grd = g.createRadialGradient(L.x, L.y, 0, L.x, L.y, L.r);
        const a = L.glow * L.k * d.amount;
        grd.addColorStop(0, `rgba(${r},${gg},${b},${a})`);
        grd.addColorStop(1, `rgba(${r},${gg},${b},0)`);
        g.fillStyle = grd;
        g.fillRect(L.x - L.r, L.y - L.r, L.r * 2, L.r * 2);
      }
      g.globalCompositeOperation = 'source-over';
    }
  }

  _drawBoxes(g, s, z, camL, camT, v) {
    g.lineWidth = 1;
    for (const inst of this.instances) {
      if (inst.dead) continue;
      const layer = this.layerById[inst.layer];
      if (!layer || layer.hud) continue;
      const par = layer.parallax ?? 1;
      g.setTransform(s * z, 0, 0, s * z, v.ox - camL * par * s * z, v.oy - camT * par * s * z);
      const b = inst.box();
      const solid = inst.behs.some((x) => x.type === 'solid' || x.type === 'jumpthru');
      g.strokeStyle = solid ? '#4c8dff' : '#3fe08a';
      g.lineWidth = 1 / (s * z);
      g.strokeRect(b.l, b.t, b.w, b.h);
      g.fillStyle = '#ff5a5a';
      g.fillRect(inst.x - 1 / (s * z), inst.y - 1 / (s * z), 2 / (s * z), 2 / (s * z));
    }
  }

  _drawParticles(g, s, z, camL, camT, v) {
    if (!this.particles.list.length) return;
    g.setTransform(s * z, 0, 0, s * z, v.ox - camL * s * z, v.oy - camT * s * z);
    this.particles.draw(g);
  }

  _drawInst(g, inst, x, y) {
    const obj = inst.obj;
    if (inst.blinkT > 0 && Math.floor(inst.blinkT * 12) % 2 === 0) return;
    // vídeo ainda carregando: não mostra nada (nem a foto guardada), para começar direto do início
    const isImg = obj.kind === 'sprite' || obj.kind === 'tiled';
    const img = isImg ? inst.frameImage() : null;
    if (isImg && !img && (inst.videoShare || inst.prevShare)) return;
    let text = null, ratio = null;
    if (obj.kind === 'text') text = this.interp(inst.text, inst, null);
    let value = null, max = null;
    if (obj.kind === 'bar') {
      value = Number(this.eval(obj.props.value || '0', inst, null)) || 0;
      max = Number(this.eval(obj.props.max || '100', inst, null)) || 1;
      ratio = value / max;
    }
    let w = inst.w, h = inst.h, angle = inst.angle, opacity = inst.opacity;
    if (inst.enter) {
      const e = inst.enter;
      if (e.t < 0) return; // ainda esperando para entrar
      const L = enterLook(e.type, e.t / e.dur, Math.max(160, Math.abs(inst.w) * 1.5));
      x += L.dx; y += L.dy; w *= L.s; h *= L.s; angle += L.a; opacity *= L.o;
      if (opacity <= 0.002 || Math.abs(w) < 0.01) return;
    }
    const sh = inst.videoShare;
    if (sh && sh.dom && sh.insts.size === 1 && !this.noDomVideo && img === sh.v) { this._drawVideoDom(g, sh, x, y, w, h, angle, inst.flip, opacity); return; }
    drawKind(g, obj, {
      x, y, w, h, angle, flip: inst.flip, opacity,
      text, ratio, value, max, pressed: inst.pressed, knobX: inst.knobX, knobY: inst.knobY, tint: inst.tint,
    }, img);
  }

  /**
   * Vídeo mostrado pelo próprio navegador (bem mais leve no celular que copiar
   * cada quadro para o canvas): abre um buraco no desenho e põe o <video> atrás,
   * exatamente no lugar e no tamanho do objeto.
   */
  _drawVideoDom(g, sh, x, y, w, h, angle, flip, opacity) {
    const v = sh.v;
    w = Math.abs(w); h = Math.abs(h);
    g.save();
    g.translate(x, y);
    if (angle) g.rotate((angle * Math.PI) / 180);
    if (flip) g.scale(-1, 1);
    const m = g.getTransform();
    g.globalCompositeOperation = 'destination-out';
    g.globalAlpha = Math.min(1, Math.max(0, opacity));
    g.fillRect(-w / 2, -h / 2, w, h);
    g.restore();
    const r = this._vidRect || (this._vidRect = this._videoRect());
    if (!r) return;
    const k = r.k;
    const st = v.style;
    const tf = `matrix(${m.a * k},${m.b * k},${m.c * k},${m.d * k},${m.e * k + r.ox},${m.f * k + r.oy}) translate(${-w / 2}px,${-h / 2}px)`;
    if (sh.tf !== tf) { st.transform = tf; sh.tf = tf; }
    const ws = w + 'px', hs = h + 'px';
    if (st.width !== ws) st.width = ws;
    if (st.height !== hs) st.height = hs;
    const os = String(Math.min(1, opacity));
    if (st.opacity !== os) st.opacity = os;
    sh.drawn = this._drawNo;
    sh.shown = true;
  }
  /** Onde o canvas está, em relação ao elemento que guarda os vídeos. */
  _videoRect() {
    const c = this.canvas, p = c.parentNode;
    if (!p || !p.getBoundingClientRect) return null;
    const cr = c.getBoundingClientRect(), pr = p.getBoundingClientRect();
    if (!c.width || !cr.width) return null;
    return { k: cr.width / c.width, ox: cr.left - pr.left - (p.clientLeft || 0) + (p.scrollLeft || 0), oy: cr.top - pr.top - (p.clientTop || 0) + (p.scrollTop || 0) };
  }
  _hideVideoDom(sh) {
    const st = sh.v.style;
    st.transform = 'none'; st.width = '2px'; st.height = '2px'; st.opacity = '0.01';
    sh.tf = null; sh.shown = false;
  }

  _drawMessage(g, cw, ch) {
    const m = this.msg;
    const s = this.view.scale;
    const pad = 12 * s;
    const w = Math.min(cw - pad * 2, 600 * s);
    const scale = Math.max(1, Math.round(s * 1.5));
    const lineH = 10 * scale;
    // retrato (primeiro quadro do objeto)
    let pimg = null;
    if (m.portrait) {
      const o = this.project.objects[m.portrait];
      const im = o && o.image ? this.images[o.image] : null;
      pimg = im && im.anims[0] && im.anims[0].frames[0] ? im.anims[0].frames[0] : null;
    }
    const minH = pimg ? Math.max(3 * lineH + pad * 2, 64 * s) : 0;
    const psz = pimg ? minH - pad * 2 : 0;
    const tx0 = pad + (pimg ? psz + pad : 0);
    const lines = wrapPixel(m.text, Math.floor((w - tx0 - pad) / scale));
    const h = Math.max(minH, lines.length * lineH + pad * 2);
    const x = (cw - w) / 2;
    const nameH = m.name ? lineH + 8 * s : 0;
    const y = m.pos === 'top' ? pad + nameH : ch - h - pad;
    g.fillStyle = 'rgba(14,14,20,0.94)';
    g.strokeStyle = '#ffffff';
    g.lineWidth = Math.max(2, s * 1.5);
    g.beginPath();
    g.roundRect ? g.roundRect(x, y, w, h, 8 * s) : g.rect(x, y, w, h);
    g.fill(); g.stroke();
    g.imageSmoothingEnabled = false;
    if (m.name) {
      const nw = (m.name.length * 6 - 1) * scale + 14 * s;
      const ny = y - nameH + 2 * s;
      g.fillStyle = '#ffd166';
      g.beginPath();
      g.roundRect ? g.roundRect(x + pad, ny, nw, nameH, 5 * s) : g.rect(x + pad, ny, nw, nameH);
      g.fill();
      drawPixelText(g, m.name, x + pad + 7 * s, ny + 4 * s, { color: '#1b1b1f', scale });
    }
    if (pimg) {
      const iw = pimg.width, ih = pimg.height;
      const k = psz / Math.max(iw, ih);
      g.fillStyle = 'rgba(255,255,255,0.06)';
      g.fillRect(x + pad, y + pad, psz, psz);
      g.drawImage(pimg, x + pad + (psz - iw * k) / 2, y + pad + (psz - ih * k) / 2, iw * k, ih * k);
    }
    // efeito de digitação: revela as letras sem refazer a quebra de linhas
    let left = m.speed > 0 ? Math.floor(m.shown) : Infinity;
    const shown = [];
    for (const ln of lines) {
      if (left <= 0) break;
      shown.push(ln.slice(0, left));
      left -= ln.length + 1;
    }
    drawPixelText(g, shown.join('\n'), x + tx0, y + pad, { color: '#ffffff', scale });
    const done = !(m.speed > 0) || m.shown >= m.text.length;
    if (done && Math.floor(this.totalTime * 2) % 2 === 0) {
      g.fillStyle = '#ffd166';
      g.beginPath();
      g.moveTo(x + w - pad - 8 * s, y + h - pad); g.lineTo(x + w - pad, y + h - pad); g.lineTo(x + w - pad - 4 * s, y + h - pad + 5 * s);
      g.fill();
    }
    if (this.msgQueue.length) {
      drawPixelText(g, '+' + this.msgQueue.length, x + w - pad - 22 * s, y + 5 * s, { color: '#8a8a95', scale: Math.max(1, scale - 1) });
    }
  }

  // ------------------------------------------------------------ sons
  playSound(id, opts) {
    const snd = this.project.sounds[id];
    if (!snd) return;
    if (snd.kind === 'music') { this.playMusic(id); return; }
    audio.play(snd, opts);
  }
  playMusic(id) {
    const snd = this.project.sounds[id];
    if (!snd) return;
    if (snd.data) { audio.playMusicData(snd); return; }
    const song = SONGS[snd.song];
    if (song) audio.playMusic(song, id);
  }

  findScene(ref) {
    const l = String(ref).toLowerCase();
    return this.project.scenes.find((s) => s.id === ref || s.name.toLowerCase() === l);
  }
}

function hexRgb(hex) {
  let h = String(hex || '#ffffff').replace('#', '');
  if (h.length === 3 || h.length === 4) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h.slice(0, 6), 16) || 0;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function wrapPixel(text, maxW) {
  const out = [];
  const charW = 6;
  const maxChars = Math.max(8, Math.floor(maxW / charW));
  for (const para of String(text).split('\n')) {
    let line = '';
    for (const word of para.split(' ')) {
      const t = line ? line + ' ' + word : word;
      if (t.length > maxChars && line) { out.push(line); line = word; } else line = t;
    }
    out.push(line);
  }
  return out;
}
