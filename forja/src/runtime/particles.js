// =============================================================================
// runtime/particles.js — Efeitos de partículas prontos (explosão, brilho...).
// =============================================================================

export const PARTICLE_PRESETS = {
  explosao: { label: 'Explosão', count: 26, speed: [60, 220], life: [0.3, 0.7], size: [2, 5], colors: ['#fff3b0', '#ffb347', '#ff6b35', '#c0392b', '#555'], gravity: 0, drag: 2.5, shape: 'square', shrink: true },
  brilho: { label: 'Brilho', count: 12, speed: [30, 90], life: [0.3, 0.6], size: [1, 3], colors: ['#ffffff', '#fff6a1', '#ffd84a'], gravity: -20, drag: 2, shape: 'star', shrink: true },
  poeira: { label: 'Poeira', count: 8, speed: [15, 50], life: [0.25, 0.5], size: [2, 4], colors: ['#e8dcc4', '#cbbd9e'], gravity: -10, drag: 3, shape: 'circle', angle: [180, 360], shrink: true },
  fumaca: { label: 'Fumaça', count: 10, speed: [10, 35], life: [0.6, 1.2], size: [4, 8], colors: ['#9aa0a6', '#6b7075', '#c9ccd0'], gravity: -40, drag: 1, shape: 'circle', fade: true, grow: true },
  confete: { label: 'Confete', count: 40, speed: [80, 220], life: [0.8, 1.6], size: [2, 4], colors: ['#ff4d6d', '#ffd166', '#06d6a0', '#118ab2', '#9b5de5'], gravity: 260, drag: 1.2, shape: 'square', angle: [200, 340], spin: true },
  faiscas: { label: 'Faíscas', count: 14, speed: [90, 240], life: [0.15, 0.4], size: [1, 2], colors: ['#ffffff', '#ffe066', '#ffa94d'], gravity: 200, drag: 1, shape: 'line' },
  coracoes: { label: 'Corações', count: 6, speed: [20, 50], life: [0.6, 1], size: [3, 4], colors: ['#ff4d6d', '#ff8fa3'], gravity: -60, drag: 1, shape: 'heart', angle: [230, 310], fade: true },
  bolhas: { label: 'Bolhas', count: 8, speed: [10, 40], life: [0.6, 1.2], size: [2, 4], colors: ['#bde0fe', '#a2d2ff'], gravity: -80, drag: 1, shape: 'ring', fade: true },
  fogo: { label: 'Fogo', count: 14, speed: [20, 60], life: [0.3, 0.7], size: [2, 5], colors: ['#fff3b0', '#ffd166', '#ff8c42', '#e63946'], gravity: -120, drag: 2, shape: 'circle', angle: [240, 300], shrink: true },
  sangue: { label: 'Gosma', count: 12, speed: [40, 130], life: [0.4, 0.8], size: [2, 3], colors: ['#7bd389', '#38b000'], gravity: 300, drag: 1, shape: 'square' },
};

const R = (a, b) => a + Math.random() * (b - a);

export class Particles {
  constructor() { this.list = []; }
  clear() { this.list.length = 0; }

  emit(preset, x, y, opts = {}) {
    const p = PARTICLE_PRESETS[preset] || PARTICLE_PRESETS.brilho;
    const n = Math.round((opts.count ?? p.count) * (opts.scale ?? 1));
    const [a0, a1] = p.angle || [0, 360];
    for (let i = 0; i < n; i++) {
      if (this.list.length > 1500) this.list.shift();
      const ang = (R(a0, a1) * Math.PI) / 180;
      const sp = R(p.speed[0], p.speed[1]);
      const life = R(p.life[0], p.life[1]);
      this.list.push({
        x, y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp,
        life, max: life, size: R(p.size[0], p.size[1]),
        color: opts.color || p.colors[Math.floor(Math.random() * p.colors.length)],
        p, rot: Math.random() * 6.28, vr: p.spin ? R(-10, 10) : 0,
      });
    }
  }

  update(dt) {
    const L = this.list;
    let w = 0;
    for (let i = 0; i < L.length; i++) {
      const q = L[i];
      q.life -= dt;
      if (q.life <= 0) continue;
      const d = Math.max(0, 1 - q.p.drag * dt);
      q.vx *= d; q.vy *= d;
      q.vy += (q.p.gravity || 0) * dt;
      q.x += q.vx * dt; q.y += q.vy * dt;
      q.rot += q.vr * dt;
      L[w++] = q;
    }
    L.length = w;
  }

  draw(ctx) {
    for (const q of this.list) {
      const t = q.life / q.max;
      let s = q.size;
      if (q.p.shrink) s *= t;
      if (q.p.grow) s *= 1 + (1 - t) * 1.5;
      ctx.globalAlpha = q.p.fade ? Math.min(1, t * 1.5) : 1;
      ctx.fillStyle = q.color;
      ctx.strokeStyle = q.color;
      switch (q.p.shape) {
        case 'circle':
          ctx.beginPath(); ctx.arc(q.x, q.y, Math.max(0.5, s / 2), 0, 6.283); ctx.fill(); break;
        case 'ring':
          ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(q.x, q.y, Math.max(0.5, s), 0, 6.283); ctx.stroke(); break;
        case 'line':
          ctx.lineWidth = Math.max(1, s);
          ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.lineTo(q.x - q.vx * 0.03, q.y - q.vy * 0.03); ctx.stroke(); break;
        case 'star':
          ctx.fillRect(q.x - s, q.y - 0.5, s * 2, 1); ctx.fillRect(q.x - 0.5, q.y - s, 1, s * 2);
          ctx.fillRect(q.x - s / 3, q.y - s / 3, (s * 2) / 3, (s * 2) / 3); break;
        case 'heart': {
          const u = s / 3;
          ctx.fillRect(q.x - 2 * u, q.y - u, u * 1.6, u * 1.6); ctx.fillRect(q.x + 0.4 * u, q.y - u, u * 1.6, u * 1.6);
          ctx.fillRect(q.x - 1.5 * u, q.y, u * 3, u); ctx.fillRect(q.x - u * 0.6, q.y + u, u * 1.2, u); break;
        }
        default:
          if (q.vr) {
            ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.rot); ctx.fillRect(-s / 2, -s / 4, s, s / 2); ctx.restore();
          } else ctx.fillRect(q.x - s / 2, q.y - s / 2, s, s);
      }
    }
    ctx.globalAlpha = 1;
  }
}
