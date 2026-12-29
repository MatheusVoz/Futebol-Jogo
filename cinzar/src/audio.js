// Som 100% sintetizado: efeitos de luta e trilha original de percussão.
let ac, master, sfxG, musG, noiseB, timer, step = 0, next = 0, mode = null;
export const vol = { music: 0.6, sfx: 0.9 };

export function unlock() {
  if (!ac) {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    const c = ac.createDynamicsCompressor(); c.connect(ac.destination); master = ac.createGain(); master.gain.value = 0.8; master.connect(c);
    sfxG = ac.createGain(); musG = ac.createGain(); sfxG.connect(master); musG.connect(master); setVol();
    noiseB = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noiseB.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    next = ac.currentTime + 0.1; timer = setInterval(sched, 60);
  }
  if (ac.state === 'suspended' && !document.hidden) ac.resume();
}
export function setVol() { if (ac) { sfxG.gain.value = vol.sfx; musG.gain.value = vol.music * 0.55; } }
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
  boom: t => { tone(sfxG, t, 'sine', 95, 24, 0.85, 1); noise(sfxG, t, 'lowpass', 1700, 70, 0.75, 0.9); },
  vidra: t => { for (let i = 0; i < 5; i++) tone(sfxG, t + i * 0.05, 'sine', 1100 + i * 130, 1900, 0.13, 0.16); },
  badalo: t => { for (const [f, v, d] of [[98, 0.7, 1.3], [196, 0.35, 1.1], [235, 0.25, 0.9], [294, 0.2, 0.7], [523, 0.12, 0.5]]) tone(sfxG, t, 'sine', f, f * 0.985, d, v); noise(sfxG, t, 'bandpass', 900, 300, 0.09, 0.5); },
  guara: t => { tone(sfxG, t, 'sawtooth', 190, 70, 0.4, 0.35); tone(sfxG, t, 'sawtooth', 143, 60, 0.4, 0.25); noise(sfxG, t, 'bandpass', 900, 300, 0.35, 0.5, 3); },
  arraia: t => noise(sfxG, t, 'lowpass', 400, 2600, 0.75, 0.65),
  veu: t => { tone(sfxG, t, 'sine', 330, 52, 0.75, 0.5); tone(sfxG, t, 'sine', 337, 55, 0.75, 0.4); },
  zarkun: t => { noise(sfxG, t, 'lowpass', 900, 200, 0.4, 0.8); tone(sfxG, t, 'sawtooth', 115, 48, 0.35, 0.3); },
  bell: t => { for (const [f, g] of [[220, 0.4], [447, 0.25], [671, 0.15], [1190, 0.08]]) tone(sfxG, t, 'sine', f, f * 0.995, 1.5, g); },
};
export function sfx(n) { if (ac && ac.state === 'running' && FX[n]) FX[n](ac.currentTime + 0.001); }
export function music(m) { if (mode !== m) { mode = m; step = 0; } }

const N = n => 55 * Math.pow(2, n / 12);
const TR = {
  menu: { bpm: 84, bass: [0, , , , , , 0, , 1, , , , , , -4, ,], kick: 'x.....x...x.....', tick: '....x.......x..x', pad: [[0, 7, 13], [1, 8, 12], [-4, 3, 8], [-2, 5, 10]] },
  luta: { bpm: 138, bass: [0, , 0, 12, , 0, 1, , 0, , 0, 10, , 8, 7, 1], kick: 'x..x..x.x..x.xx.', tick: 'x.xxx.xxx.xxx.xx', clap: '....x.......x...', pad: [[0, 7], [1, 8], [0, 7], [-4, 3]], lead: [24, , , 25, , 24, , , 19, , , 20, , , 17, ,] },
  chefe: { bpm: 152, bass: [0, 0, , 0, 6, , 0, 0, , 0, 7, 6, , 1, 0, 1], kick: 'x.xx..x.x.xx..xx', tick: 'xxxxxxxxxxxxxxxx', clap: '....x..x....x.x.', pad: [[0, 6, 12], [1, 7, 13], [3, 9], [-1, 5]], lead: [24, , 30, , 25, , 24, , , 31, , 30, , 25, , ,] },
};
function sched() {
  if (ac.state !== 'running') return; if (next < ac.currentTime) next = ac.currentTime + 0.05;
  while (next < ac.currentTime + 0.2) {
    const m = TR[mode];
    if (m) {
      const s = step % 16, bar = (step >> 4), tr = m.pad[(bar >> 1) % m.pad.length][0], d = 60 / m.bpm / 4, t = next;
      if (m.kick[s] === 'x') { tone(musG, t, 'sine', 118, 40, 0.3, 0.85); noise(musG, t, 'lowpass', 700, 200, 0.05, 0.3); }
      if (m.tick[s] === 'x') noise(musG, t, 'highpass', 7000, 8000, 0.035, s % 4 ? 0.07 : 0.14);
      if (m.clap && m.clap[s] === 'x') { noise(musG, t, 'bandpass', 1500, 1100, 0.14, 0.5, 0.9); tone(musG, t, 'triangle', 240, 150, 0.1, 0.3); }
      const b = m.bass[s]; if (b !== undefined) tone(musG, t, 'sawtooth', N(b + tr), N(b + tr) * 0.99, d * 1.5, 0.2);
      if (s === 0 && bar % 2 === 0) for (const n of m.pad[(bar >> 1) % m.pad.length]) { tone(musG, t, 'triangle', N(n + 24), N(n + 24), d * 31, 0.085, 0.5); }
      const l = m.lead && (bar >> 2) % 2 ? m.lead[s] : undefined; if (l !== undefined) tone(musG, t, 'square', N(l + tr), N(l + tr), d * 1.8, 0.055);
      next += d;
    } else next += 0.1;
    step++;
  }
}
