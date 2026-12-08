// Captura de gestos (toque e mouse): registra o traço do dedo com tempos.
export class SwipeInput {
  constructor(el) {
    this.el = el; this.active = false; this.points = []; this.enabled = false;
    this.onStart = null; this.onMove = null; this.onEnd = null;
    const pos = (e) => ({ x: e.clientX, y: e.clientY, t: performance.now() });
    el.addEventListener('pointerdown', (e) => {
      if (!this.enabled || this.active) return;
      this.active = true; this.id = e.pointerId; this.points = [pos(e)];
      try { el.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ }
      this.onStart && this.onStart(this.points);
    });
    el.addEventListener('pointermove', (e) => {
      if (!this.active || e.pointerId !== this.id) return;
      const p = pos(e); const l = this.points[this.points.length - 1];
      if (Math.hypot(p.x - l.x, p.y - l.y) < 2) return;
      this.points.push(p);
      this.onMove && this.onMove(this.points);
    });
    const end = (e) => {
      if (!this.active || e.pointerId !== this.id) return;
      this.active = false;
      const p = pos(e); const l = this.points[this.points.length - 1];
      if (Math.hypot(p.x - l.x, p.y - l.y) >= 2) this.points.push(p);
      this.onEnd && this.onEnd(this.points);
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', (e) => { if (this.active && e.pointerId === this.id) { this.active = false; this.onEnd && this.onEnd([]); } });
  }
  cancel() { this.active = false; this.points = []; }
}

// Desenha o traço na tela (camada 2D por cima do 3D), no estilo de linha brilhante com alvo na ponta.
export class SwipeOverlay {
  constructor() {
    this.c = document.createElement('canvas');
    Object.assign(this.c.style, { position: 'fixed', inset: '0', width: '100%', height: '100%', pointerEvents: 'none', zIndex: '5' });
    document.body.appendChild(this.c);
    this.g = this.c.getContext('2d');
    this.pts = []; this.alpha = 0;
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }
  resize() { const d = Math.min(2, window.devicePixelRatio || 1); this.d = d; this.c.width = innerWidth * d; this.c.height = innerHeight * d; }
  set(pts, start) { this.pts = pts.slice(); this.start = start; this.alpha = 1; this.draw(); }
  fade() { this.fading = true; }
  clear() { this.pts = []; this.alpha = 0; this.fading = false; this.draw(); }
  update(dt) { if (this.fading && this.alpha > 0) { this.alpha = Math.max(0, this.alpha - dt * 3); this.draw(); } }
  draw() {
    const g = this.g, d = this.d;
    g.clearRect(0, 0, this.c.width, this.c.height);
    if (this.pts.length < 2 || this.alpha <= 0) return;
    g.save(); g.scale(d, d); g.globalAlpha = this.alpha;
    g.lineCap = 'round'; g.lineJoin = 'round';
    const path = () => { g.beginPath(); const s = this.start || this.pts[0]; g.moveTo(s.x, s.y); for (const p of this.pts) g.lineTo(p.x, p.y); };
    g.strokeStyle = 'rgba(255,255,255,0.25)'; g.lineWidth = 16; path(); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.95)'; g.lineWidth = 7; path(); g.stroke();
    const e = this.pts[this.pts.length - 1];
    const gr = g.createRadialGradient(e.x, e.y, 2, e.x, e.y, 26);
    gr.addColorStop(0, 'rgba(255,255,255,0.95)'); gr.addColorStop(0.7, 'rgba(230,240,235,0.85)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(e.x, e.y, 26, 0, Math.PI * 2); g.fill();
    g.restore();
  }
}
