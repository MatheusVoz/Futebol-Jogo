// =============================================================================
// runtime/motion.js — Efeitos de início (o objeto entra na cena com fade, zoom,
// deslizando...) e animação de movimento por keyframes (como no CapCut).
//
// Keyframe: { t (segundos), x, y (deslocamento a partir de onde o objeto foi
// colocado), a (giro em graus), s (tamanho, 1 = normal), o (opacidade 0..1) }.
// motion: { keys: [...], dur, loop: 'loop'|'once'|'pingpong', smooth: true }
// =============================================================================

export const ENTER_EFFECTS = [
  { value: 'none', label: 'Nenhum' },
  { value: 'fade', label: 'Fade in (aparece aos poucos)' },
  { value: 'zoom', label: 'Zoom (cresce do nada)' },
  { value: 'pop', label: 'Pulo (cresce e balança)' },
  { value: 'left', label: 'Entra pela esquerda' },
  { value: 'right', label: 'Entra pela direita' },
  { value: 'top', label: 'Cai de cima' },
  { value: 'bottom', label: 'Sobe de baixo' },
  { value: 'spin', label: 'Gira e aparece' },
  { value: 'drop', label: 'Cai quicando' },
];

const easeOut = (k) => 1 - Math.pow(1 - k, 3);
const easeBack = (k) => { const c = 1.70158, c3 = c + 1; return 1 + c3 * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); };
const easeBounce = (k) => {
  const n = 7.5625, d = 2.75;
  if (k < 1 / d) return n * k * k;
  if (k < 2 / d) return n * (k -= 1.5 / d) * k + 0.75;
  if (k < 2.5 / d) return n * (k -= 2.25 / d) * k + 0.9375;
  return n * (k -= 2.625 / d) * k + 0.984375;
};

/** Como desenhar o objeto no ponto k (0 = começo, 1 = já entrou). */
export function enterLook(type, k, dist = 260) {
  const r = { dx: 0, dy: 0, s: 1, a: 0, o: 1 };
  if (k >= 1) return r;
  const e = easeOut(Math.max(0, k));
  switch (type) {
    case 'fade': r.o = Math.max(0, k); break;
    case 'zoom': r.s = e; r.o = Math.min(1, k * 3); break;
    case 'pop': r.s = Math.max(0, easeBack(Math.max(0, k))); break;
    case 'left': r.dx = -dist * (1 - e); break;
    case 'right': r.dx = dist * (1 - e); break;
    case 'top': r.dy = -dist * (1 - e); break;
    case 'bottom': r.dy = dist * (1 - e); break;
    case 'spin': r.a = -360 * (1 - e); r.s = e; break;
    case 'drop': r.dy = -dist * (1 - easeBounce(Math.max(0, k))); break;
    default: break;
  }
  return r;
}

// ---------------------------------------------------------------- keyframes
const lerp = (a, b, k) => a + (b - a) * k;
const cat = (p0, p1, p2, p3, k) => { const k2 = k * k, k3 = k2 * k; return 0.5 * (2 * p1 + (-p0 + p2) * k + (2 * p0 - 5 * p1 + 4 * p2 - p3) * k2 + (-p0 + 3 * p1 - 3 * p2 + p3) * k3); };
const smoothK = (k) => k * k * (3 - 2 * k);
const FIELDS = ['x', 'y', 'a', 's', 'o'];
const DEF = { x: 0, y: 0, a: 0, s: 1, o: 1 };

