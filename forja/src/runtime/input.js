// =============================================================================
// runtime/input.js — Toque multitoque, teclado e controle (gamepad).
//
// "Controles" unificados usados pelos comportamentos e blocos:
//   axis {x,y}  -> analógico na tela, setas/WASD ou alavanca do gamepad
//   botões A B C D -> botões na tela, teclado (Espaço/Z, X, C, V) ou gamepad
// Os objetos Analógico/Botão da camada de interface capturam os dedos primeiro.
// =============================================================================

const KEY_NAMES = {
  Space: 'Espaço', Enter: 'Enter', ArrowLeft: 'Esquerda', ArrowRight: 'Direita', ArrowUp: 'Cima', ArrowDown: 'Baixo',
  ShiftLeft: 'Shift', ShiftRight: 'Shift', Escape: 'Esc',
};
export function keyName(code) {
  if (KEY_NAMES[code]) return KEY_NAMES[code];
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  return code;
}

const BTN_KEYS = { A: ['Space', 'KeyZ', 'KeyK'], B: ['KeyX', 'KeyJ'], C: ['KeyC', 'KeyL'], D: ['KeyV', 'KeyI'] };
const PAD_BTN = { A: 0, B: 2, C: 1, D: 3 };

export class Input {
  constructor(canvas, rt) {
    this.canvas = canvas;
    this.rt = rt;
    this.pointers = new Map(); // id -> {x,y,sx,sy,t0,claim,down}
    this.keys = new Set();
    this.keysPressed = new Set();
    this.keysReleased = new Set();
    this.btn = { A: false, B: false, C: false, D: false };
    this.btnPrev = { A: false, B: false, C: false, D: false };
    this.btnTouch = { A: 0, B: 0, C: 0, D: 0 };
    this.axis = { x: 0, y: 0 };
    this.stickAxis = null; // do analógico na tela
    this.tapEvents = [];   // toques que começaram neste quadro (não capturados por controles)
    this.releaseEvents = [];
    this.swipe = null;
    this.lastX = 0; this.lastY = 0; // tela (px do canvas)
    this.anyDown = false;
    this.usedTouch = false;
    this.simulated = { A: false, B: false, C: false, D: false };
    this._bind();
  }

  _bind() {
    const c = this.canvas;
    const pos = (e) => {
      const r = c.getBoundingClientRect();
      return { x: ((e.clientX - r.left) / r.width) * c.width, y: ((e.clientY - r.top) / r.height) * c.height };
    };
    this.onDown = (e) => {
      e.preventDefault();
      if (e.pointerType === 'touch') this.usedTouch = true;
      try { c.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ }
      const p = pos(e);
      const ptr = { id: e.pointerId, x: p.x, y: p.y, sx: p.x, sy: p.y, t0: performance.now(), claim: null, down: true };
      this.pointers.set(e.pointerId, ptr);
      this.lastX = p.x; this.lastY = p.y;
      this.rt.audio?.unlock();
      if (!this.rt.claimPointer(ptr)) this.tapEvents.push(ptr);
    };
    this.onMove = (e) => {
      const ptr = this.pointers.get(e.pointerId);
      if (!ptr) { if (e.pointerType === 'mouse') { const q = pos(e); this.lastX = q.x; this.lastY = q.y; } return; }
      e.preventDefault();
      const p = pos(e);
      ptr.x = p.x; ptr.y = p.y;
      if (!ptr.claim) { this.lastX = p.x; this.lastY = p.y; }
      this.rt.movePointer(ptr);
    };
    this.onUp = (e) => {
      const ptr = this.pointers.get(e.pointerId);
      if (!ptr) return;
      e.preventDefault();
      ptr.down = false;
      this.pointers.delete(e.pointerId);
      this.rt.releasePointer(ptr);
      if (!ptr.claim) {
        this.releaseEvents.push(ptr);
        const dx = ptr.x - ptr.sx, dy = ptr.y - ptr.sy;
        const dt = performance.now() - ptr.t0;
        const min = Math.min(c.width, c.height) * 0.08;
        if (dt < 600 && Math.hypot(dx, dy) > min) {
          this.swipe = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
        }
      }
    };
    this.onKeyDown = (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      if (!this.keys.has(e.code)) this.keysPressed.add(e.code);
      this.keys.add(e.code);
      this.rt.audio?.unlock();
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    };
    this.onKeyUp = (e) => {
      this.keys.delete(e.code);
      this.keysReleased.add(e.code);
    };
    this.onBlur = () => { this.keys.clear(); };
    c.addEventListener('pointerdown', this.onDown);
    c.addEventListener('pointermove', this.onMove);
    c.addEventListener('pointerup', this.onUp);
    c.addEventListener('pointercancel', this.onUp);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
  }

