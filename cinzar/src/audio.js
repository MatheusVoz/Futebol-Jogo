// Efeitos de luta sintetizados e trilha original.
let ac, master, sfxG, musG, noiseB, mode = null;
export const vol = { music: 0.6, sfx: 0.9, geral: 1 };

export function unlock() {
  if (!ac) {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    const c = ac.createDynamicsCompressor(); c.connect(ac.destination); master = ac.createGain(); master.gain.value = 0.8; master.connect(c);
    sfxG = ac.createGain(); musG = ac.createGain(); sfxG.connect(master); musG.connect(master); setVol();
    noiseB = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noiseB.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    setTimeout(play, 60); setTimeout(prepara, 1500);
  }
  if (ac.state === 'suspended' && !document.hidden) ac.resume();
}
export function setVol() { if (ac) { master.gain.value = 0.8 * vol.geral; sfxG.gain.value = vol.sfx; musG.gain.value = vol.music * 0.8; } }
document.addEventListener('visibilitychange', () => { if (ac) document.hidden ? ac.suspend() : ac.resume(); });

function tone(out, t, type, f0, f1, dur, g, atk = 0.003) {
  const o = ac.createOscillator(), a = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  a.gain.setValueAtTime(0.0001, t); a.gain.linearRampToValueAtTime(g, t + atk); a.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(a); a.connect(out); o.start(t); o.stop(t + dur + 0.02);
}
function noise(out, t, type, f0, f1, dur, g, q = 1) {
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), a = ac.createGain(); s.buffer = noiseB; s.loop = true; f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur); a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(a); a.connect(out); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
}