/** Valor do movimento no tempo t (segundos desde o começo). */
export function motionAt(m, t) {
  const keys = (m && m.keys ? m.keys : []).slice().sort((a, b) => a.t - b.t);
  if (!keys.length) return { ...DEF };
  const val = (k, f) => (k[f] ?? DEF[f]);
  if (keys.length === 1) { const o = {}; for (const f of FIELDS) o[f] = val(keys[0], f); return o; }
  const dur = Math.max(0.1, m.dur || keys[keys.length - 1].t || 1);
  const loop = m.loop || 'loop';
  // posição no tempo
  if (loop === 'loop') t = ((t % dur) + dur) % dur;
  else if (loop === 'pingpong') { const q = ((t % (dur * 2)) + dur * 2) % (dur * 2); t = q > dur ? dur * 2 - q : q; }
  else t = Math.min(t, dur);
  // repetir: o último keyframe emenda no primeiro (no tempo dur)
  const list = loop === 'loop' ? [...keys, { ...keys[0], t: dur + keys[0].t }] : keys;
  if (t <= list[0].t) { if (loop !== 'loop') { const o = {}; for (const f of FIELDS) o[f] = val(list[0], f); return o; } t += dur; }
  let i = list.length - 2;
  for (let j = 0; j < list.length - 1; j++) if (t < list[j + 1].t) { i = j; break; }
  const A = list[i], B = list[i + 1];
  const span = Math.max(1e-6, B.t - A.t);
  const k = Math.max(0, Math.min(1, (t - A.t) / span));
  const n = list.length;
  const get = (idx) => {
    if (loop === 'loop') { const base = idx < 0 ? n - 1 + idx : idx >= n ? idx - (n - 1) : idx; return list[Math.max(0, Math.min(n - 1, base))]; }
    return list[Math.max(0, Math.min(n - 1, idx))];
  };
  const P0 = get(i - 1), P3 = get(i + 2);
  const o = {};
  for (const f of FIELDS) {
    const a = val(A, f), b = val(B, f);
    if (m.smooth !== false && (f === 'x' || f === 'y')) o[f] = cat(val(P0, f), a, b, val(P3, f), k);
    else o[f] = lerp(a, b, m.smooth !== false ? smoothK(k) : k);
  }
  return o;
}

/** Movimentos prontos (raio/tamanho em pixels do jogo). */
export function motionPreset(id, R = 60) {
  const ring = (n, fx) => Array.from({ length: n }, (_, i) => fx(i, n));
  switch (id) {
    case 'circle': return { dur: 3, loop: 'loop', smooth: true, keys: ring(8, (i, n) => ({ t: (3 * i) / n, x: Math.round(Math.sin((i / n) * Math.PI * 2) * R), y: Math.round(-Math.cos((i / n) * Math.PI * 2) * R) + R, a: 0, s: 1, o: 1 })) };
    case 'eight': return { dur: 4, loop: 'loop', smooth: true, keys: ring(8, (i, n) => { const q = (i / n) * Math.PI * 2; return { t: (4 * i) / n, x: Math.round(Math.sin(q) * R * 1.4), y: Math.round(Math.sin(q * 2) * R * 0.6), a: 0, s: 1, o: 1 }; }) };
    case 'side': return { dur: 2.4, loop: 'pingpong', smooth: true, keys: [{ t: 0, x: 0, y: 0 }, { t: 2.4, x: R * 2, y: 0 }] };
    case 'updown': return { dur: 2, loop: 'pingpong', smooth: true, keys: [{ t: 0, x: 0, y: 0 }, { t: 2, x: 0, y: -R }] };
    case 'jump': return { dur: 1.2, loop: 'loop', smooth: false, keys: [{ t: 0, x: 0, y: 0, s: 1 }, { t: 0.15, x: 0, y: 0, s: 0.92 }, { t: 0.5, x: 0, y: -R, s: 1.05 }, { t: 0.85, x: 0, y: 0, s: 1 }] };
    case 'spin': return { dur: 2, loop: 'loop', smooth: false, keys: [{ t: 0, a: 0 }, { t: 1, a: 180 }] };
    case 'pulse': return { dur: 1.2, loop: 'pingpong', smooth: true, keys: [{ t: 0, s: 1 }, { t: 1.2, s: 1.2 }] };
    case 'blink': return { dur: 1, loop: 'pingpong', smooth: true, keys: [{ t: 0, o: 1 }, { t: 1, o: 0.2 }] };
    default: return null;
  }
}

export const MOTION_PRESETS = [
  { value: 'circle', label: 'Círculo' },
  { value: 'eight', label: 'Oito' },
  { value: 'side', label: 'Vai e volta' },
  { value: 'updown', label: 'Sobe e desce' },
  { value: 'jump', label: 'Pulinho' },
  { value: 'spin', label: 'Girar' },
  { value: 'pulse', label: 'Pulsar' },
  { value: 'blink', label: 'Piscar' },
];