  destroy() {
    const c = this.canvas;
    c.removeEventListener('pointerdown', this.onDown);
    c.removeEventListener('pointermove', this.onMove);
    c.removeEventListener('pointerup', this.onUp);
    c.removeEventListener('pointercancel', this.onUp);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
  }

  /** Chamado no início de cada quadro lógico. */
  update() {
    // gamepad
    let gx = 0, gy = 0;
    const padBtn = { A: false, B: false, C: false, D: false };
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const gp of pads) {
      if (!gp) continue;
      const ax = gp.axes[0] || 0, ay = gp.axes[1] || 0;
      if (Math.abs(ax) > 0.2) gx = ax;
      if (Math.abs(ay) > 0.2) gy = ay;
      if (gp.buttons[14]?.pressed) gx = -1;
      if (gp.buttons[15]?.pressed) gx = 1;
      if (gp.buttons[12]?.pressed) gy = -1;
      if (gp.buttons[13]?.pressed) gy = 1;
      for (const k of Object.keys(PAD_BTN)) if (gp.buttons[PAD_BTN[k]]?.pressed) padBtn[k] = true;
    }
    // teclado
    let kx = 0, ky = 0;
    if (this.keys.has('ArrowLeft') || this.keys.has('KeyA')) kx -= 1;
    if (this.keys.has('ArrowRight') || this.keys.has('KeyD')) kx += 1;
    if (this.keys.has('ArrowUp') || this.keys.has('KeyW')) ky -= 1;
    if (this.keys.has('ArrowDown') || this.keys.has('KeyS')) ky += 1;
    if (kx && ky) { kx *= Math.SQRT1_2; ky *= Math.SQRT1_2; }

    if (this.stickAxis && (this.stickAxis.x || this.stickAxis.y)) { this.axis.x = this.stickAxis.x; this.axis.y = this.stickAxis.y; }
    else if (kx || ky) { this.axis.x = kx; this.axis.y = ky; }
    else { this.axis.x = gx; this.axis.y = gy; }

    for (const k of Object.keys(this.btn)) {
      this.btnPrev[k] = this.btn[k];
      this.btn[k] = this.btnTouch[k] > 0 || padBtn[k] || BTN_KEYS[k].some((c) => this.keys.has(c)) || this.simulated[k];
    }
  }

  /** Fim do quadro: limpa os eventos de borda. */
  endFrame() {
    this.keysPressed.clear();
    this.keysReleased.clear();
    this.tapEvents.length = 0;
    this.releaseEvents.length = 0;
    this.swipe = null;
    for (const k of Object.keys(this.simulated)) this.simulated[k] = false;
  }

  pressed(k) { return this.btn[k] && !this.btnPrev[k]; }
  released(k) { return !this.btn[k] && this.btnPrev[k]; }
  down(k) { return this.btn[k]; }

  keyDown(name) { for (const c of this.keys) if (keyName(c) === name) return true; return false; }
  keyPressed(name) { for (const c of this.keysPressed) if (keyName(c) === name) return true; return false; }

  /** Algum dedo livre (não usado por controles) está na tela? */
  freePointers() { return [...this.pointers.values()].filter((p) => !p.claim); }
}
