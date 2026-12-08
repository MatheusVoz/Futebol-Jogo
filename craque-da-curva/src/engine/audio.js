// Sons (WebAudio): chute, trave, rede, apito e interface sintetizados; torcida com gravações reais:
//   crowd_roar.mp3: "Arrowhead Stadium crowd noise", de Kj1595, Wikimedia Commons, CC BY-SA 4.0
//   crowd_ooh.mp3: "Ohhh ahhh", de starlite, Wikimedia Commons, domínio público
import roarMp3 from '../assets/sound/crowd_roar.mp3';
import oohMp3 from '../assets/sound/crowd_ooh.mp3';
export class Sfx {
  constructor() { this.ctx = null; this.volume = 1; this.musicOn = true; }
  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    this.ctx = new AC();
    this.master = this.ctx.createGain(); this.master.gain.value = this.volume; this.master.connect(this.ctx.destination);
    const len = this.ctx.sampleRate * 2;
    this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = this.noise.getChannelData(0); let last = 0;
    for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
    this.white = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const w2 = this.white.getChannelData(0); for (let i = 0; i < len; i++) w2[i] = Math.random() * 2 - 1;
    this.startCrowd();
    this.samples = {};
    const dec = (k, u8) => { const b = u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength); this.ctx.decodeAudioData(b, (buf) => { this.samples[k] = buf; if (k === 'roar') this.startRealCrowd(); }, () => {}); };
    dec('roar', roarMp3); dec('ooh', oohMp3);
    return true;
  }
  setVolume(v) { this.volume = v; if (this.master) this.master.gain.value = v; }
  env(node, t0, a, peak, dec) { const g = this.ctx.createGain(); g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(peak, t0 + a); g.gain.exponentialRampToValueAtTime(0.0001, t0 + a + dec); node.connect(g); g.connect(this.master); return g; }
  kick(power = 0.7) {
    if (!this.ensure()) return; const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
    this.env(o, t, 0.004, 0.9 * (0.6 + power * 0.4), 0.16); o.start(t); o.stop(t + 0.25);
    const n = this.ctx.createBufferSource(); n.buffer = this.white; const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1800; f.Q.value = 0.8;
    n.connect(f); this.env(f, t, 0.002, 0.35, 0.05); n.start(t); n.stop(t + 0.1);
  }
  touch() { if (!this.ensure()) return; const t = this.ctx.currentTime; const o = this.ctx.createOscillator(); o.frequency.setValueAtTime(220, t); o.frequency.exponentialRampToValueAtTime(90, t + 0.06); this.env(o, t, 0.003, 0.35, 0.08); o.start(t); o.stop(t + 0.12); }
  post() {
    if (!this.ensure()) return; const t = this.ctx.currentTime;
    for (const [f, a] of [[640, 0.35], [1530, 0.22], [2470, 0.16], [3810, 0.08]]) { const o = this.ctx.createOscillator(); o.frequency.value = f; this.env(o, t, 0.002, a, 0.9); o.start(t); o.stop(t + 1); }
  }
  net() {
    if (!this.ensure()) return; const t = this.ctx.currentTime;
    const n = this.ctx.createBufferSource(); n.buffer = this.white; const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.setValueAtTime(3000, t); f.frequency.exponentialRampToValueAtTime(900, t + 0.35); f.Q.value = 0.6;
    n.connect(f); this.env(f, t, 0.01, 0.5, 0.4); n.start(t); n.stop(t + 0.5);
  }
  whistle(long = false) {
    if (!this.ensure()) return; const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = 2900;
    const lfo = this.ctx.createOscillator(); lfo.frequency.value = 38; const lg = this.ctx.createGain(); lg.gain.value = 120; lfo.connect(lg); lg.connect(o.frequency);
    const dur = long ? 0.9 : 0.35;
    const g = this.ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25, t + 0.02); g.gain.setValueAtTime(0.25, t + dur); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.08);
    o.connect(g); g.connect(this.master); o.start(t); lfo.start(t); o.stop(t + dur + 0.1); lfo.stop(t + dur + 0.1);
  }
  startCrowd() {
    const n = this.ctx.createBufferSource(); n.buffer = this.noise; n.loop = true;
    const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900;
    const f2 = this.ctx.createBiquadFilter(); f2.type = 'peaking'; f2.frequency.value = 500; f2.gain.value = 6;
    this.crowdGain = this.ctx.createGain(); this.crowdGain.gain.value = 0.12;
    n.connect(f); f.connect(f2); f2.connect(this.crowdGain); this.crowdGain.connect(this.master); n.start(); this.synthCrowd = n;
  }
  startRealCrowd() {
    // ambiente: gravação real de estádio em laço, abafada, no lugar do ruído sintetizado
    const src = this.ctx.createBufferSource(); src.buffer = this.samples.roar; src.loop = true;
    const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1400;
    const g = this.ctx.createGain(); g.gain.value = 0.35;
    src.connect(f); f.connect(g); g.connect(this.crowdGain);
    if (this.synthCrowd) { try { this.synthCrowd.stop(); } catch (e) { /* ok */ } }
    src.start(0, Math.random() * 8);
  }
  playSample(k, peak, attack, hold, release, rate = 1) {
    const buf = this.samples && this.samples[k]; if (!buf) return false;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource(); src.buffer = buf; src.playbackRate.value = rate; src.loop = buf.duration < attack + hold + release;
    const g = this.ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.setValueAtTime(peak, t + attack + hold); g.gain.exponentialRampToValueAtTime(0.0001, t + attack + hold + release);
    src.connect(g); g.connect(this.master); src.start(t, k === 'roar' ? Math.random() * 6 : 0); src.stop(t + attack + hold + release + 0.1);
    return true;
  }
  crowd(level) { if (!this.ctx || !this.crowdGain) return; this.crowdGain.gain.setTargetAtTime(level, this.ctx.currentTime, 0.4); }
  cheer() {
    if (!this.ensure()) return; const t = this.ctx.currentTime;
    if (this.playSample('roar', 0.9, 0.2, 2.2, 2.5)) return;
    const n = this.ctx.createBufferSource(); n.buffer = this.white; n.loop = true;
    const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1100; f.Q.value = 0.5;
    const g = this.ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.55, t + 0.35); g.gain.exponentialRampToValueAtTime(0.25, t + 2.2); g.gain.exponentialRampToValueAtTime(0.0001, t + 4.5);
    n.connect(f); f.connect(g); g.connect(this.master); n.start(t); n.stop(t + 4.6);
  }
  ooh() {
    if (!this.ensure()) return; const t = this.ctx.currentTime;
    if (this.playSample('ooh', 0.8, 0.05, 1.6, 0.8)) return;
    const n = this.ctx.createBufferSource(); n.buffer = this.white; n.loop = true;
    const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 3; f.frequency.setValueAtTime(700, t); f.frequency.exponentialRampToValueAtTime(380, t + 1.2);
    const g = this.ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5, t + 0.25); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.5);
    n.connect(f); f.connect(g); g.connect(this.master); n.start(t); n.stop(t + 1.6);
  }
  click() { if (!this.ensure()) return; const t = this.ctx.currentTime; const o = this.ctx.createOscillator(); o.type = 'square'; o.frequency.value = 880; this.env(o, t, 0.002, 0.08, 0.04); o.start(t); o.stop(t + 0.06); }
  coin() { if (!this.ensure()) return; const t = this.ctx.currentTime; [988, 1319].forEach((f, i) => { const o = this.ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = f; this.env(o, t + i * 0.07, 0.004, 0.18, 0.18); o.start(t + i * 0.07); o.stop(t + i * 0.07 + 0.25); }); }
  levelUp() { if (!this.ensure()) return; const t = this.ctx.currentTime; [523, 659, 784, 1047].forEach((f, i) => { const o = this.ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = f; this.env(o, t + i * 0.1, 0.005, 0.22, 0.35); o.start(t + i * 0.1); o.stop(t + i * 0.1 + 0.45); }); }
}
export const sfx = new Sfx();