const FX = {
  whoosh: t => noise(sfxG, t, 'bandpass', 500, 2200, 0.14, 0.3, 1.6),
  hit: t => { tone(sfxG, t, 'sine', 210, 55, 0.14, 0.8); noise(sfxG, t, 'lowpass', 3600, 500, 0.09, 0.6); },
  heavy: t => { tone(sfxG, t, 'sine', 150, 32, 0.38, 1); noise(sfxG, t, 'lowpass', 2600, 160, 0.26, 0.8); tone(sfxG, t, 'square', 90, 40, 0.12, 0.2); },
  block: t => { tone(sfxG, t, 'triangle', 780, 520, 0.1, 0.35); noise(sfxG, t, 'highpass', 2500, 1800, 0.06, 0.3); },
  dash: t => noise(sfxG, t, 'bandpass', 1800, 350, 0.22, 0.4, 0.9),
  jump: t => tone(sfxG, t, 'sine', 180, 420, 0.13, 0.22),
  ui: t => tone(sfxG, t, 'triangle', 520, 700, 0.07, 0.25),
  ok: t => { tone(sfxG, t, 'triangle', 440, 440, 0.09, 0.3); tone(sfxG, t + 0.07, 'triangle', 660, 660, 0.16, 0.3); },
  charge: t => { tone(sfxG, t, 'sawtooth', 70, 460, 0.8, 0.2, 0.3); noise(sfxG, t, 'bandpass', 300, 4200, 0.8, 0.3, 2); },
  charge2: t => { tone(sfxG, t, 'sawtooth', 160, 720, 0.17, 0.16, 0.04); noise(sfxG, t, 'bandpass', 700, 4800, 0.17, 0.32, 2); },
  parry: t => { tone(sfxG, t, 'triangle', 1320, 1300, 0.35, 0.4); tone(sfxG, t, 'triangle', 1980, 1960, 0.3, 0.25); noise(sfxG, t, 'highpass', 4000, 3000, 0.08, 0.4); },
  boom: t => { tone(sfxG, t, 'sine', 95, 24, 0.85, 1); noise(sfxG, t, 'lowpass', 1700, 70, 0.75, 0.9); },
  zeca: t => { for (let i = 0; i < 5; i++) { noise(sfxG, t + i * 0.035, 'highpass', 5200 - i * 500, 1500, 0.06, 0.45); tone(sfxG, t + i * 0.035, 'sawtooth', 1500 - i * 120, 180, 0.07, 0.14); } },
  tobias: t => { tone(sfxG, t, 'sine', 120, 34, 0.6, 1); noise(sfxG, t, 'lowpass', 700, 120, 0.5, 0.9); },
  maia: t => { tone(sfxG, t, 'sawtooth', 190, 70, 0.4, 0.35); tone(sfxG, t, 'sawtooth', 143, 60, 0.4, 0.25); noise(sfxG, t, 'bandpass', 900, 300, 0.35, 0.5, 3); },
  marina: t => noise(sfxG, t, 'lowpass', 400, 2600, 0.75, 0.65),
  dante: t => { tone(sfxG, t, 'sine', 330, 52, 0.75, 0.5); tone(sfxG, t, 'sine', 337, 55, 0.75, 0.4); },
  barao: t => { noise(sfxG, t, 'lowpass', 900, 200, 0.4, 0.8); tone(sfxG, t, 'sawtooth', 115, 48, 0.35, 0.3); },
  item: t => { [523, 659, 784, 1047].forEach((f, i) => tone(sfxG, t + i * 0.06, 'triangle', f, f, 0.2, 0.32)); },
  cai: t => { tone(sfxG, t, 'sine', 1500, 500, 0.6, 0.16, 0.05); tone(sfxG, t, 'triangle', 1510, 504, 0.6, 0.08, 0.05); },
  bell: t => { for (const [f, g] of [[220, 0.4], [447, 0.25], [671, 0.15], [1190, 0.08]]) tone(sfxG, t, 'sine', f, f * 0.995, 1.5, g); },
};
// cada efeito é desenhado uma vez só, numa folga, e depois apenas tocado: nada é montado no meio do golpe
const DUR = { heavy: 0.5, charge: 0.9, boom: 1, zeca: 0.35, tobias: 0.7, maia: 0.5, marina: 0.85, dante: 0.85, barao: 0.5, bell: 1.6, item: 0.6, cai: 0.7, parry: 0.45 }, som = {};
async function prepara() {
  const real = ac, saida = sfxG; for (const n in FX) { await new Promise(r => setTimeout(r, 25)); try { const o = new OfflineAudioContext(1, Math.ceil((DUR[n] || 0.32) * 24000), 24000); ac = o; sfxG = o.destination; FX[n](0); ac = real; sfxG = saida; const b = await o.startRendering(); som[n] = b; } catch { /* fica o jeito direto */ } ac = real; sfxG = saida; }
}
const ult = {};
export function sfx(n) {
  if (!ac || ac.state !== 'running' || !FX[n]) return; const t = ac.currentTime; if (t - (ult[n] ?? -1) < 0.035) return; ult[n] = t;
  if (som[n]) { const s = ac.createBufferSource(); s.buffer = som[n]; s.connect(sfxG); s.start(); } else FX[n](t + 0.001);
}
// trilha: uma música para cada situação (tools/musica.py). Só a atual fica na memória.
// 'vitoria' e 'derrota' tocam uma vez e passam para a música de escolha.
const UMA = { vitoria: 'escolha', derrota: 'escolha' }; const buf = {}; let src = null, srcG = null, playing = null;
function load(m) { return buf[m] ||= new Promise((ok, no) => { const e = document.createElement('script'); e.async = true; e.src = `musica-${m}.js`; e.onerror = no; e.onload = () => { e.remove(); const b = atob(window.__MUS[m]), a = new Uint8Array(b.length); delete window.__MUS[m]; for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); ac.decodeAudioData(a.buffer, ok, no); }; document.head.append(e); }); }
export function music(m) { if (mode === m) return; mode = m; if (ac) play(); }
export const nowPlaying = () => playing, musicaPedida = () => mode;
// deixa a próxima música pronta sem trocar a atual
export const prepMusica = m => { if (ac) load(m).catch(() => { delete buf[m]; }); };
async function play() {
  const m = mode; if (!m || playing === m) return; if (src) { const t = ac.currentTime; srcG.gain.setValueAtTime(1, t); srcG.gain.linearRampToValueAtTime(0.0001, t + 0.3); src.onended = null; src.stop(t + 0.32); src = null; playing = null; }
  let b; try { b = await load(m); } catch { delete buf[m]; return; } if (mode !== m || playing === m) return;
  src = ac.createBufferSource(); srcG = ac.createGain(); src.buffer = b; src.loop = !UMA[m]; src.connect(srcG); srcG.connect(musG); src.start(); playing = m;
  if (UMA[m]) src.onended = () => { if (mode === m) music(UMA[m]); }; for (const k in buf) if (k !== m && !UMA[k]) delete buf[k];
}
